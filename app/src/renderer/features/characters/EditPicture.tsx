// "Edit…" on a picture of a set (ASSET-06, DEV-241; P16A_IMPORT_UI_PROPOSAL §3): its label, name and image, corrected in
// one undo step. The picture keeps its ID, so the timeline's changes that use it keep working.
import { useEffect, useState } from 'react';
import { EXPRESSIONS, MOUTH_SHAPES, labelProblem, tagName, updateVariant, type SwapSetDef, type SwapVariant } from '../../../shared/commands';
import type { Character } from '../../../shared/evaluator';
import { lineLanguage } from '../../../shared/text/khmer';
import { confirmLeave, useLeaveGuard } from '../../nav';
import { commandToast } from '../../state/projectActions';
import { useProjectStore } from '../../state/projectStore';
import { Button, Dialog, Select } from '../../ui';
import { AssetImage, ImagePicker } from './parts';

type Expression = (typeof EXPRESSIONS)[number];
type Mouth = (typeof MOUTH_SHAPES)[number];

export function EditPicture({ c, set, picture, onClose }: { c: Character; set: SwapSetDef; picture: SwapVariant; onClose: () => void }) {
  const assets = useProjectStore((s) => s.doc!.entities.assets);
  const [open, setOpen] = useState(true);
  const [picking, setPicking] = useState(false);
  const was = picture.expression ?? picture.mouthShape ?? '';
  const [tag, setTag] = useState<Expression | Mouth | ''>(was);
  const [name, setName] = useState(picture.name);
  /** The user named the picture, here or before, so the name stays when the label changes. */
  const [named, setNamed] = useState(was !== '' && picture.name !== tagName(was));
  const [assetId, setAssetId] = useState(picture.assetId);

  const tags: readonly (Expression | Mouth)[] = set.slot === 'expression' ? EXPRESSIONS : set.slot === 'mouth' ? MOUTH_SHAPES : [];
  // An expression can have a name of its own; a mouth shape without a label is only one that has none yet.
  const none = set.slot === 'expression' ? 'Other…' : was === '' ? 'No shape' : null;
  const changed = tag !== was || name !== picture.name || assetId !== picture.assetId;
  // Only what is changed here can be refused: another picture may have had the same name before.
  const problem = name.trim() === '' ? 'Type a name.' : labelProblem(set, picture.id, { ...(tag !== '' && tag !== was ? { tag } : {}), ...(name !== picture.name ? { name } : {}) });
  const size = (id: string) => `${assets[id]?.image?.width}×${assets[id]?.image?.height}`;

  useLeaveGuard(open && changed, { title: `Leave Edit ${picture.name}?`, body: 'Your changes have not been saved. If you leave, they are lost.' });
  // First the dialog closes and gives the focus back, then it goes away.
  useEffect(() => {
    if (!open) onClose();
  }, [open, onClose]);
  const askToClose = async () => {
    if (!changed || (await confirmLeave())) setOpen(false);
  };
  const setLabel = (next: Expression | Mouth | '') => {
    if (next !== '' && !named) setName(tagName(next));
    setTag(next);
  };
  const save = () => {
    if (problem) return;
    const label = set.slot === 'expression' ? { expression: (tag || null) as Expression | null } : set.slot === 'mouth' ? { mouthShape: (tag || null) as Mouth | null } : {};
    if (changed && useProjectStore.getState().apply(`Edit “${picture.name}”`, updateVariant(c.id, set.id, picture.id, { name, assetId, ...label })))
      commandToast({ tone: 'success', title: `Saved “${name.trim()}”` });
    setOpen(false);
  };

  return (
    <>
      <Dialog
        open={open}
        title={`Edit ${picture.name}`}
        width={440}
        onRequestClose={() => void askToClose()}
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" disabledReason={problem ?? undefined} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-16 text-body text-fg-2">
          <span className="checker flex size-100 shrink-0 items-center justify-center rounded-lg border border-line-subtle">
            <AssetImage assetId={assetId} className="h-full w-full" />
          </span>
          <div className="grid min-w-0 flex-1 grid-cols-[52px_minmax(0,1fr)] items-center gap-x-10 gap-y-10">
            {tags.length > 0 ? (
              <label className="contents">
                Label
                <Select
                  className="justify-self-start"
                  value={tag}
                  options={[...tags.map((t) => ({ value: t, label: tagName(t) })), ...(none ? [{ value: '' as const, label: none }] : [])]}
                  onChange={setLabel}
                />
              </label>
            ) : null}
            <label className="contents">
              Name
              <input
                lang={lineLanguage(name, 'en')}
                value={name}
                maxLength={120}
                onChange={(e) => {
                  setName(e.target.value);
                  setNamed(true);
                }}
                className="h-28 min-w-0 rounded-md border border-line bg-app px-9 text-ctl-md text-fg outline-none focus:border-accent"
              />
            </label>
            <span>Image</span>
            <span className="flex min-w-0 items-center gap-8">
              <span className="truncate text-fg" title={assets[assetId]?.name}>
                {assets[assetId]?.name ?? 'No image'}
              </span>
              <Button size="sm" aria-label="Change the image" onClick={() => setPicking(true)}>
                Change…
              </Button>
            </span>
            {/* Always there, so that a screen reader hears the first text too. */}
            <div role="status" className="col-span-2 flex flex-col gap-4 text-label">
              {problem ? <p className="text-warning-text">{problem}</p> : null}
              {size(assetId) !== size(picture.assetId) ? (
                <p>
                  This image is {size(assetId)} and the one before is {size(picture.assetId)}, so the character may jump.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </Dialog>
      <ImagePicker
        open={picking}
        title={`Image for ${picture.name}`}
        multiple={false}
        confirm="Use image"
        onClose={() => setPicking(false)}
        onPick={([a]) => {
          setPicking(false);
          if (a) setAssetId(a.id);
        }}
      />
    </>
  );
}
