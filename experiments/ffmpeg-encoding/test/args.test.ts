import { describe, it, expect } from "vitest";
import { buildArgs, dims, presetConfig, safeFileName, PLAT, recMbps, type ExportConfiguration } from "../src/presets.ts";

describe("TE-07 presets and argument builder", () => {
  it("preset sizes follow the design's dims() rule", () => {
    expect(dims("16:9")).toEqual([1920, 1080]);
    expect(dims("9:16")).toEqual([1080, 1920]);
    expect(dims("4:5")).toEqual([1080, 1350]);
    for (const [p, a] of PLAT) expect(presetConfig(p, a).fps).toBe(30);
  });

  it("recommended bitrate by height", () => {
    expect(recMbps(1080, 30)).toBe(8);
    expect(recMbps(1080, 60)).toBe(12);
    expect(recMbps(2160, 30)).toBe(35);
  });

  it("arguments are an array of plain strings ending in the output path, with no shell syntax", () => {
    const a = buildArgs(presetConfig("YouTube", "16:9"), { kind: "software", audioWav: "a.wav", out: "out.partial" });
    expect(Array.isArray(a)).toBe(true);
    expect(a.every((x) => typeof x === "string")).toBe(true);
    expect(a.at(-1)).toBe("out.partial");
    expect(a).toContain("libx264");
    expect(a.slice(a.indexOf("-crf"), a.indexOf("-crf") + 2)).toEqual(["-crf", "20"]);
    const hw = buildArgs(presetConfig("YouTube", "16:9", "draft"), { kind: "hardware", out: "o" });
    expect(hw).toContain("h264_videotoolbox");
    expect(hw.slice(hw.indexOf("-b:v"), hw.indexOf("-b:v") + 2)).toEqual(["-b:v", "3.6M"]); // 8 x 0.5 x 0.9
  });

  it("refuses an invalid configuration before FFmpeg starts", () => {
    const ok = presetConfig("YouTube", "16:9");
    const bad: Partial<ExportConfiguration>[] = [
      { width: 1921 }, { height: 4322 }, { width: 8 }, { fps: 29 as any }, { container: "mov" as any },
      { audio: { include: true, codec: "aac", bitrateKbps: 5000 } }, { extra: 1 } as any,
    ];
    for (const b of bad) expect(() => buildArgs({ ...ok, ...b } as ExportConfiguration, { kind: "software", out: "o" })).toThrow();
  });

  it("output names are made safe (IS:472)", () => {
    expect(safeFileName('How: "Kafka" <works>?')).toBe("How_ _Kafka_ _works__");
    expect(safeFileName("a/b\\c|d*e")).toBe("a_b_c_d_e");
    expect(() => safeFileName("CON")).toThrow();
    expect(() => safeFileName("nul.mp4")).toThrow();
    expect(() => safeFileName("  ")).toThrow();
  });
});
