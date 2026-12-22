import type { ProjectDocument } from '../schema';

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
