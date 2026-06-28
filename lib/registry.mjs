// The CLI adapter registry — the model-agnostic core.
//
// Each adapter is the minimal knowledge needed to host the canonical AGENTS.md content
// inside one AI coding CLI:
//   - name        : identifier
//   - pointerFile : the file this CLI reads for root instructions, when it is NOT AGENTS.md.
//                   null  => the CLI reads AGENTS.md directly, so no pointer is generated.
//   - reads       : human-readable note of what the CLI ultimately reads
//   - detect(cwd, exists, homeDir) : is this CLI in use here? `exists` and `homeDir` are
//                   injected so detection is pure and testable (no hidden fs/os access).
//
// Skill *installation* is delegated to `npx skills` (see lib/skills.mjs), which already
// targets 70+ agents. Adapters here only cover root memory/pointer files.
//
// To support a new CLI: add one entry. No canonical content changes.

import { join } from 'node:path';

/** Thin pointer body for CLIs whose root file is not AGENTS.md. */
export function pointerBody(cliName) {
  return `# ${cliName} — project instructions

This project uses a model-agnostic agent layer scaffolded by agent-harness.
The canonical instructions live in [AGENTS.md](./AGENTS.md). Read that file.

@AGENTS.md
`;
}

export const adapters = [
  {
    name: 'claude',
    pointerFile: 'CLAUDE.md',
    reads: 'CLAUDE.md (imports AGENTS.md)',
    detect: (cwd, exists, home) => exists(join(cwd, '.claude')) || exists(join(home, '.claude')),
  },
  {
    name: 'codex',
    pointerFile: null,
    reads: 'AGENTS.md (native)',
    detect: (cwd, exists, home) => exists(join(cwd, '.codex')) || exists(join(home, '.codex')),
  },
  {
    name: 'gemini',
    pointerFile: 'GEMINI.md',
    reads: 'GEMINI.md (points to AGENTS.md)',
    detect: (cwd, exists, home) => exists(join(cwd, '.gemini')) || exists(join(home, '.gemini')),
  },
  {
    name: 'opencode',
    pointerFile: null,
    reads: 'AGENTS.md (native)',
    detect: (cwd, exists, home) => exists(join(cwd, '.opencode')) || exists(join(home, '.config/opencode')),
  },
  {
    name: 'pi',
    pointerFile: null,
    reads: 'AGENTS.md (native)',
    detect: (cwd, exists, home) => exists(join(cwd, '.pi')) || exists(join(home, '.pi')),
  },
  {
    name: 'qwen',
    pointerFile: 'QWEN.md',
    reads: 'QWEN.md (points to AGENTS.md)',
    detect: (cwd, exists, home) => exists(join(cwd, '.qwen')) || exists(join(home, '.qwen')),
  },
  {
    name: 'copilot',
    pointerFile: '.github/copilot-instructions.md',
    reads: '.github/copilot-instructions.md (points to AGENTS.md)',
    detect: (cwd, exists, home) => exists(join(cwd, '.github')),
  },
];

/** Adapters detected as in-use for `cwd`, using the injected IO. */
export function detectAdapters(cwd, io) {
  return adapters.filter((a) => a.detect(cwd, io.exists, io.homeDir));
}

export function adapterByName(name) {
  return adapters.find((a) => a.name === name);
}
