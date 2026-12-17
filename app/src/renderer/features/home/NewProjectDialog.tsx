// New project dialog (SCR-01, PROJ-01; design: home-new-project-dialog.png). Blank and Import start modes are
// in the MVP; AI and Script are disabled with a reason, Template is Could (SCREEN_SPECIFICATIONS SCR-01).
import { useMemo, useState } from 'react';
import { useLeaveGuard } from '../../nav';
import { Button, Dialog, Icon, type IconName } from '../../ui';
import { cx } from '../../ui/cx';
import { CANVAS_LIMITS, NEW_PROJECT_DEFAULTS, projectNameProblem, type Grant, type ProjectSettings } from '../../../shared/schema';
import { createProject, errorText, openProjectFromDialog } from '../../state/projectActions';

/** Aspect presets and resolutions from the design (`design/assets/mock-data/Home.json`, RATIOS). */
const RATIOS: { id: string; label: string; w: number; h: number; sizes: [number, number][]; def: [number, number] }[] = [
  { id: '16:9', label: 'Landscape', w: 16, h: 9, sizes: [[1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]], def: [1920, 1080] },
  { id: '9:16', label: 'Vertical', w: 9, h: 16, sizes: [[720, 1280], [1080, 1920], [2160, 3840]], def: [1080, 1920] },
  { id: '1:1', label: 'Square', w: 1, h: 1, sizes: [[1080, 1080], [2048, 2048]], def: [1080, 1080] },
  { id: '4:5', label: 'Portrait', w: 4, h: 5, sizes: [[1080, 1350]], def: [1080, 1350] },
  { id: '4:3', label: 'Classic', w: 4, h: 3, sizes: [[1440, 1080], [1024, 768]], def: [1440, 1080] },
  { id: '21:9', label: 'Cinematic', w: 21, h: 9, sizes: [[2560, 1080], [3440, 1440]], def: [2560, 1080] },
  { id: 'custom', label: 'Any size', w: 3, h: 2, sizes: [], def: [1600, 900] },
];
/** Canvas colours shown in the design dialog. */
const COLOURS = ['#111318', '#FFFFFF', '#0F2A44', '#1F3B2D', '#F2C48D'];
const COLOUR_NAMES: Record<string, string> = { '#111318': 'Near black', '#FFFFFF': 'White', '#0F2A44': 'Navy', '#1F3B2D': 'Forest green', '#F2C48D': 'Sand' };
const FPS = [24, 25, 30, 50, 60] as const;
const RATES = [44100, 48000] as const;

const MODES: { id: string; icon: IconName; title: string; desc: string; reason?: string }[] = [
  { id: 'blank', icon: 'plus', title: 'Blank project', desc: 'Empty timeline' },
  { id: 'ai', icon: 'aiStudio', title: 'Create with AI prompt', desc: 'Describe it, get scenes', reason: 'Not part of the MVP: the AI Director is deferred.' },
  { id: 'script', icon: 'script', title: 'Create from script', desc: 'Paste or upload a script', reason: 'Not part of the MVP: script mode is deferred.' },
  { id: 'tpl', icon: 'templates', title: 'Create from template', desc: 'Start from a layout', reason: 'Not available yet: templates come in a later version.' },
  { id: 'import', icon: 'upload', title: 'Import existing project', desc: 'Open a .msproj folder' },
];

const field = 'h-30 rounded-md border border-line bg-panel px-10 text-body text-fg outline-none focus:border-accent';

export function NewProjectDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState<string>(NEW_PROJECT_DEFAULTS.name);
  const [description, setDescription] = useState('');
  const [folder, setFolder] = useState<Grant | null>(null);
  const [colour, setColour] = useState(COLOURS[0]!);
  const [ratio, setRatio] = useState('16:9');
  const [size, setSize] = useState<[number, number]>([1920, 1080]);
  const [custom, setCustom] = useState({ w: '1600', h: '900' });
  const [fps, setFps] = useState<(typeof FPS)[number]>(30);
  const [rate, setRate] = useState<(typeof RATES)[number]>(48000);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; folder?: string; size?: string; form?: string }>({});

  // The leave guard (REQ-05 AC2 on an MVP screen, Q-04): a form with edits asks before any navigation leaves it.
  const edited =
    open &&
    (name !== NEW_PROJECT_DEFAULTS.name || description !== '' || folder !== null || colour !== COLOURS[0] || ratio !== '16:9' || size[0] !== 1920 || size[1] !== 1080 || fps !== 30 || rate !== 48000);
  useLeaveGuard(edited, { title: 'Leave New project?', body: 'The new project has not been created. If you leave, its settings are lost.' });

  const isCustom = ratio === 'custom';
  const dims = useMemo<[number, number]>(() => (isCustom ? [Number(custom.w), Number(custom.h)] : size), [isCustom, custom, size]);
  const sizeProblem = (() => {
    const [w, h] = dims;
    if (!Number.isInteger(w) || !Number.isInteger(h)) return 'Enter whole numbers.';
    if (w < CANVAS_LIMITS.minW || w > CANVAS_LIMITS.maxW || h < CANVAS_LIMITS.minH || h > CANVAS_LIMITS.maxH)
      return `Width must be ${CANVAS_LIMITS.minW}–${CANVAS_LIMITS.maxW} px and height ${CANVAS_LIMITS.minH}–${CANVAS_LIMITS.maxH} px.`;
    return null;
  })();

  const browse = async () => {
    const r = await window.msApi?.dialogs.chooseFolder({ purpose: 'project' });
    if (r?.ok && r.value) {
      setFolder(r.value);
      setErrors(({ folder: _gone, ...rest }) => rest);
    }
  };

  const submit = async () => {
    const next = {
      ...(projectNameProblem(name) ? { name: projectNameProblem(name)! } : {}),
      ...(folder ? {} : { folder: 'Choose where to save the project.' }),
      ...(sizeProblem ? { size: sizeProblem } : {}),
    };
    setErrors(next);
    if (Object.keys(next).length > 0 || !folder) return;
    const settings: ProjectSettings = { ...NEW_PROJECT_DEFAULTS.settings, width: dims[0], height: dims[1], fps, sampleRate: rate, background: colour };
    setBusy(true);
    const r = await createProject({ folder, name, ...(description.trim() ? { description: description.trim() } : {}), settings });
    setBusy(false);
    if (r.ok) {
      onCreated();
      return;
    }
    if (r.error.code === 'E_GRANT') setFolder(null);
    setErrors(r.error.details?.field === 'name' ? { name: r.error.message } : { form: errorText(r.error) });
  };

  const pickMode = async (id: string) => {
    if (id !== 'import') return;
    const r = await openProjectFromDialog();
    if (r?.ok) onCreated();
    else if (r) setErrors({ form: errorText(r.error) });
  };

  return (
    <Dialog
      open={open}
      title="New project"
      width={940}
      onRequestClose={() => (busy ? false : onClose())}
      footer={
        <div className="flex w-full items-center justify-between">
          <p className="text-label text-fg-2">Creates the project, then opens the Asset Library so you can import images.</p>
          <div className="flex gap-8">
            <Button onClick={onClose} {...(busy ? { disabledReason: 'Creating the project…' } : {})}>
              Cancel
            </Button>
            <Button variant="primary" busy={busy} onClick={() => void submit()}>
              Create project
            </Button>
          </div>
        </div>
      }
    >
      <section aria-labelledby="np-start" className="mb-16">
        <h3 id="np-start" className="mb-8 text-label font-semibold text-fg-2">
          Start from
        </h3>
        <div className="grid grid-cols-5 gap-8">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m.id === 'blank'}
              aria-disabled={m.reason ? true : undefined}
              title={m.reason}
              onClick={() => void (m.reason ? undefined : pickMode(m.id))}
              className={cx(
                'flex min-h-72 flex-col items-start gap-2 rounded-lg border px-12 py-10 text-left',
                m.id === 'blank' ? 'border-accent bg-selected' : 'border-line bg-panel hover:bg-raised',
                m.reason && 'cursor-not-allowed',
              )}
            >
              <span className={cx('flex items-center gap-6 text-body font-semibold text-fg', m.reason && 'opacity-[var(--disabled-opacity)]')}>
                <Icon name={m.icon} className="text-accent-text" />
                {m.title}
              </span>
              <span className={cx('text-label text-fg-3', m.reason && 'opacity-[var(--disabled-opacity)]')}>{m.desc}</span>
              {m.reason ? <span className="text-label text-fg-2">{m.reason}</span> : null}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-24 border-t border-line-subtle pt-16">
        <section aria-labelledby="np-details" className="flex flex-col gap-12">
          <h3 id="np-details" className="text-label font-semibold text-fg-2">
            Details
          </h3>
          <div className="grid grid-cols-[120px_1fr] items-start gap-12 text-body text-fg-2">
            <label htmlFor="np-name" className="pt-6">
              Project name
            </label>
            <span className="flex flex-col gap-4">
              <input
                id="np-name"
                data-autofocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby="np-name-error"
                className={field}
              />
              <span id="np-name-error" role={errors.name ? 'alert' : undefined} className="text-label text-error-text">
                {errors.name}
              </span>
            </span>
          </div>
          <label className="grid grid-cols-[120px_1fr] items-center gap-12 text-body text-fg-2">
            <span>Description</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" maxLength={2000} className={field} />
          </label>
          <div className="grid grid-cols-[120px_1fr] items-start gap-12 text-body text-fg-2">
            <span id="np-storage" className="pt-6">
              Storage
            </span>
            <span className="flex flex-col gap-4">
              <span className="flex gap-8">
                <span className={cx(field, 'flex flex-1 items-center truncate', !folder && 'text-fg-muted')} aria-live="polite">
                  {folder ? folder.displayName : 'No folder chosen'}
                </span>
                <Button aria-describedby="np-storage" onClick={() => void browse()}>
                  Browse
                </Button>
              </span>
              <span role={errors.folder ? 'alert' : undefined} className="text-label text-error-text">
                {errors.folder}
              </span>
            </span>
          </div>
          <div className="grid grid-cols-[120px_1fr] items-center gap-12 text-body text-fg-2">
            <span id="np-colour">Canvas color</span>
            <span role="radiogroup" aria-labelledby="np-colour" className="flex gap-8">
              {COLOURS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={colour === c}
                  aria-label={COLOUR_NAMES[c] ?? c}
                  onClick={() => setColour(c)}
                  className={cx('h-24 w-24 rounded-md border', colour === c ? 'border-accent ring-2 ring-accent' : 'border-line-strong')}
                  style={{ background: c }}
                />
              ))}
            </span>
          </div>
        </section>

        <section aria-labelledby="np-format" className="flex flex-col gap-12">
          <h3 id="np-format" className="text-label font-semibold text-fg-2">
            Aspect ratio
          </h3>
          <div role="radiogroup" aria-labelledby="np-format" className="grid grid-cols-4 gap-8">
            {RATIOS.map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={ratio === r.id}
                onClick={() => {
                  setRatio(r.id);
                  setSize(r.def);
                }}
                className={cx('flex h-76 flex-col items-center justify-center gap-2 rounded-lg border', ratio === r.id ? 'border-accent bg-selected' : 'border-line bg-panel hover:bg-raised')}
              >
                <span className="text-body font-semibold text-fg">{r.id === 'custom' ? 'Custom' : r.id}</span>
                <span className="text-label text-fg-3">{r.label}</span>
              </button>
            ))}
          </div>
          {isCustom ? (
            <div className="flex items-center gap-8 text-body text-fg-2">
              <label className="flex items-center gap-6">
                Width
                <input inputMode="numeric" value={custom.w} onChange={(e) => setCustom((c) => ({ ...c, w: e.target.value }))} className={cx(field, 'w-80')} aria-invalid={sizeProblem ? true : undefined} />
              </label>
              <label className="flex items-center gap-6">
                Height
                <input inputMode="numeric" value={custom.h} onChange={(e) => setCustom((c) => ({ ...c, h: e.target.value }))} className={cx(field, 'w-80')} aria-invalid={sizeProblem ? true : undefined} />
              </label>
              <span className="text-label text-fg-3">px</span>
            </div>
          ) : (
            <div role="radiogroup" aria-label="Resolution" className="flex flex-wrap gap-6">
              {RATIOS.find((r) => r.id === ratio)?.sizes.map(([w, h]) => (
                <button
                  key={`${w}x${h}`}
                  type="button"
                  role="radio"
                  aria-checked={size[0] === w && size[1] === h}
                  onClick={() => setSize([w, h])}
                  className={cx('h-26 rounded-full border px-10 text-ctl-sm', size[0] === w && size[1] === h ? 'border-accent bg-selected text-fg' : 'border-line text-fg-2 hover:bg-raised')}
                >
                  {w}×{h}
                </button>
              ))}
            </div>
          )}
          <p role={errors.size || sizeProblem ? 'alert' : undefined} className="min-h-16 text-label text-error-text">
            {isCustom ? (errors.size ?? sizeProblem) : null}
          </p>
          <label className="grid grid-cols-[120px_1fr] items-center gap-12 text-body text-fg-2">
            Frame rate
            <select value={fps} onChange={(e) => setFps(Number(e.target.value) as (typeof FPS)[number])} className={field}>
              {FPS.map((f) => (
                <option key={f} value={f}>
                  {f} fps
                </option>
              ))}
            </select>
          </label>
          <label className="grid grid-cols-[120px_1fr] items-center gap-12 text-body text-fg-2">
            Audio sample rate
            <select value={rate} onChange={(e) => setRate(Number(e.target.value) as (typeof RATES)[number])} className={field}>
              {RATES.map((r) => (
                <option key={r} value={r}>
                  {r / 1000} kHz
                </option>
              ))}
            </select>
          </label>
          <div className="rounded-lg border border-line bg-panel px-12 py-10">
            <p className="text-body font-semibold text-fg">{name || 'Untitled project'}</p>
            <p className="text-label text-fg-3">
              {dims[0]}×{dims[1]} · {isCustom ? 'Custom' : ratio} · {fps} fps · {rate / 1000} kHz
            </p>
          </div>
        </section>
      </div>
      {errors.form ? (
        <p role="alert" className="mt-12 text-body text-error-text">
          {errors.form}
        </p>
      ) : null}
    </Dialog>
  );
}
