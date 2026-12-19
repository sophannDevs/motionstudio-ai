// Button heights 26 / 28 / 32 only (TK controlSizes; DESIGN_SYSTEM.md §4). A disabled control with a
// reason stays focusable (aria-disabled) so keyboard users can reach the reason (DS:267, DS:476).
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from './cx';
import { Icon, type IconName } from './Icon';
import { Tooltip } from './Tooltip';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'teal';

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-26 px-10 text-ctl-sm gap-6',
  md: 'h-28 px-12 text-ctl-md gap-6',
  lg: 'h-32 px-14 text-body gap-8',
};
const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-fg border border-accent hover:bg-accent-ui',
  secondary: 'bg-raised text-fg border border-line-strong hover:bg-selected',
  ghost: 'bg-transparent text-fg-2 border border-transparent hover:bg-raised hover:text-fg',
  teal: 'bg-card text-teal border border-line-strong hover:bg-raised',
};

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  size?: ButtonSize;
  variant?: ButtonVariant;
  icon?: IconName;
  busy?: boolean;
  /** When set, the button is disabled and this text explains why. */
  disabledReason?: string | undefined;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { size = 'md', variant = 'secondary', icon, busy = false, disabledReason, className, onClick, children, type = 'button', ...rest },
  ref,
) {
  const unavailable = Boolean(disabledReason) || busy;
  const btn = (
    <button
      ref={ref}
      type={type}
      {...rest}
      aria-disabled={unavailable || undefined}
      aria-busy={busy || undefined}
      data-size={size}
      onClick={(e) => {
        if (unavailable) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      className={cx(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md font-medium transition-colors',
        SIZE[size],
        VARIANT[variant],
        unavailable && 'cursor-not-allowed opacity-[var(--disabled-opacity)] hover:bg-[inherit]',
        className,
      )}
    >
      {busy ? <Icon name="spinner" className="animate-spin" /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
  return disabledReason ? <Tooltip text={disabledReason}>{btn}</Tooltip> : btn;
});
