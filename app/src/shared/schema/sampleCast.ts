// The sample cast (DEV-202): Alex, Mia and a classroom, drawn by scripts/make-fixture-pack.mjs, so the script to
// animation flow can be tried without making art. The files are in app/samples/cast/. This is data only: main
// reads the file list, the renderer builds the characters from the rig. A unit test checks it matches the pack.

export interface SamplePart {
  id: string;
  name: string;
  parentId?: string;
  /** The part's image; a part with a swap set has none. */
  file?: string;
  swapSetId?: string;
  pivot: { x: number; y: number };
  rest: { x: number; y: number };
  rotationLimits?: { min: number; max: number };
}

export interface SampleSwapSet {
  id: string;
  slot: 'expression' | 'mouth';
  name: string;
  defaultVariantId: string;
  variants: { id: string; name: string; file: string; expression?: 'neutral' | 'happy'; mouthShape?: 'rest' | 'AI' }[];
}

export interface SampleCharacter {
  name: string;
  speakerColor: string;
  parts: SamplePart[];
  /** Part ids, back to front. */
  drawOrder: string[];
  swapSets: SampleSwapSet[];
}

export const SAMPLE_BACKGROUND = 'background-classroom.png';

function character(key: string, name: string, speakerColor: string): SampleCharacter {
  const f = (part: string) => `${key}-${part}.png`;
  return {
    name,
    speakerColor,
    parts: [
      { id: 'torso', name: 'Torso', file: f('torso'), pivot: { x: 80, y: 0 }, rest: { x: 0, y: 0 } },
      { id: 'head', name: 'Head', parentId: 'torso', file: f('head'), pivot: { x: 60, y: 116 }, rest: { x: 80, y: 6 }, rotationLimits: { min: -30, max: 30 } },
      { id: 'face', name: 'Face', parentId: 'head', swapSetId: 'expressions', pivot: { x: 60, y: 30 }, rest: { x: 60, y: 56 } },
      { id: 'mouth', name: 'Mouth', parentId: 'head', swapSetId: 'mouths', pivot: { x: 30, y: 20 }, rest: { x: 60, y: 90 } },
      { id: 'arm-left', name: 'Left arm', parentId: 'torso', file: f('arm-left'), pivot: { x: 22, y: 14 }, rest: { x: 14, y: 26 }, rotationLimits: { min: -120, max: 120 } },
      { id: 'arm-right', name: 'Right arm', parentId: 'torso', file: f('arm-right'), pivot: { x: 22, y: 14 }, rest: { x: 146, y: 26 }, rotationLimits: { min: -120, max: 120 } },
      { id: 'leg-left', name: 'Left leg', parentId: 'torso', file: f('leg-left'), pivot: { x: 26, y: 14 }, rest: { x: 52, y: 226 }, rotationLimits: { min: -45, max: 45 } },
      { id: 'leg-right', name: 'Right leg', parentId: 'torso', file: f('leg-right'), pivot: { x: 26, y: 14 }, rest: { x: 108, y: 226 }, rotationLimits: { min: -45, max: 45 } },
    ],
    drawOrder: ['leg-left', 'leg-right', 'arm-left', 'torso', 'head', 'face', 'mouth', 'arm-right'],
    swapSets: [
      {
        id: 'expressions',
        slot: 'expression',
        name: 'Expressions',
        defaultVariantId: 'neutral',
        variants: [
          { id: 'neutral', name: 'Neutral', expression: 'neutral', file: f('face-neutral') },
          { id: 'happy', name: 'Happy', expression: 'happy', file: f('face-happy') },
        ],
      },
      {
        id: 'mouths',
        slot: 'mouth',
        name: 'Mouths',
        defaultVariantId: 'rest',
        variants: [
          { id: 'rest', name: 'Rest', mouthShape: 'rest', file: f('mouth-rest') },
          { id: 'ai', name: 'A/I', mouthShape: 'AI', file: f('mouth-ai') },
        ],
      },
    ],
  };
}

export const SAMPLE_CAST: readonly SampleCharacter[] = [character('alex', 'Alex', '#9DB8FF'), character('mia', 'Mia', '#36CFC0')];

/** Every image of the sample cast, background first. */
export const SAMPLE_FILES: readonly string[] = [
  SAMPLE_BACKGROUND,
  ...SAMPLE_CAST.flatMap((c) => [
    ...c.parts.flatMap((p) => (p.file ? [p.file] : [])),
    ...c.swapSets.flatMap((s) => s.variants.map((v) => v.file)),
  ]),
];
