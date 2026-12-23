// The inspector's Gestures for a cut-out character (CHAR-12; DD-33): Wave, Point and Talk, written as ordinary keys
// from the playhead. The arm is suggested from part names; "Raise" turns a wrong guess round.
import { useState } from 'react';
import { GESTURE_LABEL, GESTURE_RULES, PRESET_LOOPS, PRESET_SPEED, armParts, forearmParts, mouthSets, suggestArm, suggestForearm, type GestureKind } from '../../../shared/commands';
import type { Character } from '../../../shared/evaluator';
import type { Layer } from '../../../shared/schema';
import { Button, Select } from '../../ui';
import { addGesture } from './gestureActions';
import { useEditorStore } from './editorStore';

const KINDS: GestureKind[] = ['wave', 'point', 'talk'];

function Slider({ label, value, shown, min, max, step, onChange }: { label: string; value: number; shown: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-8 text-label text-fg-3">
      <span className="w-60 shrink-0">{label}</span>
      <input type="range" aria-label={label} aria-valuetext={shown} value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-accent" />
      <span className="w-30 shrink-0 text-right tabular-nums text-fg-2">{shown}</span>
    </label>
  );
}

export function GestureSection({ layer, c, readOnly }: { layer: Layer; c: Character & { rig: NonNullable<Character['rig']> }; readOnly: boolean }) {
  const rig = c.rig;
  const suggested = suggestArm(rig);
  const arms = armParts(rig);
  const talks = mouthSets(c).length > 0;
  const [chosen, setChosen] = useState<GestureKind>('wave');
  const [arm, setArm] = useState<string | null>(null);
  const [forearm, setForearm] = useState<string | null>(null);
  const [inward, setInward] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [repeats, setRepeats] = useState(3);
  const [seconds, setSeconds] = useState<number>(GESTURE_RULES.talkSeconds.default);
  const [busy, setBusy] = useState(false);
  // A part can go away, or the mouth set with it.
  const kind: GestureKind = chosen === 'talk' && !talks ? 'wave' : chosen;
  const armId = arm !== null && arms.includes(arm) ? arm : suggested.armId;
  const below = forearmParts(rig, armId);
  const forearmId = forearm === '' ? '' : forearm !== null && below.includes(forearm) ? forearm : suggestForearm(rig, armId);
  const noArm = arms.length === 0 ? `“${c.name}” has no part that hangs from another, so there is no arm to move.` : undefined;
  const reason = readOnly ? 'Locked. Unlock the layer to edit its keys.' : kind !== 'talk' ? noArm : undefined;
  const add = async () => {
    setBusy(true);
    const start = useEditorStore.getState().playhead;
    await addGesture({ layerId: layer.id, kind, start, ...(kind === 'talk' ? { seconds } : { armId, ...(forearmId ? { forearmId } : {}), inward, speed, repeats }) });
    setBusy(false);
  };
  const option = (id: string) => ({ value: id, label: rig.parts[id]!.name });
  return (
    <section aria-label="Gestures" className="flex flex-col gap-6">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-fg-3">Gestures</h3>
      <div role="group" aria-label="Gesture" className="grid grid-cols-3 gap-6">
        {KINDS.map((k) => (
          <Button
            key={k}
            size="sm"
            aria-pressed={k === kind}
            // A state variant, so that it wins over the button's own colours.
            className="aria-pressed:border-accent aria-pressed:bg-selected"
            disabledReason={k === 'talk' && !talks ? 'Needs a mouth set with a rest and an open shape. Make one on the Expressions tab.' : undefined}
            onClick={() => setChosen(k)}
          >
            {GESTURE_LABEL[k]}
          </Button>
        ))}
      </div>
      {kind === 'talk' ? (
        <Slider label="Length" value={seconds} shown={`${seconds} s`} min={GESTURE_RULES.talkSeconds.min} max={GESTURE_RULES.talkSeconds.max} step={0.5} onChange={setSeconds} />
      ) : (
        <>
          <label className="flex flex-col gap-2 text-label text-fg-3">
            Arm
            <Select aria-label="Arm" compact value={armId} options={arms.map(option)} onChange={(v) => (setArm(v), setForearm(null))} />
          </label>
          <label className="flex flex-col gap-2 text-label text-fg-3">
            Forearm
            <Select aria-label="Forearm" compact value={forearmId} options={[{ value: '', label: 'None' }, ...below.map(option)]} onChange={setForearm} />
          </label>
          <label className="flex flex-col gap-2 text-label text-fg-3">
            Raise
            <Select
              aria-label="Raise"
              compact
              value={inward ? 'inward' : 'outward'}
              options={[
                { value: 'outward', label: 'Outward' },
                { value: 'inward', label: 'Inward' },
              ]}
              onChange={(v) => setInward(v === 'inward')}
            />
          </label>
          <Slider label="Speed" value={speed} shown={`${speed}×`} min={PRESET_SPEED.min} max={PRESET_SPEED.max} step={0.25} onChange={setSpeed} />
          {kind === 'wave' ? <Slider label="Repeats" value={repeats} shown={String(repeats)} min={PRESET_LOOPS.min} max={PRESET_LOOPS.max} step={1} onChange={setRepeats} /> : null}
        </>
      )}
      <Button size="sm" busy={busy} disabledReason={reason} onClick={() => void add()}>
        Add at playhead
      </Button>
      <p className="text-[11px] text-fg-3">{kind === 'talk' ? 'Approximate talking movement, not lip sync. ' : ''}Adds editable keys from the playhead and replaces keys of the same properties in that range. Undo removes them in one step.</p>
    </section>
  );
}
