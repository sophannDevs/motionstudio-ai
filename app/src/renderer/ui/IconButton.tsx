// 28 x 28 icon-only button, radius 6, 15 px icon; aria-label and tooltip required (TK controlSizes.icon).
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cx } from './cx';
import { Icon, type IconName } from './Icon';
import { Tooltip } from './Tooltip';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  icon: IconName;
  label: string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton({ icon, label, className, type = 'button', ...rest }, ref) {
  return (
    <Tooltip text={label}>
      <button
        ref={ref}
        type={type}
        aria-label={label}
        data-size="icon"
        {...rest}
        className={cx(
          'inline-flex h-28 w-28 shrink-0 items-center justify-center rounded-md text-fg-3 hover:bg-raised hover:text-fg disabled:opacity-[var(--disabled-opacity)]',
          className,
        )}
      >
        <Icon name={icon} />
      </button>
    </Tooltip>
  );
});
