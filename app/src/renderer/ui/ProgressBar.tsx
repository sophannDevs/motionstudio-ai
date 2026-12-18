// Progress bar (COMPONENT_INVENTORY §29; DS:139-140). Tokens only: the track uses the app background
// (the prototype's #14171D is not a token; DEV-055 Q4), the fill the UI accent, the unknown-progress bar teal.
// A known value sets aria-valuenow; an unknown one leaves it out (indeterminate) and stands still under
// reduced motion.
import { cx } from './cx';

export interface ProgressBarProps {
  /** 0 to 1. Leave it out when progress is unknown. */
  value?: number;
  /** The accessible name, e.g. "Export progress". */
  label: string;
  /** Spoken instead of the percentage, e.g. "42%, encoding". */
  valueText?: string;
  tone?: 'accent' | 'teal';
  size?: 4 | 6;
  className?: string;
}

export function ProgressBar({ value, label, valueText, tone, size = 6, className }: ProgressBarProps) {
  const known = typeof value === 'number' && Number.isFinite(value);
  const pct = known ? Math.round(Math.min(1, Math.max(0, value)) * 100) : 0;
  const fill = (tone ?? (known ? 'accent' : 'teal')) === 'accent' ? 'bg-accent-ui' : 'bg-teal';
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={known ? 0 : undefined}
      aria-valuemax={known ? 100 : undefined}
      aria-valuenow={known ? pct : undefined}
      aria-valuetext={known ? (valueText ?? `${pct}%`) : valueText}
      aria-busy={known ? undefined : true}
      data-component="ProgressBar"
      data-state={known ? 'determinate' : 'indeterminate'}
      className={cx('relative overflow-hidden rounded-full bg-app', size === 4 ? 'h-4' : 'h-6', className)}
    >
      {known ? (
        <div className={cx('h-full rounded-full transition-[width]', fill)} style={{ width: `${pct}%` }} />
      ) : (
        <div className={cx('ms-indeterminate absolute inset-y-0 w-[35%] rounded-full', fill)} />
      )}
    </div>
  );
}
