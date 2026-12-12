// Contract tests for project schema v1 (Phase 8). Each invalid case is one mutation of a valid fixture,
// so a failure points at exactly one rule in PROJECT_SCHEMA §9.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseProjectText, ID_PATTERN, TIMEBASE } from "../src/project-v1.ts";

const dir = fileURLToPath(new URL("../fixtures/", import.meta.url));
const text = (name: string) => readFileSync(dir + name, "utf8");
const load = (name: string) => JSON.parse(text(name));
const S = TIMEBASE;

function expectInvalid(doc: unknown, fragment: RegExp) {
  const r = parseProjectText(JSON.stringify(doc));
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.problems.map((p) => `${p.path}: ${p.message}`).join(" | ")).toMatch(fragment);
}

describe("valid fixtures", () => {
  for (const f of ["valid-minimal.json", "valid-cutout.json"]) {
    it(`${f} parses with no problems`, () => {
      const r = parseProjectText(text(f));
      if (!r.ok) throw new Error(JSON.stringify(r.problems, null, 2));
      expect(r.ok).toBe(true);
    });
  }
  it("round-trips: parse → stringify → parse gives a deep-equal document", () => {
    const r1 = parseProjectText(text("valid-cutout.json"));
    if (!r1.ok) throw new Error("fixture invalid");
    const r2 = parseProjectText(JSON.stringify(r1.project));
    expect(r2.ok && r2.project).toEqual(r1.project);
  });
});

describe("linked assets", () => {
  it("an absolute linked path is structurally valid; its grant is checked at I/O, not here (SR-49)", () => {
    const d = load("valid-cutout.json");
    Object.assign(d.entities.assets["a-bg"], { storage: "linked", path: "/Volumes/Media/a-bg.png" });
    const r = parseProjectText(JSON.stringify(d));
    if (!r.ok) throw new Error(JSON.stringify(r.problems));
    expect(r.ok).toBe(true);
  });
});

describe("documented invalid fixtures", () => {
  it("invalid-path-traversal.json is refused (PF-01)", () => {
    const r = parseProjectText(text("invalid-path-traversal.json"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems[0].message).toMatch(/assets\/.*no \. or \.\./);
  });
  it("invalid-part-cycle.json is refused", () => {
    const r = parseProjectText(text("invalid-part-cycle.json"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.map((p) => p.message).join()).toMatch(/cycle/);
  });
});

type Mut = [string, (d: any) => void, RegExp];
const mutations: Mut[] = [
  ["ID with path characters (PF-01)", (d) => { const a = d.entities.assets["a-bg"]; delete d.entities.assets["a-bg"]; a.id = "../../x"; d.entities.assets["../../x"] = a; d.entities.layers.bg.assetId = "../../x"; }, /ID must match|not a valid ID/],
  ["unknown field (strict objects)", (d) => { d.entities.layers.bg.extra = 1; }, /entities\.layers\.bg: .*nrecognized key/],
  ["newer schemaVersion is refused, never saved over", (d) => { d.schemaVersion = 2; }, /newer version/],
  ["wrong timebase", (d) => { d.timebase = 1000; }, /(^| )timebase: /],
  ["map key differs from id", (d) => { d.entities.layers.bg.id = "bg2"; }, /map key does not equal/],
  ["camera not first", (d) => { d.order.visualRoot.reverse(); }, /camera must be first/],
  ["two cameras", (d) => { d.entities.layers.cam2 = { ...d.entities.layers.cam, id: "cam2", anim: {} }; d.order.visualRoot.push("cam2"); }, /exactly one camera/],
  ["layer reachable twice", (d) => { d.order.visualRoot.push("alex"); }, /reachable 2 times/],
  ["orphan layer", (d) => { d.entities.layers.grp.children = []; }, /reachable 0 times/],
  ["dangling asset reference", (d) => { d.entities.layers.bg.assetId = "a-missing"; }, /unknown asset/],
  ["audio asset used as an image", (d) => { d.entities.layers.bg.assetId = "a-vo1"; }, /not an image/],
  ["keys out of order", (d) => { d.entities.layers.alex.anim.x.keys.reverse(); }, /sorted/],
  ["duplicate keyframe id across tracks", (d) => { d.entities.layers.cam.anim.zoom.keys[0].id = "k5"; }, /not unique/],
  ["swap key with a non-hold ease", (d) => { d.entities.layers.alex.anim["swap.ss-mouth"].keys[0].ease = "linear"; }, /only hold/],
  ["swap key naming no variant", (d) => { d.entities.layers.alex.anim["swap.ss-mouth"].keys[0].value = "m-zzz"; }, /not a variant/],
  ["part path naming no part (PF-11 rule)", (d) => { d.entities.layers.alex.anim["part.leg.rotation"] = { keys: [{ id: "k99", t: 0, value: 1, ease: "linear" }] }; }, /names no part/],
  ["part path with an unknown property", (d) => { d.entities.layers.alex.anim["part.arm.opacity"] = { keys: [{ id: "k99", t: 0, value: 1, ease: "linear" }] }; }, /unknown part property/],
  ["unknown property path", (d) => { d.entities.layers.alex.anim["skew"] = { keys: [{ id: "k99", t: 0, value: 1, ease: "linear" }] }; }, /unknown property path/],
  ["zoom on a non-camera layer", (d) => { d.entities.layers.alex.anim.zoom = { keys: [{ id: "k99", t: 0, value: 1, ease: "linear" }] }; }, /camera property/],
  ["camera rotation beyond ±15°", (d) => { d.entities.layers.cam.anim.rotation.keys[1].value = 20; }, /±15/],
  ["non-integer ticks", (d) => { d.entities.clips["c-bg"].start = 0.5; }, /entities\.clips\.c-bg\.start: /],
  ["overlapping clips on one layer", (d) => { d.entities.clips["c-bg2"] = { id: "c-bg2", layerId: "bg", start: 5 * S, duration: S }; }, /overlap/],
  ["overlapping audio clips on one track", (d) => { d.entities.audioClips.ac2 = { ...d.entities.audioClips.ac1, id: "ac2", start: 2 * S, duration: S }; }, /overlap/],
  ["audio clip past its source", (d) => { d.entities.audioClips.ac1.trimIn = 2 * S; }, /past the end/],
  ["range outside the project", (d) => { d.range.out = 20 * S; }, /(^| )range: range needs in < out/],
  ["range in ≥ out", (d) => { d.range.in = d.range.out; }, /(^| )range: range needs in < out/],
  ["part with both asset and swap set", (d) => { d.entities.characters.alex.rig.parts.mouth.assetId = "a-head"; }, /exactly one of assetId or swapSetId/],
  ["drawOrder missing a part", (d) => { d.entities.characters.alex.rig.drawOrder.pop(); }, /every part exactly once/],
  ["gated collection not empty (voices)", (d) => { d.entities.voices.v1 = { id: "v1" }; }, /must be empty in the MVP/],
  ["generated asset origin (AI deferred)", (d) => { d.entities.assets["a-bg"].origin = { kind: "generated", aiRecordId: "r1" }; }, /entities\.assets\.a-bg\.origin/],
  ["copied asset path with a backslash", (d) => { d.entities.assets["a-bg"].path = "assets\\images\\a-bg.png"; }, /forward slashes/],
  ["linked asset with a relative path", (d) => { d.entities.assets["a-bg"].storage = "linked"; }, /must be absolute/],
  ["linked UNC path (SR-49)", (d) => { Object.assign(d.entities.assets["a-bg"], { storage: "linked", path: "\\\\host\\share\\a.png" }); }, /UNC and device/],
  ["linked // path (SR-49)", (d) => { Object.assign(d.entities.assets["a-bg"], { storage: "linked", path: "//host/share/a.png" }); }, /UNC and device/],
  ["linked device path (SR-49)", (d) => { Object.assign(d.entities.assets["a-bg"], { storage: "linked", path: "\\\\?\\C:\\a.png" }); }, /UNC and device/],
  ["copied path with an alternate data stream (SR-50)", (d) => { d.entities.assets["a-bg"].path = "assets/images/a.png:x"; }, /Windows cannot hold/],
  ["copied path with a reserved name (SR-50)", (d) => { d.entities.assets["a-bg"].path = "assets/CON.png"; }, /Windows cannot hold/],
  ["copied path with a trailing dot (SR-50)", (d) => { d.entities.assets["a-bg"].path = "assets/images/a.png."; }, /Windows cannot hold/],
  ["canvas beyond DD-12", (d) => { d.settings.width = 8000; }, /settings\.width: /],
  ["colour not #RRGGBB", (d) => { d.settings.background = "red"; }, /settings\.background: /],
  ["static character without an image", (d) => { d.entities.characters.alex.kind = "static"; }, /needs imageAssetId|only cut-out/],
];

describe("invalid mutations of valid-cutout.json", () => {
  for (const [name, mutate, fragment] of mutations) {
    it(name, () => { const d = load("valid-cutout.json"); mutate(d); expectInvalid(d, fragment); });
  }
});

describe("parser guards", () => {
  it("refuses __proto__ keys anywhere", () => {
    const t = text("valid-minimal.json").replace('"layers": {', '"layers": { "__proto__": {"polluted": true},');
    const r = parseProjectText(t);
    expect(r.ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it("refuses files over the size cap", () => { expect(parseProjectText(text("valid-minimal.json"), 100).ok).toBe(false); });
  it("refuses text that is not JSON", () => { expect(parseProjectText("{").ok).toBe(false); });
  it("the ID pattern rejects path separators and dots", () => {
    for (const bad of ["../x", "a/b", "a\\b", "a.b", "", "x".repeat(65)]) expect(ID_PATTERN.test(bad)).toBe(false);
  });
});
