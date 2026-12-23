/**
 * timestop.js —— 时间停止
 *
 * 光标附近 200px 的一切都慢下来：所有正在跑的 CSS 动画被暂停（animation-play-state），
 * 覆盖层用 backdrop-filter 在指针周围结一层霜，canvas 画一圈冰晶 + 逆行的钟表指针 + 霜尘。
 * 指针移开，霜化开，动画继续。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var RADIUS = 200;      // 结霜半径
  var KEEP = 250;        // 迟滞：离开这个距离才解冻
  var CSS = [
    'html .fxc-ts-pause{animation-play-state:paused !important;}',
    '.fxc-ts-frost{position:absolute;inset:0;opacity:0;transition:opacity .28s ease;',
    'backdrop-filter:blur(2px) saturate(.45) brightness(1.18) contrast(.92);',
    '-webkit-backdrop-filter:blur(2px) saturate(.45) brightness(1.18) contrast(.92);',
    '-webkit-mask-image:radial-gradient(circle 240px at var(--fx-x,50%) var(--fx-y,50%),#000 0%,rgba(0,0,0,.92) 38%,rgba(0,0,0,.45) 66%,transparent 78%);',
    'mask-image:radial-gradient(circle 240px at var(--fx-x,50%) var(--fx-y,50%),#000 0%,rgba(0,0,0,.92) 38%,rgba(0,0,0,.45) 66%,transparent 78%);}',
    '.fxc-ts-frost.on{opacity:1;}',
    '.fxc-ts-badge{position:absolute;left:0;top:0;font:600 10px/1 ui-monospace,Menlo,monospace;',
    'letter-spacing:.34em;color:rgba(198,235,255,.9);text-shadow:0 0 10px rgba(120,200,255,.9);',
    'transform:translate(-50%,0);white-space:nowrap;opacity:0;transition:opacity .2s;}',
    '.fxc-ts-badge.on{opacity:1;}',
    '.fxc-ts-flash{position:absolute;inset:0;background:radial-gradient(circle 420px at var(--fx-x,50%) var(--fx-y,50%),rgba(180,230,255,.20),rgba(120,200,255,.06) 45%,transparent 70%);',
    'opacity:0;transition:opacity .2s;}',
    '.fxc-ts-flash.on{opacity:1;}',
  ].join('');

  var layer = null;
  var canvas = null;
  var ctx = null;
  var frost = null;
  var flash = null;
  var badge = null;
  var raf = 0;
  var alive = false;
  var px = -9999;
  var py = -9999;
  var has = false;
  var ex = -9999;
  var ey = -9999;
  var frozen = [];
  var targets = [];
  var refreshTimer = 0;
  var t0 = 0;
  var shards = [];

  /* ------------------------------------------------------------ 目标收集 */

  function collect() {
    var seen = [];
    var i;
    if (document.getAnimations) {
      var anims = document.getAnimations();
      for (i = 0; i < anims.length; i += 1) {
        var target = anims[i].effect && anims[i].effect.target;
        if (!target || target.nodeType !== 1) continue;
        if (seen.indexOf(target) >= 0) continue;
        if (U.skip(target)) continue;
        seen.push(target);
        if (seen.length >= 160) break;
      }
    }
    if (!seen.length) {
      var nodes = document.querySelectorAll('[class]');
      for (i = 0; i < nodes.length && seen.length < 160; i += 1) {
        var el = nodes[i];
        if (U.skip(el)) continue;
        var cs = getComputedStyle(el);
        if (cs.animationName && cs.animationName !== 'none') seen.push(el);
      }
    }
    targets = seen;
  }

  function scheduleCollect() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      if (alive) collect();
    }, 400);
  }

  /* ------------------------------------------------------------ 冻结 / 解冻 */

  function freeze(el) {
    if (el.classList.contains('fxc-ts-pause')) return;
    el.classList.add('fxc-ts-pause');
    frozen.push(el);
  }

  function thaw(el) {
    el.classList.remove('fxc-ts-pause');
    var i = frozen.indexOf(el);
    if (i >= 0) frozen.splice(i, 1);
  }

  function thawAll() {
    for (var i = 0; i < frozen.length; i += 1) frozen[i].classList.remove('fxc-ts-pause');
    frozen = [];
  }

  function updateFreeze() {
    var i;
    for (i = frozen.length - 1; i >= 0; i -= 1) {
      var f = frozen[i];
      if (!f.isConnected) {
        frozen.splice(i, 1);
        continue;
      }
      if (!hit(f.getBoundingClientRect(), KEEP)) thaw(f);
    }
    for (i = 0; i < targets.length; i += 1) {
      var el = targets[i];
      if (!el.isConnected) continue;
      if (el.classList.contains('fxc-ts-pause')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (hit(r, RADIUS)) freeze(el);
    }
  }

  function hit(r, radius) {
    var nx = U.clamp(px, r.left, r.right);
    var ny = U.clamp(py, r.top, r.bottom);
    var dx = px - nx;
    var dy = py - ny;
    return dx * dx + dy * dy < radius * radius;
  }

  /* ------------------------------------------------------------ 冰晶 */

  function makeShards() {
    shards = [];
    for (var i = 0; i < 16; i += 1) {
      var a = (i / 16) * Math.PI * 2 + U.rand(-0.08, 0.08);
      shards.push({
        a: a,
        len: U.rand(0.55, 1.15),
        w: U.rand(0.06, 0.16),
        phase: U.rand(0, 6.28),
        grow: 0,
      });
    }
  }

  function draw(now) {
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    if (!has) return;

    var grow = Math.min(1, (now - t0) / 520);
    var pulse = 0.5 + 0.5 * Math.sin(now / 420);

    // 外圈冷雾
    var halo = ctx.createRadialGradient(ex, ey, RADIUS * 0.3, ex, ey, RADIUS * 1.5);
    halo.addColorStop(0, 'rgba(190,235,255,.10)');
    halo.addColorStop(0.5, 'rgba(140,200,255,.06)');
    halo.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.beginPath();
    ctx.arc(ex, ey, RADIUS * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();

    // 冰晶放射
    for (var i = 0; i < shards.length; i += 1) {
      var s = shards[i];
      s.grow += (grow - s.grow) * 0.12;
      var inner = RADIUS * 0.92;
      var outer = RADIUS * (0.95 + s.len * 0.22) * s.grow;
      var ca = Math.cos(s.a);
      var sa = Math.sin(s.a);
      var bx = ex + ca * inner;
      var by = ey + sa * inner;
      ctx.beginPath();
      ctx.moveTo(bx - sa * 5, by + ca * 5);
      ctx.lineTo(ex + ca * outer, ey + sa * outer);
      ctx.lineTo(bx + sa * 5, by - ca * 5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(214,244,255,' + (0.05 + 0.10 * pulse).toFixed(3) + ')';
      ctx.fill();
      // 分叉
      if (i % 2 === 0) {
        var mx = ex + ca * inner * 1.1;
        var my = ey + sa * inner * 1.1;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx - sa * 14 * s.grow, my + ca * 14 * s.grow);
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + sa * 14 * s.grow, my - ca * 14 * s.grow);
        ctx.strokeStyle = 'rgba(224,248,255,.22)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 霜环
    ctx.beginPath();
    ctx.arc(ex, ey, RADIUS * 0.98, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(210,242,255,' + (0.26 + 0.16 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([2, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 逆行的钟：刻度 + 指针
    ctx.beginPath();
    ctx.arc(ex, ey, RADIUS * 0.66, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(180,230,255,.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    for (var k = 0; k < 12; k += 1) {
      var ta = (k / 12) * Math.PI * 2;
      var r1 = RADIUS * 0.60;
      var r2 = RADIUS * (k % 3 === 0 ? 0.54 : 0.57);
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ta) * r1, ey + Math.sin(ta) * r1);
      ctx.lineTo(ex + Math.cos(ta) * r2, ey + Math.sin(ta) * r2);
      ctx.strokeStyle = 'rgba(210,240,255,' + (k % 3 === 0 ? 0.42 : 0.2) + ')';
      ctx.lineWidth = k % 3 === 0 ? 1.6 : 1;
      ctx.stroke();
    }
    var hand = -(now - t0) / 2600;            // 一直倒退
    var hand2 = hand * 12;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.cos(hand) * RADIUS * 0.42, ey + Math.sin(hand) * RADIUS * 0.42);
    ctx.strokeStyle = 'rgba(235,250,255,.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.cos(hand2) * RADIUS * 0.56, ey + Math.sin(hand2) * RADIUS * 0.56);
    ctx.strokeStyle = 'rgba(180,225,255,.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, ey, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fill();

    // 霜尘
    for (var p = 0; p < 22; p += 1) {
      var ph = (now / 5200 + p * 0.137) % 1;
      var pa = p * 2.4 + now / 9000;
      var pd = RADIUS * (0.25 + ph * 0.95);
      var alpha = (1 - ph) * 0.55;
      ctx.beginPath();
      ctx.arc(ex + Math.cos(pa) * pd, ey + Math.sin(pa) * pd * 0.92, 1.1 + (1 - ph), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(226,246,255,' + alpha.toFixed(3) + ')';
      ctx.fill();
    }
  }

  function frame() {
    if (!alive) return;
    ex += (px - ex) * 0.28;
    ey += (py - ey) * 0.28;
    updateFreeze();
    draw(performance.now());
    raf = requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ 事件 */

  function place() {
    frost.style.setProperty('--fx-x', ex + 'px');
    frost.style.setProperty('--fx-y', ey + 'px');
    flash.style.setProperty('--fx-x', ex + 'px');
    flash.style.setProperty('--fx-y', ey + 'px');
    frost.classList.toggle('on', has);
    flash.classList.toggle('on', has);
    badge.style.transform = 'translate(' + (ex + 18) + 'px,' + (ey + RADIUS * 0.5) + 'px)';
    badge.classList.toggle('on', has);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!has) {
      has = true;
      ex = px;
      ey = py;
      t0 = performance.now();
      makeShards();
    }
    place();
  }

  function onLeave() {
    has = false;
    place();
    thawAll();
  }

  function onResize() {
    if (!canvas) return;
    var d = U.dpr();
    canvas.width = Math.floor(window.innerWidth * d);
    canvas.height = Math.floor(window.innerHeight * d);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    scheduleCollect();
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.hideCursor();
    U.styleOnce('fxc-ts-css', CSS);
    layer = U.layer('timestop');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d');
    onResize();

    frost = document.createElement('div');
    frost.className = 'fxc-ts-frost';
    layer.appendChild(frost);
    flash = document.createElement('div');
    flash.className = 'fxc-ts-flash';
    layer.appendChild(flash);
    badge = document.createElement('div');
    badge.className = 'fxc-ts-badge';
    badge.textContent = 'TIME  STOP';
    layer.appendChild(badge);

    makeShards();
    collect();
    alive = true;
    t0 = performance.now();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', scheduleCollect, { passive: true });
    window.addEventListener('resize', onResize);
    raf = requestAnimationFrame(frame);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(refreshTimer);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', scheduleCollect);
    window.removeEventListener('resize', onResize);
    thawAll();
    targets = [];
    U.showCursor();
    U.dropStyle('fxc-ts-css');
    ctx = null;
    canvas = null;
    frost = null;
    flash = null;
    badge = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'timestop', {
    name: '时间停止',
    note: '指针附近动画全部冻结，结一层会融化的霜',
    free: false,
    icon: '❄',
  }, { mount: mount, unmount: unmount });
})();
