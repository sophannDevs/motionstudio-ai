// TE-01 / Experiment E: integer tick time base (DEC-013, proposed).
// 705,600,000 ticks per second divides evenly by every common frame rate and sample rate.
export const TICKS_PER_SECOND = 705_600_000;

export type Rate = { num: number; den: number };
export const rate = (num: number, den = 1): Rate => ({ num, den });

/** Tick at the start of frame n. Returns a non-integer only if the rate does not divide the base. */
export function frameToTick(frame: number, fps: Rate): number {
  return (frame * TICKS_PER_SECOND * fps.den) / fps.num;
}
export function tickToFrame(tick: number, fps: Rate): number {
  return Math.floor((tick * fps.num) / (TICKS_PER_SECOND * fps.den) + 1e-9);
}
/** True when one frame (or one audio sample) is a whole number of ticks. */
export function isExact(r: Rate): boolean {
  return Number.isInteger((TICKS_PER_SECOND * r.den) / r.num);
}
