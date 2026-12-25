// The browser's part of the cut-out tool (DEV-211): project images to pixels, and pixels to a PNG. Colour profiles and
// a photo's rotation tag are applied by the decoder, so sizes come from the decoded image, never from the asset record
// (KI-42). Held in one object so that component tests, which have no real canvas, can replace it.
import { normalise, visibleRect, type Pixels, type Rect } from '../../../../shared/character';

/** Larger pictures are searched for their clear margin at this size [A]. */
const SEARCH_SIDE = 1024;

export interface OpenedImage {
  width: number;
  height: number;
  /** The box around what can be seen; null when the picture has no clear pixels at its edges to cut away. */
  autoFrame: () => Rect | null;
  /** A part of the picture, drawn at the given size. */
  read: (from: Rect, width: number, height: number) => Pixels;
}

function canvas(width: number, height: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('This image is too large to open.');
  return g;
}

const bytesOf = (p: Pixels) => new Uint8ClampedArray(p.data.buffer as ArrayBuffer, p.data.byteOffset, p.data.byteLength);

/** The pixels as a canvas takes them. They are shared, not copied. */
export const imageData = (p: Pixels): ImageData => new ImageData(bytesOf(p), p.width, p.height);

/** What is on the canvas as a PNG, in base64 text. */
export async function pngText(from: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((ok) => from.toBlob(ok, 'image/png'));
  if (!blob) throw new Error('The image could not be made.');
  const url = await new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => no(new Error('The image could not be read.'));
    r.readAsDataURL(blob);
  });
  return url.slice(url.indexOf(',') + 1);
}

export const cutImages = {
  async open(url: string): Promise<OpenedImage> {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // without it the canvas could not be read
    img.src = url;
    await img.decode();
    const { naturalWidth: width, naturalHeight: height } = img;
    const read = (from: Rect, w: number, h: number): Pixels => {
      const g = canvas(w, h);
      g.imageSmoothingEnabled = w !== from.width || h !== from.height;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, from.x, from.y, from.width, from.height, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      return { width: w, height: h, data: normalise(new Uint32Array(d.buffer, d.byteOffset, w * h)) };
    };
    return {
      width,
      height,
      read,
      autoFrame: () => {
        const k = Math.min(1, SEARCH_SIDE / Math.max(width, height));
        const w = Math.max(1, Math.round(width * k));
        const h = Math.max(1, Math.round(height * k));
        const r = visibleRect(read({ x: 0, y: 0, width, height }, w, h));
        if (!r) return null;
        // On a smaller copy the edge is known to one of its pixels, so one more is kept on each side.
        const more = k < 1 ? 1 : 0;
        const x = Math.max(0, Math.floor(((r.x - more) * width) / w));
        const y = Math.max(0, Math.floor(((r.y - more) * height) / h));
        const right = Math.min(width, Math.ceil(((r.x + r.width + more) * width) / w));
        const bottom = Math.min(height, Math.ceil(((r.y + r.height + more) * height) / h));
        return x === 0 && y === 0 && right === width && bottom === height ? null : { x, y, width: right - x, height: bottom - y };
      },
    };
  },

  /** A PNG of the pixels, as base64 text. */
  async encode(p: Pixels): Promise<string> {
    const g = canvas(p.width, p.height);
    g.putImageData(imageData(p), 0, 0);
    return pngText(g.canvas);
  },
};
