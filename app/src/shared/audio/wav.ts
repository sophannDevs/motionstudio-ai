// A WAV file from planar float samples: IEEE float, 32 bits, interleaved (AUDIO_ENGINE §5). The export window
// writes the offline mix with it; FFmpeg reads it from the job's staging folder.

export const WAV_HEADER_BYTES = 58;

/** Bytes of a float WAV with this many frames and channels. */
export const wavBytes = (frames: number, channels: number): number => WAV_HEADER_BYTES + frames * channels * 4;

export function encodeWavFloat(channels: readonly Float32Array[], sampleRate: number): ArrayBuffer {
  const ch = channels.length;
  const frames = channels[0]?.length ?? 0;
  const data = frames * ch * 4;
  const buf = new ArrayBuffer(WAV_HEADER_BYTES + data);
  const v = new DataView(buf);
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, 'RIFF');
  v.setUint32(4, WAV_HEADER_BYTES - 8 + data, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 18, true); // fmt chunk size with cbSize
  v.setUint16(20, 3, true); // WAVE_FORMAT_IEEE_FLOAT
  v.setUint16(22, ch, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * ch * 4, true);
  v.setUint16(32, ch * 4, true);
  v.setUint16(34, 32, true);
  v.setUint16(36, 0, true); // cbSize
  str(38, 'fact');
  v.setUint32(42, 4, true);
  v.setUint32(46, frames, true);
  str(50, 'data');
  v.setUint32(54, data, true);
  // The data starts at byte 58, which is not 4-byte aligned, so samples are written through the DataView.
  let o = WAV_HEADER_BYTES;
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < ch; c++) {
      v.setFloat32(o, channels[c]![i]!, true);
      o += 4;
    }
  return buf;
}
