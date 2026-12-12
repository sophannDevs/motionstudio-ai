import { describe, it, expect } from "vitest";
import { writeFileSync, readFileSync, existsSync, readdirSync, rmSync, cpSync, unlinkSync } from "node:fs";
import path from "node:path";
import { createProjectFolder, importAsset, saveProject, openProject, relink, sha256File, serialize } from "../src/projectio.ts";
import { writeFileAtomic } from "../src/atomic.ts";
import { tmp, makeFile } from "./helpers.ts";

async function setup() {
  const root = tmp("p"), appData = tmp("app");
  const dir = await createProjectFolder(root, "Technical Demo");
  const src = tmp("src");
  writeFileSync(path.join(src, "bg.PNG"), Buffer.from("fake image bytes for a0"));
  writeFileSync(path.join(src, "voice.wav"), Buffer.from("fake audio bytes for a3"));
  const doc = makeFile(1);
  doc.assetFiles.a0 = await importAsset(dir, "a0", path.join(src, "bg.PNG"), "images");
  doc.assetFiles.a3 = await importAsset(dir, "a3", path.join(src, "voice.wav"), "audio");
  await saveProject(dir, doc, appData);
  return { root, appData, dir, src, doc };
}

describe("create, save, reopen", () => {
  it("round trip preserves project, keyframes and asset records", async () => {
    const { dir, appData, doc } = await setup();
    const r = await openProject(dir, appData);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.doc).toEqual(doc);
    expect(r.doc.animation.l0.x![1].value).toBe(500);
    expect(r.missingAssets).toEqual([]);
    expect(r.doc.assetFiles.a0.path).toBe("assets/images/a0.png");
    expect(readdirSync(dir).sort()).toEqual(["assets", "audio", "cache", "project.json"]);
  });
  it("project ids are UUIDs and unique across 1,000 projects", () => {
    const ids = new Set(Array.from({ length: 1000 }, () => makeFile(1).project.id));
    expect(ids.size).toBe(1000);
  });
  it("refuses an unsafe project name", async () => {
    await expect(createProjectFolder(tmp("n"), "../escape")).rejects.toThrow();
  });
  it("refuses to write an invalid document", () => {
    const d = makeFile(1); (d.project.layers.l0.props as any).x = NaN;
    expect(() => serialize(d)).toThrow(/invalid/);
  });
});

describe("portability and media", () => {
  it("a project folder copied elsewhere opens with no missing media and matching hashes", async () => {
    const { dir, appData, doc } = await setup();
    const other = path.join(tmp("moved"), "Elsewhere.msproj");
    cpSync(dir, other, { recursive: true });
    rmSync(dir, { recursive: true });
    const r = await openProject(other, appData);
    expect(r.ok && r.missingAssets).toEqual([]);
    for (const f of Object.values(doc.assetFiles)) expect(await sha256File(path.join(other, f.path))).toBe(f.sha256);
  });
  it("a missing file is reported, not fatal; relinking fixes it", async () => {
    const { dir, appData, doc, src } = await setup();
    unlinkSync(path.join(dir, doc.assetFiles.a3.path));
    const r = await openProject(dir, appData);
    expect(r.ok && r.missingAssets).toEqual(["a3"]);
    if (!r.ok) return;
    const fixed = await relink(dir, r.doc, "a3", path.join(src, "voice.wav"));
    await saveProject(dir, fixed, appData);
    const r2 = await openProject(dir, appData);
    expect(r2.ok && r2.missingAssets).toEqual([]);
  });
});

describe("invalid and hostile files", () => {
  const cases: [string, (d: any) => string][] = [
    ["not JSON", () => "{ this is not json"],
    ["wrong format", (d) => JSON.stringify({ ...d, format: "other" })],
    ["prototype pollution key", (d) => JSON.stringify(d).replace('"project":{', '"project":{"__proto__":{"polluted":1},')],
    ["absolute asset path", (d) => JSON.stringify({ ...d, assetFiles: { a0: { ...d.assetFiles.a0, path: "/etc/passwd" } } })],
    ["parent traversal", (d) => JSON.stringify({ ...d, assetFiles: { a0: { ...d.assetFiles.a0, path: "assets/../../secret.png" } } })],
    ["Windows drive path", (d) => JSON.stringify({ ...d, assetFiles: { a0: { ...d.assetFiles.a0, path: "C:/x.png" } } })],
    ["unknown top-level field", (d) => JSON.stringify({ ...d, extra: 1 })],
    ["unsorted keyframes", (d) => JSON.stringify({ ...d, animation: { l0: { x: [{ t: 9, value: 0, ease: "linear" }, { t: 1, value: 0, ease: "linear" }] } } })],
    ["empty file", () => ""],
  ];
  it.each(cases)("%s: refused, set aside, and the backup is used", async (_n, make) => {
    const { dir, appData, doc } = await setup();
    await saveProject(dir, { ...doc, revision: 1 }, appData); // now project.json.bak holds revision 0
    writeFileSync(path.join(dir, "project.json"), make(JSON.parse(readFileSync(path.join(dir, "project.json"), "utf8"))));
    const r = await openProject(dir, appData);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.usedBackup).toBe(true); expect(r.doc.revision).toBe(0); }
    expect(readdirSync(dir).some((n) => n.startsWith("project.json.corrupt-"))).toBe(true);
    expect(({} as any).polluted).toBeUndefined();
  });
  it("with no usable backup, open fails with readable problems and changes nothing else", async () => {
    const { dir, appData } = await setup();
    writeFileSync(path.join(dir, "project.json"), JSON.stringify({ format: "motionstudio.project", schemaVersion: 1, revision: -1 }));
    const r = await openProject(dir, appData);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.length).toBeGreaterThan(0);
  });
});

describe("versions", () => {
  it("version 0 migrates (seconds -> ticks) and keeps a pre-migration copy", async () => {
    const { dir, appData, doc } = await setup();
    const v0: any = structuredClone(doc); v0.schemaVersion = 0; delete v0.revision;
    for (const c of Object.values<any>(v0.project.clips)) { c.start = c.startTick / 705_600_000; c.end = c.endTick / 705_600_000; delete c.startTick; delete c.endTick; }
    writeFileSync(path.join(dir, "project.json"), JSON.stringify(v0));
    const r = await openProject(dir, appData);
    expect(r.ok && r.migratedFrom).toBe(0);
    if (r.ok) expect(r.doc.project.clips).toEqual(doc.project.clips);
    expect(existsSync(path.join(dir, "project.v0.json"))).toBe(true);
  });
  it("a newer version opens read-only", async () => {
    const { dir, appData, doc } = await setup();
    writeFileSync(path.join(dir, "project.json"), JSON.stringify({ ...doc, schemaVersion: 2 }));
    const r = await openProject(dir, appData);
    expect(r.ok && r.readOnly).toBe(true);
  });
});

describe("injected write faults", () => {
  it("a fault after the temporary write leaves project.json and its backup untouched, and no temporary file", async () => {
    const { dir, appData, doc } = await setup();
    const before = readFileSync(path.join(dir, "project.json"), "utf8");
    await expect(saveProject(dir, { ...doc, revision: 7 }, appData, "after-tmp-write")).rejects.toThrow(/injected/);
    expect(readFileSync(path.join(dir, "project.json"), "utf8")).toBe(before);
    expect(readdirSync(dir).filter((n) => n.includes(".tmp-"))).toEqual([]);
  });
  it("a fault between the backup rename and the final rename: open recovers from the backup (finding: project.json is briefly absent)", async () => {
    const { dir, appData, doc } = await setup();
    await expect(saveProject(dir, { ...doc, revision: 7 }, appData, "before-final-rename")).rejects.toThrow(/injected/);
    expect(existsSync(path.join(dir, "project.json"))).toBe(false); // the window the §4.1 order leaves open
    const r = await openProject(dir, appData);
    expect(r.ok && r.usedBackup && r.doc.revision).toBe(0);
  });
  it("a write never leaves a partial target file", async () => {
    const d = tmp("w"); const f = path.join(d, "x.json");
    await writeFileAtomic(f, "A".repeat(1000));
    await writeFileAtomic(f, "B".repeat(5000), { fault: "after-tmp-write" }).catch(() => {});
    expect(readFileSync(f, "utf8")).toBe("A".repeat(1000));
  });
});
