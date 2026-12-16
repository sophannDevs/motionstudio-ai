// Safe areas (CAM-02 AC2, REQ-11 AC2 guides part): one definition for the editor's camera view and Preview, so
// the two cannot draw them differently (DEV-161).

/** Safe areas as a share of the frame: action 93 % and title 90 % are common broadcast values, an assumption [A]. */
export const SAFE_AREAS = [0.93, 0.9] as const;

/** A safe area of a W×H frame, centred, in frame units: top-left, top-right, bottom-right, bottom-left. */
export function safeAreaCorners(k: number, W: number, H: number): { x: number; y: number }[] {
  const mx = (W * (1 - k)) / 2;
  const my = (H * (1 - k)) / 2;
  return [
    { x: mx, y: my },
    { x: W - mx, y: my },
    { x: W - mx, y: H - my },
    { x: mx, y: H - my },
  ];
}
