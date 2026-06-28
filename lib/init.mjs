// `harness init` — scaffold the model-agnostic agent layer into a target project.
//
// This is a thin ORCHESTRATOR: it gathers facts via the injected IO, asks the pure planner
// (plan.mjs) what to do, then performs the resulting steps. All decisions live in plan.mjs;
// all side effects go through `io`. That separation is what makes the logic 100% testable.

import { join } from 'node:path';
import { realIO } from './io.mjs';
import { log, c } from './log.mjs';
import { adapters, detectAdapters, pointerBody } from './registry.mjs';
import { planInit } from './plan.mjs';
import { installSkills } from './skills.mjs';

const STARTERS = [
  { sub: 'skills', dest: '.agents/skills' },
  { sub: 'commands', dest: '.agents/commands' },
  { sub: 'specs', dest: 'docs/specs' },
  { sub: 'memory', dest: '.agent-harness/memory' },
];

export function init(cwd, opts = {}, io = realIO()) {
  const o = { all: false, terminal: false, skills: false, force: false, dryRun: false, ...opts };
  const core = join(io.root, 'templates', 'core');
  const version = (io.readFile(join(io.root, 'VERSION')) || '0.0.0').trim();

  log.info(c.bold(`agent-harness ${version} → ${cwd}`));

  const detected = detectAdapters(cwd, io);
  const starters = STARTERS.map((s) => ({ ...s, hasFiles: !io.isEmptyDir(join(core, s.sub)) }));
  const { steps, install } = planInit({
    version,
    opts: o,
    adapters,
    detected,
    exists: (rel) => io.exists(join(cwd, rel)),
    starters,
    now: io.now,
  });

  if (o.all === false && detected.length === 0) {
    log.warn('no AI CLI detected — use --all to generate pointers for every adapter');
  }

  for (const step of steps) HANDLERS[step.kind](step, { cwd, core, io, o, install });

  log.info(c.green('\nDone.') + ` Edit ${c.bold('AGENTS.md')} to make it yours; pointers stay in sync.`);
  return install;
}

// Branchless dispatch: planInit only ever emits these kinds, so a direct map lookup
// avoids an unreachable default branch and keeps each effect isolated.
const HANDLERS = {
  agents: (step, { cwd, core, io, o }) => {
    if (step.action === 'skip') return log.warn('AGENTS.md exists — leaving it (User Layer). Use --force to replace.');
    write(io, o, () => io.copy(join(core, 'AGENTS.md'), join(cwd, 'AGENTS.md')), 'AGENTS.md (canonical project memory)');
  },
  pointer: (step, { cwd, io, o }) => {
    if (step.action === 'native') return log.step(`${step.name}: reads AGENTS.md directly (no pointer needed)`);
    if (step.action === 'skip') return log.warn(`${step.file} exists — leaving it. Use --force to regenerate.`);
    write(io, o, () => io.writeFile(join(cwd, step.file), pointerBody(step.name)), `${step.file} → AGENTS.md`);
  },
  starter: (step, { cwd, core, io, o }) => {
    if (step.action === 'skip') return;
    write(io, o, () => io.copy(join(core, step.sub), join(cwd, step.dest)), `starter ${step.sub} → ${step.dest}`);
  },
  skills: (_step, { cwd, io, o, install }) => {
    install.skills = installSkills(cwd, io, { dryRun: o.dryRun }).map((r) => ({ name: r.name, status: r.status }));
  },
  terminal: (_step, { cwd, io, o }) => {
    const dest = join(cwd, '.agent-harness', 'terminal');
    write(io, o, () => io.copy(join(io.root, 'templates', 'terminal'), dest), 'terminal env staged at .agent-harness/terminal');
  },
  'install-meta': (_step, { cwd, io, o, install }) => {
    const dest = join(cwd, '.agent-harness', 'install.json');
    write(io, o, () => io.writeFile(dest, JSON.stringify(install, null, 2) + '\n'), '.agent-harness/install.json');
  },
};

/** Perform a write effect, or log it under --dry-run. */
function write(io, o, effect, label) {
  if (o.dryRun) return log.step(`[dry-run] ${label}`);
  effect();
  log.ok(label);
}
