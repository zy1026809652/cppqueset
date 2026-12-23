/**
 * filings.js —— 铁屑
 * 光标是一块磁铁：屏幕上散落的细小铁屑被吸得转过来、指向光标，
 * 越近越亮越抖，光标一走就弹回原位，移开一阵后整片铁屑安静下去。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var R = 210;        // 磁力半径
  var SPACING = 42;   // 铁屑铺的网格间距
  var MAX_F = 900;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9978);
    var ctx = L.ctx;
    var items = [];
    var px = -9999, py = -9999;
    var hasPointer = false;
    var lastMove = 0;
    var heat = 0;
    var light = C.pageIsLight();
    var stroke = light ? '46,52,70' : '206,226,255';

    function build() {
      items = [];
      var cols = Math.ceil(L.w / SPACING) + 1;
      var rows = Math.ceil(L.h / SPACING) + 1;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          if (items.length >= MAX_F) break;
          var bx = c * SPACING + C.rnd(-16, 16);
          var by = r * SPACING + C.rnd(-16, 16);
          items.push({
            bx: bx, by: by,
            x: bx, y: by,
            vx: 0, vy: 0,
            ang: C.rnd(0, Math.PI * 2),
            len: C.rnd(4.5, 10),
            phase: C.rnd(0, Math.PI * 2),
            w: C.rnd(0.5, 1.1),
          });
        }
      }
    }

    build();
    var onResize = function () { setTimeout(build, 60); };
    window.addEventListener('resize', onResize);

    function onMove(x, y, e, d, now) {
      px = x; py = y;
      hasPointer = true;
      lastMove = now;
      if (d > 2) heat = Math.min(1, heat + d * 0.02);
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();
      if (!hasPointer) return;
      var idle = now - lastMove;

      // heat：移动时充能，停下后缓慢泄掉
      heat = Math.max(0, heat - sec * 0.9);
      var global = C.clamp(1 - (idle - 500) / 1200, 0, 1);
      if (global <= 0.01) return;

      ctx.lineCap = 'round';

      for (var i = 0; i < items.length; i++) {
        var f = items[i];
        var dx = px - f.x;
        var dy = py - f.y;
        var d = Math.hypot(dx, dy) || 0.001;

        var near = d < R;
        var pull = 0;
        var targetAng = f.ang;

        if (near) {
          var k = 1 - d / R;                 // 0..1
          pull = 260 * k * k * (0.35 + heat * 0.9);
          targetAng = Math.atan2(dy, dx);    // 指向磁铁
          // 太近了往外顶一点，别全糊成一坨
          if (d < 26) pull = -pull * 1.4;
        }

        // 弹簧回原位
        var sx = (f.bx - f.x) * 3.2;
        var sy = (f.by - f.y) * 3.2;

        var ax = sx, ay = sy;
        if (pull !== 0) {
          ax += Math.cos(targetAng) * pull;
          ay += Math.sin(targetAng) * pull;
        }
        // 一点切向扰动，让铁屑互相挤着动
        if (near) {
          var swirl = Math.sin(now * 0.002 + f.phase) * 30 * (1 - d / R);
          ax += Math.cos(targetAng + Math.PI / 2) * swirl;
          ay += Math.sin(targetAng + Math.PI / 2) * swirl;
        }

        f.vx = (f.vx + ax * sec) * 0.86;
        f.vy = (f.vy + ay * sec) * 0.86;
        f.x += f.vx * sec;
        f.y += f.vy * sec;

        // 角度：朝光标对齐，越近越准；带抖动
        if (near) {
          var kk = 1 - d / R;
          var want = targetAng + Math.sin(now * 0.02 + f.phase) * 0.22 * (1 - kk * 0.6);
          var diff = Math.atan2(Math.sin(want - f.ang), Math.cos(want - f.ang));
          f.ang += diff * Math.min(1, 9 * sec) * (0.35 + kk * 0.85);
        } else {
          // 远端随机缓慢摆动，像没被磁化的散屑
          f.ang += Math.sin(now * 0.0006 + f.phase) * 0.25 * sec;
        }

        var alpha;
        if (near) {
          alpha = (0.10 + 0.85 * Math.pow(1 - d / R, 1.5)) * global;
        } else {
          alpha = 0.10 * global;
        }
        if (alpha < 0.015) continue;

        var halfL = f.len * (near ? 1 + (1 - d / R) * 0.5 : 1);
        var cx = Math.cos(f.ang) * halfL * 0.5;
        var cy = Math.sin(f.ang) * halfL * 0.5;

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = 'rgba(' + stroke + ',1)';
        ctx.lineWidth = f.w * (near ? 1.25 : 0.9);
        ctx.beginPath();
        ctx.moveTo(f.x - cx, f.y - cy);
        ctx.lineTo(f.x + cx, f.y + cy);
        ctx.stroke();
      }

      // 磁极本身：一小团冷光
      var g = ctx.createRadialGradient(px, py, 0, px, py, 34);
      g.addColorStop(0, 'rgba(190,225,255,' + (0.16 * global) + ')');
      g.addColorStop(0.6, 'rgba(120,180,255,' + (0.07 * global) + ')');
      g.addColorStop(1, 'rgba(80,140,255,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    var untrack = C.track({
      move: onMove,
      leave: function () { hasPointer = false; heat = 0; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { window.removeEventListener('resize', onResize); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      items.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'filings', {
    name: '铁屑',
    note: '光标是磁铁，周围铁屑转过来指向它并抖动',
    free: false,
    icon: '🧲',
  }, { mount: mount, unmount: unmount });
})();
