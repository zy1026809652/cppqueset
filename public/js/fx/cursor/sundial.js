/**
 * sundial.js —— ux-sundial 日晷投影
 *
 * 交互：点一下把太阳钉在指针处 → 视口内元素（≤120 个）同时朝背光方向投出斜投影、
 * 受光面提亮背光面压暗；移动指针就是移动太阳，影子 100ms 节流跟着转；
 * 再点一下「日落」，影子 400ms 缩没并全部还原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = [
    'main .kb-card', '.kb-cards', '.kb-module-title', '.kb-hero p', '.kb-toc-item',
    'h1', 'h2', 'h3', 'p', 'li', 'button', '.btn', '.panel', '.badge', '.kb-story',
    '.kb-examples', '.kb-notes', '.kb-pitfalls', '.kb-spec-row', 'summary', 'details',
  ].join(',');
  var MAX = 120;
  var MOVE_GAP = 100;

  var alive = false;
  var layer = null;
  var sun = null;
  var tip = null;
  var active = false;
  var targets = [];
  var queue = new Map();
  var flushRaf = 0;
  var sunX = 0, sunY = 0;
  var lastAt = 0;
  var setTimer = 0;
  var sunsetTimer = 0;

  var CSS = [
    '.fxc-su-sun{position:absolute;left:0;top:0;width:150px;height:150px;margin:-75px 0 0 -75px;border-radius:50%;',
    'background:radial-gradient(circle,rgba(255,236,170,.92),rgba(255,190,90,.42) 34%,rgba(255,150,60,.10) 62%,rgba(255,150,60,0) 72%);',
    'mix-blend-mode:screen;pointer-events:none;}',
    '.fxc-su-tip{position:absolute;left:0;top:0;padding:2px 8px;border-radius:3px;white-space:nowrap;',
    'font:11px/1.6 var(--font-mono,monospace);color:#241806;background:rgba(255,226,150,.94);',
    'box-shadow:0 4px 14px rgba(0,0,0,.35);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-su-css', CSS);
    layer = U.layer('sundial');
    sun = document.createElement('div');
    sun.className = 'fxc-su-sun';
    sun.style.display = 'none';
    layer.appendChild(sun);
    tip = document.createElement('div');
    tip.className = 'fxc-su-tip';
    tip.style.display = 'none';
    layer.appendChild(tip);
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
        if (v.restore) { U.put(el, v.saved); continue; }
        el.style.transition = v.tr;
        el.style.boxShadow = v.s;
        el.style.filter = v.f;
      } catch (e) { /* noop */ }
    }
    if (queue.size) scheduleFlush();
  }

  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var vw = window.innerWidth, vh = window.innerHeight;
    var list = [];
    for (var i = 0; i < nodes.length && list.length < MAX; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 24 || r.height < 12) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (r.width * r.height > vw * vh * 0.6) continue;
      try { if (getComputedStyle(el).display === 'inline') continue; } catch (e2) { continue; }
      list.push({ el: el, r: r, saved: U.grab(el, ['boxShadow', 'filter', 'transition']) });
    }
    return list;
  }

  function castLight() {
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    for (var i = 0; i < targets.length; i += 1) {
      var t = targets[i];
      var el = t.el;
      if (!el || !el.isConnected) continue;
      var cx = t.r.left + t.r.width / 2;
      var cy = t.r.top + t.r.height / 2;
      var dx = cx - sunX;
      var dy = cy - sunY;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / dist, uy = dy / dist;
      var len = U.clamp(dist / 14, 5, 30);
      var blur = U.clamp(len * 0.5, 3, 18);
      /* 背光方向拉长、受光侧压暗（越近太阳越亮） */
      var lit = U.clamp(1 - dist / (Math.max(vw, vh) * 0.9), 0, 1);
      queue.set(el, {
        tr: 'box-shadow .18s linear, filter .18s linear',
        s: (ux * len).toFixed(1) + 'px ' + (uy * len).toFixed(1) + 'px ' + blur.toFixed(1) + 'px '
          + 'rgba(0,0,0,' + (0.18 + 0.28 * (1 - lit)).toFixed(2) + ')',
        f: 'brightness(' + (0.82 + 0.5 * lit).toFixed(2) + ') contrast(' + (1 + 0.12 * lit).toFixed(2) + ')',
      });
    }
    scheduleFlush();
  }

  function placeSun() {
    if (!sun) return;
    sun.style.display = 'block';
    sun.style.transform = 'translate3d(' + sunX + 'px,' + sunY + 'px,0)';
    if (tip && active) {
      tip.style.display = 'block';
      tip.textContent = '太阳 (' + Math.round(sunX) + ',' + Math.round(sunY) + ') · ' + targets.length + ' 个物体投影';
      tip.style.transform = 'translate3d(' + U.clamp(sunX + 16, 4, window.innerWidth - 240) + 'px,'
        + U.clamp(sunY + 14, 4, window.innerHeight - 26) + 'px,0)';
    }
  }

  function noon() {
    ensure();
    if (!targets.length) targets = collect();
    active = true;
    placeSun();
    castLight();
    clearTimeout(setTimer);
    setTimer = setTimeout(function () { if (active) castLight(); }, 60);
  }

  function sunset() {
    active = false;
    clearTimeout(setTimer);
    if (!targets.length) { if (sun) sun.style.display = 'none'; if (tip) tip.style.display = 'none'; return; }
    for (var i = 0; i < targets.length; i += 1) {
      var t = targets[i];
      if (!t.el || !t.el.isConnected) continue;
      queue.set(t.el, { tr: 'box-shadow .4s ease, filter .4s ease', s: '', f: '' });
    }
    scheduleFlush();
    if (sun) { sun.style.transition = 'opacity .4s'; sun.style.opacity = '0'; }
    if (tip) tip.style.display = 'none';
    clearTimeout(sunsetTimer);
    sunsetTimer = setTimeout(function () {
      for (var i = 0; i < targets.length; i += 1) {
        try { if (targets[i].el.isConnected) U.put(targets[i].el, targets[i].saved); } catch (e) { /* noop */ }
      }
      targets = [];
      if (sun) { sun.style.display = 'none'; sun.style.opacity = '1'; }
    }, 430);
  }

  function resetAll() {
    active = false;
    clearTimeout(setTimer);
    clearTimeout(sunsetTimer);
    if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
    queue.clear();
    for (var i = 0; i < targets.length; i += 1) {
      try { if (targets[i].el.isConnected) U.put(targets[i].el, targets[i].saved); } catch (e) { /* noop */ }
    }
    targets = [];
    if (sun) { sun.style.display = 'none'; }
    if (tip) tip.style.display = 'none';
  }

  function onDown(e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    if (active) { sunset(); return; }
    sunX = e.clientX;
    sunY = e.clientY;
    noon();
  }

  function onMove(e) {
    if (!active) return;
    var now = performance.now();
    if (now - lastAt < MOVE_GAP) return;
    lastAt = now;
    sunX = e.clientX;
    sunY = e.clientY;
    placeSun();
    castLight();
  }

  function onScroll() { if (active) { targets = collect(); castLight(); } }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    resetAll();
    if (layer) { U.kill(layer); layer = null; sun = null; tip = null; }
  }

  window.FX.register('cursor', 'ux-sundial', {
    name: '日晷投影',
    note: '太阳由你钉在页面上，整页的影子跟着指针转',
    icon: '☀',
  }, { mount: mount, unmount: unmount });
})();
