// Curated skill installation, delegated to the `npx skills` ecosystem (70+ agents).
//
// We do not reimplement per-agent skill placement — `npx skills` already does it. We just
// drive it with the curated list from harness.config.json. The spawn call goes through the
// injected IO so it can be exercised without touching the network in tests.

import { join } from 'node:path';
import { realIO } from './io.mjs';
import { log } from './log.mjs';

/** Load the curated config (skills + tools + terminal). */
export function loadConfig(io = realIO()) {
  const raw = io.readFile(join(io.root, 'harness.config.json'));
  if (!raw) throw new Error('harness.config.json not found');
  return JSON.parse(raw);
}

/** Build the `npx skills add` argv for one curated skill entry. Pure. */
export function skillAddArgs(entry) {
  const args = ['--yes', 'skills', 'add', entry.source];
  if (entry.skill) args.push('--skill', entry.skill);
  return args;
}

/**
 * Install the curated skills into a target project via `npx skills`.
 * Best-effort: a single failure is reported, never thrown.
 */
export function installSkills(cwd, io = realIO(), { dryRun = false } = {}) {
  const { skills } = loadConfig(io);
  const report = [];
  for (const entry of skills) {
    const args = skillAddArgs(entry);
    const printable = `npx ${args.join(' ')}`;
    if (dryRun) {
      log.step(`[dry-run] ${printable}`);
      report.push({ name: entry.name, status: 'skipped', cmd: printable });
      continue;
    }
    log.step(`installing skill: ${entry.name}  (${entry.chapter})`);
    const res = io.spawn('npx', args, { cwd, stdio: 'inherit' });
    const status = res.status === 0 ? 'installed' : 'failed';
    if (status === 'failed') log.warn(`skill ${entry.name} did not install (npx skills exit ${res.status})`);
    report.push({ name: entry.name, status, cmd: printable });
  }
  return report;
}
