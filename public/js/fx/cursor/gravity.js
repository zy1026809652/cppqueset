/**
 * gravity.js —— 重力井
 *
 * 光标是一个有质量的坑：半径 190px 内的卡片/按钮/标题被往里拽，
 * 越近拽得越狠，同时被「压扁」（scaleY 收、scaleX 张），离开后 JS 缓动回弹。
 * 覆盖层只负责画坑：同心环 + 被吸进去的尘埃。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = [
    '.btn', 'button', '.card', '.lv-card', '.lv-node', '.panel', '.stat', '.badge',
    'a', 'h1', 'h2', 'h3', 'p', 'li', '.kb-card', '.shop-item', '.tile',
  ].join(',');

  var RADIUS = 190;
  var PULL = 36;
  var MAX_ITEMS = 220;

  var layer = null;
  var canvas = null;
  var ctx = null;
  var prevWellBox = null;
  var raf = 0;
  var alive = false;
  var items = [];
  var dots = [];
  var px = -9999;
  var py = -9999;
  var has = false;
  var rebuildTimer = 0;
  var lastDomStep = 0;
  var lastDraw = 0;

  function resizeWell() {
    if (!canvas || !ctx) return;
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    prevWellBox = null;
  }

  var BLOCK_TAGS = { DIV: 1, ARTICLE: 1, SECTION: 1, BUTTON: 1, LI: 1, H1: 1, H2: 1, H3: 1, P: 1, MAIN: 1, ASIDE: 1, HEADER: 1, FOOTER: 1 };

  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var found = [];
    // 相位 1：纯读取几何（消除 220× 交错读写强制同步布局）
    for (var i = 0; i < nodes.length && found.length < MAX_ITEMS; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      if (el.getAttribute('data-fxc-g') === '1') continue;
      var r = el.getBoundingClientRect();
      if (r.width < 26 || r.height < 16) continue;
      if (r.width * r.height > 420000) continue;
      if (!BLOCK_TAGS[el.tagName] && getComputedStyle(el).display === 'inline') continue;
      found.push({ el: el, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    }
    // 相位 2：去重父子嵌套（避免父卡片与子元素同时受压，视觉更完整且合成层减半）
    items = [];
    var picked = new Set();
    for (var j = 0; j < found.length; j += 1) {
      var f = found[j];
      var p = f.el.parentElement;
      var hasAnc = false;
      while (p && p !== document.body) {
        if (picked.has(p)) { hasAnc = true; break; }
        p = p.parentElement;
      }
      if (hasAnc) continue;
      picked.add(f.el);
      f.el.setAttribute('data-fxc-g', '1');
      items.push({
        el: f.el,
        saved: U.grab(f.el, ['transform', 'willChange', 'transformOrigin']),
        cx: f.cx,
        cy: f.cy,
        x: 0,
        y: 0,
        sx: 1,
        sy: 1,
        tx: 0,
        ty: 0,
        tsx: 1,
        tsy: 1,
        warm: false,
        lastTr: '',
      });
    }
  }

  function scheduleCollect() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      if (!alive) return;
      releaseAll(true);
      collect();
    }, 260);
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    now = typeof now === 'number' ? now : performance.now();
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(50) : 20;
    if (lastDraw && now - lastDraw < minGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastDraw = now;

    var i;
    var it;
    var anyMoving = has;
    var domInterval = 48;
    var doDom = (now - lastDomStep) >= domInterval;
    if (doDom) {
      var stepFactor = Math.min(0.60, 1 - Math.pow(1 - 0.18, Math.max(1, (now - lastDomStep) / 16.67)));
      lastDomStep = now;
      for (i = 0; i < items.length; i += 1) {
        it = items[i];
        var dx = px - it.cx;
        var dy = py - it.cy;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (has && d < RADIUS) {
          var f = 1 - d / RADIUS;
          f = f * f;
          var ux = d > 0.001 ? dx / d : 0;
          var uy = d > 0.001 ? dy / d : 0;
          it.tx = ux * PULL * f;
          it.ty = uy * PULL * f + 9 * f;
          it.tsx = 1 + 0.13 * f;
          it.tsy = 1 - 0.24 * f;
          it.warm = true;
        } else {
          it.tx = 0;
          it.ty = 0;
          it.tsx = 1;
          it.tsy = 1;
        }

        if (!it.warm && it.tx === 0 && it.ty === 0) continue;

        it.x += (it.tx - it.x) * stepFactor;
        it.y += (it.ty - it.y) * stepFactor;
        it.sx += (it.tsx - it.sx) * stepFactor;
        it.sy += (it.tsy - it.sy) * stepFactor;

        var rest = Math.abs(it.x) < 0.15 && Math.abs(it.y) < 0.15
          && Math.abs(it.sx - 1) < 0.004 && Math.abs(it.sy - 1) < 0.004;
        if (rest && it.tx === 0 && it.ty === 0) {
          it.x = 0; it.y = 0; it.sx = 1; it.sy = 1;
          it.warm = false;
          if (it.lastTr) { U.clearTransform(it.el); it.lastTr = ''; }
        } else {
          anyMoving = true;
          var qx = Math.round(it.x * 2) * 0.5;
          var qy = Math.round(it.y * 2) * 0.5;
          var qsx = Math.round(it.sx * 200) / 200;
          var qsy = Math.round(it.sy * 200) / 200;
          var nextTr = 'translate3d(' + qx + 'px,' + qy + 'px,0) scale(' + qsx + ',' + qsy + ')';
          if (nextTr !== it.lastTr) {
            it.lastTr = nextTr;
            U.setTransform(it.el, nextTr, domInterval + 4);
          }
        }
      }
    } else {
      for (i = 0; i < items.length; i += 1) {
        if (items[i].warm) { anyMoving = true; break; }
      }
    }

    // Canvas 2D 局部脏区绘制重力井光环/核心/9 颗轨道尘埃（彻底消除每帧 11 个 DOM 节点样式重算）
    if (ctx) {
      var w = window.innerWidth;
      var h = window.innerHeight;
      if (prevWellBox) {
        ctx.clearRect(prevWellBox.x, prevWellBox.y, prevWellBox.w, prevWellBox.h);
        prevWellBox = null;
      }
      if (has) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.arc(px, py, 95, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,240,255,0.32)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
        // 内柔光
        ctx.beginPath();
        ctx.arc(px, py, 86, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,240,255,0.08)';
        ctx.lineWidth = 14;
        ctx.stroke();
        // 核心亮球
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,240,255,0.36)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px - 1.5, py - 1.5, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.90)';
        ctx.fill();
        // 9 颗被吸入尘埃
        for (i = 0; i < dots.length; i += 1) {
          var dot = dots[i];
          dot.a += 0.055 + dot.sp * 0.02;
          dot.r -= 1.6 + dot.sp;
          if (dot.r < 6) {
            dot.r = 88 + Math.random() * 14;
            dot.a = Math.random() * Math.PI * 2;
          }
          var dxp = px + Math.cos(dot.a) * dot.r;
          var dyp = py + Math.sin(dot.a) * dot.r * 0.9;
          var da = Math.max(0, 1 - dot.r / 100) * 0.85;
          ctx.fillStyle = 'rgba(155,231,255,' + da.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(dxp, dyp, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        var bx = Math.max(0, Math.floor(px - 114));
        var by = Math.max(0, Math.floor(py - 114));
        prevWellBox = { x: bx, y: by, w: Math.min(w, Math.ceil(px + 114)) - bx, h: Math.min(h, Math.ceil(py + 114)) - by };
      }
    }

    if (anyMoving) raf = requestAnimationFrame(frame);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    has = true;
    kick();
  }

  function onLeave() {
    has = false;
    kick();
  }

  function onVis() {
    if (!document.hidden && has) kick();
  }

  function releaseAll(silent) {
    for (var i = 0; i < items.length; i += 1) {
      var it = items[i];
      U.put(it.el, it.saved);
      it.el.removeAttribute('data-fxc-g');
      if (!silent) {
        it.x = 0; it.y = 0; it.sx = 1; it.sy = 1; it.warm = false;
      }
    }
    if (!silent) items = [];
  }

  function build() {
    layer = U.layer('gravity');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true });
    resizeWell();

    dots = [];
    for (var i = 0; i < 9; i += 1) {
      dots.push({ a: Math.random() * Math.PI * 2, r: 30 + Math.random() * 70, sp: 0.4 + Math.random() * 1.4 });
    }
  }

  function onResize() {
    resizeWell();
    scheduleCollect();
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    build();
    collect();
    alive = true;
    px = window.innerWidth / 2;
    py = window.innerHeight / 2;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', scheduleCollect, { passive: true });
    window.addEventListener('resize', onResize);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(rebuildTimer);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', scheduleCollect);
    window.removeEventListener('resize', onResize);
    releaseAll(true);
    items = [];
    dots = [];
    ctx = null;
    canvas = null;
    prevWellBox = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'gravity', {
    name: '重力井',
    note: '鼠标把页面压出一个坑',
    free: true,
    icon: '◍',
  }, { mount: mount, unmount: unmount });
})();
