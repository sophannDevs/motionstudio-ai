import { describe, expect, it } from 'vitest';
import {
  AppErrorSchema,
  AppInfoSchema,
  ERROR_CODES,
  IPC_CONTRACT_VERSION,
  LINK_IDS,
  LogWriteRequestSchema,
  RETRYABLE,
  appError,
  fail,
  ok,
  resultSchema,
  truncateUtf8,
} from '../../src/shared/schema';
import { buildConfig } from '../../src/main/config';
import { EXTERNAL_LINKS, resolveLink } from '../../src/main/links';

describe('results and errors (IPC_SPEC §9)', () => {
  it('has the twelve documented error codes, each with a retry flag', () => {
    expect(ERROR_CODES).toHaveLength(12);
    for (const c of ERROR_CODES) expect(typeof RETRYABLE[c]).toBe('boolean');
    expect(RETRYABLE.E_RATE).toBe(true);
    expect(RETRYABLE.E_SENDER).toBe(false);
  });
  it('every default error message is plain and passes the schema', () => {
    for (const c of ERROR_CODES) {
      const e = appError(c);
      expect(AppErrorSchema.safeParse(e).success).toBe(true);
      expect(e.message).not.toMatch(/[\\/][A-Za-z]+[\\/]/); // no paths
    }
  });
  it('ok and fail build Results that the result schema accepts', () => {
    const s = resultSchema(AppInfoSchema);
    expect(s.safeParse(fail('E_IO')).success).toBe(true);
    expect(s.safeParse(ok({ appVersion: '0.1.0', contractVersion: IPC_CONTRACT_VERSION, platform: 'darwin', electron: '45.7.0', chrome: '1', node: '1', autosaveSeconds: 120 })).success).toBe(true);
    expect(s.safeParse({ ok: true, value: { appVersion: '0.1.0' } }).success).toBe(false);
    expect(s.safeParse({ ok: false, error: { code: 'E_NOPE', message: 'x', retryable: false } }).success).toBe(false);
  });
  it('AppError is strict', () => {
    expect(AppErrorSchema.safeParse({ ...appError('E_IO'), stack: 'x' }).success).toBe(false);
  });
});

describe('log:write payload', () => {
  it('accepts short scoped messages and rejects the rest', () => {
    expect(LogWriteRequestSchema.safeParse({ level: 'info', scope: 'ui.home', message: 'x' }).success).toBe(true);
    expect(LogWriteRequestSchema.safeParse({ level: 'info', scope: '../x', message: 'x' }).success).toBe(false);
    expect(LogWriteRequestSchema.safeParse({ level: 'info', scope: 'ui', message: 'x'.repeat(2049) }).success).toBe(false);
  });
  it('measures the 2 KB limit in bytes, and truncation keeps Khmer and Korean text valid', () => {
    const khmer = 'ខ្មែរ'.repeat(400); // 3 bytes per code unit
    expect(LogWriteRequestSchema.safeParse({ level: 'info', scope: 'ui', message: khmer }).success).toBe(false);
    const cut = truncateUtf8(khmer);
    expect(new TextEncoder().encode(cut).length).toBeLessThanOrEqual(2048);
    expect(LogWriteRequestSchema.safeParse({ level: 'info', scope: 'ui', message: cut }).success).toBe(true);
    expect(truncateUtf8('한국어')).toBe('한국어');
  });
});

describe('application configuration', () => {
  const base = { appVersion: '0.1.0', isPackaged: false, rendererUrl: undefined, platform: 'darwin', env: {} };
  it('production mode without a dev server URL, info logging by default', () => {
    const r = buildConfig(base);
    expect(r).toMatchObject({ ok: true, config: { mode: 'production', logLevel: 'info', appName: 'MotionStudio AI' } });
  });
  it('development mode only when unpackaged with a dev server URL', () => {
    expect(buildConfig({ ...base, rendererUrl: 'http://localhost:5173' })).toMatchObject({ ok: true, config: { mode: 'development', logLevel: 'debug' } });
    expect(buildConfig({ ...base, isPackaged: true, rendererUrl: 'http://localhost:5173' })).toMatchObject({ ok: true, config: { mode: 'production' } });
  });
  it('rejects an invalid log level, version or platform', () => {
    expect(buildConfig({ ...base, env: { MS_LOG_LEVEL: 'verbose' } }).ok).toBe(false);
    expect(buildConfig({ ...base, appVersion: 'one' }).ok).toBe(false);
    expect(buildConfig({ ...base, platform: 'aix' }).ok).toBe(false);
  });
});

describe('external links (SR-06)', () => {
  it('every link ID resolves to an https URL and nothing else resolves', () => {
    expect(Object.keys(EXTERNAL_LINKS).sort()).toEqual([...LINK_IDS].sort());
    for (const id of LINK_IDS) expect(resolveLink(id)).toMatch(/^https:\/\//);
    expect(resolveLink('toString' as never)).toBeNull();
    expect(resolveLink('https://evil.example' as never)).toBeNull();
  });
  it('the table is frozen', () => {
    expect(Object.isFrozen(EXTERNAL_LINKS)).toBe(true);
  });
});
