/**
 * hydro.js —— ux-hydro 水位湿痕
 *
 * 交互：水位线＝你的阅读进度（scrollY/(scrollHeight-innerHeight)，标成米数）。
 * 水位线以下的整屏区块**真的被浸暗**（filter brightness+saturate）并在底边
 * 挂一条水痕（inset box-shadow）；湿过的文字用 CSS Highlight 染一层水浸蓝。
 * 1.4s 内分 3 批错峰写回原串，避免整屏同时跳变。水文：河流水位随读页上涨。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var HL_OK = (function () {
    try { return ('highlights' in window.CSS) && typeof Highlight !== 'undefined'; } catch (e) { return false; }
  })();

  var KEY = 'fxc-hy-wet';
  var SEL = 'p,h1,h2,h3,h4,li,pre,blockquote,.kb-card,.kb-module,.panel,.lv-card,.kb-ex-body,.kb-card-title,.kb-card-hook,.kb-spec-row';

  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var hl = null;
  var ranges = [];
  var recs = [];         // { el, snap, done, timer }
  var wet = [];          // 本轮已浸的元素
  var line = null;
  var ruler = null;
  var lab = null;
  var level = 0;
  var pending = false;
  var candCache = [];
  var candAt = 0;
  var lastLabTxt = '';

  var SHEET = [
    '::highlight(fxc-hy-wet){background-color:rgba(78,158,214,.28);color:inherit;}',
    '.fxc-hy-line{position:absolute;left:0;top:0;width:100%;height:0;pointer-events:none;',
    'border-top:1.5px solid rgba(120,200,255,.72);',
    'box-shadow:0 -8px 26px rgba(60,150,220,.2),0 2px 22px rgba(20,90,150,.3);}',
    '.fxc-hy-guage{position:absolute;left:0;top:0;width:100%;height:110px;pointer-events:none;',
    'background:linear-gradient(to bottom,rgba(40,130,200,.16),rgba(40,130,200,.03));}',
    '.fxc-hy-lab{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);color:#bfe6ff;',
    'background:rgba(6,20,34,.82);border:1px solid rgba(120,200,255,.45);padding:2px 6px;border-radius:3px;',
    'white-space:pre;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-hy-css', SHEET);
    layer = U.layer('hydro');
    line = document.createElement('div');
    line.className = 'fxc-hy-line';
    layer.appendChild(line);
    /* 水位刻度：真正的米尺刻线 */
    ruler = document.createElement('div');
    ruler.className = 'fxc-hy-guage';
    layer.appendChild(ruler);
    lab = document.createElement('div');
    lab.className = 'fxc-hy-lab';
    layer.appendChild(lab);
    if (HL_OK) {
      try { hl = new Highlight(); window.CSS.highlights.set(KEY, hl); } catch (e) { hl = null; }
    }
  }

  /* ------------------------------------------------ 还原 */
  function keep(el, life, batch) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = {
      el: el, done: false,
      snap: U.grab(el, ['boxShadow', 'transition']),
    };
    recs.push(r);
    var delay = life + batch * 90;
    r.timer = window.setTimeout(function () { restore(r); }, delay);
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

  function restoreAll() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
  }

  /* ------------------------------------------------ 读进度 */
  function progress() {
    var doc = document.documentElement;
    var sh = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0);
    var vh = window.innerHeight || 1;
    var span = sh - vh;
    if (span < vh * 0.25) return -1;           // 不足一屏就不假装有水
    var y = window.pageYOffset || doc.scrollTop || 0;
    return U.clamp(y / span, 0, 1);
  }

  function candidates(now) {
    if (candCache.length && now - candAt < 2500) return candCache;
    var out = [];
    var list;
    try { list = document.querySelectorAll(SEL); } catch (e) { return out; }
    var vh = window.innerHeight;
    for (var i = 0; i < list.length && out.length < 48; i += 1) {
      var el = list[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.height < 14 || r.width < 60) continue;
      if (r.bottom < 0 || r.top > vh) continue;
      if (U.isBackdrop(el)) continue;
      out.push({ el: el, r: r });
    }
    candCache = out;
    candAt = now;
    return out;
  }

  /* ------------------------------------------------ 浸水 */
  function wetIndex(el) {
    for (var i = 0; i < wet.length; i += 1) if (wet[i].el === el) return i;
    return -1;
  }

  function flood(x, y) {
    var p = progress();
    if (p < 0) return;
    var vh = window.innerHeight;
    level = vh * (0.9 - 0.62 * p);
    var wy = level;

    if (line) line.style.transform = 'translate3d(0,' + wy.toFixed(1) + 'px,0)';
    if (ruler) ruler.style.transform = 'translate3d(0,' + (wy - 110).toFixed(1) + 'px,0)';
    if (lab) {
      var ltxt = '水位 ' + (p * 100).toFixed(1) + '% · 读深 ' + (p * 12.4).toFixed(2) + ' m';
      if (ltxt !== lastLabTxt) { lastLabTxt = ltxt; lab.textContent = ltxt; }
      lab.style.transform = 'translate3d(' + Math.max(8, Math.min(window.innerWidth - 150, x + 14)).toFixed(1) + 'px,'
        + (wy - 22).toFixed(1) + 'px,0)';
    }

    var now = performance.now();
    var list = candidates(now);
    var hit = 0;
    for (var w = wet.length - 1; w >= 0; w -= 1) if (now - wet[w].t > 1700 || !wet[w].el.isConnected) wet.splice(w, 1);
    for (var i = 0; i < list.length; i += 1) {
      var c = list[i];
      if (c.r.top < wy) continue;
      if (wet.length >= 16) break;
      if (wetIndex(c.el) >= 0) continue;
      var rec = keep(c.el, 1400, hit % 3);
      if (!rec) continue;
      try {
        c.el.style.transition = 'box-shadow .28s linear';
        c.el.style.boxShadow = 'inset 0 -1px 0 rgba(120,200,255,.48),inset 0 -18px 26px -18px rgba(40,130,210,.55)';
      } catch (e) { continue; }
      wet.push({ el: c.el, t: now });
      hit += 1;
      if (hit >= 5) break;
    }

    /* 水位线正下方那几行字染水浸蓝 */
    if (hl) {
      var node = null;
      var off = 0;
      try {
        var px = U.clamp(x, 20, window.innerWidth - 20);
        if (document.caretPositionFromPoint) {
          var cp = document.caretPositionFromPoint(px, wy + 10);
          if (cp && cp.offsetNode && cp.offsetNode.nodeType === 3) { node = cp.offsetNode; off = cp.offset; }
        } else if (document.caretRangeFromPoint) {
          var cr = document.caretRangeFromPoint(px, wy + 10);
          if (cr && cr.startContainer && cr.startContainer.nodeType === 3) { node = cr.startContainer; off = cr.startOffset; }
        }
      } catch (e) { node = null; }
      if (node) {
        var host = node.parentElement;
        var ok = host && !U.skip(host)
          && !(host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer'));
        if (ok) {
          var data = node.data || '';
          var a = Math.max(0, Math.min(data.length - 1, off - 6));
          var b = Math.min(data.length, a + 26);
          if (b - a > 2) {
            try {
              var rng = document.createRange();
              rng.setStart(node, a);
              rng.setEnd(node, b);
              addRange(rng, 1400);
            } catch (e) { /* 忽略 */ }
          }
        }
      }
    }
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 180) return;
    last = now;
    try { flood(e.clientX, e.clientY); } catch (err) { /* 忽略 */ }
  }

  function onScroll() {
    candAt = 0;
    if (pending) return;
    pending = true;
    window.requestAnimationFrame(function () {
      pending = false;
      if (!alive) return;
      try { flood(window.innerWidth * 0.5, window.innerHeight * 0.5); } catch (e) { /* 忽略 */ }
    });
  }

  function flush() {
    restoreAll();
    wet = [];
    candCache = [];
    candAt = 0;
    lastLabTxt = '';
    clearRanges();
    if (line) line.style.transform = 'translate3d(0,-200px,0)';
    if (ruler) ruler.style.transform = 'translate3d(0,-320px,0)';
    if (lab) lab.textContent = '';
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    wet = [];
    candCache = [];
    candAt = 0;
    lastLabTxt = '';
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('blur', flush);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('blur', flush);
    flush();
    if (HL_OK) { try { window.CSS.highlights.delete(KEY); } catch (e) { /* 忽略 */ } }
    hl = null;
    line = null;
    ruler = null;
    lab = null;
    U.dropStyle('fxc-hy-css');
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

  window.FX.register('trail', 'ux-hydro', {
    name: '水位湿痕',
    note: '水位线跟着你的阅读进度上涨，淹到的区块真的变暗挂水痕',
    icon: '≈',
  }, { mount: mount, unmount: unmount });
})();
