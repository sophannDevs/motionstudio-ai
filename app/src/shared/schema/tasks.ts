// Background tasks (PROJECT_SCHEMA §7.22, TASK-01). Tasks belong to the main process; the renderer keeps a
// read-only mirror from the `tasks:snapshot` event (IPC-81). Statuses are the six of DD-04.
import { z } from 'zod';
import { fixLinkSchema } from './errors';

export const TASK_STATUSES = ['queued', 'running', 'paused', 'failed', 'done', 'cancelled'] as const;
export const TaskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

const Id = z.string().min(1).max(64);
const Text = (max: number) => z.string().max(max);

export const TaskErrorSchema = z.strictObject({
  code: Text(32),
  message: Text(2000),
  retryable: z.boolean(),
  fix: fixLinkSchema(80).optional(),
});
export type TaskError = z.infer<typeof TaskErrorSchema>;

export const BackgroundTaskSchema = z.strictObject({
  id: Id,
  kind: z.enum(['export', 'voice', 'lipsync', 'cutout', 'aiPlan', 'download', 'import']),
  name: Text(200),
  projectId: Id.optional(),
  resourceClass: z.enum(['gpu', 'cpuHeavy', 'light']),
  status: TaskStatusSchema,
  progress: z.number().min(0).max(1),
  stage: Text(80).optional(),
  etaMs: z.number().int().min(0).optional(),
  pausable: z.boolean(),
  createdAt: Text(40),
  startedAt: Text(40).optional(),
  endedAt: Text(40).optional(),
  error: TaskErrorSchema.optional(),
  resultRef: z.strictObject({ kind: z.enum(['asset', 'take', 'plan', 'file']), id: Id }).optional(),
  /** Read from the task history at startup (DEV-111): no job is behind it, so it cannot be retried. Not in PS §7.22. */
  restored: z.literal(true).optional(),
});
export type BackgroundTask = z.infer<typeof BackgroundTaskSchema>;

export const isActive = (t: Pick<BackgroundTask, 'status'>): boolean => t.status === 'queued' || t.status === 'running' || t.status === 'paused';

/** Most tasks a list or snapshot carries [A]. */
export const MAX_TASKS = 200;
export const TaskListRequestSchema = z.strictObject({ scope: z.enum(['active', 'history']) });
export const TaskListSchema = z.array(BackgroundTaskSchema).max(MAX_TASKS);
export const TaskIdRequestSchema = z.strictObject({ taskId: Id });
export const TaskClearHistoryResponseSchema = z.strictObject({ tasks: z.number().int().min(0), exports: z.number().int().min(0) });
export const TaskSnapshotSchema = z.strictObject({ tasks: TaskListSchema, seq: z.number().int().min(0) });
export type TaskSnapshot = z.infer<typeof TaskSnapshotSchema>;
