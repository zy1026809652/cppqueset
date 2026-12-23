/**
 * spotlight.js —— 追光
 *
 * 整个页面压暗，只有光标周围 220px 是亮的，像一束跟着你走的舞台追光：
 * 光池边缘有冷暖过渡、光柱里飘着尘埃、地面有一圈光斑呼吸。
 * 指针离开窗口就自动收灯，不会把页面留在黑里。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var R = 220;              // 亮区半径（题目要求 220px）
  var CSS = [
    '.fxc-sp-dim{position:absolute;inset:0;opacity:0;will-change:opacity;',
    'background:radial-gradient(circle 820px at var(--fx-x,50%) var(--fx-y,50%),',
    'rgba(2,4,10,0) 0%,rgba(2,4,10,0) 25%,rgba(3,6,14,.26) 30%,rgba(2,5,12,.62) 36%,rgba(1,3,9,.74) 52%,rgba(1,3,9,.78) 100%);}',
    '.fxc-sp-warm{position:absolute;inset:0;pointer-events:none;opacity:0;will-change:opacity;',
    'background:radial-gradient(circle ' + Math.round(R * 0.92) + 'px at var(--fx-x,50%) var(--fx-y,50%),',
    'rgba(255,232,186,.16) 0%,rgba(255,214,150,.08) 42%,rgba(180,215,255,.05) 68%,rgba(120,180,255,0) 100%);}',
    '.fxc-sp-rim{position:absolute;left:0;top:0;width:' + R * 2 + 'px;height:' + R * 2 + 'px;border-radius:50%;',
    'margin:-' + R + 'px 0 0 -' + R + 'px;opacity:0;will-change:opacity;',
    'box-shadow:0 0 0 1px rgba(255,236,200,.10),0 0 60px 10px rgba(255,210,140,.05) inset;',
    'background:radial-gradient(circle,rgba(255,240,210,.05) 0%,rgba(255,240,210,0) 62%);}',
    '.fxc-sp-tag{position:absolute;left:0;top:0;font:600 9px/1 ui-monospace,Menlo,monospace;',
    'letter-spacing:.3em;color:rgba(255,238,205,.55);transform:translate(-50%,-50%);opacity:0;will-change:opacity;}',
  ].join('');

  var layer = null;
  var dim = null;
  var warm = null;
  var rim = null;
  var tag = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var alive = false;
  var px = -9999;
  var py = -9999;
  var ex = -9999;
  var ey = -9999;
  var has = false;
  var t0 = 0;
  var motes = [];
  var rays = [];
  var fade = 0;

  function resize() {
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function seed() {
    motes = [];
    for (var i = 0; i < 42; i += 1) {
      var a = U.rand(0, Math.PI * 2);
      var d = Math.sqrt(Math.random()) * R * 0.94;
      motes.push({
        a: a,
        d: d,
        s: U.rand(0.7, 2.2),
        sp: U.rand(0.1, 0.5) * (Math.random() < 0.5 ? -1 : 1),
        drift: U.rand(0.2, 1),
        ph: U.rand(0, 6.28),
      });
    }
    rays = [];
    for (var k = 0; k < 9; k += 1) {
      rays.push({
        a: U.rand(-1.2, 1.2) + Math.PI / 2,
        w: U.rand(0.03, 0.10),
        len: U.rand(0.6, 1.15),
        sp: U.rand(0.00008, 0.00022) * (Math.random() < 0.5 ? -1 : 1),
      });
    }
  }

  function draw(now) {
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (!has) return;

    var pop = Math.min(1, (now - t0) / 520) * fade;

    // 光柱：从光池往斜上方打出去的扇形
    ctx.save();
    ctx.translate(ex, ey);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < rays.length; i += 1) {
      var ray = rays[i];
      var ang = ray.a + (now * ray.sp);
      var half = ray.w;
      var len = R * 3.4 * ray.len * pop;
      var g = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      g.addColorStop(0, 'rgba(255,236,196,.055)');
      g.addColorStop(0.45, 'rgba(255,226,170,.022)');
      g.addColorStop(1, 'rgba(255,220,160,0)');
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - half) * len, Math.sin(ang - half) * len);
      ctx.lineTo(Math.cos(ang + half) * len, Math.sin(ang + half) * len);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();

    // 光池：一圈呼吸的地面光
    var pool = ctx.createRadialGradient(ex, ey + 8, R * 0.1, ex, ey + 8, R * 1.06);
    pool.addColorStop(0, 'rgba(255,242,214,.10)');
    pool.addColorStop(0.62, 'rgba(255,228,180,.05)');
    pool.addColorStop(0.92, 'rgba(190,220,255,.035)');
    pool.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.beginPath();
    ctx.ellipse(ex, ey + 8, R * 1.02, R * 0.98, 0, 0, Math.PI * 2);
    ctx.fillStyle = pool;
    ctx.fill();

    // 尘埃
    for (var m = 0; m < motes.length; m += 1) {
      var mo = motes[m];
      mo.a += mo.sp * 0.012;
      var dd = mo.d + Math.sin(now / 1600 + mo.ph) * 10 * mo.drift;
      var mx = ex + Math.cos(mo.a) * dd;
      var my = ey + Math.sin(mo.a) * dd * 0.92;
      var glow = U.clamp(1 - dd / (R * 1.05), 0, 1);
      var tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 620 + mo.ph));
      ctx.beginPath();
      ctx.arc(mx, my, mo.s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,244,216,' + (glow * tw * 0.7).toFixed(3) + ')';
      ctx.fill();
    }

    // 光斑中心的一点耀斑
    ctx.beginPath();
    ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,252,240,.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex, ey, 4 + Math.sin(now / 380) * 1.2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,240,205,.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 准星
    for (var k = 0; k < 4; k += 1) {
      var aa = (k / 4) * Math.PI * 2 + Math.PI / 4;
      var r1 = 13;
      var r2 = 19;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(aa) * r1, ey + Math.sin(aa) * r1);
      ctx.lineTo(ex + Math.cos(aa) * r2, ey + Math.sin(aa) * r2);
      ctx.strokeStyle = 'rgba(255,246,225,.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function frame(now) {
    if (!alive) return;
    ex += (px - ex) * 0.22;
    ey += (py - ey) * 0.22;
    dim.style.setProperty('--fx-x', ex + 'px');
    dim.style.setProperty('--fx-y', ey + 'px');
    warm.style.setProperty('--fx-x', ex + 'px');
    warm.style.setProperty('--fx-y', ey + 'px');
    fade += ((has ? 1 : 0) - fade) * 0.16;
    dim.style.opacity = fade.toFixed(3);
    warm.style.opacity = (fade * 0.95).toFixed(3);
    rim.style.opacity = fade.toFixed(3);
    tag.style.opacity = (fade * 0.8).toFixed(3);
    rim.style.transform = 'translate(' + ex + 'px,' + ey + 'px)';
    tag.style.transform = 'translate(' + (ex + R * 0.72) + 'px,' + (ey + R * 0.72) + 'px) translate(-50%,-50%)';
    draw(now);
    raf = requestAnimationFrame(frame);
  }

  function paintNow() {
    dim.style.setProperty('--fx-x', ex + 'px');
    dim.style.setProperty('--fx-y', ey + 'px');
    warm.style.setProperty('--fx-x', ex + 'px');
    warm.style.setProperty('--fx-y', ey + 'px');
    dim.style.opacity = fade.toFixed(3);
    warm.style.opacity = (fade * 0.95).toFixed(3);
    rim.style.opacity = fade.toFixed(3);
    tag.style.opacity = (fade * 0.8).toFixed(3);
    rim.style.transform = 'translate(' + ex + 'px,' + ey + 'px)';
    tag.style.transform = 'translate(' + (ex + R * 0.72) + 'px,' + (ey + R * 0.72) + 'px) translate(-50%,-50%)';
  }

  function show(on) {
    has = on;
    if (on) {
      ex = px;
      ey = py;
      fade = Math.max(fade, 0.62);   // 首帧就压暗，别等渐入
      paintNow();
      draw(performance.now());
    } else {
      fade = 0;
      paintNow();
    }
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!has) {
      has = true;
      ex = px;
      ey = py;
      t0 = performance.now();
      show(true);
    }
  }

  function onLeave() {
    show(false);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.hideCursor();
    U.styleOnce('fxc-sp-css', CSS);
    layer = U.layer('spotlight');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();

    dim = document.createElement('div');
    dim.className = 'fxc-sp-dim';
    layer.appendChild(dim);

    warm = document.createElement('div');
    warm.className = 'fxc-sp-warm';
    layer.appendChild(warm);

    rim = document.createElement('div');
    rim.className = 'fxc-sp-rim';
    layer.appendChild(rim);

    tag = document.createElement('div');
    tag.className = 'fxc-sp-tag';
    tag.textContent = 'FOLLOW';
    layer.appendChild(tag);

    seed();
    alive = true;
    has = false;
    t0 = performance.now();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(frame);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', resize);
    motes = [];
    rays = [];
    has = false;
    U.showCursor();
    U.dropStyle('fxc-sp-css');
    ctx = null;
    canvas = null;
    dim = null;
    warm = null;
    rim = null;
    tag = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'spotlight', {
    name: '追光',
    note: '整页压暗，只有光标周围 220px 的舞台追光',
    free: false,
    icon: '☀',
  }, { mount: mount, unmount: unmount });
})();
