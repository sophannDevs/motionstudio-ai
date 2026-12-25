// A small valid template for tests (DEV-230): a picture, a rigged character, two titles, a moving camera and music.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  NEW_PROJECT_DEFAULTS,
  TEMPLATE_FORMAT,
  TEMPLATE_PROJECT,
  TEMPLATE_VERSION,
  newProjectDocument,
  secondsToTicks,
  templateAssetPath,
  type Asset,
  type Layer,
  type Template,
} from '../../src/shared/schema';
import { png } from './images';
import { wav } from './audio';

export const AT = '2026-12-25T00:00:00.000Z';

const FILES = {
  'img-sky': { file: 'media/001.png', bytes: png(16, 9, [0, 0, 255, 255]) },
  'img-body': { file: 'media/002.png', bytes: png(6, 8) },
  'snd-music': { file: 'media/003.wav', bytes: Buffer.from(wav({ seconds: 1, sampleRate: 48000 })) },
  'img-dusk': { file: 'media/004.png', bytes: png(16, 9, [90, 0, 90, 255]) },
} as const;

function asset(id: keyof typeof FILES, extra: Pick<Asset, 'kind' | 'mime'> & Partial<Asset>): Asset {
  const { bytes } = FILES[id];
  const a = { id, name: id, storage: 'copied' as const, sizeBytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex'), origin: { kind: 'import' as const }, importedAt: AT, ...extra };
  return { ...a, path: templateAssetPath(a) };
}
const layer = (id: string, kind: Layer['kind'], extra: Partial<Layer> = {}): Layer => ({ id, name: id, kind, visible: true, locked: false, base: { x: 100, y: 100 }, anim: {}, blendMode: 'normal', ...extra });
const title = (value: string): Layer['text'] => ({ value, fontFamily: 'Inter', fontSize: 72, color: '#FFCC00', align: 'center' });

/** A new object each time, so a test may change it. */
export function sampleTemplate(): Template {
  const content = newProjectDocument({ ids: { project: TEMPLATE_PROJECT.id, scene: 'scene-1', camera: 'camera' }, name: TEMPLATE_PROJECT.name, settings: structuredClone(NEW_PROJECT_DEFAULTS.settings) as never, now: AT, appVersion: '0.1.0' });
  const e = content.entities;
  e.assets = {
    'img-sky': asset('img-sky', { kind: 'image', mime: 'image/png', image: { width: 16, height: 9, hasAlpha: true } }),
    'img-body': asset('img-body', { kind: 'image', mime: 'image/png', image: { width: 6, height: 8, hasAlpha: true } }),
    'snd-music': asset('snd-music', { kind: 'audio', mime: 'audio/wav', audio: { duration: secondsToTicks(1), sampleRate: 48000, channels: 1 } }),
    'img-dusk': asset('img-dusk', { kind: 'image', mime: 'image/png', image: { width: 16, height: 9, hasAlpha: true } }),
  };
  e.characters = {
    'char-1': {
      id: 'char-1',
      name: 'Dara',
      kind: 'cutout',
      speakerColor: '#36CFC0',
      rig: { drawOrder: ['body'], parts: { body: { id: 'body', name: 'Body', assetId: 'img-body', pivot: { x: 0, y: 0 }, rest: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } } }, swapSets: {} },
    },
  };
  Object.assign(e.layers, {
    sky: layer('sky', 'background', { assetId: 'img-sky' }),
    dara: layer('dara', 'character', { characterId: 'char-1' }),
    'title-1': layer('title-1', 'text', { name: 'Welcome', text: title('Welcome') }),
    'title-2': layer('title-2', 'text', { name: 'Credits', text: title('See you soon') }),
  });
  e.layers.camera!.anim = {
    zoom: {
      keys: [
        { id: 'k1', t: 0, value: 1, ease: 'inOut' },
        { id: 'k2', t: secondsToTicks(2), value: 1.5, ease: 'linear' },
      ],
    },
  };
  // The sky changes to another picture half way; everything is shown for the whole scene of 10 seconds.
  const clip = (id: string, layerId: string, from: number, to: number, assetId?: string) => {
    e.clips[id] = { id, layerId, start: secondsToTicks(from), duration: secondsToTicks(to - from), ...(assetId ? { assetId } : {}) };
  };
  clip('clip-sky', 'sky', 0, 5);
  clip('clip-dusk', 'sky', 5, 10, 'img-dusk');
  for (const id of ['dara', 'title-1', 'title-2']) clip(`clip-${id}`, id, 0, 10);
  e.audioTracks = { music: { id: 'music', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 } };
  e.audioClips = { 'music-1': { id: 'music-1', audioTrackId: 'music', start: 0, duration: secondsToTicks(1), source: { kind: 'asset', assetId: 'snd-music' }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 } };
  content.order = { scenes: ['scene-1'], visualRoot: ['camera', 'title-1', 'title-2', 'dara', 'sky'], audioTracks: ['music'] };
  return {
    format: TEMPLATE_FORMAT,
    version: TEMPLATE_VERSION,
    appVersion: '0.1.0',
    id: 'tpl-1',
    templateVersion: 1,
    kind: 'project',
    name: 'Fact with Dara',
    category: 'educational',
    createdAt: AT,
    note: 'Drawn by me',
    content,
    slots: [
      { id: 'slot-1', layerIds: ['title-1'], label: 'Title' },
      { id: 'slot-2', layerIds: ['title-2'], label: 'End card' },
    ],
    media: Object.fromEntries(Object.entries(FILES).map(([id, f]) => [id, f.file])),
  };
}

/** Writes a template folder, with a card picture. `template` may be any text or object, to write a bad one. */
export async function writeTemplate(dir: string, template: unknown = sampleTemplate()): Promise<string> {
  await mkdir(join(dir, 'media'), { recursive: true });
  await writeFile(join(dir, 'template.json'), typeof template === 'string' ? template : JSON.stringify(template));
  await writeFile(join(dir, 'thumb.png'), png(32, 18));
  for (const f of Object.values(FILES)) await writeFile(join(dir, f.file), f.bytes);
  return dir;
}
