// The inspector for audio (AUDIO-02, TIME-01 AC3): the selected audio clips' gain, and the track's gain, mute,
// solo and lock. Out-of-range gain is corrected with an inline message (INTERACTION_SPEC §4).
import { useEffect, useId, useState } from 'react';
import type { ProjectDocument } from '../../../shared/schema';
import { TIMEBASE } from '../../../shared/schema';
import { timecode } from '../../../shared/time';
import { Icon } from '../../ui';
import { cx } from '../../ui/cx';
import { GAIN_DB, KIND_LABEL, setClipGain, setTrackGain, toggleTrack } from './audioActions';
import { MouthSection } from './MouthSection';

export function AudioInspector({ doc, clipIds, trackId }: { doc: ProjectDocument; clipIds: string[]; trackId: string | null }) {
  const clips = clipIds.map((id) => doc.entities.audioClips[id]!).filter((c) => c);
  const track = doc.entities.audioTracks[clips[0]?.audioTrackId ?? trackId ?? ''];
  const fps = doc.settings.fps;
  const locked = clips.some((c) => doc.entities.audioTracks[c.audioTrackId]?.locked) || !!track?.locked;
  const btn = 'flex h-28 items-center gap-6 rounded-md border border-line px-10 text-label hover:bg-raised';
  return (
    <div className="flex flex-col gap-16">
      {clips.length === 1 ? (
        <section className="flex flex-col gap-4">
          <p className="truncate text-body font-semibold text-fg">{doc.entities.assets[clips[0]!.source.assetId]?.name ?? 'Missing audio'}</p>
          <p className="text-label text-fg-3">
            {timecode(clips[0]!.start, fps)} – {timecode(clips[0]!.start + clips[0]!.duration, fps)} · {(clips[0]!.duration / TIMEBASE).toFixed(2)} s
          </p>
        </section>
      ) : clips.length > 1 ? (
        <p className="text-body font-semibold text-fg">{clips.length} audio clips selected</p>
      ) : null}
      {clips.length > 0 ? (
        <DbField
          label={clips.length === 1 ? 'Clip gain' : 'Gain of the selected clips'}
          value={clips.every((c) => c.gainDb === clips[0]!.gainDb) ? clips[0]!.gainDb : null}
          readOnly={locked}
          onCommit={(v) => setClipGain(clips.map((c) => c.id), v)}
        />
      ) : null}
      {clips.length === 1 ? <MouthSection key={clips[0]!.id} doc={doc} clipId={clips[0]!.id} /> : null}
      {track ? (
        <section className="flex flex-col gap-8 border-t border-line-subtle pt-12">
          <h3 className="text-label font-semibold text-fg-2">
            Track · {track.name} <span className="font-normal text-fg-3">({KIND_LABEL[track.kind]})</span>
          </h3>
          <div className="flex flex-wrap gap-8">
            <button type="button" aria-pressed={track.muted} className={cx(btn, track.muted ? 'border-warning text-warning-text' : 'text-fg-2')} onClick={() => toggleTrack(track.id, 'muted')}>
              <Icon name={track.muted ? 'mute' : 'sfx'} size={13} />
              {track.muted ? 'Muted' : 'Mute'}
            </button>
            <button type="button" aria-pressed={track.solo} className={cx(btn, track.solo ? 'border-accent text-accent-text' : 'text-fg-2')} onClick={() => toggleTrack(track.id, 'solo')}>
              <Icon name="solo" size={13} />
              Solo
            </button>
            <button type="button" aria-pressed={track.locked} className={cx(btn, track.locked ? 'border-warning text-warning-text' : 'text-fg-2')} onClick={() => toggleTrack(track.id, 'locked')}>
              <Icon name={track.locked ? 'lock' : 'unlock'} size={13} />
              {track.locked ? 'Locked' : 'Unlocked'}
            </button>
          </div>
          <DbField label="Track gain" value={track.gainDb} readOnly={track.locked} onCommit={(v) => setTrackGain(track.id, v)} />
          {track.locked ? <p className="text-label text-fg-3">The track is locked. Unlock it to change its clips or gain.</p> : null}
        </section>
      ) : null}
    </div>
  );
}

function DbField({ label, value, readOnly, onCommit }: { label: string; value: number | null; readOnly: boolean; onCommit: (v: number) => void }) {
  const id = useId();
  const stored = value === null ? '' : String(value);
  const [text, setText] = useState(stored);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => setText(stored), [stored]);
  const commit = (raw: string) => {
    const n = Number(raw.replace(',', '.').trim());
    if (raw.trim() === '' || !Number.isFinite(n)) {
      setMessage('Enter a number.');
      setText(stored);
      return;
    }
    const v = Math.round(Math.min(GAIN_DB.max, Math.max(GAIN_DB.min, n)) * 10) / 10;
    setMessage(v !== n ? `Gain is limited to ${GAIN_DB.min} to +${GAIN_DB.max} dB.` : null);
    if (String(v) !== stored) onCommit(v);
    setText(String(v));
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-fg-3">
        {label}
      </label>
      <div className={cx('flex h-28 items-center rounded-md border bg-app px-8', message ? 'border-warning' : 'border-line', !readOnly && 'focus-within:border-accent')}>
        <input
          id={id}
          inputMode="decimal"
          value={text}
          placeholder={value === null ? 'Mixed' : undefined}
          readOnly={readOnly}
          aria-readonly={readOnly || undefined}
          aria-describedby={`${id}-msg`}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (!readOnly && text !== stored) commit(text);
          }}
          onKeyDown={(e) => {
            if (readOnly) return;
            if (e.key === 'Enter') commit(text);
            else if (e.key === 'Escape') {
              setText(stored);
              setMessage(null);
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              commit(String((Number(stored) || 0) + (e.shiftKey ? 6 : 1) * (e.key === 'ArrowUp' ? 1 : -1)));
            }
          }}
          className={cx('w-full min-w-0 bg-transparent text-body tabular-nums', readOnly ? 'text-fg-3' : 'text-fg')}
        />
        <span className="pl-4 text-label text-fg-muted">dB</span>
      </div>
      <p id={`${id}-msg`} role="status" className={cx('text-[11px]', message ? 'text-warning-text' : 'sr-only')}>
        {message ?? ''}
      </p>
    </div>
  );
}
