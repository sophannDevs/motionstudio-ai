// Keyframes, eases, clips, range and time (DEV-081 ANIM-03 and CAM-01; DEV-090 TIME-02 and TIME-04). Every
// result must pass the project rules; values are hand-computed from ANIMATION_ENGINE §4.
import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, serializeProject, validateProject, type Asset, type Layer, type ProjectDocument } from '../../src/shared/schema';
import {
  addImageLayer,
  addKeys,
  correctRange,
  deleteKeys,
  keyMoveProblem,
  keysOf,
  moveKeys,
  removeKeysAt,
  setKeyEase,
  setRange,
  setSpans,
  spanProblem,
  splitClip,
  splitProblem,
  writeProps,
} from '../../src/shared/commands';
import { easeFraction, evaluate, interpolate, layerFrames, propAt, solveBezier, viewMatrix, apply, type EvalContext, type Keyframe } from '../../src/shared/evaluator';
import { frameToTick, lastFrameTick, parseTimecode, projectDuration, snapTick, tickToFrame, timecode } from '../../src/shared/time';

const ctx: EvalContext = { purpose: 'editor', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() };
const S = (s: number) => secondsToTicks(s);
const FRAME = TIMEBASE / 30;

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

function base(): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
  d.entities.assets.ob = asset('ob');
  d.entities.assets.ob2 = asset('ob2', 100, 100);
  return produce(d, addImageLayer({ id: 'L', clipId: 'C', kind: 'object', asset: d.entities.assets.ob!, span: { start: 0, duration: S(10) } }));
}

let n = 0;
const ids = () => `k${++n}`;
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const key = (t: number, value: number, ease: Keyframe['ease'] = 'linear'): Keyframe => ({ id: `x${t}`, t, value, ease });

describe('eases (ANIM-03 AC1)', () => {
  it('linear is the identity and the named eases are the PROJECT_SCHEMA beziers', () => {
    expect(easeFraction('linear', 0.3)).toBe(0.3);
    expect(easeFraction('in', 0)).toBe(0);
    expect(easeFraction('in', 1)).toBe(1);
    // Symmetric in-out passes through the middle.
    expect(easeFraction('inOut', 0.5)).toBeCloseTo(0.5, 6);
    // ease-in is slow at first, ease-out fast at first.
    expect(easeFraction('in', 0.25)).toBeLessThan(0.25);
    expect(easeFraction('out', 0.25)).toBeGreaterThan(0.25);
    expect(easeFraction('in', 0.25) + easeFraction('out', 0.75)).toBeCloseTo(1, 6);
  });

  it('solves custom curves, including overshoot outside 0–1', () => {
    // A straight bezier (1/3, 1/3, 2/3, 2/3) is linear.
    for (const u of [0.1, 0.5, 0.9]) expect(solveBezier([1 / 3, 1 / 3, 2 / 3, 2 / 3], u)).toBeCloseTo(u, 6);
    const back = solveBezier([0.3, -0.5, 0.7, 1.5], 0.95);
    expect(back).toBeGreaterThan(1);
    expect(easeFraction({ bezier: [0.3, -0.5, 0.7, 1.5] }, 0.05)).toBeLessThan(0);
  });

  it('is deterministic: the same input gives the same bits', () => {
    const a = Array.from({ length: 50 }, (_, i) => easeFraction({ bezier: [0.17, 0.67, 0.83, 0.67] }, i / 49));
    const b = Array.from({ length: 50 }, (_, i) => easeFraction({ bezier: [0.17, 0.67, 0.83, 0.67] }, i / 49));
    expect(a).toEqual(b);
  });
});

describe('interpolation (ANIM-03 AC1 to AC3)', () => {
  const keys = [key(S(1), 100), key(S(3), 300, 'hold'), key(S(5), 500)];
  it('clamps before the first key and after the last (AC2)', () => {
    expect(interpolate(keys, 0)).toBe(100);
    expect(interpolate(keys, S(9))).toBe(500);
  });
  it('the left key shapes the segment; hold keeps its value until the next key', () => {
    expect(interpolate(keys, S(2))).toBeCloseTo(200, 9);
    expect(interpolate(keys, S(4))).toBe(300);
    expect(interpolate(keys, S(5))).toBe(500);
  });
  it('a seek gives the same value as any playback history (AC3)', () => {
    const forward = [0, S(1.5), S(2), S(4.5)].map((t) => interpolate(keys, t));
    const backward = [S(4.5), S(2), S(1.5), 0].map((t) => interpolate(keys, t)).reverse();
    expect(forward).toEqual(backward);
  });
  it('the evaluator draws keyed values at the tick', () => {
    let d = base();
    d = produce(d, writeProps({ L: { x: 100 } }, 0, ids));
    d = produce(d, addKeys('L', ['x'], 0, ids));
    d = produce(d, writeProps({ L: { x: 500 } }, S(2), ids));
    valid(d);
    expect(propAt(d.entities.layers.L!, 'x', S(1))).toBeCloseTo(300, 9);
    const f = layerFrames(d, S(1), ctx).get('L')!;
    expect(apply(f.world, 200, 100).x).toBeCloseTo(300, 6); // the anchor (centre) sits at x
  });
});

describe('key commands (ANIM-03, CAM-01)', () => {
  it('edits on a keyed property write a key at the tick; unkeyed properties change their base value', () => {
    let d = base();
    d = produce(d, writeProps({ L: { y: 10 } }, S(2), ids));
    expect(d.entities.layers.L!.base.y).toBe(10);
    expect(d.entities.layers.L!.anim.y).toBeUndefined();
    d = produce(d, addKeys('L', ['y'], S(2), ids));
    d = produce(d, writeProps({ L: { y: 50 } }, S(4), ids));
    d = produce(d, writeProps({ L: { y: 60 } }, S(4), ids)); // same tick: updates, no second key
    expect(d.entities.layers.L!.anim.y!.keys.map((k) => [k.t, k.value])).toEqual([
      [S(2), 10],
      [S(4), 60],
    ]);
    valid(d);
  });

  it('removing the last key keeps the value as the base value, so nothing jumps', () => {
    let d = base();
    d = produce(d, addKeys('L', ['x'], 0, ids));
    d = produce(d, writeProps({ L: { x: 700 } }, 0, ids));
    d = produce(d, removeKeysAt('L', ['x'], 0));
    expect(d.entities.layers.L!.anim.x).toBeUndefined();
    expect(d.entities.layers.L!.base.x).toBe(700);
    valid(d);
  });

  it('moves keys by frames and refuses collisions and negative times', () => {
    let d = base();
    d = produce(d, addKeys('L', ['x'], 0, ids));
    d = produce(d, addKeys('L', ['x'], FRAME * 2, ids));
    const refs = keysOf(d, ['L']);
    const second = refs.filter((r) => r.t === FRAME * 2);
    expect(keyMoveProblem(d, second, -FRAME * 2)).toMatch(/already/);
    expect(keyMoveProblem(d, refs, -FRAME)).toMatch(/before the start/);
    expect(keyMoveProblem(d, second, FRAME)).toBeNull();
    d = produce(d, moveKeys(second, FRAME));
    expect(d.entities.layers.L!.anim.x!.keys.map((k) => k.t)).toEqual([0, FRAME * 3]);
    valid(d);
  });

  it('sets eases and deletes keys', () => {
    let d = base();
    d = produce(d, addKeys('L', ['opacity'], 0, ids));
    d = produce(d, writeProps({ L: { opacity: 0 } }, S(1), ids));
    const refs = keysOf(d, ['L']);
    d = produce(d, setKeyEase(refs.slice(0, 1), { bezier: [0.2, 0, 0.2, 1] }));
    expect(d.entities.layers.L!.anim.opacity!.keys[0]!.ease).toEqual({ bezier: [0.2, 0, 0.2, 1] });
    d = produce(d, deleteKeys(refs));
    expect(d.entities.layers.L!.anim.opacity).toBeUndefined();
    valid(d);
  });

  it('the camera keys position, zoom and roll, with roll limited to ±15° (CAM-01 AC1)', () => {
    let d = base();
    d = produce(d, addKeys('cam', ['x', 'zoom', 'rotation'], 0, ids));
    d = produce(d, writeProps({ cam: { zoom: 2, rotation: 40, scaleX: 3 } }, S(2), ids));
    const cam = d.entities.layers.cam!;
    expect(cam.anim.rotation!.keys.at(-1)!.value).toBe(15);
    expect(cam.anim.zoom!.keys.at(-1)!.value).toBe(2);
    expect(cam.base.scaleX).toBeUndefined();
    valid(d);
    // At 1 s the camera is half-way: zoom 1.5 and roll 7.5°.
    const v = viewMatrix(d, S(1));
    expect(Math.hypot(v[0], v[1])).toBeCloseTo(1.5, 6);
    expect((Math.atan2(v[1], v[0]) * 180) / Math.PI).toBeCloseTo(-7.5, 6);
  });
});

describe('clips (TIME-02)', () => {
  it('refuses overlaps, negative starts, runs past the end and zero length (AC3)', () => {
    let d = base();
    d = produce(d, setSpans([{ id: 'C', start: 0, duration: S(4) }]));
    d = produce(d, splitClip('C', S(2), 'C2'));
    expect(spanProblem(d, [{ id: 'C2', start: S(1), duration: S(2) }], FRAME)).toMatch(/overlap/);
    expect(spanProblem(d, [{ id: 'C2', start: -1, duration: S(2) }], FRAME)).toMatch(/before 0/);
    expect(spanProblem(d, [{ id: 'C2', start: S(9), duration: S(2) }], FRAME)).toMatch(/past the end/);
    expect(spanProblem(d, [{ id: 'C2', start: S(5), duration: 0 }], FRAME)).toMatch(/one frame/);
    expect(spanProblem(d, [{ id: 'C2', start: S(5), duration: S(2) }], FRAME)).toBeNull();
  });

  it('split adds exactly one clip and keeps the asset override (AC4)', () => {
    let d = base();
    d = produce(d, (x) => void (x.entities.clips.C!.assetId = 'ob2'));
    expect(splitProblem(d, 'C', 0, FRAME)).toMatch(/inside/);
    d = produce(d, splitClip('C', S(3), 'C2'));
    expect(Object.keys(d.entities.clips).sort()).toEqual(['C', 'C2']);
    expect(d.entities.clips.C!.duration + d.entities.clips.C2!.duration).toBe(S(10));
    expect(d.entities.clips.C2!.assetId).toBe('ob2');
    valid(d);
  });

  it("a clip's asset replaces its layer's image while it is active", () => {
    let d = base();
    d = produce(d, setSpans([{ id: 'C', start: 0, duration: S(5) }]));
    d = produce(d, splitClip('C', S(2), 'C2'));
    d = produce(d, (x) => void (x.entities.clips.C2!.assetId = 'ob2'));
    const at = (t: number) => evaluate(d, t, ctx).items.find((i) => i.layerId === 'L')?.content;
    expect(at(S(1))).toMatchObject({ kind: 'image', assetId: 'ob' });
    expect(at(S(3))).toMatchObject({ kind: 'image', assetId: 'ob2', width: 100 });
    expect(at(S(6))).toBeUndefined();
  });
});

describe('range (TIME-04, REQ-02 AC4)', () => {
  it('corrects inverted and out-of-range values with a message, never silently', () => {
    const d = base();
    expect(correctRange(d, { in: S(2), out: S(5) }, FRAME)).toEqual({ range: { in: S(2), out: S(5) }, message: null });
    const swapped = correctRange(d, { in: S(5), out: S(2) }, FRAME)!;
    expect(swapped.range).toEqual({ in: S(2), out: S(5) });
    expect(swapped.message).toMatch(/swapped/);
    const past = correctRange(d, { in: S(8), out: S(20) }, FRAME)!;
    expect(past.range.out).toBe(S(10));
    expect(past.message).toMatch(/end/);
    const tiny = correctRange(d, { in: S(3), out: S(3) }, FRAME)!;
    expect(tiny.range.out - tiny.range.in).toBe(FRAME);
    const withRange = produce(d, setRange(past.range));
    valid(withRange);
    expect(produce(withRange, setRange(null)).range).toBeUndefined();
  });
});

describe('time', () => {
  it('converts frames and ticks exactly at every rate', () => {
    for (const fps of [24, 25, 30, 50, 60]) {
      for (const f of [0, 1, 7, 29, 1000]) expect(tickToFrame(frameToTick(f, fps), fps)).toBe(f);
      expect(snapTick(frameToTick(5, fps) + 3, fps)).toBe(frameToTick(5, fps));
    }
  });
  it('formats and parses timecode', () => {
    expect(timecode(S(31) + FRAME * 6, 30)).toBe('00:00:31:06');
    expect(parseTimecode('00:31:06', 30)).toBe(S(31) + FRAME * 6);
    expect(parseTimecode('1.5', 30)).toBe(S(1.5));
    expect(parseTimecode('00:00:61', 30)).toBeNull();
    expect(parseTimecode('abc', 30)).toBeNull();
  });
  it('knows the project length and its last frame', () => {
    const d = base();
    expect(projectDuration(d)).toBe(S(10));
    expect(lastFrameTick(d)).toBe(S(10) - FRAME);
  });
});

describe('new layer placement (DD-17)', () => {
  it('goes directly in front of the selected layer, and never in front of the camera', () => {
    let d = base();
    d = produce(d, addImageLayer({ id: 'B', clipId: 'CB', kind: 'background', asset: d.entities.assets.ob!, span: { start: 0, duration: S(10) } }));
    expect(d.order.visualRoot).toEqual(['cam', 'L', 'B']);
    d = produce(d, addImageLayer({ id: 'N', clipId: 'CN', kind: 'object', asset: d.entities.assets.ob!, span: { start: 0, duration: S(10) }, above: 'B' }));
    expect(d.order.visualRoot).toEqual(['cam', 'L', 'N', 'B']);
    d = produce(d, addImageLayer({ id: 'M', clipId: 'CM', kind: 'background', asset: d.entities.assets.ob!, span: { start: 0, duration: S(10) }, above: 'cam' }));
    expect(d.order.visualRoot).toEqual(['cam', 'M', 'L', 'N', 'B']);
    valid(d);
  });
});

describe('review fixes (DEC-043)', () => {
  const back: Keyframe['ease'] = { bezier: [0.3, -0.5, 0.7, 1.5] };
  const sample = (layer: Layer, prop: 'opacity' | 'rotation') => Array.from({ length: 31 }, (_, f) => propAt(layer, prop, f * FRAME));

  it('clamps a curve that overshoots its keys to the property limits, and the camera roll to ±15°', () => {
    const d = base();
    const obj = { ...d.entities.layers.L!, anim: { opacity: { keys: [key(0, 0, back), key(S(1), 1)] } } } as Layer;
    const ops = sample(obj, 'opacity');
    expect(Math.max(...ops)).toBe(1);
    expect(Math.min(...ops)).toBe(0);
    const cam = { ...d.entities.layers.cam!, anim: { rotation: { keys: [key(0, -15, back), key(S(1), 15)] } } } as Layer;
    const rolls = sample(cam, 'rotation');
    expect(Math.max(...rolls)).toBe(15);
    expect(Math.min(...rolls)).toBe(-15);
    // A plain layer may rotate past 15°: only the camera's roll is limited.
    const spin = { ...obj, anim: { rotation: { keys: [key(0, 0, back), key(S(1), 90)] } } } as Layer;
    expect(Math.max(...sample(spin, 'rotation'))).toBeGreaterThan(90);
  });

  it('writes the same bytes when a deleted property is put back last (TIME-05 AC1)', () => {
    const d0 = base();
    const x = d0.entities.layers.L!.base.x!;
    const d1 = produce(d0, (d) => {
      delete d.entities.layers.L!.base.x;
    });
    const d2 = produce(d1, (d) => {
      d.entities.layers.L!.base.x = x;
    });
    expect(Object.keys(d2.entities.layers.L!.base)).not.toEqual(Object.keys(d0.entities.layers.L!.base));
    expect(serializeProject(d2)).toBe(serializeProject(d0));
  });
});
