// Playback set-up shared by the editor and Preview (TIME-03, TIME-06, AUDIO-01): both screens drive the same
// playhead, transport and audio engine, so going between them keeps the place and the in/out range.
import { useEffect } from 'react';
import type { ProjectDocument } from '../../../shared/schema';
import { lastFrameTick } from '../../../shared/time';
import { audioEngine } from '../../audio/engine';
import { useEditorStore } from './editorStore';
import { pause, seek, stopTransport } from './timelineActions';

export function useProjectPlayback(doc: ProjectDocument | null, session: string | null, projectId: string | null, tick: number): void {
  useEffect(() => {
    if (useEditorStore.getState().projectId !== projectId) {
      stopTransport();
      useEditorStore.getState().reset(projectId);
    }
  }, [projectId]);
  // Stop playback and any audio preview when leaving the screen.
  useEffect(
    () => () => {
      pause();
      audioEngine.stopPreview();
    },
    [],
  );
  // Decode the audio the clips use, for playback and waveforms (AUDIO-01).
  useEffect(() => {
    if (session) audioEngine.useSession(session);
  }, [session]);
  useEffect(() => {
    if (doc && session) audioEngine.preload(doc);
  }, [doc, session]);
  // Keep the playhead inside the project when scenes or the document change.
  useEffect(() => {
    if (doc && tick > lastFrameTick(doc)) seek(lastFrameTick(doc));
  }, [doc, tick]);
}
