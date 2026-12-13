// Character Studio · Body parts (CHAR-02; DD-20): the parts a cut-out is made of, each an imported image. New
// parts hang from a chosen parent; pivots and limits are set in Rigging.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, EmptyState } from '../../ui';
import { useProjectStore } from '../../state/projectStore';
import type { Character } from '../../../shared/evaluator';
import { MAX_RIG_PARTS } from '../../../shared/schema';
import { addPartsFrom, convertToCutoutAction, removePartAction } from './characterActions';
import { AssetImage, ImagePicker } from './parts';

/** Static characters are one image; parts, rigging and sets need a cut-out (CHARACTER_ENGINE §2). */
export function NeedsCutout({ c }: { c: Character }) {
  const navigate = useNavigate();
  return (
    <EmptyState
      icon="characters"
      title={`“${c.name}” is a static character`}
      action={
        <Button variant="primary" onClick={() => convertToCutoutAction(c.id) && navigate(`/characters/${c.id}/parts`)}>
          Make cut-out
        </Button>
      }
    >
      A static character is one image. Make it a cut-out to give it parts, pivots and expression, mouth and pose sets. Its image becomes the first part, and you can undo this.
    </EmptyState>
  );
}

export function BodyPartsTab({ c }: { c: Character }) {
  const doc = useProjectStore((s) => s.doc)!;
  const [open, setOpen] = useState(false);
  const rig = c.rig;
  const parts = rig ? rig.drawOrder.map((id) => rig.parts[id]).filter((p) => p !== undefined) : [];
  const [parent, setParent] = useState<string>(() => parts[0]?.id ?? '');
  if (c.kind !== 'cutout' || !rig) return <NeedsCutout c={c} />;
  const full = parts.length >= MAX_RIG_PARTS;
  const imageOf = (p: (typeof parts)[number]) => p.assetId ?? (p.swapSetId ? rig.swapSets[p.swapSetId]?.variants.find((v) => v.id === rig.swapSets[p.swapSetId!]?.defaultVariantId)?.assetId : undefined);
  return (
    <div className="flex flex-col gap-12">
      <div className="flex items-center gap-12">
        <h2 className="text-h2 font-semibold">
          Body parts <span className="text-label font-normal text-fg-3">· {parts.length} of at most {MAX_RIG_PARTS}, back to front</span>
        </h2>
        <div className="flex-1" />
        <label className="flex items-center gap-6 text-label text-fg-2">
          Hang new parts from
          <select value={parent} onChange={(e) => setParent(e.target.value)} className="h-28 rounded-md border border-line bg-app px-6 text-body text-fg">
            <option value="">No parent (root)</option>
            {parts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <Button variant="primary" icon="plus" onClick={() => setOpen(true)} {...(full ? { disabledReason: `A character has at most ${MAX_RIG_PARTS} parts.` } : {})}>
          Add parts…
        </Button>
      </div>
      <p className="text-label text-fg-3">Each part is one image: a head, an arm, a hand. Set where it turns and what it hangs from in Rigging.</p>
      {parts.length === 0 ? (
        <EmptyState icon="characters" title="No parts yet">
          Add at least one part to use this character in a scene.
        </EmptyState>
      ) : (
        <ul aria-label="Body parts" className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-10">
          {parts.map((p) => {
            const set = p.swapSetId ? rig.swapSets[p.swapSetId] : undefined;
            return (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-lg border border-line-subtle bg-card">
                <span className="checker flex h-110 items-center justify-center">
                  <AssetImage assetId={imageOf(p)} className="h-full w-full" />
                </span>
                <span className="flex flex-col gap-2 px-10 py-8">
                  <span className="truncate text-body font-semibold text-fg">{p.name}</span>
                  <span className="text-label text-fg-3">
                    {p.parentId ? `Hangs from ${rig.parts[p.parentId]?.name ?? '—'}` : 'Root'}
                    {set ? ` · shows ${set.name}` : ''}
                  </span>
                  <span className="mt-4">
                    <Button size="sm" icon="trash" onClick={() => removePartAction(c.id, p.id)} aria-label={`Remove ${p.name}`}>
                      Remove
                    </Button>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <ImagePicker
        open={open}
        title={`Add parts to ${c.name}`}
        multiple
        confirm="Add parts"
        onClose={() => setOpen(false)}
        onPick={(assets) => {
          addPartsFrom(c.id, assets, parent && doc.entities.characters[c.id]?.rig?.parts[parent] ? parent : undefined);
          setOpen(false);
        }}
      />
    </div>
  );
}
