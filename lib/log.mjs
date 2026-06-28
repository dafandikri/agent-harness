// Presentation layer — ANSI colors + status logging. Impure (writes to stdout/stderr),
// kept separate from logic so the decision code stays pure. Excluded from coverage gate.

export const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

export const log = {
  info: (msg) => console.log(msg),
  ok: (msg) => console.log(`${c.green('✓')} ${msg}`),
  warn: (msg) => console.log(`${c.yellow('!')} ${msg}`),
  err: (msg) => console.error(`${c.red('✗')} ${msg}`),
  step: (msg) => console.log(`${c.dim('·')} ${msg}`),
};
