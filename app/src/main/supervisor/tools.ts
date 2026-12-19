// The tool runner, part of the process supervisor (SR-52: the only module that may start processes) (API_SPEC §2.2, §4; DEC-044). FFmpeg and ffprobe are found only in a fixed table of absolute
// paths, run without a shell, with an argument array, a minimal environment and a time limit, and the whole
// process group is ended on cancel. No Electron import, so it can be tested in Node.
import { spawn, type ChildProcess } from 'node:child_process';
import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { join } from 'node:path';

export type ToolId = 'ffmpeg' | 'ffprobe';
/** A running tool, for callers outside the supervisor that write to its input (SR-52 keeps child_process here). */
export type ToolProcess = ChildProcess;
export type ToolTable = Partial<Record<ToolId, string>>;

/**
 * Development builds look in fixed folders only (DEC-044) [A]: Homebrew's on macOS, and on Windows the one
 * folder `vendor/ffmpeg/bin` inside the app folder, which git ignores and the developer fills (DEC-044 note,
 * 2026-12-14). A packaged build looks only in its own unpacked `bin` folder, which the macOS build fills
 * with the LGPL FFmpeg (DEV-033); the Windows build has none. Nothing comes from PATH, the environment, a setting or a project.
 */
export const DEV_TOOL_DIRS = ['/opt/homebrew/bin', '/usr/local/bin'] as const;
/** The Windows development folder, under the app folder (`app.getAppPath()` in a development build). */
export const WIN_DEV_TOOL_DIR = ['vendor', 'ffmpeg', 'bin'] as const;

export async function findTools(opts: { packaged: boolean; resourcesPath: string; platform: string; appPath: string }): Promise<ToolTable> {
  const exe = (id: ToolId) => (opts.platform === 'win32' ? `${id}.exe` : id);
  const dirs = opts.packaged
    ? [join(opts.resourcesPath, 'bin')]
    : opts.platform === 'win32'
      ? [join(opts.appPath, ...WIN_DEV_TOOL_DIR)]
      : [...DEV_TOOL_DIRS];
  const table: ToolTable = {};
  for (const id of ['ffmpeg', 'ffprobe'] as const) {
    for (const dir of dirs) {
      const p = join(dir, exe(id));
      try {
        const st = await stat(p);
        if (!st.isFile()) continue;
        await access(p, constants.X_OK);
        table[id] = p;
        break;
      } catch {
        // not here
      }
    }
  }
  return table;
}

export interface RunOptions {
  cwd?: string;
  /** Ends the run after this long [A]. */
  timeoutMs: number;
  /** Keeps at most this many bytes of standard output; more fails the run [A]. */
  maxStdout?: number;
  signal?: AbortSignal;
  /** Called with the running child, for example to write frames to its standard input. */
  onSpawn?: (child: ChildProcess) => void;
}

export interface RunResult {
  code: number | null;
  /** 'ok' for exit 0; otherwise why it ended. */
  outcome: 'ok' | 'failed' | 'timeout' | 'cancelled' | 'tooMuchOutput' | 'spawnError';
  stdout: Buffer;
  /** The last lines of standard error, for the job log (redact paths before storing). */
  stderrTail: string;
}

const STDERR_KEEP = 8192;

/** Ends the child and everything it started: its process group on macOS and Linux, its tree on Windows (NV). */
export function killTree(child: ChildProcess): void {
  if (child.pid === undefined || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { shell: false, windowsHide: true });
    else process.kill(-child.pid, 'SIGKILL');
  } catch {
    child.kill('SIGKILL');
  }
}

export function runTool(path: string, args: readonly string[], opts: RunOptions): Promise<RunResult> {
  return new Promise((resolveRun) => {
    let child: ChildProcess;
    try {
      child = spawn(path, [...args], {
        cwd: opts.cwd,
        shell: false,
        windowsHide: true,
        // A new process group, so a cancel ends everything the tool started.
        detached: process.platform !== 'win32',
        // A minimal environment: nothing from the app's own environment is passed on [A].
        env: { LANG: 'C', LC_ALL: 'C' },
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch {
      resolveRun({ code: null, outcome: 'spawnError', stdout: Buffer.alloc(0), stderrTail: '' });
      return;
    }
    const out: Buffer[] = [];
    let outBytes = 0;
    let err = '';
    let outcome: RunResult['outcome'] | null = null;
    const end = (why: RunResult['outcome']) => {
      if (outcome) return;
      outcome = why;
      killTree(child);
    };
    child.stdout?.on('data', (b: Buffer) => {
      outBytes += b.byteLength;
      if (opts.maxStdout !== undefined && outBytes > opts.maxStdout) return end('tooMuchOutput');
      out.push(b);
    });
    child.stderr?.on('data', (b: Buffer) => {
      err = (err + b.toString('utf8')).slice(-STDERR_KEEP);
    });
    child.stdin?.on('error', () => undefined); // the tool may exit before reading all of its input
    const timer = setTimeout(() => end('timeout'), opts.timeoutMs);
    const onAbort = () => end('cancelled');
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    if (opts.signal?.aborted) onAbort();
    child.on('error', () => {
      if (!outcome) outcome = 'spawnError';
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      resolveRun({ code, outcome: outcome ?? (code === 0 ? 'ok' : 'failed'), stdout: Buffer.concat(out), stderrTail: err });
    });
    opts.onSpawn?.(child);
  });
}

/** Replaces every occurrence of the given paths in tool output, so logs and messages never hold a path. */
export function redactPaths(text: string, paths: readonly string[]): string {
  let t = text;
  for (const p of paths) if (p) t = t.split(p).join('<path>');
  // Any other absolute path left in the text.
  return t.replace(/(?:[A-Za-z]:)?[\\/](?:[^\s'":]+[\\/])+[^\s'":]*/g, '<path>');
}
