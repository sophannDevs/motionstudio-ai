// DEV-071 (ASSET-02) and the tool runner of DEV-049: header checks, ffprobe parsing, the runner's limits, the
// development tool table (DEC-044), audio import in the project service and serving audio over ms-media:.
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audioHeader, parseProbe, probeArgs } from '../../src/main/assets/audioProbe';
import { findTools, redactPaths, runTool } from '../../src/main/supervisor/tools';
import { ProjectService } from '../../src/main/project/service';
import { createMediaHandler } from '../../src/main/media';
import { NEW_PROJECT_DEFAULTS, TIMEBASE } from '../../src/shared/schema';
import { wav } from '../support/audio';
import { png } from '../support/images';

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ms-audio-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const NODE = process.execPath;

describe('audio headers (ASSET_ENGINE §2)', () => {
  it('recognises WAV, MP3, Ogg and FLAC, and nothing else', () => {
    expect(audioHeader(wav({ seconds: 0.01 }))?.mime).toBe('audio/wav');
    expect(audioHeader(new TextEncoder().encode('ID3\u0004rest'))?.ext).toBe('mp3');
    expect(audioHeader(new Uint8Array([0xff, 0xfb, 0x90, 0x00]))?.ext).toBe('mp3');
    expect(audioHeader(new TextEncoder().encode('OggS\u0000'))?.ext).toBe('ogg');
    expect(audioHeader(new TextEncoder().encode('fLaC\u0000'))?.ext).toBe('flac');
    expect(audioHeader(png(4, 4))).toBeNull();
    expect(audioHeader(new TextEncoder().encode('RIFF\u0000\u0000\u0000\u0000AVI '))).toBeNull();
  });

  it('builds ffprobe arguments that allow only the file protocol and cannot be read as options', () => {
    const args = probeArgs('-evil.wav');
    expect(args).toContain('-protocol_whitelist');
    expect(args[args.indexOf('-protocol_whitelist') + 1]).toBe('file');
    expect(args.at(-1)).toBe('file:-evil.wav');
  });
});

describe('ffprobe output (API_SPEC §4.2)', () => {
  const h = { mime: 'audio/wav' as const, ext: 'wav' as const };
  const json = (streams: unknown[], duration = '2.5') => JSON.stringify({ streams, format: { format_name: 'wav', duration } });
  it('reads duration in ticks, sample rate and channels', () => {
    const r = parseProbe(json([{ codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 2 }]), h);
    expect(r).toEqual({ ok: true, info: { ...h, duration: 2.5 * TIMEBASE, sampleRate: 48000, channels: 2 } });
  });
  it.each([
    ['not json', 'could not be read'],
    [json([]), 'exactly one audio stream'],
    [json([{ codec_type: 'audio', codec_name: 'mp3', sample_rate: '48000', channels: 2 }]), 'not supported'],
    [json([{ codec_type: 'video', codec_name: 'h264' }, { codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 2 }]), 'has video'],
    [json([{ codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 2 }], '0'), 'no length'],
    [json([{ codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 2 }], '20000'), 'longer than 4 hours'],
    [json([{ codec_type: 'audio', codec_name: 'pcm_s16le', sample_rate: '48000', channels: 9 }]), '1 to 8'],
  ])('refuses %#: %s', (out, reason) => {
    const r = parseProbe(out, h);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain(reason);
  });
});

describe('the tool runner (API_SPEC §2.2, SR-52)', () => {
  it('runs with an argument array and no inherited environment', async () => {
    process.env['MS_SECRET_TEST'] = 'secret';
    const r = await runTool(NODE, ['-e', 'process.stdout.write(JSON.stringify([process.argv[1], process.env.MS_SECRET_TEST ?? null]))', '$(echo hi); rm -rf /'], { timeoutMs: 10_000 });
    delete process.env['MS_SECRET_TEST'];
    expect(r.outcome).toBe('ok');
    expect(JSON.parse(r.stdout.toString())).toEqual(['$(echo hi); rm -rf /', null]);
  });
  it('ends a run that takes too long, is cancelled, or writes too much', async () => {
    expect((await runTool(NODE, ['-e', 'setTimeout(() => {}, 60000)'], { timeoutMs: 200 })).outcome).toBe('timeout');
    const ac = new AbortController();
    const p = runTool(NODE, ['-e', 'setTimeout(() => {}, 60000)'], { timeoutMs: 10_000, signal: ac.signal });
    setTimeout(() => ac.abort(), 100);
    expect((await p).outcome).toBe('cancelled');
    expect((await runTool(NODE, ['-e', 'process.stdout.write("x".repeat(100000))'], { timeoutMs: 10_000, maxStdout: 1000 })).outcome).toBe('tooMuchOutput');
    const fail = await runTool(NODE, ['-e', 'console.error("bad /Users/someone/x.wav"); process.exit(3)'], { timeoutMs: 10_000 });
    expect([fail.outcome, fail.code]).toEqual(['failed', 3]);
    expect(redactPaths(fail.stderrTail, [])).toBe('bad <path>\n');
    // Four Node processes in turn: each start can take over a second in a busy full run on Windows (2026-12-15).
  }, 30_000);
  it('ends the whole process group on cancel', async () => {
    if (process.platform === 'win32') return;
    const pidFile = join(root, 'child.pid');
    const ac = new AbortController();
    const script = `const c = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)']); require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(c.pid)); setTimeout(() => {}, 60000)`;
    const p = runTool(NODE, ['-e', script], { timeoutMs: 10_000, signal: ac.signal });
    await vi.waitFor(async () => expect((await readFile(pidFile, 'utf8')).length).toBeGreaterThan(0));
    const grandchild = Number(await readFile(pidFile, 'utf8'));
    ac.abort();
    await p;
    await vi.waitFor(() => expect(() => process.kill(grandchild, 0)).toThrow());
  });
  it('a packaged build looks only in its own bin folder; nothing comes from PATH (DEC-044)', async () => {
    const bin = join(root, 'bin');
    await mkdir(bin);
    expect(await findTools({ packaged: true, resourcesPath: root, platform: 'darwin', appPath: root })).toEqual({});
    await writeFile(join(bin, 'ffprobe'), '#!/bin/sh\n');
    await writeFile(join(bin, 'ffmpeg'), 'not executable');
    await chmod(join(bin, 'ffprobe'), 0o755);
    // Windows has no execute bit, so there the non-executable file is found too; elsewhere it is skipped.
    const found = process.platform === 'win32' ? { ffprobe: join(bin, 'ffprobe'), ffmpeg: join(bin, 'ffmpeg') } : { ffprobe: join(bin, 'ffprobe') };
    expect(await findTools({ packaged: true, resourcesPath: root, platform: 'darwin', appPath: root })).toEqual(found);
  });
  it('a Windows development build looks only in vendor/ffmpeg/bin under the app folder (DEC-044 note)', async () => {
    const vendor = join(root, 'vendor', 'ffmpeg', 'bin');
    await mkdir(join(root, 'bin'));
    await writeFile(join(root, 'bin', 'ffmpeg.exe'), 'stub'); // a packaged build's folder: not used here
    await mkdir(vendor, { recursive: true });
    const win = { packaged: false, resourcesPath: root, platform: 'win32', appPath: root };
    expect(await findTools(win)).toEqual({});
    await writeFile(join(vendor, 'ffprobe.exe'), 'stub');
    await chmod(join(vendor, 'ffprobe.exe'), 0o755);
    expect(await findTools(win)).toEqual({ ffprobe: join(vendor, 'ffprobe.exe') });
  });
});

describe('audio import (ASSET-02)', () => {
  const service = (probe?: ConstructorParameters<typeof ProjectService>[0]['probeAudio']) =>
    new ProjectService({
      appDataDir: join(root, 'appdata'),
      appVersion: '0.1.0',
      now: () => new Date('2026-12-13T10:00:00Z'),
      trash: async () => undefined,
      decodes: () => null,
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      ...(probe ? { probeAudio: probe } : {}),
    });
  async function project(s: ProjectService) {
    await mkdir(join(root, 'appdata'), { recursive: true });
    await mkdir(join(root, 'Projects'), { recursive: true });
    await s.init();
    const r = await s.create(1, join(root, 'Projects'), 'Demo', NEW_PROJECT_DEFAULTS.settings);
    if (!r.ok) throw new Error(r.error.message);
    return r.value;
  }

  it('copies a WAV into assets/audio with its duration, sample rate and channels; images still import', async () => {
    const probe = vi.fn(async (_p: string, h: { mime: 'audio/wav'; ext: 'wav' }) => ({ ok: true as const, info: { ...h, duration: TIMEBASE, sampleRate: 48000, channels: 1 } }));
    const s = service(probe as never);
    const p = await project(s);
    await writeFile(join(root, 'voice.wav'), wav({ seconds: 1 }));
    await writeFile(join(root, 'pic.png'), png(8, 8));
    await writeFile(join(root, 'notes.txt'), 'hello');
    const r = await s.importFiles(1, p.projectId, ['voice.wav', 'pic.png', 'notes.txt'].map((n) => join(root, n)), 'copy');
    if (!r.ok) throw new Error(r.error.message);
    const [a, img] = r.value.assets;
    expect(a).toMatchObject({ kind: 'audio', mime: 'audio/wav', name: 'voice.wav', audio: { duration: TIMEBASE, sampleRate: 48000, channels: 1 } });
    expect(a!.path).toMatch(/^assets\/audio\/a-[0-9a-f]{16}\.wav$/);
    expect(a!.image).toBeUndefined();
    expect(img).toMatchObject({ kind: 'image' });
    expect(r.value.failures).toEqual([{ name: 'notes.txt', reason: expect.stringContaining('Supported files') }]);
    expect(await readdir(join(root, 'Projects', 'Demo.msproj', 'assets', 'audio'))).toHaveLength(1);
  });

  it('refuses audio by name when ffprobe was not found or rejects it', async () => {
    const s = service();
    const p = await project(s);
    await writeFile(join(root, 'voice.wav'), wav({ seconds: 0.1 }));
    const r = await s.importFiles(1, p.projectId, [join(root, 'voice.wav')], 'copy');
    expect(r.ok && r.value.failures).toEqual([{ name: 'voice.wav', reason: 'Audio import needs FFmpeg, which was not found on this computer.' }]);
  });

  it('replace and relink keep the media kind', async () => {
    const probe = vi.fn(async (_p: string, h: { mime: 'audio/wav'; ext: 'wav' }) => ({ ok: true as const, info: { ...h, duration: TIMEBASE, sampleRate: 48000, channels: 1 } }));
    const s = service(probe as never);
    const p = await project(s);
    await writeFile(join(root, 'voice.wav'), wav({ seconds: 1 }));
    await writeFile(join(root, 'pic.png'), png(8, 8));
    const r = await s.importFiles(1, p.projectId, [join(root, 'voice.wav')], 'copy');
    const a = r.ok ? r.value.assets[0]! : null;
    const bad = await s.replace(1, p.projectId, a!.id, join(root, 'pic.png'));
    expect(!bad.ok && bad.error.message).toContain('choose an audio file');
    const relinkBad = await s.relink(1, p.projectId, a!.id, join(root, 'pic.png'));
    expect(!relinkBad.ok && relinkBad.error.message).toBe('Choose an audio file.');
    const good = await s.replace(1, p.projectId, a!.id, join(root, 'voice.wav'));
    expect(good.ok && good.value.asset.audio?.sampleRate).toBe(48000);
  });
});

describe('ms-media: serves audio only when its header matches', () => {
  it('serves a WAV as audio/wav, and refuses a file whose bytes are not the recorded type', async () => {
    const file = join(root, 'v.wav');
    await writeFile(file, wav({ seconds: 0.05 }));
    const session = 'abcdefghijklmnop';
    const ok = createMediaHandler({ mediaPath: async () => ({ path: file, mime: 'audio/wav' }) });
    const r = await ok(new Request(`ms-media://${session}/asset/a1`));
    expect([r.status, r.headers.get('content-type')]).toEqual([200, 'audio/wav']);
    const lie = createMediaHandler({ mediaPath: async () => ({ path: file, mime: 'audio/mpeg' }) });
    expect((await lie(new Request(`ms-media://${session}/asset/a1`))).status).toBe(404);
    const other = createMediaHandler({ mediaPath: async () => ({ path: file, mime: 'text/plain' }) });
    expect((await other(new Request(`ms-media://${session}/asset/a1`))).status).toBe(404);
  });
});

describe('the development ffprobe, when installed (DEC-044)', async () => {
  const tools = await findTools({ packaged: false, resourcesPath: '', platform: process.platform, appPath: join(__dirname, '../..') });
  it.skipIf(!tools.ffprobe)('probes a real WAV', async () => {
    const file = join(root, 'tone.wav');
    await writeFile(file, wav({ seconds: 1.5, sampleRate: 44100, channels: 2 }));
    const r = await runTool(tools.ffprobe!, probeArgs(file), { timeoutMs: 20_000, maxStdout: 1024 * 1024 });
    expect(r.outcome).toBe('ok');
    const info = parseProbe(r.stdout.toString(), { mime: 'audio/wav', ext: 'wav' });
    expect(info).toEqual({ ok: true, info: { mime: 'audio/wav', ext: 'wav', duration: 1.5 * TIMEBASE, sampleRate: 44100, channels: 2 } });
  });
});
