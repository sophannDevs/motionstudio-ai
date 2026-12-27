// The VoxCPM2 sidecar supervisor (ARC-19: the one place that spawns processes; DEC-020 JSON-RPC over stdio).
// One long-lived Python process loads the model once and handles one line at a time. It is started on the
// first request, stopped when the app quits, and restarted on the next request if it dies.
// The child gets a minimal environment with the Hugging Face Hub offline, so it never downloads.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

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
export interface SynthesizeResult {
  sampleRate: number;
  samples: number;
  durationSec: number;
  chunks: { chars: number; durationSec: number }[];
  /** Numbers and the precision only, never text. */
  metrics?: {
    dtype: string;
    genSec: number;
    rtf: number;
    retries: number;
    refCacheHits: number;
    kvLength: number;
    mpsAllocatedMb?: number;
    mpsDriverMb?: number;
  };
}
export interface LoadResult {
  device: string;
  sampleRate: number;
  modelVersion: string;
  dtype?: string;
}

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

  constructor(
    private readonly config: VoxcpmConfig,
    private readonly log: Log,
    private readonly spawnFn: typeof spawn = spawn,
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
    child.stdout.on('data', (d: string) => this.onData(d));
    child.stderr.setEncoding('utf8');
    let errTail = '';
    child.stderr.on('data', (d: string) => {
      errTail = (errTail + d).slice(-4000);
    });
    child.on('error', (e) => this.onExit(`could not start (${(e as NodeJS.ErrnoException).code ?? 'error'})`, ''));
    child.on('exit', (code, signal) => this.onExit(`exited (${signal ?? code})`, errTail));
    this.log.info('voice', 'sidecar started', { pid: child.pid });
    return child;
  }

  private onExit(why: string, errTail: string) {
    if (!this.child) return;
    this.child = null;
    this.loaded = null;
    this.loading = null;
    this.buf = '';
    // Only the exception names reach the log: stderr may echo text, and project text never goes to logs.
    const names = [...new Set(errTail.match(/\b[A-Z][A-Za-z]+(?:Error|Exception)\b/g) ?? [])].slice(0, 5);
    this.log.warn('voice', 'sidecar stopped', { why, errors: names.join(', ') });
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new SidecarError('crashed', 'The voice engine stopped unexpectedly.'));
    }
    this.pending.clear();
  }

  private onData(d: string) {
    this.buf += d;
    let nl: number;
    while ((nl = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, nl).trim();
      this.buf = this.buf.slice(nl + 1);
      if (!line) continue;
      let msg: { id?: number; method?: string; params?: Record<string, number>; result?: unknown; error?: { code: number; message: string } };
      try {
        msg = JSON.parse(line) as typeof msg;
      } catch {
        this.log.warn('voice', 'sidecar sent a line that is not JSON');
        continue;
      }
      if (msg.method === 'progress' && msg.params) {
        this.progressCb?.(Number(msg.params['requestId']), Number(msg.params['chunk']), Number(msg.params['of']));
        continue;
      }
      if (typeof msg.id !== 'number') continue;
      const p = this.pending.get(msg.id);
      if (!p) continue;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) {
        const c = msg.error.code;
        const kind = c === -32800 ? 'cancelled' : c === -32001 ? 'memory' : 'failed';
        p.reject(new SidecarError(kind, msg.error.message));
      } else p.resolve(msg.result);
    }
  }

  private request<T>(method: string, params: unknown, timeoutMs: number): Promise<{ id: number; result: Promise<T> }> {
    const child = this.start();
    const id = this.nextId++;
    const result = new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new SidecarError('timeout', 'The voice engine took too long.'));
        this.stop();
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    return Promise.resolve({ id, result });
  }

  /** Loads the model once; later calls reuse it. */
  load(): Promise<LoadResult> {
    if (this.loaded) return Promise.resolve(this.loaded);
    if (!this.loading) {
      this.loading = this.request<LoadResult>('load', {}, LOAD_TIMEOUT_MS)
        .then((r) => r.result)
        .then((r) => {
          this.loaded = r;
          this.lastError = null;
          this.log.info('voice', 'model loaded', { device: r.device, modelVersion: r.modelVersion, ...(r.dtype ? { dtype: r.dtype } : {}) });
          return r;
        })
        .catch((e: unknown) => {
          this.loading = null;
          this.lastError = 'The voice model could not be loaded. Check the voice setup guide.';
          throw e;
        });
    }
    return this.loading;
  }

  /** One line at a time, in call order. Progress reports chunk n of m for this call only. */
  synthesize(params: SynthesizeParams, onProgress: (chunk: number, of: number) => void): Promise<SynthesizeResult> {
    const run = async () => {
      this.busy = true;
      try {
        await this.load();
        const { id, result } = await this.request<SynthesizeResult>('synthesize', params, LINE_TIMEOUT_MS);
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
    const c = this.child;
    if (!c) return;
    try {
      c.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'shutdown' })}\n`);
      c.stdin.end();
    } catch {
      // already closed
    }
    setTimeout(() => {
      if (c.exitCode === null && c.signalCode === null) c.kill();
    }, 3000).unref();
  }
}
