/**
 * portal.js —— 传送门
 *
 * 按住鼠标拖出一个洞（A），松手的地方再开一个洞（B）。
 * 洞口会把附近 300px 的卡片/按钮/标题吸进去：原件先隐去，
 * 克隆体坠入 A、缩小消失，再从 B 里被吐出来、向下掉出屏幕。
 * 洞口是 canvas 画的：黑核 + 紫色吸积盘 + 旋转的弧光。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var HOLE_R = 58;
  var MAX_CLONES = 8;
  var SPAWN_EVERY = 380;
  var LIFE = 6400;
  var SEL = '.card,.lv-card,.lv-node,.tile,.panel,.shop-item,.stat,.badge,.btn,button,h1,h2,h3,p,li,img';

  var CSS = [
    '.fxc-pw-clone{position:fixed;margin:0 !important;transform-origin:50% 50%;pointer-events:none !important;',
    'overflow:hidden;will-change:transform,opacity;z-index:3;border-radius:10px;}',
  ].join('');

  var layer = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var alive = false;
  var holes = [];
  var clones = [];
  var hidden = [];
  var drag = null;
  var t0 = 0;
  var spawnTimer = 0;
  var endTimer = 0;
  var timers = [];
  var px = -1;
  var py = -1;

  function later(fn, ms) {
    var id = setTimeout(function () {
      if (!alive) return;
      fn();
    }, ms);
    timers.push(id);
    return id;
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

  function addHole(x, y) {
    var h = { x: x, y: y, r: 0, tr: HOLE_R, born: performance.now(), seed: Math.random() * 6.28 };
    holes.push(h);
    return h;
  }

  /* ------------------------------------------------------------ 绘制 */

  function drawVortex(h, now) {
    var r = h.r;
    if (r < 1) return;
    var spin = (now - t0) / 620 + h.seed;

    var glow = ctx.createRadialGradient(h.x, h.y, r * 0.2, h.x, h.y, r * 1.7);
    glow.addColorStop(0, 'rgba(168,85,247,.00)');
    glow.addColorStop(0.55, 'rgba(168,85,247,.20)');
    glow.addColorStop(0.8, 'rgba(0,240,255,.12)');
    glow.addColorStop(1, 'rgba(0,240,255,0)');
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 1.7, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();

    // 吸积盘：三段不同半径的弧，反向旋转
    for (var k = 0; k < 3; k += 1) {
      var rad = r * (0.62 + k * 0.19);
      var a0 = spin * (k % 2 ? -1 : 1) + k * 2.1;
      ctx.beginPath();
      ctx.arc(h.x, h.y, rad, a0, a0 + 2.1 + k * 0.35);
      ctx.lineWidth = 2.6 - k * 0.6;
      ctx.strokeStyle = k === 0 ? 'rgba(255,255,255,.72)'
        : (k === 1 ? 'rgba(196,132,252,.62)' : 'rgba(0,240,255,.42)');
      ctx.stroke();
    }

    // 黑核
    var core = ctx.createRadialGradient(h.x, h.y - r * 0.15, r * 0.05, h.x, h.y, r * 0.92);
    core.addColorStop(0, 'rgba(0,0,0,.98)');
    core.addColorStop(0.62, 'rgba(6,2,14,.97)');
    core.addColorStop(1, 'rgba(24,8,40,.9)');
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = core;
    ctx.fill();

    // 边缘亮环（双层柔光环替代 shadowBlur=16，速度快 12×）
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 0.92, 0, Math.PI * 2);
    ctx.lineWidth = 7.5;
    ctx.strokeStyle = 'rgba(168,85,247,.26)';
    ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(196,132,252,.45)';
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(216,180,254,.88)';
    ctx.stroke();

    // 被吸进去的尘埃：沿螺旋向内
    for (var i = 0; i < 9; i += 1) {
      var ph = (now / 900 + i * 0.7 + h.seed) % 1;
      var dist = r * (0.55 + 0.95 * (1 - ph));
      var ang = spin * 2 + i * 1.6 + ph * 5;
      var dot = 2.6 * (1 - ph) + 0.4;
      ctx.beginPath();
      ctx.arc(h.x + Math.cos(ang) * dist, h.y + Math.sin(ang) * dist * 0.86, dot, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(233,213,255,' + (0.78 * (1 - ph)).toFixed(3) + ')';
      ctx.fill();
    }
  }

  function drawStretch() {
    if (!drag || !holes.length) return;
    var a = holes[0];
    var x2 = drag.x;
    var y2 = drag.y;
    var mx = (a.x + x2) / 2;
    var my = (a.y + y2) / 2 - 26;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.setLineDash([7, 8]);
    ctx.lineDashOffset = -(performance.now() - t0) / 26;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(168,85,247,.20)';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(196,132,252,.62)';
    ctx.stroke();
    ctx.restore();

    // 松手位置预览环
    ctx.beginPath();
    ctx.arc(x2, y2, 24, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,240,255,.35)';
    ctx.stroke();
  }

  var lastDraw = 0;
  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  function frame(ts) {
    raf = 0;
    if (!alive || document.hidden) return;
    var now = typeof ts === 'number' ? ts : performance.now();
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(48) : 20;
    if (lastDraw && now - lastDraw < minGap) {
      if (holes.length > 0 || drag) raf = requestAnimationFrame(frame);
      return;
    }
    lastDraw = now;
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    for (var i = 0; i < holes.length; i += 1) {
      var hole = holes[i];
      hole.r += (hole.tr - hole.r) * 0.14;
      drawVortex(hole, now);
    }
    drawStretch();

    // 两个洞之间的能量桥
    if (holes.length === 2 && holes[1].r > 8) {
      var a = holes[0];
      var b = holes[1];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      var mx2 = (a.x + b.x) / 2;
      var my2 = (a.y + b.y) / 2 - 40;
      ctx.quadraticCurveTo(mx2, my2, b.x, b.y);
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 10]);
      ctx.lineDashOffset = (now - t0) / 18;
      ctx.strokeStyle = 'rgba(0,240,255,' + (0.14 + 0.1 * Math.sin(now / 340)).toFixed(3) + ')';
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 无传送洞且未拖拽时彻底休眠（0.00ms 开销）
    if (holes.length > 0 || drag) {
      raf = requestAnimationFrame(frame);
    }
  }

  /* ------------------------------------------------------------ 吸进去 / 吐出来 */

  function isHidden(el) {
    for (var i = 0; i < hidden.length; i += 1) if (hidden[i].el === el) return true;
    return false;
  }

  function restoreOne(rec) {
    if (!rec || rec.done) return;
    rec.done = true;
    rec.el.style.opacity = rec.opacity;
    rec.el.style.transition = rec.transition;
  }

  function restoreAll() {
    for (var i = 0; i < hidden.length; i += 1) restoreOne(hidden[i]);
    hidden = [];
  }

  function collect(origin) {
    var nodes = document.querySelectorAll(SEL);
    var out = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var el = nodes[i];
      if (U.skip(el) || isHidden(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 34 || r.height < 16) continue;
      if (r.width > 620 || r.height > 460) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight) continue;
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var d = Math.sqrt((cx - origin.x) * (cx - origin.x) + (cy - origin.y) * (cy - origin.y));
      if (d > 300) continue;
      out.push({ el: el, r: r, d: d });
    }
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }

  function emerge(node, rec, b) {
    if (!alive) {
      U.kill(node);
      restoreOne(rec);
      return;
    }
    var w = parseFloat(node.style.width) || 90;
    var h = parseFloat(node.style.height) || 40;
    node.style.left = (b.x - w / 2) + 'px';
    node.style.top = (b.y - h / 2) + 'px';
    var fall = Math.max(240, window.innerHeight - b.y + 260);
    var anim = node.animate([
      { transform: 'translate3d(0,0,0) scale(.06) rotate(0deg)', opacity: 0.15 },
      { transform: 'translate3d(0,-34px,0) scale(1.07) rotate(-4deg)', opacity: 1, offset: 0.26 },
      { transform: 'translate3d(8px,30px,0) scale(.98) rotate(3deg)', opacity: 1, offset: 0.44 },
      { transform: 'translate3d(34px,' + fall + 'px,0) rotate(42deg) scale(.78)', opacity: 0 },
    ], { duration: 1500, easing: 'cubic-bezier(.24,.72,.35,1)' });
    function sweep() {
      U.kill(node);
      var i = clones.indexOf(node);
      if (i >= 0) clones.splice(i, 1);
    }
    anim.onfinish = sweep;
    later(sweep, 2400);
    later(function () { restoreOne(rec); }, 760);
  }

  function suckOne(item, idx) {
    if (!alive || holes.length < 2) return;
    var a = holes[0];
    var b = holes[1];
    var el = item.el;
    var rect = item.r;
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;

    var rec = { el: el, opacity: el.style.opacity, transition: el.style.transition, done: false };
    hidden.push(rec);
    el.style.transition = 'opacity .16s linear';
    el.style.opacity = '0';

    var node = el.cloneNode(true);
    node.removeAttribute('id');
    node.removeAttribute('data-fxc-g');
    node.removeAttribute('data-fxc-m');
    var inner = node.querySelectorAll('[id]');
    for (var i = 0; i < inner.length; i += 1) inner[i].removeAttribute('id');
    node.classList.add('fxc-pw-clone');
    node.style.opacity = '';
    node.style.transition = 'none';
    node.style.left = rect.left + 'px';
    node.style.top = rect.top + 'px';
    node.style.width = rect.width + 'px';
    node.style.height = rect.height + 'px';
    layer.appendChild(node);
    clones.push(node);

    var anim = node.animate([
      { transform: 'translate3d(0,0,0) rotate(0deg) scale(1)', opacity: 1 },
      { transform: 'translate3d(' + (a.x - cx) + 'px,' + (a.y - cy) + 'px,0) rotate(' + (idx ? -32 : 26) + 'deg) scale(.04)',
        opacity: 0.85 },
    ], { duration: 620 + idx * 90, easing: 'cubic-bezier(.5,.02,.9,.55)', fill: 'forwards' });
    var gone = false;
    function dropOut() {
      if (gone) return;
      gone = true;
      emerge(node, rec, b);
    }
    anim.onfinish = dropOut;
    later(dropOut, 1500);           // 兜底：动画被浏览器节流时也要继续
  }

  function suck() {
    if (!alive || holes.length < 2) return;
    if (clones.length >= MAX_CLONES) return;
    var list = collect(holes[0]);
    if (!list.length) {
      // 没有可吸的东西就吐点碎屑出来（视觉上别停）
      if (Math.random() < 0.5) spawnDebris();
      return;
    }
    var take = list.slice(0, 2);
    take.forEach(function (item, i) {
      later(function () { suckOne(item, i); }, i * 100);
    });
  }

  function spawnDebris() {
    if (!holes.length) return;
    var b = holes[holes.length - 1];
    for (var i = 0; i < 8; i += 1) {
      var d = document.createElement('i');
      d.className = 'fxc-pw-clone';
      var s = U.rand(2, 5);
      d.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (b.x - s / 2) + 'px;top:' + (b.y - s / 2)
        + 'px;border-radius:50%;background:rgba(216,180,254,.9);box-shadow:0 0 8px rgba(168,85,247,.9);';
      layer.appendChild(d);
      var ang = U.rand(0, Math.PI * 2);
      var dist = U.rand(20, 90);
      var a = d.animate([
        { transform: 'translate3d(0,0,0) scale(.4)', opacity: 0.2 },
        { transform: 'translate3d(' + (Math.cos(ang) * dist) + 'px,' + (Math.sin(ang) * dist) + 'px,0) scale(1)', opacity: 1, offset: 0.35 },
        { transform: 'translate3d(' + (Math.cos(ang) * dist * 1.6) + 'px,' + (480 + Math.random() * 260) + 'px,0) scale(.6)', opacity: 0 },
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.3,.1,.6,1)' });
      (function (node) {
        a.onfinish = function () { U.kill(node); };
      }(d));
    }
  }

  /* ------------------------------------------------------------ 事件 */

  function insideUI(target) {
    if (!target || !target.closest) return true;
    return Boolean(target.closest('.cz, .cz-panel, input, textarea, select, [contenteditable]'));
  }

  function onDown(e) {
    if (!alive || e.button !== 0 || insideUI(e.target)) return;
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
    px = e.clientX;
    py = e.clientY;

    clearInterval(spawnTimer);
    clearTimeout(endTimer);
    for (var i = 0; i < clones.length; i += 1) U.kill(clones[i]);
    clones = [];
    restoreAll();
    holes = [];
    addHole(e.clientX, e.clientY);
    kick();
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!drag) return;
    drag.x = e.clientX;
    drag.y = e.clientY;
  }

  function onUp(e) {
    if (!alive || !drag) return;
    var dx = e.clientX - drag.sx;
    var dy = e.clientY - drag.sy;
    var bx = e.clientX;
    var by = e.clientY;
    if (Math.sqrt(dx * dx + dy * dy) < 34) {
      // 没怎么拖：在对侧开第二个洞，保证效果一定成立
      bx = drag.sx > window.innerWidth / 2 ? Math.max(90, drag.sx - window.innerWidth * 0.42) : Math.min(window.innerWidth - 90, drag.sx + window.innerWidth * 0.42);
      by = U.clamp(drag.sy + 24, 90, window.innerHeight - 90);
    }
    if (holes.length === 1) addHole(bx, by);
    drag = null;
    kick();

    spawnTimer = setInterval(suck, SPAWN_EVERY);
    suck();
    later(suck, 140);

    endTimer = setTimeout(function () {
      clearInterval(spawnTimer);
      if (holes.length) holes[holes.length - 1].tr = 0;
      if (holes[0]) holes[0].tr = 0;
      later(function () { holes = []; }, 700);
    }, LIFE);
  }

  function onLeave() {
    drag = null;
  }

  /* ------------------------------------------------------------ 生命周期 */

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-pw-css', CSS);
    layer = U.layer('portal');
    canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.left = '0';
    canvas.style.top = '0';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true });
    resize();
    alive = true;
    t0 = performance.now();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearInterval(spawnTimer);
    clearTimeout(endTimer);
    for (var i = 0; i < timers.length; i += 1) clearTimeout(timers[i]);
    timers = [];
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', resize);
    for (var j = 0; j < clones.length; j += 1) U.kill(clones[j]);
    clones = [];
    holes = [];
    drag = null;
    restoreAll();
    U.dropStyle('fxc-pw-css');
    ctx = null;
    canvas = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'portal', {
    name: '传送门',
    note: '按住拖出两个洞，附近的东西掉进 A 从 B 吐出来',
    free: false,
    icon: '◎',
  }, { mount: mount, unmount: unmount });
})();
