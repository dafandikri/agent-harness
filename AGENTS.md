# agent-harness

Model-agnostic, always-current agentic-development harness. One command scaffolds a
project's agent layer — memory files, skills, sub-agents, orchestration tools, and an
optional terminal environment — into any repo, for any AI coding CLI.

> This is the canonical instruction file. Tool-specific files (`CLAUDE.md`, `GEMINI.md`,
> `QWEN.md`, …) are thin pointers back here. Edit instructions here, not in the pointers.

## What this repo is

A scaffold CLI + template repo. The CLI (`bin/harness.mjs`) projects a single canonical
source (`templates/core/`) into whatever AI CLI a target project uses, and delegates skill
installation to the `npx skills` ecosystem (70+ agents). The curated set of skills and
tools lives in `harness.config.json` — that file is the "latest trends" manifest.

## Architecture (where things live)

| Path | Responsibility | Purity |
|---|---|---|
| `bin/harness.mjs` | CLI dispatcher: `init`, `update`, `doctor`, `list` | impure shell |
| `lib/plan.mjs` | **Pure** decision core — what to scaffold, version status, target selection | pure |
| `lib/registry.mjs` | The CLI adapters — `detect()` takes injected `exists` (the model-agnostic core) | pure |
| `lib/doctor.mjs` | `evaluateDoctor()` pure + thin reader | pure + reader |
| `lib/io.mjs` | The **dependency-injection seam** — the ONLY module that touches fs/clock/spawn | impure glue |
| `lib/log.mjs` | Presentation (ANSI + status lines) | impure glue |
| `lib/init.mjs` | Thin orchestrator: compose plan + io. Branchless handler dispatch | orchestrator |
| `lib/update.mjs` | check / apply / rollback; System-Layer-only regeneration | orchestrator |
| `lib/skills.mjs` | Wrap `npx skills add`; spawn goes through injected `io` | orchestrator |
| `templates/core/` | Single source of truth: AGENTS.md, memory, skills, commands, specs | data |
| `templates/terminal/` | Optional WezTerm/tmux/Neovim/voice configs (opt-in via `--terminal`) | data |
| `harness.config.json` | Curated skills + tools + pinned versions (the freshness manifest) | data |
| `manifest.json` | Per-file User/System layer tags for safe updates | data |

## The two rules that keep updates safe

1. **Single source of truth.** Author content once in `templates/core/`. Never hand-edit a
   generated pointer file (`CLAUDE.md`, `GEMINI.md`, …) — regenerate it.
2. **User Layer vs System Layer.** `manifest.json` tags every file. `harness update apply`
   regenerates only `system` files and never touches `user` files (a project's own
   `AGENTS.md` body, its `memory/`, user-authored skills). This is lifted from the
   `career-ops` data contract.

## Adding support for a new AI CLI

Add one descriptor to `lib/registry.mjs`: `{ name, pointerFile, reads, detect }`. No
canonical content changes. That is the whole point of the adapter model — "support
everything" means "the registry is open for extension."

## Conventions

- Node ESM, zero runtime dependencies (use the Node standard library).
- **Put decisions in `plan.mjs` (pure), effects behind `io.mjs`.** New behavior with a
  branch belongs in a pure function with a test, not inline in an orchestrator.
- Status commands (`doctor`, `update check`) emit JSON and never modify the filesystem.
- Mutating commands back up before writing.
- Never auto-run git operations. The harness scaffolds; the human commits.

## Quality gates (run `pnpm check`)

- `pnpm test` — the full `node:test` suite (integration + pure unit).
- `pnpm test:cov` — enforces **100%** line/branch/function coverage on `lib/` logic
  (glue `io.mjs`/`log.mjs` and `bin/` are excluded — they are exercised by integration).
- `pnpm test:mutation` — StrykerJS; break threshold 80, currently ~88%.
- `pnpm test:perf` — load/concurrency/idempotency budgets.

TDD: write the failing test first. New logic goes in a pure function so it is trivially
testable and mutation-resistant. If something is hard to test, the coupling is wrong —
move the decision into `plan.mjs` and the effect behind `io.mjs`.
