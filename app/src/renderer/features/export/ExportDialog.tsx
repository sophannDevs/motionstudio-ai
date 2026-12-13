// The Export dialog, reduced by DD-18 (SCR-11, 11-export.png): platform presets at the project's aspect (others
// disabled with the reason, DD-19), the range (EXPORT-03), quality, the file name, and the pre-export check
// (EXPORT-05) from main. "Export now" asks where to save, then starts a task; it queues behind a running
// export (DD-19). Formats outside the MVP are listed disabled with their reason (EXPORT_ENGINE §1).
import { useId, useMemo, useState } from 'react';
import { BUILTIN_PRESETS, QUALITIES, REFRAME_REASON, presetFits, resolveRange, frameCount, type ExportQuality, type RangeChoice } from '../../../shared/export';
import { sceneStarts } from '../../../shared/evaluator';
import { TIMEBASE, type ExportConfig, type ProjectDocument } from '../../../shared/schema';
import { Button, Dialog } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { ExportCheckList, defaultConfig, usePreflight } from './ExportCheck';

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
  const resolved = useMemo(() => resolveRange(doc, range), [doc, range]);
  const preset = BUILTIN_PRESETS.find((p) => p.id === presetId)!;

  const problems = usePreflight(doc, config, range, open);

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
      const r = await window.msApi!.export.start({ projectId, document: doc, config, range, output: g.value });
      if (!r.ok) {
        toast({ tone: 'error', title: 'The export could not start', detail: r.error.message });
        return;
      }
      toast({ tone: 'info', title: 'Export started', detail: 'Follow it in Tasks, in the editor header.', timeout: 5000 });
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
      <div className="flex flex-col gap-16">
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
            <select
              value={range.kind === 'scene' ? `scene:${range.sceneId}` : range.kind}
              onChange={(e) => {
                const v = e.target.value;
                setRange(v.startsWith('scene:') ? { kind: 'scene', sceneId: v.slice(6) } : v === 'inout' ? { kind: 'inout' } : { kind: 'project' });
              }}
              className="h-30 rounded-md border border-line bg-app px-8 text-body text-fg"
            >
              <option value="project">Whole project</option>
              {scenes.map((s, i) => (
                <option key={s.id} value={`scene:${s.id}`}>
                  Scene {i + 1} · {s.title}
                </option>
              ))}
              <option value="inout" disabled={!doc.range}>
                In/out range{doc.range ? '' : ' (not set)'}
              </option>
            </select>
          </label>
          <label className="flex flex-col gap-4 text-label text-fg-2">
            Quality
            <select value={quality} onChange={(e) => setQuality(e.target.value as ExportQuality)} className="h-30 rounded-md border border-line bg-app px-8 text-body text-fg">
              {QUALITIES.map((q) => (
                <option key={q} value={q}>
                  {QUALITY_LABEL[q]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-label text-fg-3" data-testid="export-summary">
          {'problem' in resolved ? resolved.problem : `${seconds.toFixed(2)} s · ${frames} frames at ${preset.fps} fps · ${preset.width}×${preset.height}`}
        </p>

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
