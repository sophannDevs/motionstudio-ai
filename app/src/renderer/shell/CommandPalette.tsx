// The command palette (SYS-03, REQ-04; DD-24, DD-26; DEC-047 item 9): the headerless, top-anchored 600 px variant
// of main-command-palette.png. It lists the actions that work on this screen and the screens that are built, with
// each action's key text from the registry. It is a modal dialog, so every other shortcut scope is suspended while
// it is open. A screen reader hears the highlighted result and how many results match (DD-26).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { canGoBack, canGoForward, useGo } from '../nav';
import { cx } from '../ui/cx';
import { filterEntries, paletteEntries, shortcuts, type PaletteEntry } from '../shortcuts';
import { useUiStore } from '../state/uiStore';

export function CommandPalette() {
  const open = useUiStore((s) => s.paletteOpen);
  const setOpen = useUiStore((s) => s.setPaletteOpen);
  const go = useGo();
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  // Read when the palette opens: which actions work depends on the screen behind it.
  const entries = useMemo(() => (open ? paletteEntries(shortcuts, { back: canGoBack(), forward: canGoForward() }) : []), [open]);
  const results = useMemo(() => filterEntries(entries, query), [entries, query]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      setQuery('');
      setActive(0);
      d.showModal();
    } else if (!open && d.open) {
      d.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);

  // The highlighted row stays in view when the arrows move past the fold of a long list.
  useEffect(() => {
    if (open) ref.current?.querySelector(`[id="${listId}-${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, listId, results]);

  const run = (entry: PaletteEntry | undefined) => {
    if (!entry) return;
    const from = opener.current;
    setOpen(false);
    // After the dialog has closed and focus has returned, so that an action sees the element it was opened from.
    setTimeout(() => {
      if (entry.kind === 'screen') go(entry.route);
      else if (entry.kind === 'history') go[entry.direction]();
      else shortcuts.run(entry.actionId, from instanceof HTMLElement && from.isConnected ? from : document.activeElement);
    }, 0);
  };

  const move = (delta: number) => {
    if (results.length === 0) return;
    setActive((i) => (i + delta + results.length) % results.length);
  };

  const optionId = (i: number) => `${listId}-${i}`;
  const count = results.length === 0 ? 'No matching commands' : `${results.length} ${results.length === 1 ? 'command matches' : 'commands match'}`;

  return (
    <dialog
      ref={ref}
      aria-label="Command palette"
      aria-modal="true"
      className="mx-auto mt-[12vh] w-[600px] max-w-[calc(100vw-32px)] rounded-xl border border-line-strong bg-card p-0 text-fg shadow-dialog backdrop:bg-black/40"
      onCancel={(e) => {
        e.preventDefault();
        setOpen(false);
      }}
      onClick={(e) => {
        if (e.target === ref.current) setOpen(false);
      }}
    >
      {open ? (
        <div className="flex flex-col">
          <div className="flex h-48 items-center gap-8 border-b border-line-subtle px-16">
            <input
              data-autofocus
              autoFocus
              role="combobox"
              aria-label="Type a command or screen"
              aria-expanded={results.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={results.length > 0 ? optionId(active) : undefined}
              placeholder="Type a command or screen…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0); // in the same update, so aria-activedescendant never points at a row that is gone
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return; // an IME is choosing text: Enter and arrows are its own
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  move(1);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  move(-1);
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  run(results[active]);
                }
              }}
              className="min-w-0 flex-1 bg-transparent text-body text-fg outline-none placeholder:text-fg-3"
            />
            <kbd className="rounded border border-line px-6 text-caption text-fg-3" aria-hidden="true">
              Esc
            </kbd>
          </div>
          <ul id={listId} role="listbox" aria-label="Commands" className="max-h-[50vh] overflow-auto p-4">
            {results.map((r, i) => (
              <li
                key={r.key}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                aria-setsize={results.length}
                aria-posinset={i + 1}
                onMouseMove={() => i !== active && setActive(i)}
                onClick={() => run(r)}
                className={cx('flex h-32 cursor-pointer items-center gap-12 rounded-md px-12 text-body', i === active ? 'bg-selected text-fg' : 'text-fg-2')}
              >
                <span className="min-w-0 flex-1 truncate" title={r.label}>
                  {r.label}
                </span>
                <span className="text-caption text-fg-3">{r.hint}</span>
                {r.keys ? (
                  <kbd aria-label={r.spoken} className="rounded border border-line px-6 text-caption text-fg-2">
                    {r.keys}
                  </kbd>
                ) : null}
              </li>
            ))}
          </ul>
          {results.length === 0 ? <p className="px-16 py-16 text-body text-fg-3">No matching commands or screens.</p> : null}
          <div role="status" className="sr-only">
            {count}
          </div>
          <footer className="flex h-32 items-center gap-12 border-t border-line-subtle px-16 text-caption text-fg-3" aria-hidden="true">
            <span>↑↓ choose</span>
            <span>Enter runs</span>
            <span>Esc closes</span>
          </footer>
        </div>
      ) : null}
    </dialog>
  );
}
