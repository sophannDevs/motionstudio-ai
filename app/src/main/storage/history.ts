// A small JSON list in the app data folder (DEV-111): `tasks-history.json` (DATABASE_SCHEMA §5.5) and
// `export-history.json` (§5.3), on the pattern of recent.json. The file has the store envelope (§3); entries are
// newest first and capped, the oldest dropped first. A damaged file, or one of another format or schema version,
// is set aside as <name>.corrupt-<time>.json and the list starts empty (§6). Writes are atomic and queued.
import { readFile, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { WriteQueue, writeFileAtomic } from './atomic';

export interface ListStoreOptions<T> {
  appDataDir: string;
  /** The file name, for example `tasks-history.json`. */
  file: string;
  /** The envelope's format key: the file says `motionstudio.<format>`. */
  format: string;
  /** The array's property name in the file. */
  key: string;
  item: z.ZodType<T>;
  max: number;
  appVersion: string;
  onProblem?: (msg: string) => void;
}

/** Largest history file read; the caps keep a real one well under this [A]. */
const MAX_FILE_BYTES = 8 * 1024 * 1024;

export class JsonListStore<T> {
  private items: T[] = [];
  private readonly queue = new WriteQueue();
  private readonly path: string;
  private readonly schema: z.ZodType<{ items: T[] }>;

  constructor(private readonly o: ListStoreOptions<T>) {
    this.path = join(o.appDataDir, o.file);
    const shape: Record<string, z.ZodType> = { format: z.literal(`motionstudio.${o.format}`), schemaVersion: z.literal(1), savedBy: z.string().max(40), [o.key]: z.array(o.item).max(o.max) };
    this.schema = z.strictObject(shape).transform((v) => ({ items: (v as Record<string, unknown>)[o.key] as T[] }));
  }

  async load(): Promise<readonly T[]> {
    let text = '';
    try {
      // A file far larger than the caps allow is set aside unread (security review S3).
      const tooBig = (await stat(this.path)).size > MAX_FILE_BYTES;
      if (!tooBig) text = await readFile(this.path, 'utf8');
      else text = '\0';
    } catch {
      this.items = [];
      return this.items;
    }
    try {
      const parsed = this.schema.safeParse(JSON.parse(text));
      if (parsed.success) {
        this.items = parsed.data.items;
        return this.items;
      }
    } catch {
      // fall through
    }
    this.o.onProblem?.(`${this.o.file} was damaged and was set aside`);
    const stem = this.o.file.replace(/\.json$/, '');
    await rename(this.path, join(this.o.appDataDir, `${stem}.corrupt-${Date.now()}.json`)).catch(() => undefined);
    this.items = [];
    return this.items;
  }

  all(): readonly T[] {
    return this.items;
  }

  /** Replaces the list (newest first; the oldest past `max` are dropped) and writes it. */
  replace(items: readonly T[]): Promise<void> {
    this.items = items.slice(0, this.o.max);
    const body = JSON.stringify({ format: `motionstudio.${this.o.format}`, schemaVersion: 1, savedBy: this.o.appVersion, [this.o.key]: this.items }, null, 2);
    return this.queue.enqueue(this.path, () => writeFileAtomic(this.path, `${body}\n`));
  }

  /** Adds an entry at the top. */
  add(item: T): Promise<void> {
    return this.replace([item, ...this.items]);
  }

  /** Resolves when every queued write has finished (quit waits for it). */
  settled(): Promise<void> {
    return this.queue.settled(this.path);
  }
}
