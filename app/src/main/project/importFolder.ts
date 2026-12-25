// What an import may take from a folder the user chose (IPC-54; ASSET-05, DEV-240): the pictures and sounds directly
// inside it. Links are never followed and folders inside it are never opened; both are counted, and so is every other
// file, so the message can name what was left out. The file's header still decides what a file really is (readMedia).
import { opendir } from 'node:fs/promises';
import { extname, join } from 'node:path';

/** The endings the file dialog and the folder import offer, without the dot (ASSET_ENGINE §1). */
export const IMAGE_ENDINGS = ['png', 'jpg', 'jpeg', 'webp'];
export const AUDIO_ENDINGS = ['wav', 'mp3', 'ogg', 'flac'];
const ENDINGS = new Set([...IMAGE_ENDINGS, ...AUDIO_ENDINGS].map((e) => `.${e}`));
/**
 * Files that macOS and Windows put in folders by themselves, such as "._alex.png" beside alex.png on some drives. The
 * user did not make them and mostly cannot see them, so a message about them would only puzzle.
 */
const SYSTEM = /^(\.DS_Store|\._.*|Icon\r|Thumbs\.db|desktop\.ini)$/i;

export interface FolderFiles {
  /** Full paths, for main only, in name order ("2" before "10"); empty when there are more than `max`. */
  files: string[];
  /** How many pictures and sounds there are, also when there are more than `max`. */
  total: number;
  others: number;
  links: number;
  folders: number;
}

/** Reads the folder entry by entry, so that a very large one is counted without being held. Throws the file-system error when it cannot be read. */
export async function listImportFolder(dir: string, max: number): Promise<FolderFiles> {
  const out = { total: 0, others: 0, links: 0, folders: 0 };
  const names: string[] = [];
  for await (const e of await opendir(dir)) {
    if (e.isSymbolicLink()) out.links++;
    else if (e.isDirectory()) out.folders++;
    else if (SYSTEM.test(e.name)) continue;
    else if (!e.isFile() || !ENDINGS.has(extname(e.name).toLowerCase())) out.others++;
    else if (++out.total <= max) names.push(e.name);
  }
  if (out.total > max) return { files: [], ...out };
  const order = new Intl.Collator('en', { numeric: true });
  names.sort((a, b) => order.compare(a, b));
  return { files: names.map((n) => join(dir, n)), ...out };
}
