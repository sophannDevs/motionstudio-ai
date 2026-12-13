import { _electron as electron, type ElectronApplication, type Page } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const APP_DIR = path.resolve(__dirname, '..');
export const MAIN = path.join(APP_DIR, 'out/main/index.js');

export interface Launched {
  app: ElectronApplication;
  page: Page;
  userData: string;
  /** Closes the app and deletes the user-data folder unless it was passed in. */
  close: () => Promise<void>;
}

export interface LaunchOptions {
  /** Reuse a user-data folder (relaunch tests); the caller then deletes it. */
  userData?: string;
  env?: Record<string, string>;
}

export const tempDir = (prefix: string) => mkdtempSync(path.join(tmpdir(), prefix));

/** Launches the built app from app/ (package.json main → out/main/index.js; production mode, app://) with a throwaway user-data folder. */
export async function launch(opts: LaunchOptions = {}): Promise<Launched> {
  const userData = opts.userData ?? tempDir('ms-e2e-');
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== 'ELECTRON_RENDERER_URL') env[k] = v;
  Object.assign(env, opts.env);
  const app = await electron.launch({ args: [APP_DIR, `--user-data-dir=${userData}`], env, cwd: APP_DIR });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-component="AppHeader"]', { timeout: 30_000 });
  return {
    app,
    page,
    userData,
    close: async () => {
      await app.close();
      if (!opts.userData) rmSync(userData, { recursive: true, force: true });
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
