import type { ProjectDocument } from '../schema';

export type PictureRole = 'background' | 'character' | 'object';

/** How the project uses its pictures (the Library's filters; ASSET-06, DEV-241). A picture that is not here is not used. */
export function pictureRoles(doc: ProjectDocument): Map<string, ReadonlySet<PictureRole>> {
  const out = new Map<string, Set<PictureRole>>();
  const add = (id: string | undefined, role: PictureRole) => {
    if (id !== undefined) out.set(id, (out.get(id) ?? new Set()).add(role));
  };
  const { layers, clips, characters } = doc.entities;
  const show = (kind: string | undefined, id: string | undefined) => {
    if (kind === 'background' || kind === 'object') add(id, kind);
  };
  for (const l of Object.values(layers)) show(l.kind, l.assetId);
  for (const c of Object.values(clips)) show(layers[c.layerId]?.kind, c.assetId);
  for (const c of Object.values(characters)) {
    add(c.imageAssetId, 'character');
    for (const p of Object.values(c.rig?.parts ?? {})) add(p.assetId, 'character');
    for (const s of Object.values(c.rig?.swapSets ?? {})) for (const v of s.variants) add(v.assetId, 'character');
  }
  return out;
}

/**
 * Layers, clips, audio clips and characters that show an asset: deleting it is refused while they exist, so a
 * delete never leaves a reference the project rules refuse (ASSET-03 AC3, as read on 2026-12-16; DEV-161).
 */
export function assetUses(doc: ProjectDocument, id: string): string[] {
  const uses: string[] = [];
  for (const l of Object.values(doc.entities.layers)) if (l.assetId === id) uses.push(l.name);
  // A clip may show its own image (PROJECT_SCHEMA `clips.assetId`); it is named by its layer.
  for (const c of Object.values(doc.entities.clips))
    if (c.assetId === id) {
      const name = doc.entities.layers[c.layerId]?.name ?? 'a clip';
      if (!uses.includes(name)) uses.push(name);
    }
  for (const c of Object.values(doc.entities.audioClips))
    if (c.source.assetId === id) {
      const name = doc.entities.audioTracks[c.audioTrackId]?.name ?? 'an audio track';
      if (!uses.includes(name)) uses.push(name);
    }
  for (const c of Object.values(doc.entities.characters)) {
    if (c.imageAssetId === id) uses.push(c.name);
    for (const p of Object.values(c.rig?.parts ?? {})) if (p.assetId === id) uses.push(`${c.name} · ${p.name}`);
    for (const s of Object.values(c.rig?.swapSets ?? {})) if (s.variants.some((v) => v.assetId === id)) uses.push(`${c.name} · ${s.name}`);
  }
  for (const t of Object.values(doc.entities.takes)) if (t.audioAssetId === id) uses.push(`Voice take ${t.n}`);
  return uses;
}
