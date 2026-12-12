// TE-04: the command plan of AI_ENGINE §6.2 as a strict zod schema, and the arrival checks of §6.3.
import { z } from "zod";
import { PROJECT, TPF, resolveScope, type Project, type Request } from "./fixture.ts";

const ID = z.string().min(1).max(64);
const Time = z.number().int();
// The schema of AI_ENGINE §6.2 writes bezier as a 4-tuple. z.toJSONSchema() turns a tuple into `items: false`, which
// Ollama 0.40.21 refuses (HTTP 400, TE-04 finding). The run therefore uses an array of exactly 4 numbers; the tuple form
// is kept so the test can show the refusal.
const easeOf = (bezier: z.ZodType) => z.union([z.enum(["linear", "in", "out", "inOut", "hold"]), z.strictObject({ bezier })]);
const Ease = easeOf(z.array(z.number()).length(4));
const TupleEase = easeOf(z.tuple([z.number(), z.number(), z.number(), z.number()]));
const PropName = z.enum(["x", "y", "scaleX", "scaleY", "rotation", "opacity", "anchorX", "anchorY", "zoom"]);
const PropPath = z.union([PropName, z.string().regex(/^swap\.[A-Za-z0-9_-]+$/)]);

const makeStep = (ease: z.ZodType) => z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("addKeys"), layerId: ID, prop: PropPath, keys: z.array(z.strictObject({ t: Time, value: z.union([z.number(), z.string()]), ease })).min(1).max(100) }),
  z.strictObject({ kind: z.literal("setProps"), layerId: ID, patch: z.partialRecord(PropName, z.number()) }),
  z.strictObject({ kind: z.literal("setSwap"), layerId: ID, swapSetId: ID, variantId: ID, t: Time }),
  z.strictObject({ kind: z.literal("patchClips"), clipIds: z.array(ID).min(1), patch: z.strictObject({ start: Time.optional(), duration: Time.optional(), assetId: ID.optional() }) }),
  z.strictObject({ kind: z.literal("addAsset"), assetId: ID, layerKind: z.enum(["object", "background"]), at: Time, duration: Time }),
  z.strictObject({ kind: z.literal("missingAsset"), word: z.string().min(1).max(40) }),
  z.strictObject({ kind: z.literal("unsupported"), reason: z.string().min(1).max(200) }),
]);
const makePlan = (ease: z.ZodType) => z.strictObject({
  planVersion: z.literal(1),
  title: z.string().min(1).max(80),
  summary: z.string().max(400),
  steps: z.array(makeStep(ease)).min(1).max(50),
});
export const CommandPlan = makePlan(Ease);
export type Plan = z.infer<typeof CommandPlan>;
export const planJsonSchema = () => z.toJSONSchema(CommandPlan);
export const tuplePlanJsonSchema = () => z.toJSONSchema(makePlan(TupleEase));

const RANGES: Record<string, [number, number]> = { scaleX: [0.01, 10], scaleY: [0.01, 10], opacity: [0, 1], anchorX: [0, 1], anchorY: [0, 1], zoom: [0.1, 10] };
const CAMERA_PROPS = new Set(["zoom", "x", "y", "rotation"]), LAYER_PROPS = new Set(["x", "y", "scaleX", "scaleY", "rotation", "opacity", "anchorX", "anchorY"]);

export type Verdict = { valid: boolean; reasons: string[]; warnings: string[]; applicableSteps: number; plan?: Plan };

/**
 * Validates a model reply. unit "frames" converts every time from frames to ticks first (the recorded variant);
 * a fractional frame is reported, never rounded.
 */
export function validate(raw: string, req: Request, unit: "ticks" | "frames" = "ticks", p: Project = PROJECT): Verdict {
  const reasons: string[] = [], warnings: string[] = [];
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return { valid: false, reasons: ["reply is not JSON"], warnings, applicableSteps: 0 }; }
  const parsed = CommandPlan.safeParse(json);
  if (!parsed.success) return { valid: false, reasons: parsed.error.issues.map((i) => `schema: ${i.path.join(".")} ${i.message}`), warnings, applicableSteps: 0 };
  const plan = parsed.data, sc = resolveScope(p, req);
  if ("refused" in sc) return { valid: false, reasons: [sc.refused], warnings, applicableSteps: 0, plan };
  const [w0, w1] = sc.window;
  const toTick = (t: number, where: string): number | null => {
    if (unit === "frames") return t * TPF;
    if (t % TPF !== 0) { reasons.push(`${where}: time ${t} is not on the frame grid`); return null; }
    return t;
  };
  const timeOk = (t: number, where: string) => {
    const k = toTick(t, where);
    if (k !== null && (k < w0 || k > w1)) reasons.push(`${where}: time outside the window`);
  };
  const layerOf = (id: string, where: string) => {
    const l = p.layers.find((x) => x.id === id);
    if (!l) { reasons.push(`${where}: unknown layer ${id}`); return null; }
    if (!sc.layers.includes(id)) { warnings.push(`${where}: layer ${id} outside the scope, dropped`); return null; }
    if (l.locked) warnings.push(`${where}: layer ${id} is locked`);
    return l;
  };
  const valueOk = (prop: string, v: number, where: string, camera: boolean) => {
    const r = camera && prop === "rotation" ? [-15, 15] : RANGES[prop];
    if (r && (v < r[0]! || v > r[1]!)) reasons.push(`${where}: ${prop} ${v} outside ${r[0]}–${r[1]}`);
  };
  let applicable = 0;
  plan.steps.forEach((s, i) => {
    const at = `step ${i} (${s.kind})`;
    if (s.kind === "missingAsset" || s.kind === "unsupported") return;
    if (s.kind === "addKeys" || s.kind === "setProps" || s.kind === "setSwap") {
      const l = layerOf(s.layerId, at); if (!l) return;
      const cam = l.kind === "camera";
      if (s.kind === "addKeys") {
        if (s.prop.startsWith("swap.")) {
          const ss = l.swapSets?.find((x) => `swap.${x.id}` === s.prop);
          if (!ss) reasons.push(`${at}: ${l.id} has no ${s.prop}`);
          for (const k of s.keys) {
            if (k.ease !== "hold") reasons.push(`${at}: swap keys must use hold`);
            if (ss && !ss.variants.some((v) => v.id === k.value)) reasons.push(`${at}: unknown variant ${String(k.value)}`);
            timeOk(k.t, at);
          }
        } else {
          if (!(cam ? CAMERA_PROPS : LAYER_PROPS).has(s.prop)) reasons.push(`${at}: ${l.kind} has no property ${s.prop}`);
          for (const k of s.keys) {
            if (typeof k.value !== "number") reasons.push(`${at}: value must be a number`); else valueOk(s.prop, k.value, at, cam);
            timeOk(k.t, at);
          }
          if (new Set(s.keys.map((k) => k.t)).size !== s.keys.length) reasons.push(`${at}: two keys at the same time`);
        }
      } else if (s.kind === "setProps") {
        for (const [prop, v] of Object.entries(s.patch)) {
          if (!(cam ? CAMERA_PROPS : LAYER_PROPS).has(prop)) reasons.push(`${at}: ${l.kind} has no property ${prop}`);
          valueOk(prop, v as number, at, cam);
        }
      } else {
        const ss = l.swapSets?.find((x) => x.id === s.swapSetId);
        if (!ss) reasons.push(`${at}: unknown swap set ${s.swapSetId}`);
        else if (!ss.variants.some((v) => v.id === s.variantId)) reasons.push(`${at}: unknown variant ${s.variantId}`);
        timeOk(s.t, at);
      }
      applicable++;
      return;
    }
    if (s.kind === "patchClips") {
      const clips = s.clipIds.map((id) => p.clips.find((c) => c.id === id));
      if (clips.some((c) => !c)) { reasons.push(`${at}: unknown clip`); return; }
      for (const c of clips) {
        if (!layerOf(c!.layerId, at)) return;
        const start = s.patch.start === undefined ? c!.start : toTick(s.patch.start, at);
        const dur = s.patch.duration === undefined ? c!.duration : toTick(s.patch.duration, at);
        if (start === null || dur === null) return;
        if (dur < TPF) reasons.push(`${at}: clip shorter than one frame`);
        if (start < 0) reasons.push(`${at}: clip before 0`);
        if (p.clips.some((o) => o.layerId === c!.layerId && !s.clipIds.includes(o.id) && start < o.start + o.duration && o.start < start + dur)) reasons.push(`${at}: clip would overlap`);
      }
      if (s.patch.assetId && !p.assets.some((a) => a.id === s.patch.assetId)) reasons.push(`${at}: unknown asset ${s.patch.assetId}`);
      applicable++;
      return;
    }
    const a = p.assets.find((x) => x.id === s.assetId);
    if (!a) reasons.push(`${at}: unknown asset ${s.assetId}`);
    else if (a.kind !== s.layerKind) reasons.push(`${at}: asset ${a.id} is a ${a.kind}, not a ${s.layerKind}`);
    timeOk(s.at, at);
    const d = toTick(s.duration, at);
    if (d !== null && d < TPF) reasons.push(`${at}: duration under one frame`);
    applicable++;
  });
  return { valid: reasons.length === 0, reasons, warnings, applicableSteps: applicable, plan };
}
