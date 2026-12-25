// App-wide pieces that work for the open project: confirmations, the recovery offer, the quit
// guard (IPC-86), autosave (PROJ-04) and the M1 keyboard shortcuts (the full registry is DEV-057).
import { useEffect } from 'react';
import { useGo } from '../nav';
import { confirmLeave } from '../nav/guard';

import { Button, Dialog } from '../ui';
import { ask, useConfirmStore } from '../state/confirmStore';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { watchTasks } from '../state/taskStore';
import { useImportStore } from '../state/importFiles';
import { useShortcuts } from '../shortcuts';
import { CommandPalette } from './CommandPalette';
import { ImportReportHost } from './ImportStatus';
import { autosaveTick, discardRecovery, redo, restoreRecovery, saveProject, undo } from '../state/projectActions';

function ConfirmHost() {
  const current = useConfirmStore((s) => s.current);
  const answer = useConfirmStore((s) => s.answer);
  return (
    <Dialog
      open={current !== null}
      title={current?.title ?? ''}
      width={440}
      onRequestClose={() => answer('cancel')}
      footer={current?.buttons.map((b, i) => (
        <Button key={b.value} variant={b.variant ?? 'secondary'} onClick={() => answer(b.value)} {...(i === current.buttons.length - 1 ? { 'data-autofocus': true } : {})}>
          {b.label}
        </Button>
      ))}
    >
      <p className="text-body text-fg-2">{current?.body}</p>
    </Dialog>
  );
}

function RecoveryPrompt() {
  const at = useProjectStore((s) => s.recoveryAt);
  const name = useProjectStore((s) => s.doc?.project.name);
  return (
    <Dialog
      open={at !== null}
      title="Recover unsaved changes?"
      width={460}
      onRequestClose={() => false}
      footer={
        <>
          <Button onClick={() => void discardRecovery()}>Discard</Button>
          <Button variant="primary" data-autofocus onClick={() => void restoreRecovery()}>
            Recover
          </Button>
        </>
      }
    >
      <p className="text-body text-fg-2">
        “{name}” was not closed normally. Changes from {at ? new Date(at).toLocaleString() : ''} were kept and can be recovered.
      </p>
    </Dialog>
  );
}

export function ProjectRuntime() {
  const go = useGo();
  const autosaveSeconds = useUiStore((s) => s.appInfo?.autosaveSeconds ?? 120);
  const hasProject = useProjectStore((s) => s.projectId !== null);

  // Autosave (PROJ-04): a recovery snapshot on the interval, only when the document changed.
  useEffect(() => {
    if (!hasProject) return;
    const h = setInterval(() => void autosaveTick(), autosaveSeconds * 1000);
    return () => clearInterval(h);
  }, [hasProject, autosaveSeconds]);

  // The task mirror (TASK-01): snapshots from main for as long as the app runs.
  useEffect(() => watchTasks(), []);

  // Quit guard (IPC-86): main asks before closing a window with an open project.
  useEffect(() => {
    const off = window.msApi?.app.onBeforeQuit(async (e) => {
      let proceed = true;
      if ((e.tasks ?? 0) > 0) {
        const n = e.tasks ?? 0;
        const choice = await ask({
          title: n === 1 ? 'An export is still running' : `${n} tasks are still running`,
          body: 'Closing cancels them, and their partial files are removed.',
          buttons: [
            { label: 'Keep working', value: 'cancel', variant: 'ghost' },
            { label: 'Cancel and close', value: 'close', variant: 'primary' },
          ],
        });
        if (choice !== 'close') {
          await window.msApi?.app.quit({ proceed: false });
          return;
        }
      }
      // An import joins the project only when it ends (DEV-240), so closing now would lose it without a word.
      if (useImportStore.getState().progress) {
        const choice = await ask({
          title: 'An import is still running',
          body: 'If you close now, nothing from it is added to the project. Your own files are not touched.',
          buttons: [
            { label: 'Keep working', value: 'cancel', variant: 'ghost' },
            { label: 'Close anyway', value: 'close', variant: 'primary' },
          ],
        });
        if (choice !== 'close') {
          await window.msApi?.app.quit({ proceed: false });
          return;
        }
      }
      // Work a screen has not put in the project yet; saving would not keep it.
      if (!(await confirmLeave())) {
        await window.msApi?.app.quit({ proceed: false });
        return;
      }
      // Read here, after the questions: an import may have finished while one was open.
      const s = useProjectStore.getState().save.kind;
      if (s === 'unsaved' || s === 'failed' || s === 'saving') {
        const choice = await ask({
          title: 'Save changes before closing?',
          body: 'The open project has unsaved changes. If you do not save, they are lost.',
          buttons: [
            { label: 'Cancel', value: 'cancel', variant: 'ghost' },
            { label: "Don't save", value: 'discard' },
            { label: 'Save', value: 'save', variant: 'primary' },
          ],
        });
        proceed = choice === 'discard' || (choice === 'save' && (await saveProject()));
        // Changes the user chose not to save are not offered again as a recovery.
        const projectId = useProjectStore.getState().projectId;
        if (choice === 'discard' && projectId) await window.msApi?.project.recovery.discard({ projectId });
      }
      await window.msApi?.app.quit({ proceed });
    });
    return () => off?.();
  }, []);

  // File, history and app shortcuts, through the registry so that Settings can rebind them (SYS-03).
  useShortcuts({
    'project.save': () => void saveProject(),
    'project.open': () => void go({ to: 'home', open: true }),
    'project.new': () => void go({ to: 'home', create: true }),
    'edit.undo': () => undo(),
    'edit.redo': () => redo(),
    'app.settings': () => void go({ to: 'settings' }),
    'app.palette': () => useUiStore.getState().setPaletteOpen(true),
  });

  return (
    <>
      <ConfirmHost />
      <RecoveryPrompt />
      <ImportReportHost />
      <CommandPalette />
    </>
  );
}
