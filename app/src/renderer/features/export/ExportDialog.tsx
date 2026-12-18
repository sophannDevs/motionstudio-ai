// The Export dialog, reduced by DD-18 (SCR-11, 11-export.png): platform presets at the project's aspect (others
// disabled with the reason, DD-19), the range (EXPORT-03), quality, the file name, and the pre-export check
// (EXPORT-05) from main. "Export now" asks where to save, then starts a task; it queues behind a running
// export (DD-19). Formats outside the MVP are listed disabled with their reason (EXPORT_ENGINE §1).
import { useEffect, useId, useMemo, useState } from 'react';
import { BUILTIN_PRESETS, QUALITIES, REFRAME_REASON, presetFits, resolveRange, frameCount, type ExportQuality, type RangeChoice } from '../../../shared/export';
import { sceneStarts } from '../../../shared/evaluator';
import { parseTimecode, projectDuration, timecode } from '../../../shared/time';
import { TIMEBASE, type ExportConfig, type ProjectDocument } from '../../../shared/schema';
import { Button, Dialog, Select } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { clearRange, setRangeTo } from '../editor/timelineActions';
import { ExportCheckList, defaultConfig, usePreflightResult } from './ExportCheck';

const QUALITY_LABEL: Record<ExportQuality, string> = { draft: 'Draft', standard: 'Standard', high: 'High' };
const LATER_FORMATS = ['MOV', 'WebM', 'GIF', 'PNG sequence', 'WAV', 'MP3', 'H.265', 'Transparency'];

export function ExportDialog({ open, onClose, doc }: { open: boolean; onClose: () => void; doc: ProjectDocument }) {
  const projectId = useProjectStore((s) => s.projectId);
  const [presetId, setPresetId] = useState<ExportConfig['presetId']>(() => defaultConfig(doc).presetId);
  const [quality, setQuality] = useState<ExportQuality>('standard');
  const [fileName, setFileName] = useState(doc.project.name);
  const [range, setRange] = useState<RangeChoice>(doc.range ? { kind: 'inout' } : { kind: 'project' });
  const [busy, setBusy] = useState(false);
  const scenes = sceneStarts(doc);
  const nameId = useId();
  const config: ExportConfig = { presetId, quality, fileName };
  const resolved = useMemo(() => resolveRange(doc, range.kind === 'inout' && !doc.range ? { kind: 'project' } : range), [doc, range]);
  const preset = BUILTIN_PRESETS.find((p) => p.id === presetId)!;

  // A custom range is the project's in/out range, so editing it here edits the editor's (one undo step each).
  const effective: RangeChoice = range.kind === 'inout' && !doc.range ? { kind: 'project' } : range;
  const check = usePreflightResult(doc, config, effective, open);
  const problems = check?.problems ?? null;

  const blockers = problems?.filter((p) => p.kind === 'blocker') ?? [];
  const canExport = problems !== null && blockers.length === 0 && !busy;

  const start = async () => {
    if (!projectId || !canExport) return;
    setBusy(true);
    try {
      const g = await window.msApi!.dialogs.saveFile({ purpose: 'exportOutput', suggestedName: fileName.trim().replace(/\.mp4$/i, '') + '.mp4' });
      if (!g.ok) {
        toast({ tone: 'error', title: 'The save dialog could not open', detail: g.error.message });
        return;
      }
      if (!g.value) return; // the person cancelled
      const r = await window.msApi!.export.start({ projectId, document: doc, config, range: effective, output: g.value });
      if (!r.ok) {
        toast({ tone: 'error', title: 'The export could not start', detail: r.error.message });
        return;
      }
      toast({ tone: 'info', title: 'Export started', detail: 'Follow it in Tasks, in the editor header.' });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const seconds = 'problem' in resolved ? 0 : (resolved.end - resolved.start) / TIMEBASE;
  const frames = 'problem' in resolved ? 0 : frameCount(resolved.start, resolved.end, preset.fps);
  return (
    <Dialog
      open={open}
      title="Export video"
      onRequestClose={onClose}
      width={640}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon="export" busy={busy} {...(canExport ? {} : { disabledReason: blockers[0]?.message ?? 'Checking…' })} onClick={() => void start()}>
            Export now
          </Button>
        </>
      }
    >
      <div
        className="flex flex-col gap-16"
        onKeyDown={(e) => {
          if (e.altKey && e.code === 'KeyX' && range.kind === 'inout' && doc.range) {
            e.preventDefault();
            clearRange();
            setRange({ kind: 'project' });
          }
        }}
      >
        <fieldset className="flex flex-col gap-6">
          <legend className="pb-6 text-label font-semibold text-fg-2">Preset · MP4, H.264 and AAC</legend>
          <div className="grid grid-cols-3 gap-6" role="radiogroup" aria-label="Preset">
            {BUILTIN_PRESETS.map((p) => {
              const ok = presetFits(p, doc.settings);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={presetId === p.id}
                  aria-disabled={!ok || undefined}
                  title={ok ? `${p.width}×${p.height}, ${p.fps} fps` : REFRAME_REASON}
                  onClick={() => ok && setPresetId(p.id as ExportConfig['presetId'])}
                  className={cx(
                    'flex flex-col rounded-md border px-8 py-6 text-left text-label',
                    presetId === p.id ? 'border-accent bg-selected text-fg' : 'border-line text-fg-2',
                    ok ? 'hover:bg-raised' : 'cursor-not-allowed opacity-[var(--disabled-opacity)]',
                  )}
                >
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-[11px] text-fg-3">{ok ? `${p.width}×${p.height} · ${p.fps} fps` : REFRAME_REASON}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-fg-3">Not available yet: {LATER_FORMATS.join(', ')}.</p>
        </fieldset>

        <div className="grid grid-cols-2 gap-12">
          <label className="flex flex-col gap-4 text-label text-fg-2">
            Range
            <Select
              value={range.kind === 'scene' ? `scene:${range.sceneId}` : range.kind}
              onChange={(v) => {
                if (v === 'inout' && !doc.range) setRangeTo({ in: 0, out: projectDuration(doc) }); // pre-filled: the whole project
                setRange(v.startsWith('scene:') ? { kind: 'scene', sceneId: v.slice(6) } : v === 'inout' ? { kind: 'inout' } : { kind: 'project' });
              }}
              options={[
                { value: 'project', label: 'Whole project' },
                ...scenes.map((s, i) => ({ value: `scene:${s.id}`, label: `Scene ${i + 1} · ${s.title}` })),
                { value: 'inout', label: 'Custom range' },
              ]}
            />
          </label>
          <label className="flex flex-col gap-4 text-label text-fg-2">
            Quality
            <Select value={quality} onChange={setQuality} options={QUALITIES.map((q) => ({ value: q, label: QUALITY_LABEL[q] }))} />
          </label>
        </div>
        {range.kind === 'inout' && doc.range ? <CustomRange doc={doc} onClear={() => { clearRange(); setRange({ kind: 'project' }); }} /> : null}
        <p className="text-label text-fg-3" data-testid="export-summary">
          {'problem' in resolved ? resolved.problem : `${seconds.toFixed(2)} s · ${frames} frames at ${preset.fps} fps · ${preset.width}×${preset.height}`}
        </p>
        {check?.estimate && !('problem' in resolved) ? (
          <p className="-mt-8 text-label text-fg-3" data-testid="export-estimate">
            Up to about {formatBytes(check.estimate.bytes)}, {formatDuration(check.estimate.durationMs)} to export on this computer (an estimate).
          </p>
        ) : null}

        <label htmlFor={nameId} className="flex flex-col gap-4 text-label text-fg-2">
          File name
          <span className="flex h-30 items-center rounded-md border border-line bg-app px-8 focus-within:border-accent">
            <input id={nameId} value={fileName} onChange={(e) => setFileName(e.target.value)} className="min-w-0 flex-1 bg-transparent text-body text-fg outline-none" />
            <span className="text-label text-fg-muted">.mp4</span>
          </span>
          <span className="text-[11px] text-fg-3">You choose the folder when you export. An existing file is replaced only if you confirm.</span>
        </label>

        <section aria-label="Export check" className="flex flex-col gap-6 rounded-lg border border-line-subtle p-12">
          <h3 className="text-label font-semibold text-fg-2">Export check</h3>
          <ExportCheckList problems={problems} />
        </section>
      </div>
    </Dialog>
  );
}

function formatBytes(n: number): string {
  return n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(0.1, n / 1e6).toFixed(1)} MB`;
}
function formatDuration(ms: number): string {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

/** Start and end of the custom range as timecodes. A value is checked when you leave the field or press Enter;
 * one outside the project is corrected, and the note says so (REQ-02 AC4). Alt+X, or the button, clears the range. */
function CustomRange({ doc, onClear }: { doc: ProjectDocument; onClear: () => void }) {
  const fps = doc.settings.fps;
  const r = doc.range!;
  const [text, setText] = useState({ in: timecode(r.in, fps), out: timecode(r.out, fps) });
  const [error, setError] = useState<{ field: 'in' | 'out'; message: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const msgId = useId();
  useEffect(() => setText({ in: timecode(r.in, fps), out: timecode(r.out, fps) }), [r.in, r.out, fps]);
  const commit = () => {
    const a = parseTimecode(text.in, fps);
    const b = parseTimecode(text.out, fps);
    if (a === null || b === null) {
      setError({ field: a === null ? 'in' : 'out', message: 'Enter times as mm:ss:ff, for example 00:02:15.' });
      return;
    }
    setError(null);
    setRangeTo({ in: a, out: b });
    // The editor shows a toast when it changes the values; this note stays beside the fields, also when nothing changed.
    const now = useProjectStore.getState().doc?.range;
    const wanted = a <= b ? { in: a, out: b } : { in: b, out: a };
    setNote(now && (now.in !== wanted.in || now.out !== wanted.out) ? `Corrected to ${timecode(now.in, fps)} – ${timecode(now.out, fps)}, inside the project.` : null);
    if (now) setText({ in: timecode(now.in, fps), out: timecode(now.out, fps) });
  };
  const field = (key: 'in' | 'out', label: string) => (
    <label className="flex flex-col gap-4 text-label text-fg-2">
      {label}
      <input
        value={text[key]}
        placeholder="mm:ss:ff"
        aria-invalid={error?.field === key ? true : undefined}
        aria-describedby={msgId}
        onChange={(e) => {
          setError(null);
          setText({ ...text, [key]: e.target.value });
        }}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
        className="h-30 rounded-md border border-line bg-app px-8 text-body text-fg outline-none focus:border-accent"
      />
    </label>
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-12">
        {field('in', 'Start')}
        {field('out', 'End')}
      </div>
      <div className="flex items-center justify-between gap-8">
        <p id={msgId} className="text-[11px] text-fg-3">
          Times are mm:ss:ff. Same as the editor's in and out points.
        </p>
        <Button variant="ghost" onClick={onClear}>
          Clear range (Alt+X)
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-label text-error-text">
          {error.message}
        </p>
      ) : note ? (
        <p role="status" className="text-label text-warning-text">
          {note}
        </p>
      ) : null}
    </div>
  );
}
