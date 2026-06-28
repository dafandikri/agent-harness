# agent-harness

**Model-agnostic, always-current agentic-development harness.** One command scaffolds a
project's agent layer — memory files, skills, sub-agents, orchestration tools, and an
optional terminal environment — into any repo, for any AI coding CLI. Setup time for a new
project drops from hours to a single command.

Distilled from a principal-engineer agentic workflow (the "captain and crew" model) and
from patterns already battle-tested across prior projects (`hermes`, `boulder-coach`,
`career-ops`).

## Quick start

```bash
cd my-new-project
npx @dafandikri/agent-harness init            # detect CLIs, scaffold the agent layer
npx @dafandikri/agent-harness init --all      # generate pointers for every CLI adapter
npx @dafandikri/agent-harness init --skills   # also install curated skills via `npx skills`
npx @dafandikri/agent-harness init --terminal # also stage WezTerm/tmux/Neovim/voice
npx @dafandikri/agent-harness doctor          # verify the install
npx @dafandikri/agent-harness update check    # is a newer curated release available?
```

## What it sets up

| Layer | What | From the workflow |
|---|---|---|
| **Memory** | Canonical `AGENTS.md` + per-CLI pointers (`CLAUDE.md`, `GEMINI.md`, …) + global/project memory templates | Global & project memory files |
| **Skills** | Curated bundle installed via `npx skills` (70+ agents) — `lavish`, `no-mistakes`, `axi` | Skills, kept lean |
| **Orchestration** | Bundled tools: `treehouse` (worktree pool), `firstmate` (multi-agent), `gnhf` (long-running) | Worktrees, first mate, long tasks |
| **Terminal** (opt-in) | WezTerm, tmux, Neovim, OpenSuperWhisper voice | Terminal-native ergonomics |

Run `npx @dafandikri/agent-harness list` to see the full curated set and which workflow
chapter each piece came from.

## How "model-agnostic" works

Content is authored **once** in `templates/core/` (an `AGENTS.md`, skills, commands).
Per-CLI *adapters* (`lib/registry.mjs`) project it into each tool's expected files —
either pointing at `AGENTS.md` or, for CLIs that read it natively (Codex, OpenCode, PI),
using it directly. Skill installation is delegated to `npx skills`, which already targets
70+ agents. **Supporting a new CLI is one small adapter, not a new content tree.**

## How "always updated" works

`harness.config.json` is the curated "latest trends" manifest. Bumping it and `VERSION`
ships new practices. Downstream projects run `harness update`:

- `check` — non-destructive: is a newer release available?
- `apply` — backs up, then regenerates **only** the System Layer.
- `rollback` — restores the last backup.

`manifest.json` tags every file User Layer or System Layer. Your `AGENTS.md` body, memory,
and authored skills (User Layer) are **never** overwritten by an update.

## Commands

| Command | Purpose |
|---|---|
| `harness init [--all] [--terminal] [--skills] [--force] [--dry-run]` | Scaffold the agent layer |
| `harness update <check\|apply\|rollback>` | Refresh safely against a curated release |
| `harness doctor [--json]` | Verify a project's install |
| `harness list` | Show the curated adapters, skills, tools, terminal env |

## Quality bar

The harness is built to the standard it promotes. Run it all with `pnpm check`.

| Gate | Tool | Bar |
|---|---|---|
| Tests | `node:test` (integration-first) | 67 tests, all green |
| Coverage | `node --test --experimental-test-coverage` | **100%** lines, branches, functions (enforced in `pnpm test:cov`) |
| Mutation | StrykerJS (`pnpm test:mutation`) | ~88% mutation score, break threshold 80 |
| Load / perf | `pnpm test:perf` | 50 sequential + 20 parallel scaffolds + 2 MB User-Layer + idempotency, under budget |

### Designed for testability

Decisions are separated from effects so the logic is pure and fully exercised:

- **`lib/plan.mjs`** — pure decision core. No `fs`, no clock, no logging. Same inputs →
  same output. 100% branch-covered, ~95% mutation score.
- **`lib/io.mjs`** — the single dependency-injection seam. Every side effect (filesystem,
  clock, child processes) goes through it. Production passes `realIO()`; tests pass a fake
  IO to drive any branch with zero network and zero real disk.
- **`lib/registry.mjs`, `lib/doctor.mjs`** — `detect()` and `evaluateDoctor()` take injected
  predicates/facts, keeping them pure and deterministic.
- **`lib/init.mjs`, `lib/update.mjs`** — thin orchestrators that compose the pure core with
  `io`. No business logic, branchless dispatch.

This is loose coupling in practice: change how files are written without touching how
decisions are made, and vice versa.

## License

MIT
