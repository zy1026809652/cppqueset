/**
 * aurora.js —— 极光（第二批 #1）
 *
 * 一条会呼吸的绿紫光带跟着指针走：轨迹点保留一段时间，逐帧用
 * 「正弦横摆 + 分层描边」画成飘动的光幕，再叠上一排竖直光帘，
 * 最后散出细小的极光尘。整条带子会自己往上漂、慢慢淡掉，像真的极光。
 *
 * 视觉要点：
 *   - 分层：宽而淡的绿底光 + 中间青色主带 + 细而亮的紫色高光；
 *   - 横摆：每层用不同相位的正弦偏移，光带才会「流」起来；
 *   - 光帘：沿轨迹竖着拉几十条渐变竖线，模拟极光幕帘的垂坠感；
 *   - 混合模式 lighter，暗色皮肤上会显得发光。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var LIFE = 1600;   // 轨迹点寿命（ms）
  var STEP = 8;      // 采样间距，太密会白花时间
  var MAX_PTS = 260;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9976);
    var ctx = L.ctx;
    var pts = [];       // 轨迹点 {x, y, t}
    var dust = [];      // 极光尘 {x, y, vx, vy, t, life, hue}
    var last = null;    // 上一个采样点
    var travel = 0;
    var started = C.now();
    var light = C.pageIsLight();
    var gain = light ? 1.32 : 1;   // 亮底上加一点浓度
    var pxBuf = new Float32Array(MAX_PTS);
    var pyBuf = new Float32Array(MAX_PTS);

    // 预烘焙 4 档极光尘精灵与 1 枚头端亮核精灵，消除每帧 110+ 次 createRadialGradient 分配
    function makeGlowSprite(hue, sz, isHead) {
      var c = document.createElement('canvas');
      c.width = sz; c.height = sz;
      var gctx = c.getContext('2d');
      var half = sz * 0.5;
      var gg = gctx.createRadialGradient(half, half, 0, half, half, half);
      if (isHead) {
        gg.addColorStop(0, 'rgba(235,255,245,0.85)');
        gg.addColorStop(0.35, 'rgba(120,255,215,0.32)');
        gg.addColorStop(1, 'rgba(120,255,215,0)');
      } else {
        gg.addColorStop(0, C.hsla(hue, 100, 78, 0.55));
        gg.addColorStop(1, C.hsla(hue, 100, 62, 0));
      }
      gctx.fillStyle = gg;
      gctx.fillRect(0, 0, sz, sz);
      return c;
    }
    var dustSprites = [
      makeGlowSprite(146, 32, false),
      makeGlowSprite(164, 32, false),
      makeGlowSprite(182, 32, false),
      makeGlowSprite(200, 32, false),
    ];
    var headSprite = makeGlowSprite(165, 64, true);

    /** 采一个点 */
    function addPoint(x, y, now) {
      pts.push({ x: x, y: y, t: now });
      if (pts.length > MAX_PTS) pts.shift();
    }

    /** 撒一把极光尘 */
    function spawnDust(x, y, now, n) {
      var i;
      for (i = 0; i < n; i++) {
        if (dust.length > 110) break;
        dust.push({
          x: x + C.rnd(-16, 16),
          y: y + C.rnd(-12, 12),
          vx: C.rnd(-9, 9),
          vy: C.rnd(-30, -6),
          t: now,
          life: C.rnd(700, 1600),
          hue: C.rnd(138, 205),
          r: C.rnd(0.7, 2.1),
        });
      }
    }

    /**
     * 画一层光带
     * @param {number} now
     * @param {number} amp   横摆幅度
     * @param {number} width 线宽
     * @param {number} hueA  头部色相
     * @param {number} hueB  尾部色相
     * @param {number} alpha 透明度
     * @param {number} phase 波形相位
     */
    function band(now, amp, width, hueA, hueB, alpha, phase) {
      var n = pts.length;
      if (n < 2) return;
      var t = now * 0.0016;

      var px = pxBuf;
      var py = pyBuf;
      var i;
      for (i = 0; i < n; i++) {
        var p = pts[i];
        // 越靠尾越散，光带末端像被风吹开
        var taper = i / (n - 1);
        var off = Math.sin(t + i * 0.26 + phase) * amp * (0.35 + taper * 0.9);
        // 垂直方向：用相邻点求法线，带子才不会在急转弯处塌掉
        var a = pts[Math.max(0, i - 1)];
        var b = pts[Math.min(n - 1, i + 1)];
        var dx = b.x - a.x, dy = b.y - a.y;
        var len = Math.hypot(dx, dy) || 1;
        var nx = -dy / len, ny = dx / len;
        // 越老的点往上飘一点，整条带子有「升空」的趋势
        var lift = (now - p.t) / LIFE * 9;
        px[i] = p.x + nx * off;
        py[i] = p.y + ny * off - lift;
      }

      // 整条带子一笔画完：逐段描边会在接缝处叠出「串珠」，
      // 一条路径配纵向渐变才是一整片流动的光幕。
      var g = ctx.createLinearGradient(px[0], py[0], px[n - 1], py[n - 1]);
      g.addColorStop(0, C.hsla(hueA, 92, 68, alpha));
      g.addColorStop(0.5, C.hsla(C.lerp(hueA, hueB, 0.5), 92, 66, alpha * 0.94));
      g.addColorStop(1, C.hsla(hueB, 92, 58, alpha * 0.45));

      ctx.strokeStyle = g;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(px[0], py[0]);
      for (i = 1; i < n - 1; i++) {
        // 用中点做二次曲线，拐弯处滑顺
        var mx = (px[i] + px[i + 1]) / 2;
        var my = (py[i] + py[i + 1]) / 2;
        ctx.quadraticCurveTo(px[i], py[i], mx, my);
      }
      ctx.lineTo(px[n - 1], py[n - 1]);
      ctx.stroke();

      // 靠近指针的一小段再提亮一次，形成「源头更热」的层次
      var start = Math.max(1, Math.floor(n * 0.68));
      ctx.strokeStyle = C.hsla(C.lerp(hueA, hueB, 0.15), 100, 84, alpha * 0.8);
      ctx.lineWidth = Math.max(0.8, width * 0.34);
      ctx.beginPath();
      ctx.moveTo(px[start], py[start]);
      for (i = start + 1; i < n - 1; i++) {
        var mx2 = (px[i] + px[i + 1]) / 2;
        var my2 = (py[i] + py[i + 1]) / 2;
        ctx.quadraticCurveTo(px[i], py[i], mx2, my2);
      }
      ctx.lineTo(px[n - 1], py[n - 1]);
      ctx.stroke();
    }

    /** 极光幕帘：沿轨迹竖着拉一排双层柔边光帘（零循环 createLinearGradient 分配） */
    function curtains(now) {
      var n = pts.length;
      if (n < 4) return;
      var t = now * 0.0013;
      ctx.lineCap = 'round';
      for (var i = 0; i < n; i += 7) {
        var p = pts[i];
        var age = now - p.t;
        if (age > LIFE) continue;
        var fade = C.clamp(1 - age / LIFE, 0, 1);
        var k = i / (n - 1);
        var h = 26 + Math.sin(t + i * 0.5) * 18 + k * 34;
        var hue = Math.round(C.lerp(140, 288, (Math.sin(t * 0.7 + i * 0.35) + 1) / 2));
        var sx = Math.sin(t + p.y * 0.02) * 5;
        ctx.strokeStyle = C.hsla(hue, 95, 66, 0.055 * fade);
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - h);
        ctx.lineTo(p.x + sx, p.y + 12);
        ctx.stroke();
        ctx.strokeStyle = C.hsla(hue, 95, 70, 0.085 * fade);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x + sx * 0.25, p.y - h * 0.72);
        ctx.lineTo(p.x + sx * 0.82, p.y + 4);
        ctx.stroke();
      }
    }

    /** 极光尘（预烘焙精灵零分配绘制） */
    function dustLayer(dt, now) {
      var sec = dt / 1000;
      for (var i = dust.length - 1; i >= 0; i--) {
        var d = dust[i];
        var age = now - d.t;
        if (age > d.life) { dust.splice(i, 1); continue; }
        d.x += d.vx * sec;
        d.y += d.vy * sec;
        d.vx += Math.sin(now * 0.004 + d.y * 0.03) * 12 * sec;
        var k = 1 - age / d.life;
        var rad = d.r * (0.6 + k * 0.8) * 5;
        var si = Math.min(3, Math.max(0, Math.floor((d.hue - 138) / 18)));
        ctx.globalAlpha = k;
        ctx.drawImage(dustSprites[si], d.x - rad, d.y - rad, rad * 2, rad * 2);
      }
      ctx.globalAlpha = 1;
    }

    function onMove(x, y, e, d, now) {
      if (!last) {
        last = [x, y];
        addPoint(x, y, now);
        spawnDust(x, y, now, 1);
        return;
      }
      travel += Math.hypot(x - last[0], y - last[1]);
      last = [x, y];
      if (travel >= STEP) {
        travel = 0;
        addPoint(x, y, now);
        if (Math.random() < 0.45) spawnDust(x, y, now, 1);
      }
    }

    function onDown(x, y, e) {
      var now = C.now();
      addPoint(x, y, now);
      spawnDust(x, y, now, 14);
    }

    var hadAura = false;
    function frame(dt, now) {
      // 丢掉过期点（整体保留，避免中间空洞）
      while (pts.length && now - pts[0].t > LIFE) pts.shift();

      if (!pts.length && !dust.length && !last) {
        if (hadAura) { L.clear(); hadAura = false; }
        return;
      }
      hadAura = true;
      L.clear();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (pts.length) {
        curtains(now);

        band(now, 38, 28, 148, 176, 0.08 * gain, 0);
        band(now, 26, 18, 148, 176, 0.16 * gain, 0);
        band(now, 22, 13, 165, 200, 0.15 * gain, 1.9);
        band(now, 15, 9, 165, 200, 0.3 * gain, 1.9);
        band(now, 14, 6.2, 275, 300, 0.24 * gain, 3.6);
        band(now, 8, 3.2, 275, 300, 0.62 * gain, 3.6);
      }

      if (dust.length) dustLayer(dt, now);

      ctx.restore();

      // 头端一颗亮核，跟指针走（预烘焙精灵零分配）
      if (last) {
        var pulse = 0.75 + Math.sin(now * 0.006) * 0.25;
        var hr = 24 * pulse;
        ctx.drawImage(headSprite, last[0] - hr, last[1] - hr, hr * 2, hr * 2);
      }

      // 停手太久就让带子自己飘散干净，不占性能
      if (now - started > 60000 && !pts.length) started = now;
    }

    var untrack = C.track({
      move: onMove,
      down: onDown,
      leave: function () { last = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      pts.length = 0;
      dust.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'aurora', {
    name: '极光',
    note: '一条会呼吸的绿紫光带跟着你，慢慢飘散',
    free: true,
    icon: '✦',
  }, { mount: mount, unmount: unmount });
})();
