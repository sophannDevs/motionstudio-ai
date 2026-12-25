// The template format (PROJ-06 to PROJ-08, DEV-230; P16_SLICE1_PLAN; DEC-058, PROPOSED). A template is a small project
// document with a short description, so the project's own rules, evaluator and renderer work on it unchanged. It is a
// folder with `template.json`, `thumb.png` and a `media` folder. Main reads the folder (main/project/templateFolder.ts).
// One checker, `parseTemplate`, serves every use: saving, listing, importing and starting a project.
import { z } from 'zod';
import { utf8Bytes } from './app';
import { characterImageIds } from './characterPackage';
import { WINDOWS_DEVICE, issueLines, newerPackage, packageFolderName, readPackageText, refusePackage as refuse, type PackageRefused } from './package';
import { IdSchema, PROJECT_FORMAT, PROJECT_MAX_BYTES, ProjectDocumentSchema, SCHEMA_VERSION, type Asset, type ProjectDocument } from './project';
import { semanticProblems, serializeProject } from './projectRules';

export const TEMPLATE_FORMAT = 'motionstudio.template';
export const TEMPLATE_VERSION = 1;
export const TEMPLATE_SUFFIX = '.mstemplate';
export const TEMPLATE_FILE = 'template.json';
export const TEMPLATE_THUMB = 'thumb.png';
/** Limits for one template [A]. The pixel limit equals a character package's. */
export const TEMPLATE_LIMITS = {
  maxJsonBytes: PROJECT_MAX_BYTES,
  maxFiles: 1000,
  maxMediaBytes: 512 * 1024 * 1024,
  maxFileBytes: 256 * 1024 * 1024,
  maxPixels: 256 * 2048 * 2048,
  maxTexts: 100,
  /** Of any one thing: layers, clips, scenes and so on. The project rules compare lists, which is slow on huge ones. */
  maxItems: 5000,
  /** Of all values in the file. A project at its own size limit, full of keys, has up to 297,000 (measured); a hostile file could have 5 million. */
  maxValues: 350_000,
  maxThumbBytes: 4 * 1024 * 1024,
  maxThumbSide: 1024,
} as const;

/** The design's ten categories (Library.dc.html, TCATS). Files hold these short names, so a label can change. */
export const TEMPLATE_CATEGORIES = ['educational', 'stories', 'tutorials', 'introductions', 'products', 'social', 'marketing', 'conversations', 'infographics', 'languages'] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];
export const TEMPLATE_CATEGORY_LABELS: Readonly<Record<TemplateCategory, string>> = {
  educational: 'Educational videos',
  stories: 'Animated stories',
  tutorials: 'Software tutorials',
  introductions: 'YouTube introductions',
  products: 'Product demonstrations',
  social: 'Social media videos',
  marketing: 'Marketing videos',
  conversations: 'Character conversations',
  infographics: 'Animated infographics',
  languages: 'Language learning videos',
};

/** What stands where a project has its own ID and name: a template never carries the source project's. */
export const TEMPLATE_PROJECT = { id: 'template', name: 'Template' } as const;

/** The file ending of each kind of media a project may hold. */
const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/flac': 'flac',
};
/** The only file names a template may use: a number and a known ending, so no name can lead anywhere else. */
export const TEMPLATE_MEDIA_FILE = /^media\/([0-9]{3,4}\.(?:png|jpg|webp|wav|mp3|ogg|flac))$/;

/** The ID also names the template's folder in the library, so it is lower case and no Windows device name. */
const FolderIdSchema = IdSchema.refine((s) => s === s.toLowerCase() && !WINDOWS_DEVICE.test(s), 'not a valid folder name');
const Text = (max: number) => z.string().trim().min(1).max(max);
const SlotSchema = z.strictObject({
  id: IdSchema,
  /** The text layers that one answer fills, such as a title shown in two scenes. They all have the same words, which are the starting text. */
  layerIds: z.array(IdSchema).min(1).max(TEMPLATE_LIMITS.maxItems),
  label: Text(60),
});
export type TemplateSlot = z.infer<typeof SlotSchema>;

export const TemplateSchema = z.strictObject({
  format: z.literal(TEMPLATE_FORMAT),
  version: z.literal(TEMPLATE_VERSION),
  appVersion: z.string().min(1).max(40),
  id: FolderIdSchema,
  /** A saved version never changes; a change is a new version. */
  templateVersion: z.number().int().min(1).max(9999),
  kind: z.enum(['project', 'scene']),
  name: Text(120),
  description: Text(2000).optional(),
  category: z.enum(TEMPLATE_CATEGORIES),
  createdAt: z.iso.datetime(),
  /** Where the artwork comes from and who may use it, in the user's own words. */
  note: Text(2000).optional(),
  content: ProjectDocumentSchema,
  slots: z.array(SlotSchema).max(TEMPLATE_LIMITS.maxTexts),
  /** Each asset's file in the template. Its size, checksum and type are in the content, once. */
  media: z.record(IdSchema, z.string().regex(TEMPLATE_MEDIA_FILE)),
});
export type Template = z.infer<typeof TemplateSchema>;
export type TemplateOutcome = { ok: true; template: Template } | PackageRefused;

/** Every asset the document shows or plays, once each. It may name one that is not there. */
export function usedAssetIds(doc: ProjectDocument): Set<string> {
  const e = doc.entities;
  const used = new Set<string>();
  for (const l of Object.values(e.layers)) if (l.assetId !== undefined) used.add(l.assetId);
  for (const c of Object.values(e.clips)) if (c.assetId !== undefined) used.add(c.assetId);
  for (const c of Object.values(e.characters)) for (const id of characterImageIds(c)) used.add(id);
  for (const c of Object.values(e.audioClips)) used.add(c.source.assetId);
  return used;
}

/** Where an asset lies in a project made from the template. */
export const templateAssetPath = (a: Pick<Asset, 'id' | 'kind' | 'mime'>): string => `assets/${a.kind === 'image' ? 'images' : 'audio'}/${a.id}.${EXTENSIONS[a.mime] ?? ''}`;

/** The file of the n-th asset in the template folder, counted from 1. */
export const templateMediaFile = (a: Pick<Asset, 'mime'>, n: number): string => `media/${String(n).padStart(3, '0')}.${EXTENSIONS[a.mime] ?? ''}`;

/** What must never be in a template (DEC-058): anything of a voice, hidden layers, and details of the source project. */
function leftoverProblem({ content: doc, createdAt }: Template): string | null {
  const e = doc.entities;
  const some = (m: object) => Object.keys(m).length > 0;
  const assets = Object.values(e.assets);
  if (some(e.voices) || some(e.lines) || some(e.takes) || Object.values(e.audioTracks).some((t) => t.kind === 'voiceover') || assets.some((a) => a.kind === 'audio' && a.origin.kind !== 'import'))
    return 'The template holds a voice, a script line or a voice recording. Templates must not.';
  if (Object.values(e.layers).some((l) => !l.visible)) return 'The template has a hidden layer.';
  if (assets.some((a) => a.storage !== 'copied')) return 'The template names a file outside it.';
  const own = doc.project.id !== TEMPLATE_PROJECT.id || doc.project.name !== TEMPLATE_PROJECT.name || doc.project.description !== undefined;
  // Every date in the content is the template's own, so none tells when the source was made.
  const dated = doc.project.createdAt !== createdAt || doc.project.modifiedAt !== createdAt || assets.some((a) => a.importedAt !== createdAt);
  if (own || dated || doc.range || some(e.exportPresets) || Object.values(e.scenes).some((s) => s.description !== undefined) || assets.some((a) => a.origin.kind !== 'import' || a.placeholder))
    return 'The template has details of its project that do not belong in it.';
  return null;
}

/** Whether the listed files are exactly the files the content uses, each with the right ending, place and size. */
function mediaProblem({ content: doc, media }: Template): string | null {
  const assets = Object.values(doc.entities.assets);
  const used = usedAssetIds(doc);
  const shown = new Set(Object.values(doc.entities.layers).flatMap((l) => l.characterId ?? []));
  if (assets.some((a) => !used.has(a.id)) || Object.keys(doc.entities.characters).some((id) => !shown.has(id))) return 'The template has something in it that it does not use.';
  // The project's rules let a cut-out character name a picture that is gone.
  if ([...used].some((id) => !Object.hasOwn(doc.entities.assets, id) || !Object.hasOwn(media, id))) return 'The template uses a file that it does not list.';
  if (Object.keys(media).length !== assets.length) return 'The template lists a file that it does not use.';
  if (new Set(Object.values(media)).size !== assets.length) return 'The template lists one file twice.';
  // Lower case, because "A.png" and "a.png" are one file on Windows and on most Macs.
  if (new Set(assets.map((a) => a.path.toLowerCase())).size !== assets.length) return 'The template puts two files in one place.';
  for (const a of assets) {
    const ext = EXTENSIONS[a.mime];
    if (ext === undefined || !a.mime.startsWith(`${a.kind}/`) || !media[a.id]!.endsWith(`.${ext}`) || a.path !== templateAssetPath(a)) return 'A file of the template is not the type it says.';
    if (a.sizeBytes > TEMPLATE_LIMITS.maxFileBytes) return 'A file of the template is larger than 256 MB.';
  }
  if (assets.reduce((n, a) => n + a.sizeBytes, 0) > TEMPLATE_LIMITS.maxMediaBytes) return 'The template’s files are larger than 512 MB in all.';
  // The reader refuses an image of another size than this, so the numbers can be trusted here.
  if (assets.reduce((n, a) => n + (a.image ? a.image.width * a.image.height : 0), 0) > TEMPLATE_LIMITS.maxPixels) return 'The template’s images have too many pixels in all.';
  return null;
}

function slotProblem({ content: doc, slots }: Template): string | null {
  const layerIds = slots.flatMap((s) => s.layerIds);
  if (new Set(slots.map((s) => s.id)).size !== slots.length || new Set(layerIds).size !== layerIds.length) return 'The template asks for one text twice.';
  // IdSchema refuses the names every object has, such as `toString`, so a plain lookup is safe.
  const { layers } = doc.entities;
  if (layerIds.some((id) => layers[id]?.kind !== 'text')) return 'The template asks for a text that is not in it.';
  // Else the form would show the words of one layer only, and leaving them as they are would not be what it says.
  if (slots.some((s) => s.layerIds.some((id) => layers[id]!.text?.value !== layers[s.layerIds[0]!]!.text?.value))) return 'The template uses one answer for texts with different words.';
  return null;
}

const PROBLEM = 'The template’s description file has a problem.';
/** `readPackageText` says the same of a file with too many values. */
export const TEMPLATE_TOO_LARGE = 'The template is too large for this app.';
const sizeOf = (v: unknown): number => (Array.isArray(v) ? v.length : typeof v === 'object' && v !== null ? Object.keys(v).length : 0);
const fieldsOf = (v: unknown): unknown[] => (typeof v === 'object' && v !== null ? Object.values(v) : []);

/** Counts what the rules below go through, before any of them runs. */
function tooMany(raw: { media?: unknown; slots?: unknown; content?: unknown }): string | null {
  if (sizeOf(raw.media) > TEMPLATE_LIMITS.maxFiles) return `The template has more than ${TEMPLATE_LIMITS.maxFiles} files.`;
  if (sizeOf(raw.slots) > TEMPLATE_LIMITS.maxTexts) return `The template asks for more than ${TEMPLATE_LIMITS.maxTexts} texts.`;
  const content = (typeof raw.content === 'object' && raw.content !== null ? raw.content : {}) as { entities?: unknown; order?: unknown };
  if ([...fieldsOf(content.entities), ...fieldsOf(content.order)].some((v) => sizeOf(v) > TEMPLATE_LIMITS.maxItems)) return TEMPLATE_TOO_LARGE;
  return null;
}

/** zod adds up every issue of a list in one call, which fails on a very long list of bad entries: no result then. */
function shapeOf(raw: unknown): ReturnType<typeof TemplateSchema.safeParse> | null {
  try {
    return TemplateSchema.safeParse(raw);
  } catch {
    return null;
  }
}

/** Reads the text of a `template.json`: size, JSON, forbidden keys, format, versions, counts, shape, then every rule. */
export function parseTemplate(text: string): TemplateOutcome {
  const { maxJsonBytes: maxBytes, maxValues } = TEMPLATE_LIMITS;
  const head = readPackageText(text, { kind: 'template', format: TEMPLATE_FORMAT, version: TEMPLATE_VERSION, maxBytes, maxValues });
  if (!head.ok) return head;
  const raw = head.raw as { media?: unknown; slots?: unknown; content?: unknown };
  // The content is a project document. When the project format gets a version 2, its migration also runs here.
  const inner = (typeof raw.content === 'object' && raw.content !== null ? raw.content : {}) as { format?: unknown; schemaVersion?: unknown };
  if (inner.format === PROJECT_FORMAT && typeof inner.schemaVersion === 'number' && inner.schemaVersion > SCHEMA_VERSION) return newerPackage('template');
  const many = tooMany(raw);
  if (many) return refuse(many);
  const parsed = shapeOf(raw);
  if (!parsed) return refuse(PROBLEM);
  if (!parsed.success) {
    const { issues } = parsed.error;
    const problems = issueLines(issues);
    if (issues.some((i) => i.code === 'unrecognized_keys')) return refuse('The template’s description file has a field this app does not know.', problems);
    if (issues.some((i) => i.path[0] === 'media')) return refuse('The template names a file outside its media folder.', problems);
    return refuse(PROBLEM, problems);
  }
  const template = parsed.data;
  const leftover = leftoverProblem(template);
  if (leftover) return refuse(leftover);
  const problems = semanticProblems(template.content);
  if (problems.length > 0) return refuse('The template’s content does not fit together.', problems.map((p) => `${p.path}: ${p.message}`));
  if (template.kind === 'scene' && template.content.order.scenes.length !== 1) return refuse('A template of one scene must hold exactly one.');
  // A project is measured in its written form, which is larger than this file: what passes here must also save.
  if (utf8Bytes(serializeProject(template.content)) > PROJECT_MAX_BYTES) return refuse(TEMPLATE_TOO_LARGE);
  const problem = mediaProblem(template) ?? slotProblem(template);
  return problem ? refuse(problem) : { ok: true, template };
}

/** A folder name for a shared template. */
export const templateFolderName = (name: string): string => packageFolderName(name, TEMPLATE_SUFFIX, 'Template');
