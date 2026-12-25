// SCR-03 Library, Assets tab (M1: images; M4: audio, ASSET-02). Design: 03-library.png. Import by browsing, or a whole
// folder (ASSET-05, DEV-240; copy by default, DD-06; link as an option), with a count and Stop; thumbnails through
// ms-media:, waveforms and preview playback for audio, a list of refused files, missing badges with Relink (PROJ-05), and rename, replace and delete with
// Undo (ASSET-03). Ticks choose several items (DEV-241). The Motion tab lists the motion presets (ANIM-04, DEV-082). The Templates tab (DEV-231) is the only
// one that works with no project open. Video, fonts and effects come later; their categories say so.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { WorkflowBar } from '../../shell/WorkflowBar';
import { LIBRARY_TABS, useGo, type LibraryTab } from '../../nav';
import { useSearchParams } from 'react-router';
import { Button, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { AppHeader } from '../../shell/AppHeader';
import { ProjectChip } from '../../shell/ProjectChip';
import { assetUses, commands, useProjectStore } from '../../state/projectStore';
import { relinkAsset, replaceAsset, commandToast } from '../../state/projectActions';
import { importFolder, importImages, useImportStore } from '../../state/importFiles';
import { IMPORT_START, ImportProgress } from '../../shell/ImportStatus';
import { toast } from '../../state/toastStore';
import { registerSelectionScope } from '../../state/selectionScopes';
import { useTemplatesStore } from '../../state/templates';
import { addAssetToScene } from '../editor/editorActions';
import { addAudioToTimeline } from '../editor/audioActions';
import { formatSeconds } from '../editor/AssetPanel';
import { audioEngine } from '../../audio/engine';
import { PreviewButton } from '../../audio/PreviewButton';
import { useAudioEngine, Waveform } from '../../audio/Waveform';
import { TIMEBASE, type Asset } from '../../../shared/schema';
import { MOTION_PRESETS, pictureRoles, type PictureRole } from '../../../shared/commands';
import { chordFromKey } from '../../../shared/shortcuts';
import { IS_MAC } from '../../shortcuts/platform';
import { ClearBackgroundsDialog } from './ClearBackgroundsDialog';
import { MotionLibrary } from './MotionLibrary';
import { SortDialog } from './SortDialog';
import { TemplateLibrary } from './TemplateLibrary';
import { moveInList } from './moveInList';
import { SelectionBar, TickBox, notPictures, useTicks } from './ticks';

const SEARCH: Record<LibraryTab, string> = { assets: 'Search Asset Library', motion: 'Search Motion Library', templates: 'Search Templates' };
type Category = 'image' | 'audio';
const CATEGORY: Record<Category, { label: string; all: string; formats: string; icon: 'assets' | 'audio' }> = {
  image: { label: 'Images', all: 'All images', formats: 'PNG, JPEG or WebP', icon: 'assets' },
  audio: { label: 'Audio', all: 'All audio', formats: 'WAV, MP3, Ogg Vorbis or FLAC', icon: 'audio' },
};
/** Pictures by how the project uses them (ASSET-06, DEV-241): the app does not guess what a picture shows. */
type Filter = 'all' | PictureRole | 'unused';
const FILTER: Record<Exclude<Filter, 'all'>, { label: string; none: string }> = {
  background: { label: 'Backgrounds', none: 'No image is used as a background yet.' },
  character: { label: 'Characters', none: 'No image is part of a character yet.' },
  object: { label: 'Objects', none: 'No image is used as an object yet.' },
  unused: { label: 'Not used', none: 'Every image is used.' },
};
const FILTERS = ['all', 'background', 'character', 'object', 'unused'] as const;

const LATER: { label: string; reason: string }[] = [
  { label: 'Video', reason: 'Not part of the MVP.' },
  { label: 'Fonts', reason: 'Not part of the MVP.' },
];

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
const EXT: Record<string, string> = { 'image/jpeg': 'JPG', 'audio/mpeg': 'MP3', 'audio/ogg': 'OGG' };
const ext = (a: Asset) => EXT[a.mime] ?? a.mime.split('/')[1]?.toUpperCase() ?? '';
const seconds = (a: Asset) => (a.audio?.duration ?? 0) / TIMEBASE;
const audioFacts = (a: Asset) => (a.audio ? `${formatSeconds(seconds(a))} · ${(a.audio.sampleRate / 1000).toFixed(1)} kHz · ${a.audio.channels === 1 ? 'mono' : a.audio.channels === 2 ? 'stereo' : `${a.audio.channels} channels`}` : '');

function Thumb({ asset, session, missing }: { asset: Asset; session: string; missing: boolean }) {
  const [broken, setBroken] = useState(false);
  useAudioEngine();
  if (asset.kind === 'audio' && !missing && !asset.placeholder)
    return (
      <span className="relative flex h-full w-full items-center justify-center text-[var(--ms-track-music)]">
        {audioEngine.buffer(asset.id) ? <Waveform assetId={asset.id} className="absolute inset-x-8 inset-y-12 h-[calc(100%-24px)] w-[calc(100%-16px)]" /> : <Icon name="audio" size={28} />}
      </span>
    );
  if (missing || broken || asset.placeholder)
    return (
      <span className="flex h-full w-full items-center justify-center text-warning-text">
        <Icon name="warning" size={22} label={missing ? 'File missing' : 'No preview'} />
      </span>
    );
  return (
    <img
      src={`ms-media://${session}/asset/${encodeURIComponent(asset.id)}`}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      className="h-full w-full object-contain"
    />
  );
}

function Inspector({ asset, session }: { asset: Asset; session: string }) {
  const availability = useProjectStore((s) => s.availability[asset.id] ?? 'ok');
  const doc = useProjectStore((s) => s.doc);
  const apply = useProjectStore((s) => s.apply);
  const go = useGo();
  const [name, setName] = useState(asset.name);
  const [error, setError] = useState<string | null>(null);
  // Undo and redo change the name from outside this field.
  useEffect(() => setName(asset.name), [asset.name]);
  const commitName = () => {
    const n = name.trim();
    if (n === '') {
      setError('The name cannot be empty.');
      setName(asset.name);
      toast({ tone: 'warning', title: 'Rename refused', detail: 'An asset name cannot be empty.' });
      return;
    }
    setError(null);
    if (n !== asset.name) apply(`Rename ${asset.name}`, commands.renameAsset(asset.id, n.slice(0, 255)));
  };
  const remove = () => {
    const uses = doc ? assetUses(doc, asset.id) : [];
    if (uses.length > 0) {
      toast({ tone: 'warning', title: 'This asset is in use', detail: `Remove it from ${uses.join(', ')} first.` });
      return;
    }
    if (!apply(`Delete ${asset.name}`, commands.deleteAsset(asset.id))) return;
    commandToast({ tone: 'info', title: `Deleted “${asset.name}”`, detail: 'Its file is removed when the project closes.' });
    document.querySelector<HTMLElement>('ul[data-assets] button')?.focus();
  };
  const missing = availability === 'missing';
  const audio = asset.kind === 'audio';
  const sampleRate = doc?.settings.sampleRate ?? 48000;
  // Decode the selected audio for its waveform (ASSET-02).
  useEffect(() => {
    if (audio && !missing) void audioEngine.load(asset.id, sampleRate);
  }, [audio, missing, asset.id, sampleRate]);
  return (
    <aside aria-label="Asset details" className="flex w-330 shrink-0 flex-col gap-12 overflow-y-auto border-l border-line-subtle bg-panel p-16">
      <div className="h-180 overflow-hidden rounded-lg border border-line-subtle bg-app">
        <Thumb asset={asset} session={session} missing={missing} />
      </div>
      {audio && !missing ? (
        <div className="flex items-center gap-8">
          <PreviewButton assetId={asset.id} name={asset.name} sampleRate={sampleRate} />
          <span className="text-label text-fg-2">Preview · {formatSeconds(seconds(asset))}</span>
        </div>
      ) : null}
      <label className="flex flex-col gap-4 text-label text-fg-2">
        Name
        <input
          key={asset.id}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-invalid={error ? true : undefined}
          className="h-30 rounded-md border border-line bg-app px-10 text-body text-fg outline-none focus:border-accent"
        />
      </label>
      {error ? <p role="alert" className="text-label text-error-text">{error}</p> : null}
      <dl className="grid grid-cols-[96px_1fr] gap-y-6 text-label">
        <dt className="text-fg-3">Type</dt>
        <dd className="text-fg">
          {ext(asset)} {audio ? 'audio' : 'image'}
        </dd>
        {audio ? (
          <>
            <dt className="text-fg-3">Length</dt>
            <dd className="text-fg">{audioFacts(asset)}</dd>
            <dt className="text-fg-3">Size</dt>
            <dd className="text-fg">{bytes(asset.sizeBytes)}</dd>
          </>
        ) : (
          <>
            <dt className="text-fg-3">Size</dt>
            <dd className="text-fg">
              {asset.image ? `${asset.image.width}×${asset.image.height}` : '—'} · {bytes(asset.sizeBytes)}
            </dd>
            <dt className="text-fg-3">Transparency</dt>
            <dd className="text-fg">{asset.image?.hasAlpha ? 'Yes' : 'No'}</dd>
          </>
        )}
        <dt className="text-fg-3">Stored</dt>
        <dd className="text-fg">{asset.storage === 'copied' ? 'Copied into the project' : 'Linked'}</dd>
        {asset.storage === 'linked' ? (
          <>
            <dt className="text-fg-3">Linked file</dt>
            <dd className="break-all text-fg">{asset.path}</dd>
          </>
        ) : null}
        <dt className="text-fg-3">Status</dt>
        <dd className={missing ? 'text-warning-text' : 'text-success-text'}>{missing ? 'Missing' : availability === 'changed' ? 'Changed on disk' : 'Available'}</dd>
      </dl>
      <div className="flex flex-wrap gap-8">
        {!missing && audio ? (
          <>
            <Button icon="voice" variant="primary" onClick={() => addAudioToTimeline(asset.id, 'voiceover') && go({ to: 'editor' })}>
              Add as voiceover
            </Button>
            <Button icon="music" onClick={() => addAudioToTimeline(asset.id, 'music') && go({ to: 'editor' })}>
              Add as music
            </Button>
            <Button icon="sfx" onClick={() => addAudioToTimeline(asset.id, 'sfx') && go({ to: 'editor' })}>
              Add as sound effect
            </Button>
          </>
        ) : null}
        {!missing && !audio ? (
          <>
            <Button icon="plus" variant="primary" onClick={() => addAssetToScene(asset.id, 'object') && go({ to: 'editor' })}>
              Add to scene
            </Button>
            <Button icon="background" onClick={() => addAssetToScene(asset.id, 'background') && go({ to: 'editor' })}>
              Add as background
            </Button>
          </>
        ) : null}
        {missing ? (
          <Button icon="relink" variant="primary" onClick={() => void relinkAsset(asset.id)}>
            Relink…
          </Button>
        ) : null}
        <Button icon="relink" onClick={() => void replaceAsset(asset.id)}>
          Replace…
        </Button>
        <Button icon="trash" onClick={remove}>
          Delete
        </Button>
      </div>
    </aside>
  );
}

export function LibraryScreen() {
  const doc = useProjectStore((s) => s.doc);
  const session = useProjectStore((s) => s.session);
  const availability = useProjectStore((s) => s.availability);
  const [selected, setSelected] = useState<string | null>(null);
  // Undo brings back the asset a command started from; Redo the one shown when Undo ran (REQ-06 AC4; DEV-058).
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  useEffect(
    () =>
      registerSelectionScope('library', {
        capture: () => selectedRef.current,
        restore: (snap) => setSelected(snap as string | null),
      }),
    [],
  );
  const [link, setLink] = useState(false);
  const [picking, setPicking] = useState(false);
  // Also true while an import that started on another screen runs.
  const busy = useImportStore((s) => s.progress !== null) || picking;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('image');
  const [filter, setFilter] = useState<Filter>('all');
  const go = useGo();
  const [params, setParams] = useSearchParams();
  const tab: LibraryTab = LIBRARY_TABS.find((t) => t === params.get('tab')) ?? 'assets';
  const openTab = (t: LibraryTab) => {
    setQuery('');
    setParams(t === 'assets' ? {} : { tab: t }, { replace: true });
  };
  const templates = useTemplatesStore((s) => (s.list?.folder === 'ok' ? s.list.items.length : null));
  const all = useMemo(() => Object.values(doc?.entities.assets ?? {}).sort((a, b) => b.importedAt.localeCompare(a.importedAt) || a.name.localeCompare(b.name)), [doc]);
  const assets = useMemo(() => all.filter((a) => a.kind === category), [all, category]);
  const roles = useMemo(() => (doc ? pictureRoles(doc) : new Map<string, ReadonlySet<PictureRole>>()), [doc]);
  const inFilter = (a: Asset, f: Filter) => (f === 'all' ? true : f === 'unused' ? !roles.has(a.id) : (roles.get(a.id)?.has(f) ?? false));
  useEffect(() => {
    if (session) audioEngine.useSession(session);
  }, [session]);
  // A deep link to an item (REQ-05; `/library?asset=<id>`) selects it in its category.
  const linked = params.get('asset');
  useEffect(() => {
    const a = linked ? doc?.entities.assets[linked] : undefined;
    if (!a || (a.kind !== 'image' && a.kind !== 'audio')) return;
    setCategory(a.kind);
    setFilter('all');
    setSelected(a.id);
  }, [linked, doc]);
  useEffect(() => () => audioEngine.stopPreview(), []);
  const cat = CATEGORY[category];
  const noun = category === 'image' ? 'images' : 'audio files';
  const heading = filter === 'all' ? cat.label : FILTER[filter].label;

  const q = query.trim().toLowerCase();
  const listed = assets.filter((a) => inFilter(a, filter));
  const shown = q ? listed.filter((a) => a.name.toLowerCase().includes(q)) : listed;
  const current = shown.find((a) => a.id === selected) ?? null;
  const missingCount = assets.filter((a) => availability[a.id] === 'missing').length;

  // Ticks (DEV-241). The grid is one Tab stop: the card reached last, then the open one, then the first.
  const ticks = useTicks(shown);
  const [reached, setReached] = useState<string | null>(null);
  /** The pictures the Sort into a character window works on, while it is open (DEV-241). */
  const [sorting, setSorting] = useState<string[] | null>(null);
  /** The pictures the Clear plain backgrounds window works on, while it is open (DEV-242). */
  const [clearing, setClearing] = useState<string[] | null>(null);
  const tabStop = (shown.find((a) => a.id === reached) ?? current ?? shown[0])?.id;
  const bar = useRef<HTMLDivElement>(null);
  const clearTicks = () => {
    const leaving = bar.current?.contains(document.activeElement);
    ticks.clear();
    if (leaving) document.querySelector<HTMLElement>('ul[data-assets] button[tabindex="0"]')?.focus();
  };
  const onKeys = (e: KeyboardEvent<HTMLElement>) => {
    const chord = chordFromKey(e.nativeEvent, IS_MAC);
    if (chord?.code === 'KeyA' && chord.mod && !chord.alt && !chord.shift) {
      e.preventDefault();
      ticks.all();
    } else if (e.key === 'Escape' && ticks.ticked.length > 0) {
      e.preventDefault();
      clearTicks();
    }
  };

  const doImport = async (from: typeof importImages) => {
    setPicking(true);
    const before = new Set(all.map((a) => a.id));
    const got = await from(link ? 'link' : 'copy');
    setPicking(false);
    // The new pictures are ready to be worked on together; one the project already had is not new.
    const fresh = got.filter((a) => a.kind === 'image' && !before.has(a.id));
    if (fresh.length === 0) return;
    // A new picture is not used yet, so only these two lists show it.
    setFilter((f) => (f === 'unused' ? f : 'all'));
    ticks.only(fresh);
  };

  return (
    <>
      {/* Without a project the title is the sidebar item's name. */}
      <AppHeader title={session ? 'Library' : tab === 'templates' ? 'Templates' : 'Asset Library'} leading={<ProjectChip />} />
      <WorkflowBar step={2} />
      <div className="flex h-44 shrink-0 items-center gap-16 border-b border-line-subtle px-24">
        <div
          role="tablist"
          aria-label="Library"
          className="flex h-full items-stretch gap-16"
          onKeyDown={(e) => {
            // ←, →, Home and End move between the tabs; selection follows focus (DESIGN_SYSTEM §4, as ui/Tabs).
            const at = LIBRARY_TABS.indexOf(tab);
            const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: LIBRARY_TABS.length - 1 }[e.key];
            if (next === undefined) return;
            e.preventDefault();
            const id = LIBRARY_TABS[(next + LIBRARY_TABS.length) % LIBRARY_TABS.length]!;
            openTab(id);
            document.getElementById(`library-tab-${id}`)?.focus();
          }}
        >
          {(
            [
              ['assets', 'Asset Library', doc ? all.length : null],
              ['motion', 'Motion Library', MOTION_PRESETS.length],
              [null, 'Effects & Transitions', null],
              // Counted when the tab opens: that reads the library folder.
              ['templates', 'Templates', templates],
            ] as const
          ).map(([id, label, count]) =>
            id === null ? (
              <span key={label} role="tab" aria-selected="false" aria-disabled="true" title="Not available yet" className="flex items-center border-b-2 border-transparent text-body text-fg-3">
                {label}
              </span>
            ) : (
              <button
                key={id}
                type="button"
                role="tab"
                id={`library-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="library-panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => openTab(id)}
                className={cx('flex items-center border-b-2 text-body', tab === id ? 'border-accent font-semibold text-fg' : 'border-transparent text-fg-2 hover:text-fg')}
              >
                {label} {count === null ? null : <span className="ml-6 rounded-full bg-raised px-6 text-label text-fg-2">{count}</span>}
              </button>
            ),
          )}
        </div>
        <div className="flex-1" />
        {session || tab === 'templates' ? (
          <label className="flex h-30 w-260 items-center gap-8 rounded-md border border-line bg-panel px-10 text-fg-muted">
            <Icon name="search" />
            <input
              type="search"
              aria-label={SEARCH[tab]}
              placeholder={SEARCH[tab]}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-body text-fg outline-none placeholder:text-fg-muted"
            />
          </label>
        ) : null}
      </div>
      <div role="tabpanel" id="library-panel" aria-labelledby={`library-tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
        {tab === 'templates' ? (
          <TemplateLibrary query={query} onClearSearch={() => setQuery('')} linked={params.get('template')} />
        ) : !session ? (
          <div className="flex flex-1 items-center justify-center p-24">
            <EmptyState icon="assets" title="No project is open" action={<Button variant="primary" onClick={() => go({ to: 'home' })}>Go to Home</Button>}>
              Create or open a project on Home to import and manage its assets.
            </EmptyState>
          </div>
        ) : tab === 'motion' ? (
          <MotionLibrary query={query} />
        ) : (
          <div className="flex min-h-0 flex-1">
            <nav aria-label="Asset categories" className="flex w-212 shrink-0 flex-col gap-2 border-r border-line-subtle bg-panel p-10">
              {/* One Tab stop; the arrow keys choose, as in the template categories. */}
              <div onKeyDown={(e) => moveInList(e)} className="flex flex-col gap-2">
                {(Object.keys(CATEGORY) as Category[]).map((c) => (
                  <div key={c} role="group" aria-label={CATEGORY[c].label} className="flex flex-col gap-2">
                    <span aria-hidden="true" className="px-10 pt-6 text-label font-semibold text-fg-3">
                      {CATEGORY[c].label}
                    </span>
                    {(c === 'image' ? FILTERS : (['all'] as const)).map((f) => {
                      const on = category === c && filter === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          aria-current={on ? 'page' : undefined}
                          tabIndex={on ? 0 : -1}
                          onClick={() => {
                            setCategory(c);
                            setFilter(f);
                            setSelected(null);
                          }}
                          className={cx('flex h-32 items-center justify-between rounded-lg px-10 text-left text-body', on ? 'bg-raised font-semibold text-fg' : 'text-fg-2 hover:bg-raised')}
                        >
                          {f === 'all' ? CATEGORY[c].all : FILTER[f].label} <span className="text-label text-fg-2">{all.filter((a) => a.kind === c && inFilter(a, f)).length}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              {LATER.map((c) => (
                <span key={c.label} className="flex flex-col rounded-lg px-10 py-6 text-body text-fg-3" aria-disabled="true">
                  {c.label}
                  <span className="text-label text-fg-muted">{c.reason}</span>
                </span>
              ))}
            </nav>
            {/* Focusable by a click on its empty space, so that the keys work there too. */}
            <div tabIndex={-1} onKeyDown={onKeys} className="flex min-w-0 flex-1 flex-col gap-12 overflow-y-auto p-18 outline-none">
              <div className="flex flex-wrap items-center gap-12 rounded-lg border border-dashed border-line px-16 py-12">
                <Icon name="upload" className="shrink-0 text-accent-text" />
                <p className="min-w-260 flex-1 text-body text-fg-2">
                  <span className="font-semibold text-fg">Import images or audio</span> · PNG, JPEG, WebP, WAV, MP3, Ogg Vorbis or FLAC · several files, or a folder without the folders inside it
                </p>
                <label className="flex shrink-0 items-center gap-6 text-label text-fg-2">
                  <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} />
                  Link instead of copying
                </label>
                <Button icon="upload" variant="primary" busy={busy} onClick={() => void doImport(importImages)} {...IMPORT_START}>
                  Browse…
                </Button>
                <Button busy={busy} onClick={() => void doImport(importFolder)}>
                  Folder…
                </Button>
              </div>
              <ImportProgress />
              {missingCount > 0 ? (
                <p role="status" className="flex items-center gap-6 text-body text-warning-text">
                  <Icon name="warning" /> {missingCount} missing file{missingCount === 1 ? '' : 's'}. Select one and choose Relink.
                </p>
              ) : null}
              {/* As high without the bar, so that the first tick does not move the cards; in sight while something is ticked. */}
              <div ref={bar} className={cx('flex min-h-28 flex-wrap items-center justify-between gap-x-12 gap-y-6 bg-app', ticks.ticked.length > 0 && 'sticky top-0 z-10')}>
                <h2 className="text-h2 font-semibold">
                  {heading} <span className="text-label font-normal text-fg-3">· {shown.length} items</span>
                </h2>
                <SelectionBar count={ticks.ticked.length} onClear={clearTicks}>
                  <Button size="sm" disabledReason={notPictures(ticks.ticked, availability)} onClick={() => setSorting(ticks.ticked.map((a) => a.id))}>
                    Sort into a character…
                  </Button>
                  <Button size="sm" disabledReason={notPictures(ticks.ticked, availability)} onClick={() => setClearing(ticks.ticked.map((a) => a.id))}>
                    Clear backgrounds…
                  </Button>
                </SelectionBar>
              </div>
              {assets.length > 0 && listed.length === 0 && filter !== 'all' ? (
                <EmptyState icon={cat.icon} title={FILTER[filter].none} />
              ) : assets.length > 0 && shown.length === 0 ? (
                <EmptyState icon="search" title={`No ${noun} match`}>
                  No {category === 'image' ? 'image' : 'audio'} name contains “{query}”.
                </EmptyState>
              ) : null}
              {assets.length === 0 ? (
                <EmptyState icon={cat.icon} title={`No ${noun} yet`}>
                  Import {cat.formats} files. They are copied into the project folder unless you choose to link them.
                  {category === 'audio' ? ' Audio import needs FFmpeg on this computer.' : ''}
                </EmptyState>
              ) : (
                <ul onKeyDown={(e) => moveInList(e, false)} className="grid select-none grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-12" aria-label={heading} data-assets="">
                  {shown.map((a) => {
                    const missing = availability[a.id] === 'missing';
                    return (
                      <li key={a.id} className="group relative">
                        <button
                          type="button"
                          aria-pressed={selected === a.id}
                          aria-keyshortcuts="Space"
                          tabIndex={a.id === tabStop ? 0 : -1}
                          onFocus={() => setReached(a.id)}
                          onKeyDown={(e) => {
                            // Enter opens the card, as a click does; Space ticks it.
                            if (e.key !== ' ' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
                            e.preventDefault();
                            ticks.toggle(a.id);
                          }}
                          onClick={(e) => {
                            if (e.shiftKey) return ticks.range(a.id);
                            if (IS_MAC ? e.metaKey : e.ctrlKey) return ticks.toggle(a.id);
                            ticks.opened(a.id);
                            setSelected(a.id);
                          }}
                          className={cx(
                            'flex w-full flex-col overflow-hidden rounded-lg border bg-card text-left',
                            selected === a.id ? 'border-accent' : 'border-line-subtle hover:border-line-strong',
                          )}
                        >
                          <span className="relative h-110 bg-app">
                            <Thumb asset={a} session={session} missing={missing} />
                            <span className="absolute bottom-6 right-6 rounded-sm bg-app px-4 text-label font-semibold text-fg">{ext(a)}</span>
                            {a.image?.hasAlpha ? <span className="absolute bottom-6 left-6 rounded-sm bg-app px-4 text-label text-teal">Transparent</span> : null}
                            {/* Beside the tick box. */}
                            {missing ? <span className="absolute left-34 top-6 rounded-sm bg-app px-4 text-label text-warning-text">Missing</span> : null}
                            {a.storage === 'linked' ? (
                              <span className="absolute right-6 top-6 rounded-sm bg-app px-4 text-label text-fg-2">
                                <Icon name="link" size={11} label="Linked" />
                              </span>
                            ) : null}
                          </span>
                          <span className="px-10 py-8">
                            <span className="block truncate text-body font-semibold text-fg">{a.name}</span>
                            <span className="block text-label text-fg-3">
                              {a.image ? `${a.image.width}×${a.image.height}` : a.audio ? formatSeconds(seconds(a)) : ''} · {bytes(a.sizeBytes)}
                            </span>
                          </span>
                        </button>
                        <TickBox name={a.name} ticked={ticks.has(a.id)} show={ticks.ticked.length > 0} onToggle={() => ticks.toggle(a.id)} onRange={() => ticks.range(a.id)} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {current ? (
              <Inspector key={current.id} asset={current} session={session} />
            ) : (
              <aside aria-label="Asset details" className="flex w-330 shrink-0 items-start justify-center border-l border-line-subtle bg-panel p-24">
                <p className="text-body text-fg-3">Select an item to preview it and see its details.</p>
              </aside>
            )}
          </div>
        )}
      </div>
      {sorting ? (
        <SortDialog
          ids={sorting}
          onClose={(left) => {
            setSorting(null);
            // The pictures left on Skip stay ticked, for a round with another character.
            if (left && left.length > 0) ticks.only(left);
            else if (left) clearTicks();
            // Under "Not used" the sorted pictures have left the list, and the button that opened the window went with them.
            if (document.activeElement === document.body)
              (document.querySelector<HTMLElement>('ul[data-assets] button[tabindex="0"]') ?? document.querySelector<HTMLElement>('nav[aria-label="Asset categories"] button[aria-current]'))?.focus();
          }}
        />
      ) : null}
      {clearing ? (
        <ClearBackgroundsDialog
          ids={clearing}
          onDone={(made) => {
            // A filter could hide the cleared pictures, and a hidden picture does not count as ticked.
            setFilter('all');
            ticks.only(made);
          }}
          onClose={() => setClearing(null)}
        />
      ) : null}
    </>
  );
}
