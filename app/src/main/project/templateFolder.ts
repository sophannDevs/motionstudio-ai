// Reads and checks a template folder (PROJ-06 to PROJ-08, DEV-230; DEC-058). The same reader serves the library, an
// import and a new project: a template is checked each time it is used, because anyone may have changed its folder.
import { join } from 'node:path';
import { TEMPLATE_FILE, TEMPLATE_LIMITS, TEMPLATE_THUMB, parseTemplate, type Asset, type Template } from '../../shared/schema';
import { audioHeader } from '../assets/audioProbe';
import { probeImage } from '../assets/probe';
import { PackageRefusal, corrupt, imagesChecker, openPackageFolder, readPlain, reading, type Decodes } from './packageFolder';

export interface OpenTemplate {
  template: Template;
  /**
   * Reads one asset's file and checks its size, checksum and type, and an image's pixel size. A sound's length is not
   * checked here: that takes ffprobe on a file, as for an ordinary import.
   */
  media: (assetId: string) => Promise<{ bytes: Buffer; asset: Asset }>;
  /** The card's picture, checked, or null when the template has none. */
  thumb: () => Promise<Buffer | null>;
}

const isCardPicture = (bytes: Buffer, decodes: Decodes): boolean => {
  const r = probeImage(bytes);
  const side = TEMPLATE_LIMITS.maxThumbSide;
  return r.ok && r.info.mime === 'image/png' && r.info.width <= side && r.info.height <= side && decodes(bytes, r.info.mime) !== false;
};

/** Only the card's picture of a template folder, for the gallery; null when there is none that can be used. */
export async function cardPicture(dir: string, decodes: Decodes): Promise<Buffer | null> {
  const bytes = await readPlain(join(dir, TEMPLATE_THUMB), TEMPLATE_LIMITS.maxThumbBytes, '').catch(() => null);
  return bytes && isCardPicture(bytes, decodes) ? bytes : null;
}

/** Checks the whole folder except the content of its files, which `media` and `thumb` check when they are read. */
export async function openTemplate(dir: string, decodes: Decodes): Promise<OpenTemplate> {
  let name: string | undefined;
  const opened = openPackageFolder<Template>(dir, {
    kind: 'template',
    item: 'A file',
    file: TEMPLATE_FILE,
    maxJsonBytes: TEMPLATE_LIMITS.maxJsonBytes,
    folder: 'media',
    extra: { file: TEMPLATE_THUMB, maxBytes: TEMPLATE_LIMITS.maxThumbBytes },
    parse: (text) => {
      const r = parseTemplate(text);
      if (!r.ok) return r;
      name = r.template.name;
      const { assets } = r.template.content.entities;
      const files = new Map(Object.entries(r.template.media).map(([id, file]) => [id, { file, sizeBytes: assets[id]!.sizeBytes, sha256: assets[id]!.sha256 }]));
      return { ok: true, content: r.template, files };
    },
  });
  const { content: template, read, readExtra } = await opened.catch((e: unknown) => {
    if (e instanceof PackageRefusal && name !== undefined) e.about = name;
    throw e;
  });
  const wrongType = () => corrupt('A file of the template is not the type it says.');
  return {
    template,
    media: (assetId) =>
      reading('template', async () => {
        const { bytes } = await read(assetId);
        const asset = template.content.entities.assets[assetId]!;
        if (asset.kind === 'audio') {
          if (audioHeader(bytes)?.mime !== asset.mime) throw wrongType();
        } else {
          // One image at a time: parseTemplate has added up the pixels of all of them.
          const info = imagesChecker(decodes, 'template', TEMPLATE_LIMITS.maxPixels)(bytes);
          if (info.mime !== asset.mime) throw wrongType();
          // The layout comes from these numbers, so a file of another size would move everything on it.
          const { width, height } = asset.image!;
          if (info.width !== width || info.height !== height) throw corrupt('An image of the template is not the size it says.');
        }
        return { bytes, asset };
      }),
    thumb: () =>
      reading('template', async () => {
        const bytes = await readExtra();
        if (bytes && !isCardPicture(bytes, decodes)) throw corrupt('The template’s card picture cannot be used.');
        return bytes;
      }),
  };
}
