// Choosing several items in the Asset Library (ASSET-06, DEV-241; P16A_IMPORT_UI_PROPOSAL §1 and §6). A tick is not the
// open item: that one is shown under Details. The buttons that work on the ticked pictures go into the selection bar.
import { useRef, useState, type ReactNode } from 'react';
import type { Asset } from '../../../shared/schema';
import type { Availability } from '../../state/projectStore';
import { IconButton } from '../../ui';
import { cx } from '../../ui/cx';

/**
 * The ticks among the items shown now. An item the search or a category hides keeps its tick but is not in `ticked`,
 * so nothing is ever done to a picture the user cannot see.
 */
export function useTicks(shown: readonly Asset[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set());
  /** Where a Shift-click starts: the item ticked or opened last. */
  const from = useRef<string | null>(null);
  const add = (more: readonly Asset[]) => setIds((s) => new Set([...s, ...more.map((a) => a.id)]));
  return {
    ticked: shown.filter((a) => ids.has(a.id)),
    has: (id: string) => ids.has(id),
    opened: (id: string) => {
      from.current = id;
    },
    toggle: (id: string) => {
      from.current = id;
      setIds((s) => {
        const next = new Set(s);
        if (!next.delete(id)) next.add(id);
        return next;
      });
    },
    /** Ticks everything from the item touched last up to this one. */
    range: (id: string) => {
      const to = shown.findIndex((a) => a.id === id);
      const start = shown.findIndex((a) => a.id === from.current);
      if (start < 0) from.current = id;
      const ends = [start < 0 ? to : start, to];
      add(shown.slice(Math.min(...ends), Math.max(...ends) + 1));
    },
    all: () => add(shown),
    /** Ticks these and nothing else. */
    only: (assets: readonly Asset[]) => {
      from.current = null;
      setIds(new Set(assets.map((a) => a.id)));
    },
    clear: () => setIds(new Set()),
  };
}

/** Why the ticked items cannot be worked on as pictures, or undefined when they can. */
export function notPictures(ticked: readonly Asset[], availability: Availability): string | undefined {
  if (ticked.some((a) => a.kind !== 'image')) return 'This works with pictures, not with sounds.';
  const gone = ticked.filter((a) => a.placeholder || availability[a.id] === 'missing').length;
  if (gone > 0) return gone === 1 ? '1 picture is missing. Relink it or untick it first.' : `${gone} pictures are missing. Relink them or untick them first.`;
  return undefined;
}

/** On hover and focus, and on every card once something is ticked. Not a Tab stop: Space on the card does the same. */
export function TickBox({ name, ticked, show, onToggle, onRange }: { name: string; ticked: boolean; show: boolean; onToggle: () => void; onRange: () => void }) {
  return (
    <input
      type="checkbox"
      aria-label={`Select ${name}`}
      title="Select (Space). Shift-click selects a range."
      tabIndex={-1}
      checked={ticked}
      onChange={(e) => ((e.nativeEvent as MouseEvent).shiftKey ? onRange() : onToggle())}
      className={cx('absolute left-6 top-6 m-0 h-22 w-22 cursor-pointer accent-accent', !show && 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100')}
    />
  );
}

/** "3 selected", the buttons for the ticked items, and ×. The count is spoken when it changes. */
export function SelectionBar({ count, onClear, children }: { count: number; onClear: () => void; children?: ReactNode }) {
  return (
    <div role="group" aria-label="Selection" className="flex flex-wrap items-center gap-8">
      <p role="status" className="text-label text-fg-2">
        {count > 0 ? `${count} selected` : null}
      </p>
      {count > 0 ? (
        <>
          {children}
          <IconButton icon="close" label="Clear selection" onClick={onClear} />
        </>
      ) : null}
    </div>
  );
}
