// One export job in main (EXPORT_ENGINE §3 to §6; DEV-049). It freezes the document, opens a hidden export
// window, receives the mix WAV and the frames over a MessagePort (IPC_SPEC §8.2), writes frames to FFmpeg's
// standard input and acknowledges each one only after FFmpeg took it (back-pressure). FFmpeg writes a temporary
// file next to the output, renamed only after a clean exit; cancel and failure remove it. Errors are redacted.
import { MessageChannelMain, type BrowserWindow, type MessagePortMain } from 'electron';
import { randomBytes } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { wavBytes } from '../../shared/audio';
import { EV, TIMEBASE, type ExportJob } from '../../shared/schema';
import { killTree, redactPaths, runTool, type RunResult, type ToolProcess } from '../supervisor/tools';
import { TaskFailure, type TaskJob } from '../tasks/service';
import { ffmpegArgs, type VideoEncoder } from './ffmpegArgs';

export interface ExportPlan {
  job: ExportJob;
  /** Output size and bitrates from the preset. */
  width: number;
  height: number;
  videoKbps: number;
  audioKbps: number;
  /** The final path the user chose (a grant, IPC-53). */
  outputPath: string;
}

export interface ExportJobDeps {
  ffmpeg: string;
  /** The platform's H.264 encoder, checked at startup (DEC-044). */
  videoEncoder: VideoEncoder;
  stagingRoot: string;
  /** Opens the export window for a job; `url` carries the job ID. */
  openWindow: (jobId: string, onGone: (reason: string) => void) => BrowserWindow;
  log: { info: (s: string, m: string, e?: Record<string, unknown>) => void; warn: (s: string, m: string, e?: Record<string, unknown>) => void };
}

/** Jobs waiting for, or rendered by, an export window: the window asks for its job with IPC-44. */
const jobs = new Map<string, { job: ExportJob; windowId: number | null; fail: (message: string) => void }>();

/** IPC-44: the frozen job, only to the window created for it. */
export function jobForWindow(jobId: string, windowId: number): ExportJob | null {
  const j = jobs.get(jobId);
  return j && j.windowId === windowId ? j.job : null;
}
/** IPC-45: the window reports that it cannot go on. */
export function windowFailed(jobId: string, windowId: number, message: string): boolean {
  const j = jobs.get(jobId);
  if (!j || j.windowId !== windowId) return false;
  j.fail(message);
  return true;
}

const asBytes = (x: unknown): Uint8Array | null =>
  x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : null;

const fail = (code: string, message: string, retryable = true): TaskFailure => new TaskFailure({ code, message, retryable });

/** Frames the export window may send before the first is acknowledged; the window uses the same number. */
export const IN_FLIGHT = 3;

/** A RIFF/WAVE header, so FFmpeg is only ever given a WAV file to read (security review F3). */
function isWav(b: Uint8Array): boolean {
  const tag = (at: number) => String.fromCharCode(b[at]!, b[at + 1]!, b[at + 2]!, b[at + 3]!);
  return b.byteLength >= 44 && tag(0) === 'RIFF' && tag(8) === 'WAVE';
}

export function exportJob(deps: ExportJobDeps, plan: ExportPlan): TaskJob {
  return async (run) => {
    const { job } = plan;
    const jobId = randomBytes(16).toString('base64url');
    const staging = join(deps.stagingRoot, jobId);
    const outDir = dirname(plan.outputPath);
    const temp = join(outDir, `.${basename(plan.outputPath)}.${jobId}.partial`);
    const mixPath = join(staging, 'mix.wav');
    const redact = (t: string) => redactPaths(t, [plan.outputPath, temp, staging, outDir, deps.stagingRoot]);
    const { width: srcW, height: srcH } = job.document.settings;
    const frameBytes = srcW * srcH * 4;
    const audioFrames = Math.ceil(((job.audioEnd - job.start) / TIMEBASE) * job.sampleRate) + 16;

    let win: BrowserWindow | null = null;
    let port: MessagePortMain | null = null;
    // Set from callbacks, so kept in an object (TypeScript does not narrow closure-assigned locals).
    const proc: { child: ToolProcess | null; encoder: Promise<RunResult> | null } = { child: null, encoder: null };
    let failure: TaskFailure | null = null;
    let settle!: () => void;
    const finished = new Promise<void>((res) => (settle = res));
    const stop = (f: TaskFailure | null) => {
      if (!failure && f) failure = f;
      settle();
    };
    jobs.set(jobId, { job, windowId: null, fail: (m) => stop(fail('E_RENDER', `The export could not render: ${redact(m)}`)) });
    const onAbort = () => stop(null);
    run.signal.addEventListener('abort', onAbort, { once: true });

    // Named before FFmpeg can create it, so a start after a crash deletes it (DATABASE_SCHEMA §5.5; DEV-111).
    run.partialFile(temp);
    try {
      await mkdir(staging, { recursive: true });
      run.progress(0, 'Preparing');
      win = deps.openWindow(jobId, (reason) => stop(fail('E_RENDER', `The export window stopped (${reason}).`)));
      jobs.get(jobId)!.windowId = win.webContents.id;
      const { port1, port2 } = new MessageChannelMain();
      port = port1;
      win.webContents.once('did-finish-load', () => win?.webContents.postMessage(EV.exportPort, null, [port2]));

      let nextFrame = 0;
      let unacked = 0;
      let audioDone = false;
      // A window that never sends its audio would hold the only export slot (security review F6) [A: 2 minutes].
      const startDeadline = setTimeout(() => !audioDone && stop(fail('E_RENDER', 'The export window did not start rendering in time.')), 120_000);
      run.signal.addEventListener('abort', () => clearTimeout(startDeadline), { once: true });
      void finished.then(() => clearTimeout(startDeadline));
      port1.on('message', (e) => {
        void (async () => {
          const m = e.data as { type?: unknown; n?: unknown; bytes?: unknown; pixels?: unknown };
          if (failure || run.signal.aborted) return;
          if (m.type === 'audio' && !audioDone) {
            const bytes = asBytes(m.bytes);
            if (!bytes || bytes.byteLength > wavBytes(audioFrames, 2)) return stop(fail('E_RENDER', 'The export window sent audio of the wrong size.', false));
            if (!isWav(bytes)) return stop(fail('E_RENDER', 'The export window sent audio that is not a WAV file.', false));
            audioDone = true;
            clearTimeout(startDeadline);
            await writeFile(mixPath, bytes);
            // Cancelled or failed while writing: do not start the encoder (security review F5).
            if (failure || run.signal.aborted) return;
            run.progress(0.01, 'Rendering');
            const encoder = (proc.encoder = runTool(deps.ffmpeg, ffmpegArgs({ encoder: deps.videoEncoder, srcWidth: srcW, srcHeight: srcH, width: plan.width, height: plan.height, fps: job.fps, frames: job.frames, sampleRate: job.sampleRate, videoKbps: plan.videoKbps, audioKbps: plan.audioKbps, audioPath: mixPath, outputPath: temp }), {
              cwd: staging,
              // Generous: two seconds a frame, at least two minutes [A].
              timeoutMs: Math.max(120_000, job.frames * 2000),
              maxStdout: 64 * 1024,
              signal: run.signal,
              onSpawn: (c) => {
                proc.child = c;
                c.stdin?.on('error', () => undefined);
              },
            }));
            void encoder.then((r) => {
              if (r.outcome !== 'ok' && !run.signal.aborted) stop(fail('E_ENCODER', `The encoder stopped: ${redact(r.stderrTail.trim().split('\n').slice(-2).join(' ')) || r.outcome}.`));
              else settle();
            });
            port1.postMessage({ type: 'audioOk' });
            return;
          }
          const child = proc.child;
          if (m.type === 'frame' && audioDone && child) {
            const px = asBytes(m.pixels);
            if (m.n !== nextFrame || nextFrame >= job.frames || !px || px.byteLength !== frameBytes) return stop(fail('E_RENDER', 'The export window sent a frame out of order or of the wrong size.', false));
            // Main enforces the window's in-flight limit, so a misbehaving window cannot fill memory (security review F1).
            if (unacked >= IN_FLIGHT) return stop(fail('E_RENDER', 'The export window sent frames faster than they were acknowledged.', false));
            const n = nextFrame++;
            unacked++;
            // Acknowledge only once FFmpeg has taken the frame (back-pressure).
            child.stdin?.write(px, (err) => {
              unacked--;
              // FFmpeg ended: its own result, with the reason from its output, ends the job (architecture review 6).
              if (err) return;
              run.progress(0.01 + 0.97 * ((n + 1) / job.frames), 'Rendering');
              port1.postMessage({ type: 'ack', n });
            });
            return;
          }
          if (m.type === 'done' && audioDone && child && nextFrame === job.frames) {
            run.progress(0.98, 'Encoding');
            child.stdin?.end();
            return;
          }
          stop(fail('E_RENDER', 'The export window sent an unexpected message.', false));
        })().catch((err: unknown) => stop(fail('E_IO', `The export could not write its staging files: ${redact(err instanceof Error ? err.message : '')}`)));
      });
      port1.start();

      await finished;
      if (run.signal.aborted) throw new Error('cancelled');
      if (failure) throw failure;
      // `finished` settles when the encoder ends; check its result again.
      const r = proc.encoder ? await proc.encoder : null;
      if (!r || r.outcome !== 'ok') throw fail('E_ENCODER', 'The encoder did not finish.');
      run.progress(0.99, 'Finishing');
      try {
        await rename(temp, plan.outputPath);
      } catch (err) {
        throw fail('E_IO', `The finished file could not be moved into place: ${redact(err instanceof Error ? err.message : '')}`);
      }
      deps.log.info('export', 'export finished', { frames: job.frames });
      return { resultRef: { kind: 'file', id: jobId } };
    } finally {
      run.signal.removeEventListener('abort', onAbort);
      jobs.delete(jobId);
      try {
        port?.postMessage({ type: 'stop' });
        port?.close();
      } catch {
        // already closed
      }
      if (win && !win.isDestroyed()) win.destroy();
      if (proc.child && proc.child.exitCode === null) {
        proc.child.stdin?.destroy();
        killTree(proc.child);
      }
      if (proc.encoder) await proc.encoder.catch(() => undefined);
      // A cancelled or failed job leaves nothing under the output folder (REQ-11 AC3).
      await rm(temp, { force: true }).catch(() => undefined);
      await rm(staging, { recursive: true, force: true }).catch(() => undefined);
    }
  };
}
