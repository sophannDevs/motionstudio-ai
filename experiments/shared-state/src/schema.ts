import { z } from "zod";

const Props = z.strictObject({
  x: z.number().finite(), y: z.number().finite(), rotation: z.number().finite(),
  scaleX: z.number().finite(), scaleY: z.number().finite(), opacity: z.number().min(0).max(1),
});
export const LayerSchema = z.strictObject({
  id: z.string().min(1), name: z.string().max(120), kind: z.enum(["image", "text", "audio"]),
  assetId: z.string().nullable(), visible: z.boolean(), locked: z.boolean(), props: Props,
});
export const ClipSchema = z.strictObject({
  id: z.string().min(1), layerId: z.string().min(1), assetId: z.string().nullable(),
  startTick: z.number().int().min(0), endTick: z.number().int().min(0),
}).refine((c) => c.endTick > c.startTick, "clip must end after it starts");
export const AssetSchema = z.strictObject({ id: z.string().min(1), name: z.string(), kind: z.enum(["image", "audio"]) });

export const ProjectSchema = z.strictObject({
  id: z.uuid(), name: z.string().min(1).max(120), schemaVersion: z.literal(1),
  fps: z.number().int().positive(), durationTicks: z.number().int().positive(),
  layers: z.record(z.string(), LayerSchema), layerOrder: z.array(z.string()),
  clips: z.record(z.string(), ClipSchema),
  assets: z.record(z.string(), AssetSchema),
}).superRefine((p, ctx) => {
  const bad = (m: string) => ctx.addIssue({ code: "custom", message: m });
  if (new Set(p.layerOrder).size !== p.layerOrder.length) bad("duplicate id in layerOrder");
  for (const id of p.layerOrder) if (!p.layers[id]) bad(`layerOrder refers to missing layer ${id}`);
  for (const id of Object.keys(p.layers)) if (!p.layerOrder.includes(id)) bad(`layer ${id} missing from layerOrder`);
  for (const [k, l] of Object.entries(p.layers)) {
    if (k !== l.id) bad(`layer key ${k} does not match its id`);
    if (l.assetId && !p.assets[l.assetId]) bad(`layer ${l.id} refers to missing asset`);
  }
  for (const c of Object.values(p.clips)) {
    if (!p.layers[c.layerId]) bad(`clip ${c.id} refers to missing layer`);
    if (c.assetId && !p.assets[c.assetId]) bad(`clip ${c.id} refers to missing asset`);
  }
});
export type Project = z.infer<typeof ProjectSchema>;
export type Layer = z.infer<typeof LayerSchema>;

// The same data as the design's arrays (MOCK_DATA_SPEC §4 style), used only for the DEC-014 comparison.
export type ProjectArrays = Omit<Project, "layers" | "clips" | "assets" | "layerOrder"> & {
  layers: Layer[]; clips: z.infer<typeof ClipSchema>[]; assets: z.infer<typeof AssetSchema>[];
};
