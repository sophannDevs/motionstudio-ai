// Static renderer for .dc.html boards (preview only). Usage: node render.js <dir> <File.dc.html> <out.html> [patchJSON] [actionsJS]
const fs = require('fs'), path = require('path'), vm = require('vm');
const [dir, file, out, patchJson, actions] = process.argv.slice(2);

function makeEl() { return { value: '', files: [], focus() {}, click() {}, select() {}, querySelectorAll: () => [], querySelector: () => null, contains: () => false, getBoundingClientRect: () => ({ left: 300, top: 300, width: 200, height: 200, bottom: 500 }) }; }
function load(f, props, patch, acts) {
  const html = fs.readFileSync(path.join(dir, f), 'utf8');
  const sm = html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
  const src = 'class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p,cb){if(typeof p==="function")p=p(this.state,this.props);const ps=this.state;this.state=Object.assign({},this.state,p||{});this.componentDidUpdate&&this.componentDidUpdate(this.props,ps);cb&&cb();}forceUpdate(){}}\n' + sm[1] + '\n;Component';
  const ctx = vm.createContext({ console, Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN,
    window: { innerWidth: 1280, innerHeight: 720, matchMedia: () => ({ matches: false }) }, document: { activeElement: null, body: {} },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {} });
  const C = new vm.Script(src).runInContext(ctx);
  const inst = new C(props);
  if (patch) Object.assign(inst.state, patch);
  if (acts) new vm.Script('(function(inst){' + acts + '})').runInContext(ctx)(inst);
  const vals = inst.renderVals();
  let tpl = html.slice(html.indexOf('<x-dc>') + 6, html.lastIndexOf('</x-dc>'));
  const helmet = (tpl.match(/<helmet>([\s\S]*?)<\/helmet>/) || [, ''])[1];
  tpl = tpl.replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  return { vals, tpl, helmet };
}
function tokenize(tpl) {
  const toks = []; const re = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|([^<]+)/g; let m;
  while ((m = re.exec(tpl))) {
    if (m[5] !== undefined) { toks.push({ type: 'text', text: m[5] }); continue; }
    const attrs = []; const ar = /([^\s=>]+)(?:\s*=\s*"([^"]*)")?/g; let a;
    while ((a = ar.exec(m[3] || ''))) attrs.push([a[1], a[2] === undefined ? null : a[2]]);
    toks.push({ type: m[1] ? 'close' : 'open', tag: m[2], attrs, self: !!m[4] });
  }
  return toks;
}
function look(p, scopes) {
  p = p.trim(); if (p === 'true') return true; if (p === 'false') return false;
  const parts = p.split('.'); let cur, found = false;
  for (let i = scopes.length - 1; i >= 0; i--) if (scopes[i] && Object.prototype.hasOwnProperty.call(scopes[i], parts[0])) { cur = scopes[i][parts[0]]; found = true; break; }
  if (!found) return undefined;
  for (let k = 1; k < parts.length; k++) { if (cur == null) return undefined; cur = cur[parts[k]]; }
  return cur;
}
const esc = s => String(s).replace(/&(?![a-z#0-9]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const VOID = new Set(['input', 'br', 'img', 'meta', 'link', 'hr']);
let extraStyles = '';
function render(toks, scopes) {
  let outS = ''; let i = 0;
  function block(start) { let d = 1, j = start; for (; j < toks.length; j++) { const t = toks[j]; if (t.type === 'open' && (t.tag === 'sc-if' || t.tag === 'sc-for' || t.tag === toks[start - 1].tag) && t.tag === toks[start - 1].tag) d++; if (t.type === 'close' && t.tag === toks[start - 1].tag) { d--; if (!d) break; } } return j; }
  while (i < toks.length) {
    const t = toks[i];
    if (t.type === 'text') { outS += t.text.replace(/\{\{\s*([^}]*?)\s*\}\}/g, (_, p) => { const v = look(p, scopes); return v == null ? '' : esc(v); }); i++; continue; }
    if (t.type === 'close') { outS += '</' + t.tag + '>'; i++; continue; }
    if (t.tag === 'sc-if' || t.tag === 'sc-for') {
      const end = block(i + 1); const body = toks.slice(i + 1, end);
      const at = Object.fromEntries(t.attrs);
      if (t.tag === 'sc-if') { const v = look(at.value.replace(/^\{\{|\}\}$/g, ''), scopes); if (v && !(Array.isArray(v) && !v.length)) outS += render(body, scopes); }
      else { const list = look(at.list.replace(/^\{\{|\}\}$/g, ''), scopes) || []; list.forEach((it, k) => { outS += render(body, scopes.concat([{ [at.as || 'item']: it, $index: k }])); }); }
      i = end + 1; continue;
    }
    if (t.tag === 'dc-import') {
      const at = Object.fromEntries(t.attrs); const props = {};
      for (const [k, v] of t.attrs) { if (k === 'name' || k.startsWith('hint')) continue; const ck = k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); const mm = /^\{\{\s*([^}]*?)\s*\}\}$/.exec(v || ''); props[ck] = mm ? look(mm[1], scopes) : v; }
      const child = load(at.name + '.dc.html', props);
      extraStyles += child.helmet;
      outS += '<div class="dc-import">' + render(tokenize(child.tpl), [child.vals]) + '</div>';
      const end = block(i + 1); i = end + 1; continue;
    }
    let a = '';
    for (const [k, v] of t.attrs) {
      if (/^on[A-Z]/.test(k) || k === 'ref' || k.startsWith('hint-')) continue;
      if (v === null) { a += ' ' + k; continue; }
      const mm = /^\{\{\s*([^}]*?)\s*\}\}$/.exec(v);
      if (mm) { const val = look(mm[1], scopes); if (val === false || val == null) { if (/^aria-|^data-/.test(k) && val === false) a += ' ' + k + '="false"'; continue; } if (val === true) { a += ' ' + k + (/^aria-/.test(k) ? '="true"' : ''); continue; } a += ' ' + k + '="' + esc(val) + '"'; continue; }
      a += ' ' + k + '="' + esc(v.replace(/\{\{\s*([^}]*?)\s*\}\}/g, (_, p) => { const x = look(p, scopes); return x == null ? '' : x; })) + '"';
    }
    outS += '<' + t.tag + a + '>'; i++;
  }
  return outS;
}
const b = load(file, { $preview: { width: 1440, height: 900 } }, patchJson ? JSON.parse(patchJson) : null, actions);
const body = render(tokenize(b.tpl), [b.vals]);
fs.writeFileSync(out, '<!doctype html><html><head><meta charset="utf-8">' + b.helmet + extraStyles + '<style>.dc-import{display:block}</style></head><body>' + body + '</body></html>');
console.log('wrote', out, body.length);
