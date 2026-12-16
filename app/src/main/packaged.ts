// Whether this is a packaged build (security review F1, DEV-150).
// On Windows, Electron's app.isPackaged only checks that the executable is not named electron.exe
// (shell/browser/api/electron_api_app.cc). A copy of a packaged build renamed to electron.exe therefore passed
// as a development run: DevTools on, and the packaged smoke test showed it answering on --remote-debugging-port.
// An app loaded from an asar archive is a packaged build too, whatever the executable is called.
import { app } from 'electron';

export function packagedFrom(i: { isPackaged: boolean; appPath: string }): boolean {
  return i.isPackaged || /\.asar$/i.test(i.appPath);
}

/** Read at each call, so that tests can change the mocked app between calls. */
export const isPackagedBuild = (): boolean => packagedFrom({ isPackaged: app.isPackaged, appPath: app.getAppPath() });
