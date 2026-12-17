// SCR-04 Character Studio, reduced in M6 (DD-20). Design: 04-characters.png, characters-rigging.png,
// characters-expressions.png. The cast list with "+ New", the title with type and readiness badges, and the tabs
// Overview, Body parts, Rigging and Expressions. Left out until their features arrive: Appearance · Cutout,
// Voice, Lip Sync, Animations, auto-rig, bones and IK, the global library and the workflow bar (DD-20).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { WorkflowBar } from '../../shell/WorkflowBar';
import { LEAVE_OK, href, useGo } from '../../nav';
import { registerSelectionScope } from '../../state/selectionScopes';
import { Navigate, useParams } from 'react-router';
import { Button, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { AppHeader } from '../../shell/AppHeader';
import { ProjectChip } from '../../shell/ProjectChip';
import { useProjectStore } from '../../state/projectStore';
import { characterReadiness, type Readiness, type StepState } from '../../../shared/character';
import { characterScenes } from '../../../shared/commands';
import type { Character } from '../../../shared/evaluator';
import type { ProjectDocument } from '../../../shared/schema';
import {
  addCharacterToScene,
  convertToCutoutAction,
  createCharacterFrom,
  deleteCharacterAction,
  duplicateCharacterAction,
  renameCharacterAction,
} from './characterActions';
import { AssetImage, Card, ImagePicker, ReadyBadge, TypeBadge } from './parts';
import { BodyPartsTab } from './BodyPartsTab';
import { RiggingTab } from './RiggingTab';
import { ExpressionsTab } from './ExpressionsTab';
import { setCharacterDescription } from '../../../shared/commands';

export const CHARACTER_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'parts', label: 'Body parts' },
  { id: 'rigging', label: 'Rigging' },
  { id: 'expressions', label: 'Expressions' },
] as const;
export type CharacterTab = (typeof CHARACTER_TABS)[number]['id'];

const castOrder = (doc: ProjectDocument) => Object.values(doc.entities.characters).filter((c) => c.kind !== 'voiceOnly').sort((a, b) => a.name.localeCompare(b.name));

/** The "+ New" flow: an image from the Library, as Static or Cut-out (CHAR-01 AC1). */
function NewCharacter({ onCreated }: { onCreated: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'static' | 'cutout'>('cutout');
  return (
    <>
      <Button size="sm" icon="plus" onClick={() => setOpen(true)}>
        New
      </Button>
      <ImagePicker
        open={open}
        title="New character"
        multiple={false}
        confirm="Create character"
        onClose={() => setOpen(false)}
        onPick={([a]) => {
          const id = a ? createCharacterFrom(a.id, kind) : null;
          setOpen(false);
          if (id) onCreated(id);
        }}
        extra={
          <fieldset className="mb-12 flex flex-col gap-6">
            <legend className="mb-6 text-label text-fg-2">Type</legend>
            {(
              [
                ['cutout', 'Cut-out', 'Parts you can pivot and animate, plus expression, mouth and pose sets. The image becomes the first part.'],
                ['static', 'Static', 'One image you move, scale and rotate. You can make it a cut-out later.'],
              ] as const
            ).map(([k, label, hint]) => (
              <label key={k} className="flex items-start gap-8 text-body text-fg">
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="mt-3" />
                <span>
                  {label} <span className="block text-label text-fg-3">{hint}</span>
                </span>
              </label>
            ))}
            <p className="text-label text-fg-3">Choose the image below.</p>
          </fieldset>
        }
      />
    </>
  );
}

function CastList({ doc, current, tab }: { doc: ProjectDocument; current: string | null; tab: CharacterTab }) {
  const go = useGo();
  const cast = castOrder(doc);
  return (
    <nav aria-label="Characters" className="flex w-232 shrink-0 flex-col gap-8 border-r border-line-subtle bg-panel p-10">
      <div className="flex items-center gap-8 px-4 py-4">
        <h2 className="text-h2 font-semibold">
          Characters <span className="text-label font-normal text-fg-3">· {cast.length}</span>
        </h2>
        <div className="flex-1" />
        <NewCharacter onCreated={(id) => go({ to: 'characters', id, tab: 'overview' }, { state: LEAVE_OK })} />
      </div>
      <ul className="flex min-h-0 flex-col gap-6 overflow-y-auto" aria-label="Cast">
        {cast.map((c) => {
          const r = characterReadiness(doc, c);
          return (
            <li key={c.id}>
              <button
                type="button"
                aria-current={c.id === current ? 'page' : undefined}
                onClick={() => go({ to: 'characters', id: c.id, tab })}
                className={cx('flex w-full items-center gap-10 rounded-lg border p-8 text-left', c.id === current ? 'border-accent bg-selected' : 'border-line-subtle bg-card hover:border-line-strong')}
              >
                <span className="checker flex size-40 shrink-0 items-center justify-center overflow-hidden rounded-md">
                  <AssetImage assetId={c.imageAssetId} className="h-full w-full" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-fg">{c.name}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-6">
                    <TypeBadge kind={c.kind} />
                    <ReadyBadge readiness={r} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex-1" />
      <section className="rounded-lg border border-line-subtle bg-card p-10 text-label text-fg-2">
        <h3 className="mb-4 font-semibold text-fg">Character types</h3>
        <p>
          <span className="text-fg">Static</span> — one image; move, scale, rotate.
        </p>
        <p>
          <span className="text-teal">Cut-out</span> — parts with pivots, expressions, mouths and poses.
        </p>
      </section>
    </nav>
  );
}

function TabBar({ id, tab }: { id: string; tab: CharacterTab }) {
  const nav = useGo();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = CHARACTER_TABS.findIndex((t) => t.id === tab);
  const go = (i: number) => {
    const n = CHARACTER_TABS.length;
    const t = CHARACTER_TABS[((i % n) + n) % n]!;
    nav({ to: 'characters', id, tab: t.id }, { replace: true });
    refs.current[((i % n) + n) % n]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const act = { ArrowRight: () => go(index + 1), ArrowLeft: () => go(index - 1), Home: () => go(0), End: () => go(CHARACTER_TABS.length - 1) }[e.key];
    if (act) {
      e.preventDefault();
      act();
    }
  };
  return (
    <div role="tablist" aria-label="Character tabs" className="flex h-full items-stretch gap-4" onKeyDown={onKey}>
      {CHARACTER_TABS.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          role="tab"
          id={`character-tab-${t.id}`}
          type="button"
          aria-selected={t.id === tab}
          aria-controls="character-panel"
          tabIndex={t.id === tab ? 0 : -1}
          onClick={() => go(i)}
          className={cx('-mb-px border-b-2 px-10 text-body', t.id === tab ? 'border-accent font-semibold text-fg' : 'border-transparent text-fg-2 hover:text-fg')}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

const STEP_TONE: Record<StepState, { icon: 'success' | 'warning' | 'neutral' | 'close'; text: string; tag: string }> = {
  done: { icon: 'success', text: 'text-success-text', tag: 'Done' },
  warning: { icon: 'warning', text: 'text-warning-text', tag: 'Warning' },
  blocked: { icon: 'close', text: 'text-error-text', tag: 'Needed' },
  optional: { icon: 'neutral', text: 'text-fg-3', tag: 'Optional' },
  notNeeded: { icon: 'neutral', text: 'text-fg-3', tag: 'Not needed' },
};

function ReadyCard({ c, readiness }: { c: Character; readiness: Readiness }) {
  const doc = useProjectStore((s) => s.doc)!;
  const go = useGo();
  const scenes = characterScenes(doc, c.id);
  const cast = castOrder(doc);
  const add = () => {
    if (addCharacterToScene(c.id)) go({ to: 'editor' });
  };
  return (
    <Card title="Ready for animation?">
      <div role="status" aria-label="Readiness" className={cx('rounded-lg border p-12', readiness.ready ? 'border-success-text/50 bg-success-text/10' : 'border-line bg-card')}>
        <p className={cx('flex items-center gap-6 text-body font-semibold', readiness.ready ? 'text-success-text' : 'text-fg')}>
          <Icon name={readiness.ready ? 'success' : 'warning'} /> {readiness.ready ? (readiness.warnings.length > 0 ? `Ready · ${readiness.warnings.length} warning${readiness.warnings.length === 1 ? '' : 's'}` : 'Ready') : 'Not ready yet'}
        </p>
        <p className="mt-4 text-label text-fg-2">
          {readiness.ready
            ? readiness.warnings.length > 0
              ? 'You can animate now; the warnings are in the checklist below.'
              : 'You can add it to a scene and animate it.'
            : readiness.blockers.join(' ')}
        </p>
      </div>
      <div className="mt-12 flex flex-wrap items-center gap-8">
        <Button variant="primary" icon="plus" onClick={add} {...(readiness.ready ? {} : { disabledReason: readiness.blockers.join(' ') })}>
          Add to scene
        </Button>
        {scenes.length > 0 ? (
          <Button icon="editor" onClick={() => go({ to: 'editor' })}>
            Open in editor
          </Button>
        ) : null}
      </div>
      <p className="mt-10 text-label text-fg-3">{scenes.length > 0 ? `In ${scenes.join(', ')}` : 'Not in a scene yet. “Add to scene” adds it to the scene at the playhead.'}</p>
      <p className="mt-6 text-label text-fg-3">Project cast: {cast.map((x) => x.name).join(' · ') || '—'}</p>
    </Card>
  );
}

function CountsCard({ c }: { c: Character }) {
  const sets = Object.values(c.rig?.swapSets ?? {});
  const variants = (slot: string) => sets.filter((s) => s.slot === slot).reduce((n, s) => n + s.variants.length, 0);
  const mouthShapes = new Set(sets.filter((s) => s.slot === 'mouth').flatMap((s) => s.variants.map((v) => v.mouthShape)).filter(Boolean)).size;
  const rows: [string, string][] = [
    ['Body parts', String(Object.keys(c.rig?.parts ?? {}).length || (c.kind === 'static' ? '1 image' : 0))],
    ['Expressions', `${Math.min(variants('expression'), 8)} of 8`],
    ['Poses', String(variants('pose'))],
    ['Mouth shapes', `${mouthShapes} of 7`],
  ];
  return (
    <Card title="Assets for this character">
      <dl className="flex flex-col gap-6">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded-lg border border-line-subtle bg-card px-12 py-8 text-body">
            <dt className="text-fg">{k}</dt>
            <dd className="font-semibold text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Overview({ c, readiness }: { c: Character; readiness: Readiness }) {
  const doc = useProjectStore((s) => s.doc)!;
  const apply = useProjectStore((s) => s.apply);
  const go = useGo();
  const [name, setName] = useState(c.name);
  const [desc, setDesc] = useState(c.description ?? '');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setName(c.name), [c.name]);
  useEffect(() => setDesc(c.description ?? ''), [c.description]);
  const image = c.imageAssetId ? doc.entities.assets[c.imageAssetId] : undefined;
  const scenes = characterScenes(doc, c.id);
  const commitName = () => {
    const problem = renameCharacterAction(c.id, name);
    setError(problem);
    if (problem) setName(c.name);
  };
  const commitDesc = () => {
    if (desc.trim() !== (c.description ?? '')) apply(`Describe “${c.name}”`, setCharacterDescription(c.id, desc));
  };
  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-start gap-16">
        <Card className="min-w-[380px] flex-1">
          <div className="mb-14 flex gap-12">
            <figure className="flex flex-col gap-4">
              <figcaption className="text-label text-fg-2">{c.kind === 'cutout' ? 'Original image' : 'Image'}</figcaption>
              <span className="checker flex h-170 w-120 items-center justify-center overflow-hidden rounded-lg border border-line-subtle">
                <AssetImage assetId={c.imageAssetId} className="h-full w-full" alt={`${c.name}`} />
              </span>
            </figure>
          </div>
          <div className="grid grid-cols-[120px_1fr] items-center gap-x-12 gap-y-8 text-body">
            <label htmlFor="char-name" className="text-label text-fg-2">
              Name
            </label>
            <input
              id="char-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'char-name-error' : undefined}
              className="h-30 rounded-md border border-line bg-app px-10 text-fg outline-none focus:border-accent"
            />
            {error ? (
              <p id="char-name-error" role="alert" className="col-start-2 text-label text-error-text">
                {error}
              </p>
            ) : null}
            <span className="text-label text-fg-2">Type</span>
            <span className="flex items-center gap-8">
              <span className={c.kind === 'cutout' ? 'text-teal' : 'text-fg'}>{c.kind === 'cutout' ? 'Cut-out · parts, pivots and swap sets' : 'Static · one image'}</span>
              {c.kind === 'static' ? (
                <Button size="sm" onClick={() => convertToCutoutAction(c.id) && go({ to: 'characters', id: c.id, tab: 'rigging' })}>
                  Make cut-out
                </Button>
              ) : null}
            </span>
            <label htmlFor="char-desc" className="text-label text-fg-2">
              Description
            </label>
            <input
              id="char-desc"
              value={desc}
              maxLength={2000}
              placeholder="Who is this character?"
              onChange={(e) => setDesc(e.target.value)}
              onBlur={commitDesc}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              className="h-30 rounded-md border border-line bg-app px-10 text-fg outline-none focus:border-accent"
            />
            <span className="text-label text-fg-2">Used in</span>
            <span className="text-fg">{scenes.length > 0 ? scenes.join(', ') : 'No scene yet'}</span>
            <span className="text-label text-fg-2">Source file</span>
            <span className="text-fg">
              {image ? image.name : '—'}
              {image?.image ? <span className="text-fg-3"> · {image.image.width}×{image.image.height}</span> : null}
            </span>
          </div>
          <div className="mt-14 flex items-center gap-8 border-t border-line-subtle pt-12">
            <Button icon="duplicate" onClick={() => {
              const id = duplicateCharacterAction(c.id);
              if (id) go({ to: 'characters', id, tab: 'overview' });
            }}>
              Duplicate
            </Button>
            <Button icon="trash" onClick={() => void go.after(() => deleteCharacterAction(c.id), { to: 'characters' }, { replace: true })}>
              Delete
            </Button>
            <span className="text-label text-fg-3">Kept in this project</span>
          </div>
        </Card>
        {/* One column for readiness and counts, so the Overview fits 1440 px as in 04-characters.png. */}
        <div className="flex w-300 shrink-0 flex-col gap-16">
          <ReadyCard c={c} readiness={readiness} />
          <CountsCard c={c} />
        </div>
      </div>
      <Card title={<>Prepare this character <span className="font-normal text-fg-3">· each step stays editable</span></>}>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-10" aria-label="Readiness checklist">
          {readiness.steps.map((s) => {
            const tone = STEP_TONE[s.state];
            return (
              <li key={s.id} data-state={s.state} className={cx('rounded-lg border bg-card p-12', s.state === 'blocked' ? 'border-error-text/60' : s.state === 'warning' ? 'border-warning-text/60' : 'border-line-subtle')}>
                <p className={cx('flex items-center gap-4 text-label', tone.text)}>
                  <Icon name={tone.icon} size={12} /> {tone.tag}
                </p>
                <p className="mt-2 text-body font-semibold text-fg">{s.label}</p>
                <p className="text-label text-fg-3">{s.detail}</p>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}

export function CharacterStudio() {
  const params = useParams();
  const doc = useProjectStore((s) => s.doc);
  const go = useGo();
  const tab = (CHARACTER_TABS.find((t) => t.id === params.tab)?.id ?? null) as CharacterTab | null;
  const c = params.id && doc ? doc.entities.characters[params.id] : undefined;
  const readiness = useMemo(() => (doc && c ? characterReadiness(doc, c) : null), [doc, c]);
  // Undo brings back the character and tab a command started from; Redo the one shown when Undo ran (REQ-06 AC4; DEV-058).
  const shown = useRef({ id: params.id, tab, go });
  shown.current = { id: params.id, tab, go };
  useEffect(
    () =>
      registerSelectionScope('characters', {
        capture: () => ({ id: shown.current.id, tab: shown.current.tab }),
        restore: (snap) => {
          const { id, tab: t } = snap as { id?: string; tab: CharacterTab | null };
          if (id && (id !== shown.current.id || t !== shown.current.tab)) shown.current.go({ to: 'characters', id, tab: t ?? 'overview' }, { replace: true });
        },
      }),
    [],
  );

  if (!doc)
    return (
      <>
        {/* The sidebar's name for the screen until a project is open, as the Asset Library does. */}
        <AppHeader title="Character Library" />
        <WorkflowBar step={3} />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="characters" title="No project is open" action={<Button variant="primary" onClick={() => go({ to: 'home' })}>Go to Home</Button>}>
            Create or open a project on Home to prepare its characters.
          </EmptyState>
        </div>
      </>
    );

  const cast = castOrder(doc);
  // /characters and unknown IDs open the first character; unknown tabs open Overview (SCR-04 entry points).
  if (!c || c.kind === 'voiceOnly') {
    if (cast[0]) return <Navigate to={href({ to: 'characters', id: cast[0].id, tab: tab ?? 'overview' })} replace />;
  } else if (!tab) return <Navigate to={href({ to: 'characters', id: c.id, tab: 'overview' })} replace />;

  return (
    <>
      <AppHeader
        title="Character Studio"
        leading={<ProjectChip />}
        actions={
          <Button icon="chevronLeft" onClick={() => go({ to: 'editor' })}>
            Back to editor
          </Button>
        }
      />
      <WorkflowBar step={3} />
      <div className="flex min-h-0 flex-1">
        <CastList doc={doc} current={c?.id ?? null} tab={tab ?? 'overview'} />
        {!c || !readiness || !tab ? (
          <div className="flex flex-1 items-center justify-center p-24">
            <EmptyState icon="characters" title="No characters yet">
              Choose “New” and pick an image from the Library, or import one. A transparent PNG works best.
            </EmptyState>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-50 shrink-0 items-center gap-12 border-b border-line-subtle px-16">
              <h1 className="min-w-0 truncate text-h1 font-semibold" title={c.name}>{c.name}</h1>
              <TypeBadge kind={c.kind} />
              <ReadyBadge readiness={readiness} framed />
              <div className="w-12" />
              <TabBar id={c.id} tab={tab} />
            </div>
            <div id="character-panel" role="tabpanel" aria-labelledby={`character-tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto p-16">
              {tab === 'overview' ? <Overview key={c.id} c={c} readiness={readiness} /> : null}
              {tab === 'parts' ? <BodyPartsTab key={c.id} c={c} /> : null}
              {tab === 'rigging' ? <RiggingTab key={c.id} c={c} /> : null}
              {tab === 'expressions' ? <ExpressionsTab key={c.id} c={c} /> : null}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
