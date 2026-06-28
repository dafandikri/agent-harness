// Branch-closing unit tests driven by a FAKE IO. Because every side effect goes through
// the injected `io`, we can exercise install/update/skills logic with zero network and zero
// real filesystem — deterministically hitting each branch.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { skillAddArgs, installSkills, loadConfig } from '../lib/skills.mjs';
import { check, apply, rollback } from '../lib/update.mjs';
import { init } from '../lib/init.mjs';
import { doctor } from '../lib/doctor.mjs';
import { planInit } from '../lib/plan.mjs';

const CONFIG = JSON.stringify({
  skills: [
    { name: 'lavish', source: 'kunchenguid/lavish-axi', skill: 'lavish', chapter: 'planning' },
    { name: 'no-mistakes', source: 'kunchenguid/no-mistakes', chapter: 'validation' },
  ],
  tools: [],
  terminal: [],
});

/** Fake IO with path-aware reads. Override any method per test. */
function fakeIO(over = {}) {
  return {
    homeDir: '/home',
    root: '/root',
    exists: () => false,
    readFile: (p) => {
      if (p.endsWith('harness.config.json')) return CONFIG;
      if (p.endsWith('VERSION')) return '0.2.0\n';
      return null;
    },
    writeFile: () => {},
    copy: () => {},
    mkdirp: () => {},
    readdir: () => [],
    isDir: () => false,
    isEmptyDir: () => true,
    spawn: () => ({ status: 0 }),
    now: () => new Date('2026-06-28T00:00:00.000Z'),
    ...over,
  };
}

// ---- skills ----

test('skillAddArgs: includes --skill only when present', () => {
  assert.deepEqual(skillAddArgs({ source: 'a/b', skill: 'x' }), ['--yes', 'skills', 'add', 'a/b', '--skill', 'x']);
  assert.deepEqual(skillAddArgs({ source: 'a/b' }), ['--yes', 'skills', 'add', 'a/b']);
});

test('loadConfig: throws a clear error when config is missing', () => {
  const io = fakeIO({ readFile: () => null });
  assert.throws(() => loadConfig(io), /harness\.config\.json not found/);
});

test('installSkills: dry-run skips every skill', () => {
  const report = installSkills('/proj', fakeIO(), { dryRun: true });
  assert.deepEqual(report.map((r) => r.status), ['skipped', 'skipped']);
});

test('installSkills: reports installed vs failed from spawn status', () => {
  let call = 0;
  const io = fakeIO({ spawn: () => ({ status: call++ === 0 ? 0 : 1 }) });
  const report = installSkills('/proj', io, {});
  assert.deepEqual(report.map((r) => r.status), ['installed', 'failed']);
});

// ---- update ----

test('check: not-installed when no install metadata', () => {
  assert.deepEqual(check('/proj', fakeIO()), { status: 'not-installed' });
});

test('check: repoVersion falls back to 0.0.0 when VERSION is unreadable', () => {
  const io = fakeIO({ readFile: (p) => (p.endsWith('install.json') ? '{"version":"0.0.0"}' : null) });
  assert.equal(check('/proj', io).status, 'up-to-date');
});

test('check: up-to-date and update-available', () => {
  const upToDate = fakeIO({ readFile: (p) => (p.endsWith('install.json') ? '{"version":"0.2.0"}' : '0.2.0') });
  assert.equal(check('/proj', upToDate).status, 'up-to-date');
  const stale = fakeIO({ readFile: (p) => (p.endsWith('install.json') ? '{"version":"0.1.0"}' : '0.2.0') });
  assert.equal(check('/proj', stale).status, 'update-available');
});

test('apply: refuses when project is not harnessed', () => {
  assert.deepEqual(apply('/proj', fakeIO({ readFile: () => null })), { ok: false });
});

test('apply: backs up and regenerates, reporting the new version', () => {
  const writes = [];
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.1.0","adapters":["claude"]}';
      if (p.endsWith('VERSION')) return '0.2.0';
      return null;
    },
    exists: () => true,
    writeFile: (p) => writes.push(p),
    copy: () => {},
  });
  const res = apply('/proj', io);
  assert.equal(res.ok, true);
  assert.equal(res.version, '0.2.0');
  assert.ok(writes.some((p) => p.endsWith('CLAUDE.md')), 'regenerated the pointer');
});

test('apply: backup skips a pointer file that is not present on disk', () => {
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.1.0","adapters":["claude"]}';
      if (p.endsWith('VERSION')) return '0.2.0';
      return null;
    },
    exists: () => false, // pointer absent at backup time
  });
  assert.equal(apply('/proj', io).ok, true, 'absent pointer is simply not backed up');
});

test('rollback: fails cleanly when there are no backups', () => {
  assert.deepEqual(rollback('/proj', fakeIO({ readdir: () => [] })), { ok: false });
});

test('rollback: restores the latest backup', () => {
  const copies = [];
  const io = fakeIO({
    readdir: (p) => (p.endsWith('backups') ? ['2026-01-01', '2026-02-02'] : ['CLAUDE.md', 'install.json']),
    copy: (src, dest) => copies.push(dest),
  });
  const res = rollback('/proj', io);
  assert.equal(res.ok, true);
  assert.equal(res.restored, '2026-02-02');
  assert.ok(copies.some((p) => p.endsWith('install.json')), 'restored install.json');
});

// ---- init orchestrator branches ----

test('init: dry-run performs no writes', () => {
  const writes = [];
  const io = fakeIO({ writeFile: (p) => writes.push(p), copy: (s, d) => writes.push(d) });
  init('/proj', { all: true, terminal: true, skills: true, dryRun: true }, io);
  assert.equal(writes.length, 0, 'nothing written under --dry-run');
});

test('init: warns and writes nothing extra when no CLI detected', () => {
  const io = fakeIO({ exists: () => false });
  const install = init('/proj', { all: false }, io);
  assert.deepEqual(install.adapters, [], 'no adapters targeted');
});

test('init: falls back to version 0.0.0 when VERSION is unreadable', () => {
  const io = fakeIO({ readFile: () => null });
  const install = init('/proj', { all: true }, io);
  assert.equal(install.version, '0.0.0');
});

test('init: detected adapter (no --all) proceeds without the no-CLI warning', () => {
  const io = fakeIO({ exists: (p) => p.endsWith('/.claude') }); // claude detected
  const install = init('/proj', { all: false }, io);
  assert.deepEqual(install.adapters, ['claude'], 'detected adapter targeted');
});

test('init: skills + terminal steps execute with real (fake) IO', () => {
  const io = fakeIO({ spawn: () => ({ status: 0 }) });
  const install = init('/proj', { all: true, terminal: true, skills: true }, io);
  assert.equal(install.terminal, true);
  assert.equal(install.skills.length, 2, 'curated skills recorded');
});

// ---- doctor reader branches ----

test('doctor reader: native adapters skip the pointer check, missing pointers are flagged', () => {
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.2.0","adapters":["claude","codex"]}';
      if (p.endsWith('VERSION')) return '0.2.0';
      return null;
    },
    exists: (p) => p.endsWith('AGENTS.md'), // AGENTS present, CLAUDE.md missing
  });
  const r = doctor('/proj', io);
  assert.deepEqual(r.missing, ['CLAUDE.md'], 'codex (native) ignored, claude pointer flagged');
});

test('doctor reader: tolerates missing VERSION and unknown/native adapters', () => {
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.0.0","adapters":["claude","codex","bogus"]}';
      if (p.endsWith('VERSION')) return null; // exercises the '0.0.0' fallback
      return null;
    },
    exists: (p) => p.endsWith('AGENTS.md'),
  });
  const r = doctor('/proj', io);
  assert.deepEqual(r.missing, ['CLAUDE.md'], 'native + unknown adapters ignored');
  assert.equal(r.drift.length, 0, 'fallback version matches install version');
});

test('apply: handles install metadata with no adapters array', () => {
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.1.0"}';
      if (p.endsWith('VERSION')) return '0.2.0';
      return null;
    },
  });
  assert.equal(apply('/proj', io).ok, true, 'no adapters loop is a no-op, still succeeds');
});

test('apply: skips native + unknown adapters during backup and regenerate', () => {
  const writes = [];
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.1.0","adapters":["claude","codex","bogus"]}';
      if (p.endsWith('VERSION')) return '0.2.0';
      return null;
    },
    exists: () => true,
    writeFile: (p) => writes.push(p),
  });
  const res = apply('/proj', io);
  assert.equal(res.ok, true);
  assert.ok(writes.some((p) => p.endsWith('CLAUDE.md')), 'claude pointer regenerated');
  assert.ok(!writes.some((p) => p.endsWith('codex.md')), 'codex (native) has no pointer');
});

// ---- plan extra branch ----

test('planInit: claude targeted but no skills starter does not mirror', () => {
  const plan = planInit({
    version: '0.1.0',
    opts: { all: true, force: false },
    adapters: [{ name: 'claude', pointerFile: 'CLAUDE.md' }],
    detected: [],
    exists: () => false,
    starters: [{ sub: 'commands', dest: '.agents/commands', hasFiles: true }],
  });
  assert.ok(!plan.steps.some((s) => s.dest === '.claude/skills'), 'no mirror without skills starter');
});
