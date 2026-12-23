/**
 * fire.js —— 火焰
 * 光标是一小簇火：贴着轨迹喷出白黄色的火舌，向上窜、慢慢变橙变红，
 * 末尾化成一缕灰烟散掉；偶尔崩出几颗亮火星。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var MAX_FLAME = 520;
  var MAX_SMOKE = 120;
  var MAX_EMBER = 90;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9974);
    var ctx = L.ctx;
    var flames = [];
    var smoke = [];
    var embers = [];
    var prev = null;
    var lastMove = 0;
    var carry = 0;

    function spawn(x, y, px0, py0, d, now) {
      lastMove = now;
      // 按移动距离决定喷多少，慢移也有小火苗
      carry += Math.max(0.9, d * 0.45);
      var n = Math.min(9, Math.floor(carry));
      carry -= n;
      if (n === 0 && Math.random() < 0.35) n = 1;

      for (var i = 0; i < n && flames.length < MAX_FLAME; i++) {
        // 沿本次位移的线段撒点，浏览器把事件合并成大步长时也不会断档
        var k = Math.random();
        var sx = px0 + (x - px0) * k;
        var sy = py0 + (y - py0) * k;
        flames.push({
          x: sx + C.rnd(-4, 4),
          y: sy + C.rnd(-3, 5),
          vx: C.rnd(-22, 22),
          vy: C.rnd(-105, -45) - Math.min(60, d * 1.2),
          r0: C.rnd(3.4, 8.6),
          life: C.rnd(500, 1050),
          t: now,
          seed: C.rnd(0, 100),
          sway: C.rnd(0.6, 2.2),
        });
      }

      if (Math.random() < 0.34 && smoke.length < MAX_SMOKE) {
        var ks = Math.random();
        smoke.push({
          x: px0 + (x - px0) * ks + C.rnd(-4, 4),
          y: py0 + (y - py0) * ks + C.rnd(-2, 4),
          vx: C.rnd(-14, 14),
          vy: C.rnd(-55, -22),
          r0: C.rnd(5, 11),
          life: C.rnd(1300, 2300),
          t: now,
          seed: C.rnd(0, 100),
        });
      }

      if (Math.random() < 0.4 && embers.length < MAX_EMBER) {
        embers.push({
          x: x, y: y,
          vx: C.rnd(-70, 70),
          vy: C.rnd(-150, -40),
          t: now,
          life: C.rnd(280, 620),
        });
      }
    }

    function onMove(x, y, e, d, now) {
      if (!C.onScreen(x, y, 60)) { prev = [x, y]; return; }
      if (!prev) prev = [x, y];
      spawn(x, y, prev[0], prev[1], d, now);
      prev = [x, y];
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();

      // ---- 烟：先画，压在火下面 ----
      ctx.globalCompositeOperation = 'source-over';
      for (var s = smoke.length - 1; s >= 0; s--) {
        var p = smoke[s];
        var age = (now - p.t) / p.life;
        if (age >= 1) { smoke.splice(s, 1); continue; }
        p.vy -= 9 * sec;                       // 热气还在托着
        p.vx += Math.sin((now * 0.001) + p.seed) * 14 * sec;
        p.x += p.vx * sec;
        p.y += p.vy * sec;
        var r = p.r0 * (1 + age * 2.6);
        var a = Math.pow(1 - age, 1.6) * 0.2;
        var sg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        sg.addColorStop(0, 'rgba(126,130,144,' + a + ')');
        sg.addColorStop(0.6, 'rgba(110,114,128,' + (a * 0.55) + ')');
        sg.addColorStop(1, 'rgba(96,100,114,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ---- 火：加法混合，白→黄→橙→红 ----
      ctx.globalCompositeOperation = 'lighter';
      for (var i = flames.length - 1; i >= 0; i--) {
        var f = flames[i];
        var k = (now - f.t) / f.life;
        if (k >= 1) { flames.splice(i, 1); continue; }

        f.vy -= 130 * sec;                     // 浮力
        f.vx += Math.sin(f.y * 0.03 + now * 0.004 + f.seed) * f.sway * 46 * sec;
        f.vx *= 0.985;
        f.vy *= 0.995;
        f.x += f.vx * sec;
        f.y += f.vy * sec;

        var r = f.r0 * (0.55 + k * 1.9) * (1 - k * 0.35);
        var alpha = Math.pow(1 - k, 1.35) * 0.9;
        var hue = 52 - 44 * k;                 // 黄 → 橙 → 红
        var light = 96 - 44 * k;

        var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, Math.max(0.6, r));
        g.addColorStop(0, 'hsla(' + (hue + 6) + ',100%,' + Math.min(99, light + 8) + '%,' + alpha + ')');
        g.addColorStop(0.42, 'hsla(' + hue + ',100%,' + light + '%,' + (alpha * 0.62) + ')');
        g.addColorStop(1, 'hsla(' + (hue - 8) + ',100%,' + (light * 0.7) + '%,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // ---- 火星 ----
      for (var e = embers.length - 1; e >= 0; e--) {
        var m = embers[e];
        var mk = 1 - (now - m.t) / m.life;
        if (mk <= 0) { embers.splice(e, 1); continue; }
        m.vy += 60 * sec;                      // 火星会掉
        m.x += m.vx * sec;
        m.y += m.vy * sec;
        ctx.globalAlpha = mk;
        ctx.fillStyle = 'hsla(' + (40 + Math.random() * 20) + ',100%,' + (70 + mk * 20) + '%,1)';
        ctx.fillRect(m.x, m.y, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // 指针处的火根：一团不动的暖光，指引火苗从哪来
      if (now - lastMove < 500) {
        var fade = C.clamp(1 - (now - lastMove) / 500, 0, 1);
        var bx = prev ? prev[0] : -999;
        var by = prev ? prev[1] : -999;
        if (bx > -900) {
          var bg = ctx.createRadialGradient(bx, by, 0, bx, by, 26);
          bg.addColorStop(0, 'rgba(255,236,180,' + (0.35 * fade) + ')');
          bg.addColorStop(0.5, 'rgba(255,150,50,' + (0.18 * fade) + ')');
          bg.addColorStop(1, 'rgba(255,90,0,0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(bx, by, 26, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    var untrack = C.track({ move: onMove, leave: function () { prev = null; } });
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

  window.FX.register('trail', 'fire', {
    name: '火焰',
    note: '火苗贴着光标往上窜，白转橙再化烟',
    free: false,
    icon: '🔥',
  }, { mount: mount, unmount: unmount });
})();
