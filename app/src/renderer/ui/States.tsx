// Empty, error, loading and status states. Status always has an icon and text, never colour alone (DS:405).
import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { cx } from './cx';

export function EmptyState({ icon = 'projects', title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-8 rounded-lg border border-dashed border-line px-24 py-32 text-center">
      <span className="flex h-40 w-40 items-center justify-center rounded-xl bg-raised text-fg-3">
        <Icon name={icon} size={18} />
      </span>
      <h3 className="text-h2 font-semibold text-fg">{title}</h3>
      {children ? <div className="max-w-420 text-body text-fg-2">{children}</div> : null}
      {action ? <div className="mt-8">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-8 rounded-lg border border-error bg-card p-16">
      <div className="flex items-center gap-8 text-error-text">
        <Icon name="warning" />
        <h3 className="text-h2 font-semibold">{title}</h3>
      </div>
      {children ? <div className="text-body text-fg-2">{children}</div> : null}
      {action}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-8 text-fg-2">
      <Icon name="spinner" className="animate-spin" />
      <span>{label}</span>
    </span>
  );
}

export type Status = 'ok' | 'warning' | 'error' | 'neutral';
const STATUS: Record<Status, { icon: IconName; cls: string }> = {
  ok: { icon: 'success', cls: 'text-success-text' },
  warning: { icon: 'warning', cls: 'text-warning-text' },
  error: { icon: 'warning', cls: 'text-error-text' },
  neutral: { icon: 'neutral', cls: 'text-fg-3' },
};

export function StatusIndicator({ status, children, className }: { status: Status; children: ReactNode; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cx('inline-flex items-center gap-6 text-label', s.cls, className)}>
      <Icon name={s.icon} size={13} />
      <span>{children}</span>
    </span>
  );
}
