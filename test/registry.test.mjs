// Registry detection is branch-heavy (project dir OR home dir, per CLI). We inject a fake
// `exists` predicate so every branch is deterministic — no dependence on the real machine.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';

import { adapters, adapterByName, detectAdapters, pointerBody } from '../lib/registry.mjs';

test('every adapter has the required shape', () => {
  for (const a of adapters) {
    assert.equal(typeof a.name, 'string');
    assert.equal(typeof a.detect, 'function');
    assert.ok('pointerFile' in a);
  }
});

test('detect: claude found via project .claude dir', () => {
  const exists = (p) => p === join('/proj', '.claude');
  assert.equal(adapterByName('claude').detect('/proj', exists, '/home'), true);
  assert.equal(adapterByName('gemini').detect('/proj', exists, '/home'), false);
});

test('detect: codex found via home ~/.codex dir', () => {
  const exists = (p) => p === join('/home', '.codex');
  assert.equal(adapterByName('codex').detect('/proj', exists, '/home'), true);
});

test('detectAdapters: filters by injected io', () => {
  const io = { exists: (p) => p === join('/proj', '.claude'), homeDir: '/home' };
  const found = detectAdapters('/proj', io);
  assert.deepEqual(found.map((a) => a.name), ['claude']);
});

test('detectAdapters: none detected returns empty', () => {
  const io = { exists: () => false, homeDir: '/home' };
  assert.deepEqual(detectAdapters('/proj', io), []);
});

test('pointerBody: imports AGENTS.md and names the CLI', () => {
  const body = pointerBody('gemini');
  assert.match(body, /gemini/);
  assert.match(body, /@AGENTS\.md/);
});
