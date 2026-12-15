// The fixture pack for the M8 scenario test (DEV-002, DEV-160): `app/e2e/fixtures/pack/pack.json` read into types, and
// the paths of its files. Copied forward from the helpers of text.e2e and characters.e2e; no existing test uses this.
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const PACK_DIR = path.resolve(__dirname, '../fixtures/pack');

export interface PackPart {
  id: string;
  name: string;
  size: { width: number; height: number };
  parentId?: string;
  file?: string;
  swapSetId?: string;
  pivot: { x: number; y: number };
  rest: { x: number; y: number; rotation: number; scaleX: number; scaleY: number };
  rotationLimits?: { min: number; max: number };
}
export interface PackVariant {
  id: string;
  name: string;
  file: string;
  expression?: string;
  mouthShape?: string;
}
export interface PackSwapSet {
  id: string;
  slot: string;
  name: string;
  defaultVariantId: string;
  variants: PackVariant[];
}
export interface PackCharacter {
  id: string;
  name: string;
  cue: number;
  colours: Record<string, string>;
  rig: { parts: PackPart[]; drawOrder: string[]; swapSets: PackSwapSet[] };
}
export interface PackAudio {
  file: string;
  speaker: string;
  cue: number;
  text: string;
  sampleRate: number;
  channels: number;
  seconds: number;
  toneHz: number;
  /** Start of each burst, in seconds from the start of the file. */
  onsets: number[];
  burstSeconds: number;
}
export interface Pack {
  format: string;
  version: number;
  background: { file: string; width: number; height: number };
  characters: PackCharacter[];
  audio: PackAudio[];
  unsupported: { file: string; reason: string };
  text: { km: string; ko: string; files: { km: string; ko: string } };
  files: string[];
}

/** Reads pack.json and checks the parts of it the scenario relies on, so a changed pack fails here, early and named. */
export function loadPack(): Pack {
  const p = JSON.parse(readFileSync(path.join(PACK_DIR, 'pack.json'), 'utf8')) as Pack;
  if (p.format !== 'motionstudio.fixturePack' || p.version !== 1) throw new Error(`unexpected pack format ${p.format} v${p.version}`);
  return p;
}

export const packFile = (name: string) => path.join(PACK_DIR, name);

/** Every image and sound file the pack asks the app to import, in a fixed order; the unsupported GIF is separate. */
export function importableFiles(p: Pack = loadPack()): string[] {
  return p.files.filter((f) => /\.(png|wav)$/.test(f)).map(packFile);
}

/** The files a character's rig names: its part images and its swap variants. */
export function characterFiles(c: PackCharacter): string[] {
  return [
    ...c.rig.parts.flatMap((x) => (x.file ? [x.file] : [])),
    ...c.rig.swapSets.flatMap((s) => s.variants.map((v) => v.file)),
  ];
}
