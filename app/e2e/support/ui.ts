// UI helpers for the M8 scenario test, copied forward from audio.e2e, export.e2e and text.e2e.
import type { ElectronApplication, Page } from 'playwright';

export async function until(check: () => Promise<boolean> | boolean, ms = 20_000, what = 'condition') {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`${what} not met within ${ms} ms`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** Library > New Project: the name, the stubbed folder, Create; waits for the Editor. */
export async function createProject(page: Page, name: string) {
  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  await page.getByRole('textbox', { name: /Project name/ }).fill(name);
  await page.getByRole('button', { name: 'Browse', exact: true }).click();
  await page.getByText('projects', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
}

/** Click the timeline ruler at `seconds` (80 px a second at the default zoom). */
export async function seekTo(page: Page, seconds: number) {
  const r = (await page.getByTestId('ruler').boundingBox())!;
  await page.mouse.click(r.x + seconds * 80 + 0.5, r.y + r.height - 6);
}

/** The next native save dialog answers with `file`. */
export async function stubSave(app: ElectronApplication, file: string) {
  await app.evaluate(({ dialog }, p) => {
    (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
  }, file);
}
export const inspectorField = (page: Page, label: string) => page.getByRole('complementary', { name: 'Inspector' }).getByLabel(label, { exact: true });
