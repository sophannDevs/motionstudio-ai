// "Save as a template" (PROJ-07, DEV-231; P16_TEMPLATES_UI_PROPOSAL §2): one scene, or the whole project, as it is on
// screen. It says what is copied and what is not before anything is written. The project itself never changes.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TOO_LARGE_TO_SAVE, cutForTemplate, draftProblem, templateContent, templateSounds, templateTexts, type TemplateText, type TextUse } from '../../../shared/commands';
import { sceneStarts } from '../../../shared/evaluator';
import { TEMPLATE_CATEGORIES, TEMPLATE_CATEGORY_LABELS, type Asset, type ProjectDocument, type TemplateCategory } from '../../../shared/schema';
import { lineLanguage } from '../../../shared/text/khmer';
import { confirmLeave, useGo, useLeaveGuard } from '../../nav';
import { useProjectStore } from '../../state/projectStore';
import { useSettingsStore } from '../../state/settingsStore';
import { loadTemplates, saveTemplate } from '../../state/templates';
import { toast } from '../../state/toastStore';
import { Button, Dialog, Icon, Select } from '../../ui';
import { cx } from '../../ui/cx';
import { currentScene, newId } from '../editor/editorActions';
import { useEditorStore } from '../editor/editorStore';
import { formatBytes } from '../settings/StorageSection';
import { ChooseLibraryFolder } from './ChooseLibraryFolder';
import { templatePicture } from './templatePicture';

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** Longer lists start short [A]. */
const FIRST_TEXTS = 50;
const FIRST_NAMES = 3;

const USES: { value: TextUse; label: string }[] = [
  { value: 'fillIn', label: 'Fill in' },
  { value: 'keep', label: 'Keep' },
  { value: 'leaveOut', label: 'Leave out' },
];
const field = 'h-30 w-full min-w-0 rounded-md border border-line bg-app px-10 text-body text-fg outline-none focus:border-accent';
const heading = 'text-label font-semibold text-fg-2';

/** An answer stays with the words it was given for, also when another scene is chosen. */
const keyOf = (t: TemplateText) => `${t.caption} ${t.value}`;

/** The scene at the playhead. The playhead belongs to the project the editor showed last. */
function firstScene(doc: ProjectDocument, projectId: string | null): string {
  return (useEditorStore.getState().projectId === projectId ? currentScene(doc)?.id : undefined) ?? doc.order.scenes[0]!;
}

function Images({ images }: { images: Asset[] }) {
  const [all, setAll] = useState(false);
  if (images.length === 0) return <p>No images</p>;
  const rest = images.length - FIRST_NAMES;
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start justify-between gap-12">
        <span className="[overflow-wrap:anywhere]">
          {plural(images.length, 'image')} · {formatBytes(images.reduce((n, a) => n + a.sizeBytes, 0))}
          {all ? null : <span className="text-fg-3"> · {images.slice(0, FIRST_NAMES).map((a) => a.name).join(', ')}{rest > 0 ? `, and ${rest} more` : ''}</span>}
        </span>
        {rest > 0 ? (
          <Button size="sm" variant="ghost" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : 'Show all'}
          </Button>
        ) : null}
      </p>
      {all ? (
        <ul aria-label="Images that are copied" className="flex flex-col gap-2 text-label text-fg-3">
          {images.map((a) => (
            <li key={a.id} className="[overflow-wrap:anywhere]">
              {a.name} · {formatBytes(a.sizeBytes)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function SaveTemplateDialog({ onClose }: { onClose: () => void }) {
  const go = useGo();
  const id = useId();
  const form = useRef<HTMLDivElement>(null);
  const hasFolder = useSettingsStore((s) => Boolean(s.snapshot?.settings.storage.libraryFolder));
  const availability = useProjectStore((s) => s.availability);
  // The project as it was when the dialog opened; nothing can be edited behind it.
  const [{ doc, projectId, session }] = useState(() => {
    const s = useProjectStore.getState();
    return { doc: s.doc!, projectId: s.projectId!, session: s.session! };
  });
  const scenes = useMemo(() => sceneStarts(doc), [doc]);
  const [kind, setKind] = useState<'scene' | 'project'>('scene');
  const [sceneId, setSceneId] = useState(() => firstScene(doc, projectId));
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('stories');
  const [description, setDescription] = useState('');
  const [note, setNote] = useState('');
  const [uses, setUses] = useState<Readonly<Record<string, TextUse>>>({});
  const [labels, setLabels] = useState<Readonly<Record<string, string>>>({});
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [allTexts, setAllTexts] = useState(false);
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState<{ field: string; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const outcome = useMemo(() => cutForTemplate(doc, kind === 'project' ? { kind } : { kind, sceneId }, () => newId('key')), [doc, kind, sceneId]);
  const cut = outcome.ok ? outcome.cut : null;
  const found = useMemo(() => (cut ? templateTexts(cut.doc) : []), [cut]);
  const sounds = useMemo(() => (cut ? templateSounds(cut.doc) : []), [cut]);
  const texts = useMemo(() => found.map((t) => ({ ...t, use: uses[keyOf(t)] ?? t.use })), [found, uses]);
  // The labels have no part in what is copied, so typing one checks nothing again.
  const chosen = useMemo(() => cut && templateContent(cut, texts, ticked), [cut, texts, ticked]);
  const problem = useMemo(() => cut && chosen && draftProblem({ kind: cut.kind, name: 'Template', category: 'stories', ...chosen }), [cut, chosen]);
  const images = chosen ? Object.values(chosen.content.entities.assets).filter((a) => a.kind === 'image') : [];
  const isMissing = (a: Asset) => a.placeholder === true || availability[a.id] === 'missing';
  const missing = images.filter(isMissing);
  const labelOf = (t: TemplateText) => labels[keyOf(t)] ?? t.label;

  const what = kind === 'scene' ? 'scene' : 'project';
  const reason = !outcome.ok
    ? outcome.reason === 'empty'
      ? `This ${what} is empty.`
      : TOO_LARGE_TO_SAVE
    : missing.length > 0
      ? `${plural(missing.length, 'image')} ${missing.length === 1 ? 'is missing. Relink it' : 'are missing. Relink them'} first.`
      : chosen!.content.order.visualRoot.length <= 1
        ? 'Nothing is left to show. Keep at least one text.'
        : problem;
  const left = cut ? [[cut.left.recordings, 'voice recording'], [cut.left.lines, 'script line'], [cut.left.hiddenLayers, 'hidden layer']] as const : [];
  const notCopied = left.flatMap(([n, one]) => (n > 0 ? [plural(n, one)] : [])).join(', ');

  const changed = [name, description, note].some((s) => s.trim() !== '') || ticked.size > 0 || Object.keys(uses).length > 0 || Object.keys(labels).length > 0;
  useLeaveGuard(open && changed, { title: 'Leave Save as a template?', body: 'The template has not been saved. If you leave, what you typed is lost.' });
  // First the dialog closes and gives the focus back, then it goes away.
  useEffect(() => {
    if (!open) onClose();
  }, [open, onClose]);
  useEffect(() => {
    if (invalid) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [invalid]);

  const askToClose = async () => {
    if (!busy && (!changed || (await confirmLeave()))) setOpen(false);
  };
  const save = async () => {
    const unnamed = texts.find((t) => t.use === 'fillIn' && labelOf(t).trim() === '');
    const wrong = name.trim() === '' ? { field: 'name', message: 'Enter a name.' } : unnamed ? { field: keyOf(unnamed), message: 'Enter a label, so you know which words to type.' } : null;
    setInvalid(wrong);
    if (wrong || !cut || busy) return;
    setBusy(true);
    setError(null);
    const made = templateContent(cut, texts.map((t) => ({ ...t, label: labelOf(t) })), ticked);
    const thumb = await templatePicture.draw(made.content, session);
    const r = await saveTemplate({
      projectId,
      draft: { kind: cut.kind, name: name.trim(), category, ...(description.trim() ? { description: description.trim() } : {}), ...(note.trim() ? { note: note.trim() } : {}), ...made },
      ...(thumb ? { thumb } : {}),
    });
    setBusy(false);
    if (!r.ok) return setError(r.error.message);
    const { ref } = r.value;
    toast({ tone: 'success', title: 'Saved to your templates', action: { label: 'Show', run: () => go({ to: 'library', tab: 'templates', template: ref }) } });
    setOpen(false);
  };

  const invalidProps = (key: string) => (invalid?.field === key ? { 'aria-invalid': true, 'aria-describedby': `${id}-invalid` } : {});
  const invalidText = (key: string) =>
    invalid?.field === key ? (
      <span id={`${id}-invalid`} role="alert" className="text-label text-error-text">
        {invalid.message}
      </span>
    ) : null;

  return (
    <Dialog
      open={open}
      title="Save as a template"
      width={680}
      onRequestClose={() => void askToClose()}
      footer={
        <>
          <Button onClick={() => !busy && setOpen(false)}>Cancel</Button>
          {hasFolder ? (
            <Button variant="primary" busy={busy} disabledReason={reason ?? undefined} onClick={() => void save()}>
              Save template
            </Button>
          ) : null}
        </>
      }
    >
      {!hasFolder ? (
        <div className="flex flex-col items-center gap-12 py-16 text-center text-body text-fg-2">
          <p>Choose a folder for your templates. It can be any folder on this computer.</p>
          {/* The Templates tab may be behind this window, still asking for a folder. */}
          <ChooseLibraryFolder primary onChosen={() => void loadTemplates()} />
        </div>
      ) : (
        <div ref={form} className="flex flex-col gap-16 text-body text-fg-2">
          <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-x-12 gap-y-10">
            <span id={`${id}-save`}>Save</span>
            <div role="radiogroup" aria-labelledby={`${id}-save`} className="flex items-center gap-12">
              <label className="flex items-center gap-6">
                <input type="radio" name={`${id}-kind`} checked={kind === 'scene'} onChange={() => setKind('scene')} />
                Scene
              </label>
              <Select
                aria-label="Scene to save"
                className="max-w-260"
                value={sceneId}
                options={scenes.map((s, i) => ({ value: s.id, label: `Scene ${i + 1} · ${s.title}` }))}
                onChange={(v) => {
                  setSceneId(v);
                  setKind('scene');
                }}
              />
              <label className="flex items-center gap-6">
                <input type="radio" name={`${id}-kind`} checked={kind === 'project'} onChange={() => setKind('project')} />
                Whole project
              </label>
            </div>
            <label htmlFor={`${id}-name`}>Name</label>
            <span className="flex flex-col gap-4">
              <input id={`${id}-name`} data-autofocus autoFocus lang={lineLanguage(name, 'en')} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={field} {...invalidProps('name')} />
              {invalidText('name')}
            </span>
            <label htmlFor={`${id}-category`}>Category</label>
            <Select id={`${id}-category`} className="justify-self-start" value={category} options={TEMPLATE_CATEGORIES.map((c) => ({ value: c, label: TEMPLATE_CATEGORY_LABELS[c] }))} onChange={setCategory} />
            <label htmlFor={`${id}-description`}>Description</label>
            <input id={`${id}-description`} lang={lineLanguage(description, 'en')} value={description} maxLength={2000} placeholder="Optional" onChange={(e) => setDescription(e.target.value)} className={field} />
          </div>

          {cut && texts.length > 0 ? (
            <section aria-labelledby={`${id}-texts`} className="flex flex-col gap-8">
              <h3 id={`${id}-texts`} className={heading}>
                Texts
              </h3>
              <ul className="flex flex-col gap-8">
                {(allTexts ? texts : texts.slice(0, FIRST_TEXTS)).map((t) => {
                  const key = keyOf(t);
                  const shown = t.value.replace(/\s+/g, ' ').trim();
                  return (
                    <li key={key} className="grid grid-cols-[minmax(0,1fr)_108px_190px] items-start gap-10">
                      <span className="flex min-w-0 flex-col pt-4">
                        <span lang={lineLanguage(t.value, 'en')} className="truncate text-fg" title={t.value}>
                          {t.caption ? 'Caption: ' : ''}“{shown}”
                        </span>
                        {t.layerIds.length > 1 ? <span className="text-label text-fg-3">in {t.layerIds.length} places</span> : null}
                      </span>
                      <Select aria-label={`What to do with “${shown}”`} value={t.use} options={USES} onChange={(use) => setUses((all) => ({ ...all, [key]: use }))} />
                      {t.use === 'fillIn' ? (
                        <span className="flex flex-col gap-4">
                          <label className="flex items-center gap-6 text-label">
                            Label
                            <input lang={lineLanguage(labelOf(t), 'en')} value={labelOf(t)} maxLength={60} onChange={(e) => setLabels((all) => ({ ...all, [key]: e.target.value }))} className={field} {...invalidProps(key)} />
                          </label>
                          {invalidText(key)}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {!allTexts && texts.length > FIRST_TEXTS ? (
                <Button size="sm" variant="ghost" className="self-start" onClick={() => setAllTexts(true)}>
                  Show all {texts.length} texts
                </Button>
              ) : null}
            </section>
          ) : null}

          {cut ? (
            <section aria-labelledby={`${id}-copied`} className="flex flex-col gap-8">
              <h3 id={`${id}-copied`} className={heading}>
                Copied into the template
              </h3>
              <Images images={images} />
              {sounds.map((a) => {
                const clip = Object.values(cut.doc.entities.audioClips).find((c) => c.source.assetId === a.id)!;
                const gone = isMissing(a);
                return (
                  <label key={a.id} className={cx('flex items-start gap-8', gone && 'text-fg-3')}>
                    <input
                      type="checkbox"
                      className="mt-3"
                      checked={ticked.has(a.id)}
                      disabled={gone}
                      onChange={(e) => {
                        const next = new Set(ticked);
                        if (e.target.checked) next.add(a.id);
                        else next.delete(a.id);
                        setTicked(next);
                      }}
                    />
                    <span className="[overflow-wrap:anywhere]">
                      {a.name} ({cut.doc.entities.audioTracks[clip.audioTrackId]?.kind === 'music' ? 'music' : 'sound effect'}) · {gone ? 'file missing' : formatBytes(a.sizeBytes)}
                    </span>
                  </label>
                );
              })}
              {notCopied ? <p>Not copied: {notCopied}</p> : null}
              {cut.silentMouths ? (
                <p className="flex items-start gap-6">
                  <Icon name="info" className="mt-2 shrink-0" />
                  <span>Mouths keep moving, but in silence, because voices are not copied.</span>
                </p>
              ) : null}
              {cut.edgeMoves > 0 ? (
                <p className="flex items-start gap-6">
                  <Icon name="info" className="mt-2 shrink-0" />
                  <span>
                    {cut.edgeMoves === 1 ? '1 movement runs past this scene. It is' : `${cut.edgeMoves} movements run past this scene. They are`} kept exactly, with a key on every frame near the edge.
                  </span>
                </p>
              ) : null}
            </section>
          ) : null}

          <label className="flex flex-col gap-6">
            Source and rights
            <textarea lang={lineLanguage(note, 'en')} value={note} maxLength={2000} rows={2} placeholder="Who made the artwork, and who may use it?" onChange={(e) => setNote(e.target.value)} className={cx(field, 'h-auto resize-y py-8')} />
            {images.length > 0 ? <span className="text-label text-fg-3">Photos can hold hidden details, such as where they were taken.</span> : null}
          </label>

          {reason ? (
            <div role="status" className="flex items-start gap-6 text-warning-text">
              <Icon name="warning" className="mt-2 shrink-0" />
              <span className="[overflow-wrap:anywhere]">
                {reason}
                {missing.length > 0 ? <span className="block text-label">{missing.map((a) => a.name).join(', ')}</span> : null}
              </span>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-error-text">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Dialog>
  );
}
