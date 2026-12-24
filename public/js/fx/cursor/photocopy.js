/**
 * photocopy.js —— 复印（零 cloneNode 全 Canvas 2D 扫描件引擎）
 *
 * 鼠标快速划过时，沿途在纯 Canvas 覆盖层留下一张带纸纹、扫描亮条、去色文本摘要与微倾错位的复印件，
 * 1.1s 内淡出回收。消除原版 el.cloneNode(true) + mix-blend-mode + filter + top 布局动画引起的 176 次重排。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var canvas = null;
  var ctx = null;
  var alive = false;
  var raf = 0;
  var lastFrameAt = 0;
  var copies = [];
  var lastX = 0;
  var lastY = 0;
  var lastT = 0;
  var lastSpawn = 0;
  var MAX = 8;

  function resize() {
    if (!canvas || !ctx) return;
    var d = U.dpr();
    canvas.width = Math.max(1, Math.round(window.innerWidth * d));
    canvas.height = Math.max(1, Math.round(window.innerHeight * d));
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function kick() {
    if (alive && !raf && !document.hidden) raf = requestAnimationFrame(tick);
  }

  function acceptance(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 32 || r.height < 20) return false;
    if (r.width * r.height < 1400 || r.width * r.height > 150000) return false;
    if (r.width > 620 || r.height > 440) return false;
    return true;
  }

  function spawn(x, y) {
    var el = U.pick(x, y, acceptance);
    if (!el) return;
    var r = el.getBoundingClientRect();
    var text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
    if (copies.length >= MAX) copies.shift();
    copies.push({
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
      rot: U.rand(-0.032, 0.032),
      text: text,
      t0: performance.now(),
      life: 1180,
      dust: [
        [U.rand(0.1, 0.9), U.rand(0.1, 0.9)],
        [U.rand(0.1, 0.9), U.rand(0.1, 0.9)],
        [U.rand(0.1, 0.9), U.rand(0.1, 0.9)],
      ],
    });
    kick();
  }

  function tick(now) {
    raf = 0;
    if (!alive || document.hidden || !ctx) return;
    if (lastFrameAt && now - lastFrameAt < U.frameIntervalMs(60)) {
      raf = requestAnimationFrame(tick);
      return;
    }
    lastFrameAt = now;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (var i = copies.length - 1; i >= 0; i -= 1) {
      var c = copies[i];
      var k = (now - c.t0) / c.life;
      if (k >= 1) { copies.splice(i, 1); continue; }
      var alpha = k < 0.14 ? (k / 0.14) * 0.62 : 0.62 * (1 - (k - 0.14) / 0.86);
      var lift = -6 * k;
      var sc = 0.985 + 0.025 * k;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(c.x + c.w * 0.5, c.y + c.h * 0.5 + lift);
      ctx.rotate(c.rot);
      ctx.scale(sc, sc);

      var hw = c.w * 0.5;
      var hh = c.h * 0.5;
      // 纸底
      ctx.fillStyle = 'rgba(232,240,248,0.22)';
      ctx.fillRect(-hw, -hh, c.w, c.h);
      ctx.strokeStyle = 'rgba(220,242,255,0.62)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-hw + 0.5, -hh + 0.5, c.w - 1, c.h - 1);

      // 复印机扫描亮条（前 45% 寿命自上而下扫过）
      if (k < 0.45) {
        var sy = -hh + (k / 0.45) * c.h;
        ctx.fillStyle = 'rgba(0,240,255,0.34)';
        ctx.fillRect(-hw, sy - 6, c.w, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(-hw, sy - 1, c.w, 2);
      }

      // 文本印痕
      if (c.text) {
        ctx.fillStyle = 'rgba(240,248,255,0.85)';
        ctx.font = '600 12px ui-monospace,Menlo,Consolas,monospace';
        ctx.textBaseline = 'top';
        ctx.fillText(c.text.slice(0, Math.max(6, Math.floor((c.w - 16) / 9))), -hw + 8, -hh + 8);
      }
      ctx.fillStyle = 'rgba(210,232,248,0.26)';
      for (var ly = -hh + 28; ly < hh - 8; ly += 10) {
        ctx.fillRect(-hw + 8, ly, c.w * 0.65, 2);
      }
      // 细微碳粉尘点
      ctx.fillStyle = 'rgba(15,20,30,0.45)';
      for (var d = 0; d < c.dust.length; d += 1) {
        ctx.fillRect(-hw + c.dust[d][0] * c.w, -hh + c.dust[d][1] * c.h, 2, 2);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (copies.length) raf = requestAnimationFrame(tick);
  }

  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    var x = e.clientX;
    var y = e.clientY;
    if (!lastT) { lastT = now; lastX = x; lastY = y; return; }
    var dt = Math.max(1, now - lastT);
    var dist = Math.abs(x - lastX) + Math.abs(y - lastY);
    var speed = dist / dt;
    lastX = x;
    lastY = y;
    lastT = now;
    if (speed < 0.52 || dist < 24) return;
    if (now - lastSpawn < 110) return;
    lastSpawn = now;
    spawn(x, y);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    layer = U.layer('photocopy');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true }) || canvas.getContext('2d');
    resize();
    alive = true;
    lastT = 0;
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('pointermove', onMove, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    window.removeEventListener('resize', resize);
    document.removeEventListener('pointermove', onMove);
    copies = [];
    ctx = null;
    canvas = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'photocopy', {
    name: '复印',
    note: '快速划过，沿途留下半透明复印件',
    free: false,
    icon: '⎘',
  }, { mount: mount, unmount: unmount });
})();
