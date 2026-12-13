// The editor (SCR-08), reduced for M2 (DD-15): header, rail and asset panel, project layers, canvas,
// Properties inspector and status bar. Timeline, playback, camera and AI regions arrive later.
import { useEffect, useMemo, type KeyboardEvent } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useProjectStore } from '../../state/projectStore';
import { Button, EmptyState, Icon } from '../../ui';
import { ProjectChip } from '../../shell/ProjectChip';
import { useEditorStore } from './editorStore';
import { AssetPanel, Rail } from './AssetPanel';
import { LayersPanel } from './LayersPanel';
import { Inspector } from './Inspector';
import { CanvasView } from './CanvasView';
import { editorContext } from './stageContext';
import { currentScene, setLockedFor, deleteSelection, duplicateSelection, groupSelection, nudgeSelection, reorderSelection, ungroupSelection } from './editorActions';
import { sceneStarts } from '../../../shared/evaluator';

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

export function EditorScreen() {
  const doc = useProjectStore((s) => s.doc);
  const session = useProjectStore((s) => s.session);
  const projectId = useProjectStore((s) => s.projectId);
  const availability = useProjectStore((s) => s.availability);
  const message = useEditorStore((s) => s.message);
  // Re-render when the scene changes; currentScene() reads it.
  useEditorStore((s) => s.sceneId);
  const navigate = useNavigate();

  useEffect(() => {
    if (useEditorStore.getState().projectId !== projectId) useEditorStore.getState().reset(projectId);
  }, [projectId]);

  const missing = useMemo(() => new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k)), [availability]);
  const ctx = useMemo(() => editorContext(missing), [missing]);

  if (!doc || !session)
    return (
      <div className="flex h-full flex-col bg-app">
        <EditorHeader />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="editor" title="No project is open" action={<Button variant="primary" onClick={() => navigate('/home')}>Go to Home</Button>}>
            Create or open a project on Home, then arrange its scenes here.
          </EmptyState>
        </div>
      </div>
    );

  const scenes = sceneStarts(doc);
  const scene = currentScene(doc);
  const tick = scene?.start ?? 0;
  const layerCount = Object.values(doc.entities.layers).filter((l) => l.kind !== 'camera').length;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isTyping(e.target) || e.defaultPrevented) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key;
    const onCanvas = (e.target as HTMLElement).dataset['canvas'] === 'true';
    // Layer shortcuts act only where layers have focus, never on a focused button or panel.
    const onLayers = onCanvas || (e.target as HTMLElement).getAttribute('role') === 'treeitem';
    if (!onLayers) return;
    if (onCanvas && !mod && k.startsWith('Arrow')) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const [dx, dy] = k === 'ArrowLeft' ? [-step, 0] : k === 'ArrowRight' ? [step, 0] : k === 'ArrowUp' ? [0, -step] : [0, step];
      nudgeSelection(dx!, dy!, ctx, tick);
    } else if (!mod && (k === 'Delete' || k === 'Backspace')) {
      e.preventDefault();
      deleteSelection();
    } else if (!mod && e.shiftKey && k.toLowerCase() === 'l') {
      // DD-08: Shift+L locks or unlocks the layer.
      e.preventDefault();
      const sel = useEditorStore.getState().selection.filter((id) => doc.entities.layers[id]);
      if (sel.length > 0) setLockedFor(sel, !sel.every((id) => doc.entities.layers[id]!.locked));
    } else if (!mod && k === 'Escape') {
      useEditorStore.getState().select([]);
    } else if (mod && k.toLowerCase() === 'd') {
      e.preventDefault();
      duplicateSelection();
    } else if (mod && k.toLowerCase() === 'g') {
      e.preventDefault();
      if (e.shiftKey) ungroupSelection();
      else groupSelection();
    } else if (mod && (k === ']' || k === '}')) {
      e.preventDefault();
      reorderSelection(e.shiftKey ? 'front' : 'forward');
    } else if (mod && (k === '[' || k === '{')) {
      e.preventDefault();
      reorderSelection(e.shiftKey ? 'back' : 'backward');
    }
  };

  return (
    <div className="flex h-full flex-col bg-app" onKeyDown={onKeyDown}>
      <EditorHeader />
      <div className="flex min-h-0 flex-1">
        <Rail />
        <div className="flex w-280 shrink-0 flex-col border-r border-line-subtle bg-panel">
          <AssetPanel doc={doc} session={session} />
          <LayersPanel doc={doc} />
        </div>
        <main aria-label="Canvas" className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-40 shrink-0 items-center gap-12 border-b border-line-subtle px-16">
            <label className="flex items-center gap-8 text-label text-fg-3">
              Scene
              <select
                value={scene?.id ?? ''}
                onChange={(e) => {
                  useEditorStore.getState().setScene(e.target.value);
                  useEditorStore.getState().select([]);
                }}
                className="h-28 rounded-md border border-line bg-panel px-8 text-body text-fg focus:border-accent"
              >
                {scenes.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {s.title}
                  </option>
                ))}
              </select>
            </label>
            <span className="min-w-0 truncate text-label text-fg-3">Drag to move · handles resize and rotate · Shift keeps 15° steps · Alt turns off snapping</span>
          </div>
          <div
            data-canvas="true"
            tabIndex={0}
            role="application"
            aria-roledescription="canvas"
            aria-label={`Canvas, ${scene?.title ?? 'scene'}. Arrow keys move the selected layers by 1 pixel, Shift+arrow by 10.`}
            className="flex min-h-0 flex-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
          >
            <CanvasView key={projectId ?? ''} doc={doc} session={session} tick={tick} ctx={ctx} />
          </div>
        </main>
        <Inspector doc={doc} />
      </div>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
      <footer className="flex h-24 shrink-0 items-center gap-16 border-t border-line-subtle bg-panel px-12 text-[11px] text-fg-3" aria-label="Status">
        <span>
          Scene {scenes.findIndex((s) => s.id === scene?.id) + 1}/{scenes.length} · {scene?.title}
        </span>
        <span>
          {doc.settings.width}×{doc.settings.height} · {doc.settings.fps} fps
        </span>
        <span>
          {layerCount} layer{layerCount === 1 ? '' : 's'}
        </span>
      </footer>
    </div>
  );
}

function EditorHeader() {
  return (
    <header className="flex h-44 shrink-0 items-center gap-12 border-b border-line-subtle bg-app px-12" data-component="AppHeader">
      <NavLink to="/home" className="flex items-center gap-8 rounded-md px-4 text-body font-semibold text-fg hover:bg-raised" aria-label="MotionStudio AI, go to Home">
        <span className="flex h-24 w-24 items-center justify-center rounded-md bg-accent text-ctl-md font-bold text-fg" aria-hidden="true">
          M
        </span>
      </NavLink>
      <h1 className="text-h2 font-semibold">Editor</h1>
      <ProjectChip />
      <div className="flex-1" />
      <NavLink to="/library" className="flex h-28 items-center gap-6 rounded-md px-8 text-label text-fg-2 hover:bg-raised hover:text-fg">
        <Icon name="assets" size={13} />
        Asset Library
      </NavLink>
    </header>
  );
}
