# Drop-In Linter & Policy Config Pack

Ready-to-copy, free and open-source Ring-1 (compiler/linter) and Ring-2 (policy/AST) configurations enforcing [../../coding_standards.md](../../coding_standards.md).

| Stack / Scope | Config File(s) | Tool(s) | Enforced Rules |
|---|---|---|---|
| **Rust** | `rust-workspace-lints.toml`, `clippy.toml`, `deny.toml` | `rustc`, `clippy`, `cargo-deny`, `cargo-audit` | `ARCH-7`, `SEC-6`, `SEC-7`, `SEC-9`, `VER-5` |
| **Go** | `golangci.yml` | `golangci-lint` (`govet`, `errcheck`, `gosec`, `bodyclose`, `noctx`, `depguard`) | `ARCH-7`, `SEC-6`, `REL-1`, `REL-4`, `VER-5` |
| **Python** | `ruff.toml` | `ruff` (`E`, `F`, `B`, `I`, `S`, `UP`, `SIM`, `RUF`), `mypy`, `pip-audit` | `ARCH-4`, `ARCH-7`, `SEC-7`, `VER-5` |
| **TypeScript / Web** | `biome.json`, `tsconfig.strict.json` | `tsc --noEmit`, `biome` | `ARCH-5`, `ARCH-7`, `SEC-7`, `UI-2`, `VER-5` |
| **Containers** | `hadolint.yaml` | `hadolint` | `SEC-9`, `PORT-3` |
| **YAML / CI** | `yamllint.yml` | `yamllint`, `actionlint`, `zizmor` | `SEC-9`, `VER-5` |
| **Cross-Language AST** | `ast-grep/sgconfig.yml`, `ast-grep/rules/*.yml` | `ast-grep` | `SEC-1`, `SEC-7`, `UI-2` |

Bootstrap automatically into any repository with:

```bash
bash ~/dev/skills/scripts/init-standards.sh --all /path/to/repo
```
