// Adds the sample cast (DEV-202) from the images main imported: the assets and two ready cut-out characters,
// as one recipe so one undo takes all of it back. The rigs are data in shared/schema/sampleCast.ts.
import type { Draft } from 'immer';
import { SAMPLE_CAST, SAMPLE_FILES, type Asset, type ProjectDocument } from '../schema';
import type { Character } from '../evaluator';

type Recipe = (d: Draft<ProjectDocument>) => void;

/** Why the sample cast cannot be added, or null: its names must be free. */
export function sampleCastProblem(doc: ProjectDocument): string | null {
  const taken = new Set(Object.values(doc.entities.characters).map((c) => c.name.toLowerCase()));
  const clash = SAMPLE_CAST.find((c) => taken.has(c.name.toLowerCase()));
  return clash ? `The project already has a character called “${clash.name}”.` : null;
}

/** `assets` are the imported SAMPLE_FILES, named after their files. Does nothing if one is missing. */
export const addSampleCast =
  (assets: readonly Asset[], newId: (prefix: string) => string): Recipe =>
  (d) => {
    const byName = new Map(assets.map((a) => [a.name, a]));
    if (SAMPLE_FILES.some((f) => !byName.has(f))) return;
    for (const a of assets) d.entities.assets[a.id] = { ...a } as Draft<Asset>;
    for (const spec of SAMPLE_CAST) {
      const partIds = new Map(spec.parts.map((p) => [p.id, newId('part')]));
      const setIds = new Map(spec.swapSets.map((s) => [s.id, newId('set')]));
      const variantIds = new Map(spec.swapSets.flatMap((s) => s.variants.map((v) => [`${s.id}/${v.id}`, newId('var')] as const)));
      const id = newId('ch');
      const character: Character = {
        id,
        name: spec.name,
        kind: 'cutout',
        speakerColor: spec.speakerColor,
        imageAssetId: byName.get(spec.parts[0]!.file!)!.id,
        rig: {
          parts: Object.fromEntries(
            spec.parts.map((p) => {
              const partId = partIds.get(p.id)!;
              return [
                partId,
                {
                  id: partId,
                  name: p.name,
                  ...(p.parentId ? { parentId: partIds.get(p.parentId)! } : {}),
                  ...(p.file ? { assetId: byName.get(p.file)!.id } : {}),
                  ...(p.swapSetId ? { swapSetId: setIds.get(p.swapSetId)! } : {}),
                  pivot: { ...p.pivot },
                  rest: { ...p.rest, rotation: 0, scaleX: 1, scaleY: 1 },
                  ...(p.rotationLimits ? { rotationLimits: { ...p.rotationLimits } } : {}),
                },
              ];
            }),
          ),
          drawOrder: spec.drawOrder.map((p) => partIds.get(p)!),
          swapSets: Object.fromEntries(
            spec.swapSets.map((s) => {
              const setId = setIds.get(s.id)!;
              return [
                setId,
                {
                  id: setId,
                  slot: s.slot,
                  name: s.name,
                  defaultVariantId: variantIds.get(`${s.id}/${s.defaultVariantId}`)!,
                  variants: s.variants.map((v) => ({
                    id: variantIds.get(`${s.id}/${v.id}`)!,
                    name: v.name,
                    assetId: byName.get(v.file)!.id,
                    ...(v.expression ? { expression: v.expression } : {}),
                    ...(v.mouthShape ? { mouthShape: v.mouthShape } : {}),
                  })),
                },
              ];
            }),
          ),
        },
      };
      d.entities.characters[id] = character as Draft<Character>;
    }
  };
