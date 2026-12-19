// SR-49 (DEV-065): the linked files the user has chosen on this machine, kept in app data per project.
// A linked asset's absolute path comes from project.json, which another person may have written, so main opens
// it only when this store holds the exact (project, asset, path) the user picked through an OS dialog.
// The store is written only from main, after a picker grant (import in link mode, relink); the renderer and the
// project file cannot add to it.
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { WriteQueue, writeFileAtomic } from '../storage/atomic';

const FILE = 'linked-grants.json';
const VERSION = 1;
/** A ceiling so a runaway store cannot grow without bound; the oldest entries go first. */
const MAX_GRANTS = 20_000;

/** UNC and device paths (\\server\…, //…, \\?\…, \\.\…) are never opened, granted or not (SR-49). */
export const isNetworkOrDevicePath = (p: string): boolean => /^(\\\\|\/\/)/.test(p);

const key = (projectId: string, assetId: string, path: string) => `${projectId}\n${assetId}\n${path}`;

interface Stored {
  version: number;
  grants: { projectId: string; assetId: string; path: string }[];
}

export class LinkGrants {
  private readonly file: string;
  private readonly keys = new Map<string, { projectId: string; assetId: string; path: string }>();
  private readonly writes = new WriteQueue();

  constructor(
    appDataDir: string,
    private readonly warn: (message: string) => void = () => undefined,
    private readonly now: () => number = Date.now,
  ) {
    this.file = join(appDataDir, FILE);
  }

  /** Reads the store. A missing file means no grants; a damaged one is set aside and also means none. */
  async load(): Promise<void> {
    let text: string;
    try {
      text = await readFile(this.file, 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.warn('the linked-file grants could not be read; none are used');
      return;
    }
    try {
      const raw: unknown = JSON.parse(text);
      const list = (raw as Partial<Stored> | null)?.grants;
      if ((raw as Partial<Stored> | null)?.version !== VERSION || !Array.isArray(list)) throw new Error('shape');
      for (const g of list.slice(-MAX_GRANTS)) {
        if (typeof g?.projectId === 'string' && typeof g.assetId === 'string' && typeof g.path === 'string' && !isNetworkOrDevicePath(g.path)) {
          this.keys.set(key(g.projectId, g.assetId, g.path), { projectId: g.projectId, assetId: g.assetId, path: g.path });
        }
      }
    } catch {
      this.keys.clear();
      this.warn('the linked-file grants were damaged and were set aside; linked files must be chosen again');
      await rename(this.file, join(join(this.file, '..'), `linked-grants.corrupt-${this.now()}.json`)).catch(() => undefined);
    }
  }

  has(projectId: string, assetId: string, path: string): boolean {
    return !isNetworkOrDevicePath(path) && this.keys.has(key(projectId, assetId, path));
  }

  /** Records a grant and waits for it to reach the disk. Network and device paths are never recorded. */
  async add(projectId: string, assetId: string, path: string): Promise<void> {
    if (isNetworkOrDevicePath(path)) return;
    const k = key(projectId, assetId, path);
    if (this.keys.has(k)) return;
    this.keys.set(k, { projectId, assetId, path });
    while (this.keys.size > MAX_GRANTS) this.keys.delete(this.keys.keys().next().value as string);
    await this.save();
  }

  private save(): Promise<void> {
    return this.writes.enqueue(this.file, () => {
      const data: Stored = { version: VERSION, grants: [...this.keys.values()] };
      return writeFileAtomic(this.file, JSON.stringify(data));
    });
  }

  get size(): number {
    return this.keys.size;
  }
}
