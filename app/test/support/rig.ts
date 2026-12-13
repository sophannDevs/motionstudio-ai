// A cut-out character fixture for DEV-032: five parts in a small hierarchy, with a mouth swap set.
//   torso (root) ─ head ─ mouth (swap set: rest, AI)
//                └ arm ─ hand
// Draw order, back to front: arm, hand, torso, head, mouth. Each part image is a solid colour, so a pixel
// tells which part is on top there.
import type { ProjectDocument } from '../../src/shared/schema';
import { projectDuration } from '../../src/shared/time';

export type Character = ProjectDocument['entities']['characters'][string];
type Part = NonNullable<Character['rig']>['parts'][string];

/** Part image sizes in pixels, and the colours the tests draw them in. */
export const PART_IMAGES = {
  torso: { w: 160, h: 240, rgb: [220, 40, 40] },
  head: { w: 120, h: 120, rgb: [40, 180, 60] },
  arm: { w: 40, h: 140, rgb: [40, 70, 220] },
  hand: { w: 40, h: 60, rgb: [240, 200, 30] },
  mouthRest: { w: 60, h: 20, rgb: [250, 250, 250] },
  mouthOpen: { w: 60, h: 40, rgb: [20, 20, 20] },
} as const;
export type PartImageName = keyof typeof PART_IMAGES;

/** A five-part cut-out character whose part images are the given asset IDs. */
export function cutoutCharacter(id: string, name: string, assets: Record<PartImageName, string>): Character {
  const part = (pid: string, o: Partial<Part>): Part => ({
    id: `${id}_${pid}`,
    name: pid,
    pivot: { x: 0, y: 0 },
    rest: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 },
    ...o,
  });
  const p = (pid: string) => `${id}_${pid}`;
  const parts = [
    // The torso's pivot is its top centre; the rig origin is at the neck.
    part('torso', { assetId: assets.torso, pivot: { x: 80, y: 0 } }),
    // The head sits on the neck, pivot at its bottom centre.
    part('head', { parentId: p('torso'), assetId: assets.head, pivot: { x: 60, y: 120 } }),
    // The mouth is near the bottom of the head.
    part('mouth', { parentId: p('head'), swapSetId: p('mouths'), pivot: { x: 30, y: 10 }, rest: { x: 60, y: 95, rotation: 0, scaleX: 1, scaleY: 1 } }),
    // The arm hangs from the right shoulder, pivot at its top centre; limits -90..120 degrees.
    part('arm', { parentId: p('torso'), assetId: assets.arm, pivot: { x: 20, y: 0 }, rest: { x: 150, y: 10, rotation: 0, scaleX: 1, scaleY: 1 }, rotationLimits: { min: -90, max: 120 } }),
    // The hand hangs from the arm's lower end.
    part('hand', { parentId: p('arm'), assetId: assets.hand, pivot: { x: 20, y: 0 }, rest: { x: 20, y: 140, rotation: 0, scaleX: 1, scaleY: 1 } }),
  ];
  return {
    id,
    name,
    kind: 'cutout',
    speakerColor: '#7c5cff',
    rig: {
      parts: Object.fromEntries(parts.map((x) => [x.id, x])),
      drawOrder: [p('arm'), p('hand'), p('torso'), p('head'), p('mouth')],
      swapSets: {
        [p('mouths')]: {
          id: p('mouths'),
          slot: 'mouth',
          name: 'Mouths',
          defaultVariantId: p('rest'),
          variants: [
            { id: p('rest'), name: 'rest', assetId: assets.mouthRest, mouthShape: 'rest' },
            { id: p('AI'), name: 'AI', assetId: assets.mouthOpen, mouthShape: 'AI', offset: { x: 0, y: -10 } },
          ],
        },
      },
    },
  };
}

/**
 * Adds the character and a character layer (front-most, after the camera) with a clip over the whole project. `keys` are extra
 * key tracks on the layer, such as `part.<id>.rotation` or `swap.<setId>`.
 */
export function addCharacterLayer(
  doc: ProjectDocument,
  ch: Character,
  at: { x: number; y: number },
  keys: ProjectDocument['entities']['layers'][string]['anim'] = {},
): string {
  doc.entities.characters[ch.id] = ch;
  const layerId = `L_${ch.id}`;
  doc.entities.layers[layerId] = {
    id: layerId,
    name: ch.name,
    kind: 'character',
    characterId: ch.id,
    visible: true,
    locked: false,
    base: { x: at.x, y: at.y },
    anim: keys,
    blendMode: 'normal',
  };
  // Front-most after the camera, which must stay first.
  doc.order.visualRoot.splice(1, 0, layerId);
  const clipId = `C_${ch.id}`;
  doc.entities.clips[clipId] = { id: clipId, layerId, start: 0, duration: projectDuration(doc) };
  return layerId;
}
