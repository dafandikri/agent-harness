#!/usr/bin/env node
// agent-harness CLI dispatcher.
//
//   harness init [--all] [--terminal] [--skills] [--force] [--dry-run]
//   harness update <check|apply|rollback>
//   harness doctor [--json]
//   harness list
//   harness help

import { join } from 'node:path';
import { realIO, ROOT } from '../lib/io.mjs';
import { log, c } from '../lib/log.mjs';
import { init } from '../lib/init.mjs';
import { doctor } from '../lib/doctor.mjs';
import { check, apply, rollback } from '../lib/update.mjs';
import { loadConfig } from '../lib/skills.mjs';
import { adapters } from '../lib/registry.mjs';

const io = realIO();
const VERSION = (io.readFile(join(ROOT, 'VERSION')) || '0.0.0').trim();
const argv = process.argv.slice(2);
const cmd = argv[0];
const rest = argv.slice(1);
const has = (flag) => rest.includes(flag);
const cwd = process.cwd();

function usage() {
  console.log(`${c.bold('agent-harness')} ${VERSION} — model-agnostic agentic-dev harness

${c.bold('Usage')}
  harness init [--all] [--terminal] [--skills] [--force] [--dry-run]
  harness update <check|apply|rollback>
  harness doctor [--json]
  harness list
  harness help

${c.bold('init flags')}
  --all       generate pointer files for every CLI adapter (not just detected ones)
  --terminal  also stage the WezTerm/tmux/Neovim/voice terminal env
  --skills    install curated external skills via 'npx skills add'
  --force     overwrite existing User-Layer files (AGENTS.md, pointers)
  --dry-run   print actions without writing
`);
}

function listConfig() {
  const cfg = loadConfig(io);
  console.log(c.bold('\nCLI adapters (model-agnostic targets)'));
  for (const a of adapters) console.log(`  ${a.name.padEnd(10)} ${c.dim(a.reads)}`);
  console.log(c.bold('\nCurated skills (via npx skills)'));
  for (const s of cfg.skills) console.log(`  ${s.name.padEnd(12)} ${c.dim(s.chapter)}`);
  console.log(c.bold('\nOrchestration tools (bundled)'));
  for (const t of cfg.tools) console.log(`  ${t.name.padEnd(12)} ${c.dim(t.chapter)}`);
  console.log(c.bold('\nTerminal env (--terminal)'));
  for (const t of cfg.terminal) console.log(`  ${t.name.padEnd(16)} ${c.dim(t.chapter)}`);
  console.log('');
}

function runDoctor() {
  const result = doctor(cwd, io);
  if (has('--json')) return console.log(JSON.stringify(result, null, 2));
  if (!result.installed) return log.warn(result.message);
  log[result.healthy ? 'ok' : 'warn'](`harness ${result.version} · adapters: ${result.adapters.join(', ') || 'none'}`);
  if (result.missing.length) log.err(`missing: ${result.missing.join(', ')}`);
  if (result.drift.length) log.warn(`update available → ${result.available} (run: harness update apply)`);
  if (result.healthy && !result.drift.length) log.ok('healthy and up to date');
}

function runUpdate() {
  const sub = rest[0];
  if (sub === 'check') return console.log(JSON.stringify(check(cwd, io), null, 2));
  if (sub === 'apply') return apply(cwd, io);
  if (sub === 'rollback') return rollback(cwd, io);
  log.err('usage: harness update <check|apply|rollback>');
  process.exitCode = 1;
}

switch (cmd) {
  case 'init':
    init(cwd, {
      all: has('--all'), terminal: has('--terminal'), skills: has('--skills'),
      force: has('--force'), dryRun: has('--dry-run'),
    }, io);
    break;
  case 'update': runUpdate(); break;
  case 'doctor': runDoctor(); break;
  case 'list': listConfig(); break;
  case 'help': case '--help': case '-h': case undefined: usage(); break;
  default:
    log.err(`unknown command: ${cmd}`);
    usage();
    process.exitCode = 1;
}
