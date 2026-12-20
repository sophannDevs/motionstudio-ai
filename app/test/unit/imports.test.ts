// Negative tests for the import-rule script (DEC-037 validation 1; SR-52).
import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
// @ts-expect-error: plain ESM script without types
import { check } from '../../scripts/check-imports.mjs';

const roots: string[] = [];
function tree(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'ms-imports-'));
  roots.push(root);
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  }
  return root;
}
afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true })));
const problems = (files: Record<string, string>): string[] => check(tree(files)).problems;

describe('import rules', () => {
  it('passes the real source tree', () => {
    expect(check(path.resolve(__dirname, '../../src')).problems).toEqual([]);
  });
  it('passes a clean fixture', () => {
    expect(problems({ 'shared/schema/a.ts': "import { z } from 'zod';", 'shared/time/t.ts': "import { a } from '../schema/a';" })).toEqual([]);
  });
  it.each([
    ['renderer imports main', { 'renderer/a.tsx': "import { x } from '../main/index';", 'main/index.ts': '' }],
    ['renderer imports electron', { 'renderer/a.tsx': "import { ipcRenderer } from 'electron';" }],
    ['renderer imports node:fs', { 'renderer/a.tsx': "import { readFile } from 'node:fs';" }],
    ['shared imports Node', { 'shared/schema/a.ts': "import path from 'node:path';" }],
    ['shared imports React', { 'shared/schema/a.ts': "import React from 'react';" }],
    ['shared imports renderer', { 'shared/schema/a.ts': "import { x } from '../../renderer/x';", 'renderer/x.ts': '' }],
    ['lower layer imports higher', { 'shared/schema/a.ts': "import { t } from '../time/t';", 'shared/time/t.ts': '' }],
    ['same layer imports each other', { 'shared/time/t.ts': "import { x } from '../text/x';", 'shared/text/x.ts': '' }],
    ['immer outside commands', { 'shared/time/t.ts': "import { produce } from 'immer';" }],
    ['preload imports renderer', { 'preload/index.ts': "import { x } from '../renderer/x';", 'renderer/x.ts': '' }],
    ['preload imports zod', { 'preload/index.ts': "import { z } from 'zod';" }],
    ['main imports renderer', { 'main/index.ts': "import { x } from '../renderer/x';", 'renderer/x.ts': '' }],
    ['child_process outside the supervisor', { 'main/index.ts': "import { spawn } from 'node:child_process';" }],
    ['dynamic import of electron in renderer', { 'renderer/a.ts': "const e = await import('electron');" }],
    ['require of fs in renderer', { 'renderer/a.ts': "const fs = require('fs');" }],
    ['child_process in a file named like the supervisor', { 'main/supervisorX.ts': "import { spawn } from 'node:child_process';" }],
    ['a computed require', { 'main/a.ts': "const m = 'child_' + 'process'; require(m);" }],
    ['a template-literal import', { 'main/a.ts': 'const x = await import(`node:${"child_process"}`);' }],
    ['renderer imports fs/promises', { 'renderer/a.ts': "import { readFile } from 'fs/promises';" }],
    ['renderer imports http', { 'renderer/a.ts': "import http from 'http';" }],
    ['an unknown top folder', { 'other/a.ts': "export const a = 1;" }],
    ['utilityProcess outside the supervisor', { 'main/a.ts': "import { utilityProcess } from 'electron'; utilityProcess.fork('x');" }],
  ])('fails when %s', (_n, files) => {
    expect(problems(files as Record<string, string>).length).toBeGreaterThan(0);
  });
  it('allows child_process in the supervisor module', () => {
    expect(problems({ 'main/supervisor/index.ts': "import { spawn } from 'node:child_process';" })).toEqual([]);
  });
});

// The evaluator reads no clock, no random source and no timer (ANIMATION_ENGINE §10, CODING_STANDARDS rule 4; DEV-181).
describe('evaluator determinism rule', () => {
  const inEvaluator = (code: string) => problems({ 'shared/evaluator/x.ts': code });
  it.each([
    ['Date.now', 'export const t = Date.now();'],
    ['new Date', 'export const d = new Date(0);'],
    ['performance.now', 'export const t = performance.now();'],
    ['Math.random', 'export const r = Math.random();'],
    ['Math . random with spaces', 'export const r = Math . random();'],
    ['crypto.getRandomValues', 'export const r = crypto.getRandomValues(new Uint8Array(1));'],
    ['setTimeout', 'setTimeout(() => {}, 1);'],
    ['setInterval', 'setInterval(() => {}, 1);'],
    ['requestAnimationFrame', 'requestAnimationFrame(() => {});'],
    ['queueMicrotask', 'queueMicrotask(() => {});'],
    ['a clock inside a template expression', 'export const s = `at ${Date.now()}`;'],
    ['a clock inside a nested template expression', 'export const s = `a ${`b ${performance.now()}`}`;'],
    ['a clock after a string holding //', 'export const t = "//"; export const n = Date.now();'],
    ['a clock after a string holding /*', "export const a = '/*'; export const n = Date.now(); export const b = '*/';"],
    ['a clock after an apostrophe in a comment', "// don't\nexport const n = Date.now();"],
    ['a clock on the line after a block comment', '/* a "quote */ export const n = Date.now();'],
  ])('fails on %s inside the evaluator', (_n, code) => {
    const found = inEvaluator(code);
    expect(found.length).toBeGreaterThan(0);
    expect(found[0]).toContain('evaluator');
  });
  it('fails in a nested evaluator file too', () => {
    expect(problems({ 'shared/evaluator/sub/y.ts': 'export const t = Date.now();' }).length).toBeGreaterThan(0);
  });
  it.each([
    ['a line comment', '// Date.now() and Math.random() are not used here\nexport const a = 1;'],
    ['a block comment', '/* performance.now() setTimeout */ export const a = 1;'],
    ['a string', "export const a = 'Date.now() Math.random()';"],
    ['a double-quoted string', 'export const a = "setTimeout performance";'],
    ['a template string', 'export const a = `crypto ${1} Date`;'],
    ['a string holding //', "export const u = 'http://x'; export const v = \"//\";"],
    ['a template whose text names a clock but whose expression does not', 'export const a = `Date.now() ${1 + 1} setTimeout`;'],
    ['a longer name', 'export const DateRange = 1; export const performanceBudget = 2; export const cryptography = 3;'],
  ])('allows %s inside the evaluator', (_n, code) => {
    expect(inEvaluator(code)).toEqual([]);
  });
  it('allows the same names outside the evaluator', () => {
    expect(problems({ 'shared/time/t.ts': 'export const t = Date.now();' })).toEqual([]);
    expect(problems({ 'renderer/a.ts': 'export const t = performance.now(); export const r = Math.random();' })).toEqual([]);
  });
});
