// Tabs with ←, →, Home and End (REQ-12 AC5; DESIGN_SYSTEM.md §4). Roving tabindex; selection follows focus.
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from './cx';

export interface TabItem {
  id: string;
  label: string;
  panel: ReactNode;
}

export function Tabs({ items, value, onChange, label }: { items: TabItem[]; value: string; onChange: (id: string) => void; label: string }) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, items.findIndex((t) => t.id === value));

  const move = (i: number) => {
    const n = items.length;
    const next = ((i % n) + n) % n;
    const item = items[next];
    if (!item) return;
    onChange(item.id);
    refs.current[next]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowRight: () => move(index + 1),
      ArrowLeft: () => move(index - 1),
      Home: () => move(0),
      End: () => move(items.length - 1),
    };
    const act = keys[e.key];
    if (act) {
      e.preventDefault();
      act();
    }
  };

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex gap-4 border-b border-line-subtle" onKeyDown={onKey}>
        {items.map((t, i) => {
          const selected = i === index;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="tab"
              type="button"
              id={`${base}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              data-size="sm"
              onClick={() => onChange(t.id)}
              className={cx(
                '-mb-px h-26 border-b-2 px-10 text-ctl-sm',
                selected ? 'border-accent-ui text-fg' : 'border-transparent text-fg-3 hover:text-fg',
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {items.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`${base}-panel-${t.id}`} aria-labelledby={`${base}-tab-${t.id}`} hidden={i !== index} tabIndex={0} className="pt-12">
          {t.panel}
        </div>
      ))}
    </div>
  );
}
