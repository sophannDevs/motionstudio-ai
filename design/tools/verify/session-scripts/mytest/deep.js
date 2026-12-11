// Headless check for .dc.html boards: runs each Component's renderVals, resolves every template hole,
// then fires every event handler (depth 1, plus depth 2 for handlers that appear after a state change)
// and re-renders, collecting exceptions and unresolved bindings.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = process.argv[2];
const only = process.argv[3];
const files = fs.readdirSync(dir).filter(f => f.endsWith('.dc.html') && (!only || only.split(',').includes(f)));

function makeEl() {
  const el = { value: '1', files: [], checked: true, dataset: {}, style: {}, scrollTop: 0, scrollLeft: 0, offsetWidth: 800, offsetHeight: 400,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400, x: 0, y: 0 }),
    focus() {}, blur() {}, click() {}, select() {}, scrollIntoView() {}, setPointerCapture() {}, releasePointerCapture() {},
    querySelectorAll: () => [], querySelector: () => null, closest: () => null, contains: () => false,
    nextElementSibling: null, previousElementSibling: null, parentElement: null, appendChild() {}, remove() {},
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute: () => null, play() { return Promise.resolve(); }, pause() {} };
  return el;
}
function makeEvent(extra) {
  const el = makeEl();
  return Object.assign({ preventDefault() {}, stopPropagation() {}, target: el, currentTarget: el, clientX: 120, clientY: 80, pageX: 120, pageY: 80,
    deltaY: 10, key: 'a', code: 'KeyA', button: 0, buttons: 1, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false,
    dataTransfer: { setData() {}, getData: () => '', files: [], effectAllowed: '', dropEffect: '', types: [] }, nativeEvent: {} }, extra || {});
}

function makeContext(timers) {
  let tid = 1;
  const doc = { createElement: () => makeEl(), activeElement: null, addEventListener() {}, removeEventListener() {}, body: makeEl(),
    documentElement: makeEl(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
  const win = { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    innerWidth: 1440, innerHeight: 900, getSelection: () => ({ removeAllRanges() {} }), devicePixelRatio: 1, location: { href: '' } };
  const ctx = {
    console, Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, Map, Set, Symbol, Promise, parseInt, parseFloat, isNaN, isFinite, Infinity, NaN,
    window: win, document: doc, navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: 'node' },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: class { constructor(p) { this.p = p; } },
    FileReader: class { readAsText() { this.result = ''; this.onload && this.onload(); } readAsDataURL() { this.result = 'data:,'; this.onload && this.onload(); } },
    Image: class { set src(v) { this.onload && this.onload(); } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, performance: { now: () => Date.now() },
    alert() {}, confirm: () => true, structuredClone: v => JSON.parse(JSON.stringify(v)),
    setTimeout: (fn, ms) => { const id = tid++; timers.t.push({ id, fn }); return id; }, clearTimeout: id => { timers.t = timers.t.filter(x => x.id !== id); },
    setInterval: (fn, ms) => { const id = tid++; timers.i.push({ id, fn }); return id; }, clearInterval: id => { timers.i = timers.i.filter(x => x.id !== id); },
    requestAnimationFrame: fn => { const id = tid++; timers.t.push({ id, fn }); return id; }, cancelAnimationFrame: id => { timers.t = timers.t.filter(x => x.id !== id); },
  };
  ctx.globalThis = ctx;
  return vm.createContext(ctx);
}

function parseTemplate(html) {
  let tpl = html.slice(html.indexOf('<x-dc>') + 6, html.lastIndexOf('</x-dc>'));
  tpl = tpl.replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  const toks = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(tpl))) {
    if (m[5] !== undefined) { if (m[5].includes('{{')) toks.push({ type: 'text', text: m[5] }); continue; }
    const attrs = []; const ar = /([^\s=>]+)(?:\s*=\s*"([^"]*)")?/g; let a;
    while ((a = ar.exec(m[3] || ''))) attrs.push([a[1], a[2] === undefined ? '' : a[2]]);
    toks.push({ type: m[1] ? 'close' : 'open', tag: m[2].toLowerCase(), attrs });
  }
  return toks;
}

const HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
function resolve(p, scopes, root) {
  const parts = p.split('.');
  let cur; let found = false;
  for (let i = scopes.length - 1; i >= 0; i--) if (Object.prototype.hasOwnProperty.call(scopes[i], parts[0])) { cur = scopes[i][parts[0]]; found = true; break; }
  if (!found) { if (root && parts[0] in root) cur = root[parts[0]]; else return { missing: parts[0] }; }
  for (let k = 1; k < parts.length; k++) {
    if (cur === null || cur === undefined) return { value: undefined, nullAt: parts.slice(0, k).join('.') };
    if (!(parts[k] in Object(cur))) return { missing: parts.slice(0, k + 1).join('.'), value: undefined };
    cur = cur[parts[k]];
  }
  return { value: cur };
}

function walk(toks, root, issues, handlers, refs, label) {
  const scopes = []; const stack = []; let skipDepth = 0;
  const desc = (t) => { const al = t.attrs.find(a => a[0] === 'aria-label' || a[0] === 'title'); return '<' + t.tag + (al ? ' "' + al[1].slice(0, 40) + '"' : '') + '>'; };
  for (const t of toks) {
    const isCtl = t.tag === 'sc-for' || t.tag === 'sc-if';
    if (t.type === 'close') {
      if (isCtl) { const top = stack.pop(); if (top === 'skip') skipDepth--; else if (top === 'scope') scopes.pop(); }
      continue;
    }
    if (skipDepth) { if (t.type === 'open' && isCtl) stack.push('noop'); continue; }
    if (t.type === 'text') {
      let h; HOLE.lastIndex = 0;
      while ((h = HOLE.exec(t.text))) { const r = resolve(h[1], scopes, root); if (r.missing) issues.add(label + ' text {{' + h[1] + '}} missing ' + r.missing); }
      continue;
    }
    for (const [name, val] of t.attrs) {
      if (name === 'hint-placeholder-val' || !val.includes('{{')) continue;
      HOLE.lastIndex = 0; let h;
      while ((h = HOLE.exec(val))) {
        const p = h[1]; if (p === 'true' || p === 'false') continue;
        const r = resolve(p, scopes, root);
        if (r.missing) { issues.add(label + ' ' + desc(t) + ' ' + name + '={{' + p + '}} missing ' + r.missing); continue; }
        if (/^on[A-Z]/.test(name)) {
          if (typeof r.value === 'function') handlers.push({ fn: r.value, sig: name + ':' + p + ':' + scopes.map(s => s.__i).join('/'), name, where: desc(t) + ' ' + name + '={{' + p + '}}' });
          else if (r.value !== null && r.value !== undefined) issues.add(label + ' ' + desc(t) + ' ' + name + '={{' + p + '}} not a function');
        } else if (name === 'ref' && typeof r.value === 'function') refs.push(r.value);
        else if (!/^(value|aria-|title|alt|placeholder|class)/.test(name) && t.tag !== 'sc-if' && r.value === undefined && !r.nullAt) issues.add(label + ' ' + desc(t) + ' ' + name + '={{' + p + '}} undefined');
      }
    }
    if (t.tag === 'sc-if' && t.type === 'open') {
      const vA = t.attrs.find(a => a[0] === 'value'); const vp = vA && vA[1].replace(/^\{\{\s*|\s*\}\}$/g, '');
      const r = vp ? resolve(vp, scopes, root) : { value: false };
      if (!r.value || (Array.isArray(r.value) && false)) { stack.push('skip'); skipDepth++; } else stack.push('noop');
      continue;
    }
    if (t.tag === 'sc-for' && t.type === 'open') {
      const listA = t.attrs.find(a => a[0] === 'list'); const asA = t.attrs.find(a => a[0] === 'as');
      const lp = listA && listA[1].replace(/^\{\{\s*|\s*\}\}$/g, '');
      const r = lp ? resolve(lp, scopes, root) : { missing: '?' };
      const list = r.value;
      if (r.missing || !Array.isArray(list)) { if (!r.missing) issues.add(label + ' sc-for list {{' + lp + '}} is ' + (list === null ? 'null' : typeof list)); stack.push('skip'); skipDepth++; continue; }
      if (!list.length) { stack.push('skip'); skipDepth++; continue; }
      const alias = asA ? asA[1] : 'item';
      const body = sliceBody(toks, t);
      for (let i = 1; i < Math.min(list.length, 3); i++) walk(body, root, issues, handlers, refs, label, scopes.concat([{ [alias]: list[i], __i: i }]));
      scopes.push({ [alias]: list[0], __i: 0 }); stack.push('scope');
    }
  }
}
// helper: get tokens between this sc-for open and its matching close
function sliceBody(toks, openTok) {
  const start = toks.indexOf(openTok) + 1; let depth = 1; let i = start;
  for (; i < toks.length; i++) { const t = toks[i]; if (t.tag === 'sc-for') { if (t.type === 'open') depth++; else if (t.type === 'close') { depth--; if (!depth) break; } } }
  return toks.slice(start, i);
}
// walk variant accepting initial scopes
const _walk = walk;
walk = function (toks, root, issues, handlers, refs, label, initScopes) {
  if (!initScopes) return _walk(toks, root, issues, handlers, refs, label);
  // wrap: push initial scopes by temporarily binding resolve through root merge
  const merged = Object.create(root || null);
  for (const s of initScopes) for (const k of Object.keys(s)) if (k !== '__i') merged[k] = s[k];
  return _walk(toks, merged, issues, handlers, refs, label);
};

function runBoard(file) {
  const html = fs.readFileSync(path.join(dir, file), 'utf8');
  const sm = html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
  const toks = parseTemplate(html);
  const out = { file, errors: new Set(), issues: new Set(), handlers: 0, runs: 0 };
  if (!sm) { out.errors.add('no logic script'); return out; }
  const src = 'class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p,cb){if(typeof p==="function")p=p(this.state,this.props);this.state=Object.assign({},this.state,p||{});cb&&cb();}forceUpdate(){}}\n' + sm[1] + '\n;Component';
  let script;
  try { script = new vm.Script(src, { filename: file }); } catch (e) { out.errors.add('SYNTAX: ' + e.message); return out; }
  function fresh() {
    const timers = { t: [], i: [] }; const ctx = makeContext(timers);
    const C = script.runInContext(ctx);
    const inst = new C({ $preview: { width: 1440, height: 900 } }); if (global.__PATCH) { const pt = typeof global.__PATCH === "function" ? global.__PATCH(inst) : global.__PATCH; Object.assign(inst.state, pt); }
    inst.componentDidMount && inst.componentDidMount();
    return { inst, timers };
  }
  function flush(env, label) {
    for (let n = 0; n < 40 && env.timers.t.length; n++) { const t = env.timers.t.shift(); try { t.fn(); } catch (e) { out.errors.add(label + ' [timer] ' + e.message); } }
    for (let k = 0; k < 4; k++) for (const iv of env.timers.i.slice()) { try { iv.fn(); } catch (e) { out.errors.add(label + ' [interval] ' + e.message); } }
    for (let n = 0; n < 40 && env.timers.t.length; n++) { const t = env.timers.t.shift(); try { t.fn(); } catch (e) { out.errors.add(label + ' [timer] ' + e.message); } }
  }
  function render(env, label) {
    let vals; try { vals = env.inst.renderVals(); } catch (e) { out.errors.add(label + ' [renderVals] ' + e.message + ' @' + (e.stack.split('\n')[1] || '').trim()); return null; }
    const handlers = [], refs = [];
    walk(toks, vals, out.issues, handlers, refs, label);
    refs.forEach(r => { try { r(makeEl()); } catch (e) { out.errors.add(label + ' [ref] ' + e.message); } });
    return handlers;
  }
  let env; try { env = fresh(); } catch (e) { out.errors.add('[constructor/mount] ' + e.message); return out; }
  const base = render(env, 'initial'); if (!base) return out;
  out.handlers = base.length;
  const baseSigs = new Set(base.map(h => h.sig));
  const keyEvents = [{}, { key: 'Escape' }, { key: 'Enter' }, { key: 'ArrowDown' }, { key: 'Delete' }];
  const fire = (env, h, label) => {
    const evs = h.name === 'onKeyDown' ? keyEvents : [{}];
    for (const ex of evs) { try { h.fn(makeEvent(ex)); } catch (e) { out.errors.add(label + ' ' + h.where + ' threw: ' + e.message + ' @' + (e.stack.split('\n')[1] || '').trim()); } }
    flush(env, label);
  };
  let budget = 2500;
  for (let i = 0; i < base.length && budget > 0; i++) {
    const e1 = fresh(); const h1 = render(e1, 'pre'); if (!h1 || !h1[i]) continue;
    fire(e1, h1[i], 'after ' + h1[i].where);
    out.runs++; budget--;
    const h2 = render(e1, 'after ' + h1[i].where); if (!h2) continue;
    const novel = h2.filter(h => !baseSigs.has(h.sig));
    for (let j = 0; j < novel.length && budget > 0; j++) {
      const e2 = fresh(); const a = render(e2, 'pre'); if (!a || !a[i]) continue; fire(e2, a[i], 'x');
      const b = render(e2, 'after ' + h1[i].where); if (!b) continue;
      const target = b.find(h => h.sig === novel[j].sig); if (!target) continue;
      fire(e2, target, 'after ' + h1[i].where + ' → ' + target.where);
      render(e2, 'after ' + h1[i].where + ' → ' + target.where); out.runs++; budget--;
    }
  }
  return out;
}

const patches = JSON.parse(process.env.PATCHES || "[null]"); for (const pa of patches) { global.__PATCH = pa; console.log("\n##### patch " + JSON.stringify(pa));
for (const f of files) {
  const r = runBoard(f);
  console.log('\n=== ' + f + ' · handlers ' + r.handlers + ' · runs ' + r.runs + ' · errors ' + r.errors.size + ' · binding issues ' + r.issues.size);
  [...r.errors].slice(0, 40).forEach(e => console.log('  ERR ' + e.slice(0, 260)));
  [...r.issues].slice(0, 40).forEach(e => console.log('  BIND ' + e.slice(0, 260)));
}
}
