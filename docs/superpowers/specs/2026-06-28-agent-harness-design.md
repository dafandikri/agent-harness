# agent-harness — Design

**Date:** 2026-06-28
**Status:** Draft for review
**Owner:** dafandikri

## Overview

`agent-harness` is a scaffold CLI and template repository that drops a model-agnostic
agentic-development layer into any project, so that setup time for a new project shrinks
from hours to one command. It captures a curated, regularly-updated set of agentic
practices (memory files, skills, sub-agents, planning artifacts, worktree conventions,
and an optional terminal environment) and projects them into whatever AI coding CLI a
project uses — Claude Code, Codex, Gemini CLI, OpenCode, Qwen, Copilot, and anything
added later.

The design lifts two proven patterns from the author's existing `career-ops` repo: the
[agentskills.io](https://agentskills.io) open skill standard, and a versioned
`update` system with a User-Layer / System-Layer data contract that lets the harness
refresh itself without ever clobbering a project's customizations.

## Goals

- **One-command setup.** `npx @dafandikri/agent-harness init` lays down a complete
  agentic layer in any repo.
- **Model-agnostic by construction.** Content is authored once; per-CLI adapters project
  it into each tool's expected files and locations. Adding a new CLI is a small adapter,
  not a new content tree.
- **Always updatable, never destructive.** `harness update` refreshes the System Layer
  from a curated release while leaving the User Layer untouched.
- **Portable core, optional environment.** The agent layer works on any machine; the
  WezTerm/tmux/Neovim/voice terminal environment is opt-in.

## Non-Goals

- No automated trend-scanning agent in v1. Curation is manual (a human bumps the release).
  A scheduled curator is a possible later phase, explicitly out of scope now.
- Not a replacement for any CLI's own config system — it generates *into* those systems.
- Not a general dotfiles manager. The terminal module is a focused, opt-in add-on.

## Approach

Chosen: **adapter-based generator** (vs. a static multi-CLI bundle, or a symlink/dotfiles
harness). The canonical content lives once in `templates/core/`. Each CLI adapter knows
three things: where that CLI reads its root instructions, where it looks for skills, and
how it expects them named. This is the only approach that keeps "model-agnostic /
everything" cheap to extend and "always updated" safe, because `update` regenerates from
a single source instead of reconciling N divergent copies.

**Refinement after tool evaluation — delegate skill install to `npx skills`.** The
vercel-labs `skills` CLI already installs agent skills across 70+ coding agents,
auto-targeting each agent's directory from one shared spec. Rebuilding that as hand-written
adapters would duplicate maintained work. So the harness **delegates the skills layer to
`npx skills`** and keeps its own adapters only for what `skills` does not cover: root
memory files (`AGENTS.md` + per-CLI pointers), commands, and sub-agents. This narrows the
adapter surface and widens reach to every agent `skills` supports.

## Tool evaluation (the 10 referenced tools)

All ten are model-agnostic enough to adopt; one (`npx skills`) became load-bearing.

| Tool | Maps to chapter | Role |
|---|---|---|
| `npx skills` (vercel-labs) | Using skills | **Core** skill installer across 70+ agents |
| firstmate (kunchenguid) | First mate / worktrees | Bundled multi-agent orchestrator (tmux + worktrees) |
| treehouse (kunchenguid) | Parallel worktrees | Bundled git-worktree pool for instant agent isolation |
| gnhf (kunchenguid) | Long-running tasks | Bundled autonomous-loop runner with per-iteration commits |
| no-mistakes (kunchenguid) | Validating changes | Skill + local git proxy quality gate |
| lavish (kunchenguid) | Planning artifacts | Skill (`npx skills add kunchenguid/lavish-axi --skill lavish`) |
| AXI (axi.md) | Agent ergonomics | Authoring-guideline skill; principles general, validated on Sonnet only |
| WezTerm / tmux / Neovim | Terminal chapters | Terminal module (tmux also a firstmate dependency) |
| OpenSuperWhisper | Voice input | Terminal module (voice), macOS, opt-in |

These generalize patterns the author already hand-rolls per project: `boulder-coach`
worktrees → treehouse/firstmate; `boulder-coach` `LOOP.md` → gnhf; `hermes`
pre-commit/semgrep gates → no-mistakes; `career-ops` update-system + data contract → the
harness updater. The harness packages them once.

The curated set of skills + tools + pinned versions lives in `harness.config.json` — this
file *is* the "latest trends" manifest. Bumping it (and `VERSION`) is how a release ships
new practices; `harness update` propagates them into downstream projects.

## Architecture

```
agent-harness/
├── AGENTS.md                  # canonical instructions for agents working ON the harness
├── CLAUDE.md, GEMINI.md, …    # generated pointers → AGENTS.md (the harness dogfoods itself)
├── package.json               # bin: "harness"
├── bin/harness.mjs            # CLI dispatcher: init · update · doctor · add-cli · add-skill
├── lib/
│   ├── init.mjs               # scaffold the agent layer into a target project
│   ├── update.mjs             # check / apply / rollback
│   ├── doctor.mjs             # verify a project's harness install (JSON output)
│   ├── registry.mjs           # the list of CLI adapters — the model-agnostic core
│   └── adapters/
│       ├── _base.mjs          # shared: read canonical core → write per-CLI artifacts
│       ├── claude.mjs  codex.mjs  gemini.mjs  opencode.mjs  qwen.mjs  copilot.mjs
├── templates/
│   ├── core/                  # single source of truth (CLI-agnostic)
│   │   ├── AGENTS.md          # project agent instructions
│   │   ├── memory/            # global + project memory templates
│   │   ├── skills/            # SKILL.md library (agentskills.io standard)
│   │   ├── commands/          # slash-command templates
│   │   ├── agents/            # sub-agent definitions
│   │   └── specs/             # planning-artifact templates
│   └── terminal/              # OPTIONAL module (opt-in via --terminal)
│       ├── wezterm/  tmux/  nvim/  voice/
├── manifest.json              # file list + User/System layer tags + version
├── TRENDS.md                  # curated changelog of agentic practices per release
└── VERSION
```

### Components

**CLI dispatcher (`bin/harness.mjs`).** Parses the subcommand and flags, delegates to
`lib/`. Subcommands: `init`, `update {check|apply|rollback}`, `doctor`, `add-cli <name>`,
`add-skill <name>`. Node ESM, zero heavy dependencies.

**Adapter registry (`lib/registry.mjs`) + adapters (`lib/adapters/*`).** Each adapter
exports a descriptor: `{ name, rootInstructionFile, skillsDir, commandsDir?, detect() }`
and a `generate(core, targetDir)` built on `_base.mjs`. `detect()` reports whether the
target project (or machine) already uses that CLI. This registry *is* the model-agnostic
core; "support everything" means "the registry is open for extension."

**Core templates (`templates/core/`).** The author-once content: a project `AGENTS.md`,
memory templates (global + project, mapping to the video's memory-file practice), a
`SKILL.md` library, command and sub-agent definitions, and planning-spec templates.

**Terminal module (`templates/terminal/`).** WezTerm lua config, tmux config, Neovim
config, and voice-input setup. Installed only with `--terminal`. Kept isolated so the
portable core never depends on it.

**Update system (`lib/update.mjs`).** `check` compares local `VERSION` to the latest
release and prints a non-destructive one-line status with changelog. `apply` backs up,
then regenerates only System-Layer files from the new canonical core. `rollback` restores
the most recent backup.

**Manifest + data contract (`manifest.json`).** Every shipped file is tagged `user`
(never auto-overwritten — project `AGENTS.md` body, `memory/`, user-authored skills,
terminal tweaks) or `system` (auto-updatable — adapters, generated pointers, bundled
starter skills/commands, the CLI). `update apply` only touches `system`.

### Data flow

```
init:    templates/core ──(detected adapters)──▶ target project's CLI files + skill dirs
         templates/terminal ──(if --terminal)──▶ ~/.config + project terminal files
update:  remote release ──check──▶ status line
         new canonical core ──apply (System Layer only)──▶ regenerated project files
doctor:  target project ──▶ {installed: bool, missing: [...], drift: [...]} (JSON)
```

### The model-agnostic adapter contract

An adapter is the minimal knowledge needed to host the canonical content in one CLI:

| Field | Meaning | Example (Claude Code) |
|---|---|---|
| `name` | CLI identifier | `claude` |
| `rootInstructionFile` | where the CLI reads root instructions | `CLAUDE.md` (pointer → `AGENTS.md`) |
| `skillsDir` | where the CLI discovers skills | `.claude/skills/` |
| `commandsDir` | optional slash-command dir | `.claude/commands/` |
| `detect()` | is this CLI in use here? | `.claude/` exists, or `~/.claude` |
| `generate()` | write artifacts from canonical core | copy SKILL.md tree, emit pointer file |

Adding a CLI = add one descriptor file and register it. No canonical content changes.

## Freshness / curation model

The repo itself is the curated "latest trends" source. Each release bundles an updated
`skills/` library and a `TRENDS.md` entry describing what changed and why. Downstream
projects adopt changes by running `harness update`. There is no live network curation in
v1; "latest" means "latest release the author cut." This keeps updates deterministic and
reviewable.

## Error handling

- `init` into a non-empty, already-harnessed project: detect via `doctor`, refuse to
  overwrite User-Layer files, offer `update` instead.
- `update apply` always backs up before writing; any failure mid-apply is recoverable via
  `rollback`.
- Unknown CLI in `add-cli`: list available adapters and exit non-zero.
- All status commands (`check`, `doctor`) emit JSON and never modify the filesystem.

## Testing strategy

Integration-first (per the author's global CLAUDE.md preference over unit tests):

1. **`init` matrix.** Run `init` into a temp dir for each adapter; assert the generated
   tree (pointer file present and pointing to `AGENTS.md`, skill dir populated).
2. **`update` safety.** Scaffold v1, simulate a v2 release, run `apply`; assert every
   `user`-tagged file is byte-identical and `system` files updated.
3. **`rollback`.** After an `apply`, `rollback` restores the prior tree exactly.
4. **`doctor`.** Reports correct JSON for fresh, installed, and drifted projects.
5. **`--terminal`.** Asserts terminal files land only when the flag is passed.

## Build sequence (phases)

1. **Repo skeleton + canonical core.** `templates/core/AGENTS.md`, memory, one starter
   skill, `manifest.json`, `VERSION`, the harness's own self-pointers.
2. **CLI + `init` + adapters.** `bin/harness.mjs`, `registry.mjs`, `_base.mjs`, and the
   first two adapters (claude, codex). Auto-detect + `--all`.
3. **Remaining adapters.** gemini, opencode, qwen, copilot.
4. **Update system + data contract.** `update.mjs`, backup/rollback, manifest enforcement.
5. **`doctor`.** Install verification with JSON output.
6. **Terminal module.** WezTerm/tmux/nvim/voice behind `--terminal`.
7. **Tests + docs + publish.** Integration tests, README, npm publish metadata.

Each phase is independently shippable; the harness is usable after phase 2.

## Decisions resolved (defaults; override on review)

- **Terminal env is opt-in** via `--terminal`, not installed by default.
- **`init` auto-detects CLIs** present in the project/machine; `--all` forces every
  adapter.
- **Curation is manual** in v1; the scheduled trend-scanner is a deferred phase.

## References (to curate into the skills library)

- agentskills.io — open agent skill standard (already used in `career-ops`)
- vercel-labs/skills — `npx skills` CLI
- Source workflow video (chapters): global/project memory, skills and their pitfalls,
  voice input, agent ergonomics, planning artifacts, validating changes, long-running
  tasks, parallel worktrees + agents, "first mate", "captain's mindset"
- Author's prior harnesses to mine for conventions: `hermes` (.codex, OPENCODE.md,
  pre-commit/semgrep/gitleaks), `boulder-coach` (.claude/skills, agents, LOOP.md,
  worktrees), `career-ops` (update-system, data contract, multi-CLI skill dirs)
