// The model of the value graph's handles, dimmed curves and marquee (ANIM-11 criteria 5 to 7, DEV-189).
import { describe, expect, it } from 'vitest';
import { TIMEBASE } from '../../src/shared/schema';
import { Y_RANGE } from '../../src/renderer/features/editor/easeGeometry';
import {
  FLAT_PX,
  dimmedView,
  dragHandle,
  handlesOf,
  isFlatSegment,
  keyPoints,
  keysInRect,
  segmentAfter,
  toView,
  type GraphView,
} from '../../src/renderer/features/editor/valueGraphModel';
import { FRAME, key, keyDoc } from '../support/keyDoc';

const layer = (anim: Parameters<typeof keyDoc>[0][string]) => keyDoc({ L: anim }).entities.layers.L!;
const VIEW: GraphView = { t0: 0, t1: 2 * TIMEBASE, v0: 0, v1: 100, width: 600, height: 200, inset: 10 };

describe('segmentAfter', () => {
  const l = layer({ x: { keys: [key('c', 60, 50, 'hold'), key('a', 0, 10, 'in'), key('b', 30, 30, { bezier: [0.1, 0.2, 0.3, 0.4] })] } });
  it('is the key and the next one in time order, with the first key’s ease', () => {
    const seg = segmentAfter(l, 'x', 'a')!;
    expect([seg.a.keyId, seg.b.keyId, seg.ease]).toEqual(['a', 'b', 'in']);
    expect(segmentAfter(l, 'x', 'b')!.b.keyId).toBe('c');
  });
  it('is null for the last key, a missing key, a missing property and an inherited name', () => {
    expect(segmentAfter(l, 'x', 'c')).toBeNull();
    expect(segmentAfter(l, 'x', 'nope')).toBeNull();
    expect(segmentAfter(l, 'y', 'a')).toBeNull();
    expect(segmentAfter(l, 'constructor' as 'x', 'a')).toBeNull();
  });
  it('skips a key that holds something other than a number', () => {
    const m = layer({ x: { keys: [key('a', 0, 10), key('s', 15, 'pic'), key('b', 30, 30)] } });
    expect(segmentAfter(m, 'x', 'a')!.b.keyId).toBe('b');
  });
});

describe('handlesOf', () => {
  const l = layer({ x: { keys: [key('a', 0, 10, { bezier: [0.25, 0.5, 0.75, 1.5] }), key('b', 30, 30), key('c', 60, 30, 'hold')] } });
  it('puts each handle at its control point inside the segment’s own box', () => {
    const h = handlesOf(segmentAfter(l, 'x', 'a')!)!;
    expect(h[0]).toEqual({ t: 0.25 * 30 * FRAME, v: 10 + 0.5 * 20 });
    expect(h[1]).toEqual({ t: 0.75 * 30 * FRAME, v: 10 + 1.5 * 20 });
  });
  it('is null for hold and for a named ease at its named positions only', () => {
    const lin = layer({ x: { keys: [key('a', 0, 0), key('b', 30, 100)] } });
    expect(handlesOf(segmentAfter(lin, 'x', 'a')!)).toEqual([
      { t: 0, v: 0 },
      { t: 30 * FRAME, v: 100 },
    ]);
    const hold = layer({ x: { keys: [key('a', 0, 0, 'hold'), key('b', 30, 100)] } });
    expect(handlesOf(segmentAfter(hold, 'x', 'a')!)).toBeNull();
  });
});

describe('isFlatSegment', () => {
  const seg = (v1: number) => segmentAfter(layer({ x: { keys: [key('a', 0, 0), key('b', 30, v1)] } }), 'x', 'a')!;
  it('is true for equal values and for a height under the pointer’s reach, false otherwise', () => {
    expect(isFlatSegment(seg(0), VIEW)).toBe(true);
    // 180 plot pixels span 100 values: 4 px is 2.22 values.
    expect(isFlatSegment(seg(2), VIEW)).toBe(true);
    expect(isFlatSegment(seg(3), VIEW)).toBe(false);
    expect(FLAT_PX).toBe(4);
  });
  it('depends on the zoom: the same keys are not flat when zoomed in', () => {
    const zoomed = { ...VIEW, v0: 0, v1: 10 };
    expect(isFlatSegment(seg(2), zoomed)).toBe(false);
  });
});

describe('dragHandle', () => {
  const l = layer({ x: { keys: [key('a', 0, 10), key('b', 30, 30)] } });
  const seg = segmentAfter(l, 'x', 'a')!;
  const start: [number, number, number, number] = [0.2, 0.2, 0.8, 0.8];
  it('turns the pointer position back into x and y of that handle only, rounded to three decimals', () => {
    const next = dragHandle(seg, start, 1, 0.5 * 30 * FRAME, 10 + 0.3333333 * 20, false);
    expect(next).toEqual([0.2, 0.2, 0.5, 0.333]);
  });
  it('limits x to 0 to 1 and y to the schema’s range', () => {
    expect(dragHandle(seg, start, 0, -5 * TIMEBASE, 1e6, false)).toEqual([0, Y_RANGE.max, 0.8, 0.8]);
    expect(dragHandle(seg, start, 1, 5 * TIMEBASE, -1e6, false)).toEqual([0.2, 0.2, 1, Y_RANGE.min]);
  });
  it('keeps y on a flat segment and still moves x', () => {
    expect(dragHandle(seg, start, 0, 0.5 * 30 * FRAME, 999, true)).toEqual([0.5, 0.2, 0.8, 0.8]);
    const flat = segmentAfter(layer({ x: { keys: [key('a', 0, 10), key('b', 30, 10)] } }), 'x', 'a')!;
    expect(dragHandle(flat, start, 0, 0.5 * 30 * FRAME, 999, false)).toEqual([0.5, 0.2, 0.8, 0.8]);
  });
  it('does not produce NaN from a non-finite pointer', () => {
    const next = dragHandle(seg, start, 0, Number.NaN, Number.NaN, false);
    expect(next.every(Number.isFinite)).toBe(true);
  });
});

describe('dimmedView', () => {
  it('maps the property’s own range onto the plot height with the fit padding', () => {
    const l = layer({ opacity: { keys: [key('a', 0, 0.2), key('b', 30, 0.8)] } });
    const v = dimmedView(l, 'opacity', VIEW);
    expect(v.v0).toBeCloseTo(0.2 - 0.06, 9);
    expect(v.v1).toBeCloseTo(0.8 + 0.06, 9);
    expect([v.t0, v.t1, v.width, v.height]).toEqual([VIEW.t0, VIEW.t1, VIEW.width, VIEW.height]);
  });
  it('centres a constant property and survives one with no numeric key', () => {
    const l = layer({ opacity: { keys: [key('a', 0, 0.5), key('b', 30, 0.5)] }, x: { keys: [key('s', 0, 'pic')] } });
    const v = dimmedView(l, 'opacity', VIEW);
    expect(v.v1 - v.v0).toBe(1);
    expect(toView(v, 0, 0.5).y).toBeCloseTo(100, 6);
    const none = dimmedView(l, 'x', VIEW);
    expect(Number.isFinite(none.v0) && none.v1 > none.v0).toBe(true);
  });
});

describe('keysInRect', () => {
  const l = layer({ x: { keys: [key('a', 0, 0), key('b', 30, 50), key('c', 60, 100)] } });
  const pts = keyPoints(l, 'x');
  it('returns the points inside, from any two corners', () => {
    const b = toView(VIEW, 30 * FRAME, 50);
    const box = { a: { x: b.x - 5, y: b.y - 5 }, b: { x: b.x + 5, y: b.y + 5 } };
    expect(keysInRect(VIEW, pts, box.a, box.b)).toEqual(['b']);
    expect(keysInRect(VIEW, pts, box.b, box.a)).toEqual(['b']);
  });
  it('includes the edges, and returns none for an empty area', () => {
    const c = toView(VIEW, 60 * FRAME, 100);
    expect(keysInRect(VIEW, pts, c, c)).toEqual(['c']);
    expect(keysInRect(VIEW, pts, { x: 590, y: 190 }, { x: 599, y: 199 })).toEqual([]);
    expect(keysInRect(VIEW, pts, { x: 0, y: 0 }, { x: 600, y: 200 })).toEqual(['a', 'b', 'c']);
  });
});
