// The character package (CHAR-13, DEV-213; P14_SLICE1_PLAN): a folder `Name.mscharacter` with `character.json` and an
// `images` folder. It carries one character and its images, never a voice, an animation or a path. The file may come
// from anywhere, so everything in it is checked here or in main (main/project/characterPackage.ts) before it is used.
import { z } from 'zod';
import { utf8Bytes } from './app';
import { AssetSchema, CharacterSchema, IdSchema, NEW_PROJECT_DEFAULTS, newProjectDocument, type Asset, type CharacterRecord } from './project';
import { GrantSchema } from './projectIpc';
import { validateProject } from './projectRules';

export const CHARACTER_PACKAGE_FORMAT = 'motionstudio.character';
export const CHARACTER_PACKAGE_VERSION = 1;
export const CHARACTER_PACKAGE_SUFFIX = '.mscharacter';
export const CHARACTER_PACKAGE_FILE = 'character.json';
/** Limits for one package [A]. The pixel limit equals 256 images of 2048 × 2048, because small files can hold huge images. */
export const CHARACTER_PACKAGE_LIMITS = {
  maxJsonBytes: 1024 * 1024,
  maxImages: 1000,
  maxImageBytes: 512 * 1024 * 1024,
  /** One image, as for an ordinary import (IMAGE_LIMITS). */
  maxFileBytes: 256 * 1024 * 1024,
  maxPixels: 256 * 2048 * 2048,
} as const;

/** The only file names a package may use: a number and a known ending, so no name can lead anywhere else. */
export const PACKAGE_IMAGE_FILE = /^images\/([0-9]{3,4}\.(?:png|jpg|webp))$/;
const PackageImageSchema = z.strictObject({
  file: z.string().regex(PACKAGE_IMAGE_FILE),
  name: z.string().min(1).max(255),
  sizeBytes: z.number().int().min(1).max(CHARACTER_PACKAGE_LIMITS.maxFileBytes),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const Note = z.string().min(1).max(2000);
export const CharacterPackageSchema = z.strictObject({
  format: z.literal(CHARACTER_PACKAGE_FORMAT),
  version: z.literal(CHARACTER_PACKAGE_VERSION),
  appVersion: z.string().min(1).max(40),
  character: CharacterSchema.omit({ id: true }),
  /** By the ID the character uses for the image. */
  images: z.record(IdSchema, PackageImageSchema),
  /** Where the character comes from and who may use it, in the user's own words. */
  note: Note.optional(),
});
export type CharacterPackage = z.infer<typeof CharacterPackageSchema>;
export type PackagedCharacter = CharacterPackage['character'];

/** Every image a character shows, once each, in a fixed order. */
export function characterImageIds(c: PackagedCharacter): string[] {
  const ids = [c.imageAssetId, ...Object.values(c.rig?.parts ?? {}).map((p) => p.assetId), ...Object.values(c.rig?.swapSets ?? {}).flatMap((s) => s.variants.map((v) => v.assetId))];
  return [...new Set(ids.filter((id) => id !== undefined))];
}

export type PackageOutcome = { ok: true; package: CharacterPackage } | { ok: false; code: 'E_NEWER_VERSION' | 'E_CORRUPT'; message: string; problems: string[] };
const refuse = (message: string, problems: string[] = []): PackageOutcome => ({ ok: false, code: 'E_CORRUPT', message, problems: problems.slice(0, 5).map((p) => p.slice(0, 200)) });

/** The project's own rules for characters and rigs, asked of a project that holds only this one. */
function characterProblems(c: PackagedCharacter, images: readonly string[]): string[] {
  const now = '2000-01-01T00:00:00.000Z';
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's', camera: 'cam' }, name: 'Check', settings: NEW_PROJECT_DEFAULTS.settings, now, appVersion: '0' });
  doc.entities.characters['c'] = { ...c, id: 'c' };
  for (const id of images)
    doc.entities.assets[id] = { id, kind: 'image', name: 'x', storage: 'copied', path: 'assets/images/x.png', sizeBytes: 1, sha256: '0'.repeat(64), mime: 'image/png', image: { width: 1, height: 1, hasAlpha: true }, origin: { kind: 'import' }, importedAt: now };
  const r = validateProject(doc);
  return r.ok ? [] : r.problems.map((p) => p.message);
}

/** Reads the text of a `character.json`: size, JSON, forbidden keys, format, version, shape, then the character's rules. */
export function parseCharacterPackage(text: string): PackageOutcome {
  if (utf8Bytes(text) > CHARACTER_PACKAGE_LIMITS.maxJsonBytes) return refuse('The character’s description file is larger than 1 MB.');
  let forbidden = false;
  let raw: unknown;
  try {
    raw = JSON.parse(text, (key: string, value: unknown) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') forbidden = true;
      return value;
    });
  } catch {
    return refuse('The character’s description file is damaged.');
  }
  const head = (typeof raw === 'object' && raw !== null ? raw : {}) as { format?: unknown; version?: unknown };
  if (head.format !== CHARACTER_PACKAGE_FORMAT) return refuse('This folder is not a MotionStudio character.');
  if (forbidden) return refuse('The character’s description file has a field that is not allowed.');
  if (typeof head.version === 'number' && head.version > CHARACTER_PACKAGE_VERSION)
    return { ok: false, code: 'E_NEWER_VERSION', message: 'This character was made by a newer version of MotionStudio AI.', problems: [] };
  const images = (raw as { images?: unknown }).images;
  if (typeof images === 'object' && images !== null && Object.keys(images).length > CHARACTER_PACKAGE_LIMITS.maxImages)
    return refuse(`The character has more than ${CHARACTER_PACKAGE_LIMITS.maxImages} images.`);
  const parsed = CharacterPackageSchema.safeParse(raw);
  if (!parsed.success) {
    const { issues } = parsed.error;
    const problems = issues.map((i) => `${i.path.map(String).join('.') || '(file)'}: ${i.message}`);
    if (issues.some((i) => i.code === 'unrecognized_keys')) return refuse('The character’s description file has a field this app does not know.', problems);
    if (issues.some((i) => i.path[0] === 'images' && i.path[2] === 'sizeBytes' && i.code === 'too_big')) return refuse('An image of the character is larger than 256 MB.', problems);
    if (issues.some((i) => i.path[0] === 'images' && i.path[2] === 'file')) return refuse('The character names an image file outside its images folder.', problems);
    return refuse('The character’s description file has a problem.', problems);
  }
  const pkg = parsed.data;
  if (pkg.character.kind === 'voiceOnly') return refuse('A voice-only character has no images to share.');
  const listed = Object.keys(pkg.images);
  const used = characterImageIds(pkg.character);
  if (used.some((id) => !Object.hasOwn(pkg.images, id))) return refuse('The character uses an image that its package does not list.');
  if (listed.length !== used.length) return refuse('The package lists an image that the character does not use.');
  const entries = Object.values(pkg.images);
  if (new Set(entries.map((i) => i.file)).size !== entries.length) return refuse('The package lists one image file twice.');
  if (entries.reduce((n, i) => n + i.sizeBytes, 0) > CHARACTER_PACKAGE_LIMITS.maxImageBytes) return refuse('The character’s images are larger than 512 MB in all.');
  const problems = characterProblems(pkg.character, listed);
  if (problems.length > 0) return refuse('The character’s parts do not fit together.', problems);
  return { ok: true, package: pkg };
}

/** The same character with a new ID for everything in it. `images` maps each old image ID to its new one. */
export function withNewIds(c: PackagedCharacter, images: ReadonlyMap<string, string>, newId: (kind: 'char' | 'part' | 'set' | 'var') => string): CharacterRecord {
  const image = (id: string) => images.get(id)!;
  const next: CharacterRecord = { ...c, id: newId('char') };
  if (c.imageAssetId !== undefined) next.imageAssetId = image(c.imageAssetId);
  if (!c.rig) return next;
  const parts = new Map(Object.keys(c.rig.parts).map((id) => [id, newId('part')]));
  const sets = new Map(Object.keys(c.rig.swapSets).map((id) => [id, newId('set')]));
  next.rig = {
    drawOrder: c.rig.drawOrder.map((id) => parts.get(id)!),
    parts: Object.fromEntries(
      Object.values(c.rig.parts).map((p) => [
        parts.get(p.id)!,
        {
          ...p,
          id: parts.get(p.id)!,
          ...(p.parentId !== undefined ? { parentId: parts.get(p.parentId)! } : {}),
          ...(p.assetId !== undefined ? { assetId: image(p.assetId) } : {}),
          ...(p.swapSetId !== undefined ? { swapSetId: sets.get(p.swapSetId)! } : {}),
        },
      ]),
    ),
    swapSets: Object.fromEntries(
      Object.values(c.rig.swapSets).map((s) => {
        // By position: two variants with one ID in a damaged set still become two.
        const ids = s.variants.map(() => newId('var'));
        const first = s.variants.findIndex((v) => v.id === s.defaultVariantId);
        return [sets.get(s.id)!, { ...s, id: sets.get(s.id)!, defaultVariantId: ids[first]!, variants: s.variants.map((v, i) => ({ ...v, id: ids[i]!, assetId: image(v.assetId) })) }];
      }),
    ),
  };
  return next;
}

/** A folder name for a character's package. Unlike a project's, a character's name may hold any character. */
export function characterPackageFolderName(name: string): string {
  const edges = (s: string) => s.replace(/^[\s.]+|[\s.]+$/g, '');
  const clean = edges(name.normalize('NFC').replace(/[<>:"/\\|?*\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu, '-'));
  // File names are limited to 255 bytes on some disks, and one Khmer letter takes three.
  let short = '';
  for (const ch of clean) {
    if (utf8Bytes(short + ch) > 200) break;
    short += ch;
  }
  short = edges(short) || 'Character';
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i.test(short)) short = `Character ${short}`;
  return `${short}${CHARACTER_PACKAGE_SUFFIX}`;
}

// ---- IPC-27 and IPC-28 ----
export const CharacterExportRequestSchema = z.strictObject({
  projectId: IdSchema,
  folder: GrantSchema,
  /** The character as the window shows it now; main finds the image files itself, from its own records. */
  character: CharacterSchema,
  /** The checksum of each image as the window has it, so that a picture main still holds after an Undo is not saved. */
  images: z.record(IdSchema, z.string().regex(/^[0-9a-f]{64}$/)),
  note: Note.optional(),
});
export const CharacterExportResponseSchema = z.strictObject({ folderName: z.string().max(255), images: z.number().int().min(0) });
export const CharacterImportRequestSchema = z.strictObject({ projectId: IdSchema, folder: GrantSchema });
export const CharacterImportResponseSchema = z.strictObject({
  character: CharacterSchema,
  assets: z.array(AssetSchema).max(CHARACTER_PACKAGE_LIMITS.maxImages),
  /** Shown to the user: the project format has no place for it. */
  note: Note.optional(),
});
export type ImportedCharacter = { character: CharacterRecord; assets: Asset[]; note?: string | undefined };
export const CHARACTER_EXPORT_MAX_BYTES = CHARACTER_PACKAGE_LIMITS.maxJsonBytes + 64 * 1024;
