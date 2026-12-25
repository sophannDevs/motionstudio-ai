// A made-up story of a given length for load measurements (Phase 16D, DEV-270). It is not a real production. Per minute:
// 6 scenes with their own background and prop, 15 voice lines of 2 s with a caption each, 33 picture changes for each of
// two characters, and 5.5 mouth openings per second of speech (DEV-221 measured 4.5 to 6.4 on real takes).
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, type Asset, type Layer, type ProjectDocument } from '../../src/shared/schema';

const NOW = '2026-12-25T09:00:00.000Z';
const FRAME = TIMEBASE / 30;
const SCENE_SECONDS = 10;
const LINE_EVERY = 4;
const POSES = 12;

type Entities = ProjectDocument['entities'];
type Key = Layer['anim'][string]['keys'][number];

export function story(minutes: number): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'story', scene: 'sc0', camera: 'cam' }, name: 'Story', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  const e = doc.entities;
  const total = minutes * 60;
  const sceneCount = Math.max(1, Math.round(total / SCENE_SECONDS));
  const lineCount = Math.floor((total - 2.5) / LINE_EVERY) + 1;

  const file = { storage: 'copied', sha256: 'a'.repeat(64), origin: { kind: 'import' }, importedAt: NOW } as const;
  const image = (id: string, width: number, height: number) => {
    e.assets[id] = { ...file, id, kind: 'image', name: `${id}.png`, path: `assets/images/${id}.png`, sizeBytes: 900_000, mime: 'image/png', image: { width, height, hasAlpha: true } } as Asset;
  };
  const sound = (id: string, seconds: number, channels: number) => {
    e.assets[id] = { ...file, id, kind: 'audio', name: `${id}.wav`, path: `assets/audio/${id}.wav`, sizeBytes: 1000, mime: 'audio/wav', audio: { duration: secondsToTicks(seconds), sampleRate: 48000, channels } } as Asset;
  };
  const layer = (l: Partial<Layer> & Pick<Layer, 'id' | 'kind'>) => {
    e.layers[l.id] = { name: l.id, visible: true, locked: false, base: {}, anim: {}, blendMode: 'normal', ...l } as Layer;
  };
  const clip = (layerId: string, start: number, seconds: number) => {
    e.clips[`clip-${layerId}`] = { id: `clip-${layerId}`, layerId, start: secondsToTicks(start), duration: secondsToTicks(seconds) };
  };
  const audioClip = (id: string, audioTrackId: string, start: number, seconds: number) => {
    e.audioClips[`clip-${id}`] = { id: `clip-${id}`, audioTrackId, source: { kind: 'asset', assetId: id }, start: secondsToTicks(start), duration: secondsToTicks(seconds), trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 } as Entities['audioClips'][string];
  };

  for (const [id, name, kind] of [['voice', 'Voiceover', 'voiceover'], ['music', 'Music', 'music']] as const)
    e.audioTracks[id] = { id, name, kind, gainDb: 0, pan: 0, muted: false, solo: false, locked: false } as Entities['audioTracks'][string];
  doc.order.audioTracks = ['voice', 'music'];
  sound('song', total, 2);
  audioClip('song', 'music', 0, total);

  const captions: string[] = [];
  const mouth: { t: number; open: boolean; line: number }[] = [];
  for (let i = 0; i < lineCount; i++) {
    const at = i * LINE_EVERY + 0.5;
    sound(`line${i}`, 2, 1);
    audioClip(`line${i}`, 'voice', at, 2);
    layer({ id: `caption${i}`, kind: 'text', base: { x: 960, y: 980 }, text: { value: `សួស្តី បងប្អូន ${i}`, fontFamily: 'Noto Sans Khmer', fontSize: 54, color: '#FFFFFF', align: 'center' } as Layer['text'] });
    clip(`caption${i}`, at, 2);
    captions.push(`caption${i}`);
    for (let k = 0; k < 11; k++) {
      const f = Math.round((at + (k * 2) / 11) * 30);
      mouth.push({ t: f * FRAME, open: true, line: i }, { t: (f + 3) * FRAME, open: false, line: i });
    }
  }
  layer({ id: 'captions', kind: 'group', name: 'Captions', children: captions });

  const people = ['dara', 'lina'];
  people.forEach((who, person) => {
    for (let p = 0; p < POSES; p++) image(`${who}-pose${p}`, 700, 1000);
    image(`${who}-open`, 80, 50);
    image(`${who}-shut`, 80, 50);
    const rest = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
    e.characters[who] = {
      id: who,
      name: who,
      kind: 'cutout',
      speakerColor: '#FFAA00',
      rig: {
        parts: {
          [`${who}-body`]: { id: `${who}-body`, name: 'Body', pivot: { x: 350, y: 1000 }, rest, swapSetId: `${who}-poses` },
          [`${who}-mouth`]: { id: `${who}-mouth`, name: 'Mouth', parentId: `${who}-body`, pivot: { x: 40, y: 25 }, rest: { ...rest, y: -700 }, swapSetId: `${who}-mouths` },
        },
        drawOrder: [`${who}-body`, `${who}-mouth`],
        swapSets: {
          [`${who}-poses`]: { id: `${who}-poses`, name: 'Poses', slot: 'custom', defaultVariantId: `${who}-v0`, variants: Array.from({ length: POSES }, (_, i) => ({ id: `${who}-v${i}`, name: `Pose ${i}`, assetId: `${who}-pose${i}` })) },
          [`${who}-mouths`]: {
            id: `${who}-mouths`, name: 'Mouth', slot: 'mouth', defaultVariantId: `${who}-vshut`,
            variants: [{ id: `${who}-vopen`, name: 'Open', assetId: `${who}-open`, mouthShape: 'AI' }, { id: `${who}-vshut`, name: 'Shut', assetId: `${who}-shut`, mouthShape: 'rest' }],
          },
        },
      },
    } as Entities['characters'][string];
    const poseCount = Math.round(minutes * 33);
    const poses: Key[] = Array.from({ length: poseCount }, (_, i) => ({ id: `${who}-p${i}`, t: Math.round(((i + 0.5) / poseCount) * total * 30) * FRAME, value: `${who}-v${i % POSES}`, ease: 'hold' }) as Key);
    const mouths: Key[] = mouth.filter((m) => m.line % 2 === person).map((m, i) => ({ id: `${who}-m${i}`, t: m.t, value: `${who}-${m.open ? 'vopen' : 'vshut'}`, ease: 'hold' }) as Key);
    const moves: Key[] = Array.from({ length: sceneCount * 2 }, (_, i) => ({ id: `${who}-x${i}`, t: Math.round((i * 5 + 0.2) * 30) * FRAME, value: 400 + (i % 5) * 200, ease: 'inOut' }) as Key);
    layer({ id: who, kind: 'character', characterId: who, base: { x: person === 0 ? 600 : 1300, y: 900 }, anim: { [`swap.${who}-poses`]: { keys: poses }, [`swap.${who}-mouths`]: { keys: mouths }, x: { keys: moves } } });
    clip(who, 0, total);
  });

  delete e.scenes['sc0'];
  doc.order.scenes = [];
  const camera: { x: Key[]; zoom: Key[] } = { x: [], zoom: [] };
  for (let i = 0; i < sceneCount; i++) {
    const at = i * SCENE_SECONDS;
    e.scenes[`sc${i}`] = { id: `sc${i}`, title: `Scene ${i + 1}`, duration: secondsToTicks(SCENE_SECONDS) };
    doc.order.scenes.push(`sc${i}`);
    image(`back${i}`, 1920, 1080);
    image(`prop${i}`, 500, 500);
    layer({ id: `Lback${i}`, kind: 'background', assetId: `back${i}` });
    layer({ id: `Lprop${i}`, kind: 'object', assetId: `prop${i}`, anim: { x: { keys: [{ id: `pa${i}`, t: secondsToTicks(at), value: 300, ease: 'inOut' }, { id: `pb${i}`, t: secondsToTicks(at + 5), value: 800, ease: 'inOut' }] } } });
    clip(`Lback${i}`, at, SCENE_SECONDS);
    clip(`Lprop${i}`, at, SCENE_SECONDS);
    camera.x.push({ id: `cxa${i}`, t: secondsToTicks(at), value: 960, ease: 'inOut' }, { id: `cxb${i}`, t: secondsToTicks(at + 8), value: 1000, ease: 'hold' });
    camera.zoom.push({ id: `cza${i}`, t: secondsToTicks(at), value: 1, ease: 'inOut' }, { id: `czb${i}`, t: secondsToTicks(at + 8), value: 1.15, ease: 'hold' });
  }
  e.layers['cam']!.anim = { x: { keys: camera.x }, zoom: { keys: camera.zoom } };
  const scenes = doc.order.scenes.map((_, i) => i);
  doc.order.visualRoot = ['cam', 'captions', ...people, ...scenes.map((i) => `Lprop${i}`), ...scenes.map((i) => `Lback${i}`)];
  return doc;
}

export function sizeOf(d: ProjectDocument) {
  const keys = Object.values(d.entities.layers).reduce((n, l) => n + Object.values(l.anim).reduce((m, t) => m + t.keys.length, 0), 0);
  return { layers: Object.keys(d.entities.layers).length, sounds: Object.keys(d.entities.audioClips).length, keys };
}
