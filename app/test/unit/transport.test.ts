// Playback transport (DEV-047, TIME-03): frame-exact playhead from a clock, loop over a range, stop at the
// end, shuttle speeds. A fake clock and a manual frame scheduler make it deterministic.
import { describe, expect, it } from 'vitest';
import { TIMEBASE } from '../../src/shared/schema';
import { createTransport, type TransportTarget } from '../../src/renderer/playback/transport';

const FPS = 30;
const FRAME = TIMEBASE / FPS;

function rig(opts: { start?: number; end?: number; loop?: boolean; rate?: number; playhead?: number } = {}) {
  let now = 0;
  let queued: (() => void) | null = null;
  const state = { playhead: opts.playhead ?? 0, rate: opts.rate ?? 1, loop: opts.loop ?? false, stopped: 0, seen: [] as number[] };
  const target: TransportTarget = {
    fps: FPS,
    bounds: () => ({ start: opts.start ?? 0, end: opts.end ?? TIMEBASE * 2 }),
    loop: () => state.loop,
    rate: () => state.rate,
    playhead: () => state.playhead,
    setPlayhead: (t) => {
      state.playhead = t;
      state.seen.push(t);
    },
    stopped: () => void state.stopped++,
  };
  const t = createTransport(target, { now: () => now }, (cb) => ((queued = cb), 1), () => (queued = null));
  const advance = (seconds: number) => {
    now += seconds;
    const cb = queued;
    queued = null;
    cb?.();
  };
  return { t, state, advance };
}

describe('transport (TIME-03)', () => {
  it('moves the playhead by elapsed time, always onto frame starts', () => {
    const { t, state, advance } = rig();
    t.play();
    advance(0.5);
    expect(state.playhead).toBe(FRAME * 15);
    advance(0.0101); // not a whole frame more: stays on frame 15
    expect(state.playhead).toBe(FRAME * 15);
    advance(0.03);
    expect(state.playhead).toBe(FRAME * 16);
    expect(state.seen.every((x) => Number.isInteger(x / FRAME + 1e-9) || Math.abs(x / FRAME - Math.round(x / FRAME)) < 1e-6)).toBe(true);
  });

  it('stops on the last frame at the end without loop', () => {
    const { t, state, advance } = rig();
    t.play();
    advance(5);
    expect(state.playhead).toBe(TIMEBASE * 2 - FRAME);
    expect(state.stopped).toBe(1);
    expect(t.running).toBe(false);
  });

  it('loops inside the range', () => {
    const { t, state, advance } = rig({ start: TIMEBASE, end: TIMEBASE * 2, loop: true, playhead: TIMEBASE * 0.5 });
    t.play();
    expect(state.playhead).toBe(TIMEBASE); // outside the range: starts at its in point
    advance(0.9);
    expect(state.playhead).toBe(TIMEBASE + FRAME * 27);
    advance(0.2); // past the out point: wraps to the in point
    expect(state.playhead).toBe(TIMEBASE);
    expect(t.running).toBe(true);
    t.stop();
    expect(t.running).toBe(false);
  });

  it('shuttles backwards and faster (DD-08)', () => {
    const { t, state, advance } = rig({ rate: -2, playhead: TIMEBASE });
    t.play();
    advance(0.25);
    expect(state.playhead).toBe(TIMEBASE - FRAME * 15);
    state.rate = 4;
    advance(0); // a rate change restarts the timing from the current playhead
    advance(0.1);
    expect(state.playhead).toBe(TIMEBASE - FRAME * 15 + FRAME * 12);
  });
});
