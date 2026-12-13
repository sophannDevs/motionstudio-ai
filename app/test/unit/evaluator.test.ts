// Evaluator (DEV-046, ANIMATION_ENGINE §3, §5, §11 "Transform golden values"). Values are hand-computed.
import { describe, expect, it } from 'vitest';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, secondsToTicks, validateProject, type Asset, type Layer, type ProjectDocument } from '../../src/shared/schema';
import { apply, decompose, evaluate, invert, layerFrames, multiply, rotate, sceneStarts, viewMatrix, type EvalContext } from '../../src/shared/evaluator';
import { loadKafkaSeed } from '../seed/kafkaSeed';

const ctx: EvalContext = { purpose: 'editor', textMetrics: (t) => ({ width: t.value.length * 10, height: t.fontSize }), missing: new Set() };
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

function asset(id: string, w = 400, h = 200): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: w, height: h, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: '2026-12-13T09:00:00.000Z',
  };
}

function layer(id: string, base: Layer['base'], over: Partial<Layer> = {}): Layer {
  return { id, name: id, kind: 'object', visible: true, locked: false, assetId: 'a1', base, anim: {}, blendMode: 'normal', ...over };
}

function doc(layers: Layer[], root: string[]): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
  d.entities.assets.a1 = asset('a1');
  for (const l of layers) {
    d.entities.layers[l.id] = l;
    if (l.kind !== 'group') d.entities.clips[`c-${l.id}`] = { id: `c-${l.id}`, layerId: l.id, start: 0, duration: secondsToTicks(10) };
  }
  d.order.visualRoot = ['cam', ...root];
  return d;
}

describe('transform golden values (§3.2–§3.4)', () => {
  it('places the anchor at x, y and rotates and scales about it', () => {
    const d = doc([layer('o', { x: 100, y: 50, rotation: 90, scaleX: 2, scaleY: 1 })], ['o']);
    const m = layerFrames(d, 0, ctx).get('o')!.world;
    // The anchor (centre, 200, 100 in content pixels) lands on (100, 50).
    const a = apply(m, 200, 100);
    close(a.x, 100);
    close(a.y, 50);
    // Content (0, 0): −200·2 = −400 along x, −100 along y, then 90° clockwise: (x, y) → (−y, x).
    const o = apply(m, 0, 0);
    close(o.x, 100 + 100);
    close(o.y, 50 - 400);
  });

  it('anchor 0, 0 puts the top-left at x, y', () => {
    const d = doc([layer('o', { x: 10, y: 20, anchorX: 0, anchorY: 0 })], ['o']);
    const p = apply(layerFrames(d, 0, ctx).get('o')!.world, 0, 0);
    close(p.x, 10);
    close(p.y, 20);
  });

  it('nested groups compose world = parent · local, and opacity multiplies', () => {
    const g = layer('g', { x: 500, y: 300, rotation: 90, opacity: 0.5 }, { kind: 'group', children: ['o'] });
    delete (g as Partial<Layer>).assetId;
    const d = doc([g, layer('o', { x: 10, y: 0, opacity: 0.5 })], ['g']);
    const f = layerFrames(d, 0, ctx).get('o')!;
    const a = apply(f.world, 200, 100);
    close(a.x, 500); // (10, 0) rotated 90° clockwise is (0, 10)
    close(a.y, 310);
    close(f.opacity, 0.25);
    expect(validateProject(d).ok).toBe(true);
  });

  it('camera zoom and rotation make the view matrix; the default camera is the identity', () => {
    const d = doc([], []);
    const v0 = viewMatrix(d);
    expect(v0.map((x) => Math.round(x * 1e9) / 1e9)).toEqual([1, 0, 0, 1, 0, 0]);
    d.entities.layers.cam!.base = { x: 960, y: 540, zoom: 2, rotation: 10 };
    const v = viewMatrix(d);
    const centre = apply(v, 960, 540);
    close(centre.x, 960);
    close(centre.y, 540);
    const p = apply(v, 1060, 540); // 100 px right of centre → 200 px, rolled −10°
    close(p.x, 960 + 200 * Math.cos((-10 * Math.PI) / 180));
    close(p.y, 540 + 200 * Math.sin((-10 * Math.PI) / 180));
  });

  it('invert and decompose round-trip', () => {
    const m = multiply(rotate(30), [2, 0, 0, 2, 5, 7]);
    const i = invert(m)!;
    const p = apply(i, ...(Object.values(apply(m, 3, 4)) as [number, number]));
    close(p.x, 3);
    close(p.y, 4);
    const k = decompose(m);
    close(k.rotation, 30);
    close(k.scaleX, 2);
    close(k.scaleY, 2);
  });
});

describe('display list (§5)', () => {
  it('draws back to front: visualRoot first is front', () => {
    const d = doc([layer('front', {}), layer('back', {})], ['front', 'back']);
    expect(evaluate(d, 0, ctx).items.map((i) => i.layerId)).toEqual(['back', 'front']);
  });

  it('a layer is drawn only while a clip covers the tick (owner decision, 2026-12-12)', () => {
    const d = doc([layer('o', {})], ['o']);
    d.entities.clips['c-o']!.start = secondsToTicks(2);
    d.entities.clips['c-o']!.duration = secondsToTicks(1);
    expect(evaluate(d, secondsToTicks(1), ctx).items).toHaveLength(0);
    expect(evaluate(d, secondsToTicks(2), ctx).items).toHaveLength(1);
    expect(evaluate(d, secondsToTicks(3), ctx).items).toHaveLength(0);
  });

  it('hidden layers, hidden groups and zero opacity are not drawn; locked ones are', () => {
    const g = layer('g', {}, { kind: 'group', children: ['in'], visible: false });
    delete (g as Partial<Layer>).assetId;
    const d = doc([g, layer('in', {}), layer('h', {}, { visible: false }), layer('z', { opacity: 0 }), layer('l', {}, { locked: true })], ['g', 'h', 'z', 'l']);
    expect(evaluate(d, 0, ctx).items.map((i) => i.layerId)).toEqual(['l']);
  });

  it('missing media and placeholder assets draw as labelled placeholders of the recorded size', () => {
    const d = doc([layer('o', {})], ['o']);
    const item = evaluate(d, 0, { ...ctx, missing: new Set(['a1']) }).items[0]!;
    expect(item.content).toEqual({ kind: 'placeholder', assetId: 'a1', width: 400, height: 200, label: 'a1.png' });
  });

  it('is pure: the same input gives the same output', () => {
    const { document } = loadKafkaSeed();
    const a = evaluate(document, secondsToTicks(31), ctx);
    const b = evaluate(document, secondsToTicks(31), ctx);
    expect(a).toEqual(b);
    expect(a.items.length).toBeGreaterThan(0);
  });

  it('lists scenes with their start ticks', () => {
    const { document } = loadKafkaSeed();
    const s = sceneStarts(document);
    expect(s[0]!.start).toBe(0);
    for (let i = 1; i < s.length; i++) expect(s[i]!.start).toBe(s[i - 1]!.start + s[i - 1]!.duration);
  });
});
