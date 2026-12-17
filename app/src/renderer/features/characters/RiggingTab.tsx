// Character Studio · Rigging, reduced to pivots, parents and rotation limits (CHAR-02; DD-20;
// characters-rigging.png). The hierarchy on the left, the rig at rest in the middle (drag the pivot), and the
// selected part's settings on the right. Every change is one undo step; re-parenting refuses cycles.
import { useEffect, useRef, useState } from 'react';
import { registerSelectionScope } from '../../state/selectionScopes';
import { Button, EmptyState } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { moveInDrawOrder, updatePart, type PartPatch } from '../../../shared/commands';
import type { Character } from '../../../shared/evaluator';
import { removePartAction, reparentAction } from './characterActions';
import { NumberField, RigCanvas } from './parts';
import { NeedsCutout } from './BodyPartsTab';
import { warnLimit } from '../editor/characterKeys';

type Rig = NonNullable<Character['rig']>;

/** Parts in tree order with their depth, roots first in draw order. */
function tree(rig: Rig): { id: string; depth: number }[] {
  const out: { id: string; depth: number }[] = [];
  const seen = new Set<string>();
  const isRoot = (x: string) => {
    const p = rig.parts[x]?.parentId;
    return p === undefined || !rig.parts[p];
  };
  const children = (id: string | undefined) => rig.drawOrder.filter((x) => (id === undefined ? isRoot(x) : rig.parts[x]?.parentId === id));
  const walk = (id: string, depth: number) => {
    if (seen.has(id) || depth > 64) return;
    seen.add(id);
    out.push({ id, depth });
    for (const c of children(id)) walk(c, depth + 1);
  };
  for (const r of children(undefined)) walk(r, 0);
  for (const id of rig.drawOrder) if (!seen.has(id)) walk(id, 0);
  return out;
}

export function RiggingTab({ c }: { c: Character }) {
  const doc = useProjectStore((s) => s.doc)!;
  const apply = useProjectStore((s) => s.apply);
  const rig = c.rig;
  const [selected, setSelected] = useState<string | null>(() => rig?.drawOrder.at(-1) ?? null);
  // Undo brings back the part a command started from; Redo the one shown when Undo ran (REQ-06 AC4; DEV-058).
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  useEffect(
    () =>
      registerSelectionScope('rigging', {
        capture: () => selectedRef.current,
        restore: (snap) => setSelected(snap as string | null),
      }),
    [],
  );
  if (c.kind !== 'cutout' || !rig) return <NeedsCutout c={c} />;
  if (rig.drawOrder.length === 0)
    return (
      <EmptyState icon="characters" title="No parts to rig">
        Add parts in Body parts first.
      </EmptyState>
    );
  const part = selected ? rig.parts[selected] : undefined;
  const edit = (label: string, patch: PartPatch) => {
    if (!part) return;
    const before = part.rest.rotation;
    apply(`${label} “${part.name}”`, updatePart(c.id, part.id, patch));
    // Narrowed limits move the rest rotation inside them: say so (architecture review).
    const after = useProjectStore.getState().doc?.entities.characters[c.id]?.rig?.parts[part.id]?.rest.rotation;
    if (patch.rotationLimits && after !== undefined && after !== before) warnLimit(`The rest rotation of “${part.name}” moved from ${before}° to ${after}° to fit the limits.`);
  };
  const order = rig.drawOrder.indexOf(part?.id ?? '');
  const items = tree(rig);
  return (
    <div className="flex min-h-[520px] gap-12">
      <section aria-label="Part hierarchy" className="w-220 shrink-0 rounded-xl border border-line-subtle bg-panel p-10">
        <h2 className="mb-8 text-body font-semibold">
          Part hierarchy <span className="font-normal text-fg-3">· {items.length} parts</span>
        </h2>
        <ul aria-label="Parts" className="flex flex-col gap-2">
          {items.map(({ id, depth }) => (
            <li key={id}>
              <button
                type="button"
                aria-current={id === selected ? 'true' : undefined}                onClick={() => setSelected(id)}
                className={cx('flex w-full items-center gap-6 rounded-md py-4 pr-6 text-left text-body', id === selected ? 'bg-selected text-fg' : 'text-fg-2 hover:bg-raised')}
                style={{ paddingLeft: 6 + depth * 14 }}
              >
                <span className="size-6 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span className="truncate">{rig.parts[id]!.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Rig preview" className="flex min-w-0 flex-1 flex-col items-center gap-8 rounded-xl border border-line-subtle bg-panel p-12">
        <p className="text-label text-fg-3">At rest · click a part to select it; drag its pivot to move where it turns</p>
        <RigCanvas
          doc={doc}
          rig={rig}
          selected={selected}
          onSelect={setSelected}
          label={`${c.name} at rest`}
          onPivotDrag={(id, pivot) => apply(`Move pivot of “${rig.parts[id]?.name ?? 'part'}”`, updatePart(c.id, id, { pivot }))}
        />
        <p className="text-label text-fg-3">The amber wedge shows the allowed rotation. Scenes clamp rotation to it.</p>
      </section>
      <section aria-label="Part settings" className="flex w-300 shrink-0 flex-col gap-10 rounded-xl border border-line-subtle bg-panel p-12">
        {!part ? (
          <p className="text-body text-fg-3">Select a part.</p>
        ) : (
          <>
            <h2 className="text-body font-semibold">
              Part · {part.name} <span className="font-normal text-fg-3">{part.parentId ? `· on ${rig.parts[part.parentId]?.name ?? '—'}` : '· root'}</span>
            </h2>
            <label className="flex items-center gap-6 text-label text-fg-2">
              <span className="w-60 shrink-0">Name</span>
              <input
                key={`${part.id}-${part.name}`}
                defaultValue={part.name}
                aria-label="Part name"
                onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== part.name && edit('Rename', { name: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                className="h-28 w-full rounded-md border border-line bg-app px-8 text-body text-fg outline-none focus:border-accent"
              />
            </label>
            <label className="flex items-center gap-6 text-label text-fg-2">
              <span className="w-60 shrink-0">Parent</span>
              <select
                aria-label="Parent"
                value={part.parentId ?? ''}
                onChange={(e) => reparentAction(c.id, part.id, e.target.value || null)}
                className="h-28 w-full rounded-md border border-line bg-app px-6 text-body text-fg"
              >
                <option value="">No parent (root)</option>
                {rig.drawOrder
                  .filter((id) => id !== part.id)
                  .map((id) => (
                    <option key={id} value={id}>
                      {rig.parts[id]!.name}
                    </option>
                  ))}
              </select>
            </label>
            <fieldset className="flex flex-col gap-6">
              <legend className="mb-4 text-label font-semibold text-fg">Pivot · image pixels</legend>
              <div className="grid grid-cols-2 gap-8">
                <NumberField label="X" value={part.pivot.x} onCommit={(x) => edit('Move pivot of', { pivot: { x, y: part.pivot.y } })} />
                <NumberField label="Y" value={part.pivot.y} onCommit={(y) => edit('Move pivot of', { pivot: { x: part.pivot.x, y } })} />
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-6">
              <legend className="mb-4 text-label font-semibold text-fg">Rest pose · on its parent</legend>
              <div className="grid grid-cols-2 gap-8">
                <NumberField label="X" value={part.rest.x} onCommit={(x) => edit('Move', { rest: { x } })} />
                <NumberField label="Y" value={part.rest.y} onCommit={(y) => edit('Move', { rest: { y } })} />
                <NumberField label="Rot" value={part.rest.rotation} suffix="°" onCommit={(rotation) => edit('Rotate', { rest: { rotation } })} />
                <NumberField label="Scale" value={part.rest.scaleX} step={0.05} onCommit={(s) => edit('Scale', { rest: { scaleX: s, scaleY: s } })} />
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-6">
              <legend className="mb-4 text-label font-semibold text-fg">Rotation limits</legend>
              <label className="flex items-center gap-6 text-label text-fg-2">
                <input
                  type="checkbox"
                  checked={part.rotationLimits !== undefined}
                  onChange={(e) => edit(e.target.checked ? 'Limit rotation of' : 'Remove limits of', { rotationLimits: e.target.checked ? { min: -90, max: 90 } : null })}
                />
                Limit how far it turns
              </label>
              {part.rotationLimits ? (
                <div className="grid grid-cols-2 gap-8">
                  <NumberField label="Min" value={part.rotationLimits.min} suffix="°" min={-360} max={360} onCommit={(min) => edit('Limit rotation of', { rotationLimits: { min, max: part.rotationLimits!.max } })} />
                  <NumberField label="Max" value={part.rotationLimits.max} suffix="°" min={-360} max={360} onCommit={(max) => edit('Limit rotation of', { rotationLimits: { min: part.rotationLimits!.min, max } })} />
                </div>
              ) : null}
            </fieldset>
            <div className="flex items-center gap-6 border-t border-line-subtle pt-10">
              <span className="whitespace-nowrap text-label text-fg-2">Order {order + 1} of {rig.drawOrder.length}</span>
              <div className="flex-1" />
              <Button size="sm" icon="backward" onClick={() => apply(`Send “${part.name}” backward`, moveInDrawOrder(c.id, part.id, order - 1))} {...(order <= 0 ? { disabledReason: 'Already at the back.' } : {})}>
                Back
              </Button>
              <Button size="sm" icon="forward" onClick={() => apply(`Bring “${part.name}” forward`, moveInDrawOrder(c.id, part.id, order + 1))} {...(order >= rig.drawOrder.length - 1 ? { disabledReason: 'Already at the front.' } : {})}>
                Forward
              </Button>
            </div>
            <Button size="sm" icon="trash" onClick={() => {
              removePartAction(c.id, part.id);
              setSelected(null);
            }}>
              Remove part
            </Button>
          </>
        )}
      </section>
    </div>
  );
}
