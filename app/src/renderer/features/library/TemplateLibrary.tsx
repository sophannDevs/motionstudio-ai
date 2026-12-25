// SCR-03 Library, Templates tab (PROJ-08, DEV-231; P16_TEMPLATES_UI_PROPOSAL §1; library-templates.png). It needs no
// open project. Everything on a card comes from the template itself, read again each time the tab opens. Starting a
// project from a template is DEV-232; importing and exporting one is DEV-234.
import { useEffect, useState, type KeyboardEvent } from 'react';
import {
  MAX_LISTED_TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS,
  TIMEBASE,
  templateThumbUrl,
  type TemplateCategory,
  type TemplateDetails,
  type TemplateItem,
} from '../../../shared/schema';
import { lineLanguage } from '../../../shared/text/khmer';
import { Button, EmptyState, ErrorState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { deleteTemplate, loadTemplates, useTemplatesStore } from '../../state/templates';
import { formatSeconds } from '../editor/AssetPanel';
import { formatBytes } from '../settings/StorageSection';
import { ChooseLibraryFolder } from './ChooseLibraryFolder';
import { SaveTemplateDialog, plural } from './SaveTemplateDialog';

type Filter = 'all' | TemplateCategory;
const label = (f: Filter) => (f === 'all' ? 'All templates' : TEMPLATE_CATEGORY_LABELS[f]);
const plain = (s: string) => s.normalize('NFC').toLowerCase();
const words = (t: TemplateItem) => (t.state === 'ok' ? [t.name, t.description ?? '', TEMPLATE_CATEGORY_LABELS[t.category]] : [t.name]);

const SHAPES = [[16, 9], [9, 16], [1, 1], [4, 5], [4, 3], [21, 9]] as const;
/** The usual name of a picture's shape, or its size. Wide screens are called 21:9 though their sizes differ a little. */
const shape = ({ width, height }: TemplateDetails) => {
  const s = SHAPES.find(([w, h]) => Math.abs((width * h) / (height * w) - 1) < 0.03);
  return s ? `${s[0]}:${s[1]}` : `${width}×${height}`;
};
const length = (t: TemplateDetails) => formatSeconds(t.duration / TIMEBASE);

/** The arrow keys, Home and End move between the buttons of a list, and choose the one they reach, as in the tabs. */
function moveInList(e: KeyboardEvent<HTMLElement>): void {
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  const all = [...e.currentTarget.querySelectorAll('button')];
  const at = all.indexOf(e.target as HTMLButtonElement);
  const top = (b: HTMLElement) => b.getBoundingClientRect().top;
  // Buttons that start at the same height are one row.
  const row = all.filter((b) => top(b) === top(all[0]!)).length;
  const next = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + row, ArrowUp: at - row, Home: 0, End: all.length - 1 }[e.key];
  if (at < 0 || next === undefined) return;
  e.preventDefault();
  all[next]?.focus();
  all[next]?.click();
}

const UNUSABLE = {
  damaged: { mark: 'Damaged', text: null },
  newer: { mark: 'Newer version', text: 'Needs a newer version of MotionStudio AI' },
} as const;

function Picture({ template }: { template: TemplateItem }) {
  const [broken, setBroken] = useState(false);
  if (template.state !== 'ok') return <Icon name="warning" size={28} className="text-warning-text" />;
  if (broken) return <Icon name="templates" size={28} className="text-fg-3" />;
  return <img src={templateThumbUrl(template.ref)} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} className="h-full w-full object-contain" />;
}

function Card({ template: t, selected, tabStop, onSelect }: { template: TemplateItem; selected: boolean; tabStop: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      tabIndex={tabStop ? 0 : -1}
      data-template={t.ref}
      onClick={onSelect}
      className={cx('flex h-full w-full flex-col overflow-hidden rounded-lg border bg-card text-left', selected ? 'border-accent' : 'border-line-subtle hover:border-line-strong')}
    >
      <span className="relative flex h-156 w-full items-center justify-center bg-app">
        <Picture template={t} />
        {t.state === 'ok' ? (
          <span className="absolute bottom-6 right-6 rounded-sm bg-app px-6 py-2 text-label font-semibold tabular-nums text-fg">
            {length(t)} · {shape(t)}
          </span>
        ) : (
          <span className="absolute left-6 top-6 rounded-sm bg-app px-6 py-2 text-label font-semibold text-warning-text">{UNUSABLE[t.state].mark}</span>
        )}
      </span>
      <span className="w-full px-10 py-8">
        <span lang={lineLanguage(t.name, 'en')} className="block truncate text-body font-semibold text-fg" title={t.name}>
          {t.name}
        </span>
        <span className={cx('block text-label', t.state === 'ok' ? 'text-fg-3' : 'text-warning-text')}>
          {t.state === 'ok' ? `${TEMPLATE_CATEGORY_LABELS[t.category]} · ${plural(t.scenes, 'scene')}` : (UNUSABLE[t.state].text ?? t.reason)}
        </span>
      </span>
    </button>
  );
}

function Details({ template: t }: { template: TemplateItem }) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    const gone = await deleteTemplate(t);
    setBusy(false);
    if (gone) document.querySelector<HTMLElement>('[data-template]')?.focus();
  };
  const facts: [string, string | number][] =
    t.state === 'ok'
      ? [
          ['Category', TEMPLATE_CATEGORY_LABELS[t.category]],
          ['Duration', length(t)],
          ['Size', `${t.width}×${t.height} · ${t.fps} fps`],
          ['Scenes', t.scenes],
          ['Texts', t.texts],
          ['Characters', t.characters.join(', ') || 'None'],
          ['Files', t.files > 0 ? `${t.files} · ${formatBytes(t.bytes)}` : 'None'],
          ['Source and rights', t.note ?? 'Not given'],
        ]
      : [];
  return (
    <aside aria-label="Template details" className="flex w-330 shrink-0 flex-col gap-12 overflow-y-auto border-l border-line-subtle bg-panel p-16">
      <div className="flex h-180 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-subtle bg-app">
        <Picture template={t} />
      </div>
      <h2 lang={lineLanguage(t.name, 'en')} className="text-h2 font-semibold text-fg [overflow-wrap:anywhere]">
        {t.name}
      </h2>
      {t.state === 'ok' ? (
        <>
          {t.description ? (
            <p lang={lineLanguage(t.description, 'en')} className="whitespace-pre-line text-body text-fg-2 [overflow-wrap:anywhere]">
              {t.description}
            </p>
          ) : null}
          <dl className="grid grid-cols-[110px_1fr] gap-y-6 text-label">
            {facts.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-fg-3">{name}</dt>
                <dd lang={lineLanguage(String(value), 'en')} className="whitespace-pre-line text-fg [overflow-wrap:anywhere]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="flex items-start gap-6 text-body text-warning-text">
          <Icon name="warning" className="mt-2 shrink-0" /> <span>{t.reason}</span>
        </p>
      )}
      <div className="flex">
        <Button icon="trash" busy={busy} onClick={() => void remove()}>
          Delete
        </Button>
      </div>
    </aside>
  );
}

export function TemplateLibrary({ query, onClearSearch, linked }: { query: string; onClearSearch: () => void; linked: string | null }) {
  const { list, error } = useTemplatesStore();
  const hasProject = useProjectStore((s) => s.doc !== null);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(linked);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => void loadTemplates(), []);
  // A link to one template (`/library?tab=templates&template=<ref>`) selects it, whatever was filtered before.
  useEffect(() => {
    if (!linked) return;
    setSelected(linked);
    setFilter('all');
    onClearSearch();
    // Only when the link changes: the search belongs to the user afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);
  const found = list?.items.some((t) => t.ref === linked);
  useEffect(() => {
    if (linked && found) document.querySelector(`[data-template="${linked}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [linked, found]);

  const again = async () => {
    setChecking(true);
    await loadTemplates();
    setChecking(false);
  };
  const items = list?.items ?? [];
  const count = (f: Filter) => (f === 'all' ? items.length : items.filter((t) => t.state === 'ok' && t.category === f).length);
  const q = plain(query.trim());
  const shown = items.filter((t) => (filter === 'all' || (t.state === 'ok' && t.category === filter)) && words(t).some((w) => plain(w).includes(q)));
  const current = shown.find((t) => t.ref === selected);
  const tryAgain = (
    <Button busy={checking} onClick={() => void again()}>
      Try again
    </Button>
  );

  const content = () => {
    if (error)
      return (
        <ErrorState title="Your templates could not be loaded" action={tryAgain}>
          {error}
        </ErrorState>
      );
    if (!list)
      return (
        <>
          <p role="status" className="sr-only">
            Loading templates…
          </p>
          <ul aria-hidden="true" className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-12">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <li key={n} className="h-208 rounded-lg border border-line-subtle bg-card motion-safe:animate-pulse" />
            ))}
          </ul>
        </>
      );
    if (list.folder === 'notSet')
      return (
        <EmptyState icon="templates" title="No library folder yet" action={<ChooseLibraryFolder primary onChosen={() => void loadTemplates()} />}>
          Choose a folder for your templates. It can be any folder on this computer.
        </EmptyState>
      );
    if (list.folder === 'notFound')
      return (
        <EmptyState
          icon="warning"
          title="Library folder not found"
          action={
            <span className="flex items-start gap-8">
              {tryAgain}
              <ChooseLibraryFolder onChosen={() => void loadTemplates()} />
            </span>
          }
        >
          Your library folder was not found. If it is on another drive, connect it.
        </EmptyState>
      );
    if (items.length === 0)
      return (
        <EmptyState icon="templates" title="No templates yet">
          Open a project and save it as a template.
        </EmptyState>
      );
    if (shown.length === 0)
      return q ? (
        <EmptyState icon="search" title="No templates match" action={<Button onClick={onClearSearch}>Clear search</Button>}>
          No template matches “{query.trim()}”{filter === 'all' ? '' : ` in ${label(filter)}`}.
        </EmptyState>
      ) : (
        <EmptyState icon="templates" title="Nothing in this category">
          No template is in {label(filter)}.
        </EmptyState>
      );
    return (
      <ul aria-label={label(filter)} onKeyDown={moveInList} className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-12">
        {shown.map((t) => (
          <li key={t.ref}>
            <Card template={t} selected={t === current} tabStop={t === (current ?? shown[0])} onSelect={() => setSelected(t.ref)} />
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="flex min-h-0 flex-1">
      <nav aria-label="Template categories" onKeyDown={moveInList} className="flex w-212 shrink-0 flex-col gap-2 overflow-y-auto border-r border-line-subtle bg-panel p-10">
        {(['all', ...TEMPLATE_CATEGORIES] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-current={filter === f ? 'page' : undefined}
            tabIndex={filter === f ? 0 : -1}
            onClick={() => setFilter(f)}
            className={cx('flex h-32 shrink-0 items-center justify-between gap-6 rounded-lg px-10 text-left text-body', filter === f ? 'bg-raised font-semibold text-fg' : 'text-fg-2 hover:bg-raised')}
          >
            <span className="truncate">{label(f)}</span>
            {list?.folder === 'ok' ? <span className="text-label text-fg-2">{count(f)}</span> : null}
          </button>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-12 overflow-y-auto p-18">
        <div className="flex flex-wrap items-center justify-between gap-12">
          <h2 className="text-h2 font-semibold">
            {label(filter)} {list?.folder === 'ok' ? <span className="text-label font-normal text-fg-3">· {plural(shown.length, 'item')}</span> : null}
          </h2>
          <Button icon="save" onClick={() => setSaving(true)} disabledReason={hasProject ? undefined : 'Open a project first.'}>
            Save this project as a template
          </Button>
        </div>
        {list?.more ? (
          <p role="status" className="flex items-center gap-6 text-body text-warning-text">
            <Icon name="warning" /> Your library folder has more than {MAX_LISTED_TEMPLATES} templates. Only {MAX_LISTED_TEMPLATES} are shown.
          </p>
        ) : null}
        {content()}
      </div>
      {current ? (
        <Details key={current.ref} template={current} />
      ) : (
        <aside aria-label="Template details" className="flex w-330 shrink-0 items-start justify-center border-l border-line-subtle bg-panel p-24">
          <p className="text-body text-fg-3">Select an item to preview it and see its details.</p>
        </aside>
      )}
      {saving ? <SaveTemplateDialog onClose={() => setSaving(false)} /> : null}
    </div>
  );
}
