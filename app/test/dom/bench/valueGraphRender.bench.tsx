// @vitest-environment jsdom
// It lives under test/dom so that the web type check covers it, but its name is not *.test.tsx, so the default run skips it.
// Value-graph redraw cost in the DOM test environment (DEV-188, ANIM-11 criterion 10, reworded: measured and recorded,
// no threshold). Opt-in: `vitest run --project bench`. It times React rendering the graph of a 100-key property into
// jsdom after a wheel pan or zoom, and the mount. It is NOT a measure of a browser's layout or paint, or of a real GPU:
// jsdom has no layout. Same method as the evaluator harness (DEV-180): 3 warm-up passes, then 10 timed passes.
import { describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ValueGraph } from '../../../src/renderer/features/editor/ValueGraph';
import { useEditorStore } from '../../../src/renderer/features/editor/editorStore';
import { useProjectStore } from '../../../src/renderer/state/projectStore';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type ProjectDocument } from '../../../src/shared/schema';

const WARMUP = 3;
const RUNS = 10;
const KEYS = 100;
const PER_PASS = 50;

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function build(props: readonly string[] = ['x']): ProjectDocument {
  const rand = rng(20261220);
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'Bench', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-20T09:00:00.000Z', appVersion: '0.1.0' });
  doc.entities.assets.ob = { id: 'ob', kind: 'image', name: 'ob.png', storage: 'copied', path: 'assets/images/ob.png', sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width: 100, height: 100, hasAlpha: false }, origin: { kind: 'import' }, importedAt: '2026-12-20T09:00:00.000Z' };
  const anim: Record<string, { keys: { id: string; t: number; value: number; ease: 'linear' | 'inOut' | 'hold' | { bezier: [number, number, number, number] } }[] }> = {};
  for (const prop of props) {
    const keys = [];
    for (let i = 0; i < KEYS; i++) {
      const pick = rand();
      const ease: 'linear' | 'inOut' | 'hold' | { bezier: [number, number, number, number] } = pick < 0.25 ? 'linear' : pick < 0.4 ? 'inOut' : pick < 0.5 ? 'hold' : { bezier: [0.1 + rand() * 0.8, -0.3 + rand() * 1.6, 0.1 + rand() * 0.8, -0.3 + rand() * 1.6] as [number, number, number, number] };
      keys.push({ id: `${prop}${i}`, t: Math.round((i / (KEYS - 1)) * 60 * TIMEBASE), value: rand() * 1000, ease });
    }
    anim[prop] = { keys };
  }
  doc.entities.layers.L = { id: 'L', name: 'L', kind: 'object', assetId: 'ob', visible: true, locked: false, base: {}, anim, blendMode: 'normal' };
  doc.order.visualRoot.push('L');
  return doc;
}

const stats = (samples: readonly number[]) => {
  const s = [...samples].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]!;
  return { median: at(0.5), p95: at(0.95), min: s[0]!, max: s[s.length - 1]!, spread: s[s.length - 1]! - s[0]! };
};
const ms = (n: number): string => n.toFixed(4);

function measure(label: string, unit: string, perPass: number, pass: () => void) {
  for (let i = 0; i < WARMUP; i++) pass();
  const per: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = performance.now();
    pass();
    per.push((performance.now() - t0) / perPass);
  }
  const r = stats(per);
  console.log(`${label.padEnd(46)} ${unit.padEnd(9)} median ${ms(r.median)}  p95 ${ms(r.p95)}  min ${ms(r.min)}  max ${ms(r.max)}  spread ${ms(r.spread)}  (ms, ${RUNS} runs after ${WARMUP} warm-up)`);
  return r;
}

describe('value-graph redraw measurement in jsdom (DEV-188)', () => {
  it('measures the mount and a pan or zoom of a 100-key property and prints the table', () => {
    const doc = build();
    useProjectStore.getState().unload();
    const proc = (globalThis as { process?: { version?: string; platform?: string; arch?: string } }).process;
    console.log(`machine: ${proc?.platform ?? '?'} ${proc?.arch ?? '?'}, Node ${proc?.version ?? '?'}, jsdom (no layout, no paint); the CPU is the one named by the other benches`);
    console.log(`fixture: one layer, one x track of ${KEYS} keys over 60 s, plot 600 × 200 (the test environment's default)`);
    let sink = 0;
    const mount = measure('mount the graph (select layer, Curves view)', 'ms/mount', 1, () => {
      useEditorStore.getState().reset(null);
      const r = render(<ValueGraph doc={doc} />);
      act(() => useEditorStore.getState().select(['L']));
      sink += screen.getByTestId('value-curve').getAttribute('d')!.length;
      r.unmount();
      cleanup();
    });
    useEditorStore.getState().reset(null);
    render(<ValueGraph doc={doc} />);
    act(() => useEditorStore.getState().select(['L']));
    const plot = screen.getByTestId('value-graph-plot');
    const pan = measure('pan by the wheel, re-render the whole graph', 'ms/redraw', PER_PASS, () => {
      for (let i = 0; i < PER_PASS; i++) fireEvent.wheel(plot, { deltaX: i % 2 === 0 ? 40 : -40, deltaY: 0 });
      sink += plot.querySelectorAll('button').length;
    });
    const zoom = measure('zoom by Ctrl+wheel, re-render the whole graph', 'ms/redraw', PER_PASS, () => {
      for (let i = 0; i < PER_PASS; i++) fireEvent.wheel(plot, { deltaY: i % 2 === 0 ? -30 : 30, ctrlKey: true });
      sink += plot.querySelectorAll('button').length;
    });
    expect(plot.querySelectorAll('button').length).toBe(KEYS);
    expect(sink).not.toBe(0);
    for (const r of [mount, pan, zoom]) expect(Number.isFinite(r.median) && r.median > 0).toBe(true);
  });

  it('measures eight 100-key properties at once (one active, seven dimmed; DEV-189)', () => {
    const props = ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'opacity', 'anchorX', 'anchorY'];
    const doc = build(props);
    useProjectStore.getState().unload();
    console.log(`fixture: one layer, ${props.length} tracks of ${KEYS} keys over 60 s, one on show and ${props.length - 1} dimmed, plot 600 × 200`);
    let sink = 0;
    useEditorStore.getState().reset(null);
    const mount = measure('mount the graph with 8 properties', 'ms/mount', 1, () => {
      useEditorStore.getState().reset(null);
      const r = render(<ValueGraph doc={doc} />);
      act(() => useEditorStore.getState().select(['L']));
      sink += document.querySelectorAll('[data-testid="dim-curve"]').length;
      r.unmount();
      cleanup();
    });
    useEditorStore.getState().reset(null);
    render(<ValueGraph doc={doc} />);
    act(() => useEditorStore.getState().select(['L']));
    const plot = screen.getByTestId('value-graph-plot');
    expect(document.querySelectorAll('[data-testid="dim-curve"]').length).toBe(props.length - 1);
    const pan = measure('pan by the wheel, 8 properties', 'ms/redraw', PER_PASS, () => {
      for (let i = 0; i < PER_PASS; i++) fireEvent.wheel(plot, { deltaX: i % 2 === 0 ? 40 : -40, deltaY: 0 });
      sink += plot.querySelectorAll('button').length;
    });
    const zoom = measure('zoom by Ctrl+wheel, 8 properties', 'ms/redraw', PER_PASS, () => {
      for (let i = 0; i < PER_PASS; i++) fireEvent.wheel(plot, { deltaY: i % 2 === 0 ? -30 : 30, ctrlKey: true });
      sink += plot.querySelectorAll('button').length;
    });
    expect(sink).not.toBe(0);
    for (const r of [mount, pan, zoom]) expect(Number.isFinite(r.median) && r.median > 0).toBe(true);
  });
});
