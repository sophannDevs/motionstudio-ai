// Transport bar under the canvas (TIME-03, DD-16): time, go to start and end, step, play and loop.
import type { ProjectDocument } from '../../../shared/schema';
import { lastFrameTick, projectDuration, timecode } from '../../../shared/time';
import { Icon, IconButton } from '../../ui';
import { useKeyLabel } from '../../shortcuts';
import { cx } from '../../ui/cx';
import { useEditorStore } from './editorStore';
import { seekTo, stepFrames, toggleLoop, togglePlay } from './timelineActions';

export function Transport({ doc }: { doc: ProjectDocument }) {
  const { keyLabel } = useKeyLabel();
  const playhead = useEditorStore((s) => s.playhead);
  const playing = useEditorStore((s) => s.playing);
  const rate = useEditorStore((s) => s.rate);
  const loop = useEditorStore((s) => s.loop);
  const fps = doc.settings.fps;
  return (
    <div className="flex h-40 shrink-0 items-center gap-8 border-t border-line-subtle bg-panel px-12" role="toolbar" aria-label="Playback">
      <span className="min-w-[180px] text-body tabular-nums text-fg" data-testid="timecode">
        {timecode(playhead, fps)} <span className="text-fg-3">/ {timecode(projectDuration(doc), fps)}</span>
      </span>
      <div className="flex flex-1 items-center justify-center gap-4">
        <IconButton icon="toStart" label={keyLabel('Go to start', 'playback.start')} onClick={() => seekTo(0)} />
        <IconButton icon="stepBack" label={keyLabel('Previous frame', 'playback.previousFrame')} onClick={() => stepFrames(-1)} />
        <button
          type="button"
          aria-label={keyLabel(playing ? 'Pause' : 'Play', 'playback.toggle')}
          onClick={togglePlay}
          className="flex h-32 w-32 items-center justify-center rounded-full bg-fg text-app hover:opacity-90"
        >
          <Icon name={playing ? 'pause' : 'play'} size={15} />
        </button>
        <IconButton icon="stepForward" label={keyLabel('Next frame', 'playback.nextFrame')} onClick={() => stepFrames(1)} />
        <IconButton icon="toEnd" label={keyLabel('Go to end', 'playback.end')} onClick={() => seekTo(lastFrameTick(doc))} />
        <button
          type="button"
          aria-pressed={loop}
          onClick={toggleLoop}
          className={cx('flex h-28 items-center gap-6 rounded-md px-8 text-label hover:bg-raised', loop ? 'text-accent-text' : 'text-fg-3')}
          title={keyLabel(doc.range ? 'Loop the range' : 'Loop', 'playback.loop')}
        >
          <Icon name="loop" size={14} />
          Loop
        </button>
      </div>
      <span className="min-w-[180px] text-right text-label text-fg-3">{playing && rate !== 1 ? `${rate < 0 ? 'Reverse ' : ''}${Math.abs(rate)}×` : `${fps} fps`}</span>
    </div>
  );
}
