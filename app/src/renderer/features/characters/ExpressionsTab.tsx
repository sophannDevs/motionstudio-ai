// Character Studio · Expressions: expression (8), mouth (7) and pose sets (CHAR-03, CHAR-04; DD-20;
// characters-expressions.png). Each set is shown by one part; a variant is an imported image. Scenes choose a
// variant with hold keys at the playhead (the editor's inspector).
import { useState } from 'react';
import { Button } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { setDefaultVariant, type SwapSlot } from '../../../shared/commands';
import type { Character } from '../../../shared/evaluator';
import { SLOT_LABEL, addSwapSetFrom, addVariantsFrom, removeSwapSetAction, removeVariantAction } from './characterActions';
import { AssetImage, ImagePicker, RigCanvas } from './parts';
import { NeedsCutout } from './BodyPartsTab';
import { EditPicture } from './EditPicture';
import { MakeMouth } from './MakeMouth';

type Rig = NonNullable<Character['rig']>;

const SLOTS: { slot: SwapSlot; title: string; target: number | null; hint: string }[] = [
  { slot: 'expression', title: 'Expressions', target: 8, hint: 'Neutral, Happy, Sad, Surprised, Angry, Thinking, Serious and Wink, in that order. A new face part hangs from the part you choose.' },
  { slot: 'mouth', title: 'Mouth shapes', target: 7, hint: 'Rest, AI, E, O, U, MBP and FV, in that order. A missing shape falls back to Rest.' },
  { slot: 'pose', title: 'Poses', target: null, hint: 'Whole-body images swapped by keys (sprite poses). The set takes over the part you choose.' },
];

type Picking = { kind: 'new'; slot: SwapSlot; target: string } | { kind: 'more'; setId: string } | null;

/** A likely parent for a face or mouth: a part called "head", else the front-most root. */
function defaultParent(rig: Rig, slot: SwapSlot): string {
  if (slot === 'pose') return rig.drawOrder.find((id) => rig.parts[id]?.parentId === undefined) ?? rig.drawOrder[0] ?? '';
  return rig.drawOrder.find((id) => /head/i.test(rig.parts[id]?.name ?? '')) ?? rig.drawOrder.find((id) => rig.parts[id]?.parentId === undefined) ?? '';
}

export function ExpressionsTab({ c }: { c: Character }) {
  const doc = useProjectStore((s) => s.doc)!;
  const apply = useProjectStore((s) => s.apply);
  const [picking, setPicking] = useState<Picking>(null);
  const [preview, setPreview] = useState<{ setId: string; variantId: string } | null>(null);
  const [targets, setTargets] = useState<Partial<Record<SwapSlot, string>>>({});
  const [making, setMaking] = useState(false);
  const [editing, setEditing] = useState<{ setId: string; variantId: string } | null>(null);
  const rig = c.rig;
  if (c.kind !== 'cutout' || !rig) return <NeedsCutout c={c} />;
  const sets = Object.values(rig.swapSets);
  const shown = preview && rig.swapSets[preview.setId]?.variants.some((v) => v.id === preview.variantId) ? preview : null;
  const editedSet = editing ? rig.swapSets[editing.setId] : undefined;
  const edited = editedSet?.variants.find((v) => v.id === editing!.variantId);
  const shownName = shown ? rig.swapSets[shown.setId]!.variants.find((v) => v.id === shown.variantId)!.name : null;
  return (
    <div className="flex gap-16">
      <div className="flex min-w-0 flex-1 flex-col gap-18">
        {SLOTS.map(({ slot, title, target, hint }) => {
          const ofSlot = sets.filter((s) => s.slot === slot);
          const chosen = targets[slot] ?? defaultParent(rig, slot);
          return (
            <section key={slot} aria-label={title} className="flex flex-col gap-8">
              <div className="flex flex-wrap items-center gap-10">
                <h2 className="text-h2 font-semibold">
                  {title} · {c.name}
                </h2>
                {target ? (
                  <span className="text-label text-fg-3">
                    {Math.min(ofSlot.reduce((n, s) => n + s.variants.length, 0), target)} of {target}
                  </span>
                ) : null}
                <div className="flex-1" />
                {slot === 'mouth' && ofSlot.length === 0 ? (
                  <Button onClick={() => setMaking(true)}>Make from the drawing…</Button>
                ) : null}
                <label className="flex items-center gap-6 text-label text-fg-2">
                  {slot === 'pose' ? 'Takes over' : 'Hangs from'}
                  <select
                    aria-label={`${slot === 'pose' ? 'Takes over' : 'Hangs from'} (${title})`}
                    value={chosen}
                    onChange={(e) => setTargets({ ...targets, [slot]: e.target.value })}
                    className="h-28 rounded-md border border-line bg-app px-6 text-body text-fg"
                  >
                    {slot !== 'pose' ? <option value="">No parent (root)</option> : null}
                    {rig.drawOrder.map((id) => (
                      <option key={id} value={id}>
                        {rig.parts[id]!.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Button icon="plus" onClick={() => setPicking({ kind: 'new', slot, target: chosen })} {...(slot === 'pose' && !chosen ? { disabledReason: 'Add a part first.' } : {})}>
                  New {slot === 'expression' ? 'expression' : slot === 'mouth' ? 'mouth' : 'pose'} set…
                </Button>
              </div>
              <p className="text-label text-fg-3">{hint}</p>
              {ofSlot.length === 0 ? <p className="rounded-lg border border-dashed border-line px-12 py-10 text-body text-fg-3">No {title.toLowerCase()} set yet.</p> : null}
              {ofSlot.map((set) => (
                <div key={set.id} className="flex flex-col gap-8 rounded-xl border border-line-subtle bg-panel p-12">
                  <div className="flex items-center gap-8">
                    <h3 className="text-body font-semibold">{set.name}</h3>
                    <span className="text-label text-fg-3">
                      · shown by {Object.values(rig.parts).find((p) => p.swapSetId === set.id)?.name ?? 'no part'} · {set.variants.length} image{set.variants.length === 1 ? '' : 's'}
                    </span>
                    <div className="flex-1" />
                    <Button size="sm" icon="plus" aria-label={`Add images to ${set.name}`} onClick={() => setPicking({ kind: 'more', setId: set.id })}>
                      Add images…
                    </Button>
                    <Button size="sm" icon="trash" aria-label={`Remove set ${set.name}`} onClick={() => removeSwapSetAction(c.id, set.id)}>
                      Remove set
                    </Button>
                  </div>
                  <ul aria-label={set.name} className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-8">
                    {set.variants.map((v) => {
                      const isDefault = v.id === set.defaultVariantId;
                      const on = shown?.setId === set.id && shown.variantId === v.id;
                      return (
                        <li key={v.id} className={cx('flex flex-col overflow-hidden rounded-lg border bg-card', on ? 'border-accent' : 'border-line-subtle')}>
                          <button type="button" aria-pressed={on} onClick={() => setPreview({ setId: set.id, variantId: v.id })} className="flex flex-col text-left">
                            <span className="checker flex h-90 items-center justify-center">
                              <AssetImage assetId={v.assetId} className="h-full w-full" />
                            </span>
                            <span className="px-8 pt-6 text-body font-semibold text-fg">{v.name}</span>
                            <span className="px-8 text-label text-fg-3">{isDefault ? 'Default image' : (v.expression ?? v.mouthShape ?? '') !== v.name && (v.expression ?? v.mouthShape) ? (v.expression ?? v.mouthShape) : ' '}</span>
                          </button>
                          <span className="flex flex-wrap gap-4 px-6 py-6">
                            {!isDefault ? (
                              <Button size="sm" aria-label={`Make ${v.name} the default`} onClick={() => apply(`Make “${v.name}” the default`, setDefaultVariant(c.id, set.id, v.id))}>
                                Default
                              </Button>
                            ) : null}
                            <Button size="sm" aria-label={`Edit ${v.name}`} onClick={() => setEditing({ setId: set.id, variantId: v.id })}>
                              Edit…
                            </Button>
                            <Button size="sm" icon="trash" aria-label={`Remove ${v.name}`} onClick={() => removeVariantAction(c.id, set.id, v.id)}>
                              Remove
                            </Button>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <aside aria-label="Preview" className="flex w-300 shrink-0 flex-col gap-10 border-l border-line-subtle pl-16">
        <h2 className="text-body font-semibold">Preview{shownName ? ` · ${shownName}` : ' · defaults'}</h2>
        <RigCanvas doc={doc} rig={rig} {...(shown ? { show: shown } : {})} height={320} label={`${c.name} preview`} />
        <p className="text-label text-fg-3">Click an image to preview it on the character. In a scene, set expression, mouth and pose at the playhead from the editor’s inspector; each change is a hold key, so it swaps at exactly that frame.</p>
      </aside>
      <MakeMouth c={{ ...c, rig }} open={making} onClose={() => setMaking(false)} />
      {editedSet && edited ? <EditPicture key={edited.id} c={c} set={editedSet} picture={edited} onClose={() => setEditing(null)} /> : null}
      <ImagePicker
        open={picking !== null}
        title={picking?.kind === 'more' ? `Add images to ${rig.swapSets[picking.setId]?.name ?? 'set'}` : `New ${picking?.kind === 'new' ? SLOT_LABEL[picking.slot].toLowerCase() : ''} set`}
        multiple
        confirm={picking?.kind === 'more' ? 'Add images' : 'Create set'}
        onClose={() => setPicking(null)}
        onPick={(assets) => {
          if (picking?.kind === 'more') addVariantsFrom(c.id, picking.setId, assets);
          else if (picking?.kind === 'new') addSwapSetFrom(c.id, picking.slot, assets, picking.slot === 'pose' ? { partId: picking.target } : picking.target ? { parentId: picking.target } : {});
          setPicking(null);
        }}
      />
    </div>
  );
}
