// The audio panel's Mouth section for one clip (LIP-03; DEV-222; DD-34): moves a character's mouth with how loud the
// clip is, as ordinary keys. It is not lip sync, and the keys do not follow the clip afterwards.
import { useState } from 'react';
import { clipMouthKeys, clipMouthProblem, mouthLayers, suggestMouthLayer } from '../../../shared/commands';
import type { ProjectDocument } from '../../../shared/schema';
import { Button, Select } from '../../ui';
import { addClipMouth } from './gestureActions';

/** Give it the clip's ID as its key, so that another clip starts with its own speaker. */
export function MouthSection({ doc, clipId }: { doc: ProjectDocument; clipId: string }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const layers = mouthLayers(doc);
  // A layer can go away, or its mouth set with it.
  const layerId = layers.find((l) => l.id === chosen)?.id ?? suggestMouthLayer(doc, clipId) ?? '';
  const replaced = clipMouthKeys(doc, { clipId, layerId });
  const add = async () => {
    setBusy(true);
    await addClipMouth({ clipId, layerId });
    setBusy(false);
  };
  return (
    <section aria-label="Mouth" className="flex flex-col gap-6 border-t border-line-subtle pt-12">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-fg-3">Mouth</h3>
      {layers.length > 0 ? (
        <label className="flex flex-col gap-2 text-label text-fg-3">
          Character
          <Select aria-label="Character" compact value={layerId} options={layers.map((l) => ({ value: l.id, label: l.name }))} onChange={setChosen} />
        </label>
      ) : null}
      <Button size="sm" busy={busy} disabledReason={clipMouthProblem(doc, { clipId, layerId }) ?? undefined} onClick={() => void add()}>
        Move mouth with this sound
      </Button>
      {replaced > 0 ? <p className="text-label text-fg-2">{replaced === 1 ? '1 mouth key in this time will be replaced.' : `${replaced} mouth keys in this time will be replaced.`}</p> : null}
      <p className="text-[11px] text-fg-3">Follows how loud the sound is; not lip sync. Music or noise keeps the mouth moving. Run it again if you move, trim or regenerate the clip.</p>
    </section>
  );
}
