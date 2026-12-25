// DEV-141 renderer: the Voiceover screen imports a Khmer script, queues generation through the bridge,
// records a take, and marks the line Changed after an edit. Main is replaced by fakeApi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { audioEngine } from '../../src/renderer/audio/engine';
import { useConfirmStore } from '../../src/renderer/state/confirmStore';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { useVoiceUi } from '../../src/renderer/state/voiceActions';
import { VoiceoverScreen } from '../../src/renderer/features/voice/VoiceoverScreen';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, ok, validateProject, type Asset, type MsApi } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-12T10:00:00.000Z';
const LINE1 = 'សួស្តីអ្នកទាំងអស់គ្នា!';
const LINE2 = 'សូមអរគុណសម្រាប់ការទស្សនា។';
let api: MsApi;

const audioAsset = (id: string): Asset => ({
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

/** Speech at one loudness; 0.316 is the level the app aims at, so it needs no change. */
const speech = (amp: number) => ({ peaks: new Float32Array(Array.from({ length: 400 }, (_, i) => (i % 2 ? amp : -amp))), seconds: 2 });
/** A sync first reads the recordings, so it is done a moment after the click. */
const syncNow = () => act(async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Sync to scenes' }));
  await new Promise((r) => setTimeout(r, 0));
});

beforeEach(() => {
  api = fakeApi();
  vi.spyOn(audioEngine, 'readSounds').mockImplementation(async (_s, ids) => new Map(ids.map((id) => [id, speech(0.316)])));
  vi.mocked(api.voice.status).mockResolvedValue(ok({ engine: 'voxcpm2', state: 'ready', device: 'cpu' }) as never);
  let n = 0;
  vi.mocked(api.voice.generate).mockImplementation(async () => ok({ asset: audioAsset(`a-gen${++n}`), chunks: [{ chars: 20, seconds: 2 }], device: 'cpu', modelVersion: 'openbmb/VoxCPM2@test' }) as never);
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  useProjectStore.getState().unload();
  useConfirmStore.setState({ current: null });
  useToastStore.setState({ current: null, errors: [], toasts: [] });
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

describe('Voiceover screen (DEV-141)', () => {
  it('imports script lines into scenes, generates them and syncs the Voiceover track', async () => {
    render(<MemoryRouter><VoiceoverScreen /></MemoryRouter>);
    await screen.findByText(/VoxCPM2 · ready · cpu/);
    fireEvent.change(screen.getByRole('textbox', { name: 'Script text' }), { target: { value: `SCRIPT LINE 1: ${LINE1}\nSCRIPT LINE 2: ${LINE2}` } });
    fireEvent.click(screen.getByRole('button', { name: 'Import lines' }));
    expect((screen.getByRole('textbox', { name: 'Text of line 2' }) as HTMLTextAreaElement).value).toBe(LINE2);
    const doc = () => useProjectStore.getState().doc!;
    expect(doc().order.scenes).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /Generate all \(2\)/ }));
    await waitFor(() => expect(Object.keys(doc().entities.takes)).toHaveLength(2));
    expect(vi.mocked(api.voice.generate).mock.calls.map((c) => (c[0] as { text: string }).text)).toEqual([LINE1, LINE2]);
    await screen.findAllByText('Ready');
    expect(screen.getAllByRole('button', { name: 'Play' })).toHaveLength(2);

    // Editing the text marks the line Changed; only that line is generated again.
    const t1 = screen.getByRole('textbox', { name: 'Text of line 1' });
    fireEvent.change(t1, { target: { value: `${LINE1} ថ្ងៃនេះ។` } });
    fireEvent.blur(t1);
    await screen.findByText('Changed');
    fireEvent.click(screen.getByRole('button', { name: /Generate changed \(1\)/ }));
    await waitFor(() => expect(Object.keys(doc().entities.takes)).toHaveLength(3));

    await syncNow();
    const clips = Object.values(doc().entities.audioClips);
    expect(clips).toHaveLength(2);
    expect(Object.values(doc().entities.audioTracks).map((t) => t.kind)).toEqual(['voiceover']);
  });

  it('marks an English line as English and gives it no Khmer advice (VOICE-09)', async () => {
    render(<MemoryRouter><VoiceoverScreen /></MemoryRouter>);
    await screen.findByText(/VoxCPM2 · ready · cpu/);
    const box = (name: string) => screen.getByRole('textbox', { name }) as HTMLTextAreaElement;
    fireEvent.change(box('Script text'), { target: { value: 'Hello in 2026.' } });
    expect(box('Script text').lang).toBe('en');
    fireEvent.click(screen.getByRole('button', { name: 'Import lines' }));
    expect(box('Text of line 1').lang).toBe('en');
    expect(screen.queryByText(/no Khmer script|Khmer words/)).toBeNull();
    // Still an English line when only a number is left.
    fireEvent.change(box('Text of line 1'), { target: { value: '2026' } });
    fireEvent.blur(box('Text of line 1'));
    expect(box('Text of line 1').lang).toBe('en');
    expect(screen.queryByText(/no Khmer script|Khmer words/)).toBeNull();

    fireEvent.change(box('Text of line 1'), { target: { value: `${LINE1} 2026` } });
    fireEvent.blur(box('Text of line 1'));
    expect(box('Text of line 1').lang).toBe('km');
    expect(Object.values(useProjectStore.getState().doc!.entities.lines)[0]!.lang).toBe('km');
    expect(screen.getByText(/Khmer words/)).toBeTruthy();
  });

  it('uses each line’s own voice for its settings and reference (DEV-200)', async () => {
    const params = { style: 'A low voice', cfgValue: 2, inferenceTimesteps: 10, seed: 11, pauseMs: 250 };
    const voice = (id: string, name: string, style: string, seed: number) => ({ id, name, engine: 'voxcpm2' as const, modelId: 'openbmb/VoxCPM2', modelVersion: '2.0.3', languages: ['km' as const], params: { ...params, style, seed } });
    useProjectStore.getState().apply('Two voices', (d) => {
      d.entities.voices.v1 = voice('v1', 'Alex', 'A low voice', 11);
      d.entities.voices.v2 = voice('v2', 'Mia', 'A bright voice', 27);
      d.entities.lines.l1 = { id: 'l1', sceneId: 's1', voiceId: 'v1', text: LINE1, lang: 'km', plannedStart: 0, index: 0 };
      d.entities.lines.l2 = { id: 'l2', sceneId: 's1', voiceId: 'v2', text: LINE2, lang: 'km', plannedStart: 0, index: 1 };
    });
    render(<MemoryRouter><VoiceoverScreen /></MemoryRouter>);
    await screen.findByText(/VoxCPM2 · ready · cpu/);
    const doc = () => useProjectStore.getState().doc!;
    fireEvent.click(screen.getByRole('button', { name: /Generate all \(2\)/ }));
    await waitFor(() => expect(Object.keys(doc().entities.takes)).toHaveLength(2));
    expect(vi.mocked(api.voice.generate).mock.calls.map((c) => (c[0] as { params: { style: string } }).params.style)).toEqual(['A low voice', 'A bright voice']);
    await screen.findAllByText('Ready');

    // A reference set on the second line belongs to the second voice only.
    fireEvent.click(screen.getAllByRole('button', { name: 'Use as voice reference' })[1]!);
    expect(doc().entities.voices.v2!.anchorTakeId).toBeDefined();
    expect(doc().entities.voices.v1!.anchorTakeId).toBeUndefined();
    expect(screen.getAllByText('Ready')).toHaveLength(2);

    // The settings edit the picked voice, not always the first one.
    fireEvent.change(screen.getByRole('combobox', { name: 'Voice' }), { target: { value: 'v2' } });
    const style = screen.getByRole('textbox', { name: /Voice description/ }) as HTMLTextAreaElement;
    expect(style.value).toBe('A bright voice');
    expect((screen.getByRole('spinbutton', { name: /Seed/ }) as HTMLInputElement).value).toBe('27');
    fireEvent.change(style, { target: { value: 'A quiet voice' } });
    fireEvent.blur(style);
    expect([doc().entities.voices.v1!.params.style, doc().entities.voices.v2!.params.style]).toEqual(['A low voice', 'A quiet voice']);
  });

  it('shows why the engine is unavailable and keeps the script editable', async () => {
    vi.mocked(api.voice.status).mockResolvedValue(ok({ engine: 'voxcpm2', state: 'unavailable', reason: 'The VoxCPM2 Python environment is not installed.' }) as never);
    render(<MemoryRouter><VoiceoverScreen /></MemoryRouter>);
    expect((await screen.findByRole('alert')).textContent).toMatch(/not installed/);
    expect((screen.getByRole('textbox', { name: 'Script text' }) as HTMLTextAreaElement).disabled).toBe(false);
  });
});

describe('Voices and recordings are not lost without asking (DEV-254)', () => {
  const doc = () => useProjectStore.getState().doc!;
  const steps = () => useProjectStore.getState().past.length;
  const question = () => useConfirmStore.getState().current;
  const answer = (v: string) => act(async () => useConfirmStore.getState().answer(v));
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  /** The screen with two lines, a take each, already synced: two 2 s voices in scene 1. */
  async function openWithVoices() {
    useProjectStore.getState().apply('Two lines', (d) => {
      const params = { style: 'A calm voice', cfgValue: 2, inferenceTimesteps: 10, seed: 1, pauseMs: 250 };
      d.entities.voices.v1 = { id: 'v1', name: 'Narrator', engine: 'voxcpm2', modelId: 'openbmb/VoxCPM2', modelVersion: '2.0.3', languages: ['km'], params };
      [LINE1, LINE2].forEach((text, index) => {
        const id = `l${index + 1}`;
        d.entities.assets[`a${id}`] = audioAsset(`a${id}`) as never;
        d.entities.lines[id] = { id, sceneId: 's1', voiceId: 'v1', text, lang: 'km', plannedStart: 0, index, approvedTakeId: `t${id}` };
        d.entities.takes[`t${id}`] = { id: `t${id}`, lineId: id, n: 1, audioAssetId: `a${id}`, duration: 2 * TIMEBASE, voiceId: 'v1', engine: 'voxcpm2', modelVersion: '2.0.3', params, textSnapshot: text, createdAt: NOW };
      });
    });
    render(<MemoryRouter><VoiceoverScreen /></MemoryRouter>);
    await screen.findByText(/VoxCPM2 · ready · cpu/);
  }
  const addRecording = (start: number) =>
    act(() => {
      useProjectStore.getState().apply('Add a recording', (d) => {
        const track = Object.values(d.entities.audioTracks).find((t) => t.kind === 'voiceover')!.id;
        d.entities.assets.mine = { ...audioAsset('mine'), origin: { kind: 'import' } } as never;
        d.entities.audioClips.mine = { id: 'mine', audioTrackId: track, start: Math.round(start * TIMEBASE), duration: TIMEBASE, source: { kind: 'asset', assetId: 'mine' }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
      });
    });

  it('asks before Import lines replaces lines with voices, and Cancel changes nothing', async () => {
    await openWithVoices();
    const before = doc();
    const text = screen.getByRole('textbox', { name: 'Script text' }) as HTMLTextAreaElement;
    fireEvent.change(text, { target: { value: LINE2 } });
    click('Import lines');
    expect(question()?.title).toBe('Replace the current lines?');
    expect(question()?.body).toContain('2 generated voices');
    await answer('cancel');
    expect(doc()).toBe(before);
    expect(text.value).toBe(LINE2);

    const n = steps();
    click('Import lines');
    await answer('yes');
    expect(Object.keys(doc().entities.takes)).toHaveLength(0);
    expect(Object.keys(doc().entities.lines)).toHaveLength(1);
    expect(doc().entities.assets.al1).toBeDefined(); // the sound files stay in the Asset Library
    expect(text.value).toBe('');
    expect(steps()).toBe(n + 1);
    act(() => void useProjectStore.getState().undo());
    expect(doc()).toEqual(before);
  });

  it('does not ask when lines are added, or when the replaced lines have no voices', async () => {
    await openWithVoices();
    fireEvent.change(screen.getByRole('textbox', { name: 'Script text' }), { target: { value: LINE2 } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Replace current lines' }));
    click('Import lines');
    expect(question()).toBeNull();
    expect(Object.keys(doc().entities.lines)).toHaveLength(3);
    expect(Object.keys(doc().entities.takes)).toHaveLength(2);
    // Line 3 has no voice, so it goes without a question.
    click('Remove line 3');
    expect(question()).toBeNull();
    expect(Object.keys(doc().entities.lines)).toHaveLength(2);
  });

  it('asks before Remove line deletes voices, and asks again when one more was generated meanwhile', async () => {
    await openWithVoices();
    const before = doc();
    click('Remove line 1');
    expect(question()?.title).toBe('Remove line 1?');
    expect(question()?.body).toContain('1 generated voice is removed');
    await answer('cancel');
    expect(doc()).toBe(before);

    click('Remove line 1');
    act(() => {
      useProjectStore.getState().apply('Take 2', (d) => {
        d.entities.assets.al1b = audioAsset('al1b') as never;
        d.entities.takes.tl1b = { ...d.entities.takes.tl1!, id: 'tl1b', n: 2, audioAssetId: 'al1b' };
      });
    });
    const withTwo = doc();
    const n = steps();
    await answer('yes');
    expect(doc()).toBe(withTwo);
    expect(question()?.body).toContain('2 generated voices are removed');
    await answer('yes');
    expect(Object.keys(doc().entities.lines)).toEqual(['l2']);
    expect(Object.keys(doc().entities.takes)).toEqual(['tl2']);
    expect(steps()).toBe(n + 1);
  });

  it('does nothing when another project was opened while the question was shown', async () => {
    await openWithVoices();
    click('Remove line 1');
    act(() => useProjectStore.setState({ session: 'another-session-1' }));
    const before = doc();
    await answer('yes');
    expect(doc()).toBe(before);
    expect(question()).toBeNull();
  });

  it('keeps your own recording when syncing, and says so', async () => {
    await openWithVoices();
    fireEvent.click(screen.getByRole('checkbox', { name: /Fit scene lengths/ })); // the scene stays 10 s long
    await syncNow();
    addRecording(4.6); // after both voices, which end at 4.55 s
    const mine = doc().entities.audioClips.mine;
    expect(screen.getByText(/Your own recording on the Voiceover track stays where it is/)).toBeTruthy();
    const n = steps();
    await syncNow();
    expect(question()).toBeNull();
    expect(doc().entities.audioClips.mine).toEqual(mine);
    expect(Object.keys(doc().entities.audioClips)).toHaveLength(3);
    expect(validateProject(doc())).toMatchObject({ ok: true });
    expect(steps()).toBe(n + 1);
    expect(useToastStore.getState().current).toMatchObject({ title: 'Placed 2 takes on the Voiceover track', detail: '1 recording of your own stayed in place.' });
  });

  it('says which recording is in the way, and does not sync', async () => {
    await openWithVoices();
    await syncNow();
    act(() => useProjectStore.getState().apply('Make room', (d) => {
      for (const id of Object.keys(d.entities.audioClips)) delete d.entities.audioClips[id];
    }));
    addRecording(1);
    const before = doc();
    expect(screen.getByRole('alert').textContent).toMatch(/“mine\.wav” is where the voice of line 1 goes/);
    expect(screen.getByRole('button', { name: 'Sync to scenes' }).getAttribute('aria-disabled')).toBe('true');
    await syncNow();
    expect(doc()).toBe(before);
  });

  it('asks before a sync resets an edited voice (VOICE-04 criterion 2)', async () => {
    await openWithVoices();
    await syncNow();
    expect(question()).toBeNull();
    act(() => useProjectStore.getState().apply('Edit a voice', (d) => {
      const c = Object.values(d.entities.audioClips)[0]!;
      c.duration = TIMEBASE;
      c.gainDb = -6;
    }));
    const before = doc();
    await syncNow();
    expect(question()?.title).toBe('Reset 1 edited voice?');
    await answer('cancel');
    expect(doc()).toBe(before);
    const n = steps();
    await syncNow();
    await answer('yes');
    expect(Object.values(doc().entities.audioClips).map((c) => [c.duration, c.gainDb])).toEqual([[2 * TIMEBASE, 0], [2 * TIMEBASE, 0]]);
    expect(steps()).toBe(n + 1);
  });

  it('brings the voices to one level, asks nothing when synced again, and asks when you changed one (DEV-281)', async () => {
    await openWithVoices();
    vi.mocked(audioEngine.readSounds).mockImplementation(async (_s, ids) => new Map(ids.map((id, i) => [id, speech(i === 0 ? 0.03 : 0.3)])));
    await syncNow();
    const levels = () => Object.values(doc().entities.audioClips).map((c) => c.gainDb);
    const first = levels();
    expect(first[0]! - first[1]!).toBeCloseTo(20, 0);
    expect(Object.values(doc().entities.audioTracks)[0]!.gainDb).toBeGreaterThan(0);
    await syncNow();
    expect(question()).toBeNull();
    expect(levels()).toEqual(first);
    act(() => useProjectStore.getState().apply('Edit a voice', (d) => void (Object.values(d.entities.audioClips)[1]!.gainDb = -3)));
    await syncNow();
    expect(question()?.title).toBe('Reset 1 edited voice?');
    await answer('yes');
    expect(levels()).toEqual(first);
  });

  it('places voices that cannot be read at their own volume, and says so', async () => {
    await openWithVoices();
    vi.mocked(audioEngine.readSounds).mockRejectedValue(new Error('no audio device'));
    await syncNow();
    expect(Object.values(doc().entities.audioClips).map((c) => c.gainDb)).toEqual([0, 0]);
    expect(useToastStore.getState().current).toMatchObject({ detail: '2 voices could not be read, so the volume was not matched.' });
  });

  it('asks before a sync cuts music at the new end, so the project can still be saved (KI-54)', async () => {
    await openWithVoices();
    act(() => useProjectStore.getState().apply('Add music', (d) => {
      d.entities.assets.song = { ...audioAsset('song'), audio: { duration: 10 * TIMEBASE, sampleRate: 48000, channels: 2 }, origin: { kind: 'import' } } as never;
      d.entities.audioTracks.m = { id: 'm', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
      d.order.audioTracks.push('m');
      d.entities.audioClips.song = { id: 'song', audioTrackId: 'm', start: 0, duration: 10 * TIMEBASE, source: { kind: 'asset', assetId: 'song' }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
    }));
    const before = doc();
    await syncNow();
    expect(question()?.title).toBe('Cut 1 sound to the new length?');
    expect(question()?.body).toContain('so the end of “song.wav” is cut off');
    await answer('cancel');
    expect(doc()).toBe(before);
    const n = steps();
    await syncNow();
    await answer('yes');
    expect(doc().entities.audioClips.song!.duration).toBe(doc().entities.scenes.s1!.duration);
    expect(validateProject(doc())).toMatchObject({ ok: true });
    expect(steps()).toBe(n + 1);
    act(() => void useProjectStore.getState().undo());
    expect(doc()).toEqual(before);
  });

  it('asks before a sync shifts voices under a finished animation, and only then (DEV-286)', async () => {
    await openWithVoices();
    await syncNow();
    act(() => useProjectStore.getState().apply('Add a picture', (d) => {
      d.entities.layers.pic = { id: 'pic', name: 'Pic', kind: 'object', visible: true, locked: false, base: {}, anim: {}, blendMode: 'normal' };
      d.order.visualRoot.push('pic');
    }));
    // Everything is where a sync puts it: nothing to ask.
    await syncNow();
    expect(question()).toBeNull();
    act(() => useProjectStore.getState().apply('Move the voices', (d) => {
      for (const c of Object.values(d.entities.audioClips)) c.start += TIMEBASE / 2;
      d.entities.scenes.s1!.duration += TIMEBASE;
    }));
    const before = doc();
    await syncNow();
    expect(question()?.title).toBe('Sync under a finished animation?');
    expect(question()?.body).toContain('Syncing moves 2 voices and changes the length of 1 scene. The mouths, captions and movements stay where they are');
    await answer('cancel');
    expect(doc()).toBe(before);
  });

  it('keeps typed voice settings as typed, one undo step each (KI-49)', async () => {
    await openWithVoices();
    const params = () => doc().entities.voices.v1!.params;
    const box = (name: RegExp) => screen.getByRole('spinbutton', { name }) as HTMLInputElement;
    /** Types the keystrokes and returns what the field showed after each. */
    const type = (name: RegExp, keys: string[]) =>
      keys.map((k) => {
        fireEvent.change(box(name), { target: { value: k } });
        return box(name).value;
      });
    const before = params();
    const n = steps();
    expect(type(/Quality steps/, ['2', '20'])).toEqual(['2', '20']);
    // In the project before the field is left, so Save does not miss it.
    expect(params().inferenceTimesteps).toBe(20);
    expect(type(/Guidance/, ['1', '1.5'])).toEqual(['1', '1.5']);
    expect(params().cfgValue).toBe(1.5);
    expect(type(/Quality steps/, ['1', '15'])).toEqual(['1', '15']);
    fireEvent.blur(box(/Quality steps/));
    expect(box(/Quality steps/).value).toBe('15');
    expect(params().inferenceTimesteps).toBe(15);
    expect(steps()).toBe(n + 3);
    expect(useToastStore.getState().current).toBeNull();
    act(() => [1, 2, 3].forEach(() => void useProjectStore.getState().undo()));
    expect(params()).toEqual(before);
    expect(box(/Quality steps/).value).toBe('10');
  });

  it('corrects a voice setting outside its limits on leaving the field, with a message', async () => {
    await openWithVoices();
    const params = () => doc().entities.voices.v1!.params;
    const box = (name: RegExp) => screen.getByRole('spinbutton', { name }) as HTMLInputElement;
    const focus = (name: RegExp) => act(() => box(name).focus());
    focus(/Quality steps/);
    fireEvent.change(box(/Quality steps/), { target: { value: '200' } });
    // The field shows what was typed; the project, and so Save, already has the nearest number that is allowed.
    expect([box(/Quality steps/).value, params().inferenceTimesteps]).toEqual(['200', 50]);
    expect(useToastStore.getState().current).toBeNull();
    fireEvent.keyDown(box(/Quality steps/), { key: 'Enter' }); // Enter leaves the field
    expect([box(/Quality steps/).value, params().inferenceTimesteps]).toEqual(['50', 50]);
    expect(useToastStore.getState().current).toMatchObject({ title: 'Quality steps changed to 50', detail: 'Use a whole number from 4 to 50.' });
    for (const [name, typed, left] of [[/Pause/, '-5', '0'], [/Seed/, '3.6', '4'], [/Guidance/, '9', '5']] as const) {
      focus(name);
      fireEvent.change(box(name), { target: { value: typed } });
      act(() => box(name).blur());
      expect(box(name).value, `${name} ${typed}`).toBe(left);
    }
    expect(params()).toMatchObject({ pauseMs: 0, seed: 4, cfgValue: 5 });
  });

  it('gives back the old number when a voice setting is emptied and left, and follows Undo while typing', async () => {
    await openWithVoices();
    const pause = () => screen.getByRole('spinbutton', { name: /Pause/ }) as HTMLInputElement;
    const saved = () => doc().entities.voices.v1!.params.pauseMs;
    act(() => pause().focus());
    for (const t of ['25', '2', '']) fireEvent.change(pause(), { target: { value: t } }); // Backspace three times from 250
    expect([pause().value, saved()]).toEqual(['', 250]);
    act(() => pause().blur());
    expect([pause().value, saved()]).toEqual(['250', 250]);
    expect(useToastStore.getState().current).toBeNull();

    act(() => pause().focus());
    fireEvent.change(pause(), { target: { value: '400' } });
    expect(saved()).toBe(400);
    act(() => void useProjectStore.getState().undo());
    expect([pause().value, saved()]).toEqual(['250', 250]);
  });
});
