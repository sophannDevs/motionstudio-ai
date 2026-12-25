// IPC_SPEC §13 tests for the M0 channels, against the router with fake senders.
import { describe, expect, it, vi } from 'vitest';
import { CHANNELS, CH, IPC_LIMITS, ok, type ChannelName } from '../../src/shared/schema';
import { createRouter, hasForbiddenKey, type SenderInfo } from '../../src/main/ipc/router';
import { createHandlers, makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { GrantStore } from '../../src/main/grants';
import { VoiceService } from '../../src/main/voice/service';
import { ProjectService } from '../../src/main/project/service';
import { createTaskService } from '../../src/main/tasks/service';
import { createExportService } from '../../src/main/export/service';
import { SettingsStore } from '../../src/main/storage/settings';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Frame = { id: 'editor' | 'export' | 'stranger' };
const resolve = (f: Frame): SenderInfo | null => (f.id === 'stranger' ? null : { windowId: f.id === 'editor' ? 1 : 2, role: f.id });
const EDITOR: Frame = { id: 'editor' };
const EXPORT: Frame = { id: 'export' };
const STRANGER: Frame = { id: 'stranger' };

function setup(over: Partial<Parameters<typeof createRouter<Frame>>[0]> = {}) {
  const log = { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn(), file: 'x' };
  const opened: string[] = [];
  const grants = new GrantStore();
  const service = new ProjectService({
    appDataDir: join(tmpdir(), 'ms-router-test-unused'),
    appVersion: '0.1.0',
    now: () => new Date(),
    trash: async () => undefined,
    decodes: () => null,
    log,
  });
  const h = createHandlers({
    appVersion: '0.1.0',
    versions: { electron: '45.7.0', chrome: '1', node: '1' },
    platform: 'darwin',
    openExternal: async (u) => {
      opened.push(u);
    },
    log,
    autosaveSeconds: 120,
    grants,
    service,
    dialogs: { chooseFolder: async () => null, openImages: async () => [], saveVideo: async () => null },
    tasks: createTaskService({ newId: () => 'task1' }),
    exports: createExportService({ tasks: createTaskService({ newId: () => 'task2' }), encoder: () => false, context: async () => null, jobDeps: () => null }),
    settings: new SettingsStore({ appDataDir: join(tmpdir(), 'ms-router-test-unused'), appVersion: '0.1.0', log }),
    appDataDir: join(tmpdir(), 'ms-router-test-unused'),
    voice: new VoiceService(service, null, 'not installed in tests', log),
    sendTo: () => undefined,
    templates: {} as never,
    quit: () => undefined,
  });
  const confirmD3 = vi.fn(async () => true);
  const router = createRouter<Frame>({
    resolveSender: resolve,
    invokeHandlers: h.invoke,
    sendHandlers: h.send,
    confirmD3,
    authorizeD2: makeAuthorizeD2(grants, service),
    log,
    checkResponses: true,
    ...over,
  });
  return { router, log, opened, confirmD3, h };
}

describe('channel table', () => {
  it('every channel has an ID, a schema, a danger level, windows and a size cap', () => {
    for (const [name, def] of Object.entries(CHANNELS)) {
      expect(name).toMatch(/^[a-z.]+:[a-zA-Z]+$/);
      expect(def.id).toMatch(/^IPC-\d+$/);
      expect(['D0', 'D1', 'D2', 'D3']).toContain(def.level);
      expect(def.windows.length).toBeGreaterThan(0);
      expect(def.request).toBeDefined();
      expect(def.maxBytes).toBeGreaterThan(0);
      if (def.kind === 'invoke') expect(def.response).toBeDefined();
    }
  });

  it('every channel has exactly one handler of the right kind', () => {
    const { h } = setup();
    for (const [name, def] of Object.entries(CHANNELS)) {
      const inInvoke = Object.hasOwn(h.invoke, name);
      const inSend = Object.hasOwn(h.send, name);
      expect([inInvoke, inSend].filter(Boolean)).toHaveLength(1);
      expect(def.kind === 'invoke' ? inInvoke : inSend).toBe(true);
    }
    expect(Object.keys(h.invoke).length + Object.keys(h.send).length).toBe(Object.keys(CHANNELS).length);
  });
});

describe('IPC-01 app:info', () => {
  it('answers with the contract version', async () => {
    const { router } = setup();
    const r = await router.invoke(CH.appInfo, EDITOR, undefined);
    expect(r).toMatchObject({ ok: true, value: { contractVersion: 1, platform: 'darwin', electron: '45.7.0' } });
  });
  it('is allowed from the export window too', async () => {
    const { router } = setup();
    expect((await router.invoke(CH.appInfo, EXPORT, undefined)).ok).toBe(true);
  });
});

describe('step 1: sender', () => {
  it('refuses an unknown frame with E_SENDER and logs it', async () => {
    const { router, log } = setup();
    const r = await router.invoke(CH.appInfo, STRANGER, undefined);
    expect(r).toMatchObject({ ok: false, error: { code: 'E_SENDER', retryable: false } });
    expect(log.warn).toHaveBeenCalled();
  });
  it('refuses an editor-only channel from the export window', async () => {
    const { router, opened } = setup();
    const r = await router.invoke(CH.shellOpenExternal, EXPORT, { linkId: 'licence.ofl' });
    expect(r).toMatchObject({ ok: false, error: { code: 'E_SENDER' } });
    expect(opened).toEqual([]);
  });
  it('refuses a channel that is not in the table', async () => {
    const { router } = setup();
    expect(await router.invoke('fs:readFile', EDITOR, { path: '/etc/passwd' })).toMatchObject({ ok: false, error: { code: 'E_DENIED' } });
    expect(await router.invoke('__proto__', EDITOR, undefined)).toMatchObject({ ok: false, error: { code: 'E_DENIED' } });
    expect(await router.invoke('toString', EDITOR, undefined)).toMatchObject({ ok: false, error: { code: 'E_DENIED' } });
  });
  it('refuses a send channel called as invoke', async () => {
    const { router } = setup();
    expect(await router.invoke(CH.logWrite, EDITOR, { level: 'info', scope: 'x', message: 'y' })).toMatchObject({ ok: false, error: { code: 'E_DENIED' } });
  });
});

describe('step 2: schema fuzzing', () => {
  const cases: [string, unknown][] = [
    ['missing payload', undefined],
    ['a raw URL', { linkId: 'https://evil.example/' }],
    ['unknown field', { linkId: 'licence.ofl', url: 'https://evil.example/' }],
    ['wrong type', { linkId: 1 }],
    ['array', ['licence.ofl']],
    ['null', null],
    ['__proto__ key', JSON.parse('{"linkId":"licence.ofl","__proto__":{"polluted":true}}')],
    ['constructor key', { linkId: 'licence.ofl', constructor: 1 }],
    ['oversized', { linkId: 'x'.repeat(2 * 1024 * 1024) }],
  ];
  it.each(cases)('openExternal rejects %s with E_INVALID', async (_n, payload) => {
    const { router, opened, confirmD3 } = setup();
    const r = await router.invoke(CH.shellOpenExternal, EDITOR, payload);
    expect(r).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    expect(opened).toEqual([]);
    expect(confirmD3).not.toHaveBeenCalled();
  });
  it('app:info rejects any payload', async () => {
    const { router } = setup();
    expect(await router.invoke(CH.appInfo, EDITOR, { x: 1 })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
  });
  it('error messages carry no payload text', async () => {
    const { router } = setup();
    const r = await router.invoke(CH.shellOpenExternal, EDITOR, { linkId: 'SECRET-TEXT' });
    expect(JSON.stringify(r)).not.toContain('SECRET-TEXT');
  });
  it('hasForbiddenKey finds nested keys', () => {
    expect(hasForbiddenKey({ a: [{ b: JSON.parse('{"__proto__":1}') }] })).toBe(true);
    expect(hasForbiddenKey({ a: [{ b: 1 }] })).toBe(false);
  });
});

describe('step 3: D3 confirmation by main (IPC-04)', () => {
  it('a declined confirmation never reaches the handler', async () => {
    const { router, opened } = setup({ confirmD3: async () => false });
    const r = await router.invoke(CH.shellOpenExternal, EDITOR, { linkId: 'licence.ofl' });
    expect(r).toMatchObject({ ok: false, error: { code: 'E_DENIED' } });
    expect(opened).toEqual([]);
  });
  it('a confirmed call opens only the fixed https URL', async () => {
    const { router, opened, confirmD3 } = setup();
    expect(await router.invoke(CH.shellOpenExternal, EDITOR, { linkId: 'licence.electron' })).toEqual(ok(null));
    expect(confirmD3).toHaveBeenCalledOnce();
    expect(opened).toEqual(['https://github.com/electron/electron/blob/main/LICENSE']);
  });
  it('D3 calls are rate-limited per channel and window', async () => {
    const { router } = setup();
    const codes: string[] = [];
    for (let i = 0; i < IPC_LIMITS.d1PerSecondPerChannel + 3; i++) {
      const r = await router.invoke(CH.shellOpenExternal, EDITOR, { linkId: 'licence.ofl' });
      codes.push(r.ok ? 'ok' : r.error.code);
    }
    expect(codes.filter((c) => c === 'ok')).toHaveLength(IPC_LIMITS.d1PerSecondPerChannel);
    expect(codes.slice(-3)).toEqual(['E_RATE', 'E_RATE', 'E_RATE']);
  });
});

describe('steps 4 and 5: handler failures and response checks', () => {
  it('a throwing handler gives E_INTERNAL and is logged, with no exception text returned', async () => {
    const { router, log } = setup({ invokeHandlers: { [CH.appInfo]: () => { throw new Error('/Users/someone/secret'); } } as Partial<Record<ChannelName, never>> });
    const r = await router.invoke(CH.appInfo, EDITOR, undefined);
    expect(r).toMatchObject({ ok: false, error: { code: 'E_INTERNAL', retryable: true } });
    expect(JSON.stringify(r)).not.toContain('secret');
    expect(log.error).toHaveBeenCalled();
  });
  it('a response that breaks its schema is caught in development', async () => {
    const { router } = setup({ invokeHandlers: { [CH.appInfo]: () => ok({ appVersion: 1 }) } as never });
    expect(await router.invoke(CH.appInfo, EDITOR, undefined)).toMatchObject({ ok: false, error: { code: 'E_INTERNAL' } });
  });
  it('limits concurrent calls per window', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const { router } = setup({ invokeHandlers: { [CH.appInfo]: async () => { await gate; return ok(null); } } as never, checkResponses: false });
    const calls = Array.from({ length: IPC_LIMITS.inFlightPerWindow + 1 }, () => router.invoke(CH.appInfo, EDITOR, undefined));
    const last = await calls[calls.length - 1]!;
    expect(last).toMatchObject({ ok: false, error: { code: 'E_RATE' } });
    release();
    await Promise.all(calls);
  });
});

describe('IPC-60 log:write (one-way)', () => {
  it('forwards a valid message to the log under a renderer scope', () => {
    const { router, log } = setup();
    router.send(CH.logWrite, EDITOR, { level: 'warn', scope: 'ui', message: 'hello' });
    expect(log.warn).toHaveBeenCalledWith('renderer.ui', 'hello', { window: 'editor' });
  });
  it('drops invalid, oversized and foreign messages', () => {
    const { router, log } = setup();
    router.send(CH.logWrite, EDITOR, { level: 'fatal', scope: 'ui', message: 'x' });
    router.send(CH.logWrite, EDITOR, { level: 'info', scope: 'ui', message: 'x'.repeat(3000) });
    router.send(CH.logWrite, EDITOR, { level: 'info', scope: 'UI SCOPE', message: 'x' });
    router.send(CH.logWrite, STRANGER, { level: 'info', scope: 'ui', message: 'x' });
    expect(log.info).not.toHaveBeenCalled();
  });
  it('rate-limits to 50 messages per second per window with one summary line', () => {
    let t = 0;
    const { router, log } = setup({ now: () => t });
    for (let i = 0; i < 60; i++) router.send(CH.logWrite, EDITOR, { level: 'info', scope: 'ui', message: `m${i}` });
    expect(log.info).toHaveBeenCalledTimes(IPC_LIMITS.logPerSecondPerWindow);
    expect(log.warn).toHaveBeenCalledTimes(1);
    t = 1500;
    router.send(CH.logWrite, EDITOR, { level: 'info', scope: 'ui', message: 'after' });
    expect(log.info).toHaveBeenCalledTimes(IPC_LIMITS.logPerSecondPerWindow + 1);
  });
});
