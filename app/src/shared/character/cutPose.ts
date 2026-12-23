// "Arms up" and "Arms out" in the cut-out tool's Try a pose step (CHAR-11, DEV-211): how far to turn an arm so that it
// points there. The arms are found by their names; the direction comes from where the arm's pixels are.
import type { Point } from './cutPixels';

/** A whole arm or an upper arm. A forearm follows the arm it hangs from. */
export const isArmName = (name: string): boolean => /\barm\b/i.test(name) && !/\b(fore|lower)/i.test(name);

/** Degrees to turn, from -180 to 180. `joint` and `centre` are where the arm turns and its middle, `bodyX` the body's middle. */
export function armTurn(to: 'up' | 'out', joint: Point, centre: Point, bodyX: number): number {
  const right = (joint.x !== bodyX ? joint.x : centre.x) >= bodyX;
  // Up leans a little outward, clear of the head [A].
  const want = to === 'up' ? (right ? -75 : -105) : right ? 0 : 180;
  const now = (Math.atan2(centre.y - joint.y, centre.x - joint.x) * 180) / Math.PI;
  const turn = (((want - now) % 360) + 540) % 360 - 180;
  return Math.round(turn);
}
