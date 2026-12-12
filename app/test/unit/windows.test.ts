// The real sender resolver (SR-12) with mocked Electron windows and frames (security review F7).
import { describe, expect, it, vi } from 'vitest';

const windows: { webContents: { id: number; mainFrame: object }; isDestroyed: () => boolean; on: () => void; once: () => void; loadURL: () => Promise<void> }[] = [];
vi.mock('electron', () => ({
  BrowserWindow: class {
    static getAllWindows = () => windows;
    webContents: { id: number; mainFrame: object; on: () => void };
    constructor() {
      this.webContents = { id: windows.length + 1, mainFrame: { origin: 'app://bundle' }, on: () => {} };
      windows.push(this as never);
    }
    isDestroyed = () => false;
    on = () => {};
    once = () => {};
    loadURL = async () => {};
  },
}));

const { createEditorWindow, makeSenderResolver } = await import('../../src/main/windows');
const { loopbackDevUrl } = await import('../../src/main/config');

describe('makeSenderResolver', () => {
  const win = createEditorWindow({ preloadPath: 'p', url: 'app://bundle/index.html', allowedOrigin: 'app://bundle', onCrash: () => {} });
  const resolve = makeSenderResolver('app://bundle');
  const main = win.webContents.mainFrame as unknown as { origin: string };

  it('accepts the main frame of a window the app created, with its role', () => {
    expect(resolve(main as never)).toEqual({ windowId: win.webContents.id, role: 'editor' });
  });
  it('refuses a sub-frame, an unknown frame and null', () => {
    expect(resolve({ origin: 'app://bundle' } as never)).toBeNull();
    expect(resolve(null)).toBeNull();
  });
  it('refuses the main frame when its origin is not the app origin', () => {
    expect(makeSenderResolver('http://localhost:5173')(main as never)).toBeNull();
  });
});

describe('loopbackDevUrl (security review F1)', () => {
  it('accepts only http on loopback', () => {
    expect(loopbackDevUrl('http://localhost:5173')).toBe('http://localhost:5173');
    expect(loopbackDevUrl('http://127.0.0.1:5173/')).toBe('http://127.0.0.1:5173/');
    expect(loopbackDevUrl('https://evil.example')).toBeUndefined();
    expect(loopbackDevUrl('http://evil.example:5173')).toBeUndefined();
    expect(loopbackDevUrl('file:///x')).toBeUndefined();
    expect(loopbackDevUrl('not a url')).toBeUndefined();
    expect(loopbackDevUrl(undefined)).toBeUndefined();
  });
});
