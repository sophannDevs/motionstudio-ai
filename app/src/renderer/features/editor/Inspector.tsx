// Properties inspector (ANIM-02 AC1, ANIM-03, CAM-01): fields show and edit the values at the playhead, in
// document units. Each property has a key button; a keyed property gets a key at the playhead when edited.
// Out-of-range input is corrected with an inline message, never silently (INTERACTION_SPEC §4).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Layer, ProjectDocument } from '../../../shared/schema';
import { CAMERA_MAX_ROLL, EASE_SHAPES, PROP_LIMITS, SCALE_LIMITS, bakePlan, isLocked, keysOf, shapeById, shapeEase, setBlendMode, shapeOf, type BakeKind, type KeyRef } from '../../../shared/commands';
import { NAMED_BEZIERS, isAnimated, propAt, type Ease, type LayerProp } from '../../../shared/evaluator';
import { Button, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { useEditorStore } from './editorStore';
import { useProjectStore } from '../../state/projectStore';
import { round, setLayerProps, setLockedFor, setVisibleFor } from './editorActions';
import { addKeyAtPlayhead, bakeEaseFor, copySelectedKeys, duplicateSelectedKeys, pasteCopiedKeys, removeKeyAtPlayhead, scaleSelectedKeys, setEaseFor } from './timelineActions';
import { AudioInspector } from './AudioInspector';
import { CharacterInspector } from './CharacterInspector';
import { TextInspector } from './TextInspector';
import { PresetSection } from './PresetSection';
import { EaseGraph } from './EaseGraph';

interface FieldDef {
  prop: LayerProp;
  label: string;
  unit: string;
  /** Shown value = stored × factor. */
  factor: number;
  step: number;
}

const FIELDS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'Position',
    fields: [
      { prop: 'x', label: 'X', unit: 'px', factor: 1, step: 1 },
      { prop: 'y', label: 'Y', unit: 'px', factor: 1, step: 1 },
    ],
  },
  {
    title: 'Scale',
    fields: [
      { prop: 'scaleX', label: 'Width', unit: '%', factor: 100, step: 1 },
      { prop: 'scaleY', label: 'Height', unit: '%', factor: 100, step: 1 },
    ],
  },
  {
    title: 'Rotation and opacity',
    fields: [
      { prop: 'rotation', label: 'Rotation', unit: '°', factor: 1, step: 1 },
      { prop: 'opacity', label: 'Opacity', unit: '%', factor: 100, step: 1 },
    ],
  },
  {
    title: 'Anchor',
    fields: [
      { prop: 'anchorX', label: 'Anchor X', unit: '%', factor: 100, step: 1 },
      { prop: 'anchorY', label: 'Anchor Y', unit: '%', factor: 100, step: 1 },
    ],
  },
];

const CAMERA_FIELDS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'Position',
    fields: [
      { prop: 'x', label: 'X', unit: 'px', factor: 1, step: 1 },
      { prop: 'y', label: 'Y', unit: 'px', factor: 1, step: 1 },
    ],
  },
  {
    title: 'Framing',
    fields: [
      { prop: 'zoom', label: 'Zoom', unit: '%', factor: 100, step: 1 },
      { prop: 'rotation', label: 'Rotation', unit: '°', factor: 1, step: 1 },
    ],
  },
];

/** Limits shown in messages: the property's range, and the camera's ±15° roll (CAM-01 AC1). */
function limitsFor(layer: Layer, prop: LayerProp): { min: number; max: number } | undefined {
  if (layer.kind === 'camera' && prop === 'rotation') return { min: -CAMERA_MAX_ROLL, max: CAMERA_MAX_ROLL };
  return (PROP_LIMITS as Partial<Record<LayerProp, { min: number; max: number }>>)[prop];
}

const KIND_LABEL: Record<Layer['kind'], string> = {
  background: 'Background',
  object: 'Object',
  group: 'Group',
  camera: 'Camera',
  character: 'Character',
  text: 'Text',
};

export function Inspector({ doc }: { doc: ProjectDocument }) {
  const selection = useEditorStore((s) => s.selection);
  const sel = selection.filter((id) => doc.entities.layers[id]);
  const clipSel = useEditorStore((s) => s.clips);
  const audioTrack = useEditorStore((s) => s.audioTrack);
  const audioClips = clipSel.filter((id) => doc.entities.audioClips[id]);
  const audio = sel.length === 0 && (audioClips.length > 0 || (audioTrack !== null && !!doc.entities.audioTracks[audioTrack]));
  return (
    <aside aria-label="Inspector" className="flex w-300 shrink-0 flex-col border-l border-line-subtle bg-panel">
      <div className="flex h-40 shrink-0 items-end border-b border-line-subtle px-16">
        <h2 className="border-b-2 border-accent pb-8 text-body font-semibold text-fg">Properties</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-16">
        {audio ? (
          <AudioInspector doc={doc} clipIds={audioClips} trackId={audioTrack} />
        ) : sel.length === 0 ? (
          <p className="text-label text-fg-3">Select a layer on the canvas or in Project layers to see its properties.</p>
        ) : sel.length > 1 ? (
          <MultiInspector doc={doc} ids={sel} />
        ) : (
          <LayerInspector key={sel[0]} doc={doc} layer={doc.entities.layers[sel[0]!]!} />
        )}
      </div>
    </aside>
  );
}

function MultiInspector({ doc, ids }: { doc: ProjectDocument; ids: string[] }) {
  const allHidden = ids.every((id) => !doc.entities.layers[id]?.visible);
  const allLocked = ids.every((id) => doc.entities.layers[id]?.locked);
  return (
    <div className="flex flex-col gap-12">
      <p className="text-body font-semibold text-fg">{ids.length} layers selected</p>
      <Toggles visible={!allHidden} locked={allLocked} onVisible={(v) => setVisibleFor(ids, v)} onLocked={(v) => setLockedFor(ids, v)} />
      <p className="text-label text-fg-3">Select one layer to edit its values. Drag on the canvas or use the arrow keys to move them together.</p>
    </div>
  );
}

function Toggles({ visible, locked, onVisible, onLocked, camera }: { visible: boolean; locked: boolean; onVisible: (v: boolean) => void; onLocked: (v: boolean) => void; camera?: boolean }) {
  const btn = 'flex h-28 items-center gap-6 rounded-md border border-line px-10 text-label hover:bg-raised';
  return (
    <div className="flex gap-8">
      {!camera ? (
        <button type="button" aria-pressed={!visible} className={cx(btn, !visible ? 'text-fg' : 'text-fg-2')} onClick={() => onVisible(!visible)}>
          <Icon name={visible ? 'visible' : 'hidden'} size={13} />
          {visible ? 'Visible' : 'Hidden'}
        </button>
      ) : null}
      <button type="button" aria-pressed={locked} className={cx(btn, locked ? 'border-warning text-warning-text' : 'text-fg-2')} onClick={() => onLocked(!locked)}>
        <Icon name={locked ? 'lock' : 'unlock'} size={13} />
        {locked ? 'Locked' : 'Unlocked'}
      </button>
    </div>
  );
}

function LayerInspector({ doc, layer }: { doc: ProjectDocument; layer: Layer }) {
  const tick = useEditorStore((s) => s.playhead);
  const locked = isLocked(doc, layer.id);
  const camera = layer.kind === 'camera';
  const asset = layer.assetId ? doc.entities.assets[layer.assetId] : undefined;
  const missing = useProjectStore((s) => (layer.assetId ? s.availability[layer.assetId] === 'missing' : false));
  return (
    <div className="flex flex-col gap-14">
      <div>
        <p className="truncate text-body font-semibold text-fg" title={layer.name}>
          {layer.name}
        </p>
        <p className="text-label text-fg-3">
          {KIND_LABEL[layer.kind]}
          {asset?.image ? ` · ${asset.image.width} × ${asset.image.height} px` : ''}
        </p>
        {asset && missing ? (
          <p className="mt-4 flex items-center gap-6 text-label text-warning-text">
            <Icon name="warning" size={13} />
            The file is missing. Relink it in the Asset Library.
          </p>
        ) : null}
      </div>
      <Toggles camera={camera} visible={layer.visible} locked={layer.locked} onVisible={(v) => setVisibleFor([layer.id], v)} onLocked={(v) => setLockedFor([layer.id], v)} />
      {locked ? (
        <p className="flex items-center gap-6 text-label text-warning-text">
          <Icon name="lock" size={13} />
          {layer.locked ? 'Locked. Unlock it to edit.' : 'Locked by its group. Unlock the group to edit.'}
        </p>
      ) : null}
      {layer.kind === 'text' && layer.text ? <TextInspector layer={layer} readOnly={locked} /> : null}
      {(camera ? CAMERA_FIELDS : FIELDS).map((group) => (
        <fieldset key={group.title} className="flex flex-col gap-6">
          <legend className="mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3">{group.title}</legend>
          <div className="grid grid-cols-2 gap-8">
            {group.fields.map((f) => (
              <NumberField key={f.prop} layer={layer} def={f} readOnly={locked} tick={tick} />
            ))}
          </div>
        </fieldset>
      ))}
      {layer.kind === 'object' ? <LookSection layer={layer} readOnly={locked} /> : null}
      {layer.kind === 'character' ? <CharacterInspector doc={doc} layer={layer} tick={tick} readOnly={locked} /> : null}
      {camera ? null : <PresetSection layer={layer} readOnly={locked} />}
      <AnimationSection doc={doc} layer={layer} tick={tick} readOnly={locked} />
    </div>
  );
}

/** Normal, or shining over what is behind it (DEV-286; BUILD_FROM_PLAN_UI_PROPOSAL §10). It cannot change over time. */
function LookSection({ layer, readOnly }: { layer: Layer; readOnly: boolean }) {
  const id = useId();
  const other = layer.blendMode !== 'normal' && layer.blendMode !== 'screen';
  return (
    <fieldset className="flex flex-col gap-6">
      <legend className="mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3">Look</legend>
      <select
        aria-label="Look"
        aria-describedby={id}
        disabled={readOnly}
        value={other ? 'other' : layer.blendMode}
        onChange={(e) => {
          const v = e.target.value;
          if (v === 'normal' || v === 'screen') useProjectStore.getState().apply(`Set look of “${layer.name}”`, setBlendMode(layer.id, v));
        }}
        className="h-28 rounded-md border border-line bg-app px-8 text-body text-fg focus:border-accent"
      >
        <option value="normal">Normal</option>
        <option value="screen">Shine</option>
        {other ? <option value="other">Other</option> : null}
      </select>
      <p id={id} className="text-label text-fg-3">
        Shine: the picture shines over what is behind it. Its dark parts become invisible.
      </p>
    </fieldset>
  );
}

const EASES: { value: string; label: string }[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'in', label: 'Ease in' },
  { value: 'out', label: 'Ease out' },
  { value: 'inOut', label: 'Ease in-out' },
  { value: 'hold', label: 'Hold' },
  { value: 'custom', label: 'Custom curve' },
];

/** Keys at the playhead: their ease, which shapes the motion to the next key (ANIMATION_ENGINE §4). */
function AnimationSection({ doc, layer, tick, readOnly }: { doc: ProjectDocument; layer: Layer; tick: number; readOnly: boolean }) {
  // Swap keys are always hold keys, so they have no ease to choose.
  const keys: KeyRef[] = keysOf(doc, [layer.id])
    .filter((k) => k.t === tick && !k.prop.startsWith('swap.'))
    .map(({ layerId, prop, keyId }) => ({ layerId, prop, keyId }));
  const animated = Object.keys(layer.anim).length > 0;
  const eases = keys.map((r) => layer.anim[r.prop]!.keys.find((k) => k.id === r.keyId)!.ease);
  const first = eases[0];
  const same = eases.every((e) => JSON.stringify(e) === JSON.stringify(first));
  // A curve that equals a shape exactly shows the shape's name; a moved handle makes it "Custom curve" again.
  const value = !first || !same ? '' : typeof first === 'string' ? first : (shapeOf(first)?.id ?? 'custom');
  const bezier = first && typeof first !== 'string' ? first.bezier : NAMED_BEZIERS.inOut;
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-6">
      <legend className="mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3">Animation</legend>
      {keys.length === 0 ? (
        <p className="text-label text-fg-3">{animated ? 'No keyframe at the playhead. Move to a keyframe to change its ease.' : 'Not animated. Press a property’s key button, or K, to add a keyframe at the playhead.'}</p>
      ) : (
        <>
          <label htmlFor={id} className="text-label text-fg-3">
            Ease to the next keyframe ({keys.length} key{keys.length === 1 ? '' : 's'} here)
          </label>
          <select
            id={id}
            disabled={readOnly}
            value={value}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return;
              const shape = shapeById(v);
              const ease: Ease = shape ? shapeEase(shape) : v === 'custom' ? { bezier: [...bezier] as [number, number, number, number] } : (v as Ease);
              const name = shape ? shape.name : EASES.find((x) => x.value === v)!.label;
              setEaseFor(keys, ease, `Set ease of “${layer.name}” to ${name.toLowerCase()}`);
            }}
            className="h-28 rounded-md border border-line bg-app px-8 text-body text-fg focus:border-accent"
          >
            {value === '' ? <option value="">Mixed</option> : null}
            {EASES.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
            <optgroup label="Shapes">
              {EASE_SHAPES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </optgroup>
          </select>
          {first && same ? (
            <EaseGraph
              layer={layer}
              keys={keys}
              ease={first}
              readOnly={readOnly}
              noNext={keys.every((r) => !layer.anim[r.prop]!.keys.some((k) => k.t > tick))}
            />
          ) : null}
          <BakeTools doc={doc} layer={layer} keys={keys} readOnly={readOnly} />
          {value === 'custom' || shapeById(value) ? <BezierFields bezier={bezier} readOnly={readOnly} onChange={(bz) => setEaseFor(keys, { bezier: bz }, `Set curve of “${layer.name}”`)} /> : null}
        </>
      )}
      <KeyTools readOnly={readOnly} />
    </fieldset>
  );
}

const SINGLE_REASON = {
  noNext: 'This is the last key, so there is nothing to bake towards.',
  hold: 'Hold has nothing to bake.',
  short: 'Segment shorter than 12 frames.',
  flat: 'The next key has the same value.',
  other: 'This key cannot be baked.',
} as const;

const BAKE_KINDS: { kind: BakeKind; label: string }[] = [
  { kind: 'bounce', label: 'Bake bounce' },
  { kind: 'elastic', label: 'Bake elastic' },
];

/** Bake bounce and Bake elastic (ANIM-09): ordinary keys that trace the curve, below the graph. */
function BakeTools({ doc, layer, keys, readOnly }: { doc: ProjectDocument; layer: Layer; keys: KeyRef[]; readOnly: boolean }) {
  const noteId = useId();
  // The reasons are known from the document, so a button says why before it is pressed.
  // The plans depend on the document and the keys only; one per kind per change, not one per render.
  const ids = keys.map((k) => k.keyId).join(',');
  const plans = useMemo(() => ({ bounce: bakePlan(doc, keys, 'bounce'), elastic: bakePlan(doc, keys, 'elastic') }), [doc, ids]);
  const reason = (kind: BakeKind): string | undefined => {
    if (readOnly) return 'Locked. Unlock the layer to edit its keys.';
    const plan = plans[kind];
    if (plan.problem === null) return undefined;
    // One key gets a short reason; several get the counts.
    if (keys.length === 1) {
      const one = (Object.keys(SINGLE_REASON) as (keyof typeof SINGLE_REASON)[]).find((k) => plan.skipped[k] > 0);
      if (one) return SINGLE_REASON[one];
    }
    return plan.problem;
  };
  return (
    <div className="flex flex-col gap-6" data-testid="bake-tools">
      <p className="text-label text-fg-3">Bake as keys</p>
      <div className="flex flex-wrap gap-6">
        {BAKE_KINDS.map(({ kind, label }) => (
          <Button key={kind} size="sm" aria-describedby={noteId} aria-label={`${label} as keys`} disabledReason={reason(kind)} onClick={() => bakeEaseFor(keys, kind)}>
            {label}
          </Button>
        ))}
      </div>
      <p id={noteId} className="text-[11px] text-fg-3">
        {keys.length === 1 ? 'Adds ordinary keys between this key and the next, and changes this key’s ease.' : 'Adds ordinary keys between each key here and its next, and changes each key’s ease.'} Undo removes all of it in one step. Elastic can overshoot; a value past a property’s limit is held at it.
        {keys.length > 1 ? ' A key that cannot be baked is skipped, and the message says why.' : ''}
      </p>
    </div>
  );
}

const SCALE_PERCENT = { min: Math.round(SCALE_LIMITS.min * 100), max: Math.round(SCALE_LIMITS.max * 100) };

/** Copy, paste, duplicate and scale in time for the keys selected in the timeline (TIME-08). */
function KeyTools({ readOnly }: { readOnly: boolean }) {
  const selected = useEditorStore((s) => s.keys.length);
  const copied = useEditorStore((s) => s.clipboard.length);
  const [percent, setPercent] = useState('100');
  const [message, setMessage] = useState<string | null>(null);
  const id = useId();
  if (selected === 0 && copied === 0) return null;
  const locked = readOnly ? 'Locked. Unlock the layer to edit its keys.' : undefined;
  const needKeys = selected === 0 ? 'Select keys in the timeline first.' : undefined;
  const apply = () => {
    const n = Number(percent.replace(',', '.'));
    if (!Number.isFinite(n) || n < SCALE_PERCENT.min || n > SCALE_PERCENT.max) {
      setMessage(`Enter a percent from ${SCALE_PERCENT.min} to ${SCALE_PERCENT.max}.`);
      return;
    }
    setMessage(null);
    if (scaleSelectedKeys(n)) setPercent('100');
  };
  return (
    <div className="mt-4 flex flex-col gap-6 border-t border-line pt-8" data-testid="key-tools">
      <p className="text-label text-fg-3">
        {selected} selected key{selected === 1 ? '' : 's'}
        {copied > 0 ? ` · ${copied} copied` : ''}
      </p>
      <div className="grid grid-cols-3 gap-6">
        <Button size="sm" disabledReason={needKeys} onClick={() => void copySelectedKeys()}>
          Copy
        </Button>
        <Button size="sm" disabledReason={copied === 0 ? 'Copy keys first.' : locked} onClick={() => void pasteCopiedKeys()}>
          Paste
        </Button>
        <Button size="sm" disabledReason={needKeys ?? locked} onClick={() => void duplicateSelectedKeys()}>
          Duplicate
        </Button>
      </div>
      <div className="flex items-end gap-6">
        <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-2 text-label text-fg-3">
          Scale time (%)
          <input
            id={id}
            value={percent}
            readOnly={readOnly}
            inputMode="decimal"
            onChange={(e) => setPercent(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && apply()}
            className="h-28 w-full min-w-0 rounded-md border border-line bg-app px-6 text-body tabular-nums text-fg focus:border-accent"
          />
        </label>
        <Button size="sm" disabledReason={needKeys ?? locked} onClick={apply}>
          Scale
        </Button>
      </div>
      <p role="status" className={cx('text-[11px] text-warning-text', !message && 'sr-only')}>
        {message ?? ''}
      </p>
    </div>
  );
}

/** Custom curve control points: x in 0–1, y in −0.5–1.5 (PROJECT_SCHEMA §7.11). */
function BezierFields({ bezier, readOnly, onChange }: { bezier: readonly number[]; readOnly: boolean; onChange: (b: [number, number, number, number]) => void }) {
  const labels = ['x1', 'y1', 'x2', 'y2'];
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-6">
        {bezier.map((v, i) => (
          <label key={labels[i]} className="flex flex-col gap-2 text-label text-fg-3">
            {labels[i]}
            <input
              defaultValue={String(v)}
              key={`${labels[i]}${v}`}
              readOnly={readOnly}
              inputMode="decimal"
              className="h-28 w-full min-w-0 rounded-md border border-line bg-app px-6 text-body tabular-nums text-fg focus:border-accent"
              onBlur={(e) => {
                const n = Number(e.target.value.replace(',', '.'));
                if (!Number.isFinite(n)) {
                  setMessage('Enter a number.');
                  e.target.value = String(v);
                  return;
                }
                const [lo, hi] = i % 2 === 0 ? [0, 1] : [-0.5, 1.5];
                const c = Math.min(hi, Math.max(lo, n));
                setMessage(c !== n ? `${labels[i]} is limited to ${lo}–${hi}.` : null);
                const next = [...bezier] as [number, number, number, number];
                next[i] = c;
                if (c !== v) onChange(next);
                e.target.value = String(c);
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
          </label>
        ))}
      </div>
      <p role="status" className={cx('text-[11px] text-warning-text', !message && 'sr-only')}>
        {message ?? ''}
      </p>
    </div>
  );
}

function shown(layer: Layer, def: FieldDef, tick: number): string {
  return String(round(propAt(layer, def.prop, tick) * def.factor, 2));
}

function NumberField({ layer, def, readOnly, tick }: { layer: Layer; def: FieldDef; readOnly: boolean; tick: number }) {
  const id = useId();
  const stored = shown(layer, def, tick);
  const [text, setText] = useState(stored);
  const [message, setMessage] = useState<string | null>(null);
  // Only text the user typed is committed on blur: the shown value also changes when the playhead moves.
  const dirty = useRef(false);
  // The frame the typing began on: a keyed value lands there even if the playhead moved since (DEC-043).
  const typedAt = useRef(tick);
  useEffect(() => {
    if (!dirty.current) setText(stored);
  }, [stored]);
  const lim = limitsFor(layer, def.prop);
  const animated = isAnimated(layer, def.prop);
  const keyHere = !!layer.anim[def.prop]?.keys.some((k) => k.t === tick);

  const commit = (raw: string) => {
    const at = dirty.current ? typedAt.current : tick;
    dirty.current = false;
    const n = Number(raw.replace(',', '.').trim());
    if (raw.trim() === '' || !Number.isFinite(n)) {
      setMessage('Enter a number.');
      setText(stored);
      return;
    }
    let v = n / def.factor;
    if (lim && (v < lim.min || v > lim.max)) {
      v = Math.min(lim.max, Math.max(lim.min, v));
      setMessage(`${def.label} is limited to ${round(lim.min * def.factor)}–${round(lim.max * def.factor)} ${def.unit}.`);
    } else setMessage(null);
    if (at !== tick || String(round(v * def.factor, 2)) !== stored) setLayerProps(layer.id, { [def.prop]: v }, `Set ${def.label.toLowerCase()} of “${layer.name}”`, at);
    setText(String(round(v * def.factor, 2)));
  };

  const keyLabel = keyHere ? `Remove ${def.label} keyframe at the playhead` : `Add ${def.label} keyframe at the playhead`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-label text-fg-3">
          {def.label}
        </label>
        <button
          type="button"
          aria-label={keyLabel}
          title={keyLabel}
          aria-pressed={keyHere}
          disabled={readOnly}
          onClick={() => (keyHere ? removeKeyAtPlayhead(layer.id, [def.prop]) : addKeyAtPlayhead([def.prop]))}
          className="flex h-18 w-18 items-center justify-center rounded-sm hover:bg-raised disabled:opacity-[var(--disabled-opacity)]"
        >
          <span className={cx('block h-8 w-8 rotate-45 border', keyHere ? 'border-[var(--color-warning-text)] bg-warning' : animated ? 'border-[var(--color-warning-text)]' : 'border-fg-3')} />
        </button>
      </div>
      <div className={cx('flex h-28 items-center rounded-md border bg-app px-8', message ? 'border-warning' : animated ? 'border-[var(--color-warning-text)]' : 'border-line', !readOnly && 'focus-within:border-accent')}>
        <input
          id={id}
          inputMode="decimal"
          value={text}
          readOnly={readOnly}
          aria-readonly={readOnly || undefined}
          aria-describedby={`${id}-msg`}
          onChange={(e) => {
            if (!dirty.current) typedAt.current = tick;
            dirty.current = true;
            setText(e.target.value);
          }}
          onBlur={() => {
            if (!readOnly && dirty.current && text !== stored) commit(text);
            else if (dirty.current) {
              dirty.current = false;
              setText(stored);
            }
          }}
          onKeyDown={(e) => {
            if (readOnly) return;
            if (e.key === 'Enter') commit(text);
            else if (e.key === 'Escape') {
              dirty.current = false;
              setText(stored);
              setMessage(null);
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const step = (e.shiftKey ? 10 : 1) * def.step * (e.key === 'ArrowUp' ? 1 : -1);
              commit(String(Number(stored) + step));
            }
          }}
          className={cx('w-full min-w-0 bg-transparent text-body tabular-nums', readOnly ? 'text-fg-3' : 'text-fg')}
        />
        <span className="pl-4 text-label text-fg-muted">{def.unit}</span>
      </div>
      {/* Always mounted, so screen readers announce a new message (role=status). */}
      <p id={`${id}-msg`} role="status" className={cx('text-[11px]', message ? 'text-warning-text' : 'text-fg-3', !message && 'sr-only')}>
        {message ?? (animated ? (keyHere ? 'Keyframe at the playhead.' : 'Animated: an edit adds a keyframe here.') : '')}
      </p>
    </div>
  );
}
