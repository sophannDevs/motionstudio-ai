// Every msApi function maps to exactly one channel, and nothing else is exposed (IPC_SPEC §3, §13; SR-09).
import { describe, expect, it, vi } from 'vitest';
import { CHANNELS, EV } from '../../src/shared/schema';

const exposed: Record<string, unknown> = {};
const invoke = vi.fn(async (..._a: unknown[]) => ({ ok: true, value: null }));
const send = vi.fn();
const on = vi.fn();
const removeListener = vi.fn();
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (k: string, v: unknown) => (exposed[k] = v) },
  ipcRenderer: { invoke: (...a: unknown[]) => invoke(...a), send: (...a: unknown[]) => send(...a), on, removeListener },
}));

type Node = { [k: string]: Node | ((x?: unknown) => unknown) };

describe('preload', () => {
  it('exposes only msApi, frozen, and maps each function to one channel', async () => {
    await import('../../src/preload/index');
    expect(Object.keys(exposed)).toEqual(['msApi']);
    const api = exposed['msApi'] as Node;
    expect(Object.isFrozen(api)).toBe(true);
    const used: string[] = [];
    const walk = async (node: Node, path: string[]) => {
      expect(Object.isFrozen(node), path.join('.')).toBe(true);
      for (const [name, v] of Object.entries(node)) {
        if (typeof v !== 'function') {
          await walk(v, [...path, name]);
          continue;
        }
        if (/^on[A-Z]/.test(name)) continue; // event subscriptions, checked below
        invoke.mockClear();
        send.mockClear();
        await v({ probe: true });
        const call = invoke.mock.calls[0] ?? send.mock.calls[0];
        expect(call, `${path.join('.')}.${name}`).toBeDefined();
        const channel = call![0] as string;
        expect(channel).toBe(`${path.join('.')}:${name}`);
        used.push(channel);
      }
    };
    for (const [ns, node] of Object.entries(api)) await walk(node as Node, [ns]);
    expect(used.sort()).toEqual(Object.keys(CHANNELS).sort());
  });

  it('event wrappers (IPC_SPEC §13): handlers receive only the payload, never the event object, and can unsubscribe', () => {
    expect(on).not.toHaveBeenCalled(); // nothing is registered until the renderer subscribes
    const api = exposed['msApi'] as { app: { onBeforeQuit: (cb: (p: unknown) => void) => () => void } };
    const names = JSON.stringify(Object.keys(api));
    expect(names).toBeDefined();
    const received: unknown[][] = [];
    const off = api.app.onBeforeQuit((...args: unknown[]) => received.push(args));
    expect(on).toHaveBeenCalledTimes(1);
    expect(on.mock.calls[0]![0]).toBe(EV.beforeQuit);
    const listener = on.mock.calls[0]![1] as (e: unknown, p: unknown) => void;
    listener({ sender: 'ipcRenderer-leak' }, { reason: 'close' });
    expect(received).toEqual([[{ reason: 'close' }]]);
    off();
    expect(removeListener).toHaveBeenCalledWith(EV.beforeQuit, listener);
  });
});
