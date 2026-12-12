// TE-03 renderer: PixiJS (WebGL) and a Canvas 2D baseline drawing the same evaluated scene.
import "pixi.js/unsafe-eval";
import "./style.css";
import "@fontsource/inter/400.css";
import "@fontsource/noto-sans-khmer/400.css";
import "@fontsource/noto-sans-kr/400.css";
import { Application, Assets, Container, Rectangle, Sprite, Text, Texture } from "pixi.js";
import { evaluate, type Doc, type Key } from "../../animation-engine/src/evaluate.ts";
import { TICKS_PER_SECOND as TPS, frameToTick, rate } from "../../animation-engine/src/time.ts";

const FPS = rate(30);
const F = (url: string) => `app://app/fixtures/${url}`;
const k = (sec: number, value: number, ease: Key["ease"] = "linear"): Key => ({ t: Math.round(sec * TPS), value, ease });
export const TEXTS = { en: "Hello, Mia!", km: "សួស្តី ម៉ៀ! ស្ត្រី", ko: "안녕하세요, 미아!" };

type LayerSpec = { id: string; kind: "image" | "text"; src?: string; text?: string; font?: string; parentId?: string; anchorX?: number; anchorY?: number };
// 13 layers, like the prototype demo's layer count.
const SPECS: LayerSpec[] = [
  { id: "bg", kind: "image", src: "bg.png" },
  ...[0, 1, 2, 3, 4].map((i) => ({ id: `prop${i}`, kind: "image" as const, src: "prop.png", anchorX: 64, anchorY: 64 })),
  { id: "alex", kind: "image", src: "alex.png", anchorX: 150, anchorY: 250 },
  { id: "alexArm", kind: "image", src: "arm.png", parentId: "alex", anchorX: 30, anchorY: 10 },
  { id: "mia", kind: "image", src: "mia.png", anchorX: 150, anchorY: 250 },
  { id: "miaArm", kind: "image", src: "arm.png", parentId: "mia", anchorX: 30, anchorY: 10 },
  { id: "textEn", kind: "text", text: TEXTS.en, font: "Inter" },
  { id: "textKm", kind: "text", text: TEXTS.km, font: "Noto Sans Khmer" },
  { id: "textKo", kind: "text", text: TEXTS.ko, font: "Noto Sans KR" },
];
export const DOC: Doc = {
  layers: SPECS.map((s) => ({ id: s.id, parentId: s.parentId, anchorX: s.anchorX ?? 0, anchorY: s.anchorY ?? 0 })),
  camera: { zoom: [k(0, 1), k(15, 1.25, "inOut")], x: [k(0, 0), k(15, 120)] },
};
const L = (id: string) => DOC.layers.find((l) => l.id === id)!;
L("alex").keys = { x: [k(0, 300), k(4, 820, "inOut")], y: [k(0, 700)], opacity: [k(0, 0), k(0.5, 1)] };
L("alexArm").base = { x: 70, y: -80 }; L("alexArm").keys = { rotation: [k(4, 0), k(5, -60, "out"), k(6, 0)] };
L("mia").keys = { x: [k(0, 1550)], y: [k(0, 700)], opacity: [k(0, 0), k(1, 1)] };
L("miaArm").base = { x: -70, y: -80 }; L("miaArm").keys = { rotation: [k(7, 0), k(8, 50, "out"), k(9, 0)] };
L("textEn").base = { x: 120, y: 80 }; L("textKm").base = { x: 120, y: 160 }; L("textKo").base = { x: 120, y: 260 };
L("textEn").keys = { opacity: [k(4, 0), k(4.5, 1), k(7, 1), k(7.5, 0)] };
SPECS.filter((s) => s.id.startsWith("prop")).forEach((s, i) => { L(s.id).base = { y: 950 }; L(s.id).keys = { x: [k(0, 200 + i * 350), k(15, 260 + i * 350)], rotation: [k(0, 0), k(15, 360 * (i + 1))] }; });

const app = new Application();
const world = new Container();
const nodes = new Map<string, Container>();
const images = new Map<string, HTMLImageElement | ImageBitmap>();

function applyCamera(target: { position: any; pivot: any; scale: any }, cam: { x: number; y: number; zoom: number }) {
  target.position.set(960, 540); target.pivot.set(960 + cam.x, 540 + cam.y); target.scale.set(cam.zoom);
}

/** Evaluate the document at a frame and push the values into the Pixi scene graph. */
function applyFrame(n: number, doc: Doc = DOC) {
  const fr = evaluate(doc, frameToTick(n, FPS));
  for (const it of fr.items) {
    const node = nodes.get(it.id); if (!node) continue;
    node.position.set(it.x, it.y); node.rotation = (it.rotation * Math.PI) / 180;
    node.scale.set(it.scaleX, it.scaleY); node.alpha = it.opacity;
  }
  applyCamera(world, fr.camera);
  return fr;
}
const gl = () => (app.renderer as any).gl as WebGL2RenderingContext;
function renderSync() { app.render(); gl().finish(); }

async function build() {
  await app.init({ width: 1920, height: 1080, preference: ["webgl"], antialias: true, backgroundColor: 0x000000, autoStart: false, resolution: 1, eventMode: "static" });
  document.getElementById("stage")!.appendChild(app.canvas);
  app.canvas.style.width = "960px";
  await Promise.all([`16px "Inter"`, `16px "Noto Sans Khmer"`, `16px "Noto Sans KR"`].map((f, i) => document.fonts.load(f, Object.values(TEXTS)[i])));
  app.stage.addChild(world);
  for (const s of SPECS) {
    let node: Container;
    if (s.kind === "image") {
      const tex = await Assets.load<Texture>(F(s.src!));
      node = new Sprite(tex);
    } else {
      node = new Text({ text: s.text!, style: { fontFamily: s.font!, fontSize: 64, fill: 0xffffff } });
    }
    node.label = s.id;
    node.pivot.set(s.anchorX ?? 0, s.anchorY ?? 0);
    node.eventMode = "static";
    nodes.set(s.id, node);
    (s.parentId ? nodes.get(s.parentId)! : world).addChild(node);
  }
  for (const src of ["bg.png", "prop.png", "alex.png", "mia.png", "arm.png"]) {
    const img = new Image(); img.src = F(src); await img.decode(); images.set(src, img);
  }
  applyFrame(0); renderSync();
}

// ---------- Canvas 2D baseline: same evaluator, same matrices ----------
const c2d = document.getElementById("c2d") as HTMLCanvasElement;
const ctx = c2d.getContext("2d", { alpha: false })!;
function draw2d(n: number, doc: Doc = DOC, specs: LayerSpec[] = SPECS) {
  const fr = evaluate(doc, frameToTick(n, FPS));
  const z = fr.camera.zoom;
  const cam = new DOMMatrix().translate(960, 540).scale(z).translate(-(960 + fr.camera.x), -(540 + fr.camera.y));
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 1920, 1080);
  fr.items.forEach((it, i) => {
    const s = specs[i];
    const m = cam.multiply(new DOMMatrix(it.matrix as unknown as number[]));
    ctx.setTransform(m); ctx.globalAlpha = it.worldOpacity;
    if (s.kind === "image") ctx.drawImage(images.get(s.src!)!, 0, 0);
    else { ctx.font = `64px "${s.font}"`; ctx.fillStyle = "#fff"; ctx.textBaseline = "top"; ctx.fillText(s.text!, 0, 0); }
  });
  ctx.getImageData(0, 0, 1, 1); // force completion
}

const stats = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return { median: +s[Math.floor(s.length / 2)].toFixed(3), p95: +s[Math.floor(s.length * 0.95)].toFixed(3), worst: +s[s.length - 1].toFixed(3), n: s.length }; };
let seed = 99; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

function pixelsAt(n: number) { applyFrame(n); renderSync(); return app.renderer.extract.pixels(app.stage); }

function stressDoc(count: number): { doc: Doc; specs: LayerSpec[] } {
  const specs: LayerSpec[] = [{ id: "bg", kind: "image", src: "bg.png" }];
  const doc: Doc = { layers: [{ id: "bg" }], camera: DOC.camera };
  for (let i = 0; i < count; i++) {
    specs.push({ id: `s${i}`, kind: "image", src: "prop.png", anchorX: 64, anchorY: 64 });
    doc.layers.push({ id: `s${i}`, anchorX: 64, anchorY: 64, keys: { x: [k(0, (i * 37) % 1900), k(15, (i * 53) % 1900)], y: [k(0, (i * 91) % 1060)], rotation: [k(0, 0), k(15, 720)], opacity: [k(0, 0.4), k(15, 1)] } });
  }
  return { doc, specs };
}

(window as any).__poc = {
  ready: build().then(() => true),
  info: () => ({ renderer: app.renderer.name, gl: gl().getParameter(gl().VERSION), vendor: (() => { const e = gl().getExtension("WEBGL_debug_renderer_info"); return e ? gl().getParameter(e.UNMASKED_RENDERER_WEBGL) : "n/a"; })() }),
  scrub(count: number) {
    const pixi: number[] = [], canvas: number[] = [];
    for (let i = 0; i < count; i++) {
      const n = Math.floor(rnd() * 450);
      let t = performance.now(); applyFrame(n); renderSync(); pixi.push(performance.now() - t);
      t = performance.now(); draw2d(n); canvas.push(performance.now() - t);
    }
    return { pixi: stats(pixi), canvas2d: stats(canvas) };
  },
  playback(resolution: number) {
    app.renderer.resolution = resolution;
    return new Promise((res) => {
      let start = 0, last = -1, dropped = 0, painted = 0; const intervals: number[] = []; let prevT = 0;
      const step = (t: number) => {
        if (!start) start = t;
        const n = Math.floor(((t - start) / 1000) * 30);
        if (n >= 450) { const backing = [app.canvas.width, app.canvas.height]; app.renderer.resolution = 1; res({ painted, dropped, rafIntervals: stats(intervals), backing, requestedResolution: resolution }); return; }
        if (prevT) intervals.push(t - prevT); prevT = t;
        if (n !== last) { if (last >= 0 && n - last >= 2) dropped += n - last - 1; last = n; applyFrame(n); app.render(); painted++; }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  },
  async stress(counts: number[]) {
    const out: Record<string, unknown> = {};
    const saved = [...world.children];
    for (const c of counts) {
      const { doc, specs } = stressDoc(c);
      world.removeChildren(); nodes.clear();
      for (const s of specs) { const sp = new Sprite(await Assets.load<Texture>(F(s.src!))); sp.label = s.id; sp.pivot.set(s.anchorX ?? 0, s.anchorY ?? 0); nodes.set(s.id, sp); world.addChild(sp); }
      const pixi: number[] = [], canvas: number[] = [];
      for (let i = 0; i < 60; i++) {
        const n = (i * 7) % 450;
        let t = performance.now(); applyFrame(n, doc); renderSync(); if (i >= 10) pixi.push(performance.now() - t);
        t = performance.now(); draw2d(n, doc, specs); if (i >= 10) canvas.push(performance.now() - t);
      }
      out[c] = { pixi: stats(pixi), canvas2d: stats(canvas) };
    }
    world.removeChildren(); nodes.clear();
    for (const ch of saved) { world.addChild(ch); }
    const walk = (c: Container) => { if (c.label) nodes.set(c.label, c); c.children.forEach((x) => walk(x as Container)); };
    saved.forEach((c) => walk(c as Container));
    return out;
  },
  async textures(cycles: number) {
    const load: number[] = [], unload: number[] = [];
    const urls = Array.from({ length: 20 }, (_, i) => F(`tex${i}.png`));
    for (let c = 0; c < cycles; c++) {
      let t = performance.now();
      const texs = await Promise.all(urls.map((u) => Assets.load<Texture>(u)));
      const holder = new Container(); texs.forEach((tx, i) => { const s = new Sprite(tx); s.x = i * 10; holder.addChild(s); });
      app.stage.addChild(holder); renderSync(); load.push(performance.now() - t);
      t = performance.now(); app.stage.removeChild(holder); holder.destroy({ children: true }); await Assets.unload(urls); renderSync(); unload.push(performance.now() - t);
    }
    return { load20x512: stats(load), unload20: stats(unload) };
  },
  text() {
    const m = (font: string, s: string) => { ctx.font = `64px "${font}"`; return ctx.measureText(s).width; };
    const cluster = "ស្ត", parts = ["ស", "្", "ត"];
    return {
      fontsCover: { en: document.fonts.check(`64px "Inter"`, TEXTS.en), km: document.fonts.check(`64px "Noto Sans Khmer"`, TEXTS.km), ko: document.fonts.check(`64px "Noto Sans KR"`, TEXTS.ko) },
      khmerClusterWidth: +m("Noto Sans Khmer", cluster).toFixed(2),
      khmerPartsWidthSum: +parts.reduce((a, p) => a + m("Noto Sans Khmer", p), 0).toFixed(2),
      kmWidthNotoVsMonospace: [+m("Noto Sans Khmer", TEXTS.km).toFixed(1), +((): number => { ctx.font = "64px monospace"; return ctx.measureText(TEXTS.km).width; })().toFixed(1)],
    };
  },
  /** TE-14 diagnostic: a node's transforms and bounds, read only. */
  nodeInfo(id: string) {
    const n = nodes.get(id)! as any, wt = n.worldTransform, rgt = n.relativeGroupTransform, gt = n.groupTransform;
    const m = (t: any) => t ? [t.a, t.b, t.c, t.d, t.tx, t.ty].map((v: number) => +v.toFixed(3)) : null;
    const b = n.getBounds();
    return { world: m(wt), relativeGroup: m(rgt), group: m(gt), bounds: [b.x, b.y, b.width, b.height].map((v: number) => Math.round(v)),
      parent: n.parent?.label ?? n.parent?.constructor?.name, isRenderGroup: !!n.isRenderGroup, renderGroupOwner: n.renderGroup?.root?.label ?? null,
      parentRenderGroup: n.parentRenderGroup?.root?.label ?? n.parentRenderGroup?.root?.constructor?.name ?? null };
  },
  /** TE-14 mitigation check: undo the render group that extract leaves behind. */
  disableRenderGroup(id: string) { const n = nodes.get(id)! as any; const was = !!n.isRenderGroup; n.disableRenderGroup(); return { was, now: !!n.isRenderGroup }; },
  /** TE-14: a bare extract of one node, with no clean-up, to show the side effect. */
  rawExtract(id: string) { const r = app.renderer.extract.pixels({ target: nodes.get(id)! }); return [r.width, r.height]; },
  textCrop(id: string) {
    applyFrame(150); renderSync();
    const node = nodes.get(id)!; const b = node.getBounds(); const wasGroup = !!(node as any).isRenderGroup;
    const { pixels, width, height } = app.renderer.extract.pixels({ target: node });
    const png = app.renderer.extract.canvas({ target: node }).toDataURL!("image/png");
    // extract turns the target into a render group and leaves it so, which changes how the scene draws it (TE-14); undo that.
    if (!wasGroup) (node as any).disableRenderGroup();
    return { width, height, bounds: [b.x, b.y, b.width, b.height], png };
  },
  hitTest(x: number, y: number) { applyFrame(150); renderSync(); const b = app.renderer.events.rootBoundary; b.rootTarget = app.stage; const t = b.hitTest(x, y); return t?.label ?? null; },
  hitLayerCentre(id: string) { applyFrame(150); renderSync(); const bb = nodes.get(id)!.getBounds(); const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2; const b = app.renderer.events.rootBoundary; b.rootTarget = app.stage; return { at: [Math.round(x), Math.round(y)], hit: b.hitTest(x, y)?.label ?? null }; },
  /** TE-11: RGBA bytes (top row first) of frame n at 1920x1080, from the canvas or through extract. */
  frameBytes(n: number, method: "canvas" | "extract" = "canvas"): Uint8Array {
    applyFrame(n); renderSync();
    if (method === "extract") return new Uint8Array(app.renderer.extract.pixels({ target: app.stage, frame: new Rectangle(0, 0, 1920, 1080) }).pixels.buffer);
    const g = gl(), w = app.canvas.width, h = app.canvas.height, raw = new Uint8Array(w * h * 4);
    g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, raw); // default framebuffer, bottom row first
    const px = new Uint8Array(raw.length), row = w * 4;
    for (let y = 0; y < h; y++) px.set(raw.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    return px;
  },
  /** TE-11: render frame n and return the canvas (for a WebCodecs VideoFrame). */
  renderOnly(n: number): HTMLCanvasElement { applyFrame(n); renderSync(); return app.canvas; },
  /** TE-14: frameBytes as base64 for transport through Playwright. */
  async frameRGBA(n: number, method: "canvas" | "extract") {
    const px = (window as any).__poc.frameBytes(n, method) as Uint8Array;
    const url: string = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result as string); fr.readAsDataURL(new Blob([px as BlobPart])); });
    return { w: 1920, h: 1080, b64: url.slice(url.indexOf(",") + 1) };
  },
  resize(w: number, h: number) { app.renderer.resize(w, h); world.scale.set(w / 1920); renderSync(); const r = [app.canvas.width, app.canvas.height]; app.renderer.resize(1920, 1080); renderSync(); return r; },
  async contextLoss() {
    const before = pixelsAt(150); const beforePng = app.renderer.extract.canvas(app.stage).toDataURL!("image/png");
    const ext = gl().getExtension("WEBGL_lose_context")!;
    const lost = new Promise((r) => app.canvas.addEventListener("webglcontextlost", r, { once: true }));
    let restoredFired = false;
    const restored = new Promise((r) => app.canvas.addEventListener("webglcontextrestored", () => { restoredFired = true; r(null); }, { once: true }));
    ext.loseContext(); await lost;
    await new Promise((r) => setTimeout(r, 200));
    ext.restoreContext(); await Promise.race([restored, new Promise((r) => setTimeout(r, 3000))]);
    await new Promise((r) => setTimeout(r, 300));
    let after: any, error: string | null = null;
    try { after = pixelsAt(150); } catch (e) { error = String(e); }
    const diff = (a: any) => { let m = 0, n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < before.pixels.length; i++) { const d = Math.abs(before.pixels[i] - a.pixels[i]); if (d > 2) { n++; const p = i >> 2, x = p % before.width, y = (p / before.width) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } m = Math.max(m, d); } return { maxDiff: m, channelsOver2: n, channels: before.pixels.length, diffBox: n ? [x0, y0, x1, y1] : null }; };
    const first = after && after.pixels.length === before.pixels.length ? diff(after) : null;
    // Diagnostic only: does a later re-render recover (for example, once textures are re-uploaded)?
    await new Promise((r) => setTimeout(r, 1500));
    let later: any = null, afterPng: string | null = null; try { const a2 = pixelsAt(150); afterPng = app.renderer.extract.canvas(app.stage).toDataURL!("image/png"); later = a2.pixels.length === before.pixels.length ? diff(a2) : null; } catch (e) { error = error ?? String(e); }
    const textBounds = Object.fromEntries(["textEn", "textKm", "textKo"].map((id) => { const b = nodes.get(id)!.getBounds(); return [id, [Math.round(b.x), Math.round(b.y), Math.round(b.x + b.width), Math.round(b.y + b.height)]]; }));
    return { beforePng, afterPng, textBounds, contextLost: gl().isContextLost(), maxDiff: first ? first.maxDiff : -1, first, laterRender: later, restoredEventFired: restoredFired, error, sameSize: !!first };
  },
  frameHash(n: number) { const { pixels } = pixelsAt(n); let h = 2166136261; for (let i = 0; i < pixels.length; i += 4099) { h ^= pixels[i]; h = Math.imul(h, 16777619); } return h >>> 0; },
};
