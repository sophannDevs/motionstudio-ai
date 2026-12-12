import { describe, it, expect } from "vitest";
// @ts-expect-error plain ESM module
import { parseArgs, senderAllowed } from "../src/ipc.mjs";

const APP = "file:///app/index.html";
describe("ipc argument rules", () => {
  it("accepts valid calls", () => {
    expect(parseArgs("app:info", [{}]).ok).toBe(true);
    expect(parseArgs("app:info", []).ok).toBe(true);
    expect(parseArgs("state:set", [{ key: "theme", value: "dark" }]).ok).toBe(true);
    expect(parseArgs("file:readText", [{ grantId: "g_0123456789abcdef" }]).ok).toBe(true);
  });
  it.each([
    ["unknown channel", "evil:exec", [{}]],
    ["extra property", "state:set", [{ key: "theme", value: "x", extra: 1 }]],
    ["key not in enum", "state:set", [{ key: "__proto__", value: 1 }]],
    ["NaN value", "state:set", [{ key: "zoom", value: NaN }]],
    ["Infinity value", "state:set", [{ key: "zoom", value: Infinity }]],
    ["string too long", "state:set", [{ key: "theme", value: "x".repeat(33) }]],
    ["two arguments", "app:info", [{}, {}]],
    ["path instead of grant", "file:readText", [{ grantId: "/etc/passwd" }]],
    ["path traversal in grant", "file:readText", [{ grantId: "g_../../../etc/pass" }]],
    ["grant with extra path field", "file:readText", [{ grantId: "g_0123456789abcdef", path: "/etc/passwd" }]],
    ["non-object payload", "state:set", ["theme"]],
    ["null payload", "file:readText", [null]],
  ])("rejects %s", (_n, ch, args) => {
    expect(parseArgs(ch, args as unknown[]).ok).toBe(false);
  });
});
describe("sender check", () => {
  it("allows only the top frame on the app page", () => {
    expect(senderAllowed({ url: APP, parent: null }, APP)).toBe(true);
    expect(senderAllowed({ url: APP, parent: {} }, APP)).toBe(false);
    expect(senderAllowed({ url: "https://evil.example/", parent: null }, APP)).toBe(false);
    expect(senderAllowed({ url: "file:///other/index.html", parent: null }, APP)).toBe(false);
    expect(senderAllowed(null, APP)).toBe(false);
  });
});
