// writeFileAtomic (DATABASE_SCHEMA §4.1, revised in PROJECT_SCHEMA §15): the target file is never absent.
// 1. write <name>.tmp-<random> in the same folder; 2. fsync and close; 3. copy the current file to
// <name>.bak (files with a backup); 4. rename the temporary file over <name>; 5. on error, remove the
// temporary file and leave the current file and backup as they were.
import { randomBytes } from 'node:crypto';
import { copyFile, open, readdir, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

export interface AtomicOptions {
  backup?: boolean;
  /** Fault injection for tests: called between steps. */
  hook?: (step: 'written' | 'synced' | 'backupCopied' | 'backedUp') => void | Promise<void>;
}

const RENAME_RETRIES = 5; // Windows: a rename can fail briefly when another program holds the file (AA-07) [A]

async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (attempt >= RENAME_RETRIES || !(code === 'EPERM' || code === 'EACCES' || code === 'EBUSY')) throw e;
      await new Promise((r) => setTimeout(r, 20 * 2 ** attempt));
    }
  }
}

export async function writeFileAtomic(target: string, data: string | Uint8Array, opts: AtomicOptions = {}): Promise<void> {
  const tmp = join(dirname(target), `${basename(target)}.tmp-${randomBytes(6).toString('hex')}`);
  let handle;
  try {
    handle = await open(tmp, 'wx', 0o600);
    await handle.writeFile(data);
    await opts.hook?.('written');
    await handle.sync();
    await handle.close();
    handle = undefined;
    await opts.hook?.('synced');
    if (opts.backup) {
      // The backup is replaced by a rename too, so a kill during the copy cannot leave a partial .bak.
      const bakTmp = `${target}.bak.tmp-${randomBytes(6).toString('hex')}`;
      try {
        await copyFile(target, bakTmp);
        const b = await open(bakTmp, 'r+');
        await b.sync().finally(() => b.close());
        await opts.hook?.('backupCopied');
        await renameWithRetry(bakTmp, `${target}.bak`);
      } catch (e) {
        await rm(bakTmp, { force: true }).catch(() => undefined);
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
      }
      await opts.hook?.('backedUp');
    }
    await renameWithRetry(tmp, target);
  } catch (e) {
    await handle?.close().catch(() => undefined);
    await rm(tmp, { force: true }).catch(() => undefined);
    throw e;
  }
}

/** Startup clean-up: temporary files older than one hour are writes that never finished (§4.1). */
export async function removeStaleTemps(dir: string, olderThanMs = 60 * 60 * 1000, now = Date.now()): Promise<number> {
  let removed = 0;
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return 0;
  }
  for (const n of names) {
    if (!/\.tmp-[0-9a-f]{12}$/.test(n)) continue;
    const p = join(dir, n);
    try {
      const st = await stat(p);
      if (now - st.mtimeMs > olderThanMs) {
        await rm(p, { force: true });
        removed++;
      }
    } catch {
      // gone already
    }
  }
  return removed;
}

/** One writer per file (§4.3): writes to one path never overlap; a newer waiting write replaces an older one. */
export class WriteQueue {
  private readonly tail = new Map<string, Promise<void>>();
  private readonly waiting = new Map<string, { run: () => Promise<void>; waiters: { ok: () => void; ko: (e: unknown) => void }[] }>();

  /** Resolves when every write queued for this key so far has finished (failures included). */
  async settled(key: string): Promise<void> {
    await this.tail.get(key)?.catch(() => undefined);
  }

  enqueue(key: string, run: () => Promise<void>): Promise<void> {
    return new Promise<void>((ok, ko) => {
      const pending = this.waiting.get(key);
      if (pending) {
        pending.run = run; // last write wins
        pending.waiters.push({ ok, ko });
        return;
      }
      this.waiting.set(key, { run, waiters: [{ ok, ko }] });
      const step = (this.tail.get(key) ?? Promise.resolve()).then(async () => {
        const job = this.waiting.get(key);
        this.waiting.delete(key);
        if (!job) return;
        try {
          await job.run();
          for (const w of job.waiters) w.ok();
        } catch (e) {
          for (const w of job.waiters) w.ko(e);
        }
      });
      this.tail.set(key, step);
      void step.then(() => {
        if (this.tail.get(key) === step) this.tail.delete(key);
      });
    });
  }
}
