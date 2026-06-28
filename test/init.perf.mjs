// Load / performance / idempotency tests. A scaffolder's "load" is many projects, many
// repeat runs, and concurrent runs. These assert throughput budgets and — more importantly
// — that repeated and parallel runs stay correct (idempotent, User Layer preserved).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { init } from '../lib/init.mjs';
import { doctor } from '../lib/doctor.mjs';

const read = (p) => readFileSync(p, 'utf8');

/** Silence the harness's stdout/stderr chatter during bulk runs. */
function quiet(fn) {
  const { log, error } = console;
  console.log = () => {};
  console.error = () => {};
  try {
    return fn();
  } finally {
    console.log = log;
    console.error = error;
  }
}

function freshProject() {
  return mkdtempSync(join(tmpdir(), 'harness-perf-'));
}

test('throughput: 50 sequential scaffolds finish within budget and stay healthy', () => {
  const dirs = [];
  const start = performance.now();
  quiet(() => {
    for (let i = 0; i < 50; i++) {
      const cwd = freshProject();
      dirs.push(cwd);
      init(cwd, { all: true });
    }
  });
  const ms = performance.now() - start;
  try {
    for (const cwd of dirs) assert.equal(doctor(cwd).healthy, true);
    assert.ok(ms < 15000, `50 scaffolds took ${ms.toFixed(0)}ms (budget 15000ms)`);
  } finally {
    for (const cwd of dirs) rmSync(cwd, { recursive: true, force: true });
  }
});

test('idempotency: running init twice preserves the User Layer and re-runs cleanly', () => {
  const cwd = freshProject();
  try {
    quiet(() => init(cwd, { all: true }));
    const customized = read(join(cwd, 'AGENTS.md')) + '\n## USER EDIT\n';
    writeFileSync(join(cwd, 'AGENTS.md'), customized);

    // Second run must not clobber the user's AGENTS.md and must not throw.
    quiet(() => init(cwd, { all: true }));
    assert.equal(read(join(cwd, 'AGENTS.md')), customized, 'User Layer preserved across re-init');
    assert.equal(doctor(cwd).healthy, true);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('concurrency: 20 parallel scaffolds into isolated dirs all succeed', async () => {
  const dirs = Array.from({ length: 20 }, freshProject);
  try {
    await Promise.all(
      dirs.map((cwd) => Promise.resolve().then(() => quiet(() => init(cwd, { all: true })))),
    );
    for (const cwd of dirs) {
      assert.ok(existsSync(join(cwd, 'AGENTS.md')));
      assert.equal(doctor(cwd).healthy, true);
    }
  } finally {
    for (const cwd of dirs) rmSync(cwd, { recursive: true, force: true });
  }
});

test('large User Layer: a big pre-existing AGENTS.md is preserved untouched', () => {
  const cwd = freshProject();
  try {
    const big = '# Big AGENTS\n' + 'x'.repeat(2_000_000); // ~2 MB
    writeFileSync(join(cwd, 'AGENTS.md'), big);
    quiet(() => init(cwd, { all: true }));
    assert.equal(read(join(cwd, 'AGENTS.md')).length, big.length, 'large User Layer untouched');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
