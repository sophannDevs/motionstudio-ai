// The app's one toast host (SYS-04; REQ-06 AC1, AC3; DEV-058). Mounted once, in the root layout, so every
// screen shows toasts the same way. It is the only reader of the toast list (a test checks this).
// - Placement and parts follow the prototype (Main:~665-671): bottom-centre, a status edge, an icon, the
//   kind label for warnings and errors ("Warning:", "Error:"; Main:~1227), one action and Dismiss. A toast with
//   Undo may have an action too: "Added 5 pictures to Alex" has Undo and Open Alex (P16A_IMPORT_UI_PROPOSAL §2).
// - Two live regions are always mounted, so screen readers hear the first toast too: errors go to
//   role="alert" (assertive), the others to role="status" (polite) (REQ-06 AC3; INTERACTION_SPEC §13).
// - The countdown starts when the toast is shown and pauses while the pointer or keyboard focus is on it.
// - Colours are tokens only (index.css): the prototype's light, inverted surface has no tokens, so the
//   toast keeps the card surface (as built; DEV-058 record).
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { cx } from './cx';
import { toastDuration, useToastStore, type Toast, type ToastTone } from '../state/toastStore';
import { undoCommand } from '../state/projectActions';

const TONE: Record<ToastTone, { icon: IconName; text: string; edge: string; label: string }> = {
  info: { icon: 'info', text: 'text-accent-text', edge: 'border-l-accent-ui', label: '' },
  success: { icon: 'success', text: 'text-success-text', edge: 'border-l-success', label: '' },
  warning: { icon: 'warning', text: 'text-warning-text', edge: 'border-l-warning', label: 'Warning:' },
  error: { icon: 'warning', text: 'text-error-text', edge: 'border-l-error', label: 'Error:' },
};

function ToastCard({ t }: { t: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  const [held, setHeld] = useState(false);
  const ms = toastDuration(t);
  useEffect(() => {
    if (ms === null || held) return;
    const h = setTimeout(() => dismiss(t.id), ms);
    return () => clearTimeout(h);
  }, [t.id, ms, held, dismiss]);
  const tone = TONE[t.tone];
  const actions = [...(t.undo !== undefined ? [{ label: 'Undo', run: () => undoCommand(t.undo as number) }] : []), ...(t.action ? [t.action] : [])];
  return (
    <div
      data-toast={t.id}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className={cx(
        'pointer-events-auto flex max-w-[min(680px,90vw)] items-start gap-10 rounded-lg border border-l-4 border-line-strong bg-card py-6 pl-12 pr-6 shadow-menu',
        tone.edge,
      )}
    >
      <Icon name={tone.icon} className={cx('mt-4 shrink-0', tone.text)} />
      <div className="min-w-0 flex-1 py-2">
        <p className="break-words text-body font-medium text-fg">
          {tone.label ? <b className={cx('font-semibold', tone.text)}>{tone.label} </b> : null}
          {t.title}
        </p>
        {t.detail ? <p className="whitespace-pre-line break-words text-label text-fg-2">{t.detail}</p> : null}
      </div>
      {actions.map((action) => (
        <Button
          key={action.label}
          size="sm"
          variant="ghost"
          className="font-bold text-accent-text"
          onClick={() => {
            dismiss(t.id);
            action.run();
          }}
        >
          {/* "Open " and a long name must leave room for the message. */}
          <span className="max-w-200 truncate">{action.label}</span>
        </Button>
      ))}
      <IconButton icon="close" label="Dismiss" onClick={() => dismiss(t.id)} />
    </div>
  );
}

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const error = toasts.find((t) => t.tone === 'error');
  const other = toasts.find((t) => t.tone !== 'error');
  return (
    <section aria-label="Notifications" className="pointer-events-none fixed bottom-44 left-1/2 z-[var(--z-toast)] flex -translate-x-1/2 flex-col items-center gap-8">
      <div role="alert" aria-live="assertive" aria-atomic="true">
        {error ? <ToastCard key={error.id} t={error} /> : null}
      </div>
      <div role="status" aria-live="polite" aria-atomic="true">
        {other ? <ToastCard key={other.id} t={other} /> : null}
      </div>
    </section>
  );
}
