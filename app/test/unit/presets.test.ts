// Motion presets and text layers (DEV-082: ANIM-04 AC1 and AC2, ANIM-05, SYS-06 AC1). Every result must pass
// the project rules; key times and values are hand-computed from the preset table (ANIMATION_ENGINE §8).
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import {
  MOTION_PRESETS,
  TEXT_DEFAULTS,
  addImageLayer,
  addKeys,
  addTextLayer,
  applyPreset,
  fontForScript,
  groupLayers,
  normalizeSettings,
  presetById,
  presetDirections,
  presetProblem,
  presetProps,
  presetRange,
  presetSize,
  setLocked,
  setProps,
  setText,
  textLayerName,
  textProblem,
  writeProps,
  type MotionPreset,
  type PresetSettings,
} from '../../src/shared/commands';
import { evaluate, layerFrames, propAt, type EvalContext } from '../../src/shared/evaluator';
import { frameToTick } from '../../src/shared/time';

const ctx: EvalContext = { purpose: 'editor', textMetrics: (t) => ({ width: t.value.length * 10, height: t.fontSize }), missing: new Set() };
const S = (s: number) => secondsToTicks(s);
const F = (frame: number) => frameToTick(frame, 30);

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

/** A 1920 × 1080, 30 fps project with one 400 × 200 object `L` at the centre (960, 540), shown for 10 s. */
function base(): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
  d.entities.assets.ob = asset('ob');
  return produce(d, addImageLayer({ id: 'L', clipId: 'C', kind: 'object', asset: d.entities.assets.ob!, span: { start: 0, duration: S(10) } }));
}

let n = 0;
const ids = () => `k${++n}`;
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const P = (id: string): MotionPreset => presetById(id)!;
const SIZE = { width: 400, height: 200 };
const apply = (d: ProjectDocument, id: string, settings: Partial<PresetSettings>, start: number, layerId = 'L') =>
  produce(d, applyPreset({ layerId, preset: P(id), settings, start, size: SIZE, newId: ids }));
const keys = (d: ProjectDocument, prop: string, layerId = 'L') => (d.entities.layers[layerId]!.anim[prop]?.keys ?? []).map((k) => [k.t, k.value, k.ease]);

describe('the preset list (PQ-08)', () => {
  it('has the three all-layer presets of the design, the six of DD-29 and the three of ANIM-12, with their lengths', () => {
    expect(MOTION_PRESETS.map((p) => [p.name, p.seconds, p.loops])).toEqual([
      ['Slide in', 0.6, false],
      ['Fade out', 0.5, false],
      ['Bounce', 1.4, true],
      ['Fade in', 0.5, false],
      ['Pop in', 0.5, false],
      ['Spin', 1, true],
      ['Pulse', 0.8, true],
      ['Shake', 0.5, true],
      ['Float', 2, true],
      ['Wave', 1.2, true],
      ['Slide out', 0.5, false],
      ['Pop out', 0.5, false],
    ]);
  });
  it('clamps settings: speed 0.25–2, loops 1–10 and only for looping presets, a known direction', () => {
    expect(normalizeSettings(P('bounce'), { speed: 5, loops: 99, direction: 'down' })).toEqual({ speed: 2, loops: 10, direction: 'down' });
    expect(normalizeSettings(P('bounce'), { speed: 0.1, loops: 0 })).toEqual({ speed: 0.25, loops: 1, direction: 'up' });
    expect(normalizeSettings(P('slide-in'), { loops: 3, direction: 'sideways' as never })).toEqual({ speed: 1, loops: 1, direction: 'right' });
    expect(normalizeSettings(P('fade-out'), { speed: Number.NaN })).toEqual({ speed: 1, loops: 1, direction: 'right' });
    expect(normalizeSettings(P('bounce'), { loops: 2.6, speed: 1.3 })).toEqual({ speed: 1.3, loops: 3, direction: 'up' });
    expect(normalizeSettings(P('bounce'), { loops: Number.NaN })).toEqual({ speed: 1, loops: 1, direction: 'up' });
    expect(presetById('wobble')).toBeUndefined();
  });
  it('keys position along the direction, and opacity when it fades', () => {
    expect(presetProps(P('slide-in'), 'left')).toEqual(['x', 'opacity']);
    expect(presetProps(P('fade-out'), 'up')).toEqual(['y', 'opacity']);
    expect(presetProps(P('bounce'), 'up')).toEqual(['y']);
  });
});

describe('applying a preset bakes editable keys (ANIM-04 AC1)', () => {
  it('Slide in: from 40 % of the width behind, faded out, to where the layer is by 60 %', () => {
    const d = apply(base(), 'slide-in', {}, S(1));
    valid(d);
    // 0.6 s from 1 s; the 60 % key is at 1.36 s = frame 40.8, snapped to 41.
    expect(keys(d, 'x')).toEqual([
      [S(1), 960 - 160, 'out'],
      [F(41), 960, 'linear'],
      [S(1.6), 960, 'linear'],
    ]);
    expect(keys(d, 'opacity')).toEqual([
      [S(1), 0, 'out'],
      [F(41), 1, 'linear'],
      [S(1.6), 1, 'linear'],
    ]);
    // The keys are ordinary keys: they draw like hand-made ones, and the layer lands where it was.
    const L = d.entities.layers.L!;
    expect(propAt(L, 'x', S(1))).toBe(800);
    expect(propAt(L, 'x', S(1.6))).toBe(960);
    expect(propAt(L, 'opacity', S(1))).toBe(0);
    expect(evaluate(d, S(2), ctx).items.find((i) => i.layerId === 'L')!.opacity).toBe(1);
  });

  it('Fade out: opacity to 0 while moving 40 % of the width', () => {
    const d = apply(base(), 'fade-out', {}, S(2));
    valid(d);
    expect(keys(d, 'x')).toEqual([
      [S(2), 960, 'in'],
      [S(2.5), 1120, 'linear'],
    ]);
    expect(keys(d, 'opacity')).toEqual([
      [S(2), 1, 'in'],
      [S(2.5), 0, 'linear'],
    ]);
  });

  it('Bounce: up 30 % of the height at 40 % of each 1.4 s cycle, and back', () => {
    const d = apply(base(), 'bounce', { loops: 2 }, 0);
    valid(d);
    // 0.56 s = frame 16.8 → 17; 1.96 s = frame 58.8 → 59; 2.8 s = frame 84.
    expect(keys(d, 'y')).toEqual([
      [0, 540, 'inOut'],
      [F(17), 480, 'inOut'],
      [F(42), 540, 'inOut'],
      [F(59), 480, 'inOut'],
      [F(84), 540, 'linear'],
    ]);
    expect(d.entities.layers.L!.anim.x).toBeUndefined();
    expect(d.entities.layers.L!.anim.opacity).toBeUndefined();
  });

  it('is one recipe, so one undo step: undoing it restores the document exactly', () => {
    enablePatches();
    const before = base();
    const [after, , inverse] = produceWithPatches(before, applyPreset({ layerId: 'L', preset: P('bounce'), settings: { loops: 3 }, start: S(1), size: SIZE, newId: ids }));
    expect(after).not.toEqual(before);
    expect(applyPatches(after, inverse)).toEqual(before);
    // Every key has its own ID (PROJECT_SCHEMA §9).
    const all = Object.values(after.entities.layers.L!.anim).flatMap((t) => t.keys.map((k) => k.id));
    expect(new Set(all).size).toBe(all.length);
  });

  it('is relative to the layer at the playhead: keyed position and opacity are kept as the end values', () => {
    let d = base();
    d = produce(d, setProps({ L: { opacity: 0.5 } }));
    d = produce(d, writeProps({ L: { x: 100 } }, 0, ids));
    d = produce(d, addKeys('L', ['x'], 0, ids));
    d = produce(d, writeProps({ L: { x: 500 } }, S(2), ids));
    // Where the layer is comes from the keys the preset keeps: a key inside the range is replaced and not counted.
    const xAt1 = propAt(d.entities.layers.L!, 'x', S(1));
    expect(xAt1).toBe(300);
    d = produce(d, writeProps({ L: { x: 9999 } }, S(1.2), ids)); // inside the range: replaced
    d = apply(d, 'slide-in', {}, S(1));
    valid(d);
    expect(keys(d, 'x')).toEqual([
      [0, 100, 'linear'],
      [S(1), xAt1 - 160, 'out'],
      [F(41), xAt1, 'linear'],
      [S(1.6), xAt1, 'linear'],
      [S(2), 500, 'linear'],
    ]);
    expect(keys(d, 'opacity').map((k) => k[1])).toEqual([0, 0.5, 0.5]);
  });

  it('applying it again at the same playhead gives the same keys, not a compounded motion', () => {
    const once = apply(base(), 'slide-in', {}, S(1));
    const twice = apply(once, 'slide-in', {}, S(1));
    expect(keys(twice, 'x')).toEqual(keys(once, 'x'));
    expect(keys(twice, 'opacity')).toEqual(keys(once, 'opacity'));
    // A shorter run over the first one replaces only the keys in its own range (to 1.3 s) and starts from where the
    // layer is without them; the first run's keys at frame 41 and 1.6 s stay.
    const faster = apply(once, 'slide-in', { speed: 2 }, S(1));
    expect(keys(faster, 'x')).toEqual([
      [S(1), 800, 'out'],
      [F(35), 960, 'linear'],
      [S(1.3), 960, 'linear'],
      [F(41), 960, 'linear'],
      [S(1.6), 960, 'linear'],
    ]);
    expect(keys(faster, 'opacity').map((k) => k[1])).toEqual([0, 1, 1, 1, 1]);
  });

  it('replaces keys exactly at the first and last key times, and keeps keys just outside', () => {
    let d = base();
    for (const t of [S(1) - 1, S(1), S(1.6), S(1.6) + 1]) d = produce(d, (x) => void (x.entities.layers.L!.anim.x = { keys: [...(x.entities.layers.L!.anim.x?.keys ?? []), { id: `h${t}`, t, value: 960, ease: 'linear' }] }));
    d = apply(d, 'slide-in', {}, S(1));
    const ids = d.entities.layers.L!.anim.x!.keys.map((k) => k.id);
    expect(ids).toContain(`h${S(1) - 1}`);
    expect(ids).toContain(`h${S(1.6) + 1}`);
    expect(ids).not.toContain(`h${S(1)}`);
    expect(ids).not.toContain(`h${S(1.6)}`);
    valid(d);
  });

  it('before its first key an entrance holds that key: the layer is hidden and offset until the playhead', () => {
    const d = apply(base(), 'slide-in', {}, S(2));
    expect(propAt(d.entities.layers.L!, 'opacity', 0)).toBe(0);
    expect(propAt(d.entities.layers.L!, 'x', 0)).toBe(800);
  });

  it('snaps to the frame grid of the project (24 fps)', () => {
    let d = base();
    d = produce(d, (x) => void (x.settings.fps = 24));
    d = apply(d, 'slide-in', {}, S(1));
    // The end, 1.6 s, is frame 38.4 → 38; 60 % of the 14 frames from frame 24 is 8.4 → frame 32.
    expect(keys(d, 'x').map((k) => k[0])).toEqual([S(1), frameToTick(32, 24), frameToTick(38, 24)]);
    valid(d);
  });

  it('refuses the camera, locked layers and layers inside locked groups, and changes nothing', () => {
    let d = base();
    expect(presetProblem(d, null)).toBe('Select a layer to apply a preset to.');
    expect(presetProblem(d, 'cam')).toBe('Presets do not apply to the camera.');
    expect(apply(d, 'slide-in', {}, 0, 'cam')).toBe(d);
    d = produce(d, groupLayers(['L'], 'G', 'Group'));
    d = produce(d, setLocked(['G'], true));
    expect(presetProblem(d, 'L')).toBe('“ob” is locked.');
    expect(apply(d, 'slide-in', {}, 0)).toBe(d);
  });
});

describe('settings change the keys as documented (ANIM-04 AC2)', () => {
  it('speed divides the length: Slide in at 2× takes 0.3 s, at 0.5× 1.2 s', () => {
    expect(presetRange(P('slide-in'), normalizeSettings(P('slide-in'), { speed: 2 }), S(1), 30)).toEqual({ start: S(1), end: S(1.3) });
    expect(presetRange(P('slide-in'), normalizeSettings(P('slide-in'), { speed: 0.5 }), S(1), 30)).toEqual({ start: S(1), end: S(2.2) });
    const d = apply(base(), 'slide-in', { speed: 2 }, S(1));
    // 60 % of 0.3 s = 0.18 s = frame 35.4 → 35.
    expect(keys(d, 'x').map((k) => k[0])).toEqual([S(1), F(35), S(1.3)]);
  });

  it('loops repeat the cycle end to end, up to 10', () => {
    const d = apply(base(), 'bounce', { loops: 10 }, 0);
    valid(d);
    expect(keys(d, 'y')).toHaveLength(21);
    expect(keys(d, 'y').at(-1)![0]).toBe(S(14));
    expect(keys(d, 'y').filter((k) => k[1] === 480)).toHaveLength(10);
  });

  it('direction is the way the layer travels: left, right, up or down', () => {
    expect(keys(apply(base(), 'slide-in', { direction: 'left' }, 0), 'x')[0]![1]).toBe(960 + 160);
    expect(keys(apply(base(), 'slide-in', { direction: 'up' }, 0), 'y')[0]![1]).toBe(540 + 80);
    expect(keys(apply(base(), 'slide-in', { direction: 'down' }, 0), 'y')[0]![1]).toBe(540 - 80);
    expect(keys(apply(base(), 'fade-out', { direction: 'left' }, 0), 'x').at(-1)![1]).toBe(960 - 160);
    expect(keys(apply(base(), 'bounce', { direction: 'down' }, 0), 'y')[1]![1]).toBe(540 + 60);
    expect(keys(apply(base(), 'bounce', { direction: 'right' }, 0), 'x')[1]![1]).toBe(960 + 120);
  });

  it('starts on the frame grid and is deterministic', () => {
    const a = apply(base(), 'fade-out', {}, S(1) + 7);
    expect(keys(a, 'x')[0]![0]).toBe(S(1));
    n = 0;
    const b = JSON.stringify(apply(base(), 'bounce', { loops: 4, speed: 1.5 }, S(0.5)));
    n = 0;
    expect(JSON.stringify(apply(base(), 'bounce', { loops: 4, speed: 1.5 }, S(0.5)))).toBe(b);
  });

  it('offsets are fractions of the layer size as drawn; groups use a quarter of the canvas', () => {
    expect(presetSize(400, 200, -0.5, 2, { width: 1920, height: 1080 })).toEqual({ width: 200, height: 400 });
    expect(presetSize(0, 0, 1, 1, { width: 1920, height: 1080 })).toEqual({ width: 480, height: 270 });
  });
});

describe('the six presets of DD-29 (ANIM-10)', () => {
  const NEW = ['fade-in', 'pop-in', 'spin', 'pulse', 'shake', 'float'];
  const rows = (d: ProjectDocument, prop: string) => keys(d, prop);
  /** The layer's tracks without key ids (ids differ between two applies). */
  const tracks = (d: ProjectDocument) => Object.entries(d.entities.layers.L!.anim).map(([p, t]) => [p, t.keys.map((k) => [k.t, k.value, k.ease])]);

  it('Fade in: opacity from 0 to its own value over 0.5 s, and nothing else', () => {
    const d = apply(base(), 'fade-in', {}, S(1));
    valid(d);
    expect(rows(d, 'opacity')).toEqual([
      [F(30), 0, 'out'],
      [F(45), 1, 'linear'],
    ]);
    expect(Object.keys(d.entities.layers.L!.anim)).toEqual(['opacity']);
  });

  it('Pop in: scale 0.6 to 1.08 at 60 % to 1, with opacity, as ordinary keys', () => {
    const d = apply(base(), 'pop-in', {}, S(1));
    valid(d);
    for (const p of ['scaleX', 'scaleY']) {
      expect(rows(d, p)).toEqual([
        [F(30), 0.6, 'out'],
        [F(39), 1.08, 'inOut'],
        [F(45), 1, 'linear'],
      ]);
    }
    expect(rows(d, 'opacity')).toEqual([
      [F(30), 0, 'out'],
      [F(39), 1, 'inOut'],
      [F(45), 1, 'linear'],
    ]);
  });

  it('Pop in multiplies the layer’s own scale and opacity', () => {
    const d0 = produce(base(), (x) => {
      x.entities.layers.L!.base.scaleX = 2;
      x.entities.layers.L!.base.opacity = 0.5;
    });
    const d = apply(d0, 'pop-in', {}, S(1));
    expect(rows(d, 'scaleX').map((r) => r[1])).toEqual([1.2, 2.16, 2]);
    expect(rows(d, 'scaleY').map((r) => r[1])).toEqual([0.6, 1.08, 1]);
    expect(rows(d, 'opacity').map((r) => r[1])).toEqual([0, 0.5, 0.5]);
  });

  it('Spin: +360° over 1 s clockwise, −360° counter-clockwise, from the layer’s own rotation', () => {
    let d = apply(base(), 'spin', {}, S(1));
    valid(d);
    expect(rows(d, 'rotation')).toEqual([
      [F(30), 0, 'linear'],
      [F(60), 360, 'linear'],
    ]);
    d = apply(base(), 'spin', { direction: 'left' }, S(1));
    expect(rows(d, 'rotation').map((r) => r[1])).toEqual([0, -360]);
    const turned = produce(base(), (x) => {
      x.entities.layers.L!.base.rotation = 30;
    });
    expect(rows(apply(turned, 'spin', {}, S(1)), 'rotation').map((r) => r[1])).toEqual([30, 390]);
  });

  it('Spin with loops keeps turning: 360° more each cycle, and the cycles share their join key', () => {
    const d = apply(base(), 'spin', { loops: 3, speed: 2 }, S(1));
    valid(d);
    expect(rows(d, 'rotation')).toEqual([
      [F(30), 0, 'linear'],
      [F(45), 360, 'linear'],
      [F(60), 720, 'linear'],
      [F(75), 1080, 'linear'],
    ]);
    expect(rows(apply(base(), 'spin', { loops: 10 }, S(0)), 'rotation')).toHaveLength(11);
  });

  it('Spin accepts only Left and Right; Up and Down fall back to clockwise', () => {
    expect(normalizeSettings(P('spin'), { direction: 'up' }).direction).toBe('right');
    expect(normalizeSettings(P('spin'), { direction: 'left' }).direction).toBe('left');
    expect(presetDirections(P('spin'))).toEqual(['right', 'left']);
  });

  it('Pulse: scale 1, 1.1 at half, 1, per 0.8 s cycle, joined across loops', () => {
    const d = apply(base(), 'pulse', { loops: 2 }, S(1));
    valid(d);
    expect(rows(d, 'scaleX')).toEqual([
      [F(30), 1, 'inOut'],
      [F(42), 1.1, 'inOut'],
      [F(54), 1, 'inOut'],
      [F(66), 1.1, 'inOut'],
      [F(78), 1, 'linear'],
    ]);
    expect(rows(d, 'scaleY')).toEqual(rows(d, 'scaleX'));
  });

  it('Shake: a fixed pattern of 3 %, −3 %, 2 %, −2 % of the width along x, linear', () => {
    const d = apply(base(), 'shake', {}, S(1));
    valid(d);
    expect(rows(d, 'x')).toEqual([
      [F(30), 960, 'linear'],
      [F(33), 972, 'linear'],
      [F(36), 948, 'linear'],
      [F(39), 968, 'linear'],
      [F(42), 952, 'linear'],
      [F(45), 960, 'linear'],
    ]);
    // Up: a fraction of the height, the other way (up is smaller y).
    const up = apply(base(), 'shake', { direction: 'up' }, S(1));
    expect(rows(up, 'y').map((r) => r[1])).toEqual([540, 534, 546, 536, 544, 540]);
  });

  it('Shake and the others give no random numbers: two applies give equal keys', () => {
    for (const id of NEW) {
      const a = apply(base(), id, { loops: 2 }, S(1));
      const b = apply(base(), id, { loops: 2 }, S(1));
      expect(tracks(b)).toEqual(tracks(a));
    }
  });

  it('Shake at 2× and 24 fps (the shortest case) keeps six keys, on distinct frames, in order', () => {
    const d = produce(base(), (x) => {
      x.settings = { ...x.settings, fps: 24 };
    });
    const out = apply(d, 'shake', { speed: 2 }, S(1));
    valid(out);
    const times = rows(out, 'x').map((r) => r[0] as number);
    // 0.25 s is 6 frames; the keys are 1.2 frames apart at the closest, so snapping never merges two.
    expect(times).toEqual([24, 25, 26, 28, 29, 30].map((f) => f * (TIMEBASE / 24)));
  });

  it('Float: 5 % of the height up and back over 2 s', () => {
    const d = apply(base(), 'float', {}, S(1));
    valid(d);
    expect(rows(d, 'y')).toEqual([
      [F(30), 540, 'inOut'],
      [F(60), 530, 'inOut'],
      [F(90), 540, 'linear'],
    ]);
  });

  it('applying again at the same playhead gives the same keys, for all six, and replaces only its own properties', () => {
    for (const id of NEW) {
      const once = apply(base(), id, { loops: 2 }, S(1));
      const twice = apply(once, id, { loops: 2 }, S(1));
      expect(tracks(twice)).toEqual(tracks(once));
    }
    // Spin replaces rotation keys in its range only; Pulse keys survive.
    const mixed = apply(apply(base(), 'pulse', {}, S(1)), 'spin', {}, S(1));
    expect(rows(mixed, 'scaleX')).toHaveLength(3);
    expect(rows(mixed, 'rotation')).toHaveLength(2);
  });

  it('keeps a turn inside the schema bound of ±1e9, so the project still saves', () => {
    const far = produce(base(), (x) => {
      x.entities.layers.L!.base.rotation = 1e9 - 100;
    });
    const d = apply(far, 'spin', { loops: 3 }, S(1));
    valid(d);
    expect(Math.max(...rows(d, 'rotation').map((r) => r[1] as number))).toBe(1e9);
  });

  it('a layer with keys partly inside the range: keys outside stay, inside are replaced, and a re-apply is the same', () => {
    const withKeys = produce(base(), (x) => {
      x.entities.layers.L!.anim.rotation = {
        keys: [
          { id: 'a', t: S(0.5), value: 10, ease: 'linear' },
          { id: 'b', t: S(1.5), value: 50, ease: 'linear' },
          { id: 'c', t: S(5), value: 90, ease: 'linear' },
        ],
      };
    });
    const d = apply(withKeys, 'spin', {}, S(1));
    valid(d);
    // The range is 1 s to 2 s; the key at 1.5 s goes, those at 0.5 s and 5 s stay, and the start reads the layer's value without it.
    expect(rows(d, 'rotation').map((r) => r[0])).toEqual([S(0.5), S(1), S(2), S(5)]);
    expect(tracks(apply(d, 'spin', {}, S(1)))).toEqual(tracks(d));
  });

  it('loops 10 give the documented key counts, joined at the cycle ends', () => {
    const count = (id: string, prop: string) => rows(apply(base(), id, { loops: 10 }, S(0)), prop).length;
    expect([count('shake', 'x'), count('pulse', 'scaleX'), count('float', 'y'), count('spin', 'rotation')]).toEqual([51, 21, 21, 11]);
  });

  it('a direction given to a preset that does not use one changes nothing; Spin applied with Up turns clockwise', () => {
    for (const id of ['fade-in', 'pop-in', 'pulse']) expect(tracks(apply(base(), id, { direction: 'left' }, S(1)))).toEqual(tracks(apply(base(), id, {}, S(1))));
    expect(tracks(apply(base(), 'spin', { direction: 'up' }, S(1)))).toEqual(tracks(apply(base(), 'spin', {}, S(1))));
  });

  it('keeps values inside the property limits', () => {
    const big = produce(base(), (x) => {
      x.entities.layers.L!.base.scaleX = 9.5;
      x.entities.layers.L!.base.scaleY = 0.02;
    });
    const d = apply(big, 'pop-in', {}, S(1));
    valid(d);
    expect(rows(d, 'scaleX').map((r) => r[1])).toEqual([5.7, 10, 9.5]);
    expect(rows(d, 'scaleY').map((r) => r[1])).toEqual([0.012, 0.0216, 0.02]);
    const faint = apply(produce(big, (x) => void (x.entities.layers.L!.base.opacity = 0)), 'fade-in', {}, S(1));
    expect(rows(faint, 'opacity').map((r) => r[1])).toEqual([0, 0]);
  });

  it('each is one undo step with the preset’s name, and the camera and locked layers are refused', () => {
    for (const id of NEW) {
      const d = base();
      const [next, patches, inverse] = produceWithPatches(d, applyPreset({ layerId: 'L', preset: P(id), settings: {}, start: S(1), size: SIZE, newId: ids }));
      expect(patches.length).toBeGreaterThan(0);
      expect(applyPatches(next, inverse)).toEqual(d);
      expect(apply(d, id, {}, 0, 'cam')).toBe(d);
      const locked = produce(d, setLocked(['L'], true));
      expect(apply(locked, id, {}, 0)).toBe(locked);
    }
  });

  it('keys these properties: position when it travels, opacity, scale, rotation', () => {
    expect(presetProps(P('fade-in'), 'right')).toEqual(['opacity']);
    expect(presetProps(P('pop-in'), 'right')).toEqual(['opacity', 'scaleX', 'scaleY']);
    expect(presetProps(P('spin'), 'left')).toEqual(['rotation']);
    expect(presetProps(P('pulse'), 'right')).toEqual(['scaleX', 'scaleY']);
    expect(presetProps(P('shake'), 'up')).toEqual(['y']);
    expect(presetProps(P('float'), 'left')).toEqual(['x']);
    expect(presetDirections(P('fade-in'))).toEqual([]);
    expect(presetDirections(P('shake'))).toEqual(['left', 'right', 'up', 'down']);
  });
});

describe('the three presets of ANIM-12 (DEV-193)', () => {
  const NEW3 = ['wave', 'slide-out', 'pop-out'];
  const rows = (d: ProjectDocument, prop: string) => keys(d, prop);
  const tracks = (d: ProjectDocument) => Object.entries(d.entities.layers.L!.anim).map(([p, t]) => [p, t.keys.map((k) => [k.t, k.value, k.ease])]);

  it('Wave: rotation 0, +12, 0, −12, 0 degrees over 1.2 s, and nothing else', () => {
    const d = apply(base(), 'wave', {}, S(1));
    valid(d);
    expect(rows(d, 'rotation')).toEqual([
      [F(30), 0, 'inOut'],
      [F(39), 12, 'inOut'],
      [F(48), 0, 'inOut'],
      [F(57), -12, 'inOut'],
      [F(66), 0, 'linear'],
    ]);
    expect(Object.keys(d.entities.layers.L!.anim)).toEqual(['rotation']);
  });

  it('Wave swings first the way the direction says, from the layer’s own rotation, and ends upright again', () => {
    const left = apply(base(), 'wave', { direction: 'left' }, S(1));
    expect(rows(left, 'rotation').map((r) => r[1])).toEqual([0, -12, 0, 12, 0]);
    const turned = produce(base(), (x) => {
      x.entities.layers.L!.base.rotation = 30;
    });
    expect(rows(apply(turned, 'wave', {}, S(1)), 'rotation').map((r) => r[1])).toEqual([30, 42, 30, 18, 30]);
    expect(rows(apply(turned, 'wave', { loops: 4 }, S(1)), 'rotation').at(-1)![1]).toBe(30);
  });

  it('Wave with loops repeats the swing without turning further, and the cycles share their join key', () => {
    const d = apply(base(), 'wave', { loops: 3 }, S(1));
    valid(d);
    const r = rows(d, 'rotation');
    expect(r).toHaveLength(13);
    expect(r.map((k) => k[1])).toEqual([0, 12, 0, -12, 0, 12, 0, -12, 0, 12, 0, -12, 0]);
    expect(r.map((k) => k[0])).toEqual([30, 39, 48, 57, 66, 75, 84, 93, 102, 111, 120, 129, 138].map(F));
    expect(rows(apply(base(), 'wave', { loops: 10 }, S(0)), 'rotation')).toHaveLength(41);
  });

  it('Slide out: one full size along the direction over 0.5 s, fading out over the last 40 %', () => {
    const d = apply(base(), 'slide-out', {}, S(1));
    valid(d);
    expect(rows(d, 'x')).toEqual([
      [F(30), 960, 'in'],
      [F(39), 1160, 'linear'],
      [F(45), 1360, 'linear'],
    ]);
    expect(rows(d, 'opacity')).toEqual([
      [F(30), 1, 'in'],
      [F(39), 1, 'linear'],
      [F(45), 0, 'linear'],
    ]);
    expect(Object.keys(d.entities.layers.L!.anim).sort()).toEqual(['opacity', 'x']);
  });

  it('Slide out follows the direction: up and left use the layer’s height and width and the right sign', () => {
    const up = apply(base(), 'slide-out', { direction: 'up' }, S(1));
    expect(rows(up, 'y').map((r) => r[1])).toEqual([540, 440, 340]);
    expect(Object.keys(up.entities.layers.L!.anim).sort()).toEqual(['opacity', 'y']);
    const left = apply(base(), 'slide-out', { direction: 'left' }, S(1));
    expect(rows(left, 'x').map((r) => r[1])).toEqual([960, 760, 560]);
    const down = apply(base(), 'slide-out', { direction: 'down' }, S(1));
    expect(rows(down, 'y').map((r) => r[1])).toEqual([540, 640, 740]);
  });

  it('Pop out: scale 1, 1.08 at 40 %, 0.6 with opacity 1, 1, 0, as ordinary keys', () => {
    const d = apply(base(), 'pop-out', {}, S(1));
    valid(d);
    for (const p of ['scaleX', 'scaleY']) {
      expect(rows(d, p)).toEqual([
        [F(30), 1, 'inOut'],
        [F(36), 1.08, 'in'],
        [F(45), 0.6, 'linear'],
      ]);
    }
    expect(rows(d, 'opacity')).toEqual([
      [F(30), 1, 'inOut'],
      [F(36), 1, 'in'],
      [F(45), 0, 'linear'],
    ]);
    expect(Object.keys(d.entities.layers.L!.anim).sort()).toEqual(['opacity', 'scaleX', 'scaleY']);
  });

  it('the exits multiply the layer’s own opacity and scale, and a speed of 2 halves the range', () => {
    const d0 = produce(base(), (x) => {
      x.entities.layers.L!.base.scaleX = 2;
      x.entities.layers.L!.base.opacity = 0.5;
    });
    const d = apply(d0, 'pop-out', {}, S(1));
    expect(rows(d, 'scaleX').map((r) => r[1])).toEqual([2, 2.16, 1.2]);
    expect(rows(d, 'scaleY').map((r) => r[1])).toEqual([1, 1.08, 0.6]);
    expect(rows(d, 'opacity').map((r) => r[1])).toEqual([0.5, 0.5, 0]);
    const fast = apply(base(), 'pop-out', { speed: 2 }, S(1));
    // 0.25 s from frame 30 is 7.5 frames, which snaps to frame 38.
    expect(rows(fast, 'opacity').map((r) => r[0])).toEqual([F(30), F(33), F(38)]);
    expect(presetRange(P('pop-out'), { speed: 2, loops: 1, direction: 'right' }, S(1), 30).end).toBe(F(38));
  });

  it('a direction given to Pop out changes nothing, and loops are ignored by the two exits', () => {
    expect(tracks(apply(base(), 'pop-out', { direction: 'left' }, S(1)))).toEqual(tracks(apply(base(), 'pop-out', {}, S(1))));
    for (const id of ['slide-out', 'pop-out']) expect(tracks(apply(base(), id, { loops: 5 }, S(1)))).toEqual(tracks(apply(base(), id, {}, S(1))));
  });

  it('applying again at the same playhead gives the same keys, and replaces only its own properties', () => {
    for (const id of NEW3) {
      const once = apply(base(), id, { loops: 2 }, S(1));
      expect(tracks(apply(once, id, { loops: 2 }, S(1)))).toEqual(tracks(once));
    }
    const withX = produce(base(), addKeys('L', ['x'], S(5), ids));
    expect(rows(withX, 'x')).toHaveLength(1);
    const d = apply(withX, 'wave', {}, S(1));
    expect(rows(d, 'x')).toEqual(rows(withX, 'x'));
  });

  it('keeps values inside the property limits', () => {
    const big = produce(base(), (x) => {
      x.entities.layers.L!.base.scaleX = 9.5;
      x.entities.layers.L!.base.scaleY = 0.02;
    });
    const d = apply(big, 'pop-out', {}, S(1));
    valid(d);
    expect(rows(d, 'scaleX').map((r) => r[1])).toEqual([9.5, 10, 5.7]);
    expect(rows(d, 'scaleY').map((r) => r[1])).toEqual([0.02, 0.0216, 0.012]);
    const far = produce(base(), (x) => {
      x.entities.layers.L!.base.x = 1e9 - 10;
    });
    const out = apply(far, 'slide-out', {}, S(1));
    valid(out);
    // 1e9 − 10 + 200 and + 400 are held at the schema bound.
    expect(rows(out, 'x').map((r) => r[1])).toEqual([1e9 - 10, 1e9, 1e9]);
    const turned = produce(base(), (x) => {
      x.entities.layers.L!.base.rotation = 1e9 - 5;
    });
    const wave = apply(turned, 'wave', {}, S(1));
    valid(wave);
    expect(rows(wave, 'rotation').map((r) => r[1])).toEqual([1e9 - 5, 1e9, 1e9 - 5, 1e9 - 17, 1e9 - 5]);
  });

  it('replaces keys inside its range and keeps the ones outside, for all three', () => {
    for (const [id, prop] of [['wave', 'rotation'], ['slide-out', 'x'], ['pop-out', 'scaleX']] as const) {
      const withKeys = produce(base(), (x) => {
        const l = x.entities.layers.L!;
        l.anim[prop] = {
          keys: [
            { id: 'a', t: S(0.5), value: 5, ease: 'linear' },
            { id: 'b', t: S(1.2), value: 7, ease: 'linear' },
            { id: 'c', t: S(5), value: 9, ease: 'linear' },
          ],
        };
      });
      const d = apply(withKeys, id, {}, S(1));
      valid(d);
      const times = rows(d, prop).map((r) => r[0] as number);
      expect(times).toContain(S(0.5));
      expect(times).toContain(S(5));
      expect(rows(d, prop).some((r) => r[0] === S(1.2) && r[1] === 7)).toBe(false);
      expect(times).toEqual([...times].sort((x, y) => x - y));
      expect(tracks(apply(d, id, {}, S(1)))).toEqual(tracks(d));
    }
  });

  it('at 24 fps and 2× speed no two keys share a frame, for all three', () => {
    const slow = produce(base(), (x) => {
      x.settings = { ...x.settings, fps: 24 };
    });
    for (const id of NEW3) {
      const d = apply(slow, id, { speed: 2, loops: id === 'wave' ? 3 : 1 }, S(1));
      valid(d);
      for (const [, track] of tracks(d) as [string, [number, number, string][]][]) {
        const times = track.map((k) => k[0]);
        expect(new Set(times).size).toBe(times.length);
      }
    }
    // Wave's quarter cycle is 3.6 frames here: 0.6 s is 14.4 frames from frame 24, so the keys sit at 24, 28, 31, 35, 38.
    const wave = apply(slow, 'wave', { speed: 2 }, S(1));
    expect(rows(wave, 'rotation').map((r) => r[0])).toEqual([24, 28, 31, 35, 38].map((f) => frameToTick(f, 24)));
  });

  it('each is one undo step with the preset’s name, and the camera and locked layers are refused', () => {
    for (const id of NEW3) {
      const d = base();
      const [next, patches, inverse] = produceWithPatches(d, applyPreset({ layerId: 'L', preset: P(id), settings: {}, start: S(1), size: SIZE, newId: ids }));
      expect(patches.length).toBeGreaterThan(0);
      expect(applyPatches(next, inverse)).toEqual(d);
      expect(apply(d, id, {}, 0, 'cam')).toBe(d);
      const locked = produce(d, setLocked(['L'], true));
      expect(apply(locked, id, {}, 0)).toBe(locked);
    }
  });

  it('keys these properties, and the direction applies to Slide out (travel) and Wave (turn) only', () => {
    expect(presetProps(P('wave'), 'left')).toEqual(['rotation']);
    expect(presetProps(P('slide-out'), 'up')).toEqual(['y', 'opacity']);
    expect(presetProps(P('pop-out'), 'right')).toEqual(['opacity', 'scaleX', 'scaleY']);
    expect(presetDirections(P('wave'))).toEqual(['right', 'left']);
    expect(presetDirections(P('slide-out'))).toEqual(['left', 'right', 'up', 'down']);
    expect(presetDirections(P('pop-out'))).toEqual([]);
    expect(MOTION_PRESETS.filter((p) => p.category === 'exit').map((p) => p.name)).toEqual(['Fade out', 'Slide out', 'Pop out']);
  });
});

describe('text layers (ANIM-05, SYS-06 AC1)', () => {
  it('adds a text layer at the centre, in front, with one clip, that passes the project rules', () => {
    const d = produce(base(), addTextLayer({ id: 'T', clipId: 'TC', span: { start: 0, duration: S(10) } }));
    valid(d);
    expect(d.entities.layers.T).toMatchObject({ kind: 'text', name: 'Text', text: TEXT_DEFAULTS, base: { x: 960, y: 540 } });
    expect(d.order.visualRoot.slice(0, 3)).toEqual(['cam', 'T', 'L']);
    expect(d.entities.clips.TC).toEqual({ id: 'TC', layerId: 'T', start: 0, duration: S(10) });
    expect(layerFrames(d, 0, ctx).get('T')!.width).toBe(40);
  });

  it('goes directly in front of the selected layer, never in front of the camera', () => {
    let d = produce(base(), groupLayers(['L'], 'G', 'Group'));
    d = produce(d, addTextLayer({ id: 'T', clipId: 'TC', span: { start: 0, duration: S(1) }, above: 'L' }));
    expect(d.entities.layers.G!.children).toEqual(['T', 'L']);
    d = produce(d, addTextLayer({ id: 'U', clipId: 'UC', span: { start: 0, duration: S(1) }, above: 'cam' }));
    expect(d.order.visualRoot[0]).toBe('cam');
    expect(d.order.visualRoot[1]).toBe('U');
    valid(d);
  });

  it('sets the text, font, size, colour and alignment, and refuses invalid values', () => {
    let d = produce(base(), addTextLayer({ id: 'T', clipId: 'TC', span: { start: 0, duration: S(1) } }));
    d = produce(d, setText('T', { value: 'សួស្តី\nline two', fontFamily: 'Noto Sans Khmer', fontSize: 56, color: '#FFAA00', align: 'left' }));
    valid(d);
    expect(d.entities.layers.T!.text).toEqual({ value: 'សួស្តី\nline two', fontFamily: 'Noto Sans Khmer', fontSize: 56, color: '#FFAA00', align: 'left' });
    // The name followed the text while it was the text's.
    expect(d.entities.layers.T!.name).toBe('សួស្តី');
    for (const bad of [{ value: '  ' }, { value: 'x'.repeat(5001) }, { fontSize: 0 }, { fontSize: 1001 }, { color: 'red' }, { fontFamily: 'Arial' as never }, { align: 'justify' as never }]) {
      expect(textProblem(bad)).not.toBeNull();
      expect(produce(d, setText('T', bad))).toBe(d);
    }
    expect(textProblem({ fontSize: 1000, value: 'x'.repeat(5000) })).toBeNull();
  });

  it('ignores fields given as undefined, and renames a long text to 40 characters at a cluster boundary', () => {
    let d = produce(base(), addTextLayer({ id: 'T', clipId: 'TC', span: { start: 0, duration: S(1) } }));
    // A caller outside TypeScript's checks may pass undefined.
    d = produce(d, setText('T', { value: undefined, fontSize: 40 } as unknown as { fontSize: number }));
    expect(d.entities.layers.T!.text).toMatchObject({ value: 'Text', fontSize: 40 });
    valid(d);
    d = produce(d, setText('T', { value: 'A'.repeat(60) }));
    expect(d.entities.layers.T!.name).toBe(`${'A'.repeat(39)}…`);
    // 38 letters, then ក្ស (ka, coeng, sa): the name keeps the cluster whole or drops it, never ends on the coeng.
    const value = `${'a'.repeat(38)}ក្ស${'b'.repeat(10)}`;
    const name = textLayerName(value);
    expect(name.endsWith('…')).toBe(true);
    expect(value.startsWith(name.slice(0, -1))).toBe(true);
    expect(name.slice(0, -1).endsWith('\u17D2')).toBe(false);
  });

  it('keeps a name the user gave', () => {
    let d = produce(base(), addTextLayer({ id: 'T', clipId: 'TC', span: { start: 0, duration: S(1) } }));
    d = produce(d, (x) => {
      x.entities.layers.T!.name = 'Title';
    });
    d = produce(d, setText('T', { value: 'Hello' }));
    expect(d.entities.layers.T!.name).toBe('Title');
  });

  it('suggests the bundled font for Khmer and Hangul (SYS-06 AC1)', () => {
    expect(fontForScript('សួស្តី')).toBe('Noto Sans Khmer');
    expect(fontForScript('안녕하세요')).toBe('Noto Sans KR');
    expect(fontForScript('Hello')).toBeNull();
    expect(textLayerName('\n  ' + 'a'.repeat(50))).toBe(`${'a'.repeat(39)}…`);
  });

  it('a text layer takes presets like any layer', () => {
    let d = produce(base(), addTextLayer({ id: 'T', clipId: 'TC', span: { start: 0, duration: S(10) } }));
    d = produce(d, applyPreset({ layerId: 'T', preset: P('slide-in'), settings: {}, start: 0, size: { width: 40, height: 72 }, newId: ids }));
    valid(d);
    expect(keys(d, 'x', 'T')[0]![1]).toBe(960 - 16);
  });
});

it('one tick is 1/TIMEBASE s (sanity for the hand-computed frames)', () => {
  expect(F(41)).toBe(Math.round((41 * TIMEBASE) / 30));
});
