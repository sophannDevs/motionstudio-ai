// Project folder I/O for TE-10. Experimental.
import { mkdir, readFile, copyFile, stat, access, rename, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import path from "node:path";
import { writeFileAtomic, cleanupTmp, type Fault } from "./atomic.ts";
import { FileSchema, CURRENT_VERSION, migrate, safeParse, type ProjectFile } from "./format.ts";

export const SIZE_CAP_BYTES = 10 * 1024 * 1024; // proposed from the TE-10 run: 10.9 MB opened in 479 ms here (threshold 1 s)
export type OpenResult =
  | { ok: true; doc: ProjectFile; readOnly: boolean; migratedFrom?: number; usedBackup: boolean; missingAssets: string[]; recovery?: { revision: number; doc: ProjectFile } ; removedTmp: string[] }
  | { ok: false; error: string; problems: string[] };

export async function createProjectFolder(parent: string, name: string): Promise<string> {
  if (!/^[^/\\:*?"<>|]{1,80}$/.test(name)) throw new Error("invalid project name");
  const dir = path.join(parent, `${name}.msproj`);
  await mkdir(dir, { recursive: false });
  for (const sub of ["assets/images", "assets/audio", "audio/voice", "cache"]) await mkdir(path.join(dir, sub), { recursive: true });
  return dir;
}

export async function sha256File(file: string): Promise<string> {
  const h = createHash("sha256");
  for await (const chunk of createReadStream(file)) h.update(chunk as Buffer);
  return h.digest("hex");
}

/** Copy an imported media file into the project (write order step 1) and return its file record. */
export async function importAsset(dir: string, assetId: string, src: string, kind: "images" | "audio") {
  const rel = `assets/${kind}/${assetId}${path.extname(src).toLowerCase()}`;
  const tmp = path.join(dir, rel + ".tmp-import");
  await copyFile(src, tmp);
  await rename(tmp, path.join(dir, rel));
  const s = await stat(path.join(dir, rel));
  return { path: rel, size: s.size, sha256: await sha256File(path.join(dir, rel)) };
}

export function serialize(doc: ProjectFile): string {
  const r = FileSchema.safeParse(doc);
  if (!r.success) throw new Error("refusing to write an invalid document: " + r.error.issues[0]?.message);
  const text = JSON.stringify(doc);
  if (Buffer.byteLength(text) > SIZE_CAP_BYTES) throw new Error("document exceeds size cap");
  return text;
}

export async function saveProject(dir: string, doc: ProjectFile, appData: string, fault?: Fault) {
  await writeFileAtomic(path.join(dir, "project.json"), serialize(doc), { backup: true, fault });
  await rm(path.join(appData, "recovery", doc.project.id), { recursive: true, force: true }); // §4.2 step 3
}

export async function autosaveSnapshot(appData: string, doc: ProjectFile, savedRevision: number) {
  const d = path.join(appData, "recovery", doc.project.id);
  await mkdir(d, { recursive: true });
  await writeFileAtomic(path.join(d, "snapshot.json"), serialize(doc));
  // meta holds no absolute path here; the real design stores the project path in app data (not in the repo)
  await writeFileAtomic(path.join(d, "meta.json"), JSON.stringify({ revision: doc.revision, savedRevision, snapshotAt: new Date().toISOString() }));
}

async function readDoc(file: string): Promise<{ ok: true; raw: any } | { ok: false; error: string }> {
  try {
    const s = await stat(file);
    if (s.size > SIZE_CAP_BYTES) return { ok: false, error: "file exceeds size cap" };
    return { ok: true, raw: safeParse(await readFile(file, "utf8")) };
  } catch (e: any) { return { ok: false, error: e.code === "ENOENT" ? "missing" : `unreadable: ${e.message}` }; }
}

function check(raw: any): { ok: true; doc: ProjectFile; readOnly: boolean; migratedFrom?: number } | { ok: false; problems: string[] } {
  if (raw?.format !== "motionstudio.project") return { ok: false, problems: ["not a MotionStudio project"] };
  if (!Number.isInteger(raw.schemaVersion)) return { ok: false, problems: ["schemaVersion is not an integer"] };
  if (raw.schemaVersion > CURRENT_VERSION) {
    // newer file: open read-only, never written back (DATABASE_SCHEMA §6 pattern)
    const r = FileSchema.safeParse({ ...raw, schemaVersion: CURRENT_VERSION });
    return r.success ? { ok: true, doc: r.data, readOnly: true } : { ok: false, problems: ["newer version that this version cannot read"] };
  }
  const { doc, from } = migrate(raw);
  const r = FileSchema.safeParse(doc);
  if (!r.success) return { ok: false, problems: r.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`) };
  return { ok: true, doc: r.data, readOnly: false, migratedFrom: from !== CURRENT_VERSION ? from : undefined };
}

export async function openProject(dir: string, appData: string, opts: { tmpAgeMs?: number } = {}): Promise<OpenResult> {
  const removedTmp = await cleanupTmp(dir, opts.tmpAgeMs ?? 3_600_000);
  const main = path.join(dir, "project.json");
  let usedBackup = false;
  let res = await readDoc(main);
  let checked = res.ok ? check(res.raw) : { ok: false as const, problems: [res.error] };
  if (!checked.ok) {
    if (res.ok || (!res.ok && res.error !== "missing")) {
      // set the damaged file aside, never delete it
      await rename(main, `${main}.corrupt-${Date.now()}.json`).catch(() => {});
    }
    const bak = await readDoc(`${main}.bak`);
    const bc = bak.ok ? check(bak.raw) : null;
    if (!bc || !bc.ok) return { ok: false, error: "project cannot be opened", problems: checked.problems };
    checked = bc; usedBackup = true;
  }
  const doc = checked.doc;
  if (checked.migratedFrom !== undefined) await writeFile(path.join(dir, `project.v${checked.migratedFrom}.json`), await readFile(usedBackup ? `${main}.bak` : main)).catch(() => {});
  const missingAssets: string[] = [];
  for (const [id, f] of Object.entries(doc.assetFiles)) {
    try { await access(path.join(dir, f.path)); } catch { missingAssets.push(id); }
  }
  let recovery: { revision: number; doc: ProjectFile } | undefined;
  const snap = await readDoc(path.join(appData, "recovery", doc.project.id, "snapshot.json"));
  if (snap.ok) {
    const sc = check(snap.raw);
    if (sc.ok && sc.doc.revision > doc.revision) recovery = { revision: sc.doc.revision, doc: sc.doc };
  }
  return { ok: true, doc, readOnly: checked.readOnly, migratedFrom: checked.migratedFrom, usedBackup, missingAssets, recovery, removedTmp };
}

/** Relink: copy a replacement file into the project and update the record. */
export async function relink(dir: string, doc: ProjectFile, assetId: string, src: string): Promise<ProjectFile> {
  const kind = doc.project.assets[assetId].kind === "audio" ? "audio" : "images";
  const rec = await importAsset(dir, assetId, src, kind);
  return { ...doc, revision: doc.revision + 1, assetFiles: { ...doc.assetFiles, [assetId]: rec } };
}
