// The bodies of the four AI Studio steps (STORY-05, DEV-202; P13_DEV202_UI_PROPOSAL.md). No AI model: the script
// is read and staged by fixed rules.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { characterReadiness, readinessLabel } from '../../../shared/character';
import { mouthSets, sampleCastProblem, speakingCharacters, type StageChoices } from '../../../shared/commands';
import { TIMEBASE, type DialogueLine, type ProjectDocument, type VoiceProfile } from '../../../shared/schema';
import { fontForScript } from '../../../shared/text';
import { lineLanguage } from '../../../shared/text/khmer';
import { SCRIPT_LIMITS, type ScriptResult } from '../../../shared/text/script';
import { loadFonts } from '../../stage/fonts';
import { useGo } from '../../nav/history';
import { Button, Icon, Select, StatusIndicator } from '../../ui';
import { useProjectStore } from '../../state/projectStore';
import { audioEngine } from '../../audio/engine';
import { planAnimation, soundsNeeded, type BuildContext, type BuildPlan } from '../../state/production';
import { VOICE_PRESETS, lineStatus, newId, orderedLines, voiceCommands } from '../../state/voiceCommands';
import { generate, stopGeneration, useVoiceUi } from '../../state/voiceActions';
import { useFontsVersion } from '../editor/useFontsVersion';
import { usePlayer } from '../voice/usePlayer';
import { addSampleCastToProject } from './actions';
import type { Flow } from './flow';

const PANEL = 'flex flex-col gap-10 rounded-lg border border-line-subtle bg-panel p-16';
const AREA = 'w-full resize-y rounded-md border border-line bg-raised px-10 py-8 font-mono text-body leading-relaxed text-fg outline-none focus:border-accent';
const secs = (ticks: number) => `${(ticks / TIMEBASE).toFixed(1)} s`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export type Sounds = BuildContext['sounds'];

/** What to do after generating here; Apply places the voice itself. */
const REVIEW_HINT = 'Listen to every line, then choose Review.';

/** A script is far shorter than this; a bigger file is not read at all. */
const MAX_FILE_BYTES = 200_000;

export const Panel = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <section aria-label={title} className={PANEL}>
    <div className="flex items-center gap-8">
      <h3 className="text-body font-semibold">{title}</h3>
      <div className="flex-1" />
      {aside}
    </div>
    {children}
  </section>
);

/** Offered to a project that has no characters yet. */
export function SampleCastOffer({ doc, disabledReason }: { doc: ProjectDocument; disabledReason?: string | undefined }) {
  const [busy, setBusy] = useState(false);
  if (Object.keys(doc.entities.characters).length > 0 || sampleCastProblem(doc)) return null;
  const add = async () => {
    setBusy(true);
    await addSampleCastToProject();
    setBusy(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-12 rounded-lg border border-line-subtle bg-panel p-12">
      <p className="text-body text-fg-2">This project has no characters yet. To try the steps, add the sample cast: Alex, Mia and a classroom.</p>
      <div className="flex-1" />
      <Button size="sm" variant="secondary" busy={busy} disabledReason={disabledReason} onClick={() => void add()}>
        Add sample cast
      </Button>
    </div>
  );
}

export function ContentStep({ doc, text, onText, parsed, locked }: { doc: ProjectDocument; text: string; onText: (t: string) => void; parsed: ScriptResult; locked: string | undefined }) {
  const file = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const read = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) return setFileError(`The file is too large: a script is at most ${SCRIPT_LIMITS.chars.toLocaleString('en')} characters.`);
    setFileError(null);
    onText(await f.text());
  };
  const script = parsed.ok ? parsed.script : null;
  const lines = script?.scenes.reduce((n, s) => n + s.lines.length, 0) ?? 0;
  const heard = new Set(script?.scenes.flatMap((s) => s.lines.map((l) => lineLanguage(l.text))));
  const languages = [heard.has('km') || heard.size === 0 ? 'Khmer' : null, heard.has('en') ? 'English' : null].filter(Boolean).join(' and ');
  const { width, height, fps } = doc.settings;
  const divisor = (a: number, b: number): number => (b === 0 ? a : divisor(b, a % b));
  const d = divisor(width, height);
  return (
    <div className="flex flex-col gap-12">
      <SampleCastOffer doc={doc} disabledReason={locked} />
      <div className="flex flex-wrap items-start gap-16">
        <div className="min-w-480 flex-1">
          <Panel
            title="Paste or open a finished script"
            aside={
              <>
                <input
                  ref={file}
                  type="file"
                  accept=".txt,.md,text/plain"
                  className="hidden"
                  aria-label="Script file"
                  onChange={(e) => {
                    void read(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <Button size="sm" variant="secondary" icon="upload" disabledReason={locked} onClick={() => file.current?.click()}>
                  Open text file
                </Button>
              </>
            }
          >
            <p id="ai-script-help" className="text-label text-fg-3">
              Write dialogue as “Name: line” and scenes in [brackets].
            </p>
            <textarea
              lang={lineLanguage(text)}
              aria-label="Script text"
              aria-describedby="ai-script-help"
              placeholder={'[Scene: ថ្នាក់រៀន]\nAlex: សួស្តី!\nMia: សួស្តី Alex!'}
              value={text}
              readOnly={Boolean(locked)}
              onChange={(e) => onText(e.target.value)}
              rows={14}
              className={AREA}
            />
            {fileError ? (
              <p role="alert" className="text-label text-error-text">
                {fileError}
              </p>
            ) : null}
            {script ? (
              <p className="text-label text-fg-2">
                {plural(script.speakers.length, 'speaker')} ({script.speakers.join(', ')}) · {plural(lines, 'line')} · {plural(script.scenes.length, 'scene')}
              </p>
            ) : null}
            {!parsed.ok && text.trim() !== '' ? (
              <ul aria-label="Rows that cannot be read" className="flex flex-col gap-4 text-label text-error-text">
                {parsed.problems.slice(0, 8).map((p, i) => (
                  <li key={i}>
                    {p.row > 0 ? `Row ${p.row}: ` : ''}
                    {p.message}
                  </li>
                ))}
                {parsed.problems.length > 8 ? <li>And {parsed.problems.length - 8} more.</li> : null}
              </ul>
            ) : null}
          </Panel>
        </div>
        <div className="w-320 shrink-0">
          <Panel title="Output">
            <dl className="grid grid-cols-[auto_1fr] gap-x-16 gap-y-8 text-label">
              <dt className="text-fg-3">Language</dt>
              <dd>{languages}</dd>
              <dt className="text-fg-3">Format</dt>
              <dd>
                {width / d}:{height / d} · {width}×{height} · {fps} fps
              </dd>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}

export function MappingStep({
  doc,
  flow,
  locked,
  onCast,
  onBackground,
  onSpeakerOfLine,
  speakers,
}: {
  doc: ProjectDocument;
  flow: Flow;
  locked: string | undefined;
  onCast: (speaker: string, characterId: string) => void;
  onBackground: (assetId: string) => void;
  onSpeakerOfLine: (line: number, speaker: string) => void;
  /** Every speaker of the script as written, including one that no line has now. */
  speakers: readonly string[];
}) {
  const go = useGo();
  const characters = Object.values(doc.entities.characters);
  const images = Object.values(doc.entities.assets).filter((a) => a.kind === 'image');
  const script = flow.script!;
  let n = 0;
  return (
    <div className="flex flex-col gap-12">
      <SampleCastOffer doc={doc} disabledReason={locked} />
      <div className="grid grid-cols-2 gap-16">
        <Panel
          title="Characters"
          aside={
            <Button size="sm" variant="ghost" icon="characters" onClick={() => go({ to: 'characters' })}>
              Open Character Library
            </Button>
          }
        >
          <ul className="flex flex-col gap-8">
            {script.speakers.map((speaker) => {
              const c = doc.entities.characters[flow.cast[speaker] ?? ''];
              const readiness = c && c.kind !== 'voiceOnly' ? characterReadiness(doc, c) : null;
              return (
                <li key={speaker} className="flex flex-wrap items-center gap-10">
                  <span className="w-96 truncate text-body font-medium">{speaker}</span>
                  <Select
                    aria-label={`Character for ${speaker}`}
                    value={c?.id ?? ''}
                    options={characters.map((x) => ({ value: x.id, label: x.name }))}
                    onChange={(id) => onCast(speaker, id)}
                    {...(locked ? { disabledReason: locked } : {})}
                  />
                  {readiness ? (
                    <StatusIndicator status={!readiness.ready ? 'error' : readiness.warnings.length > 0 ? 'warning' : 'ok'}>{readinessLabel(readiness)}</StatusIndicator>
                  ) : c ? (
                    <StatusIndicator status="neutral">Voice only · not shown</StatusIndicator>
                  ) : (
                    <StatusIndicator status="warning">Choose a character</StatusIndicator>
                  )}
                  {readiness && (readiness.blockers.length > 0 || readiness.warnings.length > 0) ? (
                    <p className="w-full text-label text-fg-3">{[...readiness.blockers, ...readiness.warnings].join(' ')}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Background">
          {images.length === 0 ? (
            <p className="text-label text-fg-2">The project has no image yet. Import one in the Asset Library.</p>
          ) : (
            <>
              <Select
                aria-label="Background"
                value={flow.background}
                options={images.map((a) => ({ value: a.id, label: a.name }))}
                onChange={onBackground}
                {...(locked ? { disabledReason: locked } : {})}
              />
              <p className="text-label text-fg-3">Scaled to fill the frame.</p>
            </>
          )}
        </Panel>
      </div>
      <Panel title="Dialogue assignment" aside={<span className="text-label text-fg-3">Who speaks each line</span>}>
        <ol className="grid grid-cols-2 gap-x-16 gap-y-8">
          {script.scenes.flatMap((s) =>
            s.lines.map((l) => {
              const i = n++;
              return (
                <li key={i} className="flex items-center gap-8">
                  <span className="w-24 text-label text-fg-3">{i + 1}</span>
                  <Select
                    className="shrink-0"
                    aria-label={`Speaker of line ${i + 1}`}
                    value={l.speaker}
                    options={speakers.map((x) => ({ value: x, label: x }))}
                    onChange={(x) => onSpeakerOfLine(i, x)}
                    {...(locked ? { disabledReason: locked } : {})}
                  />
                  <span lang={lineLanguage(l.text)} className="min-w-0 truncate text-body" title={l.text}>
                    {l.text}
                  </span>
                </li>
              );
            }),
          )}
        </ol>
      </Panel>
    </div>
  );
}

/** How many lines a voice speaks. With one line, a voice reference would have nothing to steady. */
const linesOf = (doc: ProjectDocument, voiceId: string) => Object.values(doc.entities.lines).filter((l) => l.voiceId === voiceId).length;

function SpeakerVoice({ doc, name, voice, locked }: { doc: ProjectDocument; name: string; voice: VoiceProfile; locked: string | undefined }) {
  const apply = useProjectStore((s) => s.apply);
  const reference = voice.anchorTakeId ? doc.entities.takes[voice.anchorTakeId] : undefined;
  const referenceLine = reference ? doc.entities.lines[reference.lineId] : undefined;
  const preset = Object.entries(VOICE_PRESETS).find(([, v]) => v.params.style === voice.params.style)?.[0] ?? '';
  const commitSeed = (input: HTMLInputElement) => {
    const seed = Math.max(0, Math.min(2_147_483_647, Math.round(Number(input.value) || 0)));
    input.value = String(seed);
    if (seed !== voice.params.seed) apply('Change voice settings', voiceCommands.setVoiceParams(voice.id, { ...voice.params, seed }));
  };
  return (
    <li className="flex flex-wrap items-center gap-10">
      <span className="w-96 truncate text-body font-medium">{name}</span>
      <Select
        aria-label={`Voice preset for ${name}`}
        value={preset}
        options={[...(preset === '' ? [{ value: '', label: 'Custom' }] : []), ...Object.entries(VOICE_PRESETS).map(([k, v]) => ({ value: k, label: v.label }))]}
        onChange={(k) => {
          const p = VOICE_PRESETS[k];
          if (p) apply('Change voice settings', voiceCommands.setVoiceParams(voice.id, { ...p.params }));
        }}
        {...(locked ? { disabledReason: locked } : {})}
      />
      <label className="flex items-center gap-6 text-label text-fg-2">
        Seed
        <input
          key={`${voice.id}:${voice.params.seed}`}
          type="number"
          min={0}
          aria-label={`Seed for ${name}`}
          defaultValue={voice.params.seed}
          readOnly={Boolean(locked)}
          onBlur={(e) => commitSeed(e.currentTarget)}
          onKeyDown={(e) => e.key === 'Enter' && commitSeed(e.currentTarget)}
          className="h-28 w-96 rounded-md border border-line bg-raised px-6 text-fg"
        />
      </label>
      {reference && referenceLine ? (
        <>
          <span className="text-label text-teal">
            Voice reference: line {orderedLines(doc).indexOf(referenceLine) + 1}
            {referenceLine.approvedTakeId === reference.id ? '' : ', an earlier take'}
          </span>
          <Button size="sm" variant="ghost" aria-label={`Clear voice reference for ${name}`} disabledReason={locked} onClick={() => apply('Clear voice reference', voiceCommands.setAnchor(voice.id, null))}>
            Clear
          </Button>
        </>
      ) : linesOf(doc, voice.id) > 1 ? (
        <span className="text-label text-fg-3">No voice reference: the voice can change between lines.</span>
      ) : null}
    </li>
  );
}

export function VoicesStep({ doc, locked }: { doc: ProjectDocument; locked: string | undefined }) {
  const session = useProjectStore((s) => s.session);
  const apply = useProjectStore((s) => s.apply);
  const ui = useVoiceUi();
  const player = usePlayer(session ?? 'none');
  const lines = orderedLines(doc);
  const ready = lines.filter((l) => lineStatus(doc, l) === 'ready').length;
  const unavailable = ui.status?.state === 'unavailable' ? ui.status.reason : null;
  // Each speaker's voice is the one their first line uses.
  const speakers = [...new Set(lines.map((l) => l.speakerId!))].flatMap((id) => {
    const voice = doc.entities.voices[lines.find((l) => l.speakerId === id)?.voiceId ?? ''];
    const character = doc.entities.characters[id];
    return voice && character ? [{ id, name: character.name, voice }] : [];
  });

  const status = (l: DialogueLine) => {
    if (ui.current === l.id) {
      const p = ui.progress;
      const label = !p || p.stage === 'loading' ? 'Loading the voice model…' : p.stage === 'saving' ? 'Saving…' : `Generating part ${Math.min(p.chunk + 1, p.of)} of ${p.of}…`;
      return <StatusIndicator status="neutral">{label}</StatusIndicator>;
    }
    if (ui.queue.includes(l.id)) return <StatusIndicator status="neutral">Queued</StatusIndicator>;
    if (ui.errors[l.id]) return <StatusIndicator status="error">Failed</StatusIndicator>;
    const s = lineStatus(doc, l);
    const take = l.approvedTakeId ? doc.entities.takes[l.approvedTakeId] : undefined;
    if (s === 'ready') return <StatusIndicator status="ok">{`Ready · ${secs(take!.duration)}`}</StatusIndicator>;
    if (s === 'changed') return <StatusIndicator status="warning">Changed</StatusIndicator>;
    return <StatusIndicator status="neutral">No audio</StatusIndicator>;
  };

  return (
    <div className="flex flex-col gap-12">
      {unavailable ? (
        <p role="alert" className="flex items-center gap-8 rounded-lg border border-line-strong bg-panel p-12 text-body text-warning-text">
          <Icon name="warning" /> Voice engine unavailable. {unavailable}
        </p>
      ) : (
        <p className="text-label text-fg-2">
          {/* The engine's own state is read between lines, so while a line runs it can still say "stopped". */}
          Voice engine: {ui.status ? `VoxCPM2 · ${ui.running ? 'generating' : ui.status.state}${ui.status.device ? ` · ${ui.status.device}` : ''}` : 'checking…'}
        </p>
      )}
      {locked ? <p className="text-label text-warning-text">{locked}</p> : null}
      <Panel title="Voice for each speaker">
        <ul className="flex flex-col gap-8">
          {speakers.map((s) => (
            <SpeakerVoice key={s.id} doc={doc} name={s.name} voice={s.voice} locked={locked} />
          ))}
        </ul>
        {speakers.some((s) => linesOf(doc, s.voice.id) > 1) ? (
          <p className="text-label text-fg-3">For a steady voice, generate one line you like and choose “Use as voice reference”. That speaker’s other lines then copy it and need generating again.</p>
        ) : null}
      </Panel>
      <Panel
        title="Lines"
        aside={
          <>
            <span role="status" className="text-label text-fg-2">
              {ready} of {plural(lines.length, 'line')} ready{ui.running ? ', generating' : ''}
            </span>
            {ui.running ? (
              <Button size="sm" variant="secondary" icon="stop" onClick={() => void stopGeneration()}>
                Stop generating
              </Button>
            ) : ready < lines.length ? (
              <Button
                size="sm"
                variant="primary"
                icon="generate"
                disabledReason={locked ?? unavailable ?? undefined}
                onClick={() => generate(lines.filter((l) => lineStatus(doc, l) !== 'ready').map((l) => l.id), false, REVIEW_HINT)}
              >
                Generate {plural(lines.length - ready, 'line')}
              </Button>
            ) : null}
          </>
        }
      >
        <ol className="flex flex-col gap-6">
          {lines.map((l, i) => {
            const take = l.approvedTakeId ? doc.entities.takes[l.approvedTakeId] : undefined;
            const name = doc.entities.characters[l.speakerId!]?.name;
            const queued = ui.current === l.id || ui.queue.includes(l.id);
            return (
              <li key={l.id} className="rounded-md border border-line-subtle p-8" data-line-id={l.id}>
                <div className="flex items-center gap-10">
                  <span className="w-24 text-label text-fg-3">{i + 1}</span>
                  <span className="w-96 truncate text-label text-fg-2">{name}</span>
                  <span lang={lineLanguage(l.text, l.lang)} className="min-w-0 flex-1 text-body">
                    {l.text}
                  </span>
                  {status(l)}
                  {take ? (
                    player.playing === take.audioAssetId ? (
                      <Button size="sm" variant="secondary" icon="stop" aria-label={`Stop line ${i + 1}`} onClick={player.stop}>
                        Stop
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" icon="play" aria-label={`Play line ${i + 1}`} onClick={() => player.playAsset(take.audioAssetId)}>
                        Play
                      </Button>
                    )
                  ) : null}
                  {take && take.voiceId === l.voiceId && linesOf(doc, take.voiceId) > 1 ? (
                    doc.entities.voices[take.voiceId]?.anchorTakeId === take.id ? (
                      <span className="whitespace-nowrap text-label text-teal">Voice reference ✓</span>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Use as voice reference: line ${i + 1}, ${name}`}
                        disabledReason={locked}
                        onClick={() => apply('Set voice reference', voiceCommands.setAnchor(take.voiceId, take.id))}
                      >
                        Use as voice reference
                      </Button>
                    )
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={take ? 'relink' : 'generate'}
                    aria-label={`${take ? 'Regenerate' : 'Generate'} line ${i + 1}`}
                    disabledReason={locked ?? unavailable ?? (queued ? 'This line is already in the queue.' : undefined)}
                    onClick={() => generate([l.id], true, REVIEW_HINT)}
                  >
                    {take ? 'Regenerate' : 'Generate'}
                  </Button>
                </div>
                {ui.errors[l.id] ? (
                  <p role="alert" className="mt-4 text-label text-error-text">
                    {ui.errors[l.id]}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      </Panel>
      <p className="text-label text-fg-3">Quality is not rated by native listeners; listen to every line.</p>
    </div>
  );
}

const NO_SOUNDS: Sounds = new Map();

/** The recordings the mouths follow, or null while they are read. Turning mouths off and on reads a failed one again. */
function useSounds(doc: ProjectDocument, choices: StageChoices): Sounds | null {
  const session = useProjectStore((s) => s.session) ?? '';
  const rate = doc.settings.sampleRate;
  const key = JSON.stringify([session, rate, soundsNeeded(doc, choices)]);
  const [read, setRead] = useState<{ key: string; sounds: Sounds } | null>(null);
  useEffect(() => {
    let live = true;
    setRead(null);
    const [, , ids] = JSON.parse(key) as [string, number, string[]];
    if (ids.length === 0) return;
    // A read that fails as a whole counts as nothing read, so the review names a file instead of waiting for ever.
    void audioEngine
      .readSounds(session, ids, rate)
      .catch(() => NO_SOUNDS)
      .then((sounds) => live && setRead({ key, sounds }));
    return () => {
      live = false;
    };
  }, [key, session, rate]);
  if (soundsNeeded(doc, choices).length === 0) return NO_SOUNDS;
  return read?.key === key ? read.sounds : null;
}

/**
 * The dry run behind the review, with the recordings it used, for Apply to use too. It waits for the recordings and
 * for the caption fonts, so captions are measured in them.
 */
export function useBuildPlan(doc: ProjectDocument, choices: StageChoices, missing: ReadonlySet<string>): { plan: BuildPlan; sounds: Sounds } | null {
  const sounds = useSounds(doc, choices);
  const fontsVersion = useFontsVersion();
  const texts = orderedLines(doc).map((l) => l.text);
  const key = JSON.stringify(texts);
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const all = (JSON.parse(key) as string[]).map((value) => loadFonts({ fontFamily: fontForScript(value) ?? 'Inter', fontSize: 48, value }));
    void Promise.all(all).then(() => live && setLoaded(key));
    return () => {
      live = false;
    };
  }, [key]);
  return useMemo(
    () => (loaded === key && sounds ? { plan: planAnimation(doc, choices, { missing, sounds, newId: () => newId('x') }), sounds } : null),
    // `fontsVersion` changes when a face finishes loading, which changes measured sizes.
    [loaded, key, doc, choices, missing, sounds, fontsVersion],
  );
}

export function ReviewStep({
  doc,
  plan,
  choices,
  onChoices,
  locked,
}: {
  doc: ProjectDocument;
  /** null while recordings and fonts load, or after Apply. */
  plan: BuildPlan | null;
  choices: StageChoices;
  onChoices: (c: Partial<StageChoices>) => void;
  locked: string | undefined;
}) {
  // An option that would change nothing is shown off, with the reason.
  const oneScene = doc.order.scenes.length < 2 ? 'Camera cuts need two or more scenes.' : null;
  const noMouth = speakingCharacters(doc).some((c) => c.kind !== 'voiceOnly' && mouthSets(c).length > 0) ? null : 'Mouth movement needs a speaking character with a rest and an open mouth shape.';
  const check = (label: string, value: boolean, set: (v: boolean) => void, reason: string | null = null) => (
    <label className="flex items-center gap-6 text-body">
      <input type="checkbox" checked={value && !reason} disabled={Boolean(locked ?? reason)} onChange={(e) => set(e.target.checked)} /> {label}
    </label>
  );
  return (
    <div className="flex flex-col gap-12">
      {plan?.ok ? (
        <Panel title="What Apply will do">
          <ul className="flex flex-col gap-6 text-body">
            {plan.scenes.map((s, i) => (
              <li key={s.id} className="flex flex-wrap gap-x-10">
                <span className="font-medium">Scene {i + 1}</span>
                <span>{s.title}</span>
                <span className="text-fg-2">
                  {s.seconds.toFixed(1)} s · {s.zoom === 1 ? 'full view' : `${s.zoom}× closer`}
                </span>
                <span className="text-fg-2">
                  {s.characters.join(', ') || 'no one shown'} · {plural(s.captions, 'caption')}
                  {s.mouths ? ' · mouths' : ''}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-label text-fg-3">Background: {doc.entities.assets[choices.backgroundAssetId]?.name}. Nothing changes until you press Apply.</p>
          {plan.warnings.length > 0 ? (
            <ul aria-label="Warnings" className="flex flex-col gap-4 text-label text-warning-text">
              {plan.warnings.map((w) => (
                <li key={w} className="flex items-center gap-6">
                  <Icon name="warning" /> {w}
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
      ) : null}
      {!plan && !locked ? <p className="text-label text-fg-2">Preparing the review…</p> : null}
      <Panel title="Options">
        <div className="flex flex-wrap items-center gap-18">
          {check('Captions', choices.captions, (captions) => onChoices({ captions }))}
          <Select
            aria-label="Caption colour"
            value={choices.captionColor}
            options={[
              { value: 'white', label: 'White' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(captionColor) => onChoices({ captionColor })}
            {...(locked || !choices.captions ? { disabledReason: locked ?? 'Captions are off.' } : {})}
          />
          {check('Camera cuts', choices.cameraCuts, (cameraCuts) => onChoices({ cameraCuts }), oneScene)}
          {check('Mouth movement', choices.mouths, (mouths) => onChoices({ mouths }), noMouth)}
        </div>
        {[oneScene, noMouth].map((reason) => (reason ? <p key={reason} className="text-label text-fg-3">{reason}</p> : null))}
        {noMouth ? null : <p className="text-label text-fg-3">Mouths follow the sound of each line. Not lip sync.</p>}
        <p className="text-label text-fg-3">Not included: expressions, gestures, walking, real lip sync.</p>
      </Panel>
    </div>
  );
}
