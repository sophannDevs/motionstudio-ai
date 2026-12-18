import { _electron as electron, type ElectronApplication, type Page } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { findTools, type ToolTable } from '../src/main/supervisor/tools';

export const APP_DIR = path.resolve(__dirname, '..');
export const MAIN = path.join(APP_DIR, 'out/main/index.js');

export interface Launched {
  app: ElectronApplication;
  page: Page;
  userData: string;
  /** Closes the app and deletes the user-data folder unless it was passed in. */
  close: () => Promise<void>;
  /** Quits at once, without the quit guard, waits for the app to end, and deletes the user-data folder unless it was passed in. */
  exit: () => Promise<void>;
}

export interface LaunchOptions {
  /** Reuse a user-data folder (relaunch tests); the caller then deletes it. */
  userData?: string;
  env?: Record<string, string>;
}

export const tempDir = (prefix: string) => mkdtempSync(path.join(tmpdir(), prefix));

/** The size of `design/screenshots/1440x900/`, in CSS pixels. */
export const DESIGN_VIEWPORT: [number, number] = [1440, 900];

/**
 * The development FFmpeg and ffprobe, found as the app finds them (DEC-044): Homebrew's folders on macOS,
 * `app/vendor/ffmpeg/bin` on Windows. A test that needs one is skipped without it.
 */
export const devTools = (): Promise<ToolTable> =>
  findTools({ packaged: false, resourcesPath: '', platform: process.platform, appPath: APP_DIR });
export const DEV_TOOLS_WHERE = "Homebrew's folders (macOS) or app/vendor/ffmpeg/bin (Windows)";

/**
 * Ends the app's main process at once, as a crash would. `app.process()` is not Electron on Windows: there
 * Playwright starts Electron through a shell, so killing it would leave the app running.
 */
export async function killApp(app: ElectronApplication): Promise<void> {
  const pid = await app.evaluate(() => process.pid);
  process.kill(pid, 'SIGKILL');
  await untilEnded(pid);
}

/** Quits the app at once, without the quit guard, and waits until its main process has ended. */
async function exitApp(app: ElectronApplication | undefined): Promise<void> {
  const pid = await app?.evaluate(() => process.pid).catch(() => undefined);
  if (pid === undefined) return; // not started, or already ended
  await app!.evaluate(({ app }) => app.exit(0)).catch(() => undefined);
  await untilEnded(pid);
}

/**
 * Deletes a test folder. On Windows the app's helper processes can keep files in it open for a moment after
 * the app has ended, so the delete is retried on EPERM and EBUSY, for about 5.5 s in all.
 */
export function removeDir(dir: string): void {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

async function untilEnded(pid: number): Promise<void> {
  const alive = () => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  const end = Date.now() + 10_000;
  while (alive()) {
    if (Date.now() > end) throw new Error(`the app's main process ${pid} did not end`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** Launches the built app from app/ (package.json main → out/main/index.js; production mode, app://) with a throwaway user-data folder. */
export async function launch(opts: LaunchOptions = {}): Promise<Launched> {
  const userData = opts.userData ?? tempDir('ms-e2e-');
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== 'ELECTRON_RENDERER_URL') env[k] = v;
  Object.assign(env, opts.env);
  const app = await electron.launch({ args: [APP_DIR, `--user-data-dir=${userData}`], env, cwd: APP_DIR });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-component="AppHeader"], [data-component="PageToolbar"]', { timeout: 30_000 });
  // The design's viewport on every machine: a smaller screen shrinks the window, and with it the canvas
  // that the pixel and drag checks measure (Windows check, M6 report §6.1).
  await app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setContentSize(w!, h!), DESIGN_VIEWPORT);
  return {
    app,
    page,
    userData,
    close: async () => {
      await app.close();
      if (!opts.userData) removeDir(userData);
    },
    exit: async () => {
      await exitApp(app);
      if (!opts.userData) removeDir(userData);
    },
  };
}

/**
 * Replaces the native file dialogs in main for the rest of the session: folder pickers return `folder`,
 * file pickers return `files`. Native dialogs cannot be driven from Playwright.
 */
export async function stubDialogs(app: ElectronApplication, answers: { folder?: string; files?: string[] }): Promise<void> {
  await app.evaluate(({ dialog }, a) => {
    const d = dialog as unknown as { showOpenDialog: (...args: unknown[]) => Promise<{ canceled: boolean; filePaths: string[] }> };
    d.showOpenDialog = async (...args: unknown[]) => {
      const opts = (args.length > 1 ? args[1] : args[0]) as { properties?: string[] };
      const paths = opts.properties?.includes('openDirectory') ? (a.folder ? [a.folder] : []) : (a.files ?? []);
      return { canceled: paths.length === 0, filePaths: paths };
    };
  }, answers);
}
