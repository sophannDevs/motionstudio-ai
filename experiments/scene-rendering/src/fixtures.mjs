// Purpose-made fixture art (D-06), generated as PNG files by Electron's nativeImage. No external images.
import { nativeImage } from "electron";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

function png(w, h, fn) {
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a] = fn(x, y); const i = (y * w + x) * 4;
    // nativeImage bitmaps are BGRA, premultiplied
    buf[i] = Math.round(b * a / 255); buf[i + 1] = Math.round(g * a / 255); buf[i + 2] = Math.round(r * a / 255); buf[i + 3] = a;
  }
  return nativeImage.createFromBitmap(buf, { width: w, height: h }).toPNG();
}
const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

export function makeFixtures(dir) {
  if (existsSync(path.join(dir, "done"))) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "bg.png"), png(1920, 1080, (x, y) => [40 + (x * 60) / 1920, 70 + (y * 80) / 1080, 120, 255]));
  const body = (r, g, b) => png(300, 500, (x, y) =>
    inEllipse(x, y, 150, 90, 80, 80) ? [240, 200, 170, 255] : inEllipse(x, y, 150, 320, 110, 170) ? [r, g, b, 255] : [0, 0, 0, 0]);
  writeFileSync(path.join(dir, "alex.png"), body(60, 120, 220));
  writeFileSync(path.join(dir, "mia.png"), body(220, 80, 120));
  writeFileSync(path.join(dir, "arm.png"), png(60, 200, (x, y) => (inEllipse(x, y, 30, 100, 26, 96) ? [240, 200, 170, 255] : [0, 0, 0, 0])));
  for (let i = 0; i < 20; i++) {
    writeFileSync(path.join(dir, `tex${i}.png`), png(512, 512, (x, y) => (inEllipse(x, y, 256, 256, 250, 250) ? [(i * 37) % 255, (x / 2) % 255, (y / 2) % 255, 255] : [0, 0, 0, 0])));
  }
  writeFileSync(path.join(dir, "prop.png"), png(128, 128, (x, y) => (inEllipse(x, y, 64, 64, 60, 60) ? [250, 210, 60, 255] : [0, 0, 0, 0])));
  writeFileSync(path.join(dir, "done"), "1");
}
