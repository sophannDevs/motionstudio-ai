// SCR-03 Library, Assets tab (M1: images). Design: 03-library.png. Import by browsing (copy by default,
// DD-06; link as an option), thumbnails through ms-media:, a per-file failure summary, missing badges with
// Relink (PROJ-05), and rename, replace and delete with Undo (ASSET-03). Audio, video, fonts, motion presets,
// effects and templates come later; their categories say so.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { AppHeader } from '../../shell/AppHeader';
import { ProjectChip } from '../../shell/ProjectChip';
import { assetUses, commands, useProjectStore } from '../../state/projectStore';
import { importImages, relinkAsset, replaceAsset, undoAction } from '../../state/projectActions';
import { toast } from '../../state/toastStore';
import { addAssetToScene } from '../editor/editorActions';
import type { Asset } from '../../../shared/schema';

const LATER: { label: string; reason: string }[] = [
  { label: 'Audio', reason: 'Not available yet: audio import comes in a later version.' },
  { label: 'Video', reason: 'Not part of the MVP.' },
  { label: 'Fonts', reason: 'Not part of the MVP.' },
];

function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
const ext = (a: Asset) => (a.mime === 'image/jpeg' ? 'JPG' : a.mime.split('/')[1]?.toUpperCase() ?? '');

function Thumb({ asset, session, missing }: { asset: Asset; session: string; missing: boolean }) {
  const [broken, setBroken] = useState(false);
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
  const navigate = useNavigate();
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
    apply(`Delete ${asset.name}`, commands.deleteAsset(asset.id));
    toast({ tone: 'info', title: `Deleted “${asset.name}”`, detail: 'Its file is removed when the project closes.', timeout: 10_000, action: { label: 'Undo', run: undoAction() } });
    document.querySelector<HTMLElement>('ul[aria-label="Images"] button')?.focus();
  };
  const missing = availability === 'missing';
  return (
    <aside aria-label="Asset details" className="flex w-330 shrink-0 flex-col gap-12 overflow-y-auto border-l border-line-subtle bg-panel p-16">
      <div className="h-180 overflow-hidden rounded-lg border border-line-subtle bg-app">
        <Thumb asset={asset} session={session} missing={missing} />
      </div>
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
        <dd className="text-fg">{ext(asset)} image</dd>
        <dt className="text-fg-3">Size</dt>
        <dd className="text-fg">
          {asset.image ? `${asset.image.width}×${asset.image.height}` : '—'} · {bytes(asset.sizeBytes)}
        </dd>
        <dt className="text-fg-3">Transparency</dt>
        <dd className="text-fg">{asset.image?.hasAlpha ? 'Yes' : 'No'}</dd>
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
        {!missing ? (
          <>
            <Button icon="plus" variant="primary" onClick={() => addAssetToScene(asset.id, 'object') && navigate('/editor')}>
              Add to scene
            </Button>
            <Button icon="background" onClick={() => addAssetToScene(asset.id, 'background') && navigate('/editor')}>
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
  const [link, setLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const assets = useMemo(
    () =>
      Object.values(doc?.entities.assets ?? {})
        .filter((a) => a.kind === 'image')
        .sort((a, b) => b.importedAt.localeCompare(a.importedAt) || a.name.localeCompare(b.name)),
    [doc],
  );

  if (!doc || !session)
    return (
      <>
        <AppHeader title="Asset Library" />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="assets" title="No project is open" action={<Button variant="primary" onClick={() => navigate('/home')}>Go to Home</Button>}>
            Create or open a project on Home to import and manage its assets.
          </EmptyState>
        </div>
      </>
    );

  const q = query.trim().toLowerCase();
  const shown = q ? assets.filter((a) => a.name.toLowerCase().includes(q)) : assets;
  const current = shown.find((a) => a.id === selected) ?? null;
  const missingCount = assets.filter((a) => availability[a.id] === 'missing').length;

  const doImport = async () => {
    setBusy(true);
    await importImages(link ? 'link' : 'copy');
    setBusy(false);
  };

  return (
    <>
      <AppHeader title="Library" leading={<ProjectChip />} />
      <div className="flex h-44 shrink-0 items-center gap-16 border-b border-line-subtle px-24">
        <span className="flex h-full items-center border-b-2 border-accent text-body font-semibold text-fg">
          Asset Library <span className="ml-6 rounded-full bg-raised px-6 text-label text-fg-2">{assets.length}</span>
        </span>
        {['Motion Library', 'Effects & Transitions', 'Templates'].map((t) => (
          <span key={t} className="text-body text-fg-3" title="Not available yet" aria-disabled="true">
            {t}
          </span>
        ))}
        <div className="flex-1" />
        <label className="flex h-30 w-260 items-center gap-8 rounded-md border border-line bg-panel px-10 text-fg-muted">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Search Asset Library"
            placeholder="Search Asset Library"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-body text-fg outline-none placeholder:text-fg-muted"
          />
        </label>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Asset categories" className="flex w-212 shrink-0 flex-col gap-2 border-r border-line-subtle bg-panel p-10">
          <span className="flex h-32 items-center justify-between rounded-lg bg-raised px-10 text-body font-semibold text-fg" aria-current="page">
            Images <span className="text-label text-fg-2">{assets.length}</span>
          </span>
          {LATER.map((c) => (
            <span key={c.label} className="flex flex-col rounded-lg px-10 py-6 text-body text-fg-3" aria-disabled="true">
              {c.label}
              <span className="text-label text-fg-muted">{c.reason}</span>
            </span>
          ))}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-12 overflow-y-auto p-18">
          <div className="flex items-center gap-12 rounded-lg border border-dashed border-line px-16 py-12">
            <Icon name="upload" className="text-accent-text" />
            <p className="flex-1 text-body text-fg-2">
              <span className="font-semibold text-fg">Import images</span> · PNG, JPEG or WebP · several files at once
            </p>
            <label className="flex items-center gap-6 text-label text-fg-2">
              <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} />
              Link instead of copying
            </label>
            <Button icon="upload" variant="primary" busy={busy} onClick={() => void doImport()}>
              Browse…
            </Button>
          </div>
          {missingCount > 0 ? (
            <p role="status" className="flex items-center gap-6 text-body text-warning-text">
              <Icon name="warning" /> {missingCount} missing file{missingCount === 1 ? '' : 's'}. Select one and choose Relink.
            </p>
          ) : null}
          <h2 className="text-h2 font-semibold">
            Images <span className="text-label font-normal text-fg-3">· {shown.length} items</span>
          </h2>
          {assets.length > 0 && shown.length === 0 ? (
            <EmptyState icon="search" title="No images match">
              No image name contains “{query}”.
            </EmptyState>
          ) : null}
          {assets.length === 0 ? (
            <EmptyState icon="assets" title="No images yet">
              Import PNG, JPEG or WebP images. They are copied into the project folder unless you choose to link them.
            </EmptyState>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-12" aria-label="Images">
              {shown.map((a) => {
                const missing = availability[a.id] === 'missing';
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      aria-pressed={selected === a.id}
                      onClick={() => setSelected(a.id)}
                      className={cx(
                        'flex w-full flex-col overflow-hidden rounded-lg border bg-card text-left',
                        selected === a.id ? 'border-accent' : 'border-line-subtle hover:border-line-strong',
                      )}
                    >
                      <span className="relative h-110 bg-app">
                        <Thumb asset={a} session={session} missing={missing} />
                        <span className="absolute bottom-6 right-6 rounded-sm bg-app px-4 text-label font-semibold text-fg">{ext(a)}</span>
                        {a.image?.hasAlpha ? <span className="absolute bottom-6 left-6 rounded-sm bg-app px-4 text-label text-teal">Transparent</span> : null}
                        {missing ? <span className="absolute left-6 top-6 rounded-sm bg-app px-4 text-label text-warning-text">Missing</span> : null}
                        {a.storage === 'linked' ? (
                          <span className="absolute right-6 top-6 rounded-sm bg-app px-4 text-label text-fg-2">
                            <Icon name="link" size={11} label="Linked" />
                          </span>
                        ) : null}
                      </span>
                      <span className="px-10 py-8">
                        <span className="block truncate text-body font-semibold text-fg">{a.name}</span>
                        <span className="block text-label text-fg-3">
                          {a.image ? `${a.image.width}×${a.image.height}` : ''} · {bytes(a.sizeBytes)}
                        </span>
                      </span>
                    </button>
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
    </>
  );
}
