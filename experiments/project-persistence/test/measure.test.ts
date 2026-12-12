import { describe, it, expect } from "vitest";
import { writeFileSync, readFileSync, statSync } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { sha256File } from "../src/projectio.ts";
import { FileSchema, safeParse } from "../src/format.ts";
import { writeFileAtomic } from "../src/atomic.ts";
import { tmp, makeFile } from "./helpers.ts";

const stats = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return { median: +s[Math.floor(s.length / 2)].toFixed(3), worst: +s[s.length - 1].toFixed(3), n: s.length }; };
const out: Record<string, unknown> = { machine: "macOS arm64, Apple M3 Pro, 18 GiB, internal SSD (APFS)", node: process.version };

describe("measurements", () => {
  it("open cost by document size (read + safe parse + validate) and save cost", async () => {
    const d = tmp("size"); const rows: Record<string, unknown> = {};
    for (const scale of [1, 10, 100, 1000]) {
      const f = path.join(d, `p${scale}.json`);
      const doc = makeFile(scale);
      const save: number[] = [], open: number[] = [];
      for (let i = 0; i < 7; i++) {
        let t = performance.now(); await writeFileAtomic(f, JSON.stringify(doc), { backup: true }); save.push(performance.now() - t);
        t = performance.now(); FileSchema.parse(safeParse(readFileSync(f, "utf8"))); open.push(performance.now() - t);
      }
      rows[`${scale}x`] = { bytes: statSync(f).size, layers: 13 * scale, clips: 59 * scale, save: stats(save.slice(2)), open: stats(open.slice(2)) };
    }
    out.sizes = rows; console.log("TE-10 SIZES " + JSON.stringify(rows));
    expect(Object.keys(rows).length).toBe(4);
  }, 120_000);

  it("SHA-256 cost at open (streaming)", async () => {
    const d = tmp("hash"); const rows: Record<string, unknown> = {};
    for (const mb of [1, 10, 100]) {
      const f = path.join(d, `${mb}.bin`);
      const chunk = randomBytes(1024 * 1024); const fd: Buffer[] = []; for (let i = 0; i < mb; i++) fd.push(chunk);
      writeFileSync(f, Buffer.concat(fd));
      const ts: number[] = [];
      for (let i = 0; i < 5; i++) { const t = performance.now(); await sha256File(f); ts.push(performance.now() - t); }
      const st: number[] = [];
      for (let i = 0; i < 5; i++) { const t = performance.now(); const s = statSync(f); void (s.size + s.mtimeMs); st.push(performance.now() - t); }
      rows[`${mb}MB`] = { sha256: stats(ts), sizePlusDate: stats(st) };
    }
    out.hashing = rows; console.log("TE-10 HASH " + JSON.stringify(rows));
    expect(Object.keys(rows).length).toBe(3);
  }, 120_000);

  it("app store: JSON file against node:sqlite, 500 recent projects", () => {
    const d = tmp("store");
    const entries = Array.from({ length: 500 }, (_, i) => ({ id: crypto.randomUUID(), name: `Project ${i}`, path: `projects/Project ${i}.msproj`, openedAt: new Date(1_765_000_000_000 + i * 1000).toISOString() }));
    const jf = path.join(d, "recent.json");
    writeFileSync(jf, JSON.stringify({ schemaVersion: 1, entries }));
    const db = new DatabaseSync(path.join(d, "recent.db"));
    db.exec("CREATE TABLE recent (id TEXT PRIMARY KEY, name TEXT, path TEXT, openedAt TEXT)");
    const ins = db.prepare("INSERT INTO recent VALUES (?, ?, ?, ?)");
    db.exec("BEGIN"); for (const e of entries) ins.run(e.id, e.name, e.path, e.openedAt); db.exec("COMMIT"); db.close();
    const jsonT: number[] = [], sqlT: number[] = [];
    for (let i = 0; i < 25; i++) {
      let t = performance.now(); const j = JSON.parse(readFileSync(jf, "utf8")); jsonT.push(performance.now() - t); expect(j.entries.length).toBe(500);
      t = performance.now(); const db2 = new DatabaseSync(path.join(d, "recent.db"), { readOnly: true }); const rows = db2.prepare("SELECT * FROM recent ORDER BY openedAt DESC").all(); db2.close(); sqlT.push(performance.now() - t); expect(rows.length).toBe(500);
    }
    out.appStore = { json: stats(jsonT.slice(5)), sqlite: stats(sqlT.slice(5)), jsonBytes: statSync(jf).size, sqliteBytes: statSync(path.join(d, "recent.db")).size };
    console.log("TE-10 STORE " + JSON.stringify(out.appStore));
    writeFileSync(new URL("../results/te-10-measure-2026-12-12.json", import.meta.url), JSON.stringify(out, null, 2));
  });
});
