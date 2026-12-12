// TE-04 local LLM plans. Needs Ollama on 127.0.0.1:11434 with qwen3.5:4b-q4_K_M. Thresholds: THRESHOLDS.md.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { planJsonSchema, tuplePlanJsonSchema, validate } from "../src/plan.ts";
import { DEFAULT_REQ, PROMPTS, SYSTEM_PROMPT_VERSION, systemPrompt, type PromptCase } from "../src/prompts.ts";
import { PROJECT, buildContext, type Request } from "../src/fixture.ts";

const HOST = "http://127.0.0.1:11434", MODEL = "qwen3.5:4b-q4_K_M", SEEDS = [1, 2, 3];
const out: Record<string, unknown> = {};
const save = () => {
  const dir = path.join(import.meta.dirname, "../results");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "te-04-2026-12-12.json"), JSON.stringify(out, null, 2));
};
afterAll(() => { if (process.env.TE04 === "1") save(); });

async function chat(body: Record<string, unknown>, timeoutMs = 180_000) {
  const t0 = performance.now();
  try {
    const r = await fetch(`${HOST}/api/chat`, { method: "POST", body: JSON.stringify({ model: MODEL, stream: false, think: false, keep_alive: "10m", ...body }), signal: AbortSignal.timeout(timeoutMs) });
    const j = await r.json() as any;
    return { status: r.status, wallMs: Math.round(performance.now() - t0), j };
  } catch (e) {
    return { status: 0, wallMs: Math.round(performance.now() - t0), j: { error: String(e) } };
  }
}
const ps = async () => ((await (await fetch(`${HOST}/api/ps`)).json()) as any).models as any[];
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]!; };

function fits(c: PromptCase, plan: any): boolean {
  const steps: any[] = plan?.steps ?? [];
  return steps.some((s) => c.expect.kinds.includes(s.kind) && (!c.expect.layers?.length || c.expect.layers.includes(s.layerId) || (s.clipIds ?? []).some((id: string) => PROJECT.clips.find((x) => x.id === id && c.expect.layers!.includes(x.layerId)))));
}

async function runSet(unit: "ticks" | "frames") {
  const schema = planJsonSchema(), rows: any[] = [];
  for (const c of PROMPTS) for (const seed of SEEDS) {
    const req: Request = { ...DEFAULT_REQ, ...c.req };
    const ctx = buildContext(PROJECT, req, unit);
    const r = await chat({ format: schema, options: { seed }, messages: [{ role: "system", content: systemPrompt(unit) }, { role: "user", content: `Context: ${ctx}\n\nRequest: ${c.text}` }] });
    const content: string = r.j.message?.content ?? "";
    const v = r.status === 200 ? validate(content, req, unit) : { valid: false, reasons: [`HTTP ${r.status}: ${String(r.j.error).slice(0, 200)}`], warnings: [], applicableSteps: 0 };
    rows.push({
      id: c.id, category: c.category, scope: req.scope, seed, status: r.status, wallMs: r.wallMs,
      promptTokens: r.j.prompt_eval_count, outputTokens: r.j.eval_count, loadMs: Math.round((r.j.load_duration ?? 0) / 1e6),
      thinkingReturned: Boolean(r.j.message?.thinking), valid: v.valid, reasons: v.reasons, warnings: v.warnings,
      fits: v.valid ? fits(c, (v as any).plan) : false, modelOutput: content,
    });
  }
  const valid = rows.filter((r) => r.valid).length, times = rows.map((r) => r.wallMs);
  const byScope = Object.fromEntries([...new Set(rows.map((r) => r.scope))].map((s) => [s, Math.max(...rows.filter((r) => r.scope === s).map((r) => r.promptTokens ?? 0))]));
  const reasonCounts: Record<string, number> = {};
  for (const r of rows) for (const why of r.reasons) { const key = why.replace(/^step \d+ \(\w+\): /, "").replace(/-?\d{3,}/g, "N").slice(0, 80); reasonCounts[key] = (reasonCounts[key] ?? 0) + 1; }
  return {
    unit, plans: rows.length, valid, validShare: +(valid / rows.length).toFixed(3),
    invalidWithoutReason: rows.filter((r) => !r.valid && r.reasons.length === 0).length,
    thinkingReturned: rows.filter((r) => r.thinkingReturned).length,
    fits: rows.filter((r) => r.fits).length,
    planMs: { median: pct(times, 0.5), p95: pct(times, 0.95), max: Math.max(...times) },
    maxPromptTokensByScope: byScope, reasonCounts, rows,
  };
}

beforeAll(async () => {
  if (process.env.TE04 !== "1") return;
  out.runtime = { ollama: ((await (await fetch(`${HOST}/api/version`)).json()) as any).version, model: MODEL, systemPromptVersion: SYSTEM_PROMPT_VERSION, seeds: SEEDS, machine: "macOS arm64, Apple M3 Pro, 18 GiB" };
  await chat({ keep_alive: 0, messages: [] }); // unload, so the next request measures a cold load
});

describe.runIf(process.env.TE04 === "1")("TE-04 local LLM plans", () => {
  it("schema round trip: the tuple form as generated is refused; the array form is accepted", async () => {
    const msg = [{ role: "user", content: "Reply with a plan that says the request is unsupported." }];
    const tuple = await chat({ format: tuplePlanJsonSchema(), messages: msg });
    const arr = await chat({ format: planJsonSchema(), messages: msg });
    out.schemaRoundTrip = { tupleAsGenerated: { status: tuple.status, error: tuple.j.error ?? null }, arrayForm: { status: arr.status, parsesWithZod: validate(arr.j.message?.content ?? "", DEFAULT_REQ).reasons.every((r) => !r.startsWith("schema")) } };
    save();
    expect(tuple.status).toBe(400);
    expect(arr.status).toBe(200);
  }, 600_000);

  it("cold load and memory (recorded)", async () => {
    await chat({ keep_alive: 0, messages: [] });
    const r = await chat({ messages: [{ role: "user", content: "Say OK." }] });
    const m = (await ps()).find((x) => x.name === MODEL || x.model === MODEL);
    out.load = { coldRequestMs: r.wallMs, loadMs: Math.round((r.j.load_duration ?? 0) / 1e6), residentBytes: m?.size ?? null, vramBytes: m?.size_vram ?? null, contextLength: m?.context_length ?? null };
    save();
    expect(r.status).toBe(200);
  }, 600_000);

  it("prompt set, times in ticks: at least 95 % valid; every invalid plan has reasons; no thinking", async () => {
    const res = await runSet("ticks");
    out.ticks = res; save();
    console.log("TE-04 TICKS", JSON.stringify({ ...res, rows: undefined }));
    expect(res.invalidWithoutReason).toBe(0);
    expect(res.thinkingReturned).toBe(0);
    expect(res.validShare).toBeGreaterThanOrEqual(0.95);
  }, 3_600_000);

  it("variant: times in frames (recorded)", async () => {
    const res = await runSet("frames");
    out.frames = res; save();
    console.log("TE-04 FRAMES", JSON.stringify({ ...res, rows: undefined }));
    expect(res.invalidWithoutReason).toBe(0);
  }, 3_600_000);

  it("unload with keep_alive 0 (recorded)", async () => {
    const t0 = performance.now();
    await chat({ keep_alive: 0, messages: [] });
    const left = (await ps()).filter((x) => x.name === MODEL || x.model === MODEL).length;
    out.unload = { ms: Math.round(performance.now() - t0), modelsStillLoaded: left };
    save();
    expect(left).toBe(0);
  }, 120_000);
});
