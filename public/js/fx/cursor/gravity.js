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
  var raf = 0;
  var alive = false;
  var items = [];
  var dots = [];
  var px = -9999;
  var py = -9999;
  var has = false;
  var ring = null;
  var core = null;
  var rebuildTimer = 0;

  var CSS = [
    '.fxc-g-ring{position:absolute;left:0;top:0;width:190px;height:190px;margin:-95px 0 0 -95px;border-radius:50%;',
    'border:1px dashed rgba(0,240,255,.30);box-shadow:0 0 26px rgba(0,240,255,.10) inset;}',
    '.fxc-g-core{position:absolute;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;',
    'background:radial-gradient(circle at 40% 35%,rgba(255,255,255,.9),rgba(0,240,255,.55) 45%,rgba(0,240,255,0) 72%);}',
    '.fxc-g-dot{position:absolute;left:0;top:0;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;',
    'background:#9be7ff;box-shadow:0 0 6px #00f0ff;}',
  ].join('');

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

  function frame() {
    raf = 0;
    if (!alive || document.hidden) return;

    var i;
    var it;
    var anyMoving = has;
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

      it.x += (it.tx - it.x) * 0.18;
      it.y += (it.ty - it.y) * 0.18;
      it.sx += (it.tsx - it.sx) * 0.18;
      it.sy += (it.tsy - it.sy) * 0.18;

      var rest = Math.abs(it.x) < 0.04 && Math.abs(it.y) < 0.04
        && Math.abs(it.sx - 1) < 0.0015 && Math.abs(it.sy - 1) < 0.0015;
      if (rest && it.tx === 0 && it.ty === 0) {
        it.x = 0; it.y = 0; it.sx = 1; it.sy = 1;
        it.warm = false;
        if (it.lastTr) { U.clearTransform(it.el); it.lastTr = ''; }
      } else {
        anyMoving = true;
        var nextTr = 'translate3d(' + it.x.toFixed(1) + 'px,'
          + it.y.toFixed(1) + 'px,0) scale(' + it.sx.toFixed(3) + ',' + it.sy.toFixed(3) + ')';
        if (nextTr !== it.lastTr) {
          it.lastTr = nextTr;
          U.setTransform(it.el, nextTr);
        }
      }
    }

    if (ring && has) {
      ring.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
      ring.style.opacity = '1';
      core.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
      core.style.opacity = '1';
      for (i = 0; i < dots.length; i += 1) {
        var dot = dots[i];
        dot.a += 0.055 + dot.sp * 0.02;
        dot.r -= 1.6 + dot.sp;
        if (dot.r < 6) {
          dot.r = 88 + Math.random() * 14;
          dot.a = Math.random() * Math.PI * 2;
        }
        var ox = Math.cos(dot.a) * dot.r;
        var oy = Math.sin(dot.a) * dot.r * 0.9;
        dot.el.style.transform = 'translate3d(' + (px + ox).toFixed(1) + 'px,' + (py + oy).toFixed(1) + 'px,0)';
        dot.el.style.opacity = String(Math.max(0, 1 - dot.r / 100) * 0.85);
      }
    } else if (ring) {
      ring.style.opacity = '0';
      core.style.opacity = '0';
      for (i = 0; i < dots.length; i += 1) dots[i].el.style.opacity = '0';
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
    U.styleOnce('fxc-gravity-css', CSS);
    layer = U.layer('gravity');
    ring = document.createElement('div');
    ring.className = 'fxc-g-ring';
    core = document.createElement('div');
    core.className = 'fxc-g-core';
    layer.appendChild(ring);
    layer.appendChild(core);

    for (var i = 0; i < 9; i += 1) {
      var el = document.createElement('i');
      el.className = 'fxc-g-dot';
      layer.appendChild(el);
      dots.push({ el: el, a: Math.random() * Math.PI * 2, r: 30 + Math.random() * 70, sp: 0.4 + Math.random() * 1.4 });
    }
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
    window.addEventListener('resize', scheduleCollect);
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
    window.removeEventListener('resize', scheduleCollect);
    releaseAll(true);
    items = [];
    dots = [];
    ring = null;
    core = null;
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
