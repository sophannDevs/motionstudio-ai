// Stage G demo document: the TE-10 project file (document of record) plus the parts its schema lacks.
// The TE-10 FileSchema has no camera track, no pivot or parent, and no swap (mouth) track; they live in
// `demo-extensions.json`, validated here. That gap is a Phase 8 finding, not a design choice.
import { z } from "zod";
import type { Doc, Key } from "../../animation-engine/src/evaluate.ts";
import type { ProjectFile } from "../../project-persistence/src/format.ts";

export const TPS = 705_600_000, FPS = 30, TPF = TPS / FPS, FRAMES = 450, DURATION = FRAMES * TPF;
export const sec = (s: number) => Math.round(s * TPS);
export const MOUTHS = ["rest", "MBP", "E", "AI", "O", "U", "FV"] as const;
export type Mouth = (typeof MOUTHS)[number];
export const RHUBARB_TO_DESIGN: Record<string, Mouth> = { X: "rest", A: "MBP", B: "E", C: "E", D: "AI", E: "O", F: "U", G: "FV", H: "AI" }; // CHARACTER_ENGINE §5.2

const Ease = z.enum(["linear", "in", "out", "inOut", "hold"]);
const KeySchema = z.strictObject({ t: z.number().int().min(0), value: z.number().finite(), ease: Ease });
const Track = z.array(KeySchema).refine((ks) => ks.every((k, i) => i === 0 || ks[i - 1].t < k.t), "keys must be sorted");
export const ExtSchema = z.strictObject({
  format: z.literal("motionstudio.demo-extensions"), version: z.literal(1),
  camera: z.strictObject({ x: Track.optional(), y: Track.optional(), zoom: Track.optional() }),
  rig: z.record(z.string(), z.strictObject({ parentId: z.string().optional(), anchorX: z.number(), anchorY: z.number() })),
  // demo-only swap track: hold keys of a design mouth shape, by tick (CHARACTER_ENGINE §5.1 step 5)
  mouth: z.record(z.string(), z.array(z.strictObject({ t: z.number().int().min(0), shape: z.enum(MOUTHS) }))),
  audio: z.record(z.string(), z.strictObject({ gainDb: z.number(), pan: z.number().min(-1).max(1) })),
});
export type Ext = z.infer<typeof ExtSchema>;
export type DemoDoc = { file: ProjectFile; ext: Ext };

/** Adapter: document of record -> TE-01 evaluator Doc (image layers only, in layerOrder). */
export function toEvalDoc(d: DemoDoc): Doc {
  const p = d.file.project;
  return {
    layers: p.layerOrder.filter((id) => p.layers[id].kind === "image").map((id) => {
      const l = p.layers[id], r = d.ext.rig[id];
      return { id, parentId: r?.parentId, anchorX: r?.anchorX ?? 0, anchorY: r?.anchorY ?? 0, base: { ...l.props },
        keys: (d.file.animation[id] ?? {}) as Partial<Record<"x" | "y" | "rotation" | "scaleX" | "scaleY" | "opacity", Key[]>> };
    }),
    camera: d.ext.camera as Doc["camera"],
  };
}

/** Demo-only swap evaluation: the last mouth key at or before the tick (hold), else "rest". */
export function mouthAt(d: DemoDoc, layerId: string, tick: number): Mouth {
  const ks = d.ext.mouth[layerId]; if (!ks || !ks.length || tick < ks[0].t) return "rest";
  let lo = 0, hi = ks.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ks[mid].t <= tick) lo = mid; else hi = mid - 1; }
  return ks[lo].shape;
}

/** Audio tracks for the TE-11 mix graph, from the audio layers' clips (seconds, as mix.ts takes them). */
export function mixTracks(d: DemoDoc) {
  const p = d.file.project;
  return p.layerOrder.filter((id) => p.layers[id].kind === "audio").map((id) => ({
    id, gainDb: d.ext.audio[id]?.gainDb ?? 0, pan: d.ext.audio[id]?.pan ?? 0,
    clips: Object.values(p.clips).filter((c) => c.layerId === id).map((c) => ({ source: c.assetId!, start: c.startTick / TPS, trimIn: 0, duration: (c.endTick - c.startTick) / TPS, gainDb: 0 })),
  }));
}
