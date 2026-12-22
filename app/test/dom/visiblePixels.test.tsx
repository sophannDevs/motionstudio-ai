// DEV-210 (CHAR-11 AC5): where an image can be seen. Reading real images is checked in e2e/cutoutFoundations.e2e.test.ts,
// because jsdom has no canvas.
import { describe, expect, it } from 'vitest';
import { FULL_BOX, isVisibleAt, visibleIn } from '../../src/renderer/stage/visiblePixels';

describe('visible pixels (CHAR-11 AC5)', () => {
  /** 10 × 10, visible only in a 3 × 2 block at (6, 1); one pixel at (0, 9) is almost clear. */
  const v = visibleIn(Array.from({ length: 400 }, (_, i) => {
    const x = (i >> 2) % 10;
    const y = Math.floor((i >> 2) / 10);
    return i % 4 !== 3 ? 0 : x >= 6 && x < 9 && y >= 1 && y < 3 ? 255 : x === 0 && y === 9 ? 3 : 0;
  }), 10, 10);

  it('finds the box around what can be seen, and ignores an almost clear pixel', () => {
    expect(v.box).toEqual({ x: 0.6, y: 0.1, width: expect.closeTo(0.3), height: expect.closeTo(0.2) });
    expect(visibleIn(new Uint8Array(16), 2, 2).box).toBeNull();
  });
  it('answers at a point; outside is never visible; unread images count as their box', () => {
    expect(isVisibleAt(v, 0.65, 0.15)).toBe(true);
    expect(isVisibleAt(v, 0.5, 0.15)).toBe(false);
    expect(isVisibleAt(v, 1.01, 0.15)).toBe(false);
    expect(isVisibleAt(v, 1, 1)).toBe(false);
    expect(isVisibleAt(undefined, 0.5, 0.5)).toBe(true);
    expect(isVisibleAt(undefined, -0.1, 0.5)).toBe(false);
    expect(isVisibleAt(undefined, Number.NaN, 0)).toBe(false);
    expect(FULL_BOX).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});
