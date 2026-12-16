// The Preview screen (SCR-10, TIME-06), reduced by DD-18 (10-preview.png, preview-export-check.png): the stage
// at Full, ½ or ¼ quality, a scrub bar with the in/out range and scenes, the transport with loop over the range
// (RA-07), safe areas and aspect guides, mute, and an aside with the Export check (EXPORT-05). Left out by
// DD-18: review notes, the workflow bar, subtitles and speed. Playback is the editor's, so the place, the range
// and the loop carry over between the two screens.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { WorkflowBar } from '../../shell/WorkflowBar';
import { href, useGo } from '../../nav';
import { NavLink } from 'react-router';
import { evaluate, sceneStarts } from '../../../shared/evaluator';
import { BUILTIN_PRESETS } from '../../../shared/export';
import type { ProjectDocument } from '../../../shared/schema';
import { lastFrameTick, projectDuration, snapTick, timecode } from '../../../shared/time';
import { audioEngine } from '../../audio/engine';
import type { EvalContext } from '../../../shared/evaluator';
import type { DisplayList } from '../../../shared/evaluator';
import type { Quality, StageRenderer } from '../../stage/StageRenderer';
import { SAFE_AREAS, safeAreaCorners } from '../../stage/safeAreas';
import { useProjectStore } from '../../state/projectStore';
import { useKeyLabel, useShortcuts } from '../../shortcuts';
import { ProjectChip } from '../../shell/ProjectChip';
import { TaskButton } from '../../shell/TaskPopover';
import { SettingsButton } from '../../shell/SettingsButton';
import { Button, EmptyState, Icon, IconButton } from '../../ui';
import { cx } from '../../ui/cx';
import { useSize } from '../editor/CanvasView';
import { currentScene } from '../editor/editorActions';
import { useEditorStore } from '../editor/editorStore';
import { editorContext, stageFactory } from '../editor/stageContext';
import { useFontsVersion } from '../editor/useFontsVersion';
import { seekTo, stepFrames, toggleLoop, togglePlay } from '../editor/timelineActions';
import { useProjectPlayback } from '../editor/useProjectPlayback';
import { ExportDialog } from '../export/ExportDialog';
import { ExportCheckList, defaultConfig, usePreflight } from '../export/ExportCheck';

const QUALITY_OPTIONS: { value: Quality; label: string }[] = [
  { value: 1, label: 'Full' },
  { value: 0.5, label: '½' },
  { value: 0.25, label: '¼' },
];
/** Aspect guides: where a crop to another platform's shape would fall (preview-safe-areas-9x16.png). */
const ASPECTS = [
  { id: 'none', label: 'None', ratio: 0 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
] as const;
type AspectId = (typeof ASPECTS)[number]['id'];

export function PreviewScreen() {
  const doc = useProjectStore((s) => s.doc);
  const session = useProjectStore((s) => s.session);
  const projectId = useProjectStore((s) => s.projectId);
  const availability = useProjectStore((s) => s.availability);
  const tick = useEditorStore((s) => s.playhead);
  const go = useGo();
  const [quality, setQuality] = useState<Quality>(1);
  const [safe, setSafe] = useState(false);
  const [aspect, setAspect] = useState<AspectId>('none');
  const [muted, setMutedState] = useState(audioEngine.muted);
  const [exportOpen, setExportOpen] = useState(false);
  useProjectPlayback(doc, session, projectId, tick);
  const setMuted = (m: boolean) => {
    audioEngine.setMuted(m);
    setMutedState(m);
  };
  // Mute belongs to Preview: the editor always plays the mix.
  useEffect(() => () => audioEngine.setMuted(false), []);

  // Playback keys, through the registry so that Settings can rebind them (SYS-03). A focused button keeps Space.
  const onButton = (e: { target: EventTarget | null }) => e.target instanceof HTMLElement && (e.target.tagName === 'BUTTON' || e.target.getAttribute('role') === 'button');
  const fps = doc?.settings.fps ?? 30;
  useShortcuts({
    'playback.toggle': (e) => (onButton(e) ? false : togglePlay()),
    'playback.start': () => seekTo(0),
    'playback.end': () => (doc ? seekTo(lastFrameTick(doc)) : false),
    'playback.previousFrame': () => stepFrames(-1),
    'playback.nextFrame': () => stepFrames(1),
    'playback.backSecond': () => stepFrames(-fps),
    'playback.forwardSecond': () => stepFrames(fps),
    'playback.loop': () => toggleLoop(),
    'playback.mute': () => setMuted(!audioEngine.muted),
    'project.export': () => (doc ? setExportOpen(true) : false),
  });

  const missing = useMemo(() => new Set(Object.entries(availability).filter(([, v]) => v === 'missing').map(([k]) => k)), [availability]);
  const fontsVersion = useFontsVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fontsVersion makes text be measured again once its faces load
  const ctx = useMemo(() => editorContext(missing), [missing, fontsVersion]);

  if (!doc || !session)
    return (
      <div className="flex h-full flex-col bg-app">
        <PreviewHeader />
        <WorkflowBar step={8} />
        <div className="flex flex-1 items-center justify-center p-24">
          <EmptyState icon="editor" title="No project is open" action={<Button variant="primary" onClick={() => go({ to: 'home' })}>Go to Home</Button>}>
            Open a project on Home to preview it here.
          </EmptyState>
        </div>
      </div>
    );

  return (
    <div className="flex h-full flex-col bg-app">
      <PreviewHeader onExport={() => setExportOpen(true)} />
      <WorkflowBar step={8} />
      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <PreviewStage doc={doc} session={session} tick={tick} ctx={ctx} quality={quality} safe={safe} aspect={aspect} />
          <ScrubBar doc={doc} />
          <Controls doc={doc} quality={quality} setQuality={setQuality} safe={safe} setSafe={setSafe} aspect={aspect} setAspect={setAspect} muted={muted} setMuted={setMuted} />
        </main>
        <ExportCheckAside doc={doc} onExport={() => setExportOpen(true)} />
      </div>
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} doc={doc} />
    </div>
  );
}

function PreviewHeader({ onExport }: { onExport?: () => void }) {
  return (
    <header className="flex h-44 shrink-0 items-center gap-12 border-b border-line-subtle bg-app px-12" data-component="AppHeader">
      <NavLink to={href({ to: 'home' })} className="flex items-center gap-8 rounded-md px-4 text-body font-semibold text-fg hover:bg-raised" aria-label="MotionStudio AI, go to Home">
        <span className="flex h-24 w-24 items-center justify-center rounded-md bg-accent text-ctl-md font-bold text-fg" aria-hidden="true">
          M
        </span>
      </NavLink>
      <h1 className="text-h2 font-semibold">Preview</h1>
      <ProjectChip />
      <div className="flex-1" />
      <TaskButton />
      <SettingsButton />
      <NavLink to={href({ to: 'editor' })} className="flex h-28 items-center gap-6 rounded-md border border-line px-8 text-label text-fg-2 hover:bg-raised hover:text-fg">
        <Icon name="chevronLeft" size={13} />
        Back to editor
      </NavLink>
      {onExport ? (
        <Button size="sm" variant="primary" icon="export" onClick={onExport}>
          Export…
        </Button>
      ) : null}
    </header>
  );
}

/** The stage: the engine's frame at the chosen quality, scaled to fit, with the guides drawn over it. */
function PreviewStage({ doc, session, tick, ctx, quality, safe, aspect }: { doc: ProjectDocument; session: string; tick: number; ctx: EvalContext; quality: Quality; safe: boolean; aspect: AspectId }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stage = useRef<StageRenderer | null>(null);
  const lastList = useRef<DisplayList | null>(null);
  const [status, setStatus] = useState<'starting' | 'ready' | 'failed'>('starting');
  const { w: availW, h: availH } = useSize(wrap);
  const W = doc.settings.width;
  const H = doc.settings.height;
  const fit = Math.max(0.05, Math.min((availW - 32) / W, (availH - 32) / H));
  const list = useMemo(() => evaluate(doc, tick, ctx), [doc, tick, ctx]);
  lastList.current = list;

  useEffect(() => {
    let live = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setStatus('starting');
    let r: StageRenderer | null = null;
    const offs: (() => void)[] = [];
    void stageFactory()((assetId) => `ms-media://${session}/asset/${encodeURIComponent(assetId)}`)
      .then(async (renderer) => {
        r = renderer;
        await renderer.init(canvas, { width: W, height: H, quality });
        if (!live) return renderer.dispose();
        stage.current = renderer;
        const redraw = () => lastList.current && renderer.render(lastList.current);
        offs.push(renderer.onTexture(redraw), renderer.onContextRestored(redraw));
        setStatus('ready');
        redraw();
      })
      .catch(() => live && setStatus('failed'));
    return () => {
      live = false;
      for (const off of offs) off();
      stage.current = null;
      r?.dispose();
    };
    // Quality changes resize the renderer below instead of recreating it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, W, H]);

  useEffect(() => {
    stage.current?.resize({ width: W, height: H, quality });
    if (lastList.current) stage.current?.render(lastList.current);
  }, [quality, W, H]);

  useEffect(() => {
    if (status === 'ready') stage.current?.render(list);
  }, [list, status]);

  const dispW = Math.round(W * fit);
  const dispH = Math.round(H * fit);
  // Action-safe and title-safe frames, from the same definition as the editor's (CAM-02 AC2).
  const rect = (k: number) => {
    const [tl, , br] = safeAreaCorners(k, W, H) as [{ x: number; y: number }, unknown, { x: number; y: number }];
    return { x: tl.x, y: tl.y, width: br.x - tl.x, height: br.y - tl.y };
  };
  const ratio = ASPECTS.find((a) => a.id === aspect)?.ratio ?? 0;
  const crop = ratio > 0 ? (ratio < W / H ? { width: H * ratio, height: H } : { width: W, height: W / ratio }) : null;
  const px = (n: number) => n / fit;
  return (
    <div ref={wrap} className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden bg-app">
      <div className="relative" style={{ width: dispW, height: dispH }}>
        <canvas ref={canvasRef} data-testid="preview-canvas" data-quality={quality} className="absolute inset-0 h-full w-full" style={{ width: dispW, height: dispH }} aria-label={`Preview of the frame at ${timecode(tick, doc.settings.fps)}`} role="img" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {safe ? SAFE_AREAS.map((k) => <rect key={k} data-safe-area={k} {...rect(k)} fill="none" stroke="var(--color-fg-3)" strokeWidth={px(1)} strokeDasharray={`${px(3)} ${px(3)}`} />) : null}
          {crop ? (
            <g data-aspect-guide={aspect}>
              <path
                d={`M0 0H${W}V${H}H0Z M${(W - crop.width) / 2} ${(H - crop.height) / 2}v${crop.height}h${crop.width}v${-crop.height}Z`}
                fill="rgba(0,0,0,0.45)"
                fillRule="evenodd"
              />
              <rect x={(W - crop.width) / 2} y={(H - crop.height) / 2} width={crop.width} height={crop.height} fill="none" stroke="var(--color-accent)" strokeWidth={px(1.5)} />
            </g>
          ) : null}
        </svg>
        {status === 'failed' ? (
          <p role="alert" className="absolute inset-0 flex items-center justify-center bg-app/80 p-24 text-center text-body text-error-text">
            The preview could not start the graphics renderer. Restart the app, or check that graphics acceleration is on.
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** The scrub bar: the project's time, its scenes, the in/out range, and the playhead. Dragging seeks. */
function ScrubBar({ doc }: { doc: ProjectDocument }) {
  const tick = useEditorStore((s) => s.playhead);
  const bar = useRef<HTMLDivElement>(null);
  const duration = projectDuration(doc);
  const fps = doc.settings.fps;
  const scenes = sceneStarts(doc);
  const at = (t: number) => `${(100 * t) / Math.max(1, duration)}%`;
  const seekAt = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = bar.current!.getBoundingClientRect();
    const t = (Math.max(0, Math.min(r.width, e.clientX - r.left)) / Math.max(1, r.width)) * duration;
    seekTo(Math.min(lastFrameTick(doc), snapTick(t, fps)));
  };
  return (
    <div className="shrink-0 border-t border-line-subtle bg-panel px-16 pt-10">
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label="Playhead"
        aria-valuemin={0}
        aria-valuemax={lastFrameTick(doc)}
        aria-valuenow={tick}
        aria-valuetext={timecode(tick, fps)}
        data-testid="scrub-bar"
        className="relative h-16 cursor-pointer touch-none rounded-sm"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seekAt(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seekAt(e);
        }}
      >
        <div className="absolute inset-x-0 top-6 h-4 rounded-sm bg-raised" />
        {scenes.map((s, i) => (
          <div key={s.id} className="absolute top-6 h-4 border-l border-app" style={{ left: at(s.start), width: at(s.duration) }} title={`Scene ${i + 1} · ${s.title}`} />
        ))}
        {doc.range ? <div data-testid="scrub-range" className="absolute top-4 h-8 rounded-sm bg-accent/40 ring-1 ring-accent" style={{ left: at(doc.range.in), width: at(doc.range.out - doc.range.in) }} /> : null}
        <div className="absolute top-0 h-16 w-2 -translate-x-1/2 rounded-full bg-fg" style={{ left: at(tick) }} />
      </div>
    </div>
  );
}

function Controls(props: {
  doc: ProjectDocument;
  quality: Quality;
  setQuality: (q: Quality) => void;
  safe: boolean;
  setSafe: (v: boolean) => void;
  aspect: AspectId;
  setAspect: (a: AspectId) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;
}) {
  const { keyLabel } = useKeyLabel();
  const { doc } = props;
  const tick = useEditorStore((s) => s.playhead);
  const playing = useEditorStore((s) => s.playing);
  const loop = useEditorStore((s) => s.loop);
  const fps = doc.settings.fps;
  const scenes = sceneStarts(doc);
  const scene = currentScene(doc);
  const sceneIndex = scene ? scenes.findIndex((s) => s.id === scene.id) : -1;
  const toggle = (on: boolean) => cx('flex h-28 items-center gap-6 rounded-md border px-8 text-label hover:bg-raised', on ? 'border-accent bg-selected text-accent-text' : 'border-line text-fg-2');
  return (
    <div className="flex shrink-0 flex-col gap-8 bg-panel px-16 pb-10 pt-8" role="toolbar" aria-label="Playback">
      <div className="flex flex-wrap items-center gap-6">
        <IconButton icon="toStart" label={keyLabel('Go to start', 'playback.start')} onClick={() => seekTo(0)} />
        <IconButton icon="stepBack" label={keyLabel('Previous frame', 'playback.previousFrame')} onClick={() => stepFrames(-1)} />
        <button type="button" aria-label={keyLabel(playing ? 'Pause' : 'Play', 'playback.toggle')} onClick={togglePlay} className="flex h-36 w-36 items-center justify-center rounded-full bg-accent text-fg hover:opacity-90">
          <Icon name={playing ? 'pause' : 'play'} size={15} />
        </button>
        <IconButton icon="stepForward" label={keyLabel('Next frame', 'playback.nextFrame')} onClick={() => stepFrames(1)} />
        <IconButton icon="toEnd" label={keyLabel('Go to end', 'playback.end')} onClick={() => seekTo(lastFrameTick(doc))} />
        <span className="ml-8 text-body font-semibold tabular-nums text-fg" data-testid="preview-timecode">
          {timecode(tick, fps)}
        </span>
        <span className="text-label text-fg-3">
          / {timecode(projectDuration(doc), fps)}
          {scene ? ` · Scene ${sceneIndex + 1} · ${scene.title}` : ''}
        </span>
        <div className="flex-1" />
        <button type="button" aria-pressed={loop} onClick={toggleLoop} className={toggle(loop)} title={keyLabel(doc.range ? 'Loop the in/out range' : 'Loop the project', 'playback.loop')}>
          <Icon name="loop" size={13} />
          Loop
        </button>
        <button type="button" aria-pressed={props.safe} onClick={() => props.setSafe(!props.safe)} className={toggle(props.safe)}>
          <Icon name="safeAreas" size={13} />
          Safe areas
        </button>
        <div role="group" aria-label="Aspect guide" className="flex items-center gap-4">
          {ASPECTS.map((a) => (
            <button key={a.id} type="button" aria-pressed={props.aspect === a.id} onClick={() => props.setAspect(a.id)} className={toggle(props.aspect === a.id)}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-12">
        <label className="flex items-center gap-6 text-label text-fg-2">
          Quality
          <select value={props.quality} onChange={(e) => props.setQuality(Number(e.target.value) as Quality)} className="h-28 rounded-md border border-line bg-app px-8 text-body text-fg">
            {QUALITY_OPTIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </label>
        <IconButton icon={props.muted ? 'mute' : 'sfx'} label={keyLabel('Mute', 'playback.mute')} aria-pressed={props.muted} onClick={() => props.setMuted(!props.muted)} className={props.muted ? 'text-accent-text' : undefined} />
        <span className="text-label text-fg-3" data-testid="preview-range">
          {doc.range ? `Range ${timecode(doc.range.in, fps)} – ${timecode(doc.range.out, fps)}${loop ? ', looping' : ''}` : 'No in/out range: set one in the editor with I and O.'}
        </span>
        <div className="flex-1" />
        <span className="text-[11px] text-fg-3">Space play or pause · ←/→ frame · Home/End · L loop · M mute</span>
      </div>
    </div>
  );
}

/** The Export check aside (preview-export-check.png): the same check as the Export dialog, for its default export. */
function ExportCheckAside({ doc, onExport }: { doc: ProjectDocument; onExport: () => void }) {
  const config = useMemo(() => defaultConfig(doc), [doc]);
  const preset = BUILTIN_PRESETS.find((p) => p.id === config.presetId);
  const problems = usePreflight(doc, config, doc.range ? { kind: 'inout' } : { kind: 'project' });
  const blockers = problems?.filter((p) => p.kind === 'blocker').length ?? 0;
  const count = problems?.length ?? 0;
  return (
    <aside aria-label="Export check" className="flex w-[300px] shrink-0 flex-col gap-12 border-l border-line-subtle bg-panel p-12">
      <h2 className="border-b-2 border-accent pb-6 text-body font-semibold text-fg">Export check</h2>
      {problems !== null && count > 0 ? (
        <div className={cx('flex items-start gap-8 rounded-md border p-10 text-label', blockers > 0 ? 'border-error-text text-error-text' : 'border-warning-text text-warning-text')}>
          <Icon name="warning" size={14} className="mt-2 shrink-0" />
          <span>
            <span className="block font-semibold">{count === 1 ? '1 item to check' : `${count} items to check`}</span>
            <span className="text-fg-2">{blockers > 0 ? 'Fix the items marked as blocking before you export.' : 'You can still export; these are warnings, not blockers.'}</span>
          </span>
        </div>
      ) : null}
      <p className="text-label text-fg-3">
        {doc.range ? 'For the in/out range' : 'For the whole project'} as {preset ? `${preset.name}, ${preset.width}×${preset.height} at ${preset.fps} fps` : 'MP4'}.
      </p>
      <ExportCheckList problems={problems} />
      <div>
        <Button variant="primary" onClick={onExport}>
          Continue to export
        </Button>
      </div>
    </aside>
  );
}
