/**
 * faultline.js —— ux-faultline 断层带
 *
 * 交互：在页面上按住左键横向拖（拖动 >10px 才生效，不抢点击）→ 页面沿指针处裂开，
 * 裂缝左右两侧的全部卡片/标题/按钮按「离断层远近」反向错动（近 90px、远 0）、
 * 近侧压暗发红，中间留一道黑缝；松手后 1.2s 内带余震衰减回弹归位。
 * 只改 transform / filter，走合成层；滚动、卸载立刻全量还原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = [
    'main .kb-card', '.kb-cards', '.kb-module-title', '.kb-module-head', '.kb-card-title',
    '.kb-card-hook', '.kb-hero p', '.kb-hero h1', '.kb-toc-item', '.kb-read-head',
    'h1', 'h2', 'h3', 'p', 'ul', 'ol', 'li', 'button', '.btn', '.panel', '.badge',
    'summary', 'details', '.kb-story', '.kb-examples', '.kb-notes', '.kb-pitfalls',
    '.kb-back', '.kb-pager a', '.kb-read-foot', '.kb-spec-row',
  ].join(',');

  var MAX = 160;
  var RANGE = 900;          // 位移衰减距离：超过这个水平距离就完全不动
  var PEAK = 90;            // 贴近断层处的最大位移

  var layer = null;
  var seam = null;
  var tip = null;
  var alive = false;
  var flushRaf = 0;
  var targets = [];
  var queue = new Map();     // el -> {t,f} 待写样式（每帧最多 40 条）
  var mode = 0;              // 0 空闲 / 1 拖动 / 2 回弹
  var springTimer = 0;
  var lx = 0, ly = 0, curX = 0, curY = 0;
  var down = false, dragging = false, sx = 0, sy = 0;
  var lastMove = 0;
  var touchedHtml = false;

  var CSS = [
    '.fxc-fl-seam{position:absolute;left:0;top:0;width:3px;margin-left:-1.5px;height:100vh;',
    'background:linear-gradient(180deg,rgba(0,0,0,0),#05060a 10%,#0b0704 50%,#05060a 90%,rgba(0,0,0,0));',
    'box-shadow:-16px 0 30px 8px rgba(0,0,0,.80),16px 0 30px 8px rgba(0,0,0,.80),0 0 60px rgba(255,80,30,.30);',
    'transform-origin:50% 50%;}',
    '.fxc-fl-tip{position:absolute;left:0;top:0;padding:3px 8px;font:11px/1.5 var(--font-mono,monospace);',
    'color:#ffd9c2;background:rgba(26,9,5,.88);border:1px solid rgba(255,110,60,.5);border-radius:3px;',
    'white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,.5);}',
    '.fxc-fl-tip em{font-style:normal;color:#ff7a3c;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-fl-css', CSS);
    layer = U.layer('faultline');
    seam = document.createElement('div');
    seam.className = 'fxc-fl-seam';
    tip = document.createElement('div');
    tip.className = 'fxc-fl-tip';
    layer.appendChild(seam);
    layer.appendChild(tip);
  }

  /* 只收一次快照，之后靠 cx 重算 —— 不再逐帧读 rect */
  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var list = [];
    var vw = window.innerWidth, vh = window.innerHeight;
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 24 || r.height < 10) continue;
      if (r.right < 0 || r.left > vw || r.bottom < 0 || r.top > vh) continue;
      if (r.width * r.height > vw * vh * 0.55) continue;   // 整屏背景不参与
      try { if (getComputedStyle(el).display === 'inline') continue; } catch (e2) { continue; }
      list.push({ el: el, r: r, area: r.width * r.height });
    }
    list.sort(function (a, b) { return b.area - a.area; });
    list = list.slice(0, MAX);
    targets = list.map(function (o) {
      return {
        el: o.el,
        saved: U.grab(o.el, ['transform', 'filter', 'willChange', 'transition']),
        cx: o.r.left + o.r.width / 2,
        cy: o.r.top + o.r.height / 2,
        w: o.r.width,
        h: o.r.height,
      };
    });
  }

  function scheduleFlush() {
    if (flushRaf) return;
    flushRaf = requestAnimationFrame(flush);
  }

  /* 单帧最多 40 次 DOM 写入 */
  function flush() {
    flushRaf = 0;
    var n = 0;
    var done = [];
    queue.forEach(function (v, el) { if (done.length < 40) done.push([el, v]); });
    for (var i = 0; i < done.length; i += 1) {
      var el = done[i][0], v = done[i][1];
      try {
        if (!el.isConnected) { queue.delete(el); continue; }
        if (v.tr !== undefined) el.style.transition = v.tr;
        el.style.transform = v.t;
        el.style.filter = v.f;
      } catch (e) { /* 元素已经不可写 */ }
      queue.delete(el);
      n += 1;
    }
    if (queue.size) scheduleFlush();
    return n;
  }

  /** 按当前裂缝位置把所有目标摆一次（ampK: 0~1 的力度） */
  function paint(ampK) {
    var line = curX;
    for (var i = 0; i < targets.length; i += 1) {
      var t = targets[i];
      var el = t.el;
      if (!el.isConnected) continue;
      var dist = Math.abs(t.cx - line);
      var near = 1 - Math.min(1, dist / RANGE);      // 1=贴线, 0=很远
      var f = near * near;
      var side = t.cx < line ? -1 : 1;               // 两侧反向
      var off = side * PEAK * f * ampK;
      var rot = side * 0.6 * f * ampK;
      if (Math.abs(off) < 0.15 && ampK < 0.01) {
        queue.set(el, { t: '', f: '' });
      } else {
        queue.set(el, {
          t: 'translate3d(' + off.toFixed(2) + 'px,0,0) rotate(' + rot.toFixed(3) + 'deg)',
          f: 'brightness(' + (1 - 0.36 * f * ampK).toFixed(3) + ') saturate('
            + (1 + 1.1 * f * ampK).toFixed(3) + ') sepia(' + (0.34 * f * ampK).toFixed(3) + ')',
        });
      }
    }
    scheduleFlush();
  }

  function placeSeam(ampK) {
    if (!seam || !tip) return;
    var tilt = U.clamp((curY - ly) / (Math.abs(curX - lx) + 40) * 6, -3.5, 3.5);
    seam.style.display = 'block';
    seam.style.transform = 'translate3d(' + curX.toFixed(1) + 'px,0,0) rotate(' + tilt.toFixed(2) + 'deg)';
    seam.style.opacity = String(0.55 + 0.45 * ampK);
    tip.style.display = 'block';
    tip.innerHTML = '断层 <em>' + Math.round(PEAK * ampK) + 'px</em> · 侧移 · 余震中';
    tip.style.transform = 'translate3d(' + U.clamp(curX + 12, 4, window.innerWidth - 170).toFixed(0) + 'px,'
      + U.clamp(ly - 34, 6, window.innerHeight - 30).toFixed(0) + 'px,0)';
  }

  function startDrag() {
    dragging = true;
    mode = 1;
    ensure();
    collect();
    if (!targets.length) { dragging = false; mode = 0; return; }
    for (var i = 0; i < targets.length; i += 1) {
      try { targets[i].el.style.willChange = 'transform, filter'; } catch (e) { /* noop */ }
    }
    try {
      document.documentElement.style.userSelect = 'none';
      document.documentElement.style.webkitUserSelect = 'none';
      touchedHtml = true;
    } catch (e2) { /* noop */ }
  }

  function ampNow() {
    var dx = Math.abs(curX - lx);
    return U.clamp(dx / 200, 0, 1);
  }

  function onMove(e) {
    if (!alive) return;
    curX = e.clientX;
    curY = e.clientY;
    if (!down) return;
    if (!dragging) {
      var d = Math.hypot(curX - sx, curY - sy);
      if (d < 10) return;
      lx = sx;
      ly = sy;
      curX = e.clientX;
      startDrag();
      if (!dragging) return;
    }
    var now = performance.now();
    if (now - lastMove < 60) return;             // 节流 60ms
    lastMove = now;
    var k = ampNow();
    paint(k);
    placeSeam(k);
  }

  function onDown(e) {
    if (!alive || e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel')) return;
    down = true;
    dragging = false;
    sx = e.clientX;
    sy = e.clientY;
    curX = e.clientX;
    curY = e.clientY;
    lx = e.clientX;
    ly = e.clientY;
  }

  function releaseHtml() {
    if (!touchedHtml) return;
    touchedHtml = false;
    try {
      document.documentElement.style.userSelect = '';
      document.documentElement.style.webkitUserSelect = '';
    } catch (e) { /* noop */ }
    for (var i = 0; i < targets.length; i += 1) {
      try { targets[i].el.style.willChange = ''; } catch (e2) { /* noop */ }
    }
  }

  /* 松手：交给 CSS 弹簧过渡做 1.15s 回弹（不靠 rAF 逐帧，慢机器也准） */
  function springBack() {
    mode = 2;
    var spring = 'transform 1.15s cubic-bezier(.18,1.28,.34,1), filter .7s ease';
    for (var i = 0; i < targets.length; i += 1) {
      var el = targets[i].el;
      if (!el || !el.isConnected) continue;
      queue.set(el, { t: '', f: '', tr: spring });
    }
    scheduleFlush();
    if (seam) { seam.style.transition = 'opacity .9s ease, transform .9s ease'; seam.style.opacity = '0'; }
    if (tip) tip.innerHTML = '断层 <em>回弹中</em> · 余震 1.15s';
    springTimer = setTimeout(function () {
      if (alive && mode === 2) restoreAll();
    }, 1300);
  }

  function onUp() {
    down = false;
    if (!dragging) return;
    dragging = false;
    releaseHtml();
    springBack();
  }

  function restoreAll() {
    mode = 0;
    if (springTimer) { clearTimeout(springTimer); springTimer = 0; }
    if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
    queue.clear();
    for (var i = 0; i < targets.length; i += 1) {
      var t = targets[i];
      if (t.el && t.el.isConnected) U.put(t.el, t.saved);
      else if (t.el) U.put(t.el, t.saved);
    }
    targets = [];
    if (seam) { seam.style.display = 'none'; seam.style.opacity = '0'; }
    if (tip) tip.style.display = 'none';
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
    window.addEventListener('blur', onUp);
    window.addEventListener('scroll', onScrollReset, { passive: true });
    window.addEventListener('resize', onScrollReset);
  }

  function onScrollReset() {
    if (mode === 2 || dragging) { down = false; dragging = false; releaseHtml(); restoreAll(); }
  }

  function unmount() {
    alive = false;
    if (springTimer) { clearTimeout(springTimer); springTimer = 0; }
    if (flushRaf) cancelAnimationFrame(flushRaf);
    flushRaf = 0;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('pointercancel', onUp, true);
    document.removeEventListener('dragstart', onDragStart, true);
    window.removeEventListener('blur', onUp);
    window.removeEventListener('scroll', onScrollReset);
    window.removeEventListener('resize', onScrollReset);
    down = false;
    dragging = false;
    releaseHtml();
    restoreAll();
    queue.clear();
    if (layer) { U.kill(layer); layer = null; seam = null; tip = null; }
  }

  window.FX.register('cursor', 'ux-faultline', {
    name: '断层带',
    note: '按住横向一拖，整页沿裂缝错开，松手带余震回弹',
    icon: '⛰',
  }, { mount: mount, unmount: unmount });
})();
