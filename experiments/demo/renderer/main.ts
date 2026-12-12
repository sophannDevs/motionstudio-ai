// Stage G renderer: draws the REOPENED project (read from its folder through app://app/project/) with the TE-01
// evaluator and the TE-03 Pixi scene pattern; the export window also streams frames and the TE-11 offline mix.
import "pixi.js/unsafe-eval";
import { Application, Assets, Container, Sprite, Texture } from "pixi.js";
import { evaluate } from "../../animation-engine/src/evaluate.ts";
import { buildMixGraph } from "../../export-transport/renderer/mix.ts";
import { FileSchema } from "../../project-persistence/src/format.ts";
import { ExtSchema, FRAMES, MOUTHS, TPF, mixTracks, mouthAt, toEvalDoc, type DemoDoc } from "../src/doc.ts";

const W = 1920, H = 1080, SR = 48000;
const P = (rel: string) => `app://app/project/${rel}`;
const app = new Application();
const world = new Container();
const nodes = new Map<string, Container>();
const mouthTex = new Map<string, Texture>();
let doc!: DemoDoc;
let evalDoc!: ReturnType<typeof toEvalDoc>;

async function load() {
  const file = FileSchema.parse(await (await fetch(P("project.json"))).json());
  const ext = ExtSchema.parse(await (await fetch(P("demo-extensions.json"))).json());
  doc = { file, ext }; evalDoc = toEvalDoc(doc);
  await app.init({ width: W, height: H, preference: ["webgl"], antialias: true, backgroundColor: 0x000000, autoStart: false, resolution: 1 });
  document.getElementById("stage")!.appendChild(app.canvas);
  app.canvas.style.width = "960px";
  app.stage.addChild(world);
  const tex = async (assetId: string) => Assets.load<Texture>(P(file.assetFiles[assetId]!.path));
  for (const m of MOUTHS) mouthTex.set(m, await tex(`mouth-${m}`));
  for (const l of evalDoc.layers) {
    const node = new Sprite(await tex(file.project.layers[l.id]!.assetId!));
    node.label = l.id; node.pivot.set(l.anchorX ?? 0, l.anchorY ?? 0);
    nodes.set(l.id, node);
    (l.parentId ? nodes.get(l.parentId)! : world).addChild(node);
  }
  frameBytes(0);
  return true;
}

/** Evaluate the document at frame n and push the values into the scene graph (TE-03 applyFrame, plus mouth swaps). */
function applyFrame(n: number) {
  const tick = n * TPF, fr = evaluate(evalDoc, tick);
  for (const it of fr.items) {
    const node = nodes.get(it.id)!;
    node.position.set(it.x, it.y); node.rotation = (it.rotation * Math.PI) / 180;
    node.scale.set(it.scaleX, it.scaleY); node.alpha = it.opacity;
    if (doc.ext.mouth[it.id]) (node as Sprite).texture = mouthTex.get(mouthAt(doc, it.id, tick))!;
  }
  world.position.set(960, 540); world.pivot.set(960 + fr.camera.x, 540 + fr.camera.y); world.scale.set(fr.camera.zoom);
}
const gl = () => (app.renderer as any).gl as WebGL2RenderingContext;
/** RGBA, top row first, from the default framebuffer (TE-11 frameBytes). */
function frameBytes(n: number): Uint8Array {
  applyFrame(n); app.render(); gl().finish();
  const g = gl(), raw = new Uint8Array(W * H * 4), px = new Uint8Array(raw.length), row = W * 4;
  g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, raw);
  for (let y = 0; y < H; y++) px.set(raw.subarray((H - 1 - y) * row, (H - y) * row), y * row);
  return px;
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hashes(frames: number[]) { const r: Record<number, string> = {}; for (const n of frames) r[n] = hex(await crypto.subtle.digest("SHA-256", frameBytes(n) as BufferSource)); return r; }
async function frameB64(n: number) {
  const url: string = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(new Blob([frameBytes(n) as BlobPart])); });
  return url.slice(url.indexOf(",") + 1);
}

/** The export mix: the project's audio layers through the TE-11 graph, offline. */
async function renderMix() {
  const ctx = new OfflineAudioContext(2, Math.round((FRAMES / 30) * SR), SR);
  const tracks = mixTracks(doc), buffers = new Map<string, AudioBuffer>();
  for (const t of tracks) for (const c of t.clips) if (!buffers.has(c.source))
    buffers.set(c.source, await ctx.decodeAudioData(await (await fetch(P(doc.file.assetFiles[c.source]!.path))).arrayBuffer()));
  buildMixGraph(ctx, tracks, buffers, ctx.destination, 0);
  return ctx.startRendering();
}

// ---------- export transport (TE-11 protocol: start, audio/audioAck, frame/ack with k in flight, done, stop) ----------
let port: MessagePort | null = null, jobId = 0, acked = -1, stopped = false, audioAck: (() => void) | null = null;
const waiters: (() => void)[] = [];
const portReady = new Promise<boolean>((resolve) => window.addEventListener("message", (e) => {
  if (e.source === window && e.data === "demo:port" && e.ports[0]) { port = e.ports[0]; port.onmessage = onMain; port.start(); resolve(true); }
}));
const send = (m: object) => port!.postMessage({ ...m, job: jobId });
function onMain(e: MessageEvent) {
  const m = e.data;
  if (m?.type === "start") { stopped = false; acked = -1; jobId = m.job.id; run(m.job).catch((err) => send({ type: "error", message: String(err) })); }
  else if (m?.type === "ack" && m.job === jobId) { acked = m.n; waiters.splice(0).forEach((f) => f()); }
  else if (m?.type === "audioAck") audioAck?.();
  else if (m?.type === "stop") { stopped = true; waiters.splice(0).forEach((f) => f()); }
}
async function run(job: { frames: number; k: number }) {
  const mix = await renderMix();
  const got = new Promise<void>((r) => (audioAck = r));
  send({ type: "audio", sampleRate: SR, channels: [mix.getChannelData(0).slice().buffer, mix.getChannelData(1).slice().buffer] });
  await got;
  const t0 = performance.now();
  for (let n = 0; n < job.frames && !stopped; n++) {
    while (n - 1 - acked >= job.k && !stopped) await new Promise<void>((r) => waiters.push(r));
    if (stopped) break;
    const px = frameBytes(n);
    send({ type: "frame", n, width: W, height: H, pixels: px.buffer });
  }
  while (acked < job.frames - 1 && !stopped) await new Promise<void>((r) => waiters.push(r));
  if (!stopped) send({ type: "done", stats: { renderMs: Math.round(performance.now() - t0) } });
}

(window as any).__demo = { ready: load(), portReady: () => portReady, hashes, frameB64, info: () => ({ layers: evalDoc.layers.map((l) => l.id) }) };
