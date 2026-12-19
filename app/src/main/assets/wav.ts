// A small RIFF/WAVE header reader for generated voice takes (PCM 16-bit from the sidecar). No decoding.

export type WavInfo =
  | { ok: true; sampleRate: number; channels: number; bitsPerSample: number; frames: number; durationSec: number }
  | { ok: false; reason: string };

export function probeWav(b: Uint8Array): WavInfo {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tag = (o: number) => String.fromCharCode(b[o]!, b[o + 1]!, b[o + 2]!, b[o + 3]!);
  if (b.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return { ok: false, reason: 'Not a WAV file.' };
  let off = 12;
  let fmt: { channels: number; sampleRate: number; blockAlign: number; bits: number; format: number } | null = null;
  while (off + 8 <= b.byteLength) {
    const id = tag(off);
    const size = v.getUint32(off + 4, true);
    const body = off + 8;
    if (id === 'fmt ' && size >= 16 && body + 16 <= b.byteLength) {
      fmt = {
        format: v.getUint16(body, true),
        channels: v.getUint16(body + 2, true),
        sampleRate: v.getUint32(body + 4, true),
        blockAlign: v.getUint16(body + 12, true),
        bits: v.getUint16(body + 14, true),
      };
    } else if (id === 'data') {
      if (!fmt) return { ok: false, reason: 'The WAV file has no format chunk.' };
      if (fmt.channels < 1 || fmt.channels > 8 || fmt.sampleRate <= 0 || fmt.blockAlign <= 0) return { ok: false, reason: 'The WAV format is not supported.' };
      const bytes = Math.min(size, b.byteLength - body);
      const frames = Math.floor(bytes / fmt.blockAlign);
      if (frames <= 0) return { ok: false, reason: 'The WAV file has no audio.' };
      return { ok: true, sampleRate: fmt.sampleRate, channels: fmt.channels, bitsPerSample: fmt.bits, frames, durationSec: frames / fmt.sampleRate };
    }
    off = body + size + (size % 2);
  }
  return { ok: false, reason: 'The WAV file has no audio data.' };
}
