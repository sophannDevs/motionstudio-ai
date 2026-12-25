// AI Studio, reduced and rule-based (STORY-05, DEV-202; SCR-05; DD-32): an animation prompt (DEV-286, DD-39; see
// PromptStudio.tsx), or a finished script, becomes an editable animation. This file has the four steps of the script. No AI model is used. Saved lines and audio live in the project, so returning resumes
// from them; only script text typed here and not saved yet is lost by leaving, and leaving asks first.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { StageChoices } from '../../../shared/commands';
import { useGo } from '../../nav/history';
import { useLeaveGuard } from '../../nav/guard';
import { Button, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { AppHeader } from '../../shell/AppHeader';
import { ProjectChip } from '../../shell/ProjectChip';
import { WorkflowBar } from '../../shell/WorkflowBar';
import { useProjectStore } from '../../state/projectStore';
import { ask } from '../../state/confirmStore';
import { undoCommand } from '../../state/projectActions';
import { BUILD_LABEL, buildAnimation, buildProblem } from '../../state/production';
import { newId, voiceCommands } from '../../state/voiceCommands';
import { refreshVoiceStatus, subscribeVoiceProgress, useVoiceUi } from '../../state/voiceActions';
import { usePromptStudio } from '../../state/promptStudio';
import { PromptStudio } from './PromptStudio';
import { STEP_TITLES, flowState, savedScript, scriptText, unsavedText, type StepNumber } from './flow';
import { ContentStep, MappingStep, ReviewStep, VoicesStep, useBuildPlan, type Sounds } from './steps';

const STEP_NOTES = ['Script', 'Characters and background', 'Generate and listen', 'Check, then apply'] as const;
const DEFAULT_OPTIONS = { captions: true, captionColor: 'white', cameraCuts: true, mouths: true } as const;

export function AIStudioScreen() {
  const go = useGo();
  const hasProject = useProjectStore((s) => s.doc !== null && s.session !== null);
  if (!hasProject)
    return (
      <>
        <AppHeader title="AI Studio" />
        <WorkflowBar step={4} />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="aiStudio" title="No project is open" action={<Button variant="primary" onClick={() => go({ to: 'home' })}>Go to Home</Button>}>
            Open a project to turn an animation prompt or a script into an animation.
          </EmptyState>
        </div>
      </>
    );
  // Opening another project goes through Home, which leaves this screen. The ID changes here only on Save As,
  // which keeps the content, so the typed script must stay.
  return <Studio />;
}

const MODES = [
  { value: 'prompt', label: 'Animation prompt' },
  { value: 'script', label: 'Script' },
] as const;

/** The two ways to work. The app does not guess from the text: a prompt with a colon would look like a speaker. */
function Studio() {
  const chosen = usePromptStudio((s) => s.mode);
  const busy = usePromptStudio((s) => s.job !== null);
  const [first] = useState(() => (savedScript(useProjectStore.getState().doc!) ? 'script' : 'prompt'));
  const mode = chosen ?? first;
  const go = useGo();
  return (
    <>
      <AppHeader
        title="AI Studio"
        leading={
          <>
            <ProjectChip />
            <span className="whitespace-nowrap text-label text-fg-3">{mode === 'prompt' ? 'Prompt to animation' : 'Script to animation'}</span>
          </>
        }
        actions={
          <>
            <span className="whitespace-nowrap rounded-full border border-line-strong px-10 py-2 text-label text-teal">Rule-based · no AI model</span>
            <Button variant="secondary" onClick={() => go({ to: 'editor' })}>
              Editor
            </Button>
          </>
        }
      />
      <WorkflowBar step={4} />
      <fieldset className="flex shrink-0 items-center gap-18 border-b border-line-subtle bg-panel px-18 py-8">
        <legend className="sr-only">Start from</legend>
        <span aria-hidden="true" className="text-label text-fg-3">Start from</span>
        {MODES.map((m) => (
          <label key={m.value} className="flex items-center gap-6 text-body">
            <input type="radio" name="ai-studio-mode" checked={mode === m.value} disabled={busy} onChange={() => usePromptStudio.setState({ mode: m.value })} /> {m.label}
          </label>
        ))}
      </fieldset>
      {mode === 'prompt' ? <PromptStudio /> : <ScriptStudio />}
    </>
  );
}

function ScriptStudio() {
  const doc = useProjectStore((s) => s.doc)!;
  const availability = useProjectStore((s) => s.availability);
  const past = useProjectStore((s) => s.past);
  const running = useVoiceUi((s) => s.running);

  const [text, setText] = useState(() => {
    const saved = savedScript(doc);
    return saved ? scriptText(saved) : '';
  });
  const [cast, setCast] = useState<Record<string, string>>({});
  const [speakerOfLine, setSpeakerOfLine] = useState<Record<number, string>>({});
  const [background, setBackground] = useState<string | null>(null);
  const [options, setOptions] = useState<Omit<StageChoices, 'backgroundAssetId'>>(DEFAULT_OPTIONS);
  /** The history entry Apply made; the animation counts as applied while it is in the history. */
  const [appliedId, setAppliedId] = useState<number | null>(null);

  const missing = useMemo(() => new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k)), [availability]);
  const flow = useMemo(() => flowState(doc, { text, cast, speakerOfLine, background }, missing), [doc, text, cast, speakerOfLine, background, missing]);
  const applied = appliedId !== null && past.some((e) => e.id === appliedId);
  const locked = applied ? 'The animation is built. Undo it to change the script.' : undefined;
  // Staged clips hold the audio they were built from, so a new take here would not reach the timeline.
  const staged = Object.values(doc.entities.layers).some((l) => l.kind !== 'camera');
  const voicesLocked = locked ?? (staged ? 'This project already has content on the timeline, so its voices cannot be changed here.' : undefined);
  // A take that arrives after Apply would replace the audio under it.
  const busy = running ? 'Wait for the voice generation to finish, or stop it.' : null;
  const reach: StepNumber = applied ? 4 : busy ? (Math.min(flow.reach, 3) as StepNumber) : flow.reach;

  const [wanted, setWanted] = useState<StepNumber>(() => (savedScript(doc) ? (Math.min(flow.reach, 3) as StepNumber) : 1));
  // A change elsewhere (undo, an edit on another screen) can close a step; show the last one still open.
  const step = Math.min(wanted, reach) as StepNumber;

  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const open = (n: StepNumber) => {
    moved.current = true;
    setWanted(n);
  };
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  useEffect(() => {
    void refreshVoiceStatus();
    return subscribeVoiceProgress();
  }, []);

  // Also after Apply: Redo can bring it back over text edited since.
  useLeaveGuard(unsavedText(doc, text, flow),{ title: 'Leave AI Studio?', body: 'The script text is not saved in the project yet. Leaving discards it.' });

  const choices = useMemo<StageChoices>(() => ({ ...options, backgroundAssetId: flow.background }), [options, flow.background]);

  /** Saves scenes, lines and speakers in the project; asks first when that replaces existing lines. */
  const continueToVoices = async () => {
    if (!flow.saved) {
      if (Object.keys(doc.entities.lines).length > 0) {
        const answer = await ask({
          title: 'Replace the voiceover lines?',
          body: 'This script replaces the scenes and voiceover lines in the project. A line with the same speaker and text keeps its audio.',
          buttons: [
            { label: 'Cancel', value: 'cancel', variant: 'ghost' },
            { label: 'Replace lines', value: 'replace', variant: 'primary' },
          ],
        });
        if (answer !== 'replace') return;
      }
      if (!useProjectStore.getState().apply('Use script', voiceCommands.applyScript(flow.input!, () => newId('x')))) return;
    }
    open(3);
  };

  /** `sounds` are the recordings the review's dry run used, so the result is the one shown. */
  const apply = (sounds: Sounds) => {
    const store = useProjectStore.getState();
    if (!store.doc || buildProblem(store.doc, choices) !== null) return;
    if (!store.apply(BUILD_LABEL, buildAnimation(choices, { missing, sounds, newId: () => newId('x') }))) return;
    setAppliedId(useProjectStore.getState().lastApplied);
  };

  return (
    <>
      <nav aria-label="AI Studio steps" className="shrink-0 border-b border-line-subtle bg-panel px-18 py-8">
        <ol className="flex gap-10">
          {STEP_TITLES.map((title, i) => {
            const n = (i + 1) as StepNumber;
            const available = n <= reach;
            const done = n < step;
            return (
              <li key={title} className="flex-1">
                <button
                  type="button"
                  aria-current={n === step ? 'step' : undefined}
                  aria-disabled={!available || undefined}
                  onClick={() => available && open(n)}
                  className={cx(
                    'flex w-full items-center gap-10 rounded-lg border px-10 py-8 text-left',
                    n === step ? 'border-accent bg-selected' : 'border-transparent',
                    available ? 'hover:bg-raised' : 'cursor-not-allowed opacity-[var(--disabled-opacity)]',
                  )}
                >
                  <span aria-hidden="true" className={cx('flex h-24 w-24 flex-none items-center justify-center rounded-full text-label font-bold', n === step ? 'bg-accent text-fg' : 'bg-raised text-fg-3')}>
                    {done ? <Icon name="success" size={12} /> : n}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body font-semibold">{title}</span>
                    <span className="truncate text-label text-fg-3">{STEP_NOTES[i]}</span>
                  </span>
                  <span className="sr-only">{done ? '(done)' : available ? '' : '(not open yet)'}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {step === 4 ? (
        <ReviewBody doc={doc} choices={choices} missing={missing} applied={applied} appliedId={appliedId} locked={locked} heading={heading} onChoices={(c) => setOptions((o) => ({ ...o, ...c }))} onBack={() => open(3)} onApply={apply} />
      ) : (
        <Frame
          step={step}
          heading={heading}
          onBack={step > 1 ? () => open((step - 1) as StepNumber) : undefined}
          primary={
            step === 1
              ? { label: 'Match characters', reason: flow.problems[0], run: () => open(2) }
              : step === 2
                ? // No Stop here: step 3, which has it, is closed until the script is saved.
                  { label: 'Continue to voices', reason: flow.problems[1] ?? (flow.saved || !running ? null : 'Wait for the voice generation to finish.'), run: () => void continueToVoices() }
                : { label: 'Review', reason: busy ?? flow.problems[2], run: () => open(4) }
          }
        >
          {step === 1 ? (
            <ContentStep
              doc={doc}
              text={text}
              parsed={flow.parsed}
              locked={locked}
              onText={(t) => {
                setText(t);
                setSpeakerOfLine({});
              }}
            />
          ) : step === 2 ? (
            <MappingStep
              doc={doc}
              flow={flow}
              locked={locked}
              speakers={flow.parsed.ok ? flow.parsed.script.speakers : []}
              onCast={(speaker, id) => setCast((c) => ({ ...c, [speaker]: id }))}
              onBackground={setBackground}
              onSpeakerOfLine={(line, speaker) => setSpeakerOfLine((m) => ({ ...m, [line]: speaker }))}
            />
          ) : (
            <VoicesStep doc={doc} locked={voicesLocked} />
          )}
        </Frame>
      )}
    </>
  );
}

interface Primary {
  label: string;
  /** Why the step cannot go on; shown beside the button. */
  reason: string | null;
  run: () => void;
}

/** The scrolling area and the footer: "Step N of 4", Back and one primary button. */
function Frame({ step, heading, onBack, primary, children }: { step: StepNumber; heading: React.RefObject<HTMLHeadingElement | null>; onBack: (() => void) | undefined; primary: Primary; children: React.ReactNode }) {
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-24">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-12">
          <h2 ref={heading} tabIndex={-1} className="text-h2 font-semibold outline-none">
            {STEP_TITLES[step - 1]}
          </h2>
          {children}
        </div>
      </div>
      <footer className="flex min-h-54 shrink-0 items-center gap-12 border-t border-line-subtle bg-panel px-18 py-8">
        <span className="whitespace-nowrap text-label text-fg-3">Step {step} of 4</span>
        <div className="flex-1" />
        <p role="status" className="min-w-0 text-right text-label text-warning-text">
          {primary.reason}
        </p>
        {onBack ? (
          <Button variant="secondary" onClick={onBack}>
            Back
          </Button>
        ) : null}
        <Button variant="primary" disabledReason={primary.reason ?? undefined} onClick={primary.run}>
          {primary.label}
        </Button>
      </footer>
    </>
  );
}

function ReviewBody({
  doc,
  choices,
  missing,
  applied,
  appliedId,
  locked,
  heading,
  onChoices,
  onBack,
  onApply,
}: {
  doc: NonNullable<ReturnType<typeof useProjectStore.getState>['doc']>;
  choices: StageChoices;
  missing: ReadonlySet<string>;
  applied: boolean;
  appliedId: number | null;
  locked: string | undefined;
  heading: React.RefObject<HTMLHeadingElement | null>;
  onChoices: (c: Partial<StageChoices>) => void;
  onBack: () => void;
  onApply: (sounds: Sounds) => void;
}) {
  const go = useGo();
  const built = useBuildPlan(doc, choices, missing);
  const plan = built?.plan ?? null;
  const reason = applied ? 'The animation is built. Undo it to apply again.' : !plan ? 'Preparing the review…' : plan.ok ? null : plan.reason;
  return (
    <Frame step={4} heading={heading} onBack={onBack} primary={{ label: 'Apply to project', reason, run: () => built && onApply(built.sounds) }}>
      {applied ? (
        <div role="status" className="flex flex-wrap items-center gap-12 rounded-lg border border-line-strong bg-panel p-12">
          <p className="flex items-center gap-8 text-body">
            <Icon name="success" /> The animation is in the project. Check it in the editor; captions, layers and keys can all be changed there.
          </p>
          <div className="flex-1" />
          <Button size="sm" variant="secondary" icon="undo" onClick={() => undoCommand(appliedId!)}>
            Undo
          </Button>
          <Button size="sm" variant="primary" icon="editor" onClick={() => go({ to: 'editor' })}>
            Open in editor
          </Button>
        </div>
      ) : null}
      <ReviewStep doc={doc} plan={applied ? null : plan} choices={choices} onChoices={onChoices} locked={locked} />
    </Frame>
  );
}
