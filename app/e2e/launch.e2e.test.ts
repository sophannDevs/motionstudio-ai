// Desktop smoke and security tests against the built app (DEV-040 TE-08 settings; IPC_SPEC §13 subset).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { launch, type Launched } from './helpers';

let L: Launched;
beforeAll(async () => {
  L = await launch();
});
afterAll(async () => {
  await L?.close();
});

describe('desktop launch', () => {
  it('opens one editor window from the app:// protocol with the Home screen', async () => {
    expect(L.page.url()).toBe('app://bundle/index.html#/home');
    expect(await L.page.title()).toBe('MotionStudio AI');
    await expect(L.page.getByRole('heading', { name: 'Recent projects' }).isVisible()).resolves.toBe(true);
    const count = await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
    expect(count).toBe(1);
  });

  it('uses the secure web preferences (SR-01, SR-02)', async () => {
    const p = await L.app.evaluate(({ BrowserWindow }) => (BrowserWindow.getAllWindows()[0]!.webContents as unknown as { getLastWebPreferences: () => Record<string, unknown> }).getLastWebPreferences());
    expect(p).toMatchObject({ contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false });
  });

  it('exposes no Node, Electron or ipcRenderer to the renderer; msApi is frozen, with only the listed functions (SR-09)', async () => {
    const r = await L.page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      const api = w['msApi'] as Record<string, Record<string, unknown>>;
      return {
        require: typeof w['require'],
        process: typeof w['process'],
        Buffer: typeof w['Buffer'],
        ipcRenderer: typeof w['ipcRenderer'],
        electron: typeof w['electron'],
        keys: Object.keys(api).sort(),
        fns: Object.fromEntries(Object.entries(api).map(([k, v]) => [k, Object.keys(v).sort()])),
        frozen: (function deep(o: unknown): boolean {
          return typeof o !== 'object' || o === null || (Object.isFrozen(o) && Object.values(o).every(deep));
        })(api),
      };
    });
    expect(r).toMatchObject({ require: 'undefined', process: 'undefined', Buffer: 'undefined', ipcRenderer: 'undefined', electron: 'undefined', frozen: true });
    expect(r.keys).toEqual(['app', 'assets', 'characters', 'dialogs', 'export', 'log', 'project', 'recent', 'settings', 'shell', 'storage', 'tasks', 'templates', 'voice']);
    expect(r.fns).toEqual({
      app: ['info', 'onBeforeQuit', 'quit'],
      assets: ['import', 'importSample', 'relink', 'relinkFound', 'replace', 'saveImage'], // DEV-210: IPC-26
      characters: ['exportPackage', 'importPackage'], // DEV-213: IPC-27 and IPC-28
      dialogs: ['chooseFolder', 'importFolder', 'openFiles', 'openProject', 'saveFile'], // DEV-240: IPC-54
      export: ['history', 'preflight', 'start', 'window'], // DEV-111: IPC-42
      log: ['write'],
      project: ['close', 'create', 'delete', 'duplicate', 'open', 'recovery', 'rename', 'save', 'saveAs', 'undoDelete'],
      recent: ['list', 'remove'],
      settings: ['get', 'onChanged', 'reset', 'set', 'setFolder'], // DEV-059: IPC-70 to IPC-72 and IPC-82; DEV-063: IPC-77
      shell: ['openExternal', 'showInFolder'], // DEV-111: IPC-05 for an export
      storage: ['clearCache', 'usage'], // DEV-063: IPC-75
      tasks: ['cancel', 'clearHistory', 'list', 'onSnapshot', 'retry'], // DEV-111: IPC-35
      templates: ['delete', 'list', 'save', 'undoDelete'], // DEV-231: IPC-62 to IPC-64
      voice: ['cancel', 'generate', 'onProgress', 'status'], // DEV-141 (DEC-039)
    });
  });

  it('serves the page with the CSP header and blocks inline script and remote fetch (SR-13)', async () => {
    const res = await L.page.evaluate(async () => {
      const r = await fetch('app://bundle/index.html');
      let remote = 'allowed';
      try {
        await fetch('https://example.com/');
      } catch {
        remote = 'blocked';
      }
      const s = document.createElement('script');
      s.textContent = 'window.__inline = 1';
      document.body.appendChild(s);
      return { csp: r.headers.get('content-security-policy'), remote, inline: (window as unknown as Record<string, unknown>)['__inline'] ?? null };
    });
    expect(res.csp).toContain("default-src 'none'");
    expect(res.csp).toContain("script-src 'self'");
    expect(res.remote).toBe('blocked');
    expect(res.inline).toBeNull();
  });

  it('refuses traversal and unknown hosts on the app:// protocol (SR-41)', async () => {
    const codes = await L.page.evaluate(async () => {
      const get = async (u: string) => {
        try {
          return String((await fetch(u)).status);
        } catch {
          return 'blocked';
        }
      };
      return {
        control: await get('app://bundle/index.html'),
        dotdot: await get('app://bundle/../main/index.js'),
        encoded: await get('app://bundle/%2e%2e/main/index.js'),
        encodedSlash: await get('app://bundle/..%2fmain%2findex.js'),
        otherHost: await get('app://other/index.html'),
        missing: await get('app://bundle/missing.js'),
      };
    });
    expect(codes.control).toBe('200');
    // The URL parser folds ../ before the request; main then finds no such file inside out/renderer.
    expect(codes.dotdot).toBe('404');
    expect(codes.encoded).toBe('404');
    expect(codes.encodedSlash).toBe('404');
    // Another host is cross-origin, so the page CSP (connect-src 'self') stops it before main.
    expect(codes.otherHost).toBe('blocked');
    expect(codes.missing).toBe('404');
  });

  it('blocks navigation away from the app and new windows (SR-04, SR-05)', async () => {
    await L.page.evaluate(() => {
      window.open('https://example.com/', '_blank');
      window.location.href = 'https://example.com/';
    });
    await L.page.waitForTimeout(500);
    expect(L.page.url().startsWith('app://bundle/')).toBe(true);
    expect(await L.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  });

  it('denies permission requests by default (SR-07)', async () => {
    const r = await L.page.evaluate(async () => {
      const out: string[] = [];
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        out.push('mic:granted');
      } catch (e) {
        out.push('mic:' + (e as Error).name);
      }
      const n = await Notification.requestPermission();
      out.push('notify:' + n);
      return out;
    });
    expect(r[0]).not.toBe('mic:granted');
    expect(r[1]).not.toBe('notify:granted');
  });

  it('answers app:info with a matching contract version (IPC-01)', async () => {
    const r = await L.page.evaluate(() => window.msApi.app.info());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.contractVersion).toBe(1);
      expect(r.value.appVersion).toBe('0.1.0'); // package.json version, not Electron's
      expect(r.value.electron).toBe('45.7.0');
    }
  });

  it('rejects invalid payloads with E_INVALID (schema fuzzing through the real bridge)', async () => {
    const results = await L.page.evaluate(async () => {
      const open = window.msApi.shell.openExternal as unknown as (x: unknown) => Promise<{ ok: boolean; error?: { code: string } }>;
      const bad: unknown[] = [
        undefined,
        { linkId: 'https://evil.example' },
        { linkId: 'licence.ofl', extra: 1 },
        { linkId: 7 },
        JSON.parse('{"linkId":"licence.ofl","__proto__":{"x":1}}'),
        { linkId: 'x'.repeat(2_000_000) },
      ];
      const out: string[] = [];
      for (const b of bad) out.push((await open(b)).error?.code ?? 'ok');
      const info = window.msApi.app.info as unknown as (x: unknown) => Promise<{ ok: boolean; error?: { code: string } }>;
      for (const b of [{ x: 1 }, 'text', 42, [1]]) out.push((await info(b)).error?.code ?? 'ok');
      return out;
    });
    expect(results.slice(0, 6)).toEqual(Array(6).fill('E_INVALID'));
    // msApi.app.info takes no argument: the preload drops anything passed, so main never sees it.
    // Main's own rejection of an app:info payload is covered in test/unit/router.test.ts.
    expect(results.slice(6)).toEqual(['ok', 'ok', 'ok', 'ok']);
  });

  it('blocks frames: an injected iframe never loads, so no second frame can reach msApi', async () => {
    const loaded = await L.page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const f = document.createElement('iframe');
          f.src = 'app://bundle/index.html';
          f.onload = () => resolve(Boolean(f.contentWindow && (f.contentWindow as unknown as Record<string, unknown>)['msApi']));
          document.body.appendChild(f);
          setTimeout(() => resolve(false), 1500);
        }),
    );
    expect(loaded).toBe(false);
  });

  it('writes a local log with startup lines and renderer messages, with no home path', async () => {
    await L.page.evaluate(() => window.msApi.log.write({ level: 'warn', scope: 'e2e', message: 'hello from the renderer' }));
    await L.page.waitForTimeout(300);
    const file = path.join(L.userData, 'logs', 'main.log');
    expect(existsSync(file)).toBe(true);
    const text = readFileSync(file, 'utf8');
    expect(text).toContain('"msg":"starting"');
    expect(text).toContain('"msg":"ready"');
    expect(text).toContain('renderer.e2e');
    expect(text).not.toContain(homedir());
  });
});
