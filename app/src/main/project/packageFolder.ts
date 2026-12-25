// Reads a shared folder: a character (DEV-213) or a template (DEV-230). The folder may come from anyone: nothing in it
// is followed out of it, and every file is checked in the same bytes that are later written.
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, readdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import type { ErrorCode, PackageKind, PackageRefused } from '../../shared/schema';
import { probeImage, type ImageInfo } from '../assets/probe';

/** Why a package was refused, in words for the user. */
export class PackageRefusal extends Error {
  /** The package's own name, when its description could be read and something else was wrong. */
  about?: string;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly problems: string[] = [],
  ) {
    super(message);
  }
}
export const corrupt = (message: string) => new PackageRefusal('E_CORRUPT', message);
const LINK = 'The package has a link in it. Links are not allowed.';
const STRANGER = 'The package has a file or folder that does not belong in it.';
const NOT_PLAIN = 'The package has something in it that is not a normal file.';

export type Decodes = (bytes: Uint8Array, mime: string) => boolean | null;
/** The type of one image, or a refusal; counts its pixels against the package's limit. */
export function imagesChecker(decodes: Decodes, kind: PackageKind, maxPixels: number): (bytes: Uint8Array) => ImageInfo {
  let pixels = 0;
  return (bytes) => {
    const r = probeImage(bytes);
    if (!r.ok) throw corrupt(`An image cannot be used. ${r.reason}`);
    pixels += r.info.width * r.info.height;
    // Counted before decoding, which is what takes the memory.
    if (pixels > maxPixels) throw corrupt(`The ${kind}’s images have too many pixels in all.`);
    if (decodes(bytes, r.info.mime) === false) throw corrupt('An image is damaged.');
    return r.info;
  };
}

/** Files that Finder and Explorer leave in folders. They are never read or copied. */
const isClutter = (name: string) => name === '.DS_Store' || name.startsWith('._') || name === 'Thumbs.db' || name === 'desktop.ini';

/** The bytes of a normal file of at most `max` bytes; never follows a link. */
export async function readPlain(path: string, max: number, tooLarge: string): Promise<Buffer> {
  // Checked before opening, because opening a pipe or a device can wait or act.
  const seen = await lstat(path);
  if (seen.isSymbolicLink()) throw corrupt(LINK);
  if (!seen.isFile()) throw corrupt(NOT_PLAIN);
  const h = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const st = await h.stat();
    if (!st.isFile()) throw corrupt(NOT_PLAIN);
    if (st.size > max) throw corrupt(tooLarge);
    const buf = Buffer.alloc(st.size);
    let at = 0;
    while (at < buf.length) {
      const { bytesRead } = await h.read(buf, at, buf.length - at, at);
      if (bytesRead === 0) break;
      at += bytesRead;
    }
    return buf.subarray(0, at);
  } finally {
    await h.close();
  }
}

/** File-system errors while reading a package; the project's own messages speak of writing. */
export async function reading<T>(kind: PackageKind, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (e instanceof PackageRefusal) throw e;
    throw new PackageRefusal('E_IO', `A file of the ${kind} could not be read.`);
  }
}

/** One file the description lists. `file` is its path in the package, always `<folder>/<name>`. */
export interface ListedFile {
  file: string;
  sizeBytes: number;
  sha256: string;
}

export interface PackageLayout<T> {
  kind: PackageKind;
  /** What the files are called in messages: "An image", "A file". */
  item: string;
  /** The description file. */
  file: string;
  maxJsonBytes: number;
  /** The one folder that holds the listed files. */
  folder: string;
  /** One more file that may lie beside the description, and its largest size. */
  extra?: { file: string; maxBytes: number };
  /** Checks the description, and lists its files by ID. */
  parse: (text: string) => { ok: true; content: T; files: ReadonlyMap<string, ListedFile> } | PackageRefused;
}

export interface OpenFolder<T> {
  content: T;
  /** Reads one listed file and checks it against its size and checksum. What is in it is for the caller to check. */
  read: (id: string) => Promise<{ bytes: Buffer; sha256: string }>;
  /** The extra file's bytes, or null when there is none. */
  readExtra: () => Promise<Buffer | null>;
}

/** Checks the whole folder except the files' content, which `read` checks one at a time. */
export function openPackageFolder<T>(dir: string, layout: PackageLayout<T>): Promise<OpenFolder<T>> {
  const { kind, extra } = layout;
  const mismatch = `${layout.item} does not match the ${kind}’s description file.`;
  return reading(kind, async () => {
    const root = await realpath(dir);
    const isPackage = await lstat(join(root, layout.file)).then(() => true, () => false);
    if (!isPackage) throw new PackageRefusal('E_NOT_FOUND', `No MotionStudio ${kind} was found in that folder.`);
    const raw = await readPlain(join(root, layout.file), layout.maxJsonBytes, `The ${kind}’s description file is larger than ${layout.maxJsonBytes / 1024 / 1024} MB.`);
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    } catch {
      throw corrupt(`The ${kind}’s description file is damaged.`);
    }
    const parsed = layout.parse(text);
    if (!parsed.ok) throw new PackageRefusal(parsed.code, parsed.message, parsed.problems);
    const { content, files } = parsed;

    const expected = new Map([...files.values()].map((i) => [i.file.slice(layout.folder.length + 1), i]));
    let hasExtra = false;
    for (const e of await readdir(root, { withFileTypes: true })) {
      if (e.name === layout.file || (e.isFile() && isClutter(e.name))) continue;
      if (e.isSymbolicLink()) throw corrupt(LINK);
      if (extra && e.name === extra.file && e.isFile()) hasExtra = true;
      else if (e.name !== layout.folder || !e.isDirectory()) throw corrupt(STRANGER);
    }
    const folder = join(root, layout.folder);
    const present = new Set<string>();
    if (await lstat(folder).then(() => true, () => false))
      for (const e of await readdir(folder, { withFileTypes: true })) {
        if (e.isFile() && isClutter(e.name)) continue;
        if (e.isSymbolicLink()) throw corrupt(LINK);
        if (!e.isFile() || !expected.has(e.name)) throw corrupt(STRANGER);
        present.add(e.name);
      }
    for (const [name, i] of expected) {
      if (!present.has(name)) throw corrupt(`${layout.item} of the ${kind} is missing from the package.`);
      if ((await lstat(join(folder, name))).size !== i.sizeBytes) throw corrupt(mismatch);
    }

    return {
      content,
      read: (id) =>
        reading(kind, async () => {
          const i = files.get(id);
          if (!i) throw new PackageRefusal('E_NOT_FOUND', `${layout.item} of the ${kind} is missing from the package.`);
          // The folder is looked at again each time: it must still be a real folder in the package.
          if ((await realpath(folder)) !== folder) throw corrupt(LINK);
          const bytes = await readPlain(join(root, i.file), i.sizeBytes, mismatch);
          const sha256 = createHash('sha256').update(bytes).digest('hex');
          if (bytes.byteLength !== i.sizeBytes || sha256 !== i.sha256) throw corrupt(mismatch);
          return { bytes, sha256 };
        }),
      readExtra: () =>
        reading(kind, async () => (extra && hasExtra ? readPlain(join(root, extra.file), extra.maxBytes, `The ${kind}’s ${extra.file} is too large.`) : null)),
    };
  });
}
