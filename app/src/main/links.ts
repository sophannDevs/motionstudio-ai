// The fixed external-link table for IPC-04 (SR-06). Only https URLs; the renderer sends an ID.
import type { LinkId } from '../shared/schema';

export const EXTERNAL_LINKS: Readonly<Record<LinkId, string>> = Object.freeze({
  'licence.ofl': 'https://openfontlicense.org/open-font-license-official-text/',
  'licence.electron': 'https://github.com/electron/electron/blob/main/LICENSE',
});

export function resolveLink(id: LinkId): string | null {
  const url = Object.hasOwn(EXTERNAL_LINKS, id) ? EXTERNAL_LINKS[id] : undefined;
  if (!url) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
