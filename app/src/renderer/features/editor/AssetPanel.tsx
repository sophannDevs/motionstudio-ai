// The editor's left rail and asset panel (SCR-08, DD-15): Media, Backgrounds and Objects. M2 shows the
// project's images in each; adding one creates a background or object layer in the current scene.
import { useMemo, useState } from 'react';
import type { Asset, ProjectDocument } from '../../../shared/schema';
import { Button, Icon, type IconName } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { importImages } from '../../state/projectActions';
import { useEditorStore, type RailTab } from './editorStore';
import { addAssetToScene } from './editorActions';

const TABS: { id: RailTab; label: string; icon: IconName }[] = [
  { id: 'media', label: 'Media', icon: 'media' },
  { id: 'backgrounds', label: 'BGs', icon: 'background' },
  { id: 'objects', label: 'Objects', icon: 'object' },
];

const TITLES: Record<RailTab, string> = { media: 'Media', backgrounds: 'Backgrounds', objects: 'Objects' };

export function Rail() {
  const rail = useEditorStore((s) => s.rail);
  const setRail = useEditorStore((s) => s.setRail);
  return (
    <nav aria-label="Editor panels" className="flex w-60 shrink-0 flex-col items-center gap-4 border-r border-line-subtle bg-panel py-8">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={rail === t.id}
          onClick={() => setRail(t.id)}
          className={cx(
            'flex h-48 w-52 flex-col items-center justify-center gap-2 rounded-lg border-l-2 text-[11px]',
            rail === t.id ? 'border-accent bg-selected text-fg' : 'border-transparent text-fg-3 hover:bg-raised hover:text-fg',
          )}
        >
          <Icon name={t.icon} size={17} />
          {t.label}
        </button>
      ))}
    </nav>
  );
}

export function AssetPanel({ doc, session }: { doc: ProjectDocument; session: string }) {
  const rail = useEditorStore((s) => s.rail);
  const availability = useProjectStore((s) => s.availability);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const kind: 'background' | 'object' = rail === 'backgrounds' ? 'background' : 'object';
  const assets = useMemo(
    () =>
      Object.values(doc.entities.assets)
        .filter((a) => a.kind === 'image' && !a.placeholder)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [doc.entities.assets],
  );
  const q = query.trim().toLowerCase();
  const shown = q ? assets.filter((a) => a.name.toLowerCase().includes(q)) : assets;

  return (
    <section aria-labelledby="assets-title" className="flex max-h-[45%] min-h-160 shrink-0 flex-col border-b border-line-subtle">
      <div className="flex h-36 shrink-0 items-center gap-6 px-12">
        <h2 id="assets-title" className="flex-1 text-body font-semibold text-fg">
          {TITLES[rail]}
        </h2>
        <Button
          size="sm"
          icon="upload"
          busy={busy}
          onClick={async () => {
            setBusy(true);
            await importImages('copy');
            setBusy(false);
          }}
        >
          Import
        </Button>
      </div>
      <div className="px-12 pb-6">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${TITLES[rail].toLowerCase()}`}
          aria-label={`Search ${TITLES[rail].toLowerCase()}`}
          className="h-26 w-full rounded-md border border-line bg-panel px-8 text-label text-fg placeholder:text-fg-muted focus:border-accent"
        />
      </div>
      <p className="px-12 pb-6 text-label text-fg-3">
        {rail === 'backgrounds' ? 'Added behind everything, covering the canvas.' : 'Added in front, at the centre.'}
      </p>
      {shown.length === 0 ? (
        <p className="px-12 py-8 text-label text-fg-3">{assets.length === 0 ? 'No images yet. Import PNG, JPEG or WebP files.' : 'No images match.'}</p>
      ) : (
        <ul aria-label={TITLES[rail]} className="grid min-h-0 grid-cols-2 gap-8 overflow-y-auto px-12 pb-10">
          {shown.map((a) => (
            <AssetTile key={a.id} asset={a} session={session} kind={kind} missing={availability[a.id] === 'missing'} />
          ))}
        </ul>
      )}
    </section>
  );
}

function AssetTile({ asset, session, kind, missing }: { asset: Asset; session: string; kind: 'background' | 'object'; missing: boolean }) {
  const label = `Add ${asset.name} as ${kind === 'background' ? 'a background' : 'an object'}`;
  return (
    <li>
      <button
        type="button"
        aria-label={missing ? `${asset.name}, file missing` : label}
        title={missing ? 'The file is missing. Relink it in the Asset Library.' : label}
        aria-disabled={missing || undefined}
        onClick={() => !missing && addAssetToScene(asset.id, kind)}
        className="flex w-full flex-col overflow-hidden rounded-lg border border-line-subtle bg-card text-left hover:border-accent focus-visible:border-accent"
      >
        <span className="flex h-72 items-center justify-center bg-raised">
          {missing ? (
            <Icon name="warning" className="text-warning-text" />
          ) : (
            <img src={`ms-media://${session}/asset/${encodeURIComponent(asset.id)}`} alt="" loading="lazy" draggable={false} className="max-h-full max-w-full object-contain" />
          )}
        </span>
        <span className="truncate px-6 py-4 text-label text-fg-2">{asset.name}</span>
      </button>
    </li>
  );
}
