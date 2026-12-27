// The VoxCPM2 sidecar supervisor (ARC-19: the one place that spawns processes; DEC-020 JSON-RPC over stdio).
// One long-lived Python process loads the model once and handles one line at a time. It is started on the
// first request, stopped when the app quits, and restarted on the next request if it dies.
// The child gets a minimal environment with the Hugging Face Hub offline, so it never downloads.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export interface VoxcpmConfig {
  python: string;
  script: string;
  /** Hugging Face cache folder holding the pinned model; undefined uses the user's default cache. */
  hfHome?: string;
  device?: string;
  /** float32 or bfloat16; unset or anything else leaves the sidecar's default, bfloat16. */
  dtype?: string;
}

export interface SynthesizeParams {
  chunks: string[];
  outPath: string;
  seed: number;
  cfgValue: number;
  inferenceTimesteps: number;
  pauseMs: number;
  style?: string;
  referenceWav?: string;
}
// What the sidecar sends is checked before use. Unknown fields are dropped.
const amount = z.number().nonnegative();
const LoadResultSchema = z.object({
  device: z.string(),
  sampleRate: z.number().positive(),
  modelVersion: z.string(),
  dtype: z.string().optional(),
});
const SynthesizeResultSchema = z.object({
  sampleRate: z.number().positive(),
  samples: amount,
  durationSec: amount,
  chunks: z.array(z.object({ chars: amount, durationSec: amount })),
  /** Numbers and the precision only, never text. Diagnostics: a bad set is dropped, not a failed line. */
  metrics: z
    .object({ dtype: z.string(), genSec: amount, rtf: amount, retries: amount, refCacheHits: amount, kvLength: amount, mpsAllocatedMb: amount.optional(), mpsDriverMb: amount.optional() })
    .optional()
    .catch(undefined),
});
const ProgressSchema = z.object({ requestId: z.number(), chunk: amount, of: amount });
const ErrorSchema = z.object({ code: z.number(), message: z.string() });
export type LoadResult = z.infer<typeof LoadResultSchema>;
export type SynthesizeResult = z.infer<typeof SynthesizeResultSchema>;

const UNREADABLE = 'The voice engine sent a reply the app could not read.';

export class SidecarError extends Error {
  constructor(
    readonly kind: 'unavailable' | 'cancelled' | 'memory' | 'crashed' | 'failed' | 'timeout',
    message: string,
  ) {
    super(message);
  }
}

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };
type Log = { info: (s: string, m: string, x?: Record<string, unknown>) => void; warn: (s: string, m: string, x?: Record<string, unknown>) => void };

/** Generous: the first load on a CPU took 12.8 s and on the Apple GPU 67.5 s (TE-05); a long line on the CPU can take minutes. */
const LOAD_TIMEOUT_MS = 10 * 60_000;
const LINE_TIMEOUT_MS = 20 * 60_000;
const ENV_KEEP = ['PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'LC_ALL', 'APPDATA', 'LOCALAPPDATA'];

/** Where the sidecar's Python and script are, or a plain reason why voice is unavailable. */
export function resolveVoxcpmConfig(opts: { appPath: string; isPackaged: boolean; platform: string; env: NodeJS.ProcessEnv }): { ok: true; config: VoxcpmConfig } | { ok: false; reason: string } {
  const { env } = opts;
  const script = join(opts.appPath, 'sidecars', 'voxcpm', 'voxcpm_sidecar.py');
  // Development default: the TE-05 environment in experiments/voice (DEV-141). A release would bundle its own.
  const devPython = join(opts.appPath, '..', 'experiments', 'voice', '.venv-vox', opts.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  // V-6: a packaged build never runs an interpreter named by an environment variable; until a release bundles its own, voice is unavailable there.
  const python = opts.isPackaged ? '' : env['MS_VOXCPM_PYTHON'] || devPython;
  if (!python || !existsSync(python)) return { ok: false, reason: 'The VoxCPM2 Python environment is not installed. See the voice setup guide.' };
  if (!existsSync(script)) return { ok: false, reason: 'The voice engine script is missing from this build.' };
  return {
    ok: true,
    config: {
      python,
      script,
      ...(env['MS_VOXCPM_HF_HOME'] ? { hfHome: env['MS_VOXCPM_HF_HOME'] } : {}),
      ...(env['MS_VOXCPM_DEVICE'] ? { device: env['MS_VOXCPM_DEVICE'] } : {}),
      ...(env['MS_VOXCPM_DTYPE'] ? { dtype: env['MS_VOXCPM_DTYPE'] } : {}),
    },
  };
}

export class VoxcpmSidecar {
  private child: ChildProcessWithoutNullStreams | null = null;
  private buf = '';
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private loaded: LoadResult | null = null;
  private loading: Promise<LoadResult> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private busy = false;
  private progressCb: ((requestId: number, chunk: number, of: number) => void) | null = null;
  private lastError: string | null = null;
  /** Set while a stopped process has not exited yet; the next one waits, so two models are never in memory. */
  private retiring: Promise<void> | null = null;
  private stops = 0;

  constructor(
    private readonly config: VoxcpmConfig,
    private readonly log: Log,
    private readonly spawnFn: typeof spawn = spawn,
    /** Tests shorten these. */
    private readonly timeouts: { loadMs: number; lineMs: number } = { loadMs: LOAD_TIMEOUT_MS, lineMs: LINE_TIMEOUT_MS },
  ) {}

  status(): { state: 'stopped' | 'loading' | 'ready' | 'busy'; device?: string; modelVersion?: string; reason?: string } {
    if (this.busy) return { state: 'busy', ...(this.loaded ? { device: this.loaded.device, modelVersion: this.loaded.modelVersion } : {}) };
    if (this.loading && !this.loaded) return { state: 'loading' };
    if (this.loaded) return { state: 'ready', device: this.loaded.device, modelVersion: this.loaded.modelVersion };
    return { state: 'stopped', ...(this.lastError ? { reason: this.lastError } : {}) };
  }

  private start(): ChildProcessWithoutNullStreams {
    if (this.child) return this.child;
    const env: NodeJS.ProcessEnv = { HF_HUB_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' };
    for (const k of ENV_KEEP) if (process.env[k]) env[k] = process.env[k];
    if (this.config.hfHome) env['HF_HOME'] = this.config.hfHome;
    if (this.config.device) env['MS_VOXCPM_DEVICE'] = this.config.device;
    if (this.config.dtype) env['MS_VOXCPM_DTYPE'] = this.config.dtype;
    // -I: isolated mode, so nothing from the working directory or user site is imported.
    const child = this.spawnFn(this.config.python, ['-I', this.config.script], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.child = child;
    child.stdout.setEncoding('utf8');
    // Events of a process that was stopped or replaced are ignored: they must not touch its successor.
    child.stdout.on('data', (d: string) => {
      if (this.child === child) this.onData(d);
    });
    child.stderr.setEncoding('utf8');
    let errTail = '';
    child.stderr.on('data', (d: string) => {
      errTail = (errTail + d).slice(-4000);
    });
    child.on('error', (e) => this.onExit(child, `could not start (${(e as NodeJS.ErrnoException).code ?? 'error'})`, ''));
    child.on('exit', (code, signal) => this.onExit(child, `exited (${signal ?? code})`, errTail));
    // A write to a process that just died fails here; its exit event reports the failure to the caller.
    child.stdin.on('error', () => this.log.warn('voice', 'could not write to the sidecar'));
    this.log.info('voice', 'sidecar started', { pid: child.pid });
    return child;
  }

  /** Forgets the process and everything that belonged to it. */
  private detach() {
    this.child = null;
    this.loaded = null;
    this.loading = null;
    this.buf = '';
  }

  private rejectPending(message: string) {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new SidecarError('crashed', message));
    }
    this.pending.clear();
  }

  private onExit(child: ChildProcessWithoutNullStreams, why: string, errTail: string) {
    if (this.child !== child) return;
    this.detach();
    // Only the exception names reach the log: stderr may echo text, and project text never goes to logs.
    const names = [...new Set(errTail.match(/\b[A-Z][A-Za-z]+(?:Error|Exception)\b/g) ?? [])].slice(0, 5);
    this.log.warn('voice', 'sidecar stopped', { why, errors: names.join(', ') });
    this.rejectPending('The voice engine stopped unexpectedly.');
  }

  private onData(d: string) {
    this.buf += d;
    let nl: number;
    while ((nl = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, nl).trim();
      this.buf = this.buf.slice(nl + 1);
      if (!line) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(line);
      } catch {
        this.log.warn('voice', 'sidecar sent a line that is not JSON');
        continue;
      }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        this.log.warn('voice', 'sidecar sent a line that is not a message');
        continue;
      }
      const msg = parsed as { id?: unknown; method?: unknown; params?: unknown; result?: unknown; error?: unknown };
      if (msg.method === 'progress') {
        const progress = ProgressSchema.safeParse(msg.params);
        if (progress.success) this.progressCb?.(progress.data.requestId, progress.data.chunk, progress.data.of);
        continue;
      }
      if (typeof msg.id !== 'number') continue;
      const p = this.pending.get(msg.id);
      if (!p) continue;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error !== undefined) {
        const error = ErrorSchema.safeParse(msg.error);
        if (!error.success) p.reject(new SidecarError('failed', UNREADABLE));
        else {
          const c = error.data.code;
          const kind = c === -32800 ? 'cancelled' : c === -32001 ? 'memory' : 'failed';
          p.reject(new SidecarError(kind, error.data.message));
        }
      } else p.resolve(msg.result);
    }
  }

  private async request<T>(method: string, params: unknown, timeoutMs: number, schema: z.ZodType<T>): Promise<{ id: number; result: Promise<T> }> {
    if (this.retiring) {
      const stops = this.stops;
      await this.retiring;
      if (stops !== this.stops) throw new SidecarError('crashed', 'The voice engine was stopped.');
    }
    const child = this.start();
    const id = this.nextId++;
    const reply = new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new SidecarError('timeout', 'The voice engine took too long.'));
        this.retire();
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
    });
    const result = reply.then((value) => {
      const checked = schema.safeParse(value);
      if (checked.success) return checked.data;
      // The method only: a reply may hold text, which never goes to the log.
      this.log.warn('voice', 'sidecar reply has the wrong shape', { method });
      throw new SidecarError('failed', UNREADABLE);
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    return { id, result };
  }

  /** Loads the model once; later calls reuse it. */
  load(): Promise<LoadResult> {
    if (this.loaded) return Promise.resolve(this.loaded);
    if (!this.loading) {
      const loading: Promise<LoadResult> = this.request('load', {}, this.timeouts.loadMs, LoadResultSchema)
        .then((r) => r.result)
        .then((r) => {
          this.loaded = r;
          this.lastError = null;
          this.log.info('voice', 'model loaded', { device: r.device, modelVersion: r.modelVersion, ...(r.dtype ? { dtype: r.dtype } : {}) });
          return r;
        })
        .catch((e: unknown) => {
          if (this.loading === loading) this.loading = null;
          this.lastError = 'The voice model could not be loaded. Check the voice setup guide.';
          throw e;
        });
      this.loading = loading;
    }
    return this.loading;
  }

  /** One line at a time, in call order. Progress reports chunk n of m for this call only. */
  synthesize(params: SynthesizeParams, onProgress: (chunk: number, of: number) => void): Promise<SynthesizeResult> {
    const run = async () => {
      this.busy = true;
      try {
        await this.load();
        const { id, result } = await this.request('synthesize', params, this.timeouts.lineMs, SynthesizeResultSchema);
        this.progressCb = (rid, chunk, of) => {
          if (rid === id) onProgress(chunk, of);
        };
        return await result;
      } finally {
        this.progressCb = null;
        this.busy = false;
      }
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** Stops the running line between chunks; queued lines still run unless their caller stops asking. */
  cancel(): void {
    if (this.child && this.busy) this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'cancel' })}\n`);
  }

  stop(): void {
    this.stops++;
    this.retire();
  }

  /** Stops the current process. Queued lines that are still wanted get a new one once this one has exited. */
  private retire(): void {
    const c = this.child;
    if (!c) return;
    this.detach();
    this.rejectPending('The voice engine was stopped.');
    const gone = new Promise<void>((resolve) => {
      c.once('exit', () => resolve());
      c.once('error', () => resolve());
    }).then(() => {
      if (this.retiring === gone) this.retiring = null;
    });
    this.retiring = gone;
    try {
      c.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'shutdown' })}\n`);
      c.stdin.end();
    } catch {
      // already closed
    }
    setTimeout(() => {
      if (c.exitCode === null && c.signalCode === null) c.kill('SIGKILL');
    }, 3000).unref();
  }
}
