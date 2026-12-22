#!/usr/bin/env node
// The fixture pack for the M8 end-to-end scenario (DEV-002; MVP_SCOPE §4; MR-10). Everything in it is drawn or
// synthesised here, so the pack is the project's own work and can be committed (see the README it writes).
// The output is deterministic. Run `pnpm fixtures` from app/ to rewrite e2e/fixtures/pack/; the unit test
// test/unit/fixturePack.test.ts checks that the committed files still match this script.
// Characters and lines follow the approved design data (design/docs/MOCK_DATA_SPEC.md: cast colours, cues 1 and 2).
import { deflateSync } from 'node:zlib';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../e2e/fixtures/pack');

// ---- PNG (RGBA, 8 bits, no filtering) ----

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
/** The PNG of a raster: IHDR, one IDAT with every row unfiltered, IEND. */
export function encodePng(r) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(r.w, 0);
  ihdr.writeUInt32BE(r.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(r.h * (1 + r.w * 4));
  for (let y = 0; y < r.h; y++) Buffer.from(r.px.buffer, y * r.w * 4, r.w * 4).copy(raw, y * (1 + r.w * 4) + 1);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array()),
  ]);
}

// ---- Drawing: hard edges only, so every part keeps exact colours for pixel checks ----

const rgb = (hex, a = 255) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), a];
const CLEAR = [0, 0, 0, 0];

class Raster {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h * 4);
  }
  /** Paints every pixel of the box whose centre passes the test. */
  fill(x0, y0, x1, y1, inside, c) {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(this.h, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(this.w, Math.ceil(x1)); x++)
        if (inside(x + 0.5, y + 0.5)) this.px.set(c, (y * this.w + x) * 4);
  }
  rect(x0, y0, x1, y1, c) {
    this.fill(x0, y0, x1, y1, () => true, c);
  }
  ellipse(cx, cy, rx, ry, c, keep = () => true) {
    this.fill(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && keep(x, y), c);
  }
  roundRect(x0, y0, x1, y1, r, c) {
    const inside = (x, y) => {
      const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
      const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
      return dx * dx + dy * dy <= r * r;
    };
    this.fill(x0, y0, x1, y1, inside, c);
  }
  /** A filled shape with an outline `t` pixels wide: the outline colour first, then the fill inset by `t`. */
  outlinedRoundRect(x0, y0, x1, y1, r, t, line, c) {
    this.roundRect(x0, y0, x1, y1, r, line);
    this.roundRect(x0 + t, y0 + t, x1 - t, y1 - t, Math.max(0, r - t), c);
  }
}

// ---- The characters (design cast: Alex and Mia, skin and shirt colours from MOCK_DATA_SPEC "Cast") ----

const INK = '#22252C';
const EYE = '#2B2B33';
const CHARACTERS = [
  {
    id: 'alex',
    name: 'Alex',
    cue: 1,
    colours: { skin: '#E6B48F', shirt: '#4F7BD8', trousers: '#2E3A4F', hair: '#3B2A20', shoe: '#1E1E24' },
    longHair: false,
  },
  {
    id: 'mia',
    name: 'Mia',
    cue: 2,
    colours: { skin: '#F0C3A0', shirt: '#2FB5A6', trousers: '#5B4B8A', hair: '#7A3E1D', shoe: '#3A2A2A' },
    longHair: true,
  },
];

/** Image sizes in pixels. Pivots and rest positions below are in these images' pixels (rig.ts: rest is where a part's pivot sits in its parent's image). */
const SIZE = { torso: [160, 240], head: [120, 120], arm: [44, 150], leg: [52, 190], face: [120, 60], mouth: [60, 40] };

function torso(c) {
  const r = new Raster(...SIZE.torso);
  r.outlinedRoundRect(0, 0, 160, 240, 28, 4, rgb(INK), rgb(c.shirt));
  r.ellipse(80, 0, 30, 18, rgb(c.skin)); // the neck opening
  r.rect(4, 200, 156, 236, rgb(c.trousers)); // the waistband, above the legs
  return r;
}
function head(c, longHair) {
  const r = new Raster(...SIZE.head);
  if (longHair) r.ellipse(60, 64, 58, 56, rgb(c.hair)); // hair behind the face
  r.ellipse(60, 62, 52, 54, rgb(INK));
  r.ellipse(60, 62, 48, 50, rgb(c.skin));
  r.ellipse(60, 62, 52, 54, rgb(c.hair), (_x, y) => y < 34); // the fringe
  return r;
}
function arm(c) {
  const r = new Raster(...SIZE.arm);
  r.outlinedRoundRect(0, 0, 44, 150, 22, 4, rgb(INK), rgb(c.shirt));
  r.ellipse(22, 128, 17, 17, rgb(c.skin)); // the hand
  return r;
}
function leg(c) {
  const r = new Raster(...SIZE.leg);
  r.outlinedRoundRect(0, 0, 52, 190, 20, 4, rgb(INK), rgb(c.trousers));
  r.roundRect(4, 156, 48, 186, 12, rgb(c.shoe));
  return r;
}
function face(c, expression) {
  const r = new Raster(...SIZE.face);
  if (expression === 'neutral') {
    for (const x of [36, 84]) {
      r.ellipse(x, 32, 8, 10, rgb(EYE));
      r.ellipse(x + 2, 28, 3, 3, rgb('#FFFFFF'));
    }
    r.rect(24, 10, 48, 15, rgb(c.hair));
    r.rect(72, 10, 96, 15, rgb(c.hair));
  } else {
    // Happy: closed, smiling eyes (upper arcs), raised brows and cheeks.
    for (const x of [36, 84]) r.ellipse(x, 36, 12, 10, rgb(EYE), (px, py) => py < 36 && ((px - x) / 8) ** 2 + ((py - 36) / 6) ** 2 > 1);
    r.rect(24, 4, 48, 9, rgb(c.hair));
    r.rect(72, 4, 96, 9, rgb(c.hair));
    r.ellipse(20, 50, 9, 6, rgb('#E88A8A'));
    r.ellipse(100, 50, 9, 6, rgb('#E88A8A'));
  }
  return r;
}
function mouth(shape) {
  const r = new Raster(...SIZE.mouth);
  if (shape === 'rest') r.roundRect(14, 17, 46, 23, 3, rgb(EYE));
  else {
    r.ellipse(30, 20, 18, 13, rgb(EYE));
    r.ellipse(30, 26, 10, 5, rgb('#D9534F'));
  }
  return r;
}

/**
 * The rig template for one character (CHAR-01 to CHAR-03), shaped like the project schema's rig
 * (src/shared/schema/project.ts) with part names for ids and file names for asset ids: a test imports the
 * files, then maps each `file` to its asset id. Pivots are in the part's image pixels; `rest` is where the
 * pivot sits in the parent's image (src/shared/evaluator/rig.ts). The torso is the root.
 */
function rigTemplate(ch) {
  const f = (part) => `${ch.id}-${part}.png`;
  const at = (x, y) => ({ x, y, rotation: 0, scaleX: 1, scaleY: 1 });
  const part = (id, name, size, fields) => ({ id, name, size: { width: size[0], height: size[1] }, ...fields });
  const parts = [
    part('torso', 'Torso', SIZE.torso, { file: f('torso'), pivot: { x: 80, y: 0 }, rest: at(0, 0) }),
    part('head', 'Head', SIZE.head, { parentId: 'torso', file: f('head'), pivot: { x: 60, y: 116 }, rest: at(80, 6), rotationLimits: { min: -30, max: 30 } }),
    part('face', 'Face', SIZE.face, { parentId: 'head', swapSetId: 'expressions', pivot: { x: 60, y: 30 }, rest: at(60, 56) }),
    part('mouth', 'Mouth', SIZE.mouth, { parentId: 'head', swapSetId: 'mouths', pivot: { x: 30, y: 20 }, rest: at(60, 90) }),
    part('arm-left', 'Left arm', SIZE.arm, { parentId: 'torso', file: f('arm-left'), pivot: { x: 22, y: 14 }, rest: at(14, 26), rotationLimits: { min: -120, max: 120 } }),
    part('arm-right', 'Right arm', SIZE.arm, { parentId: 'torso', file: f('arm-right'), pivot: { x: 22, y: 14 }, rest: at(146, 26), rotationLimits: { min: -120, max: 120 } }),
    part('leg-left', 'Left leg', SIZE.leg, { parentId: 'torso', file: f('leg-left'), pivot: { x: 26, y: 14 }, rest: at(52, 226), rotationLimits: { min: -45, max: 45 } }),
    part('leg-right', 'Right leg', SIZE.leg, { parentId: 'torso', file: f('leg-right'), pivot: { x: 26, y: 14 }, rest: at(108, 226), rotationLimits: { min: -45, max: 45 } }),
  ];
  return {
    parts,
    // Back to front.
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

// ---- The background ----

function background() {
  const r = new Raster(1920, 1080);
  // The wall, in bands from light to a little darker, then the floor.
  for (let band = 0; band < 820; band += 20) {
    const t = band / 820;
    const c = [Math.round(221 - 20 * t), Math.round(230 - 16 * t), Math.round(242 - 10 * t), 255];
    r.rect(0, band, 1920, Math.min(820, band + 20), c);
  }
  r.rect(0, 820, 1920, 1080, rgb('#B08B62'));
  r.rect(0, 820, 1920, 832, rgb('#7E6244'));
  // A window on the left, a whiteboard in the middle, a plant on the right.
  r.rect(150, 170, 430, 490, rgb('#6B7A8F'));
  r.rect(164, 184, 416, 476, rgb('#A9D3F5'));
  r.rect(286, 184, 294, 476, rgb('#6B7A8F'));
  r.rect(164, 326, 416, 334, rgb('#6B7A8F'));
  r.rect(560, 150, 1360, 560, rgb('#8892A0'));
  r.rect(572, 162, 1348, 548, rgb('#FAFBFC'));
  r.rect(600, 560, 1320, 576, rgb('#8892A0'));
  r.roundRect(1600, 700, 1720, 820, 14, rgb('#B5653B'));
  for (const [cx, cy, rx, ry] of [[1660, 640, 70, 60], [1610, 600, 40, 55], [1715, 605, 40, 50], [1660, 560, 45, 45]]) r.ellipse(cx, cy, rx, ry, rgb('#3F8F4E'));
  return r;
}

// ---- WAV: 16-bit PCM tones whose bursts stand for syllables, with known onsets ----

/** A burst starts at `at` seconds: 5 ms attack, 30 ms release. Each onset is the burst's first sample. */
function toneWav({ seconds, sampleRate, hz, bursts }) {
  const n = Math.round(seconds * sampleRate);
  const data = Buffer.alloc(n * 2);
  const attack = Math.round(0.005 * sampleRate);
  const release = Math.round(0.03 * sampleRate);
  for (const b of bursts) {
    const start = Math.round(b.at * sampleRate);
    const len = Math.round(b.dur * sampleRate);
    for (let i = 0; i < len && start + i < n; i++) {
      const env = Math.min(1, (i + 1) / attack, (len - i) / release);
      // Phase at the sample's centre, so the onset sample itself is already non-zero.
      const t = (i + 0.5) / sampleRate;
      const s = Math.sin(2 * Math.PI * hz * t) + 0.35 * Math.sin(4 * Math.PI * hz * t) + 0.15 * Math.sin(6 * Math.PI * hz * t);
      data.writeInt16LE(Math.round(0.45 * env * (s / 1.5) * 32767), (start + i) * 2);
    }
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0, 'ascii');
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8, 'ascii');
  h.write('fmt ', 12, 'ascii');
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36, 'ascii');
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

const LINES = [
  // Cue 1 (0–4 s) and cue 2 (4–8 s) of the design's script. One file at 48 kHz, one at 44.1 kHz.
  { file: 'line01-alex.wav', speaker: 'Alex', cue: 1, text: "Hi! Today we're learning how Apache Kafka works.", sampleRate: 48000, hz: 220, bursts: [0.4, 0.9, 1.5, 2.1, 2.8].map((at) => ({ at, dur: 0.3 })) },
  { file: 'line02-mia.wav', speaker: 'Mia', cue: 2, text: 'What exactly is Apache Kafka?', sampleRate: 44100, hz: 330, bursts: [0.3, 0.85, 1.6, 2.3].map((at) => ({ at, dur: 0.35 })) },
];
const LINE_SECONDS = 4;

// ---- The unsupported file: a valid 1×1 GIF (GIF is not an image type the app imports) ----

function gif() {
  return Buffer.from([
    ...Buffer.from('GIF89a', 'ascii'),
    0x01, 0x00, 0x01, 0x00, // 1×1
    0x80, 0x00, 0x00, // global colour table of 2 entries
    0xff, 0xff, 0xff, 0x00, 0x00, 0x00, // white, black
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // image descriptor
    0x02, 0x02, 0x44, 0x01, 0x00, // LZW data: one white pixel
    0x3b, // trailer
  ]);
}

// ---- The text lines: cue 1 in Khmer and Korean (design/docs/MOCK_DATA_SPEC.md, "Translations") ----

export const TEXT = {
  source: 'design/docs/MOCK_DATA_SPEC.md:46',
  km: 'សួស្តី! ថ្ងៃនេះយើងរៀនពីរបៀបដែល Apache Kafka ដំណើរការ។',
  ko: '안녕하세요! 오늘은 Apache Kafka의 작동 방식을 배워요.',
};

const README = `# Fixture pack (DEV-002)

Generated by \`app/scripts/make-fixture-pack.mjs\`. Do not edit these files by hand: change the script and run
\`pnpm fixtures\` in \`app/\`. The unit test \`test/unit/fixturePack.test.ts\` fails when the files and the script
differ. \`pack.json\` lists every file, the characters' rig templates, the audio onsets and the text lines.

Contents, as MVP_SCOPE §4 asks:

- 1 background PNG (1920×1080);
- 2 cut-out characters, Alex and Mia, with 6 part PNGs each, plus 2 expression and 2 mouth images each;
- 2 dialogue WAV files, cues 1 and 2 of the design's script;
- 1 unsupported file (a GIF);
- the Khmer and the Korean line of cue 1, also as \`text-km.txt\` and \`text-ko.txt\`.

The WAV files are tones, not speech. Each burst stands for a syllable, and its start time is in \`pack.json\`
for the sync checks (owner, 2026-12-14, M8 plan). One file is 48 kHz and one 44.1 kHz.

## Licence

Everything here is drawn or synthesised by the script above, from code in this repository. It contains no
third-party drawings, recordings or fonts. The names, colours and lines come from the approved design data
(\`design/docs/MOCK_DATA_SPEC.md\`). The pack is the project's own work and is covered by the repository's terms,
which are not chosen yet (LIC-01, PQ-03).
`;

// ---- The pack ----

/** Every file of the pack, by name. */
export function buildFixturePack() {
  const files = new Map();
  files.set('background-classroom.png', encodePng(background()));
  const characters = [];
  for (const ch of CHARACTERS) {
    const c = ch.colours;
    files.set(`${ch.id}-torso.png`, encodePng(torso(c)));
    files.set(`${ch.id}-head.png`, encodePng(head(c, ch.longHair)));
    files.set(`${ch.id}-arm-left.png`, encodePng(arm(c)));
    files.set(`${ch.id}-arm-right.png`, encodePng(arm(c)));
    files.set(`${ch.id}-leg-left.png`, encodePng(leg(c)));
    files.set(`${ch.id}-leg-right.png`, encodePng(leg(c)));
    files.set(`${ch.id}-face-neutral.png`, encodePng(face(c, 'neutral')));
    files.set(`${ch.id}-face-happy.png`, encodePng(face(c, 'happy')));
    files.set(`${ch.id}-mouth-rest.png`, encodePng(mouth('rest')));
    files.set(`${ch.id}-mouth-ai.png`, encodePng(mouth('AI')));
    characters.push({ id: ch.id, name: ch.name, cue: ch.cue, colours: c, rig: rigTemplate(ch) });
  }
  const audio = LINES.map((l) => {
    files.set(l.file, toneWav({ seconds: LINE_SECONDS, sampleRate: l.sampleRate, hz: l.hz, bursts: l.bursts }));
    return { file: l.file, speaker: l.speaker, cue: l.cue, text: l.text, sampleRate: l.sampleRate, channels: 1, seconds: LINE_SECONDS, toneHz: l.hz, onsets: l.bursts.map((b) => b.at), burstSeconds: l.bursts[0].dur };
  });
  files.set('storyboard.gif', gif());
  files.set('text-km.txt', Buffer.from(`${TEXT.km}\n`, 'utf8'));
  files.set('text-ko.txt', Buffer.from(`${TEXT.ko}\n`, 'utf8'));
  files.set('README.md', Buffer.from(README, 'utf8'));
  const manifest = {
    format: 'motionstudio.fixturePack',
    version: 1,
    generator: 'app/scripts/make-fixture-pack.mjs',
    background: { file: 'background-classroom.png', width: 1920, height: 1080 },
    characters,
    audio,
    unsupported: { file: 'storyboard.gif', reason: 'GIF is not an image type the app imports.' },
    text: { source: TEXT.source, km: TEXT.km, ko: TEXT.ko, files: { km: 'text-km.txt', ko: 'text-ko.txt' } },
    files: [...files.keys(), 'pack.json'].sort(),
  };
  files.set('pack.json', Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8'));
  return files;
}

/** Writes the pack to `dir`, removing files there that are no longer part of it. Returns the file names. */
export function writeFixturePack(dir = PACK_DIR) {
  const files = buildFixturePack();
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) if (!files.has(name)) rmSync(path.join(dir, name));
  for (const [name, bytes] of files) writeFileSync(path.join(dir, name), bytes);
  return [...files.keys()];
}

/** The app's sample cast (DEV-202): the same pictures, shipped with the app. */
export const SAMPLE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../samples/cast');

export function writeSampleCast(dir = SAMPLE_DIR) {
  const files = [...buildFixturePack()].filter(([name]) => name.endsWith('.png'));
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) if (!files.some(([n]) => n === name)) rmSync(path.join(dir, name));
  for (const [name, bytes] of files) writeFileSync(path.join(dir, name), bytes);
  return files.map(([name]) => name);
}

const invoked = process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
if (invoked) {
  const names = writeFixturePack();
  console.log(`fixture pack: ${names.length} files in ${path.relative(process.cwd(), PACK_DIR) || '.'}`);
  console.log(`sample cast: ${writeSampleCast().length} images in ${path.relative(process.cwd(), SAMPLE_DIR) || '.'}`);
}
