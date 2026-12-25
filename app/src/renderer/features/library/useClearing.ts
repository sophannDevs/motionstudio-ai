// The work behind "Clear plain backgrounds" (ASSET-07, DEV-242): which pictures can be cleared, one checked at a time,
// and clearing them, one at a time. The project changes once, at the end, so a batch is one undo step. The rule itself
// is in shared/character/clearBackground.ts.
import { useEffect, useRef, useState } from 'react';
import { CLEAR_DEFAULTS, clearBackground, type ClearResult, type ClearSettings, type Pixels, type Point } from '../../../shared/character';
import { addClearedImages, assetUses, clearedLabel, fitsOriginal, type ClearedImage } from '../../../shared/commands';
import { CUT_OUT_ENGINE, type Asset } from '../../../shared/schema';
import { commandToast, errorText, saveMadeImage, stillOpen } from '../../state/projectActions';
import { useProjectStore } from '../../state/projectStore';
import { cutImages } from '../characters/cutout/cutImages';
import { framedSize } from '../characters/cutout/useCutOut';
import { mediaUrl } from '../characters/parts';

/** A slider that is being dragged asks for no new check before it rests this long [A]. */
const REST_MS = 120;
const NO_SPOTS: readonly Point[] = [];
/** Main refuses more than 20 messages a second, which small pictures can reach; then it is asked again, as an import does. */
const RETRY_MS = 250;
const RETRIES = 20;

/** What was found out about a picture at its present settings. */
export type Found =
  | { kind: 'ready' | 'look'; share: number; smaller: boolean; fits: boolean }
  | { kind: 'notPlain' | 'checkerboard' | 'alreadyClear' | 'nothingLeft' | 'cutOut' | 'missing' | 'damaged' };
export type Values = Pick<ClearSettings, 'tolerance' | 'trim'>;
export interface View {
  id: string;
  /** Null when the picture cannot be opened. */
  source: Pixels | null;
  /** Null when the picture cannot be cleared. */
  cleared: Pixels | null;
}
interface Picture {
  id: string;
  pixels: Pixels;
  /** The decoded picture was larger than a made picture may be. */
  smaller: boolean;
}

const assetOf = (id: string): Asset | undefined => useProjectStore.getState().doc?.entities.assets[id];
const isMissing = (id: string) => !assetOf(id) || assetOf(id)!.placeholder === true || useProjectStore.getState().availability[id] === 'missing';
/** Its parts and its drawing must stay the same size and stay the tool's own, or the character cannot be cut any more. */
const fromCutOut = (id: string) => {
  const o = assetOf(id)?.origin;
  return o?.kind === 'generated' && o.engine === CUT_OUT_ENGINE;
};
const plural = (n: number) => `${n} background${n === 1 ? '' : 's'}`;

async function open(session: string, id: string): Promise<Picture> {
  const image = await cutImages.open(mediaUrl(session, id));
  const all = { x: 0, y: 0, width: image.width, height: image.height };
  const { width, height } = framedSize(all);
  return { id, pixels: image.read(all, width, height), smaller: width !== image.width || height !== image.height };
}

function foundIn(p: Picture, r: ClearResult): Found {
  if (r.kind === 'cleared') return { kind: r.look ? 'look' : 'ready', share: r.share, smaller: p.smaller, fits: fitsOriginal(assetOf(p.id), p.pixels) };
  if (r.kind === 'notPlain') return { kind: r.checkerboard ? 'checkerboard' : 'notPlain' };
  return { kind: r.kind };
}

export function useClearing(ids: readonly string[], onDone: (made: Asset[]) => void) {
  const session = useProjectStore((s) => s.session)!;
  const [selected, setSelected] = useState(ids[0]!);
  const [common, setCommon] = useState<Values>(CLEAR_DEFAULTS);
  const [own, setOwn] = useState<Readonly<Record<string, Values>>>({});
  const [spots, setSpots] = useState<Readonly<Record<string, readonly Point[]>>>({});
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [checks, setChecks] = useState<Readonly<Record<string, { key: string; found: Found }>>>({});
  const [view, setView] = useState<View | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<Readonly<Record<string, string>>>({});
  const [progress, setProgress] = useState<{ done: number; total: number; stopping: boolean } | null>(null);
  /** The picture shown, kept open so that a slider does not read its file again. Only one: they are large. */
  const kept = useRef<Picture | null>(null);
  const stopped = useRef(false);
  /** The last run was stopped before its end. */
  const [cutShort, setCutShort] = useState(false);
  /** Everything cleared since the window opened, in all runs. */
  const allMade = useRef<Asset[]>([]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const valuesOf = (id: string): Values => own[id] ?? common;
  const settingsOf = (id: string): ClearSettings => ({ ...valuesOf(id), spots: spots[id] ?? NO_SPOTS });
  const keyOf = (id: string) => JSON.stringify(settingsOf(id));
  const waiting = ids.filter((id) => !done.has(id) && checks[id]?.key !== keyOf(id));
  const foundOf = (id: string): Found | null => checks[id]?.found ?? null;
  const canClear = (id: string) => !done.has(id) && ['ready', 'look'].includes(foundOf(id)?.kind ?? '');
  const chosen = ids.filter((id) => canClear(id) && !skipped.has(id));

  // One picture is checked at a time, the one shown first. A newer setting makes the check that is running worthless.
  const next = progress ? undefined : waiting.includes(selected) || view?.id !== selected ? selected : waiting[0];
  const nextKey = next === undefined ? '' : keyOf(next);
  useEffect(() => {
    if (next === undefined) return;
    let old = false;
    const settings = settingsOf(next);
    const show = (found: Found, picture: Picture | null, cleared: Pixels | null) => {
      if (old || !alive.current) return;
      setChecks((c) => ({ ...c, [next]: { key: nextKey, found } }));
      if (next !== selected) return;
      kept.current = picture;
      setView({ id: next, source: picture?.pixels ?? null, cleared });
    };
    const check = async () => {
      if (isMissing(next)) return show({ kind: 'missing' }, null, null);
      try {
        const picture = kept.current?.id === next ? kept.current : await open(session, next);
        if (old) return;
        if (fromCutOut(next)) return show({ kind: 'cutOut' }, picture, null);
        const r = clearBackground(picture.pixels, settings);
        show(foundIn(picture, r), picture, r.kind === 'cleared' ? r.pixels : null);
      } catch {
        show({ kind: 'damaged' }, null, null);
      }
    };
    const wait = setTimeout(() => void check(), checks[next] ? REST_MS : 0);
    return () => {
      old = true;
      clearTimeout(wait);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, nextKey, selected, session]);

  /** For all pictures, only the slider that was moved changes: what a picture was given on its own otherwise stays. */
  const change = (patch: Partial<Values>, everywhere: boolean) => {
    if (!everywhere) return setOwn((o) => ({ ...o, [selected]: { ...valuesOf(selected), ...patch } }));
    setCommon((v) => ({ ...v, ...patch }));
    setOwn((o) => Object.fromEntries(Object.entries(o).map(([id, v]) => [id, { ...v, ...patch }])));
  };
  /** False when nothing is left to clear at that point. */
  const addSpot = (at: Point): boolean => {
    const p = view?.id === selected ? view.cleared : null;
    if (!p || done.has(selected) || p.data[Math.floor(at.y) * p.width + Math.floor(at.x)]! >>> 24 === 0) return false;
    setSpots((s) => ({ ...s, [selected]: [...(s[selected] ?? NO_SPOTS), at] }));
    return true;
  };
  const undoSpot = () => setSpots((s) => ({ ...s, [selected]: (s[selected] ?? NO_SPOTS).slice(0, -1) }));
  const toggle = (id: string) =>
    canClear(id) &&
    setSkipped((s) => {
      const now = new Set(s);
      if (!now.delete(id)) now.add(id);
      return now;
    });
  const stop = () => {
    stopped.current = true;
    setProgress((p) => p && { ...p, stopping: true });
  };

  const save = async (name: string, png: string) => {
    let r = await saveMadeImage(clearedLabel(name), png, 'clearBackground');
    for (let n = 0; n < RETRIES && !r.ok && r.error.code === 'E_RATE' && alive.current; n++) {
      await new Promise((ok) => setTimeout(ok, RETRY_MS));
      r = await saveMadeImage(clearedLabel(name), png, 'clearBackground');
    }
    return r;
  };

  /**
   * Clears the chosen pictures and puts the finished ones into the project. True when nothing is left to look at here:
   * after a failure or Stop the settings and spots of the other pictures are still wanted.
   */
  const run = async (replace: boolean): Promise<boolean> => {
    if (progress || chosen.length === 0) return false;
    const made: ClearedImage[] = [];
    const problems: Record<string, string> = {};
    const total = chosen.length;
    let worked = 0;
    stopped.current = false;
    setFailed({});
    setCutShort(false);
    setProgress({ done: 0, total, stopping: false });
    for (const id of chosen) {
      if (stopped.current || !alive.current || !stillOpen(session)) break;
      try {
        const picture = kept.current?.id === id ? kept.current : await open(session, id);
        const r = clearBackground(picture.pixels, settingsOf(id));
        if (r.kind !== 'cleared') throw new Error('The picture has changed. Close this window and open it again.');
        const saved = await save(assetOf(id)?.name ?? '', await cutImages.encode(r.pixels));
        if (!saved.ok) throw new Error(errorText(saved.error));
        made.push({ originalId: id, asset: saved.value });
      } catch (e) {
        problems[id] = e instanceof Error && e.message ? e.message : 'The picture could not be cleared.';
      }
      worked++;
      if (alive.current) setProgress({ done: worked, total, stopping: stopped.current });
    }
    // Left meanwhile, or the project closed: main removes the files that nothing names.
    if (!alive.current || !stillOpen(session)) return true;
    const stoppedEarly = worked < total;
    const title = stoppedEarly ? `Stopped. ${made.length} of ${total} cleared.` : `Cleared ${plural(made.length)}`;
    if (made.length > 0) {
      const s = useProjectStore.getState();
      const other = replace ? made.filter((m) => !fitsOriginal(s.doc!.entities.assets[m.originalId], m.asset.image!) && assetUses(s.doc!, m.originalId).length > 0).length : 0;
      s.apply(`Clear ${plural(made.length)}`, addClearedImages(made, replace));
      s.setAvailability(Object.fromEntries(made.map((m) => [m.asset.id, 'ok' as const])));
      const detail = other === 0 ? {} : { detail: `${other === 1 ? '1 has' : `${other} have`} another size than the original, so your scenes keep the original.` };
      commandToast({ tone: stoppedEarly ? 'info' : 'success', title, ...detail });
      allMade.current.push(...made.map((m) => m.asset));
      onDone(allMade.current);
    }
    setCutShort(stoppedEarly);
    setDone((d) => new Set([...d, ...made.map((m) => m.originalId)]));
    setFailed(problems);
    setProgress(null);
    return Object.keys(problems).length === 0 && !stoppedEarly;
  };

  return {
    selected,
    setSelected,
    values: valuesOf(selected),
    change,
    spots: spots[selected]?.length ?? 0,
    addSpot,
    undoSpot,
    view: view?.id === selected ? view : null,
    foundOf,
    isDone: (id: string) => done.has(id),
    failed,
    cutShort,
    canClear,
    isSkipped: (id: string) => skipped.has(id),
    toggle,
    chosen,
    /** Its state is not known yet at the present settings. */
    isChecking: (id: string) => waiting.includes(id),
    checking: waiting.length,
    progress,
    run,
    stop,
    /** Something here would be lost by closing. */
    touched: common !== CLEAR_DEFAULTS || Object.keys(own).length > 0 || Object.values(spots).some((s) => s.length > 0) || skipped.size > 0,
  };
}
export type Clearing = ReturnType<typeof useClearing>;
