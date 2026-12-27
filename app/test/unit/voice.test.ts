// DEV-141: WAV probing, the voice service against a real project folder, and the sidecar supervisor against
// a fake sidecar (a Node script speaking the same JSON-RPC lines), so no model is needed here.
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectService } from '../../src/main/project/service';
import { VoiceService, type VoiceEngine } from '../../src/main/voice/service';
import { VoxcpmSidecar, resolveVoxcpmConfig } from '../../src/main/supervisor/voxcpm';
import { probeWav } from '../../src/main/assets/wav';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, validateProject, type ProjectDocument } from '../../src/shared/schema';
import { lineStatus, voiceCommands } from '../../src/renderer/state/voiceCommands';
import { produce } from 'immer';

/** A PCM 16-bit mono WAV of `frames` silent samples. */
export function wav(frames: number, rate = 48000): Uint8Array {
  const b = new Uint8Array(44 + frames * 2);
  const v = new DataView(b.buffer);
  const put = (o: number, s: string) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  put(0, 'RIFF');
  v.setUint32(4, 36 + frames * 2, true);
  put(8, 'WAVE');
  put(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  put(36, 'data');
  v.setUint32(40, frames * 2, true);
  return b;
}

describe('probeWav', () => {
  it('reads rate, channels and duration', () => {
    const r = probeWav(wav(72000));
    expect(r).toMatchObject({ ok: true, sampleRate: 48000, channels: 1, frames: 72000, durationSec: 1.5 });
  });
  it('refuses other files', () => {
    expect(probeWav(new Uint8Array(100)).ok).toBe(false);
    expect(probeWav(wav(0)).ok).toBe(false);
  });
});

let root: string;
const W = 1;
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ms-voice-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function openProject() {
  const s = new ProjectService({ appDataDir: join(root, 'appdata'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes: () => null, log });
  await s.init();
  const { mkdir } = await import('node:fs/promises');
  await mkdir(join(root, 'Projects'), { recursive: true });
  const p = await s.create(W, join(root, 'Projects'), 'Voice', NEW_PROJECT_DEFAULTS.settings);
  if (!p.ok) throw new Error(p.error.message);
  return { s, p: p.value, dir: join(root, 'Projects', 'Voice.msproj') };
}

const PARAMS = { style: 'Warm narrator', cfgValue: 2, inferenceTimesteps: 10, seed: 42, pauseMs: 200 };

function fakeEngine(over: Partial<VoiceEngine> = {}): VoiceEngine & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    status: () => ({ state: 'ready', device: 'cpu', modelVersion: 'test' }),
    load: async () => ({ device: 'cpu', modelVersion: 'openbmb/VoxCPM2@test' }),
    synthesize: async (p, onProgress) => {
      calls.push(p);
      p.chunks.forEach((_, i) => onProgress(i, p.chunks.length));
      await writeFile(p.outPath, wav(48000 * 2));
      return { sampleRate: 48000, samples: 96000, durationSec: 2, chunks: p.chunks.map((c) => ({ chars: c.length, durationSec: 2 / p.chunks.length })) };
    },
    cancel: vi.fn(),
    stop: vi.fn(),
    ...over,
  };
}

describe('VoiceService', () => {
  it('generates a line into assets/audio as a generated audio asset, with the Khmer text unchanged', async () => {
    const { s, p, dir } = await openProject();
    const engine = fakeEngine();
    const v = new VoiceService(s, engine, '', log);
    const text = 'សួស្តីអ្នកទាំងអស់គ្នា! ថ្ងៃនេះយើងនឹងស្វែងយល់។';
    const progress: unknown[] = [];
    const r = await v.generate(W, { projectId: p.projectId, lineId: 'ln1', text, params: PARAMS }, (e) => progress.push(e));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.asset).toMatchObject({ kind: 'audio', storage: 'copied', mime: 'audio/wav', origin: { kind: 'generated', engine: 'voxcpm2' } });
    expect(r.value.asset.audio).toEqual({ duration: 2 * TIMEBASE, sampleRate: 48000, channels: 1 });
    expect(await readdir(join(dir, 'assets', 'audio'))).toEqual([`${r.value.asset.id}.wav`]);
    const sent = engine.calls[0] as { chunks: string[]; style: string; seed: number };
    expect(sent.chunks.join(' ')).toBe(text);
    expect(sent).toMatchObject({ style: 'Warm narrator', seed: 42 });
    expect(progress.at(0)).toMatchObject({ stage: 'loading' });
    expect(progress.at(-1)).toMatchObject({ stage: 'saving' });
    // The ms-media scheme can now serve it.
    expect(await s.mediaPath(p.session, r.value.asset.id)).toMatchObject({ mime: 'audio/wav' });
  });

  it('passes a reference take as a file path and refuses a missing one', async () => {
    const { s, p } = await openProject();
    const engine = fakeEngine();
    const v = new VoiceService(s, engine, '', log);
    const first = await v.generate(W, { projectId: p.projectId, lineId: 'ln1', text: 'សួស្តី។', params: PARAMS }, () => undefined);
    if (!first.ok) throw new Error('first failed');
    await v.generate(W, { projectId: p.projectId, lineId: 'ln2', text: 'អរគុណ។', params: PARAMS, referenceAssetId: first.value.asset.id }, () => undefined);
    expect((engine.calls[1] as { referenceWav: string }).referenceWav).toMatch(/assets[\\/]audio[\\/].+\.wav$/);
    const bad = await v.generate(W, { projectId: p.projectId, lineId: 'ln3', text: 'អរគុណ។', params: PARAMS, referenceAssetId: 'a-missing' }, () => undefined);
    expect(bad.ok).toBe(false);
  });

  it('reports a missing engine, other windows and engine failures in plain words, and leaves no temp file', async () => {
    const { s, p, dir } = await openProject();
    const none = new VoiceService(s, null, 'Not installed.', log);
    expect(none.status()).toMatchObject({ state: 'unavailable', reason: 'Not installed.' });
    expect((await none.generate(W, { projectId: p.projectId, lineId: 'l', text: 'ក', params: PARAMS }, () => undefined)).ok).toBe(false);
    const { SidecarError } = await import('../../src/main/supervisor/voxcpm');
    const failing = new VoiceService(s, fakeEngine({ synthesize: async () => { throw new SidecarError('memory', 'oom'); } }), '', log);
    const r = await failing.generate(W, { projectId: p.projectId, lineId: 'l', text: 'ក', params: PARAMS }, () => undefined);
    expect(!r.ok && r.error.message).toMatch(/out of memory/);
    expect(await readdir(join(dir, 'assets', 'audio'))).toEqual([]);
    const other = await new VoiceService(s, fakeEngine(), '', log).generate(2, { projectId: p.projectId, lineId: 'l', text: 'ក', params: PARAMS }, () => undefined);
    expect(!other.ok && other.error.code).toBe('E_NOT_FOUND');
  });
});

describe('voice reference consent (VOICE-08, V-1, V-2)', () => {
  const gen = async (v: VoiceService, projectId: string, referenceAssetId?: string) =>
    v.generate(W, { projectId, lineId: 'l', text: 'សួស្តី។', params: PARAMS, ...(referenceAssetId ? { referenceAssetId } : {}) }, () => undefined);

  it('accepts a take this app generated, and refuses it after the file changes', async () => {
    const { s, p, dir } = await openProject();
    const engine = fakeEngine();
    const v = new VoiceService(s, engine, '', log);
    const first = await gen(v, p.projectId);
    if (!first.ok) throw new Error(first.error.message);
    const asset = first.value.asset;
    expect((await gen(v, p.projectId, asset.id)).ok).toBe(true);
    expect((engine.calls.at(-1) as { referenceWav?: string }).referenceWav).toContain(asset.id);
    // Someone swaps the file for a recording of a real person: the hash no longer matches.
    await writeFile(join(dir, asset.path), wav(48000 * 3));
    const swapped = await gen(v, p.projectId, asset.id);
    expect(!swapped.ok && swapped.error.code).toBe('E_INVALID');
    expect(engine.calls).toHaveLength(2);
  });

  it('refuses a take that is not in this computer\'s ledger, even when project.json says "generated"', async () => {
    const a = await openProject();
    const first = await gen(new VoiceService(a.s, fakeEngine(), '', log), a.p.projectId);
    if (!first.ok) throw new Error(first.error.message);
    const saved = produce(a.p.document, (d) => {
      d.entities.assets[first.value.asset.id] = first.value.asset as never;
    });
    expect((await a.s.save(W, a.p.projectId, saved, 1)).ok).toBe(true);
    await a.s.close(W, a.p.projectId);
    // A second computer (empty app-data ledger) opens the same folder, as with a shared project.
    const other = new ProjectService({ appDataDir: join(root, 'appdata-other'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes: () => null, log });
    await other.init();
    const opened = await other.openDir(W, a.dir);
    if (!opened.ok) throw new Error(opened.error.message);
    const engine = fakeEngine();
    const r = await gen(new VoiceService(other, engine, '', log), opened.value.projectId, first.value.asset.id);
    expect(!r.ok && r.error.code).toBe('E_INVALID');
    expect(!r.ok && r.error.message).toMatch(/generated on this computer/);
    expect(engine.calls).toHaveLength(0);
  });

  it('refuses an unknown asset, and a voice anchor that is an imported recording', async () => {
    const { s, p } = await openProject();
    const r = await gen(new VoiceService(s, fakeEngine(), '', log), p.projectId, 'a-nope');
    expect(!r.ok && r.error.code).toBe('E_NOT_FOUND');
    let n = 0;
    const ids = () => `x-${++n}`;
    const imported = { id: 'a1', kind: 'audio', name: 'real person.wav', storage: 'copied', path: 'assets/audio/a1.wav', sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'audio/wav', audio: { duration: TIMEBASE, sampleRate: 48000, channels: 1 }, origin: { kind: 'import' }, importedAt: '2026-12-19T00:00:00.000Z' } as const;
    let doc: ProjectDocument = produce(p.document, voiceCommands.ensureVoice({ id: 'v1', name: 'Narrator', engine: 'voxcpm2', modelId: 'openbmb/VoxCPM2', modelVersion: '2.0.3', languages: ['km'], params: PARAMS }));
    doc = produce(doc, voiceCommands.importScript([{ text: 'សួស្តី។' }], { voiceId: 'v1', replace: true, createScenes: true, sceneSeconds: 5, ids }));
    const line = Object.values(doc.entities.lines)[0]!;
    doc = produce(doc, voiceCommands.addTake({ id: 't1', lineId: line.id, n: 1, audioAssetId: 'a1', duration: TIMEBASE, voiceId: 'v1', engine: 'voxcpm2', modelVersion: '2.0.3', params: PARAMS, textSnapshot: line.text, createdAt: '2026-12-19T00:00:00.000Z' }, imported as never));
    doc = produce(doc, voiceCommands.setAnchor('v1', 't1'));
    const v = validateProject(doc);
    expect(!v.ok && v.problems.map((x) => x.message).join(' ')).toMatch(/must be a generated take/);
  });
});

describe('voice commands', () => {
  it('imports lines into scenes, adds takes and syncs a valid, non-overlapping Voiceover track', async () => {
    const { s, p } = await openProject();
    const v = new VoiceService(s, fakeEngine(), '', log);
    let n = 0;
    const ids = () => `x-${++n}`;
    let doc: ProjectDocument = produce(p.document, voiceCommands.ensureVoice({ id: 'v1', name: 'Narrator', engine: 'voxcpm2', modelId: 'openbmb/VoxCPM2', modelVersion: '2.0.3', languages: ['km'], params: PARAMS }));
    doc = produce(doc, voiceCommands.importScript([{ sceneNumber: 1, text: 'សួស្តី។' }, { sceneNumber: 3, text: 'អរគុណ។' }, { text: 'លាហើយ។' }], { voiceId: 'v1', replace: true, createScenes: true, sceneSeconds: 5, ids }));
    expect(doc.order.scenes).toHaveLength(3);
    const lines = Object.values(doc.entities.lines).sort((a, b) => a.index - b.index);
    expect(lines.map((l) => doc.order.scenes.indexOf(l.sceneId))).toEqual([0, 2, 2]);
    for (const l of lines) {
      const r = await v.generate(W, { projectId: p.projectId, lineId: l.id, text: l.text, params: PARAMS }, () => undefined);
      if (!r.ok) throw new Error(r.error.message);
      doc = produce(doc, voiceCommands.addTake({ id: `tk-${l.id}`, lineId: l.id, n: 1, audioAssetId: r.value.asset.id, duration: r.value.asset.audio!.duration, voiceId: 'v1', engine: 'voxcpm2', modelVersion: r.value.modelVersion, params: PARAMS, textSnapshot: l.text, createdAt: new Date().toISOString() }, r.value.asset));
    }
    expect(lines.map((l) => lineStatus(doc, doc.entities.lines[l.id]!))).toEqual(['ready', 'ready', 'ready']);
    // Choosing a voice reference marks every other line Changed, so "Generate changed" re-renders them with it.
    const withAnchor = produce(doc, voiceCommands.setAnchor('v1', `tk-${lines[0]!.id}`));
    expect(lines.map((l) => lineStatus(withAnchor, withAnchor.entities.lines[l.id]!))).toEqual(['ready', 'changed', 'changed']);
    doc = produce(doc, voiceCommands.syncVoiceover({ fitScenes: true, trackId: 'tr-vo', ids }));
    const clips = Object.values(doc.entities.audioClips).sort((a, b) => a.start - b.start);
    expect(clips).toHaveLength(3);
    // Scene 3 holds two 2 s lines: lead 0.3 + 2 + pause 0.2 + 2 + tail 0.5 = 5.0 s; scene 1: 0.3 + 2 + 0.5 = 2.8 s.
    const [s1, s2, s3] = doc.order.scenes.map((id) => doc.entities.scenes[id]!.duration / TIMEBASE);
    expect(s1).toBeCloseTo(2.8, 5);
    expect(s2).toBe(5);
    expect(s3).toBeCloseTo(5, 5);
    expect(clips[1]!.start / TIMEBASE).toBeCloseTo(2.8 + 5 + 0.3, 5);
    expect(validateProject(doc)).toMatchObject({ ok: true });
    // Saving keeps the take files; removing a line removes its take and clip at the next save, and its file when the project closes.
    expect((await s.save(W, p.projectId, doc, 1)).ok).toBe(true);
    doc = produce(doc, voiceCommands.removeLine(lines[0]!.id));
    expect(validateProject(doc)).toMatchObject({ ok: true });
    expect((await s.save(W, p.projectId, doc, 2)).ok).toBe(true);
    const files = await readdir(join(root, 'Projects', 'Voice.msproj', 'assets', 'audio'));
    // DEC-041: a removed line's take file stays until the project closes, when unused copied media is deleted.
    expect(files).toHaveLength(3);
    expect((await s.close(W, p.projectId)).ok).toBe(true);
    expect(await readdir(join(root, 'Projects', 'Voice.msproj', 'assets', 'audio'))).toHaveLength(2);
    expect(JSON.parse(await readFile(join(root, 'Projects', 'Voice.msproj', 'project.json'), 'utf8')).entities.lines[lines[1]!.id].text).toBe('អរគុណ។');
  });
});

const FAKE_SIDECAR = `
const rl = require('node:readline').createInterface({ input: process.stdin });
const fs = require('node:fs');
const send = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
let cancelled = false;
let slowExit = false;
send({ jsonrpc: '2.0', method: 'ready', params: {} });
rl.on('line', (l) => {
  const m = JSON.parse(l);
  if (m.method === 'cancel') { cancelled = true; return; }
  if (m.method === 'shutdown') { if (slowExit) return setTimeout(() => process.exit(0), 200); send({ jsonrpc: '2.0', id: m.id, result: {} }); process.exit(0); }
  if (m.method === 'load') {
    // A marker file makes the first load hang; it is removed so the next one answers.
    if (fs.existsSync(__filename + '.hangload')) return fs.rmSync(__filename + '.hangload');
    if (fs.existsSync(__filename + '.badload')) { fs.rmSync(__filename + '.badload'); return send({ jsonrpc: '2.0', id: m.id, result: { device: 5 } }); }
    return send({ jsonrpc: '2.0', id: m.id, result: { device: 'cpu', sampleRate: 48000, modelVersion: 'fake' } });
  }
  if (m.method === 'synthesize') {
    if (m.params.chunks[0] === 'crash') process.exit(3);
    if (m.params.chunks[0] === 'hang') { slowExit = true; return; }
    if (m.params.chunks[0] === 'bad-result') { fs.writeFileSync(m.params.outPath, 'x'); return send({ jsonrpc: '2.0', id: m.id, result: { sampleRate: 48000, samples: 1, durationSec: '1', secret: 'line text' } }); }
    if (m.params.chunks[0] === 'junk') { process.stdout.write('null\\n7\\n[]\\n'); send({ jsonrpc: '2.0', method: 'progress', params: { requestId: m.id, chunk: 'x', of: 1 } }); }
    if (m.params.chunks[0] === 'bad-error') return send({ jsonrpc: '2.0', id: m.id, error: null });
    let i = 0;
    const tick = () => {
      if (cancelled) { cancelled = false; return send({ jsonrpc: '2.0', id: m.id, error: { code: -32800, message: 'cancelled' } }); }
      if (i < m.params.chunks.length) { send({ jsonrpc: '2.0', method: 'progress', params: { requestId: m.id, chunk: i++, of: m.params.chunks.length } }); return setTimeout(tick, 20); }
      fs.writeFileSync(m.params.outPath, 'x');
      send({ jsonrpc: '2.0', id: m.id, result: { sampleRate: 48000, samples: 1, durationSec: 1, chunks: m.params.chunks.map((c) => ({ chars: c.length, durationSec: 1 })) } });
    };
    tick();
  }
});`;

describe('VoxcpmSidecar (fake process)', () => {
  async function sidecar(timeouts?: { loadMs: number; lineMs: number }) {
    const script = join(root, 'fake.js');
    await writeFile(script, FAKE_SIDECAR);
    // Run the fake with Node: Electron's own binary would need ELECTRON_RUN_AS_NODE, which the minimal env drops.
    const { spawn } = await import('node:child_process');
    const children: ReturnType<typeof spawn>[] = [];
    /** For every start after the first: had the process before it already exited? */
    const previousGone: boolean[] = [];
    const spawnNode = ((_cmd: string, _args: string[], opts: object) => {
      const last = children.at(-1);
      if (last) previousGone.push(last.exitCode !== null || last.signalCode !== null);
      const child = spawn(process.execPath, [script], opts);
      children.push(child);
      return child;
    }) as unknown as typeof spawn;
    const warn = vi.fn();
    const sc = new VoxcpmSidecar({ python: process.execPath, script }, { info: vi.fn(), warn }, spawnNode, timeouts);
    return Object.assign(sc, { children, previousGone, script, warn });
  }
  const base = { seed: 1, cfgValue: 2, inferenceTimesteps: 10, pauseMs: 100 };

  it('runs a queued line in a new process after a line times out, once the old one has exited', async () => {
    const sc = await sidecar({ loadMs: 4000, lineMs: 500 });
    const first = sc.synthesize({ ...base, chunks: ['hang'], outPath: join(root, 'f.wav') }, () => undefined);
    const second = sc.synthesize({ ...base, chunks: ['ក'], outPath: join(root, 'g.wav') }, () => undefined);
    await expect(first).rejects.toMatchObject({ kind: 'timeout' });
    expect((await second).durationSec).toBe(1);
    expect(sc.previousGone).toEqual([true]);
    expect(sc.status()).toMatchObject({ state: 'ready' });
    sc.stop();
  });

  it('loads again in a new process after a load times out', async () => {
    const sc = await sidecar({ loadMs: 1000, lineMs: 4000 });
    await writeFile(`${sc.script}.hangload`, '');
    await expect(sc.load()).rejects.toMatchObject({ kind: 'timeout' });
    expect((await sc.load()).device).toBe('cpu');
    expect(sc.previousGone).toEqual([true]);
    sc.stop();
  });

  it('does not start a process for a line still waiting when the engine is stopped', async () => {
    const sc = await sidecar({ loadMs: 4000, lineMs: 500 });
    const first = sc.synthesize({ ...base, chunks: ['hang'], outPath: join(root, 'h.wav') }, () => undefined);
    const second = sc.synthesize({ ...base, chunks: ['ក'], outPath: join(root, 'i.wav') }, () => undefined);
    const secondEnds = expect(second).rejects.toMatchObject({ kind: 'crashed' });
    await expect(first).rejects.toMatchObject({ kind: 'timeout' });
    sc.stop();
    await secondEnds;
    expect(sc.children).toHaveLength(1);
  });

  it('refuses a result of the wrong shape, logs none of it, and still runs the next line', async () => {
    const sc = await sidecar();
    for (const bad of ['bad-result', 'bad-error']) {
      await expect(sc.synthesize({ ...base, chunks: [bad], outPath: join(root, 'j.wav') }, () => undefined)).rejects.toMatchObject({ kind: 'failed', message: 'The voice engine sent a reply the app could not read.' });
    }
    expect(JSON.stringify(sc.warn.mock.calls)).not.toContain('line text');
    expect((await sc.synthesize({ ...base, chunks: ['ក'], outPath: join(root, 'k.wav') }, () => undefined)).durationSec).toBe(1);
    sc.stop();
  });

  it('refuses a load reply of the wrong shape, and can load again', async () => {
    const sc = await sidecar();
    await writeFile(`${sc.script}.badload`, '');
    await expect(sc.load()).rejects.toMatchObject({ kind: 'failed' });
    expect((await sc.load()).device).toBe('cpu');
    sc.stop();
  });

  it('skips lines that are not messages, and progress that is not numbers', async () => {
    const sc = await sidecar();
    const seen: number[] = [];
    expect((await sc.synthesize({ ...base, chunks: ['junk'], outPath: join(root, 'l.wav') }, (c) => seen.push(c))).durationSec).toBe(1);
    expect(seen).toEqual([0]);
    sc.stop();
  });

  it('adds no asset and leaves no file when the result has the wrong shape', async () => {
    const { s, p, dir } = await openProject();
    const sc = await sidecar();
    const r = await new VoiceService(s, sc, '', log).generate(W, { projectId: p.projectId, lineId: 'l', text: 'bad-result', params: PARAMS }, () => undefined);
    expect(!r.ok && r.error.code).toBe('E_UNAVAILABLE');
    expect(await readdir(join(dir, 'assets', 'audio'))).toEqual([]);
    sc.stop();
  });

  it('loads once, reports progress per line and runs lines in order', async () => {
    const sc = await sidecar();
    const seen: string[] = [];
    const a = sc.synthesize({ ...base, chunks: ['ក', 'ខ'], outPath: join(root, 'a.wav') }, (c, of) => seen.push(`a${c}/${of}`));
    const b = sc.synthesize({ ...base, chunks: ['គ'], outPath: join(root, 'b.wav') }, (c, of) => seen.push(`b${c}/${of}`));
    expect((await a).chunks).toHaveLength(2);
    expect((await b).chunks).toHaveLength(1);
    expect(seen).toEqual(['a0/2', 'a1/2', 'b0/1']);
    expect(sc.status()).toMatchObject({ state: 'ready', device: 'cpu' });
    sc.stop();
  });

  it('cancels a running line, and recovers after the process dies', async () => {
    const sc = await sidecar();
    const p = sc.synthesize({ ...base, chunks: ['ក', 'ខ', 'គ', 'ឃ', 'ង'], outPath: join(root, 'c.wav') }, () => undefined);
    setTimeout(() => sc.cancel(), 30);
    await expect(p).rejects.toMatchObject({ kind: 'cancelled' });
    await expect(sc.synthesize({ ...base, chunks: ['crash'], outPath: join(root, 'd.wav') }, () => undefined)).rejects.toMatchObject({ kind: 'crashed' });
    expect((await sc.synthesize({ ...base, chunks: ['ក'], outPath: join(root, 'e.wav') }, () => undefined)).durationSec).toBe(1);
    sc.stop();
  });
});

describe('resolveVoxcpmConfig (V-6)', () => {
  it('ignores MS_VOXCPM_PYTHON in a packaged build and honours it in development', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ms-vox-'));
    try {
      await mkdir(join(dir, 'sidecars', 'voxcpm'), { recursive: true });
      await writeFile(join(dir, 'sidecars', 'voxcpm', 'voxcpm_sidecar.py'), '');
      const py = join(dir, 'python');
      await writeFile(py, '');
      const env = { MS_VOXCPM_PYTHON: py };
      expect(resolveVoxcpmConfig({ appPath: dir, isPackaged: true, platform: 'darwin', env }).ok).toBe(false);
      const dev = resolveVoxcpmConfig({ appPath: dir, isPackaged: false, platform: 'darwin', env });
      expect(dev.ok && dev.config.python).toBe(py);
      // The precision setting reaches the sidecar only through this config: the child's environment is minimal.
      expect(dev.ok && dev.config.dtype).toBeUndefined();
      const bf16 = resolveVoxcpmConfig({ appPath: dir, isPackaged: false, platform: 'darwin', env: { ...env, MS_VOXCPM_DTYPE: 'bfloat16' } });
      expect(bf16.ok && bf16.config.dtype).toBe('bfloat16');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
