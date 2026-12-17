# AI Agent Skills

Portable skills and reusable templates for Antigravity, Claude Code, Codex, and compatible AI coding agents.

## Included Skills

| Skill | Description | Path |
|---|---|---|
| **`loki-glass-hud`** | Transparent 3D spatial optical glass HUD skill + config-driven web framework template (Loki Temporal Loom & Vision Synthezoid Lattice archetypes, multi-color engine, structural health rings, intentional per-node offshoots, `⌘K` command palette, slide-over inspector, right-click radial menu, and bottom-right settings gear). | [`skills/loki-glass-hud/`](./skills/loki-glass-hud/SKILL.md) |
| **`black-glass-landing`** | Topic-isolated product-squares console skill + starter template built on a matte obsidian glass architecture with a matching White Transparent Glass counterpart, zero-left-pane 3×2 landing deck, 4 selectable clean backdrops (`Matte`, `Dots`, `Horizon`, `Topology`), and strict-CSP CSS tokens. | [`skills/black-glass-landing/`](./skills/black-glass-landing/SKILL.md) |
| **`craft-engineer`** | Staff/Principal software engineering skill uniting 7 switchable modes — iterative architectural deepening (`deepen`), full-diff bug hunting (`quality`), red-to-green error fixing (`fix`), adversarial Hunter-vs-Disprover security auditing (`security`), Generator-Evaluator multi-agent orchestration (`orchestrate`), peer-app gap discovery (`benchmark`), and 7-pillar production readiness (`ship`) — guarded by a Visual Craft Lock and deterministic `craft-gate.sh` scripts. | [`skills/craft-engineer/`](./skills/craft-engineer/SKILL.md) |

## Install Locally (Symlink)

```bash
git clone https://github.com/kinect1things/skills.git ~/dev/skills

# Antigravity / generic agent skills
mkdir -p ~/.agents/skills
ln -sfn ~/dev/skills/skills/loki-glass-hud ~/.agents/skills/loki-glass-hud
ln -sfn ~/dev/skills/skills/black-glass-landing ~/.agents/skills/black-glass-landing
ln -sfn ~/dev/skills/skills/craft-engineer ~/.agents/skills/craft-engineer

# Claude Code (optional)
mkdir -p ~/.claude/skills
ln -sfn ~/dev/skills/skills/loki-glass-hud ~/.claude/skills/loki-glass-hud
ln -sfn ~/dev/skills/skills/black-glass-landing ~/.claude/skills/black-glass-landing
ln -sfn ~/dev/skills/skills/craft-engineer ~/.claude/skills/craft-engineer
```
