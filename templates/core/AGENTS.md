# <PROJECT NAME> — Agent Instructions

> Scaffolded by agent-harness. This is the canonical, model-agnostic instruction file.
> Tool-specific files (`CLAUDE.md`, `GEMINI.md`, …) point here. Edit this file to make it
> yours — it is the project's memory. This file is **User Layer**: `harness update` will
> never overwrite it.

## What we're building

<One paragraph: the product, who it's for, the current milestone.>

## Stack & conventions

- Language / framework: <fill in>
- Package manager: <pnpm | uv | …>
- Tests: <command>. Prefer integration tests over unit tests.
- Lint / format: <command>
- Never use `any` in TypeScript; never skip type hints in Python.

## How to work here (the captain's mindset)

You are crew on this project; the human is the captain. Translate intent into shippable
work, surface trade-offs, and keep the captain focused on strategy — not babysitting.

1. **Plan before building.** For any non-trivial change, write a short plan first. Use the
   `lavish` skill for interactive HTML plans when a visual is clearer than text.
2. **Validate before declaring done.** Run the project's checks. Use the `no-mistakes`
   gate (review → test → docs → lint → PR) before raising a PR. Evidence before claims.
3. **Isolate parallel work** in git worktrees (`treehouse`); coordinate multi-agent work
   through `firstmate`.
4. **Long-running objectives** run under `gnhf` with explicit token/iteration/stop caps.

## Skills

This project uses the open agent-skill ecosystem (`npx skills`). Skills teach you specific
tasks without bloating this file. List what's installed and when to reach for each:

- `lavish` — interactive HTML planning artifacts
- `no-mistakes` — pre-PR quality gate
- <project-specific skills>

## Guardrails

- Never auto-run git operations (commit/push/PR) unless the captain asks.
- Keep this file lean. Move task-specific detail into skills, not here.
- When you learn a durable project fact, record it here or in `.agent-harness/memory/`.
