// The project chip in the AppHeader of project screens: name, an honest save state (PROJ-03 AC3) and the
// project actions. Save state: Unsaved changes → Saving… → Saved (time) → Save failed (reason, Retry).
import { useCallback, useState } from 'react';
import { useGo } from '../nav';
import { Button, Dialog, Icon, IconButton, Menu } from '../ui';
import { cx } from '../ui/cx';
import { useProjectStore, type SaveState } from '../state/projectStore';
import { useUndoTarget } from '../state/undoTarget';
import { closeProject, errorText, redo, saveProject, saveProjectAs, undo } from '../state/projectActions';
import { projectNameProblem } from '../../shared/schema';
import { SaveTemplateDialog } from '../features/library/SaveTemplateDialog';
import { useKeyLabel } from '../shortcuts';

export function saveLabel(s: SaveState): string {
  switch (s.kind) {
    case 'saved':
      return s.at ? `Saved ${new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Saved';
    case 'unsaved':
      return 'Unsaved changes';
    case 'saving':
      return 'Saving…';
    case 'failed':
      return 'Save failed';
  }
}

function SaveAsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const current = useProjectStore((s) => s.doc?.project.name ?? '');
  const [name, setName] = useState(`${current} copy`);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const problem = projectNameProblem(name);
  const submit = async () => {
    if (problem) return setError(problem);
    setBusy(true);
    const r = await saveProjectAs(name);
    setBusy(false);
    if (r && !r.ok) return setError(errorText(r.error));
    if (r) onClose();
  };
  return (
    <Dialog
      open={open}
      title="Save As"
      width={440}
      onRequestClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={busy} onClick={() => void submit()}>
            Choose folder and save
          </Button>
        </>
      }
    >
      <label className="flex flex-col gap-6 text-label text-fg-2">
        New project name
        <input
          data-autofocus
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby="saveas-error"
          className="h-30 rounded-md border border-line bg-panel px-10 text-body text-fg outline-none focus:border-accent"
        />
      </label>
      <p id="saveas-error" role={error ? 'alert' : undefined} className="mt-6 min-h-16 text-label text-error-text">
        {error}
      </p>
    </Dialog>
  );
}

export function ProjectChip() {
  const { keyHint } = useKeyLabel();
  const name = useProjectStore((s) => s.doc?.project.name);
  const save = useProjectStore((s) => s.save);
  const projectUndo = useProjectStore((s) => s.past.at(-1)?.label);
  const projectRedo = useProjectStore((s) => s.future[0]?.label);
  const target = useUndoTarget((s) => s.target);
  const undoLabel = target ? (target.undoLabel ?? undefined) : projectUndo;
  const redoLabel = target ? (target.redoLabel ?? undefined) : projectRedo;
  const canUndo = undoLabel !== undefined;
  const canRedo = redoLabel !== undefined;
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const [saveAs, setSaveAs] = useState(false);
  const [template, setTemplate] = useState(false);
  const go = useGo();
  if (!name) return null;
  const tone = save.kind === 'failed' ? 'text-error-text' : save.kind === 'saved' ? 'text-fg-3' : 'text-warning-text';
  return (
    <div className="flex items-center gap-8">
      <div className="relative flex h-28 items-center gap-8 rounded-full border border-line bg-panel pl-12 pr-4">
        <span className="max-w-240 truncate text-ctl-md font-semibold text-fg" title={name}>
          {name}
        </span>
        <span role="status" aria-label={`Save state: ${saveLabel(save)}`} className={cx('flex items-center gap-4 text-label', tone)} data-save-state={save.kind}>
          <Icon name={save.kind === 'saving' ? 'spinner' : save.kind === 'saved' ? 'success' : save.kind === 'failed' ? 'warning' : 'save'} size={12} className={save.kind === 'saving' ? 'motion-safe:animate-spin' : undefined} />
          {saveLabel(save)}
        </span>
        {save.kind === 'failed' ? (
          <Button size="sm" variant="ghost" onClick={() => void saveProject()} title={save.reason}>
            Retry
          </Button>
        ) : null}
        <IconButton icon="more" label="Project actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} />
        {menu ? (
          <Menu
            label="Project actions"
            onClose={closeMenu}
            className="absolute right-0 top-32"
            items={[
              { label: 'Save', hint: keyHint('project.save'), run: () => void saveProject() },
              { label: 'Save As…', run: () => setSaveAs(true) },
              { label: 'Save as template…', run: () => setTemplate(true) },
              { label: 'Close project', run: () => void go.after(closeProject, { to: 'home' }) },
            ]}
          />
        ) : null}
      </div>
      {save.kind === 'failed' ? <span className="max-w-280 truncate text-label text-error-text" title={save.reason}>{save.reason}</span> : null}
      <IconButton icon="undo" label={undoLabel ? `Undo ${undoLabel}` : 'Undo'} onClick={() => canUndo && undo()} aria-disabled={!canUndo || undefined} />
      <IconButton icon="redo" label={redoLabel ? `Redo ${redoLabel}` : 'Redo'} onClick={() => canRedo && redo()} aria-disabled={!canRedo || undefined} />
      {saveAs ? <SaveAsDialog open={saveAs} onClose={() => setSaveAs(false)} /> : null}
      {template ? <SaveTemplateDialog onClose={() => setTemplate(false)} /> : null}
    </div>
  );
}
