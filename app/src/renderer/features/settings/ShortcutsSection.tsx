// Settings › Keyboard shortcuts (SCR-13; REQ-04; DEV-059 with DEV-057's rules, DEC-047). The design's table
// (design/screenshots/1440x900/settings-shortcuts.png): Action, Category and Shortcut columns, a Custom label,
// Reset per row and "Not set"; search and category chips; recording a new shortcut with Esc to cancel; the
// conflict row with Cancel focused and Replace; the reserved-key message (DD-23); Reset all with a confirmation;
// Import and Export disabled with a reason (IPC-73 is not in M8). Fixed actions are listed read-only.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { SettingsSnapshot } from '../../../shared/schema';
import {
  SHORTCUT_ACTIONS,
  SHORTCUT_CATEGORIES,
  bindingSpoken,
  bindingText,
  chordFromKey,
  conflictsWith,
  effectiveBindings,
  formatBinding,
  isReservedBinding,
  parseBinding,
  type ActionId,
  type Binding,
  type ShortcutCategory,
} from '../../../shared/shortcuts';
import { IS_MAC } from '../../shortcuts/platform';
import { resetAllShortcuts, saveShortcuts, type ShortcutOverrides } from '../../state/settingsStore';
import { toast } from '../../state/toastStore';
import { Button, Icon } from '../../ui';
import { cx } from '../../ui/cx';

/** Keys kept in their own controls (DEC-047 item 7, owner decision of 2026-12-15 for the Alt+arrow ones). */
const LOCAL_KEYS = [
  { what: 'Cancel a drag on the canvas', keys: 'Esc', spoken: 'Escape' },
  { what: 'Move between layers, open and close a group', keys: '↑ ↓ ← →', spoken: 'Arrow keys' },
  { what: 'Move the selected layer forward or backward (layer list)', keys: 'Alt+↑ / Alt+↓', spoken: 'Alt plus Up arrow, or Alt plus Down arrow' },
  { what: 'Move the focused clip or keyframe by a frame, with Shift by a second (timeline)', keys: 'Alt+← / Alt+→', spoken: 'Alt plus Left arrow, or Alt plus Right arrow' },
  { what: 'Rename a layer', keys: 'F2 / Enter', spoken: 'F2, or Enter' },
] as const;

const IDS = Object.keys(SHORTCUT_ACTIONS) as ActionId[];
const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'OS']);
const GRID = 'grid grid-cols-[1fr_110px_220px_120px] items-center gap-12 px-16';

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Overrides only (DATABASE_SCHEMA §5.1): an action back on its defaults is dropped. */
function normalize(o: ShortcutOverrides): ShortcutOverrides {
  const out: ShortcutOverrides = {};
  for (const id of Object.keys(o) as ActionId[]) {
    const list = o[id];
    if (list !== undefined && !sameList(list, SHORTCUT_ACTIONS[id].defaults)) out[id] = list;
  }
  return out;
}

const listText = (bindings: readonly Binding[]) => (bindings.length === 0 ? 'no shortcut' : bindings.map(bindingText).join(' or '));
const names = (ids: readonly ActionId[]) => ids.map((o) => `“${SHORTCUT_ACTIONS[o].label}”`).join(' and ');

/** One binding as key caps, read as one name (DD-26). */
function KeyCaps({ binding }: { binding: Binding }) {
  const c = parseBinding(binding);
  if (!c) return null;
  const parts = [c.mod ? 'Ctrl' : '', c.alt ? 'Alt' : '', c.shift ? 'Shift' : '', bindingText(c.code)].filter(Boolean);
  return (
    <span className="inline-flex items-center gap-3">
      {parts.map((p, i) => (
        <kbd key={i} aria-hidden="true" className="inline-flex h-22 min-w-22 items-center justify-center rounded-sm border border-line bg-raised px-6 font-sans text-label font-semibold text-fg">
          {p}
        </kbd>
      ))}
      <span className="sr-only">{bindingSpoken(binding)}</span>
    </span>
  );
}

function Keys({ bindings }: { bindings: readonly Binding[] }) {
  if (bindings.length === 0) return <span className="text-label text-fg-3">Not set</span>;
  return (
    <span className="flex flex-wrap items-center gap-6">
      {bindings.map((b, i) => (
        <span key={b} className="inline-flex items-center gap-6">
          {i > 0 ? <span className="text-label text-fg-3">or</span> : null}
          <KeyCaps binding={b} />
        </span>
      ))}
    </span>
  );
}

interface Conflict {
  id: ActionId;
  /** The bindings the action would take. */
  take: readonly Binding[];
  /** Each other action and the binding it would lose. */
  others: readonly ActionId[];
  clash: Binding;
  /** A reset to the defaults rather than a new key. */
  reset: boolean;
}

export function ShortcutsSection({ snapshot }: { snapshot: SettingsSnapshot }) {
  const overrides = snapshot.settings.shortcuts as ShortcutOverrides;
  const bindings = useMemo(() => effectiveBindings(SHORTCUT_ACTIONS, overrides), [overrides]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ShortcutCategory>('All');
  const [recording, setRecording] = useState<{ id: ActionId; message?: string } | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const editRefs = useRef(new Map<ActionId, HTMLButtonElement | null>());
  const recordRef = useRef<HTMLButtonElement | null>(null);
  const resetAllRef = useRef<HTMLButtonElement | null>(null);

  const custom = IDS.filter((id) => Object.hasOwn(overrides, id) && !SHORTCUT_ACTIONS[id].fixed);
  const q = query.trim().toLowerCase();
  const rows = IDS.filter((id) => {
    const a = SHORTCUT_ACTIONS[id];
    if (category !== 'All' && a.category !== category) return false;
    if (!q) return true;
    return `${a.label} ${a.category} ${bindings[id].map(bindingText).join(' ')}`.toLowerCase().includes(q);
  });

  useEffect(() => {
    if (recording) recordRef.current?.focus();
  }, [recording]);

  const refocus = (id: ActionId) => window.setTimeout(() => editRefs.current.get(id)?.focus(), 0);
  const closeConfirm = () => {
    setConfirmReset(false);
    window.setTimeout(() => resetAllRef.current?.focus(), 0);
  };

  async function apply(next: ShortcutOverrides, title: string, undo?: ShortcutOverrides) {
    const refused = await saveShortcuts(normalize(next));
    if (refused) {
      toast({ tone: 'error', title: 'The shortcut could not be saved', detail: refused });
      return;
    }
    toast(undo ? { tone: 'success', title, action: { label: 'Undo', run: () => void saveShortcuts(undo) } } : { tone: 'success', title });
  }

  function onRecordKey(e: ReactKeyboardEvent<HTMLButtonElement>, id: ActionId) {
    if (e.key === 'Tab') return; // Tab leaves; the blur ends recording
    e.preventDefault();
    e.stopPropagation(); // no other shortcut runs while a key is being recorded
    if (e.key === 'Escape') {
      setRecording(null);
      refocus(id);
      return;
    }
    if (MODIFIER_KEYS.has(e.key) || e.nativeEvent.isComposing || e.key === 'Process') return;
    const chord = chordFromKey(e.nativeEvent, IS_MAC);
    if (!chord) {
      setRecording({ id, message: 'That key cannot be used in a shortcut. Try another.' });
      return;
    }
    const b = formatBinding(chord);
    if (isReservedBinding(b)) {
      setRecording({ id, message: `${bindingText(b)} is reserved and cannot be assigned. Try another.` });
      return;
    }
    const label = SHORTCUT_ACTIONS[id].label;
    if (sameList(bindings[id], [b])) {
      setRecording(null);
      refocus(id);
      return;
    }
    const others = conflictsWith(SHORTCUT_ACTIONS, bindings, id, b);
    const fixed = others.find((o) => SHORTCUT_ACTIONS[o].fixed);
    if (fixed) {
      setRecording({ id, message: `${bindingText(b)} belongs to “${SHORTCUT_ACTIONS[fixed].label}”, which cannot be changed. Try another.` });
      return;
    }
    setRecording(null);
    if (others.length > 0) {
      setConflict({ id, take: [b], others, clash: b, reset: false });
      return;
    }
    refocus(id);
    void apply({ ...overrides, [id]: [b] }, `${label} → ${bindingText(b)}`);
  }

  function resetOne(id: ActionId) {
    const defaults = SHORTCUT_ACTIONS[id].defaults;
    const rest: ShortcutOverrides = { ...overrides };
    delete rest[id];
    const after = effectiveBindings(SHORTCUT_ACTIONS, rest);
    for (const b of defaults) {
      const others = conflictsWith(SHORTCUT_ACTIONS, after, id, b);
      if (others.length > 0) {
        setConflict({ id, take: defaults, others, clash: b, reset: true });
        return;
      }
    }
    refocus(id); // the Reset button goes away with the Custom state
    void apply(rest, `${SHORTCUT_ACTIONS[id].label} reset to ${listText(defaults)}`, overrides);
  }

  function replace(c: Conflict) {
    const next: ShortcutOverrides = { ...overrides, [c.id]: c.take };
    if (c.reset) delete next[c.id];
    const after = effectiveBindings(SHORTCUT_ACTIONS, next);
    for (const o of c.others) next[o] = after[o].filter((x) => !c.take.includes(x));
    const left = c.others.filter((o) => (next[o] ?? []).length === 0);
    const label = SHORTCUT_ACTIONS[c.id].label;
    const tail = left.length > 0 ? ` · ${left.map((o) => SHORTCUT_ACTIONS[o].label).join(' and ')} ${left.length === 1 ? 'has' : 'have'} no shortcut now` : '';
    setConflict(null);
    refocus(c.id);
    void apply(next, `${label} → ${listText(c.take)}${tail}`, overrides);
  }

  async function resetAll() {
    const before = overrides;
    closeConfirm();
    const refused = await resetAllShortcuts();
    if (refused) toast({ tone: 'error', title: 'The shortcuts could not be reset', detail: refused });
    else toast({ tone: 'success', title: 'All shortcuts reset', action: { label: 'Undo', run: () => void saveShortcuts(before) } });
  }

  return (
    <section aria-labelledby="settings-section-title" className="flex flex-col gap-12">
      <div>
        <h2 id="settings-section-title" className="text-[1.45em] font-semibold">
          Keyboard shortcuts
        </h2>
        <p className="mt-4 text-body text-fg-2">Search, change and reset shortcuts. Changes are kept on this computer, not in your projects.</p>
      </div>
      {/* Removed by DEV-057 once the editor and Preview read their keys from the registry. */}
      <p data-temporary="dev-057" className="rounded-lg border border-line bg-card px-12 py-8 text-body text-fg-2">
        Your changes are saved. The editor and Preview do not use them yet and keep the default keys.
      </p>

      <div className="flex flex-wrap items-center gap-8">
        <label className="relative w-240">
          <span className="sr-only">Search shortcuts</span>
          <Icon name="search" className="pointer-events-none absolute left-8 top-8 text-fg-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actions or keys"
            className="h-30 w-full rounded-md border border-line bg-app pl-28 pr-10 text-body text-fg outline-none focus:border-accent"
          />
        </label>
        <div className="flex-1" />
        <Button size="sm" disabledReason="Importing a shortcut file comes in a later version.">
          Import…
        </Button>
        <Button size="sm" disabledReason="Exporting a shortcut file comes in a later version.">
          Export
        </Button>
        <Button
          ref={resetAllRef}
          size="sm"
          className="text-error-text"
          onClick={() => {
            if (custom.length === 0) toast({ tone: 'info', title: 'All shortcuts already use their defaults' });
            else setConfirmReset(true);
          }}
        >
          Reset all
        </Button>
      </div>

      <div role="group" aria-label="Shortcut category" className="flex flex-wrap gap-4">
        {(['All', ...SHORTCUT_CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={cx('h-26 rounded-md border px-10 text-label', category === c ? 'border-accent bg-selected text-fg' : 'border-line text-fg-2 hover:bg-raised')}
          >
            {c}
          </button>
        ))}
      </div>

      {confirmReset ? (
        <div
          role="alertdialog"
          aria-label="Reset all shortcuts"
          aria-describedby="reset-all-text"
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            closeConfirm();
          }}
          className="flex flex-wrap items-center gap-10 rounded-lg border border-error-text/50 bg-card px-12 py-10">
          <span id="reset-all-text" className="min-w-220 flex-1 text-body">
            Reset all {custom.length} customized shortcut{custom.length === 1 ? '' : 's'} to {custom.length === 1 ? 'its default' : 'their defaults'}? You can undo this from the message that follows.
          </span>
          <Button size="sm" autoFocus onClick={closeConfirm}>
            Cancel
          </Button>
          <Button size="sm" className="text-error-text" onClick={() => void resetAll()}>
            Reset all
          </Button>
        </div>
      ) : null}

      <div role="table" aria-label="Keyboard shortcuts" aria-rowcount={rows.length + 1} className="overflow-hidden rounded-lg border border-line bg-card">
        <div role="row" className={cx(GRID, 'bg-panel py-8 text-label text-fg-3')}>
          <span role="columnheader">Action</span>
          <span role="columnheader">Category</span>
          <span role="columnheader">Shortcut</span>
          <span role="columnheader">
            <span className="sr-only">Actions</span>
          </span>
        </div>
        {rows.map((id) => {
          const a = SHORTCUT_ACTIONS[id];
          const isCustom = custom.includes(id);
          const rec = recording?.id === id ? recording : null;
          const conf = conflict?.id === id ? conflict : null;
          return (
            <div role="row" key={id} data-action={id} className={cx('border-t border-line-subtle', (rec || conf) && 'bg-raised')}>
              <div className={cx(GRID, 'min-h-42 py-8')}>
                <span role="cell" className="flex items-center gap-6 text-body text-fg">
                  {a.label}
                  {isCustom ? (
                    <span title="Customized" className="inline-flex h-16 items-center rounded-full bg-selected px-5 text-[10px] font-semibold text-fg">
                      Custom
                    </span>
                  ) : null}
                </span>
                <span role="cell" className="text-label text-fg-3">
                  {a.category}
                </span>
                <span role="cell" className="flex min-w-0 flex-col gap-4">
                  {rec ? (
                    <>
                      <button
                        ref={recordRef}
                        type="button"
                        onKeyDown={(e) => onRecordKey(e, id)}
                        onBlur={() => setRecording((r) => (r?.id === id ? null : r))}
                        aria-label={`Recording new shortcut for ${a.label}. Press keys, Esc cancels, Tab leaves.`}
                        aria-describedby={rec.message ? `rec-msg-${id}` : undefined}
                        className="h-26 cursor-text rounded-md border-[1.5px] border-dashed border-accent bg-selected px-10 text-left text-label text-fg"
                      >
                        Press keys… · Esc cancels · Tab leaves
                      </button>
                      {rec.message ? (
                        <span id={`rec-msg-${id}`} role="alert" data-reserved className="text-label text-warning-text">
                          {rec.message}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <Keys bindings={bindings[id]} />
                  )}
                </span>
                <span role="cell" className="flex justify-end gap-2">
                  {a.fixed ? (
                    <span title="This shortcut cannot be changed." className="flex items-center gap-4 text-label text-fg-3">
                      <Icon name="lock" size={13} /> Fixed
                    </span>
                  ) : (
                    <>
                      <button
                        ref={(el) => void editRefs.current.set(id, el)}
                        type="button"
                        aria-label={`Change shortcut for ${a.label}`}
                        title="Change"
                        onClick={() => {
                          setConflict(null);
                          setRecording({ id });
                        }}
                        className="flex h-28 w-28 items-center justify-center rounded-md text-fg-2 hover:bg-raised hover:text-fg"
                      >
                        <Icon name="rename" />
                      </button>
                      {isCustom ? (
                        <button
                          type="button"
                          aria-label={`Reset ${a.label} to ${listText(a.defaults)}`}
                          title={`Reset to ${listText(a.defaults)}`}
                          onClick={() => resetOne(id)}
                          className="flex h-28 w-28 items-center justify-center rounded-md text-fg-2 hover:bg-raised hover:text-fg"
                        >
                          <Icon name="reset" />
                        </button>
                      ) : null}
                    </>
                  )}
                </span>
              </div>
              {conf ? (
                <div role="alert" className="mx-16 mb-8 flex flex-wrap items-center gap-10 rounded-lg border border-warning-text/50 bg-card px-12 py-8 text-body">
                  <Icon name="warning" className="shrink-0 text-warning-text" />
                  <span className="min-w-220 flex-1">
                    <b>{bindingText(conf.clash)}</b> is already used by {names(conf.others)}. {conf.reset ? 'Reset anyway?' : 'Replace it?'}{' '}
                    {conf.others
                      .map((o) => {
                        const left = bindings[o].filter((x) => !conf.take.includes(x));
                        return left.length === 0 ? `“${SHORTCUT_ACTIONS[o].label}” will have no shortcut.` : `“${SHORTCUT_ACTIONS[o].label}” keeps ${listText(left)}.`;
                      })
                      .join(' ')}
                  </span>
                  <Button
                    size="sm"
                    autoFocus
                    onClick={() => {
                      setConflict(null);
                      refocus(id);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => replace(conf)}>
                    Replace
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
        {rows.length === 0 ? <div className="break-words px-16 py-28 text-center text-body text-fg-3">No shortcuts match “{query}”.</div> : null}
      </div>
      <p className="text-label text-fg-2">Click the pencil, then press the new key combination (Esc cancels, Tab moves on). Changes are saved automatically.</p>
      <section aria-labelledby="local-keys-heading" className="flex flex-col gap-8" data-testid="local-keys">
        <h3 id="local-keys-heading" className="text-label font-semibold text-fg">
          Keys that work only where they apply
        </h3>
        <p className="text-label text-fg-2">These cannot be changed here. They act on the control that has focus.</p>
        <ul className="flex flex-col divide-y divide-line-subtle rounded-lg border border-line-subtle">
          {LOCAL_KEYS.map((k) => (
            <li key={k.keys} className="flex items-center gap-12 px-12 py-8 text-body">
              <span className="min-w-0 flex-1">{k.what}</span>
              <kbd aria-label={k.spoken} className="rounded border border-line px-6 text-caption text-fg-2">
                {k.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
