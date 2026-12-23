/**
 * bubblesort.js —— ux-bubblesort 冒泡排序
 *
 * 交互：指针停在一个有 2~16 个同级子元素的容器上 → 真的开始冒泡排序：
 * 两两比较高亮，该换位就 insertBefore 换（DOM 顺序真的变了），位移用 FLIP 补间，
 * 顶部显示比较/交换次数；点「还原」或离开，按记下来的原索引逐个 insertBefore 放回去。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-cards,.kb-toc-list,.kb-stats,.kb-examples,.kb-read-foot,.kb-pager,'
    + '.cards,.list,.grid,section,article,ul,ol,main';
  var MAX_KIDS = 16;
  var TICK = 240;
  var HOVER_GAP = 130;

  var alive = false;
  var layer = null;
  var badge = null;
  var btn = null;
  var host = null;
  var hostElRef = null;
  var hostSaved = null;
  var orig = [];            // 原始子元素顺序
  var kids = [];            // 当前排序中的子元素
  var keyMap = null;        // WeakMap: 子元素 -> 排序键
  var coolHost = null;      // 刚排过的容器，4s 内不重排
  var coolAt = 0;
  var i = 0, j = 0;
  var compares = 0, swaps = 0;
  var timer = 0;
  var doneTimer = 0;
  var lastAt = 0;
  var pendTimer = 0;
  var px = -9999, py = -9999;
  var running = false;
  var flipped = [];

  var CSS = [
    '.fxc-bs-badge{position:absolute;left:0;top:0;padding:2px 9px;border-radius:3px;white-space:nowrap;',
    'font:11px/1.6 var(--font-mono,monospace);color:#071a12;background:linear-gradient(180deg,#a9f0c6,#4fd08a);',
    'box-shadow:0 4px 14px rgba(0,0,0,.35);}',
    '.fxc-bs-btn{position:absolute;left:0;top:0;padding:2px 9px;border-radius:3px;cursor:pointer;',
    'pointer-events:auto !important;font:11px/1.6 var(--font-mono,monospace);color:#f4f7fb;',
    'background:rgba(20,26,34,.92);border:1px solid rgba(150,200,240,.4);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-bs-css', CSS);
    layer = U.layer('bubblesort');
    badge = document.createElement('div');
    badge.className = 'fxc-bs-badge';
    badge.style.display = 'none';
    layer.appendChild(badge);
    btn = document.createElement('div');
    btn.className = 'fxc-bs-btn';
    btn.textContent = '↩ 还原';
    btn.style.display = 'none';
    btn.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      stopSort(true);
    });
    layer.appendChild(btn);
  }

  function keyOf(el) {
    var t = (el.textContent || '').trim();
    var r;
    try { r = el.getBoundingClientRect(); } catch (e) { r = { width: 0, height: 0 }; }
    return { len: t.length, area: r.width * r.height, w: r.width, h: r.height };
  }

  function flash(el) {
    try {
      el.style.transition = 'outline-color .12s';
      el.style.outline = '2px solid rgba(80,230,150,.85)';
      el.style.outlineOffset = '-2px';
    } catch (e) { /* noop */ }
  }

  function unflash(el) {
    try {
      el.style.outline = '';
      el.style.outlineOffset = '';
    } catch (e) { /* noop */ }
  }

  /* FLIP：交换前后各记一次 rect，反推位移后归零 */
  function record() {
    return kids.map(function (el) {
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { r = { left: 0, top: 0 }; }
      return { el: el, left: r.left, top: r.top };
    });
  }

  function flip(before) {
    for (var k = 0; k < before.length; k += 1) {
      var b = before[k];
      var el = b.el;
      if (!el.isConnected) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      var dx = b.left - r.left;
      var dy = b.top - r.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      try {
        el.style.transition = 'none';
        el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
        void el.offsetWidth;
        el.style.transition = 'transform .22s cubic-bezier(.2,.8,.3,1)';
        el.style.transform = '';
      } catch (e2) { /* noop */ }
      flipped.push(el);
    }
  }

  function paintBadge() {
    if (!badge || !host) return;
    var r = host.getBoundingClientRect();
    badge.style.display = 'block';
    badge.innerHTML = '冒泡排序 · 比较 <b>' + compares + '</b> · 交换 <b>' + swaps + '</b>';
    badge.style.transform = 'translate3d(' + Math.round(U.clamp(r.left, 6, window.innerWidth - 250)) + 'px,'
      + Math.round(U.clamp(r.top - 26, 4, window.innerHeight - 28)) + 'px,0)';
    if (btn) {
      btn.style.display = 'block';
      btn.style.transform = 'translate3d(' + Math.round(U.clamp(r.left + Math.min(r.width - 66, 214), 6, window.innerWidth - 72)) + 'px,'
        + Math.round(U.clamp(r.top - 26, 4, window.innerHeight - 28)) + 'px,0)';
    }
  }

  function tick() {
    if (!running || !alive) return;
    if (!host || !host.isConnected) { stopSort(true); return; }
    if (kids.length < 2) { finish(); return; }

    if (j >= kids.length - 1 - i) { i += 1; j = 0; }
    if (i >= kids.length - 1) { finish(); return; }

    var a = kids[j], b = kids[j + 1];
    var ka = keyMap.get(a) || keyOf(a);
    var kb = keyMap.get(b) || keyOf(b);
    compares += 1;
    flash(a); flash(b);

    var before = record();
    if (ka.area < kb.area) {                  /* 用面积当排序键：小的往前冒 */
      try {
        host.insertBefore(b, a);              /* 真实 DOM 顺序改变 */
      } catch (e) { /* noop */ }
      var tmp = kids[j]; kids[j] = kids[j + 1]; kids[j + 1] = tmp;
      swaps += 1;
    }
    flip(before);
    paintBadge();
    j += 1;

    timer = setTimeout(function () {
      unflash(a); unflash(b);
      tick();
    }, TICK);
  }

  function finish() {
    running = false;
    if (timer) { clearTimeout(timer); timer = 0; }
    if (badge) badge.innerHTML = '已排好序 · 比较 <b>' + compares + '</b> · 交换 <b>' + swaps + '</b>';
    doneTimer = setTimeout(function () { stopSort(true); }, 2600);
  }

  function stopSort(restore) {
    running = false;
    if (timer) { clearTimeout(timer); timer = 0; }
    if (doneTimer) { clearTimeout(doneTimer); doneTimer = 0; }
    for (var f = 0; f < flipped.length; f += 1) {
      try { flipped[f].style.transition = ''; flipped[f].style.transform = ''; } catch (e) { /* noop */ }
    }
    flipped = [];
    if (badge) badge.style.display = 'none';
    if (btn) btn.style.display = 'none';

    if (host && host.isConnected) {
      for (var k = 0; k < kids.length; k += 1) {
        try { unflash(kids[k]); kids[k].style.transition = ''; kids[k].style.transform = ''; } catch (e2) { /* noop */ }
      }
      if (restore && orig.length) {
        for (var i2 = 0; i2 < orig.length; i2 += 1) {
          try { if (orig[i2].isConnected) host.appendChild(orig[i2]); } catch (e3) { /* noop */ }
        }
      }
      try { U.put(host, hostSaved); } catch (e4) { /* noop */ }
    }
    if (restore && hostElRef) { coolHost = hostElRef; coolAt = performance.now(); }
    host = null;
    hostSaved = null;
    orig = [];
    kids = [];
    keyMap = null;
    i = 0; j = 0; compares = 0; swaps = 0;
  }

  function startSort(hostEl) {
    if (!hostEl || hostEl === host || !hostEl.isConnected) return;
    if (running) stopSort(true);
    ensure();

    var children = [];
    for (var c = 0; c < hostEl.children.length; c += 1) {
      var el = hostEl.children[c];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 16 || r.height < 10) continue;
      children.push(el);
    }
    if (children.length < 2 || children.length > MAX_KIDS) return;

    host = hostEl;
    hostElRef = hostEl;
    hostSaved = U.grab(host, ['cursor', 'transition']);
    orig = children.slice();
    kids = children.slice();
    keyMap = new WeakMap();
    kids.forEach(function (el) { keyMap.set(el, keyOf(el)); });
    i = 0; j = 0; compares = 0; swaps = 0;
    running = true;
    paintBadge();
    timer = setTimeout(tick, 200);
  }

  function probe() {
    if (!document.elementsFromPoint) return;
    var stack = document.elementsFromPoint(px, py);
    for (var i2 = 0; i2 < stack.length; i2 += 1) {
      var el = stack[i2];
      if (U.skip(el)) continue;
      var h = el.closest ? el.closest(CONTAINER) : null;
      if (!h || U.skip(h)) continue;
      if (h.children.length < 2 || h.children.length > MAX_KIDS) continue;
      var r;
      try { r = h.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 120 || r.height < 30) continue;
      if (h !== host) {
        if (h === coolHost && performance.now() - coolAt < 4000) return;
        startSort(h);
      }
      return;
    }
    if (host) stopSort(true);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var now = performance.now();
    if (now - lastAt < HOVER_GAP) {
      if (!pendTimer) {
        pendTimer = setTimeout(function () { pendTimer = 0; lastAt = performance.now(); try { probe(); } catch (err) { /* noop */ } }, HOVER_GAP - (now - lastAt));
      }
      return;
    }
    lastAt = now;
    try { probe(); } catch (err2) { /* noop */ }
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', function () { if (host) stopSort(true); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && host) stopSort(true); });
    window.addEventListener('blur', function () { if (host) stopSort(true); });
  }

  function unmount() {
    alive = false;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    document.removeEventListener('pointermove', onMove);
    stopSort(true);
    if (layer) { U.kill(layer); layer = null; badge = null; btn = null; }
  }

  window.FX.register('cursor', 'ux-bubblesort', {
    name: '冒泡排序',
    note: '悬停一个列表，它自己开始冒泡排序，每次交换你都看得见',
    icon: '⇅',
  }, { mount: mount, unmount: unmount });
})();
