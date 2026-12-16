// M4 audio in the editor and the Library (DEV-071, DEV-091): add as voiceover, music or sound effect, audio
// tracks with mute, solo and lock, keyboard move, split and delete of audio clips, clip gain, and the Library's
// Audio category. jsdom has no Web Audio, so playback and waveforms are covered by the e2e tests.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { LibraryScreen } from '../../src/renderer/features/library/LibraryScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { seek } from '../../src/renderer/features/editor/timelineActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { audioEngine, PEAKS_PER_SECOND } from '../../src/renderer/audio/engine';
import { audibleTracks } from '../../src/shared/audio';
import { setAudioSpans } from '../../src/shared/commands';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-13T10:00:00.000Z';
const FRAME = TIMEBASE / 30;

function wav(id: string, seconds: number): Asset {
  return {
    id,
    kind: 'audio',
    name: `${id}.wav`,
    storage: 'copied',
    path: `assets/audio/${id}.wav`,
    sizeBytes: 4096,
    sha256: 'b'.repeat(64),
    mime: 'audio/wav',
    audio: { duration: seconds * TIMEBASE, sampleRate: 48000, channels: 2 },
    origin: { kind: 'import' },
    importedAt: NOW,
  };
}

const doc = () => useProjectStore.getState().doc!;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();
const toasts = () => useToastStore.getState().toasts.map((t) => t.title);
const valid = () => {
  const r = validateProject(doc());
  expect(r.ok ? [] : r.problems).toEqual([]);
};

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  ed().reset(null);
  useToastStore.setState({ toasts: [] });
  setStageFactory(async () => ({
    init: vi.fn(async () => undefined),
    render: vi.fn(),
    resize: vi.fn(),
    onTexture: () => () => undefined,
    onContextLost: () => () => undefined,
    onContextRestored: () => () => undefined,
    invalidate: vi.fn(),
    dispose: vi.fn(),
  }));
});

function load() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.talk = wav('talk', 3);
  document.entities.assets.beat = wav('beat', 20);
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  store().load(p);
}

function editor() {
  load();
  render(
    <MemoryRouter>
      <EditorScreen />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Audio' }));
}

const audioTracks = () => screen.getByRole('list', { name: 'Audio tracks' });
const clipButton = (name: RegExp) => within(audioTracks()).getByRole('button', { name });

describe('adding audio to the timeline (AUDIO-02, ASSET-02)', () => {
  it('lists audio in the Audio panel and adds it at the playhead on a new track of its type, as one undo step', async () => {
    editor();
    const panel = screen.getByRole('list', { name: 'Audio' });
    expect(within(panel).getByText('talk.wav')).toBeTruthy();
    expect(within(panel).getByText('0:03')).toBeTruthy();
    seek(30 * FRAME);
    fireEvent.click(screen.getByRole('button', { name: 'Add talk.wav as voiceover' }));
    await waitFor(() => expect(Object.keys(doc().entities.audioClips)).toHaveLength(1));
    const clip = Object.values(doc().entities.audioClips)[0]!;
    expect(clip.start).toBe(30 * FRAME);
    expect(clip.duration).toBe(3 * TIMEBASE);
    expect(doc().entities.audioTracks[clip.audioTrackId]).toMatchObject({ name: 'Voiceover', kind: 'voiceover' });
    expect(clipButton(/Audio clip “talk.wav” on “Voiceover”/)).toBeTruthy();
    expect(store().past.at(-1)?.label).toBe('Add “talk.wav” as voiceover');
    valid();
    store().undo();
    expect(Object.keys(doc().entities.audioClips)).toHaveLength(0);
    expect(doc().order.audioTracks).toHaveLength(0);
  });

  it('cuts audio that would run past the end of the project, and puts an overlapping clip on a second track', async () => {
    editor();
    seek(0);
    fireEvent.click(screen.getByRole('button', { name: 'Add beat.wav as music' }));
    await waitFor(() => expect(Object.keys(doc().entities.audioClips)).toHaveLength(1));
    // The default project is 10 s; the 20 s file is cut to fit.
    expect(Object.values(doc().entities.audioClips)[0]!.duration).toBe(10 * TIMEBASE);
    fireEvent.click(screen.getByRole('button', { name: 'Add beat.wav as music' }));
    await waitFor(() => expect(doc().order.audioTracks).toHaveLength(2));
    expect(doc().order.audioTracks.map((id) => doc().entities.audioTracks[id]!.name)).toEqual(['Music', 'Music 2']);
    valid();
  });
});

describe('audio tracks: mute, solo and lock (TIME-01 AC3)', () => {
  it('mute and solo change what is heard, and a locked track refuses edits with a message', async () => {
    editor();
    seek(0);
    fireEvent.click(screen.getByRole('button', { name: 'Add talk.wav as voiceover' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add beat.wav as music' }));
    await waitFor(() => expect(doc().order.audioTracks).toHaveLength(2));
    const [voice, music] = doc().order.audioTracks;
    fireEvent.click(within(audioTracks()).getByRole('button', { name: 'Mute “Voiceover”' }));
    expect(doc().entities.audioTracks[voice!]!.muted).toBe(true);
    expect([...audibleTracks(doc())]).toEqual([music]);
    fireEvent.click(within(audioTracks()).getByRole('button', { name: 'Mute “Voiceover”' }));
    fireEvent.click(within(audioTracks()).getByRole('button', { name: 'Solo “Voiceover”' }));
    expect([...audibleTracks(doc())]).toEqual([voice]);
    fireEvent.click(within(audioTracks()).getByRole('button', { name: 'Lock “Music”' }));
    expect(doc().entities.audioTracks[music!]!.locked).toBe(true);
    const beat = clipButton(/beat.wav/);
    const before = doc().entities.audioClips[beat.getAttribute('data-audio-clip')!]!.start;
    fireEvent.keyDown(beat, { key: 'ArrowRight', altKey: true });
    expect(doc().entities.audioClips[beat.getAttribute('data-audio-clip')!]!.start).toBe(before);
    expect(toasts()).toContain('“Music” is locked');
  });
});

describe('editing audio clips (AUDIO-02)', () => {
  it('moves by a frame with Alt+arrow, splits at the playhead, sets gain with an inline correction, and deletes', async () => {
    editor();
    seek(0);
    fireEvent.click(screen.getByRole('button', { name: 'Add talk.wav as voiceover' }));
    await waitFor(() => expect(Object.keys(doc().entities.audioClips)).toHaveLength(1));
    const id = Object.keys(doc().entities.audioClips)[0]!;
    fireEvent.keyDown(clipButton(/talk.wav/), { key: 'ArrowRight', altKey: true });
    expect(doc().entities.audioClips[id]!.start).toBe(FRAME);
    // A clip cannot start before 0: the refusal is named.
    fireEvent.keyDown(clipButton(/talk.wav/), { key: 'ArrowLeft', altKey: true, shiftKey: true });
    expect(doc().entities.audioClips[id]!.start).toBe(FRAME);
    expect(toasts()).toContain('A clip cannot start before 0.');

    // Gain, in the inspector, limited to −60 to +12 dB.
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    const gain = within(inspector).getByLabelText('Clip gain');
    fireEvent.change(gain, { target: { value: '20' } });
    fireEvent.keyDown(gain, { key: 'Enter' });
    expect(doc().entities.audioClips[id]!.gainDb).toBe(12);
    expect(within(inspector).getByText('Gain is limited to -60 to +12 dB.')).toBeTruthy();

    // Split at 1 s: the second half keeps playing the source from where the cut is.
    seek(TIMEBASE);
    fireEvent.click(screen.getByRole('button', { name: 'Split at playhead (S)' }));
    const clips = Object.values(doc().entities.audioClips).sort((a, b) => a.start - b.start);
    expect(clips).toHaveLength(2);
    expect(clips[1]!.start).toBe(TIMEBASE);
    expect(clips[1]!.trimIn).toBe(TIMEBASE - FRAME);
    expect(clips[0]!.duration + clips[1]!.duration).toBe(3 * TIMEBASE);
    valid();

    fireEvent.keyDown(within(audioTracks()).getAllByRole('button', { name: /talk.wav/ })[1]!, { key: 'Delete' });
    expect(Object.keys(doc().entities.audioClips)).toHaveLength(1);
    valid();
  });
});

describe('Library audio (ASSET-02)', () => {
  it('shows an Audio category with length, sample rate and channels, and adds a file as music', async () => {
    load();
    render(
      <MemoryRouter>
        <LibraryScreen />
      </MemoryRouter>,
    );
    const nav = screen.getByRole('navigation', { name: 'Asset categories' });
    fireEvent.click(within(nav).getByRole('button', { name: /Audio/ }));
    const list = screen.getByRole('list', { name: 'Audio' });
    fireEvent.click(within(list).getByRole('button', { name: /beat.wav/ }));
    const details = screen.getByRole('complementary', { name: 'Asset details' });
    expect(within(details).getByText('WAV audio')).toBeTruthy();
    expect(within(details).getByText('0:20 · 48.0 kHz · stereo')).toBeTruthy();
    // jsdom has no Web Audio, so preview is offered but disabled.
    expect((within(details).getByRole('button', { name: 'Preview beat.wav' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(details).getByRole('button', { name: 'Add as music' }));
    expect(Object.values(doc().entities.audioClips)).toHaveLength(1);
    expect(doc().entities.audioTracks[doc().order.audioTracks[0]!]!.kind).toBe('music');
  });
});

describe('waveforms (AUDIO-01 AC2, DEV-161)', () => {
  it('draws a waveform in every audio clip, each from its own part of its source', async () => {
    // jsdom has no Web Audio or canvas: the engine's decoded buffers and peaks, and each canvas's 2D context, are
    // stand-ins. `talk` is a steady half-scale tone; `beat` is silent for 5 s, then near full scale.
    const pairs = (seconds: number, level: (s: number) => number) => {
      const n = seconds * PEAKS_PER_SECOND;
      const p = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) [p[i * 2], p[i * 2 + 1]] = [-level(i / PEAKS_PER_SECOND), level(i / PEAKS_PER_SECOND)];
      return p;
    };
    const sources: Record<string, { duration: number; peaks: Float32Array }> = {
      talk: { duration: 3, peaks: pairs(3, () => 0.5) },
      beat: { duration: 20, peaks: pairs(20, (s) => (s < 5 ? 0 : 0.9)) },
    };
    vi.spyOn(audioEngine, 'buffer').mockImplementation((id) => (sources[id] ? ({ duration: sources[id].duration } as AudioBuffer) : undefined));
    vi.spyOn(audioEngine, 'peaksOf').mockImplementation((id) => sources[id]?.peaks);
    const W = 100;
    const H = 20;
    const bars = new Map<HTMLCanvasElement, number[]>();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      const list: number[] = [];
      bars.set(this, list);
      return { clearRect: () => list.splice(0), fillRect: (_x: number, _y: number, _w: number, h: number) => void list.push(h), fillStyle: '' } as unknown as CanvasRenderingContext2D;
    } as never);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(W);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(H);
    try {
      editor();
      seek(0);
      fireEvent.click(screen.getByRole('button', { name: 'Add talk.wav as voiceover' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add beat.wav as music' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add beat.wav as music' }));
      await waitFor(() => expect(Object.keys(doc().entities.audioClips)).toHaveLength(3));
      // The second beat clip plays the source from 5 s, for 5 s.
      const [, second] = Object.values(doc().entities.audioClips).filter((c) => c.source.assetId === 'beat');
      store().apply('trim', setAudioSpans([{ id: second!.id, start: 0, duration: 5 * TIMEBASE, trimIn: 5 * TIMEBASE }]));
      const drawn = (clip: Element) => {
        const canvas = clip.querySelector('canvas')!;
        expect(canvas, 'a waveform canvas in the clip').toBeTruthy();
        return (bars.get(canvas) ?? []).map((h) => Math.round(h * 1000) / 1000); // Float32 peaks
      };
      const clips = within(audioTracks()).getAllByRole('button', { name: /^Audio clip/ });
      expect(clips).toHaveLength(3);
      await waitFor(() => clips.forEach((c) => expect(drawn(c)).toHaveLength(W)));
      // One bar per pixel, as tall as the source at that point (2·level·H/2).
      const [talk, beatWhole, beatLate] = ['Voiceover', 'Music”', 'Music 2'].map((t) => drawn(clips.find((c) => c.getAttribute('aria-label')!.includes(`on “${t}`))!));
      expect(new Set(talk)).toEqual(new Set([10]));
      expect(beatWhole!.slice(0, 50).every((h) => h === 1)).toBe(true); // silence: the 1 px floor
      expect(beatWhole!.slice(50).every((h) => h === 18)).toBe(true);
      expect(new Set(beatLate)).toEqual(new Set([18]));
    } finally {
      vi.restoreAllMocks();
    }
  });
});
