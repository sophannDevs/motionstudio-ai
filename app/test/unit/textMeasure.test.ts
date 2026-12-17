// SYS-06 AC3, read as one shared text measure (Q-04 and DQ-24, owner 2026-12-16; MVP_SCOPE §3; DEV-161): every
// evaluator context in the app sizes text with stage/textMetrics measureText. The export window runs on import, so
// its wiring is checked in its source; the runtime half is app/test/dom/textMeasure.test.tsx.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(__dirname, '../../src');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

describe('one text measure (SYS-06 AC3)', () => {
  it('every evaluator context in the app measures text with stage/textMetrics measureText', () => {
    const providers = files(SRC).flatMap((f) => {
      const src = readFileSync(f, 'utf8');
      return [...src.matchAll(/textMetrics:\s*([A-Za-z_$][\w$]*)/g)].map((m) => ({ file: relative(SRC, f).split('\\').join('/'), fn: m[1], src }));
    });
    expect(providers.map((p) => p.file).sort()).toEqual(['renderer/exportWindow.ts', 'renderer/features/editor/stageContext.ts']);
    for (const p of providers) {
      expect(p.fn).toBe('measureText');
      expect(p.src).toMatch(/import \{ measureText \} from '\.{1,2}(\/\.\.)*\/stage\/textMetrics'/);
    }
    // Preview, Characters and the text actions take the editor's context rather than building their own.
    for (const f of ['renderer/features/preview/PreviewScreen.tsx', 'renderer/features/characters/characterActions.ts', 'renderer/features/editor/textActions.ts']) {
      expect(readFileSync(join(SRC, f), 'utf8')).toMatch(/import \{[^}]*\beditorContext\b[^}]*\} from '[./]+(editor\/)?stageContext'/);
    }
  });
});
