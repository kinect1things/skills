# Repository Adoption Templates (`BASE-1`, `GIT-1`..`GIT-4`)

Drop-in templates for adopting [../coding_standards.md](../coding_standards.md) in any repository without duplicating rules.

---

## 0. One-Command Repository Bootstrap

Automatically detect stacks and install `scripts/standards-gate.sh`, matched Ring-1/Ring-2 linter configs (`clippy.toml`, `deny.toml`, `.golangci.yml`, `ruff.toml`, `biome.json`, `.hadolint.yaml`, `.yamllint.yml`, `ast-grep`), and `.githooks/{pre-commit,pre-push}` locally. Opt in with `--ci` when a repository also uses GitHub Actions (defaulting to self-hosted runners):

```bash
# Preview changes without modifying the target repository
bash ~/dev/skills/scripts/init-standards.sh --dry-run --all /path/to/repo

# Install local linters + git hooks idempotently (skips existing files unless --force)
bash ~/dev/skills/scripts/init-standards.sh --all /path/to/repo

# Optional: also generate a self-hosted CI workflow (or add --hosted-runner for ubuntu-latest)
bash ~/dev/skills/scripts/init-standards.sh --all --ci /path/to/repo
```

---

## 1. Minimal Repo `AGENTS.md`

```markdown
# AGENTS.md — <Project Name>

This repository inherits `coding_standards.md` as its baseline engineering contract.
Rules below specialize or tighten that floor for this codebase—never weaken safety,
fail-closed defaults, or verification requirements.

## Project-Specific Invariants
- **Domain Taxonomy & Vocabulary:** See `GLOSSARY.md` (use exact project terms).
- **Primary Architecture Seams:** <e.g., all UI and CLI paths call `crates/core/service.rs`>.
- **Local Tightenings:** <e.g., `#![forbid(unsafe_code)]`, strict-CSP templates, SPDX headers>.

## Required Local Gate (Run After Final Edit)
```bash
bash scripts/standards-gate.sh --all --stack
```
```

---

## 2. Pull Request Template (`.github/pull_request_template.md`)

```markdown
## What Was Built
- <1–3 plain-English bullets describing the change and affected seams>

## Calls Made
- <Routine judgment calls made autonomously, or `none`>

## Verification (Fresh After Final Edit)
| Check | Result (`PASS` / `FAIL` / `UNOBSERVABLE`) | Notes |
|---|---|---|
| `scripts/standards-gate.sh --all --stack` | | |
| Native test suite | | |
| Visual / Browser / Clean-boot smoke | | |

## Blast Radius & Rollback
- **Affected Seams / Migrations:** <callers, persisted schema `Expand → Migrate → Contract` notes>
- **Blocking Questions / Manual Steps:** <none or exact action needed>
```

---

## 3. Local Pre-Commit Hook & `Makefile` Target

### `Makefile`
```makefile
.PHONY: check check-strict
check:
	bash scripts/standards-gate.sh --all --stack

check-strict:
	bash scripts/standards-gate.sh --all --all-files --strict-csp --stack
```

### `.git/hooks/pre-commit`
```bash
#!/usr/bin/env bash
set -euo pipefail
exec bash scripts/standards-gate.sh --hygiene --portability --visual --security
```

---

## 4. Compounding Memory (`GLOSSARY.md` & ADR Stub)

### `GLOSSARY.md`
```markdown
# Domain Glossary & Settled Alternatives

| Term | Meaning in This Repo | Avoid / Rejected Alias |
|---|---|---|
| `<Canonical Term>` | <Plain 1-line definition> | `<Old jagged term>` |
```

### `docs/adr/0000-template.md`
```markdown
# ADR-NNNN: <Plain Decision Title>

- **Status:** Accepted | Superseded by ADR-XXXX
- **Context:** <Concrete friction or invariant that forced a choice>
- **Decision:** <Chosen seam or design>
- **Rejected Alternatives:** <1–2 lines on what we turned down and why, so future passes do not re-propose it>
```
