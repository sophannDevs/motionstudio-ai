import { describe, it, expect } from "vitest";
import { _electron as electron } from "playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAIN = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../desktop-foundation/src/main.mjs");
describe("Web Crypto random UUID in Electron 45.7.0 (PROJECT_SCHEMA open check)", () => {
  it("is available in the sandboxed renderer and unique over 10,000 calls", async () => {
    const app = await electron.launch({ args: [MAIN] });
    const page = await app.firstWindow();
    const r = await page.evaluate(() => {
      const ids = new Set<string>(); let ok = true;
      for (let i = 0; i < 10000; i++) { const u = crypto.randomUUID(); ids.add(u); ok &&= /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(u); }
      return { type: typeof crypto.randomUUID, unique: ids.size, v4: ok, secure: window.isSecureContext };
    });
    await app.close();
    expect(r).toEqual({ type: "function", unique: 10000, v4: true, secure: true });
  });
});
