import { describe, it, expect, afterAll } from "vitest";
import { _electron as electron, type ElectronApplication, type Page } from "playwright";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const MAIN = path.join(here, "../src/main.mjs");
const tmp = mkdtempSync(path.join(tmpdir(), "poc-te08-"));
const small = path.join(tmp, "note.txt");
const big = path.join(tmp, "big.txt");
writeFileSync(small, "hello from a granted file");
writeFileSync(big, "x".repeat(1_000_001));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

async function launch(pick?: string) {
  const t = performance.now();
  const app = await electron.launch({ args: [MAIN], env: { ...process.env, ...(pick ? { POC_TEST_PICK: pick } : {}) } });
  const page = await app.firstWindow();
  await page.waitForSelector("#h[data-ready='1']");
  return { app, page, launchMs: performance.now() - t };
}
const stats = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return { median: s[Math.floor(s.length / 2)], worst: s[s.length - 1], best: s[0], n: s.length }; };
const results: Record<string, unknown> = {};

describe("TE-08 secure defaults", () => {
  let app: ElectronApplication, page: Page;
  it("launches", async () => { ({ app, page } = await launch(small)); });

  it("main process web preferences are secure", async () => {
    const p = await app.evaluate(() => (globalThis as any).__poc.win.webContents.getLastWebPreferences());
    expect(p.contextIsolation).toBe(true);
    expect(p.sandbox).toBe(true);
    expect(p.nodeIntegration).toBe(false);
    expect(p.webSecurity).toBe(true);
    expect(p.webviewTag).toBe(false);
  });

  it("renderer has no Node, shell or ipcRenderer", async () => {
    const r = await page.evaluate(() => ({
      require: typeof (window as any).require, process: typeof (window as any).process, module: typeof (window as any).module,
      Buffer: typeof (window as any).Buffer, ipcRenderer: typeof (window as any).ipcRenderer, electron: typeof (window as any).electron,
      apiKeys: Object.keys((window as any).api).sort(), frozen: Object.isFrozen((window as any).api),
    }));
    expect(r).toMatchObject({ require: "undefined", process: "undefined", module: "undefined", Buffer: "undefined", ipcRenderer: "undefined", electron: "undefined", frozen: true });
    expect(r.apiKeys).toEqual(["__rawForTests", "appInfo", "pickFile", "readText", "setState"]);
  });

  it("valid IPC works", async () => {
    const info = await page.evaluate(() => (window as any).api.appInfo());
    expect(info.electron).toBe("45.7.0");
    expect(await page.evaluate(() => (window as any).api.setState("theme", "dark"))).toEqual({ ok: true });
  });

  it("invalid IPC is rejected by main", async () => {
    const bad: [string, unknown[]][] = [
      ["state:set", [{ key: "nope", value: 1 }]],
      ["state:set", [{ key: "theme", value: "x", extra: true }]],
      ["file:readText", [{ grantId: "/etc/passwd" }]],
      ["file:readText", [{ grantId: "g_0000000000000000", path: "/etc/passwd" }]],
      ["evil:exec", [{ cmd: "id" }]],
      ["app:info", [{}, {}]],
    ];
    for (const [ch, args] of bad) {
      const msg = await page.evaluate(async ([c, a]) => {
        try { await (window as any).api.__rawForTests(c, ...(a as unknown[])); return "RESOLVED"; } catch (e) { return String((e as Error).message); }
      }, [ch, args] as const);
      expect(msg, `${ch} ${JSON.stringify(args)}`).not.toBe("RESOLVED");
    }
    const notExposed = await page.evaluate(async () => { try { await (window as any).api.__rawForTests("shell:open", "x"); return "RESOLVED"; } catch (e) { return String((e as Error).message); } });
    expect(notExposed).toMatch(/not exposed/);
  });

  it("file access only through a grant; the path is never returned", async () => {
    const g = await page.evaluate(() => (window as any).api.pickFile());
    expect(g.ok).toBe(true);
    expect(Object.keys(g).sort()).toEqual(["grantId", "name", "ok"]);
    expect(g.name).toBe("note.txt");
    expect(JSON.stringify(g)).not.toContain(tmp);
    const r = await page.evaluate((id) => (window as any).api.readText(id), g.grantId);
    expect(r).toEqual({ ok: true, text: "hello from a granted file" });
    const unknown = await page.evaluate(() => (window as any).api.readText("g_ffffffffffffffff"));
    expect(unknown).toEqual({ ok: false, reason: "unknown grant" });
  });

  it("navigation, popups, inline script and network are blocked", async () => {
    const urlBefore = page.url();
    await page.evaluate(() => { try { (window as any).location.href = "https://example.com/"; } catch {} });
    await page.waitForTimeout(500);
    expect(page.url()).toBe(urlBefore);
    const popup = await page.evaluate(() => { const w = window.open("https://example.com/"); return w === null; });
    expect(popup).toBe(true);
    expect(app.windows().length).toBe(1);
    const inline = await page.evaluate(() => new Promise<boolean>((res) => {
      (window as any).__ran = false;
      const s = document.createElement("script"); s.textContent = "window.__ran = true"; document.head.appendChild(s);
      setTimeout(() => res((window as any).__ran === true), 200);
    }));
    expect(inline).toBe(false);
    const fetched = await page.evaluate(async () => { try { await fetch("https://example.com/"); return "RESOLVED"; } catch { return "BLOCKED"; } });
    expect(fetched).toBe("BLOCKED");
  });

  it("closes cleanly", async () => {
    const proc = app.process();
    const t = performance.now();
    await app.close();
    results.shutdownMs = Math.round(performance.now() - t);
    expect(proc.exitCode !== null || proc.killed).toBe(true);
  });
});

describe("TE-08 file limit", () => {
  it("refuses a file above 1 MB", async () => {
    const { app, page } = await launch(big);
    const g = await page.evaluate(() => (window as any).api.pickFile());
    const r = await page.evaluate((id) => (window as any).api.readText(id), g.grantId);
    expect(r).toEqual({ ok: false, reason: "not readable" });
    await app.close();
  });
});

describe("TE-08 measurements (informational; thresholds not set in advance, so no pass/fail)", () => {
  it("startup, idle memory, IPC round trip", async () => {
    const launchMs: number[] = [], loadedMs: number[] = [], rssMb: number[] = [];
    let ipc: number[] = [];
    for (let i = 0; i < 5; i++) {
      const { app, page, launchMs: l } = await launch();
      launchMs.push(l);
      loadedMs.push(await app.evaluate(() => (globalThis as any).__poc.metrics.loadedMs));
      await page.waitForTimeout(3000); // idle
      rssMb.push(await app.evaluate(({ app }) => app.getAppMetrics().reduce((s, m) => s + m.memory.workingSetSize, 0) / 1024));
      if (i === 0) {
        ipc = await page.evaluate(async () => {
          const out: number[] = [];
          for (let n = 0; n < 1000; n++) { const t = performance.now(); await (window as any).api.appInfo(); out.push(performance.now() - t); }
          return out;
        });
      }
      await app.close();
    }
    results.launchToReadyMs = stats(launchMs); results.mainLoadedMs = stats(loadedMs); results.idleWorkingSetMB = stats(rssMb); results.ipcRoundTripMs = stats(ipc);
    console.log("TE-08 RESULTS " + JSON.stringify(results));
    expect(launchMs.length).toBe(5);
  }, 120_000);
});
