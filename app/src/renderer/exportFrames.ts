// The export's frame loop (EXPORT_ENGINE §3): each frame is drawn, read back and handed to main, with at most
// IN_FLIGHT frames waiting for main's acknowledgement (back-pressure, DEC-035).
//
// A graphics restart (a lost WebGL context) ends the export with an error (KI-57). The frames read after it are blank,
// and once the context is back the pictures load again and show as placeholders, so going on would save a damaged video.
import type { FramePortMessage } from '../shared/schema';
import type { StageRenderer } from './stage/StageRenderer';

/** Frames sent and not yet acknowledged [A]; TE-11 sets the final value. */
export const IN_FLIGHT = 3;

export const GRAPHICS_RESTARTED = 'the computer’s graphics restarted during the export. No new video was saved. Try again.';

/** Watches the stage from now on; the returned check throws once the graphics have restarted, also after they came back. */
export function watchGraphics(stage: Pick<StageRenderer, 'onContextLost'>): () => void {
  let lost = false;
  stage.onContextLost(() => (lost = true));
  return () => {
    if (lost) throw new Error(GRAPHICS_RESTARTED);
  };
}

export interface FrameLoop {
  frames: number;
  /** Draws frame n on the stage. */
  draw: (n: number) => void;
  /** The frame just drawn, or null when the graphics are gone. */
  read: () => { width: number; height: number; pixels: Uint8Array } | null;
  checkGraphics: () => void;
  send: (m: FramePortMessage) => void;
  /** Resolves with the next acknowledgement; rejects when main stops the export. */
  acknowledged: () => Promise<unknown>;
}

export async function sendFrames(o: FrameLoop): Promise<void> {
  let waiting = 0;
  for (let n = 0; n < o.frames; n++) {
    o.checkGraphics();
    o.draw(n);
    const px = o.read();
    if (!px) throw new Error(GRAPHICS_RESTARTED);
    o.send({ type: 'frame', n, width: px.width, height: px.height, pixels: px.pixels.buffer as ArrayBuffer });
    waiting += 1;
    while (waiting >= IN_FLIGHT) {
      await o.acknowledged();
      waiting -= 1;
    }
  }
  while (waiting > 0) {
    await o.acknowledged();
    waiting -= 1;
  }
  // The loss is reported a moment after it happens, so the last frames count only after their acknowledgements.
  o.checkGraphics();
  o.send({ type: 'done' });
}
