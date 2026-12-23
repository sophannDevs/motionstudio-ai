// The open mouth shape of a mouth set made from the drawing (CHAR-12; DEV-212): a simple built-in one, or a chosen
// picture, placed on a clear image of the mouth part's size. The preview and the saved image are drawn by the same
// function. Held in one object so that component tests, which have no real canvas, can replace it.
import type { Rect } from '../../../shared/character';

/** Draws the open shape into `box`; without a picture, the built-in one. */
export function drawOpenMouth(g: CanvasRenderingContext2D, box: Rect, picture: CanvasImageSource | null): void {
  if (picture) {
    g.drawImage(picture, box.x, box.y, box.width, box.height);
    return;
  }
  const rx = box.width / 2;
  const ry = box.height / 2;
  const cx = box.x + rx;
  const cy = box.y + ry;
  const line = Math.max(1, box.height * 0.08);
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, Math.max(0.5, rx - line / 2), Math.max(0.5, ry - line / 2), 0, 0, Math.PI * 2);
  g.fillStyle = '#5b1c22';
  g.fill();
  g.clip();
  g.beginPath();
  g.ellipse(cx, cy + ry * 0.75, rx * 0.7, ry * 0.6, 0, 0, Math.PI * 2);
  g.fillStyle = '#c9646b';
  g.fill();
  g.restore();
  g.beginPath();
  g.ellipse(cx, cy, Math.max(0.5, rx - line / 2), Math.max(0.5, ry - line / 2), 0, 0, Math.PI * 2);
  g.lineWidth = line;
  g.strokeStyle = '#2b0d10';
  g.stroke();
}

export const mouthImages = {
  /** A project image, ready to draw onto a canvas that is read afterwards. */
  async load(url: string): Promise<CanvasImageSource> {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    await img.decode();
    return img;
  },
  /** A PNG of the given size, clear except for the open shape, as base64 text. */
  png(size: { width: number; height: number }, box: Rect, picture: CanvasImageSource | null): string {
    const c = document.createElement('canvas');
    c.width = size.width;
    c.height = size.height;
    const g = c.getContext('2d');
    if (!g) throw new Error('This image is too large to make.');
    drawOpenMouth(g, box, picture);
    const url = c.toDataURL('image/png');
    return url.slice(url.indexOf(',') + 1);
  },
};
