// The animation prompt in AI Studio (STORY-09, DEV-286; DD-39; PROMPT_TO_ANIMATION_PLAN §5): the project's pictures,
// a box for the prompt, and a list of what the app understood, with a reason for everything it cannot show. No AI
// model reads the prompt. The work itself is in state/promptStudio.ts.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { PLAN_STYLES, type PictureRole, type PlanStyle, type ReportLine } from '../../../shared/plan';
import type { ProjectDocument } from '../../../shared/schema';
import { useGo } from '../../nav/history';
import { importImages, useImportStore } from '../../state/importFiles';
import { useProjectStore } from '../../state/projectStore';
import { generateAnimation, readForProject, setPrompt, undoGenerated, usePromptStudio, type Read } from '../../state/promptStudio';
import { stopGeneration, subscribeVoiceProgress, useVoiceUi } from '../../state/voiceActions';
import { Button, Icon, Select, Tooltip } from '../../ui';
import { Panel, SampleCastOffer } from './steps';

const EXAMPLE = 'Wide shot. Mia walks in from the left and stops at the centre-left.\nMia says "Hello!"\n\nScene 2: Close-up of Mia. She is happy.\nThe camera slowly zooms in.';
const PROMPT_CHARS = 20_000;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

const PHASE = { pictures: 'Reading the pictures…', voices: 'Making the voices…', building: 'Making the animation…' } as const;

export function PromptStudio() {
  const doc = useProjectStore((s) => s.doc)!;
  const past = useProjectStore((s) => s.past);
  const ui = usePromptStudio();
  const go = useGo();
  const box = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLHeadingElement>(null);
  /** The words that were shown as unclear after a press; for them the button says "Generate anyway". */
  const [stopped, setStopped] = useState<string | null>(null);

  useEffect(() => subscribeVoiceProgress(), []);

  // Typing stays quick in a long prompt: the list follows a moment later.
  const prompt = useDeferredValue(ui.prompt);
  const read = useMemo(() => readForProject(doc, { prompt, said: ui.said, called: ui.called, leftOut: ui.leftOut, choices: ui.choices }), [doc, prompt, ui.said, ui.called, ui.leftOut, ui.choices]);
  const empty = ui.prompt.trim() === '';
  const anyway = !read.clear && stopped === ui.prompt;

  const press = async () => {
    // Read again now: the list may still be a moment behind the text.
    const now = readForProject(useProjectStore.getState().doc!, usePromptStudio.getState());
    if (!now.clear && stopped !== ui.prompt) {
      setStopped(ui.prompt);
      list.current?.focus({ preventScroll: true });
      list.current?.scrollIntoView?.({ block: 'start' });
      return;
    }
    if (await generateAnimation()) go({ to: 'preview' });
  };

  /** "Change": the words of this part, selected in the prompt. */
  const change = (text: string) => {
    const el = box.current;
    if (!el) return;
    // The list shows straight and curly quotation marks alike, and single spaces.
    const flat = (s: string) => s.replace(/[“”„]/g, '"').replace(/\s/g, ' ').toLowerCase();
    const at = flat(ui.prompt).indexOf(flat(text));
    el.focus();
    if (at >= 0) el.setSelectionRange(at, at + text.length);
  };
  const made = ui.made && past.at(-1)?.id === ui.made.last && ui.job === null ? ui.made : null;
  const reason = empty ? 'Write a prompt first.' : read.plan === null && prompt === ui.prompt ? 'Nothing in this prompt can be shown yet. The list gives the reasons.' : null;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-24">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-12">
          <h2 className="text-h2 font-semibold">Animation prompt</h2>
          <SampleCastOffer doc={doc} disabledReason={ui.job ? 'Wait until the animation is made.' : undefined} />
          {made ? <Made warnings={made.warnings} /> : null}
          <div className="flex flex-wrap items-start gap-16">
            <div className="w-320 shrink-0">
              <Pictures doc={doc} read={read} busy={ui.job !== null} />
            </div>
            <div className="flex min-w-480 flex-1 flex-col gap-12">
              <Panel title="Your prompt">
                <p id="ai-prompt-help" className="text-label text-fg-3">
                  Say in English what happens, in order. An empty line, or “Scene 2:”, starts a new scene. Words in quotation marks are spoken and shown as a caption.
                </p>
                <textarea
                  ref={box}
                  lang="en"
                  aria-label="Animation prompt"
                  aria-describedby="ai-prompt-help"
                  placeholder={EXAMPLE}
                  value={ui.prompt}
                  readOnly={ui.job !== null}
                  maxLength={PROMPT_CHARS}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={12}
                  className="w-full resize-y rounded-md border border-line bg-raised px-10 py-8 text-body leading-relaxed text-fg outline-none focus:border-accent"
                />
                <StyleChoice />
                <Options doc={doc} />
              </Panel>
              {empty ? null : <Understood read={read} heading={list} busy={ui.job !== null} onChange={change} />}
            </div>
          </div>
        </div>
      </div>
      <Footer reason={reason} anyway={anyway} onPress={() => void press()} />
    </>
  );
}

function Footer({ reason, anyway, onPress }: { reason: string | null; anyway: boolean; onPress: () => void }) {
  const job = usePromptStudio((s) => s.job);
  const problem = usePromptStudio((s) => s.problem);
  const voice = useVoiceUi();
  const left = voice.queue.length + (voice.current ? 1 : 0);
  const speaking = job?.phase === 'voices';
  return (
    <footer className="flex min-h-54 shrink-0 items-center gap-12 border-t border-line-subtle bg-panel px-18 py-8">
      <div className="flex-1" />
      <p role="status" className="min-w-0 text-right text-label text-fg-2">
        {job ? (
          `${PHASE[job.phase]}${speaking ? ` ${plural(left, 'line')} left.` : ''}`
        ) : problem ? (
          <span className="text-error-text">{problem}</span>
        ) : reason ? (
          <span className="text-warning-text">{reason}</span>
        ) : anyway ? (
          'Not everything can be shown as you wrote it. Change the prompt, or go on with the rest.'
        ) : null}
      </p>
      {speaking ? (
        <Button variant="secondary" onClick={() => void stopGeneration()}>
          Stop
        </Button>
      ) : null}
      <Button variant="primary" busy={job !== null} disabledReason={reason ?? undefined} onClick={onPress}>
        {anyway ? 'Generate anyway' : 'Generate Animation'}
      </Button>
    </footer>
  );
}

function Made({ warnings }: { warnings: readonly string[] }) {
  const go = useGo();
  return (
    <div className="flex flex-col gap-8 rounded-lg border border-line-strong bg-panel p-12">
      <div className="flex flex-wrap items-center gap-12">
        <p role="status" className="flex items-center gap-8 text-body">
          <Icon name="success" /> The animation is on the timeline. You can change every part of it in the editor.
        </p>
        <div className="flex-1" />
        <Button size="sm" variant="secondary" icon="undo" onClick={() => undoGenerated()}>
          Undo
        </Button>
        <Button size="sm" variant="secondary" icon="editor" onClick={() => go({ to: 'editor' })}>
          Open in editor
        </Button>
        <Button size="sm" variant="primary" icon="play" onClick={() => go({ to: 'preview' })}>
          Preview
        </Button>
      </div>
      {warnings.length > 0 ? (
        <ul aria-label="Please check" className="flex flex-col gap-4 text-label text-warning-text">
          {warnings.map((w) => (
            <li key={w} className="flex items-center gap-6">
              <Icon name="warning" /> {w}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const ROLES = [
  { value: 'place', label: 'Background' },
  { value: 'thing', label: 'Thing' },
] as const satisfies readonly { value: PictureRole; label: string }[];

/** What the prompt can use, by the names it can use. A wrong guess about a picture is corrected here. */
function Pictures({ doc, read, busy }: { doc: ProjectDocument; read: Read; busy: boolean }) {
  const go = useGo();
  const importing = useImportStore((s) => s.progress !== null);
  const { offer } = read;
  const inProject = (id: string) => doc.entities.characters[id] !== undefined;
  const single = offer.pictures.filter((p) => p.assetIds.length === 1);
  const seriesOf = (id: string) => offer.pictures.some((p) => p.assetIds.length > 1 && p.assetIds.includes(id));
  return (
    <Panel
      title="Your pictures"
      aside={
        <Button size="sm" variant="secondary" icon="upload" disabledReason={busy ? 'Wait until the animation is made.' : importing ? 'Files are being imported.' : undefined} onClick={() => void importImages('copy')}>
          Import
        </Button>
      }
    >
      <p className="text-label text-fg-3">Use these names in the prompt.</p>
      <h4 className="text-label font-semibold text-fg-2">People</h4>
      <ul aria-label="People" className="flex flex-col gap-6 text-label">
        {offer.people
          .filter((p) => inProject(p.id) && p.closeOf === undefined)
          .map((p) => (
            <li key={p.id} className="flex flex-col">
              <span className="font-medium">{p.name}</span>
              <span className={p.blocked && !p.voiceOnly ? 'text-warning-text' : 'text-fg-3'}>
                {p.voiceOnly
                  ? 'only a voice'
                  : (p.blocked ??
                    [plural(p.poses.length, 'pose'), p.walk.length >= 2 ? 'can walk' : 'slides, no walk pictures', p.faces.length > 0 ? plural(p.faces.length, 'face') : '', p.close ? 'has a close-up' : ''].filter(Boolean).join(' · '))}
              </span>
            </li>
          ))}
      </ul>
      {offer.people.some((p) => inProject(p.id)) ? null : <p className="text-label text-fg-3">None yet.</p>}
      <Button size="sm" variant="ghost" icon="characters" onClick={() => go({ to: 'characters' })}>
        Make people from pictures
      </Button>
      <h4 className="text-label font-semibold text-fg-2">Backgrounds and things</h4>
      <ul aria-label="Backgrounds and things" className="flex max-h-[360px] flex-col gap-6 overflow-y-auto text-label">
        {offer.pictures
          .filter((p) => p.assetIds.length > 1)
          .map((p) => (
            <li key={`series ${p.name}`} className="flex flex-col">
              <span>{p.name}</span>
              <span className={p.problem ? 'text-warning-text' : 'text-fg-3'}>{p.problem ?? `${p.assetIds.length} pictures that play one after the other`}</span>
            </li>
          ))}
        {single
          .filter((p) => !seriesOf(p.assetIds[0]!))
          .map((p) => (
            <li key={p.assetIds[0]} className="flex items-center gap-8">
              <span className="min-w-0 flex-1 truncate" title={p.name}>
                {p.name}
                {p.unsure ? <span className="text-warning-text"> · not sure</span> : null}
              </span>
              <Select
                aria-label={`What “${p.name}” is`}
                value={p.role}
                options={ROLES}
                onChange={(role) => usePromptStudio.setState((s) => ({ said: { ...s.said, [p.assetIds[0]!]: role } }))}
                {...(busy ? { disabledReason: 'Wait until the animation is made.' } : {})}
              />
            </li>
          ))}
      </ul>
      {offer.pictures.length === 0 ? <p className="text-label text-fg-3">None yet. Import a background first.</p> : null}
      {offer.sounds.length > 0 ? (
        <>
          <h4 className="text-label font-semibold text-fg-2">Sounds</h4>
          <p className="break-words text-label text-fg-3">{offer.sounds.map((s) => s.name).join(', ')}</p>
        </>
      ) : null}
    </Panel>
  );
}

const STYLES: Readonly<Record<PlanStyle, { label: string; does: string }>> = {
  soft: { label: 'Soft film', does: 'Gentle zooms, soft movements, all words at the bottom.' },
  paper: { label: 'Paper puppet', does: 'Still camera, quick cuts, words above the person who speaks.' },
};
const STYLE_OPTIONS = (Object.keys(STYLES) as PlanStyle[]).map((value) => ({ value, label: STYLES[value].label }));

/** What moves and cuts how (DD-40). Nothing on the timeline changes until Generate Animation is pressed. */
function StyleChoice() {
  const { choices, job, made } = usePromptStudio();
  // As long as that animation is on the timeline, also after changes by hand.
  const there = useProjectStore((s) => made !== null && s.past.some((e) => e.id === made.last));
  const was = there && job === null ? made?.style : undefined;
  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center gap-8 text-body">
        Style
        <Select
          aria-label="Style"
          aria-describedby="ai-style-does"
          value={choices.style}
          options={STYLE_OPTIONS}
          onChange={(style) => usePromptStudio.setState((s) => ({ choices: { ...s.choices, style } }))}
          {...(job ? { disabledReason: 'Wait until the animation is made.' } : {})}
        />
      </label>
      <p id="ai-style-does" className="text-label text-fg-3">
        {STYLES[choices.style].does}
      </p>
      <p role="status" className="text-label text-fg-2">
        {was !== undefined && was !== choices.style ? `The animation on the timeline was made with ${STYLES[was].label}. Press Generate Animation to use ${STYLES[choices.style].label}.` : null}
      </p>
    </div>
  );
}

function Options({ doc }: { doc: ProjectDocument }) {
  const { choices, job } = usePromptStudio();
  const set = (c: Partial<typeof choices>) => usePromptStudio.setState((s) => ({ choices: { ...s.choices, ...c } }));
  const check = (label: string, key: 'captions' | 'mouths' | 'breathe') => (
    <label className="flex items-center gap-6 text-body">
      <input type="checkbox" checked={choices[key]} disabled={job !== null} onChange={(e) => set({ [key]: e.target.checked })} /> {label}
    </label>
  );
  const { width, height, fps } = doc.settings;
  const narratorBox = (
    <input
      type="checkbox"
      aria-label="Narrator’s words"
      checked={choices.captions && choices.narratorWords}
      disabled={job !== null}
      aria-disabled={!choices.captions || undefined}
      onChange={(e) => choices.captions && set({ narratorWords: e.target.checked })}
      className={choices.captions ? '' : 'cursor-not-allowed opacity-[var(--disabled-opacity)]'}
    />
  );
  return (
    <div className="flex flex-wrap items-center gap-18">
      {check('Captions', 'captions')}
      <Select
        aria-label="Caption colour"
        value={choices.captionColor}
        options={[
          { value: 'white', label: 'White' },
          { value: 'dark', label: 'Dark' },
        ]}
        onChange={(captionColor) => set({ captionColor })}
        {...(job ? { disabledReason: 'Wait until the animation is made.' } : choices.captions ? {} : { disabledReason: 'Captions are off.' })}
      />
      {PLAN_STYLES[choices.style].words === 'above' ? (
        <label className="flex items-center gap-6 text-body">
          {choices.captions ? narratorBox : <Tooltip text="Captions are off.">{narratorBox}</Tooltip>}
          <span className={choices.captions ? '' : 'text-fg-3'}>Narrator’s words</span>
        </label>
      ) : null}
      {check('Mouth movement', 'mouths')}
      {check('Gentle breathing', 'breathe')}
      <span className="text-label text-fg-3">
        {width}×{height} · {fps} fps
      </span>
    </div>
  );
}

const MARK = {
  understood: { icon: 'success', tone: 'text-fg-2', label: 'Understood' },
  changed: { icon: 'warning', tone: 'text-warning-text', label: 'Changed' },
  notPossible: { icon: 'close', tone: 'text-error-text', label: 'Not possible' },
} as const;

function Understood({ read, heading, busy, onChange }: { read: Read; heading: React.RefObject<HTMLHeadingElement | null>; busy: boolean; onChange: (text: string) => void }) {
  const { report, names, offer } = read;
  const count = (r: ReportLine['result']) => report.filter((l) => l.result === r && !l.leftOut).length;
  const wait = busy ? { disabledReason: 'Wait until the animation is made.' } : {};
  const leave = (part: number, out: boolean) => usePromptStudio.setState((s) => ({ leftOut: out ? [...s.leftOut, part] : s.leftOut.filter((n) => n !== part) }));
  return (
    <section aria-label="What the app understood" className="flex flex-col gap-10 rounded-lg border border-line-subtle bg-panel p-16">
      <div className="flex flex-wrap items-baseline gap-10">
        <h3 ref={heading} tabIndex={-1} className="text-body font-semibold outline-none">
          What the app understood
        </h3>
        <p className="text-label text-fg-3">
          {count('understood')} as you wrote · {count('changed')} changed · {count('notPossible')} not possible
        </p>
      </div>
      {names.length > 0 ? (
        <ul aria-label="Who is meant" className="flex flex-wrap gap-12 text-label">
          {names.map((n) => (
            <li key={n.said} className="flex items-center gap-6">
              <span className={n.sure ? 'text-fg-3' : 'text-warning-text'}>
                {n.person === null ? `Who is “${n.said}”?` : `“${n.said}” is${n.sure ? '' : ' probably'}`}
              </span>
              <Select
                aria-label={`Who “${n.said}” is`}
                value={n.person ?? ''}
                options={[...(n.person === null ? [{ value: '', label: 'Choose…', disabled: true }] : []), ...offer.people.filter((p) => p.closeOf === undefined).map((p) => ({ value: p.name, label: p.name }))]}
                onChange={(person) => usePromptStudio.setState((s) => ({ called: { ...s.called, [n.said]: person } }))}
                {...wait}
              />
              {n.sure || n.person === null ? null : (
                <Button size="sm" variant="ghost" {...wait} onClick={() => usePromptStudio.setState((s) => ({ called: { ...s.called, [n.said]: n.person! } }))}>
                  Yes
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <ol className="flex flex-col divide-y divide-line-subtle">
        {report.map((l, i) => {
          const m = MARK[l.result];
          const words = l.text.length > 60 ? `${l.text.slice(0, 57)}…` : l.text;
          return (
            <li key={l.part ?? `extra ${i}`} className="flex items-start gap-10 py-6">
              <span className={l.leftOut ? 'text-fg-3' : m.tone}>
                <Icon name={l.leftOut ? 'close' : m.icon} label={l.leftOut ? 'Left out' : m.label} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={l.leftOut ? 'text-body text-fg-3 line-through' : 'text-body'}>{l.text || l.does}</p>
                <p className="text-label text-fg-3">
                  {l.text ? l.does : null} {l.why ? <span className={l.leftOut ? '' : m.tone}>{l.why}</span> : null}
                </p>
              </div>
              {l.part === undefined ? null : (
                <div className="flex shrink-0 gap-4">
                  {l.leftOut ? null : (
                    <Button size="sm" variant="ghost" aria-label={`Change: ${words}`} {...wait} onClick={() => onChange(l.text)}>
                      Change
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" aria-label={`${l.leftOut ? 'Use' : 'Leave out'}: ${words}`} {...wait} onClick={() => leave(l.part!, !l.leftOut)}>
                    {l.leftOut ? 'Use' : 'Leave out'}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
