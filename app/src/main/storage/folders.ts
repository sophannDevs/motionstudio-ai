// Folder checks and the app cache (DEV-063; SYS-05 AC2; IPC_SPEC IPC-75, IPC-77; DATABASE_SCHEMA §5.1).
// A folder setting is checked for existence, writability and free space, in main, when it is set, when Settings ›
// Storage opens, and before a dialog starts in it. Errors carry a code, never a path.
import { randomBytes } from 'node:crypto';
import { lstat, open, readdir, rm, stat, statfs, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { LOW_SPACE_BYTES, type FolderCheck } from '../../shared/schema';

/** The app cache folder's name inside app data. Not `cache`: Chromium keeps `Cache` there, and macOS ignores case. */
export const APP_CACHE_DIR = 'app-cache';
/** The cache walk stops after this many entries, so a huge cache cannot stall main [A]. */
const MAX_WALK_ENTRIES = 100_000;

const codeOf = (e: unknown): string => {
  const c = (e as NodeJS.ErrnoException | undefined)?.code;
  return typeof c === 'string' ? c : 'E_IO';
};

/** Free bytes for unprivileged users on the disk holding `path` (`bavail × bsize`), or null if unknown. */
export async function freeBytes(path: string): Promise<number | null> {
  try {
    const s = await statfs(path);
    const n = Number(s.bavail) * Number(s.bsize);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export interface CheckOptions {
  lowSpaceBytes?: number;
  /** Test hook: the free space to report instead of asking the disk. */
  free?: (path: string) => Promise<number | null>;
}

/**
 * Exists and is a folder; writable, proved by creating and removing a file, since `access(W_OK)` misreports
 * Windows ACLs; and has free space (less than 1 GiB is `lowSpace`, kept with a warning; DEV-063 Q4).
 */
export async function checkFolder(path: string, opts: CheckOptions = {}): Promise<FolderCheck> {
  try {
    const st = await stat(path);
    if (!st.isDirectory()) return { state: 'notAFolder', freeBytes: null };
  } catch (e) {
    const c = codeOf(e);
    return c === 'ENOENT' || c === 'ENOTDIR' ? { state: 'missing', freeBytes: null } : { state: 'notWritable', freeBytes: null };
  }
  const probe = join(path, `.motionstudio-write-check-${randomBytes(6).toString('hex')}.tmp`);
  let h;
  try {
    h = await open(probe, 'wx'); // never replaces an existing file
  } catch {
    return { state: 'notWritable', freeBytes: await (opts.free ?? freeBytes)(path) };
  }
  // Only a file this call created is removed (security review F4).
  await h.close().catch(() => undefined);
  await unlink(probe).catch(() => undefined);
  const free = await (opts.free ?? freeBytes)(path);
  const low = opts.lowSpaceBytes ?? LOW_SPACE_BYTES;
  return { state: free !== null && free < low ? 'lowSpace' : 'ok', freeBytes: free };
}

/** The app cache folder, as a real folder (not a link or junction), with its identity; null otherwise. */
async function cacheRoot(appDataDir: string): Promise<{ path: string; dev: bigint; ino: bigint } | null> {
  const path = join(appDataDir, APP_CACHE_DIR);
  try {
    const st = await lstat(path, { bigint: true });
    return st.isDirectory() && !st.isSymbolicLink() ? { path, dev: st.dev, ino: st.ino } : null;
  } catch {
    return null;
  }
}

/** The cache folder is still the one checked: not swapped for a link since (security review F3). */
async function sameRoot(root: { path: string; dev: bigint; ino: bigint }): Promise<boolean> {
  try {
    const st = await lstat(root.path, { bigint: true });
    return st.isDirectory() && !st.isSymbolicLink() && st.dev === root.dev && st.ino === root.ino;
  } catch {
    return false;
  }
}

/** Bytes in the app cache folder. Links are counted as links and never followed. */
export async function cacheBytes(appDataDir: string): Promise<number> {
  const root = await cacheRoot(appDataDir);
  if (!root) return 0;
  let total = 0;
  let seen = 0;
  const stack = [root.path];
  while (stack.length > 0 && seen < MAX_WALK_ENTRIES) {
    const dir = stack.pop()!;
    let names: string[];
    try {
      names = await readdir(dir);
    } catch {
      continue;
    }
    for (const n of names) {
      if (++seen > MAX_WALK_ENTRIES) break;
      const p = join(dir, n);
      try {
        const st = await lstat(p);
        if (st.isDirectory()) stack.push(p);
        else total += st.size;
      } catch {
        // gone or unreadable: not counted
      }
    }
  }
  return total;
}

/**
 * IPC-75 `storage:clearCache`: removes what is inside the app cache folder and nothing else. A link inside it is
 * removed as a link; its target is never touched. A cache folder that is itself a link is left alone.
 */
export async function clearCache(appDataDir: string): Promise<{ removedBytes: number }> {
  const root = await cacheRoot(appDataDir);
  if (!root) return { removedBytes: 0 };
  const before = await cacheBytes(appDataDir);
  let names: string[];
  try {
    names = await readdir(root.path);
  } catch {
    return { removedBytes: 0 };
  }
  for (const n of names) {
    if (!(await sameRoot(root))) break;
    await rm(join(root.path, n), { recursive: true, force: true }).catch(() => undefined);
  }
  const after = await cacheBytes(appDataDir);
  return { removedBytes: Math.max(0, before - after) };
}
