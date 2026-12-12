// Local log with levels, redaction and size rotation (ARCHITECTURE §10, SR-35). No telemetry.
import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { homedir, hostname, userInfo } from 'node:os';
import { join } from 'node:path';
import type { LogLevel } from '../shared/schema';

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Replaces the home folder and the user name so log lines carry no personal path (SR-35). */
export function makeRedactor(home = homedir(), user = safeUserName(), host = safeHostName()): (s: string) => string {
  const rules: [RegExp, string][] = [];
  if (home && home.length > 1) rules.push([new RegExp(escapeRe(home), 'gi'), '<home>']);
  if (host && host.length > 1) rules.push([new RegExp(escapeRe(host), 'gi'), '<host>']);
  if (user && user.length > 1) rules.push([new RegExp(`\\b${escapeRe(user)}\\b`, 'gi'), '<user>']);
  return (s) => rules.reduce((acc, [re, rep]) => acc.replace(re, rep), s);
}

function safeHostName(): string {
  try {
    return hostname();
  } catch {
    return '';
  }
}

function safeUserName(): string {
  try {
    return userInfo().username;
  } catch {
    return '';
  }
}

export interface LoggerOptions {
  dir: string;
  level: LogLevel;
  maxBytes: number;
  keep: number;
  echo?: boolean;
  redact?: (s: string) => string;
  fileName?: string;
}

export type Logger = Record<LogLevel, (scope: string, msg: string, extra?: Record<string, unknown>) => void> & {
  readonly file: string;
};

export function createLogger(opts: LoggerOptions): Logger {
  const redact = opts.redact ?? makeRedactor();
  const file = join(opts.dir, opts.fileName ?? 'main.log');
  mkdirSync(opts.dir, { recursive: true });

  function rotate() {
    try {
      if (!existsSync(file) || statSync(file).size < opts.maxBytes) return;
      rmSync(`${file}.${opts.keep}`, { force: true });
      for (let i = opts.keep - 1; i >= 1; i--) {
        if (existsSync(`${file}.${i}`)) renameSync(`${file}.${i}`, `${file}.${i + 1}`);
      }
      renameSync(file, `${file}.1`);
    } catch {
      // Rotation failure must not stop the app; the next write tries again.
    }
  }

  function write(level: LogLevel, scope: string, msg: string, extra?: Record<string, unknown>) {
    if (ORDER[level] < ORDER[opts.level]) return;
    // Redact the raw strings before JSON escaping, so Windows paths (C:\\Users\\x) match too.
    const clean = (v: unknown): unknown =>
      typeof v === 'string' ? redact(v) : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v;
    const line = JSON.stringify({ t: new Date().toISOString(), level, scope, msg: redact(msg), ...(extra ? { extra: clean(extra) } : {}) });
    rotate();
    try {
      appendFileSync(file, line + '\n', { encoding: 'utf8', mode: 0o600 });
    } catch {
      // A full or read-only disk must not crash the app.
    }
    if (opts.echo) (level === 'error' ? console.error : console.log)(line);
  }

  return {
    file,
    debug: (s, m, e) => write('debug', s, m, e),
    info: (s, m, e) => write('info', s, m, e),
    warn: (s, m, e) => write('warn', s, m, e),
    error: (s, m, e) => write('error', s, m, e),
  };
}
