// TE-11: one buildMixGraph for live playback and the offline export mix (AUDIO_ENGINE §3, §5).
// Times are in seconds here for brevity; production uses integer ticks (DEC-013).

export interface MixClip { source: string; start: number; trimIn: number; duration: number; gainDb: number; fadeIn?: number }
export interface MixTrack { id: string; gainDb: number; pan: number; mute?: boolean; solo?: boolean; clips: MixClip[] }

export const dbToLinear = (db: number) => (db <= -60 ? 0 : Math.pow(10, db / 20)); // −60 dB and below is silence

/** Builds the graph into `out` and schedules every clip relative to context time `at`. Returns the started sources. */
export function buildMixGraph(ctx: BaseAudioContext, tracks: MixTrack[], buffers: Map<string, AudioBuffer>, out: AudioNode, at: number) {
  const master = ctx.createGain(); master.gain.value = 1; master.connect(out);
  const anySolo = tracks.some((t) => t.solo);
  const sources: AudioBufferSourceNode[] = [];
  for (const t of tracks) {
    if (t.mute || (anySolo && !t.solo)) continue; // mute always wins; with any solo only soloed tracks play
    const tg = ctx.createGain(); tg.gain.value = dbToLinear(t.gainDb);
    const pan = ctx.createStereoPanner(); pan.pan.value = t.pan; // equal-power
    tg.connect(pan).connect(master);
    for (const c of t.clips) {
      const src = ctx.createBufferSource(); src.buffer = buffers.get(c.source)!;
      const cg = ctx.createGain(); const g = dbToLinear(c.gainDb);
      if (c.fadeIn) { cg.gain.setValueAtTime(0, at + c.start); cg.gain.linearRampToValueAtTime(g, at + c.start + c.fadeIn); }
      else cg.gain.value = g;
      src.connect(cg).connect(tg);
      src.start(at + c.start, c.trimIn, c.duration);
      sources.push(src);
    }
  }
  return { master, sources };
}
