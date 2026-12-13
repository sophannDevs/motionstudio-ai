// Synthetic audio for tests: 16-bit PCM WAV files built in memory.

/** A mono or stereo 16-bit WAV. `sample(i, ch)` returns a value in −1..1. */
export function wav(opts: { seconds: number; sampleRate?: number; channels?: number; sample?: (i: number, ch: number) => number }): Uint8Array {
  const rate = opts.sampleRate ?? 48000;
  const ch = opts.channels ?? 1;
  const frames = Math.round(opts.seconds * rate);
  const data = frames * ch * 2;
  const b = new DataView(new ArrayBuffer(44 + data));
  const str = (o: number, s: string) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  b.setUint32(4, 36 + data, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  b.setUint32(16, 16, true);
  b.setUint16(20, 1, true);
  b.setUint16(22, ch, true);
  b.setUint32(24, rate, true);
  b.setUint32(28, rate * ch * 2, true);
  b.setUint16(32, ch * 2, true);
  b.setUint16(34, 16, true);
  str(36, 'data');
  b.setUint32(40, data, true);
  const f = opts.sample ?? ((i: number) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / rate));
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < ch; c++) b.setInt16(44 + (i * ch + c) * 2, Math.max(-32768, Math.min(32767, Math.round(f(i, c) * 32767))), true);
  return new Uint8Array(b.buffer);
}
