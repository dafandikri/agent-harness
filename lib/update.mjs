// `harness update` — check / apply / rollback against the curated release.
//
// Data contract (lifted from career-ops): only the System Layer is regenerated. The User
// Layer — the project's own AGENTS.md body, its memory, user-authored skills — is never
// touched. System files: per-CLI pointer files and the harness's bundled starters.

import { join } from 'node:path';
import { realIO } from './io.mjs';
import { log, c } from './log.mjs';
import { adapterByName, pointerBody } from './registry.mjs';
import { versionStatus } from './plan.mjs';
import { init } from './init.mjs';

const repoVersion = (io) => (io.readFile(join(io.root, 'VERSION')) || '0.0.0').trim();

function loadInstall(cwd, io) {
  const raw = io.readFile(join(cwd, '.agent-harness', 'install.json'));
  return raw ? JSON.parse(raw) : null;
}

/** Non-destructive: report whether a newer curated release is available. */
export function check(cwd, io = realIO()) {
  const install = loadInstall(cwd, io);
  const local = install ? install.version : null;
  const remote = repoVersion(io);
  const status = versionStatus(local, remote);
  return status === 'not-installed' ? { status } : { status, local, remote };
}

/** Back up the System Layer, then regenerate it from the current templates. */
export function apply(cwd, io = realIO()) {
  const install = loadInstall(cwd, io);
  if (!install) {
    log.err('not a harnessed project — run `harness init` first');
    return { ok: false };
  }
  const stamp = io.now().toISOString().replace(/[:.]/g, '-');
  const backupDir = join(cwd, '.agent-harness', 'backups', stamp);

  // Back up pointer files + install metadata (the System Layer we are about to rewrite).
  for (const name of install.adapters || []) {
    const a = adapterByName(name);
    if (a?.pointerFile && io.exists(join(cwd, a.pointerFile))) {
      io.copy(join(cwd, a.pointerFile), join(backupDir, a.pointerFile));
    }
  }
  io.copy(join(cwd, '.agent-harness', 'install.json'), join(backupDir, 'install.json'));
  log.ok(`backed up System Layer → .agent-harness/backups/${stamp}`);

  // Regenerate System Layer only. AGENTS.md is User Layer → init's force:false leaves it.
  for (const name of install.adapters || []) {
    const a = adapterByName(name);
    if (a?.pointerFile) io.writeFile(join(cwd, a.pointerFile), pointerBody(a.name));
  }
  init(cwd, { all: false, skills: false, force: false, dryRun: false }, io);
  log.info(c.green(`updated to ${repoVersion(io)} (User Layer untouched)`));
  return { ok: true, backup: stamp, version: repoVersion(io) };
}

/** Restore the most recent backup. */
export function rollback(cwd, io = realIO()) {
  const backupsRoot = join(cwd, '.agent-harness', 'backups');
  const stamps = io.readdir(backupsRoot).sort();
  const latest = stamps[stamps.length - 1];
  if (!latest) {
    log.err('no backups to roll back to');
    return { ok: false };
  }
  const from = join(backupsRoot, latest);
  for (const entry of io.readdir(from)) {
    const dest = entry === 'install.json' ? join(cwd, '.agent-harness', 'install.json') : join(cwd, entry);
    io.copy(join(from, entry), dest);
  }
  log.ok(`rolled back to ${latest}`);
  return { ok: true, restored: latest };
}
