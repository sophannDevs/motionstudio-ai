// A hover and focus tooltip; Esc hides it. The trigger is described by the tooltip text.
import { cloneElement, useId, useState, type ReactElement } from 'react';

/** `alsoDescribedBy`: the id of a description of the control that is read before the tooltip's text. */
export function Tooltip({ text, children, side = 'bottom', alsoDescribedBy }: { text: string; children: ReactElement<Record<string, unknown>>; side?: 'bottom' | 'right'; alsoDescribedBy?: string | undefined }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const show = () => setOpen(true);
  const hide = () => setOpen(false);
  const trigger = cloneElement(children, { 'aria-describedby': alsoDescribedBy ? `${alsoDescribedBy} ${id}` : id });
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key === 'Escape') hide();
      }}
    >
      {trigger}
      <span
        role="tooltip"
        id={id}
        hidden={!open}
        className={
          'pointer-events-none absolute z-[var(--z-menu)] w-max max-w-260 rounded-md border border-line-strong bg-raised px-8 py-4 text-label text-fg shadow-menu ' +
          (side === 'bottom' ? 'left-1/2 top-full mt-6 -translate-x-1/2' : 'left-full top-1/2 ml-6 -translate-y-1/2')
        }
      >
        {text}
      </span>
    </span>
  );
}
