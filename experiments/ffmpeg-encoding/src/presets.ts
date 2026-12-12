// TE-07: export configuration (PROJECT_SCHEMA §7.21), the design's platform presets and the FFmpeg argument builder.
import { z } from "zod";

// Design fixture values (design/assets/mock-data/Export.json: PLAT, ASP, RES, QUAL; INTERACTION_SPEC recOf).
export const PLAT = [
  ["YouTube", "16:9"], ["YouTube Shorts", "9:16"], ["TikTok", "9:16"],
  ["Facebook", "16:9"], ["Instagram Reels", "9:16"], ["Instagram Feed", "4:5"],
] as const;
const ASP: Record<string, number> = { "16:9": 16 / 9, "9:16": 9 / 16, "4:5": 0.8 };
export const QUAL = { draft: { f: 0.5, crf: 28 }, standard: { f: 0.75, crf: 23 }, high: { f: 1, crf: 20 }, maximum: { f: 1.6, crf: 17 } } as const;
const even = (n: number) => 2 * Math.round(n / 2);
/** Same rule as the prototype's dims(): the short side is the resolution height. */
export function dims(aspect: string, res = 1080): [number, number] {
  const a = ASP[aspect]!;
  return a >= 1 ? [even(res * a), res] : [res, even(res / a)];
}
/** recOf: recommended Mbps by height, x1.5 at 50 fps or more. */
export function recMbps(height: number, fps: number): number {
  const short = height;
  const r = short <= 480 ? 2.5 : short <= 720 ? 5 : short <= 1080 ? 8 : short <= 1440 ? 16 : 35;
  return fps >= 50 ? r * 1.5 : r;
}

const evenDim = (lo: number, hi: number) => z.number().int().min(lo).max(hi).refine((n) => n % 2 === 0, "must be even for H.264 4:2:0");
export const ExportConfiguration = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1).max(200),
  platform: z.string().optional(),
  container: z.literal("mp4"),
  videoCodec: z.literal("h264"),
  width: evenDim(16, 7680),
  height: evenDim(16, 4320),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]),
  // The design has four levels; PROJECT_SCHEMA §7.21 lists three (finding recorded in the README).
  quality: z.enum(["draft", "standard", "high", "maximum"]),
  rateControl: z.enum(["quality", "bitrate"]),
  bitrateMbps: z.number().min(2).max(80).optional(),
  encoder: z.enum(["auto", "hardware", "software"]),
  audio: z.strictObject({ include: z.boolean(), codec: z.literal("aac"), bitrateKbps: z.number().int().min(32).max(512) }),
});
export type ExportConfiguration = z.infer<typeof ExportConfiguration>;

export function presetConfig(platform: string, aspect: string, quality: ExportConfiguration["quality"] = "high"): ExportConfiguration {
  const [width, height] = dims(aspect);
  return ExportConfiguration.parse({
    id: `ep-${platform.toLowerCase().replace(/\s+/g, "-")}`, name: `${platform} 1080p`, platform,
    container: "mp4", videoCodec: "h264", width, height, fps: 30, quality, rateControl: "quality",
    encoder: "auto", audio: { include: true, codec: "aac", bitrateKbps: 192 },
  });
}

/** IS:472: replace \ / : * ? " < > | with _, refuse Windows reserved names and empty names. */
export function safeFileName(name: string): string {
  const s = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/[. ]+$/, "").trim();
  if (!s) throw new Error("empty file name");
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(s)) throw new Error(`reserved file name: ${s}`);
  return s;
}

// Encoders available on this development build. "software" on Windows would be h264_mf; not testable on macOS.
export const ENCODERS = { hardware: "h264_videotoolbox", software: "libx264" } as const;
export type EncoderKind = keyof typeof ENCODERS;

/** One function builds every argument from a validated configuration (API_SPEC §4.1). Never user text, never a shell. */
export function buildArgs(cfgIn: ExportConfiguration, o: { kind: EncoderKind; encoderName?: string; audioWav?: string; out: string }): string[] {
  const cfg = ExportConfiguration.parse(cfgIn);
  const { width: w, height: h, fps } = cfg;
  const q = QUAL[cfg.quality];
  const vbrMbps = +(recMbps(Math.min(w, h), fps) * q.f * 0.9).toFixed(2);
  const enc = o.encoderName ?? ENCODERS[o.kind];
  const a = ["-hide_banner", "-loglevel", "error", "-nostats",
    "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-framerate", String(fps), "-i", "pipe:0"];
  if (cfg.audio.include && o.audioWav) a.push("-i", o.audioWav);
  a.push("-map", "0:v:0");
  if (cfg.audio.include && o.audioWav) a.push("-map", "1:a:0");
  // RGBA to BT.709 limited-range 4:2:0, tagged, so players and TE-14 agree on colour.
  a.push("-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv");
  a.push("-c:v", enc, "-profile:v", "high");
  if (o.kind === "software") {
    if (cfg.rateControl === "quality") a.push("-crf", String(q.crf), "-preset", "medium");
    else { const b = cfg.bitrateMbps ?? vbrMbps; a.push("-b:v", `${b}M`, "-maxrate", `${b}M`, "-bufsize", `${2 * b}M`, "-preset", "medium"); }
  } else {
    // VideoToolbox has no CRF; "quality" uses the design's VBR estimate (rec x factor x 0.9), "bitrate" asks for CBR.
    if (cfg.rateControl === "quality") a.push("-b:v", `${vbrMbps}M`);
    else a.push("-b:v", `${cfg.bitrateMbps ?? vbrMbps}M`, "-constant_bit_rate", "1");
  }
  a.push("-g", String(fps * 2), "-r", String(fps));
  if (cfg.audio.include && o.audioWav) a.push("-c:a", "aac", "-b:a", `${cfg.audio.bitrateKbps}k`, "-ar", "48000");
  a.push("-movflags", "+faststart", "-f", "mp4", "-y", o.out);
  return a;
}
