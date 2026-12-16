// Peak signal-to-noise ratio of two 8-bit pictures (TE-14, ANIM-07 AC1). The codec tolerance for "a preview frame
// and the exported frame match" is PSNR ≥ 40 dB over the whole frame, measured against the rendered frame after
// the export's own 4:2:0 BT.709 conversion, so only what the encoder loses counts (owner, 2026-12-16; PROPOSED in
// EXPORT_ENGINE §8). The conversion alone can cost more than that on hard-edged saturated colour.

/** The agreed codec tolerance for frame parity, in dB. */
export const PARITY_PSNR_DB = 40;

/**
 * PSNR in dB over the colour channels of two pictures of the same size. `stride` is the bytes per pixel of each
 * (3 for RGB, 4 for RGBA); alpha is ignored. Identical pictures give Infinity.
 */
export function psnr(a: Uint8Array, aStride: number, b: Uint8Array, bStride: number, pixels: number): number {
  if (a.length < pixels * aStride || b.length < pixels * bStride) throw new Error('psnr: a picture is smaller than the pixel count');
  let sum = 0;
  for (let i = 0; i < pixels; i++)
    for (let c = 0; c < 3; c++) {
      const d = a[i * aStride + c]! - b[i * bStride + c]!;
      sum += d * d;
    }
  const mse = sum / (pixels * 3);
  return mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
}
