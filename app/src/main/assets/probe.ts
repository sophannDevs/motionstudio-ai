// Image header checks for PNG, JPEG and WebP (ASSET_ENGINE §1). Pure: no Electron, no image library.
// The header gives the format, the pixel size and whether the image can have transparency.

export interface ImageInfo {
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  ext: 'png' | 'jpg' | 'webp';
  width: number;
  height: number;
  hasAlpha: boolean;
}
export type ProbeResult = { ok: true; info: ImageInfo } | { ok: false; reason: string };

/** Limits for one imported image [A]: larger files or sides are refused with a reason. */
export const IMAGE_LIMITS = { maxBytes: 256 * 1024 * 1024, maxSide: 16384 } as const;

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const u32be = (b: Uint8Array, o: number) => ((b[o]! << 24) >>> 0) + (b[o + 1]! << 16) + (b[o + 2]! << 8) + b[o + 3]!;
const u16be = (b: Uint8Array, o: number) => (b[o]! << 8) + b[o + 1]!;
const u16le = (b: Uint8Array, o: number) => b[o]! + (b[o + 1]! << 8);
const u24le = (b: Uint8Array, o: number) => b[o]! + (b[o + 1]! << 8) + (b[o + 2]! << 16);
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));

function probePng(b: Uint8Array): ProbeResult {
  if (b.length < 33 || ascii(b, 12, 4) !== 'IHDR') return { ok: false, reason: 'The PNG header is damaged.' };
  const width = u32be(b, 16);
  const height = u32be(b, 20);
  const colourType = b[25]!;
  let hasAlpha = colourType === 4 || colourType === 6;
  // A tRNS chunk before the image data also gives transparency.
  for (let o = 8; o + 8 <= b.length; ) {
    const len = u32be(b, o);
    const type = ascii(b, o + 4, 4);
    if (type === 'tRNS') hasAlpha = true;
    if (type === 'IDAT' || type === 'IEND') break;
    o += 12 + len;
  }
  return { ok: true, info: { mime: 'image/png', ext: 'png', width, height, hasAlpha } };
}

/** Whether a PNG's chunks run unbroken to its first IEND, and nothing follows that. It does not check the pixels. */
export function pngIsWhole(b: Uint8Array): boolean {
  for (let o = 8; o + 12 <= b.length; o += 12 + u32be(b, o)) if (ascii(b, o + 4, 4) === 'IEND') return u32be(b, o) === 0 && o + 12 === b.length;
  return false;
}

/** A PNG the window made and sent as base64 text (IPC-26, IPC-63). The checks run cheapest first; decoding is the last. */
export function madePng(
  text: string,
  limits: { maxBytes: number; maxSide: number },
  decodes: (bytes: Uint8Array, mime: string) => boolean | null,
): { ok: true; bytes: Buffer; info: ImageInfo } | { ok: false; reason: string } {
  const damaged = { ok: false, reason: 'The image data is damaged.' } as const;
  const bytes = Buffer.from(text, 'base64');
  // Buffer skips characters that are not base64, so the text must come back the same.
  if (bytes.toString('base64') !== text) return damaged;
  if (bytes.byteLength > limits.maxBytes) return { ok: false, reason: `The image is larger than ${limits.maxBytes / 1024 / 1024} MB.` };
  const probe = probeImage(bytes);
  if (!probe.ok) return probe;
  const { mime, width, height } = probe.info;
  if (mime !== 'image/png') return { ok: false, reason: 'Only PNG images can be saved here.' };
  if (Math.max(width, height) > limits.maxSide) return { ok: false, reason: `The image is larger than ${limits.maxSide} px on a side.` };
  // A cut-off file, or one with something added after its end, is refused.
  if (!pngIsWhole(bytes) || decodes(bytes, mime) === false) return damaged;
  return { ok: true, bytes, info: probe.info };
}

function probeJpeg(b: Uint8Array): ProbeResult {
  let o = 2;
  while (o + 4 <= b.length) {
    if (b[o] !== 0xff) return { ok: false, reason: 'The JPEG data is damaged.' };
    const marker = b[o + 1]!;
    if (marker === 0xff) {
      o += 1;
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      o += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break; // end of image or start of scan before a frame header
    const len = u16be(b, o + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      if (o + 9 > b.length) break;
      return { ok: true, info: { mime: 'image/jpeg', ext: 'jpg', height: u16be(b, o + 5), width: u16be(b, o + 7), hasAlpha: false } };
    }
    o += 2 + len;
  }
  return { ok: false, reason: 'The JPEG has no frame header.' };
}

function probeWebp(b: Uint8Array): ProbeResult {
  if (b.length < 30) return { ok: false, reason: 'The WebP file is too short.' };
  const chunk = ascii(b, 12, 4);
  if (chunk === 'VP8X') {
    const flags = b[20]!;
    return { ok: true, info: { mime: 'image/webp', ext: 'webp', width: u24le(b, 24) + 1, height: u24le(b, 27) + 1, hasAlpha: (flags & 0x10) !== 0 } };
  }
  if (chunk === 'VP8L') {
    if (b[20] !== 0x2f) return { ok: false, reason: 'The WebP data is damaged.' };
    const bits = b[21]! | (b[22]! << 8) | (b[23]! << 16) | (b[24]! << 24);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >>> 14) & 0x3fff) + 1;
    const hasAlpha = ((bits >>> 28) & 1) === 1;
    return { ok: true, info: { mime: 'image/webp', ext: 'webp', width, height, hasAlpha } };
  }
  if (chunk === 'VP8 ') {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return { ok: false, reason: 'The WebP data is damaged.' };
    return { ok: true, info: { mime: 'image/webp', ext: 'webp', width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff, hasAlpha: false } };
  }
  return { ok: false, reason: 'The WebP data is damaged.' };
}

/** Identifies the image by its content, never by its extension, and checks the limits. */
export function probeImage(b: Uint8Array): ProbeResult {
  let r: ProbeResult;
  if (b.length >= 8 && PNG_SIG.every((v, i) => b[i] === v)) r = probePng(b);
  else if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) r = probeJpeg(b);
  else if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') r = probeWebp(b);
  else return { ok: false, reason: 'Not a supported image. Use PNG, JPEG or WebP.' };
  if (!r.ok) return r;
  const { width, height } = r.info;
  if (width < 1 || height < 1) return { ok: false, reason: 'The image has no pixels.' };
  if (width > IMAGE_LIMITS.maxSide || height > IMAGE_LIMITS.maxSide)
    return { ok: false, reason: `The image is larger than ${IMAGE_LIMITS.maxSide} px on a side.` };
  return r;
}
