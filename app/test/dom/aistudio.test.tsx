// DEV-202 (STORY-05 criteria 1 to 6): the four-step AI Studio, in the whole app with a fake bridge. No canvas and
// no web fonts here, so real caption widths are not proven.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { resetGuards } from '../../src/renderer/nav/guard';
import { audioEngine } from '../../src/renderer/audio/engine';
import type { SoundPeaks } from '../../src/shared/audio';
import { undo } from '../../src/renderer/state/projectActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useVoiceUi } from '../../src/renderer/state/voiceActions';
import { NEW_PROJECT_DEFAULTS, SAMPLE_BACKGROUND, SAMPLE_FILES, TIMEBASE, newProjectDocument, ok, validateProject, type Asset, type MsApi } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-22T09:00:00.000Z';
const SCRIPT = '[Scene: ថ្នាក់រៀន]\nAlex: សួស្តី Mia!\nMia: សួស្តី Alex!';
let api: MsApi;

const image = (name: string, i: number): Asset => ({
  id: `a-img${i}`,
  kind: 'image',
  name,
  storage: 'copied',
  path: `assets/images/a-img${i}.png`,
  sizeBytes: 100,
  sha256: 'a'.repeat(64),
  mime: 'image/png',
  image: name === SAMPLE_BACKGROUND ? { width: 1920, height: 1080, hasAlpha: false } : { width: 120, height: 200, hasAlpha: true },
  origin: { kind: 'import' },
  importedAt: NOW,
});
const take = (id: string): Asset => ({
  id,
  kind: 'audio',
  name: `${id}.wav`,
  storage: 'copied',
  path: `assets/audio/${id}.wav`,
  sizeBytes: 100,
  sha256: 'b'.repeat(64),
  mime: 'audio/wav',
  audio: { duration: 2 * TIMEBASE, sampleRate: 48000, channels: 1 },
  origin: { kind: 'generated', engine: 'voxcpm2' },
  importedAt: NOW,
});

/** A 2 s recording with sound from 0.5 s to 0.8 s. There is no audio decoder here, so the engine's read is replaced. */
const SOUND: SoundPeaks = { peaks: Float32Array.from({ length: 800 }, (_, i) => (i >= 200 && i < 320 ? (i % 2 ? 0.5 : -0.5) : 0)), seconds: 2 };
const readAll = async (_session: string, ids: readonly string[]) => new Map(ids.map((id) => [id, SOUND]));

beforeEach(() => {
  resetGuards();
  vi.spyOn(audioEngine, 'readSounds').mockImplementation(readAll);
  api = fakeApi();
  vi.mocked(api.voice.status).mockResolvedValue(ok({ engine: 'voxcpm2', state: 'ready', device: 'cpu' }) as never);
  let n = 0;
  vi.mocked(api.voice.generate).mockImplementation(async () => ok({ asset: take(`a-gen${++n}`), chunks: [{ chars: 12, seconds: 2 }], device: 'cpu', modelVersion: 'openbmb/VoxCPM2@test' }) as never);
  vi.mocked(api.assets.importSample).mockImplementation(async () => ok({ assets: SAMPLE_FILES.map(image), failures: [] }) as never);
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  useProjectStore.getState().unload();
  useVoiceUi.setState({ status: null, running: false, queue: [], current: null, progress: null, errors: {}, stopRequested: false });
  useProjectStore.getState().load({
    projectId: 'p1',
    displayName: 'Demo',
    session: 'abcdefghijklmnop',
    document: newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' }),
    revision: 0,
    availability: {},
  });
});
afterEach(() => vi.restoreAllMocks());

const doc = () => useProjectStore.getState().doc!;
const history = () => useProjectStore.getState().past.map((e) => e.label);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const disabled = (name: string | RegExp) => button(name).getAttribute('aria-disabled') === 'true';
const stepButton = (title: string) => within(screen.getByRole('navigation', { name: 'AI Studio steps' })).getByRole('button', { name: new RegExp(title) });
const scriptBox = () => screen.getByRole('textbox', { name: 'Script text' }) as HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(scriptBox(), { target: { value } });

function open(path = '/ai-studio') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  // A project without a script starts at the prompt (DEV-286); these tests are about the script.
  const script = screen.queryByRole('radio', { name: 'Script' });
  if (script) fireEvent.click(script);
  return router;
}
async function addCast() {
  fireEvent.click(button('Add sample cast'));
  await waitFor(() => expect(Object.keys(doc().entities.characters)).toHaveLength(2));
}
/** Script, sample cast, saved lines and audio: at step 3 with every line ready. */
async function toVoices(script = SCRIPT) {
  await addCast();
  type(script);
  fireEvent.click(button('Match characters'));
  fireEvent.click(button('Continue to voices'));
  fireEvent.click(await screen.findByRole('button', { name: 'Generate 2 lines' }));
  await screen.findByText('2 of 2 lines ready');
}

describe('AI Studio (DEV-202, STORY-05)', () => {
  it('opens its steps one by one, stages nothing before Apply, and applies as one undo step', async () => {
    const router = open();
    expect(screen.getByText('Rule-based · no AI model')).toBeTruthy();
    for (const t of ['Asset mapping', 'Voices', 'Review and apply']) expect(stepButton(t).getAttribute('aria-disabled')).toBe('true');
    expect(disabled('Match characters')).toBe(true);
    await addCast();
    expect(history()).toEqual(['Add sample cast']);

    type(SCRIPT);
    expect(screen.getByText('2 speakers (Alex, Mia) · 2 lines · 1 scene')).toBeTruthy();
    fireEvent.click(button('Match characters'));
    expect(stepButton('Voices').getAttribute('aria-disabled')).toBe('true');
    expect((screen.getByRole('combobox', { name: 'Character for Alex' }) as HTMLSelectElement).selectedOptions[0]!.textContent).toBe('Alex');
    expect((screen.getByRole('combobox', { name: 'Background' }) as HTMLSelectElement).selectedOptions[0]!.textContent).toBe(SAMPLE_BACKGROUND);
    expect(history()).toEqual(['Add sample cast']);

    fireEvent.click(button('Continue to voices'));
    expect(Object.values(doc().entities.lines).map((l) => l.text)).toEqual(['សួស្តី Mia!', 'សួស្តី Alex!']);
    expect(Object.keys(doc().entities.voices)).toHaveLength(2);
    expect(disabled('Review')).toBe(true);
    expect(screen.getByRole('contentinfo').textContent).toContain('2 lines need audio.');
    expect(stepButton('Review and apply').getAttribute('aria-disabled')).toBe('true');

    fireEvent.click(await screen.findByRole('button', { name: 'Generate 2 lines' }));
    await screen.findByText('2 of 2 lines ready');
    fireEvent.click(button('Review'));
    await screen.findByText(/full view/);
    expect(screen.getByText('Alex, Mia · 2 captions · mouths')).toBeTruthy();
    expect(screen.getByText(/Not included: expressions, gestures, walking, real lip sync\./)).toBeTruthy();
    // One scene: a camera cut would change nothing, so the option is off and says why.
    const box = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;
    expect([box('Camera cuts').disabled, box('Camera cuts').checked]).toEqual([true, false]);
    expect(screen.getByText('Camera cuts need two or more scenes.')).toBeTruthy();
    expect([box('Mouth movement').disabled, box('Mouth movement').checked]).toEqual([false, true]);
    // The dry run changed nothing.
    expect(Object.values(doc().entities.layers).map((l) => l.kind)).toEqual(['camera']);
    expect(Object.keys(doc().entities.audioClips)).toEqual([]);

    const before = history().length;
    const unstaged = doc();
    fireEvent.click(button('Apply to project'));
    expect(history().slice(before)).toEqual(['Build animation from script']);
    expect(validateProject(doc())).toMatchObject({ ok: true });
    expect(Object.values(doc().entities.layers).length).toBeGreaterThan(1);
    expect(screen.getByText(/The animation is in the project/)).toBeTruthy();
    expect(disabled('Apply to project')).toBe(true);

    act(() => undo());
    expect(doc()).toEqual(unstaged);
    await waitFor(() => expect(disabled('Apply to project')).toBe(false));
    expect(screen.queryByText(/The animation is in the project/)).toBeNull();

    fireEvent.click(button('Apply to project'));
    fireEvent.click(button('Undo'));
    expect(doc()).toEqual(unstaged);

    // The Voiceover screen warns about syncing once the animation is staged.
    const warning = /Syncing moves the voice/;
    await act(() => router.navigate('/voice'));
    expect(screen.queryByText(warning)).toBeNull();
    act(() => void useProjectStore.getState().redo());
    expect(screen.getByText(warning)).toBeTruthy();
  });

  it('marks each line with its own language, and saves it (VOICE-09)', async () => {
    open();
    await addCast();
    type('Alex: Hello!');
    expect(scriptBox().lang).toBe('en');
    type('Alex: Good morning!\nMia: សួស្តី Alex!');
    expect(scriptBox().lang).toBe('km');
    const langs = () => ['Good morning!', 'សួស្តី Alex!'].map((t) => screen.getByText(t).lang);
    fireEvent.click(button('Match characters'));
    expect(langs()).toEqual(['en', 'km']);
    fireEvent.click(button('Continue to voices'));
    await screen.findByRole('button', { name: 'Generate 2 lines' });
    expect(langs()).toEqual(['en', 'km']);
    expect(Object.values(doc().entities.lines).map((l) => l.lang)).toEqual(['en', 'km']);
  });

  it('shows why each step cannot go on, and changes nothing', async () => {
    open();
    await addCast();
    type('Alex: សួស្តី!\nno speaker here\n\nand none here');
    expect(within(screen.getByRole('list', { name: 'Rows that cannot be read' })).getByText(/Row 4: No speaker/)).toBeTruthy();
    expect(disabled('Match characters')).toBe(true);

    type('Alex: សួស្តី!\nBora: បាទ។');
    fireEvent.click(button('Match characters'));
    expect(screen.getByRole('contentinfo').textContent).toContain('Choose a character for “Bora”.');
    const alex = Object.values(doc().entities.characters).find((c) => c.name === 'Alex')!;
    fireEvent.change(screen.getByRole('combobox', { name: 'Character for Bora' }), { target: { value: alex.id } });
    expect(screen.getByRole('contentinfo').textContent).toContain('cannot both be Alex');
    // Giving Bora's line to Alex leaves one speaker, who needs one character.
    fireEvent.change(screen.getByRole('combobox', { name: 'Speaker of line 2' }), { target: { value: 'Alex' } });
    expect(screen.queryByRole('combobox', { name: 'Character for Bora' })).toBeNull();
    expect(disabled('Continue to voices')).toBe(false);

    // Content on the timeline: the first two steps work, saving is refused.
    act(() => {
      useProjectStore.getState().apply('Add', (d) => {
        d.entities.layers['t1'] = { id: 't1', name: 'Title', kind: 'group', visible: true, locked: false, base: {}, anim: {}, blendMode: 'normal' };
        d.order.visualRoot.push('t1');
      });
    });
    const at = history().length;
    expect(disabled('Continue to voices')).toBe(true);
    expect(screen.getByRole('contentinfo').textContent).toContain('This project already has content on the timeline.');
    fireEvent.click(button('Continue to voices'));
    expect(history()).toHaveLength(at);
    expect(Object.keys(doc().entities.lines)).toEqual([]);
  });

  it('reports generation per line and a failure with its reason', async () => {
    vi.mocked(api.voice.generate).mockResolvedValue({ ok: false, error: { code: 'E_INTERNAL', message: 'The engine stopped.', retryable: true } } as never);
    open();
    await addCast();
    type(SCRIPT);
    fireEvent.click(button('Match characters'));
    fireEvent.click(button('Continue to voices'));
    fireEvent.click(await screen.findByRole('button', { name: 'Generate 2 lines' }));
    await waitFor(() => expect(screen.getAllByText('The engine stopped.')).toHaveLength(2));
    expect(screen.getByText('0 of 2 lines ready').getAttribute('role')).toBe('status');
    expect(button('Generate line 1')).toBeTruthy();
    expect(disabled('Review')).toBe(true);
  });

  it('resumes from the saved lines, keeps their audio, and asks before replacing them', async () => {
    const router = open();
    // The first line runs over two rows; reading the saved lines back must give the same text.
    await toVoices(SCRIPT.replace('សួស្តី Mia!', 'សួស្តី\nMia!'));
    const takes = Object.keys(doc().entities.takes);
    await act(() => router.navigate('/home'));
    await act(() => router.navigate('/ai-studio'));
    await screen.findByText('2 of 2 lines ready');
    const at = history().length;

    fireEvent.click(button('Back'));
    expect(disabled('Continue to voices')).toBe(false);
    fireEvent.click(button('Continue to voices'));
    expect(history()).toHaveLength(at);
    expect(Object.keys(doc().entities.takes)).toEqual(takes);

    fireEvent.click(stepButton('Content'));
    expect(scriptBox().value).toContain('Alex: សួស្តី\nMia!');
    type(`${scriptBox().value}\nMia: បាទ។`);
    fireEvent.click(button('Match characters'));
    fireEvent.click(button('Continue to voices'));
    expect(await screen.findByText('Replace the voiceover lines?')).toBeTruthy();
    fireEvent.click(button('Cancel'));
    expect(history()).toHaveLength(at);
    fireEvent.click(button('Continue to voices'));
    fireEvent.click(await screen.findByRole('button', { name: 'Replace lines' }));
    await screen.findByText('2 of 3 lines ready');
  });

  it('holds Review while a take is being generated, and keeps the voices locked once staged', async () => {
    const router = open();
    await toVoices();
    let finish = () => {};
    vi.mocked(api.voice.generate).mockImplementationOnce(
      () => new Promise((resolve) => void (finish = () => resolve(ok({ asset: take('a-again'), chunks: [{ chars: 12, seconds: 2 }], device: 'cpu', modelVersion: 'openbmb/VoxCPM2@test' }) as never))),
    );
    fireEvent.click(button('Regenerate line 1'));
    expect(disabled('Review')).toBe(true);
    expect(screen.getByRole('contentinfo').textContent).toContain('Wait for the voice generation to finish, or stop it.');
    expect(stepButton('Review and apply').getAttribute('aria-disabled')).toBe('true');
    await act(async () => finish());
    await waitFor(() => expect(disabled('Review')).toBe(false));

    fireEvent.click(button('Review'));
    await screen.findByText(/full view/);
    fireEvent.click(button('Apply to project'));
    await act(() => router.navigate('/home'));
    await act(() => router.navigate('/ai-studio'));
    await screen.findByText('2 of 2 lines ready');
    expect(screen.getByText(/so its voices cannot be changed here/, { selector: 'p' })).toBeTruthy();
    expect(disabled('Regenerate line 1')).toBe(true);
    expect(screen.getByRole('combobox', { name: 'Voice preset for Alex' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('steadies one speaker’s voice with a reference line', async () => {
    open();
    await addCast();
    type(`${SCRIPT}\nAlex: អរគុណ!`); // lines 1 and 3 are Alex's, line 2 is Mia's
    fireEvent.click(button('Match characters'));
    fireEvent.click(button('Continue to voices'));
    fireEvent.click(await screen.findByRole('button', { name: 'Generate 3 lines' }));
    await screen.findByText('3 of 3 lines ready');
    const row = (n: number) => within(screen.getByRole('region', { name: 'Lines' })).getAllByRole('listitem')[n - 1]!;
    const use = (n: number) => button(`Use as voice reference: line ${n}, Alex`);
    const asset = (n: number) => doc().entities.takes[Object.values(doc().entities.lines).find((l) => l.index === n - 1)!.approvedTakeId!]!.audioAssetId;
    // Mia has one line, so a reference would have no effect.
    expect(screen.queryByRole('button', { name: /Use as voice reference: line 2/ })).toBeNull();

    fireEvent.click(use(1));
    expect(history().at(-1)).toBe('Set voice reference');
    expect([row(1), row(2), row(3)].map((r) => /Ready|Changed/.exec(r.textContent!)![0])).toEqual(['Ready', 'Ready', 'Changed']);
    expect(screen.getByText('Voice reference: line 1')).toBeTruthy();
    expect(disabled('Review')).toBe(true);

    const first = asset(1);
    fireEvent.click(button('Generate 1 line'));
    await screen.findByText('3 of 3 lines ready');
    expect(vi.mocked(api.voice.generate).mock.calls.at(-1)![0]).toMatchObject({ text: 'អរគុណ!', referenceAssetId: first });
    expect(disabled('Review')).toBe(false);

    // A take made from a reference can become the reference, and is not asked for again.
    fireEvent.click(use(3));
    expect([row(1), row(3)].map((r) => /Ready|Changed/.exec(r.textContent!)![0])).toEqual(['Changed', 'Ready']);

    // A new take of the reference line does not move the reference, and the speaker's row says so.
    fireEvent.click(button('Regenerate line 3'));
    await screen.findByText('Voice reference: line 3, an earlier take');
    expect(validateProject(doc())).toMatchObject({ ok: true });
    fireEvent.click(button('Clear voice reference for Alex'));
    expect(Object.values(doc().entities.voices).every((v) => v.anchorTakeId === undefined)).toBe(true);

    fireEvent.click(use(1));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stop generating' })).toBeNull());
    fireEvent.click(button('Generate 1 line'));
    await screen.findByText('3 of 3 lines ready');
    fireEvent.click(button('Review'));
    await screen.findByText(/full view/);
    fireEvent.click(button('Apply to project'));
    fireEvent.click(stepButton('Voices'));
    expect([disabled('Clear voice reference for Alex'), disabled('Use as voice reference: line 3, Alex')]).toEqual([true, true]);
  });

  it('keeps the typed script when Save As gives the project a new ID', async () => {
    open();
    await addCast();
    type(SCRIPT);
    const s = useProjectStore.getState();
    act(() => s.load({ projectId: 'p2', displayName: 'Demo copy', session: s.session!, document: s.doc!, revision: s.revision, availability: {} }));
    expect(scriptBox().value).toBe(SCRIPT);
  });

  it('asks before leaving with script text the project does not hold, with Stay first', async () => {
    const router = open();
    await addCast();
    type(SCRIPT);
    fireEvent.click(button('Editor'));
    const stay = await screen.findByRole('button', { name: 'Stay' });
    expect(screen.getByText('Leave AI Studio?')).toBeTruthy();
    expect(document.activeElement).toBe(stay);
    fireEvent.click(stay);
    expect(router.state.location.pathname).toBe('/ai-studio');
    expect(scriptBox().value).toBe(SCRIPT);

    // Saved in the project: nothing to lose.
    fireEvent.click(button('Match characters'));
    fireEvent.click(button('Continue to voices'));
    await act(() => router.navigate('/home'));
    expect(router.state.location.pathname).toBe('/home');
    expect(screen.queryByText('Leave AI Studio?')).toBeNull();
  });

  it('asks before quitting with script text the project does not hold', async () => {
    open();
    await addCast();
    type(SCRIPT);
    const quit = vi.mocked(api.app.onBeforeQuit).mock.calls.at(-1)![0] as (e: { tasks?: number }) => Promise<void>;
    let done: Promise<void>;
    act(() => void (done = quit({})));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay' }));
    await act(() => done);
    expect(api.app.quit).toHaveBeenCalledWith({ proceed: false });
    expect(scriptBox().value).toBe(SCRIPT);
  });

  it('reads saved lines back when a character’s name is not one the parser takes', async () => {
    const router = open();
    await toVoices();
    const alex = Object.values(doc().entities.characters).find((c) => c.name === 'Alex')!;
    await act(() => router.navigate('/home'));
    act(() => void useProjectStore.getState().apply('Rename', (d) => void (d.entities.characters[alex.id]!.name = '01')));
    await act(() => router.navigate('/ai-studio'));
    await screen.findByText('2 of 2 lines ready');
    expect(disabled('Review')).toBe(false);
    fireEvent.click(stepButton('Content'));
    type(`${scriptBox().value}\nMia: បាទ។`);
    expect(screen.getByRole('contentinfo').textContent).toContain('“01” cannot be read as a speaker name.');
  });

  it('refuses Apply while a voice file is missing', async () => {
    open();
    await toVoices();
    const audio = Object.values(doc().entities.takes)[0]!.audioAssetId;
    act(() => useProjectStore.getState().setAvailability({ [audio]: 'missing' }));
    fireEvent.click(button('Review'));
    await waitFor(() => expect(screen.getByRole('contentinfo').textContent).toContain('is missing. Relink it in the Asset Library.'));
    expect(disabled('Apply to project')).toBe(true);
  });

  it('reads the recordings before the review, and applies mouths from the ones it showed (LIP-03)', async () => {
    let give = (): void => undefined;
    vi.mocked(audioEngine.readSounds).mockImplementation((s, ids) => new Promise((done) => (give = () => void readAll(s, ids).then(done))));
    open();
    await toVoices();
    fireEvent.click(button('Review'));
    expect(screen.getByRole('contentinfo').textContent).toContain('Preparing the review…');
    expect(disabled('Apply to project')).toBe(true);
    await waitFor(() => expect(audioEngine.readSounds).toHaveBeenCalledTimes(1));
    const alex = Object.values(doc().entities.characters).find((c) => c.name === 'Alex')!;
    const asked = vi.mocked(audioEngine.readSounds).mock.calls[0]!;
    expect(asked[0]).toBe('abcdefghijklmnop');
    expect(asked[1]).toEqual(Object.values(doc().entities.takes).map((t) => t.audioAssetId));
    act(() => give());
    await waitFor(() => expect(disabled('Apply to project')).toBe(false));
    expect(screen.getByText('Mouths follow the sound of each line. Not lip sync.')).toBeTruthy();

    fireEvent.click(button('Apply to project'));
    expect(audioEngine.readSounds).toHaveBeenCalledTimes(1);
    const layer = Object.values(doc().entities.layers).find((l) => l.characterId === alex.id)!;
    const [, track] = Object.entries(layer.anim).find(([p]) => p.startsWith('swap.'))!;
    // Shut from the clip's start, open 0.5 s into it, and shut 0.2 s later.
    const start = Math.min(...Object.values(doc().entities.audioClips).map((c) => c.start));
    expect(track.keys.slice(0, 3).map((k) => +((k.t - start) / TIMEBASE).toFixed(6))).toEqual([0, 0.5, 0.7]);
  });

  it('names a recording it cannot read, and goes on with mouths off (LIP-03)', async () => {
    // The whole read fails here; one unreadable recording among others is covered in production.test.tsx.
    vi.mocked(audioEngine.readSounds).mockRejectedValue(new Error('no audio device'));
    open();
    await toVoices();
    fireEvent.click(button('Review'));
    const footer = () => screen.getByRole('contentinfo').textContent;
    await waitFor(() => expect(footer()).toMatch(/The sound “.+” could not be read\. Turn off Mouth movement, or go back and generate line 1 again\./));
    expect(disabled('Apply to project')).toBe(true);
    const mouths = () => screen.getByRole('checkbox', { name: 'Mouth movement' });
    fireEvent.click(mouths());
    await waitFor(() => expect(disabled('Apply to project')).toBe(false));
    // Turning it on again reads the recording again.
    vi.mocked(audioEngine.readSounds).mockImplementation(readAll);
    fireEvent.click(mouths());
    await waitFor(() => expect(screen.getByText('Alex, Mia · 2 captions · mouths')).toBeTruthy());
    expect(disabled('Apply to project')).toBe(false);
  });

  it('names the script’s languages in the output', async () => {
    open();
    await addCast();
    const language = () => screen.getByText('Language').nextElementSibling!.textContent;
    expect(language()).toBe('Khmer');
    type('Alex: Good morning!');
    expect(language()).toBe('English');
    type('Alex: Good morning!\nMia: សួស្តី Alex!');
    expect(language()).toBe('Khmer and English');
  });

  it('uses controls the keyboard reaches and moves focus to the new step', async () => {
    open();
    await addCast();
    type(SCRIPT);
    fireEvent.click(button('Match characters'));
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Asset mapping' }));
    expect(stepButton('Asset mapping').getAttribute('aria-current')).toBe('step');
    for (const b of within(screen.getByRole('navigation', { name: 'AI Studio steps' })).getAllByRole('button')) expect(b.getAttribute('tabindex')).toBeNull();
  });

  it('asks for a project first', () => {
    useProjectStore.getState().unload();
    open();
    expect(screen.getByText('No project is open')).toBeTruthy();
    expect(button('Go to Home')).toBeTruthy();
  });
});
