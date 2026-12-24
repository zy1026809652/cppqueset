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
  // 静态超大径向遮罩层，仅通过 GPU transform: translate3d 跟随光标（彻底消除每帧修改 CSS 变量触发全屏渐变重绘）
  var CSS = [
    '.fxc-sp-dim{position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity;pointer-events:none;',
    'background:radial-gradient(circle 820px at 50% 50%,',
    'rgba(2,4,10,0) 0%,rgba(2,4,10,0) 25%,rgba(3,6,14,.26) 30%,rgba(2,5,12,.62) 36%,rgba(1,3,9,.74) 52%,rgba(1,3,9,.78) 100%);}',
    '.fxc-sp-rim{position:absolute;left:0;top:0;width:' + R * 2 + 'px;height:' + R * 2 + 'px;border-radius:50%;',
    'margin:-' + R + 'px 0 0 -' + R + 'px;opacity:0;will-change:transform,opacity;pointer-events:none;',
    'box-shadow:0 0 0 1px rgba(255,236,200,.12);',
    'background:radial-gradient(circle,rgba(255,232,186,.16) 0%,rgba(255,214,150,.08) 44%,rgba(180,215,255,.04) 72%,rgba(120,180,255,0) 100%);}',
    '.fxc-sp-tag{position:absolute;left:0;top:0;font:600 9px/1 ui-monospace,Menlo,monospace;pointer-events:none;',
    'letter-spacing:.3em;color:rgba(255,238,205,.55);opacity:0;will-change:transform,opacity;}',
  ].join('');

  var layer = null;
  var dim = null;
  var rim = null;
  var tag = null;
  var canvas = null;
  var ctx = null;
  var poolSprite = null;
  var raf = 0;
  var alive = false;
  var px = -9999;
  var py = -9999;
  var ex = -9999;
  var ey = -9999;
  var has = false;
  var t0 = 0;
  var lastDraw = 0;
  var dimHalf = 0;
  var motes = [];
  var rays = [];
  var fade = 0;

  function makePoolSprite() {
    var sz = Math.ceil(R * 2.2);
    var c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    var g = c.getContext('2d');
    var cx = sz / 2;
    var pool = g.createRadialGradient(cx, cx, R * 0.1, cx, cx, R * 1.06);
    pool.addColorStop(0, 'rgba(255,242,214,.10)');
    pool.addColorStop(0.62, 'rgba(255,228,180,.05)');
    pool.addColorStop(0.92, 'rgba(190,220,255,.035)');
    pool.addColorStop(1, 'rgba(120,180,255,0)');
    g.fillStyle = pool;
    g.fillRect(0, 0, sz, sz);
    return c;
  }

  function resize() {
    var d = U.dpr();
    var w = window.innerWidth;
    var h = window.innerHeight;
    canvas.width = Math.floor(w * d);
    canvas.height = Math.floor(h * d);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (dim) {
      var side = Math.ceil(Math.max(w, h) * 2.2) + 200;
      dimHalf = side / 2;
      dim.style.width = side + 'px';
      dim.style.height = side + 'px';
      dim.style.margin = '-' + dimHalf + 'px 0 0 -' + dimHalf + 'px';
    }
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

    // 光柱：从光池往斜上方打出去的扇形（简化 5 道，省去每帧 9 次 createLinearGradient）
    ctx.save();
    ctx.translate(ex, ey);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,234,188,.032)';
    for (var i = 0; i < rays.length; i += 2) {
      var ray = rays[i];
      var ang = ray.a + (now * ray.sp);
      var half = ray.w;
      var len = R * 3.1 * ray.len * pop;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - half) * len, Math.sin(ang - half) * len);
      ctx.lineTo(Math.cos(ang + half) * len, Math.sin(ang + half) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 光池：预烘焙贴图一次性 drawImage（替代每帧 createRadialGradient）
    if (poolSprite) {
      var hs = poolSprite.width / 2;
      ctx.drawImage(poolSprite, ex - hs, ey + 8 - hs);
    }

    // 尘埃
    for (var m = 0; m < motes.length; m += 1) {
      var mo = motes[m];
      mo.a += mo.sp * 0.014;
      var dd = mo.d + Math.sin(now / 1600 + mo.ph) * 10 * mo.drift;
      var mx = ex + Math.cos(mo.a) * dd;
      var my = ey + Math.sin(mo.a) * dd * 0.92;
      var glow = U.clamp(1 - dd / (R * 1.05), 0, 1);
      var tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 620 + mo.ph));
      ctx.fillStyle = 'rgba(255,244,216,' + (glow * tw * 0.7).toFixed(2) + ')';
      ctx.fillRect(mx - mo.s, my - mo.s, mo.s * 2, mo.s * 2);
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

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(50) : 20;
    if (lastDraw && now - lastDraw < minGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastDraw = now;
    ex += (px - ex) * 0.28;
    ey += (py - ey) * 0.28;
    fade += ((has ? 1 : 0) - fade) * 0.20;
    var tx = 'translate3d(' + Math.round(ex) + 'px,' + Math.round(ey) + 'px,0)';
    dim.style.transform = tx;
    dim.style.opacity = fade.toFixed(3);
    rim.style.transform = tx;
    rim.style.opacity = fade.toFixed(3);
    tag.style.opacity = (fade * 0.8).toFixed(3);
    tag.style.transform = 'translate3d(' + Math.round(ex + R * 0.72) + 'px,' + Math.round(ey + R * 0.72) + 'px,0) translate(-50%,-50%)';
    draw(now);
    if (has || fade > 0.01) raf = requestAnimationFrame(frame);
  }

  function paintNow() {
    var tx = 'translate3d(' + Math.round(ex) + 'px,' + Math.round(ey) + 'px,0)';
    dim.style.transform = tx;
    dim.style.opacity = fade.toFixed(3);
    rim.style.transform = tx;
    rim.style.opacity = fade.toFixed(3);
    tag.style.opacity = (fade * 0.8).toFixed(3);
    tag.style.transform = 'translate3d(' + Math.round(ex + R * 0.72) + 'px,' + Math.round(ey + R * 0.72) + 'px,0) translate(-50%,-50%)';
  }

  function show(on) {
    has = on;
    if (on) {
      ex = px;
      ey = py;
      fade = Math.max(fade, 0.62);   // 首帧就压暗，别等渐入
      paintNow();
      draw(performance.now());
      kick();
    } else {
      fade = 0;
      paintNow();
      if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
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
    } else {
      kick();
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
    poolSprite = makePoolSprite();

    dim = document.createElement('div');
    dim.className = 'fxc-sp-dim';
    layer.appendChild(dim);

    rim = document.createElement('div');
    rim.className = 'fxc-sp-rim';
    layer.appendChild(rim);

    tag = document.createElement('div');
    tag.className = 'fxc-sp-tag';
    tag.textContent = 'FOLLOW';
    layer.appendChild(tag);

    resize();
    seed();
    alive = true;
    has = false;
    lastDraw = 0;
    t0 = performance.now();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize);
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
    poolSprite = null;
    dim = null;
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
