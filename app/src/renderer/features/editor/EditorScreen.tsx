// The editor (SCR-08), reduced by DD-15 and DD-16: header, rail and asset panel, project layers, canvas with
// the Camera and Stage views, transport, timeline, Properties inspector and status bar.
import { memo, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { WorkflowBar } from '../../shell/WorkflowBar';
import { href, useGo } from '../../nav';
import { ExportDialog } from '../export/ExportDialog';
import { NavLink, useSearchParams } from 'react-router';
import { AppHeader } from '../../shell/AppHeader';
import { useProjectStore } from '../../state/projectStore';
import { Button, EmptyState, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { ProjectChip } from '../../shell/ProjectChip';
import { TaskButton } from '../../shell/TaskPopover';
import { SettingsButton } from '../../shell/SettingsButton';
import { useShortcuts } from '../../shortcuts';
import { useEditorStore } from './editorStore';
import { AssetPanel, Rail } from './AssetPanel';
import { LayersPanel } from './LayersPanel';
import { Inspector } from './Inspector';
import { CanvasView } from './CanvasView';
import { Timeline } from './Timeline';
import { graphBus } from './valueGraphBus';
import { EditMenu } from './EditMenu';
import { Transport } from './Transport';
import { useProjectPlayback } from './useProjectPlayback';
import { editorContext } from './stageContext';
import { useFontsVersion } from './useFontsVersion';
import { currentScene, setLockedFor, setVisibleFor, duplicateSelection, groupSelection, nudgeSelection, reorderSelection, ungroupSelection } from './editorActions';
import {
  addKeyAtPlayhead,
  clearRange,
  deleteAny,
  jumpKey,
  nudgeClips,
  nudgeKeys,
  copySelectedKeys,
  duplicateSelectedKeys,
  pasteCopiedKeys,
  seekTo,
  setInPoint,
  setOutPoint,
  shuttle,
  splitAtPlayhead,
  stepFrames,
  toggleLoop,
  toggleMode,
  togglePlay,
  toggleSnap,
} from './timelineActions';
import { sceneStarts } from '../../../shared/evaluator';
import { lastFrameTick } from '../../../shared/time';

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
const targetOf = (e: { target: EventTarget | null }) => (e.target instanceof HTMLElement ? e.target : null);
/** A focused button keeps Space for itself. */
const onButton = (e: { target: EventTarget | null }) => targetOf(e)?.tagName === 'BUTTON' || targetOf(e)?.getAttribute('role') === 'button';
/** Layer edits act only where layers or the timeline have focus, never on another panel's button. */
const onLayers = (e: { target: EventTarget | null }) => {
  const t = targetOf(e);
  return !!t && (t.dataset['canvas'] === 'true' || t.getAttribute('role') === 'treeitem' || !!t.closest('[data-testid="timeline"]'));
};

// Playback moves the playhead on every frame, and this screen follows it. These panels depend only on the project, and
// each part of them that shows the playhead subscribes to it itself, so a played frame leaves the rest alone (KI-56).
const SteadyRail = memo(Rail);
const SteadyAssetPanel = memo(AssetPanel);
const SteadyLayersPanel = memo(LayersPanel);
const SteadyTimeline = memo(Timeline);
const SteadyInspector = memo(Inspector);

export function EditorScreen() {
  const doc = useProjectStore((s) => s.doc);
  const session = useProjectStore((s) => s.session);
  const projectId = useProjectStore((s) => s.projectId);
  const availability = useProjectStore((s) => s.availability);
  const message = useEditorStore((s) => s.message);
  const tick = useEditorStore((s) => s.playhead);
  const mode = useEditorStore((s) => s.mode);
  const safeAreas = useEditorStore((s) => s.safeAreas);
  const go = useGo();
  const [exportOpen, setExportOpen] = useState(false);
  // `/editor?export=1` opens the Export dialog: the Workflow bar's step 9 (DEV-056 record, Q4).
  const [params, setParams] = useSearchParams();
  const wantsExport = params.get('export') === '1';
  useEffect(() => {
    if (!wantsExport) return;
    if (doc) setExportOpen(true);
    setParams({}, { replace: true });
  }, [wantsExport, doc, setParams]);

  useProjectPlayback(doc, session, projectId, tick);

  const missing = useMemo(() => new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k)), [availability]);
  const fontsVersion = useFontsVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fontsVersion makes text be measured again once its faces load
  const ctx = useMemo(() => editorContext(missing), [missing, fontsVersion]);

  // Every other editor shortcut goes through the registry, so that Settings can rebind it (SYS-03, DEC-047).
  const fps = doc?.settings.fps ?? 30;
  useShortcuts({
    'project.export': () => setExportOpen(true),
    'playback.toggle': (e) => (onButton(e) ? false : togglePlay()),
    'playback.start': () => seekTo(0),
    'playback.end': () => (doc ? seekTo(lastFrameTick(doc)) : false),
    'playback.previousFrame': () => stepFrames(-1),
    'playback.nextFrame': () => stepFrames(1),
    'playback.backSecond': () => stepFrames(-fps),
    'playback.forwardSecond': () => stepFrames(fps),
    'playback.loop': () => toggleLoop(),
    'playback.shuttleBack': () => shuttle(-1),
    'playback.shuttleForward': () => shuttle(1),
    // Keys first, as Delete does: with keys selected, Duplicate and Copy act on them; with none, Copy and Paste pass on.
    'edit.copy': (e) => (onLayers(e) ? copySelectedKeys() : false),
    'edit.paste': (e) => (onLayers(e) ? pasteCopiedKeys() : false),
    'edit.duplicate': (e) => (onLayers(e) ? duplicateSelectedKeys() || duplicateSelection() : false),
    'edit.delete': (e) => (onLayers(e) ? deleteAny() : false),
    'edit.deselect': () => {
      const ed = useEditorStore.getState();
      ed.select([]);
      ed.selectClips([]);
      ed.selectKeys([]);
    },
    'layer.group': (e) => (onLayers(e) ? groupSelection() : false),
    'layer.ungroup': (e) => (onLayers(e) ? ungroupSelection() : false),
    'layer.forward': (e) => (onLayers(e) ? reorderSelection('forward') : false),
    'layer.front': (e) => (onLayers(e) ? reorderSelection('front') : false),
    'layer.backward': (e) => (onLayers(e) ? reorderSelection('backward') : false),
    'layer.back': (e) => (onLayers(e) ? reorderSelection('back') : false),
    'layer.lock': () => {
      // DD-08: Shift+L locks or unlocks the layer.
      const sel = useEditorStore.getState().selection.filter((id) => doc?.entities.layers[id]);
      if (!doc || sel.length === 0) return false;
      setLockedFor(sel, !sel.every((id) => doc.entities.layers[id]!.locked));
    },
    'layer.hide': () => {
      const sel = useEditorStore.getState().selection.filter((id) => doc?.entities.layers[id] && doc.entities.layers[id]!.kind !== 'camera');
      if (!doc || sel.length === 0) return false;
      setVisibleFor(sel, !sel.every((id) => doc.entities.layers[id]!.visible));
    },
    'view.cameraStage': () => toggleMode(),
    'keyframe.add': () => addKeyAtPlayhead(),
    'keyframe.previous': () => jumpKey(-1),
    'keyframe.next': () => jumpKey(1),
    'keyframe.earlier': () => nudgeKeys(-1),
    'keyframe.later': () => nudgeKeys(1),
    'clip.earlier': () => (useEditorStore.getState().clips.length > 0 ? nudgeClips(-1) : false),
    'clip.later': () => (useEditorStore.getState().clips.length > 0 ? nudgeClips(1) : false),
    'clip.earlierSecond': () => (useEditorStore.getState().clips.length > 0 ? nudgeClips(-fps) : false),
    'clip.laterSecond': () => (useEditorStore.getState().clips.length > 0 ? nudgeClips(fps) : false),
    'timeline.inPoint': () => setInPoint(),
    'timeline.outPoint': () => setOutPoint(),
    'timeline.clearRange': () => clearRange(),
    'timeline.split': () => splitAtPlayhead(),
    'timeline.snap': () => toggleSnap(),
    // While the Curves view shows, + and − zoom the graph, because the dope sheet is hidden (DD-30).
    'timeline.zoomIn': () => (useEditorStore.getState().timelineView === 'curves' ? graphBus.send({ type: 'zoom', factor: 1 / 1.5 }) : useEditorStore.getState().setZoom(useEditorStore.getState().zoom * 1.5)),
    'timeline.zoomOut': () => (useEditorStore.getState().timelineView === 'curves' ? graphBus.send({ type: 'zoom', factor: 1.5 }) : useEditorStore.getState().setZoom(useEditorStore.getState().zoom / 1.5)),
  });

  if (!doc || !session)
    return (
      <div className="flex h-full flex-col bg-app">
        <EditorHeader />
        <WorkflowBar step={7} />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="editor" title="No project is open" action={<Button variant="primary" onClick={() => go({ to: 'home' })}>Go to Home</Button>}>
            Create or open a project on Home, then arrange its scenes here.
          </EmptyState>
        </div>
      </div>
    );

  const scenes = sceneStarts(doc);
  const scene = currentScene(doc);
  const layerCount = Object.values(doc.entities.layers).filter((l) => l.kind !== 'camera').length;
  const clipCount = Object.keys(doc.entities.clips).length;

  // Local keys: canvas nudging and the layer tree's own arrow keys stay here and run before the dispatcher, which
  // ignores a key that is already default-prevented (DEC-047 item 5).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isTyping(e.target) || e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (e.metaKey || e.ctrlKey || e.altKey || !e.key.startsWith('Arrow')) return;
    const target = e.target as HTMLElement;
    if (target.getAttribute('role') === 'treeitem') return; // the tree moves its focus
    if (target.dataset['canvas'] !== 'true' || useEditorStore.getState().selection.length === 0) return;
    const step = e.shiftKey ? 10 : 1;
    const [dx, dy] = e.key === 'ArrowLeft' ? [-step, 0] : e.key === 'ArrowRight' ? [step, 0] : e.key === 'ArrowUp' ? [0, -step] : [0, step];
    e.preventDefault();
    nudgeSelection(dx!, dy!, ctx, tick);
  };

  const toggle = 'flex h-28 items-center gap-6 px-10 text-label';
  return (
    <div className="flex h-full flex-col bg-app" onKeyDown={onKeyDown}>
      <EditorHeader onExport={() => setExportOpen(true)} />
      <WorkflowBar step={7} />
      {exportOpen ? <ExportDialog open onClose={() => setExportOpen(false)} doc={doc} /> : null}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1">
            <SteadyRail />
            <div className="flex w-280 shrink-0 flex-col border-r border-line-subtle bg-panel">
              <SteadyAssetPanel doc={doc} session={session} />
              <SteadyLayersPanel doc={doc} />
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
          <SteadyTimeline doc={doc} />
        </div>
        <SteadyInspector doc={doc} />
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
    <AppHeader
      title="Editor" variant="editor"
      homeLink
      leading={
        <>
          <EditMenu />
          <ProjectChip />
        </>
      }
      actions={
        <>
          <TaskButton />
          <SettingsButton />
          <NavLink to={href({ to: 'preview' })} className="flex h-28 items-center gap-6 rounded-md px-8 text-label text-fg-2 hover:bg-raised hover:text-fg">
            <Icon name="play" size={13} />
            Preview
          </NavLink>
          <NavLink to={href({ to: 'library' })} className="flex h-28 items-center gap-6 rounded-md px-8 text-label text-fg-2 hover:bg-raised hover:text-fg">
            <Icon name="assets" size={13} />
            Asset Library
          </NavLink>
          {onExport ? (
            <Button size="sm" variant="primary" icon="export" onClick={onExport}>
              Export
            </Button>
          ) : null}
        </>
      }
    />
  );
}
