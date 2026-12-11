#!/usr/bin/env node
/*
 * capture.js — captures screenshots of the prototype running under the local preview runtime
 * (tools/preview/dc-lite.js) in headless Chrome or Edge, via the DevTools protocol. No npm packages.
 *
 *   node tools/preview/capture.js                 # every shot in shots.js, both sizes
 *   node tools/preview/capture.js --only Main     # shots whose name or board contains "Main"
 *   node tools/preview/capture.js --discover 'Home;Home@New Project'  # list visible tabs/buttons (after clicking labels)
 *   CHROME="C:/path/to/chrome.exe" node tools/preview/capture.js
 *
 * Output: screenshots/<W>x<H>/<name>.png and screenshots/manifest.json (per shot: board, steps,
 * runtime errors, missing click targets). Requires Node 22+ (global WebSocket) and Chrome or Edge.
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http');
const { spawn } = require('child_process');
const { start, ROOT } = require('./serve.js');
const SHOTS = require('./shots.js');

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? (args[i + 1] || '') : null; };
const ONLY = opt('--only');
const DISCOVER = opt('--discover');
const SIZES = (opt('--sizes') || '1440x900,1280x720').split(',').map(s => s.split('x').map(Number));
const OUT = path.join(ROOT, 'screenshots');

function findBrowser() {
  const c = [process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
  for (const p of c) if (fs.existsSync(p)) return p;
  throw new Error('Chrome/Edge not found. Set CHROME=<path to chrome executable>.');
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function getJSON(url) {
  return new Promise((resolve, reject) => http.get(url, (res) => { let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); }).on('error', reject));
}

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url); this.id = 0; this.wait = new Map(); this.listeners = [];
    this.ready = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(typeof m.data === 'string' ? m.data : m.data.toString());
      if (msg.id && this.wait.has(msg.id)) { const w = this.wait.get(msg.id); this.wait.delete(msg.id); msg.error ? w.rej(new Error(msg.error.message)) : w.res(msg.result); }
      else if (msg.method) this.listeners.forEach(l => l(msg));
    };
  }
  send(method, params) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params: params || {} })); return new Promise((res, rej) => this.wait.set(id, { res, rej })); }
  on(fn) { this.listeners.push(fn); }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  }
}

// Runs inside the page. Finds a visible element by its text, aria-label or title and clicks it.
const PAGE_HELPERS = `
window.__vis = el => { if (!el || !el.getClientRects().length) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none'; };
window.__label = el => ((el.getAttribute('aria-label') || '') + '|' + (el.getAttribute('title') || '') + '|' + (el.textContent || '')).replace(/\\s+/g, ' ').trim();
window.__find = (text, scope) => {
  const root = scope ? document.querySelector(scope) : document;
  if (!root) return null;
  const want = text.toLowerCase();
  const inter = [...root.querySelectorAll('button,a,[role=tab],[role=button],[role=menuitem],[role=option],[role=switch],[role=radio],[role=checkbox],summary,label,input,select,[tabindex]')].filter(__vis);
  const txt = el => (el.textContent || '').replace(/\\s+/g, ' ').trim().toLowerCase();
  const al = el => (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim().toLowerCase();
  return inter.find(el => txt(el) === want || al(el) === want)
      || inter.find(el => al(el).startsWith(want))
      || inter.find(el => txt(el).startsWith(want))
      || inter.find(el => txt(el).includes(want) || al(el).includes(want)) || null;
};
window.__click = (text, scope, nth) => {
  let el;
  if (nth != null) { const all = [...(scope ? document.querySelector(scope) : document).querySelectorAll('button,a,[role=tab],[role=button],[tabindex]')].filter(__vis).filter(e => __label(e).toLowerCase().includes(text.toLowerCase())); el = all[nth]; }
  else el = __find(text, scope);
  if (!el) return false;
  el.scrollIntoView({ block: 'nearest' });
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window, button: 0 })));
  el.click();
  return true;
};
window.__key = (key, mods) => {
  mods = mods || {};
  const a = document.activeElement;
  const t = a && a !== document.body ? a : (document.querySelector('#dc-root [tabindex]') || document.querySelector('#dc-root > *'));
  t.dispatchEvent(new KeyboardEvent('keydown', { key, code: mods.code || '', ctrlKey: !!mods.ctrl, shiftKey: !!mods.shift, altKey: !!mods.alt, metaKey: !!mods.meta, bubbles: true, cancelable: true }));
  return true;
};
`;

function writeIndex(manifest) {
  const rows = Object.entries(manifest.shots).sort((x, y) => x[0].localeCompare(y[0]));
  const base = rows.filter(([k]) => /\/\d\d-/.test(k));
  const states = rows.filter(([k]) => !/\/\d\d-/.test(k));
  const bad = rows.filter(([, v]) => v.errors.length || v.missingClickTargets.length || !v.mounted);
  let md = '# Screenshots\n\n';
  md += '> **What these are:** local-runtime renders. Each image is the actual prototype source (`prototype/project/*.dc.html`, unchanged) executed in headless Chrome by `tools/preview/dc-lite.js`, an unofficial minimal re-implementation of the Claude Design canvas runtime, and captured with `tools/preview/capture.js`.\n>\n';
  md += '> **What they are not:** they are not captured from the Claude Design canvas (its runtime, `support.js`, is not part of this package and the published canvas needs a signed-in claude.ai session), and they are not static design mockups. Small differences from the canvas are possible (focus handling, timing). The project chip, Simulated pills and demo data are part of the prototype itself.\n\n';
  md += 'Generated ' + manifest.generated + ' · ' + rows.length + ' images · runtime errors or missing click targets: ' + (bad.length ? bad.map(b => b[0]).join(', ') : 'none') + '.\n\n';
  md += 'Regenerate: `node tools/preview/capture.js` (all) or `node tools/preview/capture.js --only Main`. Shot definitions: `tools/preview/shots.js`. Per-image details (steps clicked, errors): `manifest.json`.\n\n';
  md += '## All 16 artboards · default state · 1440×900 and 1280×720\n\n| Artboard | State | 1440×900 | 1280×720 |\n|---|---|---|---|\n';
  const byName = {};
  base.forEach(([k, v]) => { const n = k.split('/').pop(); (byName[n] = byName[n] || { v, f: {} }).f[v.viewport] = k.replace(/^screenshots\//, ''); });
  Object.entries(byName).sort((x, y) => x[0].localeCompare(y[0])).forEach(([n, o]) => {
    const f = Object.entries(o.f);
    const a = f.find(([vp]) => vp.startsWith('1440')), b = f.find(([vp]) => vp.startsWith('1280'));
    md += '| `' + o.v.board + '` | ' + o.v.state + ' | ' + (a ? '[' + a[0] + '](' + a[1] + ')' : '—') + ' | ' + (b ? '[' + b[0] + '](' + b[1] + ')' : '—') + ' |\n';
  });
  md += '\n## Important states\n\n| Image | Artboard | State | How it was reached |\n|---|---|---|---|\n';
  states.forEach(([k, v]) => {
    const how = (v.steps || []).map(st => st.click ? 'click “' + st.click + '”' : st.key ? 'press ' + (st.ctrl ? 'Ctrl+' : '') + (st.shift ? 'Shift+' : '') + st.key.toUpperCase() : st.type ? 'type' : 'script').join(' → ') || 'initial state';
    md += '| [' + k.replace(/^screenshots\//, '') + '](' + k.replace(/^screenshots\//, '') + ') | `' + v.board + '` | ' + v.state + ' | ' + how + ' |\n';
  });
  fs.writeFileSync(path.join(OUT, 'README.md'), md);
}

async function main() {
  const server = await start(0);
  const port = server.address().port;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-capture-'));
  const dbg = 9300 + Math.floor(Math.random() * 500);
  const browser = spawn(findBrowser(), ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--force-color-profile=srgb', '--font-render-hinting=none',
    '--remote-debugging-port=' + dbg, '--user-data-dir=' + prof, 'about:blank'], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); try { page = (await getJSON('http://127.0.0.1:' + dbg + '/json/list')).find(t => t.type === 'page'); } catch (e) { /* not up yet */ } }
  if (!page) throw new Error('Browser did not start');
  const cdp = new CDP(page.webSocketDebuggerUrl); await cdp.ready;
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Log.enable');
  let errors = [];
  cdp.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text).split('\n')[0]);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description || '').join(' ').split('\n')[0]);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url || '')) errors.push('LOG ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE_HELPERS });
  const base = 'http://127.0.0.1:' + port + '/tools/preview/viewer.html';

  async function open(shot, w, h) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: shot.height || h, deviceScaleFactor: 1, mobile: false });
    const q = new URLSearchParams({ board: shot.board, shot: '1' });
    if (shot.state) q.set('state', JSON.stringify(shot.state));
    if (shot.props) q.set('props', JSON.stringify(shot.props));
    if (shot.act) q.set('act', shot.act.join(','));
    errors = [];
    await cdp.send('Page.navigate', { url: base + '?' + q });
    let ok = false;
    for (let i = 0; i < 80; i++) { await sleep(100); try { if (await cdp.eval("document.body && document.body.getAttribute('data-dc-ready')==='1' || document.getElementById('dc-err').style.display==='block'")) { ok = true; break; } } catch (e) { /* navigating */ } }
    try { await cdp.eval('document.fonts.ready.then(()=>1)'); } catch (e) { /* ignore */ }
    await sleep(350);
    return ok;
  }

  if (DISCOVER) {
    // Board or Board@Label>Label (clicks those labels first). Separate several with ';'.
    for (const spec of DISCOVER.split(';')) {
      const [b, path] = spec.split('@');
      await open({ board: b }, 1440, 900);
      for (const lab of (path ? path.split('>') : [])) {
        const hit = await cdp.eval('__click(' + JSON.stringify(lab) + ')');
        if (!hit) console.log('  (no click target: ' + lab + ')');
        await sleep(500);
      }
      const info = await cdp.eval(`(() => { const L = s => [...document.querySelectorAll(s)].filter(__vis).map(e => (e.getAttribute('aria-label') || e.textContent || '').replace(/\\s+/g,' ').trim().slice(0, 40)).filter(Boolean);
        return { tabs: L('[role=tab]'), buttons: [...new Set(L('button,a,[role=button]'))].slice(0, 140) }; })()`);
      console.log('== ' + spec + (errors.length ? '  ERRORS: ' + errors.join(' | ') : ''));
      console.log('tabs: ' + info.tabs.join(' · '));
      console.log('buttons: ' + info.buttons.join(' · '));
    }
  } else {
    const list = SHOTS.filter(s => !ONLY || ONLY.split(',').some(o => s.name.includes(o) || s.board === o));
    const manifestPath = path.join(OUT, 'manifest.json');
    let manifest = { shots: {} };
    try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) { /* first run */ }
    manifest.kind = 'Local-runtime renders: the actual prototype source executed in headless Chrome by tools/preview/dc-lite.js (an unofficial approximation of the Claude Design canvas runtime). Not captured from the Claude Design canvas, and not static mockups.';
    manifest.generated = new Date().toISOString();
    for (const shot of list) {
      for (const [w, h] of (shot.sizes || SIZES)) {
        const ok = await open(shot, w, h);
        const missing = [];
        for (const st of shot.steps || []) {
          try {
            if (st.click) { const done = await cdp.eval('__click(' + JSON.stringify(st.click) + ',' + JSON.stringify(st.in || null) + ',' + JSON.stringify(st.nth == null ? null : st.nth) + ')'); if (!done) missing.push(st.click); }
            if (st.key) await cdp.eval('__key(' + JSON.stringify(st.key) + ',' + JSON.stringify(st) + ')');
            if (st.eval) await cdp.eval(st.eval);
            if (st.type) await cdp.eval(`(() => { const el = document.querySelector(${JSON.stringify(st.into)}); if (!el) return false; el.focus(); const set = Object.getOwnPropertyDescriptor(el.__proto__, 'value').set; set.call(el, ${JSON.stringify(st.type)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
          } catch (e) { errors.push('step ' + JSON.stringify(st) + ': ' + e.message); }
          await sleep(st.wait || 450);
        }
        await sleep(shot.settle || 300);
        const dir = path.join(OUT, (shot.height ? w + 'x' + shot.height : w + 'x' + h));
        fs.mkdirSync(dir, { recursive: true });
        const png = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const file = path.join(dir, shot.name + '.png');
        fs.writeFileSync(file, Buffer.from(png.data, 'base64'));
        const rel = path.relative(ROOT, file).split(path.sep).join('/');
        manifest.shots[rel] = { board: shot.board, source: 'prototype/project/' + shot.board + '.dc.html', state: shot.desc, steps: shot.steps || [], viewport: w + 'x' + (shot.height || h), mounted: ok, errors: [...new Set(errors)], missingClickTargets: missing };
        console.log((errors.length || missing.length || !ok ? 'WARN ' : 'ok   ') + rel + (errors.length ? '  errors: ' + [...new Set(errors)].join(' | ').slice(0, 300) : '') + (missing.length ? '  missing: ' + missing.join(', ') : ''));
      }
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    writeIndex(manifest);
  }
  cdp.ws.close(); browser.kill(); server.close();
  setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) { /* browser may still hold files */ } process.exit(0); }, 800);
}
main().catch(e => { console.error(e); process.exit(1); });
