// Recent projects (PROJ-02): newest first after a relaunch, missing folders marked with Locate, search,
// and rename, duplicate, delete (confirmed by main, then Undo for 10 s) and remove from the list.
import { useCallback, useEffect, useState } from 'react';
import { Button, Dialog, EmptyState, Icon, IconButton, Menu } from '../../ui';
import { cx } from '../../ui/cx';
import { projectNameProblem, type RecentView } from '../../../shared/schema';
import { errorText, openProjectFromDialog, openRecent } from '../../state/projectActions';
import { toast } from '../../state/toastStore';

/** The platform's name for the trash (SCR-01 says Recycle Bin on Windows). */
const TRASH = typeof navigator !== 'undefined' && navigator.platform.startsWith('Win') ? 'Recycle Bin' : 'Trash';

function when(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function RenameDialog({ entry, onClose, onDone }: { entry: RecentView; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(entry.name);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const p = projectNameProblem(name);
    if (p) return setError(p);
    const r = await window.msApi?.project.rename({ recentId: entry.recentId, name });
    if (!r) return;
    if (!r.ok) return setError(errorText(r.error));
    onDone();
  };
  return (
    <Dialog
      open
      title="Rename project"
      width={420}
      onRequestClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => void submit()}>
            Rename
          </Button>
        </>
      }
    >
      <label className="flex flex-col gap-6 text-label text-fg-2">
        Project name
        <input
          data-autofocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby="rename-error"
          className="h-30 rounded-md border border-line bg-panel px-10 text-body text-fg outline-none focus:border-accent"
        />
      </label>
      <p id="rename-error" role={error ? 'alert' : undefined} className="mt-6 min-h-16 text-label text-error-text">
        {error}
      </p>
    </Dialog>
  );
}

export function RecentProjects({ query, onOpened, refreshKey }: { query: string; onOpened: () => void; refreshKey: number }) {
  const [items, setItems] = useState<RecentView[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [renaming, setRenaming] = useState<RecentView | null>(null);

  const load = useCallback(async () => {
    const r = await window.msApi?.recent.list();
    if (!r) return setItems([]);
    if (r.ok) {
      setItems(r.value);
      setFailed(null);
    } else setFailed(r.error.message);
  }, []);
  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const open = async (e: RecentView) => {
    const r = await openRecent(e.recentId);
    if (r?.ok) onOpened();
    else if (r) {
      toast({ tone: 'error', title: `Could not open “${e.name}”`, detail: errorText(r.error) });
      void load();
    }
  };
  const act = async (e: RecentView, what: 'duplicate' | 'delete' | 'remove') => {
    setMenu(null);
    const a = window.msApi;
    if (!a) return;
    if (what === 'duplicate') {
      const r = await a.project.duplicate({ recentId: e.recentId });
      if (r.ok) toast({ tone: 'success', title: `Duplicated as “${r.value.name}”` });
      else toast({ tone: 'error', title: 'Duplicate failed', detail: errorText(r.error) });
    } else if (what === 'delete') {
      const r = await a.project.delete({ recentId: e.recentId });
      if (r.ok)
        toast({
          tone: 'info',
          title: `“${e.name}” moved to the ${TRASH}`,
          timeout: 10_000,
          action: {
            label: 'Undo',
            run: () =>
              void a.project.undoDelete({ recentId: e.recentId }).then((u) => {
                if (!u.ok) toast({ tone: 'error', title: 'It could not be restored', detail: u.error.message });
                void load();
              }),
          },
        });
      else if (r.error.code !== 'E_DENIED') toast({ tone: 'error', title: 'Delete failed', detail: errorText(r.error) });
    } else {
      const r = await a.recent.remove({ recentId: e.recentId });
      if (!r.ok) toast({ tone: 'error', title: 'Could not remove it from the list', detail: r.error.message });
    }
    void load();
  };

  if (failed)
    return (
      <EmptyState icon="warning" title="Recent projects could not be loaded" action={<Button onClick={() => void load()}>Retry</Button>}>
        {failed}
      </EmptyState>
    );
  if (items === null)
    return (
      <p role="status" className="text-body text-fg-3">
        Loading recent projects…
      </p>
    );
  if (items.length === 0)
    return (
      <EmptyState icon="projects" title="No projects yet">
        Projects you create or open will appear here.
      </EmptyState>
    );
  const q = query.trim().normalize('NFC').toLowerCase();
  const shown = q ? items.filter((i) => i.name.normalize('NFC').toLowerCase().includes(q)) : items;
  if (shown.length === 0)
    return (
      <EmptyState icon="search" title="No projects match">
        No project name contains “{query}”.
      </EmptyState>
    );

  return (
    <>
      <ul className="grid grid-cols-4 gap-16" aria-label="Recent projects">
        {shown.map((e) => (
          <li key={e.recentId} className="relative flex flex-col overflow-hidden rounded-lg border border-line-subtle bg-card" data-status={e.status}>
            <button
              type="button"
              onClick={() => void (e.status === 'missing' ? undefined : open(e))}
              aria-disabled={e.status === 'missing' || undefined}
              className={cx('flex h-120 items-center justify-center bg-panel text-fg-3', e.status === 'missing' && 'cursor-not-allowed')}
              aria-label={`Open ${e.name}`}
            >
              <Icon name={e.status === 'missing' ? 'warning' : 'projects'} size={28} className={e.status === 'missing' ? 'text-warning-text' : undefined} />
            </button>
            <div className="flex items-start gap-8 px-12 py-10">
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-semibold text-fg" title={e.name}>
                  {e.name}
                </p>
                {e.status === 'missing' ? (
                  <p className="text-label text-warning-text">Folder not found. It was moved or deleted.</p>
                ) : (
                  <p className="text-label text-fg-3">Opened {when(e.openedAt)}</p>
                )}
              </div>
              <IconButton icon="more" label={`Actions for ${e.name}`} aria-haspopup="menu" aria-expanded={menu === e.recentId} onClick={() => setMenu(menu === e.recentId ? null : e.recentId)} />
            </div>
            {e.status === 'missing' ? (
              <div className="flex gap-8 px-12 pb-10">
                <Button size="sm" icon="open" onClick={() => void openProjectFromDialog().then((r) => (r?.ok ? onOpened() : load()))}>
                  Locate…
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void act(e, 'remove')}>
                  Remove from list
                </Button>
              </div>
            ) : null}
            {menu === e.recentId ? (
              <Menu
                label={`Actions for ${e.name}`}
                onClose={closeMenu}
                className="absolute bottom-44 right-8"
                items={[
                  ...(e.status === 'missing'
                    ? []
                    : [
                        { label: 'Open', run: () => void open(e) },
                        { label: 'Rename…', run: () => setRenaming(e) },
                        { label: 'Duplicate', run: () => void act(e, 'duplicate') },
                        { label: `Move to ${TRASH}…`, run: () => void act(e, 'delete') },
                      ]),
                  { label: 'Remove from list', run: () => void act(e, 'remove') },
                ]}
              />
            ) : null}
          </li>
        ))}
      </ul>
      {renaming ? (
        <RenameDialog
          entry={renaming}
          onClose={() => setRenaming(null)}
          onDone={() => {
            setRenaming(null);
            void load();
          }}
        />
      ) : null}
    </>
  );
}
