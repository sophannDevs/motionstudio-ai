// Properties inspector (ANIM-02 AC1): fields edit the same stored values as the canvas, in document units.
// Out-of-range input is corrected with an inline message, never silently (INTERACTION_SPEC §4).
import { useEffect, useId, useState } from 'react';
import type { Layer, ProjectDocument } from '../../../shared/schema';
import { PROP_LIMITS, isLocked } from '../../../shared/commands';
import { propValue, type LayerProp } from '../../../shared/evaluator';
import { Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { useEditorStore } from './editorStore';
import { useProjectStore } from '../../state/projectStore';
import { round, setLayerProps, setLockedFor, setVisibleFor } from './editorActions';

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
  return (
    <aside aria-label="Inspector" className="flex w-300 shrink-0 flex-col border-l border-line-subtle bg-panel">
      <div className="flex h-40 shrink-0 items-end border-b border-line-subtle px-16">
        <h2 className="border-b-2 border-accent pb-8 text-body font-semibold text-fg">Properties</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-16">
        {sel.length === 0 ? (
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
      {camera ? (
        <p className="text-label text-fg-3">Camera position, zoom and rotation are edited with the timeline, in a later milestone.</p>
      ) : (
        FIELDS.map((group) => (
          <fieldset key={group.title} className="flex flex-col gap-6">
            <legend className="mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3">{group.title}</legend>
            <div className="grid grid-cols-2 gap-8">
              {group.fields.map((f) => (
                <NumberField key={f.prop} layer={layer} def={f} readOnly={locked} animated={!!layer.anim[f.prop]} />
              ))}
            </div>
          </fieldset>
        ))
      )}
    </div>
  );
}

function shown(layer: Layer, def: FieldDef): string {
  return String(round(propValue(layer, def.prop) * def.factor, 2));
}

function NumberField({ layer, def, readOnly, animated }: { layer: Layer; def: FieldDef; readOnly: boolean; animated: boolean }) {
  const id = useId();
  const stored = shown(layer, def);
  const [text, setText] = useState(stored);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => setText(stored), [stored]);
  const lim = (PROP_LIMITS as Partial<Record<LayerProp, { min: number; max: number }>>)[def.prop];

  const commit = (raw: string) => {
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
    if (String(round(v * def.factor, 2)) !== stored) setLayerProps(layer.id, { [def.prop]: v }, `Set ${def.label.toLowerCase()} of “${layer.name}”`);
    setText(String(round(v * def.factor, 2)));
  };

  const disabled = readOnly || animated;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-fg-3">
        {def.label}
      </label>
      <div className={cx('flex h-28 items-center rounded-md border bg-app px-8', message ? 'border-warning' : 'border-line', !disabled && 'focus-within:border-accent')}>
        <input
          id={id}
          inputMode="decimal"
          value={text}
          readOnly={disabled}
          aria-readonly={disabled || undefined}
          aria-describedby={`${id}-msg`}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => !disabled && text !== stored && commit(text)}
          onKeyDown={(e) => {
            if (disabled) return;
            if (e.key === 'Enter') commit(text);
            else if (e.key === 'Escape') {
              setText(stored);
              setMessage(null);
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const step = (e.shiftKey ? 10 : 1) * def.step * (e.key === 'ArrowUp' ? 1 : -1);
              commit(String(Number(stored) + step));
            }
          }}
          className={cx('w-full min-w-0 bg-transparent text-body tabular-nums', disabled ? 'text-fg-3' : 'text-fg')}
        />
        <span className="pl-4 text-label text-fg-muted">{def.unit}</span>
      </div>
      {/* Always mounted, so screen readers announce a new message (role=status). */}
      <p id={`${id}-msg`} role="status" className={cx('text-[11px]', message ? 'text-warning-text' : 'text-fg-3', !message && !animated && 'sr-only')}>
        {message ?? (animated ? 'Animated: edited with keyframes.' : '')}
      </p>
    </div>
  );
}
