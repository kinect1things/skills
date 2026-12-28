#!/usr/bin/env python3
"""PreToolUse destructive-git guardrail for Antigravity and Claude Code.

Inspects shell tool invocations on stdin JSON and blocks destructive Git
operations (force push, hard reset, force clean, force branch delete,
worktree-wide checkout/restore, and --no-verify hook bypasses) while allowing
harmless mentions inside quoted arguments, commit messages, or grep patterns.
"""

from __future__ import annotations

import argparse
import json
import os
import shlex
import sys
from typing import Any

SHELL_SEPARATORS = (";", "&&", "||", "|", "\n")
GLOBAL_VALUE_OPTS = {
    "-C",
    "-c",
    "--git-dir",
    "--work-tree",
    "--namespace",
    "--super-prefix",
    "--exec-path",
    "--config-env",
}
WRAPPER_CMDS = {"env", "command", "exec", "nohup", "sudo"}


def split_shell_segments(command: str) -> list[str]:
    """Split a shell command line into top-level command segments outside quotes."""
    segments: list[str] = []
    buf: list[str] = []
    in_single = False
    in_double = False
    escaped = False
    i = 0
    n = len(command)

    while i < n:
        ch = command[i]
        if escaped:
            buf.append(ch)
            escaped = False
            i += 1
            continue
        if ch == "\\" and not in_single:
            buf.append(ch)
            escaped = True
            i += 1
            continue
        if ch == "'" and not in_double:
            in_single = not in_single
            buf.append(ch)
            i += 1
            continue
        if ch == '"' and not in_single:
            in_double = not in_double
            buf.append(ch)
            i += 1
            continue

        if not in_single and not in_double:
            if command.startswith("&&", i) or command.startswith("||", i):
                seg = "".join(buf).strip()
                if seg:
                    segments.append(seg)
                buf.clear()
                i += 2
                continue
            if ch in (";", "|", "\n"):
                seg = "".join(buf).strip()
                if seg:
                    segments.append(seg)
                buf.clear()
                i += 1
                continue

        buf.append(ch)
        i += 1

    tail = "".join(buf).strip()
    if tail:
        segments.append(tail)
    return segments


def strip_command_prefixes(tokens: list[str]) -> list[str]:
    """Strip leading env assignments and harmless command wrappers."""
    idx = 0
    while idx < len(tokens):
        tok = tokens[idx]
        if "=" in tok and not tok.startswith("-") and tok.split("=", 1)[0].isidentifier():
            idx += 1
            continue
        if tok in WRAPPER_CMDS:
            idx += 1
            continue
        if tok == "timeout" and idx + 1 < len(tokens):
            idx += 2
            continue
        break
    return tokens[idx:]


def parse_git_subcommand(tokens: list[str]) -> tuple[str, list[str]] | None:
    """Return (subcommand, args) if tokens invoke git directly, else None."""
    stripped = strip_command_prefixes(tokens)
    if not stripped:
        return None
    if os.path.basename(stripped[0]) != "git":
        return None

    idx = 1
    while idx < len(stripped):
        tok = stripped[idx]
        if tok in GLOBAL_VALUE_OPTS:
            idx += 2
            continue
        if any(tok.startswith(f"{opt}=") for opt in GLOBAL_VALUE_OPTS if opt.startswith("--")):
            idx += 1
            continue
        if tok.startswith("-C") and len(tok) > 2:
            idx += 1
            continue
        if tok.startswith("-"):
            idx += 1
            continue
        return tok, stripped[idx + 1 :]
    return None


def has_short_flag(args: list[str], flag_char: str) -> bool:
    """Check whether any short option token before '--' contains flag_char."""
    for tok in args:
        if tok == "--":
            break
        if tok.startswith("-") and not tok.startswith("--") and flag_char in tok[1:]:
            return True
    return False


def opts_before_double_dash(args: list[str]) -> list[str]:
    """Return argument tokens appearing before '--'."""
    out: list[str] = []
    for tok in args:
        if tok == "--":
            break
        out.append(tok)
    return out


def check_destructive_git(command: str) -> str | None:
    """Return a clear block reason if command runs a destructive Git action, else None."""
    for seg in split_shell_segments(command):
        try:
            tokens = shlex.split(seg)
        except ValueError:
            tokens = seg.split()

        bare = strip_command_prefixes(tokens)
        if bare[:3] == ["gh", "repo", "create"]:
            return (
                "Blocked repo creation: only the owner creates repositories "
                "(`gh repo create`). Work on a branch in an existing repo."
            )

        parsed = parse_git_subcommand(tokens)
        if parsed is None:
            continue
        subcmd, args = parsed

        if subcmd == "init":
            return (
                "Blocked repo creation: only the owner creates repositories (`git init`). "
                "Test hooks or scripts inside an existing checkout or a git worktree."
            )
        opts = opts_before_double_dash(args)

        if subcmd == "push" and (
            "--force" in opts
            or "--force-with-lease" in opts
            or "--force-if-includes" in opts
            or has_short_flag(args, "f")
        ):
            return (
                "Blocked destructive git command: force-pushing (`git push --force` / `-f` / "
                "`--force-with-lease`) requires explicit user approval."
            )

        if subcmd == "reset" and "--hard" in opts:
            return (
                "Blocked destructive git command: `git reset --hard` discards uncommitted "
                "changes; ask the user first."
            )

        if subcmd == "clean" and ("--force" in opts or has_short_flag(args, "f")):
            return (
                "Blocked destructive git command: `git clean -f` permanently deletes untracked "
                "files; ask the user first."
            )

        if subcmd == "branch" and (
            has_short_flag(args, "D")
            or (
                ("--delete" in opts or has_short_flag(args, "d"))
                and ("--force" in opts or has_short_flag(args, "f"))
            )
        ):
            return (
                "Blocked destructive git command: `git branch -D` force-deletes a branch; "
                "ask the user first."
            )

        if subcmd == "checkout" and "." in args:
            return (
                "Blocked destructive git command: `git checkout .` / `git checkout -- .` "
                "discards working-tree changes."
            )

        if subcmd == "restore" and "." in args and (
            "--staged" not in opts or "--worktree" in opts or "-W" in opts
        ):
            return (
                "Blocked destructive git command: `git restore` on `.` discards "
                "working-tree changes."
            )

        if subcmd == "commit" and ("--no-verify" in opts or has_short_flag(args, "n")):
            return (
                "Blocked git hook bypass: `git commit --no-verify` (`-n`) is prohibited "
                "by coding standards."
            )

    return None


def extract_command(payload: dict[str, Any]) -> str | None:
    """Extract shell command text from Antigravity or Claude Code PreToolUse JSON."""
    tool_call = payload.get("toolCall")
    if isinstance(tool_call, dict):
        name = tool_call.get("name")
        args = tool_call.get("args")
        if name == "run_command" and isinstance(args, dict):
            cmd = args.get("CommandLine")
            return cmd if isinstance(cmd, str) else None
        return None

    if isinstance(payload.get("toolName"), str):
        if payload.get("toolName") == "run_command" and isinstance(payload.get("toolArgs"), dict):
            cmd = payload["toolArgs"].get("CommandLine")
            return cmd if isinstance(cmd, str) else None
        return None

    if payload.get("tool_name") == "Bash" and isinstance(payload.get("tool_input"), dict):
        cmd = payload["tool_input"].get("command")
        return cmd if isinstance(cmd, str) else None

    return None


def evaluate_payload(client: str, payload: dict[str, Any]) -> tuple[dict[str, Any], int]:
    """Evaluate a hook payload and return (json_response, exit_code)."""
    cmd = extract_command(payload)
    reason = check_destructive_git(cmd) if cmd else None

    if reason:
        if client == "antigravity":
            return {"decision": "deny", "reason": reason}, 0
        return {
            "decision": "block",
            "reason": reason,
            "hookSpecificOutput": {
                "hookEventName": "PreToolUse",
                "permissionDecision": "deny",
                "permissionDecisionReason": reason,
            },
        }, 2

    if client == "antigravity":
        return {"decision": "allow"}, 0
    return {}, 0


def run_selftest() -> int:
    """Verify Antigravity and Claude Code guardrail behavior on positive & negative controls."""
    blocked_cmds = [
        "git push --force origin main",
        "git push -f origin feat",
        "git push --force-with-lease",
        "git -C /tmp/repo reset --hard HEAD~1",
        "git status && git clean -fd",
        "git branch -D old-feature",
        "git commit --no-verify -m 'skip'",
        "git commit -n -m 'skip'",
        "git checkout -- .",
        "git restore --worktree .",
        "git init",
        "git -C /tmp/t init -q",
        "T=$(mktemp -d) && git -C $T init",
        "gh repo create example-org/x --private",
    ]
    allowed_cmds = [
        "git status -sb",
        "git diff --stat",
        "git push origin feat/clean-branch",
        'git commit -m "document git reset --hard hazard"',
        'grep "git reset --hard" README.md',
        'echo "git clean -fd"',
        'grep -n "git init" notes.md',
        "gh repo view example-org/x",
        "ls -la",
    ]

    for cmd in blocked_cmds:
        agy_out, agy_rc = evaluate_payload(
            "antigravity", {"toolCall": {"name": "run_command", "args": {"CommandLine": cmd}}}
        )
        if not (agy_rc == 0 and agy_out.get("decision") == "deny"):
            raise RuntimeError(f"Antigravity missed: {cmd}")

        cc_out, cc_rc = evaluate_payload(
            "claude", {"tool_name": "Bash", "tool_input": {"command": cmd}}
        )
        if not (cc_rc == 2 and cc_out.get("decision") == "block"):
            raise RuntimeError(f"Claude missed: {cmd}")

    for cmd in allowed_cmds:
        agy_out, agy_rc = evaluate_payload(
            "antigravity", {"toolCall": {"name": "run_command", "args": {"CommandLine": cmd}}}
        )
        if not (agy_rc == 0 and agy_out.get("decision") == "allow"):
            raise RuntimeError(f"Antigravity false positive: {cmd}")

        cc_out, cc_rc = evaluate_payload(
            "claude", {"tool_name": "Bash", "tool_input": {"command": cmd}}
        )
        if not (cc_rc == 0 and cc_out == {}):
            raise RuntimeError(f"Claude false positive: {cmd}")

    print(
        f"SELFTEST: PASS ({len(blocked_cmds)} destructive commands blocked, "
        f"{len(allowed_cmds)} safe commands allowed across Antigravity & Claude)"
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="PreToolUse destructive-git guardrail")
    parser.add_argument(
        "--client",
        choices=("antigravity", "claude"),
        default="antigravity",
        help="Target hook client schema",
    )
    parser.add_argument("--selftest", action="store_true", help="Run built-in guardrail self-test")
    args = parser.parse_args()

    if args.selftest:
        return run_selftest()

    raw = sys.stdin.read().strip()
    if not raw:
        out = {"decision": "allow"} if args.client == "antigravity" else {}
        sys.stdout.write(json.dumps(out) + "\n")
        return 0

    try:
        payload = json.loads(raw)
        if not isinstance(payload, dict):
            payload = {}
    except json.JSONDecodeError:
        payload = {}

    out, rc = evaluate_payload(args.client, payload)
    sys.stdout.write(json.dumps(out, ensure_ascii=False) + "\n")
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
