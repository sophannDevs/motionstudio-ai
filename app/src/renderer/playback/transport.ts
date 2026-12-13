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
  /**
   * The clock for playing from a tick at a rate. The audio engine returns its output clock after scheduling the
   * sound from that tick (AUDIO_ENGINE §4; DEC-022), or nothing to use the default clock. Called on play, on a
   * rate change and when a loop wraps.
   */
  clockFor?(fromTick: number, rate: number): Clock | undefined;
  /** Called whenever playback stops, so the sound stops with it. */
  halted?(): void;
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
  let c: Clock = clock;
  /** Restarts the timing at a tick: a new clock (and sound) from there. */
  const restart = (tick: number, rate: number) => {
    c = target.clockFor?.(tick, rate) ?? clock;
    t0 = c.now();
    tick0 = tick;
    lastRate = rate;
  };

  const step = () => {
    handle = null;
    const rate = target.rate();
    // A shuttle change restarts the timing from where the playhead is now.
    if (rate !== lastRate) restart(target.playhead(), rate);
    const { start, end } = target.bounds();
    const raw = tick0 + (c.now() - t0) * rate * TIMEBASE;
    const fps = target.fps;
    const lastFrame = frameToTick(Math.max(0, Math.ceil(((end - start) * fps) / TIMEBASE) - 1), fps) + start;
    let tick = frameToTick(tickToFrame(Math.max(0, raw), fps), fps);
    if (rate > 0 && tick > lastFrame) {
      if (!target.loop()) {
        target.setPlayhead(lastFrame);
        target.halted?.();
        target.stopped();
        return;
      }
      tick = start;
      restart(start, rate);
    } else if (rate < 0 && raw < start) {
      if (!target.loop()) {
        target.setPlayhead(start);
        target.halted?.();
        target.stopped();
        return;
      }
      tick = lastFrame;
      restart(lastFrame, rate);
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
      restart(target.playhead(), target.rate());
      handle = schedule(step);
    },
    stop() {
      if (handle !== null) cancel(handle);
      handle = null;
      target.halted?.();
    },
    get running() {
      return handle !== null;
    },
  };
}
