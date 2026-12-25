// DEV-231: the Library's Templates tab (PROJ-08) and "Save as a template" (PROJ-07), on the real routes. Main's file work
// is in unit/templateLibrary.test.ts and what goes into a template in unit/templateContent.test.ts; here the bridge is
// replaced.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { templatePicture } from '../../src/renderer/features/library/templatePicture';
import { resetGuards } from '../../src/renderer/nav/guard';
import { routes } from '../../src/renderer/router';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useSettingsStore } from '../../src/renderer/state/settingsStore';
import { useTemplatesStore } from '../../src/renderer/state/templates';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { MOTION_PRESETS } from '../../src/shared/commands';
import type { DisplayList } from '../../src/shared/evaluator';
import {
  NEW_PROJECT_DEFAULTS,
  TemplateSaveRequestSchema,
  newProjectDocument,
  ok,
  secondsToTicks as s,
  type Asset,
  type Layer,
  type OpenedProject,
  type ProjectDocument,
  type TemplateDetails,
  type TemplateItem,
  type TemplateList,
} from '../../src/shared/schema';
import { cutoutCharacter } from '../support/rig';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-25T10:00:00.000Z';
const store = () => useProjectStore.getState();
const toasts = () => useToastStore.getState().toasts;
const refused = (code: string, message: string) => ({ ok: false, error: { code, message } }) as never;

const card = (ref: string, extra: Partial<TemplateDetails> = {}): TemplateDetails => ({
  state: 'ok', ref, name: ref, category: 'stories', kind: 'scene', createdAt: NOW, duration: s(12), width: 1920, height: 1080, fps: 30, scenes: 1, texts: 2, characters: ['Alex'], files: 6, bytes: 4_404_019, ...extra,
});
const TALE = card('tale', { name: 'និទានខ្មែរ opening', description: 'Two friends by the river', note: 'Drawn by me' });
const LESSON = card('lesson', { name: 'Lesson', category: 'educational', scenes: 4, duration: s(45) });
const HOOK = card('hook', { name: 'Hook', category: 'social', width: 1080, height: 1920, duration: s(15), characters: [], files: 0, bytes: 0 });
const BAD: TemplateItem = { state: 'damaged', ref: 'bad', name: 'Old one', reason: '“003.png” is missing from the template.' };
const NEWER: TemplateItem = { state: 'newer', ref: 'newer', name: 'From tomorrow', reason: 'This template was made by a newer version of MotionStudio AI.' };

let api: ReturnType<typeof fakeApi>;
const answer = (items: TemplateItem[], extra: Partial<TemplateList> = {}) => vi.mocked(api.templates.list).mockResolvedValue(ok({ folder: 'ok', items, more: false, ...extra }) as never);
const folder = (name: string | null) => {
  const storage = { projectsFolder: null, exportsFolder: null, libraryFolder: name === null ? null : { displayName: name } };
  const snapshot = { settings: { shortcuts: {}, storage }, save: 'saved' as const, notice: null, seq: 5 };
  useSettingsStore.setState({ status: 'ready', snapshot, error: null });
  return snapshot;
};

/** Two scenes of 4 s. The first shows a sky, a title and an episode; the title is also in the second. */
function story(): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p1', scene: 'one', camera: 'cam' }, name: 'My film', settings: structuredClone(NEW_PROJECT_DEFAULTS.settings) as never, now: NOW, appVersion: '0.2.0' });
  const e = doc.entities;
  e.scenes = { one: { id: 'one', title: 'Opening', duration: s(4) }, two: { id: 'two', title: 'Classroom', duration: s(4) }, three: { id: 'three', title: 'Nothing yet', duration: s(2) } };
  doc.order.scenes = ['one', 'two', 'three'];
  addImage(doc, 'sky', 0, 8);
  addText(doc, 'title', 'និទានខ្មែរ', 0, 4);
  addText(doc, 'episode', 'Episode 1', 1, 4);
  addText(doc, 'title-again', 'និទានខ្មែរ', 4, 8);
  return doc;
}
function addAsset(doc: ProjectDocument, id: string, kind: Asset['kind'] = 'image'): void {
  const image = kind === 'image';
  doc.entities.assets[id] = {
    id, kind, name: `${id}.${image ? 'png' : 'mp3'}`, storage: 'copied', path: `assets/${image ? 'images' : 'audio'}/${id}.${image ? 'png' : 'mp3'}`, sizeBytes: 1024 * 1024, sha256: 'a'.repeat(64), mime: image ? 'image/png' : 'audio/mpeg',
    ...(image ? { image: { width: 100, height: 50, hasAlpha: true } } : { audio: { duration: s(60), sampleRate: 48000, channels: 2 } }),
    origin: { kind: 'import' }, importedAt: NOW,
  };
}
function addLayer(doc: ProjectDocument, layer: Partial<Layer> & Pick<Layer, 'id' | 'kind'>, from: number, to: number): void {
  doc.entities.layers[layer.id] = { name: layer.id, visible: true, locked: false, base: { x: 200, y: 100 }, anim: {}, blendMode: 'normal', ...layer };
  doc.order.visualRoot.splice(1, 0, layer.id);
  doc.entities.clips[`clip-${layer.id}`] = { id: `clip-${layer.id}`, layerId: layer.id, start: s(from), duration: s(to - from) };
}
function addImage(doc: ProjectDocument, id: string, from: number, to: number): void {
  addAsset(doc, id);
  addLayer(doc, { id, kind: 'object', assetId: id }, from, to);
}
const addText = (doc: ProjectDocument, id: string, value: string, from: number, to: number) => addLayer(doc, { id, kind: 'text', text: { value, fontFamily: 'Inter', fontSize: 72, color: '#FFFFFF', align: 'center' } }, from, to);
function addSound(doc: ProjectDocument, id: string, kind: 'music' | 'sfx' | 'voiceover'): void {
  addAsset(doc, id, 'audio');
  const e = doc.entities;
  e.audioTracks[`track-${id}`] = { id: `track-${id}`, name: id, kind, muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
  doc.order.audioTracks.push(`track-${id}`);
  e.audioClips[`sound-${id}`] = { id: `sound-${id}`, audioTrackId: `track-${id}`, source: { kind: 'asset', assetId: id }, start: 0, duration: s(8), trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
}
const openProject = (document = story(), availability: OpenedProject['availability'] = {}) => {
  store().load({ projectId: 'p1', displayName: 'My film', session: 'abcdefghijklmnop', document, revision: 0, availability } as OpenedProject);
  useEditorStore.getState().reset('p1');
};

const at = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
};
const where = (r: ReturnType<typeof at>) => r.state.location.pathname + r.state.location.search;
const cards = () => [...document.querySelectorAll('[data-template]')].map((c) => c.getAttribute('data-template'));
const button = (name: string | RegExp, within_: HTMLElement = document.body) => within(within_).getByRole('button', { name });
const click = async (el: HTMLElement) => act(async () => void fireEvent.click(el));
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

beforeEach(() => {
  api = fakeApi();
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  store().unload();
  useEditorStore.getState().reset(null);
  useTemplatesStore.setState({ list: null, error: null });
  useToastStore.getState().clear();
  resetGuards();
  folder('My library');
  vi.restoreAllMocks();
  vi.spyOn(templatePicture, 'draw').mockResolvedValue('cGljdHVyZQ==');
  setStageFactory(async () => ({ init: async () => undefined, render: () => undefined, resize: () => undefined, onTexture: () => () => undefined, onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: () => undefined, dispose: () => undefined }));
});

describe('the Templates tab (PROJ-08 AC1)', () => {
  it('opens from the sidebar with no project open, and only its own item is marked', async () => {
    answer([TALE]);
    const router = at('/templates');
    await screen.findByText('និទានខ្មែរ opening');
    expect(where(router)).toBe('/library?tab=templates');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Templates');
    const main = screen.getByRole('navigation', { name: 'Main' });
    expect([...main.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent)).toEqual(['Templates']);
    const save = button('Save this project as a template');
    expect(document.getElementById(save.getAttribute('aria-describedby')!)?.textContent).toBe('Open a project first.');
    await click(save);
    expect(screen.queryByRole('dialog', { name: 'Save as a template' })).toBeNull();
    // The other tabs still need one.
    await click(screen.getByRole('tab', { name: 'Asset Library' }));
    expect(screen.getByText('No project is open')).toBeTruthy();
    expect([...main.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent)).toEqual(['Asset Library']);
  });

  it('shows what each template holds, and counts them from the data', async () => {
    answer([TALE, LESSON, HOOK, BAD]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toEqual(['tale', 'lesson', 'hook', 'bad']));
    expect(button(/^0:12 · 16:9/).textContent).toContain('Animated stories · 1 scene');
    expect(button(/^0:45 · 16:9/).textContent).toContain('Educational videos · 4 scenes');
    expect(button(/^0:15 · 9:16/).textContent).toContain('Hook');
    expect(document.querySelector('[data-template="tale"] img')?.getAttribute('src')).toBe('ms-media://templates/thumb/tale');
    expect(screen.getByRole('tab', { name: 'Templates 4' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Template categories' });
    expect(within(nav).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All templates4', 'Educational videos1', 'Animated stories1', 'Software tutorials0', 'YouTube introductions0', 'Product demonstrations0', 'Social media videos1', 'Marketing videos0', 'Character conversations0', 'Animated infographics0', 'Language learning videos0',
    ]);
    await click(button(/^Educational videos/, nav));
    expect(cards()).toEqual(['lesson']);
    await click(button(/^Software tutorials/, nav));
    expect(screen.getByText('No template is in Software tutorials.')).toBeTruthy();
  });

  it('shows a mark when a picture cannot be shown', async () => {
    answer([TALE]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toEqual(['tale']));
    act(() => void fireEvent.error(document.querySelector('[data-template="tale"] img')!));
    expect(document.querySelector('[data-template="tale"] img')).toBeNull();
  });

  it('searches the name, the description and the category', async () => {
    answer([TALE, LESSON, HOOK, NEWER]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toHaveLength(4));
    const search = screen.getByRole('searchbox', { name: 'Search Templates' });
    for (const [words, found] of [['  និទាន ', ['tale']], ['RIVER', ['tale']], ['educational', ['lesson']], ['tomorrow', ['newer']], ['zebra', []]] as const) {
      type(search, words);
      expect(cards(), words).toEqual(found);
    }
    expect(screen.getByText('No template matches “zebra”.')).toBeTruthy();
    await click(button('Clear search'));
    expect(cards()).toHaveLength(4);
  });

  it('shows the details of the one that is chosen', async () => {
    answer([TALE, HOOK]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toHaveLength(2));
    const details = () => screen.getByRole('complementary', { name: 'Template details' });
    expect(details().textContent).toBe('Select an item to preview it and see its details.');
    await click(document.querySelector('[data-template="tale"]')!);
    const facts = () => [...details().querySelectorAll('dl > div')].map((d) => [...d.children].map((c) => c.textContent).join(': '));
    expect(facts()).toEqual(['Category: Animated stories', 'Duration: 0:12', 'Size: 1920×1080 · 30 fps', 'Scenes: 1', 'Texts: 2', 'Characters: Alex', 'Files: 6 · 4.2 MB', 'Source and rights: Drawn by me']);
    expect(details().textContent).toContain('Two friends by the river');
    await click(document.querySelector('[data-template="hook"]')!);
    expect(facts().slice(5)).toEqual(['Characters: None', 'Files: None', 'Source and rights: Not given']);
  });

  it('keeps the card of a template that cannot be used, with the reason and only Delete (AC5)', async () => {
    answer([TALE, BAD, NEWER]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toEqual(['tale', 'bad', 'newer']));
    expect(document.querySelector('[data-template="bad"]')?.textContent).toBe('DamagedOld one“003.png” is missing from the template.');
    expect(document.querySelector('[data-template="newer"]')?.textContent).toContain('Needs a newer version of MotionStudio AI');
    await click(document.querySelector('[data-template="bad"]')!);
    const details = screen.getByRole('complementary', { name: 'Template details' });
    expect(details.textContent).toContain('“003.png” is missing from the template.');
    expect(within(details).getAllByRole('button').map((b) => b.textContent)).toEqual(['Delete']);
  });

  it('asks for a folder first', async () => {
    answer([], { folder: 'notSet' });
    at('/library?tab=templates');
    await screen.findByText('Choose a folder for your templates. It can be any folder on this computer.');
    vi.mocked(api.dialogs.chooseFolder).mockResolvedValue(ok({ token: 'A'.repeat(22), kind: 'folder', displayName: 'Art', purpose: 'settingsFolder' }) as never);
    vi.mocked(api.settings.setFolder).mockResolvedValue(ok({ saved: false, snapshot: folder(null), check: { state: 'notWritable', freeBytes: null } }) as never);
    await click(button('Choose folder…'));
    expect(within(screen.getByRole('tabpanel')).getByRole('alert').textContent).toBe('That folder was not saved: MotionStudio AI cannot write to it.');
    vi.mocked(api.settings.setFolder).mockResolvedValue(ok({ saved: true, snapshot: folder('Art'), check: { state: 'ok', freeBytes: null } }) as never);
    answer([TALE]);
    await click(button('Choose folder…'));
    expect(api.settings.setFolder).toHaveBeenCalledWith(expect.objectContaining({ key: 'libraryFolder' }));
    await waitFor(() => expect(cards()).toEqual(['tale']));
  });

  it('says when the folder is gone, and looks again', async () => {
    answer([], { folder: 'notFound' });
    at('/library?tab=templates');
    await screen.findByText('Your library folder was not found. If it is on another drive, connect it.');
    expect(button('Choose folder…')).toBeTruthy();
    answer([TALE]);
    await click(button('Try again'));
    expect(cards()).toEqual(['tale']);
  });

  it('shows that it is loading, then that there is nothing', async () => {
    let done!: (v: never) => void;
    vi.mocked(api.templates.list).mockReturnValue(new Promise((r) => (done = r)) as never);
    at('/library?tab=templates');
    expect(screen.getByText('Loading templates…')).toBeTruthy();
    await act(async () => done(ok({ folder: 'ok', items: [], more: false }) as never));
    expect(screen.getByText('No templates yet')).toBeTruthy();
    expect(screen.queryByText('Loading templates…')).toBeNull();
  });

  it('says when the list could not be read, and when it is not the whole list', async () => {
    vi.mocked(api.templates.list).mockResolvedValue(refused('E_IO', 'The disk did not answer.'));
    at('/library?tab=templates');
    expect((await within(screen.getByRole('tabpanel')).findByRole('alert')).textContent).toContain('The disk did not answer.');
    answer([TALE], { more: true });
    await click(button('Try again'));
    expect(screen.getByText(/more than 500 templates\. Only 500 are shown/)).toBeTruthy();
  });

  it('moves between the cards and between the categories with the arrow keys, and each list is one Tab stop', async () => {
    answer([TALE, LESSON, HOOK, NEWER]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toHaveLength(4));
    const stops = () => [...document.querySelectorAll('[data-template][tabindex="0"]')].map((c) => c.getAttribute('data-template'));
    expect(stops()).toEqual(['tale']);
    // Three cards in a row; the test page has no layout of its own.
    const order = ['tale', 'lesson', 'hook', 'newer'];
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const ref = this.getAttribute('data-template');
      const top = ref ? Math.floor(order.indexOf(ref) / 3) * 200 : [...(this.parentElement?.children ?? [])].indexOf(this) * 32;
      return { top } as DOMRect;
    });
    const press = async (key: string) => act(async () => void fireEvent.keyDown(document.activeElement!, { key }));
    act(() => document.querySelector<HTMLElement>('[data-template="tale"]')!.focus());
    for (const [key, ref] of [['ArrowRight', 'lesson'], ['ArrowLeft', 'tale'], ['ArrowDown', 'newer'], ['ArrowDown', 'newer'], ['ArrowUp', 'tale'], ['ArrowLeft', 'tale'], ['End', 'newer'], ['Home', 'tale']] as const) {
      await press(key);
      expect(document.activeElement?.getAttribute('data-template'), key).toBe(ref);
      expect(stops(), key).toEqual([ref]);
      expect(document.activeElement?.getAttribute('aria-pressed'), key).toBe('true');
    }
    const categories = screen.getByRole('navigation', { name: 'Template categories' });
    act(() => button(/^All templates/, categories).focus());
    await press('ArrowDown');
    expect(document.activeElement).toBe(button(/^Educational/, categories));
    expect(cards()).toEqual(['lesson']);
    expect(categories.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('marks Khmer words as Khmer for screen readers', async () => {
    answer([TALE, LESSON]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(screen.getByText('និទានខ្មែរ opening').lang).toBe('km');
    expect(screen.getByText('Lesson').lang).toBe('en');
  });

  it('takes only the newest answer', async () => {
    const waiting: ((v: never) => void)[] = [];
    vi.mocked(api.templates.list).mockImplementation(() => new Promise((r) => waiting.push(r)) as never);
    at('/library?tab=templates');
    await click(screen.getByRole('tab', { name: /Motion Library/ }));
    await click(screen.getByRole('tab', { name: /^Templates/ }));
    expect(waiting).toHaveLength(2);
    await act(async () => waiting[1]!(ok({ folder: 'ok', items: [LESSON], more: false }) as never));
    await act(async () => waiting[0]!(ok({ folder: 'ok', items: [TALE], more: false }) as never));
    expect(cards()).toEqual(['lesson']);
  });

  it('moves between the three tabs with the arrow keys, past the one that is not built', async () => {
    openProject();
    at('/library');
    const tabs = () => screen.getAllByRole('tab').map((t) => [t.textContent, t.getAttribute('aria-selected'), t.getAttribute('aria-disabled')]);
    expect(tabs()).toEqual([['Asset Library 1', 'true', null], [`Motion Library ${MOTION_PRESETS.length}`, 'false', null], ['Effects & Transitions', 'false', 'true'], ['Templates ', 'false', null]]);
    await act(async () => void fireEvent.keyDown(screen.getByRole('tab', { name: /Asset Library/ }), { key: 'End' }));
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /^Templates/ }));
    expect(document.activeElement?.getAttribute('aria-selected')).toBe('true');
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' }));
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Motion Library/ }));
  });
});

describe('deleting a template (PROJ-08 AC6)', () => {
  const chosen = async () => {
    answer([TALE, LESSON]);
    at('/library?tab=templates');
    await waitFor(() => expect(cards()).toHaveLength(2));
    await click(document.querySelector('[data-template="tale"]')!);
  };

  it('leaves at once, and Undo brings it back', async () => {
    await chosen();
    answer([LESSON]);
    await click(button('Delete'));
    expect(api.templates.delete).toHaveBeenCalledWith({ ref: 'tale' });
    expect(cards()).toEqual(['lesson']);
    expect(document.activeElement).toBe(document.querySelector('[data-template="lesson"]'));
    expect(toasts()).toMatchObject([{ tone: 'info', title: 'Template deleted', detail: '“និទានខ្មែរ opening”', action: { label: 'Undo' } }]);
    answer([TALE, LESSON]);
    await act(async () => toasts()[0]!.action!.run());
    expect(api.templates.undoDelete).toHaveBeenCalledWith({ ref: 'tale' });
    await waitFor(() => expect(cards()).toEqual(['tale', 'lesson']));
  });

  it('says nothing when the answer was no, and why when it failed', async () => {
    await chosen();
    vi.mocked(api.templates.delete).mockResolvedValue(refused('E_DENIED', 'Not allowed.'));
    await click(button('Delete'));
    expect(toasts()).toEqual([]);
    expect(cards()).toEqual(['tale', 'lesson']);
    vi.mocked(api.templates.delete).mockResolvedValue(refused('E_NOT_FOUND', 'This template is no longer in your library.'));
    await click(button('Delete'));
    expect(toasts()).toMatchObject([{ tone: 'error', title: 'The template was not deleted', detail: 'This template is no longer in your library.' }]);
  });

  it('says when it is too late to undo', async () => {
    await chosen();
    await click(button('Delete'));
    vi.mocked(api.templates.undoDelete).mockResolvedValue(refused('E_NOT_FOUND', 'It is too late to undo.'));
    await act(async () => toasts()[0]!.action!.run());
    await waitFor(() => expect(toasts()[0]).toMatchObject({ tone: 'error', title: 'The template could not be restored', detail: 'It is too late to undo.' }));
  });
});

describe('Save as a template (PROJ-07)', () => {
  const dialog = () => screen.getByRole('dialog', { name: 'Save as a template' });
  const saveButton = () => button('Save template', dialog());
  const why = () => document.getElementById(saveButton().getAttribute('aria-describedby') ?? '')?.textContent;
  const field = (name: string) => within(dialog()).getByRole('textbox', { name }) as HTMLInputElement;
  const useOf = (words: string) => within(dialog()).getByRole('combobox', { name: `What to do with “${words}”` }) as HTMLSelectElement;
  const sent = (n = 0) => TemplateSaveRequestSchema.parse(vi.mocked(api.templates.save).mock.calls[n]![0]);
  const layersOf = (req: ReturnType<typeof sent>) => Object.keys(req.draft.content.entities.layers).sort();
  const show = async (document_?: ProjectDocument, availability?: OpenedProject['availability']) => {
    openProject(document_, availability);
    vi.mocked(api.templates.save).mockResolvedValue(ok({ ref: 'tpl-new' }) as never);
    const router = at('/library?tab=templates');
    await screen.findByText('No templates yet');
    await click(button('Save this project as a template'));
    return router;
  };

  it('saves the scene at the playhead, and leaves the project as it was (AC1)', async () => {
    openProject();
    store().apply('Rename', (d) => void (d.entities.scenes.one!.title = 'Start'));
    act(() => useEditorStore.setState({ playhead: s(5) }));
    vi.mocked(api.templates.save).mockResolvedValue(ok({ ref: 'tpl-new' }) as never);
    at('/library?tab=templates');
    const before = { ...store() };
    await click(await screen.findByRole('button', { name: 'Save this project as a template' }));
    expect(within(dialog()).getByRole('combobox', { name: 'Scene to save' })).toHaveProperty('value', 'two');
    type(field('Name'), '  Classroom  ');
    fireEvent.change(within(dialog()).getByRole('combobox', { name: 'Category' }), { target: { value: 'educational' } });
    type(field('Description'), ' A lesson ');
    type(field(/Source and rights/ as never), 'Drawn by me');
    await click(saveButton());
    const req = sent();
    expect(req).toMatchObject({ projectId: 'p1', thumb: 'cGljdHVyZQ==', draft: { kind: 'scene', name: 'Classroom', category: 'educational', description: 'A lesson', note: 'Drawn by me' } });
    expect(req.draft.content.order.scenes).toEqual(['two']);
    expect(layersOf(req)).toEqual(['cam', 'sky', 'title-again']);
    expect(templatePicture.draw).toHaveBeenCalledWith(expect.objectContaining({ order: expect.objectContaining({ scenes: ['two'] }) }), 'abcdefghijklmnop');
    expect(store().doc).toBe(before.doc);
    expect(store().past).toBe(before.past);
    expect(store().revision).toBe(before.revision);
    expect(screen.queryByRole('dialog', { name: 'Save as a template' })).toBeNull();
  });

  it('ends with Show, which opens the new template whatever was filtered', async () => {
    const router = await show();
    type(field('Name'), 'Opening');
    answer([TALE, card('tpl-new', { name: 'Opening' })]);
    await click(saveButton());
    expect(toasts()).toMatchObject([{ tone: 'success', title: 'Saved to your templates', action: { label: 'Show' } }]);
    await waitFor(() => expect(cards()).toEqual(['tale', 'tpl-new']));
    type(screen.getByRole('searchbox'), 'river');
    expect(cards()).toEqual(['tale']);
    await act(async () => toasts()[0]!.action!.run());
    expect(where(router)).toBe('/library?tab=templates&template=tpl-new');
    expect(cards()).toEqual(['tale', 'tpl-new']);
    expect(document.querySelector('[data-template="tpl-new"]')?.getAttribute('aria-pressed')).toBe('true');
    // The search is the user's again.
    type(screen.getByRole('searchbox'), 'river');
    expect(cards()).toEqual(['tale']);
  });

  it('saves the whole project, with one answer for texts with the same words', async () => {
    await show();
    await click(within(dialog()).getByRole('radio', { name: 'Whole project' }));
    const row = useOf('និទានខ្មែរ').closest('li')!;
    expect(row.textContent).toContain('in 2 places');
    expect(useOf('Episode 1').closest('li')!.textContent).not.toContain('places');
    type(within(row).getByRole('textbox', { name: 'Label' }), 'Title of the tale');
    fireEvent.change(useOf('Episode 1'), { target: { value: 'keep' } });
    expect(within(useOf('Episode 1').closest('li')!).queryByRole('textbox')).toBeNull();
    type(field('Name'), 'Film');
    await click(saveButton());
    const { draft } = sent();
    expect(draft).toMatchObject({ kind: 'project', slots: [{ label: 'Title of the tale' }] });
    expect(draft.slots[0]!.layerIds.sort()).toEqual(['title', 'title-again']);
    expect(draft.content.order.scenes).toEqual(['one', 'two', 'three']);
    expect(layersOf(sent())).toEqual(['cam', 'episode', 'sky', 'title', 'title-again']);
  });

  it('drops a text that is left out, and keeps the answer when the scene changes', async () => {
    await show();
    fireEvent.change(useOf('និទានខ្មែរ'), { target: { value: 'leaveOut' } });
    fireEvent.change(within(dialog()).getByRole('combobox', { name: 'Scene to save' }), { target: { value: 'two' } });
    expect(useOf('និទានខ្មែរ').value).toBe('leaveOut');
    type(field('Name'), 'Sky');
    await click(saveButton());
    expect(layersOf(sent())).toEqual(['cam', 'sky']);
    expect(sent().draft.slots).toEqual([]);
  });

  it('names every file it copies; sounds stay out until they are ticked (AC4)', async () => {
    const doc = story();
    for (const id of ['desk', 'lamp', 'tree', 'house']) addImage(doc, id, 0, 4);
    addSound(doc, 'theme', 'music');
    addSound(doc, 'pop', 'sfx');
    addSound(doc, 'my-voice', 'voiceover');
    await show(doc);
    expect(dialog().textContent).toMatch(/5 images · 5\.0 MB · \w+\.png, \w+\.png, \w+\.png, and 2 more/);
    await click(button('Show all', dialog()));
    expect(within(within(dialog()).getByRole('list', { name: 'Images that are copied' })).getAllByRole('listitem').map((l) => l.textContent).sort()).toEqual(['desk', 'house', 'lamp', 'sky', 'tree'].map((n) => `${n}.png · 1.0 MB`));
    expect(dialog().textContent).toContain('Not copied: 1 voice recording');
    expect(dialog().textContent).not.toContain('my-voice');
    const theme = within(dialog()).getByRole('checkbox', { name: 'theme.mp3 (music) · 1.0 MB' }) as HTMLInputElement;
    expect(theme.checked).toBe(false);
    expect((within(dialog()).getByRole('checkbox', { name: 'pop.mp3 (sound effect) · 1.0 MB' }) as HTMLInputElement).checked).toBe(false);
    type(field('Name'), 'Opening');
    await click(theme);
    expect(why()).toBeUndefined();
    await click(saveButton());
    const { entities, order } = sent().draft.content;
    expect(Object.values(entities.assets).map((a) => a.name).sort()).toEqual(['desk.png', 'house.png', 'lamp.png', 'sky.png', 'theme.mp3', 'tree.png']);
    expect(order.audioTracks).toEqual(['track-theme']);
  });

  it('says that a mouth will move in silence, only where a voice is heard', async () => {
    const doc = story();
    const parts = { torso: 'p1', head: 'p2', arm: 'p3', hand: 'p4', mouthRest: 'p5', mouthOpen: 'p6' };
    for (const id of Object.values(parts)) addAsset(doc, id);
    doc.entities.characters.alex = cutoutCharacter('alex', 'Alex', parts);
    const keys = [[0.5, 'alex_AI'], [1, 'alex_rest'], [5, 'alex_AI'], [6, 'alex_rest']] as const;
    addLayer(doc, { id: 'alex-layer', kind: 'character', characterId: 'alex', anim: { 'swap.alex_mouths': { keys: keys.map(([t, value], i) => ({ id: `m${i}`, t: s(t), value, ease: 'hold' as const })) } } }, 0, 8);
    addSound(doc, 'my-voice', 'voiceover');
    doc.entities.audioClips['sound-my-voice']!.duration = s(3); // so not in the second scene
    await show(doc);
    const line = 'Mouths keep moving, but in silence, because voices are not copied.';
    expect(dialog().textContent).toContain(line);
    fireEvent.change(within(dialog()).getByRole('combobox', { name: 'Scene to save' }), { target: { value: 'two' } });
    expect(dialog().textContent).not.toContain(line);
  });

  it('says that a movement across the edge of the scene is kept exactly', async () => {
    const doc = story();
    doc.entities.layers.sky!.anim = { x: { keys: [{ id: 'k1', t: s(3), value: 0, ease: 'inOut' }, { id: 'k2', t: s(5), value: 100, ease: 'linear' }] } };
    await show(doc);
    expect(dialog().textContent).toContain('1 movement runs past this scene. It is kept exactly, with a key on every frame near the edge.');
    await click(within(dialog()).getByRole('radio', { name: 'Whole project' }));
    expect(dialog().textContent).not.toContain('runs past');
  });

  it('is off with the reason: nothing to show, missing images, nothing left', async () => {
    const doc = story();
    addImage(doc, 'desk', 0, 4);
    addText(doc, 'words', 'Only words', 8, 10);
    await show(doc, { sky: 'missing', desk: 'missing' });
    type(field('Name'), 'Opening');
    expect(why()).toBe('2 images are missing. Relink them first.');
    expect(within(dialog()).getByRole('status').textContent).toMatch(/desk\.png/);
    expect(within(dialog()).getByRole('status').textContent).toMatch(/sky\.png/);
    await click(saveButton());
    expect(api.templates.save).not.toHaveBeenCalled();
    act(() => store().setAvailability({ desk: 'ok' }));
    expect(why()).toBe('1 image is missing. Relink it first.');
    const scene = within(dialog()).getByRole('combobox', { name: 'Scene to save' });
    fireEvent.change(scene, { target: { value: 'three' } });
    expect(why()).toBeUndefined();
    fireEvent.change(useOf('Only words'), { target: { value: 'leaveOut' } });
    expect(why()).toBe('Nothing is left to show. Keep at least one text.');
  });

  it('is off for an empty scene, and for more texts to fill in than a template can ask for', async () => {
    const doc = story();
    for (let n = 1; n <= 101; n++) addText(doc, `t${n}`, `Words ${n}`, 0, 4);
    await show(doc);
    // 103 texts: the first 100 start as Fill in. The list starts short.
    expect(why()).toBeUndefined();
    expect(within(dialog()).getAllByRole('combobox', { name: /^What to do/ })).toHaveLength(50);
    await click(button('Show all 103 texts', dialog()));
    const all = within(dialog()).getAllByRole('combobox', { name: /^What to do/ }) as HTMLSelectElement[];
    expect(all.map((u) => u.value).filter((v) => v === 'fillIn')).toHaveLength(100);
    fireEvent.change(all.at(-1)!, { target: { value: 'fillIn' } });
    expect(why()).toBe('The template asks for more than 100 texts.');
    fireEvent.change(within(dialog()).getByRole('combobox', { name: 'Scene to save' }), { target: { value: 'three' } });
    expect(why()).toBe('This scene is empty.');
  });

  it('asks for a name, and for a label for each text to fill in', async () => {
    await show();
    await click(saveButton());
    expect(within(dialog()).getByRole('alert').textContent).toBe('Enter a name.');
    expect(document.activeElement).toBe(field('Name'));
    type(field('Name'), 'Opening');
    const label = within(useOf('Episode 1').closest('li')!).getByRole('textbox', { name: 'Label' });
    type(label, '  ');
    await click(saveButton());
    expect(within(dialog()).getByRole('alert').textContent).toMatch(/^Enter a label/);
    expect(document.activeElement).toBe(label);
    expect(api.templates.save).not.toHaveBeenCalled();
  });

  it('asks for the folder first when none is set, then goes on', async () => {
    folder(null);
    await show();
    expect(within(dialog()).queryByRole('button', { name: 'Save template' })).toBeNull();
    vi.mocked(api.dialogs.chooseFolder).mockResolvedValue(ok({ token: 'A'.repeat(22), kind: 'folder', displayName: 'Art', purpose: 'settingsFolder' }) as never);
    vi.mocked(api.settings.setFolder).mockImplementation(async () => ok({ saved: true, snapshot: { ...folder(null), settings: { shortcuts: {}, storage: { projectsFolder: null, exportsFolder: null, libraryFolder: { displayName: 'Art' } } }, seq: 6 }, check: { state: 'ok', freeBytes: null } }) as never);
    vi.mocked(api.templates.list).mockClear();
    await click(button('Choose folder…', dialog()));
    expect(field('Name')).toBeTruthy();
    expect(saveButton()).toBeTruthy();
    // The Templates tab behind the window follows, also when nothing is saved after all.
    expect(api.templates.list).toHaveBeenCalledOnce();
  });

  it('keeps what was typed when the save fails, and shows the reason (AC5)', async () => {
    await show();
    type(field('Name'), 'Opening');
    let done!: (v: never) => void;
    vi.mocked(api.templates.save).mockReturnValueOnce(new Promise((r) => (done = r)) as never);
    await click(saveButton());
    expect(saveButton().getAttribute('aria-busy')).toBe('true');
    // It cannot be closed or sent twice meanwhile.
    await click(saveButton());
    await click(button('Cancel', dialog()));
    await click(button('Close', dialog()));
    expect(api.templates.save).toHaveBeenCalledTimes(1);
    await act(async () => done(refused('E_IO', 'The disk is full.')));
    expect(within(dialog()).getByRole('alert').textContent).toBe('The disk is full.');
    expect(field('Name').value).toBe('Opening');
    await click(saveButton());
    expect(api.templates.save).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog', { name: 'Save as a template' })).toBeNull();
  });

  it('saves without a picture when none could be drawn', async () => {
    await show();
    vi.mocked(templatePicture.draw).mockResolvedValue(null);
    type(field('Name'), 'Opening');
    await click(saveButton());
    expect(sent()).not.toHaveProperty('thumb');
    expect(toasts()[0]?.title).toBe('Saved to your templates');
  });

  it('asks before typed words are lost, but not when there are none', async () => {
    await show();
    await click(button('Close', dialog()));
    expect(screen.queryByRole('dialog', { name: 'Save as a template' })).toBeNull();
    // The focus goes back to the button that opened it. A real click focuses it; the test has to.
    act(() => button('Save this project as a template').focus());
    await click(button('Save this project as a template'));
    expect(document.activeElement).toBe(field('Name'));
    await click(button('Cancel', dialog()));
    expect(document.activeElement).toBe(button('Save this project as a template'));
    await click(button('Save this project as a template'));
    type(field('Name'), 'Opening');
    await click(button('Close', dialog()));
    await click(button('Stay', await screen.findByRole('dialog', { name: 'Leave Save as a template?' })));
    expect(field('Name').value).toBe('Opening');
    await click(button('Close', dialog()));
    await click(button('Leave', await screen.findByRole('dialog', { name: 'Leave Save as a template?' })));
    expect(screen.queryByRole('dialog', { name: 'Save as a template' })).toBeNull();
  });

  it('opens from the project menu on any screen', async () => {
    openProject();
    at('/library');
    await click(button('Project actions'));
    const items = screen.getAllByRole('menuitem').map((i) => i.textContent);
    expect(items.slice(1, 3)).toEqual(['Save As…', 'Save as template…']);
    await click(screen.getByRole('menuitem', { name: 'Save as template…' }));
    expect(within(dialog()).getByRole('combobox', { name: 'Scene to save' })).toHaveProperty('value', 'one');
  });
});

describe('the card picture', () => {
  it('is the middle frame of the first scene, 512 px on its longest side', async () => {
    vi.mocked(templatePicture.draw).mockRestore();
    const doc = story();
    addImage(doc, 'late', 3, 8); // not there yet in the middle of the first scene
    doc.settings.width = 1080;
    doc.settings.height = 1920;
    const calls: string[] = [];
    const render = vi.fn((_list: DisplayList) => void calls.push('render'));
    const dispose = vi.fn();
    const init = vi.fn(async () => undefined);
    const preload = vi.fn(async (_ids: readonly string[]) => []);
    const preloadText = vi.fn(async (_texts: readonly unknown[]) => []);
    setStageFactory(async (url) => {
      expect(url('sky')).toBe('ms-media://abcdefghijklmnop/asset/sky');
      return { init, preload, preloadText, render, dispose } as never;
    });
    // jsdom has no canvas of its own.
    const drawImage = vi.fn((from: HTMLCanvasElement, ..._to: number[]) => void calls.push(from instanceof HTMLCanvasElement ? 'copy' : 'other'));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, done, kind) {
      done(new Blob([`${this.width}x${this.height} ${kind}`]));
    });
    expect(atob((await templatePicture.draw(doc, 'abcdefghijklmnop'))!)).toBe('288x512 image/png');
    expect(init).toHaveBeenCalledWith(expect.anything(), { width: 1080, height: 1920, quality: 0.5 });
    expect(preload.mock.calls[0]![0]).toEqual(['sky', 'late']);
    expect(preloadText.mock.calls[0]![0]).toHaveLength(3);
    expect(render.mock.calls[0]![0].items.map((i) => i.layerId)).toEqual(['sky', 'title', 'episode']);
    expect(calls).toEqual(['render', 'copy']); // in one task, or the drawing could be gone
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('does not keep the save waiting for ever', async () => {
    vi.mocked(templatePicture.draw).mockRestore();
    vi.useFakeTimers();
    try {
      setStageFactory(() => new Promise(() => undefined));
      const picture = templatePicture.draw(story(), 'abcdefghijklmnop');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await picture).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('is null, and stops nothing, when this computer cannot draw it', async () => {
    vi.mocked(templatePicture.draw).mockRestore();
    const dispose = vi.fn();
    setStageFactory(async () => ({ init: async () => { throw new Error('No WebGL.'); }, dispose }) as never);
    expect(await templatePicture.draw(story(), 'abcdefghijklmnop')).toBeNull();
    expect(dispose).toHaveBeenCalled();
  });
});
