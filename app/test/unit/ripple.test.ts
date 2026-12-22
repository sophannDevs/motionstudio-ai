// Ripple delete and close gap for layer clips (DEV-192, TIME-09). Every result must pass the project rules; the
// times are hand-computed from the clips set up in each test (30 fps, so a frame is TIMEBASE / 30).
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import { addImageLayer, clipsOf, closeGap, closeGapPlan, rippleDelete, ripplePlan, rippleTrim, rippleTrimPlan } from '../../src/shared/commands';
import { projectDuration } from '../../src/shared/time';

enablePatches();

const S = (s: number) => secondsToTicks(s);
const FRAME = TIMEBASE / 30;

function asset(id: string): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 400, height: 200, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: '2026-12-13T09:00:00.000Z',
  };
}

/** Two layers, L and M. L's clips (in seconds): A 1 to 2, B 3 to 4, C 5 to 7, D 8 to 9. M's: E 2 to 4, F 6 to 8. */
function base(): ProjectDocument {
  let d = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
  d.entities.assets.ob = asset('ob');
  d = produce(d, addImageLayer({ id: 'L', clipId: 'A', kind: 'object', asset: d.entities.assets.ob!, span: { start: S(1), duration: S(1) } }));
  d = produce(d, addImageLayer({ id: 'M', clipId: 'E', kind: 'object', asset: d.entities.assets.ob!, span: { start: S(2), duration: S(2) } }));
  return produce(d, (x) => {
    const add = (id: string, layerId: string, start: number, seconds: number) => void (x.entities.clips[id] = { id, layerId, start: S(start), duration: S(seconds) });
    add('B', 'L', 3, 1);
    add('C', 'L', 5, 2);
    add('D', 'L', 8, 1);
    add('F', 'M', 6, 2);
  });
}
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const spans = (d: ProjectDocument, layerId: string) => clipsOf(d, layerId).map((c) => [c.id, c.start / S(1), c.duration / S(1)]);
const ripple = (d: ProjectDocument, ids: string[]) => {
  const plan = ripplePlan(d, ids, FRAME);
  expect(plan.problem).toBeNull();
  return produce(d, rippleDelete(plan));
};

describe('ripple delete (TIME-09 AC1)', () => {
  it('removes a clip and moves each later clip on its track earlier by its length, keeping the gaps', () => {
    const d = ripple(base(), ['B']);
    valid(d);
    // B was 1 s long, so C and D move 1 s earlier; A (before it) and the other track do not move.
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['C', 4, 2], ['D', 7, 1]]);
    expect(spans(d, 'M')).toEqual([['E', 2, 2], ['F', 6, 2]]);
  });

  it('two clips deleted from one track move a later clip by the sum of their lengths', () => {
    const d = ripple(base(), ['A', 'C']);
    valid(d);
    // A (1 s) and C (2 s) are gone: B is after A only, D after both.
    expect(spans(d, 'L')).toEqual([['B', 2, 1], ['D', 5, 1]]);
  });

  it('clips on several tracks each ripple their own track', () => {
    const d = ripple(base(), ['B', 'E']);
    valid(d);
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['C', 4, 2], ['D', 7, 1]]);
    expect(spans(d, 'M')).toEqual([['F', 4, 2]]);
  });

  it('the last clip of a track just goes: nothing moves', () => {
    const d = ripple(base(), ['D']);
    valid(d);
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['B', 3, 1], ['C', 5, 2]]);
    expect(ripplePlan(base(), ['D'], FRAME).spans).toEqual([]);
  });

  it('the first clip: later clips move earlier by its length, never before 0 or onto another clip', () => {
    const d = ripple(base(), ['A']);
    valid(d);
    expect(spans(d, 'L')).toEqual([['B', 2, 1], ['C', 4, 2], ['D', 7, 1]]);
  });

  it('adjacent clips: the later one moves onto the deleted clip’s place without being refused for overlapping it', () => {
    const d0 = produce(base(), (x) => {
      x.entities.clips.A!.duration = S(2);
      x.entities.clips.B!.start = S(3);
    });
    const d = ripple(d0, ['A']);
    valid(d);
    expect(spans(d, 'L')).toEqual([['B', 1, 1], ['C', 3, 2], ['D', 6, 1]]);
  });

  it('deleting every clip of a track leaves it empty and moves nothing', () => {
    const plan = ripplePlan(base(), ['A', 'B', 'C', 'D'], FRAME);
    expect(plan.problem).toBeNull();
    expect(plan.spans).toEqual([]);
    const d = produce(base(), rippleDelete(plan));
    valid(d);
    expect(spans(d, 'L')).toEqual([]);
    expect(spans(d, 'M')).toEqual([['E', 2, 2], ['F', 6, 2]]);
  });

  it('is refused, deleting nothing, when a clip that must move still runs past the project end', () => {
    const d0 = produce(base(), (x) => {
      x.entities.clips.D!.duration = S(100000);
    });
    const plan = ripplePlan(d0, ['A'], FRAME);
    expect(plan.problem).toBe('A clip cannot run past the end of the project.');
  });

  it('refuses nothing selected, or clips that no longer exist, and says so', () => {
    expect(ripplePlan(base(), [], FRAME).problem).toBe('Select a clip to ripple delete.');
    expect(ripplePlan(base(), ['gone'], FRAME).problem).toBe('Select a clip to ripple delete.');
    expect(ripplePlan(base(), ['gone', 'B'], FRAME).deleted).toEqual(['B']);
  });

  it('a clip listed twice counts once', () => {
    expect(ripplePlan(base(), ['B', 'B'], FRAME).deleted).toEqual(['B']);
    const d = ripple(base(), ['B', 'B']);
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['C', 4, 2], ['D', 7, 1]]);
  });

  it('is one undo step, and redo gives the same result', () => {
    const d0 = base();
    const plan = ripplePlan(d0, ['B', 'E'], FRAME);
    const [next, patches, inverse] = produceWithPatches(d0, rippleDelete(plan));
    expect(patches.length).toBeGreaterThan(0);
    expect(applyPatches(next, inverse)).toEqual(d0);
    expect(applyPatches(applyPatches(next, inverse), patches)).toEqual(next);
  });

  it('does not touch keys, the range, audio or the other fields of a moved clip', () => {
    const d0 = produce(base(), (x) => {
      x.range = { in: S(1), out: S(6) };
      x.entities.layers.L!.anim.x = { keys: [{ id: 'kx', t: S(4.5), value: 7, ease: 'linear' }] };
      x.entities.clips.C!.name = 'kept';
    });
    const d = ripple(d0, ['B']);
    expect(d.range).toEqual(d0.range);
    expect(d.entities.clips.C!.name).toBe('kept');
    expect(d.entities.layers).toEqual(d0.entities.layers);
    expect(d.entities.layers.L!.anim.x!.keys.map((k) => k.t)).toEqual([S(4.5)]);
    expect(d.entities.audioClips).toEqual(d0.entities.audioClips);
  });
});

describe('close gap (TIME-09 AC2)', () => {
  it('moves the next clip and every later one earlier by the gap between two clips', () => {
    const plan = closeGapPlan(base(), ['L'], S(2.5), FRAME);
    expect(plan.problem).toBeNull();
    expect(plan.gaps).toEqual([{ layerId: 'L', length: S(1) }]);
    const d = produce(base(), closeGap(plan));
    valid(d);
    // The gap is 2 s to 3 s: B, C and D move 1 s earlier.
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['B', 2, 1], ['C', 4, 2], ['D', 7, 1]]);
    expect(spans(d, 'M')).toEqual([['E', 2, 2], ['F', 6, 2]]);
  });

  it('a gap before the first clip closes to 0', () => {
    const d = produce(base(), closeGap(closeGapPlan(base(), ['L'], S(0.5), FRAME)));
    valid(d);
    expect(spans(d, 'L')).toEqual([['A', 0, 1], ['B', 2, 1], ['C', 4, 2], ['D', 7, 1]]);
  });

  it('the playhead exactly at a clip’s end is in the gap; exactly at the next clip’s start it is on a clip', () => {
    expect(closeGapPlan(base(), ['L'], S(2), FRAME).gaps).toEqual([{ layerId: 'L', length: S(1) }]);
    const atStart = closeGapPlan(base(), ['L'], S(3), FRAME);
    expect(atStart.gaps).toEqual([]);
    expect(atStart.problem).toBe('Put the playhead in a gap on a selected track.');
  });

  it('refuses a playhead over a clip, or after the last clip, with the reason', () => {
    expect(closeGapPlan(base(), ['L'], S(5.5), FRAME).problem).toBe('Put the playhead in a gap on a selected track.');
    expect(closeGapPlan(base(), ['L'], S(9.5), FRAME).problem).toBe('Put the playhead in a gap on a selected track.');
  });

  it('refuses no layer, and ignores ids that are not layers', () => {
    expect(closeGapPlan(base(), [], S(2.5), FRAME).problem).toBe('Select a track to close a gap on.');
    expect(closeGapPlan(base(), ['nope'], S(2.5), FRAME).problem).toBe('Select a track to close a gap on.');
  });

  it('several tracks: each with a gap at the playhead closes, the others are skipped and counted', () => {
    // At 4.5 s L is in the gap 4 s to 5 s (length 1 s); M is over nothing either: E ends at 4 s and F starts at 6 s.
    const plan = closeGapPlan(base(), ['L', 'M'], S(4.5), FRAME);
    expect(plan.problem).toBeNull();
    expect(plan.gaps).toEqual([{ layerId: 'L', length: S(1) }, { layerId: 'M', length: S(2) }]);
    expect(plan.skipped).toBe(0);
    const d = produce(base(), closeGap(plan));
    valid(d);
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['B', 3, 1], ['C', 4, 2], ['D', 7, 1]]);
    expect(spans(d, 'M')).toEqual([['E', 2, 2], ['F', 4, 2]]);
    // At 5.5 s L is over C, so it is skipped and counted; M is still in its gap.
    const part = closeGapPlan(base(), ['L', 'M'], S(5.5), FRAME);
    expect(part.skipped).toBe(1);
    expect(part.gaps.map((g) => g.layerId)).toEqual(['M']);
  });

  it('a layer listed twice counts once, and is one undo step', () => {
    const d0 = base();
    const plan = closeGapPlan(d0, ['L', 'L'], S(2.5), FRAME);
    expect(plan.gaps).toHaveLength(1);
    const [next, patches, inverse] = produceWithPatches(d0, closeGap(plan));
    expect(patches.length).toBeGreaterThan(0);
    expect(applyPatches(next, inverse)).toEqual(d0);
    expect(applyPatches(applyPatches(next, inverse), patches)).toEqual(next);
  });

  it('the plan itself is refused when a move would break the clip rules', () => {
    // A clip that already runs past the end of the project cannot be a mover.
    const d0 = produce(base(), (x) => {
      x.entities.clips.D!.duration = S(100000);
    });
    expect(closeGapPlan(d0, ['L'], S(2.5), FRAME).problem).toBe('A clip cannot run past the end of the project.');
  });
});

describe('ripple trim (TIME-10)', () => {
  const trim = (d: ProjectDocument, id: string, seconds: number) => {
    const plan = rippleTrimPlan(d, id, S(seconds), FRAME);
    expect(plan.problem).toBeNull();
    return { plan, result: produceWithPatches(d, rippleTrim(plan)) };
  };

  it('shortens the clip and moves each later clip on its track earlier by the same amount (AC1, AC2)', () => {
    const { plan, result } = trim(base(), 'B', 0.5);
    const [d] = result;
    valid(d);
    expect(spans(d, 'L')).toEqual([['A', 1, 1], ['B', 3, 0.5], ['C', 4.5, 2], ['D', 7.5, 1]]);
    expect(spans(d, 'M')).toEqual([['E', 2, 2], ['F', 6, 2]]);
    expect([plan.moved, plan.delta]).toEqual([2, -S(0.5)]);
  });

  it('lengthens the clip and moves the later clips later, keeping the gaps', () => {
    const { plan, result } = trim(base(), 'B', 2);
    valid(result[0]);
    expect(spans(result[0], 'L')).toEqual([['A', 1, 1], ['B', 3, 2], ['C', 6, 2], ['D', 9, 1]]);
    expect([plan.moved, plan.delta]).toEqual([2, S(1)]);
  });

  it('changes clips only, so keys, audio and the range stay (AC5)', () => {
    const d = produce(base(), (x) => {
      x.entities.layers.L!.anim.x = { keys: [{ id: 'k', t: S(5.5), value: 3, ease: 'linear' }] };
      x.range = { in: S(1), out: S(6) };
    });
    const [, patches] = trim(d, 'B', 0.5).result;
    expect(patches.length).toBeGreaterThan(0);
    expect(patches.filter((p) => p.path[0] !== 'entities' || p.path[1] !== 'clips')).toEqual([]);
  });

  it('refuses less than one frame, and a clip or a later clip past the end of the project (AC2, AC3)', () => {
    const d = base();
    const end = projectDuration(d);
    const problem = (id: string, ticks: number) => rippleTrimPlan(d, id, ticks, FRAME).problem;
    expect(problem('B', FRAME)).toBeNull();
    expect(problem('B', FRAME - 1)).toBe('A clip must be at least one frame long.');
    // D ends at 9 s: B may grow until D ends at the project's end, and no further.
    expect(problem('B', S(1) + end - S(9))).toBeNull();
    expect(problem('B', S(1) + end - S(9) + FRAME)).toBe('A later clip cannot run past the end of the project.');
    // D has nothing after it, so it is the clip itself that does not fit.
    expect(problem('D', end - S(8) + FRAME)).toBe('A clip cannot run past the end of the project.');
    expect(problem('nope', S(1))).toBe('That clip no longer exists.');
  });

  it('the same length changes nothing, and undo restores an equal document (AC6)', () => {
    const d = base();
    const same = trim(d, 'B', 1);
    expect(same.plan.moved).toBe(0);
    expect(same.result[1]).toEqual([]);
    const { result } = trim(d, 'B', 0.5);
    const [next, patches, inverse] = result;
    expect(applyPatches(next, inverse)).toEqual(d);
    expect(applyPatches(d, patches)).toEqual(next);
  });
});
