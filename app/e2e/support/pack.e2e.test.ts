// DEV-160 support: the pack loader reads pack.json, and the pack on disk is the pack it lists (28 files). No app is
// started. The generator test (test/unit/fixturePack.test.ts) checks the bytes; this checks what the scenario reads.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { characterFiles, importableFiles, loadPack, packFile, PACK_DIR } from './pack';

const pack = loadPack();

describe('the fixture pack for the scenario', () => {
  it('lists exactly the files in the folder', () => {
    expect(pack.files).toHaveLength(28);
    expect([...pack.files].sort()).toEqual(readdirSync(PACK_DIR).sort());
  });
  it('has two characters whose rig files exist', () => {
    expect(pack.characters.map((c) => c.name)).toEqual(['Alex', 'Mia']);
    for (const c of pack.characters) {
      expect(c.rig.parts).toHaveLength(8);
      expect(c.rig.parts.filter((p) => p.file)).toHaveLength(6);
      expect(c.rig.swapSets.map((s) => s.variants.length)).toEqual([2, 2]);
      for (const f of characterFiles(c)) expect(existsSync(packFile(f)), f).toBe(true);
    }
  });
  it('has two dialogue sounds with their onsets, one 48 kHz and one 44.1 kHz', () => {
    expect(pack.audio.map((a) => [a.file, a.sampleRate, a.onsets.length])).toEqual([
      ['line01-alex.wav', 48000, 5],
      ['line02-mia.wav', 44100, 4],
    ]);
    for (const a of pack.audio) expect(a.onsets.every((t, i, all) => t >= 0 && t < a.seconds && (i === 0 || t > all[i - 1]!))).toBe(true);
  });
  it('keeps the unsupported GIF out of the importable files and has both text lines', () => {
    expect(pack.unsupported.file).toBe('storyboard.gif');
    const names = importableFiles(pack).map((f) => f.slice(PACK_DIR.length + 1));
    expect(names).not.toContain('storyboard.gif');
    expect(names).toHaveLength(pack.files.filter((f) => /\.(png|wav)$/.test(f)).length);
    expect(pack.text.km.length).toBeGreaterThan(0);
    expect(pack.text.ko.length).toBeGreaterThan(0);
  });
});
