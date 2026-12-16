// The inspector's motion presets (ANIM-04; main-animation-inspector.png): each button bakes the preset into the
// layer's keys at the playhead with its default settings. Speed, loops and direction are set in the Motion
// Library, which the link opens.
import { useNavigate } from 'react-router';
import type { Layer } from '../../../shared/schema';
import { MOTION_PRESETS } from '../../../shared/commands';
import { Icon } from '../../ui';
import { useEditorStore } from './editorStore';
import { applyPresetTo, presetReview } from './textActions';

export function PresetSection({ layer, readOnly }: { layer: Layer; readOnly: boolean }) {
  const navigate = useNavigate();
  // The review text depends on the playhead (the range starts there).
  useEditorStore((s) => s.playhead);
  return (
    <section aria-labelledby={`presets-${layer.id}`} className="flex flex-col gap-6">
      <div className="mb-2 flex items-center justify-between">
        <h3 id={`presets-${layer.id}`} className="text-[11px] font-semibold uppercase tracking-wide text-fg-3">
          Animation presets
        </h3>
        <button type="button" onClick={() => navigate('/library?tab=motion')} className="text-label font-medium text-accent-text hover:underline">
          Motion library
        </button>
      </div>
      <div className="grid grid-cols-3 gap-6">
        {MOTION_PRESETS.map((p) => {
          // A locked layer keeps the buttons focusable, with the reason (as Button's disabledReason).
          const tip = readOnly ? 'Locked. Unlock the layer to apply a preset.' : `Apply ${p.name} at the playhead. ${presetReview(p.id, {})}`;
          return (
            <button
              key={p.id}
              type="button"
              aria-disabled={readOnly || undefined}
              title={tip}
              aria-label={`Apply ${p.name} at the playhead`}
              aria-describedby={`presets-${layer.id}-note`}
              onClick={() => !readOnly && applyPresetTo(layer.id, p.id)}
              className="flex flex-col items-center gap-2 rounded-md border border-line bg-raised px-2 py-6 text-label text-fg hover:border-accent aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--disabled-opacity)] aria-disabled:hover:border-line"
            >
              <Icon name="motion" size={15} className="text-accent-text" />
              {p.name}
              <span className="text-[11px] text-fg-3">
                {p.seconds}s{p.loops ? ' · loop' : ''}
              </span>
            </button>
          );
        })}
      </div>
      <p id={`presets-${layer.id}-note`} className="text-[11px] text-fg-3">
        {readOnly ? 'Locked. Unlock the layer to apply a preset. ' : ''}Adds editable keys from the playhead and replaces keys of the same properties in that range. Undo removes them in one step.
      </p>
    </section>
  );
}
