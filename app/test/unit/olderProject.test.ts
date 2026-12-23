// A project saved by the app as it was before Phase 14 (commit 5a5fad6: sample cast, one character on the stage with a
// motion preset, two script lines) reads as it is: no migration, nothing added and nothing dropped (DEV-214).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseProjectText } from '../../src/shared/schema';

describe('a project saved before Phase 14', () => {
  it('reads unchanged', () => {
    const text = readFileSync(path.resolve(__dirname, '../fixtures/before-phase14.project.json'), 'utf8');
    const r = parseProjectText(text);
    expect(r.ok && r.document).toEqual(JSON.parse(text));
    expect(r.ok && Object.keys(r.document.entities.characters)).toHaveLength(2);
    expect(r.ok && Object.values(r.document.entities.layers).some((l) => Object.keys(l.anim).length > 0)).toBe(true);
  });
});
