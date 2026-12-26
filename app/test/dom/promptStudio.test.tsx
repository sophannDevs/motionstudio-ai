// DEV-286 (STORY-08, STORY-09): a typed prompt becomes an animation with one press, in the whole app with a fake
// bridge. No canvas here, so the picture itself is proven by the e2e test and the try-out.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { resetGuards } from '../../src/renderer/nav/guard';
import { audioEngine } from '../../src/renderer/audio/engine';
import { PLAN_MARK } from '../../src/shared/commands';
import { useConfirmStore } from '../../src/renderer/state/confirmStore';
import { undo } from '../../src/renderer/state/projectActions';
import { plainImages, usePromptStudio } from '../../src/renderer/state/promptStudio';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useVoiceUi } from '../../src/renderer/state/voiceActions';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, ok, validateProject, type Asset, type MsApi, type ProjectDocument } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-25T09:00:00.000Z';
const image = (id: string, hasAlpha = true, origin: Asset['origin'] = { kind: 'import' }): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width: 1000, height: 1000, hasAlpha }, origin, importedAt: NOW,
});
const take = (id: string): Asset => ({
  id, kind: 'audio', name: `${id}.wav`, storage: 'copied', path: `assets/audio/${id}.wav`, sizeBytes: 100, sha256: 'b'.repeat(64), mime: 'audio/wav', audio: { duration: 2 * TIMEBASE, sampleRate: 48000, channels: 1 }, origin: { kind: 'generated', engine: 'voxcpm2' }, importedAt: NOW,
});
function project(): ProjectDocument {
  const d = structuredClone(newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' }));
  const poses = ['mia-stand', 'mia-walk-1', 'mia-walk-2', 'mia-happy'];
  for (const a of [image('street', false), image('photo', false), image('crystal'), ...poses.map((p) => image(p))]) d.entities.assets[a.id] = a;
  d.entities.characters['mia'] = {
    id: 'mia', name: 'Mia', kind: 'cutout', speakerColor: '#9DB8FF',
    rig: {
      parts: { body: { id: 'body', name: 'Body', swapSetId: 'set', pivot: { x: 500, y: 500 }, rest: { x: 500, y: 500, rotation: 0, scaleX: 1, scaleY: 1 } } },
      drawOrder: ['body'], swapSets: { set: { id: 'set', slot: 'pose', name: 'Poses', defaultVariantId: 'v0', variants: poses.map((p, i) => ({ id: `v${i}`, name: p, assetId: p })) } },
    },
  };
  return d;
}

let api: MsApi;
let made = 0;
beforeEach(() => {
  resetGuards();
  made = 0;
  vi.spyOn(audioEngine, 'readSounds').mockResolvedValue(new Map());
  vi.spyOn(plainImages, 'make').mockResolvedValue('AAAA');
  api = fakeApi();
  vi.mocked(api.voice.status).mockResolvedValue(ok({ engine: 'voxcpm2', state: 'ready', device: 'cpu' }) as never);
  vi.mocked(api.voice.generate).mockImplementation(async () => ok({ asset: take(`a-gen${++made}`), chunks: [{ chars: 12, seconds: 2 }], device: 'cpu', modelVersion: 'test' }) as never);
  vi.mocked(api.assets.saveImage).mockImplementation(async (r) => ok({ asset: { ...image(`plain-${r.label}`, false, { kind: 'generated', engine: 'plain-picture' }), name: `${r.label}.png` } }) as never);
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  useProjectStore.getState().unload();
  useVoiceUi.setState({ status: null, running: false, queue: [], current: null, progress: null, errors: {}, stopRequested: false });
  load(project());
});
afterEach(() => vi.restoreAllMocks());

const load = (document: ProjectDocument, session = 'abcdefghijklmnop') => useProjectStore.getState().load({ projectId: 'p1', displayName: 'Demo', session, document, revision: 0, availability: {} });
const doc = () => useProjectStore.getState().doc!;
const history = () => useProjectStore.getState().past.map((e) => e.label);
const layers = () => Object.values(doc().entities.layers).filter((l) => l.kind !== 'camera');
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const answer = (v: string) => act(async () => useConfirmStore.getState().answer(v));
const type = (value: string) => fireEvent.change(screen.getByRole('textbox', { name: 'Animation prompt' }), { target: { value } });
const list = () => screen.getByRole('region', { name: 'What the app understood' });
function open() {
  const router = createMemoryRouter(routes, { initialEntries: ['/ai-studio'] });
  render(<RouterProvider router={router} />);
  return router;
}
const CLEAR = 'Mia walks in from the left. She is happy.';

describe('the animation prompt (DEV-286)', () => {
  it('builds a clear prompt with one press, opens Preview, and one undo takes all of it away', async () => {
    const router = open();
    expect(screen.getByRole('radio', { name: 'Animation prompt' })).toHaveProperty('checked', true);
    const before = JSON.stringify(doc());
    type(CLEAR);
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(button('Generate Animation'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/preview'));
    expect(history()).toEqual(['Generate animation']);
    expect(layers().length).toBeGreaterThan(1);
    expect(validateProject(doc()).ok).toBe(true);
    expect(doc().entities.scenes[doc().order.scenes[0]!]!.description).toBe(PLAN_MARK);
    act(() => undo());
    expect(JSON.stringify(doc())).toBe(before);
  });

  it('stops at the list when a part cannot be shown, and goes on when asked', async () => {
    const router = open();
    type('Mia walks in from the left. Mia juggles.');
    fireEvent.click(button('Generate Animation'));
    expect(layers()).toEqual([]);
    expect(document.activeElement?.textContent).toBe('What the app understood');
    expect(within(list()).getByText(/does not know the word “juggles”/)).toBeTruthy();
    fireEvent.click(button('Generate anyway'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/preview'));
    expect(layers().length).toBeGreaterThan(1);
  });

  it('leaves out a part, brings it back, and selects its words to change them', () => {
    open();
    type('Mia walks in from the left. Mia juggles.');
    fireEvent.click(button('Leave out: Mia juggles'));
    expect(within(list()).getByText(/0 not possible/)).toBeTruthy();
    expect(button('Generate Animation')).toBeTruthy();
    fireEvent.click(button('Use: Mia juggles'));
    expect(within(list()).getByText(/1 not possible/)).toBeTruthy();
    fireEvent.click(button('Change: Mia juggles'));
    const box = document.activeElement as HTMLTextAreaElement;
    expect(box.value.slice(box.selectionStart, box.selectionEnd)).toBe('Mia juggles');
  });

  it('makes the voices first, then the animation; Undo in the message goes back to the start', async () => {
    open();
    type('Mia walks in from the left. Mia says "Hello!"\n\nNarrator: "The end."');
    const before = JSON.stringify(doc());
    fireEvent.click(button('Generate Animation'));
    await waitFor(() => expect(history().at(-1)).toBe('Generate animation'));
    expect(vi.mocked(api.voice.generate)).toHaveBeenCalledTimes(2);
    expect(Object.values(doc().entities.audioClips)).toHaveLength(2);
    expect(Object.values(doc().entities.characters).map((c) => c.name).sort()).toEqual(['Mia', 'Narrator']);
    // A second press reuses every voice, asks nothing, and is one step.
    const steps = history().length;
    const { generateAnimation, undoGenerated } = await import('../../src/renderer/state/promptStudio');
    await act(async () => void (await generateAnimation()));
    expect(vi.mocked(api.voice.generate)).toHaveBeenCalledTimes(2);
    expect(history()).toHaveLength(steps + 1);
    expect(useConfirmStore.getState().current).toBeNull();
    act(() => undo());
    act(() => void usePromptStudio.setState({ made: { first: useProjectStore.getState().past[0]!.id, last: useProjectStore.getState().past.at(-1)!.id, warnings: [] } }));
    act(() => void undoGenerated());
    expect(JSON.stringify(doc())).toBe(before);
  });

  it('asks before it replaces a timeline that was changed by hand; Cancel changes nothing', async () => {
    const router = open();
    type(CLEAR);
    fireEvent.click(button('Generate Animation'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/preview'));
    act(() => void useProjectStore.getState().apply('Rename', (d) => void (Object.values(d.entities.layers).find((l) => l.kind === 'background')!.name = 'My street')));
    await act(async () => void (await router.navigate('/ai-studio')));
    expect(screen.getByRole('textbox', { name: 'Animation prompt' })).toHaveProperty('value', CLEAR);
    fireEvent.click(button('Generate Animation'));
    expect(await screen.findByText('Replace the animation?')).toBeTruthy();
    await answer('cancel');
    expect(layers().some((l) => l.name === 'My street')).toBe(true);
    fireEvent.click(button('Generate Animation'));
    await screen.findByText('Replace the animation?');
    await answer('yes');
    await waitFor(() => expect(layers().some((l) => l.name === 'My street')).toBe(false));
  });

  it('offers captions only when the voice tool is not ready', async () => {
    vi.mocked(api.voice.status).mockResolvedValue(ok({ engine: 'voxcpm2', state: 'unavailable', reason: 'Not installed.' }) as never);
    const router = open();
    type('Mia says "Hello!"');
    fireEvent.click(button('Generate Animation'));
    await screen.findByText('Make it without new voices?');
    await answer('yes');
    await waitFor(() => expect(router.state.location.pathname).toBe('/preview'));
    expect(Object.keys(doc().entities.audioClips)).toHaveLength(0);
    expect(usePromptStudio.getState().made!.warnings).toContain('One line has no voice: only the words are shown.');
  });

  it('writes nothing when the project was closed while voices were being made', async () => {
    let finish: (v: unknown) => void = () => undefined;
    vi.mocked(api.voice.generate).mockImplementation(() => new Promise((r) => (finish = r as never)) as never);
    open();
    type('Mia says "Hello!"');
    fireEvent.click(button('Generate Animation'));
    await waitFor(() => expect(vi.mocked(api.voice.generate)).toHaveBeenCalled());
    const other = project();
    other.entities.scenes = { z: { id: 'z', title: 'Other', duration: TIMEBASE } };
    other.order.scenes = ['z'];
    act(() => load(other, 'zzzzzzzzzzzzzzzz'));
    await act(async () => finish(ok({ asset: take('late'), chunks: [], device: 'cpu', modelVersion: 'test' })));
    await waitFor(() => expect(useVoiceUi.getState().running).toBe(false));
    expect(doc()).toEqual(other);
    expect(usePromptStudio.getState()).toMatchObject({ prompt: '', job: null });
  });

  it('asks who a word means when nobody fits, and never guesses who “he” is', () => {
    const d = structuredClone(doc());
    const mia = d.entities.characters['mia']!;
    d.entities.characters['bo'] = { ...structuredClone(mia), id: 'bo', name: 'Bo' };
    act(() => load(d));
    open();
    type('Mia stands at the left. Bo stands at the right. The king is happy. He is surprised.');
    expect(within(list()).getByText('Who is “king”?')).toBeTruthy();
    expect(within(list()).getAllByText(/does not know who/)).toHaveLength(2);
    fireEvent.change(screen.getByRole('combobox', { name: 'Who “king” is' }), { target: { value: 'Bo' } });
    expect(within(list()).queryAllByText(/does not know who/)).toHaveLength(0);
  });

  it('keeps the prompt and is ready again after Save As during a run', async () => {
    let finish: (v: unknown) => void = () => undefined;
    vi.mocked(api.voice.generate).mockImplementation(() => new Promise((r) => (finish = r as never)) as never);
    open();
    type('Mia says "Hello!"');
    fireEvent.click(button('Generate Animation'));
    await waitFor(() => expect(vi.mocked(api.voice.generate)).toHaveBeenCalled());
    act(() => load(structuredClone(doc()), 'yyyyyyyyyyyyyyyy'));
    expect(usePromptStudio.getState()).toMatchObject({ prompt: 'Mia says "Hello!"', job: null });
    expect(screen.getByText(/saved under another name/)).toBeTruthy();
    await act(async () => finish(ok({ asset: take('late'), chunks: [], device: 'cpu', modelVersion: 'test' })));
    expect(layers()).toEqual([]);
  });

  it('lets the user overrule who a title means, and change it again', () => {
    const d = structuredClone(doc());
    d.entities.characters['bo'] = { ...structuredClone(d.entities.characters['mia']!), id: 'bo', name: 'Bo' };
    act(() => load(d));
    open();
    type('King Bo stands at the right. Mia stands at the left. The king is happy.');
    const who = () => screen.getByRole('combobox', { name: 'Who “king” is' }) as HTMLSelectElement;
    expect(who().value).toBe('Bo');
    fireEvent.change(who(), { target: { value: 'Mia' } });
    expect(who().value).toBe('Mia');
    fireEvent.change(who(), { target: { value: 'Bo' } });
    expect(who().value).toBe('Bo');
  });

  it('works with a person called “constructor”', () => {
    const d = structuredClone(doc());
    d.entities.characters['mia']!.name = 'constructor';
    act(() => load(d));
    act(() => void usePromptStudio.setState({ prompt: 'The king waves.', called: { king: 'constructor' } }));
    open();
    expect(within(list()).getByRole('combobox', { name: 'Who “king” is' })).toHaveProperty('value', 'constructor');
  });

  it('refuses a missing file by name', async () => {
    useProjectStore.getState().setAvailability({ street: 'missing' });
    open();
    type(CLEAR);
    fireEvent.click(button('Generate Animation'));
    expect(await screen.findByText(/“street.png” is missing/)).toBeTruthy();
    expect(layers()).toEqual([]);
  });

  it('takes the user’s word for what a picture is, and who a word means', () => {
    open();
    fireEvent.change(screen.getByRole('combobox', { name: 'What “photo” is' }), { target: { value: 'thing' } });
    type('A photo appears.');
    expect(within(list()).getByText(/“photo” appears/)).toBeTruthy();
  });

  describe('the style (DEV-288, DD-40)', () => {
    const style = () => screen.getByRole('combobox', { name: 'Style' }) as HTMLSelectElement;
    const choose = (value: string) => fireEvent.change(style(), { target: { value } });
    const narrator = () => screen.queryByRole('checkbox', { name: 'Narrator’s words' }) as HTMLInputElement | null;
    const sizes = () => Object.values(doc().entities.layers).find((l) => l.name === 'Scene')!.anim;

    it('begins with Soft film, says what each style does, and offers the narrator’s words only in Paper puppet', () => {
      open();
      expect([...style().options].map((o) => o.text)).toEqual(['Soft film', 'Paper puppet']);
      expect(style().value).toBe('soft');
      expect(document.getElementById(style().getAttribute('aria-describedby')!)!.textContent).toBe('Gentle zooms, soft movements, all words at the bottom.');
      expect(narrator()).toBeNull();
      choose('paper');
      expect(document.getElementById(style().getAttribute('aria-describedby')!)!.textContent).toBe('Still camera, quick cuts, words above the person who speaks.');
      expect(narrator()!.checked).toBe(false);
      fireEvent.click(narrator()!);
      expect(narrator()!.checked).toBe(true);
      // Without captions it is off, says why, and does not change.
      fireEvent.click(screen.getByRole('checkbox', { name: 'Captions' }));
      expect(narrator()!.checked).toBe(false);
      expect(document.getElementById(narrator()!.getAttribute('aria-describedby')!)!.textContent).toBe('Captions are off.');
      fireEvent.click(narrator()!);
      fireEvent.click(screen.getByRole('checkbox', { name: 'Captions' }));
      expect(narrator()!.checked).toBe(true);
    });

    it('makes the chosen style, says when the timeline has the other one, and one undo takes it away', async () => {
      const router = open();
      type(CLEAR);
      const before = JSON.stringify(doc());
      fireEvent.click(button('Generate Animation'));
      await waitFor(() => expect(router.state.location.pathname).toBe('/preview'));
      expect(Object.keys(sizes())).not.toEqual([]);
      await act(async () => void (await router.navigate('/ai-studio')));
      const soft = JSON.stringify(doc());
      const notice = 'The animation on the timeline was made with Soft film. Press Generate Animation to use Paper puppet.';
      expect(screen.queryByText(notice)).toBeNull();
      // The place of the message is there before the message, or a screen reader may stay silent.
      const place = [...document.querySelectorAll('p[role=status]')].find((p) => p.textContent === '' && !p.className.includes('hidden'))!;
      choose('paper');
      expect(place.textContent).toBe(notice);
      expect(screen.getByText(notice)).toBeTruthy();
      expect(JSON.stringify(doc())).toBe(soft);
      expect(screen.getByRole('textbox', { name: 'Animation prompt' })).toHaveProperty('value', CLEAR);
      choose('soft');
      expect(screen.queryByText(notice)).toBeNull();
      choose('paper');
      fireEvent.click(button('Generate Animation'));
      await waitFor(() => expect(router.state.location.pathname).toBe('/preview'));
      // The camera does not move by itself.
      expect(sizes()).toEqual({});
      expect(validateProject(doc()).ok).toBe(true);
      await act(async () => void (await router.navigate('/ai-studio')));
      expect(screen.queryByText(/was made with/)).toBeNull();
      act(() => undo());
      expect(JSON.stringify(doc())).toBe(soft);
      act(() => undo());
      expect(JSON.stringify(doc())).toBe(before);
      expect(screen.queryByText(/was made with/)).toBeNull();
    });

    it('cannot be changed while the animation is made, and keeps both soft pictures for the next time', async () => {
      let finish: (v: unknown) => void = () => undefined;
      vi.mocked(api.voice.generate).mockImplementation(() => new Promise((r) => (finish = r as never)) as never);
      open();
      choose('paper');
      type('Mia says "Hello!"');
      fireEvent.click(button('Generate Animation'));
      await waitFor(() => expect(vi.mocked(api.voice.generate)).toHaveBeenCalled());
      choose('soft');
      expect(style().value).toBe('paper');
      expect(narrator()!.disabled).toBe(true);
      // The description of the style is still read, and then the reason.
      expect(style().getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)!.textContent)).toEqual(['Still camera, quick cuts, words above the person who speaks.', 'Wait until the animation is made.']);
      const colour = screen.getByRole('combobox', { name: 'Caption colour' }) as HTMLSelectElement;
      const was = colour.value;
      fireEvent.change(colour, { target: { value: [...colour.options].find((o) => o.value !== was)!.value } });
      expect(colour.value).toBe(was);
      await act(async () => finish(ok({ asset: take('a-gen1'), chunks: [], device: 'cpu', modelVersion: 'test' })));
      await waitFor(() => expect(history().at(-1)).toBe('Generate animation'));
      const plain = () => Object.values(doc().entities.assets).filter((a) => a.origin.kind === 'generated' && a.origin.engine === 'plain-picture').map((a) => a.name).sort();
      expect(plain()).toEqual(['patch-black.png', 'shade-black.png']);
      const saved = vi.mocked(api.assets.saveImage).mock.calls.length;
      const { generateAnimation } = await import('../../src/renderer/state/promptStudio');
      await act(async () => void (await generateAnimation()));
      expect(vi.mocked(api.assets.saveImage)).toHaveBeenCalledTimes(saved);
    });

    it('begins with Soft film again in another project', () => {
      open();
      choose('paper');
      const other = project();
      other.entities.scenes = { z: { id: 'z', title: 'Other', duration: TIMEBASE } };
      other.order.scenes = ['z'];
      act(() => load(other, 'zzzzzzzzzzzzzzzz'));
      expect(usePromptStudio.getState().choices.style).toBe('soft');
    });
  });
});
