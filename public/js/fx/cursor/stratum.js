/**
 * stratum.js —— ux-stratum 地层剖面
 *
 * 交互：指针停在哪里，就把指针下这一摞（最多 8 层）逐层向左上错开 14px、缩到 0.988，
 * 每层加一道投影做出「层间厚度」；右侧窄栏列出 L1/L2… 的 tag.class 与 z-index。
 * 移开后由下往上 400ms 落回原位。只改 transform / boxShadow，不动 z-index。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var MAX_LAYER = 8;
  var MAX_KIDS = 4;        // 每层最多带 4 个直接子元素
  var STEP = 14;
  var HOVER_DELAY = 90;    // pointermove 节流

  var layer = null;
  var alive = false;
  var raf = 0;
  var flushRaf = 0;
  var panel = null;
  var list = null;
  var badge = null;
  var rows = [];           // { el, saved, depth }
  var layers = [];         // 仅层本身，给右侧窄栏用
  var queue = new Map();
  var curSig = '';
  var lastAt = 0;
  var pendTimer = 0;
  var restoreTimers = [];
  var px = -9999, py = -9999;
  var hasPtr = false;

  var CSS = [
    '.fxc-st-panel{position:absolute;right:8px;top:0;width:172px;padding:8px 9px;border-radius:8px;',
    'background:rgba(12,14,20,.86);border:1px solid rgba(214,176,120,.28);color:#e9dfc9;',
    'font:11px/1.65 var(--font-mono,monospace);box-shadow:0 10px 30px rgba(0,0,0,.45);}',
    '.fxc-st-h{display:flex;justify-content:space-between;color:#d6b078;letter-spacing:.08em;margin-bottom:4px;}',
    '.fxc-st-row{display:flex;gap:5px;align-items:baseline;white-space:nowrap;overflow:hidden;}',
    '.fxc-st-row i{flex:0 0 auto;font-style:normal;color:#8d7b5c;}',
    '.fxc-st-row b{flex:1 1 auto;font-weight:500;overflow:hidden;text-overflow:ellipsis;}',
    '.fxc-st-row s{flex:0 0 auto;text-decoration:none;color:#7f8a99;font-size:10px;}',
    '.fxc-st-badge{position:absolute;left:0;top:0;padding:1px 5px;border-radius:3px;',
    'background:rgba(214,176,120,.92);color:#20180c;font:10px/1.5 var(--font-mono,monospace);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-st-css', CSS);
    layer = U.layer('stratum');
    panel = document.createElement('div');
    panel.className = 'fxc-st-panel';
    panel.style.display = 'none';
    list = document.createElement('div');
    panel.appendChild(list);
    badge = document.createElement('div');
    badge.className = 'fxc-st-badge';
    badge.style.display = 'none';
    layer.appendChild(panel);
    layer.appendChild(badge);
  }

  function labelOf(el) {
    var cls = (typeof el.className === 'string' && el.className) ? el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + (cls ? '.' + cls : '');
  }

  function zOf(el) {
    try {
      var cs = getComputedStyle(el);
      var z = cs.zIndex;
      var pos = cs.position;
      if (z === 'auto') return pos === 'static' ? 'z-auto' : 'z-auto/' + pos;
      return 'z' + z;
    } catch (e) { return 'z?'; }
  }

  function scheduleFlush() {
    if (flushRaf) return;
    flushRaf = requestAnimationFrame(flush);
  }

  function flush() {
    flushRaf = 0;
    var done = [];
    queue.forEach(function (v, el) { if (done.length < 40) done.push([el, v]); });
    for (var i = 0; i < done.length; i += 1) {
      var el = done[i][0], v = done[i][1];
      queue.delete(el);
      try {
        if (!el.isConnected) continue;
        el.style.transform = v.t;
        el.style.boxShadow = v.s;
        el.style.transition = v.tr;
      } catch (e) { /* noop */ }
    }
    if (queue.size) scheduleFlush();
  }

  function clearTimers() {
    for (var i = 0; i < restoreTimers.length; i += 1) clearTimeout(restoreTimers[i]);
    restoreTimers = [];
  }

  function release(instant) {
    clearTimers();
    if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
    queue.clear();
    for (var i = 0; i < rows.length; i += 1) {
      (function (row, order) {
        var el = row.el;
        if (!el || !el.isConnected) { return; }
        if (instant) { U.put(el, row.saved); return; }
        var delay = order * 40;             // 由下往上落回
        var timer = setTimeout(function () {
          try {
            el.style.transition = 'transform .4s cubic-bezier(.22,.78,.3,1), box-shadow .4s';
            el.style.transform = row.saved.transform || '';
            el.style.boxShadow = row.saved.boxShadow || '';
          } catch (e) { /* noop */ }
          var t2 = setTimeout(function () {
            try { U.put(el, row.saved); } catch (e2) { /* noop */ }
          }, 420);
          restoreTimers.push(t2);
        }, delay);
        restoreTimers.push(timer);
      }(rows[i], rows.length - 1 - i));
    }
    rows = [];
    layers = [];
    curSig = '';
    if (panel) panel.style.display = 'none';
    if (badge) badge.style.display = 'none';
  }

  function build(x, y) {
    if (!document.elementsFromPoint) return;
    var stack = document.elementsFromPoint(x, y);
    var chosen = [];
    for (var i = 0; i < stack.length && chosen.length < MAX_LAYER; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      if (U.isBackdrop(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 30 || r.height < 14) continue;
      var cs;
      try { cs = getComputedStyle(el); } catch (e2) { continue; }
      if (cs.display === 'inline') continue;
      chosen.push({ el: el, r: r });
    }
    if (!chosen.length) return;

    release(true);
    ensure();

    var sig = chosen.map(function (o) { return labelOf(o.el); }).join('>') + '@' + Math.round(x / 40);
    if (sig === curSig) { paintPanel(x, y); return; }
    curSig = sig;

    var depth = 0;
    for (var k = chosen.length - 1; k >= 0; k -= 1) {   // 从最外层往下编号
      var item = chosen[k];
      var el = item.el;
      var saved = U.grab(el, ['transform', 'boxShadow', 'transition', 'willChange']);
      depth += 1;
      var d = depth;                 // 1 = 最外层
      var off = -STEP * (d - 1);
      var sc = 1 - 0.012 * (d - 1);
      rows.push({ el: el, saved: saved, depth: d });
      layers.push({ el: el, depth: d });
      queue.set(el, {
        tr: 'transform .22s cubic-bezier(.2,.8,.3,1), box-shadow .22s',
        t: 'translate3d(' + off + 'px,' + off + 'px,0) scale(' + sc.toFixed(3) + ')',
        s: '0 ' + (2 + d * 2) + 'px ' + (6 + d * 3) + 'px rgba(0,0,0,.22), 0 1px 0 rgba(255,255,255,.06) inset',
      });
      /* 直接子元素再摊开一点，做出「一层里还有碎石」的厚度 */
      var kids = el.children;
      var taken = 0;
      for (var c = 0; c < kids.length && taken < MAX_KIDS; c += 1) {
        var kid = kids[c];
        if (U.skip(kid)) continue;
        var kr;
        try { kr = kid.getBoundingClientRect(); } catch (e3) { continue; }
        if (kr.width < 16 || kr.height < 8) continue;
        var kidSaved = U.grab(kid, ['transform', 'transition', 'willChange']);
        rows.push({ el: kid, saved: kidSaved, depth: d });
        queue.set(kid, {
          tr: 'transform .24s cubic-bezier(.2,.8,.3,1) ' + (taken * 12) + 'ms',
          t: 'translate3d(' + (-STEP * 0.5) + 'px,' + (-STEP * 0.5) + 'px,0)',
          s: '',
        });
        taken += 1;
      }
    }
    scheduleFlush();
    paintPanel(x, y);
  }

  function paintPanel(x, y) {
    if (!panel || !layers.length) return;
    var html = '<div class="fxc-st-h"><span>地层剖面</span><span>' + layers.length + ' 层</span></div>';
    for (var i = 0; i < layers.length; i += 1) {
      var o = layers[i];
      if (!o.el || !o.el.isConnected) continue;
      html += '<div class="fxc-st-row"><i>L' + o.depth + '</i><b>' + labelOf(o.el) + '</b><s>'
        + zOf(o.el) + '</s></div>';
    }
    list.innerHTML = html;
    panel.style.display = 'block';
    panel.style.transform = 'translate3d(0,' + U.clamp(y - 40, 8, window.innerHeight - 190) + 'px,0)';
    if (badge) {
      badge.style.display = 'block';
      badge.textContent = 'L1..L' + layers.length + ' · 每层 −14px / ×0.988';
      badge.style.transform = 'translate3d(' + U.clamp(x + 14, 4, window.innerWidth - 190) + 'px,'
        + U.clamp(y + 12, 6, window.innerHeight - 24) + 'px,0)';
    }
  }

  function tryBuild() {
    try { build(px, py); } catch (err) { release(true); }
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    hasPtr = true;
    var now = performance.now();
    if (now - lastAt < HOVER_DELAY) {
      if (!pendTimer) {
        pendTimer = setTimeout(function () { pendTimer = 0; lastAt = performance.now(); tryBuild(); }, HOVER_DELAY - (now - lastAt));
      }
      return;
    }
    lastAt = now;
    tryBuild();
  }

  function onLeave() {
    hasPtr = false;
    if (rows.length) release(false);
  }

  function loop() {
    if (!alive) return;
    if (hasPtr && rows.length) {
      if (panel) panel.style.display = 'block';
    }
    raf = requestAnimationFrame(loop);
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', onLeave, { passive: true });
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (flushRaf) cancelAnimationFrame(flushRaf);
    flushRaf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', onLeave);
    clearTimers();
    queue.clear();
    for (var i = 0; i < rows.length; i += 1) {
      var el = rows[i].el;
      if (el) U.put(el, rows[i].saved);
    }
    rows = [];
    layers = [];
    if (layer) { U.kill(layer); layer = null; panel = null; list = null; badge = null; }
  }

  window.FX.register('cursor', 'ux-stratum', {
    name: '地层剖面',
    note: '指针一停，脚下这一摞就被逐层错开摊成剖面，右侧标出层级',
    icon: '≡',
  }, { mount: mount, unmount: unmount });
})();
