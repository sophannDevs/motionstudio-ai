// How the value graph shows a property (ANIM-11, DEV-188; P12_DEV188_UI_PROPOSAL §3): the label, unit and factor the
// Inspector uses (`Inspector.tsx`), "nice" grid steps, and the text of a value. Stored values never change.
import type { LayerProp } from '../../../shared/evaluator';

export interface PropDisplay {
  label: string;
  unit: string;
  /** Shown value = stored value × factor (scale, opacity, anchor and camera zoom are shown as %). */
  factor: number;
}

/** The same labels, units and factors as the Inspector's fields. */
export const PROP_DISPLAY: Record<LayerProp, PropDisplay> = {
  x: { label: 'X', unit: 'px', factor: 1 },
  y: { label: 'Y', unit: 'px', factor: 1 },
  scaleX: { label: 'Width', unit: '%', factor: 100 },
  scaleY: { label: 'Height', unit: '%', factor: 100 },
  rotation: { label: 'Rotation', unit: '°', factor: 1 },
  opacity: { label: 'Opacity', unit: '%', factor: 100 },
  anchorX: { label: 'Anchor X', unit: '%', factor: 100 },
  anchorY: { label: 'Anchor Y', unit: '%', factor: 100 },
  zoom: { label: 'Zoom', unit: '%', factor: 100 },
};

const round = (n: number, places: number): number => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** A number without trailing zeros, at most three decimals. */
export const trim3 = (n: number): string => String(round(n, 3));

/** A stored value as the number shown in a field (no unit). */
export const shownNumber = (prop: LayerProp, v: number): number => round(v * PROP_DISPLAY[prop].factor, 3);

/** A stored value with its unit: "120 px", "50 %". */
export const formatValue = (prop: LayerProp, v: number): string => {
  const d = PROP_DISPLAY[prop];
  return `${trim3(v * d.factor)} ${d.unit}`;
};

/** A typed number (in the shown unit) back to the stored value, or null when it is not a number. */
export function parseShown(prop: LayerProp, text: string): number | null {
  const t = text.trim().replace(/\s*(px|%|°)$/, '');
  if (t === '' || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n / PROP_DISPLAY[prop].factor : null;
}

/** One keyboard step in stored units: 1 of the shown unit, or 10 with Shift. */
export const stepFor = (prop: LayerProp, shift: boolean): number => (shift ? 10 : 1) / PROP_DISPLAY[prop].factor;

/**
 * Grid values inside [lo, hi] at a "nice" step (1, 2 or 5 times a power of ten) with about `target` lines. Never more
 * than 100, whatever the range; empty for a range that is not usable.
 */
export function niceTicks(lo: number, hi: number, target: number): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo || target < 1) return [];
  const raw = (hi - lo) / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi && out.length < 100; v += step) out.push(round(v, 9));
  return out;
}

/**
 * A value as the graph writes it: rounded to two decimals of the shown unit (0.01 px, 0.01 %), then back to a stored
 * value. A percentage property keeps 0.01 % and not the 0.1 % that three decimals of the stored ratio would give.
 */
export function roundShown(prop: LayerProp, v: number): number {
  const f = PROP_DISPLAY[prop].factor;
  return round(round(v * f, 2) / f, 6);
}
