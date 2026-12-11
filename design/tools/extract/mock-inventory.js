#!/usr/bin/env node
// Writes assets/mock-data/INVENTORY.md: every data constant per artboard with its shape and a sample.
// Run after extract.js:  node tools/extract/mock-inventory.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const DIR = path.join(ROOT, 'assets', 'mock-data');
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
function shape(v) {
  if (Array.isArray(v)) {
    if (!v.length) return 'empty array';
    const f = v[0];
    if (Array.isArray(f)) return v.length + ' × tuple[' + f.length + ']';
    if (f && typeof f === 'object') {
      const keys = [...new Set(v.flatMap(x => (x && typeof x === 'object' ? Object.keys(x) : [])))];
      return v.length + ' × {' + keys.join(', ') + '}';
    }
    return v.length + ' × ' + typeof f;
  }
  if (v && typeof v === 'object') {
    const vals = Object.values(v);
    const allStr = vals.every(x => typeof x === 'string');
    return Object.keys(v).length + ' keys' + (allStr ? ' → string' : '') + ': ' + cut(Object.keys(v).join(', '), 160);
  }
  return typeof v;
}
let md = '# Mock data inventory (generated)\n\n';
md += 'Every top-level data constant in each artboard, as extracted by `tools/extract/extract.js` into `assets/mock-data/<Artboard>.json`. ';
md += 'Names ending in `()` are zero-argument factory functions whose return value was captured. Helper functions are omitted. ';
md += 'Regenerate: `node tools/extract/extract.js && node tools/extract/mock-inventory.js`.\n\n';
for (const [screen, info] of Object.entries(index)) {
  const data = JSON.parse(fs.readFileSync(path.join(DIR, screen + '.json'), 'utf8'));
  const names = Object.keys(data);
  if (!names.length) continue;
  md += '## ' + screen + '\n\nSource: `' + info.source + '` · JSON: `assets/mock-data/' + screen + '.json`\n\n| Constant | Shape | Sample (first item) |\n|---|---|---|\n';
  for (const n of names) {
    const v = data[n];
    const sample = Array.isArray(v) ? (v.length ? JSON.stringify(v[0]) : '') : (v && typeof v === 'object' ? '' : JSON.stringify(v));
    md += '| `' + n + '` | ' + esc(shape(v)) + ' | ' + esc(cut(sample || '', 140)) + ' |\n';
  }
  md += '\n';
}
fs.writeFileSync(path.join(DIR, 'INVENTORY.md'), md);
console.log('wrote assets/mock-data/INVENTORY.md', md.length, 'chars');
