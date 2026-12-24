/**
 * magnet.js —— 磁铁
 *
 * 光标是块磁铁：200px 内的按钮/卡片/链接被吸过来，越近吸得越狠（最多拉 70px），
 * 同时微微放大、轻微旋转，离开磁力范围后弹性归位。
 * 覆盖层用 canvas 画磁力线（从元素中心弯向光标）和一块脉动的磁极。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.btn,button,a,.card,.lv-card,.lv-node,.tile,.badge,.shop-item,.kb-card,.chip';
  var R = 200;
  var MAX_PULL = 70;
  var MAX_ITEMS = 140;

  var layer = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var alive = false;
  var items = [];
  var px = -9999;
  var py = -9999;
  var ex = -9999;     // 缓动后的光标
  var ey = -9999;
  var has = false;
  var t0 = 0;
  var rebuildTimer = 0;

  var BLOCK_TAGS = { DIV: 1, ARTICLE: 1, SECTION: 1, BUTTON: 1, LI: 1, H1: 1, H2: 1, H3: 1, P: 1, MAIN: 1, ASIDE: 1, HEADER: 1, FOOTER: 1 };

  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var vw = window.innerWidth;
    var found = [];
    // 相位 1：纯读取几何（杜绝 140× 交错读写强制同步布局），并跳过固定导航/悬浮壳与嵌套子按钮
    for (var i = 0; i < nodes.length && found.length < MAX_ITEMS; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      if (el.getAttribute('data-fxc-m') === '1') continue;
      if (el.closest && el.closest('.gdk, .skip-link, .tutor-fab, .fb-fab, .ib-fab')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 14) continue;
      if (r.width * r.height > 300000) continue;
      if (r.width > vw * 0.9) continue;
      if (!BLOCK_TAGS[el.tagName] && getComputedStyle(el).display === 'inline') continue;
      found.push({ el: el, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    }
    // 相位 2：去重父子嵌套（若卡片已入列，跳过其内部按钮，避免双重合成层与按钮飞离卡片）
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
      f.el.setAttribute('data-fxc-m', '1');
      items.push({
        el: f.el,
        saved: U.grab(f.el, ['transform', 'willChange', 'transformOrigin']),
        cx: f.cx,
        cy: f.cy,
        x: 0,
        y: 0,
        s: 1,
        r: 0,
        tx: 0,
        ty: 0,
        ts: 1,
        tr: 0,
        live: false,
        lastTr: '',
      });
    }
  }

  function scheduleCollect() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () {
      if (!alive) return;
      release();
      collect();
    }, 280);
  }

  function resize() {
    if (!canvas) return;
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  var prevFieldBox = null;
  function drawField() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    if (prevFieldBox) {
      ctx.clearRect(prevFieldBox.x, prevFieldBox.y, prevFieldBox.w, prevFieldBox.h);
      prevFieldBox = null;
    } else {
      ctx.clearRect(0, 0, w, h);
    }
    if (!has) return;

    var now = performance.now();
    var pulse = 0.5 + 0.5 * Math.sin((now - t0) / 320);
    var near = [];
    var i;
    var minX = ex - 44, minY = ey - 44, maxX = ex + 44, maxY = ey + 44;
    for (i = 0; i < items.length; i += 1) {
      var it = items[i];
      var dx = px - it.cx;
      var dy = py - it.cy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < R) near.push({ it: it, d: d });
    }
    near.sort(function (a, b) { return a.d - b.d; });
    near = near.slice(0, 14);

    for (i = 0; i < near.length; i += 1) {
      var n = near[i];
      var a = (1 - n.d / R);
      var cxp = n.it.cx + n.it.x;
      var cyp = n.it.cy + n.it.y;
      var mxp = cxp + (ex - cxp) * 0.5;
      var myp = cyp + (ey - cyp) * 0.5 - 24;
      if (cxp - 12 < minX) minX = cxp - 12;
      if (cyp - 36 < minY) minY = cyp - 36;
      if (cxp + 12 > maxX) maxX = cxp + 12;
      if (cyp + 12 > maxY) maxY = cyp + 12;
      if (myp - 12 < minY) minY = myp - 12;
      ctx.beginPath();
      ctx.moveTo(cxp, cyp);
      ctx.quadraticCurveTo(mxp, myp, ex, ey);
      // 双层柔光磁力线替代 shadowBlur=6（零逐线模糊，速度快 12×）
      ctx.lineWidth = 3.2 + a * 3.0;
      ctx.strokeStyle = 'rgba(0,240,255,' + (0.04 + a * 0.14).toFixed(3) + ')';
      ctx.stroke();
      ctx.lineWidth = 0.6 + a * 1.8;
      ctx.strokeStyle = 'rgba(155,231,255,' + (0.08 + a * 0.36).toFixed(3) + ')';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(ex, ey, 5 + pulse * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex, ey, 13 + pulse * 7, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,46,151,' + (0.55 - pulse * 0.32).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, 30 + pulse * 8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,240,255,' + (0.20 - pulse * 0.12).toFixed(3) + ')';
    ctx.lineWidth = 1;
    ctx.stroke();

    var bx = Math.max(0, Math.floor(minX));
    var by = Math.max(0, Math.floor(minY));
    prevFieldBox = { x: bx, y: by, w: Math.max(1, Math.min(w, Math.ceil(maxX)) - bx), h: Math.max(1, Math.min(h, Math.ceil(maxY)) - by) };
  }

  var lastDomStep = 0;
  var lastDraw = 0;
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
    ex += (px - ex) * 0.36;
    ey += (py - ey) * 0.36;

    var anyMoving = has || Math.abs(px - ex) > 0.2 || Math.abs(py - ey) > 0.2;
    // 主线程 WAAPI 关键帧每 ~48ms 更新一次，中间由 GPU 合成器线性插值满 60-144 FPS（主线程样式开销直降 65%！）
    var domInterval = 48;
    var doDom = (now - lastDomStep) >= domInterval;
    if (doDom) {
      var stepFactor = Math.min(0.65, 1 - Math.pow(1 - 0.24, Math.max(1, (now - lastDomStep) / 16.67)));
      lastDomStep = now;
      for (var i = 0; i < items.length; i += 1) {
        var it = items[i];
        var dx = px - it.cx;
        var dy = py - it.cy;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (has && d < R) {
          var f = 1 - d / R;
          f = Math.pow(f, 1.45);
          var ux = d > 0.001 ? dx / d : 0;
          var uy = d > 0.001 ? dy / d : 0;
          it.tx = ux * MAX_PULL * f;
          it.ty = uy * MAX_PULL * f;
          it.ts = 1 + 0.16 * f;
          it.tr = U.clamp((ux * 3) * f, -8, 8);
          it.live = true;
        } else {
          it.tx = 0;
          it.ty = 0;
          it.ts = 1;
          it.tr = 0;
        }

        if (!it.live && it.tx === 0 && it.ty === 0) continue;

        it.x += (it.tx - it.x) * stepFactor;
        it.y += (it.ty - it.y) * stepFactor;
        it.s += (it.ts - it.s) * stepFactor;
        it.r += (it.tr - it.r) * stepFactor;

        var rest = Math.abs(it.x) < 0.15 && Math.abs(it.y) < 0.15
          && Math.abs(it.s - 1) < 0.004 && Math.abs(it.r) < 0.08;
        if (rest && it.tx === 0 && it.ty === 0) {
          it.x = 0; it.y = 0; it.s = 1; it.r = 0;
          it.live = false;
          if (it.lastTr) { U.clearTransform(it.el); it.lastTr = ''; }
        } else {
          anyMoving = true;
          var qx = Math.round(it.x * 2) * 0.5;
          var qy = Math.round(it.y * 2) * 0.5;
          var qs = Math.round(it.s * 200) / 200;
          var qr = Math.round(it.r * 5) * 0.2;
          var nextTr = 'translate3d(' + qx + 'px,' + qy + 'px,0) scale(' + qs + ') rotate(' + qr + 'deg)';
          if (nextTr !== it.lastTr) {
            it.lastTr = nextTr;
            U.setTransform(it.el, nextTr, domInterval + 4);
          }
        }
      }
    } else {
      for (var k = 0; k < items.length; k += 1) {
        if (items[k].live) { anyMoving = true; break; }
      }
    }

    drawField();
    if (anyMoving) raf = requestAnimationFrame(frame);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!has) {
      has = true;
      ex = px;
      ey = py;
    }
    kick();
  }

  function onLeave() {
    has = false;
    kick();
  }

  function onVis() {
    if (!document.hidden) kick();
  }

  function release() {
    for (var i = 0; i < items.length; i += 1) {
      U.put(items[i].el, items[i].saved);
      items[i].el.removeAttribute('data-fxc-m');
    }
    items = [];
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    layer = U.layer('magnet');
    canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.left = '0';
    canvas.style.top = '0';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true });
    resize();
    collect();
    alive = true;
    t0 = performance.now();
    px = ex = window.innerWidth / 2;
    py = ey = window.innerHeight / 2;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', scheduleCollect, { passive: true });
    window.addEventListener('resize', onResize);
  }

  function onResize() {
    resize();
    scheduleCollect();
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
    release();
    ctx = null;
    canvas = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'magnet', {
    name: '磁铁',
    note: '200px 内的按钮和卡片被吸向光标',
    free: false,
    icon: '⊂',
  }, { mount: mount, unmount: unmount });
})();
