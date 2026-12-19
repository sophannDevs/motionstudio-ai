// Modal dialog (REQ-12 AC2): focus moves in on open, Tab cycles inside, Esc closes (or asks first when
// there are unsaved edits, via onRequestClose), focus returns to the opener.
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconButton } from './IconButton';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  open: boolean;
  title: string;
  /** Called for Esc, the close button and the backdrop. Return false to keep the dialog open. */
  onRequestClose: () => boolean | void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

export function Dialog({ open, title, onRequestClose, children, footer, width = 520 }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
      // Prefer a control in the body or footer over the header's Close button, so its tooltip (shown on focus)
      // does not sit over the content on open; fall back to the first focusable element.
      const inBody = Array.from(d.querySelectorAll<HTMLElement>(FOCUSABLE)).find((el) => !el.closest('header'));
      const first = d.querySelector<HTMLElement>('[data-autofocus]') ?? inBody ?? d.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    } else if (!open && d.open) {
      d.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);

  const requestClose = () => {
    onRequestClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-modal="true"
      style={{ width }}
      className="m-auto max-h-[85vh] rounded-2xl border border-line-strong bg-card p-0 text-fg shadow-dialog"
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Tab' || !ref.current) return;
        const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[hidden]'));
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
      onClick={(e) => {
        if (e.target === ref.current) requestClose();
      }}
    >
      {open ? (
        <div className="flex flex-col">
          <header className="flex h-48 items-center justify-between border-b border-line-subtle px-16">
            <h2 id={titleId} className="text-h2 font-semibold">
              {title}
            </h2>
            <IconButton icon="close" label="Close" onClick={requestClose} />
          </header>
          <div className="overflow-auto px-16 py-16">{children}</div>
          {footer ? <footer className="flex justify-end gap-8 border-t border-line-subtle px-16 py-12">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}
