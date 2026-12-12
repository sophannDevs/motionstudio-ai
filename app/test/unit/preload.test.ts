// Every msApi function maps to exactly one channel, and nothing else is exposed (IPC_SPEC §3, §13; SR-09).
import { describe, expect, it, vi } from 'vitest';
import { CHANNELS } from '../../src/shared/schema';

const exposed: Record<string, unknown> = {};
const invoke = vi.fn(async (..._a: unknown[]) => ({ ok: true, value: null }));
const send = vi.fn();
const on = vi.fn();
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (k: string, v: unknown) => (exposed[k] = v) },
  ipcRenderer: { invoke: (...a: unknown[]) => invoke(...a), send: (...a: unknown[]) => send(...a), on },
}));

describe('preload', () => {
  it('exposes only msApi, frozen, and maps each function to one channel', async () => {
    await import('../../src/preload/index');
    expect(Object.keys(exposed)).toEqual(['msApi']);
    const api = exposed['msApi'] as Record<string, Record<string, (x?: unknown) => unknown>>;
    expect(Object.isFrozen(api)).toBe(true);
    const used: string[] = [];
    for (const [ns, fns] of Object.entries(api)) {
      expect(Object.isFrozen(fns)).toBe(true);
      for (const [fn, f] of Object.entries(fns)) {
        invoke.mockClear();
        send.mockClear();
        await f({ probe: true });
        const call = invoke.mock.calls[0] ?? send.mock.calls[0];
        expect(call, `${ns}.${fn}`).toBeDefined();
        const channel = call![0] as string;
        expect(channel).toBe(`${ns}:${fn}`);
        used.push(channel);
      }
    }
    expect(used.sort()).toEqual(Object.keys(CHANNELS).sort());
  });
  it('event wrappers (IPC_SPEC §13): M0 has no main-to-renderer events, so the preload registers no listener and exposes no on* function', () => {
    // When the first event arrives (M1, IPC-80), this test must change to check that handlers receive only the payload.
    expect(on).not.toHaveBeenCalled();
    const api = exposed['msApi'] as Record<string, Record<string, unknown>>;
    const names = Object.values(api).flatMap((ns) => Object.keys(ns));
    expect(names.filter((n) => /^on[A-Z]/.test(n))).toEqual([]);
  });
});
