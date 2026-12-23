/**
 * windtunnel.js —— ux-windtunnel 风洞
 *
 * 交互：按住拖动＝吹风 → 指针 300px 内的实体元素（≤12 个）按迎风面后仰（skew ≤2°）、
 * 迎风面提亮背面压暗；覆盖层画布上 60~120 条流线撞到它们的 rect 就分上下绕流，
 * 背后拖出尾涡。松手风停，元素立刻回正、流线散去。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.kb-card,.panel,.card,.btn,button,.kb-examples,.kb-notes,.kb-pitfalls,'
    + '.kb-spec-row,figure,.kb-story,.stat,.badge,section';
  var RADIUS = 300;
  var MAX_OBST = 12;
  var PARTICLES = 96;
  var SKEW_GAP = 70;

  var alive = false;
  var layer = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var wind = false;
  var obstacles = [];
  var particles = [];
  var px = -9999, py = -9999;
  var vx = 0, vy = 0;
  var lastAtMove = 0;
  var lastSkew = 0;
  var W = 0, H = 0;
  var dirty = false;

  var CSS = [
    '.fxc-wt-canvas{position:absolute;left:0;top:0;pointer-events:none;}',
    '.fxc-wt-hint{position:absolute;left:50%;top:12px;transform:translateX(-50%);padding:3px 10px;border-radius:14px;',
    'background:rgba(8,20,28,.8);border:1px solid rgba(120,220,240,.35);color:#bfe9f5;',
    'font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-wt-css', CSS);
    layer = U.layer('windtunnel');
    canvas = document.createElement('canvas');
    canvas.className = 'fxc-wt-canvas';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d');
    var hint = document.createElement('div');
    hint.className = 'fxc-wt-hint';
    hint.textContent = '风洞 · 按住拖动吹风（松手风停）';
    hint.style.display = 'none';
    layer.appendChild(hint);
    layer.__hint = hint;
    resize();
  }

  function resize() {
    if (!canvas) return;
    W = window.innerWidth;
    H = window.innerHeight;
    var d = U.dpr();
    canvas.width = Math.round(W * d);
    canvas.height = Math.round(H * d);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    try { ctx.setTransform(d, 0, 0, d, 0, 0); } catch (e) { /* noop */ }
  }

  function hasBg(el) {
    try {
      var c = getComputedStyle(el).backgroundColor;
      var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(c || '');
      if (!m) return false;
      return m[4] === undefined || Number(m[4]) > 0.2;
    } catch (e) { return false; }
  }

  function collect() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var nodes = document.querySelectorAll(SEL);
    var list = [];
    var scored = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 40 || r.height < 20) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (r.width * r.height > vw * vh * 0.5) continue;
      if (!hasBg(el)) continue;
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var d = Math.hypot(cx - px, cy - py);
      if (d > RADIUS) continue;
      scored.push({ el: el, r: r, d: d, cx: cx, cy: cy });
    }
    scored.sort(function (a, b) { return a.d - b.d; });
    for (var k = 0; k < scored.length && list.length < MAX_OBST; k += 1) {
      var o = scored[k];
      list.push({
        el: o.el, r: o.r, cx: o.cx, cy: o.cy,
        saved: U.grab(o.el, ['transform', 'filter', 'transition', 'willChange']),
      });
    }
    obstacles = list;
  }

  function releaseObstacles() {
    for (var i = 0; i < obstacles.length; i += 1) {
      try { if (obstacles[i].el.isConnected) U.put(obstacles[i].el, obstacles[i].saved); } catch (e) { /* noop */ }
    }
    obstacles = [];
  }

  function skewAll(dt) {
    var force = U.clamp(Math.hypot(vx, vy) / 900, 0, 1);
    for (var i = 0; i < obstacles.length; i += 1) {
      var o = obstacles[i];
      if (!o.el.isConnected) continue;
      var ang = Math.atan2(vy, vx);
      var sx = U.clamp((vx / 900) * -2, -2, 2);
      var sy = U.clamp((vy / 900) * -2, -2, 2);
      try {
        o.el.style.willChange = 'transform, filter';
        o.el.style.transition = 'transform .28s cubic-bezier(.2,.8,.3,1), filter .28s';
        o.el.style.transform = 'skewX(' + sx.toFixed(2) + 'deg) skewY(' + sy.toFixed(2) + 'deg)';
        o.el.style.filter = 'brightness(' + (1 + 0.12 * force).toFixed(2) + ') contrast('
          + (1 + 0.10 * force).toFixed(2) + ')';
      } catch (e) { /* noop */ }
    }
  }

  function spawn() {
    for (var i = 0; i < particles.length; i += 1) {
      var p = particles[i];
      if (p.life <= 0) {
        p.x = px - 120 + Math.random() * 90;
        p.y = py - 220 + Math.random() * 440;
        p.vx = 2.4 + Math.random() * 1.8 + Math.abs(vx) * 0.012;
        p.vy = (Math.random() - 0.5) * 0.6;
        p.life = 130 + Math.random() * 60;
        p.hue = 190 + Math.random() * 40;
      }
    }
  }

  function stepParticles() {
    for (var i = 0; i < particles.length; i += 1) {
      var p = particles[i];
      if (p.life <= 0) continue;
      /* 撞到障碍：分上下绕流 */
      for (var k = 0; k < obstacles.length; k += 1) {
        var r = obstacles[k].r;
        if (p.x > r.left - 6 && p.x < r.right + 6 && p.y > r.top - 4 && p.y < r.bottom + 4) {
          var mid = r.top + r.height / 2;
          p.vy += p.y < mid ? -0.9 : 0.9;
          p.vx *= 0.86;
          p.wake = 22;
          break;
        }
      }
      p.x += p.vx;
      p.y += p.vy;
      p.vy *= 0.985;
      p.life -= 1;
      if (p.wake > 0) p.wake -= 1;
      if (p.x > W + 40 || p.y < -40 || p.y > H + 40) p.life = 0;
    }
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    if (!wind) return;
    ctx.lineWidth = 1;
    for (var i = 0; i < particles.length; i += 1) {
      var p = particles[i];
      if (p.life <= 0) continue;
      var a = U.clamp(p.life / 150, 0, 0.55);
      ctx.strokeStyle = 'hsla(' + p.hue + ',90%,72%,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 5, p.y - p.vy * 5);
      ctx.stroke();
      if (p.wake > 0) {
        ctx.strokeStyle = 'hsla(' + (p.hue - 30) + ',95%,66%,' + (a * 0.7).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3 + (22 - p.wake) * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function loop() {
    if (!alive) return;
    if (wind) {
      spawn();
      stepParticles();
      draw();
      var now = performance.now();
      if (now - lastSkew > SKEW_GAP) { lastSkew = now; skewAll(); }
    } else if (dirty) {
      draw();
      dirty = false;
    }
    raf = requestAnimationFrame(loop);
  }

  function startWind(e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel')) return;
    px = e.clientX;
    py = e.clientY;
    vx = 0; vy = 0;
    wind = true;
    dirty = true;
    collect();
    try { document.documentElement.style.userSelect = 'none'; } catch (e0) { /* noop */ }
    if (layer && layer.__hint) {
      layer.__hint.style.display = 'block';
      layer.__hint.textContent = '风洞 · 障碍 ' + obstacles.length + ' 个 · 流线 ' + PARTICLES + ' 条';
    }
  }

  function endWind() {
    if (!wind) return;
    wind = false;
    dirty = true;
    try { document.documentElement.style.userSelect = ''; } catch (e0) { /* noop */ }
    releaseObstacles();
    if (layer && layer.__hint) layer.__hint.style.display = 'none';
    if (ctx) ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < particles.length; i += 1) particles[i].life = 0;
  }

  function onDragStart(e) { if (wind) { try { e.preventDefault(); } catch (err) { /* noop */ } } }

  function onDown(e) { if (e.button === 0) startWind(e); }

  function onMove(e) {
    if (!wind) return;
    var dx = e.clientX - px;
    var dy = e.clientY - py;
    vx = vx * 0.6 + dx * 8;
    vy = vy * 0.6 + dy * 8;
    px = e.clientX;
    py = e.clientY;
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    for (var i = 0; i < PARTICLES; i += 1) particles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, wake: 0, hue: 200 });
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', endWind, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('blur', endWind);
    window.addEventListener('resize', function () { resize(); });
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', endWind, true);
    document.removeEventListener('dragstart', onDragStart, true);
    window.removeEventListener('blur', endWind);
    wind = false;
    try { document.documentElement.style.userSelect = ''; } catch (e0) { /* noop */ }
    releaseObstacles();
    particles = [];
    if (layer) { U.kill(layer); layer = null; canvas = null; ctx = null; }
  }

  window.FX.register('cursor', 'ux-windtunnel', {
    name: '风洞',
    note: '按住拖动＝吹风，卡片迎风后仰、流线绕流拖尾涡',
    icon: '≋',
  }, { mount: mount, unmount: unmount });
})();
