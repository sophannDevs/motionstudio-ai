// The inspector's Character section for a character layer (CHAR-02, CHAR-03, CHAR-04): choose a part and edit
// its pose at the playhead (keys, rotation clamped to its limits with a message), and choose each swap set's
// variant at the playhead (hold keys). The rest pose and the sets themselves are edited in Character Studio.
import { useEffect, useId, useState } from 'react';
import { useGo } from '../../nav';

import type { Layer, ProjectDocument } from '../../../shared/schema';
import { partValueAt } from '../../../shared/commands';
import { swapVariantAt, type PartProp } from '../../../shared/evaluator';
import { Button } from '../../ui';
import { cx } from '../../ui/cx';
import { useEditorStore } from './editorStore';
import { round } from './editorActions';
import { GestureSection } from './GestureSection';
import { PART_PROP_LABEL, clearSwapKey, copyPoseFromSelection, pasteCopiedPose, partKeyAt, setPartValues, setSwapVariant, swapKeyAt, togglePartKey } from './characterKeys';

const FIELDS: { prop: PartProp; unit: string; factor: number }[] = [
  { prop: 'x', unit: 'px', factor: 1 },
  { prop: 'y', unit: 'px', factor: 1 },
  { prop: 'rotation', unit: '°', factor: 1 },
  { prop: 'scaleX', unit: '%', factor: 100 },
  { prop: 'scaleY', unit: '%', factor: 100 },
];

const SLOT_TITLE = { expression: 'Expression', mouth: 'Mouth', pose: 'Pose', custom: 'Set' } as const;

function KeyDiamond({ on, label, onClick, disabled }: { on: boolean; label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={on} disabled={disabled} onClick={onClick} className="flex h-18 w-18 items-center justify-center rounded-sm hover:bg-raised disabled:opacity-[var(--disabled-opacity)]">
      <span className={cx('block h-8 w-8 rotate-45 border', on ? 'border-[var(--color-warning-text)] bg-warning' : 'border-fg-3')} />
    </button>
  );
}

function PartField({ layer, partId, prop, unit, factor, tick, readOnly, value, onMessage }: { layer: Layer; partId: string; prop: PartProp; unit: string; factor: number; tick: number; readOnly: boolean; value: number; onMessage: (m: string | null) => void }) {
  const id = useId();
  const shown = String(round(value * factor, 2));
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);
  const keyed = partKeyAt(layer, partId, prop, tick);
  const label = PART_PROP_LABEL[prop];
  const commit = () => {
    const n = Number(text.replace(',', '.').trim());
    if (text.trim() === '' || !Number.isFinite(n)) {
      onMessage('Enter a number.');
      return setText(shown);
    }
    if (String(round(n, 2)) === shown) return;
    onMessage(setPartValues(layer.id, partId, { [prop]: n / factor }, tick));
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-label text-fg-3">
          Part {prop === 'x' || prop === 'y' ? label : label.toLowerCase()}
        </label>
        <KeyDiamond on={keyed} disabled={readOnly} label={`${keyed ? 'Remove' : 'Add'} part ${label.toLowerCase()} keyframe at the playhead`} onClick={() => togglePartKey(layer.id, partId, [prop])} />
      </div>
      <div className="flex h-28 items-center rounded-md border border-line bg-app px-8 focus-within:border-accent">
        <input
          id={id}
          inputMode="decimal"
          value={text}
          readOnly={readOnly}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          className="w-full min-w-0 bg-transparent text-body tabular-nums text-fg"
        />
        <span className="pl-4 text-label text-fg-muted">{unit}</span>
      </div>
    </div>
  );
}

export function CharacterInspector({ doc, layer, tick, readOnly }: { doc: ProjectDocument; layer: Layer; tick: number; readOnly: boolean }) {
  const go = useGo();
  const partId = useEditorStore((s) => s.part);
  const pose = useEditorStore((s) => s.pose);
  const selectPart = useEditorStore((s) => s.selectPart);
  const [message, setMessage] = useState<string | null>(null);
  const c = layer.characterId !== undefined ? doc.entities.characters[layer.characterId] : undefined;
  if (!c) return null;
  const rig = c.kind === 'cutout' ? c.rig : undefined;
  const part = rig && partId ? rig.parts[partId] : undefined;
  const sets = rig ? Object.values(rig.swapSets) : [];
  return (
    <fieldset className="flex flex-col gap-8" aria-label="Character">
      <legend className="mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3">Character · {c.name}</legend>
      {!rig ? (
        <p className="text-label text-fg-3">A static character moves as one image. Make it a cut-out in Character Studio to animate its parts.</p>
      ) : (
        <>
          <label className="flex flex-col gap-2 text-label text-fg-3">
            Part
            <select
              aria-label="Part"
              value={part?.id ?? ''}
              onChange={(e) => {
                setMessage(null);
                selectPart(e.target.value || null);
              }}
              className="h-28 rounded-md border border-line bg-app px-8 text-body text-fg focus:border-accent"
            >
              <option value="">Whole character</option>
              {rig.drawOrder.map((id) => (
                <option key={id} value={id}>
                  {rig.parts[id]?.name}
                </option>
              ))}
            </select>
          </label>
          {part ? (
            <>
              <div className="grid grid-cols-2 gap-8">
                {FIELDS.map((f) => (
                  <PartField key={f.prop} layer={layer} partId={part.id} {...f} tick={tick} readOnly={readOnly} value={partValueAt(layer, part, f.prop, tick)} onMessage={setMessage} />
                ))}
              </div>
              <p role="status" className={cx('text-[11px]', message ? 'text-warning-text' : 'text-fg-3')}>
                {message ?? (part.rotationLimits ? `Turns from ${part.rotationLimits.min}° to ${part.rotationLimits.max}°. Edits add keyframes at the playhead.` : 'Edits add keyframes at the playhead. Drag the round handle on the canvas to turn it.')}
              </p>
            </>
          ) : (
            <p className="text-label text-fg-3">Choose a part, or click one on the canvas, to turn or move it.</p>
          )}
          <GestureSection key={c.id} layer={layer} c={{ ...c, rig }} readOnly={readOnly} />
          <div className="flex flex-col gap-6" data-testid="pose-tools">
            <p className="text-label text-fg-3">Copy and paste pose{pose ? ` · from “${pose.layerName}”` : ''}</p>
            <div className="grid grid-cols-2 gap-6">
              <Button size="sm" aria-label="Copy pose at the playhead" onClick={() => void copyPoseFromSelection()}>
                Copy pose
              </Button>
              <Button
                size="sm"
                aria-label="Paste pose at the playhead"
                disabledReason={!pose ? 'Copy a pose first.' : readOnly ? 'Locked. Unlock the layer to edit its keys.' : undefined}
                onClick={() => void pasteCopiedPose()}
              >
                Paste pose
              </Button>
            </div>
            <p className="text-[11px] text-fg-3">A pose is every part’s placement at the playhead. Pasting adds part keys there. It is not saved when you quit.</p>
          </div>
          {sets.map((set) => {
            const v = swapVariantAt(layer, set, tick);
            const keyed = swapKeyAt(layer, set.id, tick);
            return (
              <div key={set.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor={`swap-${set.id}`} className="text-label text-fg-3">
                    {SLOT_TITLE[set.slot]} · {set.name}
                  </label>
                  {keyed ? <KeyDiamond on disabled={readOnly} label={`Remove ${set.name.toLowerCase()} keyframe at the playhead`} onClick={() => clearSwapKey(layer.id, set.id)} /> : null}
                </div>
                <select
                  id={`swap-${set.id}`}
                  disabled={readOnly}
                  value={v.id}
                  onChange={(e) => setSwapVariant(layer.id, set.id, e.target.value)}
                  className="h-28 rounded-md border border-line bg-app px-8 text-body text-fg focus:border-accent"
                >
                  {set.variants.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                      {x.id === set.defaultVariantId ? ' (default)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
          {sets.length > 0 ? <p className="text-[11px] text-fg-3">A change is a hold keyframe: it swaps at exactly the playhead’s frame.</p> : null}
        </>
      )}
      <Button size="sm" icon="characters" onClick={() => go({ to: 'characters', id: c.id, tab: rig ? 'rigging' : 'overview' })}>
        Open in Character Studio
      </Button>
    </fieldset>
  );
}
