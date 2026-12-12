// DATABASE_SCHEMA §4.1 write protocol, experimental. Erasable TypeScript only (runs under plain Node too).
import { open, rename, unlink, readdir, stat } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";

export type Fault = "after-tmp-write" | "before-final-rename";

export async function writeFileAtomic(file: string, data: string | Buffer, opts: { backup?: boolean; fault?: Fault } = {}): Promise<void> {
  const dir = path.dirname(file);
  const tmp = path.join(dir, `${path.basename(file)}.tmp-${randomBytes(6).toString("hex")}`);
  try {
    const fh = await open(tmp, "wx");
    try { await fh.writeFile(data); await fh.sync(); } finally { await fh.close(); }
    if (opts.fault === "after-tmp-write") throw new Error("injected fault after temporary write");
    if (opts.backup) {
      try { await rename(file, `${file}.bak`); } catch (e: any) { if (e.code !== "ENOENT") throw e; }
    }
    if (opts.fault === "before-final-rename") throw new Error("injected fault before final rename");
    await rename(tmp, file);
    try { const d = await open(dir, "r"); try { await d.sync(); } finally { await d.close(); } } catch { /* directory fsync not supported everywhere */ }
  } catch (e) {
    await unlink(tmp).catch(() => {});
    throw e;
  }
}

/** Startup clean-up of temporary files left by writes that never finished. */
export async function cleanupTmp(dir: string, olderThanMs: number): Promise<string[]> {
  const removed: string[] = [];
  for (const n of await readdir(dir).catch(() => [] as string[])) {
    if (!/\.tmp-[0-9a-f]+$/.test(n)) continue;
    const p = path.join(dir, n);
    if (Date.now() - (await stat(p)).mtimeMs >= olderThanMs) { await unlink(p).catch(() => {}); removed.push(n); }
  }
  return removed;
}
