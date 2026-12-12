import { describe, it, expect } from "vitest";
import { produceWithPatches, applyPatches, enablePatches } from "immer";
import { writeFileSync } from "node:fs";
import { createEditor, views, type State } from "../src/store.ts";
import { makeProject, toArrays } from "../src/fixture.ts";
import { ProjectSchema } from "../src/schema.ts";

enablePatches();
const stats = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return { median: +s[Math.floor(s.length / 2)].toFixed(4), p95: +s[Math.floor(s.length * 0.95)].toFixed(4), worst: +s[s.length - 1].toFixed(4), n: s.length }; };
const time = (f: () => void) => { const t = performance.now(); f(); return performance.now() - t; };
const WARM = 50, REPS = 500;
const out: Record<string, unknown> = { machine: "macOS arm64, Apple M3 Pro, 18 GiB", node: process.version, method: `${WARM} warm-up then ${REPS} timed repetitions per cell; ms; one process` };

describe("DEC-014 comparison: keyed maps vs arrays (measured, no pass/fail)", () => {
  const rows: Record<string, unknown> = {};
  for (const scale of [1, 10, 100]) {
    it(`edit + undo at ${scale}x`, () => {
      const keyed = makeProject(scale), arr = toArrays(keyed);
      const n = 13 * scale;
      const cases = {
        keyed: (i: number) => produceWithPatches(keyed, (d) => { d.layers[`l${i % n}`].props.x = 1000 + (i % 977); }),
        arrays: (i: number) => produceWithPatches(arr, (d) => { const l = d.layers.find((x) => x.id === `l${i % n}`)!; l.props.x = 1000 + (i % 977); }),
      };
      const r: Record<string, unknown> = {};
      for (const [name, fn] of Object.entries(cases)) {
        const edit: number[] = [], undo: number[] = []; let bytes = 0;
        for (let i = 0; i < WARM + REPS; i++) {
          let res: any;
          const te = time(() => { res = fn(i); });
          const base = name === "keyed" ? keyed : arr;
          const tu = time(() => { applyPatches(res[0], res[2]); });
          if (i >= WARM) { edit.push(te); undo.push(tu); if (i === WARM) bytes = JSON.stringify(res[1]).length; }
          void base;
        }
        r[name] = { edit: stats(edit), undo: stats(undo), patchBytes: bytes };
      }
      rows[`${scale}x`] = r; out.keyedVsArrays = rows;
      console.log(`DEC-014 ${scale}x`, JSON.stringify(r));
    });
  }
});

describe("WL-04: 10x with 6 views subscribed and 7 job kinds reporting (proposed thresholds in THRESHOLDS.md)", () => {
  it("edit, undo, redo latency", () => {
    const e = createEditor(makeProject(10));
    const sink: unknown[] = [];
    for (const sel of Object.values(views)) e.store.subscribe((s: State) => { sink.push((sel as (s: State) => unknown)(s)); if (sink.length > 64) sink.length = 0; });
    const kinds = ["import", "bgremove", "tts", "lipsync", "llm", "export", "download"];
    const edit: number[] = [], undo: number[] = [], redo: number[] = [];
    for (let i = 0; i < WARM + REPS; i++) {
      for (const k of kinds) e.reportJob(k, (i % 100) / 100); // interleaved progress reports
      const te = time(() => { e.setLayerProp(`l${i % 130}`, "x", 2000 + i); });
      const tu = time(() => { e.undo(); });
      const tr = time(() => { e.redo(); });
      if (i >= WARM) { edit.push(te); undo.push(tu); redo.push(tr); }
    }
    const r = { edit: stats(edit), undo: stats(undo), redo: stats(redo) };
    out.wl04 = r; console.log("WL-04", JSON.stringify(r));
    expect(r.edit.p95).toBeLessThan(16);
    expect(r.undo.p95).toBeLessThan(16);
    expect(r.redo.p95).toBeLessThan(16);
  });
  it("whole-document save work (stringify + schema validation)", () => {
    const res: Record<string, unknown> = {};
    for (const scale of [1, 10, 100]) {
      const p = makeProject(scale); const ts: number[] = []; let bytes = 0; let parse: number[] = [];
      for (let i = 0; i < 25; i++) {
        let js = "";
        const t1 = time(() => { js = JSON.stringify(p); });
        const t2 = time(() => { ProjectSchema.parse(JSON.parse(js)); });
        if (i >= 5) { ts.push(t1 + t2); parse.push(t2); bytes = js.length; }
      }
      res[`${scale}x`] = { bytes, stringifyPlusValidate: stats(ts), validateOnly: stats(parse) };
    }
    out.save = res; console.log("SAVE", JSON.stringify(res));
    expect((res["10x"] as any).stringifyPlusValidate.median).toBeLessThan(100);
    writeFileSync(new URL("../results/te-02-2026-12-12.json", import.meta.url), JSON.stringify({ ...out, thresholds: "see THRESHOLDS.md (proposed, written before the run)" }, null, 2));
  });
});
