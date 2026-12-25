// @vitest-environment jsdom
// The editor's own work for one played frame, by length of the story (DEV-270, KI-56; the target is in P16D_PLAN §11).
// Opt-in, measured and recorded, no threshold. React must run as in the built app, so NODE_ENV=production is needed:
//   NODE_ENV=production node node_modules/vitest/vitest.mjs run --project bench test/dom/bench/editorPlayback.bench.tsx --disableConsoleIntercept
// MS_BENCH_BEFORE=1 as well turns React's memo off, which is how the editor worked before DEV-270 (nothing else in the
// app uses memo). jsdom has no layout, paint, sound or graphics card: this is React and the panels' code only.
import { expect, it, vi } from 'vitest';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';

const env = (globalThis as { process?: { env: Record<string, string | undefined>; version?: string; platform?: string; arch?: string } }).process!;
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  const before = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env['MS_BENCH_BEFORE'] === '1';
  return before ? { ...react, memo: (c: unknown) => c } : react;
});

import { EditorScreen } from '../../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../../src/renderer/state/projectStore';
import { TIMEBASE, validateProject, type OpenedProject } from '../../../src/shared/schema';
import { sizeOf, story } from '../../bench/storyFixture';
import { fakeApi } from '../fakeApi';

const MINUTES = [0.5, 1, 3, 5, 10];
const WARMUP = 5;
const FRAMES = 40;

it('measures the editor for one played frame and prints the table', async () => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  setStageFactory(async () => ({ init: async () => undefined, render: () => undefined, resize: () => undefined, onTexture: () => () => undefined, onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: () => undefined, dispose: () => undefined }));
  console.log(`machine: ${env.platform} ${env.arch}, Node ${env.version}, jsdom; React in ${env.env['NODE_ENV'] === 'production' ? 'production' : 'DEVELOPMENT (not comparable)'} mode; ${env.env['MS_BENCH_BEFORE'] === '1' ? 'BEFORE: panels redrawn on every frame' : 'as built'}`);
  for (const minutes of MINUTES) {
    const document_ = story(minutes);
    const valid = validateProject(document_);
    expect(valid.ok ? [] : valid.problems).toEqual([]);
    useProjectStore.getState().load({ projectId: 'story', displayName: 'Story', session: 'abcdefghijklmnop', document: document_, revision: 0, availability: {} } as OpenedProject);
    useEditorStore.getState().reset('story');
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    flushSync(() => root.render(<MemoryRouter><EditorScreen /></MemoryRouter>));
    await new Promise((r) => setTimeout(r, 50));
    const samples: number[] = [];
    for (let n = 1; n <= WARMUP + FRAMES; n++) {
      const t0 = performance.now();
      flushSync(() => useEditorStore.getState().setPlayhead(n * (TIMEBASE / 30)));
      if (n > WARMUP) samples.push(performance.now() - t0);
      await new Promise((r) => setTimeout(r, 0));
    }
    samples.sort((a, b) => a - b);
    const at = (q: number) => samples[Math.ceil(q * samples.length) - 1]!.toFixed(1).padStart(6);
    const s = sizeOf(document_);
    console.log(`${String(minutes).padStart(4)} min  ${String(host.querySelectorAll('*').length).padStart(6)} elements  ${String(s.layers).padStart(4)} layers  ${String(s.sounds).padStart(4)} sounds  ${String(s.keys).padStart(5)} keys   median ${at(0.5)}  p95 ${at(0.95)}  max ${at(1)}  (ms, ${FRAMES} frames)`);
    flushSync(() => root.unmount());
    host.remove();
  }
}, 110_000);
