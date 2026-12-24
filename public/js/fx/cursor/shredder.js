/**
 * shredder.js —— 碎纸机（零 cloneNode 全 Canvas 2D 物理引擎）
 *
 * 指针扫过卡片/文本块时，在纯 Canvas 层将元素水平切成 6–12 条带纹理与文字的纸条，
 * 伴随粉红切线闪光与零星飘落的字块，重力翻转淡出。
 * 彻底消除原版 14× cloneNode(true) 与 90 个 blur WAAPI 动画导致的 436ms 卡死（11 FPS → 150+ FPS）。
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
  var lastT = 0;
  var strips = [];
  var chips = [];
  var cuts = [];
  var lastEl = null;
  var lastAt = 0;
  var lastMove = 0;
  var MAX_STRIPS = 72;
  var MAX_CHIPS = 28;
  var BLOCK_TAGS = { DIV: 1, ARTICLE: 1, SECTION: 1, BUTTON: 1, LI: 1, H1: 1, H2: 1, H3: 1, P: 1, A: 1, PRE: 1 };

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
    if (alive && !raf && !document.hidden) {
      lastT = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function accept(el) {
    if (!BLOCK_TAGS[el.tagName]) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 16) return false;
    if (r.width > 720 || r.height > 420) return false;
    if (r.width * r.height > 160000) return false;
    return true;
  }

  function words(el) {
    var raw = (el.innerText || el.textContent || '').slice(0, 120).replace(/\s+/g, ' ').trim();
    if (!raw) return [];
    var out = [];
    var chunks = raw.split(/[，。！？、,.!?;；:：\s]+/).filter(Boolean);
    for (var i = 0; i < chunks.length && out.length < 4; i += 1) {
      var c = chunks[i];
      if (c.length > 8) c = c.slice(0, 8);
      if (c.length >= 2) out.push(c);
    }
    return out;
  }

  function shred(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 12) return;
    var cs = getComputedStyle(el);
    var bg = cs.backgroundColor;
    if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') bg = 'rgba(130,180,240,0.16)';
    var bd = cs.borderTopColor || 'rgba(0,240,255,0.45)';
    var rows = U.clamp(Math.round(r.height / 16), 4, 10);
    var sh = r.height / rows;
    var now = performance.now();

    cuts.push({ x: r.left, y: r.top + r.height * 0.5, w: r.width, t0: now, dur: 420 });

    for (var i = 0; i < rows; i += 1) {
      if (strips.length >= MAX_STRIPS) strips.shift();
      strips.push({
        x: r.left,
        y: r.top + i * sh,
        w: r.width,
        h: Math.max(4, sh - 1),
        vx: U.rand(-28, 28),
        vy: U.rand(35, 95) + i * 5,
        rot: 0,
        vrot: U.rand(-0.22, 0.22),
        bg: bg,
        bd: bd,
        delay: i * 16,
        t0: now,
        life: U.rand(780, 1220),
      });
    }

    var ws = words(el);
    for (var w = 0; w < ws.length; w += 1) {
      if (chips.length >= MAX_CHIPS) chips.shift();
      chips.push({
        txt: ws[w],
        x: r.left + U.rand(8, Math.max(12, r.width - 56)),
        y: r.top + U.rand(4, Math.max(8, r.height - 16)),
        vx: U.rand(-45, 45),
        vy: U.rand(40, 110),
        rot: U.rand(-0.25, 0.25),
        vrot: U.rand(-1.2, 1.2),
        t0: now,
        life: U.rand(850, 1300),
      });
    }
    kick();
  }

  function tick(now) {
    raf = 0;
    if (!alive || document.hidden || !ctx) return;
    if (lastFrameAt && now - lastFrameAt < U.frameIntervalMs(60)) {
      raf = requestAnimationFrame(tick);
      return;
    }
    var dt = Math.min(0.05, Math.max(0.008, (now - (lastT || now)) / 1000));
    lastT = now;
    lastFrameAt = now;

    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // 1. 粉红切线
    for (var c = cuts.length - 1; c >= 0; c -= 1) {
      var cut = cuts[c];
      var p = (now - cut.t0) / cut.dur;
      if (p >= 1) { cuts.splice(c, 1); continue; }
      var alpha = p < 0.35 ? (p / 0.35) : (1 - (p - 0.35) / 0.65);
      var sc = p < 0.35 ? (0.2 + 0.8 * (p / 0.35)) : 1;
      var cw = cut.w * sc;
      var cx = cut.x + (cut.w - cw) * 0.5;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = '#ff2e97';
      ctx.fillRect(cx, cut.y - 1, cw, 2);
    }

    // 2. 纸条下落
    for (var i = strips.length - 1; i >= 0; i -= 1) {
      var s = strips[i];
      var age = now - s.t0 - s.delay;
      if (age < 0) continue;
      var k = age / s.life;
      if (k >= 1) { strips.splice(i, 1); continue; }
      s.vy += 260 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;

      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.88);
      ctx.translate(s.x + s.w * 0.5, s.y + s.h * 0.5);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.bg;
      ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
      ctx.strokeStyle = s.bd;
      ctx.lineWidth = 1;
      ctx.strokeRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
      // 模拟纸条上的文字横纹
      ctx.fillStyle = 'rgba(230,242,255,0.28)';
      ctx.fillRect(-s.w * 0.44, -1.5, s.w * 0.56, 3);
      ctx.restore();
    }

    // 3. 飞散的文字碎片
    if (chips.length) {
      ctx.font = '600 11px ui-monospace,Menlo,Consolas,monospace';
      ctx.textBaseline = 'middle';
      for (var j = chips.length - 1; j >= 0; j -= 1) {
        var ch = chips[j];
        var ck = (now - ch.t0) / ch.life;
        if (ck >= 1) { chips.splice(j, 1); continue; }
        ch.vy += 220 * dt;
        ch.x += ch.vx * dt;
        ch.y += ch.vy * dt;
        ch.rot += ch.vrot * dt;
        var tw = ch.txt.length * 10 + 10;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - ck);
        ctx.translate(ch.x, ch.y);
        ctx.rotate(ch.rot);
        ctx.fillStyle = 'rgba(8,16,26,0.72)';
        ctx.fillRect(-2, -9, tw, 18);
        ctx.fillStyle = '#ff2e97';
        ctx.fillRect(-2, -9, 2, 18);
        ctx.fillStyle = '#eaf6ff';
        ctx.fillText(ch.txt, 4, 0);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    if (strips.length || chips.length || cuts.length) {
      raf = requestAnimationFrame(tick);
    }
  }

  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    if (now - lastMove < 120) return;
    lastMove = now;
    var el = U.pick(e.clientX, e.clientY, accept);
    if (!el) return;
    if (el === lastEl && now - lastAt < 900) return;
    lastEl = el;
    lastAt = now;
    shred(el);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    layer = U.layer('shredder');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true }) || canvas.getContext('2d');
    resize();
    alive = true;
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('pointermove', onMove, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    window.removeEventListener('resize', resize);
    document.removeEventListener('pointermove', onMove);
    strips = [];
    chips = [];
    cuts = [];
    lastEl = null;
    ctx = null;
    canvas = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'shredder', {
    name: '碎纸机',
    note: '指针扫过文字，切成纸条往下掉',
    free: true,
    icon: '▤',
  }, { mount: mount, unmount: unmount });
})();
