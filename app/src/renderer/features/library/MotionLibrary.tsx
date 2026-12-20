// SCR-03 Library, Motion tab (ANIM-04; library-motion.png), reduced for M8 (DD-22): the PQ-08 presets, each with
// a preview, its settings (speed, loops, direction) and "Apply in editor to selected layer", which bakes keys at
// the editor's playhead (DD-21). Six more presets and an Emphasis filter are Phase 12 additions (DD-29, ANIM-10). The
// design's other 15 motions need a rig or a sprite and are not listed.
import { useEffect, useRef, useState } from 'react';
import { useGo } from '../../nav';

import {
  MOTION_PRESETS,
  PRESET_LOOPS,
  PRESET_SPEED,
  defaultSettings,
  normalizeSettings,
  presetDirections,
  presetProblem,
  type MotionPreset,
  type PresetDirection,
  type PresetSettings,
} from '../../../shared/commands';
import { Button, Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { useEditorStore } from '../editor/editorStore';
import { applyPresetTo, presetReview } from '../editor/textActions';

type Filter = 'all' | MotionPreset['category'];
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All motions' },
  { id: 'entrance', label: 'Entrance' },
  { id: 'exit', label: 'Exit' },
  { id: 'emphasis', label: 'Emphasis' },
  { id: 'loop', label: 'Custom motion' },
];
// The design's category names (Library.json MOT): Bounce is the design's "My bounce path", a custom motion.
const CATEGORY_LABEL: Record<MotionPreset['category'], string> = { entrance: 'Entrance', exit: 'Exit', emphasis: 'Emphasis', loop: 'Custom motion' };
const DIRECTION_LABEL: Record<PresetDirection, string> = { left: 'Left', right: 'Right', up: 'Up', down: 'Down' };
// A turn preset names its two directions as turns (the values stay right and left).
const TURN_LABEL: Record<PresetDirection, string> = { ...DIRECTION_LABEL, right: 'Clockwise', left: 'Counter-clockwise' };

/** The preset as CSS keyframes on a box, for the preview (Web Animations API). */
export function previewFrames(p: MotionPreset, s: PresetSettings): Keyframe[] {
  const horizontal = s.direction === 'left' || s.direction === 'right';
  const sign = s.direction === 'right' || s.direction === 'down' ? 1 : -1;
  const css: Record<string, string> = { linear: 'linear', in: 'ease-in', out: 'ease-out', inOut: 'ease-in-out', hold: 'steps(1, end)' };
  const gain = p.previewGain ?? 1;
  const turn = s.direction === 'left' ? -1 : 1;
  return p.keys.map((k) => {
    // The same function list on every key, so the browser can blend them.
    const move = (k.offset ?? 0) * sign * 100 * gain;
    return {
      offset: k.u,
      transform: `translate(${horizontal ? move : 0}%, ${horizontal ? 0 : move}%) scale(${k.scale ?? 1}) rotate(${(k.rotation ?? 0) * turn}deg)`,
      ...(k.opacity !== undefined ? { opacity: k.opacity } : {}),
      easing: typeof k.ease === 'string' ? (css[k.ease] ?? 'linear') : 'linear',
    };
  });
}

/** The preview runs only when asked (play > 0), so nothing moves unbidden; Stop ends it (onEnd). */
function Preview({ preset, settings, play, onEnd }: { preset: MotionPreset; settings: PresetSettings; play: number; onEnd: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = box.current;
    // jsdom has no Web Animations.
    if (!el || typeof el.animate !== 'function' || play === 0) return;
    const a = el.animate(previewFrames(preset, settings), { duration: (preset.seconds * 1000) / settings.speed, iterations: settings.loops, fill: 'none' });
    a.onfinish = onEnd;
    return () => a.cancel();
    // Primitive dependencies: the settings object is rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, settings.speed, settings.loops, settings.direction, play]);
  return (
    <span className="flex h-120 items-center justify-center overflow-hidden rounded-lg bg-raised">
      <span ref={box} className="block h-36 w-56 rounded-md bg-accent" aria-hidden="true" />
    </span>
  );
}

export function MotionLibrary({ query }: { query: string }) {
  const go = useGo();
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [settings, setSettings] = useState<Record<string, PresetSettings>>({});
  const [play, setPlay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const doc = useProjectStore((s) => s.doc);
  const projectId = useProjectStore((s) => s.projectId);
  const editorProject = useEditorStore((s) => s.projectId);
  const selection = useEditorStore((s) => s.selection);
  useEditorStore((s) => s.playhead);

  const q = query.trim().toLowerCase();
  const shown = MOTION_PRESETS.filter((p) => (filter === 'all' || p.category === filter) && (!q || p.name.toLowerCase().includes(q)));
  const preset = MOTION_PRESETS.find((p) => p.id === selected) ?? null;
  const s = preset ? (settings[preset.id] ?? defaultSettings(preset)) : null;
  const change = (patch: Partial<PresetSettings>) => preset && s && setSettings((all) => ({ ...all, [preset.id]: normalizeSettings(preset, { ...s, ...patch }) }));
  // The editor's selection belongs to the project it was made in.
  const target = editorProject === projectId ? (selection.find((id) => doc?.entities.layers[id]) ?? null) : null;
  const problem = doc ? presetProblem(doc, target) : 'No project is open.';

  return (
    <div className="flex min-h-0 flex-1">
      <nav aria-label="Motion categories" className="flex w-212 shrink-0 flex-col gap-2 border-r border-line-subtle bg-panel p-10">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-current={filter === f.id ? 'page' : undefined}
            onClick={() => setFilter(f.id)}
            className={cx('flex h-32 items-center justify-between rounded-lg px-10 text-left text-body', filter === f.id ? 'bg-raised font-semibold text-fg' : 'text-fg-2 hover:bg-raised')}
          >
            {f.label}
            <span className="text-label text-fg-2">{f.id === 'all' ? MOTION_PRESETS.length : MOTION_PRESETS.filter((p) => p.category === f.id).length}</span>
          </button>
        ))}
        <p className="px-10 pt-8 text-label text-fg-muted">Motions for rigged characters and sprites come later.</p>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-12 overflow-y-auto p-18">
        <p className="text-body text-fg-2">
          <span className="font-semibold text-fg">{FILTERS.find((f) => f.id === filter)!.label}</span> · {shown.length} item{shown.length === 1 ? '' : 's'}
        </p>
        {shown.length === 0 ? (
          <p className="text-label text-fg-3">No motions match.</p>
        ) : (
          <ul aria-label="Motions" className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-12">
            {shown.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={selected === p.id}
                  onClick={() => {
                    setSelected(p.id);
                    setPlaying(false);
                  }}
                  className={cx('flex w-full flex-col overflow-hidden rounded-lg border bg-card text-left', selected === p.id ? 'border-accent' : 'border-line-subtle hover:border-accent')}
                >
                  <span className="relative flex h-120 items-center justify-center bg-raised">
                    <Icon name="motion" size={28} className="text-accent-text" />
                    {p.loops ? (
                      <span className="absolute left-8 top-8 flex items-center gap-2 rounded-sm bg-app px-4 text-[11px] text-fg-2">
                        <Icon name="loop" size={11} /> Loop
                      </span>
                    ) : null}
                    <span className="absolute bottom-8 right-8 rounded-sm bg-app px-4 text-[11px] font-semibold tabular-nums text-fg">{p.seconds}s</span>
                  </span>
                  <span className="px-10 py-8">
                    <span className="block text-body font-semibold text-fg">{p.name}</span>
                    <span className="block text-label text-fg-3">{CATEGORY_LABEL[p.category]} · All layers</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <aside aria-label="Motion details" className="flex w-330 shrink-0 flex-col gap-12 overflow-y-auto border-l border-line-subtle bg-panel p-16">
        {!preset || !s ? (
          <p className="mt-48 text-center text-label text-fg-3">Select an item to preview it and see its details.</p>
        ) : (
          <>
            <div>
              <h2 className="text-h2 font-semibold text-fg">{preset.name}</h2>
              <p className="text-label text-fg-3">
                {CATEGORY_LABEL[preset.category]} · {preset.seconds}s{preset.loops ? ' cycle' : ''} · All layers
              </p>
            </div>
            <Preview preset={preset} settings={s} play={playing ? play : 0} onEnd={() => setPlaying(false)} />
            {playing ? (
              <Button size="sm" icon="stop" onClick={() => setPlaying(false)}>
                Stop preview
              </Button>
            ) : (
              <Button
                size="sm"
                icon="play"
                onClick={() => {
                  setPlay((n) => n + 1);
                  setPlaying(true);
                }}
              >
                Play preview
              </Button>
            )}
            <p className="text-label text-fg-2">{preset.summary}</p>
            {preset.previewGain ? <p className="text-label text-fg-3">The preview shows the movement larger than it will be.</p> : null}
            <fieldset className="flex flex-col gap-10">
              <legend className="mb-6 text-[11px] font-semibold uppercase tracking-wide text-fg-3">Settings</legend>
              <label className="flex flex-col gap-4 text-label text-fg-3">
                <span className="flex justify-between">
                  Speed <span className="tabular-nums text-fg">{s.speed}×</span>
                </span>
                <input type="range" className="accent-[var(--ms-accent-ui)]" min={PRESET_SPEED.min} max={PRESET_SPEED.max} step={0.25} value={s.speed} onChange={(e) => change({ speed: Number(e.target.value) })} aria-valuetext={`${s.speed} times`} />
              </label>
              {preset.loops ? (
                <label className="flex flex-col gap-4 text-label text-fg-3">
                  <span className="flex justify-between">
                    Loops <span className="tabular-nums text-fg">{s.loops}</span>
                  </span>
                  <input type="range" className="accent-[var(--ms-accent-ui)]" min={PRESET_LOOPS.min} max={PRESET_LOOPS.max} step={1} value={s.loops} onChange={(e) => change({ loops: Number(e.target.value) })} aria-valuetext={`${s.loops} ${s.loops === 1 ? 'loop' : 'loops'}`} />
                </label>
              ) : null}
              {presetDirections(preset).length > 0 ? (
              <div role="group" aria-labelledby="motion-direction" className="flex flex-col gap-4 text-label text-fg-3">
                <span id="motion-direction">{preset.directionUse === 'turn' ? 'Direction of turn' : 'Direction of travel'}</span>
                <div className="flex gap-4">
                  {presetDirections(preset).map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={s.direction === d}
                      onClick={() => change({ direction: d })}
                      className={cx('h-26 flex-1 rounded-md border text-label', s.direction === d ? 'border-accent bg-selected text-fg' : 'border-line text-fg-2 hover:bg-raised')}
                    >
                      {(preset.directionUse === 'turn' ? TURN_LABEL : DIRECTION_LABEL)[d]}
                    </button>
                  ))}
                </div>
              </div>
              ) : null}
            </fieldset>
            <p className="text-label text-fg-3">{presetReview(preset.id, s)}</p>
            <p className={cx('text-label', problem ? 'text-warning-text' : 'text-fg-2')}>
              {problem ? (target ? problem : 'Select a layer in the editor first.') : `Applies to “${doc!.entities.layers[target!]!.name}” in the editor.`}
            </p>
            <Button variant="primary" icon="editor" onClick={() => applyPresetTo(target, preset.id, s) && go({ to: 'editor' })} {...(problem ? { disabledReason: target ? problem : 'Select a layer in the editor first.' } : {})}>
              Apply in editor to selected layer
            </Button>
          </>
        )}
      </aside>
    </div>
  );
}
