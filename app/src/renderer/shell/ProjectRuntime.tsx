// App-wide pieces that work for the open project: toasts, confirmations, the recovery offer, the quit
// guard (IPC-86), autosave (PROJ-04) and the M1 keyboard shortcuts (the full registry is DEV-057).
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Dialog, Icon, IconButton, type IconName } from '../ui';
import { cx } from '../ui/cx';
import { useToastStore, type ToastTone } from '../state/toastStore';
import { ask, useConfirmStore } from '../state/confirmStore';
import { useProjectStore } from '../state/projectStore';
import { useUiStore } from '../state/uiStore';
import { watchTasks } from '../state/taskStore';
import { autosaveTick, discardRecovery, redo, restoreRecovery, saveProject, undo } from '../state/projectActions';

const TONE: Record<ToastTone, { icon: IconName; cls: string }> = {
  info: { icon: 'info', cls: 'text-fg-2' },
  success: { icon: 'success', cls: 'text-success-text' },
  warning: { icon: 'warning', cls: 'text-warning-text' },
  error: { icon: 'warning', cls: 'text-error-text' },
};

function ToastItem({ id }: { id: number }) {
  const t = useToastStore((s) => s.toasts.find((x) => x.id === id));
  const dismiss = useToastStore((s) => s.dismiss);
  // The countdown pauses while the pointer or keyboard focus is on the toast, so its action stays reachable.
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!t || t.timeout === 0 || held) return;
    const h = setTimeout(() => dismiss(id), t.timeout);
    return () => clearTimeout(h);
  }, [t, id, dismiss, held]);
  if (!t) return null;
  const tone = TONE[t.tone];
  return (
    <div
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="flex w-360 items-start gap-10 rounded-lg border border-line-strong bg-card px-12 py-10 shadow-menu">
      <Icon name={tone.icon} className={cx('mt-2 shrink-0', tone.cls)} />
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold text-fg">{t.title}</p>
        {t.detail ? <p className="whitespace-pre-line break-words text-label text-fg-2">{t.detail}</p> : null}
      </div>
      {t.action ? (
        <Button
          size="sm"
          onClick={() => {
            t.action?.run();
            dismiss(id);
          }}
        >
          {t.action.label}
        </Button>
      ) : null}
      <IconButton icon="close" label="Dismiss" onClick={() => dismiss(id)} />
    </div>
  );
}

function ToastHost() {
  const ids = useToastStore((s) => s.toasts.map((t) => t.id).join(','));
  return (
    <div role="region" aria-label="Notifications" aria-live="polite" className="pointer-events-auto fixed bottom-16 right-16 z-50 flex flex-col gap-8">
      {ids
        .split(',')
        .filter(Boolean)
        .map((id) => (
          <ToastItem key={id} id={Number(id)} />
        ))}
    </div>
  );
}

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

function isTyping(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

export function ProjectRuntime() {
  const navigate = useNavigate();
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
      const s = useProjectStore.getState().save.kind;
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

  // Shortcuts: Ctrl/Cmd+S save, Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z or Ctrl+Y redo, Ctrl/Cmd+O open, Ctrl/Cmd+N new.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 's' && !e.shiftKey) {
        e.preventDefault();
        void saveProject();
      } else if (k === 'o') {
        e.preventDefault();
        navigate('/home?open=1');
      } else if (k === 'n') {
        e.preventDefault();
        navigate('/home?new=1');
      } else if (!isTyping(e.target) && ((k === 'z' && e.shiftKey) || k === 'y')) {
        e.preventDefault();
        redo();
      } else if (!isTyping(e.target) && k === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  return (
    <>
      <ToastHost />
      <ConfirmHost />
      <RecoveryPrompt />
    </>
  );
}
