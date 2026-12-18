// The renderer's read-only mirror of the task service (TASK-01; PROJECT_SCHEMA §7.22). Main sends whole
// snapshots with a sequence number (IPC-81); an older snapshot never replaces a newer one. The mirror holds the
// active tasks of the open project and the finished history of every project (DEV-111); the Task center and the
// Export Manager read all of it, the editor's popover only this session's tasks of the open project.
import { create } from 'zustand';
import { isActive, type BackgroundTask, type TaskSnapshot } from '../../shared/schema';
import { finishedExports } from './finishedExports';
import { toast } from './toastStore';

interface TaskState {
  tasks: BackgroundTask[];
  seq: number;
  take: (s: TaskSnapshot) => void;
}

export const useTaskStore = create<TaskState>()((set, get) => ({
  tasks: [],
  seq: -1,
  take: (s) => {
    if (s.seq <= get().seq) return;
    const before = get().tasks;
    set({ tasks: s.tasks, seq: s.seq });
    for (const t of finishedExports(before, s.tasks)) toast({ tone: 'success', title: 'Export finished', detail: t.name });
  },
}));

export const activeTasks = (tasks: readonly BackgroundTask[]) => tasks.filter(isActive);

/** The popover's tasks: this session's tasks of the open project (restored history is in the Task center). */
export const sessionTasks = (tasks: readonly BackgroundTask[], projectId: string | null) => tasks.filter((t) => !t.restored && projectId !== null && t.projectId === projectId);

const byCreated = (a: BackgroundTask, b: BackgroundTask) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);

/** Subscribes to snapshots for the app's lifetime; returns the unsubscribe function. */
export function watchTasks(): () => void {
  const api = window.msApi;
  if (!api) return () => undefined;
  void Promise.all([api.tasks.list({ scope: 'history' }), api.tasks.list({ scope: 'active' })]).then(([h, a]) => {
    if (useTaskStore.getState().seq >= 0) return;
    useTaskStore.setState({ tasks: [...(h.ok ? h.value : []), ...(a.ok ? a.value : [])].sort(byCreated) });
  });
  return api.tasks.onSnapshot((s) => useTaskStore.getState().take(s));
}

export async function cancelTask(id: string): Promise<void> {
  const r = await window.msApi?.tasks.cancel({ taskId: id });
  if (r && !r.ok) toast({ tone: 'error', title: 'The task could not be cancelled', detail: r.error.message });
}

export async function retryTask(id: string): Promise<string | null> {
  const r = await window.msApi?.tasks.retry({ taskId: id });
  if (!r) return null;
  if (!r.ok) {
    toast({ tone: 'error', title: 'The task could not be retried', detail: r.error.message });
    return null;
  }
  return r.value.taskId;
}
