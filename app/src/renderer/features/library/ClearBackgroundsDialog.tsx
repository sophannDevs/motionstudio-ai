// "Clear plain backgrounds" for the pictures ticked in the Library (ASSET-07, DEV-242; P16A_IMPORT_UI_PROPOSAL §4). It
// is a fixed colour rule, so nothing here says "AI". The originals are kept. The work itself is in useClearing.ts.
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { CLEAR_MAX } from '../../../shared/character';
import type { Asset } from '../../../shared/schema';
import { chordFromKey } from '../../../shared/shortcuts';
import { confirmLeave, useLeaveGuard } from '../../nav';
import { IS_MAC } from '../../shortcuts/platform';
import { useProjectStore } from '../../state/projectStore';
import { Button, Dialog, Icon, IconButton, ProgressBar } from '../../ui';
import { cx } from '../../ui/cx';
import { BACKGROUNDS, PixelCanvas, Viewport } from '../characters/cutout/CutCanvas';
import { mediaUrl } from '../characters/parts';
import { moveInList } from './moveInList';
import { useClearing, type Clearing, type Found, type View } from './useClearing';

/** Green shows what is left of a white outline. Like the white and the black it is a backdrop, not a design token. */
const SHOWN_ON = [...BACKGROUNDS, { id: 'green', label: 'Green', className: 'bg-[#00b140]' }] as const;
type ShownOn = (typeof SHOWN_ON)[number]['id'];

const NOT_PLAIN = 'The background is not one plain colour. Ask your image tool for a plain background, or erase it in the Cut out tab.';
const STATE: Record<Found['kind'], { word: string; why: string | null }> = {
  ready: { word: 'Ready', why: null },
  look: { word: 'Check', why: null },
  notPlain: { word: 'Not plain', why: NOT_PLAIN },
  checkerboard: { word: 'Checkerboard', why: `This looks like a painted checkerboard, not real transparency. ${NOT_PLAIN}` },
  alreadyClear: { word: 'Already clear', why: 'This picture already has a clear background.' },
  nothingLeft: { word: 'One colour', why: 'Everything in this picture has the background’s colour, so nothing would be left. Lower Tolerance, or undo the last spot.' },
  cutOut: { word: 'From Cut out', why: 'The Cut out tab made this picture. Clear its background there, so that the character can still be cut.' },
  missing: { word: 'Missing', why: 'The file of this picture is missing. Relink it in the Library first.' },
  damaged: { word: 'Cannot be opened', why: 'This picture could not be opened. The file may be damaged.' },
};

/** What to know about the picture shown, or null. */
function noteOn(found: Found | null, failed: string | undefined): string | null {
  if (failed) return `Not cleared: ${failed}`;
  if (!found) return null;
  if (found.kind !== 'ready' && found.kind !== 'look') return STATE[found.kind].why;
  const notes = [
    ...(found.kind === 'look' ? [`${found.share > 0.5 ? 'More than 95%' : 'Less than 5%'} of the picture would go. Look before you accept.`] : []),
    ...(found.smaller
      ? ['Larger than 2048 px, so the cleared picture is made smaller. It will not replace the original by itself.']
      : !found.fits
        ? ['The size of this photo was recorded before it was turned upright, so the cleared picture will not replace the original by itself.']
        : []),
  ];
  return notes.length > 0 ? notes.join(' ') : null;
}

export function ClearBackgroundsDialog({ ids, onDone, onClose }: { ids: readonly string[]; onDone: (made: Asset[]) => void; onClose: () => void }) {
  const id = useId();
  // The pictures ticked when the window opened: ticks may change behind it.
  const [pictures] = useState(ids);
  const c = useClearing(pictures, onDone);
  const session = useProjectStore((s) => s.session)!;
  const assets = useProjectStore((s) => s.doc?.entities.assets);
  const nameOf = (x: string) => assets?.[x]?.name ?? 'Deleted picture';
  const [open, setOpen] = useState(true);
  const [everywhere, setEverywhere] = useState(true);
  const [replace, setReplace] = useState(true);
  const running = c.progress !== null;

  useLeaveGuard(open && (c.touched || running), {
    title: 'Leave Clear plain backgrounds?',
    body: running ? 'Backgrounds are being cleared. If you leave now, none of them is added to the project.' : 'Nothing more is cleared, and the settings and spots you chose are lost.',
  });
  // First the dialog closes and gives the focus back, then it goes away.
  useEffect(() => {
    if (!open) onClose();
  }, [open, onClose]);
  const askToClose = async () => {
    if (!running && (!c.touched || (await confirmLeave()))) setOpen(false);
  };
  const run = async () => {
    if (await c.run(replace)) setOpen(false);
  };

  const failures = pictures.filter((x) => c.failed[x] !== undefined);
  const n = c.chosen.length;
  const kept = pictures.filter(c.isDone).length;
  /** What the last run left open. */
  const result = [
    ...(c.cutShort ? ['Stopped.'] : []),
    ...(kept > 0 ? [`${kept} cleared ${kept === 1 ? 'picture was' : 'pictures were'} added to the project.`] : c.cutShort ? ['Nothing was cleared.'] : []),
    ...(failures.length > 0 ? [`Not cleared: ${failures.map((x) => `${nameOf(x)} (${c.failed[x]!.replace(/\.$/, '')})`).join(', ')}.`] : []),
  ].join(' ');
  const again = n > 0 && c.chosen.every((x) => c.failed[x] !== undefined);
  const off = c.checking > 0 ? 'The pictures are still being checked.' : n > 0 ? undefined : pictures.some(c.canClear) ? 'Tick at least one picture.' : 'None of these pictures can be cleared.';
  const word = (x: string) => (c.isDone(x) ? 'Cleared' : c.failed[x] !== undefined ? 'Failed' : c.isChecking(x) ? 'Checking…' : c.isSkipped(x) && c.canClear(x) ? 'Skipped' : STATE[c.foundOf(x)!.kind].word);
  const found = c.foundOf(c.selected);
  const note = c.isDone(c.selected) ? null : noteOn(found, c.failed[c.selected]);
  // After a failure or Stop the window stays, and the focused Stop button is gone.
  const main = useRef<HTMLButtonElement>(null);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current && !running) main.current?.focus();
    ran.current = running;
  }, [running]);

  return (
    <Dialog
      open={open}
      title={`Clear plain backgrounds · ${pictures.length} picture${pictures.length === 1 ? '' : 's'}`}
      width={960}
      onRequestClose={() => void askToClose()}
      footer={
        running ? (
          <Running {...c.progress!} onStop={c.stop} />
        ) : (
          <>
            <span className="flex-1 self-center text-label text-fg-2">
              Your original files are kept.{c.checking > 1 ? ` Checking ${pictures.length - c.checking + 1} of ${pictures.length}…` : ''}
            </span>
            <Button onClick={() => setOpen(false)}>{failures.length > 0 || kept > 0 ? 'Close' : 'Cancel'}</Button>
            <Button ref={main} variant="primary" disabledReason={off} onClick={() => void run()}>
              {again ? 'Try again' : `Clear ${n} background${n === 1 ? '' : 's'}`}
            </Button>
          </>
        )
      }
    >
      <p role="status" className="sr-only">
        {c.progress ? spokenProgress(c.progress) : c.checking > 1 ? 'Checking the pictures.' : `${n} of ${pictures.length} pictures will be cleared.`}
      </p>
      <div
        inert={running}
        className={cx('flex flex-col gap-12 text-body text-fg-2', running && 'opacity-[var(--disabled-opacity)]')}
        onKeyDown={(e) => {
          const chord = chordFromKey(e.nativeEvent, IS_MAC);
          if (chord?.code !== 'KeyZ' || !chord.mod || chord.shift || chord.alt) return;
          e.preventDefault();
          c.undoSpot();
        }}
      >
        <div className="flex h-[min(44vh,380px)] gap-12">
          <ul aria-label="Pictures" className="flex w-260 shrink-0 flex-col gap-4 overflow-y-auto p-4" onKeyDown={(e) => moveInList(e)}>
            {pictures.map((x) => (
              <li key={x} className="flex items-center gap-8">
                <input
                  type="checkbox"
                  aria-label={`Clear ${nameOf(x)}`}
                  title="Clear this picture (Space)"
                  tabIndex={-1}
                  disabled={!c.canClear(x)}
                  checked={c.canClear(x) && !c.isSkipped(x)}
                  onChange={() => c.toggle(x)}
                  className="accent-accent"
                />
                <button
                  type="button"
                  aria-current={x === c.selected || undefined}
                  aria-keyshortcuts="Space"
                  tabIndex={x === c.selected ? 0 : -1}
                  data-autofocus={x === c.selected || undefined}
                  onClick={() => c.setSelected(x)}
                  onKeyDown={(e) => {
                    if (e.key !== ' ' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    c.toggle(x);
                  }}
                  className={cx('flex min-w-0 flex-1 items-center gap-8 rounded-md p-4 text-left', x === c.selected ? 'bg-selected text-fg' : 'hover:bg-raised')}
                >
                  <span className="checker size-32 shrink-0 overflow-hidden rounded-sm">
                    {c.foundOf(x)?.kind === 'missing' ? null : <img src={mediaUrl(session, x)} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate" title={nameOf(x)}>
                      {nameOf(x)}
                    </span>
                    <span className="block text-label text-fg-3">{word(x)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Compare view={c.view} name={nameOf(c.selected)} c={c} />
        </div>

        <p role="status" className={cx('min-h-18', c.failed[c.selected] !== undefined && 'text-error-text')}>
          {note}
        </p>
        {failures.length > 0 || c.cutShort ? (
          <p role="alert" className={cx('flex max-h-60 items-start gap-6 overflow-y-auto', failures.length > 0 && 'text-warning-text')}>
            <Icon name={failures.length > 0 ? 'warning' : 'info'} className="mt-2 shrink-0" />
            <span className="[overflow-wrap:anywhere]">{result}</span>
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-24 gap-y-8">
          <Slider label="Tolerance" value={c.values.tolerance} max={CLEAR_MAX.tolerance} unit="" onChange={(tolerance) => c.change({ tolerance }, everywhere)} />
          <Slider label="Trim edge" value={c.values.trim} max={CLEAR_MAX.trim} unit=" px" onChange={(trim) => c.change({ trim }, everywhere)} />
          <div role="radiogroup" aria-label="Change the settings of" className="flex items-center gap-12">
            {([[false, 'This picture'], [true, 'All pictures']] as const).map(([all, label]) => (
              <label key={label} className="flex items-center gap-6">
                <input type="radio" name={`${id}-scope`} checked={everywhere === all} onChange={() => setEverywhere(all)} />
                {label}
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-8">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
          Use the cleared pictures where the originals are used
        </label>
      </div>
    </Dialog>
  );
}

function Slider({ label, value, max, unit, onChange }: { label: string; value: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-8">
      {label}
      <input type="range" aria-label={label} aria-valuetext={`${value}${unit}`} value={value} min={0} max={max} onChange={(e) => onChange(Number(e.target.value))} className="w-120 accent-accent" />
      <span className="w-34 text-fg">
        {value}
        {unit}
      </span>
    </label>
  );
}

/** Spoken at the start and at each quarter, as an import is (DEV-240). */
function spokenProgress({ done, total }: { done: number; total: number }): string {
  const quarter = Math.floor((done / total) * 4) * 25;
  return quarter === 0 ? `Clearing ${total} background${total === 1 ? '' : 's'}` : `Clearing, ${quarter}% done`;
}

/** "Clearing 2 of 3" with Stop, which keeps the finished ones. */
function Running({ done, total, stopping, onStop }: { done: number; total: number; stopping: boolean; onStop: () => void }) {
  const text = `Clearing ${Math.min(done + 1, total)} of ${total}`;
  const stop = useRef<HTMLButtonElement>(null);
  // The button that was pressed is gone.
  useEffect(() => stop.current?.focus(), []);
  return (
    <>
      <span className="self-center text-body text-fg-2">{text}</span>
      <ProgressBar className="min-w-0 flex-1 self-center" label="Clearing progress" value={done / total} valueText={text} />
      <Button ref={stop} busy={stopping} onClick={onStop}>
        {stopping ? 'Stopping…' : 'Stop'}
      </Button>
    </>
  );
}

const limit = (v: number) => Math.max(0, Math.min(100, v));

/**
 * The picture before, left of a handle, and after, right of it. A click on the right side clears a leftover spot. The
 * handle, the zoom and the backdrop stay as they are when another picture is chosen.
 */
function Compare({ view, name, c }: { view: View | null; name: string; c: Clearing }) {
  const [split, setSplit] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [on, setOn] = useState<ShownOn>('checker');
  /** Where the last click found nothing to clear: the picture, and its spots at that time. */
  const [empty, setEmpty] = useState('');
  const now = `${c.selected} ${c.spots}`;
  const stage = useRef<HTMLDivElement>(null);
  // "Undo spot" is another element once it is off, so the focus has to be given back to it.
  const undo = useRef<HTMLButtonElement>(null);
  const undone = useRef(false);
  useEffect(() => {
    if (undone.current) undo.current?.focus();
    undone.current = false;
  }, [c.spots]);
  const done = c.isDone(c.selected);
  const source = view?.source ?? null;
  const cleared = view?.cleared ?? null;
  /** Where the pointer is, in hundredths of the picture. */
  const at = useCallback((e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  }, []);
  const click = (e: MouseEvent) => {
    if (!source || !cleared || done) return;
    const p = at(e);
    // What is on the left is the original, where a cleared spot could not be seen.
    if (p.x < split || p.x < 0 || p.x >= 100 || p.y < 0 || p.y >= 100) return;
    setEmpty(c.addSpot({ x: (p.x / 100) * source.width, y: (p.y / 100) * source.height }) ? '' : now);
  };
  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const to = { ArrowLeft: split - step, ArrowDown: split - step, ArrowRight: split + step, ArrowUp: split + step, Home: 0, End: 100 }[e.key];
    if (to === undefined || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    setSplit(limit(to));
  };
  const drag = (e: PointerEvent) => {
    if (e.buttons === 1) setSplit(limit(Math.round(at(e).x)));
  };
  const side = 'absolute top-6 rounded-sm bg-app px-6 py-2 text-label text-fg';
  let body: ReactNode;
  if (!source)
    body = <div className="flex flex-1 items-center justify-center bg-app text-fg-3">{view ? 'No preview' : 'Opening the picture…'}</div>;
  else
    body = (
      <Viewport width={source.width} height={source.height} zoom={zoom} background="checker" open={false}>
        {() => (
          // It takes the focus on a click, so that Ctrl+Z after a click on a spot reaches the window.
          <div ref={stage} data-testid="clear-stage" tabIndex={-1} onClick={click} className={cx('absolute inset-0', cleared && !done && 'cursor-crosshair')}>
            <div className={cx('absolute inset-0', SHOWN_ON.find((b) => b.id === on)!.className)} />
            {/* The part of each that is shown. */}
            <div className="absolute inset-0" style={cleared ? { clipPath: `inset(0 ${100 - split}% 0 0)` } : undefined}>
              <PixelCanvas pixels={source} version={source.data} className="h-full w-full" data-side="original" />
            </div>
            {cleared ? (
              <>
                <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                  <PixelCanvas pixels={cleared} version={cleared.data} className="h-full w-full" data-side="cleared" />
                </div>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Before and after"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={split}
                  aria-valuetext={`Original up to ${split}%, cleared after it`}
                  onKeyDown={key}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.currentTarget.setPointerCapture?.(e.pointerId)}
                  onPointerMove={drag}
                  className="absolute inset-y-0 -ml-10 flex w-20 cursor-ew-resize touch-none items-center justify-center"
                  style={{ left: `${split}%` }}
                >
                  <span className="absolute inset-y-0 w-2 bg-accent" />
                  <span className="relative flex h-24 w-20 items-center justify-center rounded-md border border-accent bg-card text-fg">
                    <Icon name="grip" size={13} />
                  </span>
                </div>
              </>
            ) : null}
          </div>
        )}
      </Viewport>
    );
  return (
    <div role="group" aria-label={`Before and after: ${name}`} className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-line-subtle">
      <div className="relative flex min-h-0 flex-1 flex-col">
        {body}
        {source && cleared ? (
          <>
            <span className={cx(side, 'pointer-events-none left-6')}>Original</span>
            <span className={cx(side, 'pointer-events-none right-6')}>Cleared</span>
          </>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-8 border-t border-line-subtle px-12 py-6 text-label text-fg-2">
        <span>Preview on</span>
        {SHOWN_ON.map((b) => (
          <button key={b.id} type="button" aria-label={b.label} aria-pressed={on === b.id} title={b.label} onClick={() => setOn(b.id)} className={cx('size-22 rounded-sm border-2', b.className, on === b.id ? 'border-accent' : 'border-line-strong')} />
        ))}
        <span className="ml-8">Zoom</span>
        <IconButton icon="zoomOut" label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))} />
        <span className="w-40 text-center text-fg">{Math.round(zoom * 100)}%</span>
        <IconButton icon="zoomIn" label="Zoom in" onClick={() => setZoom((z) => Math.min(8, z * 1.25))} />
        <Button size="sm" onClick={() => setZoom(1)}>
          Fit
        </Button>
        <span className="flex-1" />
        {cleared && !done ? <span>Click a leftover spot on the Cleared side to clear it too.</span> : null}
        <Button
          ref={undo}
          size="sm"
          icon="undo"
          disabledReason={c.spots === 0 ? 'No spot has been cleared in this picture.' : undefined}
          onClick={() => {
            undone.current = true;
            c.undoSpot();
          }}
        >
          Undo spot
        </Button>
        <span role="status" className="sr-only">
          {empty === now ? 'Nothing is left to clear there.' : c.spots > 0 ? `${c.spots} spot${c.spots === 1 ? '' : 's'} cleared.` : ''}
        </span>
      </div>
    </div>
  );
}
