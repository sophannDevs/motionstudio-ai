import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLogger, makeRedactor } from '../../src/main/log';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(path.join(tmpdir(), 'ms-log-'));
  dirs.push(d);
  return d;
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('redaction (SR-35)', () => {
  it('replaces the home folder, the user name and the host name', () => {
    const r = makeRedactor('/Users/alex', 'alex', 'alex-mbp.local');
    expect(r('open /Users/alex/Movies/a.msproj by alex on alex-mbp.local')).toBe('open <home>/Movies/a.msproj by <user> on <host>');
  });
  it('redacts a Windows home folder inside a logged line, before JSON escaping', () => {
    const dir = tmp();
    const log = createLogger({ dir, level: 'info', maxBytes: 64 * 1024, keep: 2, redact: makeRedactor('C:\\Users\\Alex', 'Alex', 'DESKTOP-1') });
    log.error('app', 'failed at C:\\Users\\Alex\\AppData\\x', { path: 'C:\\Users\\Alex\\y', nested: ['DESKTOP-1'] });
    const text = readFileSync(log.file, 'utf8');
    expect(text).not.toMatch(/Alex|DESKTOP-1/);
    expect(text).toContain('<home>');
  });
});

describe('logger', () => {
  it('writes JSON lines at or above the level, redacted', () => {
    const dir = tmp();
    const log = createLogger({ dir, level: 'info', maxBytes: 64 * 1024, keep: 2, redact: makeRedactor('/home/sam', 'sam') });
    log.debug('app', 'hidden');
    log.info('app', 'starting', { at: '/home/sam/x' });
    log.error('ipc', 'boom');
    const lines = readFileSync(log.file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(lines.map((l) => l.msg)).toEqual(['starting', 'boom']);
    expect(lines[0].extra.at).toBe('<home>/x');
    expect(lines[1].level).toBe('error');
  });
  it('rotates at the size cap and keeps a fixed number of files', () => {
    const dir = tmp();
    // About six files' worth of lines; small, because each line opens the file (slow in a Windows temp folder).
    const log = createLogger({ dir, level: 'info', maxBytes: 16 * 1024, keep: 2 });
    for (let i = 0; i < 400; i++) log.info('app', 'x'.repeat(200));
    expect(existsSync(log.file)).toBe(true);
    expect(existsSync(`${log.file}.1`)).toBe(true);
    expect(existsSync(`${log.file}.2`)).toBe(true);
    expect(existsSync(`${log.file}.3`)).toBe(false);
    // 400 file opens: well under a second alone, over 5 s in a busy full run on Windows (2026-12-15).
  }, 30_000);
});
