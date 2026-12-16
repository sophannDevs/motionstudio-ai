// FFmpeg-side checks for the M8 scenario test: ffprobe of an export, a decoded frame, decoded audio, and the ink
// comparison of text.e2e. Copied forward (not moved) from export.e2e and text.e2e.
import { execFileSync } from 'node:child_process';

export interface StreamInfo {
  streams: Record<string, string | number>[];
  format: { duration: string; size?: string };
}
export function probe(ffprobe: string, file: string): StreamInfo {
  return JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file]).toString()) as StreamInfo;
}

/** One decoded frame at `seconds`, as packed RGB (3 bytes a pixel). */
export function decodeFrame(ffmpeg: string, file: string, seconds: number): Buffer {
  return execFileSync(ffmpeg, ['-v', 'error', '-ss', String(seconds), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
    maxBuffer: 1920 * 1080 * 3 + 1024,
  });
}
export const pixelAt = (rgb: Buffer, width: number, x: number, y: number): [number, number, number] => {
  const i = (y * width + x) * 3;
  return [rgb[i]!, rgb[i + 1]!, rgb[i + 2]!];
};

/** The audio of an export as mono 32-bit float samples. */
export function decodeAudio(ffmpeg: string, file: string): Float32Array {
  const pcm = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-map', '0:a:0', '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength - (pcm.byteLength % 4)));
}

/** Start (seconds) of each run of loud samples, a run ending after `gapSeconds` of quiet. */
export function onsetsOf(samples: Float32Array, rate: number, threshold = 0.1, gapSeconds = 0.15): number[] {
  const out: number[] = [];
  let quietSince = Infinity;
  let inRun = false;
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]!) > threshold) {
      if (!inRun) out.push(i / rate);
      inRun = true;
      quietSince = i;
    } else if (inRun && i - quietSince > gapSeconds * rate) inRun = false;
  }
  return out;
}

/** A grey raster; ink is whatever is brighter than the midpoint between `bg` and white. */
export interface Gray { w: number; h: number; v: Uint8Array }
export const inkLevel = (bg: number) => (bg + 255) / 2;
export function inkBox(g: Gray, bg: number, y0 = 0, y1 = g.h): { x: number; y: number; w: number; h: number } | null {
  const ink = inkLevel(bg);
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let y = Math.max(0, y0); y < Math.min(g.h, y1); y++)
    for (let x = 0; x < g.w; x++)
      if (g.v[y * g.w + x]! > ink) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
export function crop(g: Gray, b: { x: number; y: number; w: number; h: number }, bg: number, pad = 4): Gray {
  const w = b.w + 2 * pad, h = b.h + 2 * pad;
  const v = new Uint8Array(w * h).fill(bg);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = b.x - pad + x, sy = b.y - pad + y;
      if (sx >= 0 && sy >= 0 && sx < g.w && sy < g.h) v[y * w + x] = g.v[sy * g.w + sx]!;
    }
  return { w, h, v };
}
/** Intersection over union of the ink masks at the best alignment within 2 px (the encoder blurs edges). */
export function inkIoU(a: Gray, b: Gray, bg: number): number {
  const level = inkLevel(bg);
  const ink = (g: Gray, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.v[y * g.w + x]! > level;
  let best = 0;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      let inter = 0, union = 0;
      for (let y = -2; y < Math.max(a.h, b.h) + 2; y++)
        for (let x = -2; x < Math.max(a.w, b.w) + 2; x++) {
          const ia = ink(a, x, y), ib = ink(b, x + dx, y + dy);
          if (ia && ib) inter++;
          if (ia || ib) union++;
        }
      if (union > 0) best = Math.max(best, inter / union);
    }
  return best;
}
/** An exported RGB frame as a grey raster. */
export function grayOf(rgb: Buffer, w: number, h: number): Gray {
  const v = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) v[i] = Math.round((rgb[i * 3]! + rgb[i * 3 + 1]! + rgb[i * 3 + 2]!) / 3);
  return { w, h, v };
}

/** A PNG decoded to RGBA (4 bytes a pixel), with its size from ffprobe. */
export function decodeImage(ffmpeg: string, ffprobe: string, file: string): { w: number; h: number; rgba: Buffer } {
  const info = probe(ffprobe, file).streams[0]!;
  const w = Number(info['width']);
  const h = Number(info['height']);
  const rgba = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: w * h * 4 + 1024 });
  return { w, h, rgba };
}

/** Frame number `n` of a video (counting from 0) as packed RGB at `w`×`h`. */
export function decodeFrameN(ffmpeg: string, file: string, n: number, w = 1920, h = 1080): Buffer {
  return execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-vf', `select=eq(n\\,${n}),scale=${w}:${h}`, '-fps_mode', 'passthrough', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
    maxBuffer: w * h * 3 + 1024,
  });
}
