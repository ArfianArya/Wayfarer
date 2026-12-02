/* Wayfarer mini runtime — renders the page templates (holes, sc-if, sc-for, events, refs). */
(function () {
  'use strict';
  var HOLE = /\{\{\s*([A-Za-z0-9_.$]+)\s*\}\}/g;
  var ONLY = /^\s*\{\{\s*([A-Za-z0-9_.$]+)\s*\}\}\s*$/;

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (u) {
    var s = typeof u === 'function' ? u(this.state) : u;
    if (s) for (var k in s) this.state[k] = s[k];
    if (this.__schedule) this.__schedule();
  };
  DCLogic.prototype.forceUpdate = function () { if (this.__schedule) this.__schedule(); };
  window.DCLogic = DCLogic;

  function lookup(path, scopes) {
    var parts = path.split('.'), head = parts[0], v, found = false;
    for (var i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i] && Object.prototype.hasOwnProperty.call(scopes[i], head)) { v = scopes[i][head]; found = true; break; }
    }
    if (!found) {
      if (head === 'true') return true; if (head === 'false') return false;
      if (/^-?\d+(\.\d+)?$/.test(head)) return parseFloat(head);
      return undefined;
    }
    for (var j = 1; j < parts.length; j++) { if (v == null) return undefined; v = v[parts[j]]; }
    return v;
  }
  function interp(str, scopes) {
    return str.replace(HOLE, function (_, p) { var v = lookup(p, scopes); return v == null || v === false ? '' : String(v); });
  }

  function build(tpl, scopes, out) {
    for (var n = tpl.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        var t = n.nodeValue;
        out.appendChild(document.createTextNode(t.indexOf('{{') > -1 ? interp(t, scopes) : t));
      } else if (n.nodeType === 1) {
        var tag = n.tagName.toLowerCase();
        if (tag === 'sc-if') {
          var m = ONLY.exec(n.getAttribute('value') || '');
          if (m && lookup(m[1], scopes)) build(n, scopes, out);
          continue;
        }
        if (tag === 'sc-for') {
          var ml = ONLY.exec(n.getAttribute('list') || ''), as = n.getAttribute('as') || 'item';
          var list = ml ? lookup(ml[1], scopes) : null;
          if (list && list.length) for (var i = 0; i < list.length; i++) { var sc = {}; sc[as] = list[i]; build(n, scopes.concat([sc]), out); }
          continue;
        }
        var el = n.namespaceURI && n.namespaceURI !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(n.namespaceURI, n.tagName) : document.createElement(n.tagName);
        el.__h = null; el.__ref = null;
        for (var a = 0; a < n.attributes.length; a++) {
          var at = n.attributes[a], nm = at.name, val = at.value;
          if (nm.indexOf('hint-') === 0) continue;
          if (nm.indexOf('data-attr-') === 0) nm = nm.slice(10); // templated attrs the browser would reject while parsing
          if (nm.length > 2 && nm.slice(0, 2) === 'on' && ONLY.test(val)) {
            var fn = lookup(ONLY.exec(val)[1], scopes);
            if (typeof fn === 'function') { (el.__h || (el.__h = {}))[nm.slice(2)] = fn; }
            continue;
          }
          if (nm === 'ref' && ONLY.test(val)) { var rf = lookup(ONLY.exec(val)[1], scopes); if (typeof rf === 'function') el.__ref = rf; continue; }
          if (val.indexOf('{{') > -1) {
            var om = ONLY.exec(val);
            if (om) { var v = lookup(om[1], scopes); if (v == null || v === false && !/^aria-/.test(nm)) continue; val = String(v); }
            else val = interp(val, scopes);
          }
          try { el.setAttribute(nm, val); } catch (e) {}
        }
        if (tag === 'template') { el.innerHTML = n.innerHTML; }
        else build(tag === 'template' ? n.content : n, scopes, el);
        out.appendChild(el);
      }
    }
    return out;
  }

  function syncHandlers(live, src) {
    live.__hv = src.__h || null;
    if (src.__h) for (var t in src.__h) {
      if (!live.__ls) live.__ls = {};
      if (!live.__ls[t]) {
        live.__ls[t] = true;
        (function (type) { live.addEventListener(type, function (e) { var f = live.__hv && live.__hv[type]; if (f) return f(e); }); })(t);
      }
    }
    live.__ref = src.__ref || null;
  }
  function syncAttrs(live, src) {
    var i, a;
    var prev = live.__ta || {}, now = {};
    for (i = 0; i < src.attributes.length; i++) { a = src.attributes[i]; now[a.name] = 1; if (live.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value); }
    for (var k in prev) if (!now[k] && live.hasAttribute(k)) live.removeAttribute(k);
    live.__ta = now;
    if (live.tagName === 'INPUT' || live.tagName === 'TEXTAREA') {
      var v = src.getAttribute('value'); if (v != null && live.value !== v && document.activeElement !== live) live.value = v;
    }
  }
  function same(a, b) { return a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName); }
  function patchChildren(live, src) {
    var l = live.firstChild, s = src.firstChild;
    while (s) {
      var next = s.nextSibling;
      if (!l) { live.appendChild(s); adopt(s); }
      else if (same(l, s)) { patch(l, s); l = l.nextSibling; }
      else { live.insertBefore(s, l); adopt(s); }
      s = next;
    }
    while (l) { var nx = l.nextSibling; live.removeChild(l); l = nx; }
  }
  function adopt(n) {
    if (n.nodeType !== 1) return;
    var ta = {}; for (var i = 0; i < n.attributes.length; i++) ta[n.attributes[i].name] = 1; n.__ta = ta;
    if (n.__h) { var h = n.__h; n.__h = null; syncHandlers(n, { __h: h, __ref: n.__ref }); }
    for (var c = n.firstChild; c; c = c.nextSibling) adopt(c);
  }
  function patch(live, src) {
    if (live.nodeType === 3) { if (live.nodeValue !== src.nodeValue) live.nodeValue = src.nodeValue; return; }
    if (live.nodeType !== 1) return;
    syncAttrs(live, src); syncHandlers(live, src);
    if (live.tagName === 'CANVAS' || live.tagName === 'svg' && live.__keep) return;
    patchChildren(live, src);
  }
  function runRefs(n) {
    if (n.nodeType !== 1) return;
    if (n.__ref) try { n.__ref(n); } catch (e) {}
    for (var c = n.firstChild; c; c = c.nextSibling) runRefs(c);
  }

  function mount() {
    var host = document.querySelector('x-dc'); if (!host) return;
    var script = document.querySelector('script[type="text/x-dc"]');
    var helmet = host.querySelector('helmet');
    if (helmet) { while (helmet.firstChild) { var h = helmet.firstChild; helmet.removeChild(h); if (h.nodeType === 1) document.head.appendChild(h.tagName === 'SCRIPT' ? clone(h) : h); } helmet.parentNode.removeChild(helmet); }
    var tpl = document.createElement('div'); while (host.firstChild) tpl.appendChild(host.firstChild);
    var Comp = DCLogic;
    if (script) { try { Comp = new Function('DCLogic', script.textContent + '\n;return typeof Component !== "undefined" ? Component : DCLogic;')(DCLogic); } catch (e) { console.error(e); } }
    var props = {}; try { props = JSON.parse((script && script.getAttribute('data-props')) || '{}'); } catch (e) {}
    var comp = new Comp(props);
    var queued = false;
    function render() {
      queued = false;
      var vals = {}; try { vals = comp.renderVals ? comp.renderVals() || {} : {}; } catch (e) { console.error(e); }
      var frag = build(tpl, [vals], document.createElement('div'));
      patchChildren(host, frag);
      runRefs(host);
      host.classList.add("ready");
    }
    comp.__schedule = function () { if (!queued) { queued = true; (window.queueMicrotask || setTimeout)(render); } };
    render();
    if (comp.componentDidMount) try { comp.componentDidMount(); } catch (e) { console.error(e); }
    window.addEventListener('pagehide', function () { if (comp.componentWillUnmount) try { comp.componentWillUnmount(); } catch (e) {} });
    var hash = location.hash; if (hash && hash.length > 1) { var t = document.getElementById(decodeURIComponent(hash.slice(1))); if (t) setTimeout(function () { t.scrollIntoView(); }, 60); }
  }
  function clone(s) { var n = document.createElement('script'); for (var i = 0; i < s.attributes.length; i++) n.setAttribute(s.attributes[i].name, s.attributes[i].value); n.textContent = s.textContent; return n; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
