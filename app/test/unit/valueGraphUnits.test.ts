// How the value graph shows a property (DEV-188). The labels, units and factors must be the Inspector's own.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PROP_DISPLAY, formatValue, niceTicks, parseShown, shownNumber, stepFor, trim3 } from '../../src/renderer/features/editor/valueGraphUnits';
import type { LayerProp } from '../../src/shared/evaluator';

describe('units', () => {
  it('match the Inspector’s fields: label, unit and factor of every property', () => {
    const inspector = readFileSync('src/renderer/features/editor/Inspector.tsx', 'utf8');
    for (const [prop, d] of Object.entries(PROP_DISPLAY)) {
      const re = new RegExp(`\\{ prop: '${prop}', label: '([^']+)', unit: '([^']+)', factor: (\\d+)`, 'g');
      const found = [...inspector.matchAll(re)];
      expect(found.length, prop).toBeGreaterThan(0);
      for (const m of found) {
        // The Inspector labels x and y of a camera "X" and "Y" too; scale shows as Width and Height.
        expect(m[2]).toBe(d.unit);
        expect(Number(m[3])).toBe(d.factor);
        expect(m[1]).toBe(d.label);
      }
    }
  });

  it('shows scale, opacity, anchor and zoom as percentages, rotation in degrees, x and y in pixels', () => {
    expect(formatValue('opacity', 0.5)).toBe('50 %');
    expect(formatValue('scaleX', 1.234)).toBe('123.4 %');
    expect(formatValue('rotation', -12.5)).toBe('-12.5 °');
    expect(formatValue('x', 120)).toBe('120 px');
    expect(formatValue('zoom', 2)).toBe('200 %');
    expect(shownNumber('opacity', 0.3333)).toBe(33.33);
    expect(trim3(1.23456)).toBe('1.235');
    expect(trim3(2)).toBe('2');
  });

  it('turns typed text back into stored values, and rejects what is not a number', () => {
    expect(parseShown('opacity', '25')).toBe(0.25);
    expect(parseShown('opacity', ' 25 % ')).toBe(0.25);
    expect(parseShown('x', '-12.5')).toBe(-12.5);
    expect(parseShown('x', '12px')).toBe(12);
    expect(parseShown('rotation', '90°')).toBe(90);
    expect(parseShown('x', '.5')).toBe(0.5);
    for (const bad of ['', 'abc', '1e5', '--1', '1.2.3', 'Infinity', 'NaN', '12 34']) expect(parseShown('x', bad), bad).toBeNull();
  });

  it('steps by 1 of the shown unit, and 10 with Shift', () => {
    expect(stepFor('x', false)).toBe(1);
    expect(stepFor('x', true)).toBe(10);
    expect(stepFor('opacity', false)).toBe(0.01);
    expect(stepFor('opacity', true)).toBe(0.1);
    for (const p of Object.keys(PROP_DISPLAY) as LayerProp[]) expect(stepFor(p, false) * PROP_DISPLAY[p].factor).toBeCloseTo(1, 12);
  });
});

describe('niceTicks', () => {
  it('uses 1, 2 or 5 times a power of ten, inside the range', () => {
    expect(niceTicks(0, 100, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(-3, 7, 5)).toEqual([-2, 0, 2, 4, 6]);
    expect(niceTicks(0.9, 1.1, 4)).toEqual([0.9, 0.95, 1, 1.05, 1.1]);
    for (const t of niceTicks(13, 487, 6)) expect(t >= 13 && t <= 487).toBe(true);
  });

  it('gives nothing for a range that cannot be drawn, and never more than 100 lines', () => {
    expect(niceTicks(5, 5, 5)).toEqual([]);
    expect(niceTicks(9, 1, 5)).toEqual([]);
    expect(niceTicks(NaN, 1, 5)).toEqual([]);
    expect(niceTicks(0, Infinity, 5)).toEqual([]);
    expect(niceTicks(0, 10, 0)).toEqual([]);
    expect(niceTicks(0, 1e6, 100000).length).toBeLessThanOrEqual(100);
  });
});
