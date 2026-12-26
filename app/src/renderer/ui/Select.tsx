// Select (COMPONENT_INVENTORY §15; DS:24 `.inp`). A typed wrapper around the native <select>, which
// brings the keyboard (↑/↓, Home/End, type-ahead, Enter, Esc) and screen-reader roles with it. 28 px high,
// tokens only. Values are strings or numbers; the DOM value is String(value), so existing values,
// tests and Playwright's selectOption(value) keep working, and onChange gives back the option's own type.
// A disabled reason works as in Button: the control stays focusable (aria-disabled), says why, and cannot
// be changed (DS:267, DS:476). The custom Listbox is out of scope (DEV-055 plan).
import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cx } from './cx';
import { Tooltip } from './Tooltip';

export type SelectValue = string | number;

export interface SelectOption<T extends SelectValue> {
  value: T;
  label: string;
  disabled?: boolean;
}

type Native = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'defaultValue' | 'onChange' | 'children' | 'multiple'>;

export interface SelectProps<T extends SelectValue> extends Native {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** When set, the select cannot be changed and this text explains why. */
  disabledReason?: string;
  /** The 26 px size for tight rows (TK controlSizes.sm); 28 px without it. */
  compact?: boolean;
}

/** Keys that would open the list or change the value. Tab and Esc still work. */
const CHANGE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', ' ']);

function SelectInner<T extends SelectValue>({ value, options, onChange, disabledReason, compact, className, onKeyDown, onMouseDown, ...rest }: SelectProps<T>, ref: React.ForwardedRef<HTMLSelectElement>) {
  const unavailable = Boolean(disabledReason);
  const known = options.some((o) => String(o.value) === String(value));
  const el = (
    <select
      ref={ref}
      {...rest}
      value={known ? String(value) : ''}
      aria-disabled={unavailable || undefined}
      data-component="Select"
      onChange={(e) => {
        if (unavailable) return;
        const o = options.find((x) => String(x.value) === e.target.value);
        if (o && !o.disabled) onChange(o.value);
      }}
      onMouseDown={(e) => {
        if (unavailable) e.preventDefault();
        onMouseDown?.(e);
      }}
      onKeyDown={(e) => {
        if (unavailable && (CHANGE_KEYS.has(e.key) || e.key.length === 1)) e.preventDefault();
        onKeyDown?.(e);
      }}
      className={cx(
        'min-w-0 rounded-md border border-line bg-app text-fg hover:border-line-strong',
        compact ? 'h-26 px-4 text-label' : 'h-28 px-9 text-ctl-md',
        (unavailable || rest.disabled) && 'cursor-not-allowed opacity-[var(--disabled-opacity)] hover:border-line',
        className,
      )}
    >
      {known ? null : <option value="" disabled hidden />}
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
  return disabledReason ? <Tooltip text={disabledReason} alsoDescribedBy={rest['aria-describedby']}>{el}</Tooltip> : el;
}

export const Select = forwardRef(SelectInner) as <T extends SelectValue>(props: SelectProps<T> & { ref?: React.Ref<HTMLSelectElement> }) => ReturnType<typeof SelectInner>;
