// The browser's own rendering of a text line, and a screenshot of the stage as grey values: the reference the Khmer and
// Korean checks compare the app's drawing with. Copied forward from text.e2e (DEV-082), which is not edited.
import type { ElectronApplication, Locator, Page } from 'playwright';
import { crop, inkBox, type Gray } from './media';

/** The project's background colour (#111318) as grey; ink is brighter than the midpoint between it and white. */
export const BG = 0x11;

/** A screenshot of an element as grey values, in device pixels. */
export async function screenGray(app: ElectronApplication, locator: Locator): Promise<Gray> {
  const shot = await locator.screenshot();
  const g = await app.evaluate(
    ({ nativeImage }, b64) => {
      const img = nativeImage.createFromBuffer(Buffer.from(b64, 'base64'));
      const { width, height } = img.getSize();
      const b = img.toBitmap(); // BGRA
      const v: number[] = [];
      for (let i = 0; i < b.length; i += 4) v.push(Math.round((b[i]! + b[i + 1]! + b[i + 2]!) / 3));
      return { w: width, h: height, v };
    },
    shot.toString('base64'),
  );
  return { w: g.w, h: g.h, v: Uint8Array.from(g.v) };
}

/** The browser's rendering of `value` in `font` (a CSS font shorthand), white on the background, cropped to its ink. */
export async function referenceInk(page: Page, font: string, value: string): Promise<{ gray: Gray; loaded: boolean }> {
  const r = await page.evaluate(
    async ({ font, value, bg }) => {
      // Not document.fonts.check(): it answers true when a system font has the name (src/renderer/stage/fonts.ts).
      const faces = await document.fonts.load(font, value);
      const loaded = faces.length > 0 && faces.every((f) => f.status === 'loaded');
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      ctx.font = font;
      const m = ctx.measureText(value);
      const pad = 8;
      c.width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + 2 * pad;
      c.height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + 2 * pad;
      ctx.fillStyle = `rgb(${bg},${bg},${bg})`;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.font = font;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(value, pad + m.actualBoundingBoxLeft, pad + m.actualBoundingBoxAscent);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const v: number[] = [];
      for (let i = 0; i < d.length; i += 4) v.push(Math.round((d[i]! + d[i + 1]! + d[i + 2]!) / 3));
      return { w: c.width, h: c.height, v, loaded };
    },
    { font, value, bg: BG },
  );
  const full: Gray = { w: r.w, h: r.h, v: Uint8Array.from(r.v) };
  return { gray: crop(full, inkBox(full, BG)!, BG), loaded: r.loaded };
}
