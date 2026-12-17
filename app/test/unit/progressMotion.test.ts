// DEV-055 (COMPONENT_INVENTORY §29): the unknown-progress sweep of ProgressBar stands still under reduced motion,
// rather than flickering through the global 0.01 ms animation rule.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(__dirname, '../../src/renderer/styles/index.css'), 'utf8');

describe('ProgressBar motion', () => {
  it('the indeterminate sweep animates, and reduced motion turns it off', () => {
    expect(css).toMatch(/\.ms-indeterminate\s*{[^}]*animation: ms-indeterminate 1\.3s ease-in-out infinite/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\.ms-indeterminate\s*{\s*animation: none !important;/);
  });
});
