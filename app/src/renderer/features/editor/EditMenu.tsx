// The editor's Edit menu (TIME-05 AC2, DEV-161; Decision D). It names the command that Undo and Redo will run
// ("Undo <command name>", INTERACTION_SPEC §10), read from the one project history, and runs it through the same
// actions as the keys and the header buttons. With an empty history the item says so and does nothing, so the
// shared Menu needs no disabled state. The native macOS Edit role menu (main/menu.ts) is separate and unchanged.
import { useCallback, useState } from 'react';
import { cx } from '../../ui/cx';
import { Menu } from '../../ui';
import { useProjectStore } from '../../state/projectStore';
import { redo, undo } from '../../state/projectActions';
import { useKeyLabel } from '../../shortcuts';
import { useEditorStore } from './editorStore';
import { closeGapAtPlayhead, closeGapProblem, copySelectedKeys, duplicateSelectedKeys, pasteCopiedKeys, rippleDeleteSelected, rippleTrimTarget, rippleTrimToPlayhead } from './timelineActions';
import { copyPoseFromSelection, pasteCopiedPose } from './characterKeys';
import { copyPoseProblem } from '../../../shared/commands';

/** Longest command name shown, in graphemes, so a long layer name cannot widen the menu past the window. */
export const MAX_LABEL = 36;
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Cuts a label at a grapheme boundary (Khmer and Korean clusters stay whole) and marks the cut with an ellipsis. */
export function shortLabel(label: string): string {
  const parts = Array.from(graphemes.segment(label), (s) => s.segment);
  return parts.length <= MAX_LABEL ? label : `${parts.slice(0, MAX_LABEL - 1).join('')}…`;
}

export function EditMenu() {
  const { keyHint } = useKeyLabel();
  const undoLabel = useProjectStore((s) => s.past.at(-1)?.label);
  const redoLabel = useProjectStore((s) => s.future[0]?.label);
  const selectedKeys = useEditorStore((s) => s.keys.length);
  const copiedKeys = useEditorStore((s) => s.clipboard.length);
  const clipIds = useEditorStore((s) => s.clips);
  const hasPose = useEditorStore((s) => s.pose !== null);
  const selection = useEditorStore((s) => s.selection);
  const doc = useProjectStore((s) => s.doc);
  // Audio clips share the clip selection; only layer clips can be rippled.
  const selectedClips = doc ? clipIds.filter((id) => doc.entities.clips[id]).length : 0;
  const canCopyPose = doc !== null && selection.length === 1 && copyPoseProblem(doc, selection[0]) === null;
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          // The design's menubar opens a menu with ArrowDown (COMPONENT_INVENTORY §21).
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cx('flex h-28 items-center rounded-md px-8 text-label hover:bg-raised hover:text-fg', open ? 'bg-raised text-fg' : 'text-fg-2')}
      >
        Edit
      </button>
      {open ? (
        <Menu
          label="Edit"
          onClose={close}
          className="absolute left-0 top-32 min-w-240"
          items={[
            undoLabel !== undefined
              ? { label: `Undo ${shortLabel(undoLabel)}`, hint: keyHint('edit.undo'), run: undo }
              : { label: 'Nothing to undo', run: () => undefined },
            redoLabel !== undefined
              ? { label: `Redo ${shortLabel(redoLabel)}`, hint: keyHint('edit.redo'), run: redo }
              : { label: 'Nothing to redo', run: () => undefined },
            // Keys (TIME-08): shown only when there are keys to copy or paste, so the menu stays Undo and Redo otherwise.
            ...(selectedKeys > 0
              ? [
                  { label: `Copy ${selectedKeys} key${selectedKeys === 1 ? '' : 's'}`, hint: keyHint('edit.copy'), run: () => void copySelectedKeys() },
                  { label: `Duplicate ${selectedKeys} key${selectedKeys === 1 ? '' : 's'}`, hint: keyHint('edit.duplicate'), run: () => void duplicateSelectedKeys() },
                ]
              : []),
            // Clips (TIME-09, TIME-10): Ripple delete while layer clips are selected; Ripple trim while one is and the
            // playhead would change its end; Close gap while the playhead is in a gap that can close.
            ...(selectedClips > 0 ? [{ label: `Ripple delete ${selectedClips} clip${selectedClips === 1 ? '' : 's'}`, run: () => void rippleDeleteSelected() }] : []),
            ...(doc !== null && rippleTrimTarget(doc) !== null ? [{ label: 'Ripple trim end to playhead', run: () => void rippleTrimToPlayhead() }] : []),
            ...(doc !== null && closeGapProblem(doc) === null ? [{ label: 'Close gap', run: () => void closeGapAtPlayhead() }] : []),
            // Poses (CHAR-09): shown only when a rig layer is selected, or a pose is copied.
            ...(canCopyPose ? [{ label: 'Copy pose', run: () => void copyPoseFromSelection() }] : []),
            ...(hasPose ? [{ label: 'Paste pose', run: () => void pasteCopiedPose() }] : []),
            ...(copiedKeys > 0 ? [{ label: `Paste ${copiedKeys} key${copiedKeys === 1 ? '' : 's'}`, hint: keyHint('edit.paste'), run: () => void pasteCopiedKeys() }] : []),
          ]}
        />
      ) : null}
    </div>
  );
}
