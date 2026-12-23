/**
 * isometric.js —— ux-isometric 等轴测
 *
 * 交互：按住一张卡片向右下拖 → 它和同栅格相邻的卡片（≤24 张）一起被挤出厚度：
 * boxShadow 一层层叠出侧壁（1~40 层，随拖动量长大）、侧壁明暗跟着底色走，
 * 整片变成等轴测图；松手 300ms 内厚度归零摊平，卸载全量还原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.kb-card,.panel,.card,.btn,button,.kb-examples,.kb-notes,.kb-pitfalls,'
    + '.kb-spec-row,figure,.kb-card-title,.stat,.badge,.kb-module-head,.kb-module-title,'
    + '.kb-hero p,.kb-read-head,.kb-story p,.kb-toc-item';
  var MAX = 24;
  var MAX_LAYER = 40;
  var NEAR = 90;

  var alive = false;
  var layer = null;
  var items = [];           // { el, saved, cx, cy, w, h }
  var dragging = false;
  var sx = 0, sy = 0;
  var thick = 0;
  var releaseTimer = 0;
  var hint = null;

  var CSS = [
    '.fxc-is-hint{position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:3px 10px;border-radius:14px;',
    'background:rgba(12,18,26,.86);border:1px solid rgba(150,200,255,.4);color:#d8ecff;',
    'font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-is-css', CSS);
    layer = U.layer('isometric');
    hint = document.createElement('div');
    hint.className = 'fxc-is-hint';
    hint.style.display = 'none';
    layer.appendChild(hint);
  }

  function shadeOf(el) {
    try {
      var c = getComputedStyle(el).backgroundColor;
      var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(c || '');
      if (!m) return { r: 30, g: 38, b: 50 };
      if (m[4] !== undefined && Number(m[4]) < 0.2) return { r: 30, g: 38, b: 50 };
      /* 太白/太黑的底色统一压成中性侧壁色，避免看不出厚度 */
      var r0 = Number(m[1]), g0 = Number(m[2]), b0 = Number(m[3]);
      var l = (r0 * 0.3 + g0 * 0.6 + b0 * 0.1) / 255;
      if (l > 0.86 || l < 0.06) return { r: 30, g: 38, b: 50 };
      return { r: r0, g: g0, b: b0 };
    } catch (e) { return { r: 20, g: 26, b: 36 }; }
  }

  function collect(el) {
    var vw = window.innerWidth, vh = window.innerHeight;
    var base;
    try { base = el.getBoundingClientRect(); } catch (e) { return []; }
    var nodes = document.querySelectorAll(SEL);
    var list = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var n = nodes[i];
      if (U.skip(n) || n === el) continue;
      var r;
      try { r = n.getBoundingClientRect(); } catch (e2) { continue; }
      if (r.width < 40 || r.height < 24) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      var sameRow = Math.abs(r.top - base.top) < NEAR || Math.abs(r.bottom - base.bottom) < NEAR;
      var sameCol = Math.abs(r.left - base.left) < NEAR || Math.abs(r.right - base.right) < NEAR;
      if (!sameRow && !sameCol) continue;
      var d = Math.hypot(r.left - base.left, r.top - base.top);
      list.push({ el: n, r: r, d: d });
    }
    list.sort(function (a, b) { return a.d - b.d; });
    var out = [{
      el: el, saved: U.grab(el, ['transform', 'boxShadow', 'transition', 'willChange', 'filter']),
      cx: base.left + base.width / 2, cy: base.top + base.height / 2, w: base.width, h: base.height,
      shade: shadeOf(el),
    }];
    for (var k = 0; k < list.length && out.length < MAX; k += 1) {
      out.push({
        el: list[k].el, saved: U.grab(list[k].el, ['transform', 'boxShadow', 'transition', 'willChange', 'filter']),
        cx: list[k].r.left + list[k].r.width / 2, cy: list[k].r.top + list[k].r.height / 2,
        w: list[k].r.width, h: list[k].r.height, shade: shadeOf(list[k].el),
      });
    }
    return out;
  }

  function extrude(t) {
    var n = Math.max(1, Math.min(MAX_LAYER, Math.round(t)));
    var step = t / n;
    for (var i = 0; i < items.length; i += 1) {
      var it = items[i];
      if (!it.el.isConnected) continue;
      /* 侧壁：往外每层压暗一点，做出实体厚度 */
      var parts = [];
      var count = Math.min(14, n);           // 14 段采样足够看出层叠，避免 40 段字符串卡顿
      for (var k = 1; k <= count; k += 1) {
        var off = step * n * (k / count);
        var dark = 0.30 + 0.5 * (k / count);
        parts.push((off * 0.62).toFixed(1) + 'px ' + off.toFixed(1) + 'px 0 rgba('
          + Math.round(it.shade.r * dark) + ',' + Math.round(it.shade.g * dark) + ','
          + Math.round(it.shade.b * dark) + ',0.92)');
      }
      parts.push('0 ' + (t * 0.66).toFixed(1) + 'px ' + (6 + t * 0.5).toFixed(1) + 'px rgba(0,0,0,.34)');
      try {
        it.el.style.willChange = 'transform, box-shadow';
        it.el.style.transition = 'none';
        it.el.style.transform = 'translate3d(' + (t * 0.16).toFixed(1) + 'px,' + (-t * 0.10).toFixed(1)
          + 'px,0) rotateX(' + (t * 0.16).toFixed(2) + 'deg) rotateZ(' + (t * 0.05).toFixed(2) + 'deg)';
        it.el.style.boxShadow = parts.join(',');
        it.el.style.filter = 'brightness(' + (1 - 0.16 * (t / MAX_LAYER)).toFixed(2) + ')';
      } catch (e) { /* noop */ }
    }
    if (hint) {
      hint.style.display = 'block';
      hint.textContent = '等轴测 · 厚度 ' + Math.round(t) + 'px · ' + items.length + ' 件同时挤出';
    }
  }

  function flatten(animate) {
    for (var i = 0; i < items.length; i += 1) {
      var it = items[i];
      if (!it.el.isConnected) continue;
      try {
        if (animate) {
          it.el.style.transition = 'transform .3s cubic-bezier(.2,.8,.3,1), box-shadow .3s, filter .3s';
          it.el.style.transform = '';
          it.el.style.boxShadow = '';
          it.el.style.filter = '';
        } else {
          U.put(it.el, it.saved);
        }
      } catch (e) { /* noop */ }
    }
    thick = 0;
    if (hint) hint.style.display = 'none';
  }

  function restoreAll() {
    if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = 0; }
    for (var i = 0; i < items.length; i += 1) {
      try { if (items[i].el.isConnected) U.put(items[i].el, items[i].saved); } catch (e) { /* noop */ }
    }
    items = [];
    thick = 0;
    if (hint) hint.style.display = 'none';
  }

  function onDown(e) {
    if (e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    var el = t.closest(SEL);
    if (!el || U.skip(el)) return;
    var r;
    try { r = el.getBoundingClientRect(); } catch (err) { return; }
    if (r.width < 40 || r.height < 24) return;
    ensure();
    restoreAll();
    items = collect(el);
    if (!items.length) return;
    dragging = true;
    sx = e.clientX;
    sy = e.clientY;
    thick = 0;
    try { document.documentElement.style.userSelect = 'none'; } catch (e0) { /* noop */ }
  }

  function onMove(e) {
    if (!dragging) return;
    var dx = Math.max(0, e.clientX - sx);
    var dy = Math.max(0, e.clientY - sy);
    if (dx < 4 && dy < 4) return;
    var t = U.clamp((dx + dy) / 5, 0, MAX_LAYER);
    if (Math.abs(t - thick) < 1.2) return;
    thick = t;
    extrude(t);
  }

  function onUp() {
    if (!dragging) return;
    dragging = false;
    try { document.documentElement.style.userSelect = ''; } catch (e0) { /* noop */ }
    if (!items.length) return;
    flatten(true);
    releaseTimer = setTimeout(function () {
      releaseTimer = 0;
      restoreAll();
    }, 340);
  }

  function onDragStart(e) { if (dragging) { try { e.preventDefault(); } catch (err) { /* noop */ } } }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('blur', function () { dragging = false; restoreAll(); });
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('pointercancel', onUp, true);
    document.removeEventListener('dragstart', onDragStart, true);
    dragging = false;
    try { document.documentElement.style.userSelect = ''; } catch (e0) { /* noop */ }
    restoreAll();
    if (layer) { U.kill(layer); layer = null; hint = null; }
  }

  window.FX.register('cursor', 'ux-isometric', {
    name: '等轴测',
    note: '按住往右下拖，平面卡片当场被挤出厚度变成等轴测',
    icon: '⬒',
  }, { mount: mount, unmount: unmount });
})();
