// `harness doctor` — verify a project's harness install. JSON output, never mutates.
//
// Split into a PURE evaluator (evaluateDoctor) and a thin reader (doctor) that gathers
// filesystem facts through the injected IO and hands them to the evaluator.

import { join } from 'node:path';
import { realIO } from './io.mjs';
import { adapterByName } from './registry.mjs';

/** Pure: compute the health report from already-gathered facts. */
export function evaluateDoctor({ install, repoVersion, agentsExists, pointerMissing }) {
  if (!install) {
    return {
      installed: false,
      missing: ['.agent-harness/install.json'],
      message: 'not a harnessed project — run `harness init`',
    };
  }

  const missing = [];
  if (!agentsExists) missing.push('AGENTS.md');
  missing.push(...pointerMissing);

  const drift = install.version !== repoVersion
    ? [{ kind: 'version', local: install.version, available: repoVersion }]
    : [];

  return {
    installed: true,
    version: install.version,
    available: repoVersion,
    adapters: install.adapters || [],
    skills: install.skills || [],
    terminal: !!install.terminal,
    missing,
    drift,
    healthy: missing.length === 0,
  };
}

/** Reader: gather facts via IO, then evaluate. */
export function doctor(cwd, io = realIO()) {
  const installRaw = io.readFile(join(cwd, '.agent-harness', 'install.json'));
  const repoVersion = (io.readFile(join(io.root, 'VERSION')) || '0.0.0').trim();
  const install = installRaw ? JSON.parse(installRaw) : null;

  const agentsExists = io.exists(join(cwd, 'AGENTS.md'));
  const pointerMissing = [];
  for (const name of install?.adapters || []) {
    const a = adapterByName(name);
    if (a?.pointerFile && !io.exists(join(cwd, a.pointerFile))) pointerMissing.push(a.pointerFile);
  }

  return evaluateDoctor({ install, repoVersion, agentsExists, pointerMissing });
}
