// DEV-141 renderer: the Voiceover screen imports a Khmer script, queues generation through the bridge,
// records a take, and marks the line Changed after an edit. Main is replaced by fakeApi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useVoiceUi } from '../../src/renderer/state/voiceActions';
import { VoiceoverScreen } from '../../src/renderer/features/voice/VoiceoverScreen';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, ok, type Asset, type MsApi } from '../../src/shared/schema';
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

beforeEach(() => {
  api = fakeApi();
  vi.mocked(api.voice.status).mockResolvedValue(ok({ engine: 'voxcpm2', state: 'ready', device: 'cpu' }) as never);
  let n = 0;
  vi.mocked(api.voice.generate).mockImplementation(async () => ok({ asset: audioAsset(`a-gen${++n}`), chunks: [{ chars: 20, seconds: 2 }], device: 'cpu', modelVersion: 'openbmb/VoxCPM2@test' }) as never);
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

    fireEvent.click(screen.getByRole('button', { name: 'Sync to scenes' }));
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
