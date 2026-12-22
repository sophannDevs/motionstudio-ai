// Adds the sample cast to the open project (DEV-202, IPC-25): main copies its own images in, then the images and
// the two characters are added as one undo step.
import { addSampleCast, sampleCastProblem } from '../../../shared/commands';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { newId } from '../../state/voiceCommands';

export async function addSampleCastToProject(): Promise<void> {
  const { projectId, doc } = useProjectStore.getState();
  const api = typeof window !== 'undefined' ? window.msApi : undefined;
  if (!projectId || !doc || !api) return;
  const fail = (detail: string) => toast({ tone: 'error', title: 'The sample cast was not added', detail });
  const problem = sampleCastProblem(doc);
  if (problem) return void fail(problem);
  const r = await api.assets.importSample({ projectId }).catch(() => null);
  if (!r) return void fail('The app could not copy the sample images.');
  if (!r.ok) return void fail(r.error.message);
  // The project may have been closed meanwhile; unused files go at the next save.
  const now = useProjectStore.getState();
  if (now.projectId !== projectId || !now.doc) return;
  // A second press (from the other step) may have added them while this one copied.
  const added = sampleCastProblem(now.doc);
  if (added) return void fail(added);
  if (r.value.failures.length > 0) return void fail(r.value.failures.map((f) => `${f.name}: ${f.reason}`).join('\n'));
  if (!now.apply('Add sample cast', addSampleCast(r.value.assets, newId))) return;
  now.setAvailability(Object.fromEntries(r.value.assets.map((a) => [a.id, 'ok' as const])));
  toast({ tone: 'success', title: 'Added the sample cast', detail: 'Alex, Mia and a classroom.' });
}
