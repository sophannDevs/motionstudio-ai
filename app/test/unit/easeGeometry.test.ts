// The ease graph's geometry (DEV-183, ANIM-08). The drawn curve is an SVG cubic through the plot's four points;
// it must be the same curve the evaluator uses, so the path is read back and compared with easeFraction.
import { describe, expect, it } from 'vitest';
import { easeFraction, NAMED_BEZIERS, type Ease } from '../../src/shared/evaluator';
import { GRAPH, Y_RANGE, bezierOf, curvePath, fromPlot, handleText, moveHandle, plotPoint, readoutOf, stepPath } from '../../src/renderer/features/editor/easeGeometry';

/** The four points of "M x y C x y, x y, x y", in view units. */
function pathPoints(d: string): { x: number; y: number }[] {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  expect(n).toHaveLength(8);
  return [0, 2, 4, 6].map((i) => ({ x: n[i]!, y: n[i + 1]! }));
}

describe('geometry (DEV-183)', () => {
  it('maps the plot with a 10 px inset: x 0 to 1 across the width, y 1.5 to -0.5 down the 130 px plot', () => {
    expect(plotPoint(0, 1.5)).toEqual({ x: GRAPH.inset, y: GRAPH.inset });
    expect(plotPoint(1, Y_RANGE.min)).toEqual({ x: GRAPH.width - GRAPH.inset, y: GRAPH.height - GRAPH.inset });
    // y 0 and 1 sit a quarter and three quarters of the way down from the top: 130 px plot, 65 px per unit.
    expect(plotPoint(0, 1).y).toBe(GRAPH.inset + 32.5);
    expect(plotPoint(0, 0).y).toBe(GRAPH.inset + 97.5);
  });

  it('reads a pointer position back as a point, limited to x 0 to 1 and y -0.5 to 1.5', () => {
    const p = plotPoint(0.42, 0.25);
    const back = fromPlot(p.x, p.y);
    expect(back.x).toBeCloseTo(0.42, 3);
    expect(back.y).toBeCloseTo(0.25, 3);
    expect(fromPlot(-500, -500)).toEqual({ x: 0, y: 1.5 });
    expect(fromPlot(5000, 5000)).toEqual({ x: 1, y: -0.5 });
    expect(Number.isFinite(fromPlot(Number.NaN, Number.NaN).x)).toBe(true);
  });

  it('rounds a dragged point to three decimals', () => {
    const p = plotPoint(0.123456, 0.987654);
    const back = fromPlot(p.x + 0.0001, p.y);
    expect(back.x).toBe(Math.round(back.x * 1000) / 1000);
    expect(back.y).toBe(Math.round(back.y * 1000) / 1000);
  });
});

describe('the drawn curve is the evaluator curve (ANIM-08 AC4)', () => {
  const customs: Ease[] = [
    { bezier: [0.1, 0.9, 0.9, 0.1] },
    { bezier: [0.3, 1.5, 0.7, -0.5] }, // overshoot at both ends of the allowed range
    { bezier: [0, 0, 1, 1] },
    { bezier: [0.25, -0.5, 0.75, 1.5] },
  ];
  const eases: Ease[] = ['linear', 'in', 'out', 'inOut', ...customs];
  // The extreme corner curve: x(s) has a vertical tangent in the middle, so the evaluator's stop rule (x within 1e-7) leaves y far off.
  const steep: Ease = { bezier: [1, 0, 0, 1] };

  const agree = (ease: Ease, tolerance: number) => {
    const bz = bezierOf(ease)!;
    expect(bz).not.toBeNull();
    const [p0, p1, p2, p3] = pathPoints(curvePath(bz)).map((p) => fromPlotUnrounded(p.x, p.y));
    // The end points are the fixed (0, 0) and (1, 1); the middle two are the control points.
    expect(p0).toEqual({ x: 0, y: 0 });
    expect(p3).toEqual({ x: 1, y: 1 });
    for (let i = 0; i <= 99; i++) {
      const s = i / 99;
      const r = 1 - s;
      const x = 3 * r * r * s * p1!.x + 3 * r * s * s * p2!.x + s * s * s;
      const y = 3 * r * r * s * p1!.y + 3 * r * s * s * p2!.y + s * s * s;
      expect(Math.abs(easeFraction(ease, x) - y)).toBeLessThan(tolerance);
    }
  };

  it.each(eases.map((e) => [JSON.stringify(e), e] as const))('%s: 100 sampled points agree to 1e-6', (_name, ease) => agree(ease, 1e-6));

  it('RESTATED CRITERION: for curves whose x(s) is nearly flat somewhere the evaluator differs from the exact curve by more than 1e-6 (worst measured 3.8e-4)', () => {
    // Bisection in solveBezier (ease.ts) stops with x within 1e-7 while y is still far off where x(s) is nearly flat.
    // Measured at the same 100 points: (1, 0, 0, 1) 2.5e-4; (1, 0, 0, 1.5) 3.2e-4; (1, -0.5, 0, 1.5) 3.8e-4. In 20,000
    // random three-decimal curves from the allowed range (QA review), 3 % exceeded 1e-6, the worst (0.972, 0.223, 1, -0.288)
    // at 1.2e-4, so the region is wider than x1 near 1 with x2 near 0. At 65 px per y unit that is under 0.03 px on this graph, and
    // about 0.25 px per 1000 px of a long move. The drawing is exact. The owner restated the criterion on 2026-12-20 and
    // kept the evaluator as it is (it would change exported frames). The bound below only stops the error growing.
    agree(steep, 5e-4);
  });

  it('names the same four numbers for the named eases as the evaluator', () => {
    expect(bezierOf('in')).toEqual([...NAMED_BEZIERS.in]);
    expect(bezierOf('out')).toEqual([...NAMED_BEZIERS.out]);
    expect(bezierOf('inOut')).toEqual([...NAMED_BEZIERS.inOut]);
    expect(bezierOf('linear')).toEqual([0, 0, 1, 1]);
    expect(bezierOf({ bezier: [0.1, 0.2, 0.3, 0.4] })).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(bezierOf('hold')).toBeNull();
  });

  it('draws hold as a step: flat from (0, 0), then up at x = 1', () => {
    const [a, b, c] = stepPath.match(/-?\d+(\.\d+)?/g)!.map(Number).reduce<number[][]>((acc, n, i) => (i % 2 ? (acc.at(-1)!.push(n), acc) : [...acc, [n]]), []);
    expect(a).toEqual([GRAPH.inset, plotPoint(0, 0).y]);
    expect(b).toEqual([GRAPH.width - GRAPH.inset, plotPoint(0, 0).y]);
    expect(c).toEqual([GRAPH.width - GRAPH.inset, plotPoint(1, 1).y]);
  });
});

/** The path holds view units; the inverse map without clamping or rounding, for the comparison above. */
function fromPlotUnrounded(vx: number, vy: number): { x: number; y: number } {
  const w = GRAPH.width - 2 * GRAPH.inset;
  const h = GRAPH.height - 2 * GRAPH.inset;
  return { x: (vx - GRAPH.inset) / w, y: Y_RANGE.max - ((vy - GRAPH.inset) / h) * (Y_RANGE.max - Y_RANGE.min) };
}

describe('moving a handle', () => {
  it('moves one handle and keeps the other', () => {
    expect(moveHandle([0.42, 0, 0.58, 1], 0, 0.01, 0.1)).toEqual([0.43, 0.1, 0.58, 1]);
    expect(moveHandle([0.42, 0, 0.58, 1], 1, -0.1, -0.01)).toEqual([0.42, 0, 0.48, 0.99]);
  });

  it('limits x to 0 to 1 and y to -0.5 to 1.5, and gives no floating-point noise', () => {
    expect(moveHandle([0.99, 1.49, 0.5, 0.5], 0, 0.05, 0.05)).toEqual([1, 1.5, 0.5, 0.5]);
    expect(moveHandle([0.01, -0.49, 0.5, 0.5], 0, -0.1, -0.1)).toEqual([0, -0.5, 0.5, 0.5]);
    // 0.1 + 0.2 style sums stay clean.
    expect(moveHandle([0.1, 0.2, 0.5, 0.5], 0, 0.2, 0.1)[0]).toBe(0.3);
    expect(moveHandle([0.1, 0.2, 0.5, 0.5], 0, 0.2, 0.1)[1]).toBe(0.3);
  });
});

describe('readout and value text', () => {
  it('writes cubic-bezier(x1, y1, x2, y2) with short numbers, or hold (step)', () => {
    expect(readoutOf('inOut')).toBe('cubic-bezier(0.42, 0, 0.58, 1)');
    expect(readoutOf('linear')).toBe('cubic-bezier(0, 0, 1, 1)');
    expect(readoutOf({ bezier: [0.1, -0.25, 0.9, 1.5] })).toBe('cubic-bezier(0.1, -0.25, 0.9, 1.5)');
    expect(readoutOf('hold')).toBe('hold (step)');
  });

  it('gives each handle a value text with both numbers', () => {
    expect(handleText(0.42, 0)).toBe('x 0.42, y 0');
    expect(handleText(0.5, -0.25)).toBe('x 0.5, y -0.25');
  });
});
