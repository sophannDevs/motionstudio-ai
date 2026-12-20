// Setting key values (ANIM-11, DEV-187). Every written project must pass the project rules, undo must give back an
// equal document, and values are clamped as every other write is.
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produceWithPatches } from 'immer';
import { validateProject, type ProjectDocument } from '../../src/shared/schema';
import { clampFor, propAt } from '../../src/shared/evaluator';
import { keyValuesProblem, setKeyValues, type KeyValueChange } from '../../src/shared/commands';
import { key, keyDoc } from '../support/keyDoc';

enablePatches();

const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const ch = (layerId: string, prop: string, keyId: string, value: number): KeyValueChange => ({ ref: { layerId, prop, keyId }, value });
const apply = (doc: ProjectDocument, changes: KeyValueChange[]) => produceWithPatches(doc, setKeyValues(changes));

function base(): ProjectDocument {
  return keyDoc({
    A: { x: { keys: [key('a0', 0, 0), key('a1', 30, 100, 'inOut'), key('a2', 60, 40, { bezier: [0.2, -0.3, 0.7, 1.4] })] }, opacity: { keys: [key('o0', 0, 0.2), key('o1', 30, 0.8)] } },
    B: { y: { keys: [key('b0', 0, 10), key('b1', 30, 20)] } },
  });
}

describe('setKeyValues (ANIM-11 AC2)', () => {
  it('sets the value and leaves the time and the ease of the key alone', () => {
    const doc = base();
    const [next] = apply(doc, [ch('A', 'x', 'a1', 250)]);
    const k = next.entities.layers.A!.anim.x!.keys[1]!;
    expect(k).toEqual({ ...doc.entities.layers.A!.anim.x!.keys[1]!, value: 250 });
    expect(next.entities.layers.A!.anim.x!.keys.map((q) => q.id)).toEqual(['a0', 'a1', 'a2']);
    valid(next);
  });

  it('writes several keys on several layers as one step, and undo restores an equal document', () => {
    const doc = base();
    const [next, patches, inverse] = apply(doc, [ch('A', 'x', 'a0', 5), ch('A', 'opacity', 'o1', 0.5), ch('B', 'y', 'b1', -30)]);
    expect(next.entities.layers.A!.anim.x!.keys[0]!.value).toBe(5);
    expect(next.entities.layers.A!.anim.opacity!.keys[1]!.value).toBe(0.5);
    expect(next.entities.layers.B!.anim.y!.keys[1]!.value).toBe(-30);
    expect(applyPatches(next, inverse)).toEqual(doc);
    expect(applyPatches(doc, patches)).toEqual(next);
    valid(next);
  });

  it('clamps like every other write: opacity 0 to 1, scale 0.01 to 10, anything inside the schema bound', () => {
    const doc = keyDoc({ A: { opacity: { keys: [key('o0', 0, 0.5)] }, scaleX: { keys: [key('s0', 0, 1)] }, x: { keys: [key('x0', 0, 0)] } } });
    const [next] = apply(doc, [ch('A', 'opacity', 'o0', 7), ch('A', 'scaleX', 's0', -3), ch('A', 'x', 'x0', 5e12)]);
    expect(next.entities.layers.A!.anim.opacity!.keys[0]!.value).toBe(1);
    expect(next.entities.layers.A!.anim.scaleX!.keys[0]!.value).toBe(0.01);
    expect(next.entities.layers.A!.anim.x!.keys[0]!.value).toBe(1e9);
    valid(next);
    const [low] = apply(doc, [ch('A', 'opacity', 'o0', -1)]);
    expect(low.entities.layers.A!.anim.opacity!.keys[0]!.value).toBe(0);
  });

  it("clamps the camera's roll to ±15°", () => {
    const doc = base();
    doc.entities.layers.cam!.anim.rotation = { keys: [key('r0', 0, 0)] };
    const [next] = apply(doc, [ch('cam', 'rotation', 'r0', 40)]);
    expect(next.entities.layers.cam!.anim.rotation!.keys[0]!.value).toBe(15);
    expect(keyValuesProblem(doc, [ch('cam', 'rotation', 'r0', 40)])).toBeNull();
    valid(next);
  });

  it('the stored value is what clampFor gives, and playback reads it back', () => {
    const doc = base();
    const asked = [-5, 0, 0.3, 1, 2, 999];
    for (const v of asked) {
      const [next] = apply(doc, [ch('A', 'opacity', 'o0', v)]);
      const layer = next.entities.layers.A!;
      expect(layer.anim.opacity!.keys[0]!.value).toBe(clampFor(layer, 'opacity', v));
      expect(propAt(layer, 'opacity', 0)).toBe(clampFor(layer, 'opacity', v));
    }
  });

  it('skips an entry that matches no key, and an empty list changes nothing', () => {
    const doc = base();
    expect(apply(doc, [ch('A', 'x', 'nope', 1), ch('nope', 'x', 'a0', 1), ch('A', 'zzz', 'a0', 1)])[0]).toEqual(doc);
    expect(apply(doc, [])[0]).toEqual(doc);
  });
});

describe('keyValuesProblem', () => {
  it('accepts a normal change and an empty list', () => {
    expect(keyValuesProblem(base(), [ch('A', 'x', 'a1', 3)])).toBeNull();
    expect(keyValuesProblem(base(), [])).toBeNull();
  });

  it('refuses a missing key, layer or track', () => {
    const doc = base();
    expect(keyValuesProblem(doc, [ch('A', 'x', 'nope', 1)])).toMatch(/no longer exists/);
    expect(keyValuesProblem(doc, [ch('nope', 'x', 'a0', 1)])).toMatch(/no longer exists/);
    expect(keyValuesProblem(doc, [ch('A', 'y', 'a0', 1)])).toMatch(/no longer exists/);
    expect(keyValuesProblem(doc, [ch('A', '__proto__', 'a0', 1)])).toMatch(/no longer exists/);
  });

  it('refuses a locked layer, and a layer inside a locked group', () => {
    const own = keyDoc({ A: { x: { keys: [key('a0', 0, 0)] } } }, { locked: ['A'] });
    expect(keyValuesProblem(own, [ch('A', 'x', 'a0', 1)])).toMatch(/“A” is locked/);
    const grouped = keyDoc({ A: { x: { keys: [key('a0', 0, 0)] } } }, { group: { id: 'G', children: ['A'], locked: true } });
    expect(keyValuesProblem(grouped, [ch('A', 'x', 'a0', 1)])).toMatch(/is locked/);
    const open = keyDoc({ A: { x: { keys: [key('a0', 0, 0)] } } }, { group: { id: 'G', children: ['A'] } });
    expect(keyValuesProblem(open, [ch('A', 'x', 'a0', 1)])).toBeNull();
  });

  it('refuses a swap track and a track that is not a layer property', () => {
    const doc = keyDoc({ A: { 'swap.s1': { keys: [key('w0', 0, 'img1', 'hold')] }, 'part.p1.rotation': { keys: [key('p0', 0, 10)] } } });
    expect(keyValuesProblem(doc, [ch('A', 'swap.s1', 'w0', 1)])).toMatch(/swap key/);
    expect(keyValuesProblem(doc, [ch('A', 'part.p1.rotation', 'p0', 1)])).toMatch(/no part\.p1\.rotation property/);
  });

  it('refuses a value that is not a finite number, and one key listed twice', () => {
    const doc = base();
    for (const v of [NaN, Infinity, -Infinity]) expect(keyValuesProblem(doc, [ch('A', 'x', 'a0', v)])).toMatch(/not a number/);
    expect(keyValuesProblem(doc, [ch('A', 'x', 'a0', '5' as unknown as number)])).toMatch(/not a number/);
    expect(keyValuesProblem(doc, [ch('A', 'x', 'a0', 1), ch('A', 'x', 'a0', 2)])).toMatch(/twice/);
  });

  it('refuses a key that holds a picture id on a number property, so the check and the write agree', () => {
    const doc = keyDoc({ A: { x: { keys: [key('a0', 0, 'img1')] } } });
    expect(keyValuesProblem(doc, [ch('A', 'x', 'a0', 5)])).toMatch(/does not hold a number/);
    expect(apply(doc, [ch('A', 'x', 'a0', 5)])[0]).toEqual(doc);
  });

  it('treats prototype names as no key, never as a hit', () => {
    const doc = base();
    for (const bad of ['__proto__', 'constructor', 'toString']) {
      expect(keyValuesProblem(doc, [ch(bad, 'x', 'a0', 1)])).toMatch(/no longer exists/);
      expect(keyValuesProblem(doc, [ch('A', bad, 'a0', 1)])).toMatch(/no longer exists/);
      expect(apply(doc, [ch(bad, 'x', 'a0', 1), ch('A', bad, 'a0', 1)])[0]).toEqual(doc);
    }
  });

  it('the recipe alone does not check locks: the caller must run keyValuesProblem first', () => {
    const doc = keyDoc({ A: { x: { keys: [key('a0', 0, 0)] } } }, { locked: ['A'] });
    expect(keyValuesProblem(doc, [ch('A', 'x', 'a0', 9)])).toMatch(/locked/);
    expect(apply(doc, [ch('A', 'x', 'a0', 9)])[0].entities.layers.A!.anim.x!.keys[0]!.value).toBe(9);
  });
});
