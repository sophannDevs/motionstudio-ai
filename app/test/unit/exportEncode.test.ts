// Export rules and the FFmpeg arguments (EXPORT-01, EXPORT-03, EXPORT-05; DEC-044). The last test runs the
// development FFmpeg, with the platform's H.264 encoder, on synthetic bottom-up RGBA frames and checks the MP4
// with ffprobe: codecs, size, rate,
// duration, and that the picture is the right way up with the right colours.
import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ffmpegArgs, hasExportEncoders, videoEncoderFor, type EncodeSpec } from '../../src/main/export/ffmpegArgs';
import { findTools, runTool } from '../../src/main/supervisor/tools';
import { encodeWavFloat, mixPlan, wavBytes } from '../../src/shared/audio';
import { addAudioClip, setAudioClipGain, setAudioTrack } from '../../src/shared/commands';
import { PARITY_PSNR_DB, psnr } from '../support/psnr';
import { parseRoute } from '../../src/shared/nav/routes';
import { BUILTIN_PRESETS, frameCount, videoKbps, outputName, preflight, presetFits, resolveRange, usedAssets } from '../../src/shared/export';
import { EXPORT_PRESET_IDS, NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Asset, type ProjectDocument } from '../../src/shared/schema';

// The development FFmpeg, found as the app finds it (DEC-044), and this platform's encoder.
const { ffmpeg: FFMPEG, ffprobe: FFPROBE } = await findTools({ packaged: false, resourcesPath: '', platform: process.platform, appPath: join(__dirname, '../..') });
const ENCODER = videoEncoderFor(process.platform);

const doc = (): ProjectDocument => newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T10:00:00.000Z', appVersion: '0.1.0' });

describe('export rules (EXPORT-03, EXPORT-05)', () => {
  it('disables presets of another aspect, and counts frames that start inside the range', () => {
    const d = doc(); // 1920×1080
    expect(BUILTIN_PRESETS.filter((p) => presetFits(p, d.settings)).map((p) => p.id)).toEqual(['youtube', 'youtube2k', 'facebook']);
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
    // DEV-111: the fix link names the missing asset, and it is one of the app's routes.
    expect(p[0]!.fix?.route).toBe('/library?asset=sky');
    expect(parseRoute(p[0]!.fix!.route)).toEqual({ to: 'library', asset: 'sky' });
    const q = preflight(d, { range: { problem: 'The in/out range is empty.' }, fileName: '', missing: new Set(), encoder: true });
    expect(q.map((x) => x.code)).toEqual(['emptyRange', 'badName']);
  });

  it('warns when a text layer in the range has letters its font does not include (DEV-082, SYS-06)', () => {
    const d = doc();
    const text = (id: string, value: string, fontFamily: 'Inter' | 'Noto Sans Khmer' | 'Noto Sans KR', start: number, visible = true) => {
      d.entities.layers[id] = { id, name: id, kind: 'text', visible, locked: false, text: { value, fontFamily, fontSize: 40, color: '#FFFFFF', align: 'center' }, base: {}, anim: {}, blendMode: 'normal' };
      d.entities.clips[`c${id}`] = { id: `c${id}`, layerId: id, start, duration: TIMEBASE };
    };
    text('khmerInInter', 'Hello សួស្តី', 'Inter', 0);
    text('mixed', 'សួស្តី 안녕', 'Noto Sans Khmer', 0);
    text('fine', 'សួស្តី', 'Noto Sans Khmer', 0);
    text('hidden', '안녕', 'Inter', 0, false);
    text('later', '안녕', 'Inter', 8 * TIMEBASE);
    const p = preflight(d, { range: { start: 0, end: 5 * TIMEBASE }, fileName: 'film', missing: new Set(), encoder: true }).filter((x) => x.code === 'font');
    expect(p.map((x) => [x.kind, x.message])).toEqual([
      ['warning', '“khmerInInter” has Khmer letters in Inter, which does not include them. Choose Noto Sans Khmer in Properties to export them with the bundled font.'],
      ['warning', '“mixed” has Korean letters in Noto Sans Khmer, which does not include them. Choose Noto Sans KR in Properties to export them with the bundled font.'],
    ]);
  });
});

describe('FFmpeg arguments (DEC-044)', () => {
  const spec: EncodeSpec = {
    encoder: 'h264_videotoolbox',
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
  it('uses only the given H.264 encoder and AAC, the file and pipe protocols, even sizes, and file: paths', () => {
    const a = ffmpegArgs(spec);
    expect(a).not.toContain('libx264');
    expect(a[a.indexOf('-c:v') + 1]).toBe('h264_videotoolbox');
    expect(a[a.indexOf('-c:a') + 1]).toBe('aac');
    expect(a.filter((x, i) => a[i - 1] === '-protocol_whitelist')).toEqual(['pipe', 'file']);
    expect(a[a.indexOf('-vf') + 1]).toContain('scale=64:48');
    expect(a).toContain('file:/staging/mix.wav');
    expect(a.at(-1)).toBe('file:/out/.film.mp4.partial');
    expect(() => ffmpegArgs({ ...spec, frames: 0 })).toThrow();
    const mf = ffmpegArgs({ ...spec, encoder: 'h264_mf' });
    expect(mf[mf.indexOf('-c:v') + 1]).toBe('h264_mf');
    expect(mf).not.toContain('h264_videotoolbox');
  });
  it('picks VideoToolbox on macOS, Media Foundation on Windows, and nothing elsewhere', () => {
    expect(videoEncoderFor('darwin')).toBe('h264_videotoolbox');
    expect(videoEncoderFor('win32')).toBe('h264_mf');
    expect(videoEncoderFor('linux')).toBeUndefined();
  });
  it('reads the encoder list', () => {
    const mac = ' V....D h264_videotoolbox    VideoToolbox H.264 Encoder\n A....D aac   AAC (Advanced Audio Coding)\n';
    // FFmpeg on Windows ends its lines with CRLF.
    const win = ' V....D h264_mf              H264 via MediaFoundation (codec h264)\r\n A....D aac                  AAC (Advanced Audio Coding)\r\n';
    expect(hasExportEncoders(mac, 'h264_videotoolbox')).toBe(true);
    expect(hasExportEncoders(mac, 'h264_mf')).toBe(false);
    expect(hasExportEncoders(win, 'h264_mf')).toBe(true);
    expect(hasExportEncoders(' A....D aac   AAC\n', 'h264_videotoolbox')).toBe(false);
  });
});

describe('frame parity measure (TE-14, ANIM-07 AC1)', () => {
  it('PSNR is infinite for equal pictures, ignores alpha, and is 10·log10(255²/MSE) otherwise', () => {
    const rgba = new Uint8Array([10, 20, 30, 255, 40, 50, 60, 0]);
    const rgb = new Uint8Array([10, 20, 30, 40, 50, 60]);
    expect(psnr(rgba, 4, rgb, 3, 2)).toBe(Infinity);
    // One channel off by 10 in six: MSE 100/6.
    const off = new Uint8Array([10, 20, 40, 40, 50, 60]);
    expect(psnr(rgb, 3, off, 3, 2)).toBeCloseTo(10 * Math.log10((255 * 255 * 6) / 100), 9);
    expect(() => psnr(rgb, 3, off, 3, 3)).toThrow();
    expect(PARITY_PSNR_DB).toBe(40);
  });
});

describe.skipIf(!FFMPEG || !FFPROBE || !ENCODER)(`encoding with the development FFmpeg (${ENCODER ?? 'no encoder'})`, () => {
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
      const args = ffmpegArgs({ encoder: ENCODER!, srcWidth: w, srcHeight: h, width: w, height: h, fps: 30, frames, sampleRate: rate, videoKbps: 800, audioKbps: 128, audioPath: join(dir, 'mix.wav'), outputPath: out });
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
  // AUDIO-02 AC2 (DEV-161): gain is exported. The clip's gain (−6 dB) and its track's (−3 dB) come from the mix
  // plan that playback and export share; the mix is written as the export window writes it (a float WAV), encoded
  // with the export's FFmpeg arguments, decoded, and its level compared with the same clip at 0 dB. The Web Audio
  // graph that applies the plan in the export window cannot run in Node; the e2e tests cover it on the desktop.
  it('exports a clip at its clip and track gain: −9 dB in the decoded AAC, within 0.5 dB', async () => {
    const rate = 48000;
    const S = (s: number) => Math.round(s * TIMEBASE);
    const tone: Asset = { id: 'tone', kind: 'audio', name: 'tone.wav', storage: 'copied', path: 'assets/audio/tone.wav', sizeBytes: 100, sha256: 'b'.repeat(64), mime: 'audio/wav', audio: { duration: S(1), sampleRate: rate, channels: 2 }, origin: { kind: 'import' }, importedAt: '2026-12-13T10:00:00.000Z' };
    let d = doc();
    d.entities.assets.tone = tone;
    d = produce(d, addAudioClip({ clipId: 'a1', asset: tone, kind: 'music', trackId: 't1', newTrack: true, start: 0, duration: S(1) }));
    const level = async (x: ProjectDocument, name: string): Promise<number> => {
      const [p] = mixPlan(x, 0, S(1));
      expect(p, 'the clip is in the mix').toBeDefined();
      expect(p!.pan).toBe(0); // a stereo source at pan 0 passes through the panner unchanged
      const n = rate;
      const ch = new Float32Array(n).map((_, i) => p!.gain * 0.5 * Math.sin((2 * Math.PI * 440 * i) / rate));
      const dir = mkdtempSync(join(tmpdir(), `ms-gain-${name}-`));
      try {
        writeFileSync(join(dir, 'mix.wav'), new Uint8Array(encodeWavFloat([ch, ch], rate)));
        const out = join(dir, 'out.mp4');
        const frames = 30;
        const frame = new Uint8Array(16 * 16 * 4).fill(128);
        const r = await runTool(FFMPEG!, ffmpegArgs({ encoder: ENCODER!, srcWidth: 16, srcHeight: 16, width: 16, height: 16, fps: 30, frames, sampleRate: rate, videoKbps: 200, audioKbps: 192, audioPath: join(dir, 'mix.wav'), outputPath: out }), {
          cwd: dir,
          timeoutMs: 60_000,
          onSpawn: (child) => {
            for (let i = 0; i < frames; i++) child.stdin!.write(frame);
            child.stdin!.end();
          },
        });
        expect(r.outcome, r.stderrTail).toBe('ok');
        const raw = join(dir, 'a.f32');
        const dec = await runTool(FFMPEG!, ['-v', 'error', '-i', `file:${out}`, '-vn', '-ar', String(rate), '-f', 'f32le', `file:${raw}`], { timeoutMs: 20_000 });
        expect(dec.outcome, dec.stderrTail).toBe('ok');
        const b = readFileSync(raw);
        // Stereo, interleaved: the left channel (a mono downmix would add 3 dB).
        const s = new Float32Array(b.buffer, b.byteOffset, Math.floor(b.byteLength / 4)).filter((_, i) => i % 2 === 0);
        // The middle half second: clear of the encoder's priming and of the end.
        const mid = s.subarray(Math.round(0.25 * rate), Math.round(0.75 * rate));
        return 20 * Math.log10(Math.sqrt(mid.reduce((a, v) => a + v * v, 0) / mid.length));
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };
    const unity = await level(d, 'unity');
    const gained = await level(produce(produce(d, setAudioClipGain(['a1'], -6)), setAudioTrack('t1', { gainDb: -3 })), 'gained');
    // A 0.5-amplitude sine is −9.03 dBFS RMS; the export keeps it within AAC tolerance.
    expect(Math.abs(unity - -9.03), `0 dB clip: ${unity.toFixed(2)} dBFS`).toBeLessThanOrEqual(0.5);
    expect(Math.abs(gained - unity - -9), `gain in the export: ${(gained - unity).toFixed(2)} dB`).toBeLessThanOrEqual(0.5);
    console.info(`AUDIO-02 AC2: 0 dB clip ${unity.toFixed(2)} dBFS; −6 dB clip on a −3 dB track ${gained.toFixed(2)} dBFS; difference ${(gained - unity).toFixed(2)} dB`);
  }, 60_000);
  // ANIM-07 AC1, the codec half of TE-14 (DEV-161): a frame as the export window reads it (RGBA, bottom row first)
  // goes through the export's FFmpeg arguments at the default quality (Standard) and the YouTube preset. The
  // reference is the same frame through the same arguments with the video stored uncompressed, so it carries the
  // export's 4:2:0 BT.709 conversion and nothing else; both are decoded the same way. The agreed tolerance is
  // PSNR ≥ 40 dB against that reference (owner, 2026-12-16). The other half, that the export window draws what
  // Preview draws, needs the renderer and runs on the desktop (e2e).
  it('keeps an encoded 1080p frame within the parity tolerance (PSNR ≥ 40 dB against its 4:2:0 conversion) at Standard quality', async () => {
    const w = 1920;
    const h = 1080;
    const frames = 30;
    // A cartoon-like frame, top row first: a flat sky, a gradient ground, hard-edged shapes, 1 px and 2 px strokes.
    const top = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let c: [number, number, number] = y < 700 ? [120, 170, 230] : [60 + Math.round(((y - 700) / 380) * 80), 140, 70];
        if ((x - 500) ** 2 + (y - 400) ** 2 < 180 ** 2) c = [230, 60, 50];
        if (x > 1100 && x < 1500 && y > 300 && y < 650) c = [250, 210, 60];
        if (y > 850 && y < 950 && (x % 40 < 2 || (y % 30 < 2 && x > 200 && x < 1700))) c = [20, 20, 20];
        top.set([...c, 255], (y * w + x) * 4);
      }
    const bottomUp = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) bottomUp.set(top.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    const dir = mkdtempSync(join(tmpdir(), 'ms-parity-'));
    try {
      const rate = 48000;
      writeFileSync(join(dir, 'mix.wav'), new Uint8Array(encodeWavFloat([new Float32Array(rate), new Float32Array(rate)], rate)));
      const kbps = videoKbps('standard', w, h, 30);
      const spec = { encoder: ENCODER!, srcWidth: w, srcHeight: h, width: w, height: h, fps: 30, frames, sampleRate: rate, videoKbps: kbps, audioKbps: 192, audioPath: join(dir, 'mix.wav') };
      const exportArgs = ffmpegArgs({ ...spec, outputPath: join(dir, 'out.mp4') });
      // The reference: the export's arguments with only the video codec (and so the container) changed.
      const refArgs = ffmpegArgs({ ...spec, outputPath: join(dir, 'ref.nut') }).flatMap((a, i, all) =>
        all[i - 1] === '-c:v' ? ['rawvideo'] : a === '-b:v' || all[i - 1] === '-b:v' || a === '-movflags' || all[i - 1] === '-movflags' ? [] : all[i - 1] === '-f' && a === 'mp4' ? ['nut'] : [a],
      );
      expect(refArgs.filter((a, i) => a !== exportArgs[i]).length).toBeGreaterThan(0);
      expect(refArgs[refArgs.indexOf('-vf') + 1]).toBe(exportArgs[exportArgs.indexOf('-vf') + 1]);
      const decoded = async (args: string[], name: string): Promise<Buffer> => {
        const r = await runTool(FFMPEG!, args, {
          cwd: dir,
          timeoutMs: 60_000,
          onSpawn: (child) => {
            for (let i = 0; i < frames; i++) child.stdin!.write(bottomUp);
            child.stdin!.end();
          },
        });
        expect(r.outcome, r.stderrTail).toBe('ok');
        const raw = join(dir, `${name}.rgb`);
        // Read back as BT.709 limited range, as the export wrote it: the NUT file carries no colour tags.
        const dec = await runTool(FFMPEG!, ['-v', 'error', '-i', `file:${args.at(-1)!.slice('file:'.length)}`, '-vf', 'scale=in_color_matrix=bt709:in_range=tv,format=rgb24', '-f', 'rawvideo', `file:${raw}`], { timeoutMs: 60_000 });
        expect(dec.outcome, dec.stderrTail).toBe('ok');
        return readFileSync(raw);
      };
      const out = await decoded(exportArgs, 'out');
      const ref = await decoded(refArgs, 'ref');
      const size = w * h * 3;
      expect(out.length).toBe(size * frames);
      // Every source frame is the same picture, so frame n of each is compared; the NUT reference may end one frame later.
      expect(ref.length).toBeGreaterThanOrEqual(size * frames);
      const at = (b: Buffer, n: number) => b.subarray(n * size, (n + 1) * size);
      const sampled = [0, 1, 15, 29];
      const values = sampled.map((n) => psnr(at(ref, n), 3, at(out, n), 3, w * h));
      const conversion = psnr(top, 4, at(ref, 0), 3, w * h);
      console.info(`ANIM-07 AC1 (TE-14 codec half), ${ENCODER} at ${kbps} kb/s: PSNR against the 4:2:0 reference ${values.map((v) => v.toFixed(2)).join(', ')} dB (frames ${sampled.join(', ')}); the 4:2:0 conversion alone ${conversion.toFixed(2)} dB against the RGB frame`);
      for (const v of values) expect(v).toBeGreaterThanOrEqual(PARITY_PSNR_DB);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});

describe('the 2K preset (DD-41)', () => {
  it('is 2560×1440, and every preset ID passes the schema', () => {
    expect(BUILTIN_PRESETS.find((p) => p.id === 'youtube2k')).toMatchObject({ width: 2560, height: 1440, fps: 30 });
    expect(BUILTIN_PRESETS.map((p) => p.id)).toEqual([...EXPORT_PRESET_IDS]);
  });
});
