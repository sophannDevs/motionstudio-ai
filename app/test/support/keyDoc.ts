// A small project with keyed object layers, for the value-graph tests (DEV-187).
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type ProjectDocument } from '../../src/shared/schema';

export const FPS = 30;
export const FRAME = TIMEBASE / FPS;
export type Anim = ProjectDocument['entities']['layers'][string]['anim'];
type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'hold' | { bezier: [number, number, number, number] };
export const key = (id: string, frame: number, value: number | string, ease: Ease = 'linear') => ({ id, t: frame * FRAME, value, ease });

/** Object layers by ID, each with the given keys; the camera is the one the project makes. Options set per-layer flags. */
export function keyDoc(layers: Record<string, Anim>, opts: { locked?: string[]; group?: { id: string; children: string[]; locked?: boolean } } = {}): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-20T09:00:00.000Z', appVersion: '0.1.0' });
  doc.entities.assets.ob = {
    id: 'ob',
    kind: 'image',
    name: 'ob.png',
    storage: 'copied',
    path: 'assets/images/ob.png',
    sizeBytes: 100,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 100, height: 100, hasAlpha: false },
    origin: { kind: 'import' },
    importedAt: '2026-12-20T09:00:00.000Z',
  };
  const grouped = new Set(opts.group?.children ?? []);
  for (const [id, anim] of Object.entries(layers)) {
    doc.entities.layers[id] = { id, name: id, kind: 'object', assetId: 'ob', visible: true, locked: opts.locked?.includes(id) ?? false, base: { x: 100, y: 100 }, anim, blendMode: 'normal' };
    if (!grouped.has(id)) doc.order.visualRoot.push(id);
    doc.entities.clips[`C${id}`] = { id: `C${id}`, layerId: id, start: 0, duration: 10 * TIMEBASE };
  }
  if (opts.group) {
    doc.entities.layers[opts.group.id] = { id: opts.group.id, name: opts.group.id, kind: 'group', visible: true, locked: opts.group.locked ?? false, base: {}, anim: {}, blendMode: 'normal', children: opts.group.children };
    doc.order.visualRoot.push(opts.group.id);
  }
  return doc;
}
