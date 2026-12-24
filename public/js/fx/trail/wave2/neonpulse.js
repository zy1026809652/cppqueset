/**
 * neonpulse.js —— 霓虹脉冲（第二批 #3）
 *
 * 指针每滑过一段距离，就在轨迹上「点亮」一枚霓虹圆环：
 * 先是一颗白光核猛地炸亮，随后圆环外扩、呼吸两下，
 * 再按点亮顺序一个一个熄灭 —— 像一条被甩在身后的赛博灯带。
 *
 * 相邻圆环之间还会牵一段淡淡的霓虹线，让整串灯连成轨迹。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var STEP = 46;        // 每隔这么远点一枚环
  var LIGHT = 120;      // 点亮阶段的时长
  var HOLD = 200;       // 呼吸保持
  var FADE = 560;       // 熄灭阶段
  var LIFE = LIGHT + HOLD + FADE;
  var MAX_RING = 64;

  // 青 / 品红 / 紫 / 薄荷，四种霓虹轮着来
  var HUES = [188, 322, 268, 158];

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9978);
    var ctx = L.ctx;
    var rings = [];
    var last = null;
    var travel = 0;
    var seq = 0;
    var pointer = null;
    var lastMove = 0;

    function emit(x, y, now) {
      if (!C.onScreen(x, y, 40)) return;
      rings.push({
        x: x,
        y: y,
        t: now,
        hue: HUES[seq % HUES.length],
        seq: seq++,
        r0: C.rnd(3, 5),
      });
      if (rings.length > MAX_RING) rings.shift();
    }

    // 预烘焙 4 色霓虹外辉光 & 白核精灵（零每帧 createRadialGradient 分配）
    var glowSprites = {};
    var coreSprites = {};
    HUES.forEach(function (h) {
      var sc = document.createElement('canvas'); sc.width = 64; sc.height = 64;
      var sx = sc.getContext('2d');
      var g = sx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, C.hsla(h, 100, 72, 0.34));
      g.addColorStop(0.55, C.hsla(h, 100, 60, 0.16));
      g.addColorStop(1, C.hsla(h, 100, 55, 0));
      sx.fillStyle = g; sx.fillRect(0, 0, 64, 64);
      glowSprites[h] = sc;

      var cc = document.createElement('canvas'); cc.width = 24; cc.height = 24;
      var cx = cc.getContext('2d');
      var cg = cx.createRadialGradient(12, 12, 0, 12, 12, 12);
      cg.addColorStop(0, 'rgba(255,255,255,0.85)');
      cg.addColorStop(0.5, C.hsla(h, 100, 80, 0.5));
      cg.addColorStop(1, C.hsla(h, 100, 70, 0));
      cx.fillStyle = cg; cx.fillRect(0, 0, 24, 24);
      coreSprites[h] = cc;
    });

    /** 单枚环：点亮 → 呼吸 → 外扩熄灭 */
    function drawRing(rg, now) {
      var age = now - rg.t;
      if (age > LIFE) return;
      var hue = rg.hue;
      var core, radius, alpha, width;

      if (age < LIGHT) {
        var k = age / LIGHT;
        core = 1;
        radius = C.lerp(rg.r0, 13, k * k);
        alpha = C.clamp(k * 1.6, 0, 1);
        width = C.lerp(4.5, 2.2, k);
      } else if (age < LIGHT + HOLD) {
        var k2 = (age - LIGHT) / HOLD;
        core = 1;
        radius = 13 + Math.sin(k2 * Math.PI * 2) * 1.8;
        alpha = 0.92 + Math.sin(k2 * Math.PI * 2) * 0.08;
        width = 2.2;
      } else {
        var k3 = (age - LIGHT - HOLD) / FADE;
        core = 1 - k3;
        radius = 13 + k3 * 22;
        alpha = (1 - k3) * 0.95;
        width = 2.2 * (1 - k3 * 0.85);
      }

      // 外辉光（精灵零分配绘制）
      var gr = radius * 1.9;
      if (core * alpha > 0.01 && glowSprites[hue]) {
        ctx.globalAlpha = core * alpha;
        ctx.drawImage(glowSprites[hue], rg.x - gr, rg.y - gr, gr * 2, gr * 2);
      }

      // 环体（零 shadowBlur 双层加色霓虹管）
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.hsla(hue, 100, 62, 0.28 * alpha);
      ctx.lineWidth = width + 6;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = C.hsla(hue, 100, 68, alpha);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      // 内圈细白线，霓虹管子的高光
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 * alpha) + ')';
      ctx.lineWidth = Math.max(0.6, width * 0.32);
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, Math.max(0.5, radius - width * 0.4), 0, Math.PI * 2);
      ctx.stroke();

      // 中心白核（精灵零分配绘制）
      if (core > 0.02 && coreSprites[hue]) {
        ctx.globalAlpha = core * alpha;
        ctx.drawImage(coreSprites[hue], rg.x - 7, rg.y - 7, 14, 14);
        ctx.globalAlpha = 1;
      }
    }

    /** 相邻灯之间牵的霓虹细线 */
    function link(a, b, now) {
      var aAge = now - a.t;
      var bAge = now - b.t;
      if (aAge > LIFE || bAge > LIFE) return;
      var k = C.clamp(1 - Math.max(aAge, bAge) / LIFE, 0, 1);
      var g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, C.hsla(a.hue, 100, 66, 0.32 * k));
      g.addColorStop(1, C.hsla(b.hue, 100, 66, 0.32 * k));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    function frame(dt, now) {
      L.clear();
      if (!rings.length) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      var i;
      for (i = 1; i < rings.length; i++) link(rings[i - 1], rings[i], now);
      for (i = 0; i < rings.length; i++) drawRing(rings[i], now);

      // 指针处一小段「待点亮的引线」
      if (pointer && rings.length && now - lastMove < 500) {
        var tail = rings[rings.length - 1];
        var sag = Math.sin(now * 0.008) * 4;
        ctx.strokeStyle = 'rgba(150,240,255,0.35)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.quadraticCurveTo((tail.x + pointer.x) / 2, (tail.y + pointer.y) / 2 + sag, pointer.x, pointer.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();

      while (rings.length && now - rings[0].t > LIFE) rings.shift();
    }

    function onMove(x, y, e, d, now) {
      lastMove = now;
      pointer = { x: x, y: y };
      if (!last) { last = [x, y]; return; }
      var px = last[0], py = last[1];
      travel += Math.hypot(x - px, y - py);
      last = [x, y];
      while (travel >= STEP) {
        travel -= STEP;
        // 快速划过时沿方向补点，灯串才不会断
        var tRatio = C.clamp(travel / STEP, 0, 1);
        emit(C.lerp(x, px, tRatio), C.lerp(y, py, tRatio), now);
      }
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝一记大脉冲，向外炸一圈
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * Math.PI * 2;
        emit(x + Math.cos(a) * 30, y + Math.sin(a) * 30, now + i * 26);
      }
    }

    var untrack = C.track({
      move: onMove,
      down: onDown,
      leave: function () { last = null; pointer = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      rings.length = 0;
      pointer = null;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'neonpulse', {
    name: '霓虹脉冲',
    note: '轨迹上依次亮起霓虹圆环，再一个接一个熄灭',
    free: true,
    icon: '◎',
  }, { mount: mount, unmount: unmount });
})();
