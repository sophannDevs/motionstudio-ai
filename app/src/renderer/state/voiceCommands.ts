// Voiceover commands (DEV-141): Khmer script lines, takes and the Voiceover track as Immer recipes, so every
// change is one undoable step (TIME-05 part). Pure functions over the document; no IPC here.
import type { Draft } from 'immer';
import { clipLevel, voiceGain, voiceLevels, type SoundPeaks } from '../../shared/audio';
import { setAudioSpans } from '../../shared/commands';
import { TIMEBASE, secondsToTicks, type Asset, type DialogueLine, type ProjectDocument, type Take, type VoiceParams, type VoiceProfile } from '../../shared/schema';
import { lineLanguage, type ScriptLine } from '../../shared/text/khmer';
import { SCRIPT_LIMITS, speakerKey, type DialogueScript } from '../../shared/text/script';

/** The waveforms of recordings by asset; one that could not be read is missing. */
type Sounds = ReadonlyMap<string, SoundPeaks>;
const NO_SOUNDS: Sounds = new Map();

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
export function scriptProblem(doc: ProjectDocument, input: CastScript, silentScenes = false): string | null {
  if (Object.values(doc.entities.layers).some((l) => l.kind !== 'camera'))
    return 'This project already has content on the timeline. Use an empty timeline, or remove it first.';
  // By origin, not by take: "Import lines" with replace leaves clips whose takes are gone.
  if (Object.values(doc.entities.audioClips).some((c) => doc.entities.assets[c.source.assetId]?.origin.kind !== 'generated'))
    return 'This project has music or other audio on the timeline. Remove it first.';
  if (input.scenes.length === 0 || (!silentScenes && input.scenes.some((s) => s.lines.length === 0))) return 'Every scene needs at least one line.';
  if (input.scenes.some((s) => s.lines.some((l) => !doc.entities.characters[l.characterId]))) return 'A speaker’s character is no longer in the project.';
  const fits = (value: string, max: number) => value.length > 0 && value.length <= max;
  if (input.scenes.some((s) => !fits(s.title, SCRIPT_LIMITS.titleChars) || s.lines.some((l) => !fits(l.text, SCRIPT_LIMITS.lineChars)))) return 'A scene title or a line is empty or too long.';
  return null;
}

type AudioClip = ProjectDocument['entities']['audioClips'][string];

/** The one track the sync fills. */
const voiceTrack = (doc: ProjectDocument) => Object.values(doc.entities.audioTracks).find((t) => t.kind === 'voiceover');

/** The clips on the Voiceover track, split into the user's own recordings, which a sync keeps, and the voices it places again. */
function voiceClips(doc: ProjectDocument): { recordings: AudioClip[]; voices: AudioClip[] } {
  const track = voiceTrack(doc)?.id;
  const takes = new Set(Object.values(doc.entities.takes).map((t) => t.audioAssetId));
  // By origin too: "Import lines" with replace leaves voice clips whose takes are gone.
  const isVoice = (c: AudioClip) => takes.has(c.source.assetId) || doc.entities.assets[c.source.assetId]?.origin.kind === 'generated';
  const clips = Object.values(doc.entities.audioClips).filter((c) => c.audioTrackId === track);
  return { recordings: clips.filter((c) => !isVoice(c)), voices: clips.filter(isVoice) };
}

/** How many of the user's own recordings are on the Voiceover track; a sync leaves them where they are. */
export const ownRecordings = (doc: ProjectDocument): number => voiceClips(doc).recordings.length;

/** Every recording a sync has to hear: the voices it places, and the ones on the track now. */
export const syncRecordings = (doc: ProjectDocument): string[] => [
  ...new Set([...orderedLines(doc).flatMap((l) => (l.approvedTakeId ? [doc.entities.takes[l.approvedTakeId]!.audioAssetId] : [])), ...voiceClips(doc).voices.map((c) => c.source.assetId)]),
];

/**
 * Voices on the Voiceover track that were trimmed, or whose volume or fades were changed: a sync resets them
 * (VOICE-04 criterion 2). The level the app gives a voice is not a change, and neither is 0 dB from before that rule.
 */
export const editedVoices = (doc: ProjectDocument, sounds: Sounds = NO_SOUNDS): number => {
  const { voices } = voiceClips(doc);
  const track = voiceTrack(doc)?.gainDb ?? 0;
  const given = (c: AudioClip) => Math.abs(c.gainDb - clipLevel(voiceGain(sounds.get(c.source.assetId)), track)) < 0.05;
  const zeroIsNormal = track <= 0 && !voices.some((c) => c.gainDb !== 0 && given(c));
  return voices.filter((c) => c.trimIn !== 0 || !(given(c) || (zeroIsNormal && c.gainDb === 0)) || c.fadeIn !== 0 || c.fadeOut !== 0 || c.duration !== doc.entities.assets[c.source.assetId]?.audio?.duration).length;
};

/** Where a sync puts each line's chosen take, and how long it makes the scenes. Changes nothing. */
function voicePlan(doc: ProjectDocument, fitScenes: boolean): { placed: { lineId: string; assetId: string; start: number; duration: number }[]; scenes: Map<string, number> } {
  const e = doc.entities;
  const lead = secondsToTicks(SCENE_LEAD_SECONDS);
  const tail = secondsToTicks(SCENE_TAIL_SECONDS);
  const lines = orderedLines(doc);
  const placed: { lineId: string; assetId: string; start: number; duration: number }[] = [];
  const scenes = new Map<string, number>();
  let sceneStart = 0;
  let lastEnd = 0; // clips on one track never overlap (PROJECT_SCHEMA §9)
  for (const sid of doc.order.scenes) {
    const scene = e.scenes[sid];
    if (!scene) continue;
    let t = Math.max(sceneStart + lead, lastEnd);
    for (const l of lines.filter((x) => x.sceneId === sid)) {
      const take = l.approvedTakeId ? e.takes[l.approvedTakeId] : undefined;
      const asset = take ? e.assets[take.audioAssetId] : undefined;
      if (!take || !asset?.audio) continue;
      placed.push({ lineId: l.id, assetId: asset.id, start: t, duration: asset.audio.duration });
      lastEnd = t + asset.audio.duration;
      t = lastEnd + secondsToTicks((e.voices[take.voiceId]?.params.pauseMs ?? 250) / 1000);
    }
    let duration = scene.duration;
    if (fitScenes && lastEnd > sceneStart) {
      // Rounded up to a whole frame, so scene cuts land on frames.
      const frame = TIMEBASE / doc.settings.fps;
      duration = Math.ceil((lastEnd - sceneStart + tail) / frame) * frame;
    }
    scenes.set(sid, duration);
    sceneStart += duration;
  }
  return { placed, scenes };
}

/** Sounds, other than the voices placed again, that would end after the project does. Only music and effects on an unlocked track are cut there. */
function lateSounds(doc: ProjectDocument, end: number): { clip: AudioClip; canCut: boolean }[] {
  const { recordings, voices } = voiceClips(doc);
  const own = new Set(recordings.map((c) => c.id));
  const replaced = new Set(voices.map((c) => c.id));
  const frame = TIMEBASE / doc.settings.fps;
  return Object.values(doc.entities.audioClips)
    .filter((c) => !replaced.has(c.id) && c.start + c.duration > end)
    .map((clip) => ({ clip, canCut: !own.has(clip.id) && !doc.entities.audioTracks[clip.audioTrackId]?.locked && clip.start + frame <= end }));
}
const totalOf = (scenes: ReadonlyMap<string, number>): number => [...scenes.values()].reduce((sum, d) => sum + d, 0);
const soundName = (doc: ProjectDocument, c: AudioClip): string => doc.entities.assets[c.source.assetId]?.name ?? c.id;
const inSeconds = (ticks: number): string => `${(ticks / TIMEBASE).toFixed(1)} s`;

/**
 * Why the sync cannot run, or null. The user's recordings keep their times, so no voice can take their place, and no
 * sound may end after the project: such a project cannot be saved (KI-54).
 */
export function syncProblem(doc: ProjectDocument, fitScenes: boolean): string | null {
  const { placed, scenes } = voicePlan(doc, fitScenes);
  const end = totalOf(scenes);
  for (const r of voiceClips(doc).recordings) {
    const hit = placed.find((p) => p.start < r.start + r.duration && r.start < p.start + p.duration);
    if (hit) return `Your recording “${soundName(doc, r)}” is where the voice of line ${doc.entities.lines[hit.lineId]!.index + 1} goes. Move the recording on the timeline, then sync again.`;
  }
  const last = placed.at(-1);
  if (last && last.start + last.duration > end)
    return `The voices need ${inSeconds(last.start + last.duration)}, but the project is ${inSeconds(end)} long. Turn on “Fit scene lengths to the narration”.`;
  const late = lateSounds(doc, end).find((s) => !s.canCut);
  if (!late) return null;
  const track = doc.entities.audioTracks[late.clip.audioTrackId];
  if (fitScenes && track?.locked)
    return `The project would end at ${inSeconds(end)}, before “${soundName(doc, late.clip)}” on the locked track “${track.name}” does. Unlock the track, or turn off “Fit scene lengths to the narration”.`;
  return `The project would end at ${inSeconds(end)}, before “${soundName(doc, late.clip)}” does. ${fitScenes ? 'Turn off “Fit scene lengths to the narration”, or move' : 'Move'} that sound.`;
}

/** The music and effects a sync cuts at the project's new end, by name, and that end in seconds. */
export function cutBySync(doc: ProjectDocument, fitScenes: boolean): { names: string[]; end: string } {
  const end = totalOf(voicePlan(doc, fitScenes).scenes);
  return { names: lateSounds(doc, end).map((s) => soundName(doc, s.clip)), end: inSeconds(end) };
}

/** What a sync would shift under a finished animation: voices that get another time, and scenes that get another length. */
export function shiftedBySync(doc: ProjectDocument, fitScenes: boolean): { voices: number; scenes: number } {
  if (!Object.values(doc.entities.layers).some((l) => l.kind !== 'camera')) return { voices: 0, scenes: 0 };
  const { placed, scenes } = voicePlan(doc, fitScenes);
  const now = voiceClips(doc).voices;
  return {
    voices: placed.filter((p) => now.some((c) => c.source.assetId === p.assetId) && !now.some((c) => c.source.assetId === p.assetId && c.start === p.start)).length,
    scenes: [...scenes].filter(([id, d]) => doc.entities.scenes[id]!.duration !== d).length,
  };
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
  applyScript: (input: CastScript, ids: () => string, silentScenes = false) => (d: Draft<ProjectDocument>) => {
    const doc = d as ProjectDocument;
    if (scriptProblem(doc, input, silentScenes) !== null) return;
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
   * so the voiceover and the scenes stay in step in preview and export. Earlier voice clips are replaced; the
   * user's own recordings on the track stay at their times. The voices are brought to one level (`sounds`); the track's
   * volume changes only when it holds no recording of the user and was not turned down. Music and effects that would end after the project are
   * cut there (cutBySync names them). Refused by syncProblem.
   */
  syncVoiceover: (opts: { fitScenes: boolean; trackId: string; ids: () => string; sounds?: Sounds }) => (d: Draft<ProjectDocument>) => {
    const doc = d as ProjectDocument;
    if (syncProblem(doc, opts.fitScenes) !== null) return;
    const e = d.entities;
    const { placed, scenes } = voicePlan(doc, opts.fitScenes);
    const old = voiceClips(doc).voices.map((c) => c.id);
    const end = totalOf(scenes);
    const cut = lateSounds(doc, end).map(({ clip }) => ({ id: clip.id, start: clip.start, trimIn: clip.trimIn, duration: end - clip.start }));
    let trackId = voiceTrack(doc)?.id;
    if (trackId === undefined) {
      trackId = opts.trackId;
      e.audioTracks[trackId] = { id: trackId, name: 'Voiceover', kind: 'voiceover', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
      d.order.audioTracks.unshift(trackId);
    }
    for (const id of old) delete e.audioClips[id];
    const track = e.audioTracks[trackId]!;
    const keep = track.gainDb < 0 || ownRecordings(doc) > 0;
    const levels = voiceLevels(placed.map((p) => (opts.sounds ?? NO_SOUNDS).get(p.assetId)), keep ? track.gainDb : undefined);
    track.gainDb = levels.track;
    for (const [n, p] of placed.entries()) {
      const id = opts.ids();
      e.audioClips[id] = { id, audioTrackId: trackId, start: p.start, duration: p.duration, source: { kind: 'asset', assetId: p.assetId }, trimIn: 0, gainDb: levels.clips[n]!, fadeIn: 0, fadeOut: 0 };
      e.lines[p.lineId]!.plannedStart = p.start;
    }
    for (const [id, duration] of scenes) e.scenes[id]!.duration = duration;
    setAudioSpans(cut)(d);
    if (d.range && d.range.out > end) delete d.range;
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
