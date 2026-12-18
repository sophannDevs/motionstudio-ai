// Every built-in export preset through the development FFmpeg (EXPORT-02 AC1, DEV-111): the MP4 has the preset's
// size and rate, checked with ffprobe. Skipped, with a message, when no FFmpeg or no H.264 encoder is found.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ffmpegArgs, videoEncoderFor } from '../../src/main/export/ffmpegArgs';
import { findTools, runTool } from '../../src/main/supervisor/tools';
import { encodeWavFloat } from '../../src/shared/audio';
import { AUDIO_KBPS, BUILTIN_PRESETS, videoKbps } from '../../src/shared/export';

const { ffmpeg: FFMPEG, ffprobe: FFPROBE } = await findTools({ packaged: false, resourcesPath: '', platform: process.platform, appPath: join(__dirname, '../..') });
const ENCODER = videoEncoderFor(process.platform);
const available = Boolean(FFMPEG && FFPROBE && ENCODER);
if (!available) console.warn('exportPresets: no development FFmpeg or H.264 encoder found; the preset probe is skipped');

describe.skipIf(!available)('built-in presets through FFmpeg (EXPORT-02 AC1)', () => {
  for (const preset of BUILTIN_PRESETS) {
    it(`${preset.name}: ${preset.width}×${preset.height} at ${preset.fps} fps`, async () => {
      const dir = mkdtempSync(join(tmpdir(), 'ms-preset-'));
      try {
        const frames = 6;
        const rate = 48000;
        const n = Math.round((frames / preset.fps) * rate);
        writeFileSync(join(dir, 'mix.wav'), new Uint8Array(encodeWavFloat([new Float32Array(n), new Float32Array(n)], rate)));
        // A small rendered frame scaled to the preset, as the export does when the canvas differs.
        const sw = 96;
        const sh = Math.round((sw * preset.height) / preset.width);
        const frame = new Uint8Array(sw * sh * 4).fill(128);
        const out = join(dir, 'out.mp4');
        const args = ffmpegArgs({ encoder: ENCODER!, srcWidth: sw, srcHeight: sh, width: preset.width, height: preset.height, fps: preset.fps, frames, sampleRate: rate, videoKbps: videoKbps('draft', preset.width, preset.height, preset.fps), audioKbps: AUDIO_KBPS, audioPath: join(dir, 'mix.wav'), outputPath: out });
        const r = await runTool(FFMPEG!, args, {
          cwd: dir,
          timeoutMs: 120_000,
          onSpawn: (child) => {
            for (let i = 0; i < frames; i++) child.stdin!.write(frame);
            child.stdin!.end();
          },
        });
        expect(r.outcome, r.stderrTail).toBe('ok');
        const probe = await runTool(FFPROBE!, ['-v', 'error', '-print_format', 'json', '-show_streams', `file:${out}`], { timeoutMs: 20_000 });
        const v = (JSON.parse(probe.stdout.toString()) as { streams: Record<string, string | number>[] }).streams.find((s) => s['codec_type'] === 'video')!;
        expect([v['codec_name'], v['width'], v['height'], v['r_frame_rate']]).toEqual(['h264', preset.width, preset.height, `${preset.fps}/1`]);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }, 150_000);
  }
});
