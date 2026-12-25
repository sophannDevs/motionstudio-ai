// The editor's left rail and asset panel (SCR-08, DD-15): Media, Characters, Backgrounds, Objects, Audio and Text.
// Images add a background or object layer in the current scene; characters add a character layer (CHAR-07);
// text styles add a text layer (ANIM-05, DEV-082).
import { useMemo, useState } from 'react';
import { useGo } from '../../nav';
import type { Asset, ProjectDocument } from '../../../shared/schema';
import { TIMEBASE } from '../../../shared/schema';
import type { AudioTrackKind } from '../../../shared/commands';
import { PreviewButton } from '../../audio/PreviewButton';
import { addAudioToTimeline, KIND_LABEL } from './audioActions';
import { Button, Icon, type IconName } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { importImages, useImportStore } from '../../state/importFiles';
import { IMPORT_START, ImportProgress } from '../../shell/ImportStatus';
import { useEditorStore, type RailTab } from './editorStore';
import { addAssetToScene } from './editorActions';

import { characterReadiness, readinessLabel } from '../../../shared/character';
import { addCharacterToScene } from '../characters/characterActions';
import { addText, TEXT_STYLES } from './textActions';

const TABS: { id: RailTab; label: string; icon: IconName }[] = [
  { id: 'media', label: 'Media', icon: 'media' },
  { id: 'characters', label: 'Characters', icon: 'characters' },
  { id: 'backgrounds', label: 'BGs', icon: 'background' },
  { id: 'objects', label: 'Objects', icon: 'object' },
  { id: 'audio', label: 'Audio', icon: 'audio' },
  { id: 'text', label: 'Text', icon: 'text' },
];

const TITLES: Record<RailTab, string> = { media: 'Media', characters: 'Characters', backgrounds: 'Backgrounds', objects: 'Objects', audio: 'Audio', text: 'Text' };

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

/** The cast, each with "Add to scene" (the scene at the playhead) and its readiness (CHAR-06, CHAR-07). */
function CharacterPanel({ doc, session }: { doc: ProjectDocument; session: string }) {
  const go = useGo();
  const cast = Object.values(doc.entities.characters)
    .filter((c) => c.kind !== 'voiceOnly')
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section aria-labelledby="assets-title" className="flex max-h-[45%] min-h-160 shrink-0 flex-col border-b border-line-subtle">
      <div className="flex h-36 shrink-0 items-center gap-6 px-12">
        <h2 id="assets-title" className="flex-1 text-body font-semibold text-fg">
          Characters
        </h2>
        <Button size="sm" icon="characters" onClick={() => go({ to: 'characters' })}>
          Character Studio
        </Button>
      </div>
      <p className="px-12 pb-6 text-label text-fg-3">Added to the scene at the playhead, at the centre.</p>
      {cast.length === 0 ? (
        <p className="px-12 py-8 text-label text-fg-3">No characters yet. Create one in Character Studio from an imported image.</p>
      ) : (
        <ul aria-label="Characters" className="flex min-h-0 flex-col gap-6 overflow-y-auto px-12 pb-10">
          {cast.map((c) => {
            const r = characterReadiness(doc, c);
            return (
              <li key={c.id} className="flex items-center gap-8 rounded-lg border border-line-subtle bg-card p-6">
                <span className="checker flex size-36 shrink-0 items-center justify-center overflow-hidden rounded-md">
                  {c.imageAssetId ? <img src={`ms-media://${session}/asset/${encodeURIComponent(c.imageAssetId)}`} alt="" className="h-full w-full object-contain" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-label font-semibold text-fg">{c.name}</span>
                  <span className={cx('block text-[11px]', r.ready ? 'text-success-text' : 'text-fg-3')}>
                    {c.kind === 'cutout' ? 'Cut-out' : 'Static'} · {readinessLabel(r)}
                  </span>
                </span>
                <Button size="sm" icon="plus" aria-label={`Add ${c.name} to the scene`} onClick={() => addCharacterToScene(c.id)} {...(r.ready ? {} : { disabledReason: r.blockers.join(' ') })}>
                  Add
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Text styles, one per bundled family; each adds a text layer to the scene at the playhead (ANIM-05, SYS-06). */
function TextPanel() {
  return (
    <section aria-labelledby="assets-title" className="flex max-h-[45%] min-h-160 shrink-0 flex-col border-b border-line-subtle">
      <div className="flex h-36 shrink-0 items-center gap-6 px-12">
        <h2 id="assets-title" className="flex-1 text-body font-semibold text-fg">
          Text
        </h2>
      </div>
      <p className="px-12 pb-6 text-label text-fg-3">Added to the scene at the playhead, at the centre. Edit the words and style in Properties.</p>
      <ul aria-label="Text styles" className="flex min-h-0 flex-col gap-6 overflow-y-auto px-12 pb-10">
        {TEXT_STYLES.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-label={`Add ${s.label.split(' · ')[0]!.toLowerCase()} text`}
              title={`Add ${s.label}`}
              onClick={() => addText(s.id)}
              className="flex w-full flex-col gap-2 rounded-lg border border-line-subtle bg-card px-10 py-8 text-left hover:border-accent focus-visible:border-accent"
            >
              <span className="truncate text-[17px] font-semibold text-fg" style={{ fontFamily: `"${s.text.fontFamily}"` }} data-content="font">
                {s.sample}
              </span>
              <span className="truncate text-[11px] text-fg-3">{s.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function AssetPanel({ doc, session }: { doc: ProjectDocument; session: string }) {
  const rail = useEditorStore((s) => s.rail);
  return (
    <>
      {/* Above every panel, so that the count and Stop stay while another one is chosen. */}
      <ImportProgress stacked className="shrink-0 border-b border-line-subtle px-12 py-8" />
      {rail === 'characters' ? <CharacterPanel doc={doc} session={session} /> : rail === 'text' ? <TextPanel /> : <ImagePanel doc={doc} session={session} rail={rail} />}
    </>
  );
}

function ImagePanel({ doc, session, rail }: { doc: ProjectDocument; session: string; rail: RailTab }) {
  const availability = useProjectStore((s) => s.availability);
  const [query, setQuery] = useState('');
  const [picking, setPicking] = useState(false);
  // Also true while an import that started on another screen runs.
  const busy = useImportStore((s) => s.progress !== null) || picking;
  const kind: 'background' | 'object' = rail === 'backgrounds' ? 'background' : 'object';
  const want = rail === 'audio' ? 'audio' : 'image';
  const assets = useMemo(
    () =>
      Object.values(doc.entities.assets)
        .filter((a) => a.kind === want && !a.placeholder)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [doc.entities.assets, want],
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
            setPicking(true);
            await importImages('copy');
            setPicking(false);
          }}
          {...IMPORT_START}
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
        {rail === 'audio' ? 'Added at the playhead, on a free track of its type.' : rail === 'backgrounds' ? 'Added behind everything, covering the canvas.' : 'Added in front, at the centre.'}
      </p>
      {rail === 'audio' ? (
        shown.length === 0 ? (
          <p className="px-12 py-8 text-label text-fg-3">{assets.length === 0 ? 'No audio yet. Import WAV, MP3, Ogg Vorbis or FLAC files.' : 'No audio matches.'}</p>
        ) : (
          <ul aria-label="Audio" className="flex min-h-0 flex-col gap-6 overflow-y-auto px-12 pb-10">
            {shown.map((a) => (
              <AudioRow key={a.id} asset={a} sampleRate={doc.settings.sampleRate} missing={availability[a.id] === 'missing'} />
            ))}
          </ul>
        )
      ) : shown.length === 0 ? (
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

const ADD_AS: { kind: AudioTrackKind; short: string }[] = [
  { kind: 'voiceover', short: 'Voice' },
  { kind: 'music', short: 'Music' },
  { kind: 'sfx', short: 'SFX' },
];

/** Why a file reads as missing. A linked file also reads so until this computer has been given permission to open it (SR-49). */
function missingReason(asset: Asset): string {
  return asset.storage === 'linked'
    ? 'The file is missing, or this computer has not been given permission to open it. Relink it in the Asset Library.'
    : 'The file is missing. Relink it in the Asset Library.';
}

function AudioRow({ asset, sampleRate, missing }: { asset: Asset; sampleRate: number; missing: boolean }) {
  const seconds = (asset.audio?.duration ?? 0) / TIMEBASE;
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-line-subtle bg-card px-8 py-6" data-audio-asset={asset.id}>
      <div className="flex items-center gap-6">
        <PreviewButton assetId={asset.id} name={asset.name} sampleRate={sampleRate} disabled={missing} />
        <span className="min-w-0 flex-1 truncate text-label text-fg">{asset.name}</span>
        <span className="text-[11px] tabular-nums text-fg-3" title={missing ? missingReason(asset) : undefined}>
          {missing ? 'Missing' : formatSeconds(seconds)}
        </span>
      </div>
      <div className="flex items-center gap-4" role="group" aria-label={`Add ${asset.name} to the timeline`}>
        <span className="text-[11px] text-fg-3">Add as</span>
        {ADD_AS.map((k) => (
          <button
            key={k.kind}
            type="button"
            disabled={missing}
            aria-label={`Add ${asset.name} as ${KIND_LABEL[k.kind]}`}
            onClick={() => addAudioToTimeline(asset.id, k.kind)}
            className="h-22 rounded-md border border-line px-6 text-[11px] text-fg-2 hover:bg-raised hover:text-fg disabled:opacity-[var(--disabled-opacity)]"
          >
            {k.short}
          </button>
        ))}
      </div>
    </li>
  );
}

/** 0:07, 3:25, 1:02:03. */
export function formatSeconds(s: number): string {
  const t = Math.round(s);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = String(t % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

function AssetTile({ asset, session, kind, missing }: { asset: Asset; session: string; kind: 'background' | 'object'; missing: boolean }) {
  const label = `Add ${asset.name} as ${kind === 'background' ? 'a background' : 'an object'}`;
  return (
    <li>
      <button
        type="button"
        aria-label={missing ? `${asset.name}, file missing` : label}
        title={missing ? missingReason(asset) : label}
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
