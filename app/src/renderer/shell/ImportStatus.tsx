// What an import shows (ASSET-05, DEV-240; DD-36): the count with Stop while it runs, beside the button that started
// it, and the list of refused files, which stays until it is closed. The work itself is in state/importFiles.ts.
import { useLayoutEffect, useRef } from 'react';
import { Button, Dialog, ProgressBar } from '../ui';
import { cx } from '../ui/cx';
import { useImportStore } from '../state/importFiles';
import { undoCommand } from '../state/projectActions';

/** Put on the button that starts an import: focus goes back to it when a focused Stop button disappears. */
export const IMPORT_START = { 'data-import-start': '' };

const text = (p: { done: number; total: number }) => `Importing ${p.done} of ${p.total}`;

/** `stacked`: for a narrow panel, with the bar on a line of its own. One file is imported without a count. */
export function ImportProgress({ className, stacked = false }: { className?: string; stacked?: boolean }) {
  const running = useImportStore((s) => (s.progress?.total ?? 0) > 1);
  // Spoken at the start and at each quarter, so that a long import does not talk all the time. Always on the page,
  // because a region that appears together with its text may not be read.
  const spoken = useImportStore((s) => {
    const p = s.progress;
    if (!p || p.total <= 1) return '';
    const quarter = Math.floor((p.done / p.total) * 4) / 4;
    return quarter === 0 ? `Importing ${p.total} files` : `Importing, ${quarter * 100}% done`;
  });
  return (
    <>
      <p role="status" className="sr-only">
        {spoken}
      </p>
      {running ? <Running stacked={stacked} {...(className ? { className } : {})} /> : null}
    </>
  );
}

function Running({ className, stacked }: { className?: string; stacked: boolean }) {
  const p = useImportStore((s) => s.progress);
  const stop = useImportStore((s) => s.stop);
  const box = useRef<HTMLDivElement>(null);
  // Before Stop leaves the page, so that a dialog opening in the same moment gives the focus back to the right place.
  useLayoutEffect(() => {
    const el = box.current;
    return () => {
      if (el?.contains(document.activeElement)) [...document.querySelectorAll<HTMLElement>('[data-import-start]')].at(-1)?.focus();
    };
  }, []);
  if (!p) return null;
  return (
    <div ref={box} className={cx('flex items-center gap-x-12 gap-y-6', stacked && 'flex-wrap', className)}>
      <span className={cx('text-label text-fg-2', stacked ? 'flex-1' : 'shrink-0')}>{text(p)}</span>
      <ProgressBar className={stacked ? 'order-last w-full' : 'min-w-0 flex-1'} label="Import progress" value={p.done / p.total} valueText={text(p)} />
      <Button size="sm" busy={p.stopping} onClick={stop}>
        {p.stopping ? 'Stopping…' : 'Stop'}
      </Button>
    </div>
  );
}

/** Mounted once for each layout, with the other app-wide dialogs. */
export function ImportReportHost() {
  const report = useImportStore((s) => s.report);
  const close = useImportStore((s) => s.closeReport);
  return (
    <Dialog
      open={report !== null}
      title={report?.title ?? ''}
      width={560}
      onRequestClose={close}
      footer={
        <>
          {report?.undo != null ? (
            <Button
              icon="undo"
              onClick={() => {
                close();
                undoCommand(report.undo!);
              }}
            >
              Undo the import
            </Button>
          ) : null}
          {report?.again ? (
            <Button
              onClick={() => {
                close();
                report.again?.();
              }}
            >
              Import copies anyway
            </Button>
          ) : null}
          <Button variant="primary" data-autofocus onClick={close}>
            Close
          </Button>
        </>
      }
    >
      <p className="pb-8 text-body text-fg-2">{report?.refused.length === 1 ? 'This file was not imported:' : `These ${report?.refused.length ?? 0} files were not imported:`}</p>
      {/* Focusable, so the keyboard can scroll a long list. */}
      <ul aria-label="Files not imported" tabIndex={0} className="flex max-h-[320px] flex-col gap-6 overflow-y-auto rounded-md border border-line-subtle bg-app p-10">
        {report?.refused.map((f, i) => (
          <li key={i} className="break-words text-label text-fg-2">
            <span className="font-semibold text-fg">{f.name}</span>: {f.reason}
          </li>
        ))}
      </ul>
      {report?.notes.map((n) => (
        <p key={n} className="break-words pt-8 text-label text-fg-2">
          {n}
        </p>
      ))}
    </Dialog>
  );
}
