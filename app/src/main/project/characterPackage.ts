// Reads and checks a character package folder (CHAR-13, DEV-213). The folder may come from anyone: nothing in it is
// followed out of it, and every image is checked in the same bytes that are later written.
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, readdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { CHARACTER_PACKAGE_FILE, CHARACTER_PACKAGE_LIMITS, parseCharacterPackage, type CharacterPackage, type ErrorCode } from '../../shared/schema';
import { probeImage, type ImageInfo } from '../assets/probe';

/** Why a package was refused, in words for the user. */
export class PackageRefusal extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly problems: string[] = [],
  ) {
    super(message);
  }
}
const corrupt = (message: string) => new PackageRefusal('E_CORRUPT', message);

export type Decodes = (bytes: Uint8Array, mime: string) => boolean | null;
/** The type of one image, or a refusal; counts its pixels against the package's limit. */
export function imageChecker(decodes: Decodes): (bytes: Uint8Array) => ImageInfo {
  let pixels = 0;
  return (bytes) => {
    const r = probeImage(bytes);
    if (!r.ok) throw corrupt(`An image cannot be used. ${r.reason}`);
    pixels += r.info.width * r.info.height;
    // Counted before decoding, which is what takes the memory.
    if (pixels > CHARACTER_PACKAGE_LIMITS.maxPixels) throw corrupt('The character’s images have too many pixels in all.');
    if (decodes(bytes, r.info.mime) === false) throw corrupt('An image is damaged.');
    return r.info;
  };
}

/** Files that Finder and Explorer leave in folders. They are never read or copied. */
const isClutter = (name: string) => name === '.DS_Store' || name.startsWith('._') || name === 'Thumbs.db' || name === 'desktop.ini';

/** The bytes of a normal file of at most `max` bytes; never follows a link. */
async function readPlain(path: string, max: number, tooLarge: string): Promise<Buffer> {
  // Checked before opening, because opening a pipe or a device can wait or act.
  const seen = await lstat(path);
  if (seen.isSymbolicLink()) throw corrupt('The package has a link in it. Links are not allowed.');
  if (!seen.isFile()) throw corrupt('The package has something in it that is not a normal file.');
  const h = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const st = await h.stat();
    if (!st.isFile()) throw corrupt('The package has something in it that is not a normal file.');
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
async function reading<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (e instanceof PackageRefusal) throw e;
    throw new PackageRefusal('E_IO', 'A file of the character could not be read.');
  }
}

export interface OpenPackage {
  content: CharacterPackage;
  /** Reads one image, checks it against its size, checksum and type, and returns the checked bytes. */
  image: (id: string) => Promise<{ bytes: Buffer; info: ImageInfo; name: string; sha256: string }>;
}

/** Checks the whole folder except the images' content, which `image` checks one at a time. */
export function openCharacterPackage(dir: string, decodes: Decodes): Promise<OpenPackage> {
  return reading(async () => {
    const root = await realpath(dir);
    const isPackage = await lstat(join(root, CHARACTER_PACKAGE_FILE)).then(() => true, () => false);
    if (!isPackage) throw new PackageRefusal('E_NOT_FOUND', 'No MotionStudio character was found in that folder.');
    const raw = await readPlain(join(root, CHARACTER_PACKAGE_FILE), CHARACTER_PACKAGE_LIMITS.maxJsonBytes, 'The character’s description file is larger than 1 MB.');
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    } catch {
      throw corrupt('The character’s description file is damaged.');
    }
    const parsed = parseCharacterPackage(text);
    if (!parsed.ok) throw new PackageRefusal(parsed.code, parsed.message, parsed.problems);
    const content = parsed.package;

    const expected = new Map(Object.values(content.images).map((i) => [i.file.slice('images/'.length), i]));
    for (const e of await readdir(root, { withFileTypes: true })) {
      if (e.name === CHARACTER_PACKAGE_FILE || (e.isFile() && isClutter(e.name))) continue;
      if (e.isSymbolicLink()) throw corrupt('The package has a link in it. Links are not allowed.');
      if (e.name !== 'images' || !e.isDirectory()) throw corrupt('The package has a file or folder that does not belong in it.');
    }
    const folder = join(root, 'images');
    const present = new Set<string>();
    if (await lstat(folder).then(() => true, () => false))
      for (const e of await readdir(folder, { withFileTypes: true })) {
        if (e.isFile() && isClutter(e.name)) continue;
        if (e.isSymbolicLink()) throw corrupt('The package has a link in it. Links are not allowed.');
        if (!e.isFile() || !expected.has(e.name)) throw corrupt('The package has a file or folder that does not belong in it.');
        present.add(e.name);
      }
    for (const [name, i] of expected) {
      if (!present.has(name)) throw corrupt('An image of the character is missing from the package.');
      if ((await lstat(join(folder, name))).size !== i.sizeBytes) throw corrupt('An image does not match the character’s description file.');
    }

    const check = imageChecker(decodes);
    const image: OpenPackage['image'] = (id) =>
      reading(async () => {
        const i = content.images[id]!;
        // The folder is looked at again each time: it must still be a real folder in the package.
        if ((await realpath(folder)) !== folder) throw corrupt('The package has a link in it. Links are not allowed.');
        const bytes = await readPlain(join(root, i.file), i.sizeBytes, 'An image does not match the character’s description file.');
        const sha256 = createHash('sha256').update(bytes).digest('hex');
        if (bytes.byteLength !== i.sizeBytes || sha256 !== i.sha256) throw corrupt('An image does not match the character’s description file.');
        const info = check(bytes);
        if (!i.file.endsWith(`.${info.ext}`)) throw corrupt('An image is not the type its name says.');
        return { bytes, info, name: i.name, sha256 };
      });
    return { content, image };
  });
}
