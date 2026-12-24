// Voiceover commands (DEV-141): Khmer script lines, takes and the Voiceover track as Immer recipes, so every
// change is one undoable step (TIME-05 part). Pure functions over the document; no IPC here.
import type { Draft } from 'immer';
import { TIMEBASE, secondsToTicks, type Asset, type DialogueLine, type ProjectDocument, type Take, type VoiceParams, type VoiceProfile } from '../../shared/schema';
import { lineLanguage, type ScriptLine } from '../../shared/text/khmer';
import { SCRIPT_LIMITS, speakerKey, type DialogueScript } from '../../shared/text/script';

export const newId = (prefix: string): string => {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return `${prefix}-${[...b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Voice presets. The cfg and step values follow the voxcpm2-khmer-tts kit's presets; the descriptions are the app's
 * own. The last two are the pair the owner listened to and passed for two-speaker scripts (DEV-200, 2026-12-22).
 */
export const VOICE_PRESETS: Record<string, { label: string; params: VoiceParams }> = {
  storyteller: { label: 'Storyteller', params: { style: 'A warm, gentle storyteller who reads calmly with natural pauses', cfgValue: 2.2, inferenceTimesteps: 12, seed: 42, pauseMs: 300 } },
  news_anchor: { label: 'News anchor', params: { style: 'A clear, confident news presenter with an even pace and a neutral tone', cfgValue: 2.0, inferenceTimesteps: 10, seed: 42, pauseMs: 250 } },
  teacher: { label: 'Teacher', params: { style: 'A calm, patient teacher who pronounces every word clearly at a measured pace', cfgValue: 2.0, inferenceTimesteps: 10, seed: 42, pauseMs: 250 } },
  short_reel: { label: 'Short reel', params: { style: 'A lively young presenter for short videos, upbeat and a little faster', cfgValue: 2.0, inferenceTimesteps: 10, seed: 42, pauseMs: 180 } },
  man_low: { label: 'Man, low and calm', params: { style: 'A man with a low, deep voice who speaks calmly and slowly', cfgValue: 2.0, inferenceTimesteps: 10, seed: 11, pauseMs: 250 } },
  woman_bright: { label: 'Woman, bright and cheerful', params: { style: 'A young woman with a bright, high, cheerful voice', cfgValue: 2.0, inferenceTimesteps: 10, seed: 27, pauseMs: 250 } },
};
export const DEFAULT_PRESET = 'storyteller';

/**
 * The voice a new speaker gets, by speaking order; a name never decides. The third and fourth have their own seeds
 * [A] and have not been listened to.
 */
const SPEAKER_VOICES: readonly VoiceParams[] = [
  VOICE_PRESETS['man_low']!.params,
  VOICE_PRESETS['woman_bright']!.params,
  { ...VOICE_PRESETS['teacher']!.params, seed: 53 },
  { ...VOICE_PRESETS['news_anchor']!.params, seed: 71 },
];

/** A scene list whose lines already name their character (the script after speakers are matched). */
export interface CastScript {
  scenes: { title: string; lines: { characterId: string; text: string }[] }[];
}

/** A scene's length until the voice sync fits it to its lines. */
const NEW_SCENE_SECONDS = 5;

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
  // A line moved to another speaker still has the old voice's take.
  if (take.voiceId !== (line.voiceId ?? mainVoice(doc)?.id)) return 'changed';
  const voice = doc.entities.voices[take.voiceId];
  const same = take.textSnapshot === line.text && (!voice || JSON.stringify(voice.params) === JSON.stringify(take.params));
  // The voice's reference take is what the other lines copy, so it stays valid even if it was itself made from an earlier reference.
  return same && (take.id === voice?.anchorTakeId || take.referenceAssetId === referenceFor(doc, line)) ? 'ready' : 'changed';
}

/** The reference audio a line is generated with now: the voice's anchor take, unless it is a take of this line. */
export function referenceFor(doc: ProjectDocument, line: DialogueLine): string | undefined {
  const voice = line.voiceId ? doc.entities.voices[line.voiceId] : mainVoice(doc);
  const anchor = voice?.anchorTakeId ? doc.entities.takes[voice.anchorTakeId] : undefined;
  return anchor && anchor.lineId !== line.id ? anchor.audioAssetId : undefined;
}

/** Each speaker's character by name, ignoring case; a speaker with no such character is left out. */
export function matchSpeakers(doc: ProjectDocument, speakers: readonly string[]): Record<string, string> {
  const byName = new Map(Object.values(doc.entities.characters).map((c) => [speakerKey(c.name), c.id]));
  const out: Record<string, string> = {};
  for (const s of speakers) {
    const id = byName.get(speakerKey(s));
    if (id !== undefined) out[s] = id;
  }
  return out;
}

/** The script with its speakers replaced by characters: every speaker needs one, and no two the same (STORY-03). */
export function castScript(doc: ProjectDocument, script: DialogueScript, cast: Readonly<Record<string, string>>): { ok: true; input: CastScript } | { ok: false; reason: string } {
  const taken = new Map<string, string>();
  for (const speaker of script.speakers) {
    const id = cast[speaker];
    const c = id === undefined ? undefined : doc.entities.characters[id];
    if (!c) return { ok: false, reason: `Choose a character for “${speaker}”.` };
    const other = taken.get(c.id);
    if (other !== undefined) return { ok: false, reason: `“${other}” and “${speaker}” cannot both be ${c.name}.` };
    taken.set(c.id, speaker);
  }
  return { ok: true, input: { scenes: script.scenes.map((s) => ({ title: s.title, lines: s.lines.map((l) => ({ characterId: cast[l.speaker]!, text: l.text })) })) } };
}

/**
 * Why the script cannot replace the project's scenes and lines, or null. It changes scene lengths, so content
 * placed at a time of its own would fall out of step: any layer but the camera, and any audio but generated voice
 * audio. Camera keys are allowed and stay at their times.
 */
export function scriptProblem(doc: ProjectDocument, input: CastScript): string | null {
  if (Object.values(doc.entities.layers).some((l) => l.kind !== 'camera'))
    return 'This project already has content on the timeline. Use an empty timeline, or remove it first.';
  // By origin, not by take: "Import lines" with replace leaves clips whose takes are gone.
  if (Object.values(doc.entities.audioClips).some((c) => doc.entities.assets[c.source.assetId]?.origin.kind !== 'generated'))
    return 'This project has music or other audio on the timeline. Remove it first.';
  if (input.scenes.length === 0 || input.scenes.some((s) => s.lines.length === 0)) return 'Every scene needs at least one line.';
  if (input.scenes.some((s) => s.lines.some((l) => !doc.entities.characters[l.characterId]))) return 'A speaker’s character is no longer in the project.';
  const fits = (value: string, max: number) => value.length > 0 && value.length <= max;
  if (input.scenes.some((s) => !fits(s.title, SCRIPT_LIMITS.titleChars) || s.lines.some((l) => !fits(l.text, SCRIPT_LIMITS.lineChars)))) return 'A scene title or a line is empty or too long.';
  return null;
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
    // A project whose reference is another voice's take does not validate.
    if (takeId && d.entities.takes[takeId]?.voiceId !== voiceId) return;
    if (takeId) v.anchorTakeId = takeId;
    else delete v.anchorTakeId;
  },

  /**
   * Replaces the project's scenes and lines with the script's, each line with its speaker and that speaker's own
   * voice (STORY-03). A line whose speaker and text did not change keeps its takes; other lines go, with their
   * takes and audio. Take clips leave the timeline; the voice sync places them again. Refused by scriptProblem.
   */
  applyScript: (input: CastScript, ids: () => string) => (d: Draft<ProjectDocument>) => {
    const doc = d as ProjectDocument;
    if (scriptProblem(doc, input) !== null) return;
    const e = d.entities;
    const before = orderedLines(doc);

    // One voice per speaker: the one their lines already use, else one with their name, else a new one.
    const speakers = [...new Set(input.scenes.flatMap((s) => s.lines.map((l) => l.characterId)))];
    const voiceOf = new Map<string, string>();
    for (const id of speakers) {
      const used = before.find((l) => l.speakerId === id && l.voiceId !== undefined)?.voiceId;
      // Lines that name nobody ("Import lines") may borrow the voice; that does not make it another speaker's.
      const named = Object.values(e.voices).find((v) => v.name === e.characters[id]!.name && !before.some((l) => l.voiceId === v.id && l.speakerId !== undefined && l.speakerId !== id))?.id;
      const found = used ?? named;
      if (found !== undefined) voiceOf.set(id, found);
    }
    speakers.forEach((id, i) => {
      if (voiceOf.has(id)) return;
      const styles = new Set([...voiceOf.values()].map((v) => e.voices[v]!.params.style));
      const own = SPEAKER_VOICES[i % SPEAKER_VOICES.length]!;
      const params = styles.has(own.style) ? (SPEAKER_VOICES.find((p) => !styles.has(p.style)) ?? own) : own;
      const voiceId = ids();
      e.voices[voiceId] = { id: voiceId, name: e.characters[id]!.name, engine: 'voxcpm2', modelId: 'openbmb/VoxCPM2', modelVersion: '2.0.3', languages: ['km'], params: { ...params } };
      voiceOf.set(id, voiceId);
    });

    // Old lines by speaker and text, each used once, so a repeated sentence keeps one take per repeat.
    const reusable = new Map<string, string[]>();
    const key = (speaker: string | undefined, text: string) => JSON.stringify([speaker, text]);
    for (const l of before) reusable.set(key(l.speakerId, l.text), [...(reusable.get(key(l.speakerId, l.text)) ?? []), l.id]);

    const scenes = input.scenes.map((s, i) => ({ ...s, id: d.order.scenes[i] ?? ids() }));
    const kept = new Set<string>();
    let index = 0;
    for (const scene of scenes)
      for (const l of scene.lines) {
        const id = reusable.get(key(l.characterId, l.text))?.shift() ?? ids();
        kept.add(id);
        e.lines[id] = { ...e.lines[id], id, sceneId: scene.id, speakerId: l.characterId, voiceId: voiceOf.get(l.characterId)!, text: l.text, lang: lineLanguage(l.text), plannedStart: 0, index: index++ };
      }
    for (const l of before) if (!kept.has(l.id)) voiceCommands.removeLine(l.id)(d);
    for (const k of Object.keys(e.audioClips)) delete e.audioClips[k];

    for (const id of d.order.scenes.slice(scenes.length)) delete e.scenes[id];
    for (const s of scenes) e.scenes[s.id] = { ...(e.scenes[s.id] ?? { duration: secondsToTicks(NEW_SCENE_SECONDS) }), id: s.id, title: s.title };
    d.order.scenes = scenes.map((s) => s.id);
    const total = d.order.scenes.reduce((sum, id) => sum + e.scenes[id]!.duration, 0);
    if (d.range && d.range.out > total) delete d.range;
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
      d.entities.lines[id] = { id, sceneId, voiceId: opts.voiceId, text: l.text, lang: lineLanguage(l.text), plannedStart: 0, index: index++ };
    });
  },
  setLineText: (lineId: string, text: string) => (d: Draft<ProjectDocument>) => {
    const l = d.entities.lines[lineId];
    if (!l) return;
    l.text = text;
    l.lang = lineLanguage(text, l.lang);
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
