// Audio import checks (ASSET-02; ASSET_ENGINE §2; API_SPEC §4.2). The header decides the format; ffprobe, run as a
// separate process, confirms it and gives the duration, sample rate and channels. Its JSON is validated before
// use, and a file it cannot read is refused.
import { z } from 'zod';
import { TIMEBASE } from '../../shared/schema';

export type AudioMime = 'audio/wav' | 'audio/mpeg' | 'audio/ogg' | 'audio/flac';
export interface AudioInfo {
  mime: AudioMime;
  ext: 'wav' | 'mp3' | 'ogg' | 'flac';
  /** Ticks. */
  duration: number;
  sampleRate: number;
  channels: number;
}

/** Limits for one imported audio file [A]. */
export const AUDIO_LIMITS = { maxBytes: 1024 * 1024 * 1024, maxSeconds: 4 * 60 * 60 } as const;

const ascii = (b: Uint8Array, o: number, n: number) => (b.length >= o + n ? String.fromCharCode(...b.subarray(o, o + n)) : '');

/** The format from the first bytes: WAV, MP3 (ID3 tag or MPEG frame sync), Ogg or FLAC; null otherwise. */
export function audioHeader(b: Uint8Array): { mime: AudioMime; ext: AudioInfo['ext'] } | null {
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WAVE') return { mime: 'audio/wav', ext: 'wav' };
  if (ascii(b, 0, 4) === 'fLaC') return { mime: 'audio/flac', ext: 'flac' };
  if (ascii(b, 0, 4) === 'OggS') return { mime: 'audio/ogg', ext: 'ogg' };
  if (ascii(b, 0, 3) === 'ID3') return { mime: 'audio/mpeg', ext: 'mp3' };
  // MPEG audio frame sync: 11 set bits, layer III.
  if (b.length >= 2 && b[0] === 0xff && (b[1]! & 0xe0) === 0xe0 && (b[1]! & 0x06) === 0x02) return { mime: 'audio/mpeg', ext: 'mp3' };
  return null;
}

/** ffprobe arguments for one file: JSON out, only the `file` protocol, the path after a `file:` prefix. */
export function probeArgs(path: string): string[] {
  return ['-v', 'error', '-protocol_whitelist', 'file', '-print_format', 'json', '-show_format', '-show_streams', '-i', `file:${path}`];
}

const Num = z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/).transform(Number)]);
const ProbeJson = z.object({
  streams: z
    .array(
      z.object({
        codec_type: z.string(),
        codec_name: z.string().optional(),
        sample_rate: Num.optional(),
        channels: z.number().int().optional(),
        duration: Num.optional(),
      }),
    )
    .max(64),
  format: z.object({ format_name: z.string(), duration: Num.optional() }),
});

/** The codecs each header may carry. Ogg must be Vorbis (ASSET_ENGINE §2). */
const CODECS: Record<AudioMime, (c: string) => boolean> = {
  'audio/wav': (c) => c.startsWith('pcm_'),
  'audio/mpeg': (c) => c === 'mp3',
  'audio/ogg': (c) => c === 'vorbis',
  'audio/flac': (c) => c === 'flac',
};

export type AudioProbe = { ok: true; info: AudioInfo } | { ok: false; reason: string };

export function parseProbe(stdout: string, header: { mime: AudioMime; ext: AudioInfo['ext'] }): AudioProbe {
  let json: unknown;
  try {
    json = JSON.parse(stdout);
  } catch {
    return { ok: false, reason: 'The audio file could not be read.' };
  }
  const p = ProbeJson.safeParse(json);
  if (!p.success) return { ok: false, reason: 'The audio file could not be read.' };
  const audio = p.data.streams.filter((s) => s.codec_type === 'audio');
  if (p.data.streams.some((s) => s.codec_type === 'video' && s.codec_name !== 'mjpeg' && s.codec_name !== 'png'))
    return { ok: false, reason: 'This file has video. Import an audio file.' };
  const s = audio[0];
  if (audio.length !== 1 || !s) return { ok: false, reason: 'The file must have exactly one audio stream.' };
  if (!s.codec_name || !CODECS[header.mime](s.codec_name)) return { ok: false, reason: 'This audio format is not supported. Use WAV, MP3, Ogg Vorbis or FLAC.' };
  const seconds = s.duration ?? p.data.format.duration;
  if (seconds === undefined || !(seconds > 0)) return { ok: false, reason: 'The audio file has no length.' };
  if (seconds > AUDIO_LIMITS.maxSeconds) return { ok: false, reason: 'The audio file is longer than 4 hours.' };
  const sampleRate = s.sample_rate;
  const channels = s.channels;
  if (!sampleRate || sampleRate < 8000 || sampleRate > 384000) return { ok: false, reason: 'The sample rate is not supported.' };
  if (!channels || channels < 1 || channels > 8) return { ok: false, reason: 'Only 1 to 8 audio channels are supported.' };
  return { ok: true, info: { ...header, duration: Math.max(1, Math.round(seconds * TIMEBASE)), sampleRate: Math.round(sampleRate), channels } };
}
