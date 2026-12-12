// TE-11 export window: the TE-03 scene plus the export transport, WebCodecs and the audio mix.
import "../../scene-rendering/renderer/main.ts";
import { buildMixGraph, dbToLinear, type MixTrack } from "./mix.ts";
import recorderUrl from "./recorder-worklet.js?url";

const poc = () => (window as any).__poc;
const W = 1920, H = 1080, FPS = 30, SR = 48000;
let port: MessagePort | null = null;
const portReady = new Promise<void>((resolve) => {
  window.addEventListener("message", (e) => {
    if (e.source === window && e.data === "te11:port" && e.ports[0]) { port = e.ports[0]; port.onmessage = onMain; port.start(); resolve(); }
  });
});

type Job = { id: number; kind: "frames" | "webcodecs" | "sync"; frames: number; k: number; transfer: boolean; corruptAt?: number; flashEvery?: number; pixelsAs?: "arraybuffer" | "u8" };
let acked = -1; let jobId = 0; const ackWaiters: (() => void)[] = []; let audioAck: (() => void) | null = null; let stopped = false;
function onMain(e: MessageEvent) {
  const m = e.data;
  if (m?.type === "start") { stopped = false; acked = -1; jobId = m.job.id; run(m.job as Job).catch((err) => send({ type: "error", message: String(err) })); }
  else if (m?.type === "ack" && m.job === jobId) { acked = m.n; ackWaiters.splice(0).forEach((f) => f()); }
  else if (m?.type === "audioAck") { audioAck?.(); }
  else if (m?.type === "stop") { stopped = true; ackWaiters.splice(0).forEach((f) => f()); }
}
/** Every message names its job, so main can ignore late messages from a failed job. */
const send = (m: object, transfer: Transferable[] = []) => port!.postMessage({ ...m, job: jobId }, transfer);
const waitAck = () => new Promise<void>((r) => ackWaiters.push(r));

async function run(job: Job) {
  if (job.kind === "webcodecs") return runWebCodecs(job);
  if (job.kind === "sync") {
    const mix = await renderOffline(syncTracks(), await syncBuffers(), job.frames / FPS);
    const ch = [mix.getChannelData(0).slice().buffer, mix.getChannelData(1).slice().buffer];
    const got = new Promise<void>((r) => (audioAck = r));
    send({ type: "audio", sampleRate: SR, channels: ch }); // copied: a transferred ArrayBuffer reaches MessagePortMain as null (TE-11 finding)
    await got;
  }
  let renderMs = 0, waitMs = 0, maxInFlight = 0;
  const t0 = performance.now();
  for (let n = 0; n < job.frames && !stopped; n++) {
    let t = performance.now();
    while (n - 1 - acked >= job.k && !stopped) await waitAck();
    waitMs += performance.now() - t;
    t = performance.now();
    let px: Uint8Array = poc().frameBytes(n, "canvas");
    if (job.flashEvery && n > 0 && n % job.flashEvery === 0) px.fill(255);
    renderMs += performance.now() - t;
    if (job.corruptAt === n) px = px.subarray(0, 1000).slice();
    maxInFlight = Math.max(maxInFlight, n - acked);
    const buf = px.buffer as ArrayBuffer;
    send({ type: "frame", n, width: W, height: H, pixels: job.pixelsAs === "u8" ? px : buf }, job.transfer ? [buf] : []);
  }
  while (acked < job.frames - 1 && !stopped) await waitAck();
  send({ type: "done", stats: { renderAndReadbackMs: Math.round(renderMs), waitingForAcksMs: Math.round(waitMs), totalMs: Math.round(performance.now() - t0), maxInFlight } });
}

async function runWebCodecs(job: Job) {
  const support = await VideoEncoder.isConfigSupported({ codec: "avc1.640028", width: W, height: H, bitrate: 7_200_000, framerate: FPS, hardwareAcceleration: "prefer-hardware", avc: { format: "annexb" } });
  if (!support.supported) { send({ type: "error", message: "H.264 VideoEncoder config not supported" }); return; }
  let chunks = 0, bytes = 0; const t0 = performance.now(); let renderMs = 0;
  const enc = new VideoEncoder({
    output: (chunk) => { const b = new ArrayBuffer(chunk.byteLength); chunk.copyTo(b); chunks++; bytes += b.byteLength; send({ type: "chunk", key: chunk.type === "key", data: b }); },
    error: (e) => send({ type: "error", message: String(e) }),
  });
  enc.configure({ codec: "avc1.640028", width: W, height: H, bitrate: 7_200_000, framerate: FPS, hardwareAcceleration: "prefer-hardware", avc: { format: "annexb" }, latencyMode: "quality" });
  for (let n = 0; n < job.frames; n++) {
    while (enc.encodeQueueSize > job.k) await new Promise((r) => enc.addEventListener("dequeue", r, { once: true }));
    const t = performance.now();
    const canvas = poc().renderOnly(n);
    const vf = new VideoFrame(canvas, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    renderMs += performance.now() - t;
    enc.encode(vf, { keyFrame: n % (FPS * 2) === 0 }); vf.close();
  }
  await enc.flush(); enc.close();
  send({ type: "done", stats: { chunks, bytes, renderAndFrameMs: Math.round(renderMs), totalMs: Math.round(performance.now() - t0), config: support.config } });
}

// ---------- audio ----------
function constBuffer(ctx: BaseAudioContext, v: number, s: number) { const b = ctx.createBuffer(1, Math.round(s * SR), SR); b.getChannelData(0).fill(v); return b; }
async function renderOffline(tracks: MixTrack[], make: (ctx: BaseAudioContext) => Map<string, AudioBuffer>, seconds: number) {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * SR), SR);
  buildMixGraph(ctx, tracks, make(ctx), ctx.destination, 0);
  return ctx.startRendering();
}
const EP = Math.SQRT1_2; // equal-power gain at pan 0 for a mono input

/** Each case: tracks, which sample to read, and the expected [L, R]. */
async function mixRules() {
  const bufs = (ctx: BaseAudioContext) => {
    const ramp = ctx.createBuffer(1, SR, SR); const d = ramp.getChannelData(0); for (let i = 0; i < SR; i++) d[i] = i / SR;
    return new Map([["half", constBuffer(ctx, 0.5, 1)], ["quarter", constBuffer(ctx, 0.25, 1)], ["ramp", ramp]]);
  };
  const clip = (source: string, extra: object = {}) => ({ source, start: 0, trimIn: 0, duration: 0.9, gainDb: 0, ...extra });
  const cases: { name: string; tracks: MixTrack[]; at: number; expect: [number, number] }[] = [
    { name: "clip gain -6 dB, pan 0", tracks: [{ id: "a", gainDb: 0, pan: 0, clips: [clip("half", { gainDb: -6 })] }], at: 0.1, expect: [0.5 * dbToLinear(-6) * EP, 0.5 * dbToLinear(-6) * EP] },
    { name: "track gain -12 dB", tracks: [{ id: "a", gainDb: -12, pan: 0, clips: [clip("half")] }], at: 0.1, expect: [0.5 * dbToLinear(-12) * EP, 0.5 * dbToLinear(-12) * EP] },
    { name: "pan -1", tracks: [{ id: "a", gainDb: 0, pan: -1, clips: [clip("half")] }], at: 0.1, expect: [0.5, 0] },
    { name: "pan +1", tracks: [{ id: "a", gainDb: 0, pan: 1, clips: [clip("half")] }], at: 0.1, expect: [0, 0.5] },
    { name: "two tracks sum", tracks: [{ id: "a", gainDb: 0, pan: 0, clips: [clip("half")] }, { id: "b", gainDb: 0, pan: 0, clips: [clip("quarter")] }], at: 0.1, expect: [0.75 * EP, 0.75 * EP] },
    { name: "mute wins over solo", tracks: [{ id: "a", gainDb: 0, pan: 0, mute: true, solo: true, clips: [clip("half")] }, { id: "b", gainDb: 0, pan: 0, clips: [clip("quarter")] }], at: 0.1, expect: [0, 0] },
    { name: "solo: only soloed track", tracks: [{ id: "a", gainDb: 0, pan: 0, clips: [clip("half")] }, { id: "b", gainDb: 0, pan: 0, solo: true, clips: [clip("quarter")] }], at: 0.1, expect: [0.25 * EP, 0.25 * EP] },
    { name: "-70 dB is silence", tracks: [{ id: "a", gainDb: -70, pan: 0, clips: [clip("half")] }], at: 0.1, expect: [0, 0] },
    { name: "fade-in 0.5 s, halfway", tracks: [{ id: "a", gainDb: 0, pan: 0, clips: [clip("half", { fadeIn: 0.5 })] }], at: 0.25, expect: [0.25 * EP, 0.25 * EP] },
    { name: "before clip start is silent", tracks: [{ id: "a", gainDb: 0, pan: 0, clips: [clip("ramp", { start: 0.25, trimIn: 0.5, duration: 0.4 })] }], at: 0.2, expect: [0, 0] },
    { name: "start 0.25 s, trim 0.5 s: reads source at 0.6 s", tracks: [{ id: "a", gainDb: 0, pan: 0, clips: [clip("ramp", { start: 0.25, trimIn: 0.5, duration: 0.4 })] }], at: 0.35, expect: [0.6 * EP, 0.6 * EP] },
  ];
  const out = [];
  for (const c of cases) {
    const b = await renderOffline(c.tracks, bufs, 1);
    const i = Math.round(c.at * SR), got = [b.getChannelData(0)[i]!, b.getChannelData(1)[i]!];
    out.push({ name: c.name, expect: c.expect.map((v) => +v.toFixed(6)), got: got.map((v) => +v.toFixed(6)), maxErr: Math.max(Math.abs(got[0]! - c.expect[0]), Math.abs(got[1]! - c.expect[1])) });
  }
  return out;
}

function liveTracks(): MixTrack[] {
  return [
    { id: "marker", gainDb: 0, pan: 0, clips: [{ source: "impulse", start: 0, trimIn: 0, duration: 0.01, gainDb: 0 }] },
    { id: "tone", gainDb: -6, pan: -0.5, clips: [{ source: "sine", start: 0.1, trimIn: 0, duration: 2.5, gainDb: 0 }] },
    { id: "noise", gainDb: -12, pan: 0.4, clips: [{ source: "noise", start: 0.5, trimIn: 0.2, duration: 2, gainDb: -3, fadeIn: 0.5 }] },
  ];
}
function liveBuffers(ctx: BaseAudioContext) {
  const imp = ctx.createBuffer(1, 480, SR); imp.getChannelData(0)[0] = 1;
  const sine = ctx.createBuffer(1, 3 * SR, SR); const s = sine.getChannelData(0); for (let i = 0; i < s.length; i++) s[i] = 0.8 * Math.sin((2 * Math.PI * 440 * i) / SR);
  const noise = ctx.createBuffer(1, 3 * SR, SR); const z = noise.getChannelData(0); let x = 12345; for (let i = 0; i < z.length; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; z[i] = (x / 0x7fffffff) * 2 - 1; }
  return new Map([["impulse", imp], ["sine", sine], ["noise", noise]]);
}

/** Render offline, capture the same graph live through an AudioWorklet recorder (output muted), align on the impulse, compare. */
async function offlineVsLive() {
  const seconds = 3, Q = 128;
  const off = await renderOffline(liveTracks(), liveBuffers, seconds);
  const ctx = new AudioContext({ sampleRate: SR, latencyHint: "interactive" });
  await ctx.audioWorklet.addModule(recorderUrl);
  await ctx.resume();
  const mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination); // nothing audible
  const rec = new AudioWorkletNode(ctx, "te11-recorder", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: "explicit" });
  const quanta: { frame: number; l: Float32Array | null; r: Float32Array | null }[] = [];
  rec.port.onmessage = (e) => quanta.push(e.data);
  const tap = ctx.createGain();
  tap.connect(rec).connect(mute);
  buildMixGraph(ctx, liveTracks(), liveBuffers(ctx), tap, ctx.currentTime + 0.3);
  await new Promise((r) => setTimeout(r, (seconds + 0.8) * 1000));
  rec.port.onmessage = null; rec.disconnect(); await ctx.close();
  if (quanta.length === 0) return { error: "nothing captured" };
  // Place each quantum by its frame; count positions that no quantum covered.
  const first = quanta[0]!.frame, total = quanta.at(-1)!.frame + Q - first;
  const L = new Float32Array(total), R = new Float32Array(total), covered = new Uint8Array(total / Q);
  for (const q of quanta) { const at = q.frame - first; covered[at / Q] = 1; if (q.l) { L.set(q.l, at); R.set(q.r!, at); } }
  const missingAt: number[] = []; covered.forEach((c, i) => { if (!c) missingAt.push(i * Q); });
  const missingQuanta = missingAt.length;
  const firstIdx = (d: Float32Array) => d.findIndex((v) => Math.abs(v) > 0.5);
  const iLive = firstIdx(L), iOff = firstIdx(off.getChannelData(0));
  if (iLive < 0) return { error: "marker not captured", capturedQuanta: quanta.length, missingQuanta };
  const n = Math.min(off.length - iOff, L.length - iLive);
  let max = 0, at = -1, firstOver = -1;
  for (let i = 0; i < n; i++) for (const [a, b] of [[L, off.getChannelData(0)], [R, off.getChannelData(1)]] as const) {
    const d = Math.abs(a[iLive + i]! - b[iOff + i]!);
    if (d > max) { max = d; at = i; }
    if (d > 1e-3 && firstOver < 0) firstOver = i;
  }
  // A gap matters only inside the compared range [iLive, iLive + n).
  const missingInCompared = missingAt.filter((p) => p + Q > iLive && p < iLive + n).length;
  return { capture: "AudioWorklet", capturedQuanta: quanta.length, missingQuanta, missingAtSample: missingAt, missingInCompared, firstOverSample: firstOver, comparedSamples: n, comparedSeconds: +(n / SR).toFixed(3), maxDiff: max, maxDiffAtSample: at, liveMarkerSample: iLive, offlineMarkerSample: iOff, sampleRateLive: SR };
}

function syncTracks(): MixTrack[] { return [{ id: "clicks", gainDb: 0, pan: 0, clips: Array.from({ length: 9 }, (_, i) => ({ source: "click", start: i + 1, trimIn: 0, duration: 0.01, gainDb: 0 })) }]; }
async function syncBuffers() { return (ctx: BaseAudioContext) => new Map([["click", constBuffer(ctx, 0.8, 0.01)]]); }

/** Playback clock readings with a silent live graph (AUDIO_ENGINE §4). */
async function clock() {
  const ctx = new AudioContext({ sampleRate: SR, latencyHint: "interactive" }); await ctx.resume();
  const o = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0; o.connect(g).connect(ctx.destination); o.start();
  await new Promise((r) => setTimeout(r, 300));
  const samples: { contextTime: number; performanceTime: number; currentTime: number; now: number }[] = [];
  for (let i = 0; i < 20; i++) { const ts = ctx.getOutputTimestamp(); samples.push({ contextTime: ts.contextTime!, performanceTime: ts.performanceTime!, currentTime: ctx.currentTime, now: performance.now() }); await new Promise((r) => setTimeout(r, 50)); }
  const r = { outputLatencyS: ctx.outputLatency, baseLatencyS: ctx.baseLatency, state: ctx.state,
    currentMinusContextMs: samples.map((s) => +((s.currentTime - s.contextTime) * 1000).toFixed(2)),
    nowMinusPerformanceTimeMs: samples.map((s) => +(s.now - s.performanceTime).toFixed(2)) };
  o.stop(); await ctx.close();
  return r;
}

(window as any).__te11 = { portReady: () => portReady.then(() => true), mixRules, offlineVsLive, clock };
