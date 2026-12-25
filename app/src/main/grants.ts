// File grants (IPC_SPEC §6): main keeps the real path; the renderer only holds a random token.
import { randomBytes } from 'node:crypto';
import { basename } from 'node:path';
import type { Grant } from '../shared/schema';

interface Entry {
  path: string;
  windowId: number;
  kind: Grant['kind'];
  purpose: Grant['purpose'];
}

export function newToken(): string {
  return randomBytes(16).toString('base64url'); // 128 bits, 22 characters
}

export class GrantStore {
  private readonly table = new Map<string, Entry>();

  issue(windowId: number, path: string, kind: Grant['kind'], purpose: Grant['purpose']): Grant {
    const token = newToken();
    this.table.set(token, { path, windowId, kind, purpose });
    return { token, kind, purpose, displayName: (basename(path) || path).slice(0, 255) }; // GrantSchema's limit
  }

  /** True if the token exists for this window and purpose; does not consume it. */
  valid(grant: Grant, windowId: number, purposes: readonly Grant['purpose'][]): boolean {
    const e = this.table.get(grant.token);
    return !!e && e.windowId === windowId && e.kind === grant.kind && e.purpose === grant.purpose && purposes.includes(e.purpose);
  }

  /** Returns the path and consumes single-use grants (openFile, saveFile, and the character folders). */
  take(grant: Grant, windowId: number, purposes: readonly Grant['purpose'][]): string | null {
    if (!this.valid(grant, windowId, purposes)) return null;
    const e = this.table.get(grant.token);
    if (!e) return null;
    if (e.kind !== 'folder' || e.purpose === 'characterExport' || e.purpose === 'characterImport') this.table.delete(grant.token);
    return e.path;
  }

  /** Files offered to a project that was closed are not kept: an import may leave hundreds unused (DEV-240). */
  dropImports(windowId: number): void {
    for (const [t, e] of this.table) if (e.windowId === windowId && (e.purpose === 'import' || e.purpose === 'importCopy')) this.table.delete(t);
  }

  /** All grants die with their window (§6). */
  dropWindow(windowId: number): void {
    for (const [t, e] of this.table) if (e.windowId === windowId) this.table.delete(t);
  }

  get size(): number {
    return this.table.size;
  }
}
