// Khmer voiceover (DEV-141, deviation from the TE-05 gate; SCR-07 area). Import a script, generate each line
// with the local VoxCPM2 engine, play, regenerate and choose takes, then place them on the Voiceover track in
// step with the scenes. Quality is not claimed: native listeners have not rated it (VOICE_QUALITY_EVALUATION).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGo } from '../../nav/history';
import { Button, EmptyState, Icon, StatusIndicator } from '../../ui';
import { cx } from '../../ui/cx';
import { AppHeader } from '../../shell/AppHeader';
import { ProjectChip } from '../../shell/ProjectChip';
import { useProjectStore } from '../../state/projectStore';
import { khmerWarnings, lineLanguage } from '../../../shared/text/khmer';
import { TIMEBASE, type DialogueLine, type ProjectDocument, type Take, type VoiceParams } from '../../../shared/schema';
import { toast } from '../../state/toastStore';
import { VOICE_PRESETS, lineStatus, mainVoice, narrationSeconds, orderedLines, ownRecordings, syncProblem, takesOf, voiceCommands } from '../../state/voiceCommands';
import {
  ensureVoice,
  generate,
  importScript,
  pendingLineIds,
  refreshVoiceStatus,
  removeLine,
  stopGeneration,
  subscribeVoiceProgress,
  suspectTake,
  syncVoiceover,
  useVoiceUi,
} from '../../state/voiceActions';
import { usePlayer } from './usePlayer';

const secs = (ticks: number) => `${(ticks / TIMEBASE).toFixed(1)} s`;

function StatusBadge({ doc, line }: { doc: ProjectDocument; line: DialogueLine }) {
  const ui = useVoiceUi();
  if (ui.current === line.id) return <StatusIndicator status="neutral">Generating</StatusIndicator>;
  if (ui.queue.includes(line.id)) return <StatusIndicator status="neutral">Queued</StatusIndicator>;
  if (ui.errors[line.id]) return <StatusIndicator status="error">Failed</StatusIndicator>;
  const s = lineStatus(doc, line);
  if (s === 'ready') return <StatusIndicator status="ok">Ready</StatusIndicator>;
  if (s === 'changed') return <StatusIndicator status="warning">Changed</StatusIndicator>;
  return <StatusIndicator status="neutral">No audio</StatusIndicator>;
}

function LineRow({ doc, line, session, player }: { doc: ProjectDocument; line: DialogueLine; session: string; player: ReturnType<typeof usePlayer> }) {
  const apply = useProjectStore((s) => s.apply);
  const ui = useVoiceUi();
  const [text, setText] = useState(line.text);
  useEffect(() => setText(line.text), [line.text]);
  const takes = takesOf(doc, line.id);
  const approved = line.approvedTakeId ? doc.entities.takes[line.approvedTakeId] : undefined;
  // The line's own voice; with several speakers each has one (STORY-03).
  const voice = line.voiceId ? doc.entities.voices[line.voiceId] : mainVoice(doc);
  const severalVoices = Object.keys(doc.entities.voices).length > 1;
  const speaker = line.speakerId ? doc.entities.characters[line.speakerId]?.name : undefined;
  const warnings = khmerWarnings(line.text, line.lang);
  const progress = ui.current === line.id ? ui.progress : null;
  const commit = () => {
    const t = text.normalize('NFC');
    if (t.trim() === '') setText(line.text);
    else if (t !== line.text) apply(`Edit line ${line.index + 1}`, voiceCommands.setLineText(line.id, t));
  };
  return (
    <li className="rounded-lg border border-line-subtle bg-panel p-12" data-line-id={line.id}>
      <div className="flex items-center gap-8">
        <span className="text-label font-semibold text-fg-2">Line {line.index + 1}</span>
        {speaker ? <span className="text-label text-fg-2">{speaker}</span> : null}
        <select
          aria-label={`Scene for line ${line.index + 1}`}
          value={line.sceneId}
          onChange={(e) => apply(`Move line ${line.index + 1}`, voiceCommands.setLineScene(line.id, e.target.value))}
          className="h-26 rounded-md border border-line bg-raised px-6 text-ctl-sm text-fg"
        >
          {doc.order.scenes.map((sid, i) => (
            <option key={sid} value={sid}>
              {i + 1}. {doc.entities.scenes[sid]?.title}
            </option>
          ))}
        </select>
        <StatusBadge doc={doc} line={line} />
        {approved ? <span className="text-label text-fg-3">{secs(approved.duration)}</span> : null}
        {approved && suspectTake(approved) ? (
          <span className="text-label text-warning-text" title="A chunk is spoken faster than 25 characters per second; words may be missing. Listen and regenerate if needed.">
            <Icon name="warning" /> Check for cut words
          </span>
        ) : null}
        <div className="flex-1" />
        {approved ? (
          player.playing === approved.audioAssetId ? (
            <Button size="sm" variant="secondary" icon="stop" onClick={player.stop}>Stop</Button>
          ) : (
            <Button size="sm" variant="secondary" icon="play" onClick={() => player.playAsset(approved.audioAssetId)}>Play</Button>
          )
        ) : null}
        <Button
          size="sm"
          variant={approved ? 'ghost' : 'primary'}
          icon={approved ? 'relink' : 'generate'}
          disabledReason={ui.current === line.id || ui.queue.includes(line.id) ? 'This line is already in the queue.' : undefined}
          onClick={() => generate([line.id], true)}
        >
          {approved ? 'Regenerate' : 'Generate'}
        </Button>
        <Button size="sm" variant="ghost" icon="trash" aria-label={`Remove line ${line.index + 1}`} onClick={() => void removeLine(line.id)}>
          Remove
        </Button>
      </div>
      <textarea
        lang={lineLanguage(text, line.lang)}
        aria-label={`Text of line ${line.index + 1}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        rows={Math.min(6, Math.max(2, Math.ceil(text.length / 70)))}
        className="mt-8 w-full resize-y rounded-md border border-line bg-raised px-10 py-8 text-body leading-relaxed text-fg outline-none focus:border-accent"
      />
      {warnings.length > 0 ? <p className="mt-4 text-label text-warning-text">{warnings.map((w) => w.message).join(' ')}</p> : null}
      {ui.errors[line.id] ? <p className="mt-4 text-label text-error-text" role="alert">{ui.errors[line.id]}</p> : null}
      {progress ? (
        <p className="mt-4 text-label text-fg-2" aria-live="polite">
          {progress.stage === 'loading' ? 'Loading the voice model (the first line takes about a minute)…' : progress.stage === 'saving' ? 'Saving…' : `Generating part ${Math.min(progress.chunk + 1, progress.of)} of ${progress.of}…`}
        </p>
      ) : null}
      {takes.length > 1 || (approved && voice) ? (
        <div className="mt-8 flex flex-wrap items-center gap-6">
          {takes.map((t: Take) => (
            <span key={t.id} className={cx('flex items-center gap-4 rounded-md border px-6 py-2 text-label', t.id === line.approvedTakeId ? 'border-accent text-fg' : 'border-line-subtle text-fg-2')}>
              <button type="button" className="underline-offset-2 hover:underline" onClick={() => player.playAsset(t.audioAssetId)} aria-label={`Play take ${t.n}`}>
                Take {t.n} · {secs(t.duration)}
              </button>
              {t.id !== line.approvedTakeId ? (
                <button type="button" className="text-accent" onClick={() => apply(`Use take ${t.n} for line ${line.index + 1}`, voiceCommands.approveTake(line.id, t.id))}>
                  Use
                </button>
              ) : null}
              {voice && t.voiceId === voice.id ? (
                voice.anchorTakeId === t.id ? (
                  <button type="button" className="text-teal" title={severalVoices ? `Every other line of ${voice.name} is generated with this take as the voice reference.` : 'Every other line is generated with this take as the voice reference.'} onClick={() => apply('Clear voice reference', voiceCommands.setAnchor(voice.id, null))}>
                    Voice reference ✓
                  </button>
                ) : (
                  <button type="button" className="text-fg-3 hover:text-fg" title={severalVoices ? `Use this take's voice for every other line of ${voice.name}, so it sounds the same throughout.` : "Use this take's voice for every other line, so the narrator sounds the same throughout."} onClick={() => apply('Set voice reference', voiceCommands.setAnchor(voice.id, t.id))}>
                    Use as voice reference
                  </button>
                )
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
    </li>
  );
}

/**
 * A number setting that shows what is typed. The project gets it at once, so Save never misses it: the nearest number
 * inside the limits, or the number from before the edit while the field is empty. Leaving the field, or Enter, shows
 * that number, with a message when it is not the one typed.
 */
function NumberSetting({ label, name, value, min, max, step = 1, whole = true, onCommit }: { label: string; name: string; value: number; min: number; max: number; step?: number; whole?: boolean; onCommit: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const before = useRef(value);
  /** The value this field put in the project last; any other value came from outside, for example Undo. */
  const own = useRef(value);
  useEffect(() => {
    if (value === own.current) return;
    own.current = value;
    setText(String(value));
  }, [value]);
  const meant = (t: string) => (t.trim() === '' || !Number.isFinite(Number(t)) ? before.current : Math.max(min, Math.min(max, whole ? Math.round(Number(t)) : Number(t))));
  const type = (t: string) => {
    setText(t);
    const next = meant(t);
    own.current = next;
    if (next !== value) onCommit(next);
  };
  const leave = () => {
    const next = meant(text);
    setText(String(next));
    if (text.trim() !== '' && next !== Number(text)) toast({ tone: 'warning', title: `${name} changed to ${next}`, detail: `Use a ${whole ? 'whole ' : ''}number from ${min} to ${max}.` });
  };
  return (
    <label className="flex flex-col gap-4 text-label text-fg-2">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={text}
        onFocus={() => (before.current = value)}
        onChange={(e) => type(e.target.value)}
        onBlur={leave}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="h-28 rounded-md border border-line bg-raised px-6 text-fg"
      />
    </label>
  );
}

function VoiceSettings({ doc }: { doc: ProjectDocument }) {
  const apply = useProjectStore((s) => s.apply);
  const [picked, setPicked] = useState<string | null>(null);
  const voices = Object.values(doc.entities.voices);
  const voice = voices.find((v) => v.id === picked) ?? voices[0];
  if (!voice) return null;
  const several = voices.length > 1;
  const set = (p: Partial<VoiceParams>, opts?: { mergeKey: string }) => apply('Change voice settings', voiceCommands.setVoiceParams(voice.id, { ...voice.params, ...p }), opts);
  // Quick keystrokes in one field are one undo step, like the other keyboard edits (INTERACTION_SPEC).
  const setNumber = (p: Partial<VoiceParams>) => set(p, { mergeKey: `voice:${voice.id}:${Object.keys(p).join()}` });
  const preset = Object.entries(VOICE_PRESETS).find(([, v]) => v.params.style === voice.params.style)?.[0] ?? '';
  return (
    <section aria-label="Voice settings" className="flex flex-col gap-10 rounded-lg border border-line-subtle bg-panel p-12">
      <h2 className="text-body font-semibold">{several ? 'Voices' : 'Narrator voice'}</h2>
      {several ? (
        <label className="flex flex-col gap-4 text-label text-fg-2">
          Voice
          <select value={voice.id} onChange={(e) => setPicked(e.target.value)} className="h-28 rounded-md border border-line bg-raised px-6 text-ctl-md text-fg">
            {voices.map((v) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="flex flex-col gap-4 text-label text-fg-2">
        Preset
        <select value={preset} onChange={(e) => e.target.value && set(VOICE_PRESETS[e.target.value]!.params)} className="h-28 rounded-md border border-line bg-raised px-6 text-ctl-md text-fg">
          <option value="">Custom</option>
          {Object.entries(VOICE_PRESETS).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-4 text-label text-fg-2">
        Voice description (English works best)
        <textarea defaultValue={voice.params.style} key={`${voice.id}:${voice.params.style}`} onBlur={(e) => e.target.value !== voice.params.style && set({ style: e.target.value.slice(0, 300) })} rows={3} className="rounded-md border border-line bg-raised px-8 py-6 text-body text-fg" />
      </label>
      <div className="grid grid-cols-2 gap-8">
        <NumberSetting key={`${voice.id}:pause`} label="Pause between sentences (ms)" name="Pause" value={voice.params.pauseMs} min={0} max={3000} step={50} onCommit={(pauseMs) => setNumber({ pauseMs })} />
        <NumberSetting key={`${voice.id}:seed`} label="Seed (same seed, same voice)" name="Seed" value={voice.params.seed} min={0} max={2_147_483_647} onCommit={(seed) => setNumber({ seed })} />
        <NumberSetting key={`${voice.id}:cfg`} label="Guidance (cfg)" name="Guidance" value={voice.params.cfgValue} min={0.5} max={5} step={0.1} whole={false} onCommit={(cfgValue) => setNumber({ cfgValue })} />
        <NumberSetting key={`${voice.id}:steps`} label="Quality steps" name="Quality steps" value={voice.params.inferenceTimesteps} min={4} max={50} onCommit={(inferenceTimesteps) => setNumber({ inferenceTimesteps })} />
      </div>
      <p className="text-label text-fg-3">
        {voice.anchorTakeId
          ? several ? 'A voice reference take is set: this voice’s other lines copy it.' : 'A voice reference take is set: other lines copy its voice.'
          : several ? 'For a steady voice, generate one of its lines you like and choose “Use as voice reference”.' : 'For one consistent narrator, generate a line you like and choose “Use as voice reference”.'} Changing a setting marks lines as Changed; “Generate changed” renders only those.
      </p>
    </section>
  );
}

export function VoiceoverScreen() {
  const doc = useProjectStore((s) => s.doc);
  const session = useProjectStore((s) => s.session);
  const ui = useVoiceUi();
  const go = useGo();
  const [script, setScript] = useState('');
  const [replace, setReplace] = useState(true);
  const [createScenes, setCreateScenes] = useState(true);
  const [fit, setFit] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const player = usePlayer(session ?? 'none');

  useEffect(() => {
    void refreshVoiceStatus();
    return subscribeVoiceProgress();
  }, []);
  useEffect(() => {
    if (doc && Object.keys(doc.entities.lines).length > 0) ensureVoice();
  }, [doc]);
  const lines = useMemo(() => (doc ? orderedLines(doc) : []), [doc]);

  if (!doc || !session)
    return (
      <>
        <AppHeader title="Voice Library" />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="voice" title="No project is open" action={<Button variant="primary" onClick={() => go({ to: 'home' })}>Go to Home</Button>}>
            Open a project to generate its Khmer voiceover.
          </EmptyState>
        </div>
      </>
    );

  const engine = ui.status;
  const unavailable = engine?.state === 'unavailable';
  const pending = pendingLineIds().length;
  const approvedAssets = lines.map((l) => (l.approvedTakeId ? doc.entities.takes[l.approvedTakeId]?.audioAssetId : undefined)).filter((x): x is string => !!x);
  const recordings = ownRecordings(doc);
  const blocked = approvedAssets.length ? syncProblem(doc, fit) : null;
  const readFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return;
    setScript(await f.text());
  };

  return (
    <>
      <AppHeader
        title="Voiceover"
        leading={<ProjectChip />}
        actions={
          <StatusIndicator status={unavailable ? 'error' : engine?.state === 'ready' || engine?.state === 'busy' ? 'ok' : 'neutral'}>
            {engine ? (unavailable ? 'Voice engine unavailable' : `VoxCPM2 · ${engine.state}${engine.device ? ` · ${engine.device}` : ''}`) : 'Checking voice engine…'}
          </StatusIndicator>
        }
      />
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col gap-12 overflow-y-auto p-24" data-session={session}>
          {unavailable ? (
            <p role="alert" className="rounded-lg border border-line-strong bg-panel p-12 text-body text-warning-text">
              <Icon name="warning" /> {engine.reason} You can still import and edit the script.
            </p>
          ) : null}
          <p className="text-label text-fg-3">
            Generated with VoxCPM2 on this computer. Khmer quality has not yet been rated by native listeners; listen to every line before export.
          </p>
          <section aria-label="Import script" className="flex flex-col gap-8 rounded-lg border border-line-subtle bg-panel p-12">
            <h2 className="text-body font-semibold">Script</h2>
            <textarea
              lang={lineLanguage(script)}
              aria-label="Script text"
              placeholder={'SCRIPT LINE 1: សួស្តីអ្នកទាំងអស់គ្នា!\nSCRIPT LINE 2: …\n\nor one line per row'}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              rows={5}
              className="w-full resize-y rounded-md border border-line bg-raised px-10 py-8 text-body text-fg outline-none focus:border-accent"
            />
            <div className="flex flex-wrap items-center gap-12">
              <input ref={file} type="file" accept=".txt,.md,text/plain" className="hidden" onChange={(e) => void readFile(e.target.files?.[0])} />
              <Button size="sm" variant="secondary" icon="upload" onClick={() => file.current?.click()}>Open text file</Button>
              <label className="flex items-center gap-6 text-label text-fg-2">
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace current lines
              </label>
              <label className="flex items-center gap-6 text-label text-fg-2">
                <input type="checkbox" checked={createScenes} onChange={(e) => setCreateScenes(e.target.checked)} /> One scene per line (add missing scenes)
              </label>
              <div className="flex-1" />
              <Button size="sm" variant="primary" icon="script" disabledReason={script.trim() ? undefined : 'Paste or open a script first.'} onClick={() => void importScript(script, { replace, createScenes }).then((n) => n > 0 && setScript(''))}>
                Import lines
              </Button>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-8">
            <h2 className="text-body font-semibold">Lines <span className="text-fg-3">{lines.length}</span></h2>
            <div className="flex-1" />
            {ui.running ? (
              <Button size="sm" variant="secondary" icon="stop" onClick={() => void stopGeneration()}>Stop generating</Button>
            ) : (
              <Button size="sm" variant="primary" icon="generate" disabledReason={unavailable ? engine.reason : pending === 0 ? 'Every line has an up-to-date take.' : undefined} onClick={() => generate(pendingLineIds())}>
                Generate {pending > 0 && pending < lines.length ? `changed (${pending})` : `all (${pending})`}
              </Button>
            )}
            {player.playing ? (
              <Button size="sm" variant="secondary" icon="stop" onClick={player.stop}>Stop playback</Button>
            ) : (
              <Button size="sm" variant="secondary" icon="play" disabledReason={approvedAssets.length ? undefined : 'No line has audio yet.'} onClick={() => player.playAsset(approvedAssets[0]!, approvedAssets.slice(1))}>
                Play all
              </Button>
            )}
          </div>
          {lines.length === 0 ? (
            <EmptyState icon="script" title="No lines yet">Paste a Khmer script above and import it. Each line becomes a voiceover segment for its scene.</EmptyState>
          ) : (
            <ol className="flex flex-col gap-8">
              {lines.map((l) => (
                <LineRow key={l.id} doc={doc} line={l} session={session} player={player} />
              ))}
            </ol>
          )}
        </div>
        <aside className="flex w-320 shrink-0 flex-col gap-12 overflow-y-auto border-l border-line-subtle p-16">
          <VoiceSettings doc={doc} />
          <section aria-label="Sync to scenes" className="flex flex-col gap-8 rounded-lg border border-line-subtle bg-panel p-12">
            <h2 className="text-body font-semibold">Sync to scenes</h2>
            <p className="text-label text-fg-2">
              Places the chosen takes on the Voiceover track, in script order inside each scene. Narration: {narrationSeconds(doc).toFixed(1)} s.
            </p>
            {Object.values(doc.entities.layers).some((l) => l.kind !== 'camera') ? (
              <p className="flex gap-6 text-label text-warning-text">
                <Icon name="warning" className="mt-2 shrink-0" />
                <span>The timeline already has content, such as a staged animation. Syncing moves the voice, and may change scene lengths, but captions, mouth movement and layers stay where they are.</span>
              </p>
            ) : null}
            {recordings > 0 ? (
              <p className="text-label text-fg-2">
                {recordings === 1 ? 'Your own recording on the Voiceover track stays' : `Your ${recordings} own recordings on the Voiceover track stay`} where {recordings === 1 ? 'it is' : 'they are'}.
              </p>
            ) : null}
            {blocked ? (
              <p role="alert" className="flex gap-6 text-label text-warning-text">
                <Icon name="warning" className="mt-2 shrink-0" />
                <span>{blocked}</span>
              </p>
            ) : null}
            <label className="flex items-center gap-6 text-label text-fg-2">
              <input type="checkbox" checked={fit} onChange={(e) => setFit(e.target.checked)} /> Fit scene lengths to the narration
            </label>
            <Button size="sm" variant="primary" icon="workflow" disabledReason={approvedAssets.length ? (blocked ?? undefined) : 'Generate lines first.'} onClick={() => void syncVoiceover(fit)}>
              Sync to scenes
            </Button>
            <p className="text-label text-fg-3">The timeline and video export arrive in later milestones (M3, M4); they read this Voiceover track.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
