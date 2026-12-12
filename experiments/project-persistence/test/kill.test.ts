import { describe, it, expect } from "vitest";
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createProjectFolder, saveProject, openProject } from "../src/projectio.ts";
import { tmp, makeFile } from "./helpers.ts";

const CHILD = path.join(path.dirname(fileURLToPath(import.meta.url)), "child.ts");
const KILLS = 50;

describe("forced kill during saves and autosaves (100x project)", () => {
  it(`${KILLS} SIGKILLs: never corrupt, always restores at least the last completed autosave or save`, async () => {
    const root = tmp("k"), appData = tmp("kapp"), work = tmp("kdoc");
    const dir = await createProjectFolder(root, "Kill Test");
    let doc = makeFile(100);
    await saveProject(dir, doc, appData);
    let s = 7; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const log = { kills: 0, restoredFromSnapshot: 0, usedBackup: 0, tmpLeftovers: 0, corrupt: 0, regressions: 0, writesCompleted: 0 };
    for (let i = 0; i < KILLS; i++) {
      const docPath = path.join(work, "start.json");
      writeFileSync(docPath, JSON.stringify(doc));
      const child = spawn(process.execPath, [CHILD, dir, appData, docPath], { stdio: ["ignore", "pipe", "pipe"] });
      let out = "", err = "";
      child.stdout.on("data", (b) => (out += b)); child.stderr.on("data", (b) => (err += b));
      await new Promise<void>((res, rej) => {
        child.stdout.once("data", () => setTimeout(() => { child.kill("SIGKILL"); res(); }, 20 + Math.floor(rnd() * 230)));
        child.once("exit", (c) => { if (c !== null) rej(new Error(`child exited early ${c}: ${err}`)); });
      });
      await new Promise((r) => (child.exitCode !== null || child.signalCode !== null ? r(null) : child.once("exit", r)));
      log.kills++;
      const lines = out.trim().split("\n");
      log.writesCompleted += lines.length;
      const lastReported = Math.max(0, ...lines.map((l) => Number(l.split(" ")[1])).filter(Number.isFinite));
      const r = await openProject(dir, appData, { tmpAgeMs: 0 });
      if (!r.ok) { log.corrupt++; continue; }
      if (r.usedBackup) log.usedBackup++;
      if (r.removedTmp.length) log.tmpLeftovers++;
      const restored = r.recovery?.doc ?? r.doc;
      if (r.recovery) log.restoredFromSnapshot++;
      if (restored.revision < lastReported || restored.project.layers.l0.props.x !== restored.revision) log.regressions++;
      doc = restored;
    }
    console.log("TE-10 KILL " + JSON.stringify(log));
    mkdirSync(new URL("../results", import.meta.url), { recursive: true });
    writeFileSync(new URL("../results/te-10-kill-2026-12-12.json", import.meta.url), JSON.stringify({ project: "100x (1,300 layers, 5,900 clips)", ...log }, null, 2));
    expect(log.kills).toBe(KILLS);
    expect(log.corrupt).toBe(0);
    expect(log.regressions).toBe(0);
  }, 180_000);
});
