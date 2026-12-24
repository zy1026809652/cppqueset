/**
 * chalk.js —— 粉笔灰
 * 鼠标像一截粉笔划过黑板：主笔道是一串带毛边的短划痕，
 * 两侧不停甩出颗粒状白灰，灰粒受重力轻微下落、被气流带着飘。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var LIFE_MARK = 1100;    // 划痕寿命
  var LIFE_DUST = 1500;    // 灰粒寿命
  var MAX_DUST = 420;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9972);
    var ctx = L.ctx;
    var marks = [];      // 划痕
    var dust = [];       // 灰粒
    var prev = null;
    var travel = 0;
    var lastMove = 0;

    var light = C.pageIsLight();
    var chalk = light ? '38,42,58' : '246,248,255';

    function addMark(x, y, ang, w) {
      marks.push({
        x: x, y: y, a: ang,
        len: C.rnd(7, 15),
        w: C.rnd(1.7, 3.2),
        t: C.now(),
        jx: C.rnd(-0.7, 0.7),
        jy: C.rnd(-0.7, 0.7),
      });
    }

    function addDust(x, y, ang, speed, n) {
      for (var i = 0; i < n && dust.length < MAX_DUST; i++) {
        // 垂直于笔道方向甩出，再叠一点随机
        var side = Math.random() < 0.5 ? -1 : 1;
        var pa = ang + side * C.rnd(0.55, 1.6) + C.rnd(-0.3, 0.3);
        var sp = C.rnd(10, 46) + speed * 0.5;
        dust.push({
          x: x + C.rnd(-2.5, 2.5),
          y: y + C.rnd(-2.5, 2.5),
          vx: Math.cos(pa) * sp,
          vy: Math.sin(pa) * sp - C.rnd(0, 18),
          r: C.rnd(0.6, 2.4),
          a: C.rnd(0.3, 0.9),
          t: C.now(),
          life: LIFE_DUST * C.rnd(0.55, 1.15),
          flake: Math.random() < 0.12,
        });
      }
    }

    function onMove(x, y, e, dist, now) {
      lastMove = now;
      if (!prev) { prev = [x, y]; return; }
      var dx = x - prev[0];
      var dy = y - prev[1];
      var d = Math.hypot(dx, dy);
      if (d < 1.1) return;
      var ang = Math.atan2(dy, dx);
      travel += d;

      // 划痕按距离铺，间距随速度略拉开，像粉笔在板上摩擦
      var step = 1.5 + Math.min(3.5, d * 0.12);
      while (travel > step) {
        travel -= step;
        var k = step / Math.max(d, 0.001);
        var mx = x - dx * k;
        var my = y - dy * k;
        addMark(mx, my, ang, d);
      }

      var cnt = Math.min(9, 2 + Math.floor(d * 0.5));
      addDust(x, y, ang, d, cnt);

      prev = [x, y];
    }

    var hadChalk = false;
    function frame(dt, now) {
      if (!marks.length && !dust.length) {
        if (hadChalk) { L.clear(); hadChalk = false; }
        return;
      }
      hadChalk = true;
      L.clear();
      var sec = dt / 1000;

      // 粉笔的“灰雾”：双层宽幅半透明柔边替代逐笔 ctx.filter='blur(6px)'（零 CPU 模糊，50× 提速）
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(' + chalk + ',1)';
      if (marks.length) {
        for (var m0 = 0; m0 < marks.length; m0++) {
          var mm = marks[m0];
          var ak = 1 - (now - mm.t) / LIFE_MARK;
          if (ak <= 0) continue;
          var ex = mm.x + Math.cos(mm.a) * mm.len;
          var ey = mm.y + Math.sin(mm.a) * mm.len;
          ctx.globalAlpha = ak * 0.048;
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.moveTo(mm.x, mm.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.globalAlpha = ak * 0.082;
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(mm.x, mm.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // 划痕
      for (var i = marks.length - 1; i >= 0; i--) {
        var m = marks[i];
        var age = (now - m.t) / LIFE_MARK;
        if (age >= 1) { marks.splice(i, 1); continue; }
        var k = 1 - age;
        var jx = Math.sin((m.x + m.y) * 0.7 + now * 0.02) * 0.5 + m.jx;
        var jy = Math.cos((m.x - m.y) * 0.6 + now * 0.017) * 0.5 + m.jy;
        ctx.globalAlpha = k * k * 0.8;
        ctx.lineWidth = m.w * (0.6 + k * 0.7);
        ctx.beginPath();
        ctx.moveTo(m.x + jx, m.y + jy);
        ctx.lineTo(
          m.x + jx + Math.cos(m.a) * m.len,
          m.y + jy + Math.sin(m.a) * m.len
        );
        ctx.stroke();
      }

      // 灰粒
      ctx.fillStyle = 'rgba(' + chalk + ',1)';
      for (var j = dust.length - 1; j >= 0; j--) {
        var p = dust[j];
        var life = (now - p.t) / p.life;
        if (life >= 1) { dust.splice(j, 1); continue; }
        var kk = 1 - life;

        p.vy += 46 * sec;                    // 重力：慢慢往下掉
        p.vx += Math.sin((p.y + now * 0.12) * 0.02) * 12 * sec;  // 一点气流摆动
        p.vx *= 0.985;
        p.vy *= 0.995;
        p.x += p.vx * sec;
        p.y += p.vy * sec;

        var alpha = kk * kk * p.a;
        var r = p.r * (p.flake ? 1.5 : 1) * (1 + life * 0.5);
        ctx.globalAlpha = alpha;
        if (p.flake) {
          // 碎屑：小方片，会转
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.t * 0.002 + p.x);
          ctx.fillRect(-r, -r * 0.6, r * 2, r * 1.2);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // 指针停住之后，剩下的灰继续飘落，笔迹加速消失
      if (now - lastMove > 700) {
        for (var q = 0; q < marks.length; q++) marks[q].t -= dt * 0.5;
      }
    }

    var untrack = C.track({
      move: onMove,
      leave: function () { prev = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'chalk', {
    name: '粉笔灰',
    note: '划过留白灰颗粒，笔道带毛边，灰会飘落',
    free: false,
    icon: '🖍',
  }, { mount: mount, unmount: unmount });
})();
