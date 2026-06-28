// Mutation-hardening tests. Stryker flagged behavior that the happy-path tests didn't pin
// down: detection for every adapter (not just claude/codex), exact written paths, exact
// decision reasons, and the user-facing messages. Each assertion here kills a class of
// surviving mutants.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';

import { adapters, adapterByName, pointerBody } from '../lib/registry.mjs';
import { planAgents, planPointer, planStarter, selectTargets, versionStatus } from '../lib/plan.mjs';
import { init } from '../lib/init.mjs';
import { check, apply, rollback } from '../lib/update.mjs';
import { installSkills } from '../lib/skills.mjs';

// Expected detection directories per adapter (project dir, and home dir where applicable).
const DETECT = {
  claude: { proj: '.claude', home: '.claude' },
  codex: { proj: '.codex', home: '.codex' },
  gemini: { proj: '.gemini', home: '.gemini' },
  opencode: { proj: '.opencode', home: '.config/opencode' },
  pi: { proj: '.pi', home: '.pi' },
  qwen: { proj: '.qwen', home: '.qwen' },
  copilot: { proj: '.github', home: null },
};

function captureConsole(fn) {
  const lines = [];
  const { log, error } = console;
  console.log = (m) => lines.push(String(m));
  console.error = (m) => lines.push(String(m));
  try {
    fn();
  } finally {
    console.log = log;
    console.error = error;
  }
  return lines.join('\n');
}

function fakeIO(over = {}) {
  return {
    homeDir: '/home', root: '/root',
    exists: () => false,
    readFile: (p) => (p.endsWith('VERSION') ? '0.2.0' : null),
    writeFile: () => {}, copy: () => {}, mkdirp: () => {},
    readdir: () => [], isDir: () => false, isEmptyDir: () => true,
    spawn: () => ({ status: 0 }), now: () => new Date('2026-06-28T00:00:00.000Z'),
    ...over,
  };
}

test('detect: every adapter is found via its exact project directory only', () => {
  for (const a of adapters) {
    const dir = DETECT[a.name].proj;
    const projExists = (p) => p === join('/proj', dir);
    assert.equal(a.detect('/proj', projExists, '/home'), true, `${a.name} via project ${dir}`);
    // A different directory must NOT trigger detection (kills string-literal mutants).
    const wrong = (p) => p === join('/proj', '.somethingelse');
    assert.equal(a.detect('/proj', wrong, '/home'), false, `${a.name} not triggered by wrong dir`);
  }
});

test('detect: home-dir detection works for adapters that support it', () => {
  for (const a of adapters) {
    const home = DETECT[a.name].home;
    if (!home) continue; // copilot has no home-based detection
    const homeExists = (p) => p === join('/home', home);
    // project absent, home present → exercises the `||` right operand (kills && mutant)
    assert.equal(a.detect('/proj', homeExists, '/home'), true, `${a.name} via home ${home}`);
  }
});

test('every adapter exposes its exact reads description', () => {
  const reads = Object.fromEntries(adapters.map((a) => [a.name, a.reads]));
  assert.equal(reads.claude, 'CLAUDE.md (imports AGENTS.md)');
  assert.equal(reads.codex, 'AGENTS.md (native)');
  assert.equal(reads.copilot, '.github/copilot-instructions.md (points to AGENTS.md)');
  assert.equal(adapterByName('qwen').pointerFile, 'QWEN.md');
  assert.equal(adapterByName('pi').pointerFile, null);
});

test('pointerBody contains the canonical import and the CLI name exactly', () => {
  const body = pointerBody('gemini');
  assert.ok(body.includes('# gemini — project instructions'));
  assert.ok(body.includes('[AGENTS.md](./AGENTS.md)'));
  assert.ok(body.trim().endsWith('@AGENTS.md'));
});

test('plan decisions carry exact reasons and shapes', () => {
  assert.deepEqual(planAgents({ exists: false, force: false }), { action: 'write', reason: 'absent' });
  assert.deepEqual(planAgents({ exists: true, force: true }), { action: 'write', reason: 'forced' });
  assert.equal(planAgents({ exists: true, force: false }).reason, 'exists (User Layer)');
  assert.equal(planStarter({ sub: 's', dest: 'd', hasFiles: true }).action, 'copy');
  assert.equal(planStarter({ sub: 's', dest: 'd', hasFiles: false }).action, 'skip');
  assert.equal(planPointer({ name: 'x', pointerFile: null }, { exists: true, force: false }).action, 'native');
  assert.equal(versionStatus('1.0.0', '1.0.1'), 'update-available');
  const all = [{ name: 'a' }];
  assert.equal(selectTargets(all, { all: true, detected: [] }), all);
});

test('init writes each artifact to its exact path', () => {
  const writes = new Map();
  const copies = new Map();
  const io = fakeIO({
    writeFile: (p, c) => writes.set(p, c),
    copy: (s, d) => copies.set(d, s),
  });
  init('/proj', { all: true }, io);

  // pointer + install metadata go through writeFile at precise paths
  assert.ok(writes.has(join('/proj', 'CLAUDE.md')), 'CLAUDE.md path');
  assert.ok(writes.get(join('/proj', 'CLAUDE.md')).includes('@AGENTS.md'), 'CLAUDE.md content');
  assert.ok(writes.has(join('/proj', '.github', 'copilot-instructions.md')), 'copilot path');
  assert.ok(writes.has(join('/proj', '.agent-harness', 'install.json')), 'install.json path');
  // AGENTS.md + starters go through copy
  assert.equal(copies.get(join('/proj', 'AGENTS.md')), join('/root', 'templates', 'core', 'AGENTS.md'));
});

test('init prints the no-CLI warning only when nothing is detected', () => {
  const out = captureConsole(() => init('/proj', { all: false }, fakeIO()));
  assert.ok(out.includes('no AI CLI detected'), 'warns when none detected');
  const out2 = captureConsole(() => init('/proj', { all: true }, fakeIO()));
  assert.ok(!out2.includes('no AI CLI detected'), 'no warning with --all');
});

test('init dry-run announces actions without writing', () => {
  const writes = [];
  const out = captureConsole(() =>
    init('/proj', { all: true, dryRun: true }, fakeIO({ writeFile: (p) => writes.push(p) })),
  );
  assert.equal(writes.length, 0);
  assert.ok(out.includes('[dry-run]'), 'dry-run is announced');
});

test('rollback restores files to their exact destinations and reports the stamp', () => {
  const copies = [];
  const io = fakeIO({
    readdir: (p) => (p.endsWith('backups') ? ['s1', 's2'] : ['CLAUDE.md', 'install.json']),
    copy: (src, dest) => copies.push([src, dest]),
  });
  const out = captureConsole(() => {
    const res = rollback('/proj', io);
    assert.equal(res.restored, 's2', 'restores the latest stamp');
  });
  assert.ok(out.includes('rolled back to s2'), 'reports exact stamp');
  const dests = copies.map(([, d]) => d);
  assert.ok(dests.includes(join('/proj', '.agent-harness', 'install.json')), 'install.json dest');
  assert.ok(dests.includes(join('/proj', 'CLAUDE.md')), 'plain file dest');
  assert.ok(copies.some(([s]) => s === join('/proj', '.agent-harness', 'backups', 's2', 'CLAUDE.md')), 'reads from latest backup');
});

test('apply reports the new version and backs up to a timestamped dir', () => {
  const copies = [];
  const io = fakeIO({
    readFile: (p) => {
      if (p.endsWith('install.json')) return '{"version":"0.1.0","adapters":["claude"]}';
      if (p.endsWith('VERSION')) return '0.2.0';
      return null;
    },
    exists: () => true,
    copy: (src, dest) => copies.push(dest),
  });
  const res = apply('/proj', io);
  assert.equal(res.version, '0.2.0');
  assert.equal(res.backup, '2026-06-28T00-00-00-000Z', 'backup stamp derived from clock');
  assert.ok(copies.some((d) => d.includes(join('.agent-harness', 'backups'))), 'backed up under backups/');
});

test('check returns the precise local/remote pair', () => {
  const io = fakeIO({ readFile: (p) => (p.endsWith('install.json') ? '{"version":"0.1.0"}' : '0.2.0') });
  assert.deepEqual(check('/proj', io), { status: 'update-available', local: '0.1.0', remote: '0.2.0' });
});

const SKILLS_CONFIG = JSON.stringify({
  skills: [{ name: 'lavish', source: 'kunchenguid/lavish-axi', skill: 'lavish', chapter: 'planning' }],
});

test('installSkills dry-run prints the exact npx command', () => {
  const io = fakeIO({ readFile: () => SKILLS_CONFIG });
  const out = captureConsole(() => installSkills('/proj', io, { dryRun: true }));
  assert.ok(out.includes('npx --yes skills add kunchenguid/lavish-axi --skill lavish'), 'exact command line');
});

test('installSkills prints the skill name and chapter, and flags failures', () => {
  const okIO = fakeIO({ readFile: () => SKILLS_CONFIG, spawn: () => ({ status: 0 }) });
  const okOut = captureConsole(() => installSkills('/proj', okIO, {}));
  assert.ok(okOut.includes('installing skill: lavish'), 'announces the skill');
  assert.ok(okOut.includes('planning'), 'includes the chapter');

  const failIO = fakeIO({ readFile: () => SKILLS_CONFIG, spawn: () => ({ status: 1 }) });
  const failOut = captureConsole(() => installSkills('/proj', failIO, {}));
  assert.ok(failOut.includes('did not install'), 'flags failure');
});

test('init announces each artifact it creates by its exact label', () => {
  const out = captureConsole(() => init('/proj', { all: true }, fakeIO()));
  assert.ok(out.includes('AGENTS.md (canonical project memory)'), 'AGENTS label');
  assert.ok(out.includes('CLAUDE.md → AGENTS.md'), 'pointer label');
  assert.ok(out.includes('reads AGENTS.md directly (no pointer needed)'), 'native label');
  assert.ok(out.includes('.agent-harness/install.json'), 'install-meta label');
  assert.ok(out.includes('Done.'), 'completion message');
});

test('init skips an existing AGENTS.md with the User-Layer warning', () => {
  const io = fakeIO({ exists: (p) => p.endsWith('AGENTS.md') });
  const out = captureConsole(() => init('/proj', { all: true }, io));
  assert.ok(out.includes('AGENTS.md exists — leaving it (User Layer)'), 'preserve warning');
});
