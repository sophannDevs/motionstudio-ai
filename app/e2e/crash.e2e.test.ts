// DEV-044 (PROJ-03, TE-10): kill the app 50 times while it saves in a loop; project.json, its backup and
// the recent list must parse and validate after every kill. Each run relaunches the built app, reopens the
// project (taking over the stale lock) and saves as fast as main accepts, then gets SIGKILL at a random moment.
import { afterAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { launch, stubDialogs, tempDir } from './helpers';
import { NEW_PROJECT_DEFAULTS, parseProjectText } from '../src/shared/schema';
import { loadKafkaSeed } from '../test/seed/kafkaSeed';

/** The converted demo project (5 scenes, 29 clips): a realistic size, so a kill can land inside a write. */
const SEED = loadKafkaSeed().document;

const KILLS = 50;
const root = tempDir('ms-e2e-crash-');
const userData = path.join(root, 'user-data');
const projectsDir = path.join(root, 'projects');
const projectDir = path.join(projectsDir, 'Crash film.msproj');
afterAll(() => rmSync(root, { recursive: true, force: true }));

type Win = Window & { __saves?: number; __refused?: number; __failed?: string };

function check(file: string): string | null {
  if (!existsSync(file)) return null;
  const r = parseProjectText(readFileSync(file, 'utf8'));
  return r.ok ? null : `${path.basename(file)}: ${r.reason}`;
}

describe('forced kills during saves', () => {
  it(`leaves no corrupt project file after ${KILLS} kills`, async () => {
    mkdirSync(userData, { recursive: true });
    mkdirSync(projectsDir, { recursive: true });
    const first = await launch({ userData });
    await stubDialogs(first.app, { folder: projectsDir });
    const made = await first.page.evaluate(async (settings) => {
      const g = await window.msApi.dialogs.chooseFolder({ purpose: 'project' });
      if (!g.ok || !g.value) return false;
      return (await window.msApi.project.create({ folder: g.value, name: 'Crash film', settings })).ok;
    }, NEW_PROJECT_DEFAULTS.settings);
    expect(made).toBe(true);
    await first.app.close();

    const problems: string[] = [];
    const savesBeforeKill: number[] = [];
    for (let i = 0; i < KILLS; i++) {
      const L = await launch({ userData });
      const opened = await L.page.evaluate(async (seed) => {
        const list = await window.msApi.recent.list();
        if (!list.ok || !list.value[0]) return 'no recent entry';
        const o = await window.msApi.project.open({ source: { recentId: list.value[0].recentId } });
        if (!o.ok) return o.error.message;
        const w = window as Win;
        w.__saves = 0;
        const doc = { ...seed, project: { ...seed.project, id: o.value.projectId, name: 'Crash film' } };
        let rev = o.value.revision;
        void (async () => {
          for (;;) {
            rev += 1;
            doc.project.description = `save ${rev} `.repeat(1 + (rev % 150)).slice(0, 2000);
            const r = await window.msApi.project.save({ projectId: o.value.projectId, document: doc, revision: rev });
            if (r.ok) w.__saves = (w.__saves ?? 0) + 1;
            // The router's rate limit refuses some saves of this tight loop (E_RATE); that is not a failure.
            else if (r.error.code === 'E_RATE') w.__refused = (w.__refused ?? 0) + 1;
            else w.__failed = `${r.error.code}: ${r.error.message}`;
          }
        })();
        return 'ok';
      }, SEED);
      expect(opened).toBe('ok');
      await L.page.waitForFunction(() => ((window as Win).__saves ?? 0) >= 3, undefined, { timeout: 15_000 });
      await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 250)));
      savesBeforeKill.push(await L.page.evaluate(() => (window as Win).__saves ?? 0).catch(() => -1));
      const failed = await L.page.evaluate(() => (window as Win).__failed ?? null).catch(() => null);
      if (failed) problems.push(`run ${i}: a save failed: ${failed}`);
      L.app.process().kill('SIGKILL');
      await new Promise((r) => L.app.process().once('exit', r));

      for (const f of ['project.json', 'project.json.bak']) {
        const p = check(path.join(projectDir, f));
        if (p) problems.push(`run ${i}: ${p}`);
      }
      if (!existsSync(path.join(projectDir, 'project.json'))) problems.push(`run ${i}: project.json is missing`);
      try {
        JSON.parse(readFileSync(path.join(userData, 'recent.json'), 'utf8'));
      } catch {
        problems.push(`run ${i}: recent.json does not parse`);
      }
    }
    const final = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
    console.log(
      'CRASH-SUMMARY',
      JSON.stringify({ kills: KILLS, problems: problems.length, minSavesBeforeKill: Math.min(...savesBeforeKill), totalSavesSeen: savesBeforeKill.reduce((a, b) => a + b, 0), finalBytes: readFileSync(path.join(projectDir, 'project.json')).byteLength, finalValid: final.ok }),
    );
    console.log('CRASH-PROBLEMS', JSON.stringify(problems.slice(0, 8)));
    expect(problems).toEqual([]);
  }, 900_000);
});
