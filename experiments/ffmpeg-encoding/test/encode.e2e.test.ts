// TE-07 encode runs against the FFmpeg on PATH (development build). Writes results/te-07-2026-12-12.json.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, rmSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { PLAT, presetConfig, safeFileName, QUAL, type ExportConfiguration } from "../src/presets.ts";
import { runExport, probe, FFMPEG } from "../src/export.ts";
import { frameSource, writeWav } from "../src/synth.ts";

const here = import.meta.dirname;
const OUT = path.join(here, "../.out"), RESULTS = path.join(here, "../results");
const out: Record<string, any> = {};
let wav10 = "", wav60 = "";
const files = () => readdirSync(OUT).filter((f) => !f.endsWith(".wav"));

beforeAll(() => {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true }); mkdirSync(RESULTS, { recursive: true });
  wav10 = path.join(OUT, "mix10.wav"); writeWav(wav10, 10);
  wav60 = path.join(OUT, "mix60.wav"); writeWav(wav60, 60);
  out.machine = "macOS arm64, Apple M3 Pro, 18 GiB";
  out.ffmpeg = execFileSync(FFMPEG, ["-hide_banner", "-version"]).toString().split("\n")[0];
  out.ffmpegLicence = /--enable-gpl/.test(execFileSync(FFMPEG, ["-hide_banner", "-buildconf"]).toString()) ? "GPL build (development only)" : "no --enable-gpl";
});
afterAll(() => writeFileSync(path.join(RESULTS, "te-07-2026-12-12.json"), JSON.stringify(out, null, 2)));

function summarise(p: any) {
  const v = p.streams.find((s: any) => s.codec_type === "video"), a = p.streams.find((s: any) => s.codec_type === "audio");
  return {
    format: p.format.format_name, durationS: +(+p.format.duration).toFixed(3), bytes: +p.format.size, kbps: Math.round(+p.format.bit_rate / 1000),
    video: { codec: v?.codec_name, profile: v?.profile, w: v?.width, h: v?.height, fps: v?.avg_frame_rate, frames: +v?.nb_read_frames, pix: v?.pix_fmt, matrix: v?.color_space, range: v?.color_range },
    audio: a ? { codec: a.codec_name, rate: +a.sample_rate, channels: a.channels } : null,
  };
}

describe("TE-07 FFmpeg encoding (macOS, development build)", () => {
  for (const kind of ["hardware", "software"] as const) {
    it(`6 Must presets, 10 s each, ${kind} encoder: size, fps, frames, codecs (EXPORT-02 criterion 1)`, async () => {
      out[`presets_${kind}`] = {};
      for (const [platform, aspect] of PLAT) {
        const cfg: ExportConfiguration = { ...presetConfig(platform, aspect), encoder: kind };
        const file = path.join(OUT, `${safeFileName(`TE07_${platform}_${kind}`)}.mp4`);
        const r = await runExport(cfg, { outFile: file, frames: 300, frame: frameSource(cfg.width, cfg.height), audioWav: wav10 });
        expect(r.ok, JSON.stringify(r.attempts.at(-1)?.stderrTail)).toBe(true);
        const s = summarise(await probe(file));
        out[`presets_${kind}`][platform] = { ms: r.attempts[0]!.ms, ...s };
        expect(s.format).toContain("mp4");
        expect(s.video).toMatchObject({ codec: "h264", w: cfg.width, h: cfg.height, fps: "30/1", frames: 300, pix: "yuv420p" });
        expect(s.audio?.codec).toBe("aac");
        expect(Math.abs(s.durationS - 10)).toBeLessThanOrEqual(1 / 30 + 1e-6);
      }
    }, 600_000);
  }

  it("quality levels at 1920x1080, 10 s (recorded)", async () => {
    out.quality = {};
    for (const kind of ["hardware", "software"] as const) for (const q of Object.keys(QUAL) as (keyof typeof QUAL)[]) {
      const cfg: ExportConfiguration = { ...presetConfig("YouTube", "16:9", q), encoder: kind };
      const file = path.join(OUT, `q_${kind}_${q}.mp4`);
      const r = await runExport(cfg, { outFile: file, frames: 300, frame: frameSource(1920, 1080), audioWav: wav10 });
      expect(r.ok).toBe(true);
      const s = summarise(await probe(file));
      out.quality[`${kind}/${q}`] = { ms: r.attempts[0]!.ms, bytes: s.bytes, kbps: s.kbps };
    }
  }, 600_000);

  it("cancel after about 1 s leaves 0 files (REQ-11 AC3)", async () => {
    const before = files();
    const ac = new AbortController(); setTimeout(() => ac.abort(), 1000);
    const cfg = { ...presetConfig("YouTube", "16:9"), encoder: "software" as const };
    const r = await runExport(cfg, { outFile: path.join(OUT, "cancel.mp4"), frames: 1800, frame: frameSource(1920, 1080), audioWav: wav60, signal: ac.signal });
    const left = files().filter((f) => !before.includes(f));
    out.cancel = { cancelled: r.cancelled, ok: r.ok, filesLeft: left };
    expect(r.cancelled).toBe(true);
    expect(left).toEqual([]);
  }, 60_000);

  it("hardware encoder that cannot start: clear failure, error lines kept, 0 files (EXPORT-04 criterion 1)", async () => {
    const before = files();
    const cfg = { ...presetConfig("YouTube", "16:9"), encoder: "hardware" as const };
    const r = await runExport(cfg, { outFile: path.join(OUT, "fail.mp4"), frames: 60, frame: frameSource(1920, 1080), audioWav: wav10, encoderNames: { hardware: "h264_not_present" } });
    out.failure = { ok: r.ok, attempts: r.attempts.map((a) => ({ kind: a.kind, exitCode: a.exitCode, stderrTail: a.stderrTail })), filesLeft: files().filter((f) => !before.includes(f)) };
    expect(r.ok).toBe(false);
    expect(r.attempts[0]!.exitCode).not.toBe(0);
    expect(r.attempts[0]!.stderrTail.join(" ")).toMatch(/h264_not_present|encoder/i);
    expect(out.failure.filesLeft).toEqual([]);
    expect(JSON.stringify(r.attempts)).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\/); // no local paths in kept lines
  }, 60_000);

  it("auto: the failing hardware encoder falls back once to software and completes", async () => {
    const cfg = { ...presetConfig("YouTube", "16:9"), encoder: "auto" as const };
    const file = path.join(OUT, "fallback.mp4");
    const r = await runExport(cfg, { outFile: file, frames: 300, frame: frameSource(1920, 1080), audioWav: wav10, encoderNames: { hardware: "h264_not_present" } });
    out.fallback = { ok: r.ok, encoderUsed: r.encoderUsed, attempts: r.attempts.map((a) => ({ kind: a.kind, exitCode: a.exitCode, ms: a.ms })) };
    expect(r.ok).toBe(true);
    expect(r.encoderUsed).toBe("software");
    expect(r.attempts.map((a) => a.kind)).toEqual(["hardware", "software"]);
    expect(summarise(await probe(file)).video.frames).toBe(300);
  }, 120_000);

  it("60 s at 1920x1080 30 fps (1,800 frames), both encoders (recorded)", async () => {
    const gen = frameSource(1920, 1080); let t = performance.now(); for (let n = 0; n < 1800; n++) gen(n);
    out.export60 = { frameGenerationOnlyMs: Math.round(performance.now() - t) };
    for (const kind of ["hardware", "software"] as const) {
      const cfg = { ...presetConfig("YouTube", "16:9"), encoder: kind };
      const file = path.join(OUT, `export60_${kind}.mp4`);
      const r = await runExport(cfg, { outFile: file, frames: 1800, frame: frameSource(1920, 1080), audioWav: wav60 });
      expect(r.ok).toBe(true);
      const s = summarise(await probe(file));
      out.export60[kind] = { wallMs: Math.round(r.attempts[0]!.ms), realtimeFactor: +(60000 / r.attempts[0]!.ms).toFixed(2), bytes: s.bytes, frames: s.video.frames, outputBytes: statSync(file).size };
      expect(s.video.frames).toBe(1800);
    }
  }, 900_000);
});
