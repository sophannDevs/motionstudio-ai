// DEV-230 (PROJ-06 to PROJ-08): the template format's checker, filling in the words, and reading a template folder.
// A template may come from anyone, so every hostile case is refused with a reason.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { appendFile, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openTemplate } from '../../src/main/project/templateFolder';
import { projectFromTemplate, type ProjectStart } from '../../src/shared/commands';
import { evaluate, type EvalContext } from '../../src/shared/evaluator';
import {
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS,
  TEMPLATE_LIMITS,
  parseTemplate,
  secondsToTicks,
  templateAssetPath,
  templateFolderName,
  usedAssetIds,
  validateProject,
  type ProjectDocument,
  type Template,
} from '../../src/shared/schema';
import { png } from '../support/images';
import { AT, sampleTemplate, writeTemplate } from '../support/template';

const temp: string[] = [];
afterEach(async () => {
  for (const d of temp.splice(0)) await rm(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const folder = async () => {
  const d = await mkdtemp(join(tmpdir(), 'ms-tpl-'));
  temp.push(d);
  return d;
};
type Change = (t: Template) => void;
const changed = (change: Change): Template => {
  const t = sampleTemplate();
  change(t);
  return t;
};
const parse = (t: unknown) => parseTemplate(JSON.stringify(t));
const refusal = (t: unknown) => {
  const r = parse(t);
  return r.ok ? 'accepted' : `${r.code}: ${r.message}`;
};
const VOICE = 'E_CORRUPT: The template holds a voice, a script line or a voice recording. Templates must not.';
const LEFTOVER = 'E_CORRUPT: The template has details of its project that do not belong in it.';
const UNUSED = 'E_CORRUPT: The template has something in it that it does not use.';
const WRONG_TYPE = 'E_CORRUPT: A file of the template is not the type it says.';
const UNFIT = 'E_CORRUPT: The template’s content does not fit together.';
const PROBLEM = 'E_CORRUPT: The template’s description file has a problem.';

describe('the template format', () => {
  it('accepts a template of a project and of one scene, and gives back what was saved', () => {
    const t = sampleTemplate();
    expect(parse(t)).toEqual({ ok: true, template: t });
    expect(parse(changed((x) => (x.kind = 'scene'))).ok).toBe(true);
    expect(parse(changed((x) => ((x.slots = []), delete x.note))).ok).toBe(true);
    expect(Object.keys(TEMPLATE_CATEGORY_LABELS)).toEqual([...TEMPLATE_CATEGORIES]);
    expect([...usedAssetIds(t.content)].sort()).toEqual(['img-body', 'img-dusk', 'img-sky', 'snd-music']);
  });

  // This file is what version 1 looks like on a user's disk. It is never edited: a change that refuses it needs a new
  // version number and a migration (PROJECT_SCHEMA §16).
  it('still opens the frozen version 1 file, and a project made from it is valid', () => {
    const text = readFileSync(join(import.meta.dirname, '../fixtures/template-v1.json'), 'utf8');
    const r = parseTemplate(text);
    expect(r).toEqual({ ok: true, template: JSON.parse(text) });
    if (!r.ok) return;
    const made = projectFromTemplate(r.template, { projectId: 'p', name: 'Film', now: AT, appVersion: '9', words: { 'slot-title': 'ស្រូវ' } });
    expect(made.ok && validateProject(made.document).ok).toBe(true);
    // The title is in the picture twice, and one answer fills both.
    expect(made.ok && ['title', 'title-end'].map((id) => made.document.entities.layers[id]!.text!.value)).toEqual(['ស្រូវ', 'ស្រូវ']);
  });

  it('refuses content whose project would be too large to save, though the template file is not', () => {
    // A project is written with indentation, so these keys take about 8 MB here and more than 10 MB there.
    const keys = Array.from({ length: 58_000 }, (_, i) => ({ id: `key-${String(i).padStart(36, '0')}`, t: i, value: 1, ease: 'linear' as const }));
    const text = JSON.stringify(changed((t) => (t.content.entities.layers.sky!.anim = { x: { keys } })));
    expect(text.length).toBeLessThan(TEMPLATE_LIMITS.maxJsonBytes);
    expect(text.match(/[,[{]/g)!.length).toBeLessThan(TEMPLATE_LIMITS.maxValues); // so it is not refused for that
    expect(parseTemplate(text)).toMatchObject({ ok: false, message: 'The template is too large for this app.' });
  });

  it('refuses a file with far too many values before it is parsed', () => {
    const many = (entry: string, n: number) => JSON.stringify(changed((t) => (t.content.entities.layers.sky!.children = ['@']))).replace('"@"', Array(n).fill(entry).join(','));
    expect(parseTemplate(many('1', 5_000_000))).toMatchObject({ ok: false, message: 'The template is too large for this app.' });
    // Under the limit, but every one is wrong: a reason, not an error thrown.
    expect(parseTemplate(many('1', 345_000))).toMatchObject({ ok: false, message: 'The template’s description file has a problem.' });
  });

  it.each(['NUL', 'con', 'com1', 'Tpl-1', 'a/b', '..', ''])('refuses the ID %j, which could not be a folder of its own', (id) => {
    expect(refusal(changed((t) => (t.id = id)))).toBe(PROBLEM);
  });

  it('refuses text that is too long, is not JSON, or is something else', () => {
    expect(parseTemplate('x'.repeat(TEMPLATE_LIMITS.maxJsonBytes + 1))).toMatchObject({ ok: false, code: 'E_CORRUPT', message: 'The template’s description file is larger than 10 MB.' });
    expect(parseTemplate('{damaged')).toMatchObject({ ok: false, code: 'E_CORRUPT', message: 'The template’s description file is damaged.' });
    for (const other of [null, 7, [], {}, { ...sampleTemplate(), format: 'motionstudio.character' }]) expect(refusal(other)).toBe('E_CORRUPT: This folder is not a MotionStudio template.');
  });

  it('says that a template or its content was made by a newer version', () => {
    const newer = 'E_NEWER_VERSION: This template was made by a newer version of MotionStudio AI.';
    expect(refusal({ ...sampleTemplate(), version: 2, future: true })).toBe(newer);
    expect(refusal(changed((t) => ((t.content as { schemaVersion: number }).schemaVersion = 2)))).toBe(newer);
  });

  it('refuses keys that JavaScript gives a meaning to, anywhere in the file', () => {
    const text = JSON.stringify(sampleTemplate());
    for (const key of ['__proto__', 'constructor', 'prototype'])
      for (const bad of [text.replace('{', `{"${key}":{},`), text.replace('"layers":{', `"layers":{"${key}":{},`)])
        expect(parseTemplate(bad), key).toMatchObject({ ok: false, code: 'E_CORRUPT', message: 'The template’s description file has a field that is not allowed.' });
  });

  const cases: [string, Change, string][] = [
    // Nothing of a voice (PROJ-07 AC3; DEC-058).
    [
      'a voice',
      (t) =>
        (t.content.entities.voices = {
          v: { id: 'v', name: 'Dara', engine: 'voxcpm2', modelId: 'm', modelVersion: '1', languages: ['km'], params: { style: '', cfgValue: 2, inferenceTimesteps: 10, seed: 1, pauseMs: 0 } },
        }),
      VOICE,
    ],
    [
      'a take',
      (t) =>
        (t.content.entities.takes = {
          k: { id: 'k', lineId: 'l', n: 1, audioAssetId: 'snd-music', duration: 1, voiceId: 'v', engine: 'voxcpm2', modelVersion: '1', params: { style: '', cfgValue: 2, inferenceTimesteps: 10, seed: 1, pauseMs: 0 }, textSnapshot: 'Hello', createdAt: AT },
        }),
      VOICE,
    ],
    ['a script line', (t) => (t.content.entities.lines = { l: { id: 'l', sceneId: 'scene-1', text: 'Hello', lang: 'en', plannedStart: 0, index: 0 } }), VOICE],
    ['a voiceover track', (t) => (t.content.entities.audioTracks.music!.kind = 'voiceover'), VOICE],
    ['a generated sound', (t) => (t.content.entities.assets['snd-music']!.origin = { kind: 'generated', engine: 'voxcpm2' }), VOICE],
    // Nothing hidden, and nothing of the source project.
    ['a hidden layer', (t) => (t.content.entities.layers.sky!.visible = false), 'E_CORRUPT: The template has a hidden layer.'],
    ['the source project’s ID', (t) => (t.content.project.id = 'project-9'), LEFTOVER],
    ['the source project’s name', (t) => (t.content.project.name = 'Client film'), LEFTOVER],
    ['a project description', (t) => (t.content.project.description = 'For a client'), LEFTOVER],
    ['a scene description', (t) => (t.content.entities.scenes['scene-1']!.description = 'Notes'), LEFTOVER],
    ['the date the source was made', (t) => (t.content.project.createdAt = '2026-01-01T00:00:00.000Z'), LEFTOVER],
    ['the date a file was imported', (t) => (t.content.entities.assets['img-sky']!.importedAt = '2026-01-01T00:00:00.000Z'), LEFTOVER],
    ['a play range',(t) => (t.content.range = { in: 0, out: 1 }), LEFTOVER],
    ['a placeholder', (t) => (t.content.entities.assets['img-sky']!.placeholder = true), LEFTOVER],
    ['a generated picture', (t) => (t.content.entities.assets['img-sky']!.origin = { kind: 'generated', engine: 'cutout' }), LEFTOVER],
    // Every file is in the media folder, once, and is used.
    ['a file elsewhere on the computer', (t) => Object.assign(t.content.entities.assets['img-sky']!, { storage: 'linked', path: 'C:\\Users\\someone\\sky.png' }), 'E_CORRUPT: The template names a file outside it.'],
    ['an asset path that is not the asset’s own', (t) => (t.content.entities.assets['img-sky']!.path = 'assets/images/other.png'), WRONG_TYPE],
    ['an asset path that climbs out', (t) => (t.content.entities.assets['img-sky']!.path = 'assets/../../sky.png'), UNFIT],
    ['an unused file', (t) => delete t.content.entities.clips['clip-dusk'], UNUSED],
    [
      'an unused character',
      (t) => {
        delete t.content.entities.layers.dara;
        delete t.content.entities.clips['clip-dara'];
        t.content.order.visualRoot = ['camera', 'title-1', 'title-2', 'sky'];
      },
      UNUSED,
    ],
    ['a cut-out character whose picture is gone', (t) => (t.content.entities.characters['char-1']!.imageAssetId = 'img-gone'), 'E_CORRUPT: The template uses a file that it does not list.'],
    ['a used file that is not listed', (t) => delete t.media['img-sky'], 'E_CORRUPT: The template uses a file that it does not list.'],
    ['a listed file that nothing uses', (t) => (t.media.extra = 'media/009.png'), 'E_CORRUPT: The template lists a file that it does not use.'],
    ['one file listed twice', (t) => (t.media['img-sky'] = 'media/002.png'), 'E_CORRUPT: The template lists one file twice.'],
    ['a file with another ending', (t) => (t.media['img-sky'] = 'media/001.jpg'), WRONG_TYPE],
    ['a picture that is not a picture type', (t) => (t.content.entities.assets['img-sky']!.mime = 'audio/wav'), WRONG_TYPE],
    ['a type this app does not import', (t) => (t.content.entities.assets['img-sky']!.mime = 'image/svg+xml'), WRONG_TYPE],
    // Limits.
    ['a file that is too large', (t) => (t.content.entities.assets['img-sky']!.sizeBytes = TEMPLATE_LIMITS.maxFileBytes + 1), 'E_CORRUPT: A file of the template is larger than 256 MB.'],
    ['files that are too large together', (t) => Object.values(t.content.entities.assets).forEach((a) => (a.sizeBytes = TEMPLATE_LIMITS.maxFileBytes)), 'E_CORRUPT: The template’s files are larger than 512 MB in all.'],
    ['too many pixels', (t) => (t.content.entities.assets['img-sky']!.image = { width: 40_000, height: 40_000, hasAlpha: true }), 'E_CORRUPT: The template’s images have too many pixels in all.'],
    ['too many texts', (t) => (t.slots = Array.from({ length: 101 }, (_, i) => ({ id: `s${i}`, layerIds: ['title-1'], label: 'x' }))), 'E_CORRUPT: The template asks for more than 100 texts.'],
    ['too many files', (t) => (t.media = Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`a${i}`, 'media/001.png']))), 'E_CORRUPT: The template has more than 1000 files.'],
    ['a list that is far too long', (t) => (t.content.order.scenes = Array.from({ length: 5001 }, (_, i) => `s${i}`)), 'E_CORRUPT: The template is too large for this app.'],
    ['far too many layers', (t) => (t.content.entities.layers = Object.fromEntries(Array.from({ length: 5001 }, (_, i) => [`l${i}`, { id: `l${i}` }])) as never), 'E_CORRUPT: The template is too large for this app.'],
    // Texts.
    ['two texts with one ID', (t) => (t.slots[1]!.id = 'slot-1'), 'E_CORRUPT: The template asks for one text twice.'],
    ['one layer in two answers', (t) => (t.slots[1]!.layerIds = ['title-1']), 'E_CORRUPT: The template asks for one text twice.'],
    ['one layer twice in one answer', (t) => (t.slots[0]!.layerIds = ['title-1', 'title-1']), 'E_CORRUPT: The template asks for one text twice.'],
    ['a text that is not there', (t) => (t.slots[0]!.layerIds = ['title-1', 'nothing']), 'E_CORRUPT: The template asks for a text that is not in it.'],
    ['a text that is a picture', (t) => (t.slots[0]!.layerIds = ['sky']), 'E_CORRUPT: The template asks for a text that is not in it.'],
    ['one answer for texts with different words', (t) => ((t.slots = [t.slots[0]!]), (t.slots[0]!.layerIds = ['title-1', 'title-2'])), 'E_CORRUPT: The template uses one answer for texts with different words.'],
    ['an answer that fills nothing', (t) => (t.slots[0]!.layerIds = []), PROBLEM],
    // Shape and the project's own rules.
    ['a category that does not exist', (t) => (t.category = 'Films' as never), PROBLEM],
    ['a version that is not a version', (t) => (t.templateVersion = 0), PROBLEM],
    ['content that breaks a project rule', (t) => (t.content.order.visualRoot = ['title-1', 'camera', 'title-2', 'dara', 'sky']), UNFIT],
    ['a clip past the end of its sound', (t) => (t.content.entities.audioClips['music-1']!.duration = secondsToTicks(5)), UNFIT],
    [
      'a scene template with two scenes',
      (t) => ((t.kind = 'scene'), (t.content.entities.scenes['scene-2'] = { id: 'scene-2', title: 'Scene 2', duration: 10 }), t.content.order.scenes.push('scene-2')),
      'E_CORRUPT: A template of one scene must hold exactly one.',
    ],
  ];
  it.each(cases)('refuses %s', (_name, change, message) => {
    expect(refusal(changed(change))).toBe(message);
  });

  it('refuses two assets that a disk would put in one file', () => {
    const t = changed((x) => {
      const e = x.content.entities;
      const upper = { ...e.assets['img-sky']!, id: 'IMG-SKY' };
      e.assets['IMG-SKY'] = { ...upper, path: templateAssetPath(upper) };
      e.layers.sky2 = { ...e.layers.sky!, id: 'sky2', assetId: 'IMG-SKY' };
      x.content.order.visualRoot.push('sky2');
      x.media['IMG-SKY'] = 'media/005.png';
    });
    expect(refusal(t)).toBe('E_CORRUPT: The template puts two files in one place.');
  });

  it.each(['../secret.png', 'media/../001.png', 'media/a.png', '/media/001.png', 'media\\001.png', 'media/001.svg', 'media/001.PNG', 'C:\\001.png', 'media/001.png/x', 'media/001.png\u0000'])('refuses the media file name %j', (file) => {
    expect(refusal(changed((t) => (t.media['img-sky'] = file)))).toBe('E_CORRUPT: The template names a file outside its media folder.');
  });

  it('refuses a field it does not know, at the top and inside', () => {
    const unknown = 'E_CORRUPT: The template’s description file has a field this app does not know.';
    expect(refusal({ ...sampleTemplate(), script: 'rm -rf' })).toBe(unknown);
    expect(refusal(changed((t) => Object.assign(t.slots[0]!, { run: 'x' })))).toBe(unknown);
  });

  it('makes a safe folder name for a shared copy', () => {
    expect(templateFolderName('Fact with Dara')).toBe('Fact with Dara.mstemplate');
    expect(templateFolderName('../a:b')).toBe('-a-b.mstemplate');
    expect(templateFolderName('   ')).toBe('Template.mstemplate');
    expect(templateFolderName('NUL')).toBe('Template NUL.mstemplate');
    expect(Buffer.byteLength(templateFolderName('ខ្មែរ'.repeat(60)))).toBeLessThan(255);
  });
});

describe('a project from a template (PROJ-06)', () => {
  const start = (over: Partial<ProjectStart> = {}): ProjectStart => ({ projectId: 'project-new', name: 'My film', now: '2027-01-02T03:04:05.000Z', appVersion: '0.2.0', words: {}, ...over });
  const made = (over?: Partial<ProjectStart>, t = sampleTemplate()): ProjectDocument => {
    const r = projectFromTemplate(t, start(over));
    if (!r.ok) throw new Error(r.message);
    return r.document;
  };

  it('copies everything into a valid project with its own ID, name and dates', () => {
    const t = sampleTemplate();
    const doc = made({ description: 'About rice' }, t);
    expect(validateProject(doc).ok).toBe(true);
    expect(doc.project).toEqual({ id: 'project-new', name: 'My film', description: 'About rice', createdAt: '2027-01-02T03:04:05.000Z', modifiedAt: '2027-01-02T03:04:05.000Z' });
    expect(doc.appVersion).toBe('0.2.0');
    expect(Object.values(doc.entities.assets).every((a) => a.importedAt === '2027-01-02T03:04:05.000Z')).toBe(true);
    // Everything else is the template's: size, rates, scenes, layers, keys, sounds.
    const plain = (d: ProjectDocument) => ({ ...d, appVersion: '', project: null, entities: { ...d.entities, assets: Object.values(d.entities.assets).map((a) => ({ ...a, importedAt: '' })) } });
    expect(plain(doc)).toEqual(plain(t.content));
    // Nothing in the project points back to the template.
    expect(JSON.stringify(doc)).not.toMatch(/tpl-1|slot-1|media\/|mstemplate/);
  });

  it('draws the same picture as the template when the words are unchanged', () => {
    const t = sampleTemplate();
    const ctx: EvalContext = { purpose: 'export', textMetrics: (x) => ({ width: x.value.length * 10, height: x.fontSize }), missing: new Set() };
    const doc = made({}, t);
    const shown = (d: ProjectDocument, s: number) => evaluate(d, secondsToTicks(s), ctx);
    for (const s of [0, 0.5, 1, 1.7, 9]) expect(shown(doc, s)).toEqual(shown(t.content, s));
    // The picture is not empty, and the sky's second picture is there: the comparison above means something.
    const pictures = (s: number) => shown(doc, s).items.map((i) => (i.content.kind === 'image' ? i.content.assetId : i.content.kind));
    expect(pictures(1)).toEqual(['img-sky', 'img-body', 'text', 'text']);
    expect(pictures(9)).toEqual(['img-dusk', 'img-body', 'text', 'text']);
  });

  it('makes a valid project from words whose letters are long inside, such as emoji', () => {
    const family = '👨‍👩‍👧‍👦';
    const doc = made({ words: { 'slot-1': family.repeat(30) } });
    expect(validateProject(doc).ok).toBe(true);
    expect(doc.entities.layers['title-1']!.name).toBe(`${family.repeat(10)}…`);
  });

  it('gives the same project for the same template and words, apart from the ID and dates', () => {
    const words = { 'slot-1': 'Rice', 'slot-2': 'Bye' };
    expect(made({ words })).toEqual(made({ words }));
    const other = made({ words, projectId: 'project-2', now: AT });
    const same = made({ words });
    expect({ ...other, project: null, entities: { ...other.entities, assets: null } }).toEqual({ ...same, project: null, entities: { ...same.entities, assets: null } });
  });

  it('fills in the words, keeps the look, renames a layer still named after its text, and does not change the template', () => {
    const t = sampleTemplate();
    const before = JSON.stringify(t);
    const doc = made({ words: { 'slot-1': 'How rice grows', 'slot-2': 'Bye' } }, t);
    expect(doc.entities.layers['title-1']).toMatchObject({ name: 'How rice grows', text: { value: 'How rice grows', fontFamily: 'Inter', fontSize: 72, color: '#FFCC00', align: 'center' } });
    expect(doc.entities.layers['title-2']).toMatchObject({ name: 'Credits', text: { value: 'Bye' } }); // named by a person
    expect(JSON.stringify(t)).toBe(before);
    expect(made({ words: { 'slot-1': 'How rice grows' } }, t).entities.layers['title-2']!.text!.value).toBe('See you soon');
  });

  it('fills every text of one answer, and each keeps its own look, font and name', () => {
    const t = changed((x) => {
      const e = x.content.entities;
      const first = e.layers['title-1']!;
      e.layers['title-3'] = { ...first, id: 'title-3', name: 'Big title', text: { ...first.text!, fontFamily: 'Noto Sans Khmer', fontSize: 40 } };
      e.clips['clip-title-3'] = { ...e.clips['clip-title-1']!, id: 'clip-title-3', layerId: 'title-3' };
      x.content.order.visualRoot.splice(1, 0, 'title-3');
      x.slots[0]!.layerIds = ['title-1', 'title-3'];
    });
    expect(parse(t)).toEqual({ ok: true, template: t });
    const texts = (value: string) => {
      const doc = made({ words: { 'slot-1': value } }, t);
      expect(validateProject(doc).ok).toBe(true);
      expect(doc.entities.layers['title-2']!.text!.value).toBe('See you soon'); // another answer's text
      return ['title-1', 'title-3'].map((id) => [doc.entities.layers[id]!.name, doc.entities.layers[id]!.text]);
    };
    const [one, two] = [t.content.entities.layers['title-1']!.text, t.content.entities.layers['title-3']!.text];
    expect(texts('Rice')).toEqual([['Rice', { ...one, value: 'Rice' }], ['Big title', { ...two, value: 'Rice' }]]);
    // Only the title whose font has no Khmer letters gets another font.
    expect(texts('ស្រូវ')).toEqual([['ស្រូវ', { ...one, value: 'ស្រូវ', fontFamily: 'Noto Sans Khmer' }], ['Big title', { ...two, value: 'ស្រូវ' }]]);
    // With no answer, both keep the template's words.
    expect(made({}, t).entities.layers).toEqual(t.content.entities.layers);
  });

  it('works on a frozen template, as the editor’s state is', () => {
    const freeze = <T>(o: T): T => {
      if (typeof o === 'object' && o !== null && !Object.isFrozen(o)) {
        Object.freeze(o);
        Object.values(o).forEach(freeze);
      }
      return o;
    };
    expect(made({ words: { 'slot-1': 'Rice' } }, freeze(sampleTemplate())).entities.layers['title-1']!.text!.value).toBe('Rice');
  });

  it('changes the font only when it has no letters for the new words', () => {
    const font = (value: string, was?: 'Noto Sans Khmer') => {
      const t = sampleTemplate();
      if (was) t.content.entities.layers['title-1']!.text!.fontFamily = was;
      return made({ words: { 'slot-1': value } }, t).entities.layers['title-1']!.text!.fontFamily;
    };
    expect(font('Rice')).toBe('Inter');
    expect(font('របៀបដាំស្រូវ')).toBe('Noto Sans Khmer');
    expect(font('ស្រូវ 2026')).toBe('Noto Sans Khmer');
    expect(font('Rice', 'Noto Sans Khmer')).toBe('Noto Sans Khmer');
  });

  it('refuses a text the template does not ask for, an empty one and one that is too long', () => {
    const fails = (words: Record<string, string>) => projectFromTemplate(sampleTemplate(), start({ words }));
    expect(fails({ 'title-1': 'x' })).toEqual({ ok: false, slotId: 'title-1', message: 'This template does not ask for that text.' });
    expect(fails({ toString: 'x' })).toMatchObject({ ok: false, slotId: 'toString' });
    expect(fails({ 'slot-1': '  \n' })).toEqual({ ok: false, slotId: 'slot-1', message: 'Text cannot be empty.' });
    expect(fails({ 'slot-1': 'x'.repeat(5001) })).toEqual({ ok: false, slotId: 'slot-1', message: 'Text is at most 5000 characters.' });
  });
});

describe('reading a template folder', () => {
  const decodes = () => true;
  const open = (dir: string) => openTemplate(dir, decodes);
  const opened = async (change?: Change) => {
    const dir = await writeTemplate(join(await folder(), 'T.mstemplate'), change ? changed(change) : undefined);
    return { dir, t: () => open(dir) };
  };

  it('gives the template, each file with its asset, and the card picture', async () => {
    const { dir, t } = await opened();
    // Files the system leaves behind are ignored, never read.
    await writeFile(join(dir, '.DS_Store'), 'x');
    await writeFile(join(dir, 'media', 'Thumbs.db'), 'x');
    const o = await t();
    expect(o.template).toEqual(sampleTemplate());
    for (const [id, file] of Object.entries(o.template.media)) {
      const m = await o.media(id);
      expect(m.asset).toEqual(o.template.content.entities.assets[id]);
      expect(m.bytes.equals(await readFile(join(dir, file)))).toBe(true);
    }
    expect((await o.thumb())!.equals(png(32, 18))).toBe(true);
    await rm(join(dir, 'thumb.png'));
    expect(await (await t()).thumb()).toBeNull();
  });

  it('refuses a folder that is not a template, and one with a stranger in it', async () => {
    await expect(open(await folder())).rejects.toMatchObject({ code: 'E_NOT_FOUND', message: 'No MotionStudio template was found in that folder.' });
    const stranger = { code: 'E_CORRUPT', message: 'The package has a file or folder that does not belong in it.' };
    for (const make of [
      (d: string) => writeFile(join(d, 'run.exe'), 'x'),
      (d: string) => mkdir(join(d, 'other')),
      (d: string) => writeFile(join(d, 'media', '009.png'), 'x'),
      (d: string) => mkdir(join(d, 'media', 'deep')),
    ]) {
      const { dir, t } = await opened();
      await make(dir);
      await expect(t()).rejects.toMatchObject(stranger);
    }
  });

  it('refuses a missing file, a changed size and changed bytes', async () => {
    const missing = await opened();
    await rm(join(missing.dir, 'media', '001.png'));
    await expect(missing.t()).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'A file of the template is missing from the package.' });
    const mismatch = { code: 'E_CORRUPT', message: 'A file does not match the template’s description file.' };
    const longer = await opened();
    await appendFile(join(longer.dir, 'media', '001.png'), 'x');
    await expect(longer.t()).rejects.toMatchObject(mismatch);
    const swapped = await opened();
    const path = join(swapped.dir, 'media', '001.png');
    const bytes = await readFile(path);
    bytes[bytes.length - 20]! ^= 1;
    await writeFile(path, bytes);
    await expect((await swapped.t()).media('img-sky')).rejects.toMatchObject(mismatch);
  });

  it('checks again at every use, not only the first time', async () => {
    const { dir, t } = await opened();
    const first = await t();
    await first.media('img-sky');
    const path = join(dir, 'media', '001.png');
    const bytes = await readFile(path);
    bytes[bytes.length - 20]! ^= 1;
    await writeFile(path, bytes);
    await expect(first.media('img-sky')).rejects.toMatchObject({ code: 'E_CORRUPT' });
    await writeFile(join(dir, 'template.json'), JSON.stringify(changed((x) => (x.content.entities.layers.sky!.visible = false))));
    await expect(t()).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'The template has a hidden layer.' });
  });

  it('refuses a file that is honest about its bytes but not about what it is', async () => {
    /** Replaces one file and corrects its size and checksum, as a forger would. */
    const forged = async (id: string, file: string, bytes: Buffer, change: Change = () => undefined) => {
      const { dir, t } = await opened((x) => {
        Object.assign(x.content.entities.assets[id]!, { sizeBytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') });
        change(x);
      });
      await writeFile(join(dir, file), bytes);
      return (await t()).media(id);
    };
    await expect(forged('img-sky', 'media/001.png', png(17, 9))).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'An image of the template is not the size it says.' });
    await expect(forged('img-sky', 'media/001.png', Buffer.from('<svg onload="x"/>'))).rejects.toMatchObject({ code: 'E_CORRUPT', message: expect.stringMatching(/^An image cannot be used\./) });
    await expect(forged('snd-music', 'media/003.wav', png(4, 4))).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'A file of the template is not the type it says.' });
  });

  it('refuses an image the computer cannot decode, and a card picture that is too large or not a PNG', async () => {
    const { dir } = await opened();
    await expect((await openTemplate(dir, () => false)).media('img-sky')).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'An image is damaged.' });
    const card = { code: 'E_CORRUPT', message: 'The template’s card picture cannot be used.' };
    await expect((await openTemplate(dir, () => false)).thumb()).rejects.toMatchObject(card);
    for (const bad of [png(1025, 2), Buffer.from('GIF89a')]) {
      await writeFile(join(dir, 'thumb.png'), bad);
      await expect((await open(dir)).thumb()).rejects.toMatchObject(card);
    }
    await writeFile(join(dir, 'thumb.png'), Buffer.alloc(TEMPLATE_LIMITS.maxThumbBytes + 1));
    await expect((await open(dir)).thumb()).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'The template’s thumb.png is too large.' });
  });

  it('refuses text that is not UTF-8', async () => {
    const { dir, t } = await opened();
    await writeFile(join(dir, 'template.json'), Buffer.from([0x7b, 0xff, 0xfe, 0x7d]));
    await expect(t()).rejects.toMatchObject({ code: 'E_CORRUPT', message: 'The template’s description file is damaged.' });
  });

  it('refuses a media folder that is a link, also when it is swapped in later', async () => {
    const link = { code: 'E_CORRUPT', message: 'The package has a link in it. Links are not allowed.' };
    const { dir, t } = await opened();
    const o = await t();
    await rename(join(dir, 'media'), join(dir, '..', 'moved'));
    // A junction needs no rights on Windows; elsewhere this makes an ordinary link.
    await symlink(join(dir, '..', 'moved'), join(dir, 'media'), 'junction');
    await expect(o.media('img-sky')).rejects.toMatchObject(link);
    await expect(t()).rejects.toMatchObject(link);
  });

  it('refuses a file, a description or a card picture that is a link', async (ctx) => {
    const link = { code: 'E_CORRUPT', message: 'The package has a link in it. Links are not allowed.' };
    for (const name of ['media/001.png', 'template.json', 'thumb.png']) {
      const { dir, t } = await opened();
      const aside = join(dir, '..', 'aside');
      await rename(join(dir, name), aside);
      const made = await symlink(aside, join(dir, name)).then(
        () => true,
        (e: NodeJS.ErrnoException) => {
          if (process.platform === 'win32' && e.code === 'EPERM') return false; // file links need developer mode there
          throw e;
        },
      );
      if (!made) return ctx.skip();
      await expect(t()).rejects.toMatchObject(link);
    }
  });

  it('changes nothing in the folder it reads', async () => {
    const { dir, t } = await opened();
    const listing = async () => {
      const names = ['template.json', 'thumb.png', ...(await readdir(join(dir, 'media'))).map((n) => `media/${n}`)];
      return Promise.all(names.map(async (n) => `${n} ${createHash('sha256').update(await readFile(join(dir, n))).digest('hex')}`));
    };
    const before = await listing();
    const o = await t();
    for (const id of Object.keys(o.template.media)) await o.media(id);
    await o.thumb();
    expect(await listing()).toEqual(before);
    expect((await readdir(dir)).sort()).toEqual(['media', 'template.json', 'thumb.png']);
  });
});
