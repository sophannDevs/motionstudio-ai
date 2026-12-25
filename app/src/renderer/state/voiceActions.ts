// Voiceover workflow in the renderer (DEV-141): import a script, generate lines one at a time in the
// background (main runs the engine; the UI stays responsive), regenerate, choose takes, and sync the
// Voiceover track. Generation of a line whose approved take still matches its text and settings is skipped.
import { create } from 'zustand';
import type { SoundPeaks } from '../../shared/audio';
import { appError, secondsToTicks, type MsApi, type ProjectDocument, type Result, type Take, type VoiceStatus } from '../../shared/schema';
import { parseScript } from '../../shared/text/khmer';
import { audioEngine } from '../audio/engine';
import { ask, type ConfirmRequest } from './confirmStore';
import { useProjectStore } from './projectStore';
import { toast } from './toastStore';
import { DEFAULT_PRESET, VOICE_PRESETS, cutBySync, editedVoices, lineStatus, mainVoice, newId, orderedLines, ownRecordings, referenceFor, shiftedBySync, syncProblem, syncRecordings, takesOf, voiceCommands } from './voiceCommands';

interface VoiceUi {
  status: VoiceStatus | null;
  running: boolean;
  queue: string[];
  current: string | null;
  progress: { stage: 'loading' | 'generating' | 'saving'; chunk: number; of: number } | null;
  errors: Record<string, string>;
  stopRequested: boolean;
}
export const useVoiceUi = create<VoiceUi>()(() => ({ status: null, running: false, queue: [], current: null, progress: null, errors: {}, stopRequested: false }));

function api(): MsApi | undefined {
  return typeof window !== 'undefined' ? window.msApi : undefined;
}
async function call<T>(f: (a: MsApi) => Promise<Result<T>>): Promise<Result<T>> {
  const a = api();
  if (!a) return { ok: false, error: appError('E_UNAVAILABLE', { message: 'The desktop bridge is not available.' }) };
  try {
    return await f(a);
  } catch {
    return { ok: false, error: appError('E_INTERNAL') };
  }
}
const store = () => useProjectStore.getState();

export async function refreshVoiceStatus(): Promise<void> {
  const r = await call((a) => a.voice.status());
  useVoiceUi.setState({ status: r.ok ? r.value : { engine: 'voxcpm2', state: 'unavailable', reason: r.error.message } });
}

let unsubscribe: (() => void) | null = null;
export function subscribeVoiceProgress(): () => void {
  if (!unsubscribe) {
    const off = api()?.voice.onProgress((e) => {
      if (useVoiceUi.getState().current === e.lineId) useVoiceUi.setState({ progress: { stage: e.stage, chunk: e.chunk, of: e.of } });
    });
    unsubscribe = () => {
      off?.();
      unsubscribe = null;
    };
  }
  return unsubscribe;
}

/** Makes sure the project has its narrator voice; returns its ID. */
export function ensureVoice(): string | null {
  const s = store();
  if (!s.doc) return null;
  const existing = mainVoice(s.doc);
  if (existing) return existing.id;
  const id = newId('v');
  s.apply('Add narrator voice', voiceCommands.ensureVoice({
    id,
    name: 'Khmer narrator',
    engine: 'voxcpm2',
    modelId: 'openbmb/VoxCPM2',
    modelVersion: '2.0.3',
    languages: ['km'],
    params: VOICE_PRESETS[DEFAULT_PRESET]!.params,
  }));
  return id;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Asks before `count` voices are lost, and again when more were generated while the question was open. True when the
 * user agrees and the same project is still open.
 */
async function agreeToLose(count: () => number, question: (n: number) => ConfirmRequest): Promise<boolean> {
  const { session } = store();
  for (let asked = count(); ; asked = count()) {
    if ((await ask(question(asked))) !== 'yes' || store().session !== session) return false;
    if (count() <= asked) return true;
  }
}
const yesNo = (yes: string): ConfirmRequest['buttons'] => [
  { label: 'Cancel', value: 'cancel', variant: 'ghost' },
  { label: yes, value: 'yes', variant: 'primary' },
];

/** The script's lines as new lines; asks first when lines with voices are replaced. Resolves to how many were imported. */
export async function importScript(raw: string, opts: { replace: boolean; createScenes: boolean }): Promise<number> {
  const lines = parseScript(raw);
  if (lines.length === 0) {
    toast({ tone: 'warning', title: 'No script lines found', detail: 'Paste one line per row, or label lines like "SCRIPT LINE 1: …".' });
    return 0;
  }
  const voices = () => Object.keys(store().doc?.entities.takes ?? {}).length;
  if (opts.replace && voices() > 0) {
    const agreed = await agreeToLose(voices, (n) => ({
      title: 'Replace the current lines?',
      body: `The current lines and their ${plural(n, 'generated voice')} are removed from this screen. The sound files stay in the Asset Library, and voices on the timeline stay there until the next sync. To keep the lines, cancel and untick “Replace current lines”. You can undo this.`,
      buttons: yesNo('Replace lines'),
    }));
    if (!agreed) return 0;
  }
  const voiceId = ensureVoice();
  if (!voiceId) return 0;
  store().apply(`Import ${lines.length} script line${lines.length === 1 ? '' : 's'}`, voiceCommands.importScript(lines, { voiceId, ...opts, sceneSeconds: 5, ids: () => newId('x') }));
  toast({ tone: 'success', title: `Imported ${lines.length} line${lines.length === 1 ? '' : 's'}` });
  return lines.length;
}

/** Lines that need audio: no approved take, or text or settings changed since it was made. */
export function pendingLineIds(): string[] {
  const doc = store().doc;
  return doc ? orderedLines(doc).filter((l) => lineStatus(doc, l) !== 'ready').map((l) => l.id) : [];
}

const SYNC_HINT = 'Use “Sync to scenes” to place them on the Voiceover track.';
/** What the "generated" message says next; the screen that last asked sets it. */
let doneHint = SYNC_HINT;

/** Queues lines; `force` regenerates even when the approved take still matches. */
export function generate(lineIds: string[], force = false, hint = SYNC_HINT): void {
  doneHint = hint;
  const ui = useVoiceUi.getState();
  const doc = store().doc;
  if (!doc) return;
  const wanted = lineIds.filter((id) => {
    const l = doc.entities.lines[id];
    return l && (force || lineStatus(doc, l) !== 'ready') && !ui.queue.includes(id) && ui.current !== id;
  });
  if (wanted.length === 0) {
    if (!ui.running) toast({ tone: 'info', title: 'Nothing to generate', detail: 'Every line already has an up-to-date take.' });
    return;
  }
  const errors = { ...ui.errors };
  for (const id of wanted) delete errors[id];
  useVoiceUi.setState({ queue: [...ui.queue, ...wanted], errors });
  if (!ui.running) void run();
}

export async function stopGeneration(): Promise<void> {
  const { projectId } = store();
  useVoiceUi.setState({ stopRequested: true, queue: [] });
  if (projectId) await call((a) => a.voice.cancel({ projectId }));
}

async function run(): Promise<void> {
  useVoiceUi.setState({ running: true, stopRequested: false });
  let done = 0;
  let failed = 0;
  try {
    for (;;) {
      const ui = useVoiceUi.getState();
      const lineId = ui.queue[0];
      if (!lineId || ui.stopRequested) break;
      useVoiceUi.setState({ queue: ui.queue.slice(1), current: lineId, progress: { stage: 'loading', chunk: 0, of: 0 } });
      const ok = await generateOne(lineId);
      if (ok) done++;
      else failed++;
      void refreshVoiceStatus();
    }
  } finally {
    const stopped = useVoiceUi.getState().stopRequested;
    useVoiceUi.setState({ running: false, current: null, progress: null, queue: [], stopRequested: false });
    void refreshVoiceStatus();
    if (stopped) toast({ tone: 'info', title: 'Generation stopped', detail: `${done} line${done === 1 ? '' : 's'} finished.` });
    else if (failed > 0) toast({ tone: 'warning', title: `Generated ${done} of ${done + failed} lines`, detail: 'The failed lines show the reason.' });
    else if (done > 0) toast({ tone: 'success', title: `Generated ${done} line${done === 1 ? '' : 's'}`, detail: doneHint });
  }
}

async function generateOne(lineId: string): Promise<boolean> {
  const s = store();
  const doc = s.doc;
  const line = doc?.entities.lines[lineId];
  const voice = line?.voiceId ? doc?.entities.voices[line.voiceId] : doc ? mainVoice(doc) : undefined;
  if (!doc || !s.projectId || !line || !voice) return false;
  const reference = referenceFor(doc, line);
  const params = voice.params;
  const text = line.text;
  const r = await call((a) => a.voice.generate({ projectId: s.projectId!, lineId, text, params, ...(reference ? { referenceAssetId: reference } : {}) }));
  if (!r.ok) {
    useVoiceUi.setState((u) => ({ errors: { ...u.errors, [lineId]: r.error.message } }));
    return false;
  }
  const after = store().doc;
  if (!after?.entities.lines[lineId]) return false; // the line was removed meanwhile; the file goes at the next save
  const n = takesOf(after, lineId).reduce((m, t) => Math.max(m, t.n), 0) + 1;
  const index = after.entities.lines[lineId]!.index + 1;
  const asset = { ...r.value.asset, name: `Line ${index} take ${n}.wav` };
  const take: Take = {
    id: newId('tk'),
    lineId,
    n,
    audioAssetId: asset.id,
    duration: asset.audio?.duration ?? secondsToTicks(r.value.chunks.reduce((a, c) => a + c.seconds, 0)),
    voiceId: voice.id,
    engine: 'voxcpm2',
    modelVersion: r.value.modelVersion,
    params,
    textSnapshot: text,
    chunks: r.value.chunks,
    device: r.value.device,
    ...(reference ? { referenceAssetId: reference } : {}),
    createdAt: new Date().toISOString(),
  };
  store().apply(`Generate line ${index} take ${n}`, voiceCommands.addTake(take, asset));
  store().setAvailability({ [asset.id]: 'ok' });
  return true;
}

/** Removes a line; asks first when it has voices. */
export async function removeLine(lineId: string): Promise<void> {
  const line = store().doc?.entities.lines[lineId];
  if (!line) return;
  const n = line.index + 1;
  const voices = () => {
    const doc = store().doc;
    return doc ? takesOf(doc, lineId).length : 0;
  };
  if (voices() > 0) {
    const agreed = await agreeToLose(voices, (count) => ({
      title: `Remove line ${n}?`,
      body: `Its ${plural(count, 'generated voice')} ${count === 1 ? 'is' : 'are'} removed too, also from the timeline. You can undo this, but once the project is saved and closed, the sound ${count === 1 ? 'file is' : 'files are'} gone.`,
      buttons: yesNo('Remove line'),
    }));
    if (!agreed) return;
  }
  store().apply(`Remove line ${n}`, voiceCommands.removeLine(lineId));
}

/** What a sync would take away, as a question, or null when nothing. */
function syncQuestion(doc: ProjectDocument, fitScenes: boolean, sounds: ReadonlyMap<string, SoundPeaks>): ConfirmRequest | null {
  const edited = editedVoices(doc, sounds);
  const { names, end } = cutBySync(doc, fitScenes);
  const shift = shiftedBySync(doc, fitScenes);
  const shifts = shift.voices + shift.scenes > 0;
  if (edited === 0 && names.length === 0 && !shifts) return null;
  const shown = names.slice(0, 3).map((n) => `“${n}”`).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '');
  return {
    title: edited === 0 && names.length === 0 ? 'Sync under a finished animation?' : `${[edited > 0 && `Reset ${plural(edited, 'edited voice')}`, names.length > 0 && `${edited > 0 ? 'cut' : 'Cut'} ${plural(names.length, 'sound')} to the new length`].filter(Boolean).join(' and ')}?`,
    body: [
      shifts && `Syncing ${[shift.voices > 0 && `moves ${plural(shift.voices, 'voice')}`, shift.scenes > 0 && `changes the length of ${plural(shift.scenes, 'scene')}`].filter(Boolean).join(' and ')}. The mouths, captions and movements stay where they are, so they no longer fit.`,
      edited > 0 && `You trimmed ${edited === 1 ? 'a voice' : `${edited} voices`} on the timeline, or changed the volume or fades. Syncing replaces the voices on the timeline with the current ones, at full length and normal volume.`,
      names.length > 0 && `The project becomes ${end} long, so the end of ${shown} is cut off.`,
      'You can undo this.',
    ].filter(Boolean).join(' '),
    buttons: yesNo('Sync anyway'),
  };
}

/** Places the chosen takes; asks first when edited voices would be reset or other sounds cut. */
export async function syncVoiceover(fitScenes: boolean): Promise<void> {
  const { session } = store();
  // Asked again when the project changed while the question was open, so what is done is what was agreed.
  for (let agreed: string | null = null; ; ) {
    const doc = store().doc;
    if (!doc || store().session !== session) return;
    const ready = orderedLines(doc).filter((l) => l.approvedTakeId).length;
    if (ready === 0) {
      toast({ tone: 'warning', title: 'No takes to place', detail: 'Generate the lines first.' });
      return;
    }
    const problem = syncProblem(doc, fitScenes);
    if (problem !== null) {
      toast({ tone: 'warning', title: 'Nothing was synced', detail: problem });
      return;
    }
    const sounds = await audioEngine.readSounds(session!, syncRecordings(doc), doc.settings.sampleRate).catch(() => new Map<string, SoundPeaks>());
    if (store().doc !== doc) continue;
    const question = syncQuestion(doc, fitScenes, sounds);
    if (question && question.body !== agreed) {
      if ((await ask(question)) !== 'yes') return;
      agreed = question.body;
      continue;
    }
    const kept = ownRecordings(doc);
    store().apply(fitScenes ? 'Sync voiceover and fit scenes' : 'Sync voiceover', voiceCommands.syncVoiceover({ fitScenes, trackId: newId('tr'), ids: () => newId('ac'), sounds }));
    const unheard = orderedLines(doc).filter((l) => l.approvedTakeId && !sounds.has(doc.entities.takes[l.approvedTakeId]!.audioAssetId)).length;
    const detail = [kept > 0 && `${plural(kept, 'recording')} of your own stayed in place.`, unheard > 0 && `${plural(unheard, 'voice')} could not be read, so the volume was not matched.`].filter(Boolean).join(' ');
    toast({ tone: 'success', title: `Placed ${plural(ready, 'take')} on the Voiceover track`, ...(detail ? { detail } : {}) });
    return;
  }
}

/** A take that looks rushed or cut, for review: more than 25 characters per second in any chunk [A]. */
export function suspectTake(t: Take): boolean {
  return (t.chunks ?? []).some((c) => c.seconds > 0 && c.chars / c.seconds > 25);
}
