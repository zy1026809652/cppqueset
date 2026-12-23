/**
 * slingshot.js —— ux-slingshot 弹弓
 *
 * 交互：按住一张卡片往后拉（拉长、变窄，像橡皮筋）→ 松手沿反方向弹射；
 * 飞行体按 rect 相交撞上路径上 2~8 个卡片（面积当质量分配动量：轻的飞得远、重的只歪一点），
 * 被撞的晃两下回位，飞行体落地 600ms 内归零。速度封顶 1400px/s。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.kb-card,.panel,.card,.btn,button,.kb-examples,.kb-notes,.kb-pitfalls,'
    + '.kb-spec-row,figure,.stat,.badge,.kb-toc-item,.kb-ex-body,.kb-module-head,'
    + '.kb-module-title,.kb-hero p,.kb-read-head,.kb-story p';
  var MAX_VEL = 1400;
  var NEAR = 30;
  var alive = false;
  var raf = 0;
  var pulling = false;
  var flying = false;
  var proj = null;          // { el, saved, x0, y0, x, y, w, h, mass }
  var candidates = [];      // { el, saved, r, mass }
  var hits = [];            // { el, saved, timer }
  var sx = 0, sy = 0;
  var px = 0, py = 0;
  var vx = 0, vy = 0;
  var flightStart = 0;
  var lastFrame = 0;
  var hitCount = 0;
  var hint = null;
  var layer = null;

  var CSS = [
    '.fxc-sg-hint{position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:3px 10px;border-radius:14px;',
    'background:rgba(20,14,6,.86);border:1px solid rgba(240,190,90,.45);color:#f3dfb4;',
    'font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sg-css', CSS);
    layer = U.layer('slingshot');
    hint = document.createElement('div');
    hint.className = 'fxc-sg-hint';
    hint.style.display = 'none';
    layer.appendChild(hint);
  }

  function rectOf(el) {
    try { return el.getBoundingClientRect(); } catch (e) { return null; }
  }

  function collectAround(x, y) {
    var nodes = document.querySelectorAll(SEL);
    var vw = window.innerWidth, vh = window.innerHeight;
    var list = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r = rectOf(el);
      if (!r || r.width < 36 || r.height < 24) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (r.width * r.height > vw * vh * 0.5) continue;
      var d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      if (d > 620) continue;
      list.push({ el: el, r: r, d: d, mass: Math.max(0.25, (r.width * r.height) / 120000) });
    }
    list.sort(function (a, b) { return a.d - b.d; });
    candidates = list.slice(0, NEAR).map(function (o) {
      return { el: o.el, r: o.r, mass: o.mass, saved: U.grab(o.el, ['transform', 'transition', 'boxShadow', 'willChange']) };
    });
  }

  function startDrag(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    var el = t.closest(SEL);
    if (!el || U.skip(el)) return;
    var r = rectOf(el);
    if (!r || r.width < 48 || r.height < 28) return;
    ensure();
    sx = e.clientX;
    sy = e.clientY;
    px = sx;
    py = sy;
    hitCount = 0;
    proj = {
      el: el,
      saved: U.grab(el, ['transform', 'transition', 'boxShadow', 'willChange', 'zIndex']),
      x0: r.left + r.width / 2,
      y0: r.top + r.height / 2,
      w: r.width,
      h: r.height,
      mass: Math.max(0.25, (r.width * r.height) / 120000),
    };
    try {
      el.style.willChange = 'transform';
      el.style.transition = 'none';
      el.style.zIndex = '3';
    } catch (err) { /* noop */ }
    collectAround(sx, sy);
    pulling = true;
    try { document.documentElement.style.userSelect = 'none'; } catch (e0) { /* noop */ }
    if (hint) {
      hint.style.display = 'block';
      hint.textContent = '拉起橡皮筋…周边 ' + candidates.length + ' 个可撞目标';
    }
  }

  function dragTo(e) {
    if (!pulling) return;
    px = e.clientX;
    py = e.clientY;
    var dx = px - sx;
    var dy = py - sy;
    var len = Math.hypot(dx, dy);
    var stretch = U.clamp(len / 420, 0, 0.35);
    try {
      proj.el.style.transform = 'translate3d(' + (-dx * 0.55).toFixed(1) + 'px,' + (-dy * 0.55).toFixed(1)
        + 'px,0) scale(' + (1 + stretch * 0.5).toFixed(3) + ',' + (1 - stretch).toFixed(3) + ')';
    } catch (err) { /* noop */ }
  }

  function release() {
    if (!pulling) return;
    pulling = false;
    try { document.documentElement.style.userSelect = ''; } catch (e0) { /* noop */ }
    var dx = sx - px;
    var dy = sy - py;
    var len = Math.hypot(dx, dy);
    if (len < 14) { resetProj(true); return; }

    var speed = U.clamp(len * 9, 120, MAX_VEL);
    vx = dx / len * speed;
    vy = dy / len * speed;
    flying = true;
    flightStart = performance.now();
    lastFrame = 0;
    proj.x = proj.x0;
    proj.y = proj.y0;
    try { proj.el.style.transition = 'none'; } catch (e) { /* noop */ }
    if (hint) hint.textContent = '弹射！速度 ' + Math.round(speed) + 'px/s';
    raf = requestAnimationFrame(step);
  }

  function step(now) {
    if (!alive || !flying || !proj) return;
    var dt = lastFrame ? U.clamp(now - lastFrame, 8, 48) : 16;
    lastFrame = now;
    proj.x += vx * dt / 1000;
    proj.y += vy * dt / 1000;
    vx *= 0.985;
    vy *= 0.985;

    try {
      proj.el.style.transform = 'translate3d(' + (proj.x - proj.x0).toFixed(1) + 'px,'
        + (proj.y - proj.y0).toFixed(1) + 'px,0) rotate(' + (vx / 90).toFixed(2) + 'deg)';
      proj.el.style.boxShadow = '0 18px 34px rgba(0,0,0,.32)';
    } catch (e) { /* noop */ }

    var pr = { left: proj.x - proj.w / 2, top: proj.y - proj.h / 2, right: proj.x + proj.w / 2, bottom: proj.y + proj.h / 2 };
    for (var i = 0; i < candidates.length; i += 1) {
      var c = candidates[i];
      if (c.hit) continue;
      if (!c.el.isConnected) continue;
      var r = c.r;
      if (pr.right < r.left || pr.left > r.right || pr.bottom < r.top || pr.top > r.bottom) continue;
      c.hit = true;
      hitCount += 1;
      knock(c, vx, vy);
      vx *= 0.72;
      vy *= 0.72;
    }

    if (now - flightStart > 760 || Math.hypot(vx, vy) < 40
      || proj.x < -160 || proj.x > window.innerWidth + 160
      || proj.y < -160 || proj.y > window.innerHeight + 160) {
      land();
      return;
    }
    raf = requestAnimationFrame(step);
  }

  function knock(c, cvx, cvy) {
    var el = c.el;
    var share = U.clamp(1 / (c.mass * 1.6), 0.18, 1);
    var dx = U.clamp(cvx * 0.018 * share, -90, 90);
    var dy = U.clamp(cvy * 0.018 * share, -70, 70);
    var rot = U.clamp(dx / 6, -12, 12);
    try {
      el.style.willChange = 'transform';
      el.style.transition = 'transform .16s cubic-bezier(.2,.8,.3,1)';
      el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) rotate(' + rot.toFixed(1) + 'deg)';
    } catch (e) { /* noop */ }
    var timer = setTimeout(function () {
      try {
        if (!el.isConnected) return;
        el.style.transition = 'transform .5s cubic-bezier(.3,1.5,.5,1)';
        el.style.transform = '';
      } catch (e2) { /* noop */ }
      var t2 = setTimeout(function () {
        try { if (el.isConnected) U.put(el, c.saved); } catch (e3) { /* noop */ }
      }, 520);
      hits.push({ el: el, timer: t2 });
    }, 190);
    hits.push({ el: el, timer: timer });
  }

  function land() {
    flying = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (!proj) return;
    try {
      proj.el.style.transition = 'transform .55s cubic-bezier(.3,1.4,.5,1), box-shadow .5s';
      proj.el.style.transform = '';
      proj.el.style.boxShadow = proj.saved.boxShadow || '';
    } catch (e) { /* noop */ }
    var timer = setTimeout(function () { resetProj(true); }, 580);
    hits.push({ el: proj.el, timer: timer });
    if (hint) hint.textContent = '撞飞 ' + hitCount + ' 个 · 归位中';
    setTimeout(function () { if (hint && !pulling && !flying) hint.style.display = 'none'; }, 1400);
  }

  function resetProj(clearHits) {
    flying = false;
    pulling = false;
    if (proj) {
      try { if (proj.el.isConnected) U.put(proj.el, proj.saved); } catch (e) { /* noop */ }
      proj = null;
    }
    if (clearHits) {
      for (var i = 0; i < hits.length; i += 1) clearTimeout(hits[i].timer);
      hits = [];
    }
    for (var k = 0; k < candidates.length; k += 1) {
      var c = candidates[k];
      try { if (c.el.isConnected) U.put(c.el, c.saved); } catch (e2) { /* noop */ }
      c.hit = false;
    }
    if (hint) hint.style.display = 'none';
  }

  function onDragStart(e) { if (pulling) { try { e.preventDefault(); } catch (err) { /* noop */ } } }

  function onDown(e) { if (e.button === 0) startDrag(e); }
  function onMove(e) { dragTo(e); }
  function onUp() { if (pulling) release(); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('blur', function () { if (pulling) resetProj(true); });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('dragstart', onDragStart, true);
    resetProj(true);
    try { document.documentElement.style.userSelect = ''; } catch (e0) { /* noop */ }
    candidates = [];
    if (layer) { U.kill(layer); layer = null; hint = null; }
  }

  window.FX.register('cursor', 'ux-slingshot', {
    name: '弹弓',
    note: '把卡片拉成橡皮筋弹出去，真的会撞歪路径上的其它卡片',
    icon: '➹',
  }, { mount: mount, unmount: unmount });
})();
