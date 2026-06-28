# Global Memory (apply to your user-level agent config)

> Copy the parts you want into your machine-global instruction file
> (`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, etc.). These are preferences that should
> hold across *every* project. Keep them short — global memory is loaded into every
> session, so every line costs context.

## Identity & preferences

- Who you are working with, role, expertise level.
- Communication style: concise and actionable.
- Complexity in sizes (S/M/L/XL), never time estimates.

## Non-negotiables

- Never use `any` in TypeScript; never skip type hints in Python.
- Prefer integration tests over unit tests.
- Prefer editing existing files over creating new ones.
- Never auto-commit / auto-push / auto-PR without an explicit request.

## Package managers

- JavaScript/TypeScript: pnpm. Python: uv.
