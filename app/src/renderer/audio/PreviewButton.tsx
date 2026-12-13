// Play or stop the preview of one audio asset (ASSET-02). One preview plays at a time; a decode failure says so.
import { useState } from 'react';
import { IconButton } from '../ui';
import { toast } from '../state/toastStore';
import { audioEngine } from './engine';
import { useAudioEngine } from './Waveform';

export function PreviewButton({ assetId, name, sampleRate, disabled }: { assetId: string; name: string; sampleRate: number; disabled?: boolean }) {
  useAudioEngine();
  const [busy, setBusy] = useState(false);
  const playing = audioEngine.previewId === assetId;
  const label = playing ? `Stop preview of ${name}` : `Preview ${name}`;
  return (
    <IconButton
      icon={playing ? 'stop' : 'play'}
      label={label}
      aria-pressed={playing}
      {...(audioEngine.available ? {} : { title: 'Not available: the app has no audio output on this computer' })}
      disabled={disabled || busy || !audioEngine.available}
      onClick={async () => {
        if (playing) return audioEngine.stopPreview();
        setBusy(true);
        const ok = await audioEngine.preview(assetId, sampleRate);
        setBusy(false);
        if (!ok) toast({ tone: 'error', title: `${name} could not be played`, detail: 'The file could not be read or decoded. Relink or replace it in the Asset Library.' });
      }}
    />
  );
}
