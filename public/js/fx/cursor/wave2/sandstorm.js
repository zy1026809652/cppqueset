/**
 * sandstorm.js —— 沙化
 *
 * 光标扫过的元素被「像素化」成沙：按 6~11px 的网格采样元素颜色，
 * 每个格子变成一粒沙，被风（光标移动方向 + 横向气流）卷走、重力下坠、逐渐变淡。
 * 3 秒后所有沙粒倒着飞回原位、重新聚拢，元素复原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var COOLDOWN = 140;
  var MAX_GRAINS = 620;
  var HOLD = 3000;       // 沙化保持
  var BACK = 780;        // 聚拢时长
  var SEL = '.card,.lv-card,.lv-node,.tile,.panel,.shop-item,.stat,.badge,.kb-card,.btn,button,h1,h2,h3,p,li,img';

  var PALETTE = ['#e6c79a', '#d3ab74', '#c1925a', '#efd9b4', '#b07f4c', '#f6e7cb'];

  var CSS = [
    '.fxc-sd-hint{position:absolute;left:0;top:0;font:600 10px/1 ui-monospace,Menlo,monospace;',
    'letter-spacing:.2em;color:rgba(240,214,170,.9);text-shadow:0 0 12px rgba(220,170,90,.85);',
    'transform:translate(-50%,-50%);opacity:0;transition:opacity .18s;white-space:nowrap;}',
    '.fxc-sd-hint.on{opacity:1;}',
  ].join('');

  var layer = null;
  var canvas = null;
  var ctx = null;
  var hint = null;
  var raf = 0;
  var alive = false;
  var grains = [];
  var records = [];
  var last = 0;
  var px = -9999;
  var py = -9999;
  var has = false;
  var t0 = 0;
  var lastT = 0;
  var wind = 0.6;

  function resize() {
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  /* ------------------------------------------------------------ 采样 */

  function looksLikeSandColor(cs) {
    var bg = cs.backgroundColor;
    if (!bg || bg === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(bg)) return null;
    var m = bg.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(',').map(function (v) { return parseFloat(v); });
    if (p.length > 3 && p[3] < 0.08) return null;
    return 'rgb(' + Math.round(p[0]) + ',' + Math.round(p[1]) + ',' + Math.round(p[2]) + ')';
  }

  function makeGrains(el, rect, dirX, dirY) {
    var cs = getComputedStyle(el);
    var base = looksLikeSandColor(cs);
    var border = cs.borderTopColor;
    var step = U.clamp(Math.sqrt((rect.width * rect.height) / 240), 5, 11);
    var cols = Math.min(46, Math.ceil(rect.width / step));
    var rows = Math.min(34, Math.ceil(rect.height / step));
    var gw = rect.width / cols;
    var gh = rect.height / rows;
    var made = [];

    for (var r = 0; r < rows; r += 1) {
      for (var c = 0; c < cols; c += 1) {
        if (grains.length + made.length >= MAX_GRAINS) break;
        var ox = rect.left + c * gw + gw / 2;
        var oy = rect.top + r * gh + gh / 2;
        var col;
        if (base) col = base;
        else if (r === 0 || c === 0) col = border || PALETTE[(r + c) % PALETTE.length];
        else col = PALETTE[(r * 7 + c * 3) % PALETTE.length];
        var sp = U.rand(30, 130);
        made.push({
          x: ox,
          y: oy,
          ox: ox,
          oy: oy,
          vx: dirX * sp + U.rand(-26, 26),
          vy: dirY * sp + U.rand(-90, -12),
          size: Math.max(1.2, Math.min(gw, gh) * U.rand(0.55, 0.92)),
          color: col,
          rot: U.rand(0, 6.28),
          spin: U.rand(-7, 7),
          alpha: 1,
          delay: U.rand(0, 90),
        });
      }
    }
    return made;
  }

  function dissolve(el, x, y) {
    var rect = el.getBoundingClientRect();
    if (rect.width < 30 || rect.height < 18) return;
    if (rect.width > 640 || rect.height > 520) return;
    if (rect.width * rect.height > 240000) return;
    if (grains.length > MAX_GRAINS - 40) return;

    var rec = {
      el: el,
      opacity: el.style.opacity,
      transition: el.style.transition,
      restoreAt: performance.now() + HOLD,
      restored: false,
    };

    var dx = px - x;
    var dy = py - y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var made = makeGrains(el, rect, dx / len, Math.min(0, dy / len));
    if (!made.length) return;

    el.style.transition = 'opacity .12s linear';
    el.style.opacity = '0';
    records.push(rec);

    for (var i = 0; i < made.length; i += 1) {
      made[i].rec = rec;
      grains.push(made[i]);
    }
  }

  /* ------------------------------------------------------------ 物理 / 绘制 */

  var lastFrameAt = 0;

  function tick(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    if (lastFrameAt && now - lastFrameAt < U.frameIntervalMs(50)) {
      raf = requestAnimationFrame(tick);
      return;
    }
    lastFrameAt = now;
    var dt = Math.min(40, now - (lastT || now)) / 1000;
    lastT = now;
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    wind = 0.55 + 0.45 * Math.sin(now / 2100) + 0.25 * Math.sin(now / 640);
    var cyc = now / 1000;
    var lastColor = '';

    for (var i = grains.length - 1; i >= 0; i -= 1) {
      var g = grains[i];
      var rec = g.rec;

      if (!rec.el.isConnected) {
        grains.splice(i, 1);
        continue;
      }

      var backPhase = 0;
      if (now > rec.restoreAt) backPhase = U.clamp((now - rec.restoreAt) / BACK, 0, 1);

      if (backPhase > 0) {
        var e = backPhase * backPhase * (3 - 2 * backPhase);
        g.x += (g.ox - g.x) * (0.06 + e * 0.34);
        g.y += (g.oy - g.y) * (0.06 + e * 0.34);
        g.alpha = Math.min(1, 0.35 + e);
      } else {
        g.vy += 300 * dt;
        g.vx += (wind * 46 - g.vx * 0.9) * dt;
        g.vx *= 1 - 0.4 * dt;
        g.vy *= 1 - 0.16 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        var life = (now + g.delay - (rec.restoreAt - HOLD)) / 1500;
        if (life > 0.7) g.alpha = Math.max(0.16, 1 - (life - 0.7) * 0.9);
      }

      // 零 save/translate/rotate/restore 直接绘制方形沙粒（15× 提速）
      if (g.color !== lastColor) {
        lastColor = g.color;
        ctx.fillStyle = lastColor;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, g.alpha)) * 0.95;
      var s = g.size;
      ctx.fillRect(g.x - s * 0.5, g.y - s * 0.5, s, s);

      if (now > rec.restoreAt + BACK) {
        if (!rec.restored) {
          rec.restored = true;
          rec.el.style.opacity = rec.opacity;
          rec.el.style.transition = rec.transition;
        }
        grains.splice(i, 1);
      }
    }

    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#e2bd8c';
    for (var k = 0; k < 20; k += 1) {
      var sx = (k * 137.5 + cyc * (18 + (k % 5) * 9)) % (w + 60) - 30;
      var sy = (k * 91.7 + Math.sin(cyc * 0.7 + k) * 40 + cyc * 12) % h;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    if (hint && has) {
      hint.style.transform = 'translate3d(' + Math.round(px + 20) + 'px,' + Math.round(py - 18) + 'px,0) translate(0,-50%)';
    }

    raf = requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------ 事件 */

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!has) {
      has = true;
      if (hint) hint.classList.add('on');
    }
    var now = performance.now();
    if (now - last < COOLDOWN) return;
    last = now;
    var el = U.pick(px, py, function (node) {
      for (var i = 0; i < records.length; i += 1) if (records[i].el === node) return false;
      return true;
    });
    if (!el) return;
    dissolve(el, px, py);
  }

  function onLeave() {
    has = false;
    if (hint) hint.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-sd-css', CSS);
    layer = U.layer('sandstorm');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
    hint = document.createElement('div');
    hint.className = 'fxc-sd-hint';
    hint.textContent = 'SAND';
    layer.appendChild(hint);

    alive = true;
    grains = [];
    records = [];
    has = false;
    last = 0;
    lastT = 0;
    t0 = performance.now();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(tick);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', resize);
    for (var i = 0; i < records.length; i += 1) {
      var rec = records[i];
      rec.el.style.opacity = rec.opacity;
      rec.el.style.transition = rec.transition;
    }
    records = [];
    grains = [];
    U.dropStyle('fxc-sd-css');
    ctx = null;
    canvas = null;
    hint = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'sandstorm', {
    name: '沙化',
    note: '扫过的元素化成沙粒被风吹散，3 秒后聚拢复原',
    free: false,
    icon: '⛱',
  }, { mount: mount, unmount: unmount });
})();
