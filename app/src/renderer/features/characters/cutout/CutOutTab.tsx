// Character Studio · Cut out (CHAR-10, CHAR-11; DD-33; characters-cutout.png). One drawing becomes a rigged cut-out by
// hand, in four steps that show the same work: frame it, cut its parts, place the joints, try a pose. No AI model.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useGo } from '../../../nav';
import { Button, EmptyState, ErrorState, Icon, IconButton, Spinner, Tooltip } from '../../../ui';
import { cx } from '../../../ui/cx';
import { isTypingTarget } from '../../../shortcuts';
import { ask } from '../../../state/confirmStore';
import { redo, undo } from '../../../state/projectActions';
import { useProjectStore } from '../../../state/projectStore';
import { toast } from '../../../state/toastStore';
import { newId } from '../../editor/editorActions';
import { characterScenes, type CutOut } from '../../../../shared/commands';
import { colourOf, hexOf, isArmName, type Point, type WorkPart } from '../../../../shared/character';
import { MADE_IMAGE_LIMITS, MAX_RIG_PARTS } from '../../../../shared/schema';
import type { Character } from '../../../../shared/evaluator';
import { NewCharacter } from '../NewCharacter';
import { NumberField, mediaUrl } from '../parts';
import { BACKGROUNDS, CutCanvas, FrameView, NO_OUTLINE, Viewport, isBrush, type Background, type Outline, type Tool } from './CutCanvas';
import { PoseView, armAngles, planPose, poseSize, turnRange } from './PoseView';
import { framedSize, standIn, useCutOut, type CutTool } from './useCutOut';

const STEPS = [
  { id: 'frame', label: 'Frame' },
  { id: 'cut', label: 'Cut' },
  { id: 'joints', label: 'Joints' },
  { id: 'pose', label: 'Try a pose' },
] as const;
type Step = (typeof STEPS)[number]['id'];

const TOOLS: readonly { id: Tool; label: string; key: string; code: string; hint: string }[] = [
  { id: 'lasso', label: 'Lasso', key: 'C', code: 'KeyC', hint: 'Draw around a part to cut it out' },
  { id: 'polygon', label: 'Polygon', key: 'P', code: 'KeyP', hint: 'Click corners around a part; double-click to finish' },
  { id: 'erase', label: 'Erase', key: 'E', code: 'KeyE', hint: 'Remove pixels from the selected part' },
  { id: 'restore', label: 'Restore', key: 'R', code: 'KeyR', hint: 'Bring the drawing back into the selected part' },
  { id: 'paint', label: 'Paint', key: 'B', code: 'KeyB', hint: 'Paint on the selected part, for what a limb hid' },
  { id: 'clear', label: 'Clear background', key: '', code: '', hint: 'Click a plain background to clear it from the selected part' },
  { id: 'pan', label: 'Pan', key: 'H', code: 'KeyH', hint: 'Drag to move the view' },
];
/** What the chosen tool does now, and to which part. */
function hint(tool: Tool, name: string): string {
  if (tool === 'lasso') return `Draw around a part to cut it out of “${name}”.`;
  if (tool === 'polygon') return `Click corners around a part to cut it out of “${name}”. Double-click, or click the first corner, to finish.`;
  if (tool === 'pan') return 'Drag to move the view.';
  if (tool === 'pick') return 'Click the drawing to take its colour.';
  return { erase: `Erase removes pixels from “${name}”.`, restore: `Restore brings the drawing back into “${name}”.`, paint: `Paint adds colour to “${name}”.`, clear: `Click a plain background to clear it from “${name}”. Erase a busy one by hand.` }[tool];
}
const NAMES = ['Head', 'Hair', 'Torso', 'Left arm', 'Left upper arm', 'Left forearm', 'Left hand', 'Right arm', 'Right upper arm', 'Right forearm', 'Right hand', 'Left leg', 'Right leg', 'Left foot', 'Right foot', 'Mouth'];
const SIZE = { min: 2, max: 200, step: 4 };
const list = (parts: readonly WorkPart[]) => parts.map((p) => p.name).join(', ');

function Toggle({ on, onClick, title, children }: { on: boolean; onClick: () => void; title: string; children: ReactNode }) {
  return (
    <Tooltip text={title}>
      <button type="button" aria-pressed={on} onClick={onClick} className={cx('inline-flex h-28 shrink-0 items-center rounded-md border px-10 text-ctl-md font-medium', on ? 'border-accent bg-selected text-fg' : 'border-line-strong bg-raised text-fg hover:bg-selected')}>
        {children}
      </button>
    </Tooltip>
  );
}
function Slider({ label, value, min, max, step = 1, unit, onChange, disabled }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className="flex min-w-0 items-center gap-8 text-label text-fg-2">
      <span className="min-w-0 max-w-120 truncate" title={label}>
        {label}
      </span>
      <input type="range" aria-label={label} aria-valuetext={`${value} ${unit}`} value={value} min={min} max={max} step={step} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="w-90 min-w-0 flex-1 accent-accent" />
      <span className="w-48 shrink-0 text-right text-fg">
        {value}
        {unit === '°' ? '' : ' '}
        {unit}
      </span>
    </label>
  );
}

export function CutOutTab({ c }: { c: Character }) {
  const cut = useCutOut(c);
  const { state } = cut;
  const go = useGo();
  // Kept here, because the tools close while the saved files are read back after Apply.
  const [step, setStep] = useState<Step | null>(null);
  const opened = useRef(false);
  if (state.kind === 'loading')
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner label="Opening the drawing…" />
      </div>
    );
  if (state.kind === 'ready') return <Tooling c={c} cut={cut} step={step ?? (cut.work ? 'cut' : 'frame')} setStep={setStep} opened={opened} />;
  return (
    <div className="p-16">
      {state.kind === 'separate' ? (
        <EmptyState icon="characters" title="No single drawing to cut" action={<NewCharacter label="New character from an image" />}>
          This character was built from separate images, so there is no single drawing to cut.
        </EmptyState>
      ) : state.kind === 'missing' ? (
        <ErrorState title="An image is missing" action={<Button onClick={() => go({ to: 'library', ...(state.assetId ? { asset: state.assetId } : {}) })}>Open the Library</Button>}>
          “{state.name}” cannot be found. Relink it in the Library to cut this character.
        </ErrorState>
      ) : (
        <ErrorState title="The drawing could not be opened" action={<Button onClick={() => void cut.reload()}>Try again</Button>}>
          {state.reason}
        </ErrorState>
      )}
    </div>
  );
}

const focusStage = () => document.querySelector<HTMLElement>('[data-testid="cut-stage"]')?.focus();

function Tooling({ c, cut, step, setStep, opened }: { c: Character; cut: CutTool; step: Step; setStep: (s: Step) => void; opened: { current: boolean } }) {
  const { state, work, version, applying } = cut;
  if (state.kind !== 'ready') throw new Error('not ready');
  const doc = useProjectStore((s) => s.doc)!;
  const session = useProjectStore((s) => s.session)!;
  const [selected, setSelected] = useState('');
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [tool, setTool] = useState<Tool>('lasso');
  const [size, setSize] = useState(24);
  const [tolerance, setTolerance] = useState(24);
  const [colour, setColour] = useState(colourOf('#808080'));
  const [showPainted, setShowPainted] = useState(false);
  const [background, setBackground] = useState<Background>('checker');
  const [zoom, setZoom] = useState(1);
  const [outline, setOutline] = useState<Outline>(NO_OUTLINE);
  const [angles, setAngles] = useState<Readonly<Record<string, number>>>({});
  const [said, setSaid] = useState('');
  const nameField = useRef<HTMLInputElement>(null);
  /** After a cut: name the part, then go on cutting from the part it came from. */
  const naming = useRef<{ id: string; from: string } | null>(null);

  const scenes = characterScenes(doc, c.id);
  const parts = work ? work.order.map((id) => work.parts[id]!) : [];
  const cuttable = parts.filter((p) => !p.locked);
  // Undo can take the selected part away.
  const current = work?.parts[selected] && !work.parts[selected]!.locked ? selected : (cuttable[0]?.id ?? '');
  // Kept, or a change of order would make another part the first one, and so the chosen one.
  if (selected !== current) setSelected(current);
  const part = work?.parts[current];
  const shown = step === 'frame' || work ? step : 'frame';

  useEffect(() => {
    if (naming.current && naming.current.id === current) {
      nameField.current?.focus();
      nameField.current?.select();
    }
  }, [current]);

  const steps = useRef<HTMLOListElement>(null);
  // Apply and Discard closed the tools with the focused button in them: the focus goes to the step.
  useEffect(() => {
    if (opened.current && document.activeElement === document.body) steps.current?.querySelector<HTMLElement>('[aria-current="step"]')?.focus();
    opened.current = true;
  }, [opened]);

  const open = (s: Step) => {
    setOutline(NO_OUTLINE);
    if (s !== 'frame' && !work) cut.startCutting();
    setStep(s);
  };
  const edit = (f: () => void) => {
    if (applying) return;
    cut.setProblem(null);
    f();
    cut.changed();
  };
  const useTool = (t: Tool) => {
    setTool(t);
    // Panning does not end an outline that has been started.
    if (t !== 'pan' && t !== 'polygon') setOutline(NO_OUTLINE);
  };
  const warnHidden = () => part && void toast({ tone: 'info', title: `“${part.name}” is hidden`, detail: 'Show it, or select another part, to change it.' });
  const toggleHidden = (id: string) => {
    const hide = !hidden.has(id);
    setHidden(hide ? new Set([...hidden, id]) : new Set([...hidden].filter((x) => x !== id)));
    // Hiding a limb is how one reaches what is behind it, so its parent is chosen next.
    const parent = work?.parts[id]?.parentId;
    if (hide && id === current && parent && !work!.parts[parent]?.locked && !hidden.has(parent)) setSelected(parent);
  };

  // ---------- keys (proposal §7): single letters, while this step is shown and no field has the focus ----------
  const keys = useRef<(e: KeyboardEvent) => boolean>(() => false);
  keys.current = (e) => {
    if (shown !== 'cut' || applying) return false;
    const t = TOOLS.find((x) => x.code !== '' && x.code === e.code);
    if (t) useTool(t.id);
    else if (e.code === 'BracketLeft') setSize((v) => Math.max(SIZE.min, v - SIZE.step));
    else if (e.code === 'BracketRight') setSize((v) => Math.min(SIZE.max, v + SIZE.step));
    else return false;
    return true;
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      // The app leaves Undo to a focused field. A slider or list has none of its own, nor has a name not typed in yet,
      // which has the focus right after a cut.
      const field = e.target instanceof Element ? e.target.closest<HTMLInputElement | HTMLSelectElement>('[data-cut-tools] :is(input, select)') : null;
      if (field && (e.metaKey || e.ctrlKey) && !e.altKey && (e.code === 'KeyZ' || (e.code === 'KeyY' && !e.shiftKey))) {
        const untouched = field instanceof HTMLInputElement && field.type === 'text' && field.value === field.defaultValue;
        if (!untouched && !(field instanceof HTMLSelectElement) && !['range', 'checkbox', 'color'].includes(field.type)) return;
        e.preventDefault();
        if (e.code === 'KeyY' || e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(e.target instanceof Element ? e.target : null) && !['range', 'checkbox', 'color'].includes((e.target as HTMLInputElement).type)) return;
      if (document.querySelector('dialog[open]')) return;
      if (keys.current(e)) e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  // ---------- cutting ----------
  const cutOutline = (points: Point[]) => {
    if (!work || !part) return;
    if (hidden.has(current)) return void warnHidden();
    if (work.order.length >= MAX_RIG_PARTS) return void toast({ tone: 'warning', title: 'Part not cut', detail: `A character has at most ${MAX_RIG_PARTS} parts.` });
    const id = newId('part');
    const taken = new Set(parts.map((p) => p.name));
    let n = parts.length;
    while (taken.has(`Part ${n}`)) n++;
    const name = `Part ${n}`;
    edit(() => {
      if (!work.cut(current, points, { id, name, overlap: Math.max(4, Math.round(Math.max(work.width, work.height) * 0.02)) })) {
        toast({ tone: 'info', title: 'Nothing was cut', detail: `There is nothing of “${part.name}” inside that outline. Select the part to cut from.` });
        return;
      }
      naming.current = { id, from: current };
      setSelected(id);
      setSaid(`Cut ${name} out of ${part.name}. Type its name.`);
    });
  };
  const commitName = (value: string) => part && edit(() => work!.rename(part.id, value));
  const discard = async () => {
    const answer = await ask({
      title: 'Discard your cuts?',
      body: 'Everything since the last Apply is lost. You cannot undo this.',
      buttons: [
        // The last button has the focus, so it is the safe one.
        { label: 'Discard', value: 'discard' },
        { label: 'Keep working', value: 'cancel', variant: 'primary' },
      ],
    });
    if (answer === 'discard') void cut.reload();
  };
  const frameAgain = async () => {
    const answer = await ask({
      title: 'Frame again?',
      body: 'Your cuts belong to this frame, so framing again starts them over. You cannot undo this.',
      buttons: [
        { label: 'Start over', value: 'again' },
        { label: 'Keep my cuts', value: 'cancel', variant: 'primary' },
      ],
    });
    if (answer === 'again') cut.frameAgain();
  };

  // ---------- pose ----------
  const plan = useMemo(() => {
    if (shown !== 'pose' || !work) return null;
    const r = work.result();
    const input: CutOut = {
      rootPartId: work.order.find((id) => !work.parts[id]!.from) ?? work.order[0]!,
      parts: r.parts.map(({ needsImage, ...p }) => ({ ...p, ...(needsImage ? { asset: standIn(p.id, work.width, work.height) } : {}) })),
      removed: r.removed,
      order: r.order,
      ...(work.isNew ? { source: standIn('source', work.width, work.height) } : {}),
    };
    return planPose(doc, c.id, input, work);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, work, version, doc, c.id]);

  const empty = work?.emptyParts() ?? [];
  const loose = work?.partsWithoutJoint() ?? [];
  const blocked = !work
    ? 'Go to Cut first.'
    : cut.outside
      ? 'This character changed outside Cut out. Discard to load it again.'
      : empty.length > 0
        ? `${list(empty)} ${empty.length === 1 ? 'is empty. Restore or paint into it, or remove it.' : 'are empty. Restore or paint into them, or remove them.'}`
        : cut.changes === 0 && !work.isNew
          ? 'Nothing has changed.'
          : undefined;

  const stage = work && plan !== null && typeof plan !== 'string' ? poseSize(plan) : work ? { width: work.width, height: work.height } : { width: 1, height: 1 };
  const viewSize = shown === 'frame' ? (state.image ?? stage) : stage;
  const box = state.box;
  const framed = box && framedSize(box);
  const heading = 'text-body font-semibold text-fg';
  return (
    <div className="flex h-full min-h-0 flex-col" data-cut-tools="">
      <div className="flex shrink-0 flex-wrap items-center gap-8 border-b border-line-subtle px-16 py-8">
        <ol ref={steps} aria-label="Steps" className="flex items-center gap-4">
          {STEPS.map((s, i) => (
            <li key={s.id} className="flex items-center gap-4">
              {i > 0 ? <Icon name="expand" size={12} className="text-fg-3" /> : null}
              <button
                type="button"
                aria-current={s.id === shown ? 'step' : undefined}
                onClick={() => open(s.id)}
                disabled={applying}
                className={cx('h-28 rounded-md px-10 text-ctl-md', s.id === shown ? 'bg-selected font-semibold text-fg' : 'text-fg-2 hover:bg-raised hover:text-fg')}
              >
                {i + 1} {s.label}
              </button>
            </li>
          ))}
        </ol>
        <div className="flex-1" />
        <span className="text-label text-fg-3">Undo acts on this tool</span>
        <IconButton icon="undo" label={cut.undoLabel ? `Cut out: undo ${cut.undoLabel}` : 'Cut out: undo'} onClick={undo} aria-disabled={!cut.undoLabel || undefined} />
        <IconButton icon="redo" label={cut.redoLabel ? `Cut out: redo ${cut.redoLabel}` : 'Cut out: redo'} onClick={redo} aria-disabled={!cut.redoLabel || undefined} />
      </div>
      {shown === 'cut' && work ? (
        <div role="toolbar" aria-label="Cutting tools" inert={applying} className={cx('flex shrink-0 flex-wrap items-center gap-8 border-b border-line-subtle px-16 py-8', applying && 'opacity-[var(--disabled-opacity)]')}>
          {TOOLS.map((t) => (
            <Toggle key={t.id} on={tool === t.id || (t.id === 'paint' && tool === 'pick')} onClick={() => useTool(t.id)} title={t.key ? `${t.hint} (${t.key})` : t.hint}>
              {t.label}
            </Toggle>
          ))}
          {isBrush(tool) ? <Slider label="Size" value={size} min={SIZE.min} max={SIZE.max} unit="px" onChange={setSize} /> : null}
          {tool === 'paint' || tool === 'pick' ? (
            <>
              <input type="color" aria-label="Paint colour" value={hexOf(colour)} onChange={(e) => setColour(colourOf(e.target.value))} className="h-26 w-34 rounded-md border border-line-strong bg-raised" />
              <Toggle on={tool === 'pick'} onClick={() => setTool(tool === 'pick' ? 'paint' : 'pick')} title="Click the drawing to take its colour">
                Pick colour
              </Toggle>
              <label className="flex items-center gap-6 text-label text-fg-2">
                <input type="checkbox" checked={showPainted} onChange={(e) => setShowPainted(e.target.checked)} />
                Show painted
              </label>
            </>
          ) : null}
          {tool === 'clear' ? (
            <Slider label="Tolerance" value={tolerance} min={0} max={128} unit="" onChange={setTolerance} />
          ) : null}
          {tool === 'polygon' && outline.points.length > 0 ? (
            <>
              <Button size="sm" variant="primary" onClick={() => { const p = outline.points; setOutline(NO_OUTLINE); focusStage(); cutOutline(p); }} {...(outline.points.length < 3 ? { disabledReason: 'Add at least three points.' } : {})}>
                Finish outline
              </Button>
              <Button size="sm" onClick={() => { setOutline(NO_OUTLINE); focusStage(); }}>
                Cancel outline
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          {shown === 'cut' && part ? (
            <p className="shrink-0 px-16 pt-8 text-label text-fg-2" data-testid="cut-hint">
              {hidden.has(current) ? `“${part.name}” is hidden. Show it, or select another part, to change it.` : hint(tool, part.name)}
            </p>
          ) : null}
          {typeof plan === 'string' ? (
            <div className="flex-1 p-16">
              <ErrorState title="This cannot be posed yet">{plan}</ErrorState>
            </div>
          ) : (
            <Viewport key={shown === 'frame' ? 'frame' : shown === 'pose' ? 'pose' : 'work'} width={viewSize.width} height={viewSize.height} zoom={zoom} background={background} open={shown === 'cut' || shown === 'joints'}>
              {(scale, scroller) =>
                shown === 'frame' ? (
                  state.image && box ? (
                    <FrameView src={mediaUrl(session, c.imageAssetId!)} picture={state.image} box={box} scale={scale} onBox={cut.setBox} locked={applying || (work?.changes ?? 0) > 0} />
                  ) : (
                    <img src={mediaUrl(session, c.imageAssetId!)} alt="The framed drawing" draggable={false} className="absolute inset-0 h-full w-full max-w-none" />
                  )
                ) : shown === 'pose' ? (
                  plan ? <PoseView plan={plan} angles={angles} work={work!} scale={scale} /> : null
                ) : work && part ? (
                  <CutCanvas
                    work={work}
                    version={version}
                    mode={shown}
                    scale={scale}
                    scroller={scroller}
                    selected={current}
                    hidden={hidden}
                    tool={shown === 'joints' ? 'polygon' : tool}
                    size={size}
                    colour={colour}
                    showPainted={showPainted && (tool === 'paint' || tool === 'pick')}
                    busy={applying}
                    outline={outline}
                    setOutline={setOutline}
                    onCut={cutOutline}
                    onChanged={cut.changed}
                    onPick={(at) => {
                      const v = work.colourAt(at, work.order.filter((id) => !hidden.has(id)));
                      if (v === null) return;
                      setColour((v | 0xff000000) >>> 0);
                      setTool('paint');
                    }}
                    onClear={(at) =>
                      edit(() => {
                        if (work.clearArea(current, at, tolerance) === 0) toast({ tone: 'info', title: 'Nothing was cleared', detail: `“${part.name}” has nothing there.` });
                      })
                    }
                    onSelect={setSelected}
                    onHidden={() => void warnHidden()}
                    say={setSaid}
                    onJoint={(at, merge) => edit(() => work.setJoint(current, { x: Math.round(at.x), y: Math.round(at.y) }, merge))}
                  />
                ) : null
              }
            </Viewport>
          )}
          <div className="flex shrink-0 items-center gap-8 border-t border-line-subtle px-16 py-8 text-label text-fg-2">
            <span>Preview on</span>
            {BACKGROUNDS.map((b) => (
              <button key={b.id} type="button" aria-label={b.label} aria-pressed={background === b.id} title={b.label} onClick={() => setBackground(b.id)} className={cx('size-22 rounded-sm border-2', b.className, background === b.id ? 'border-accent' : 'border-line-strong')} />
            ))}
            <span className="ml-8">Zoom</span>
            <IconButton icon="zoomOut" label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))} />
            <span className="w-40 text-center text-fg">{Math.round(zoom * 100)}%</span>
            <IconButton icon="zoomIn" label="Zoom in" onClick={() => setZoom((z) => Math.min(8, z * 1.25))} />
            <Button size="sm" onClick={() => setZoom(1)}>
              Fit
            </Button>
          </div>
        </div>
        <aside aria-label="Cut out settings" inert={applying} className={cx('flex w-288 shrink-0 flex-col gap-12 overflow-y-auto border-l border-line-subtle bg-panel p-12', applying && 'opacity-[var(--disabled-opacity)]')}>
          {shown === 'frame' ? (
            <>
              <h2 className={heading}>Frame</h2>
              {box && state.image ? (
                <>
                  <p className="text-label text-fg-2">Fit the frame closely around the character. Empty margins make it small, and make it float, in scenes.</p>
                  {(work?.changes ?? 0) > 0 ? (
                    <>
                      <p className="text-label text-fg-2">Your cuts belong to this frame.</p>
                      <Button onClick={() => void frameAgain()}>Frame again…</Button>
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-8">
                      <NumberField label="X" value={box.x} onCommit={(v) => cut.setBox(fitBox({ ...box, x: v }, state.image!))} />
                      <NumberField label="Y" value={box.y} onCommit={(v) => cut.setBox(fitBox({ ...box, y: v }, state.image!))} />
                      <NumberField label="W" value={box.width} onCommit={(v) => cut.setBox(fitBox({ ...box, width: v }, state.image!))} />
                      <NumberField label="H" value={box.height} onCommit={(v) => cut.setBox(fitBox({ ...box, height: v }, state.image!))} />
                    </div>
                  )}
                  {framed && framed.width !== box.width ? (
                    <p className="text-label text-fg-2">
                      Saved at {framed.width} × {framed.height}: a side can be at most {MADE_IMAGE_LIMITS.maxSide} px.
                    </p>
                  ) : null}
                  <p className="text-label text-fg-3">Your original image is kept unchanged in the Library. The frame is fixed after the first Apply.</p>
                  {c.kind === 'static' ? <p className="text-label text-fg-3">“{c.name}” is a static character. The first Apply makes it a cut-out.</p> : null}
                  {scenes.length > 0 ? <p className="text-label text-warning-text">“{c.name}” is already in {scenes.join(', ')}. A tighter frame can move or resize it there, so check it after Apply.</p> : null}
                  <Button
                    variant="primary"
                    onClick={() => {
                      open('cut');
                      setTimeout(focusStage); // this button goes with the step
                    }}
                  >
                    Next: Cut
                  </Button>
                </>
              ) : (
                <p className="text-label text-fg-2">The frame is fixed after the first Apply. To frame again, start a new character from the original image.</p>
              )}
            </>
          ) : shown === 'pose' && plan && typeof plan !== 'string' ? (
            <>
              <h2 className={heading}>Try a pose</h2>
              <p className="text-label text-fg-2">Turn the parts to check the joints. Nothing here is saved.</p>
              <div className="flex flex-wrap gap-8">
                {(['up', 'out'] as const).map((to) => (
                  <Button key={to} size="sm" onClick={() => setAngles({ ...angles, ...armAngles(plan, work!, to) })} {...(cuttable.some((p) => isArmName(p.name)) ? {} : { disabledReason: 'Name a part “Left arm” or “Right arm” first.' })}>
                    Arms {to}
                  </Button>
                ))}
                <Button size="sm" onClick={() => setAngles({})}>
                  Reset
                </Button>
              </div>
              {[...plan.rig.drawOrder].reverse().map((id) => {
                const p = plan.rig.parts[id]!;
                const { min, max } = turnRange(p);
                return <Slider key={id} label={p.name} value={Math.round(angles[id] ?? p.rest.rotation)} min={Math.round(min)} max={Math.round(max)} unit="°" onChange={(v) => setAngles({ ...angles, [id]: v })} />;
              })}
            </>
          ) : shown === 'pose' ? (
            <h2 className={heading}>Try a pose</h2>
          ) : work && part ? (
            <>
              <h2 className={heading}>
                Parts <span className="font-normal text-fg-3">· front to back</span>
              </h2>
              <ul aria-label="Parts" className="flex flex-col gap-2">
                {[...parts].reverse().map((p) => (
                  <li key={p.id} className={cx('flex items-center rounded-md', p.id === current && 'bg-selected')}>
                    <button
                      type="button"
                      aria-current={p.id === current ? 'true' : undefined}
                      disabled={!!p.locked || applying}
                      title={p.locked}
                      onClick={() => {
                        naming.current = null;
                        setSelected(p.id);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-6 rounded-md px-6 py-4 text-left text-body text-fg disabled:text-fg-3"
                    >
                      <span className="truncate">{p.name}</span>
                      {p.locked ? <Icon name="lock" size={12} label={p.locked} /> : null}
                      {shown === 'joints' && !p.locked && !p.joint ? <span className="ml-auto text-label text-warning-text">No joint</span> : null}
                    </button>
                    {p.locked ? null : (
                      <IconButton
                        icon={hidden.has(p.id) ? 'hidden' : 'visible'}
                        label={`${hidden.has(p.id) ? 'Show' : 'Hide'} ${p.name} here`}
                        onClick={() => toggleHidden(p.id)}
                      />
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-10 border-t border-line-subtle pt-12">
                {shown === 'cut' ? (
                  <label className="flex items-center gap-6 text-label text-fg-2">
                    <span className="w-70 shrink-0">Name</span>
                    <input
                      ref={nameField}
                      key={`${part.id}/${part.name}`}
                      list="cut-part-names"
                      aria-label="Part name"
                      // Empty for a new part, because the suggestions are filtered by what the field holds.
                      defaultValue={naming.current?.id === part.id ? '' : part.name}
                      placeholder={part.name}
                      maxLength={120}
                      disabled={applying}
                      onBlur={(e) => {
                        const from = naming.current?.id === part.id ? naming.current.from : null;
                        naming.current = null;
                        if (e.target.value.trim() === '') e.target.value = part.name;
                        else commitName(e.target.value);
                        // Back to the drawing to cut the next part: from the same part as before.
                        const toStage = e.relatedTarget instanceof Element && e.relatedTarget.getAttribute('data-testid') === 'cut-stage';
                        if (from && toStage && (tool === 'lasso' || tool === 'polygon') && work.parts[from]) setSelected(from);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') focusStage(); // the blur does the rest
                      }}
                      className="h-28 w-full min-w-0 rounded-md border border-line bg-app px-8 text-body text-fg outline-none focus:border-accent"
                    />
                    <datalist id="cut-part-names">
                      {NAMES.map((n) => (
                        <option key={n} value={n} />
                      ))}
                    </datalist>
                  </label>
                ) : null}
                <label className="flex items-center gap-6 text-label text-fg-2">
                  <span className="w-70 shrink-0">Hangs from</span>
                  <select
                    aria-label="Hangs from"
                    value={part.parentId ?? ''}
                    disabled={applying}
                    onChange={(e) =>
                      edit(() => {
                        const why = work.setParent(part.id, e.target.value || null);
                        if (why) toast({ tone: 'warning', title: 'Parent not changed', detail: why });
                      })
                    }
                    className="h-28 w-full min-w-0 rounded-md border border-line bg-app px-6 text-body text-fg"
                  >
                    <option value="">Nothing</option>
                    {parts
                      .filter((p) => p.id !== part.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                {shown === 'cut' ? (
                  <>
                    <div className="flex gap-8">
                      <Button size="sm" icon="backward" onClick={() => edit(() => work.move(part.id, -1))} {...(work.order[0] === part.id ? { disabledReason: 'Already at the back.' } : {})}>
                        Back
                      </Button>
                      <Button size="sm" icon="forward" onClick={() => edit(() => work.move(part.id, 1))} {...(work.order.at(-1) === part.id ? { disabledReason: 'Already at the front.' } : {})}>
                        Forward
                      </Button>
                    </div>
                    <Button size="sm" onClick={() => edit(() => void (work.merge(part.id) && setSelected(part.parentId ?? '')))} disabledReason={work.mergeProblem(part.id) ?? undefined}>
                      {work.isEmpty(part.id) ? 'Remove part' : 'Merge into parent'}
                    </Button>
                    <p className="text-label text-fg-3">Left and right are the character’s own. Hide a limb to paint what is behind it.</p>
                  </>
                ) : (
                  <>
                    <p className="text-label text-fg-2">Click the drawing where “{part.name}” turns, such as the shoulder of an arm.</p>
                    <div className="grid grid-cols-2 gap-8">
                      <NumberField label="X" value={work.jointOf(part.id).x} onCommit={(x) => edit(() => work.setJoint(part.id, { x: within(x, work.width), y: work.jointOf(part.id).y }))} />
                      <NumberField label="Y" value={work.jointOf(part.id).y} onCommit={(y) => edit(() => work.setJoint(part.id, { x: work.jointOf(part.id).x, y: within(y, work.height) }))} />
                    </div>
                    {part.parentId ? (
                      <>
                        <Slider label="Overlap" value={part.overlap} min={0} max={Math.max(40, Math.round(Math.max(work.width, work.height) * 0.1))} unit="px" disabled={applying} onChange={(v) => edit(() => work.setOverlap(part.id, v))} />
                        <p className="text-label text-fg-3">Copies a disc of the drawing into both parts, so that a turn shows no gap.</p>
                      </>
                    ) : null}
                  </>
                )}
              </div>
            </>
          ) : null}
          {(shown === 'joints' || shown === 'pose') && loose.length > 0 ? <p className="text-label text-warning-text">No joint yet: {list(loose)}. A part without a joint turns about its centre.</p> : null}
        </aside>
      </div>
      <div className="flex shrink-0 items-center gap-12 border-t border-line-subtle bg-panel px-16 py-10">
        <div className="min-w-0 flex-1 text-label">
          {cut.problem ? (
            <p role="alert" className="text-error-text">
              Not applied: {cut.problem} Your work is still here.
            </p>
          ) : cut.outside ? (
            <p role="alert" className="text-warning-text">
              This character changed outside Cut out. Discard to load it again.
            </p>
          ) : null}
          <p role="status" className={cx(empty.length > 0 ? 'text-warning-text' : 'text-fg-2', (cut.problem || cut.outside) && 'hidden')} data-testid="cut-status">
            {empty.length > 0 && !applying
              ? blocked
              : applying ? 'Saving the images…' : cut.changes > 0 ? `Not applied: ${cut.changes} ${cut.changes === 1 ? 'change' : 'changes'}. A crash loses them.` : work?.isNew ? 'Not applied yet.' : 'No changes to apply.'}
          </p>
        </div>
        <span role="status" className="sr-only">
          {said}
        </span>
        <Button onClick={() => void discard()} {...(applying ? { disabledReason: 'The images are being saved.' } : cut.changes === 0 && !cut.outside ? { disabledReason: 'Nothing to discard.' } : {})}>
          Discard
        </Button>
        <Button variant="primary" busy={applying} onClick={() => void cut.apply()} disabledReason={blocked}>
          Apply
        </Button>
      </div>
    </div>
  );
}

const within = (v: number, max: number) => Math.max(0, Math.min(max, v));

/** A typed frame, kept in whole pixels and inside the picture. */
function fitBox(b: { x: number; y: number; width: number; height: number }, picture: { width: number; height: number }) {
  const lim = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));
  const minW = Math.min(16, picture.width);
  const minH = Math.min(16, picture.height);
  const x = lim(b.x, 0, picture.width - minW);
  const y = lim(b.y, 0, picture.height - minH);
  return { x, y, width: lim(b.width, minW, picture.width - x), height: lim(b.height, minH, picture.height - y) };
}
