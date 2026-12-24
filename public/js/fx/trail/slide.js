/**
 * slide.js —— ux-slide 玻片标本
 *
 * 交互：扫过一段文字，指针下的那个文本块被夹上一枚盖玻片——它**真的被加上
 * outline 1px 盖玻片边 + 内阴影**，块角上插一枚标本编号节点「#A-12 · DIV.kb-card」；
 * 被采样的几个字用 CSS Highlight 染上伊红，光标本身带一枚放大镜片。
 * 1s 后边框/阴影写回原串，编号与染色一并摘除。组织学：做了一整盘切片。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var HL_OK = (function () {
    try { return ('highlights' in window.CSS) && typeof Highlight !== 'undefined'; } catch (e) { return false; }
  })();

  var KEY = 'fxc-sl-eosin';
  var lensOK = (function () {
    try { return !!(window.CSS && CSS.supports && CSS.supports('backdrop-filter', 'blur(2px)')); } catch (e) { return false; }
  })();

  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var hl = null;
  var ranges = [];
  var MAXR = 10;
  var recs = [];
  var tags = [];
  var seen = null;
  var lens = null;
  var mx = -999;
  var my = -999;
  var serial = 0;
  var seq = 'A';

  var SHEET = [
    '::highlight(fxc-sl-eosin){background-color:rgba(232,74,116,.3);color:inherit;}',
    '.fxc-sl-tag{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);',
    'color:#ffe6ee;background:rgba(120,24,52,.86);border:1px solid rgba(255,150,180,.55);',
    'padding:2px 5px;border-radius:3px;white-space:pre;pointer-events:none;',
    'box-shadow:0 3px 10px rgba(0,0,0,.34);}',
    '.fxc-sl-lens{position:absolute;left:0;top:0;width:76px;height:76px;border-radius:50%;',
    'border:1.5px solid rgba(255,206,224,.85);box-shadow:0 0 0 3px rgba(120,24,52,.34),inset 0 0 20px rgba(255,220,235,.22);',
    'pointer-events:none;transition:opacity .18s linear;}',
    '.fxc-sl-lens::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(255,255,255,.24);}',
    '.fxc-sl-lens::after{content:"";position:absolute;top:50%;left:0;right:0;height:1px;background:rgba(255,255,255,.24);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sl-css', SHEET);
    layer = U.layer('slide');
    lens = document.createElement('div');
    lens.className = 'fxc-sl-lens';
    if (lensOK) {
      lens.style.backdropFilter = 'blur(1.6px) saturate(1.3)';
      lens.style.webkitBackdropFilter = 'blur(1.6px) saturate(1.3)';
    }
    lens.style.opacity = '0';
    layer.appendChild(lens);
  }

  /* ------------------------------------------------ 还原 */
  function keep(el, life) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = {
      el: el, done: false,
      snap: U.grab(el, ['outline', 'outlineOffset', 'boxShadow', 'transition']),
    };
    recs.push(r);
    r.timer = window.setTimeout(function () { restore(r); }, life);
    return r;
  }

  function restore(r) {
    if (r.done) return;
    r.done = true;
    if (r.timer) window.clearTimeout(r.timer);
    try { if (r.el && r.el.isConnected) U.put(r.el, r.snap); } catch (e) { /* 忽略 */ }
    var i = recs.indexOf(r);
    if (i >= 0) recs.splice(i, 1);
  }

  function dropTag(t) {
    if (!t || t.done) return;
    t.done = true;
    if (t.timer) window.clearTimeout(t.timer);
    try { if (t.el && t.el.parentNode) t.el.parentNode.removeChild(t.el); } catch (e) { /* 忽略 */ }
    var i = tags.indexOf(t);
    if (i >= 0) tags.splice(i, 1);
  }

  /* ------------------------------------------------ 命中 */
  function blockAt(x, y) {
    var node = null;
    var off = 0;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) { node = p.offsetNode; off = p.offset; }
      } else if (document.caretRangeFromPoint) {
        var r0 = document.caretRangeFromPoint(x, y);
        if (r0 && r0.startContainer && r0.startContainer.nodeType === 3) { node = r0.startContainer; off = r0.startOffset; }
      }
    } catch (e) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host || U.skip(host)) return null;
    if (host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return null;
    if (host.isContentEditable) return null;
    var data = node.data || '';
    if (data.trim().length < 2) return null;

    var block = host;
    while (block && block !== document.body) {
      try {
        var dsp = getComputedStyle(block).display;
        if (dsp !== 'inline' && dsp !== 'inline-block' && dsp !== 'contents') break;
      } catch (e) { break; }
      block = block.parentElement;
    }
    if (!block || block === document.body || block === document.documentElement) return null;
    return { node: node, host: block, off: off, len: data.length };
  }

  function sample(hit) {
    var a = Math.max(0, Math.min(hit.len - 1, hit.off - 1));
    var b = Math.min(hit.len, a + 4);
    var rng = document.createRange();
    try {
      rng.setStart(hit.node, a);
      rng.setEnd(hit.node, b);
      var rect = rng.getBoundingClientRect();
      if (!rect || rect.width < 1) return null;
      return { rng: rng, rect: rect, text: (hit.node.data || '').substr(a, b - a) };
    } catch (e) { return null; }
  }

  function makeTag(el, r) {
    serial += 1;
    var cls = (el.className && typeof el.className === 'string') ? el.className.split(/\s+/)[0] : '';
    var id = '#' + seq + '-' + String(serial).padStart(2, '0') + ' · ' + el.tagName + (cls ? '.' + cls : '');
    var t = document.createElement('div');
    t.className = 'fxc-sl-tag';
    t.textContent = id.slice(0, 24);
    t.style.transform = 'translate3d(' + r.left.toFixed(1) + 'px,' + (r.top + 2).toFixed(1) + 'px,0)';
    layer.appendChild(t);
    var rec = { el: t, done: false };
    tags.push(rec);
    rec.timer = window.setTimeout(function () { dropTag(rec); }, 1000);
    if (tags.length > 12) dropTag(tags[0]);
  }

  function plate(x, y) {
    var hit;
    try { hit = blockAt(x, y); } catch (e) { return; }
    if (!hit) return;
    var el = hit.host;
    /* 时间窗去重：同一块 1400ms 内只夹一次，过了还能再夹，不是一次性的 */
    var now = performance.now();
    if ((seen.get(el) || 0) > now - 1400) return;
    var r;
    try { r = el.getBoundingClientRect(); } catch (e) { return; }
    if (r.width < 40 || r.height < 18) return;
    var cs;
    try { cs = getComputedStyle(el); } catch (e) { return; }
    if (parseFloat(cs.fontSize) < 8) return;

    seen.set(el, now);
    var rec = keep(el, 1000);
    if (rec) {
      el.style.outline = '1px solid rgba(255,150,180,.62)';
      el.style.outlineOffset = '-1px';
      el.style.boxShadow = 'inset 0 0 0 1px rgba(255,190,214,.18),inset 0 0 22px rgba(140,20,56,.16)';
    }

    var sp = sample(hit);
    if (sp) addRange(sp.rng, 1000);
    makeTag(el, r);
  }

  function updateLens() {
    raf = 0;
    if (!alive || !lens) return;
    if (mx > -900) {
      lens.style.opacity = '1';
      lens.style.transform = 'translate3d(' + (mx - 38).toFixed(1) + 'px,' + (my - 38).toFixed(1) + 'px,0)';
    } else {
      lens.style.opacity = '0';
    }
  }

  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    if (!raf && alive) raf = window.requestAnimationFrame(updateLens);
    var now = performance.now();
    if (now - last < 110) return;
    last = now;
    try { plate(e.clientX, e.clientY); } catch (err) { /* 忽略 */ }
  }

  function onLeave() {
    mx = -999; my = -999;
    if (lens) lens.style.opacity = '0';
  }

  function flush() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
    for (var j = tags.length - 1; j >= 0; j -= 1) dropTag(tags[j]);
    tags = [];
    clearRanges();
    seen = new WeakMap();
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    serial = 0;
    seq = String.fromCharCode(65 + Math.floor(Math.random() * 6));
    if (!seen) seen = new WeakMap();
    if (HL_OK) {
      try { hl = new Highlight(); window.CSS.highlights.set(KEY, hl); } catch (e) { hl = null; }
    }
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', flush);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    document.removeEventListener('mouseleave', onLeave);
    window.removeEventListener('blur', flush);
    flush();
    if (HL_OK) { try { window.CSS.highlights.delete(KEY); } catch (e) { /* 忽略 */ } }
    hl = null;
    lens = null;
    U.dropStyle('fxc-sl-css');
    if (layer) { U.kill(layer); layer = null; }
  }


  /* ------------------------------------------------ 高亮注册（带到期，不许留疤） */
  function addRange(rng, life) {
    if (!hl) return;
    try { hl.add(rng); } catch (e) { return; }
    var rec = { rng: rng, done: false };
    ranges.push(rec);
    rec.timer = window.setTimeout(function () { dropRange(rec); }, life);
    var cap = typeof MAXR === 'number' ? MAXR : 8;
    while (ranges.length > cap) dropRange(ranges[0]);
  }

  function dropRange(rec) {
    if (!rec || rec.done) return;
    rec.done = true;
    if (rec.timer) window.clearTimeout(rec.timer);
    try { if (hl) hl.delete(rec.rng); } catch (e) { /* 忽略 */ }
    var i = ranges.indexOf(rec);
    if (i >= 0) ranges.splice(i, 1);
  }

  function clearRanges() {
    for (var i = 0; i < ranges.length; i += 1) {
      if (ranges[i].timer) window.clearTimeout(ranges[i].timer);
      try { if (hl && ranges[i].rng) hl.delete(ranges[i].rng); } catch (e) { /* 忽略 */ }
    }
    ranges = [];
    try { if (hl) hl.clear(); } catch (e) { /* 忽略 */ }
  }

  window.FX.register('trail', 'ux-slide', {
    name: '玻片标本',
    note: '每个文本块被夹上盖玻片、贴上标本编号，字被伊红染色',
    icon: '⌾',
  }, { mount: mount, unmount: unmount });
})();
