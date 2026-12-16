// Project layers (ANIM-01, SCR-08): one list in z-order, the same order the canvas draws (front at the top).
// A tree with multi-select; rename, hide, lock, group, duplicate, delete and reorder, each one undo step.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Layer, ProjectDocument } from '../../../shared/schema';
import { isLocked } from '../../../shared/commands';
import { walkLayers } from '../../../shared/evaluator';
import { Icon, IconButton, type IconName } from '../../ui';
import { useKeyLabel } from '../../shortcuts';
import { cx } from '../../ui/cx';
import { useEditorStore } from './editorStore';
import { useProjectStore } from '../../state/projectStore';
import {
  deleteSelection,
  duplicateSelection,
  groupSelection,
  renameLayerTo,
  reorderSelection,
  setLockedFor,
  setVisibleFor,
  ungroupSelection,
} from './editorActions';

const KIND_ICON: Record<Layer['kind'], IconName> = {
  camera: 'camera',
  background: 'background',
  object: 'object',
  group: 'group',
  character: 'characters',
  text: 'script',
};

interface Row {
  layer: Layer;
  depth: number;
  parentId: string | null;
}

function rowsOf(doc: ProjectDocument, collapsed: ReadonlySet<string>): Row[] {
  const rows: Row[] = [];
  const hiddenUnder = new Set<string>();
  walkLayers(doc, (layer, parentId, depth) => {
    if (parentId && (collapsed.has(parentId) || hiddenUnder.has(parentId))) {
      hiddenUnder.add(layer.id);
      return;
    }
    rows.push({ layer, depth, parentId });
  });
  return rows;
}

export function LayersPanel({ doc }: { doc: ProjectDocument }) {
  const { keyLabel } = useKeyLabel();
  const selection = useEditorStore((s) => s.selection);
  const availability = useProjectStore((s) => s.availability);
  const missing = new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k));
  const select = useEditorStore((s) => s.select);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [focusId, setFocusId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const anchor = useRef<string | null>(null);

  const q = filter.trim().toLowerCase();
  const rows = rowsOf(doc, q ? new Set() : collapsed).filter((r) => !q || r.layer.name.toLowerCase().includes(q));
  const ids = rows.map((r) => r.layer.id);
  const current = focusId && ids.includes(focusId) ? focusId : (selection.find((s) => ids.includes(s)) ?? ids[0] ?? null);

  useEffect(() => {
    if (focusId) listRef.current?.querySelector<HTMLElement>(`[data-layer="${CSS.escape(focusId)}"]`)?.focus();
  }, [focusId]);

  const click = (id: string, e: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => {
    setFocusId(id);
    if (e.shiftKey && anchor.current && ids.includes(anchor.current)) {
      const [a, b] = [ids.indexOf(anchor.current), ids.indexOf(id)].sort((x, y) => x - y) as [number, number];
      select(ids.slice(a, b + 1));
      return;
    }
    anchor.current = id;
    if (e.metaKey || e.ctrlKey) select(selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id]);
    else select([id]);
  };

  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (renaming || !current) return;
    const i = ids.indexOf(current);
    const move = (j: number) => {
      const id = ids[Math.max(0, Math.min(ids.length - 1, j))];
      if (!id) return;
      e.preventDefault();
      setFocusId(id);
      if (e.shiftKey) {
        anchor.current ??= current;
        const [a, b] = [ids.indexOf(anchor.current), ids.indexOf(id)].sort((x, y) => x - y) as [number, number];
        select(ids.slice(a, b + 1));
      } else {
        anchor.current = id;
        select([id]);
      }
    };
    const layer = doc.entities.layers[current];
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      reorderSelection(e.key === 'ArrowUp' ? 'forward' : 'backward');
      return;
    }
    if (e.key === 'ArrowDown') move(i + 1);
    else if (e.key === 'ArrowUp') move(i - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(ids.length - 1);
    else if (e.key === 'ArrowRight' && layer?.kind === 'group' && collapsed.has(current)) {
      e.preventDefault();
      setCollapsed((c) => new Set([...c].filter((x) => x !== current)));
    } else if (e.key === 'ArrowLeft' && layer?.kind === 'group' && !collapsed.has(current)) {
      e.preventDefault();
      setCollapsed((c) => new Set([...c, current]));
    } else if (e.key === 'F2' || (e.key === 'Enter' && !e.metaKey && !e.ctrlKey)) {
      e.preventDefault();
      if (layer?.kind !== 'camera') setRenaming(current);
    } else if (e.key === ' ') {
      e.preventDefault();
      if (!selection.includes(current)) select([...selection, current]);
    }
  };

  const sel = selection.filter((id) => doc.entities.layers[id]);
  const hasSel = sel.length > 0;
  const nonCamera = sel.some((id) => doc.entities.layers[id]?.kind !== 'camera');
  const oneGroup = sel.length === 1 && doc.entities.layers[sel[0]!]?.kind === 'group';

  return (
    <section aria-labelledby="layers-title" className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-36 shrink-0 items-center gap-4 border-b border-line-subtle px-12">
        <h2 id="layers-title" className="flex-1 text-body font-semibold text-fg">
          Project layers
        </h2>
        <IconButton icon="group" label={keyLabel('Group', 'layer.group')} disabled={!nonCamera} onClick={groupSelection} />
        <IconButton icon="ungroup" label={keyLabel('Ungroup', 'layer.ungroup')} disabled={!oneGroup} onClick={ungroupSelection} />
        <IconButton icon="duplicate" label={keyLabel('Duplicate', 'edit.duplicate')} disabled={!nonCamera} onClick={duplicateSelection} />
        <IconButton icon="trash" label={keyLabel('Delete', 'edit.delete')} disabled={!nonCamera} onClick={deleteSelection} />
      </div>
      <div className="flex shrink-0 items-center gap-4 px-12 py-6">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter layers"
          aria-label="Filter layers"
          className="h-26 min-w-0 flex-1 rounded-md border border-line bg-panel px-8 text-label text-fg placeholder:text-fg-muted focus:border-accent"
        />
        <IconButton icon="forward" label={keyLabel('Bring forward', 'layer.forward')} disabled={!nonCamera} onClick={() => reorderSelection('forward')} />
        <IconButton icon="backward" label={keyLabel('Send backward', 'layer.backward')} disabled={!nonCamera} onClick={() => reorderSelection('backward')} />
      </div>
      <ul
        ref={listRef}
        role="tree"
        aria-label="Project layers"
        aria-multiselectable="true"
        className="min-h-0 flex-1 overflow-y-auto px-6 pb-8"
        onKeyDown={onKey}
      >
        {rows.length === 0 ? <li className="px-8 py-12 text-label text-fg-3">{q ? 'No layers match.' : 'No layers yet. Add an image from Backgrounds or Objects.'}</li> : null}
        {rows.map(({ layer, depth }) => {
          const selected = selection.includes(layer.id);
          const lockedHere = isLocked(doc, layer.id);
          const isCamera = layer.kind === 'camera';
          return (
            <li
              key={layer.id}
              role="treeitem"
              data-layer={layer.id}
              aria-level={depth + 1}
              aria-selected={selected}
              {...(layer.kind === 'group' ? { 'aria-expanded': !collapsed.has(layer.id) } : {})}
              tabIndex={layer.id === current ? 0 : -1}
              onClick={(e) => click(layer.id, e)}
              onDoubleClick={() => !isCamera && setRenaming(layer.id)}
              className={cx(
                'group flex h-30 cursor-default items-center gap-6 rounded-md border-l-2 pr-4 text-label outline-none focus-visible:ring-2 focus-visible:ring-accent',
                // DD-07: selection is shown by a bar as well as the tint.
                selected ? 'border-accent bg-selected text-fg' : 'border-transparent text-fg-2 hover:bg-raised',
                !layer.visible && 'opacity-60',
              )}
              style={{ paddingLeft: 6 + depth * 14 }}
            >
              {layer.kind === 'group' ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={collapsed.has(layer.id) ? `Expand ${layer.name}` : `Collapse ${layer.name}`}
                  className="flex h-24 w-24 items-center justify-center rounded-sm text-fg-3 hover:text-fg"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCollapsed((c) => (c.has(layer.id) ? new Set([...c].filter((x) => x !== layer.id)) : new Set([...c, layer.id])));
                  }}
                >
                  <Icon name={collapsed.has(layer.id) ? 'expand' : 'collapse'} size={13} />
                </button>
              ) : (
                <span className="w-24" />
              )}
              <Icon name={KIND_ICON[layer.kind]} size={13} className="shrink-0 text-fg-3" />
              {renaming === layer.id ? (
                <RenameField
                  initial={layer.name}
                  onDone={(name) => {
                    setRenaming(null);
                    if (name !== null) renameLayerTo(layer.id, name);
                    setFocusId(layer.id);
                  }}
                />
              ) : (
                <span className="min-w-0 flex-1 truncate">
                  {layer.name}
                  {layer.assetId && missing.has(layer.assetId) ? <span className="ml-6 text-warning-text">(file missing)</span> : null}
                </span>
              )}
              {!isCamera ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Hide ${layer.name}`}
                  aria-pressed={!layer.visible}
                  title={layer.visible ? 'Hide' : 'Show'}
                  onClick={(e) => {
                    e.stopPropagation();
                    setVisibleFor(selection.includes(layer.id) ? sel : [layer.id], !layer.visible);
                  }}
                  className={cx('flex h-24 w-24 items-center justify-center rounded-sm hover:bg-raised', layer.visible ? 'text-fg-3' : 'text-fg-2')}
                >
                  <Icon name={layer.visible ? 'visible' : 'hidden'} size={13} />
                </button>
              ) : null}
              <button
                type="button"
                tabIndex={-1}
                aria-label={!layer.locked && lockedHere ? `Lock ${layer.name} (locked by its group)` : `Lock ${layer.name}`}
                aria-pressed={layer.locked}
                title={layer.locked ? 'Unlock' : lockedHere ? 'Locked by its group' : 'Lock'}
                onClick={(e) => {
                  e.stopPropagation();
                  setLockedFor(selection.includes(layer.id) ? sel : [layer.id], !layer.locked);
                }}
                className={cx('flex h-24 w-24 items-center justify-center rounded-sm hover:bg-raised', layer.locked ? 'text-warning-text' : 'text-fg-3')}
              >
                <Icon name={layer.locked || lockedHere ? 'lock' : 'unlock'} size={13} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="sr-only" aria-live="polite">
        {hasSel ? `${sel.length} layer${sel.length === 1 ? '' : 's'} selected` : ''}
      </p>
    </section>
  );
}

function RenameField({ initial, onDone }: { initial: string; onDone: (name: string | null) => void }) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v);
  };
  return (
    <input
      ref={ref}
      aria-label="Layer name"
      value={value}
      maxLength={120}
      onChange={(e) => setValue(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') finish(value);
        else if (e.key === 'Escape') finish(null);
      }}
      onBlur={() => finish(value)}
      className="h-22 min-w-0 flex-1 rounded-sm border border-accent bg-panel px-4 text-label text-fg outline-none"
    />
  );
}
