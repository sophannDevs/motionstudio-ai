// Settings › Storage (SCR-13; SYS-05 AC2; DEV-063). The projects, exports and library folders, each checked in main for
// existence, writability and free space, and the app cache with Clear cache (IPC-75), after the design
// (Settings.dc.html:67-71, :254). Paths never reach this screen: a folder shows its name and state (IPC_SPEC §6).
// Hidden, as they have no feature yet (DQ-06): the AI models folder (MS-08), the cache folder and "Delete cache older
// than" (nothing ages the cache), and the per-kind usage bar (only the cache is measured).
import { useCallback, useEffect, useRef, useState } from 'react';
import { LOW_SPACE_BYTES, type FolderCheck, type FolderKey, type SettingsSnapshot, type StorageUsage } from '../../../shared/schema';
import { chooseSettingsFolder, clearAppCache, clearSettingsFolder, loadStorageUsage } from '../../state/settingsStore';
import { Button, Icon, StatusIndicator, type Status } from '../../ui';

/** Bytes for people: 1024-based, one decimal from KB up. */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

const LOW = formatBytes(LOW_SPACE_BYTES);

/** A check as a status and a sentence (SYS-05 AC2). */
export function describeCheck(c: FolderCheck): { status: Status; text: string } {
  const free = c.freeBytes === null ? 'free space unknown' : `${formatBytes(c.freeBytes)} free`;
  switch (c.state) {
    case 'ok':
      return { status: 'ok', text: `Ready · ${free}` };
    case 'lowSpace':
      return { status: 'warning', text: `Less than ${LOW} free · ${free}` };
    case 'missing':
      return { status: 'error', text: 'Folder not found. Choose it again, or choose another.' };
    case 'notAFolder':
      return { status: 'error', text: 'This is not a folder. Choose another.' };
    case 'notWritable':
      return { status: 'error', text: 'MotionStudio AI cannot write to this folder. Choose another.' };
  }
}

export const FOLDER_REFUSED: Record<FolderCheck['state'], string> = {
  ok: '',
  lowSpace: '',
  missing: 'That folder was not saved: it no longer exists.',
  notAFolder: 'That folder was not saved: it is not a folder.',
  notWritable: 'That folder was not saved: MotionStudio AI cannot write to it.',
};

const DIALOG_NOT_SET = 'Not set: the dialog starts where your system chooses.';
const FOLDERS: readonly { key: FolderKey; label: string; hint: string; notSet: string }[] = [
  { key: 'projectsFolder', label: 'Projects folder', hint: 'Where the New project and Save As dialogs start.', notSet: DIALOG_NOT_SET },
  { key: 'exportsFolder', label: 'Exports folder', hint: 'Where the export dialog starts.', notSet: DIALOG_NOT_SET },
  { key: 'libraryFolder', label: 'Library folder', hint: 'Where your templates are kept. Changing it does not move templates.', notSet: 'Not set.' },
];

function FolderRow({
  def,
  snapshot,
  check,
  unchecked,
  onChanged,
}: {
  def: (typeof FOLDERS)[number];
  snapshot: SettingsSnapshot;
  /** undefined while checking; null when not set or when usage could not be read (`unchecked`). */
  check: FolderCheck | null | undefined;
  unchecked: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const view = snapshot.settings.storage[def.key];
  const id = `folder-${def.key}`;

  const choose = async () => {
    setBusy(true);
    setMessage(null);
    const r = await chooseSettingsFolder(def.key);
    setBusy(false);
    if (r.kind === 'error') setMessage(r.message);
    else if (r.kind === 'refused') setMessage(FOLDER_REFUSED[r.check.state]);
    if (r.kind !== 'cancelled') onChanged();
  };
  const clear = async () => {
    setMessage(null);
    const err = await clearSettingsFolder(def.key);
    if (err) setMessage(err);
    onChanged();
  };
  const described = view && check ? describeCheck(check) : null;

  return (
    <div role="group" aria-labelledby={`${id}-label`} data-folder={def.key} className="flex flex-wrap items-center gap-12 border-t border-line px-16 py-12 first:border-t-0">
      <div className="flex min-w-0 flex-1 basis-220 flex-col gap-4">
        <span id={`${id}-label`} className="text-body font-medium text-fg">
          {def.label}
        </span>
        <span className="text-label text-fg-2">{def.hint}</span>
        <span className="flex min-w-0 items-start gap-8 text-body">
          <Icon name="open" size={14} className="mt-2 shrink-0 text-fg-3" />
          {view ? (
            <span data-folder-name className="min-w-0 text-fg [overflow-wrap:anywhere]">
              {view.displayName}
            </span>
          ) : (
            <span className="text-fg-3">{def.notSet}</span>
          )}
        </span>
        <span aria-live="polite" className="text-label">
          {described ? (
            <StatusIndicator status={described.status} className="self-start">
              <span data-folder-state={check?.state}>{described.text}</span>
            </StatusIndicator>
          ) : view && unchecked ? (
            <span className="text-fg-3">Not checked: storage could not be measured.</span>
          ) : view && check === undefined ? (
            <span className="text-fg-3">Checking…</span>
          ) : null}
        </span>
        <span role="alert" className="text-label text-error-text">
          {message}
        </span>
      </div>
      <div className="flex items-center gap-8">
        <Button size="sm" busy={busy} onClick={() => void choose()} aria-label={`${view ? 'Change' : 'Choose'} ${def.label.toLowerCase()}`}>
          {view ? 'Change…' : 'Choose…'}
        </Button>
        {view ? (
          <Button size="sm" variant="ghost" onClick={() => void clear()} aria-label={`Clear ${def.label.toLowerCase()}`}>
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function StorageSection({ snapshot }: { snapshot: SettingsSnapshot }) {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  /** The size the confirmation names, fixed when it opens. */
  const [asking, setAsking] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState('');
  const [clearError, setClearError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);

  const refresh = useCallback(async () => {
    const r = await loadStorageUsage();
    if (r.ok) {
      setUsage(r.value);
      setUsageError(null);
    } else setUsageError(r.error.message);
  }, []);
  // Checked again whenever Storage opens or a folder setting changes (SYS-05 AC2).
  const folderKey = FOLDERS.map((f) => snapshot.settings.storage[f.key]?.displayName ?? '').join('|');
  useEffect(() => {
    void refresh();
  }, [refresh, folderKey]);

  /** Closes the confirmation and returns focus to the button that opened it (as ShortcutsSection does). */
  const closeAsk = () => {
    setAsking(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const clear = async () => {
    closeAsk();
    setClearing(true);
    setCleared('');
    setClearError('');
    const r = await clearAppCache();
    setClearing(false);
    if (r.ok) setCleared(`Cache cleared · ${formatBytes(r.value.removedBytes)} freed`);
    else setClearError(r.error.message);
    void refresh();
  };

  const cache = usage?.cacheBytes ?? 0;
  return (
    <section aria-labelledby="settings-section-title" className="flex flex-col gap-12">
      <div>
        <h2 id="settings-section-title" className="text-[1.45em] font-semibold">
          Storage
        </h2>
        <p className="mt-4 text-body text-fg-2">Folders are checked for access and free space when you choose them and each time this page opens.</p>
      </div>

      <div className="flex flex-col gap-10 rounded-lg border border-line bg-card p-14">
        <div className="flex flex-wrap items-center justify-between gap-10">
          <b>Disk usage</b>
          <span className="flex items-center gap-8">
            <span data-usage className={usageError && !usage ? 'text-label text-error-text' : 'text-label text-fg-2'}>
              {usage
                ? `${formatBytes(cache)} of cache · ${usage.freeBytes === null ? 'free space unknown' : `${formatBytes(usage.freeBytes)} free on the app data disk`}`
                : usageError ?? 'Measuring…'}
            </span>
            {usageError ? (
              <Button size="sm" variant="ghost" onClick={() => void refresh()}>
                Try again
              </Button>
            ) : null}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-12">
          <span className="text-body text-fg-2">{cache > 0 ? `${formatBytes(cache)} of cached previews and temporary files.` : 'Cache is empty.'}</span>
          <div className="flex-1" />
          <Button
            ref={trigger}
            size="sm"
            icon="trash"
            busy={clearing}
            {...(cache > 0 ? {} : { disabledReason: 'Cache is already empty' })}
            onClick={() => setAsking(cache)}
          >
            Clear cache…
          </Button>
        </div>
        {asking !== null ? (
          <div
            role="alertdialog"
            aria-label="Clear cache"
            aria-describedby="clear-cache-text"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                closeAsk();
              }
            }}
            className="flex flex-wrap items-center gap-10 rounded-md border border-error-text/50 bg-app px-12 py-10"
          >
            <Icon name="warning" className="text-error-text" />
            <span id="clear-cache-text" className="min-w-220 flex-1 text-body">
              Delete {formatBytes(asking)} of cached previews and temporary files? They are rebuilt as you play. Projects are not affected.
            </span>
            <Button size="sm" autoFocus onClick={closeAsk}>
              Cancel
            </Button>
            <Button size="sm" className="text-error-text" onClick={() => void clear()}>
              Clear cache
            </Button>
          </div>
        ) : null}
        <span role="status" className="text-label text-fg-2">
          {cleared}
        </span>
        <span role="alert" className="text-label text-error-text">
          {clearError}
        </span>
      </div>

      <div aria-label="Folders" role="group" className="overflow-hidden rounded-lg border border-line bg-card">
        {FOLDERS.map((f) => (
          <FolderRow
            key={f.key}
            def={f}
            snapshot={snapshot}
            check={usage ? usage.folders[f.key] : usageError ? null : undefined}
            unchecked={!usage && usageError !== null}
            onChanged={() => void refresh()}
          />
        ))}
      </div>
    </section>
  );
}
