// DEV-203 (STORY-05 criterion 7): a four-line, two-scene Khmer script to an MP4 through the AI Studio screens.
// The voices are the fixture pack's tone files, written into the saved project between two launches, so no voice
// model runs and nothing here says how a real voice sounds: the real Khmer run is separate, by the owner.
// Needs the development FFmpeg (DEC-044); skipped without it.
// MS_SCRIPT_MP4_OUT=<folder outside the repository> keeps the MP4 and two frames of it for a person to look at.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEV_TOOLS_WHERE, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { decodeAudio, decodeFrame, decodeFrameN, onsetsOf, pixelAt, probe } from './support/media';
import { loadPack, packFile } from './support/pack';
import { createProject, stubSave, until } from './support/ui';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';
import { apply, evaluate, multiply } from '../src/shared/evaluator';
import { frameToTick, projectDuration } from '../src/shared/time';

const { ffmpeg: FFMPEG, ffprobe: FFPROBE } = await devTools();
const runs = Boolean(FFMPEG && FFPROBE);
if (!runs) console.warn(`script to MP4 e2e skipped: FFmpeg was not found in ${DEV_TOOLS_WHERE}`);

const NAME = 'Script film';
const FPS = 30;
const SCRIPT = [
  '[Scene: ថ្នាក់រៀន]',
  'Alex: សួស្តី Mia! ថ្ងៃនេះយើងរៀនអ្វី?',
  'Mia: សួស្តី Alex! យើងរៀនពីប្រាសាទអង្គរវត្ត។',
  '[Scene: ក្រោយម៉ោងរៀន]',
  'Alex: ខ្ញុំចង់ទៅមើលប្រាសាទនោះណាស់។',
  'Mia: ល្អណាស់! យើងទៅជាមួយគ្នា។',
].join('\n');

const OUT = process.env['MS_SCRIPT_MP4_OUT'] ? path.resolve(process.env['MS_SCRIPT_MP4_OUT']) : undefined;
if (OUT && !path.relative(path.resolve(__dirname, '..', '..'), OUT).startsWith('..')) throw new Error('MS_SCRIPT_MP4_OUT must be outside the repository');

const pack = loadPack();
const root = tempDir('ms-e2e-script-');
if (!runs) removeDir(root); // the hooks below do not run when every test is skipped
const userData = path.join(root, 'user-data');
const projectsDir = path.join(root, 'projects');
const projectDir = path.join(projectsDir, `${NAME}.msproj`);
const projectFile = path.join(projectDir, 'project.json');
const mp4 = path.join(root, 'out', 'Script film.mp4');
const requests: string[] = [];
let L: Launched | undefined;

const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason} ${JSON.stringify(r.problems ?? [])}`);
  return r.document;
};
const linesOf = (d: ProjectDocument) => Object.values(d.entities.lines).sort((a, b) => a.index - b.index);
const toneFor = (d: ProjectDocument, speakerId: string | undefined) => pack.audio.find((a) => a.speaker === d.entities.characters[speakerId!]!.name)!;

async function start() {
  L = await launch({ userData });
  L.page.context().on('request', (r) => requests.push(r.url()));
  await stubDialogs(L.app, { folder: projectsDir });
  return L.page;
}
async function save() {
  await L!.page.keyboard.press('ControlOrMeta+s');
  await L!.page.locator('[data-save-state="saved"]').waitFor();
}

/** Gives every line one approved take whose audio is its speaker's tone file, as a finished generation would. */
function seedTakes() {
  const d = structuredClone(readProject());
  for (const line of linesOf(d)) {
    const tone = toneFor(d, line.speakerId);
    const bytes = readFileSync(packFile(tone.file));
    const assetId = `a-tone${line.index}`;
    const takeId = `tk-tone${line.index}`;
    const file = `assets/audio/${assetId}.wav`;
    const now = new Date().toISOString();
    mkdirSync(path.join(projectDir, 'assets/audio'), { recursive: true });
    writeFileSync(path.join(projectDir, file), bytes);
    d.entities.assets[assetId] = {
      id: assetId,
      kind: 'audio',
      name: `Line ${line.index + 1} take 1.wav`,
      storage: 'copied',
      path: file,
      sizeBytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      mime: 'audio/wav',
      audio: { duration: Math.round(tone.seconds * TIMEBASE), sampleRate: tone.sampleRate, channels: tone.channels },
      origin: { kind: 'generated', engine: 'voxcpm2' },
      importedAt: now,
    };
    d.entities.takes[takeId] = {
      id: takeId,
      lineId: line.id,
      n: 1,
      audioAssetId: assetId,
      duration: Math.round(tone.seconds * TIMEBASE),
      voiceId: line.voiceId!,
      engine: 'voxcpm2',
      modelVersion: 'fixture-tone',
      params: d.entities.voices[line.voiceId!]!.params,
      textSnapshot: line.text,
      createdAt: now,
    };
    line.approvedTakeId = takeId;
  }
  writeFileSync(projectFile, JSON.stringify(d, null, 2));
  readProject(); // the seeded file must itself be valid
}

beforeAll(() => {
  if (!runs) return;
  for (const p of [userData, projectsDir, path.dirname(mp4)]) mkdirSync(p, { recursive: true });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe.skipIf(!runs)('Khmer script to MP4 with fixture audio (DEV-203)', () => {
  it('turns the script into two scenes and four lines with a voice each', async () => {
    const page = await start();
    await createProject(page, NAME);
    await page.goto('app://bundle/index.html#/ai-studio');
    await page.getByRole('radio', { name: 'Script' }).check();
    await page.getByRole('button', { name: 'Add sample cast' }).click();
    await page.getByText('Added the sample cast').waitFor();
    await page.getByRole('textbox', { name: 'Script text' }).fill(SCRIPT);
    await page.getByText('2 speakers (Alex, Mia) · 4 lines · 2 scenes').waitFor();
    await page.getByRole('button', { name: 'Match characters' }).click();
    await page.getByRole('button', { name: 'Continue to voices' }).click();
    await page.getByText('0 of 4 lines ready').waitFor();
    await save();
    await L!.app.close();
    L = undefined;

    const d = readProject();
    expect(d.order.scenes).toHaveLength(2);
    expect(linesOf(d).map((l) => d.entities.characters[l.speakerId!]!.name)).toEqual(['Alex', 'Mia', 'Alex', 'Mia']);
    expect(new Set(linesOf(d).map((l) => l.voiceId)).size).toBe(2);
    seedTakes();
  });

  it('reviews, applies in one step, and saves an ordinary project', async () => {
    const page = await start();
    await page.getByRole('button', { name: `Open ${NAME}` }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.goto('app://bundle/index.html#/ai-studio');
    await page.getByText('4 of 4 lines ready').waitFor();
    await page.getByRole('button', { name: 'Review', exact: true }).click();
    await page.getByRole('button', { name: 'Apply to project' }).click();
    await page.getByText(/The animation is in the project/).waitFor();
    await save();

    const d = readProject();
    const layers = Object.values(d.entities.layers);
    const clips = Object.values(d.entities.audioClips).sort((a, b) => a.start - b.start);
    expect(layers.filter((l) => l.kind === 'text')).toHaveLength(4);
    expect(layers.filter((l) => l.kind === 'character')).toHaveLength(2);
    expect(layers.filter((l) => l.kind === 'background')).toHaveLength(1);
    expect(layers.find((l) => l.kind === 'camera')!.anim['zoom']!.keys.map((k) => k.value)).toEqual([1, 1.15]);
    expect(clips.map((c) => c.source.assetId)).toEqual(linesOf(d).map((l) => d.entities.takes[l.approvedTakeId!]!.audioAssetId));
    await page.getByRole('button', { name: 'Open in editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  });

  it('exports an MP4 that decodes to the end, with the captions drawn and each line heard on time', { timeout: 300_000 }, async () => {
    const { page, app } = L!;
    await stubSave(app, mp4);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('project');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await until(() => existsSync(mp4), 240_000, 'the exported MP4');

    const d = readProject();
    const frames = Math.round((projectDuration(d) / TIMEBASE) * FPS);
    const info = probe(FFPROBE!, mp4);
    const v = info.streams.find((s) => s['codec_type'] === 'video')!;
    const a = info.streams.find((s) => s['codec_type'] === 'audio')!;
    expect([v['codec_name'], v['width'], v['height'], v['r_frame_rate'], Number(v['nb_frames'])]).toEqual(['h264', 1920, 1080, '30/1', frames]);
    expect(a['codec_name']).toBe('aac');
    // Every packet decodes: -xerror ends with an error at the first one that does not.
    execFileSync(FFMPEG!, ['-v', 'error', '-xerror', '-i', mp4, '-f', 'null', '-']);

    // Each line's bursts are heard where its clip starts, within one frame.
    const clipOf = new Map(Object.values(d.entities.audioClips).map((c) => [c.source.assetId, c.start / TIMEBASE]));
    const starts = linesOf(d).map((l) => clipOf.get(d.entities.takes[l.approvedTakeId!]!.audioAssetId)!);
    const want = linesOf(d).flatMap((l, i) => toneFor(d, l.speakerId).onsets.map((o) => starts[i]! + o));
    const heard = onsetsOf(decodeAudio(FFMPEG!, mp4), Number(a['sample_rate']));
    expect(heard).toHaveLength(want.length);
    const late = heard.map((t, i) => Math.abs(t - want[i]!));
    expect(Math.max(...late), `offsets ${late.map((x) => x.toFixed(3)).join(' ')}`).toBeLessThanOrEqual(1 / FPS);

    // White caption pixels in the caption band during a line, and not in the pause after it.
    const white = (seconds: number) => {
      const rgb = decodeFrame(FFMPEG!, mp4, seconds);
      let n = 0;
      for (let y = Math.round(1080 * 0.85); y < 1060; y++)
        for (let x = 0; x < 1920; x++) {
          const i = (y * 1920 + x) * 3;
          if (rgb[i]! > 235 && rgb[i + 1]! > 235 && rgb[i + 2]! > 235) n++;
        }
      return n;
    };
    for (const [i, line] of linesOf(d).entries()) {
      const { seconds } = toneFor(d, line.speakerId);
      const during = white(starts[i]! + seconds / 2);
      const after = white(starts[i]! + seconds + 0.12);
      expect(during - after, `caption of line ${i + 1}: ${during} white pixels, ${after} after it`).toBeGreaterThan(1500);
    }

    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      copyFileSync(mp4, path.join(OUT, 'fixture-audio.mp4'));
      for (const i of [1, 2]) execFileSync(FFMPEG!, ['-v', 'error', '-y', '-ss', String(starts[i]! + 2), '-i', mp4, '-frames:v', '1', path.join(OUT, `line-${i + 1}.png`)]);
    }
  });

  it('moves each mouth with the bursts of its own lines (LIP-03 criteria 1, 2 and 4)', () => {
    const d = readProject();
    const clipOf = new Map(Object.values(d.entities.audioClips).map((c) => [c.source.assetId, c]));
    for (const layer of Object.values(d.entities.layers).filter((l) => l.kind === 'character')) {
      const set = Object.values(d.entities.characters[layer.characterId!]!.rig!.swapSets).find((s) => s.slot === 'mouth')!;
      const openId = set.variants.find((v) => v.mouthShape === 'AI')!.id;
      const keys = layer.anim[`swap.${set.id}`]!.keys;
      expect(keys.every((k) => k.ease === 'hold')).toBe(true);
      const openings = keys.flatMap((k, i) => (k.value === openId ? [{ from: k.t / TIMEBASE, to: keys[i + 1]!.t / TIMEBASE }] : []));
      const bursts = linesOf(d).filter((l) => l.speakerId === layer.characterId).flatMap((l) => {
        const tone = toneFor(d, l.speakerId);
        const start = clipOf.get(d.entities.takes[l.approvedTakeId!]!.audioAssetId)!.start / TIMEBASE;
        return tone.onsets.map((o) => ({ from: start + o, to: start + o + tone.burstSeconds }));
      });
      const frame = 1 / FPS + 1e-6;
      for (const b of bursts) {
        const during = openings.filter((o) => o.from >= b.from - frame && o.from < b.to);
        expect(during.length, `no opening for the sound at ${b.from} s`).toBeGreaterThan(0);
        expect(Math.abs(during[0]!.from - b.from)).toBeLessThanOrEqual(frame);
        expect(during.at(-1)!.to).toBeLessThanOrEqual(b.to + frame);
      }
      // Every opening belongs to a burst, and none is longer than 0.2 s.
      for (const o of openings) {
        expect(bursts.some((b) => o.from >= b.from - frame && o.from < b.to), `an opening in silence at ${o.from} s`).toBe(true);
        expect(o.to - o.from).toBeLessThanOrEqual(0.2 + 1e-6);
      }
    }
  });

  interface MouthPoint { seconds: number; speakerId: string; want: 'open' | 'shut' }
  /** Inside the second burst of a line, and in the middle of the silence after it. */
  const pointsOf = (d: ProjectDocument, line: ReturnType<typeof linesOf>[number], speakerId = line.speakerId!): MouthPoint[] => {
    const tone = toneFor(d, line.speakerId);
    const audio = d.entities.takes[line.approvedTakeId!]!.audioAssetId;
    const start = Object.values(d.entities.audioClips).find((c) => c.source.assetId === audio)!.start / TIMEBASE;
    const [, second, third] = tone.onsets;
    return [
      { seconds: start + second! + 0.1, speakerId, want: 'open' },
      { seconds: start + (second! + tone.burstSeconds + third!) / 2, speakerId, want: 'shut' },
    ];
  };
  /** Opens Preview, and at each point (in time order) checks the mouth there and in the video's own frame. */
  async function compareMouths(d: ProjectDocument, video: string, points: MouthPoint[]) {
    const { page } = L!;
    const [W, H] = [1920, 1080];
    // In the mouth's image, this point is the tongue when the mouth is open and clear, so skin, when it is shut.
    const INSIDE = [30, 28] as const;
    const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const tongue = hex('#D9534F');
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click();
    const canvas = page.getByTestId('preview-canvas');
    await canvas.waitFor();
    await until(() => canvas.evaluate((c: HTMLCanvasElement) => c.width === 1920), 10_000, 'a full-size preview');
    const bar = page.getByTestId('scrub-bar');
    await bar.focus();
    await page.keyboard.press('Home');
    let at = 0;
    for (const { seconds, speakerId, want } of points) {
      const who = d.entities.characters[speakerId]!;
      const layer = Object.values(d.entities.layers).find((l) => l.characterId === who.id)!;
      const skin = hex(pack.characters.find((c) => c.name === who.name)!.colours['skin']!);
      const f = Math.round(seconds * FPS);
      for (; at < f; at++) await page.keyboard.press('ArrowRight');
      await until(async () => (await bar.getAttribute('aria-valuenow')) === String(frameToTick(f, FPS)), 10_000, `the preview at frame ${f}`);
      await page.waitForTimeout(300);
      const list = evaluate(d, frameToTick(f, FPS), { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
      const mouthPart = Object.values(who.rig!.parts).find((p) => p.name === 'Mouth')!;
      const item = list.items.find((i) => i.layerId === layer.id && i.partId === mouthPart.id)!;
      const p = apply(multiply(list.view, item.world), ...INSIDE);
      const png = path.join(root, `mouth-${f}.png`);
      await canvas.screenshot({ path: png });
      const preview = execFileSync(FFMPEG!, ['-v', 'error', '-i', png, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });
      for (const [name, frame] of [['preview', preview], ['mp4', decodeFrameN(FFMPEG!, video, f)]] as const) {
        const px = pixelAt(frame, W, Math.round(p.x), Math.round(p.y));
        const off = (c: number[]) => Math.max(...c.map((v, i) => Math.abs(v - px[i]!)));
        expect(off(want === 'open' ? tongue : skin), `${name}, frame ${f}, ${who.name} should be ${want}: ${px}`).toBeLessThanOrEqual(40);
      }
    }
  }

  it('shows the same mouth in Preview and in the MP4 (LIP-03 criterion 6)', { timeout: 120_000 }, async () => {
    const d = readProject();
    const points = linesOf(d).slice(0, 3).flatMap((l) => pointsOf(d, l));
    expect(points.map((p) => `${d.entities.characters[p.speakerId]!.name} ${p.want}`)).toEqual(['Alex open', 'Alex shut', 'Mia open', 'Mia shut', 'Alex open', 'Alex shut']);
    await compareMouths(d, mp4, points);
  });

  it('moves another character’s mouth with a chosen clip, from the editor to a second MP4 (DEV-222)', { timeout: 300_000 }, async () => {
    const before = readProject();
    const [first] = linesOf(before);
    const mia = Object.values(before.entities.characters).find((c) => c.name === 'Mia')!;
    const mouthKeys = (d: ProjectDocument, name: string) => {
      const layer = Object.values(d.entities.layers).find((l) => l.characterId !== undefined && d.entities.characters[l.characterId]!.name === name)!;
      return Object.entries(layer.anim).find(([p]) => p.startsWith('swap.'))![1].keys;
    };
    let { page } = L!;
    await page.goto('app://bundle/index.html#/editor');
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('button', { name: /^Audio clip “Line 1 take 1\.wav”/ }).click();
    const mouth = page.getByRole('region', { name: 'Mouth' });
    const choice = mouth.getByRole('combobox', { name: 'Character' });
    expect(await choice.locator('option:checked').innerText()).toBe('Alex');
    await mouth.getByText(/mouth keys in this time will be replaced\./).waitFor();
    await choice.selectOption({ label: 'Mia' });
    await mouth.getByText(/will be replaced/).waitFor({ state: 'detached' });
    await mouth.getByRole('button', { name: 'Move mouth with this sound' }).click();
    await page.getByText('Mouth movement added to Mia').waitFor();
    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      await page.screenshot({ path: path.join(OUT, 'mouth-section.png') });
    }
    await save();

    // Mia's new keys are Alex's for the same clip, and nothing else changed.
    const d = readProject();
    const clip = Object.values(d.entities.audioClips).find((c) => c.source.assetId === d.entities.takes[first!.approvedTakeId!]!.audioAssetId)!;
    const inside = (k: { t: number }) => k.t >= clip.start && k.t < clip.start + clip.duration;
    // Each character has its own images, so the shapes are compared by name.
    const shape = new Map(Object.values(d.entities.characters).flatMap((c) => Object.values(c.rig?.swapSets ?? {}).flatMap((s) => s.variants.map((v) => [v.id, v.mouthShape] as const))));
    const plain = (keys: { t: number; value: unknown }[]) => keys.map((k) => [k.t, shape.get(String(k.value))]);
    expect(plain(mouthKeys(d, 'Mia').filter(inside))).toEqual(plain(mouthKeys(d, 'Alex').filter(inside)));
    expect(mouthKeys(d, 'Mia').filter((k) => !inside(k))).toEqual(mouthKeys(before, 'Mia'));
    expect(mouthKeys(d, 'Alex')).toEqual(mouthKeys(before, 'Alex'));

    // Reopened, exported again, and compared with Preview.
    await L!.app.close();
    L = undefined;
    page = await start();
    await page.getByRole('button', { name: `Open ${NAME}` }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    const second = path.join(root, 'out', 'Second.mp4');
    await stubSave(L!.app, second);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('project');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await until(() => existsSync(second), 240_000, 'the second MP4');
    await compareMouths(d, second, pointsOf(d, linesOf(d)[0]!, mia.id));
  });

  it('keeps every mouth key when the reopened project is changed and saved again (DEV-223)', async () => {
    const before = readProject();
    expect(Object.values(before.entities.audioTracks).filter((t) => t.kind === 'voiceover').map((t) => t.muted)).toEqual([false]);
    const { page } = L!; // opened from the file by the test before this one
    await page.goto('app://bundle/index.html#/editor');
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    // A real change, found in the file afterwards: without one, nothing shows that the file was written again.
    await page.getByRole('button', { name: 'Mute “Voiceover”' }).click();
    await page.locator('[data-save-state="saved"]').waitFor({ state: 'detached' });
    await save();
    const after = readProject();
    expect(Object.values(after.entities.audioTracks).filter((t) => t.kind === 'voiceover').map((t) => t.muted)).toEqual([true]);
    expect(Object.values(after.entities.layers).filter((l) => Object.keys(l.anim).some((p) => p.startsWith('swap.')))).toHaveLength(2);
    expect(after.entities.layers).toEqual(before.entities.layers);
    expect(after.entities.characters).toEqual(before.entities.characters);
  });

  it('made no request outside the app', () => {
    expect(requests.filter((u) => !/^(app|ms-media|devtools|data|blob):/.test(u))).toEqual([]);
  });
});
