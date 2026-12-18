// Partial export files left by a run that stopped (DATABASE_SCHEMA §5.5, ARCHITECTURE §9; DEV-111). Their paths
// come from tasks-history.json, a file a user or another program could edit, so only a path whose name is one the
// export job creates (`.<output name>.<22-character job ID>.partial`, job.ts) is ever deleted.
import { rm } from 'node:fs/promises';
import { basename, isAbsolute } from 'node:path';

const PARTIAL_NAME = /^\..+\.[A-Za-z0-9_-]{22}\.partial$/;

export function isPartialPath(path: string): boolean {
  return typeof path === 'string' && isAbsolute(path) && !path.includes('\0') && PARTIAL_NAME.test(basename(path));
}

/** Deletes the partial files named; returns how many paths were refused. Missing files are not an error. */
export async function removePartials(paths: readonly string[], remove: (p: string) => Promise<void> = (p) => rm(p, { force: true })): Promise<number> {
  let refused = 0;
  for (const p of paths) {
    if (!isPartialPath(p)) {
      refused++;
      continue;
    }
    await remove(p).catch(() => undefined);
  }
  return refused;
}
