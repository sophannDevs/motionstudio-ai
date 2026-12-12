// Project file envelope: the TE-02 project plus keyframes and relative asset files.
import { z } from "zod";
import { ProjectSchema } from "../../shared-state/src/schema.ts";

export const CURRENT_VERSION = 1;
const RelPath = z.string().min(1).max(260).refine(
  (p) => !p.startsWith("/") && !/^[a-zA-Z]:/.test(p) && !p.includes("\\") && !p.split("/").includes(".."),
  "asset path must be relative to the project folder, without .. or backslashes");
const Key = z.strictObject({ t: z.number().int().min(0), value: z.number().finite(), ease: z.enum(["linear", "in", "out", "inOut", "hold"]) });
const Track = z.array(Key).refine((ks) => ks.every((k, i) => i === 0 || ks[i - 1].t < k.t), "keys must be sorted with unique times");

export const FileSchema = z.strictObject({
  format: z.literal("motionstudio.project"),
  schemaVersion: z.literal(CURRENT_VERSION),
  revision: z.number().int().min(0),
  project: ProjectSchema,
  animation: z.record(z.string(), z.partialRecord(z.enum(["x", "y", "rotation", "scaleX", "scaleY", "opacity"]), Track)),
  assetFiles: z.record(z.string(), z.strictObject({ path: RelPath, size: z.number().int().min(0), sha256: z.string().regex(/^[0-9a-f]{64}$/) })),
}).superRefine((f, ctx) => {
  for (const id of Object.keys(f.animation)) if (!f.project.layers[id]) ctx.addIssue({ code: "custom", message: `animation for missing layer ${id}` });
  for (const id of Object.keys(f.assetFiles)) if (!f.project.assets[id]) ctx.addIssue({ code: "custom", message: `file for unknown asset ${id}` });
});
export type ProjectFile = z.infer<typeof FileSchema>;

const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
/** JSON.parse that refuses prototype-polluting keys anywhere (PROJECT_SCHEMA §9). */
export function safeParse(text: string): unknown {
  return JSON.parse(text, (k, v) => { if (FORBIDDEN.has(k)) throw new Error(`forbidden key ${k}`); return v; });
}

/** Migration 0 -> 1: version 0 stored clip times as float seconds (`start`, `end`) and had no revision. */
export function migrate(raw: any): { doc: any; from: number } {
  const from = raw?.schemaVersion;
  if (from === 0) {
    const TPS = 705_600_000;
    const clips: Record<string, unknown> = {};
    for (const [id, c] of Object.entries<any>(raw.project.clips)) {
      const { start, end, ...rest } = c;
      clips[id] = { ...rest, startTick: Math.round(start * TPS), endTick: Math.round(end * TPS) };
    }
    return { doc: { ...raw, schemaVersion: 1, revision: 0, project: { ...raw.project, clips } }, from };
  }
  return { doc: raw, from };
}
