// "Make from the drawing" on the Expressions tab (CHAR-12; DD-33, proposal §3): the part cut as the mouth becomes the
// rest shape, and an open shape is placed where it was. The result is an ordinary mouth set, which script staging and
// the Talk gesture already use.
import { useEffect, useMemo, useRef, useState } from 'react';
import { addMouthSet, mouthSetProblem } from '../../../shared/commands';
import type { Rect } from '../../../shared/character';
import { invert, multiply, type Character, type Matrix2x3 } from '../../../shared/evaluator';
import type { Asset } from '../../../shared/schema';
import { useLeaveGuard } from '../../nav';
import { FULL_BOX, useVisiblePixels } from '../../stage/visiblePixels';
import { commandToast, saveMadeImage } from '../../state/projectActions';
import { useProjectStore } from '../../state/projectStore';
import { Button, Dialog, Select } from '../../ui';
import { newId } from '../editor/editorActions';
import { drawOpenMouth, mouthImages } from './mouthImage';
import { ImagePicker, NumberField, mediaUrl, rigView } from './parts';

type Rig = NonNullable<Character['rig']>;
const VIEW = 280;
/** How much of the face the preview shows, in mouth widths [A]. */
const ZOOM_OUT = 4;

/** The box in whole pixels, inside the image and at least 2 pixels each way. */
function inside(box: Rect, size: { width: number; height: number }): Rect {
  const width = Math.max(2, Math.min(size.width, Math.round(box.width)));
  const height = Math.max(2, Math.min(size.height, Math.round(box.height)));
  return { width, height, x: Math.max(0, Math.min(size.width - width, Math.round(box.x))), y: Math.max(0, Math.min(size.height - height, Math.round(box.y))) };
}

/** Parts that can be the mouth: they hang from another part and show one image. */
export const mouthCandidates = (rig: Rig): string[] => rig.drawOrder.filter((id) => rig.parts[id]?.parentId !== undefined && rig.parts[id]!.assetId !== undefined);

function OpenShape({ box, picture, css }: { box: Rect; picture: CanvasImageSource | null; css: React.CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.max(1, Math.round(css.width as number));
  const h = Math.max(1, Math.round(css.height as number));
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, w, h);
    drawOpenMouth(g, { x: 0, y: 0, width: w, height: h }, picture);
  }, [picture, w, h, box.width, box.height]);
  return <canvas ref={ref} width={w} height={h} className="h-full w-full" />;
}

export function MakeMouth({ c, open, onClose }: { c: Character & { rig: Rig }; open: boolean; onClose: () => void }) {
  const doc = useProjectStore((s) => s.doc)!;
  const session = useProjectStore((s) => s.session);
  const availability = useProjectStore((s) => s.availability);
  const rig = c.rig;
  const candidates = mouthCandidates(rig);
  const [part, setPart] = useState<string | null>(null);
  const [edited, setEdited] = useState<Rect | null>(null);
  const [chosen, setChosen] = useState<{ assetId: string; picture: CanvasImageSource } | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; box: Rect } | null>(null);
  // Cleared when the screen goes away, so that a save still running changes nothing afterwards.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  useEffect(() => {
    if (!open) return;
    setPart(null);
    setEdited(null);
    setChosen(null);
    setProblem(null);
  }, [open]);
  useLeaveGuard(open && (busy || edited !== null || chosen !== null), { title: 'Leave the mouth set?', body: 'The mouth set has not been made yet. If you leave, its placing is lost.' });

  const partId = part !== null && candidates.includes(part) ? part : (candidates.find((id) => /mouth|lips/i.test(rig.parts[id]!.name)) ?? '');
  const mouth = partId ? rig.parts[partId] : undefined;
  const asset = mouth?.assetId !== undefined ? doc.entities.assets[mouth.assetId] : undefined;
  const size = asset?.image;
  const visible = useVisiblePixels(session, useMemo(() => [asset], [asset]));
  const seen = useMemo(() => {
    const b = (asset && visible(asset.id)?.box) ?? FULL_BOX;
    return size ? { x: b.x * size.width, y: b.y * size.height, width: b.width * size.width, height: b.height * size.height } : null;
  }, [asset, size, visible]);
  // To start with: where the drawn mouth is, a little taller.
  const box: Rect | null =
    edited ??
    (seen && size
      ? (() => {
          const height = Math.max(seen.height, seen.width * 0.6);
          return inside({ x: seen.x + seen.width / 2 - seen.width / 2, y: seen.y + seen.height / 2 - height / 2, width: seen.width, height }, size);
        })()
      : null);
  // Until the mouth's pixels are read, its place is not known.
  const reading = !!asset?.image?.hasAlpha && !visible(asset.id);

  const view = useMemo(() => {
    const missing = new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k));
    return rigView(doc, rig, missing);
  }, [doc, rig, availability]);
  // Everything is shown in the mouth image's own pixels, so the shape's place is what gets saved.
  const back = mouth ? invert(view.matrices.get(mouth.id)!) : null;
  const side = seen ? Math.max(64, Math.max(seen.width, seen.height) * ZOOM_OUT) : 1;
  const k = VIEW / side;
  const origin = seen ? { x: seen.x + seen.width / 2 - side / 2, y: seen.y + seen.height / 2 - side / 2 } : { x: 0, y: 0 };
  const toView: Matrix2x3 = [k, 0, 0, k, -origin.x * k, -origin.y * k];

  const change = (next: Partial<Rect>) => {
    if (!box || !size) return;
    setEdited(inside({ ...box, ...next }, size));
    setProblem(null);
  };

  const choose = async (picked: Asset) => {
    if (!session) return;
    try {
      setChosen({ assetId: picked.id, picture: await mouthImages.load(mediaUrl(session, picked.id)) });
      setProblem(null);
      // The picture keeps its own shape.
      const own = picked.image;
      if (box && own) {
        const height = (box.width * own.height) / own.width;
        change({ y: box.y + box.height / 2 - height / 2, height });
      }
    } catch {
      setProblem(`“${picked.name}” could not be read.`);
    }
  };

  const create = async () => {
    if (!box || !size || !mouth) return;
    setBusy(true);
    setProblem(null);
    try {
      const before = useProjectStore.getState().doc?.entities.characters[c.id];
      const saved = await saveMadeImage(`${c.name} mouth open`, mouthImages.png(size, box, chosen?.picture ?? null));
      if (!alive.current) return;
      if (!saved.ok) return setProblem(saved.error.message);
      const now = useProjectStore.getState().doc;
      if (!now || now.entities.characters[c.id] !== before) return setProblem('The character changed while the image was saved. Try again.');
      const input = { characterId: c.id, partId: mouth.id, open: saved.value, ids: { set: newId('set'), rest: newId('var'), open: newId('var') } };
      const refused = mouthSetProblem(now, input);
      if (refused) return setProblem(refused);
      const store = useProjectStore.getState();
      if (!store.apply(`Make a mouth set for “${c.name}”`, addMouthSet(input))) return setProblem('The mouth set could not be made.');
      store.setAvailability({ [saved.value.id]: 'ok' });
      commandToast({ tone: 'success', title: `Mouth set made for ${c.name}` });
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The image could not be made.');
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, key: 'x' | 'y' | 'width' | 'height') => <NumberField label={label} value={box?.[key] ?? 0} onCommit={(v) => change({ [key]: v })} />;

  return (
    <>
      <Dialog
        open={open}
        title="Make a mouth set from the drawing"
        width={640}
        onRequestClose={() => {
          if (!busy) onClose();
        }}
        footer={
          <>
            <Button onClick={onClose} disabledReason={busy ? 'The mouth set is being made.' : undefined}>
              Cancel
            </Button>
            <Button variant="primary" busy={busy} disabledReason={!mouth ? 'Choose the part that is the mouth.' : reading ? 'Reading the mouth’s image…' : undefined} onClick={() => void create()}>
              Create mouth set
            </Button>
          </>
        }
      >
        {candidates.length === 0 ? (
          <p className="text-body text-fg-2">First cut the mouth from the head on the Cut out tab, and paint the gap it leaves. Then choose that part here.</p>
        ) : (
          <div className="flex gap-16">
            <div className="flex w-280 flex-col gap-10">
              <label className="flex flex-col gap-2 text-label text-fg-3">
                Mouth part
                <Select
                  aria-label="Mouth part"
                  value={partId}
                  options={[{ value: '', label: 'Choose a part' }, ...candidates.map((id) => ({ value: id, label: rig.parts[id]!.name }))]}
                  onChange={(id) => {
                    setPart(id);
                    setEdited(null);
                  }}
                />
              </label>
              <p className="text-label text-fg-3">The part you choose becomes the shut mouth (Rest). Cut it from the head first and paint the gap, or the old mouth shows behind the open one.</p>
              <div role="radiogroup" aria-label="Open shape" className="flex flex-col gap-4 text-body text-fg">
                <label className="flex items-center gap-6">
                  <input type="radio" name="open-shape" checked={chosen === null} onChange={() => setChosen(null)} />
                  Simple open mouth
                </label>
                <label className="flex items-center gap-6">
                  {/* A click also reopens the choice when an image is already chosen. */}
                  <input type="radio" name="open-shape" checked={chosen !== null} onChange={() => undefined} onClick={() => setPicking(true)} />
                  Choose image…
                </label>
              </div>
              <div className="flex flex-col gap-4">
                {field('X', 'x')}
                {field('Y', 'y')}
                {field('Width', 'width')}
                {field('Height', 'height')}
              </div>
              <p className="text-[11px] text-fg-3">Approximate talking movement, not lip sync.</p>
            </div>
            <div className="flex flex-col gap-6">
              <div role="group" aria-label="Open mouth on the face" className="checker relative overflow-hidden rounded-lg border border-line-subtle" style={{ width: VIEW, height: VIEW }}>
                {session && back && size && box
                  ? view.parts.map((p) =>
                      p.partId === partId ? (
                        <button
                          key={p.partId}
                          type="button"
                          aria-label="Open shape. Drag it, or use the arrow keys."
                          className="absolute touch-none cursor-move outline-offset-2"
                          style={{ left: (box.x - origin.x) * k, top: (box.y - origin.y) * k, width: box.width * k, height: box.height * k }}
                          onPointerDown={(e) => {
                            e.currentTarget.setPointerCapture?.(e.pointerId);
                            drag.current = { x: e.clientX, y: e.clientY, box };
                          }}
                          onPointerMove={(e) => {
                            const d = drag.current;
                            if (d) change({ x: d.box.x + (e.clientX - d.x) / k, y: d.box.y + (e.clientY - d.y) / k });
                          }}
                          onPointerUp={() => (drag.current = null)}
                          onPointerCancel={() => (drag.current = null)}
                          onKeyDown={(e) => {
                            const step = e.shiftKey ? 10 : 1;
                            const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
                            if (!by) return;
                            e.preventDefault();
                            change({ x: box.x + by[0]!, y: box.y + by[1]! });
                          }}
                        >
                          <OpenShape box={box} picture={chosen?.picture ?? null} css={{ width: box.width * k, height: box.height * k }} />
                        </button>
                      ) : (
                        <img
                          key={p.partId}
                          src={mediaUrl(session, p.assetId)}
                          alt=""
                          draggable={false}
                          className="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left select-none"
                          style={{ width: p.width, height: p.height, transform: `matrix(${multiply(toView, multiply(back, p.matrix)).join(',')})` }}
                        />
                      ),
                    )
                  : null}
              </div>
              <p className="max-w-280 text-[11px] text-fg-3">The face with the mouth open. Drag the shape to place it.</p>
            </div>
          </div>
        )}
        {problem ? (
          <p role="alert" className="mt-10 text-body text-warning-text">
            {problem}
          </p>
        ) : null}
      </Dialog>
      <ImagePicker
        open={picking}
        title="Open mouth image"
        multiple={false}
        confirm="Use image"
        onClose={() => setPicking(false)}
        onPick={(assets) => {
          setPicking(false);
          if (assets[0]) void choose(assets[0]);
        }}
      />
    </>
  );
}
