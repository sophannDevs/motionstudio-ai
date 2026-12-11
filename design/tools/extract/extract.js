#!/usr/bin/env node
/*
 * extract.js — derives machine-readable files from the prototype source (read-only).
 *   node tools/extract/extract.js
 * Writes:
 *   assets/mock-data/<Screen>.json   every top-level data constant of each artboard (functions skipped)
 *   assets/mock-data/index.json      constant names, types and sizes per artboard
 *   assets/icons/*.svg + icons.json  every inline icon path (IC / I maps), 24×24, stroke 1.8
 *   assets/tokens/design-tokens.json + tokens.css   from DesignSystem.dc.html (COLORS, LIGHT, SIZES, TRACKS)
 *   audit/findings.json + findings.csv              audit/findings.md + fix-status.txt (v2) + handoff-reverification.txt (final)
 * Re-running overwrites these outputs; it never touches prototype/.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'prototype', 'project');
const out = (...p) => { const f = path.join(ROOT, ...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };

// A permissive stand-in for browser globals so module-level code can run.
function stub(name) {
  const fn = function () { return stub(name + '()'); };
  return new Proxy(fn, {
    get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === 'then' ? undefined : stub(name + '.' + String(k)),
    apply: () => stub(name + '()'), construct: () => stub('new ' + name),
  });
}
function context() {
  const store = {};
  const ctx = {
    console, Math, Date, JSON, Intl, Array, Object, String, Number, Boolean, RegExp, Map, Set, WeakMap, Symbol, Promise, Error, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {}, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    performance: { now: () => 0 }, navigator: { platform: 'Win32', userAgent: 'extract', language: 'en' },
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    document: stub('document'), location: { hash: '', search: '', href: '' }, FileReader: stub('FileReader'), Blob: stub('Blob'), URL: stub('URL'), Image: stub('Image'),
    DCLogic: class { constructor(p) { this.props = p || {}; this.state = {}; } setState() {} forceUpdate() {} },
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

const files = fs.readdirSync(SRC).filter(f => f.endsWith('.dc.html')).sort();
const index = {};
const icons = {};
for (const file of files) {
  const screen = file.replace('.dc.html', '');
  const html = fs.readFileSync(path.join(SRC, file), 'utf8');
  const m = html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) continue;
  const js = m[1];
  const head = js.split(/class Component\b/)[0];
  const names = [...new Set([...head.matchAll(/^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm)].map(x => x[1]))];
  let vals = {};
  try {
    vals = new vm.Script(js + '\n;({' + names.join(',') + '})', { filename: file }).runInContext(context(), { timeout: 5000 });
  } catch (e) {
    // fall back to one constant at a time
    // (names that are "not defined" at top level were local variables inside functions: dropped)
    for (const n of names.slice()) { try { vals[n] = new vm.Script(js + '\n;' + n, { filename: file }).runInContext(context(), { timeout: 5000 }); } catch (e2) { if (/is not defined/.test(e2.message)) names.splice(names.indexOf(n), 1); else vals[n] = '[not evaluable: ' + e2.message + ']'; } }
  }
  const data = {}; const meta = [];
  for (const n of names) {
    const v = vals[n];
    const type = typeof v === 'function' ? 'function' : Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
    if (type === 'function') {
      // ALL-CAPS zero-argument functions are data factories (e.g. Main's TASKS0 = () => [...]): store their result
      if (/^[A-Z][A-Z0-9_]*$/.test(n) && v.length === 0) {
        try { const r = JSON.parse(JSON.stringify(v(), (k, x) => typeof x === 'function' ? undefined : x)); data[n + '()'] = r; meta.push({ name: n + '()', type: 'factory', size: Array.isArray(r) ? r.length : undefined }); continue; } catch (e) { /* not a factory */ }
      }
      meta.push({ name: n, type }); continue;
    }
    let json; try { json = JSON.stringify(v, (k, x) => typeof x === 'function' ? undefined : x); } catch (e) { json = null; }
    if (json === undefined || json === null) { meta.push({ name: n, type, note: 'not serialisable' }); continue; }
    data[n] = JSON.parse(json);
    meta.push({ name: n, type, size: type === 'array' ? v.length : type === 'object' ? Object.keys(v).length : undefined });
    // icon maps: objects of SVG path strings
    if (type === 'object' && /^(IC|I)$/.test(n)) {
      for (const [k, d] of Object.entries(v)) {
        if (typeof d !== 'string' || !/^[Mm]/.test(d)) continue;
        if (!icons[k]) icons[k] = { d, usedIn: [screen], variants: {} };
        else if (icons[k].d === d) icons[k].usedIn.push(screen);
        else icons[k].variants[screen] = d;
      }
    }
  }
  index[screen] = { source: 'prototype/project/' + file, constants: meta };
  fs.writeFileSync(out('assets', 'mock-data', screen + '.json'), JSON.stringify(data, null, 2) + '\n');
}
fs.writeFileSync(out('assets', 'mock-data', 'index.json'), JSON.stringify(index, null, 2) + '\n');

// ---- icons ----
const svg = d => '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>\n';
const iconDir = out('assets', 'icons', 'x');
fs.rmSync(path.dirname(iconDir), { recursive: true, force: true });
fs.mkdirSync(path.dirname(iconDir), { recursive: true });
for (const [k, ic] of Object.entries(icons)) {
  fs.writeFileSync(path.join(path.dirname(iconDir), k + '.svg'), svg(ic.d));
  for (const [scr, d] of Object.entries(ic.variants)) fs.writeFileSync(path.join(path.dirname(iconDir), k + '--' + scr + '.svg'), svg(d));
}
fs.writeFileSync(path.join(path.dirname(iconDir), 'icons.json'), JSON.stringify({ note: 'Inline Lucide-style icons from the IC / I constants. 24×24 viewBox, fill none, stroke currentColor, stroke-width 1.8, round caps and joins (the .i class). Rendered at 14–16 px. "variants" = same name, different path in another screen.', count: Object.keys(icons).length, icons }, null, 2) + '\n');

// ---- tokens ----
const ds = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'mock-data', 'DesignSystem.json'), 'utf8'));
const tok = { source: 'prototype/project/DesignSystem.dc.html (COLORS, LIGHT, SIZES, TRACKS)', dark: {}, light: {}, controlSizes: {}, trackColors: {} };
(ds.COLORS || []).forEach(r => { tok.dark[r[0]] = { value: r[1], role: r[2], testedAgainst: r[3], use: r[4] }; });
(ds.LIGHT || []).forEach(r => { tok.light[r[0]] = { value: r[1], role: r[2], testedAgainst: r[3], use: r[4] }; });
(ds.SIZES || []).forEach(r => { tok.controlSizes[r[0]] = { spec: r[1], use: r[2] }; });
(ds.TRACKS || []).forEach(r => { tok.trackColors[r[0]] = r[1]; });
fs.writeFileSync(out('assets', 'tokens', 'design-tokens.json'), JSON.stringify(tok, null, 2) + '\n');
const cssName = k => '--ms-' + k.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
let css = '/* Generated by tools/extract/extract.js from DesignSystem.dc.html. Dark is the default theme. */\n:root {\n';
for (const [k, v] of Object.entries(tok.dark)) css += '  ' + cssName(k) + ': ' + v.value + ';  /* ' + v.role + ' */\n';
for (const [k, v] of Object.entries(tok.trackColors)) css += '  ' + cssName('track-' + k) + ': ' + v + ';\n';
css += '}\n[data-theme="light"] {\n';
for (const [k, v] of Object.entries(tok.light)) css += '  ' + cssName(k) + ': ' + v.value + ';  /* ' + v.role + ' */\n';
css += '}\n';
fs.writeFileSync(out('assets', 'tokens', 'tokens.css'), css);

// ---- audit ----
const SEV = { C: 'Critical', H: 'High', M: 'Medium', L: 'Low' };
const ST = { F: 'Fixed', P: 'Partly fixed', D: 'Deferred', O: 'Planned' };
const status = {};
fs.readFileSync(path.join(ROOT, 'audit', 'fix-status.txt'), 'utf8').split(/\r?\n/).forEach(l => {
  const p = l.split('|').map(s => s.trim());
  if (p.length >= 2 && /^[A-Z]\d+$/.test(p[0])) status[p[0]] = { code: p[1], note: p.slice(2).join(' | ') };
});
const v2 = Object.assign({}, status);   // status as published in v2
const rever = {};
const rvFile = path.join(ROOT, 'audit', 'handoff-reverification.txt');
if (fs.existsSync(rvFile)) fs.readFileSync(rvFile, 'utf8').split(/\r?\n/).forEach(l => {
  const p = l.split('|').map(s => s.trim());
  if (p.length >= 2 && /^[A-Z]\d+$/.test(p[0])) rever[p[0]] = { code: p[1], note: p.slice(2).join(' | ') };
});
const rows = [];
fs.readFileSync(path.join(ROOT, 'audit', 'findings.md'), 'utf8').split(/\r?\n/).forEach(l => {
  const p = l.split('|').map(s => s.trim());
  if (p.length >= 7 && /^[A-Z]\d+$/.test(p[0])) {
    const st = v2[p[0]] || { code: 'O', note: '' };
    const rv = rever[p[0]];
    rows.push({ id: p[0], severity: SEV[p[1]] || p[1], screen: p[2], area: p[3], category: p[4], finding: p[5], fix: p.slice(6).join(' | '),
      status: ST[(rv || st).code] || (rv || st).code, v2Status: ST[st.code] || st.code, statusNote: st.note, handoffNote: rv ? rv.note : '' });
  }
});
fs.writeFileSync(out('audit', 'findings.json'), JSON.stringify({ count: rows.length, findings: rows }, null, 2) + '\n');
const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
fs.writeFileSync(out('audit', 'findings.csv'), '﻿' + ['id,severity,screen,area,category,finding,fix,status,v2_status,status_note,handoff_note'].concat(rows.map(r => [r.id, r.severity, r.screen, r.area, r.category, r.finding, r.fix, r.status, r.v2Status, r.statusNote, r.handoffNote].map(q).join(','))).join('\r\n') + '\r\n');

const count = (k) => rows.reduce((a, r) => (a[r[k]] = (a[r[k]] || 0) + 1, a), {});
console.log('mock-data:', Object.keys(index).length, 'artboards');
console.log('icons:', Object.keys(icons).length, '(variants: ' + Object.values(icons).reduce((a, i) => a + Object.keys(i.variants).length, 0) + ')');
console.log('tokens: dark', Object.keys(tok.dark).length, 'light', Object.keys(tok.light).length, 'tracks', Object.keys(tok.trackColors).length);
console.log('audit:', rows.length, JSON.stringify(count('severity')), JSON.stringify(count('status')));
