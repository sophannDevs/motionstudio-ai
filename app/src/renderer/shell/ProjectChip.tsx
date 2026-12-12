// The project chip in the AppHeader of project screens: name, an honest save state (PROJ-03 AC3) and the
// project actions. Save state: Unsaved changes → Saving… → Saved (time) → Save failed (reason, Retry).
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Dialog, Icon, IconButton } from '../ui';
import { cx } from '../ui/cx';
import { useProjectStore, type SaveState } from '../state/projectStore';
import { closeProject, errorText, redo, saveProject, saveProjectAs, undo } from '../state/projectActions';
import { projectNameProblem } from '../../shared/schema';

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
  const name = useProjectStore((s) => s.doc?.project.name);
  const save = useProjectStore((s) => s.save);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const [menu, setMenu] = useState(false);
  const [saveAs, setSaveAs] = useState(false);
  const navigate = useNavigate();
  if (!name) return null;
  const tone = save.kind === 'failed' ? 'text-error-text' : save.kind === 'saved' ? 'text-fg-3' : 'text-warning-text';
  return (
    <div className="flex items-center gap-8">
      <div className="relative flex h-28 items-center gap-8 rounded-full border border-line bg-panel pl-12 pr-4">
        <span className="max-w-240 truncate text-ctl-md font-semibold text-fg" title={name}>
          {name}
        </span>
        <span role="status" aria-label={`Save state: ${saveLabel(save)}`} className={cx('flex items-center gap-4 text-label', tone)} data-save-state={save.kind}>
          <Icon name={save.kind === 'saving' ? 'spinner' : save.kind === 'saved' ? 'success' : save.kind === 'failed' ? 'warning' : 'save'} size={12} className={save.kind === 'saving' ? 'animate-spin' : undefined} />
          {saveLabel(save)}
        </span>
        {save.kind === 'failed' ? (
          <Button size="sm" variant="ghost" onClick={() => void saveProject()} title={save.reason}>
            Retry
          </Button>
        ) : null}
        <IconButton icon="more" label="Project actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} />
        {menu ? (
          <ul role="menu" aria-label="Project actions" className="absolute right-0 top-32 z-40 w-200 rounded-lg border border-line-strong bg-card py-4 shadow-menu" onMouseLeave={() => setMenu(false)}>
            {[
              { label: 'Save', hint: 'Ctrl+S', run: () => void saveProject() },
              { label: 'Save As…', hint: '', run: () => setSaveAs(true) },
              {
                label: 'Close project',
                hint: '',
                run: () =>
                  void closeProject().then((closed) => {
                    if (closed) navigate('/home');
                  }),
              },
            ].map((i) => (
              <li key={i.label} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className="flex h-30 w-full items-center justify-between px-12 text-body text-fg-2 hover:bg-raised hover:text-fg"
                  onClick={() => {
                    setMenu(false);
                    i.run();
                  }}
                >
                  {i.label}
                  <span className="text-label text-fg-muted">{i.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {save.kind === 'failed' ? <span className="max-w-280 truncate text-label text-error-text" title={save.reason}>{save.reason}</span> : null}
      <IconButton icon="undo" label="Undo (Ctrl+Z)" onClick={undo} aria-disabled={!canUndo || undefined} />
      <IconButton icon="redo" label="Redo (Ctrl+Shift+Z)" onClick={redo} aria-disabled={!canRedo || undefined} />
      {saveAs ? <SaveAsDialog open={saveAs} onClose={() => setSaveAs(false)} /> : null}
    </div>
  );
}
