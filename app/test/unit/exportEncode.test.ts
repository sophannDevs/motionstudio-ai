// Export rules and the FFmpeg arguments (EXPORT-01, EXPORT-03, EXPORT-05; DEC-044). The last test runs the
// development FFmpeg on synthetic bottom-up RGBA frames and checks the MP4 with ffprobe: codecs, size, rate,
// duration, and that the picture is the right way up with the right colours.
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ffmpegArgs, hasExportEncoders, type EncodeSpec } from '../../src/main/export/ffmpegArgs';
import { runTool } from '../../src/main/supervisor/tools';
import { encodeWavFloat, wavBytes } from '../../src/shared/audio';
import { BUILTIN_PRESETS, frameCount, outputName, preflight, presetFits, resolveRange, usedAssets } from '../../src/shared/export';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Asset, type ProjectDocument } from '../../src/shared/schema';

const FFMPEG = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((p) => existsSync(p));
const FFPROBE = ['/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe'].find((p) => existsSync(p));

const doc = (): ProjectDocument => newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T10:00:00.000Z', appVersion: '0.1.0' });

describe('export rules (EXPORT-03, EXPORT-05)', () => {
  it('disables presets of another aspect, and counts frames that start inside the range', () => {
    const d = doc(); // 1920×1080
    expect(BUILTIN_PRESETS.filter((p) => presetFits(p, d.settings)).map((p) => p.id)).toEqual(['youtube', 'facebook']);
    expect(frameCount(0, 10 * TIMEBASE, 30)).toBe(300);
    expect(frameCount(0, TIMEBASE / 60, 30)).toBe(1);
  });

  it('resolves whole project, one scene and in/out; a range past the end is cut with a note', () => {
    const d = doc();
    expect(resolveRange(d, { kind: 'project' })).toEqual({ start: 0, end: 10 * TIMEBASE });
    expect(resolveRange(d, { kind: 'scene', sceneId: 's1' })).toEqual({ start: 0, end: 10 * TIMEBASE });
    expect(resolveRange(d, { kind: 'inout' })).toHaveProperty('problem');
    d.range = { in: 2 * TIMEBASE, out: 12 * TIMEBASE };
    expect(resolveRange(d, { kind: 'inout' })).toEqual({ start: 2 * TIMEBASE, end: 10 * TIMEBASE, note: 'The range was cut to the end of the project.' });
  });

  it('cleans output names and refuses empty and reserved ones (IS:472)', () => {
    expect(outputName(' My: film?.mp4 ')).toEqual({ name: 'My_ film_.mp4' });
    expect(outputName('   ')).toHaveProperty('problem');
    expect(outputName('CON')).toHaveProperty('problem');
  });

  it('blocks on missing media, an empty range, a bad name and no encoder; warns on placeholders', () => {
    const d = doc();
    const img = (id: string, extra: Partial<Asset> = {}): Asset => ({
      id,
      kind: 'image',
      name: `${id}.png`,
      storage: 'copied',
      path: `assets/images/${id}.png`,
      sizeBytes: 1,
      sha256: 'a'.repeat(64),
      mime: 'image/png',
      image: { width: 1, height: 1, hasAlpha: false },
      origin: { kind: 'import' },
      importedAt: '2026-12-13T10:00:00.000Z',
      ...extra,
    });
    d.entities.assets.sky = img('sky');
    d.entities.assets.box = img('box', { placeholder: true });
    for (const [id, asset] of [['l1', 'sky'], ['l2', 'box']] as const) {
      d.entities.layers[id] = { id, name: id, kind: 'object', visible: true, locked: false, assetId: asset, base: {}, anim: {}, blendMode: 'normal' };
      d.entities.clips[`c${id}`] = { id: `c${id}`, layerId: id, start: 0, duration: 5 * TIMEBASE };
    }
    const range = resolveRange(d, { kind: 'project' });
    expect([...usedAssets(d, 0, 10 * TIMEBASE)].sort()).toEqual(['box', 'sky']);
    expect([...usedAssets(d, 6 * TIMEBASE, 10 * TIMEBASE)]).toEqual([]);
    const p = preflight(d, { range, fileName: 'film', missing: new Set(['sky']), encoder: false });
    expect(p.map((x) => [x.kind, x.code])).toEqual([
      ['blocker', 'missingMedia'],
      ['warning', 'placeholder'],
      ['blocker', 'noEncoder'],
    ]);
    expect(p[0]!.fix?.route).toBe('/library');
    const q = preflight(d, { range: { problem: 'The in/out range is empty.' }, fileName: '', missing: new Set(), encoder: true });
    expect(q.map((x) => x.code)).toEqual(['emptyRange', 'badName']);
  });
});

describe('FFmpeg arguments (DEC-044)', () => {
  const spec: EncodeSpec = {
    srcWidth: 64,
    srcHeight: 48,
    width: 65,
    height: 49,
    fps: 30,
    frames: 15,
    sampleRate: 48000,
    videoKbps: 800,
    audioKbps: 192,
    audioPath: '/staging/mix.wav',
    outputPath: '/out/.film.mp4.partial',
  };
  it('uses only VideoToolbox and AAC, the file and pipe protocols, even sizes, and file: paths', () => {
    const a = ffmpegArgs(spec);
    expect(a).not.toContain('libx264');
    expect(a[a.indexOf('-c:v') + 1]).toBe('h264_videotoolbox');
    expect(a[a.indexOf('-c:a') + 1]).toBe('aac');
    expect(a.filter((x, i) => a[i - 1] === '-protocol_whitelist')).toEqual(['pipe', 'file']);
    expect(a[a.indexOf('-vf') + 1]).toContain('scale=64:48');
    expect(a).toContain('file:/staging/mix.wav');
    expect(a.at(-1)).toBe('file:/out/.film.mp4.partial');
    expect(() => ffmpegArgs({ ...spec, frames: 0 })).toThrow();
  });
  it('reads the encoder list', () => {
    expect(hasExportEncoders(' V....D h264_videotoolbox    VideoToolbox H.264 Encoder\n A....D aac   AAC (Advanced Audio Coding)\n')).toBe(true);
    expect(hasExportEncoders(' A....D aac   AAC\n')).toBe(false);
  });
});

describe.skipIf(!FFMPEG || !FFPROBE)('encoding with the development FFmpeg', () => {
  it('writes an H.264 and AAC MP4 of the right size, rate and length, the right way up', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ms-encode-'));
    try {
      const w = 64;
      const h = 48;
      const frames = 15;
      const rate = 48000;
      const n = Math.round((frames / 30) * rate);
      const tone = new Float32Array(n).map((_, i) => 0.3 * Math.sin((2 * Math.PI * 440 * i) / rate));
      const wav = encodeWavFloat([tone, tone], rate);
      expect(wav.byteLength).toBe(wavBytes(n, 2));
      writeFileSync(join(dir, 'mix.wav'), new Uint8Array(wav));
      // Bottom-up rows, as WebGL reads them: red in the top-left quarter of the picture means the LAST rows.
      const frame = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const top = h - 1 - y < h / 2;
          const red = top && x < w / 2;
          frame.set(red ? [220, 30, 30, 255] : [20, 20, 200, 255], (y * w + x) * 4);
        }
      const out = join(dir, 'out.mp4');
      const args = ffmpegArgs({ srcWidth: w, srcHeight: h, width: w, height: h, fps: 30, frames, sampleRate: rate, videoKbps: 800, audioKbps: 128, audioPath: join(dir, 'mix.wav'), outputPath: out });
      const r = await runTool(FFMPEG!, args, {
        cwd: dir,
        timeoutMs: 60_000,
        onSpawn: (child) => {
          for (let i = 0; i < frames; i++) child.stdin!.write(frame);
          child.stdin!.end();
        },
      });
      expect(r.outcome, r.stderrTail).toBe('ok');
      const probe = await runTool(FFPROBE!, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', `file:${out}`], { timeoutMs: 20_000 });
      const info = JSON.parse(probe.stdout.toString()) as { streams: Record<string, string | number>[]; format: { duration: string } };
      const v = info.streams.find((s) => s['codec_type'] === 'video')!;
      const a = info.streams.find((s) => s['codec_type'] === 'audio')!;
      expect([v['codec_name'], v['width'], v['height'], v['r_frame_rate'], v['pix_fmt']]).toEqual(['h264', 64, 48, '30/1', 'yuv420p']);
      expect([a['codec_name'], a['sample_rate'], a['channels']]).toEqual(['aac', '48000', 2]);
      expect(Math.abs(Number(info.format.duration) - 0.5)).toBeLessThanOrEqual(1 / 30 + 0.03);
      // One decoded frame as RGB: the top-left is red, the bottom-right blue.
      const raw = join(dir, 'f.rgb');
      const dec = await runTool(FFMPEG!, ['-v', 'error', '-i', `file:${out}`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', `file:${raw}`], { timeoutMs: 20_000 });
      expect(dec.outcome, dec.stderrTail).toBe('ok');
      const px = readFileSync(raw);
      const at = (x: number, y: number) => [...px.subarray((y * w + x) * 3, (y * w + x) * 3 + 3)];
      const near = (c: number[], want: number[]) => c.every((v2, i) => Math.abs(v2 - want[i]!) <= 30);
      expect(near(at(8, 8), [220, 30, 30]), String(at(8, 8))).toBe(true);
      expect(near(at(w - 8, h - 8), [20, 20, 200]), String(at(w - 8, h - 8))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
