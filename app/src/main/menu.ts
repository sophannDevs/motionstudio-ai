// The application menu (DEC-047 item 8, DEV-057). Electron installs a default menu when an app sets none, and its
// View menu holds Reload, Toggle Developer Tools, the page-zoom items and Toggle Full Screen (Electron menu API; probed
// in the running app, 45.7.0 on macOS). The release build must offer none of these menu items or keys, so the app
// always sets its own menu before Electron can install the default. (The menu is not a full-screen control: the
// macOS window's own green button still toggles full screen.)
//   macOS: the app, Edit and Window menus (roles only), with no View menu. The Edit menu stays because it is not
//     verified that text fields get copy and paste on macOS without one.
//   Windows and Linux: no menu, which also removes the menu bar (`setApplicationMenu(null)`).
// A development run adds one "Develop" menu with Reload, Force Reload and Toggle Developer Tools, and nothing else
// from the View menu. This module builds plain data, so it is tested without Electron.
import type { MenuItemConstructorOptions } from 'electron';

export interface MenuOptions {
  platform: NodeJS.Platform;
  /** True in a development run (`!app.isPackaged`). */
  dev: boolean;
}

/** DevTools can be opened only in a development run (`webPreferences.devTools`, Electron web-preferences). */
export const devToolsEnabled = (packaged: boolean): boolean => !packaged;

const DEVELOP: MenuItemConstructorOptions = {
  label: 'Develop',
  submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }],
};

/** The template to set, or null for no menu at all. */
export function appMenuTemplate({ platform, dev }: MenuOptions): MenuItemConstructorOptions[] | null {
  if (platform === 'darwin') {
    const template: MenuItemConstructorOptions[] = [{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }];
    if (dev) template.push(DEVELOP);
    return template;
  }
  return dev ? [DEVELOP] : null;
}
