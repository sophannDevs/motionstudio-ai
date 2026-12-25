// The export's frame loop (DEV-270, KI-57): the frames and their order, at most IN_FLIGHT unacknowledged, and an error
// instead of a damaged video when the computer's graphics restart. The stage is a fake; the real one is in the e2e test.
import { describe, expect, it } from 'vitest';
import { GRAPHICS_RESTARTED, IN_FLIGHT, sendFrames, watchGraphics } from '../../src/renderer/exportFrames';
import { IN_FLIGHT as MAIN_IN_FLIGHT } from '../../src/main/export/job';
import type { FramePortMessage } from '../../src/shared/schema';

/** A stage whose graphics are lost at a frame: `noticed` frames later, or never, the event tells the window. */
function run(frames: number, opts: { lostAt?: number; eventAfterAcks?: number; readable?: boolean } = {}) {
  const sent: FramePortMessage[] = [];
  let tell: () => void = () => undefined;
  let lost = false;
  let acks = 0;
  let maxWaiting = 0;
  const checkGraphics = watchGraphics({
    onContextLost: (h) => {
      tell = h;
      return () => undefined;
    },
  });
  const done = sendFrames({
    frames,
    draw: (n) => {
      if (n === opts.lostAt) lost = true;
    },
    read: () => (lost && !opts.readable ? null : { width: 2, height: 1, pixels: new Uint8Array(8) }),
    checkGraphics,
    send: (m) => {
      sent.push(m);
      maxWaiting = Math.max(maxWaiting, sent.filter((x) => x.type === 'frame').length - acks);
    },
    acknowledged: async () => {
      await Promise.resolve();
      acks++;
      if (lost && opts.eventAfterAcks !== undefined && acks >= opts.eventAfterAcks) tell();
    },
  });
  return { sent, done, waiting: () => maxWaiting, tell: () => tell() };
}
const numbers = (sent: FramePortMessage[]) => sent.map((m) => (m.type === 'frame' ? m.n : m.type));

describe('sendFrames', () => {
  it('sends every frame in order, then done, with at most IN_FLIGHT waiting, as main allows', async () => {
    const r = run(10);
    await r.done;
    expect(numbers(r.sent)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'done']);
    expect(r.waiting()).toBe(IN_FLIGHT);
    expect(IN_FLIGHT).toBe(MAIN_IN_FLIGHT);
  });

  it('works for an export shorter than IN_FLIGHT', async () => {
    const r = run(1);
    await r.done;
    expect(numbers(r.sent)).toEqual([0, 'done']);
  });

  it('stops at the frame that cannot be read, and never says done', async () => {
    const r = run(10, { lostAt: 4 });
    await expect(r.done).rejects.toThrow(GRAPHICS_RESTARTED);
    expect(numbers(r.sent)).toEqual([0, 1, 2, 3]);
  });

  it('stops when the graphics came back before the next check: the reloaded pictures are not trusted', async () => {
    const r = run(10, { lostAt: 4, readable: true, eventAfterAcks: 3 });
    await expect(r.done).rejects.toThrow(GRAPHICS_RESTARTED);
    expect(numbers(r.sent)).not.toContain('done');
    expect(numbers(r.sent)).not.toContain(9);
  });

  it('a loss at the last frame, reported only while main still acknowledges, is not a finished video', async () => {
    const r = run(10, { lostAt: 9, readable: true, eventAfterAcks: 10 });
    await expect(r.done).rejects.toThrow(GRAPHICS_RESTARTED);
    expect(numbers(r.sent)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('a loss before the first frame, while pictures and sound are prepared, sends no frame', async () => {
    const sent: FramePortMessage[] = [];
    let tell: () => void = () => undefined;
    const checkGraphics = watchGraphics({ onContextLost: (h) => ((tell = h), () => undefined) });
    tell();
    await expect(sendFrames({ frames: 3, draw: () => undefined, read: () => null, checkGraphics, send: (m) => sent.push(m), acknowledged: async () => undefined })).rejects.toThrow(GRAPHICS_RESTARTED);
    expect(sent).toEqual([]);
  });
});
