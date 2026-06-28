// Pure tests for the doctor evaluator: given facts (install metadata, repo version, what
// files are missing) it computes a health report with no filesystem access.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDoctor } from '../lib/doctor.mjs';

test('evaluateDoctor: not installed when metadata absent', () => {
  const r = evaluateDoctor({ install: null, repoVersion: '0.1.0', agentsExists: false, pointerMissing: [] });
  assert.equal(r.installed, false);
  assert.ok(r.missing.includes('.agent-harness/install.json'));
});

test('evaluateDoctor: healthy when nothing missing and versions match', () => {
  const install = { version: '0.1.0', adapters: ['claude'], skills: [], terminal: false };
  const r = evaluateDoctor({ install, repoVersion: '0.1.0', agentsExists: true, pointerMissing: [] });
  assert.equal(r.installed, true);
  assert.equal(r.healthy, true);
  assert.equal(r.drift.length, 0);
});

test('evaluateDoctor: reports missing AGENTS.md and pointers', () => {
  const install = { version: '0.1.0', adapters: ['claude'], skills: [], terminal: false };
  const r = evaluateDoctor({ install, repoVersion: '0.1.0', agentsExists: false, pointerMissing: ['CLAUDE.md'] });
  assert.deepEqual(r.missing, ['AGENTS.md', 'CLAUDE.md']);
  assert.equal(r.healthy, false);
});

test('evaluateDoctor: reports version drift', () => {
  const install = { version: '0.1.0', adapters: [], skills: [], terminal: true };
  const r = evaluateDoctor({ install, repoVersion: '0.2.0', agentsExists: true, pointerMissing: [] });
  assert.equal(r.drift.length, 1);
  assert.deepEqual(r.drift[0], { kind: 'version', local: '0.1.0', available: '0.2.0' });
  assert.equal(r.terminal, true);
});

test('evaluateDoctor: tolerates install metadata without optional arrays', () => {
  const r = evaluateDoctor({ install: { version: '0.1.0' }, repoVersion: '0.1.0', agentsExists: true, pointerMissing: [] });
  assert.deepEqual(r.adapters, []);
  assert.deepEqual(r.skills, []);
  assert.equal(r.terminal, false);
});
