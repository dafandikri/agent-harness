// Unit tests for the PURE planning core. No filesystem, no side effects — just
// data in, decisions out. These pin down every branch of the decision logic.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  versionStatus,
  selectTargets,
  planAgents,
  planPointer,
  planStarter,
  planInit,
} from '../lib/plan.mjs';

test('versionStatus: not installed when local is missing', () => {
  assert.equal(versionStatus(null, '1.0.0'), 'not-installed');
  assert.equal(versionStatus(undefined, '1.0.0'), 'not-installed');
});

test('versionStatus: up-to-date when equal', () => {
  assert.equal(versionStatus('1.0.0', '1.0.0'), 'up-to-date');
});

test('versionStatus: update-available when different', () => {
  assert.equal(versionStatus('1.0.0', '1.1.0'), 'update-available');
});

test('selectTargets: --all returns every adapter', () => {
  const adapters = [{ name: 'a' }, { name: 'b' }];
  assert.deepEqual(selectTargets(adapters, { all: true, detected: [] }), adapters);
});

test('selectTargets: default returns only detected', () => {
  const adapters = [{ name: 'a' }, { name: 'b' }];
  const detected = [adapters[0]];
  assert.deepEqual(selectTargets(adapters, { all: false, detected }), detected);
});

test('planAgents: writes when absent', () => {
  assert.equal(planAgents({ exists: false, force: false }).action, 'write');
});

test('planAgents: skips when present and not forced', () => {
  assert.equal(planAgents({ exists: true, force: false }).action, 'skip');
});

test('planAgents: writes when present but forced', () => {
  assert.equal(planAgents({ exists: true, force: true }).action, 'write');
});

test('planPointer: native CLI (no pointer file) needs no write', () => {
  const r = planPointer({ name: 'codex', pointerFile: null }, { exists: false, force: false });
  assert.equal(r.action, 'native');
});

test('planPointer: writes pointer when absent', () => {
  const r = planPointer({ name: 'claude', pointerFile: 'CLAUDE.md' }, { exists: false, force: false });
  assert.equal(r.action, 'write');
  assert.equal(r.file, 'CLAUDE.md');
});

test('planPointer: skips existing pointer unless forced', () => {
  const a = { name: 'claude', pointerFile: 'CLAUDE.md' };
  assert.equal(planPointer(a, { exists: true, force: false }).action, 'skip');
  assert.equal(planPointer(a, { exists: true, force: true }).action, 'write');
});

test('planStarter: copies when source has files, skips when empty', () => {
  assert.equal(planStarter({ sub: 'skills', dest: '.agents/skills', hasFiles: true }).action, 'copy');
  assert.equal(planStarter({ sub: 'skills', dest: '.agents/skills', hasFiles: false }).action, 'skip');
});

test('planInit: composes a full deterministic plan', () => {
  const adapters = [
    { name: 'claude', pointerFile: 'CLAUDE.md' },
    { name: 'codex', pointerFile: null },
  ];
  const plan = planInit({
    version: '0.1.0',
    opts: { all: true, terminal: true, skills: false, force: false },
    adapters,
    detected: [],
    exists: () => false,
    starters: [{ sub: 'skills', dest: '.agents/skills', hasFiles: true }],
  });

  // records the resolved adapters in install metadata
  assert.deepEqual(plan.install.adapters, ['claude', 'codex']);
  assert.equal(plan.install.version, '0.1.0');
  assert.equal(plan.install.terminal, true);

  const kinds = plan.steps.map((s) => s.kind);
  assert.ok(kinds.includes('agents'), 'plans AGENTS.md');
  assert.ok(kinds.includes('pointer'), 'plans pointer');
  assert.ok(kinds.includes('starter'), 'plans starter copy');
  assert.ok(kinds.includes('terminal'), 'plans terminal when flagged');
  assert.ok(kinds.includes('install-meta'), 'plans install metadata');
});

test('planInit: no detected adapters and not --all yields no pointer steps', () => {
  const plan = planInit({
    version: '0.1.0',
    opts: { all: false, terminal: false, skills: false, force: false },
    adapters: [{ name: 'claude', pointerFile: 'CLAUDE.md' }],
    detected: [],
    exists: () => false,
    starters: [],
  });
  assert.ok(!plan.steps.some((s) => s.kind === 'pointer'), 'no pointers without detection');
  assert.ok(!plan.steps.some((s) => s.kind === 'terminal'), 'no terminal without flag');
});

test('planInit: mirrors skills into claude dir when claude is targeted', () => {
  const plan = planInit({
    version: '0.1.0',
    opts: { all: true, terminal: false, skills: false, force: false },
    adapters: [{ name: 'claude', pointerFile: 'CLAUDE.md' }],
    detected: [],
    exists: () => false,
    starters: [{ sub: 'skills', dest: '.agents/skills', hasFiles: true }],
  });
  assert.ok(
    plan.steps.some((s) => s.kind === 'starter' && s.dest === '.claude/skills'),
    'mirrors to .claude/skills',
  );
});
