// TE-07 synthetic input: RGBA frames (a gradient with a moving box) and a 48 kHz stereo WAV.
import { writeFileSync } from "node:fs";

export function frameSource(w: number, h: number) {
  const base = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; base[i] = (x * 255) / w; base[i + 1] = (y * 255) / h; base[i + 2] = 128; base[i + 3] = 255;
  }
  const box = Math.round(Math.min(w, h) / 6);
  const row = Buffer.alloc(box * 4); for (let i = 0; i < box; i++) row.writeUInt32LE(0xff2bd0f8, i * 4); // RGBA bytes f8 d0 2b ff
  return (n: number): Buffer => {
    const f = Buffer.from(base); // copy
    const x0 = Math.round(((n * 13) % (w - box))), y0 = Math.round((h - box) / 2 + Math.sin(n / 15) * (h - box) / 3);
    for (let y = 0; y < box; y++) row.copy(f, ((y0 + y) * w + x0) * 4);
    return f;
  };
}

export function writeWav(path: string, seconds: number, rate = 48000): void {
  const n = Math.round(seconds * rate), data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) { const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000); data.writeInt16LE(v, i * 4); data.writeInt16LE(v, i * 4 + 2); }
  const hdr = Buffer.alloc(44);
  hdr.write("RIFF", 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write("WAVE", 8); hdr.write("fmt ", 12);
  hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(rate, 24);
  hdr.writeUInt32LE(rate * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write("data", 36); hdr.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([hdr, data]));
}
