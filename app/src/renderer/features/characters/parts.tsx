// Building blocks for Character Studio (SCR-04, DD-20): image thumbnails, type and readiness badges, a number
// field that commits once, the Library image picker, and a rig preview drawn with the shared evaluator.
import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useLeaveGuard } from '../../nav';
import { Button, Dialog, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import type { Asset, ProjectDocument } from '../../../shared/schema';
import type { Readiness } from '../../../shared/character';
import { readinessLabel } from '../../../shared/character';
import { partImage, rigBounds, rigMatrices, type Character, type Matrix2x3 } from '../../../shared/evaluator';
import { apply, corners, invert, multiply, translate } from '../../../shared/evaluator';
import { FULL_BOX, isVisibleAt, useVisiblePixels } from '../../stage/visiblePixels';
import { useProjectStore } from '../../state/projectStore';
import { importImages, useImportStore } from '../../state/importFiles';
import { IMPORT_START, ImportProgress } from '../../shell/ImportStatus';
import { projectImages } from './characterActions';

export const mediaUrl = (session: string, assetId: string) => `ms-media://${encodeURIComponent(session)}/asset/${encodeURIComponent(assetId)}`;

/** An asset's image, or a warning mark when it is missing or a placeholder. */
export function AssetImage({ assetId, className, alt = '' }: { assetId: string | undefined; className?: string; alt?: string }) {
  const session = useProjectStore((s) => s.session);
  const asset = useProjectStore((s) => (assetId ? s.doc?.entities.assets[assetId] : undefined));
  const missing = useProjectStore((s) => (assetId ? s.availability[assetId] === 'missing' : false));
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [assetId]);
  if (!session || !asset || !assetId || missing || broken || asset.placeholder)
    return (
      <span className={cx('flex items-center justify-center text-warning-text', className)}>
        <Icon name="warning" size={18} label={asset ? 'Image missing' : 'No image'} />
      </span>
    );
  return <img src={mediaUrl(session, assetId)} alt={alt} draggable={false} onError={() => setBroken(true)} className={cx('object-contain', className)} />;
}

export function TypeBadge({ kind }: { kind: Character['kind'] }) {
  const label = kind === 'cutout' ? 'Cut-out' : kind === 'static' ? 'Static' : 'Voice only';
  return <span className={cx('rounded-full border px-6 text-label', kind === 'cutout' ? 'border-teal text-teal' : 'border-line-strong text-fg-2')}>{label}</span>;
}

export function ReadyBadge({ readiness, framed = false }: { readiness: Readiness; framed?: boolean }) {
  const label = readinessLabel(readiness);
  const tone = !readiness.ready ? 'text-fg-2' : 'text-success-text';
  return (
    <span className={cx('inline-flex items-center gap-4 text-label', tone, framed && 'rounded-full border border-current px-8 py-1')} data-ready={readiness.ready}>
      <Icon name={readiness.ready ? 'success' : 'neutral'} size={12} />
      {label}
    </span>
  );
}

/** A number input that commits on blur or Enter, once per edit, so each edit is one undo step. */
export function NumberField({ label, value, onCommit, step = 1, suffix, min, max }: { label: string; value: number; onCommit: (v: number) => void; step?: number; suffix?: string; min?: number; max?: number }) {
  const shown = Math.round(value * 100) / 100;
  const [text, setText] = useState(String(shown));
  useEffect(() => setText(String(shown)), [shown]);
  const commit = () => {
    const v = Number(text);
    if (text.trim() === '' || !Number.isFinite(v)) return setText(String(shown));
    if (v !== shown) onCommit(v);
  };
  return (
    <label className="flex min-w-0 items-center gap-6 text-label text-fg-2">
      <span className="w-36 shrink-0">{label}</span>
      <input
        type="number"
        aria-label={label}
        value={text}
        step={step}
        {...(min !== undefined ? { min } : {})}
        {...(max !== undefined ? { max } : {})}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className={cx('h-28 w-full min-w-0 rounded-md border border-line bg-app px-8 text-body text-fg outline-none focus:border-accent', suffix && 'pr-18')}
      />
      {suffix ? <span className="-ml-22 w-14 shrink-0 text-fg-3">{suffix}</span> : null}
    </label>
  );
}

/** A card with a heading, as in the design's Overview panels. */
export function Card({ title, aside, children, className }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-xl border border-line-subtle bg-panel p-16', className)}>
      {title ? (
        <div className="mb-12 flex items-center gap-8">
          <h2 className="text-body font-semibold text-fg">{title}</h2>
          <div className="flex-1" />
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/**
 * Picks images from the project's Library, or imports new ones through the existing import path. The result
 * is the chosen images, in the order picked.
 */
export function ImagePicker({ open, title, multiple, confirm, onClose, onPick, extra }: { open: boolean; title: string; multiple: boolean; confirm: string; onClose: () => void; onPick: (assets: Asset[]) => void; extra?: ReactNode }) {
  const doc = useProjectStore((s) => s.doc);
  const availability = useProjectStore((s) => s.availability);
  const images = useMemo(() => (doc ? projectImages(doc) : []), [doc]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  // Also true while an import that started on another screen runs.
  const busy = useImportStore((s) => s.progress !== null) || picking;
  // The app's messages lie behind this dialog, so the result of an import made here is also shown in it.
  const [imported, setImported] = useState(false);
  const result = useImportStore((s) => s.result);
  useEffect(() => {
    if (!open) return;
    setChosen([]);
    setImported(false);
  }, [open]);
  // The leave guard (REQ-05 AC2, Q-04): a chosen image is not used yet, so leaving asks first.
  useLeaveGuard(open && chosen.length > 0, { title: `Leave ${title}?`, body: 'The chosen images have not been used yet. If you leave, the choice is lost.' });
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : multiple ? [...c, id] : [id]));
  const doImport = async () => {
    setPicking(true);
    // A picked file the project already has gives the picture that is here, so it can still be chosen.
    const picked = (await importImages('copy')).filter((a) => a.kind === 'image' && !a.placeholder);
    setPicking(false);
    setImported(true);
    if (picked.length > 0) setChosen((c) => (multiple ? [...new Set([...c, ...picked.map((a) => a.id)])] : [picked[0]!.id]));
  };
  const pick = () => {
    const byId = new Map(images.map((a) => [a.id, a]));
    const assets = chosen.map((id) => byId.get(id)).filter((a): a is Asset => a !== undefined);
    if (assets.length > 0) onPick(assets);
  };
  return (
    <Dialog
      open={open}
      title={title}
      width={640}
      onRequestClose={onClose}
      footer={
        <>
          <Button icon="upload" busy={busy} onClick={() => void doImport()} {...IMPORT_START}>
            Import images…
          </Button>
          <div className="flex-1" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={pick} {...(chosen.length === 0 ? { disabledReason: 'Choose an image first.' } : {})}>
            {confirm}
            {chosen.length > 1 ? ` (${chosen.length})` : ''}
          </Button>
        </>
      }
    >
      {extra}
      <ImportProgress className="pb-12" />
      <p role="status" className="whitespace-pre-line break-words text-label text-fg-2 not-empty:pb-12">
        {imported && !busy ? result : null}
      </p>
      {images.length === 0 ? (
        <EmptyState icon="assets" title="No images in this project yet">
          Import PNG, JPEG or WebP images. Transparent PNGs work best for characters.
        </EmptyState>
      ) : (
        <ul aria-label="Project images" className="grid max-h-[360px] grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-8 overflow-y-auto">
          {images.map((a) => {
            const on = chosen.includes(a.id);
            const missing = availability[a.id] === 'missing';
            return (
              <li key={a.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(a.id)}
                  onDoubleClick={() => !multiple && onPick([a])}
                  className={cx('flex w-full flex-col overflow-hidden rounded-lg border bg-card text-left', on ? 'border-accent' : 'border-line-subtle hover:border-line-strong')}
                >
                  <span className="checker flex h-80 items-center justify-center bg-app">
                    <AssetImage assetId={a.id} className="h-full w-full" />
                  </span>
                  <span className="truncate px-6 py-4 text-label text-fg">{a.name}</span>
                  {missing ? <span className="px-6 pb-4 text-label text-warning-text">Missing</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}

// ---------- rig preview ----------

type Rig = NonNullable<Character['rig']>;

export interface RigView {
  box: { x: number; y: number; width: number; height: number };
  parts: { partId: string; assetId: string; matrix: Matrix2x3; width: number; height: number }[];
  /** Each part's matrix in rig space (pivot at the image's pivot). */
  matrices: Map<string, Matrix2x3>;
}

/** The rig at rest, or with one swap set showing a chosen variant, drawn with the shared evaluator's math. */
export function rigView(doc: ProjectDocument, rig: Rig, missing: ReadonlySet<string>, show?: { setId: string; variantId: string }): RigView {
  const usable = (id: string) => !!doc.entities.assets[id] && !missing.has(id) && !doc.entities.assets[id]?.placeholder;
  const sizeOf = (id: string) => {
    const img = doc.entities.assets[id]?.image;
    return img ? { width: img.width, height: img.height } : { width: 200, height: 200 };
  };
  const box = rigBounds(rig, sizeOf, usable);
  const layer = show
    ? ({ id: '_', name: '', kind: 'character', visible: true, locked: false, base: {}, blendMode: 'normal', anim: { [`swap.${show.setId}`]: { keys: [{ id: '_k', t: 0, value: show.variantId, ease: 'hold' }] } } } as const)
    : undefined;
  const matrices = rigMatrices(rig, layer as never, 0);
  const parts: RigView['parts'] = [];
  for (const id of rig.drawOrder) {
    const part = rig.parts[id];
    const m = matrices.get(id);
    if (!part || !m) continue;
    const img = partImage(rig, part, layer as never, 0, usable);
    if (!img) continue;
    parts.push({ partId: id, assetId: img.assetId, matrix: multiply(m, translate(img.offset.x, img.offset.y)), ...sizeOf(img.assetId) });
  }
  return { box, parts, matrices };
}

const css = (m: Matrix2x3) => `matrix(${m.join(',')})`;

/**
 * Draws a rig in a box: each part is an image with its rig matrix, scaled to fit. Parts can be selected; the
 * selected part shows its pivot and, when it has limits, the allowed rotation as a wedge.
 */
export function RigCanvas({
  doc,
  rig,
  selected,
  onSelect,
  show,
  height = 420,
  onPivotDrag,
  label,
}: {
  doc: ProjectDocument;
  rig: Rig;
  selected?: string | null;
  onSelect?: (partId: string) => void;
  show?: { setId: string; variantId: string };
  height?: number;
  /** Called once when a pivot drag ends, with the new pivot in the part's image pixels. */
  onPivotDrag?: (partId: string, pivot: { x: number; y: number }) => void;
  label: string;
}) {
  const session = useProjectStore((s) => s.session);
  const availability = useProjectStore((s) => s.availability);
  const missing = useMemo(() => new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k)), [availability]);
  const view = useMemo(() => rigView(doc, rig, missing, show), [doc, rig, missing, show]);
  const [drag, setDrag] = useState<{ partId: string; dx: number; dy: number } | null>(null);
  const pad = 24;
  const k = view.box.height > 0 ? Math.min(1, (height - pad * 2) / view.box.height, 520 / Math.max(1, view.box.width)) : 1;
  const w = Math.max(80, view.box.width * k + pad * 2);
  const toView = multiply(translate(pad, pad), multiply([k, 0, 0, k, 0, 0], translate(-view.box.x, -view.box.y)));
  const sel = selected ? rig.parts[selected] : undefined;
  const selM = sel ? view.matrices.get(sel.id) : undefined;
  const pivotAt = (m: Matrix2x3, px: number, py: number) => {
    const v = multiply(toView, m);
    return { x: v[0] * px + v[2] * py + v[4], y: v[1] * px + v[3] * py + v[5] };
  };
  const pivot = sel && selM ? pivotAt(selM, sel.pivot.x, sel.pivot.y) : null;
  const visible = useVisiblePixels(session, useMemo(() => view.parts.map((p) => doc.entities.assets[p.assetId]), [view, doc]));
  /** What can be seen of the selected part, in its image's pixels. */
  const seen = (() => {
    const p = sel ? view.parts.find((x) => x.partId === sel.id) : undefined;
    if (!p) return null;
    const b = visible(p.assetId)?.box ?? FULL_BOX;
    return { matrix: p.matrix, x: b.x * p.width, y: b.y * p.height, width: b.width * p.width, height: b.height * p.height };
  })();
  /**
   * Selects the front-most part with a visible pixel under the pointer (CHAR-11 AC5). The browser gives the
   * front-most image box; from there back, each image is checked for a visible pixel.
   */
  const pick = (e: ReactPointerEvent<HTMLDivElement>) => {
    const top = (e.target as Element).getAttribute('data-part');
    if (!onSelect || top === null) return;
    const from = view.parts.findIndex((p) => p.partId === top);
    const r = e.currentTarget.getBoundingClientRect();
    const at = { x: e.clientX - r.left - e.currentTarget.clientLeft, y: e.clientY - r.top - e.currentTarget.clientTop };
    for (let i = from; i >= 0; i--) {
      const p = view.parts[i]!;
      const pixels = visible(p.assetId);
      if (i === from && !pixels) return onSelect(p.partId); // the browser has already checked its box
      const back = invert(multiply(toView, p.matrix));
      const q = back ? apply(back, at.x, at.y) : null;
      if (q && isVisibleAt(pixels, q.x / p.width, q.y / p.height)) return onSelect(p.partId);
    }
  };
  const start = (e: ReactPointerEvent) => {
    if (!sel || !onPivotDrag) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ partId: sel.id, dx: 0, dy: 0 });
    e.stopPropagation();
  };
  const move = (e: ReactPointerEvent) => {
    if (!drag) return;
    setDrag({ ...drag, dx: drag.dx + e.movementX, dy: drag.dy + e.movementY });
  };
  const end = () => {
    if (!drag || !sel || !selM) return setDrag(null);
    // A screen move turned back into the part's image pixels: invert the linear part of its view matrix.
    const v = multiply(toView, selM);
    const det = v[0] * v[3] - v[1] * v[2];
    if (det !== 0 && (drag.dx !== 0 || drag.dy !== 0)) {
      const ix = (v[3] * drag.dx - v[2] * drag.dy) / det;
      const iy = (-v[1] * drag.dx + v[0] * drag.dy) / det;
      onPivotDrag?.(sel.id, { x: Math.round(sel.pivot.x + ix), y: Math.round(sel.pivot.y + iy) });
    }
    setDrag(null);
  };
  const lim = sel?.rotationLimits;
  const wedge = (() => {
    if (!pivot || !lim || !sel || !selM) return null;
    // Where the part points now (pivot to the centre of what is visible), turned by how far it may still go each way.
    const centre = seen ? pivotAt(seen.matrix, seen.x + seen.width / 2, seen.y + seen.height / 2) : pivot;
    const now = Math.atan2(centre.y - pivot.y, centre.x - pivot.x) * (180 / Math.PI);
    const r = 46;
    const p = (deg: number) => {
      const a = ((now + deg - sel.rest.rotation) * Math.PI) / 180;
      return `${pivot.x + r * Math.cos(a)},${pivot.y + r * Math.sin(a)}`;
    };
    const large = lim.max - lim.min > 180 ? 1 : 0;
    return `M${pivot.x},${pivot.y} L${p(lim.min)} A${r},${r} 0 ${large} 1 ${p(lim.max)} Z`;
  })();
  if (!session) return null;
  return (
    <div
      role="group"
      aria-label={label}
      className="checker relative mx-auto overflow-hidden rounded-lg border border-line-subtle"
      style={{ width: w, height }}
      onPointerDown={pick}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={() => setDrag(null)}
    >
      {view.parts.map((p) => (
        <img
          key={p.partId}
          src={mediaUrl(session, p.assetId)}
          alt=""
          draggable={false}
          data-part={p.partId}
          className={cx('absolute left-0 top-0 max-w-none origin-top-left select-none', onSelect && 'cursor-pointer')}
          style={{ width: p.width, height: p.height, transform: css(multiply(toView, p.matrix)) }}
        />
      ))}
      <svg className="pointer-events-none absolute inset-0" width={w} height={height} aria-hidden="true">
        {seen ? (
          <polygon
            data-part-outline={sel!.id}
            points={corners(multiply(multiply(toView, seen.matrix), translate(seen.x, seen.y)), seen.width, seen.height).map((q) => `${q.x},${q.y}`).join(' ')}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2"
          />
        ) : null}
        {wedge ? <path d={wedge} fill="color-mix(in srgb, var(--color-warning) 25%, transparent)" stroke="var(--color-warning)" strokeWidth="1.5" /> : null}
      </svg>
      {pivot ? (
        <button
          type="button"
          aria-label={`Pivot of ${sel!.name}. Drag to move it, or type X and Y under Pivot.`}
          onPointerDown={start}
          className={cx('absolute size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent', onPivotDrag ? 'cursor-move' : 'pointer-events-none')}
          style={{ left: pivot.x + (drag?.dx ?? 0), top: pivot.y + (drag?.dy ?? 0) }}
        />
      ) : null}
    </div>
  );
}
