// The Cut out tab's work for one character (CHAR-10; DEV-211): what can be cut, loading it, the tool's undo, and Apply.
// The project does not change before Apply; Apply saves the changed images one after another and then makes one
// project undo step.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useLeaveGuard } from '../../../nav';
import { useProjectStore } from '../../../state/projectStore';
import { commandToast, errorText, redoProject, saveMadeImage, undoProject } from '../../../state/projectActions';
import { takeUndo } from '../../../state/undoTarget';
import { newId } from '../../editor/editorActions';
import { cutOut, cutOutProblem, type CutOut } from '../../../../shared/commands';
import { CutWork, type CutResult, type Rect, type StartPart } from '../../../../shared/character';
import { CUT_OUT_ENGINE, MADE_IMAGE_LIMITS, type Asset, type ProjectDocument } from '../../../../shared/schema';
import { rigMatrices, type Character } from '../../../../shared/evaluator';
import { mediaUrl } from '../parts';
import { cutImages, type OpenedImage } from './cutImages';

export type CutState =
  | { kind: 'loading' }
  /** Built from images of its own, so there is no single drawing to cut. */
  | { kind: 'separate' }
  | { kind: 'missing'; name: string; assetId?: string }
  | { kind: 'failed'; reason: string }
  /** `image` and `box`: only before the first Apply, while the frame can still change. */
  | { kind: 'ready'; work: CutWork | null; image?: OpenedImage; box?: Rect; firstBox?: Rect };

const made = (a: Asset | undefined): boolean => a?.origin.kind === 'generated' && a.origin.engine === CUT_OUT_ENGINE;

/** Whether the character has no framed drawing yet, has one, or was built from separate images. */
export function cutKind(doc: ProjectDocument, c: Character): 'new' | 'framed' | 'separate' {
  const source = c.imageAssetId !== undefined ? doc.entities.assets[c.imageAssetId] : undefined;
  if (c.kind === 'static' || !c.rig) return 'new';
  const parts = Object.values(c.rig.parts);
  const cut = (assetId: string | undefined) => {
    const a = assetId !== undefined ? doc.entities.assets[assetId] : undefined;
    return made(a) && a!.image?.width === source?.image?.width && a!.image?.height === source?.image?.height;
  };
  if (made(source) && parts.some((p) => cut(p.assetId))) return 'framed';
  return parts.length === 1 && parts[0]!.assetId !== undefined && parts[0]!.assetId === c.imageAssetId ? 'new' : 'separate';
}

/** The size a framed drawing is saved at: its own, or smaller when a side is over the limit. */
export function framedSize(box: Rect): { width: number; height: number } {
  const k = Math.min(1, MADE_IMAGE_LIMITS.maxSide / Math.max(box.width, box.height));
  return { width: Math.max(1, Math.round(box.width * k)), height: Math.max(1, Math.round(box.height * k)) };
}

/** History entries made by Apply. Undo and Redo reach through to them when the tool itself has nothing to undo. */
const applied = new Set<number>();

const sameBox = (a: Rect | undefined, b: Rect | undefined) => a?.x === b?.x && a?.y === b?.y && a?.width === b?.width && a?.height === b?.height;

/** A value as text that does not depend on the order of its keys: a project read from disk has them in another order. */
const sorted = (v: unknown): string =>
  JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)) ?? '';

/** An image record that stands in for one not saved yet, to check a plan or to draw a pose. */
export const standIn = (id: string, width: number, height: number): Asset => ({
  id: `unsaved_${id}`,
  kind: 'image',
  name: id,
  storage: 'copied',
  path: `assets/images/unsaved_${id}.png`,
  sizeBytes: 1,
  sha256: '0'.repeat(64),
  mime: 'image/png',
  image: { width, height, hasAlpha: true },
  origin: { kind: 'generated', engine: CUT_OUT_ENGINE },
  importedAt: '1970-01-01T00:00:00.000Z',
});

const command = (r: CutResult, rootPartId: string, asset: (partId: string) => Asset, source?: Asset): CutOut => ({
  rootPartId,
  parts: r.parts.map(({ needsImage, ...p }) => ({ ...p, ...(needsImage ? { asset: asset(p.id) } : {}) })),
  removed: r.removed,
  order: r.order,
  ...(source ? { source } : {}),
});

export function useCutOut(c: Character) {
  const doc = useProjectStore((s) => s.doc)!;
  const session = useProjectStore((s) => s.session)!;
  const past = useProjectStore((s) => s.past);
  const future = useProjectStore((s) => s.future);
  const [state, setState] = useState<CutState>({ kind: 'loading' });
  const [version, changed] = useReducer((n: number) => n + 1, 0);
  const [applying, setApplying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [outside, setOutside] = useState(false);
  const rootId = useRef('');

  const kind = cutKind(doc, c);
  // Every image this tab reads, with its content: a change outside the tool, or a file found again, loads it anew.
  const images = [c.imageAssetId, ...Object.values(c.rig?.parts ?? {}).map((p) => p.assetId)].filter((x) => x !== undefined);
  const files = useProjectStore((s) => images.map((id) => `${id}/${s.doc?.entities.assets[id]?.sha256 ?? ''}/${s.availability[id] ?? 'ok'}`).join('\n')); // an image just made has no entry yet
  const base = useRef({ rig: c.rig, image: c.imageAssetId, files });

  const work = state.kind === 'ready' ? state.work : null;
  const reframed = state.kind === 'ready' && !sameBox(state.box, state.firstBox);
  const changes = (work?.changes ?? 0) + (reframed ? 1 : 0);
  const now = useRef({ changes, applying });
  now.current = { changes, applying };
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadId = useRef(0);
  const load = useCallback(async () => {
    const id = ++loadId.current;
    const { doc, availability } = useProjectStore.getState();
    const c1 = doc?.entities.characters[c.id];
    if (!doc || !c1) return;
    base.current = { rig: c1.rig, image: c1.imageAssetId, files };
    setOutside(false);
    setProblem(null);
    // At once: the old work may not be changed or applied while the images are read.
    setState({ kind: 'loading' });
    const kind = cutKind(doc, c1);
    if (kind === 'separate') return setState({ kind: 'separate' });
    const wanted = [c1.imageAssetId, ...(kind === 'framed' ? Object.values(c1.rig!.parts).map((p) => p.assetId) : [])].filter((x) => x !== undefined);
    const gone = c1.imageAssetId === undefined ? '' : wanted.find((x) => availability[x] === 'missing' || !doc.entities.assets[x] || doc.entities.assets[x]!.placeholder);
    if (gone !== undefined) return setState({ kind: 'missing', name: doc.entities.assets[gone]?.name ?? 'The image', ...(doc.entities.assets[gone] ? { assetId: gone } : {}) });
    const show = (s: CutState) => {
      if (id === loadId.current && alive.current) setState(s);
    };
    try {
      const image = await cutImages.open(mediaUrl(session, c1.imageAssetId!));
      const all = { x: 0, y: 0, width: image.width, height: image.height };
      if (kind === 'new') {
        rootId.current = Object.keys(c1.rig?.parts ?? {})[0] ?? newId('part');
        const box = image.autoFrame() ?? all;
        return show({ kind: 'ready', work: null, image, box, firstBox: box });
      }
      const source = image.read(all, all.width, all.height);
      const start: StartPart[] = [];
      const poses = rigMatrices(c1.rig!, undefined, 0);
      for (const partId of c1.rig!.drawOrder) {
        const p = c1.rig!.parts[partId];
        if (!p) continue;
        const part = { id: p.id, name: p.name, ...(p.parentId !== undefined ? { parentId: p.parentId } : {}), joint: { ...p.pivot }, overlap: 0, pose: poses.get(p.id)!.map((v) => (Math.round(v * 1000) || 0) / 1000).join(' ') };
        const asset = p.assetId !== undefined ? doc.entities.assets[p.assetId] : undefined;
        const pic = made(asset) ? await cutImages.open(mediaUrl(session, asset!.id)) : undefined;
        if (pic && pic.width === source.width && pic.height === source.height) start.push({ part, data: pic.read(all, all.width, all.height).data });
        else start.push({ part: { ...part, locked: p.swapSetId !== undefined ? 'It shows a set of images.' : 'It has an image of its own.' } });
      }
      show({ kind: 'ready', work: new CutWork(source, start, false) });
    } catch (e) {
      show({ kind: 'failed', reason: e instanceof Error && e.message ? e.message : 'The image could not be opened.' });
    }
  }, [c.id, session, files]);

  /** Set by Apply: the saved files must be read back, even when the rig is the same as before. */
  const readBack = useRef(false);
  useEffect(() => {
    if (readBack.current && !now.current.applying) {
      readBack.current = false;
      return void load();
    }
    const same = base.current.rig === c.rig && base.current.image === c.imageAssetId && base.current.files === files && loadId.current > 0;
    if (same || now.current.applying) return;
    // Save As loads the same project anew. The character is the same, so the work stays and can still be applied.
    const { rig, image, files: read } = base.current;
    if (loadId.current > 0 && image === c.imageAssetId && read === files && sorted(rig) === sorted(c.rig)) {
      base.current = { rig: c.rig, image, files };
      return;
    }
    if (now.current.changes > 0) setOutside(true);
    else void load();
  }, [c.rig, c.imageAssetId, files, load, applying]);

  /** Changes the frame. Only before anything has been cut. */
  const setBox = (box: Rect) => setState((s) => (s.kind === 'ready' && s.image && (s.work?.changes ?? 0) === 0 ? { ...s, box, work: null } : s));
  /** Cuts the framed drawing out of the picture as one part, Body. */
  const startCutting = () => {
    if (state.kind !== 'ready' || state.work || !state.image || !state.box) return;
    const { width, height } = framedSize(state.box);
    try {
      const source = state.image.read(state.box, width, height);
      const body = Object.values(c.rig?.parts ?? {})[0];
      setState({ ...state, work: new CutWork(source, [{ part: { id: rootId.current, name: body?.name ?? 'Body', joint: null, overlap: 0 }, data: source.data.slice() }], true) });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The image could not be read.');
    }
  };
  /** Drops every cut so that the drawing can be framed again. */
  const frameAgain = () => setState((s) => (s.kind === 'ready' && s.image ? { ...s, work: null } : s));

  const apply = async () => {
    if (!work || applying) return;
    setProblem(null);
    const { width, height } = work;
    const r = work.result();
    const dry = command(r, rootId.current, (id) => standIn(id, width, height), work.isNew ? standIn('source', width, height) : undefined);
    const refused = cutOutProblem(doc, c.id, dry);
    if (refused) return setProblem(refused);
    const projectId = useProjectStore.getState().projectId;
    const from = base.current;
    setApplying(true);
    try {
      let source: Asset | undefined;
      const save = async (label: string, id: string | null) => {
        const pixels = id === null ? work.source : r.images.get(id)!;
        if (source && pixels === work.source) return source;
        const saved = await saveMadeImage(label, await cutImages.encode(pixels));
        if (!saved.ok) throw new Error(errorText(saved.error));
        return saved.value;
      };
      if (work.isNew) source = await save(`${c.name} drawing`, null);
      const assets = new Map<string, Asset>();
      for (const p of r.parts) if (p.needsImage) assets.set(p.id, await save(`${c.name} ${work.parts[p.id]?.name ?? ''}`.trim(), p.id));
      const s = useProjectStore.getState();
      const c2 = s.doc?.entities.characters[c.id];
      // The files stay unused, and go when the project closes.
      if (!alive.current) return;
      if (s.projectId !== projectId) throw new Error('The project was saved under another name meanwhile. Apply again.');
      if (!s.doc || !c2 || c2.rig !== from.rig || c2.imageAssetId !== from.image) throw new Error('The character changed while the images were being saved.');
      const input = command(r, rootId.current, (id) => assets.get(id)!, source);
      const late = cutOutProblem(s.doc, c.id, input);
      if (late) throw new Error(late);
      const loose = work.partsWithoutJoint().map((p) => p.name);
      if (!s.apply(`Cut out “${c.name}”`, cutOut(c.id, input))) throw new Error('Nothing was changed.');
      const entry = useProjectStore.getState().lastApplied;
      if (entry !== null) applied.add(entry);
      // Read back from the saved files, so what is shown is what was kept.
      readBack.current = true;
      setState({ kind: 'loading' });
      commandToast({
        tone: loose.length > 0 ? 'warning' : 'success',
        title: `Cut out “${c.name}”`,
        detail: loose.length > 0 ? `No joint yet: ${loose.join(', ')}. A part without a joint turns about its centre.` : 'Save the project to keep it.',
      });
    } catch (e) {
      if (alive.current) setProblem(e instanceof Error && e.message ? e.message : 'The cut could not be saved.');
    } finally {
      if (alive.current) setApplying(false);
    }
  };

  useLeaveGuard(changes > 0 || applying, { title: 'Leave Cut out?', body: 'Your cuts have not been applied yet. If you leave, they are lost.' });

  // Undo and Redo act on this tool while it is open (CHAR-10 AC3). With nothing of its own on either side, they reach
  // the last Apply, and nothing older: the project's other steps are undone outside the tool.
  const idle = !applying && !work?.undoLabel && !work?.redoLabel && !reframed;
  const top = past.at(-1);
  const next = future[0];
  const undoLabel = applying ? null : (work?.undoLabel ?? (idle && top && applied.has(top.id) ? top.label : null));
  const redoLabel = applying ? null : (work?.redoLabel ?? (idle && next && applied.has(next.id) ? next.label : null));
  // Where there is nothing to cut, the tool has no history and the project keeps its Undo. While the files are read
  // back after Apply it stays taken over, so that a second Undo cannot reach an older project step.
  const taken = state.kind === 'ready' || state.kind === 'loading';
  useEffect(
    () =>
      !taken ? undefined : takeUndo({
        undoLabel,
        redoLabel,
        holdsWork: !idle,
        undo: () => {
          if (undoLabel === null) return;
          if (work?.undoLabel) work.undo();
          else undoProject();
          changed();
        },
        redo: () => {
          if (redoLabel === null) return;
          if (work?.redoLabel) work.redo();
          else redoProject();
          changed();
        },
      }),
    [taken, idle, work, undoLabel, redoLabel],
  );

  return { state, kind, work, version, changed, changes, applying, problem, setProblem, outside, setBox, startCutting, frameAgain, apply, reload: load, undoLabel, redoLabel };
}
export type CutTool = ReturnType<typeof useCutOut>;
