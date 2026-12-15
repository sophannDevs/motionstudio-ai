// Live sync probe for the M8 scenario (AUDIO-01 AC1), run from the test side: it wraps the page's
// AudioBufferSourceNode.start to log each scheduled start, and samples the audio context's output timestamp against the
// timecode on screen every animation frame. No application code is touched. Limits (see the scenario's notes): the
// picture's time is taken from the same output clock, so this checks the engine's bookkeeping, not what a speaker and a
// screen do; the timecode shows whole frames, which alone puts the display up to one frame behind.
import type { Page } from 'playwright';

export interface SyncResult {
  /** Context time each source was told to start, in the order scheduled. */
  starts: number[];
  /** Displayed project time minus the time the output device is playing, in seconds, sorted. */
  diffs: number[];
  samples: number;
}

export async function startSyncProbe(page: Page, timecodeTestId: string): Promise<void> {
  await page.evaluate((id) => {
    const w = window as unknown as Record<string, unknown>;
    w['__sync'] = { starts: [] as number[], rec: [] as unknown[], stop: false, ctx: undefined as AudioContext | undefined };
    const st = w['__sync'] as { starts: number[]; rec: { tc: string; t: number; state: string }[]; stop: boolean; ctx?: AudioContext };
    if (!w['__syncPatched']) {
      w['__syncPatched'] = true;
      const orig = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, when?: number, off?: number, dur?: number) {
        const s = (window as unknown as Record<string, typeof st>)['__sync']!;
        s.ctx = this.context as AudioContext;
        if (typeof when === 'number') s.starts.push(when);
        return orig.call(this, when, off, dur);
      };
    }
    const tick = () => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (st.ctx && el) st.rec.push({ tc: el.textContent ?? '', t: st.ctx.getOutputTimestamp().contextTime ?? 0, state: st.ctx.state });
      if (!st.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, timecodeTestId);
}

/** Stops the probe. `c0` is the context time of project time 0 for this play; the diffs are measured against it. */
export async function stopSyncProbe(page: Page, c0: (starts: number[]) => number): Promise<SyncResult> {
  const raw = await page.evaluate(() => {
    const st = (window as unknown as Record<string, { starts: number[]; rec: { tc: string; t: number; state: string }[]; stop: boolean }>)['__sync']!;
    st.stop = true;
    return { starts: st.starts, rec: st.rec };
  });
  const zero = c0(raw.starts);
  const seconds = (tc: string) => {
    const [h, m, s, f] = tc.split(' / ')[0]!.split(':').map(Number) as [number, number, number, number];
    return h * 3600 + m * 60 + s + f / 30;
  };
  const diffs = raw.rec.filter((r) => r.state === 'running' && r.t > zero).map((r) => seconds(r.tc) - (r.t - zero)).sort((a, b) => a - b);
  return { starts: raw.starts, diffs, samples: raw.rec.length };
}

export const quantile = (sorted: number[], p: number) => sorted[Math.floor(p * (sorted.length - 1))]!;
