// The renderer's read-only mirror of the task service (TASK-01; PROJECT_SCHEMA §7.22). Main sends whole
// snapshots with a sequence number (IPC-81); an older snapshot never replaces a newer one.
import { create } from 'zustand';
import { isActive, type BackgroundTask, type TaskSnapshot } from '../../shared/schema';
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
    set({ tasks: s.tasks, seq: s.seq });
  },
}));

export const activeTasks = (tasks: readonly BackgroundTask[]) => tasks.filter(isActive);

/** Subscribes to snapshots for the app's lifetime; returns the unsubscribe function. */
export function watchTasks(): () => void {
  const api = window.msApi;
  if (!api) return () => undefined;
  void api.tasks.list({ scope: 'active' }).then((r) => {
    if (r.ok && useTaskStore.getState().seq < 0) useTaskStore.setState({ tasks: r.value });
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
