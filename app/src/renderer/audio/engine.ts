// The audio engine (AUDIO-01; AUDIO_ENGINE §2 to §5). Audio files are fetched through ms-media: and decoded once
// with Web Audio at the project's sample rate. `buildMixGraph` is the only place that creates audio nodes for the
// project; live playback and the offline export mix both use it. During playback the output clock leads and the
// picture follows (DEC-022): the transport reads `clock.now()`, which is the time of the sound being heard.
import { mixPlan, peaks, type PlannedClip, type SoundPeaks } from '../../shared/audio';
import type { ProjectDocument } from '../../shared/schema';
import { TIMEBASE } from '../../shared/schema';
import type { Clock } from '../playback/transport';
import { readAssetBytes } from './mediaBytes';

/** Seconds between scheduling and the first sample, so every source starts on time [A]. */
const LEAD = 0.05;
/** Seconds the output may stay stopped after play before the picture keeps time with the system timer [A]. */
const STALL = 0.3;

/** The gain envelope of one clip over the part that sounds (clip-relative seconds), as automation points. */
function envelope(p: PlannedClip): { t: number; v: number }[] {
  const from = p.skipped;
  const to = p.skipped + p.duration;
  const at = (t: number) => {
    let g = 1;
    if (p.fadeIn > 0 && t < p.fadeIn) g = Math.min(g, t / p.fadeIn);
    if (p.fadeOut > 0 && t > p.length - p.fadeOut) g = Math.min(g, (p.length - t) / p.fadeOut);
    return Math.max(0, g);
  };
  const points = [from, to];
  for (const t of [p.fadeIn, p.length - p.fadeOut]) if (t > from && t < to) points.push(t);
  return [...new Set(points)].sort((a, b) => a - b).map((t) => ({ t, v: at(t) }));
}

/**
 * Builds the mix for a plan into `out`, starting the range at context time `startAt`. Each clip: source → gain
 * (clip × track, with fades) → stereo pan → out. Clips whose audio is not decoded stay silent (missing media,
 * AUDIO_ENGINE §2). Returns the sources, so live playback can stop them.
 */
export function buildMixGraph(ctx: BaseAudioContext, plan: readonly PlannedClip[], buffers: ReadonlyMap<string, AudioBuffer>, startAt: number, out: AudioNode): AudioBufferSourceNode[] {
  const sources: AudioBufferSourceNode[] = [];
  for (const p of plan) {
    const buffer = buffers.get(p.assetId);
    if (!buffer || p.offset >= buffer.duration) continue;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    const env = envelope(p);
    const t0 = startAt + p.when;
    gain.gain.setValueAtTime(p.gain * env[0]!.v, t0);
    for (const e of env.slice(1)) gain.gain.linearRampToValueAtTime(p.gain * e.v, t0 + (e.t - p.skipped));
    const pan = ctx.createStereoPanner();
    pan.pan.value = p.pan;
    src.connect(gain).connect(pan).connect(out);
    src.start(t0, p.offset, Math.min(p.duration, buffer.duration - p.offset));
    sources.push(src);
  }
  return sources;
}

type Ctor = new (opts?: AudioContextOptions) => AudioContext;
const AudioContextCtor = (): Ctor | undefined => (globalThis as unknown as { AudioContext?: Ctor }).AudioContext;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private session = '';
  private loads = new Map<string, Promise<AudioBuffer | null>>();
  private decoded = new Map<string, AudioBuffer>();
  private failed = new Set<string>();
  private live: { sources: AudioBufferSourceNode[]; master: GainNode; c0: number; tick0: number; end: number } | null = null;
  private listeners = new Set<() => void>();
  private silenced = false;

  /** Preview's mute (TIME-06): the whole mix, live, without changing the project. */
  get muted(): boolean {
    return this.silenced;
  }
  setMuted(muted: boolean): void {
    this.silenced = muted;
    if (this.live) this.live.master.gain.value = muted ? 0 : 1;
  }

  /** Called when a decode finishes or fails, so views can redraw waveforms. */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get available(): boolean {
    return AudioContextCtor() !== undefined;
  }

  private context(sampleRate: number): AudioContext | null {
    const C = AudioContextCtor();
    if (!C) return null;
    if (this.ctx && this.ctx.sampleRate !== sampleRate) {
      this.stop();
      this.stopPreview();
      void this.ctx.close();
      this.ctx = null;
      this.loads.clear();
      this.decoded.clear();
      this.peakCache.clear();
    }
    this.ctx ??= new C({ sampleRate, latencyHint: 'interactive' });
    return this.ctx;
  }

  /** Forgets everything decoded for another project session. */
  useSession(session: string): void {
    if (session === this.session) return;
    this.stop();
    this.stopPreview();
    this.session = session;
    this.loads.clear();
    this.decoded.clear();
    this.peakCache.clear();
    this.failed.clear();
  }

  buffer(assetId: string): AudioBuffer | undefined {
    return this.decoded.get(assetId);
  }

  hasFailed(assetId: string): boolean {
    return this.failed.has(assetId);
  }

  /** Fetches and decodes an audio asset once. */
  load(assetId: string, sampleRate: number): Promise<AudioBuffer | null> {
    const ctx = this.context(sampleRate);
    if (!ctx || !this.session) return Promise.resolve(null);
    let p = this.loads.get(assetId);
    if (!p) {
      const session = this.session;
      p = readAssetBytes(session, assetId)
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((b) => {
          if (session === this.session) {
            this.decoded.set(assetId, b);
            this.failed.delete(assetId);
          }
          return b;
        })
        .catch(() => {
          if (session === this.session) {
            this.failed.add(assetId);
            this.loads.delete(assetId);
          }
          return null;
        })
        .finally(() => this.listeners.forEach((fn) => fn()));
      this.loads.set(assetId, p);
    }
    return p;
  }

  /** Starts decoding every audio asset the document's clips use. */
  preload(doc: ProjectDocument): void {
    for (const c of Object.values(doc.entities.audioClips)) if (!this.failed.has(c.source.assetId)) void this.load(c.source.assetId, doc.settings.sampleRate);
  }

  /** Every buffer the document's clips use, waiting for each decode (export, tests). */
  async buffersFor(doc: ProjectDocument): Promise<Map<string, AudioBuffer>> {
    const ids = [...new Set(Object.values(doc.entities.audioClips).map((c) => c.source.assetId))];
    const out = new Map<string, AudioBuffer>();
    for (const id of ids) {
      const b = await this.load(id, doc.settings.sampleRate);
      if (b) out.set(id, b);
    }
    return out;
  }

  /**
   * Schedules the sound of [fromTick, end) and returns the output clock for it. Fast and reverse playback is
   * silent (owner, M3), so other rates get no clock and the transport keeps its timer.
   */
  play(doc: ProjectDocument, fromTick: number, end: number, rate: number): Clock | undefined {
    this.stop();
    if (rate !== 1) return undefined;
    const ctx = this.context(doc.settings.sampleRate);
    if (!ctx) return undefined;
    void ctx.resume();
    this.preload(doc);
    const master = ctx.createGain();
    master.gain.value = this.silenced ? 0 : 1;
    master.connect(ctx.destination);
    const c0 = ctx.currentTime + LEAD;
    const sources = buildMixGraph(ctx, mixPlan(doc, fromTick, end), this.decoded, c0, master);
    this.live = { sources, master, c0, tick0: fromTick, end };
    const live = this.live;
    const wall0 = performance.now() / 1000;
    let timer = false;
    return {
      now: () => {
        // Without a running output (no device, or the context never resumed), the picture must not freeze: after
        // a grace period this play keeps time with the system timer, and stays on it until playback restarts.
        const wall = performance.now() / 1000 - wall0 - LEAD;
        if (timer || (ctx.state !== 'running' && wall > STALL)) {
          timer = true;
          return Math.max(0, wall);
        }
        // The context time of what the device is playing now (W-02), or currentTime less the output latency.
        const ts = ctx.getOutputTimestamp?.();
        const heard = ts && typeof ts.contextTime === 'number' && ts.contextTime > 0 ? ts.contextTime : ctx.currentTime - (ctx.outputLatency || 0);
        return Math.max(0, heard - live.c0);
      },
    };
  }

  /** After an edit or a finished decode during playback: the sound from the next moment follows the document. */
  reschedule(doc: ProjectDocument): void {
    const live = this.live;
    const ctx = this.ctx;
    if (!live || !ctx) return;
    for (const s of live.sources) stopSource(s);
    const at = ctx.currentTime + LEAD;
    const tick = live.tick0 + Math.round((at - live.c0) * TIMEBASE);
    if (tick >= live.end) {
      live.sources = [];
      return;
    }
    const from = Math.max(live.tick0, tick);
    // The range [from, end) starts at the context time that tick is heard.
    live.sources = buildMixGraph(ctx, mixPlan(doc, from, live.end), this.decoded, live.c0 + (from - live.tick0) / TIMEBASE, live.master);
  }

  stop(): void {
    if (!this.live) return;
    for (const s of this.live.sources) stopSource(s);
    this.live.master.disconnect();
    this.live = null;
  }

  get playing(): boolean {
    return this.live !== null;
  }

  private previewing: { assetId: string; src: AudioBufferSourceNode } | null = null;

  /** The asset the Library is previewing, if any. */
  get previewId(): string | null {
    return this.previewing?.assetId ?? null;
  }

  /** Plays one asset from its start, alone (ASSET-02 preview). Stops any other preview. */
  async preview(assetId: string, sampleRate: number): Promise<boolean> {
    this.stopPreview();
    const buffer = await this.load(assetId, sampleRate);
    const ctx = this.ctx;
    if (!buffer || !ctx) return false;
    this.stopPreview();
    void ctx.resume();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.onended = () => {
      if (this.previewing?.src === src) {
        this.previewing = null;
        this.listeners.forEach((fn) => fn());
      }
    };
    src.start();
    this.previewing = { assetId, src };
    this.listeners.forEach((fn) => fn());
    return true;
  }

  stopPreview(): void {
    const p = this.previewing;
    if (!p) return;
    this.previewing = null;
    stopSource(p.src);
    this.listeners.forEach((fn) => fn());
  }

  private peakCache = new Map<string, Float32Array>();

  /**
   * Waveform peaks of a decoded asset at PEAKS_PER_SECOND (min, max pairs), computed once per session. Undefined
   * until the asset is decoded. Kept in memory, not in cache/peaks (M4 deviation from ASSET_ENGINE §8).
   */
  peaksOf(assetId: string): Float32Array | undefined {
    const hit = this.peakCache.get(assetId);
    if (hit) return hit;
    const b = this.decoded.get(assetId);
    if (!b) return undefined;
    const channels = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i));
    const p = peaks(channels, Math.max(1, Math.min(MAX_PEAKS, Math.ceil(b.duration * PEAKS_PER_SECOND))));
    this.peakCache.set(assetId, p);
    return p;
  }

  /**
   * Reads recordings of a project session, for the mouths that follow them (LIP-03). It opens the session itself,
   * so it works on a screen that plays nothing. A recording that cannot be read is left out.
   */
  async readSounds(session: string, assetIds: readonly string[], sampleRate: number): Promise<ReadonlyMap<string, SoundPeaks>> {
    this.useSession(session);
    const out = new Map<string, SoundPeaks>();
    await Promise.all(
      [...new Set(assetIds)].map(async (id) => {
        const b = await this.load(id, sampleRate);
        const p = b && session === this.session ? this.peaksOf(id) : undefined;
        if (b && p) out.set(id, { peaks: p, seconds: b.duration });
      }),
    );
    return out;
  }
}

/** Waveform resolution: pairs per second of audio, at most MAX_PEAKS pairs per asset [A]. */
export const PEAKS_PER_SECOND = 200;
const MAX_PEAKS = 400_000;

function stopSource(s: AudioBufferSourceNode): void {
  try {
    s.stop();
  } catch {
    // not started yet or already stopped
  }
  s.disconnect();
}

/** One engine for the window. */
export const audioEngine = new AudioEngine();

/**
 * Renders the mix of [start, end) offline (AUDIO_ENGINE §5): the same plan and graph as live playback, in an
 * OfflineAudioContext at the project's sample rate, stereo.
 */
export async function renderOfflineMix(doc: ProjectDocument, start: number, end: number, bytesOf: (assetId: string) => Promise<ArrayBuffer>): Promise<AudioBuffer> {
  const rate = doc.settings.sampleRate;
  const frames = Math.max(1, Math.round(((end - start) / TIMEBASE) * rate));
  const Offline = (globalThis as unknown as { OfflineAudioContext: typeof OfflineAudioContext }).OfflineAudioContext;
  const ctx = new Offline({ numberOfChannels: 2, length: frames, sampleRate: rate });
  const plan = mixPlan(doc, start, end);
  // Decoded by this context, so every buffer is at the project's sample rate.
  const buffers = new Map<string, AudioBuffer>();
  for (const id of new Set(plan.map((p) => p.assetId))) buffers.set(id, await ctx.decodeAudioData(await bytesOf(id)));
  buildMixGraph(ctx, plan, buffers, 0, ctx.destination);
  return ctx.startRendering();
}
