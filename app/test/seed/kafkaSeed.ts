// ARC-33 seed loader (development and tests only): converts the design fixture's demo project
// ("How Apache Kafka Works", design/assets/mock-data/Main.json) into schema version 1, MVP subset
// (PROJECT_SCHEMA §13, §15). Not shipped.
//
// Conversion choices, recorded so the result can be checked:
// - Positions: the prototype's percent box (x, y, w, h) becomes the centre in project pixels.
// - Opacity and scale: percent becomes a factor (100 → 1). Camera zoom: percent → factor.
// - Camera pan (px, py) is dropped: its unit is undefined in the design (PROJECT_SCHEMA §14).
// - Subtitle and effect layers are Could, so they and their clips are dropped (11 + 3 clips).
// - Voice-over clips come from takes (gated), so the track keeps no clips (11 dropped);
//   music and sound-effect clips get placeholder audio assets.
// - Alex and Mia become static characters with placeholder images (rigs wait for MS-06).
// - Every asset is a placeholder: no media file exists. sha256 is the hash of the asset ID.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PROJECT_FORMAT,
  SCHEMA_VERSION,
  TIMEBASE,
  secondsToTicks,
  type Asset,
  type Layer,
  type ProjectDocument,
} from '../../src/shared/schema';

export const DESIGN_MAIN_JSON = join(__dirname, '../../../design/assets/mock-data/Main.json');

interface MockKey {
  id: string;
  p: string;
  t: number;
  v: number;
  e: string;
}
interface MockLayer {
  id: string;
  name: string;
  kind: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  o: number;
  sc: number;
  r: number;
  vis: boolean;
  lock: boolean;
  blend: string;
  text?: string;
  vol?: number;
  pan?: number;
  zoom?: number;
  keys?: MockKey[];
}
interface MockTrack {
  id: string;
  n: string;
  kind: string;
  mute: boolean;
  solo: boolean;
  lock: boolean;
}
interface MockClip {
  id: string;
  t: string;
  s: number;
  d: number;
  n: string;
  ly: string;
  fadeIn?: number;
  fadeOut?: number;
}
interface MockMain {
  SCENES: [number, number, string][];
  'L0()': MockLayer[];
  'T0()': MockTrack[];
  'CL0()': MockClip[];
}

const W = 1920;
const H = 1080;
const EASE: Record<string, 'linear' | 'in' | 'out' | 'inOut' | 'hold'> = {
  Linear: 'linear',
  'Ease-in': 'in',
  'Ease-out': 'out',
  'Ease-in-out': 'inOut',
  Hold: 'hold',
};
const DROPPED_LAYER_KINDS = new Set(['sub', 'fx']);
const AUDIO_KINDS: Record<string, 'voiceover' | 'music' | 'sfx'> = { vo: 'voiceover', music: 'music', sfx: 'sfx' };
const ISO = '2026-12-12T09:00:00.000Z';

const sha = (s: string): string => createHash('sha256').update(s).digest('hex');

function placeholderImage(id: string, name: string): Asset {
  return {
    id,
    kind: 'image',
    name: `${name}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 0,
    sha256: sha(id),
    mime: 'image/png',
    image: { width: W, height: H, hasAlpha: true },
    placeholder: true,
    origin: { kind: 'import' },
    importedAt: ISO,
  };
}
function placeholderAudio(id: string, name: string, seconds: number): Asset {
  return {
    id,
    kind: 'audio',
    name: `${name}.wav`,
    storage: 'copied',
    path: `assets/audio/${id}.wav`,
    sizeBytes: 0,
    sha256: sha(id),
    mime: 'audio/wav',
    audio: { duration: secondsToTicks(seconds), sampleRate: 48000, channels: 2 },
    placeholder: true,
    origin: { kind: 'import' },
    importedAt: ISO,
  };
}

export interface SeedReport {
  dropped: { layers: string[]; clips: number; keys: number };
}

export function convertKafkaSeed(main: MockMain): { document: ProjectDocument; report: SeedReport } {
  const report: SeedReport = { dropped: { layers: [], clips: 0, keys: 0 } };
  const doc: ProjectDocument = {
    format: PROJECT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    timebase: TIMEBASE,
    appVersion: '0.1.0',
    project: { id: 'p-kafka', name: 'How Apache Kafka Works', createdAt: ISO, modifiedAt: ISO },
    settings: { width: W, height: H, fps: 30, sampleRate: 48000, background: '#111318', languages: { source: 'en', content: ['en', 'km', 'ko'] } },
    entities: {
      scenes: {},
      assets: {},
      characters: {},
      layers: {},
      clips: {},
      audioTracks: {},
      audioClips: {},
      exportPresets: {},
      voices: {},
      lines: {},
      takes: {},
      lexicon: {},
      cues: {},
      notes: {},
      presets: {},
      aiRecords: {},
    },
    order: { scenes: [], visualRoot: [], audioTracks: [] },
  };
  const e = doc.entities;

  main.SCENES.forEach(([start, end, title], i) => {
    const id = `s${i + 1}`;
    e.scenes[id] = { id, title, duration: secondsToTicks(end - start) };
    doc.order.scenes.push(id);
  });

  const colours: Record<string, string> = { alex: '#4F7BD8', mia: '#2FB5A6' };
  const visualOrder: string[] = [];
  for (const l of main['L0()']) {
    if (DROPPED_LAYER_KINDS.has(l.kind)) {
      report.dropped.layers.push(l.id);
      continue;
    }
    const audioKind = AUDIO_KINDS[l.kind];
    if (audioKind) {
      e.audioTracks[l.id] = {
        id: l.id,
        name: l.name,
        kind: audioKind,
        muted: false,
        solo: false,
        locked: l.lock,
        gainDb: l.vol ?? 0,
        pan: l.pan ?? 0,
      };
      doc.order.audioTracks.push(l.id);
      continue;
    }
    const box = { x: l.x ?? 0, y: l.y ?? 0, w: l.w ?? 100, h: l.h ?? 100 };
    const cx = (pct: number): number => Math.round(((pct + box.w / 2) / 100) * W * 100) / 100;
    const cy = (pct: number): number => Math.round(((pct + box.h / 2) / 100) * H * 100) / 100;
    const layer: Layer = {
      id: l.id,
      name: l.name,
      kind: 'object',
      visible: l.vis,
      locked: l.lock,
      base: {},
      anim: {},
      blendMode: l.blend === 'normal' || l.blend === 'multiply' || l.blend === 'screen' || l.blend === 'overlay' ? l.blend : 'normal',
    };
    if (l.kind === 'cam') {
      layer.kind = 'camera';
      layer.base = { x: W / 2, y: H / 2, zoom: (l.zoom ?? 100) / 100, rotation: 0 };
    } else {
      layer.base = { x: cx(box.x), y: cy(box.y), rotation: l.r, opacity: l.o / 100, scaleX: l.sc / 100, scaleY: l.sc / 100 };
      if (l.kind === 'text') {
        layer.kind = 'text';
        layer.text = { value: l.text ?? l.name, fontFamily: 'Inter', fontSize: 72, color: '#FFFFFF', align: 'center' };
      } else if (l.kind === 'char') {
        layer.kind = 'character';
        const imageId = `a-${l.id}`;
        e.assets[imageId] = placeholderImage(imageId, l.name);
        e.characters[l.id] = { id: l.id, name: l.name, kind: 'static', speakerColor: colours[l.id] ?? '#8B7CF6', imageAssetId: imageId };
        layer.characterId = l.id;
      } else {
        layer.kind = l.kind === 'bg' ? 'background' : 'object';
        const assetId = `a-${l.id}`;
        e.assets[assetId] = placeholderImage(assetId, l.name);
        layer.assetId = assetId;
      }
    }
    // Key tracks.
    const tracks = new Map<string, { id: string; t: number; value: number; ease: (typeof EASE)[string] }[]>();
    const push = (prop: string, k: MockKey, value: number, suffix = ''): void => {
      const list = tracks.get(prop) ?? [];
      list.push({ id: `${k.id}${suffix}`, t: secondsToTicks(k.t), value, ease: EASE[k.e] ?? 'linear' });
      tracks.set(prop, list);
    };
    for (const k of l.keys ?? []) {
      if (k.p === 'zoom') push('zoom', k, k.v / 100);
      else if (k.p === 'o') push('opacity', k, k.v / 100);
      else if (k.p === 'x') push('x', k, cx(k.v));
      else if (k.p === 'y') push('y', k, cy(k.v));
      else if (k.p === 'r') push('rotation', k, k.v);
      else if (k.p === 'sc') {
        push('scaleX', k, k.v / 100);
        push('scaleY', k, k.v / 100, '-y');
      } else report.dropped.keys++;
    }
    for (const [prop, keys] of tracks) {
      keys.sort((a, b) => a.t - b.t);
      layer.anim[prop] = { keys };
    }
    e.layers[l.id] = layer;
    if (layer.kind !== 'camera') visualOrder.push(l.id);
  }
  const camera = Object.values(e.layers).find((l) => l.kind === 'camera');
  doc.order.visualRoot = [...(camera ? [camera.id] : []), ...visualOrder];

  const trackKind = new Map(main['T0()'].map((t) => [t.id, t.kind]));
  for (const c of main['CL0()']) {
    const kind = trackKind.get(c.t) ?? '';
    if (DROPPED_LAYER_KINDS.has(kind) || kind === 'vo') {
      report.dropped.clips++;
      continue;
    }
    if (kind === 'music' || kind === 'sfx') {
      const assetId = `a-${c.id}`;
      e.assets[assetId] = placeholderAudio(assetId, c.n, c.d);
      e.audioClips[c.id] = {
        id: c.id,
        audioTrackId: c.ly,
        start: secondsToTicks(c.s),
        duration: secondsToTicks(c.d),
        source: { kind: 'asset', assetId },
        trimIn: 0,
        gainDb: 0,
        fadeIn: secondsToTicks(c.fadeIn ?? 0),
        fadeOut: secondsToTicks(c.fadeOut ?? 0),
      };
      continue;
    }
    e.clips[c.id] = { id: c.id, layerId: c.ly, start: secondsToTicks(c.s), duration: secondsToTicks(c.d), name: c.n };
  }
  return { document: doc, report };
}

export function loadKafkaSeed(): { document: ProjectDocument; report: SeedReport } {
  return convertKafkaSeed(JSON.parse(readFileSync(DESIGN_MAIN_JSON, 'utf8')) as MockMain);
}
