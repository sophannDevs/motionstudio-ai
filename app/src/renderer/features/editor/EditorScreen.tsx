// The editor (SCR-08), reduced by DD-15 and DD-16: header, rail and asset panel, project layers, canvas with
// the Camera and Stage views, transport, timeline, Properties inspector and status bar.
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { ExportDialog } from '../export/ExportDialog';
import { NavLink, useNavigate } from 'react-router';
import { useProjectStore } from '../../state/projectStore';
import { Button, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { ProjectChip } from '../../shell/ProjectChip';
import { TaskButton } from '../../shell/TaskPopover';
import { useEditorStore } from './editorStore';
import { audioEngine } from '../../audio/engine';
import { AssetPanel, Rail } from './AssetPanel';
import { LayersPanel } from './LayersPanel';
import { Inspector } from './Inspector';
import { CanvasView } from './CanvasView';
import { Timeline } from './Timeline';
import { Transport } from './Transport';
import { editorContext } from './stageContext';
import { currentScene, setLockedFor, setVisibleFor, duplicateSelection, groupSelection, nudgeSelection, reorderSelection, ungroupSelection } from './editorActions';
import {
  addKeyAtPlayhead,
  clearRange,
  deleteAny,
  jumpKey,
  nudgeClips,
  nudgeKeys,
  pause,
  seek,
  seekTo,
  setInPoint,
  setOutPoint,
  shuttle,
  splitAtPlayhead,
  stepFrames,
  stopTransport,
  toggleLoop,
  toggleMode,
  togglePlay,
  toggleSnap,
} from './timelineActions';
import { sceneStarts } from '../../../shared/evaluator';
import { lastFrameTick } from '../../../shared/time';

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

export function EditorScreen() {
  const doc = useProjectStore((s) => s.doc);
  const session = useProjectStore((s) => s.session);
  const projectId = useProjectStore((s) => s.projectId);
  const availability = useProjectStore((s) => s.availability);
  const message = useEditorStore((s) => s.message);
  const tick = useEditorStore((s) => s.playhead);
  const mode = useEditorStore((s) => s.mode);
  const safeAreas = useEditorStore((s) => s.safeAreas);
  const navigate = useNavigate();
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (useEditorStore.getState().projectId !== projectId) {
      stopTransport();
      useEditorStore.getState().reset(projectId);
    }
  }, [projectId]);
  // Stop playback and any audio preview when leaving the editor.
  useEffect(
    () => () => {
      pause();
      audioEngine.stopPreview();
    },
    [],
  );
  // Decode the audio the clips use, for playback and waveforms (AUDIO-01).
  useEffect(() => {
    if (session) audioEngine.useSession(session);
  }, [session]);
  useEffect(() => {
    if (doc && session) audioEngine.preload(doc);
  }, [doc, session]);
  // Keep the playhead inside the project when scenes or the document change.
  useEffect(() => {
    if (doc && tick > lastFrameTick(doc)) seek(lastFrameTick(doc));
  }, [doc, tick]);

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
  const layerCount = Object.values(doc.entities.layers).filter((l) => l.kind !== 'camera').length;
  const clipCount = Object.keys(doc.entities.clips).length;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Typing never triggers shortcuts (INTERACTION_SPEC §9).
    if (isTyping(e.target) || e.defaultPrevented || e.nativeEvent.isComposing) return;
    const target = e.target as HTMLElement;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key;
    const code = e.code;
    // Ctrl+E (⌘E) opens Export (IS:528-533).
    if (mod && !e.shiftKey && !e.altKey && k.toLowerCase() === 'e') {
      e.preventDefault();
      setExportOpen(true);
      return;
    }
    const ed = useEditorStore.getState();
    const onCanvas = target.dataset['canvas'] === 'true';
    const onTree = target.getAttribute('role') === 'treeitem';
    const inTimeline = !!target.closest('[data-testid="timeline"]');
    // Layer edits act only where layers or the timeline have focus, never on another panel's button.
    const onLayers = onCanvas || onTree || inTimeline;
    const onButton = target.tagName === 'BUTTON' || target.getAttribute('role') === 'button';
    const run = (fn: () => void) => {
      e.preventDefault();
      fn();
    };

    if (mod) {
      if (!onLayers) return;
      if (code === 'KeyD') run(duplicateSelection);
      else if (code === 'KeyG') run(e.shiftKey ? ungroupSelection : groupSelection);
      else if (k === ']' || k === '}') run(() => reorderSelection(e.shiftKey ? 'front' : 'forward'));
      else if (k === '[' || k === '{') run(() => reorderSelection(e.shiftKey ? 'back' : 'backward'));
      return;
    }
    if (k === ' ' && !onButton) return run(togglePlay);
    if (k === 'Home') return run(() => seekTo(0));
    if (k === 'End') return run(() => seekTo(lastFrameTick(doc)));
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      if (onTree) return; // the tree moves its focus
      const dir = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1;
      if (onCanvas && !e.altKey && ed.selection.length > 0) {
        const step = e.shiftKey ? 10 : 1;
        const [dx, dy] = k === 'ArrowLeft' ? [-step, 0] : k === 'ArrowRight' ? [step, 0] : k === 'ArrowUp' ? [0, -step] : [0, step];
        return run(() => nudgeSelection(dx!, dy!, ctx, tick));
      }
      if (k === 'ArrowUp' || k === 'ArrowDown') return;
      if (e.altKey && ed.clips.length > 0) return run(() => nudgeClips(dir * (e.shiftKey ? doc.settings.fps : 1)));
      return run(() => stepFrames(dir * (e.shiftKey ? doc.settings.fps : 1)));
    }
    if (e.altKey && (code === 'Comma' || code === 'Period')) return run(() => nudgeKeys(code === 'Comma' ? -1 : 1));
    if (e.altKey && code === 'KeyL') return run(() => shuttle(1));
    if (e.altKey && code === 'KeyJ') return run(() => shuttle(-1));
    if (e.altKey && code === 'KeyX') return run(clearRange);
    if (e.altKey) return;
    if (k === 'Delete' || k === 'Backspace') return onLayers ? run(deleteAny) : undefined;
    if (k === 'Escape') {
      ed.select([]);
      ed.selectClips([]);
      ed.selectKeys([]);
      return;
    }
    if (e.shiftKey && code === 'KeyL') {
      // DD-08: Shift+L locks or unlocks the layer.
      const sel = ed.selection.filter((id) => doc.entities.layers[id]);
      if (sel.length > 0) run(() => setLockedFor(sel, !sel.every((id) => doc.entities.layers[id]!.locked)));
      return;
    }
    if (e.shiftKey && code === 'KeyH') {
      const sel = ed.selection.filter((id) => doc.entities.layers[id] && doc.entities.layers[id]!.kind !== 'camera');
      if (sel.length > 0) run(() => setVisibleFor(sel, !sel.every((id) => doc.entities.layers[id]!.visible)));
      return;
    }
    if (e.shiftKey && code === 'KeyC') return run(toggleMode);
    if (e.shiftKey) return;
    if (code === 'KeyK') return run(() => addKeyAtPlayhead());
    if (code === 'KeyL') return run(toggleLoop);
    if (code === 'KeyI') return run(setInPoint);
    if (code === 'KeyO') return run(setOutPoint);
    if (code === 'KeyS') return run(splitAtPlayhead);
    if (code === 'KeyN') return run(toggleSnap);
    if (k === '[' || k === ']') return run(() => jumpKey(k === '[' ? -1 : 1));
    if (k === '+' || k === '=') return run(() => ed.setZoom(ed.zoom * 1.5));
    if (k === '-') return run(() => ed.setZoom(ed.zoom / 1.5));
  };

  const toggle = 'flex h-28 items-center gap-6 px-10 text-label';
  return (
    <div className="flex h-full flex-col bg-app" onKeyDown={onKeyDown}>
      <EditorHeader onExport={() => setExportOpen(true)} />
      {exportOpen ? <ExportDialog open onClose={() => setExportOpen(false)} doc={doc} /> : null}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1">
            <Rail />
            <div className="flex w-280 shrink-0 flex-col border-r border-line-subtle bg-panel">
              <AssetPanel doc={doc} session={session} />
              <LayersPanel doc={doc} />
            </div>
            <main aria-label="Canvas" className="flex min-w-0 flex-1 flex-col">
              <div className="flex h-40 shrink-0 items-center gap-12 border-b border-line-subtle px-16">
                <span className="min-w-0 truncate text-label text-fg-2" data-testid="scene-title">
                  Scene {scenes.findIndex((s) => s.id === scene?.id) + 1} · {scene?.title}
                </span>
                <div role="group" aria-label="Canvas view" className="flex overflow-hidden rounded-md border border-line">
                  <button type="button" aria-pressed={mode === 'camera'} onClick={() => useEditorStore.getState().setMode('camera')} className={cx(toggle, mode === 'camera' ? 'bg-selected text-fg' : 'text-fg-3 hover:bg-raised')}>
                    <Icon name="camera" size={13} />
                    Camera
                  </button>
                  <button type="button" aria-pressed={mode === 'stage'} onClick={() => useEditorStore.getState().setMode('stage')} className={cx(toggle, 'border-l border-line', mode === 'stage' ? 'bg-selected text-fg' : 'text-fg-3 hover:bg-raised')}>
                    <Icon name="stage" size={13} />
                    Stage
                  </button>
                </div>
                <button type="button" aria-pressed={safeAreas} onClick={() => useEditorStore.getState().setSafeAreas(!safeAreas)} className={cx(toggle, 'rounded-md hover:bg-raised', safeAreas ? 'text-accent-text' : 'text-fg-3')}>
                  <Icon name="safeAreas" size={13} />
                  Safe areas
                </button>
                <span className="min-w-0 flex-1 truncate text-right text-label text-fg-3">Drag to move · handles resize and rotate · Alt turns off snapping</span>
              </div>
              <div
                data-canvas="true"
                tabIndex={0}
                role="application"
                aria-roledescription="canvas"
                aria-label={`Canvas, ${scene?.title ?? 'scene'}, ${mode === 'camera' ? 'camera view' : 'stage view'}. Arrow keys move the selected layers by 1 pixel, Shift+arrow by 10.`}
                className="flex min-h-0 flex-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
              >
                <CanvasView key={projectId ?? ''} doc={doc} session={session} tick={tick} ctx={ctx} />
              </div>
              <Transport doc={doc} />
            </main>
          </div>
          <Timeline doc={doc} />
        </div>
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
          {layerCount} layer{layerCount === 1 ? '' : 's'} · {clipCount} clip{clipCount === 1 ? '' : 's'}
        </span>
      </footer>
    </div>
  );
}

function EditorHeader({ onExport }: { onExport?: () => void }) {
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
      <TaskButton />
      <NavLink to="/library" className="flex h-28 items-center gap-6 rounded-md px-8 text-label text-fg-2 hover:bg-raised hover:text-fg">
        <Icon name="assets" size={13} />
        Asset Library
      </NavLink>
      {onExport ? (
        <Button size="sm" variant="primary" icon="export" onClick={onExport}>
          Export
        </Button>
      ) : null}
    </header>
  );
}
