// Action menu (REQ-12 AC2): focus moves to the first item, Up/Down/Home/End move between items, Esc,
// Tab and a click outside close it, and focus returns to the button that opened it.
import { useEffect, useRef } from 'react';
import { cx } from './cx';

export interface MenuItem {
  label: string;
  hint?: string;
  run: () => void;
}

export function Menu({ label, items, onClose, className }: { label: string; items: MenuItem[]; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(opener instanceof Node && opener.contains(e.target as Node))) onClose();
    };
    document.addEventListener('mousedown', outside);
    return () => {
      document.removeEventListener('mousedown', outside);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [onClose]);

  const move = (e: React.KeyboardEvent) => {
    const els = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      els[(n + els.length) % els.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(els.length - 1);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <ul ref={ref} role="menu" aria-label={label} onKeyDown={move} className={cx('z-40 w-200 rounded-lg border border-line-strong bg-card py-4 shadow-menu', className)}>
      {items.map((i) => (
        <li key={i.label} role="none">
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="flex h-30 w-full items-center justify-between px-12 text-body text-fg-2 hover:bg-raised hover:text-fg focus:bg-raised focus:text-fg focus:outline-none"
            onClick={() => {
              onClose();
              i.run();
            }}
          >
            {i.label}
            {i.hint ? <span className="text-label text-fg-muted">{i.hint}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
