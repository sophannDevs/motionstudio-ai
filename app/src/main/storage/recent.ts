// recent.json (DATABASE_SCHEMA §5.2): newest first, at most 50. Missing projects stay listed until removed.
import { randomBytes } from 'node:crypto';
import { readFile, rename, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { z } from 'zod';
import type { RecentView } from '../../shared/schema';
import { WriteQueue, writeFileAtomic } from './atomic';

const MAX_ENTRIES = 50;
const EntrySchema = z.strictObject({
  recentId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  projectId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  path: z.string().min(1).max(4096),
  name: z.string().max(255),
  openedAt: z.iso.datetime(),
});
export type RecentEntry = z.infer<typeof EntrySchema>;
const StoreSchema = z.strictObject({
  format: z.literal('motionstudio.recent'),
  schemaVersion: z.literal(1),
  savedBy: z.string().max(40),
  entries: z.array(EntrySchema).max(MAX_ENTRIES),
});

export class RecentStore {
  private entries: RecentEntry[] = [];
  private readonly queue = new WriteQueue();
  private readonly file: string;

  constructor(
    appDataDir: string,
    private readonly appVersion: string,
    private readonly onProblem: (msg: string) => void = () => undefined,
  ) {
    this.file = join(appDataDir, 'recent.json');
  }

  /** Loads the store. A damaged file is set aside as recent.corrupt-<time>.json and the list starts empty (§6). */
  async load(): Promise<void> {
    let text: string;
    try {
      text = await readFile(this.file, 'utf8');
    } catch {
      this.entries = [];
      return;
    }
    try {
      const parsed = StoreSchema.safeParse(JSON.parse(text));
      if (parsed.success) {
        this.entries = parsed.data.entries;
        return;
      }
    } catch {
      // fall through
    }
    this.onProblem('recent.json was damaged and was set aside');
    await rename(this.file, join(this.file, '..', `recent.corrupt-${Date.now()}.json`)).catch(() => undefined);
    this.entries = [];
  }

  private persist(): Promise<void> {
    const body = JSON.stringify(
      { format: 'motionstudio.recent', schemaVersion: 1, savedBy: this.appVersion, entries: this.entries },
      null,
      2,
    );
    return this.queue.enqueue(this.file, () => writeFileAtomic(this.file, `${body}\n`));
  }

  all(): readonly RecentEntry[] {
    return this.entries;
  }

  get(recentId: string): RecentEntry | undefined {
    return this.entries.find((e) => e.recentId === recentId);
  }

  /** Adds or refreshes the entry for a project folder and moves it to the top. */
  async touch(projectId: string, path: string, name: string, now: string): Promise<RecentEntry> {
    const existing = this.entries.find((e) => e.path === path);
    const entry: RecentEntry = { recentId: existing?.recentId ?? `r-${randomBytes(8).toString('hex')}`, projectId, path, name, openedAt: now };
    this.entries = [entry, ...this.entries.filter((e) => e !== existing)].slice(0, MAX_ENTRIES);
    await this.persist();
    return entry;
  }

  async update(recentId: string, patch: Partial<Pick<RecentEntry, 'path' | 'name' | 'projectId'>>): Promise<RecentEntry | undefined> {
    const i = this.entries.findIndex((e) => e.recentId === recentId);
    const cur = this.entries[i];
    if (!cur) return undefined;
    const next = { ...cur, ...patch };
    this.entries[i] = next;
    await this.persist();
    return next;
  }

  async remove(recentId: string): Promise<boolean> {
    const before = this.entries.length;
    this.entries = this.entries.filter((e) => e.recentId !== recentId);
    if (this.entries.length === before) return false;
    await this.persist();
    return true;
  }

  /** What the renderer may see: no absolute paths (IPC_SPEC §6). */
  async views(hidden: ReadonlySet<string> = new Set()): Promise<RecentView[]> {
    const out: RecentView[] = [];
    for (const e of this.entries) {
      if (hidden.has(e.recentId)) continue;
      let status: RecentView['status'] = 'ok';
      try {
        await stat(join(e.path, 'project.json'));
      } catch {
        status = 'missing';
      }
      out.push({ recentId: e.recentId, projectId: e.projectId, name: e.name, folderName: basename(e.path), openedAt: e.openedAt, status });
    }
    return out;
  }
}

export function viewOf(e: RecentEntry, status: RecentView['status'] = 'ok'): RecentView {
  return { recentId: e.recentId, projectId: e.projectId, name: e.name, folderName: basename(e.path), openedAt: e.openedAt, status };
}
