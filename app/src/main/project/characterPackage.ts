// Reads and checks a character package folder (CHAR-13, DEV-213). What it shares with a template is in packageFolder.ts.
import { CHARACTER_PACKAGE_FILE, CHARACTER_PACKAGE_LIMITS, parseCharacterPackage, type CharacterPackage } from '../../shared/schema';
import type { ImageInfo } from '../assets/probe';
import { corrupt, imagesChecker, openPackageFolder, reading, type Decodes } from './packageFolder';

export { PackageRefusal } from './packageFolder';

/** The type of one image, or a refusal; counts its pixels against a character's limit. */
export const imageChecker = (decodes: Decodes) => imagesChecker(decodes, 'character', CHARACTER_PACKAGE_LIMITS.maxPixels);

export interface OpenPackage {
  content: CharacterPackage;
  /** Reads one image, checks it against its size, checksum and type, and returns the checked bytes. */
  image: (id: string) => Promise<{ bytes: Buffer; info: ImageInfo; name: string; sha256: string }>;
}

/** Checks the whole folder except the images' content, which `image` checks one at a time. */
export async function openCharacterPackage(dir: string, decodes: Decodes): Promise<OpenPackage> {
  const { content, read } = await openPackageFolder<CharacterPackage>(dir, {
    kind: 'character',
    item: 'An image',
    file: CHARACTER_PACKAGE_FILE,
    maxJsonBytes: CHARACTER_PACKAGE_LIMITS.maxJsonBytes,
    folder: 'images',
    parse: (text) => {
      const r = parseCharacterPackage(text);
      return r.ok ? { ok: true, content: r.package, files: new Map(Object.entries(r.package.images)) } : r;
    },
  });
  const check = imageChecker(decodes);
  return {
    content,
    image: (id) =>
      reading('character', async () => {
        const { bytes, sha256 } = await read(id);
        const i = content.images[id]!;
        const info = check(bytes);
        if (!i.file.endsWith(`.${info.ext}`)) throw corrupt('An image is not the type its name says.');
        return { bytes, info, name: i.name, sha256 };
      }),
  };
}
