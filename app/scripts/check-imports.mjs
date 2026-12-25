#!/usr/bin/env node
// Import-rule check (DEC-037, ARCHITECTURE §15 table, SR-52). No lint plugin is assumed.
// Usage: node scripts/check-imports.mjs [srcDir]   Exit 0 clean, 1 violations.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtinModules } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(process.argv[2] ?? path.join(here, '../src'));

/** Layers inside src/shared: a folder imports only from lower-numbered layers (ARCHITECTURE §15). */
const SHARED_LAYERS = { nav: 0, schema: 1, time: 2, text: 2, timeline: 3, character: 3, audio: 3, plan: 4, evaluator: 4, commands: 5, shortcuts: 5, export: 5 };
const BUILTINS = new Set(builtinModules);
const isNodeBuiltin = (spec) => spec.startsWith('node:') || BUILTINS.has(spec) || BUILTINS.has(spec.split('/')[0]);
const TOP_FOLDERS = new Set(['main', 'preload', 'renderer', 'shared']);
const CHILD_PROCESS = /^(node:)?child_process$/;
/** The one module allowed to spawn processes (ARC-19). It does not exist in M0. */
const SUPERVISOR = 'main/supervisor/';

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx|mts|cts|js|mjs)$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

const IMPORT_RE = /(?:^|[^\w$.])(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|(?:^|[^\w$.])(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

const DYNAMIC_RE = /(?:^|[^\w$.])(?:import|require)\s*\(\s*(?!['"])/;
const SPAWN_API_RE = /\b(utilityProcess|process\.binding|process\.dlopen)\b/;

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * The code of a file with comments removed and the text of strings and templates blanked, so a name in a comment or
 * a string is not read as code. Scans in one pass, so a `//` or `/*` inside a string does not hide code after it, and
 * a `${...}` expression inside a template is kept as code. Known limit: a regular expression literal holding a quote
 * mark can mislead it for the rest of its line.
 */
function codeOnly(text) {
  const n = text.length;
  let i = 0;
  let out = '';
  function template() {
    while (i < n) {
      const c = text[i];
      if (c === '\\') i += 2;
      else if (c === '`') return void i++;
      else if (c === '$' && text[i + 1] === '{') {
        i += 2;
        out += ' ; ';
        code(true);
        out += ' ; ';
      } else i++;
    }
  }
  function code(inTemplate) {
    let depth = 0;
    while (i < n) {
      const c = text[i];
      const d = text[i + 1];
      if (c === '/' && d === '/') {
        while (i < n && text[i] !== '\n') i++;
      } else if (c === '/' && d === '*') {
        const e = text.indexOf('*/', i + 2);
        i = e < 0 ? n : e + 2;
        out += ' ';
      } else if (c === "'" || c === '"') {
        i++;
        while (i < n && text[i] !== c && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1;
        i++;
        out += '""';
      } else if (c === '`') {
        i++;
        template();
        out += '""';
      } else if (inTemplate && c === '}' && depth === 0) {
        return void i++;
      } else {
        if (inTemplate && c === '{') depth++;
        if (inTemplate && c === '}') depth--;
        out += c;
        i++;
      }
    }
  }
  code(false);
  return out;
}

/**
 * Names the evaluator must not use (ANIMATION_ENGINE §10, CODING_STANDARDS rule 4): a clock, a random source or a
 * timer would make a frame depend on when it is drawn. Matched on whole words, in code only.
 */
const NONDETERMINISTIC = [
  ['Date', /\bDate\b/],
  ['performance', /\bperformance\b/],
  ['Math.random', /\bMath\s*\.\s*random\b/],
  ['crypto', /\bcrypto\b/],
  ['a timer', /\b(setTimeout|setInterval|setImmediate|requestAnimationFrame|requestIdleCallback|queueMicrotask)\b/],
];

function importsOf(text) {
  const specs = [];
  for (const m of stripComments(text).matchAll(IMPORT_RE)) specs.push(m[1] ?? m[2]);
  return specs;
}

/** Top folder under src (main, preload, renderer, shared) and, for shared, the sub-folder. */
function area(abs, root) {
  const rel = path.relative(root, abs).split(path.sep);
  return { top: rel[0], sub: rel[0] === 'shared' ? rel[1] : undefined, rel: rel.join('/') };
}

export function check(srcDir = SRC) {
  const problems = [];
  const files = walk(srcDir);
  const graph = new Map();
  for (const file of files) {
    const from = area(file, srcDir);
    if (!TOP_FOLDERS.has(from.top)) {
      problems.push(`${from.rel}: unknown top folder '${from.top}' under src/ (ARCHITECTURE §15)`);
      continue;
    }
    const text = readFileSync(file, 'utf8');
    const code = stripComments(text);
    if (DYNAMIC_RE.test(code)) problems.push(`${from.rel}: import() or require() with a non-literal argument`);
    if (from.top === 'shared' && from.sub === 'evaluator') {
      const plain = codeOnly(text);
      for (const [name, re] of NONDETERMINISTIC) if (re.test(plain)) problems.push(`${from.rel}: ${name} is not allowed in the evaluator: its output must depend only on the document and the tick (ANIMATION_ENGINE §10)`);
    }
    if (SPAWN_API_RE.test(code) && !from.rel.startsWith(SUPERVISOR)) problems.push(`${from.rel}: process APIs only in the process supervisor (SR-52)`);
    for (const spec of importsOf(text)) {
      const bad = (why) => problems.push(`${from.rel}: imports '${spec}': ${why}`);
      const relative = spec.startsWith('.');
      const to = relative ? area(path.resolve(path.dirname(file), spec), srcDir) : null;

      if (CHILD_PROCESS.test(spec) && !from.rel.startsWith(SUPERVISOR)) bad('child_process only in the process supervisor (SR-52)');

      if (from.top === 'shared') {
        if (to && to.top !== 'shared') bad('shared must not import main, preload or renderer');
        if (!relative && spec !== 'zod' && !(spec === 'immer' && from.sub === 'commands')) bad('shared may import only zod (and immer in commands/)');
        if (to && to.top === 'shared' && from.sub && to.sub && from.sub !== to.sub) {
          const a = SHARED_LAYERS[from.sub];
          const b = SHARED_LAYERS[to.sub];
          if (a === undefined || b === undefined) bad(`unknown shared folder layer (${from.sub} -> ${to.sub})`);
          else if (b >= a) bad(`shared/${from.sub} (layer ${a}) may import only lower layers, not shared/${to.sub} (layer ${b})`);
          graph.set(from.sub, (graph.get(from.sub) ?? new Set()).add(to.sub));
        }
      } else if (from.top === 'renderer') {
        if (to && (to.top === 'main' || to.top === 'preload')) bad('renderer must not import main or preload (use window.msApi)');
        if (!relative && (spec === 'electron' || isNodeBuiltin(spec))) bad('renderer must not import Electron or Node APIs');
      } else if (from.top === 'preload') {
        if (relative && !(to.top === 'shared' && to.sub === 'schema')) bad('preload may import only shared/schema');
        if (!relative && spec !== 'electron') bad('preload may import only electron');
      } else if (from.top === 'main') {
        if (to && (to.top === 'renderer' || to.top === 'preload')) bad('main must not import renderer or preload');
      }
    }
  }
  // No cycles between shared folders (the layer rule already forbids them; this is a second guard).
  const seen = new Set();
  const stack = new Set();
  const visit = (n) => {
    if (stack.has(n)) return problems.push(`cycle between shared folders at ${n}`);
    if (seen.has(n)) return;
    seen.add(n);
    stack.add(n);
    for (const m of graph.get(n) ?? []) visit(m);
    stack.delete(n);
  };
  for (const n of graph.keys()) visit(n);
  return { files: files.length, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { files, problems } = check();
  for (const p of problems) console.error(`import-rule: ${p}`);
  console.log(`import-rule: ${files} files checked, ${problems.length} problems`);
  process.exit(problems.length ? 1 : 0);
}
