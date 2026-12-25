// Contracts for the template library's channels (IPC-62 to IPC-64; PROJ-07, PROJ-08; DEV-231). A template is named by a
// reference, never by a path.
import { z } from 'zod';
import { FPS_VALUES, IdSchema, PROJECT_MAX_BYTES, type ProjectDocument } from './project';
import { TEMPLATE_LIMITS, TemplateSchema, type Template } from './template';

/** At most this many templates are listed [A]. */
export const MAX_LISTED_TEMPLATES = 500;

/** The folder's name in the library, which is the template's ID; a folder with any other name gets a code instead. */
export const TemplateRefSchema = IdSchema;
export const TemplateRefRequestSchema = z.strictObject({ ref: TemplateRefSchema });

const T = TemplateSchema.shape;
/** What the gallery shows of a template. All of it is read from the template when it is listed. */
const TemplateDetailsSchema = z.strictObject({
  state: z.literal('ok'),
  ref: TemplateRefSchema,
  name: T.name,
  description: T.description,
  category: T.category,
  note: T.note,
  kind: T.kind,
  createdAt: T.createdAt,
  /** In ticks. */
  duration: z.number().int().min(0),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.literal(FPS_VALUES),
  scenes: z.number().int().min(1),
  /** How many texts it asks for. */
  texts: z.number().int().min(0),
  characters: z.array(z.string().max(120)).max(TEMPLATE_LIMITS.maxItems),
  files: z.number().int().min(0),
  bytes: z.number().int().min(0),
});
export type TemplateDetails = z.infer<typeof TemplateDetailsSchema>;
/** A template that cannot be used keeps its card, with the reason (PROJ-08 criterion 5). */
const UnusableTemplateSchema = z.strictObject({
  state: z.enum(['damaged', 'newer']),
  ref: TemplateRefSchema,
  /** The template's name if it could still be read, or its folder's. */
  name: z.string().min(1).max(255),
  reason: z.string().max(500),
});
export const TemplateItemSchema = z.discriminatedUnion('state', [TemplateDetailsSchema, UnusableTemplateSchema]);
export type TemplateItem = z.infer<typeof TemplateItemSchema>;

export const TemplateListSchema = z.strictObject({
  /** Whether a library folder is set and can be found. */
  folder: z.enum(['ok', 'notSet', 'notFound']),
  items: z.array(TemplateItemSchema).max(MAX_LISTED_TEMPLATES),
  /** There are more templates in the folder than are listed. */
  more: z.boolean(),
});
export type TemplateList = z.infer<typeof TemplateListSchema>;

/** The card's picture travels as base64 text, as made images do (IPC-26). */
const THUMB_MAX_TEXT = Math.ceil(TEMPLATE_LIMITS.maxThumbBytes / 3) * 4;
export const TemplateSaveRequestSchema = z.strictObject({
  projectId: IdSchema,
  draft: TemplateSchema.pick({ kind: true, name: true, description: true, category: true, note: true, content: true, slots: true }),
  /** Left out when it could not be drawn: the template is then saved without a picture. */
  thumb: z.string().min(1).max(THUMB_MAX_TEXT).optional(),
});
export const TemplateSaveResponseSchema = z.strictObject({ ref: TemplateRefSchema });
export const TEMPLATE_SAVE_MAX_BYTES = PROJECT_MAX_BYTES + THUMB_MAX_TEXT + 64 * 1024;

export function templateDetails(ref: string, t: Template): TemplateDetails {
  const { settings, entities: e, order }: ProjectDocument = t.content;
  const assets = Object.values(e.assets);
  return {
    state: 'ok',
    ref,
    name: t.name,
    description: t.description,
    category: t.category,
    note: t.note,
    kind: t.kind,
    createdAt: t.createdAt,
    duration: order.scenes.reduce((n, id) => n + e.scenes[id]!.duration, 0),
    width: settings.width,
    height: settings.height,
    fps: settings.fps,
    scenes: order.scenes.length,
    texts: t.slots.length,
    characters: Object.values(e.characters).map((c) => c.name),
    files: assets.length,
    bytes: assets.reduce((n, a) => n + a.sizeBytes, 0),
  };
}

/** The address of a template's card picture (IPC_SPEC §11). `templates` is too short to be a project's session. */
export const TEMPLATE_MEDIA_HOST = 'templates';
export const templateThumbUrl = (ref: string): string => `ms-media://${TEMPLATE_MEDIA_HOST}/thumb/${encodeURIComponent(ref)}`;
