// DEV-202: the sample cast (IPC-25). The app's images are the fixture pack's, the rig data matches the pack, and
// main copies them into an open project with no path from the renderer.
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { produce } from 'immer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { GrantStore } from '../../src/main/grants';
import { probeImage } from '../../src/main/assets/probe';
import { ProjectService } from '../../src/main/project/service';
import { characterReadiness } from '../../src/shared/character';
import { addSampleCast, sampleCastProblem } from '../../src/shared/commands';
import { CH, CHANNELS, NEW_PROJECT_DEFAULTS, SAMPLE_BACKGROUND, SAMPLE_CAST, SAMPLE_FILES, validateProject } from '../../src/shared/schema';

const APP = join(__dirname, '../..');
const SAMPLE_DIR = join(APP, 'samples/cast');
const PACK_DIR = join(APP, 'e2e/fixtures/pack');
const temp: string[] = [];
afterEach(async () => {
  for (const d of temp.splice(0)) await rm(d, { recursive: true, force: true });
});

async function openProject() {
  const root = await mkdtemp(join(tmpdir(), 'ms-sample-'));
  temp.push(root);
  await mkdir(join(root, 'app'));
  const log = { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn(), file: 'x' };
  const service = new ProjectService({ appDataDir: join(root, 'app'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes: () => null, log, checkResponses: true } as never);
  const created = await service.create(1, root, 'Sample', NEW_PROJECT_DEFAULTS.settings);
  if (!created.ok) throw new Error(created.error.message);
  return { service, opened: created.value };
}

describe('sample cast (DEV-202)', () => {
  it('ships exactly the listed images, the same bytes as the fixture pack', async () => {
    expect((await readdir(SAMPLE_DIR)).filter((n) => !n.startsWith('.')).sort()).toEqual([...SAMPLE_FILES].sort());
    for (const name of SAMPLE_FILES) expect((await readFile(join(SAMPLE_DIR, name))).equals(await readFile(join(PACK_DIR, name))), name).toBe(true);
    expect(probeImage(await readFile(join(SAMPLE_DIR, SAMPLE_BACKGROUND))).ok).toBe(true);
  });

  it('has the pack’s rigs', async () => {
    const pack = JSON.parse(await readFile(join(PACK_DIR, 'pack.json'), 'utf8')) as { characters: { name: string; rig: { parts: Record<string, unknown>[]; drawOrder: string[]; swapSets: unknown[] } }[] };
    const parts = pack.characters.map((c) => ({
      name: c.name,
      parts: c.rig.parts.map(({ size: _size, rest, ...p }) => {
        const { x, y } = rest as { x: number; y: number };
        return { ...p, rest: { x, y } };
      }),
      drawOrder: c.rig.drawOrder,
      swapSets: c.rig.swapSets,
    }));
    expect(SAMPLE_CAST.map(({ speakerColor: _colour, ...c }) => c)).toEqual(parts);
  });

  it('copies the images into the open project and makes two ready characters that validate', async () => {
    const { service, opened } = await openProject();
    const r = await service.importFiles(1, opened.projectId, SAMPLE_FILES.map((f) => join(SAMPLE_DIR, f)), 'copy');
    if (!r.ok) throw new Error(r.error.message);
    expect(r.value.failures).toEqual([]);
    let n = 0;
    const doc = produce(opened.document, addSampleCast(r.value.assets, (p) => `${p}-${++n}`));
    expect(validateProject(doc)).toMatchObject({ ok: true });
    const characters = Object.values(doc.entities.characters);
    expect(characters.map((c) => c.name)).toEqual(['Alex', 'Mia']);
    for (const c of characters) expect(characterReadiness(doc, c).blockers, c.name).toEqual([]);
    expect(sampleCastProblem(doc)).toContain('Alex');
    expect(sampleCastProblem(opened.document)).toBeNull();
    // Nothing is added when an image is missing.
    expect(produce(opened.document, addSampleCast(r.value.assets.slice(1), (p) => p))).toBe(opened.document);
  });

  it('is a D2 channel that takes only the project id, allowed only for the window that has it open', async () => {
    const { service, opened } = await openProject();
    const def = CHANNELS[CH.assetsImportSample];
    expect(def).toMatchObject({ id: 'IPC-25', level: 'D2' });
    expect(def.request.safeParse({ projectId: opened.projectId }).success).toBe(true);
    expect(def.request.safeParse({ projectId: opened.projectId, files: ['/etc/passwd'] }).success).toBe(false);
    const auth = makeAuthorizeD2(new GrantStore(), service);
    expect(auth(CH.assetsImportSample, { projectId: opened.projectId }, { windowId: 1, role: 'editor' })).toBe(true);
    expect(auth(CH.assetsImportSample, { projectId: opened.projectId }, { windowId: 2, role: 'editor' })).toBe(false);
  });
});
