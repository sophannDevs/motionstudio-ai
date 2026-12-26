// "Generate Animation" (STORY-08, STORY-09, DEV-286): a typed prompt becomes an animation on the timeline. Fixed
// rules only; no AI model reads the prompt. The prompt and the corrections stay here until the project closes, and are
// not saved in it. One step on the timeline is one undo step; new voices are made before it, one step each.
import { produce, type Draft } from 'immer';
import { create } from 'zustand';
import { buildPlan, clearTimeline, layOutPlan, plainPictures, PLAN_CHOICES, PLAN_LOOK, PLAN_MARK, type Box, type PlanChoices, type PlanInput } from '../../shared/commands';
import { findNamed, planKey, projectOffer, promptToPlan, type PictureRole, type Plan, type PlanStyle, type PromptPlan } from '../../shared/plan';
import { PLAIN_ENGINE, validateProject, type Asset, type ProjectDocument } from '../../shared/schema';
import { fontForScript } from '../../shared/text';
import { audioEngine } from '../audio/engine';
import { editorContext, measureText } from '../features/editor/stageContext';
import { loadFonts } from '../stage/fonts';
import { visiblePixelsOf } from '../stage/visiblePixels';
import { ask } from './confirmStore';
import { saveMadeImage } from './projectActions';
import { useProjectStore } from './projectStore';
import { generate as generateVoices, refreshVoiceStatus, useVoiceUi } from './voiceActions';
import { lineStatus, newId, orderedLines, scriptProblem, voiceCommands, type CastScript } from './voiceCommands';

export const GENERATE_LABEL = 'Generate animation';
const SAVE_LINES_LABEL = 'Save the lines of the prompt';

export type PromptJob = { phase: 'pictures' | 'voices' | 'building' };
interface PromptStudio {
  prompt: string;
  /** Which way of working is open in AI Studio; null: what the project was made with. */
  mode: 'prompt' | 'script' | null;
  said: Record<string, PictureRole>;
  /** Whom a word means, by the word: "king" → a character's name. */
  called: Record<string, string>;
  /** Parts of the prompt that are left out, by number. A changed prompt has other parts, so this is emptied then. */
  leftOut: readonly number[];
  choices: PlanChoices;
  job: PromptJob | null;
  problem: string | null;
  /** What the last press made: its history entries, what to tell the user, and, when it is finished, its style. */
  made: { first: number; last: number; warnings: string[]; style?: PlanStyle } | null;
}
const EMPTY: PromptStudio = { prompt: '', mode: null, said: {}, called: {}, leftOut: [], choices: PLAN_CHOICES, job: null, problem: null, made: null };
export const usePromptStudio = create<PromptStudio>()(() => EMPTY);

// Another project, or none, starts empty. "Save As" opens a copy, which has the same scenes, and the prompt stays.
useProjectStore.subscribe((s, was) => {
  if (s.session === was.session) return;
  const scenes = (d: ProjectDocument | null) => d?.order.scenes.join();
  if (s.doc !== null && was.doc !== null && scenes(s.doc) === scenes(was.doc)) {
    // A run for the old project stops by itself at its next check, and cannot clear this.
    const running = usePromptStudio.getState().job !== null;
    usePromptStudio.setState({ job: null, made: null, ...(running ? { problem: 'The project was saved under another name while the animation was being made. Press Generate Animation again.' } : {}) });
    return;
  }
  usePromptStudio.setState(EMPTY, true);
});

export const setPrompt = (prompt: string): void => usePromptStudio.setState((s) => (s.prompt === prompt ? s : { prompt, leftOut: [], problem: null }));

/** The first scene says that the project was made from a plan, so its lines are not taken for a script. */
export const madeFromPlan = (doc: ProjectDocument): boolean => doc.entities.scenes[doc.order.scenes[0] ?? '']?.description === PLAN_MARK;

/** A prompt may give words to a narrator before the project has one. */
function narratorNeeded(doc: ProjectDocument, prompt: string): boolean {
  return /\bnarrator\b/i.test(prompt) && !Object.values(doc.entities.characters).some((c) => planKey(c.name) === 'narrator');
}
const NARRATOR_ID = 'narrator-of-the-prompt';
const addNarrator = (id: string) => (d: Draft<ProjectDocument>) => {
  d.entities.characters[id] = { id, name: 'Narrator', kind: 'voiceOnly', speakerColor: '#A8A8AC' };
};

export type Read = PromptPlan & { offer: ReturnType<typeof projectOffer>; clear: boolean };
/** What the app understands of the prompt, with the user's corrections. The project is not changed. */
export function readForProject(doc: ProjectDocument, s: Pick<PromptStudio, 'prompt' | 'said' | 'called' | 'leftOut'> & { choices?: Pick<PlanChoices, 'style'> }): Read {
  const base = narratorNeeded(doc, s.prompt) ? produce(doc, addNarrator(NARRATOR_ID)) : doc;
  const offer = projectOffer(base, s.said);
  // Without a prototype: a person may be called "constructor".
  const aliases: Record<string, string[]> = Object.create(null) as Record<string, string[]>;
  for (const [word, person] of Object.entries(s.called)) if (offer.people.some((p) => p.name === person)) (aliases[person] ??= []).push(word);
  const r = promptToPlan(s.prompt, offer, aliases, new Set(s.leftOut), s.choices?.style);
  // A word the user settled stays in the list, so that it can be changed again.
  const settled = Object.entries(s.called).flatMap(([said, person]) => (!r.names.some((n) => n.said === said) && aliases[person] && new RegExp(`\\b${said}\\b`, 'i').test(s.prompt) ? [{ said, person, sure: true }] : []));
  return { ...r, names: [...settled, ...r.names], offer, clear: r.plan !== null && r.report.every((l) => l.result === 'understood' || l.leftOut === true) && r.names.every((n) => n.sure) };
}

const store = () => useProjectStore.getState();
const missingNow = () => new Set(Object.entries(store().availability).filter(([, v]) => v === 'missing').map(([k]) => k));

/** The plan's scenes and lines, with characters in place of names. */
function castOf(doc: ProjectDocument, plan: Plan): CastScript {
  const idOf = (name: string) => Object.values(doc.entities.characters).find((c) => planKey(c.name) === planKey(name))?.id ?? '';
  return { scenes: plan.shots.map((s) => ({ title: s.title, lines: s.beats.flatMap((b) => (b.do === 'say' ? [{ characterId: idOf(b.who), text: b.line }] : [])) })) };
}

/** Puts the plan's scenes and lines in the project on an empty timeline. A line with the same words keeps its voice. */
const saveLines = (plan: Plan, narrator: string | null) => (d: Draft<ProjectDocument>) => {
  if (narrator !== null) addNarrator(narrator)(d);
  clearTimeline()(d);
  for (const id of d.order.scenes) delete d.entities.scenes[id]?.description;
  voiceCommands.applyScript(castOf(d as ProjectDocument, plan), () => newId('x'), true)(d);
  const first = d.entities.scenes[d.order.scenes[0]!];
  if (first) first.description = PLAN_MARK;
};

type Plain = 'black' | 'white' | 'shade-black' | 'shade-white' | 'patch-black' | 'patch-white';
const isPlain = (a: Asset, name: string) => a.kind === 'image' && a.origin.kind === 'generated' && a.origin.engine === PLAIN_ENGINE && a.name.toLowerCase().startsWith(name);
/** A plain picture in one colour, a soft shade of it that begins clear at the top, or a soft patch that is clear at its edge: the project's own if it has one, or a new file. */
async function plainPicture(doc: ProjectDocument, color: Plain): Promise<Asset | string> {
  const gone = missingNow();
  const has = Object.values(doc.entities.assets).find((a) => isPlain(a, color) && !gone.has(a.id));
  if (has) return has;
  const png = await plainImages.make(color, Math.ceil(doc.settings.width / 8), Math.ceil(doc.settings.height / 8));
  const r = await saveMadeImage(color, png, 'plain');
  return r.ok ? r.value : r.error.message;
}
/** Held in an object so that component tests, which have no canvas, can replace it. */
export const plainImages = {
  async make(color: string, width: number, height: number): Promise<string> {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const g = c.getContext('2d');
    if (!g) throw new Error('A plain picture could not be made.');
    const shade = /^shade-(black|white)$/.exec(color)?.[1];
    const patch = /^patch-(black|white)$/.exec(color)?.[1];
    if (patch !== undefined) {
      // A rectangle with round corners and soft sides, clear before every edge: an oval would leave the first and last letters bare.
      const pixels = g.createImageData(width, height);
      const tone = patch === 'black' ? 0 : 255;
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const out = (((2 * x + 1) / width - 1) ** 4 + ((2 * y + 1) / height - 1) ** 4) ** 0.25;
          const soft = Math.min(1, Math.max(0, (1 - out) / 0.25));
          pixels.data.set([tone, tone, tone, Math.round(255 * 0.68 * soft * soft * (3 - 2 * soft))], (y * width + x) * 4);
        }
      g.putImageData(pixels, 0, 0);
    } else if (shade === undefined) g.fillStyle = color;
    else {
      const rgb = shade === 'black' ? '0,0,0' : '255,255,255';
      const soft = g.createLinearGradient(0, 0, 0, height);
      for (const [at, alpha] of [[0, 0], [0.25, 0.28], [0.5, 0.68], [0.7, 0.84], [1, 0.9]] as const) soft.addColorStop(at, `rgba(${rgb},${alpha})`);
      g.fillStyle = soft;
    }
    if (patch === undefined) g.fillRect(0, 0, width, height);
    const url = c.toDataURL('image/png');
    return url.slice(url.indexOf(',') + 1);
  },
};

/** Where every picture of the plan has something to see: sizes come from the drawing, not from its empty margin. */
async function visibleBoxes(doc: ProjectDocument, session: string, plan: Plan, said: Record<string, PictureRole>, poses: boolean): Promise<Map<string, Box>> {
  const offer = projectOffer(doc, said);
  const ids = new Set<string>();
  for (const p of plan.people) {
    const c = Object.values(doc.entities.characters).find((x) => planKey(x.name) === planKey(p.name));
    if (c?.imageAssetId !== undefined) ids.add(c.imageAssetId);
    for (const part of Object.values(c?.rig?.parts ?? {})) if (part.assetId !== undefined) ids.add(part.assetId);
    for (const set of Object.values(c?.rig?.swapSets ?? {})) for (const v of set.variants) if (v.id === set.defaultVariantId || (poses && set.slot === 'pose')) ids.add(v.assetId);
  }
  for (const s of plan.shots)
    for (const b of s.beats) {
      if (b.do !== 'show') continue;
      const hit = findNamed(offer.pictures.filter((p) => p.role === 'thing'), b.picture);
      if (hit.ok) for (const id of hit.value.assetIds) ids.add(id);
    }
  const out = new Map<string, Box>();
  // One after the other: a decoded picture can be large.
  for (const id of ids) {
    const asset = doc.entities.assets[id];
    const box = asset?.image?.hasAlpha ? (await visiblePixelsOf(session, asset))?.box : undefined;
    if (box) out.set(id, box);
  }
  return out;
}

const generatedIsNewest = () => {
  const { made } = usePromptStudio.getState();
  return made !== null && store().past.at(-1)?.id === made.last;
};
const holdsWork = (doc: ProjectDocument) => Object.values(doc.entities.layers).some((l) => l.kind !== 'camera') || Object.keys(doc.entities.audioClips).length > 0;

/** Whether everything on the timeline may go. Nothing is asked when it is exactly what the last press made. */
async function agreeToReplace(doc: ProjectDocument): Promise<boolean> {
  if (!holdsWork(doc) || generatedIsNewest()) return true;
  const answer = await ask({
    title: 'Replace the animation?',
    body: `${madeFromPlan(doc) ? 'The animation on the timeline was changed after it was generated.' : 'This project already has an animation on the timeline.'} Generating replaces all of it: layers, movements, captions, scenes and sounds on the timeline. Your pictures, characters and sound files stay. You can undo this.`,
    buttons: [
      { label: 'Cancel', value: 'cancel', variant: 'ghost' },
      { label: 'Replace it', value: 'yes', variant: 'primary' },
    ],
  });
  return answer === 'yes';
}

const voicesDone = () =>
  new Promise<void>((resolve) => {
    if (!useVoiceUi.getState().running) return resolve();
    const off = useVoiceUi.subscribe((s) => {
      if (s.running) return;
      off();
      resolve();
    });
  });

/** Goes back to before the last press, through every step it made. Later changes by hand are not touched. */
export function undoGenerated(): boolean {
  const { made } = usePromptStudio.getState();
  if (!made || !generatedIsNewest()) return false;
  while (store().past.some((e) => e.id === made.first)) store().undo();
  usePromptStudio.setState({ made: null });
  return true;
}

/**
 * Makes the animation from the prompt. Resolves to true when it is on the timeline. After every wait the project is
 * looked at again: when it was closed, or changed by hand, the work stops and nothing more is written.
 */
export async function generateAnimation(): Promise<boolean> {
  const ui = usePromptStudio.getState();
  const start = store();
  if (ui.job || !start.doc || !start.session) return false;
  if (useVoiceUi.getState().running) {
    usePromptStudio.setState({ problem: 'Voices are being generated. Wait for them to finish, or stop them.' });
    return false;
  }
  const { session } = start;
  const { choices, said } = ui;
  const { plan } = readForProject(start.doc, ui);
  if (!plan) {
    usePromptStudio.setState({ problem: 'There is nothing to show yet. Look at the reasons in the list.' });
    return false;
  }
  if (!(await agreeToReplace(start.doc)) || store().session !== session || usePromptStudio.getState().job) return false;

  const here = () => store().session === session;
  let first: number | null = null;
  let revision = store().revision;
  const stop = (problem: string | null): false => {
    if (here()) usePromptStudio.setState({ job: null, problem });
    return false;
  };
  const moved = () => !here() || store().revision !== revision;
  const CHANGED = 'The project was changed while the animation was being made. Press Generate Animation again.';
  usePromptStudio.setState({ job: { phase: 'pictures' }, problem: null });

  try {
    const before = store().doc!;
    const narrator = narratorNeeded(before, ui.prompt) ? newId('ch') : null;
    const lines = saveLines(plan, narrator);
    const cleared = produce(before, (d) => {
      if (narrator !== null) addNarrator(narrator)(d);
      clearTimeline()(d);
    });
    const refused = scriptProblem(cleared, castOf(cleared, plan), true);
    if (refused !== null) return stop(refused);

    const need = plainPictures(plan, choices);
    const made: PlanInput['made'] = {};
    for (const color of ['black', 'white'] as const) {
      if (!need[color]) continue;
      const got = await plainPicture(before, color);
      if (typeof got === 'string') return stop(`The plain picture for fades and captions could not be saved. ${got}`);
      made[color] = got;
    }
    if (need.shade) {
      const got = await plainPicture(before, choices.captionColor === 'white' ? 'shade-black' : 'shade-white');
      if (typeof got === 'string') return stop(`The soft shade behind the captions could not be saved. ${got}`);
      made.shade = got;
    }
    if (need.patch) {
      const got = await plainPicture(before, choices.captionColor === 'white' ? 'patch-black' : 'patch-white');
      if (typeof got === 'string') return stop(`The soft patch behind the words could not be saved. ${got}`);
      made.patch = got;
    }
    const visible = await visibleBoxes(cleared, session, plan, said, need.patch);
    await Promise.all(plan.shots.flatMap((s) => s.beats.flatMap((b) => (b.do === 'say' ? [b.line] : b.do === 'label' ? [b.text] : []))).map((value) => loadFonts({ fontFamily: fontForScript(value) ?? 'Inter', fontSize: 48, value })));
    if (moved()) return stop(CHANGED);

    const assemble = async (doc: ProjectDocument): Promise<{ recipe: (d: Draft<ProjectDocument>) => void; warnings: string[] } | string> => {
      // Read with still mouths too: the voices are brought to one level.
      const takes = orderedLines(doc).flatMap((l) => (l.approvedTakeId ? [doc.entities.takes[l.approvedTakeId]!.audioAssetId] : []));
      const sounds = takes.length > 0 ? await audioEngine.readSounds(session, takes, doc.settings.sampleRate).catch(() => new Map()) : new Map();
      const missing = missingNow();
      const r = layOutPlan(doc, { ...choices, plan, said, visible, sounds, made, measure: measureText, context: editorContext(missing) });
      if (!r.ok) return r.reason;
      const gone = [...r.layout.assets].find((id) => missing.has(id));
      if (gone !== undefined) return `The file “${doc.entities.assets[gone]?.name ?? gone}” is missing. Relink it in the Asset Library.`;
      return { recipe: buildPlan(r.layout, () => newId('x')), warnings: r.layout.warnings };
    };
    /** The whole result on a copy first: a project that could not be saved is never made. */
    const check = (doc: ProjectDocument): string | null => {
      const v = validateProject(doc);
      if (!v.ok) return `The animation would not make a valid project: ${v.problems[0]?.message ?? 'unknown problem'}.`;
      const size = new TextEncoder().encode(JSON.stringify(doc)).length;
      return size > PLAN_LOOK.projectBytes ? `The project would be ${Math.ceil(size / 1024 / 1024)} MB, and the limit is ${PLAN_LOOK.projectBytes / 1024 / 1024} MB. Use a shorter prompt, or fewer pictures that repeat.` : null;
    };

    const saved = produce(before, lines);
    const wanting = orderedLines(saved).filter((l) => lineStatus(saved, l) !== 'ready');
    if (wanting.length === 0) {
      usePromptStudio.setState({ job: { phase: 'building' } });
      // The lines are written once on a copy, and the same copy is what is applied: IDs are made only once.
      const built = await assemble(saved);
      if (typeof built === 'string') return stop(built);
      if (moved()) return stop(CHANGED);
      const result = produce(saved, built.recipe);
      const problem = check(result);
      if (problem !== null) return stop(problem);
      if (!store().apply(GENERATE_LABEL, replaceWith(result))) return stop('Nothing changed.');
      return finish(store().lastApplied!, store().lastApplied!, built.warnings);
    }

    // New lines need voices. They are saved first, because a voice belongs to a line of the project.
    await refreshVoiceStatus();
    if (moved()) return stop(CHANGED);
    const ready = useVoiceUi.getState().status?.state;
    const canSpeak = ready !== undefined && ready !== 'unavailable';
    if (!canSpeak) {
      const answer = await ask({
        title: 'Make it without new voices?',
        body: `${wanting.length === 1 ? 'One line has' : `${wanting.length} lines have`} no voice, and the voice tool is not ready. The words can be shown as captions, without sound.`,
        buttons: [
          { label: 'Cancel', value: 'cancel', variant: 'ghost' },
          { label: 'Captions only', value: 'yes', variant: 'primary' },
        ],
      });
      if (answer !== 'yes') return stop(null);
      if (moved()) return stop(CHANGED);
    }
    // A plan that cannot be built is refused before anything is saved.
    const trial = await assemble(saved);
    if (typeof trial === 'string') return stop(trial);
    if (moved()) return stop(CHANGED);
    if (!store().apply(SAVE_LINES_LABEL, replaceWith(saved))) return stop('Nothing changed.');
    first = store().lastApplied!;
    usePromptStudio.setState({ made: { first, last: first, warnings: [] } });
    if (canSpeak) {
      usePromptStudio.setState({ job: { phase: 'voices' } });
      generateVoices(wanting.map((l) => l.id), false, 'Now the animation is made.');
      await voicesDone();
      if (!here()) return false;
    }
    const now = store().doc!;
    const text = (d: ProjectDocument) => JSON.stringify([d.order, orderedLines(d).map((l) => [l.id, l.text, l.sceneId]), Object.keys(d.entities.layers)]);
    if (text(now) !== text(saved)) return stop(CHANGED);
    revision = store().revision;
    const silent = orderedLines(now).filter((l) => lineStatus(now, l) !== 'ready').length;
    if (canSpeak && silent > 0) {
      const answer = await ask({
        title: `${silent === 1 ? 'One line has' : `${silent} lines have`} no voice`,
        body: 'The voice tool stopped or could not make every voice. You can finish the animation, with only the words for those lines, or go back to how the project was.',
        buttons: [
          { label: 'Go back', value: 'back', variant: 'ghost' },
          { label: 'Finish without them', value: 'yes', variant: 'primary' },
        ],
      });
      if (!here()) return false;
      if (answer !== 'yes') {
        usePromptStudio.setState({ made: { first, last: store().past.at(-1)!.id, warnings: [] } });
        if (!moved()) undoGenerated();
        return stop(null);
      }
      if (moved()) return stop(CHANGED);
    }
    usePromptStudio.setState({ job: { phase: 'building' } });
    const built = await assemble(now);
    if (typeof built === 'string') return stop(built);
    if (moved()) return stop(CHANGED);
    const result = produce(now, built.recipe);
    const problem = check(result);
    if (problem !== null) return stop(problem);
    if (!store().apply(GENERATE_LABEL, replaceWith(result))) return stop('Nothing changed.');
    return finish(first, store().lastApplied!, built.warnings);
  } catch (e) {
    return stop(`The animation could not be made. ${e instanceof Error ? e.message : ''}`.trim());
  }

  function finish(from: number, last: number, warnings: string[]): true {
    const { doc } = store();
    // A plain picture joins the project now; its file is there.
    const plain = Object.values(doc!.entities.assets).filter((a) => a.origin.kind === 'generated' && a.origin.engine === PLAIN_ENGINE);
    const unknown = plain.filter((a) => store().availability[a.id] === undefined);
    if (unknown.length > 0) store().setAvailability(Object.fromEntries(unknown.map((a) => [a.id, 'ok' as const])));
    usePromptStudio.setState({ job: null, problem: null, made: { first: from, last, warnings, style: choices.style } });
    return true;
  }
}

/** Takes over the parts of a finished copy that differ, as one step. */
const replaceWith = (next: ProjectDocument) => (d: Draft<ProjectDocument>) => {
  const e = d.entities as Record<string, Record<string, unknown>>;
  for (const [kind, map] of Object.entries(next.entities) as [string, Record<string, unknown>][]) {
    const own = (e[kind] ??= {});
    for (const id of Object.keys(own)) if (!Object.hasOwn(map, id)) delete own[id];
    const before = useProjectStore.getState().doc!.entities as unknown as Record<string, Record<string, unknown>>;
    for (const [id, value] of Object.entries(map)) if (before[kind]?.[id] !== value) own[id] = value;
  }
  d.order = next.order as Draft<ProjectDocument>['order'];
  if (next.range) d.range = next.range;
  else delete d.range;
};
