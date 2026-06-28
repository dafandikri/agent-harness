// Integration tests: scaffold into a real temp dir and assert the generated tree.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { init } from '../lib/init.mjs';
import { doctor } from '../lib/doctor.mjs';
import { check, apply } from '../lib/update.mjs';

function freshProject() {
  return mkdtempSync(join(tmpdir(), 'harness-test-'));
}
const read = (p) => readFileSync(p, 'utf8');

test('init --all scaffolds the model-agnostic agent layer', () => {
  const cwd = freshProject();
  try {
    init(cwd, { all: true, skills: false });

    // Canonical memory file
    assert.ok(existsSync(join(cwd, 'AGENTS.md')), 'AGENTS.md written');

    // Pointer files for CLIs that need them, pointing back at AGENTS.md
    const claude = read(join(cwd, 'CLAUDE.md'));
    assert.match(claude, /AGENTS\.md/, 'CLAUDE.md points to AGENTS.md');
    assert.ok(existsSync(join(cwd, 'GEMINI.md')), 'GEMINI.md written');
    assert.ok(existsSync(join(cwd, '.github/copilot-instructions.md')), 'copilot pointer written');

    // CLIs that read AGENTS.md natively get NO pointer file
    assert.ok(!existsSync(join(cwd, 'codex.md')), 'codex needs no pointer');
    assert.ok(!existsSync(join(cwd, 'pi.md')), 'pi needs no pointer');

    // Starter skill seeded into the shared open-standard location + Claude's native dir
    assert.ok(existsSync(join(cwd, '.agents/skills/captains-workflow/SKILL.md')), 'shared skill');
    assert.ok(existsSync(join(cwd, '.claude/skills/captains-workflow/SKILL.md')), 'claude skill mirror');

    // Memory templates staged
    assert.ok(existsSync(join(cwd, '.agent-harness/memory/global.md')), 'global memory staged');

    // Install metadata records the adapters
    const install = JSON.parse(read(join(cwd, '.agent-harness/install.json')));
    assert.ok(install.adapters.includes('claude'), 'records claude adapter');
    assert.ok(install.adapters.includes('pi'), 'records pi adapter');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('doctor reports a healthy install', () => {
  const cwd = freshProject();
  try {
    init(cwd, { all: true, skills: false });
    const result = doctor(cwd);
    assert.equal(result.installed, true);
    assert.equal(result.healthy, true);
    assert.equal(result.missing.length, 0);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('doctor flags a non-harnessed project', () => {
  const cwd = freshProject();
  try {
    const result = doctor(cwd);
    assert.equal(result.installed, false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('update apply regenerates System Layer but never touches the User Layer', () => {
  const cwd = freshProject();
  try {
    init(cwd, { all: true, skills: false });

    // User customizes AGENTS.md (User Layer) and we simulate an older installed version.
    const marker = '\n## MY CUSTOM SECTION — do not clobber\n';
    writeFileSync(join(cwd, 'AGENTS.md'), read(join(cwd, 'AGENTS.md')) + marker);
    const installPath = join(cwd, '.agent-harness/install.json');
    const install = JSON.parse(read(installPath));
    install.version = '0.0.1';
    writeFileSync(installPath, JSON.stringify(install, null, 2));

    // A newer release is available
    assert.equal(check(cwd).status, 'update-available');

    apply(cwd);

    // User Layer survived verbatim
    assert.match(read(join(cwd, 'AGENTS.md')), /MY CUSTOM SECTION/, 'AGENTS.md preserved');
    // System Layer refreshed + version bumped
    assert.match(read(join(cwd, 'CLAUDE.md')), /AGENTS\.md/, 'pointer regenerated');
    assert.equal(check(cwd).status, 'up-to-date', 'version bumped after apply');
    // A backup was taken
    assert.ok(readdirSync(join(cwd, '.agent-harness/backups')).length >= 1, 'backup created');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
