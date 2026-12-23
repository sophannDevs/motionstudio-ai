// The cut-out tool's work before Apply (CHAR-10, CHAR-11; DEV-211): the framed drawing, each part's pixels, the parts'
// names, parents, joints and order, and the tool's own undo. Undo keeps only the pixels that changed, not whole
// images. Nothing here touches the project: `result` says what Apply has to save. No DOM, so it is unit-tested.
import { alphaOf, connected, eachInOutline, eachInStroke, isOpaque, over, visibleRect, type Pixels, type Point, type Rect } from './cutPixels';

export interface WorkPart {
  id: string;
  name: string;
  parentId?: string;
  /** Where it turns, on the drawing. Null until placed; it then turns about the centre of what can be seen. */
  joint: Point | null;
  /** Radius, in pixels, of the disc of drawing copied into both the part and its parent at the joint. */
  overlap: number;
  /** For a part cut here: the part its pixels came from. */
  from?: string;
  /** Why this part cannot be cut here (it shows a set of images, or an image of its own); it has no pixels here. */
  locked?: string;
  /** Its rest pose in the rig, as text. Two parts with the same pose lie on each other as they do on the drawing. */
  pose?: string;
}
interface Meta {
  parts: Readonly<Record<string, WorkPart>>;
  /** Back to front, locked parts included. */
  order: readonly string[];
}
interface Patch {
  partId: string;
  at: Uint32Array;
  /** The other value of each pixel: undo and redo swap it with the part's. */
  value: Uint32Array;
}
interface Op {
  label: string;
  before: Meta;
  after: Meta;
  patches: Patch[];
  mergeKey?: string;
}
export type Brush = 'erase' | 'restore' | 'paint';

/** One part's edit, as the `cutOut` command takes it once its image is saved. */
export interface CutResultPart {
  id: string;
  needsImage: boolean;
  name?: string;
  from?: string;
  parentId?: string | null;
  joint?: Point;
}
/** What Apply saves: images for the parts whose pixels changed, and the rig edits. */
export interface CutResult {
  images: Map<string, Pixels>;
  parts: CutResultPart[];
  removed: string[];
  order: string[];
}

export interface StartPart {
  part: WorkPart;
  /** Left out for a locked part. */
  data?: Uint32Array;
}

/** Remembers the old value of each pixel the first time it changes, so a gesture is one undo step. */
class Recorder {
  private readonly seen: Uint8Array;
  private readonly at: number[] = [];
  private readonly old: number[] = [];
  private box: [number, number, number, number] | null = null;
  constructor(
    readonly partId: string,
    private readonly data: Uint32Array,
    private readonly width: number,
  ) {
    this.seen = new Uint8Array(data.length);
  }
  set(i: number, v: number): void {
    const was = this.data[i]!;
    if (was === v) return;
    if (this.seen[i] === 0) {
      this.seen[i] = 1;
      this.at.push(i);
      this.old.push(was);
    }
    this.data[i] = v;
    const x = i % this.width;
    const y = (i - x) / this.width;
    const b = this.box;
    if (!b) this.box = [x, y, x, y];
    else {
      if (x < b[0]) b[0] = x;
      if (y < b[1]) b[1] = y;
      if (x > b[2]) b[2] = x;
      if (y > b[3]) b[3] = y;
    }
  }
  /** The area changed since the last call, for redrawing. */
  takeBox(): Rect | null {
    const b = this.box;
    this.box = null;
    return b && { x: b[0], y: b[1], width: b[2] - b[0] + 1, height: b[3] - b[1] + 1 };
  }
  patch(): Patch | null {
    // A pixel changed and changed back is not a change.
    const keep = this.at.map((i, k) => (this.data[i] !== this.old[k] ? k : -1)).filter((k) => k >= 0);
    if (keep.length === 0) return null;
    return { partId: this.partId, at: Uint32Array.from(keep, (k) => this.at[k]!), value: Uint32Array.from(keep, (k) => this.old[k]!) };
  }
}

export class CutWork {
  private meta: Meta;
  private readonly pixels = new Map<string, Uint32Array>();
  private past: Op[] = [];
  private future: Op[] = [];
  private stroke: { tool: Brush; colour: number; radius: number; last: Point; rec: Recorder } | null = null;
  private readonly startMeta: Meta;
  private readonly startIds: ReadonlySet<string>;

  /**
   * `isNew`: the character has no framed drawing yet, so Apply must save the drawing too, and Body in any case.
   * `onPixels` is told which part to redraw, and where.
   */
  constructor(
    readonly source: Pixels,
    start: readonly StartPart[],
    readonly isNew: boolean,
    public onPixels: (partId: string, area: Rect) => void = () => undefined,
  ) {
    for (const s of start) if (s.data) this.pixels.set(s.part.id, s.data);
    this.meta = { parts: Object.fromEntries(start.map((s) => [s.part.id, s.part])), order: start.map((s) => s.part.id) };
    this.startMeta = this.meta;
    this.startIds = new Set(this.meta.order);
  }

  get width(): number {
    return this.source.width;
  }
  get height(): number {
    return this.source.height;
  }
  get parts(): Readonly<Record<string, WorkPart>> {
    return this.meta.parts;
  }
  get order(): readonly string[] {
    return this.meta.order;
  }
  /** How many steps have been made since the start or the last Apply. */
  get changes(): number {
    return this.past.length;
  }
  get undoLabel(): string | null {
    return this.past.at(-1)?.label ?? null;
  }
  get redoLabel(): string | null {
    return this.future.at(-1)?.label ?? null;
  }
  data(partId: string): Uint32Array | undefined {
    return this.pixels.get(partId);
  }
  image(partId: string): Pixels | undefined {
    const data = this.pixels.get(partId);
    return data && { width: this.width, height: this.height, data };
  }
  isEmpty(partId: string): boolean {
    const d = this.pixels.get(partId);
    return d !== undefined && !d.some((v) => alphaOf(v) !== 0);
  }

  // ---------- undo ----------

  undo(): string | null {
    this.endStroke();
    const op = this.past.pop();
    if (!op) return null;
    this.swap(op, op.before);
    this.future.push(op);
    return op.label;
  }
  redo(): string | null {
    this.endStroke();
    const op = this.future.pop();
    if (!op) return null;
    this.swap(op, op.after);
    this.past.push(op);
    return op.label;
  }
  private swap(op: Op, meta: Meta): void {
    for (const p of op.patches) {
      const d = this.pixels.get(p.partId)!;
      for (let k = 0; k < p.at.length; k++) {
        const i = p.at[k]!;
        const v = d[i]!;
        d[i] = p.value[k]!;
        p.value[k] = v;
      }
    }
    this.meta = meta;
    for (const p of op.patches) this.redrawAll(p.partId);
  }
  private redrawAll(partId: string): void {
    this.onPixels(partId, { x: 0, y: 0, width: this.width, height: this.height });
  }
  /** Adds a step, or extends the last one when it has the same `mergeKey` and this one is not `fresh`. */
  private push(label: string, after: Meta, patches: Patch[] = [], mergeKey?: string, fresh = false): void {
    const last = this.past.at(-1);
    const undone = this.future.length > 0;
    if (undone) {
      this.future = [];
      const used = new Set([...Object.keys(after.parts), ...this.past.flatMap((o) => [...Object.keys(o.before.parts), ...Object.keys(o.after.parts)]), ...this.startIds]);
      for (const id of [...this.pixels.keys()]) if (!used.has(id)) this.pixels.delete(id);
    }
    if (mergeKey !== undefined && !fresh && last?.mergeKey === mergeKey && !undone && patches.length === 0) last.after = after;
    else this.past.push({ label, before: this.meta, after, patches, ...(mergeKey !== undefined ? { mergeKey } : {}) });
    this.meta = after;
  }
  private withPart(part: WorkPart): Meta {
    return { ...this.meta, parts: { ...this.meta.parts, [part.id]: part } };
  }
  private editable(id: string): WorkPart | null {
    const p = this.meta.parts[id];
    return p && !p.locked && this.pixels.has(id) ? p : null;
  }

  // ---------- pixels ----------

  /** Moves what is inside the outline from one part to a new one in front of it. False when nothing is there. */
  cut(fromId: string, outline: readonly Point[], part: { id: string; name: string; overlap: number }): boolean {
    this.endStroke();
    const from = this.editable(fromId);
    if (!from || this.meta.parts[part.id]) return false;
    const data = this.pixels.get(fromId)!;
    const made = new Uint32Array(data.length);
    const a = new Recorder(fromId, data, this.width);
    const b = new Recorder(part.id, made, this.width);
    eachInOutline(outline, this.width, this.height, (i) => {
      const v = data[i]!;
      if (alphaOf(v) === 0) return;
      b.set(i, v);
      a.set(i, 0);
    });
    const patches = [a.patch(), b.patch()].filter((p) => p !== null);
    if (patches.length < 2) return false;
    this.pixels.set(part.id, made);
    // In front of the part it came from and of everything already cut from that part.
    const cutFrom = (id: string | undefined, hops = 0): boolean => id !== undefined && hops <= this.meta.order.length && (id === fromId || cutFrom(this.meta.parts[id]?.from, hops + 1));
    const order = [...this.meta.order];
    order.splice(order.findLastIndex((id) => cutFrom(id)) + 1, 0, part.id);
    const next: WorkPart = { id: part.id, name: part.name, parentId: fromId, joint: null, overlap: part.overlap, from: fromId, ...(from.pose !== undefined ? { pose: from.pose } : {}) };
    this.push(`Cut “${part.name}”`, { parts: { ...this.meta.parts, [part.id]: next }, order }, patches);
    this.redrawAll(fromId);
    this.redrawAll(part.id);
    return true;
  }

  beginStroke(partId: string, tool: Brush, at: Point, radius: number, colour = 0): boolean {
    this.endStroke();
    if (!this.editable(partId)) return false;
    this.stroke = { tool, colour, radius, last: at, rec: new Recorder(partId, this.pixels.get(partId)!, this.width) };
    this.strokeTo(at);
    return true;
  }
  strokeTo(to: Point): void {
    const s = this.stroke;
    if (!s) return;
    eachInStroke(s.last, to, s.radius, this.width, this.height, (i) => s.rec.set(i, s.tool === 'erase' ? 0 : s.tool === 'paint' ? s.colour : this.source.data[i]!));
    s.last = to;
    const area = s.rec.takeBox();
    if (area) this.onPixels(s.rec.partId, area);
  }
  /** Ends the stroke as one undo step. False when it changed nothing. */
  endStroke(): boolean {
    const s = this.stroke;
    if (!s) return false;
    this.stroke = null;
    const patch = s.rec.patch();
    if (!patch) return false;
    const name = this.meta.parts[s.rec.partId]!.name;
    this.push({ erase: `Erase on “${name}”`, restore: `Restore on “${name}”`, paint: `Paint on “${name}”` }[s.tool], this.meta, [patch]);
    return true;
  }

  /** Clears the joined area of similar colour around a point. Returns how many pixels went. */
  clearArea(partId: string, at: Point, tolerance: number): number {
    this.endStroke();
    const part = this.editable(partId);
    const img = this.image(partId);
    if (!part || !img) return 0;
    const rec = new Recorder(partId, img.data, this.width);
    const found = connected(img, at, tolerance);
    for (const i of found) rec.set(i, 0);
    const patch = rec.patch();
    if (!patch) return 0;
    this.push(`Clear background of “${part.name}”`, this.meta, [patch]);
    this.redrawAll(partId);
    return found.length;
  }

  /** The colour that can be seen at a point: the front-most of the given parts, or null. */
  colourAt(at: Point, among: readonly string[] = this.meta.order): number | null {
    const x = Math.floor(at.x);
    const y = Math.floor(at.y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    for (const id of [...this.meta.order].reverse()) {
      const v = among.includes(id) ? this.pixels.get(id)?.[y * this.width + x] : undefined;
      if (v !== undefined && alphaOf(v) !== 0) return v;
    }
    return null;
  }

  // ---------- parts ----------

  rename(id: string, name: string): void {
    const p = this.meta.parts[id];
    const clean = name.trim().slice(0, 120);
    if (p && clean && clean !== p.name) this.push(`Rename “${p.name}”`, this.withPart({ ...p, name: clean }));
  }

  /** Places a joint; with `merge` it goes on moving the one just placed or moved, as the same undo step. */
  setJoint(id: string, joint: Point, merge = false): void {
    const p = this.editable(id);
    if (!p || (p.joint?.x === joint.x && p.joint.y === joint.y)) return;
    this.push(`Place joint of “${p.name}”`, this.withPart({ ...p, joint }), [], `joint:${id}`, !merge);
  }
  setOverlap(id: string, overlap: number): void {
    const p = this.editable(id);
    if (p && p.overlap !== overlap) this.push(`Overlap of “${p.name}”`, this.withPart({ ...p, overlap }), [], `overlap:${id}`);
  }

  /** Why the part cannot hang from this one, or null. */
  parentProblem(id: string, parentId: string | null): string | null {
    let cur = parentId ?? undefined;
    if (cur !== undefined && !this.meta.parts[cur]) return 'That part no longer exists.';
    if (cur === id) return 'A part cannot be its own parent.';
    for (let hops = 0; cur !== undefined && hops <= this.meta.order.length; hops++) {
      if (cur === id) return 'A part cannot hang from one of its own children.';
      cur = this.meta.parts[cur]?.parentId;
    }
    return null;
  }
  setParent(id: string, parentId: string | null): string | null {
    const p = this.meta.parts[id];
    const problem = this.parentProblem(id, parentId);
    if (!p || problem) return problem;
    if (p.parentId === (parentId ?? undefined)) return null;
    const next = { ...p };
    if (parentId === null) delete next.parentId;
    else next.parentId = parentId;
    this.push(`Change what “${p.name}” hangs from`, this.withPart(next));
    return null;
  }

  /** Moves a part one place towards the front (1) or the back (-1). */
  move(id: string, by: 1 | -1): void {
    const from = this.meta.order.indexOf(id);
    const to = from + by;
    if (from < 0 || to < 0 || to >= this.meta.order.length) return;
    const order = [...this.meta.order];
    order.splice(from, 1);
    order.splice(to, 0, id);
    this.push(`Move “${this.meta.parts[id]!.name}” ${by > 0 ? 'forward' : 'back'}`, { ...this.meta, order });
  }

  /** Whether a part can give its pixels to its parent (or, when it has none, just go). */
  mergeProblem(id: string): string | null {
    const p = this.editable(id);
    if (!p) return 'This part was not cut from the drawing.';
    if (this.isEmpty(id)) return this.cutIds().length > 1 ? null : 'A character keeps at least one part.';
    if (p.parentId === undefined) return `“${p.name}” hangs from nothing.`;
    const parent = this.editable(p.parentId);
    if (!parent) return 'Its parent was not cut from the drawing.';
    // Its pixels would jump back to where the drawing has them.
    return parent.pose === p.pose ? null : `“${p.name}” is turned or moved against its parent. Undo that in Rigging first.`;
  }
  /** Puts a part's pixels back into its parent and removes the part. What hung from it hangs from its parent. */
  merge(id: string): boolean {
    this.endStroke();
    if (this.mergeProblem(id)) return false;
    const p = this.meta.parts[id]!;
    const data = this.pixels.get(id)!;
    const patches: Patch[] = [];
    if (!this.isEmpty(id)) {
      const into = this.pixels.get(p.parentId!)!;
      const rec = new Recorder(p.parentId!, into, this.width);
      const inFront = this.meta.order.indexOf(id) > this.meta.order.indexOf(p.parentId!);
      for (let i = 0; i < data.length; i++) if (alphaOf(data[i]!) !== 0) rec.set(i, inFront ? over(data[i]!, into[i]!) : over(into[i]!, data[i]!));
      const patch = rec.patch();
      if (patch) patches.push(patch);
    }
    const parts: Record<string, WorkPart> = {};
    for (const [k, q] of Object.entries(this.meta.parts)) {
      if (k === id) continue;
      const next = { ...q };
      if (q.parentId === id) {
        if (p.parentId === undefined) delete next.parentId;
        else next.parentId = p.parentId;
      }
      // Where its pixels came from decides its pose at Apply, so it follows the pixels further back. A part that is in
      // the project already is still there when Apply places the new ones, so it stays the source.
      if (q.from === id && !this.startIds.has(id)) {
        const from = p.from ?? p.parentId;
        if (from === undefined || from === k) delete next.from;
        else next.from = from;
      }
      parts[k] = next;
    }
    this.push(`${patches.length > 0 ? 'Merge' : 'Remove'} “${p.name}”`, { parts, order: this.meta.order.filter((x) => x !== id) }, patches);
    if (p.parentId !== undefined && patches.length > 0) this.redrawAll(p.parentId);
    return true;
  }

  private cutIds(): string[] {
    return this.meta.order.filter((id) => !this.meta.parts[id]!.locked);
  }

  // ---------- what Apply needs ----------

  /** Where a part turns: its joint, or the centre of what can be seen of it. */
  jointOf(id: string): Point {
    return this.meta.parts[id]?.joint ?? this.centreOf(id);
  }
  /** The centre of what can be seen of a part, on the drawing. */
  centreOf(id: string): Point {
    const img = this.image(id);
    const r = img && visibleRect(img);
    return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: this.width / 2, y: this.height / 2 };
  }

  /**
   * The parts' pixels with the overlap at each joint: a disc of the drawing in both the part and its parent, so that a
   * turn shows no gap. Only a fully opaque pixel that can be seen, and that belongs to one of the two, is copied, and
   * only to where the other is not opaque. A locked part's pixels are not known here, so nothing is copied from behind
   * one to in front of it. So the picture at rest does not change.
   */
  withOverlaps(): Map<string, Uint32Array> {
    const out = new Map<string, Uint32Array>();
    const cut = this.cutIds();
    const shared = new Set<string>();
    const copyOf = (id: string) => {
      if (!shared.has(id)) {
        shared.add(id);
        out.set(id, this.pixels.get(id)!.slice());
      }
      return out.get(id)!;
    };
    for (const id of cut) out.set(id, this.pixels.get(id)!);
    for (const id of cut) {
      const p = this.meta.parts[id]!;
      if (!p.joint || p.overlap <= 0 || p.parentId === undefined || !this.editable(p.parentId)) continue;
      const parentId = p.parentId;
      const { order, parts } = this.meta;
      const front = order.indexOf(id) > order.indexOf(parentId) ? id : parentId;
      const [low, high] = [order.indexOf(id), order.indexOf(parentId)].sort((a, b) => a - b) as [number, number];
      const lockedBetween = order.slice(low + 1, high).some((x) => parts[x]!.locked);
      eachInStroke(p.joint, p.joint, p.overlap, this.width, this.height, (i) => {
        const top = cut.findLast((x) => alphaOf(this.pixels.get(x)![i]!) !== 0);
        if (top !== id && top !== parentId) return;
        const v = this.pixels.get(top)![i]!;
        const other = top === id ? parentId : id;
        if (other === front && lockedBetween) return;
        if (isOpaque(v) && !isOpaque(this.pixels.get(other)![i]!)) copyOf(other)[i] = v;
      });
    }
    return out;
  }

  /** The parts with nothing left to see. They stop an Apply. */
  emptyParts(): WorkPart[] {
    return this.cutIds().filter((id) => this.isEmpty(id)).map((id) => this.meta.parts[id]!);
  }
  partsWithoutJoint(): WorkPart[] {
    return this.cutIds().map((id) => this.meta.parts[id]!).filter((p) => p.joint === null);
  }

  result(): CutResult {
    this.endStroke();
    const baked = this.withOverlaps();
    const touched = new Set(this.past.flatMap((o) => o.patches.map((p) => p.partId)));
    const image = (data: Uint32Array): Pixels => ({ width: this.width, height: this.height, data });
    const images = new Map<string, Pixels>();
    for (const [id, data] of baked) if (this.isNew || touched.has(id) || !this.startIds.has(id) || data !== this.pixels.get(id)) images.set(id, image(data));
    const removed = [...this.startIds].filter((id) => !this.meta.parts[id]);
    const parts: CutResult['parts'] = [];
    // A new drawing needs Body's image even when Body itself is about to go: the new parts are measured against it.
    if (this.isNew)
      for (const id of removed) {
        images.set(id, this.source);
        parts.push({ id, needsImage: true, joint: { x: this.width / 2, y: this.height / 2 } });
      }
    const edited: string[] = [];
    const made: string[] = [];
    for (const id of this.meta.order) (this.startIds.has(id) ? edited : made).push(id);
    for (const id of edited) {
      const p = this.meta.parts[id]!;
      const was = this.startMeta.parts[id]!;
      const jointMoved = p.joint && (p.joint.x !== was.joint?.x || p.joint.y !== was.joint.y);
      const entry = {
        id,
        needsImage: images.has(id),
        ...(p.name !== was.name ? { name: p.name } : {}),
        ...(p.parentId !== was.parentId ? { parentId: p.parentId ?? null } : {}),
        ...(!p.locked && (jointMoved || this.isNew) ? { joint: this.jointOf(id) } : {}),
      };
      if (Object.keys(entry).length > 2 || entry.needsImage) parts.push(entry);
    }
    // Each new part after the one it was cut from. Merging can leave that part gone, or a loop: then any first part does.
    const ready = new Set(this.startIds);
    const root = [...this.startIds].find((id) => !this.startMeta.parts[id]!.locked)!;
    let left = made;
    while (left.length > 0) {
      const usable = left.filter((id) => {
        const from = this.meta.parts[id]!.from;
        return from === undefined || ready.has(from) || !left.includes(from);
      });
      for (const id of usable.length > 0 ? usable : [left[0]!]) {
        const p = this.meta.parts[id]!;
        parts.push({ id, needsImage: true, name: p.name, from: p.from !== undefined && ready.has(p.from) ? p.from : root, parentId: p.parentId ?? null, joint: this.jointOf(id) });
        ready.add(id);
      }
      left = left.filter((id) => !ready.has(id));
    }
    return { images, parts, removed, order: [...this.meta.order] };
  }
}
