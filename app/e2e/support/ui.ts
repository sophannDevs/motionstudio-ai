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

/** A screenshot of an element as RGB values, in device pixels (the screenshot is decoded by Electron's nativeImage). */
export async function screenRgb(app: ElectronApplication, locator: import('playwright').Locator): Promise<{ w: number; h: number; rgb: Uint8Array }> {
  const shot = await locator.screenshot();
  const g = await app.evaluate(
    ({ nativeImage }, b64) => {
      const img = nativeImage.createFromBuffer(Buffer.from(b64, 'base64'));
      const { width, height } = img.getSize();
      const b = img.toBitmap(); // BGRA
      const v = new Uint8Array((b.length / 4) * 3);
      for (let i = 0, j = 0; i < b.length; i += 4, j += 3) {
        v[j] = b[i + 2]!;
        v[j + 1] = b[i + 1]!;
        v[j + 2] = b[i]!;
      }
      return { w: width, h: height, rgb: Array.from(v) };
    },
    shot.toString('base64'),
  );
  return { w: g.w, h: g.h, rgb: Uint8Array.from(g.rgb) };
}
