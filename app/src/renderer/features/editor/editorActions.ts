// Editor workflows: each user action is one named command, so Undo shows its name (TIME-05 AC2).
// Locked layers refuse every edit path with the lock message (INTERACTION_SPEC §2, §3).
import type { ProjectDocument } from '../../../shared/schema';
import {
  addImageLayer,
  canGroup,
  deleteLayers,
  duplicateLayers,
  groupLayers,
  isLocked,
  parentOf,
  renameLayer,
  reorderLayers,
  setLocked,
  setVisible,
  topLevel,
  ungroup,
  writeProps,
  type Reorder,
} from '../../../shared/commands';
import { applyLinear, invert, layerFrames, propAt, sceneStarts, type EvalContext, type LayerProp } from '../../../shared/evaluator';
import { projectDuration } from '../../../shared/time';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { undoAction } from '../../state/projectActions';
import { useEditorStore } from './editorStore';

const project = () => useProjectStore.getState();
const editor = () => useEditorStore.getState();

export const newId = (prefix: string): string => `${prefix}-${crypto.randomUUID()}`;

/** The scene under the playhead (scenes follow each other on one timeline, DD-03). */
export function currentScene(doc: ProjectDocument): { id: string; start: number; duration: number; title: string } | null {
  const scenes = sceneStarts(doc);
  const t = editor().playhead;
  return scenes.find((s) => s.start <= t && t < s.start + s.duration) ?? scenes.at(-1) ?? null;
}

export function layerName(doc: ProjectDocument, id: string): string {
  return doc.entities.layers[id]?.name ?? 'layer';
}

/** A command label for one or several layers: “Move “Desk”” or “Move 3 layers”. */
export function labelFor(verb: string, doc: ProjectDocument, ids: readonly string[]): string {
  return ids.length === 1 ? `${verb} “${layerName(doc, ids[0]!)}”` : `${verb} ${ids.length} layers`;
}

/** Shows the lock message and returns true when any of the layers is locked. */
export function refuseLocked(doc: ProjectDocument, ids: readonly string[]): boolean {
  const locked = ids.filter((id) => isLocked(doc, id));
  if (locked.length === 0) return false;
  toast({
    tone: 'warning',
    title: locked.length === 1 ? `“${layerName(doc, locked[0]!)}” is locked` : `${locked.length} layers are locked`,
    detail: 'Unlock it in Layers to edit it.',
    timeout: 3500,
  });
  return true;
}

export function addAssetToScene(assetId: string, kind: 'background' | 'object'): string | null {
  const doc = project().doc;
  const asset = doc?.entities.assets[assetId];
  if (!doc || !asset || asset.kind !== 'image') return null;
  // One clip over the whole project (M2_PLAN, conflict 5); the timeline trims it. A new layer goes in front of
  // the selected one (DD-17).
  const duration = projectDuration(doc);
  if (duration <= 0) return null;
  const id = newId('layer');
  const above = editor().selection.find((x) => doc.entities.layers[x]) ?? null;
  const ok = project().apply(
    `Add “${asset.name}” as ${kind === 'background' ? 'background' : 'object'}`,
    addImageLayer({ id, clipId: newId('clip'), kind, asset, span: { start: 0, duration }, above }),
  );
  if (!ok) return null;
  editor().select([id]);
  return id;
}

function selection(): { doc: ProjectDocument; ids: string[] } | null {
  const doc = project().doc;
  if (!doc) return null;
  const ids = editor().selection.filter((id) => doc.entities.layers[id]);
  return ids.length > 0 ? { doc, ids } : null;
}

export function deleteSelection(): void {
  const s = selection();
  if (!s) return;
  const ids = s.ids.filter((id) => s.doc.entities.layers[id]?.kind !== 'camera');
  if (ids.length === 0) return void toast({ tone: 'info', title: 'The camera cannot be deleted', timeout: 3000 });
  if (refuseLocked(s.doc, ids)) return;
  const label = labelFor('Delete', s.doc, ids);
  if (project().apply(label, deleteLayers(ids))) {
    editor().select([]);
    toast({ tone: 'success', title: label.replace('Delete', 'Deleted'), action: { label: 'Undo', run: undoAction() } });
  }
}

export function duplicateSelection(): void {
  const s = selection();
  if (!s) return;
  const ids = topLevel(s.doc, s.ids).filter((id) => s.doc.entities.layers[id]?.kind !== 'camera');
  if (ids.length === 0) return;
  if (project().apply(labelFor('Duplicate', s.doc, ids), duplicateLayers(ids, () => newId('layer')))) {
    // Each copy sits just in front of its original.
    const after = project().doc!;
    const copies = ids.map((id) => {
      const p = parentOf(after, id);
      const list = p ? (after.entities.layers[p]?.children ?? []) : after.order.visualRoot;
      return list[list.indexOf(id) - 1];
    });
    editor().select(copies.filter((x): x is string => typeof x === 'string'));
  }
}

export function groupSelection(): void {
  const s = selection();
  if (!s) return;
  const ids = topLevel(s.doc, s.ids);
  if (!canGroup(s.doc, ids))
    return void toast({ tone: 'info', title: 'Choose layers side by side to group', detail: 'Layers in different groups, and the camera, cannot be grouped together.', timeout: 4000 });
  if (refuseLocked(s.doc, ids)) return;
  const id = newId('group');
  const n = Object.values(s.doc.entities.layers).filter((l) => l.kind === 'group').length + 1;
  if (project().apply(labelFor('Group', s.doc, ids), groupLayers(ids, id, `Group ${n}`))) editor().select([id]);
}

export function ungroupSelection(): void {
  const s = selection();
  if (!s) return;
  const groups = s.ids.filter((id) => s.doc.entities.layers[id]?.kind === 'group');
  if (groups.length !== 1) return void toast({ tone: 'info', title: 'Select one group to ungroup', timeout: 3000 });
  const g = groups[0]!;
  if (refuseLocked(s.doc, [g])) return;
  const children = s.doc.entities.layers[g]!.children ?? [];
  if (project().apply(labelFor('Ungroup', s.doc, [g]), ungroup(g))) editor().select(children);
}

export function reorderSelection(to: Reorder): void {
  const s = selection();
  if (!s) return;
  const ids = s.ids.filter((id) => s.doc.entities.layers[id]?.kind !== 'camera');
  if (ids.length === 0 || refuseLocked(s.doc, ids)) return;
  const verb = { forward: 'Bring forward', backward: 'Send backward', front: 'Bring to front', back: 'Send to back' }[to];
  project().apply(labelFor(verb, s.doc, ids), reorderLayers(ids, to));
}

/** Visibility and lock are not refused by the lock: they are how a layer is unlocked (INTERACTION_SPEC §3). */
export function setVisibleFor(ids: readonly string[], visible: boolean): void {
  const doc = project().doc;
  if (!doc || ids.length === 0) return;
  if (!visible || ids.some((id) => !doc.entities.layers[id]?.visible)) project().apply(labelFor(visible ? 'Show' : 'Hide', doc, ids), setVisible(ids, visible));
}

export function setLockedFor(ids: readonly string[], locked: boolean): void {
  const doc = project().doc;
  if (!doc || ids.length === 0) return;
  project().apply(labelFor(locked ? 'Lock' : 'Unlock', doc, ids), setLocked(ids, locked));
}

export function renameLayerTo(id: string, name: string): boolean {
  const doc = project().doc;
  const n = name.trim();
  if (!doc || !n || n === doc.entities.layers[id]?.name) return false;
  if (refuseLocked(doc, [id])) return false;
  return project().apply(`Rename “${layerName(doc, id)}” to “${n.slice(0, 120)}”`, renameLayer(id, n));
}

/** Inspector edits: one step per field change. A keyed property gets a key at the playhead (DEC-042). */
/** Sets properties; a keyed property gets a key at the tick (by default the playhead). */
export function setLayerProps(id: string, props: Partial<Record<LayerProp, number>>, label: string, tick = editor().playhead): void {
  const doc = project().doc;
  if (!doc || refuseLocked(doc, [id])) return;
  project().apply(label, writeProps({ [id]: props }, tick, () => newId('key')));
}

/**
 * Arrow-key nudge in stage pixels (WCAG 2.5.7, ANIM-02 AC2). A run of nudges on the same layers is one
 * undo step (merge key).
 */
export function nudgeSelection(dx: number, dy: number, ctx: EvalContext, tick: number): void {
  const s = selection();
  if (!s) return;
  const ids = topLevel(s.doc, s.ids).filter((id) => s.doc.entities.layers[id]?.kind !== 'camera');
  if (ids.length === 0 || refuseLocked(s.doc, ids)) return;
  const frames = layerFrames(s.doc, tick, ctx);
  const changes: Record<string, Partial<Record<LayerProp, number>>> = {};
  for (const id of ids) {
    const f = frames.get(id);
    const l = s.doc.entities.layers[id]!;
    const inv = f ? invert(f.parentWorld) : null;
    const d = inv ? applyLinear(inv, dx, dy) : { x: dx, y: dy };
    changes[id] = { x: round(propAt(l, 'x', tick) + d.x), y: round(propAt(l, 'y', tick) + d.y) };
  }
  project().apply(labelFor('Nudge', s.doc, ids), writeProps(changes, tick, () => newId('key')), { mergeKey: `nudge:${ids.join(',')}@${tick}` });
  const first = changes[ids[0]!]!;
  editor().announce(ids.length === 1 ? `X ${first.x}, Y ${first.y}` : `Moved ${ids.length} layers`);
}

export const round = (v: number, places = 2): number => {
  const k = 10 ** places;
  return Math.round(v * k) / k;
};
