/**
 * crack.js —— 裂纹
 * 鼠标划过像在玻璃上碾：白裂纹从光标处向外分叉蔓延（逐段长出来），
 * 长满后整体停留一下，再慢慢淡掉；停留时裂纹还会轻微闪一下。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var STEP_DIST = 58;    // 走这么远裂一次
  var GROW_SPEED = 620;  // 裂纹蔓延速度 px/s
  var MAX_CRACK = 18;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9980);
    var ctx = L.ctx;
    var cracks = [];
    var last = null;
    var travel = 0;
    var lastMove = 0;
    var light = C.pageIsLight();
    var lineRGB = light ? '30,34,52' : '248,252,255';

    /** 从 (sx,sy) 朝 ang 长一条裂纹，边长大边分叉 */
    function ray(sx, sy, ang, len, width, segs, depth) {
      var steps = Math.max(3, Math.round(len / 10));
      var cx = sx, cy = sy, a = ang, cum = 0;
      for (var i = 0; i < steps; i++) {
        var stepLen = (len / steps) * C.rnd(0.72, 1.28);
        a += C.rnd(-0.52, 0.52);
        var nx = cx + Math.cos(a) * stepLen;
        var ny = cy + Math.sin(a) * stepLen;
        segs.push({
          x1: cx, y1: cy, x2: nx, y2: ny,
          d0: cum, d1: cum + stepLen,
          w: Math.max(0.5, width * (1 - (i / steps) * 0.55)),
        });
        cum += stepLen;
        cx = nx; cy = ny;

        if (depth < 2 && i > 1 && Math.random() < 0.22) {
          ray(cx, cy, a + C.rnd(-1.25, 1.25), len * C.rnd(0.22, 0.48), width * 0.55, segs, depth + 1);
        }
      }
    }

    function spawn(x, y, power, now) {
      if (!C.onScreen(x, y, 60)) return;
      var segs = [];
      var rays = C.rndi(3, 5);
      var base = Math.random() * Math.PI * 2;
      var lenMax = 0;
      for (var i = 0; i < rays; i++) {
        var ang = base + (i / rays) * Math.PI * 2 + C.rnd(-0.4, 0.4);
        var len = C.rnd(26, 62) * (0.75 + power * 0.25);
        ray(x, y, ang, len, C.rnd(0.9, 1.6), segs, 0);
      }
      // 细密的短裂纹，填在主干之间
      var fine = C.rndi(1, 3);
      for (var j = 0; j < fine; j++) {
        ray(x, y, C.rnd(0, Math.PI * 2), C.rnd(10, 24), 0.55, segs, 1);
      }
      for (var s = 0; s < segs.length; s++) lenMax = Math.max(lenMax, segs[s].d1);

      cracks.push({
        segs: segs,
        max: lenMax,
        grow: 0,
        t: now,
        life: 1050 + lenMax * 1.5,
        x: x, y: y,
      });
      if (cracks.length > MAX_CRACK) cracks.shift();
    }

    function onMove(x, y, e, d, now) {
      lastMove = now;
      if (!last) { last = [x, y]; return; }
      travel += Math.hypot(x - last[0], y - last[1]);
      last = [x, y];
      if (travel >= STEP_DIST) {
        travel = 0;
        // 走得越快，裂纹越长越嚣张
        spawn(x, y, C.clamp(d / 22, 0.4, 2.4), now);
      }
    }

    function onDown(x, y, e) {
      spawn(x, y, 2.2, C.now());
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();
      if (!cracks.length) return;

      var flick = 0.86 + Math.random() * 0.14;

      for (var ci = cracks.length - 1; ci >= 0; ci--) {
        var cr = cracks[ci];
        var age = now - cr.t;
        if (age > cr.life) { cracks.splice(ci, 1); continue; }

        if (cr.grow < cr.max) {
          cr.grow += GROW_SPEED * sec;
        }

        // 长满后先亮一会儿再淡
        var fade = 1;
        if (age > cr.life * 0.38) {
          fade = C.clamp(1 - (age - cr.life * 0.38) / (cr.life * 0.62), 0, 1);
        }
        if (fade <= 0.01) continue;

        var segs = cr.segs;
        // 主干辉光（零 shadowBlur 加色粗描边）
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (var i = 0; i < segs.length; i++) {
          var g = segs[i];
          if (g.d0 > cr.grow) break;
          var t2 = C.clamp((cr.grow - g.d0) / (g.d1 - g.d0), 0, 1);
          ctx.moveTo(g.x1, g.y1);
          ctx.lineTo(C.lerp(g.x1, g.x2, t2), C.lerp(g.y1, g.y2, t2));
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = light ? 'rgba(120,160,220,0.5)' : 'rgba(160,225,255,0.65)';
        ctx.globalAlpha = 0.14 * fade * flick;
        ctx.lineWidth = 8.5;
        ctx.stroke();
        ctx.globalAlpha = 0.22 * fade * flick;
        ctx.lineWidth = 4.2;
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = 'rgba(' + lineRGB + ',1)';

        // 白色细裂纹
        ctx.globalAlpha = 0.92 * fade;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var k = 0; k < segs.length; k++) {
          var s2 = segs[k];
          if (s2.d0 > cr.grow) break;
          var t3 = C.clamp((cr.grow - s2.d0) / (s2.d1 - s2.d0), 0, 1);
          ctx.moveTo(s2.x1, s2.y1);
          ctx.lineTo(C.lerp(s2.x1, s2.x2, t3), C.lerp(s2.y1, s2.y2, t3));
        }
        ctx.stroke();

        // 稍粗一点的第二层，让主干有分量
        ctx.globalAlpha = 0.3 * fade;
        ctx.lineWidth = 2.1;
        ctx.stroke();

        // 裂纹生长前沿的一颗亮点
        if (cr.grow < cr.max) {
          var prog = cr.grow;
          for (var m = segs.length - 1; m >= 0; m--) {
            if (segs[m].d1 <= prog) {
              var tip = segs[m];
              var gg = ctx.createRadialGradient(tip.x2, tip.y2, 0, tip.x2, tip.y2, 9);
              gg.addColorStop(0, 'rgba(255,255,255,' + (0.85 * fade) + ')');
              gg.addColorStop(1, 'rgba(180,230,255,0)');
              ctx.globalAlpha = 1;
              ctx.fillStyle = gg;
              ctx.beginPath();
              ctx.arc(tip.x2, tip.y2, 9, 0, Math.PI * 2);
              ctx.fill();
              break;
            }
          }
        }
      }

      ctx.globalAlpha = 1;

      // 停手后不再裂，剩下的自己长完淡掉
      if (now - lastMove > 1400) travel = 0;
    }

    var untrack = C.track({
      move: onMove,
      down: onDown,
      leave: function () { last = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      cracks.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'crack', {
    name: '裂纹',
    note: '划过像玻璃裂开，白裂纹从轨迹向外蔓延再淡出',
    free: false,
    icon: '💥',
  }, { mount: mount, unmount: unmount });
})();
