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
