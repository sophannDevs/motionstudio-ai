/*
 * dc-lite.js — an UNOFFICIAL, minimal local runtime for the MotionStudio AI .dc.html artboards.
 *
 * Why it exists: the artboards were authored for the Claude Design canvas, whose runtime
 * (support.js) is not part of this package. This file re-implements just enough of the
 * documented .dc.html format to view and click through the screens on your machine:
 *   - <x-dc> template, <helmet> head content
 *   - {{ path }} holes (dotted lookups and true/false/null/number/'string' literals)
 *   - <sc-if value>, <sc-for list as> (with $index), <dc-import name … props>
 *   - class Component extends DCLogic { state, setState, componentDidMount, renderVals() }
 *   - on* event attributes with React-like semantics (onChange on text inputs fires per keystroke,
 *     onFocus/onBlur bubble), ref callbacks, value/checked as properties
 *   - links to other artboards (href="Other.dc.html") are rewritten to this viewer
 *
 * It is an approximation for local review and screenshots. Behaviour can differ from the official
 * canvas runtime in edge cases (timing of setState, attribute coercion, focus handling).
 * The prototype source files are loaded read-only and never modified.
 */
(function () {
  'use strict';
  var BASE = '../../prototype/project/';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var BOOL_ATTRS = { disabled: 1, checked: 1, hidden: 1, readonly: 1, required: 1, selected: 1, multiple: 1, autofocus: 1, open: 1, novalidate: 1, inert: 1, controls: 1, loop: 1, muted: 1, autoplay: 1, default: 1, reversed: 1, async: 1, defer: 1, formnovalidate: 1, ismap: 1, nomodule: 1, playsinline: 1 };
  var defs = {};          // name -> { tpl: Node[], Comp, defaults }
  var helmetDone = {};
  var root = null;        // { name, inst }
  var children = {};      // import key -> instance
  var mountedKeys = {};
  var container = null;
  var pending = false;
  var errorHandler = function (e) { console.error(e); };

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p, cb) {
    if (typeof p === 'function') p = p(this.state, this.props);
    this.state = Object.assign({}, this.state, p || {});
    schedule();
    if (cb) Promise.resolve().then(cb);
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };

  function schedule() {
    if (pending || !root) return;
    pending = true;
    Promise.resolve().then(function () { pending = false; try { renderRoot(); } catch (e) { errorHandler(e); } });
  }

  function load(name) {
    if (defs[name]) return Promise.resolve(defs[name]);
    return fetch(BASE + name + '.dc.html').then(function (r) {
      if (!r.ok) throw new Error('Cannot load ' + name + '.dc.html (' + r.status + ')');
      return r.text();
    }).then(function (txt) {
      var doc = new DOMParser().parseFromString(txt, 'text/html');
      var xdc = doc.querySelector('x-dc');
      if (!xdc) throw new Error(name + ': no <x-dc> element');
      var helmet = xdc.querySelector('helmet');
      var script = doc.querySelector('script[data-dc-script]');
      var defaults = {};
      if (script && script.getAttribute('data-props')) {
        var dp = JSON.parse(script.getAttribute('data-props'));
        Object.keys(dp).forEach(function (k) { if (k.charAt(0) !== '$' && dp[k] && 'default' in dp[k]) defaults[k] = dp[k].default; });
      }
      var Comp = null;
      if (script) {
        Comp = new Function('DCLogic', script.textContent + '\n;return (typeof Component!=="undefined")?Component:null;')(DCLogic);
      }
      var tpl = Array.prototype.filter.call(xdc.childNodes, function (n) { return !(n.nodeType === 1 && n.localName === 'helmet'); });
      var def = { name: name, tpl: tpl, Comp: Comp, defaults: defaults, helmet: helmet };
      defs[name] = def;
      if (helmet && !helmetDone[name]) {
        helmetDone[name] = true;
        Array.prototype.forEach.call(helmet.children, function (el) { document.head.appendChild(document.importNode(el, true)); });
      }
      // preload imported children
      var imports = {};
      tpl.forEach(function scan(n) { if (n.nodeType !== 1) return; if (n.localName === 'dc-import') imports[n.getAttribute('name')] = 1; Array.prototype.forEach.call(n.childNodes, scan); });
      return Promise.all(Object.keys(imports).map(load)).then(function () { return def; });
    });
  }

  // ---- holes ----
  var HOLE = /\{\{\s*([\s\S]*?)\s*\}\}/g;
  function lookup(expr, scope) {
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (expr === 'undefined' || expr === '') return undefined;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return parseFloat(expr);
    var q = expr.match(/^'([^']*)'$|^"([^"]*)"$/);
    if (q) return q[1] !== undefined ? q[1] : q[2];
    var parts = expr.split('.');
    var head = parts[0];
    var v = (head in scope) ? scope[head] : undefined;
    for (var i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function interp(str, scope) {
    var m = str.match(/^\{\{\s*([^{}]*?)\s*\}\}$/);   // exactly one hole → keep the value's type
    if (m) return lookup(m[1], scope);
    if (str.indexOf('{{') < 0) return str;
    return str.replace(HOLE, function (_, e) { var v = lookup(e, scope); return v == null || v === false ? '' : String(v); });
  }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }

  // ---- template -> virtual nodes ----
  var importCounter = 0;
  var newMounts = [];
  function build(nodes, scope, out) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.nodeType === 3) { out.push({ t: 'x', v: interp(n.nodeValue, scope) }); continue; }
      if (n.nodeType !== 1) continue;
      var tag = n.localName;
      if (tag === 'helmet' || tag === 'script') continue;
      if (tag === 'sc-if') {
        if (interp(n.getAttribute('value') || '', scope)) build(n.childNodes, scope, out);
        continue;
      }
      if (tag === 'sc-for') {
        var list = interp(n.getAttribute('list') || '', scope);
        var as = n.getAttribute('as') || 'item';
        if (list && typeof list.length === 'number') {
          for (var k = 0; k < list.length; k++) {
            var sc = Object.create(scope); sc[as] = list[k]; sc.$index = k;
            build(n.childNodes, sc, out);
          }
        }
        continue;
      }
      if (tag === 'dc-import') { out.push(buildImport(n, scope)); continue; }
      var v = { t: 'e', tag: tag, ns: n.namespaceURI, attrs: {}, ev: {}, ref: null, kids: [] };
      for (var a = 0; a < n.attributes.length; a++) {
        var at = n.attributes[a], nm = at.name;
        if (nm.indexOf('hint-') === 0) continue;
        var val = interp(at.value, scope);
        if (nm === 'ref') { if (typeof val === 'function') v.ref = val; continue; }
        if (nm.length > 2 && nm.slice(0, 2).toLowerCase() === 'on') { if (typeof val === 'function') v.ev[evType(nm.slice(2).toLowerCase(), tag, n.getAttribute('type'))] = val; continue; }
        if (nm === 'href' && typeof val === 'string') { var lm = val.match(/^([A-Za-z0-9_-]+)\.dc\.html(#.*)?$/); if (lm) val = viewerHref(lm[1]); }
        v.attrs[nm] = val;
      }
      build(n.childNodes, scope, v.kids);
      out.push(v);
    }
    return out;
  }
  function buildImport(n, scope) {
    var name = n.getAttribute('name');
    var def = defs[name];
    var key = name + '#' + (importCounter++);
    var props = {};
    for (var a = 0; a < n.attributes.length; a++) {
      var at = n.attributes[a];
      if (at.name === 'name' || at.name.indexOf('hint-') === 0) continue;
      props[camel(at.name)] = interp(at.value, scope);
    }
    props = Object.assign({}, def.defaults, props);
    var inst = children[key];
    if (!inst) {
      inst = def.Comp ? new def.Comp(props) : { props: props, renderVals: function () { return {}; } };
      children[key] = inst;
      if (!mountedKeys[key]) { mountedKeys[key] = 1; newMounts.push(inst); }
    }
    inst.props = props;
    var vals = inst.renderVals ? inst.renderVals() : {};
    var sc = Object.assign(Object.create(null), vals);
    var wrap = { t: 'e', tag: 'div', ns: null, attrs: { 'data-dc-import': name, style: 'display:contents' }, ev: {}, ref: null, kids: [] };
    build(def.tpl, sc, wrap.kids);
    return wrap;
  }
  function evType(name, tag, type) {
    if (name === 'change') {
      if (tag === 'select' || (tag === 'input' && /^(checkbox|radio|file)$/i.test(type || ''))) return 'change';
      if (tag === 'input' || tag === 'textarea') return 'input';
      return 'change';
    }
    return { doubleclick: 'dblclick', focus: 'focusin', blur: 'focusout' }[name] || name;
  }
  function viewerHref(board) {
    return 'viewer.html?board=' + encodeURIComponent(board);
  }

  // ---- patch real DOM ----
  function txt(v) { return v == null || typeof v === 'boolean' || typeof v === 'function' ? '' : String(v); }
  function create(v) {
    if (v.t === 'x') return document.createTextNode(txt(v.v));
    var el = v.ns && v.ns !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
    update(el, v, true);
    return el;
  }
  function same(el, v) {
    if (v.t === 'x') return el.nodeType === 3;
    return el.nodeType === 1 && el.localName === v.tag && (el.namespaceURI === (v.ns || 'http://www.w3.org/1999/xhtml'));
  }
  function patchKids(parent, kids) {
    var i = 0;
    for (; i < kids.length; i++) {
      var ex = parent.childNodes[i], v = kids[i];
      if (!ex) parent.appendChild(create(v));
      else if (!same(ex, v)) parent.replaceChild(create(v), ex);
      else if (v.t === 'x') { var s = txt(v.v); if (ex.nodeValue !== s) ex.nodeValue = s; }
      else update(ex, v, false);
    }
    while (parent.childNodes.length > i) parent.removeChild(parent.lastChild);
  }
  function update(el, v, fresh) {
    var tag = v.tag, isForm = tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'option';
    var want = {};
    Object.keys(v.attrs).forEach(function (nm) {
      var val = v.attrs[nm];
      if (isForm && (nm === 'value' || nm === 'checked' || nm === 'selected')) return;
      var aria = nm.indexOf('aria-') === 0 || nm.indexOf('data-') === 0;
      if (val === undefined || val === null) return;
      if (val === false && !aria) return;
      if (val === true) val = BOOL_ATTRS[nm] ? '' : 'true';
      if (typeof val === 'function' || typeof val === 'object') return;
      want[nm] = String(val);
    });
    if (!fresh) {
      for (var i = el.attributes.length - 1; i >= 0; i--) { var an = el.attributes[i].name; if (!(an in want)) el.removeAttribute(an); }
    }
    Object.keys(want).forEach(function (nm) { if (el.getAttribute(nm) !== want[nm]) { try { el.setAttribute(nm, want[nm]); } catch (e) { /* invalid attribute name */ } } });
    // events
    el.__dcH = v.ev;
    if (!el.__dcL) el.__dcL = {};
    Object.keys(v.ev).forEach(function (type) {
      if (el.__dcL[type]) return;
      el.__dcL[type] = true;
      el.addEventListener(type, function (e) {
        var h = el.__dcH && el.__dcH[type];
        if (!h) return;
        try { e.nativeEvent = e; e.persist = function () {}; } catch (x) { /* ignore */ }
        try { h(e); } catch (err) { errorHandler(err); }
      });
    });
    patchKids(el, v.kids);
    if (isForm) {
      if ('value' in v.attrs) { var dv = v.attrs.value == null ? '' : String(v.attrs.value); if (el.value !== dv) el.value = dv; }
      if ('checked' in v.attrs) el.checked = !!v.attrs.checked;
      if ('selected' in v.attrs) el.selected = !!v.attrs.selected;
    }
    if (v.ref) { try { v.ref(el); } catch (err) { errorHandler(err); } }
  }

  function renderRoot() {
    importCounter = 0;
    newMounts = [];
    var def = defs[root.name];
    var vals = root.inst.renderVals ? root.inst.renderVals() : {};
    var scope = Object.assign(Object.create(null), vals);
    var vnodes = build(def.tpl, scope, []);
    patchKids(container, vnodes);
    var m = newMounts; newMounts = [];
    m.forEach(function (inst) { if (inst.componentDidMount) { try { inst.componentDidMount(); } catch (e) { errorHandler(e); } } });
    return vals;
  }

  function fakeEvent() {
    var t = container || document.body;
    return { preventDefault: function () {}, stopPropagation: function () {}, persist: function () {}, target: t, currentTarget: t, key: '', clientX: 0, clientY: 0, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, nativeEvent: {} };
  }

  window.DCLite = {
    mount: function (el, name, opts) {
      opts = opts || {};
      container = el;
      if (opts.onError) errorHandler = opts.onError;
      return load(name).then(function (def) {
        var props = Object.assign({ $preview: { width: 1440, height: 900 } }, def.defaults, opts.props || {});
        var inst = def.Comp ? new def.Comp(props) : { props: props, state: {}, renderVals: function () { return {}; } };
        if (opts.state) inst.state = Object.assign({}, inst.state, opts.state);
        root = { name: name, inst: inst };
        renderRoot();
        if (inst.componentDidMount) inst.componentDidMount();
        renderRoot();
        // optional scripted actions: call handlers returned by renderVals, by dotted path
        var acts = opts.act || [];
        var chain = Promise.resolve();
        acts.forEach(function (path) {
          chain = chain.then(function () {
            var vals = root.inst.renderVals();
            var fn = lookup(path, vals);
            if (typeof fn !== 'function') throw new Error('act: "' + path + '" is not a handler on ' + name);
            fn(fakeEvent());
            return new Promise(function (r) { setTimeout(r, opts.actDelay || 120); });
          }).then(function () { renderRoot(); });
        });
        return chain.then(function () { return inst; });
      });
    }
  };
})();
