// DEV-041: project schema v1 (MVP subset) and the §9 rules, checked on the converted seed fixture.
import { describe, expect, it } from 'vitest';
import {
  NEW_PROJECT_DEFAULTS,
  PROJECT_MAX_BYTES,
  TIMEBASE,
  newProjectDocument,
  parseProjectText,
  serializeProject,
  validateProject,
  type ProjectDocument,
} from '../../src/shared/schema';
import { loadKafkaSeed } from '../seed/kafkaSeed';

const seed = (): ProjectDocument => structuredClone(loadKafkaSeed().document);

function cutout(doc: ProjectDocument): ProjectDocument {
  const img = (id: string) => ({ ...structuredClone(doc.entities.assets['a-alex']!), id, path: `assets/images/${id}.png` });
  doc.entities.assets['a-torso'] = img('a-torso');
  doc.entities.assets['a-mouth1'] = img('a-mouth1');
  doc.entities.assets['a-mouth2'] = img('a-mouth2');
  doc.entities.characters['alex'] = {
    id: 'alex',
    name: 'Alex',
    kind: 'cutout',
    speakerColor: '#4F7BD8',
    rig: {
      parts: {
        torso: { id: 'torso', name: 'Torso', assetId: 'a-torso', pivot: { x: 0, y: 0 }, rest: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } },
        mouth: {
          id: 'mouth',
          name: 'Mouth',
          parentId: 'torso',
          swapSetId: 'mouths',
          pivot: { x: 0, y: 0 },
          rest: { x: 0, y: -40, rotation: 0, scaleX: 1, scaleY: 1 },
        },
      },
      drawOrder: ['torso', 'mouth'],
      swapSets: {
        mouths: {
          id: 'mouths',
          slot: 'mouth',
          name: 'Mouth',
          defaultVariantId: 'rest',
          variants: [
            { id: 'rest', name: 'Rest', assetId: 'a-mouth1', mouthShape: 'rest' },
            { id: 'o', name: 'O', assetId: 'a-mouth2', mouthShape: 'O' },
          ],
        },
      },
    },
  };
  doc.entities.layers['alex']!.anim['swap.mouths'] = { keys: [{ id: 'kw1', t: 0, value: 'o', ease: 'hold' }] };
  doc.entities.layers['alex']!.anim['part.mouth.rotation'] = { keys: [{ id: 'kp1', t: 0, value: 5, ease: 'linear' }] };
  return doc;
}

function problemsOf(doc: unknown): string[] {
  const r = validateProject(doc);
  return r.ok ? [] : r.problems.map((p) => `${p.path}: ${p.message}`);
}

describe('converted seed fixture (DEV-041 criterion)', () => {
  it('validates', () => {
    expect(problemsOf(seed())).toEqual([]);
  });
  it('keeps the MVP entities of the demo project (counts from the conversion)', () => {
    const { document: d, report } = loadKafkaSeed();
    expect(Object.keys(d.entities.scenes)).toHaveLength(5);
    expect(d.order.visualRoot[0]).toBe('cam');
    expect(Object.keys(d.entities.layers)).toHaveLength(8); // 13 rows minus subtitles, effects and 3 audio tracks
    expect(Object.keys(d.entities.audioTracks)).toHaveLength(3);
    expect(Object.keys(d.entities.clips)).toHaveLength(29);
    expect(Object.keys(d.entities.audioClips)).toHaveLength(5);
    expect(report.dropped.layers).toEqual(['sub', 'fx']);
    expect(report.dropped.clips).toBe(25); // 11 subtitle + 3 effect + 11 voice-over
    const keys = Object.values(d.entities.layers).reduce((n, l) => n + Object.values(l.anim).reduce((m, t) => m + t.keys.length, 0), 0);
    expect(keys).toBeGreaterThan(0);
  });
  it('round-trips through text unchanged', () => {
    const d = seed();
    const r = parseProjectText(serializeProject(d));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.document).toEqual(d);
  });
  it('accepts a cut-out character with swap and part keys', () => {
    expect(problemsOf(cutout(seed()))).toEqual([]);
  });
});

describe('linked network paths (SR-49, KI-31)', () => {
  it('a UNC or device path validates, so one such link cannot make the whole project fail to open; it is refused where it is used', () => {
    for (const path of ['\\\\server\\share\\x.png', '//server/share/x.png', '\\\\?\\C:\\x.png', '\\\\.\\PhysicalDrive0', '/\\server/s/x.png', '\\/server/s/x.png']) {
      const d = seed();
      d.entities.assets['a-desk']!.storage = 'linked';
      d.entities.assets['a-desk']!.path = path;
      expect(problemsOf(d), path).toEqual([]);
    }
  });
  it('a single leading backslash or a relative linked path is still refused', () => {
    for (const path of ['\\x.png', 'x.png']) {
      const d = seed();
      d.entities.assets['a-desk']!.storage = 'linked';
      d.entities.assets['a-desk']!.path = path;
      expect(problemsOf(d).join()).toMatch(/must be absolute/);
    }
  });
});

describe('new project (PROJ-01)', () => {
  it('starts with one scene and the camera, and validates', () => {
    const d = newProjectDocument({
      ids: { project: 'p1', scene: 's1', camera: 'cam' },
      name: 'ខ្មែរ 한국어',
      settings: NEW_PROJECT_DEFAULTS.settings,
      now: '2026-12-12T09:00:00.000Z',
      appVersion: '0.1.0',
    });
    expect(problemsOf(d)).toEqual([]);
    expect(d.order.scenes).toEqual(['s1']);
    expect(d.entities.scenes['s1']!.duration).toBe(10 * TIMEBASE);
  });
});

type Mutation = [name: string, mutate: (d: ProjectDocument) => void, expected: RegExp];
const L = (d: ProjectDocument, id: string) => d.entities.layers[id]!;
const mutations: Mutation[] = [
  ['unknown top-level field', (d) => ((d as Record<string, unknown>)['extra'] = 1), /Unrecognized key/],
  ['wrong format', (d) => ((d as { format: string }).format = 'other'), /^format:/],
  ['wrong timebase', (d) => ((d as { timebase: number }).timebase = 1000), /^timebase:/],
  ['bad project id', (d) => (d.project.id = 'a b'), /^project\.id: not a valid ID/],
  ['empty name', (d) => (d.project.name = ''), /^project\.name:/],
  ['width above DD-12', (d) => (d.settings.width = 7681), /^settings\.width:/],
  ['height below DD-12', (d) => (d.settings.height = 15), /^settings\.height:/],
  ['unsupported fps', (d) => ((d.settings as { fps: number }).fps = 29), /^settings\.fps:/],
  ['bad colour', (d) => (d.settings.background = 'red'), /^settings\.background: colour/],
  ['zero scene duration', (d) => (d.entities.scenes['s1']!.duration = 0), /^entities\.scenes\.s1\.duration: duration must be greater/],
  ['fractional ticks', (d) => (d.entities.clips['c228']!.start = 1.5), /^entities\.clips\.c228\.start:/],
  ['map key differs from id', (d) => (d.entities.scenes['s1']!.id = 's9'), /^entities\.scenes\.s1: map key does not equal/],
  ['scene missing from order', (d) => d.order.scenes.pop(), /^order\.scenes: s5 is not in the order list/],
  ['scene twice in order', (d) => d.order.scenes.push('s1'), /^order\.scenes: an ID appears twice/],
  ['unknown audio track in order', (d) => d.order.audioTracks.push('nope'), /^order\.audioTracks: unknown audioTracks nope/],
  ['camera not first', (d) => d.order.visualRoot.reverse(), /^order\.visualRoot: the camera must be first/],
  ['second camera', (d) => (L(d, 'desk').kind = 'camera'), /^entities\.layers: expected exactly one camera layer, found 2/],
  ['layer unreachable', (d) => (d.order.visualRoot = d.order.visualRoot.filter((x) => x !== 'desk')), /^entities\.layers\.desk: layer is reachable 0 times/],
  ['children on a non-group', (d) => (L(d, 'desk').children = []), /^entities\.layers\.desk: only groups have children/],
  [
    'group cycle',
    (d) => {
      L(d, 'desk').kind = 'group';
      delete L(d, 'desk').assetId;
      L(d, 'desk').children = ['desk'];
    },
    /^entities\.layers\.desk: layer is reachable 2 times/,
  ],
  ['character layer without character', (d) => delete L(d, 'alex').characterId, /^entities\.layers\.alex: character layer needs a known characterId/],
  ['object without asset', (d) => delete L(d, 'desk').assetId, /^entities\.layers\.desk: object layer needs assetId/],
  ['object with audio asset', (d) => (L(d, 'desk').assetId = 'a-c282'), /^entities\.layers\.desk: asset a-c282 is not an image/],
  ['text layer without text', (d) => delete L(d, 'title').text, /^entities\.layers\.title: text content exactly on text layers/],
  ['zoom on a non-camera', (d) => (L(d, 'desk').base.zoom = 1), /^entities\.layers\.desk: zoom is a camera property/],
  ['camera roll above 15°', (d) => (L(d, 'cam').base.rotation = 20), /^entities\.layers\.cam: camera rotation is limited/],
  ['unknown property path', (d) => (L(d, 'desk').anim['blur'] = { keys: [{ id: 'kb', t: 0, value: 1, ease: 'linear' }] }), /^entities\.layers\.desk\.anim\.blur: unknown property path/],
  [
    'unsorted keys',
    (d) => L(d, 'cam').anim['zoom']!.keys.reverse(),
    /^entities\.layers\.cam\.anim\.zoom: keys must be sorted by time/,
  ],
  [
    'duplicate key id',
    (d) => (L(d, 'desk').anim['x'] = { keys: [{ id: L(d, 'cam').anim['zoom']!.keys[0]!.id, t: 0, value: 1, ease: 'linear' }] }),
    /^entities\.layers\.(cam|desk)\.anim\.(zoom|x): keyframe id k200 is not unique/,
  ],
  ['string value on numeric property', (d) => (L(d, 'cam').anim['zoom']!.keys[0]!.value = 'abc'), /^entities\.layers\.cam\.anim\.zoom: numeric property needs a number value/],
  ['overlapping clips on a layer', (d) => (d.entities.clips['c229']!.start = d.entities.clips['c228']!.start), /^layer:cam: clips c22[89] and c22[89] overlap/],
  ['clip on an unknown layer', (d) => (d.entities.clips['c228']!.layerId = 'nope'), /^entities\.clips\.c228: unknown layer nope/],
  ['audio clip on an image asset', (d) => (d.entities.audioClips['c282']!.source.assetId = 'a-desk'), /^entities\.audioClips\.c282: audio clip source is not an audio asset/],
  ['audio clip past its source', (d) => (d.entities.audioClips['c282']!.trimIn = TIMEBASE), /^entities\.audioClips\.c282: trimIn \+ duration runs past/],
  ['fades longer than clip', (d) => (d.entities.audioClips['c283']!.fadeIn = 2 * TIMEBASE), /^entities\.audioClips\.c283: fades are longer than the clip/],
  ['copied path outside assets/', (d) => (d.entities.assets['a-desk']!.path = 'assets/../../evil.png'), /^entities\.assets\.a-desk\.path: a copied asset path must be under assets/],
  ['copied path with backslash', (d) => (d.entities.assets['a-desk']!.path = 'assets\\images\\x.png'), /^entities\.assets\.a-desk\.path: a copied asset path must be under assets/],
  ['Windows reserved name', (d) => (d.entities.assets['a-desk']!.path = 'assets/images/CON.png'), /^entities\.assets\.a-desk\.path: .*Windows cannot hold safely/],
  ['alternate data stream', (d) => (d.entities.assets['a-desk']!.path = 'assets/images/x.png:zone'), /^entities\.assets\.a-desk\.path: .*Windows cannot hold safely/],
  [
    'linked relative path',
    (d) => {
      d.entities.assets['a-desk']!.storage = 'linked';
      d.entities.assets['a-desk']!.path = 'x.png';
    },
    /^entities\.assets\.a-desk\.path: a linked asset path must be absolute/,
  ],
  ['image without metadata', (d) => delete d.entities.assets['a-desk']!.image, /^entities\.assets\.a-desk: image asset without image metadata/],
  ['generated origin without engine', (d) => ((d.entities.assets['a-desk']!.origin as { kind: string }).kind = 'generated'), /^entities\.assets\.a-desk\.origin\.engine:/],
  ['bad sha256', (d) => (d.entities.assets['a-desk']!.sha256 = 'abc'), /^entities\.assets\.a-desk\.sha256:/],
  ['gated collection not empty', (d) => ((d.entities.cues as Record<string, unknown>)['c1'] = {}), /^entities\.cues\.c1: must be empty in the MVP/],
  ['incomplete voice profile', (d) => ((d.entities.voices as Record<string, unknown>)['v1'] = {}), /^entities\.voices\.v1\.params:/],
  ['static character without image', (d) => delete d.entities.characters['mia']!.imageAssetId, /^entities\.characters\.mia: a static character needs imageAssetId/],
  ['range past the end', (d) => (d.range = { in: 0, out: 61 * TIMEBASE }), /^range: range needs in < out <= project duration/],
];
const cutoutMutations: Mutation[] = [
  ['part with both asset and swap set', (d) => (d.entities.characters['alex']!.rig!.parts['mouth']!.assetId = 'a-torso'), /rig\.parts\.mouth: a part shows exactly one/],
  ['part parent cycle', (d) => (d.entities.characters['alex']!.rig!.parts['torso']!.parentId = 'mouth'), /rig\.parts\.(torso|mouth): part hierarchy has a cycle/],
  ['unknown parent', (d) => (d.entities.characters['alex']!.rig!.parts['mouth']!.parentId = 'nope'), /rig\.parts\.mouth: unknown parent nope/],
  ['drawOrder misses a part', (d) => d.entities.characters['alex']!.rig!.drawOrder.pop(), /rig\.drawOrder: drawOrder must list every part/],
  ['default variant missing', (d) => (d.entities.characters['alex']!.rig!.swapSets['mouths']!.defaultVariantId = 'x'), /swapSets\.mouths: defaultVariantId is not a variant/],
  ['swap key not hold', (d) => (L(d, 'alex').anim['swap.mouths']!.keys[0]!.ease = 'linear'), /anim\.swap\.mouths: discrete \(swap\) keys accept only hold/],
  ['swap value not a variant', (d) => (L(d, 'alex').anim['swap.mouths']!.keys[0]!.value = 'zz'), /anim\.swap\.mouths: value zz is not a variant/],
  ['unknown part property', (d) => (L(d, 'alex').anim['part.mouth.blur'] = { keys: [{ id: 'kq', t: 0, value: 1, ease: 'linear' }] }), /anim\.part\.mouth\.blur: unknown part property blur/],
  ['rig on a static character', (d) => (d.entities.characters['alex']!.kind = 'static'), /characters\.alex: (a static character needs imageAssetId|only cut-out characters have a rig)/],
];

describe('each §9 rule refuses its own mutation', () => {
  it.each(mutations)('%s', (_name, mutate, expected) => {
    const d = seed();
    mutate(d);
    const problems = problemsOf(d);
    expect(problems.some((p) => expected.test(p)), problems.join('\n')).toBe(true);
  });
  it.each(cutoutMutations)('cut-out: %s', (_name, mutate, expected) => {
    const d = cutout(seed());
    mutate(d);
    const problems = problemsOf(d);
    expect(problems.some((p) => expected.test(p)), problems.join('\n')).toBe(true);
  });
});

describe('parseProjectText guards', () => {
  it('refuses __proto__ anywhere', () => {
    const text = serializeProject(seed()).replace('"settings": {', '"settings": { "__proto__": { "x": 1 },');
    const r = parseProjectText(text);
    expect(r.ok === false && r.reason).toBe('forbiddenKey');
  });
  it('refuses text over the size cap', () => {
    const r = parseProjectText('x'.repeat(PROJECT_MAX_BYTES + 1));
    expect(r.ok === false && r.reason).toBe('tooLarge');
  });
  it('refuses non-JSON', () => {
    const r = parseProjectText('{ nope');
    expect(r.ok === false && r.reason).toBe('notJson');
  });
  it('refuses a newer schema version', () => {
    const text = serializeProject(seed()).replace('"schemaVersion": 1', '"schemaVersion": 2');
    const r = parseProjectText(text);
    expect(r.ok === false && r.reason).toBe('newerVersion');
  });
});
