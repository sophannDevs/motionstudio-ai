// The application menu (DEV-057, DEC-047 item 8): the release build offers no Reload, developer-tools, page-zoom
// or full-screen item, with no accelerator for them either. The template is plain data, so no Electron is needed.
import { describe, expect, it } from 'vitest';
import type { MenuItemConstructorOptions } from 'electron';
import { appMenuTemplate, devToolsEnabled } from '../../src/main/menu';

const PLATFORMS = ['darwin', 'win32', 'linux'] as const;
/** Roles of the default View menu, and the roles and keys that would bring Reload or DevTools back. */
const FORBIDDEN = ['viewmenu', 'reload', 'forcereload', 'toggledevtools', 'resetzoom', 'zoomin', 'zoomout', 'togglefullscreen'];
const FORBIDDEN_KEYS = [/\bf12\b/i, /\+i$/i, /(cmdorctrl|commandorcontrol|ctrl|control|cmd|command)\+r$/i];

type Found = { role: string; accelerator: string; top: string };
function walk(items: MenuItemConstructorOptions[] | null): Found[] {
  const out: Found[] = [];
  const visit = (item: MenuItemConstructorOptions, top: string) => {
    out.push({ role: String(item.role ?? '').toLowerCase(), accelerator: String(item.accelerator ?? ''), top });
    const sub = item.submenu;
    if (Array.isArray(sub)) for (const s of sub) visit(s, top);
  };
  for (const item of items ?? []) visit(item, item.label ?? String(item.role));
  return out;
}

describe('the release menu', () => {
  for (const platform of PLATFORMS) {
    it(`has no Reload, developer-tools, zoom or full-screen item, or key for them, on ${platform}`, () => {
      const found = walk(appMenuTemplate({ platform, dev: false }));
      expect(found.filter((f) => FORBIDDEN.includes(f.role))).toEqual([]);
      expect(found.filter((f) => FORBIDDEN_KEYS.some((re) => re.test(f.accelerator)))).toEqual([]);
    });
  }

  it('is no menu at all on Windows and Linux, which removes the menu bar', () => {
    expect(appMenuTemplate({ platform: 'win32', dev: false })).toBeNull();
    expect(appMenuTemplate({ platform: 'linux', dev: false })).toBeNull();
  });

  it('keeps the app, Edit and Window menus on macOS, and no View menu', () => {
    const t = appMenuTemplate({ platform: 'darwin', dev: false })!;
    expect(t.map((i) => i.role)).toEqual(['appMenu', 'editMenu', 'windowMenu']);
  });
});

describe('the development menu', () => {
  for (const platform of PLATFORMS) {
    it(`adds only a Develop menu, with Reload, Force Reload and Toggle Developer Tools, on ${platform}`, () => {
      const found = walk(appMenuTemplate({ platform, dev: true }));
      const develop = found.filter((f) => f.top === 'Develop' && f.role).map((f) => f.role);
      expect(develop).toEqual(['reload', 'forcereload', 'toggledevtools']);
      // Nothing outside Develop, and none of the page-zoom or full-screen items.
      expect(found.filter((f) => f.top !== 'Develop' && FORBIDDEN.includes(f.role))).toEqual([]);
      expect(found.filter((f) => ['resetzoom', 'zoomin', 'zoomout', 'togglefullscreen', 'viewmenu'].includes(f.role))).toEqual([]);
    });
  }
});

describe('developer tools in a window', () => {
  it('can be opened in a development run only', () => {
    expect(devToolsEnabled(true)).toBe(false);
    expect(devToolsEnabled(false)).toBe(true);
  });
});
