// Packaged-build detection and refused command-line switches (SECURITY.md §14 item 8; DEV-150).
import { afterEach, describe, expect, it, vi } from 'vitest';

const electron = {
  app: {
    isPackaged: false,
    appPath: '/dev/app',
    getAppPath: () => electron.app.appPath,
    switches: new Set<string>(),
    commandLine: {
      hasSwitch: (s: string) => electron.app.switches.has(s),
      removeSwitch: vi.fn((s: string) => electron.app.switches.delete(s)),
    },
    exit: vi.fn(),
  },
};
vi.mock('electron', () => electron);

const { REFUSED_SWITCHES, refusedSwitch } = await import('../../src/main/switches');
const { packagedFrom } = await import('../../src/main/packaged');

const has = (...present: string[]) => (name: string) => present.includes(name);

describe('packagedFrom', () => {
  it('trusts Electron when it says packaged', () => {
    expect(packagedFrom({ isPackaged: true, appPath: 'C:\\anything' })).toBe(true);
  });

  it('treats an app loaded from an asar archive as packaged, even from an executable named electron.exe (F1)', () => {
    expect(packagedFrom({ isPackaged: false, appPath: 'C:\\copy\\resources\\app.asar' })).toBe(true);
    expect(packagedFrom({ isPackaged: false, appPath: '/copy/resources/APP.ASAR' })).toBe(true);
  });

  it('treats an unpacked app folder as a development or test run', () => {
    expect(packagedFrom({ isPackaged: false, appPath: 'D:\\repo\\app' })).toBe(false);
  });
});

describe('refusedSwitch', () => {
  it('refuses remote debugging in a packaged build', () => {
    expect(refusedSwitch({ packaged: true, hasSwitch: has('remote-debugging-port') })).toBe('remote-debugging-port');
    expect(refusedSwitch({ packaged: true, hasSwitch: has('remote-debugging-pipe') })).toBe('remote-debugging-pipe');
  });

  it('refuses every listed switch in a packaged build', () => {
    for (const s of REFUSED_SWITCHES) expect(refusedSwitch({ packaged: true, hasSwitch: has(s) })).toBe(s);
  });

  it('allows a packaged build without those switches', () => {
    expect(refusedSwitch({ packaged: true, hasSwitch: has('user-data-dir', 'lang') })).toBeUndefined();
  });

  it('never refuses in a development or test run, which Playwright drives through the port', () => {
    expect(refusedSwitch({ packaged: false, hasSwitch: has(...REFUSED_SWITCHES) })).toBeUndefined();
  });
});

describe('startupGuard', () => {
  afterEach(() => {
    vi.resetModules();
    electron.app.exit.mockClear();
    electron.app.commandLine.removeSwitch.mockClear();
    electron.app.switches.clear();
    electron.app.isPackaged = false;
    electron.app.appPath = '/dev/app';
  });

  it('removes the refused switches and exits with 1 in a packaged build started with one', async () => {
    electron.app.isPackaged = true;
    electron.app.switches.add('remote-debugging-port');
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const { refusedAtStartup } = await import('../../src/main/startupGuard');
    stderr.mockRestore();
    expect(refusedAtStartup).toBe('remote-debugging-port');
    expect(electron.app.commandLine.removeSwitch).toHaveBeenCalledWith('remote-debugging-port');
    expect(electron.app.switches.size).toBe(0);
    expect(electron.app.exit).toHaveBeenCalledWith(1);
  });

  it('also refuses in a renamed copy, found by its asar app path (F1)', async () => {
    electron.app.appPath = 'C:\\copy\\resources\\app.asar';
    electron.app.switches.add('remote-debugging-port');
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const { refusedAtStartup } = await import('../../src/main/startupGuard');
    stderr.mockRestore();
    expect(refusedAtStartup).toBe('remote-debugging-port');
    expect(electron.app.exit).toHaveBeenCalledWith(1);
  });

  it('does nothing in a development run with the port', async () => {
    electron.app.switches.add('remote-debugging-port');
    const { refusedAtStartup } = await import('../../src/main/startupGuard');
    expect(refusedAtStartup).toBeUndefined();
    expect(electron.app.exit).not.toHaveBeenCalled();
  });
});
