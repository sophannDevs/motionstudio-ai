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
  close: () => Promise<void>;
}

/** Launches the built app from app/ (package.json main → out/main/index.js; production mode, app://) with a throwaway user-data folder. */
export async function launch(): Promise<Launched> {
  const userData = mkdtempSync(path.join(tmpdir(), 'ms-e2e-'));
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== 'ELECTRON_RENDERER_URL') env[k] = v;
  const app = await electron.launch({ args: [APP_DIR, `--user-data-dir=${userData}`], env, cwd: APP_DIR });
  const page = await app.firstWindow();
  await page.waitForSelector('[data-component="AppHeader"]', { timeout: 30_000 });
  return {
    app,
    page,
    userData,
    close: async () => {
      await app.close();
      rmSync(userData, { recursive: true, force: true });
    },
  };
}
