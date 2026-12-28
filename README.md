# AI Agent Skills

Portable skills, universal coding standards, and reusable templates for Antigravity, Claude Code, Codex, and compatible AI coding agents.

## Universal Coding Standards

A 3-layer, mechanically enforceable engineering baseline across all repositories and stacks:

| Layer | Purpose | Path |
|---|---|---|
| **Always-On Contract** | Rule-ID-indexed (`BASE`, `ARCH`, `SEC`, `REL`, `UI`, `PORT`, `VER`, `GIT`) baseline with enforcement tiers, anti-rationalization table, and 60-second exit gate (`<24 KB` for global agent rule loading) | [`coding_standards.md`](./coding_standards.md) |
| **Zero-Dep Enforcer** | Stack-auto-detecting mechanical gate (`--all`, `--staged`, `--hygiene`, `--portability`, `--visual`, `--security`, `--stack`, `--strict-tools`, `--binary`, `--http`, `--selftest`) with `MET / (MET + UNMET)` scorecard | [`scripts/standards-gate.sh`](./scripts/standards-gate.sh) |
| **Repo Bootstrapper** | Idempotent one-command installer (`--all` = local linters + `.githooks/`, opt-in `--ci` with self-hosted runner default, `--dry-run`) | [`scripts/init-standards.sh`](./scripts/init-standards.sh) |
| **Agent Git Guardrail** | `PreToolUse` destructive-git guardrail (`--client antigravity\|claude`, `--selftest`) blocking force-push, hard reset, force clean, and `--no-verify` | [`scripts/git-guardrail.py`](./scripts/git-guardrail.py) |
| **Linter & Blueprint Pack** | Drop-in OSS linter configs (`clippy.toml`, `deny.toml`, `golangci.yml`, `ruff.toml`, `biome.json`, `hadolint.yaml`, `yamllint.yml`, `ast-grep`) plus SSRF/auth/CI/PR blueprints | [`standards/`](./standards/) · [`standards/linters/`](./standards/linters/) |

Quick start:

```bash
# Verify the gate runner and bootstrapper self-tests
bash ~/dev/skills/scripts/standards-gate.sh --selftest
bash ~/dev/skills/scripts/init-standards.sh --selftest

# Bootstrap local linter configs and git hooks into any repository
bash ~/dev/skills/scripts/init-standards.sh --all /path/to/repo

# Optional: also generate a self-hosted CI workflow (--hosted-runner for ubuntu-latest)
bash ~/dev/skills/scripts/init-standards.sh --all --ci /path/to/repo

# Run core gates + native stack linters inside any git repository
bash ~/dev/skills/scripts/standards-gate.sh --all --stack

# Per-repository link
ln -sfn ~/dev/skills/coding_standards.md ./coding_standards.md

# Global Antigravity rule plugin
mkdir -p ~/.gemini/config/plugins/coding-standards/rules
ln -sfn ~/dev/skills/coding_standards.md ~/.gemini/config/plugins/coding-standards/rules/AGENTS.md

# Claude Code / Codex project or user reference
# Reference @~/dev/skills/coding_standards.md in ~/.claude/CLAUDE.md or repo AGENTS.md
```

## Included Skills

| Skill | Description | Path |
|---|---|---|
| **`loki-glass-hud`** | Transparent 3D spatial optical glass HUD skill + config-driven web framework template (Loki Temporal Loom & Vision Synthezoid Lattice archetypes, multi-color engine, structural health rings, intentional per-node offshoots, `⌘K` command palette, slide-over inspector, right-click radial menu, and bottom-right settings gear). | [`skills/loki-glass-hud/`](./skills/loki-glass-hud/SKILL.md) |
| **`black-glass`** | 10-template Matte Obsidian & White Transparent Glass UI system + interactive point-and-click Template Studio (`examples/studio-preview.html`, `templates/index.html`), one-command scaffolder (`scripts/apply-template.sh`), Droste self-similar widget frames, 5 clean backdrops (`Topology+Horizon`, `Blueprint`, `Matte`, `Dots`, `Horizon`), and strict-CSP zero-CDN CSS + inline SVG charts. | [`skills/black-glass/`](./skills/black-glass/SKILL.md) |
| **`craft-engineer`** | Staff/Principal software engineering skill uniting 7 switchable modes — iterative architectural deepening (`deepen`), full-diff bug hunting (`quality`), red-to-green error fixing (`fix`), adversarial Hunter-vs-Disprover security auditing (`security`), Generator-Evaluator multi-agent orchestration (`orchestrate`), peer-app gap discovery (`benchmark`), and 7-pillar production readiness (`ship`) — guarded by a Visual Craft Lock and deterministic `craft-gate.sh` scripts. | [`skills/craft-engineer/`](./skills/craft-engineer/SKILL.md) |

## Install Locally (Symlink)

```bash
git clone https://github.com/kinect1things/skills.git ~/dev/skills

# Antigravity / generic agent skills
mkdir -p ~/.agents/skills
ln -sfn ~/dev/skills/skills/loki-glass-hud ~/.agents/skills/loki-glass-hud
ln -sfn ~/dev/skills/skills/black-glass ~/.agents/skills/black-glass
ln -sfn ~/dev/skills/skills/craft-engineer ~/.agents/skills/craft-engineer

# Claude Code (optional)
mkdir -p ~/.claude/skills
ln -sfn ~/dev/skills/skills/loki-glass-hud ~/.claude/skills/loki-glass-hud
ln -sfn ~/dev/skills/skills/black-glass ~/.claude/skills/black-glass
ln -sfn ~/dev/skills/skills/craft-engineer ~/.claude/skills/craft-engineer
```
