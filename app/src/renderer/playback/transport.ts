// Playback transport (TIME-03, DEV-047). The clock is an interface: in M3 it is the system timer; the audio
// output clock (DEC-022) replaces it when audio arrives in M4 (owner decision, M3 plan). Each animation frame
// the transport reads the clock, computes the tick and snaps it to a frame start, so a frame is always
// evaluated from the document alone (ANIM-03 AC3), whatever was shown before.
import { TIMEBASE } from '../../shared/schema';
import { frameToTick, tickToFrame } from '../../shared/time';

export interface Clock {
  /** Seconds, increasing; only differences are used. */
  now(): number;
}

export const timerClock: Clock = { now: () => performance.now() / 1000 };

export interface TransportTarget {
  fps: number;
  /** Ticks: playback runs in [start, end) and wraps there when looping. */
  bounds(): { start: number; end: number };
  loop(): boolean;
  rate(): number;
  playhead(): number;
  setPlayhead(tick: number): void;
  /** Called when playback stops by itself at an end. */
  stopped(): void;
}

export interface Transport {
  play(): void;
  stop(): void;
  readonly running: boolean;
}

type Frame = (cb: () => void) => number;
/** The window's frame callbacks (typed here, so the unit tests compile without the DOM library). */
interface AnimationFrames {
  requestAnimationFrame(cb: () => void): number;
  cancelAnimationFrame(id: number): void;
}

/**
 * Starts from the current playhead. `schedule` and `cancel` default to requestAnimationFrame; tests pass
 * their own, with a fake clock.
 */
export function createTransport(
  target: TransportTarget,
  clock: Clock = timerClock,
  schedule: Frame = (cb) => (globalThis as unknown as AnimationFrames).requestAnimationFrame(cb),
  cancel: (id: number) => void = (id) => (globalThis as unknown as AnimationFrames).cancelAnimationFrame(id),
): Transport {
  let handle: number | null = null;
  let t0 = 0;
  let tick0 = 0;
  let lastRate = 1;

  const step = () => {
    handle = null;
    const rate = target.rate();
    // A shuttle change restarts the timing from where the playhead is now.
    if (rate !== lastRate) {
      t0 = clock.now();
      tick0 = target.playhead();
      lastRate = rate;
    }
    const { start, end } = target.bounds();
    const raw = tick0 + (clock.now() - t0) * rate * TIMEBASE;
    const fps = target.fps;
    const lastFrame = frameToTick(Math.max(0, Math.ceil(((end - start) * fps) / TIMEBASE) - 1), fps) + start;
    let tick = frameToTick(tickToFrame(Math.max(0, raw), fps), fps);
    if (rate > 0 && tick > lastFrame) {
      if (!target.loop()) {
        target.setPlayhead(lastFrame);
        target.stopped();
        return;
      }
      tick = start;
      t0 = clock.now();
      tick0 = start;
    } else if (rate < 0 && raw < start) {
      if (!target.loop()) {
        target.setPlayhead(start);
        target.stopped();
        return;
      }
      tick = lastFrame;
      t0 = clock.now();
      tick0 = lastFrame;
    }
    if (tick !== target.playhead()) target.setPlayhead(tick);
    handle = schedule(step);
  };

  return {
    play() {
      if (handle !== null) return;
      const { start, end } = target.bounds();
      let from = target.playhead();
      // Play from the start of the range when the playhead is outside it, or at its end.
      const lastFrame = end - TIMEBASE / target.fps;
      if (from < start || from > lastFrame) from = target.rate() < 0 ? Math.max(start, Math.round(lastFrame)) : start;
      target.setPlayhead(frameToTick(tickToFrame(from, target.fps), target.fps));
      t0 = clock.now();
      tick0 = target.playhead();
      lastRate = target.rate();
      handle = schedule(step);
    },
    stop() {
      if (handle !== null) cancel(handle);
      handle = null;
    },
    get running() {
      return handle !== null;
    },
  };
}
