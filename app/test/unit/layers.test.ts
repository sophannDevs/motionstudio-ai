// Layer commands (DEV-080, ANIM-01 AC1) and one undo step per gesture (DEV-060). Every result must still
// pass the project rules, and undo must restore the document exactly.
import { describe, expect, it } from 'vitest';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, secondsToTicks, serializeProject, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import {
  addImageLayer,
  canGroup,
  deleteLayers,
  duplicateLayers,
  groupLayers,
  isLocked,
  renameLayer,
  reorderLayers,
  setLocked,
  setProps,
  setVisible,
  ungroup,
} from '../../src/shared/commands';
import { apply, layerFrames, type EvalContext } from '../../src/shared/evaluator';
import { MERGE_WINDOW_MS, createProjectStore } from '../../src/renderer/state/projectStore';

const ctx: EvalContext = { purpose: 'editor', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() };
const span = { start: 0, duration: secondsToTicks(10) };

function asset(id: string, w = 400, h = 200): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: w, height: h, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: '2026-12-13T09:00:00.000Z',
  };
}

function setup(now?: () => number) {
  const store = createProjectStore(now);
  const document = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
  document.entities.assets.bg = asset('bg', 960, 540);
  document.entities.assets.ob = asset('ob', 400, 200);
  const opened: OpenedProject = { projectId: 'p', session: 's', displayName: 'T', document, revision: 1, availability: {} } as unknown as OpenedProject;
  store.getState().load(opened);
  const s = () => store.getState();
  const valid = () => {
    const r = validateProject(s().doc);
    expect(r.ok ? [] : r.problems).toEqual([]);
  };
  return { store, s, valid };
}

function withLayers() {
  const t = setup();
  t.s().apply('Add background', addImageLayer({ id: 'L-bg', clipId: 'C-bg', kind: 'background', asset: t.s().doc!.entities.assets.bg!, span }));
  t.s().apply('Add object', addImageLayer({ id: 'L-a', clipId: 'C-a', kind: 'object', asset: t.s().doc!.entities.assets.ob!, span }));
  t.s().apply('Add object', addImageLayer({ id: 'L-b', clipId: 'C-b', kind: 'object', asset: t.s().doc!.entities.assets.ob!, span }));
  return t;
}

describe('layer commands (ANIM-01 AC1)', () => {
  it('adds backgrounds at the back, covering the canvas, and objects at the front, under the camera', () => {
    const { s, valid } = withLayers();
    const d = s().doc!;
    expect(d.order.visualRoot).toEqual(['cam', 'L-b', 'L-a', 'L-bg']);
    expect(d.entities.layers['L-bg']!.base).toMatchObject({ x: 960, y: 540, scaleX: 2, scaleY: 2 });
    expect(d.entities.layers['L-a']!.base).toEqual({ x: 960, y: 540 });
    expect(d.entities.clips['C-a']).toEqual({ id: 'C-a', layerId: 'L-a', ...span });
    valid();
  });

  it('every command is one undo step, and undoing all of them restores the start exactly', () => {
    const { s, valid } = withLayers();
    const start = serializeProject(s().doc!);
    let n = 0;
    const ids = (() => {
      let i = 0;
      return () => `N${++i}`;
    })();
    const apply1 = (label: string, r: Parameters<ReturnType<ReturnType<typeof setup>['s']>['apply']>[1]) => {
      expect(s().apply(label, r)).toBe(true);
      n++;
      valid();
    };
    apply1('Rename', renameLayer('L-a', 'Server rack'));
    apply1('Hide', setVisible(['L-a'], false));
    apply1('Lock', setLocked(['L-b'], true));
    apply1('Duplicate', duplicateLayers(['L-a'], ids));
    apply1('Move', setProps({ 'L-a': { x: 100, y: 120, rotation: 15, scaleX: 0.5 } }));
    apply1('Group', groupLayers(['L-a', 'L-b'], 'G1', 'Group 1'));
    apply1('Bring to front', reorderLayers(['L-bg'], 'front'));
    apply1('Ungroup', ungroup('G1'));
    apply1('Delete', deleteLayers(['L-bg']));
    expect(s().past.length).toBeGreaterThanOrEqual(n);
    for (let i = 0; i < n; i++) s().undo();
    expect(serializeProject(s().doc!)).toBe(start);
    for (let i = 0; i < n; i++) s().redo();
    expect(s().doc!.entities.layers['L-bg']).toBeUndefined();
    valid();
  });

  it('keeps the camera first and undeletable', () => {
    const { s } = withLayers();
    s().apply('Front', reorderLayers(['L-bg'], 'front'));
    expect(s().doc!.order.visualRoot.slice(0, 2)).toEqual(['cam', 'L-bg']);
    expect(s().apply('Delete', deleteLayers(['cam']))).toBe(false);
    s().apply('Forward', reorderLayers(['L-bg'], 'forward'));
    expect(s().doc!.order.visualRoot[0]).toBe('cam');
  });

  it('moves one step forward and backward among siblings', () => {
    const { s } = withLayers();
    s().apply('Backward', reorderLayers(['L-b'], 'backward'));
    expect(s().doc!.order.visualRoot).toEqual(['cam', 'L-a', 'L-b', 'L-bg']);
    s().apply('Back', reorderLayers(['L-a'], 'back'));
    expect(s().doc!.order.visualRoot).toEqual(['cam', 'L-b', 'L-bg', 'L-a']);
  });

  it('groups only siblings, and deleting a group deletes its layers and their clips', () => {
    const { s, valid } = withLayers();
    expect(canGroup(s().doc!, ['L-a', 'cam'])).toBe(false);
    s().apply('Group', groupLayers(['L-a', 'L-b'], 'G1', 'Group 1'));
    expect(s().doc!.order.visualRoot).toEqual(['cam', 'G1', 'L-bg']);
    expect(s().doc!.entities.layers.G1!.children).toEqual(['L-b', 'L-a']);
    expect(canGroup(s().doc!, ['L-a', 'L-bg'])).toBe(false);
    valid();
    s().apply('Delete', deleteLayers(['G1']));
    expect(Object.keys(s().doc!.entities.layers).sort()).toEqual(['L-bg', 'cam']);
    expect(Object.keys(s().doc!.entities.clips)).toEqual(['C-bg']);
    valid();
  });

  it('ungrouping keeps every layer where it was on the canvas', () => {
    const { s } = withLayers();
    s().apply('Move', setProps({ 'L-a': { x: 300, y: 200, rotation: 20, scaleX: 0.5, scaleY: 0.5 } }));
    s().apply('Group', groupLayers(['L-a'], 'G1', 'Group 1'));
    s().apply('Transform group', setProps({ G1: { x: 50, y: -40, rotation: 30, scaleX: 2, scaleY: 2, opacity: 0.5 } }));
    const before = layerFrames(s().doc!, 0, ctx).get('L-a')!;
    s().apply('Ungroup', ungroup('G1'));
    const after = layerFrames(s().doc!, 0, ctx).get('L-a')!;
    for (const [x, y] of [[0, 0], [400, 200]] as const) {
      const p = apply(before.world, x, y);
      const q = apply(after.world, x, y);
      expect(q.x).toBeCloseTo(p.x, 4);
      expect(q.y).toBeCloseTo(p.y, 4);
    }
    expect(after.opacity).toBeCloseTo(before.opacity, 6);
  });

  it('ungroup also removes a clip that belonged to the group', () => {
    const { s, valid } = withLayers();
    s().apply('Group', groupLayers(['L-a'], 'G1', 'Group 1'));
    s().apply('Group clip', (d) => {
      d.entities.clips.CG = { id: 'CG', layerId: 'G1', start: 0, duration: span.duration };
    });
    s().apply('Ungroup', ungroup('G1'));
    expect(s().doc!.entities.clips.CG).toBeUndefined();
    valid();
  });

  it('clamps values to their ranges and keeps zoom for the camera', () => {
    const { s } = withLayers();
    s().apply('Edit', setProps({ 'L-a': { scaleX: 50, opacity: -1, zoom: 3 } }));
    expect(s().doc!.entities.layers['L-a']!.base).toEqual({ x: 960, y: 540, scaleX: 10, opacity: 0 });
  });

  it('a layer inside a locked group is locked', () => {
    const { s } = withLayers();
    s().apply('Group', groupLayers(['L-a'], 'G1', 'Group 1'));
    s().apply('Lock', setLocked(['G1'], true));
    expect(isLocked(s().doc!, 'L-a')).toBe(true);
    expect(isLocked(s().doc!, 'L-b')).toBe(false);
  });

  it('duplicates groups with fresh IDs for every layer and clip', () => {
    const { s, valid } = withLayers();
    s().apply('Group', groupLayers(['L-a', 'L-b'], 'G1', 'Group 1'));
    let i = 0;
    s().apply('Duplicate', duplicateLayers(['G1'], () => `D${++i}`));
    const d = s().doc!;
    expect(d.order.visualRoot.slice(0, 3)).toEqual(['cam', 'D1', 'G1']);
    expect(d.entities.layers.D1!.name).toBe('Group 1 copy');
    expect(d.entities.layers.D1!.children).toHaveLength(2);
    expect(Object.values(d.entities.clips).filter((c) => c.layerId.startsWith('D'))).toHaveLength(2);
    valid();
  });
});

describe('one undo step per gesture (DEV-060)', () => {
  it('a drag previews many times and commits one step', () => {
    const { s } = withLayers();
    const before = s().past.length;
    s().begin('Move Server rack');
    for (let x = 0; x <= 300; x += 10) s().preview(setProps({ 'L-a': { x } }));
    expect(s().doc!.entities.layers['L-a']!.base.x).toBe(300);
    const rev = s().revision;
    expect(s().commit()).toBe(true);
    expect(s().revision).toBe(rev + 1);
    expect(s().past.length).toBe(before + 1);
    expect(s().past.at(-1)!.label).toBe('Move Server rack');
    s().undo();
    expect(s().doc!.entities.layers['L-a']!.base.x).toBe(960);
  });

  it('cancel restores the document and records nothing', () => {
    const { s } = withLayers();
    const doc = s().doc;
    const before = s().past.length;
    s().begin('Move');
    s().preview(setProps({ 'L-a': { x: 1 } }));
    s().cancel();
    expect(s().doc).toBe(doc);
    expect(s().past.length).toBe(before);
    s().begin('Move');
    expect(s().commit()).toBe(false);
  });

  it('nudges with one merge key inside the window are one step; a pause starts a new one', () => {
    let t = 0;
    const { s } = setup(() => t);
    s().apply('Add', addImageLayer({ id: 'L', clipId: 'C', kind: 'object', asset: s().doc!.entities.assets.ob!, span }));
    const before = s().past.length;
    for (let i = 1; i <= 5; i++) {
      t += 100;
      s().apply('Nudge', setProps({ L: { x: 960 + i } }), { mergeKey: 'nudge:L' });
    }
    expect(s().past.length).toBe(before + 1);
    t += MERGE_WINDOW_MS + 1;
    s().apply('Nudge', setProps({ L: { x: 1000 } }), { mergeKey: 'nudge:L' });
    expect(s().past.length).toBe(before + 2);
    s().undo();
    expect(s().doc!.entities.layers.L!.base.x).toBe(965);
    s().undo();
    expect(s().doc!.entities.layers.L!.base.x).toBe(960);
  });
});
