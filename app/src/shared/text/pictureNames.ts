// What a picture's file name says about it (ASSET-06, DEV-241): "alex-happy.png" suggests Alex and Happy. The word
// list is short and English [A]. These are suggestions: the user sees each one, marked, and can change it.

export type PictureUse = 'expression' | 'mouth' | 'pose' | 'part';

/** The app's eight expressions, by the words people use for them. */
const FACES: Record<string, string> = {
  neutral: 'Neutral', normal: 'Neutral', happy: 'Happy', smile: 'Happy', smiling: 'Happy', sad: 'Sad', surprised: 'Surprised', surprise: 'Surprised', shocked: 'Surprised',
  angry: 'Angry', mad: 'Angry', thinking: 'Thinking', think: 'Thinking', serious: 'Serious', wink: 'Wink', winking: 'Wink',
};
/** Other expressions, kept by their own name. */
const OTHER_FACES = new Set(['scared', 'afraid', 'crying', 'laughing', 'tired', 'sleepy', 'confused', 'worried', 'shy', 'excited', 'bored', 'proud', 'embarrassed']);
const MOUTHS = new Set(['mouth', 'lips']);
const SHAPES: Record<string, string> = {
  rest: 'Rest', closed: 'Rest', shut: 'Rest', ai: 'AI', a: 'AI', i: 'AI', open: 'AI', e: 'E', o: 'O', u: 'U', mbp: 'MBP', m: 'MBP', b: 'MBP', p: 'MBP', fv: 'FV', f: 'FV', v: 'FV',
};
const POSES = new Set(['pose', 'walk', 'walking', 'run', 'running', 'sit', 'sitting', 'stand', 'standing', 'jump', 'jumping', 'wave', 'waving', 'point', 'pointing', 'dance', 'dancing', 'sleep', 'sleeping', 'kneel', 'kneeling']);
const PARTS = new Set(['head', 'hair', 'body', 'torso', 'neck', 'arm', 'forearm', 'hand', 'leg', 'thigh', 'shin', 'foot', 'eye', 'eyes', 'brow', 'brows', 'eyebrow', 'eyebrows', 'ear', 'nose', 'tail', 'hat']);
/** Only when nothing else is said: "back arm" is an arm. */
const VIEWS = new Set(['front', 'back', 'side']);
/** Words that cameras and picture tools put into file names. */
const NO_NAME = new Set(['img', 'image', 'images', 'photo', 'picture', 'pic', 'screenshot', 'file', 'untitled', 'generated', 'chatgpt', 'gemini', 'dall', 'midjourney']);

const known = (w: string) => Object.hasOwn(FACES, w) || [OTHER_FACES, MOUTHS, POSES, PARTS, VIEWS, NO_NAME].some((s) => s.has(w)) || /^\p{N}/u.test(w);

/** "AlexHappy_02.png" → alex, happy, 02. The "(clear)" of a cleared picture (DEV-242) is not one of its words. */
function words(name: string): string[] {
  const text = name.replace(/\.[A-Za-z0-9]+$/, '').replace(/ \(clear\)$/, '').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');
  return text.toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];
}
const capital = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);

/** Where the name starts among the words, or -1. */
function placeOf(name: string, inWords: readonly string[]): number {
  const w = words(name);
  return w.length === 0 ? -1 : inWords.findIndex((_, i) => w.every((x, j) => inWords[i + j] === x));
}

/** The character a file name speaks of; the longest name wins ("Teacher Kim" before "Kim"). */
export function characterIn(fileName: string, names: readonly string[]): string | null {
  const w = words(fileName);
  return names.filter((n) => placeOf(n, w) >= 0).sort((a, b) => b.length - a.length)[0] ?? null;
}

/** The words of a file name without the character's own name. */
function wordsBeside(characterName: string, fileName: string): string[] {
  const all = words(fileName);
  const at = placeOf(characterName, all);
  return at < 0 ? all : all.filter((_, i) => i < at || i >= at + words(characterName).length);
}

/** A name for the pose or body part in the picture, from its file name; '' when that says nothing ("IMG_2041"). */
export function ownWords(fileName: string, characterName: string): string {
  const rest = wordsBeside(characterName, fileName);
  return rest.every((w) => NO_NAME.has(w) || /^\p{N}/u.test(w)) ? '' : capital(rest.join(' '));
}

/** What the picture may be, and its label; the character's own name is left out of it. Null: the name does not say. */
export function suggestUse(fileName: string, characterName: string): { use: PictureUse; label: string } | null {
  const rest = wordsBeside(characterName, fileName);
  const label = capital(rest.join(' '));
  const has = (set: ReadonlySet<string>) => rest.some((w) => set.has(w));
  if (has(MOUTHS)) return { use: 'mouth', label: rest.flatMap((w) => (Object.hasOwn(SHAPES, w) ? [SHAPES[w]!] : []))[0] ?? '' };
  // "happy walk" shows the whole body, so it is a pose.
  if (has(POSES)) return { use: 'pose', label };
  const face = rest.find((w) => Object.hasOwn(FACES, w) || OTHER_FACES.has(w));
  if (face) return { use: 'expression', label: FACES[face] ?? capital(face) };
  if (has(PARTS)) return { use: 'part', label };
  if (has(VIEWS)) return { use: 'pose', label };
  return null;
}

/** A name for a new character: what most of the file names start with, or ''. */
export function nameFrom(fileNames: readonly string[]): string {
  const count = new Map<string, number>();
  for (const f of fileNames) {
    const w = words(f);
    const end = w.findIndex(known);
    const name = w.slice(0, end < 0 ? w.length : end).map(capital).join(' ');
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}
