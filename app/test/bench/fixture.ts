// The fixed fixture for the evaluator measurement harness (DEV-180, POC-12-11). Everything comes from fixed
// numbers and a seeded generator, so the same code builds the same project on every machine. The fixture is a
// measurement input, not a test of behaviour: `evaluator.test.ts` and `rig.test.ts` own the behaviour.
import { createHash } from 'node:crypto';
import { evaluate, type EvalContext } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, type Layer, type ProjectDocument } from '../../src/shared/schema';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';

export const FIXTURE = {
  /** Object layers, each with keys on five properties. */
  layers: 40,
  /** Keys per property track. */
  keys: 12,
  seconds: 10,
  fps: 30,
} as const;

export const ctx: EvalContext = { purpose: 'export', textMetrics: (t) => ({ width: t.value.length * 10, height: t.fontSize }), missing: new Set() };

/** A small seeded generator (Park-Miller): the same sequence everywhere. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type Ease = Layer['anim'][string]['keys'][number]['ease'];

function track(rand: () => number, id: string, lo: number, hi: number): Layer['anim'][string] {
  const total = secondsToTicks(FIXTURE.seconds);
  const keys = [];
  for (let i = 0; i < FIXTURE.keys; i++) {
    // Strictly increasing times on a regular grid, so no two keys share a tick.
    const t = Math.round((i / (FIXTURE.keys - 1)) * (total - 1));
    const pick = rand();
    const ease: Ease =
      pick < 0.25 ? 'linear' : pick < 0.4 ? 'inOut' : pick < 0.5 ? 'hold' : { bezier: [0.1 + rand() * 0.8, -0.3 + rand() * 1.6, 0.1 + rand() * 0.8, -0.3 + rand() * 1.6] as [number, number, number, number] };
    keys.push({ id: `${id}_${i}`, t, value: lo + rand() * (hi - lo), ease });
  }
  return { keys };
}

/** 40 keyed object layers, a keyed camera, and two five-part cut-out characters with keyed parts. */
export function buildFixture(): ProjectDocument {
  const rand = rng(20261220);
  const doc = newProjectDocument({
    ids: { project: 'bench', scene: 's1', camera: 'cam' },
    name: 'Bench',
    settings: { ...NEW_PROJECT_DEFAULTS.settings, fps: FIXTURE.fps },
    now: '2026-12-20T09:00:00.000Z',
    appVersion: '0.1.0',
  });
  doc.entities.scenes.s1!.duration = secondsToTicks(FIXTURE.seconds);
  doc.entities.assets.img = {
    id: 'img',
    kind: 'image',
    name: 'img.png',
    storage: 'copied',
    path: 'assets/images/img.png',
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 400, height: 200, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: '2026-12-20T09:00:00.000Z',
  };
  const { width, height } = doc.settings;
  doc.entities.layers.cam!.anim = {
    x: track(rand, 'cam_x', width * 0.4, width * 0.6),
    y: track(rand, 'cam_y', height * 0.4, height * 0.6),
    zoom: track(rand, 'cam_z', 0.8, 1.4),
  };
  const ids: string[] = [];
  for (let i = 0; i < FIXTURE.layers; i++) {
    const id = `o${i}`;
    ids.push(id);
    doc.entities.layers[id] = {
      id,
      name: id,
      kind: 'object',
      visible: true,
      locked: false,
      assetId: 'img',
      base: {},
      anim: {
        x: track(rand, `${id}_x`, 0, width),
        y: track(rand, `${id}_y`, 0, height),
        rotation: track(rand, `${id}_r`, -45, 45),
        scaleX: track(rand, `${id}_sx`, 0.5, 2),
        opacity: track(rand, `${id}_o`, 0.2, 1),
      },
      blendMode: 'normal',
    };
    doc.entities.clips[`c_${id}`] = { id: `c_${id}`, layerId: id, start: 0, duration: secondsToTicks(FIXTURE.seconds) };
  }
  doc.order.visualRoot = ['cam', ...ids];
  const assets = {} as Record<PartImageName, string>;
  for (const [name, img] of Object.entries(PART_IMAGES)) {
    const id = `part_${name}`;
    assets[name as PartImageName] = id;
    doc.entities.assets[id] = {
      id,
      kind: 'image',
      name: `${name}.png`,
      storage: 'copied',
      path: `assets/images/${name}.png`,
      sizeBytes: 10,
      sha256: 'a'.repeat(64),
      mime: 'image/png',
      image: { width: img.w, height: img.h, hasAlpha: false },
      origin: { kind: 'import' },
      importedAt: '2026-12-20T09:00:00.000Z',
    };
  }
  for (const [cid, at] of [['alex', { x: 600, y: 540 }], ['mia', { x: 1300, y: 540 }]] as const) {
    const ch = cutoutCharacter(cid, cid, assets);
    const keys: Layer['anim'] = {};
    for (const partId of Object.keys(ch.rig!.parts)) keys[`part.${partId}.rotation`] = track(rand, `${cid}_${partId}`, -30, 30);
    addCharacterLayer(doc, ch, at, keys);
  }
  return doc;
}

/** The frame starts of the sampled pass: every frame of the scene. */
export function sampleTicks(): number[] {
  const out: number[] = [];
  const frames = FIXTURE.seconds * FIXTURE.fps;
  for (let n = 0; n < frames; n++) out.push(Math.round((n * TIMEBASE) / FIXTURE.fps));
  return out;
}

/** A short hash of every display list in the pass. Equal across runs on one machine and Node version; it hashes JSON of floats, so equality on another machine is not claimed. */
export function checksum(doc: ProjectDocument, ticks: readonly number[]): string {
  const h = createHash('sha256');
  for (const t of ticks) h.update(JSON.stringify(evaluate(doc, t, ctx)));
  return h.digest('hex').slice(0, 16);
}
