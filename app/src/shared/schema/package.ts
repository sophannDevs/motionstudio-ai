// What every shared folder has in common (DEV-213, DEV-230; DEC-056, DEC-058): a description file with its own format
// name and version. The file may come from anywhere, so its size, JSON, keys, format and version are checked here
// before its content is looked at. Main reads the folder itself (main/project/packageFolder.ts).
import { utf8Bytes } from './app';

export type PackageKind = 'character' | 'template';

/** Why a description was refused, in words for the user; `problems` say where. */
export type PackageRefused = { ok: false; code: 'E_NEWER_VERSION' | 'E_CORRUPT'; message: string; problems: string[] };
export const refusePackage = (message: string, problems: string[] = []): PackageRefused => ({
  ok: false,
  code: 'E_CORRUPT',
  message,
  problems: problems.slice(0, 5).map((p) => p.slice(0, 200)),
});
export const newerPackage = (kind: PackageKind): PackageRefused => ({
  ok: false,
  code: 'E_NEWER_VERSION',
  message: `This ${kind} was made by a newer version of MotionStudio AI.`,
  problems: [],
});

/** Schema issues as short lines for the log. */
export const issueLines = (issues: readonly { path: readonly PropertyKey[]; message: string }[]): string[] =>
  issues.map((i) => `${i.path.map(String).join('.') || '(file)'}: ${i.message}`);

/** Names Windows keeps for devices, which no file or folder may have. */
export const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/** Whether JSON text may hold more than `max` values: each one follows a comma or opens a list or an object. */
function moreValuesThan(text: string, max: number): boolean {
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if ((c === 0x2c || c === 0x5b || c === 0x7b) && ++n > max) return true;
  }
  return false;
}

/** The text of a description file as JSON: size, JSON, format, forbidden keys, then version. Its shape is not checked yet. */
export function readPackageText(
  text: string,
  { kind, format, version, maxBytes, maxValues }: { kind: PackageKind; format: string; version: number; maxBytes: number; maxValues?: number },
): { ok: true; raw: unknown } | PackageRefused {
  if (utf8Bytes(text) > maxBytes) return refusePackage(`The ${kind}’s description file is larger than ${maxBytes / 1024 / 1024} MB.`);
  // Before parsing, which is what takes the memory.
  if (maxValues !== undefined && moreValuesThan(text, maxValues)) return refusePackage(`The ${kind} is too large for this app.`);
  let forbidden = false;
  let raw: unknown;
  try {
    raw = JSON.parse(text, (key: string, value: unknown) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') forbidden = true;
      return value;
    });
  } catch {
    return refusePackage(`The ${kind}’s description file is damaged.`);
  }
  const head = (typeof raw === 'object' && raw !== null ? raw : {}) as { format?: unknown; version?: unknown };
  if (head.format !== format) return refusePackage(`This folder is not a MotionStudio ${kind}.`);
  if (forbidden) return refusePackage(`The ${kind}’s description file has a field that is not allowed.`);
  if (typeof head.version === 'number' && head.version > version) return newerPackage(kind);
  return { ok: true, raw };
}

/** A safe folder name for something the user named. Unlike a project's, the name may hold any character. */
export function packageFolderName(name: string, suffix: string, fallback: string): string {
  const edges = (s: string) => s.replace(/^[\s.]+|[\s.]+$/g, '');
  const clean = edges(name.normalize('NFC').replace(/[<>:"/\\|?*\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu, '-'));
  // File names are limited to 255 bytes on some disks, and one Khmer letter takes three.
  let short = '';
  for (const ch of clean) {
    if (utf8Bytes(short + ch) > 200) break;
    short += ch;
  }
  short = edges(short) || fallback;
  if (WINDOWS_DEVICE.test(short)) short = `${fallback} ${short}`;
  return `${short}${suffix}`;
}
