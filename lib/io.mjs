// The IO seam — the ONLY module that touches the filesystem, clock, or child processes.
//
// Everything else depends on this interface, not on node:fs directly (loose coupling).
// Tests inject a fake IO to drive branches deterministically; production uses realIO().
// This file is intentionally trivial glue and is excluded from the coverage gate.

import {
  existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, cpSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

/** Absolute path to the repo root (one level up from lib/). */
export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** Production IO implementation backed by the Node standard library. */
export function realIO() {
  return {
    homeDir: homedir(),
    root: ROOT,
    exists: (p) => existsSync(p),
    readFile: (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null),
    writeFile: (p, content) => {
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, content);
    },
    copy: (src, dest) => {
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(src, dest, { recursive: true });
    },
    mkdirp: (p) => mkdirSync(p, { recursive: true }),
    readdir: (p) => (existsSync(p) ? readdirSync(p) : []),
    isDir: (p) => existsSync(p) && statSync(p).isDirectory(),
    isEmptyDir: (p) => !existsSync(p) || readdirSync(p).length === 0,
    spawn: (cmd, args, opts) => spawnSync(cmd, args, opts),
    now: () => new Date(),
  };
}

export { join };
