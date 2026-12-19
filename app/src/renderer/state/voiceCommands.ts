// Voiceover commands (DEV-141): Khmer script lines, takes and the Voiceover track as Immer recipes, so every
// change is one undoable step (TIME-05 part). Pure functions over the document; no IPC here.
import type { Draft } from 'immer';
import { TIMEBASE, secondsToTicks, type Asset, type DialogueLine, type ProjectDocument, type Take, type VoiceParams, type VoiceProfile } from '../../shared/schema';
import type { ScriptLine } from '../../shared/text/khmer';

export const newId = (prefix: string): string => {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return `${prefix}-${[...b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
};

/** Narrator presets. The cfg and step values follow the voxcpm2-khmer-tts kit's presets; the descriptions are the app's own. */
export const VOICE_PRESETS: Record<string, { label: string; params: VoiceParams }> = {
  storyteller: { label: 'Storyteller', params: { style: 'A warm, gentle storyteller who reads calmly with natural pauses', cfgValue: 2.2, inferenceTimesteps: 12, seed: 42, pauseMs: 300 } },
  news_anchor: { label: 'News anchor', params: { style: 'A clear, confident news presenter with an even pace and a neutral tone', cfgValue: 2.0, inferenceTimesteps: 10, seed: 42, pauseMs: 250 } },
  teacher: { label: 'Teacher', params: { style: 'A calm, patient teacher who pronounces every word clearly at a measured pace', cfgValue: 2.0, inferenceTimesteps: 10, seed: 42, pauseMs: 250 } },
  short_reel: { label: 'Short reel', params: { style: 'A lively young presenter for short videos, upbeat and a little faster', cfgValue: 2.0, inferenceTimesteps: 10, seed: 42, pauseMs: 180 } },
};
export const DEFAULT_PRESET = 'storyteller';

/** Silence before the first line of a scene and after its last line when scenes are fitted [A]. */
export const SCENE_LEAD_SECONDS = 0.3;
export const SCENE_TAIL_SECONDS = 0.5;

export const orderedLines = (doc: ProjectDocument): DialogueLine[] => Object.values(doc.entities.lines).sort((a, b) => a.index - b.index);
export const takesOf = (doc: ProjectDocument, lineId: string): Take[] => Object.values(doc.entities.takes).filter((t) => t.lineId === lineId).sort((a, b) => a.n - b.n);
export const mainVoice = (doc: ProjectDocument): VoiceProfile | undefined => Object.values(doc.entities.voices)[0];

export type LineStatus = 'none' | 'ready' | 'changed';
/** Derived, not saved (PROJECT_SCHEMA §7.16): changed when the text or the voice settings differ from the approved take. */
export function lineStatus(doc: ProjectDocument, line: DialogueLine): LineStatus {
  const take = line.approvedTakeId ? doc.entities.takes[line.approvedTakeId] : undefined;
  if (!take) return 'none';
  const voice = doc.entities.voices[take.voiceId];
  const same = take.textSnapshot === line.text && (!voice || JSON.stringify(voice.params) === JSON.stringify(take.params));
  return same && take.referenceAssetId === referenceFor(doc, line) ? 'ready' : 'changed';
}

/** The reference audio a line is generated with now: the voice's anchor take, unless it is a take of this line. */
export function referenceFor(doc: ProjectDocument, line: DialogueLine): string | undefined {
  const voice = line.voiceId ? doc.entities.voices[line.voiceId] : mainVoice(doc);
  const anchor = voice?.anchorTakeId ? doc.entities.takes[voice.anchorTakeId] : undefined;
  return anchor && anchor.lineId !== line.id ? anchor.audioAssetId : undefined;
}

export const voiceCommands = {
  ensureVoice: (voice: VoiceProfile) => (d: Draft<ProjectDocument>) => {
    if (Object.keys(d.entities.voices).length === 0) d.entities.voices[voice.id] = voice as Draft<VoiceProfile>;
  },
  setVoiceParams: (voiceId: string, params: VoiceParams) => (d: Draft<ProjectDocument>) => {
    const v = d.entities.voices[voiceId];
    if (v) v.params = params;
  },
  setAnchor: (voiceId: string, takeId: string | null) => (d: Draft<ProjectDocument>) => {
    const v = d.entities.voices[voiceId];
    if (!v) return;
    if (takeId) v.anchorTakeId = takeId;
    else delete v.anchorTakeId;
  },

  /**
   * Imports script lines. Line n goes to the scene with that number in the script (or the n-th line to the n-th
   * scene); with `createScenes`, missing scenes are added at the end. Lines beyond the scenes go to the last scene.
   */
  importScript: (lines: ScriptLine[], opts: { voiceId: string; replace: boolean; createScenes: boolean; sceneSeconds: number; ids: () => string }) => (d: Draft<ProjectDocument>) => {
    if (opts.replace) {
      for (const k of Object.keys(d.entities.lines)) delete d.entities.lines[k];
      for (const k of Object.keys(d.entities.takes)) delete d.entities.takes[k];
      for (const v of Object.values(d.entities.voices)) delete v.anchorTakeId;
    }
    let index = Object.values(d.entities.lines).reduce((m, l) => Math.max(m, l.index + 1), 0);
    lines.forEach((l, i) => {
      const n = l.sceneNumber ?? i + 1;
      if (opts.createScenes) {
        while (d.order.scenes.length < n) {
          const id = opts.ids();
          d.entities.scenes[id] = { id, title: `Scene ${d.order.scenes.length + 1}`, duration: secondsToTicks(opts.sceneSeconds) };
          d.order.scenes.push(id);
        }
      }
      const sceneId = d.order.scenes[Math.min(n, d.order.scenes.length) - 1]!;
      const id = opts.ids();
      d.entities.lines[id] = { id, sceneId, voiceId: opts.voiceId, text: l.text, lang: 'km', plannedStart: 0, index: index++ };
    });
  },
  setLineText: (lineId: string, text: string) => (d: Draft<ProjectDocument>) => {
    const l = d.entities.lines[lineId];
    if (l) l.text = text;
  },
  setLineScene: (lineId: string, sceneId: string) => (d: Draft<ProjectDocument>) => {
    const l = d.entities.lines[lineId];
    if (l && d.entities.scenes[sceneId]) l.sceneId = sceneId;
  },
  /** Removes a line with its takes and its voiceover clips. The take audio files go at the next save (Q-02). */
  removeLine: (lineId: string) => (d: Draft<ProjectDocument>) => {
    delete d.entities.lines[lineId];
    const gone = new Set<string>();
    for (const [k, t] of Object.entries(d.entities.takes))
      if (t.lineId === lineId) {
        gone.add(t.audioAssetId);
        delete d.entities.takes[k];
        for (const v of Object.values(d.entities.voices)) if (v.anchorTakeId === k) delete v.anchorTakeId;
      }
    for (const [k, c] of Object.entries(d.entities.audioClips)) if (gone.has(c.source.assetId)) delete d.entities.audioClips[k];
    for (const a of gone) delete d.entities.assets[a];
  },
  /** A new take of a line, approved at once (regenerate = a new take; earlier takes stay for comparison). */
  addTake: (take: Take, asset: Asset) => (d: Draft<ProjectDocument>) => {
    d.entities.assets[asset.id] = asset as Draft<Asset>;
    d.entities.takes[take.id] = take as Draft<Take>;
    const l = d.entities.lines[take.lineId];
    if (l) l.approvedTakeId = take.id;
  },
  approveTake: (lineId: string, takeId: string) => (d: Draft<ProjectDocument>) => {
    const l = d.entities.lines[lineId];
    if (l && d.entities.takes[takeId]?.lineId === lineId) l.approvedTakeId = takeId;
  },

  /**
   * Builds the Voiceover track from the approved takes, in script order inside each scene (REQ-01 AC2 shape).
   * With `fitScenes`, each scene with narration is made long enough for its lines plus lead and tail silence,
   * so the voiceover and the scenes stay in step in preview and export. Earlier voiceover clips are replaced.
   */
  syncVoiceover: (opts: { fitScenes: boolean; trackId: string; ids: () => string }) => (d: Draft<ProjectDocument>) => {
    const e = d.entities;
    let track = Object.values(e.audioTracks).find((t) => t.kind === 'voiceover');
    if (!track) {
      track = { id: opts.trackId, name: 'Voiceover', kind: 'voiceover', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
      e.audioTracks[track.id] = track;
      d.order.audioTracks.unshift(track.id);
    }
    const trackId = track.id;
    for (const [k, c] of Object.entries(e.audioClips)) if (c.audioTrackId === trackId) delete e.audioClips[k];
    const lead = secondsToTicks(SCENE_LEAD_SECONDS);
    const tail = secondsToTicks(SCENE_TAIL_SECONDS);
    const lines = Object.values(e.lines).sort((a, b) => a.index - b.index);
    let sceneStart = 0;
    let lastEnd = 0; // clips on one track never overlap (PROJECT_SCHEMA §9)
    for (const sid of d.order.scenes) {
      const scene = e.scenes[sid];
      if (!scene) continue;
      let t = Math.max(sceneStart + lead, lastEnd);
      for (const l of lines.filter((x) => x.sceneId === sid)) {
        const take = l.approvedTakeId ? e.takes[l.approvedTakeId] : undefined;
        const asset = take ? e.assets[take.audioAssetId] : undefined;
        if (!take || !asset?.audio) continue;
        const voice = e.voices[take.voiceId];
        const gap = secondsToTicks((voice?.params.pauseMs ?? 250) / 1000);
        const id = opts.ids();
        e.audioClips[id] = { id, audioTrackId: trackId, start: t, duration: asset.audio.duration, source: { kind: 'asset', assetId: asset.id }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
        l.plannedStart = t;
        lastEnd = t + asset.audio.duration;
        t = lastEnd + gap;
      }
      if (opts.fitScenes && lastEnd > sceneStart) {
        const needed = lastEnd - sceneStart + tail;
        // Rounded up to a whole frame, so scene cuts land on frames.
        const frame = TIMEBASE / d.settings.fps;
        scene.duration = Math.ceil(needed / frame) * frame;
      }
      sceneStart += scene.duration;
    }
    const total = d.order.scenes.reduce((s, id) => s + (e.scenes[id]?.duration ?? 0), 0);
    if (d.range && d.range.out > total) delete d.range;
  },
};

/** Total narration length of approved takes, in seconds. */
export function narrationSeconds(doc: ProjectDocument): number {
  let ticks = 0;
  for (const l of Object.values(doc.entities.lines)) {
    const t = l.approvedTakeId ? doc.entities.takes[l.approvedTakeId] : undefined;
    if (t) ticks += t.duration;
  }
  return ticks / TIMEBASE;
}
