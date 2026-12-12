// TE-07 export runner: frames to FFmpeg's stdin with back-pressure, temporary output renamed only after exit 0,
// cancel and failure clean up, `auto` retries once with the software encoder (EXPORT_ENGINE §4-6, API_SPEC §4.1).
import { spawn } from "node:child_process";
import { rmSync, renameSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";

/** The kept error lines go to the job log and the UI: replace the output folder and the home folder (EXPORT_ENGINE §5, "redacted"). */
export function redact(line: string, outDir: string): string {
  return line.split(outDir).join("<output folder>").split(os.homedir()).join("<home>");
}
import { buildArgs, type EncoderKind, type ExportConfiguration } from "./presets.ts";

export const FFMPEG = process.env.FFMPEG ?? "ffmpeg";

export interface ExportResult {
  ok: boolean; encoderUsed: EncoderKind | null; attempts: { kind: EncoderKind; exitCode: number | null; ms: number; stderrTail: string[] }[];
  cancelled: boolean; output: string | null;
}

function attempt(args: string[], frames: number, frame: (n: number) => Buffer | Promise<Buffer>, signal?: AbortSignal) {
  return new Promise<{ exitCode: number | null; stderrTail: string[]; cancelled: boolean }>((resolve) => {
    const child = spawn(FFMPEG, args, { stdio: ["pipe", "ignore", "pipe"], shell: false });
    const tail: string[] = []; let buf = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d: string) => { buf += d; const lines = buf.split("\n"); buf = lines.pop()!; for (const l of lines) { tail.push(l); if (tail.length > 20) tail.shift(); } });
    let cancelled = false, closed = false;
    const onAbort = () => { cancelled = true; child.kill("SIGKILL"); };
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdin.on("error", () => { /* EPIPE when FFmpeg exits early; the exit code reports it */ });
    child.on("close", (code) => { closed = true; signal?.removeEventListener("abort", onAbort); if (buf) tail.push(buf); resolve({ exitCode: code, stderrTail: tail, cancelled }); });
    (async () => {
      for (let n = 0; n < frames && !closed && !cancelled; n++) {
        const buf = await frame(n); if (closed || cancelled) break;
        if (!child.stdin.write(buf)) await new Promise<void>((r) => { const done = () => { child.stdin.off("drain", done); child.off("close", done); r(); }; child.stdin.once("drain", done); child.once("close", done); });
      }
      if (!closed) child.stdin.end();
    })();
  });
}

export async function runExport(cfg: ExportConfiguration, o: {
  outFile: string; frames: number; frame: (n: number) => Buffer | Promise<Buffer>; audioWav?: string; signal?: AbortSignal;
  encoderNames?: Partial<Record<EncoderKind, string>>; // test seam: force an encoder that cannot start
}): Promise<ExportResult> {
  const order: EncoderKind[] = cfg.encoder === "auto" ? ["hardware", "software"] : [cfg.encoder];
  const tmp = path.join(path.dirname(o.outFile), `.${path.basename(o.outFile)}.partial`);
  const res: ExportResult = { ok: false, encoderUsed: null, attempts: [], cancelled: false, output: null };
  for (const kind of order) {
    rmSync(tmp, { force: true });
    const args = buildArgs(cfg, { kind, encoderName: o.encoderNames?.[kind], audioWav: o.audioWav, out: tmp });
    const t = performance.now();
    const r = await attempt(args, o.frames, o.frame, o.signal);
    const outDir = path.dirname(o.outFile);
    res.attempts.push({ kind, exitCode: r.exitCode, ms: +(performance.now() - t).toFixed(1), stderrTail: r.stderrTail.map((l) => redact(l, outDir)) });
    if (r.cancelled) { res.cancelled = true; rmSync(tmp, { force: true }); return res; }
    if (r.exitCode === 0 && existsSync(tmp)) { renameSync(tmp, o.outFile); res.ok = true; res.encoderUsed = kind; res.output = o.outFile; return res; }
    rmSync(tmp, { force: true }); // failed attempt: never leave a partial file; `auto` retries once with software
  }
  return res;
}

export function probe(file: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const p = spawn(process.env.FFPROBE ?? "ffprobe", ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", file], { shell: false });
    let out = ""; p.stdout.on("data", (d) => (out += d)); p.on("close", (c) => (c === 0 ? resolve(JSON.parse(out)) : reject(new Error(`ffprobe exit ${c}`))));
  });
}
