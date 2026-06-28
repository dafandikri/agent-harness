// PURE planning core. No filesystem, no I/O, no logging — only decisions.
//
// Everything here is a pure function: same inputs always yield the same output, and there
// are no side effects. That makes every branch trivially testable and resistant to silent
// mutation. The orchestrator (init.mjs) turns these decisions into real writes through an
// injected IO; the CLI turns them into log lines.

/** @returns {'not-installed'|'up-to-date'|'update-available'} */
export function versionStatus(local, remote) {
  if (local == null) return 'not-installed';
  return local === remote ? 'up-to-date' : 'update-available';
}

/** Which adapters to target: all of them, or only the detected ones. */
export function selectTargets(adapters, { all, detected }) {
  return all ? adapters : detected;
}

/** Decide whether to write the canonical AGENTS.md. */
export function planAgents({ exists, force }) {
  if (exists && !force) return { action: 'skip', reason: 'exists (User Layer)' };
  return { action: 'write', reason: exists ? 'forced' : 'absent' };
}

/** Decide what to do for one CLI adapter's root/pointer file. */
export function planPointer(adapter, { exists, force }) {
  if (!adapter.pointerFile) return { action: 'native', file: null, adapter };
  if (exists && !force) return { action: 'skip', file: adapter.pointerFile, adapter };
  return { action: 'write', file: adapter.pointerFile, adapter };
}

/** Decide whether to copy a starter directory (skills/commands/specs/memory). */
export function planStarter(starter) {
  return { action: starter.hasFiles ? 'copy' : 'skip', sub: starter.sub, dest: starter.dest };
}

/**
 * Compose the full init plan as a list of typed steps plus the install metadata.
 * Pure: callers pass `exists(relPath)` and pre-resolved `detected`/`starters`.
 */
export function planInit({ version, opts, adapters, detected, exists, starters, now = () => new Date() }) {
  const targets = selectTargets(adapters, { all: opts.all, detected });
  const steps = [];

  steps.push({ kind: 'agents', ...planAgents({ exists: exists('AGENTS.md'), force: opts.force }) });

  for (const adapter of targets) {
    const decision = planPointer(adapter, {
      exists: adapter.pointerFile ? exists(adapter.pointerFile) : false,
      force: opts.force,
    });
    steps.push({ kind: 'pointer', name: adapter.name, ...decision });
  }

  for (const starter of starters) {
    steps.push({ kind: 'starter', ...planStarter(starter) });
  }

  // Mirror starter skills into Claude's native dir when Claude is targeted.
  const claudeTargeted = targets.some((a) => a.name === 'claude');
  const skillStarter = starters.find((s) => s.sub === 'skills' && s.hasFiles);
  if (claudeTargeted && skillStarter) {
    steps.push({ kind: 'starter', action: 'copy', sub: 'skills', dest: '.claude/skills' });
  }

  if (opts.skills) steps.push({ kind: 'skills' });
  if (opts.terminal) steps.push({ kind: 'terminal' });
  steps.push({ kind: 'install-meta' });

  const install = {
    version,
    at: now().toISOString(),
    adapters: targets.map((a) => a.name),
    skills: [],
    terminal: !!opts.terminal,
  };

  return { steps, install, targets };
}
