/**
 * ripple.js —— 水波
 * 指针像一滴水在液面上拖过：每隔一小段距离就荡开一组同心圆环，
 * 环向外扩张、边扩边细，最后慢慢消失，还带一圈很淡的内侧反光。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var GAP_DIST = 62;     // 至少走这么远才起一个新波
  var GAP_TIME = 150;    // 或者至少隔这么久
  var MAX_WAVES = 40;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9975);
    var ctx = L.ctx;
    var waves = [];
    var last = null;
    var lastT = 0;
    var lastMove = 0;

    function emit(x, y, now, power) {
      if (waves.length >= MAX_WAVES) waves.shift();
      waves.push({
        x: x, y: y,
        r: 2,
        max: C.rnd(54, 84) + power * 0.9,
        grow: C.rnd(52, 78) + power * 0.5,
        t: now,
        life: C.rnd(900, 1500),
        tilt: C.rnd(-0.28, 0.28),     // 轻微椭圆，像水面被拖出方向
        seed: C.rnd(0, 100),
      });
    }

    function onMove(x, y, e, d, now) {
      lastMove = now;
      if (!C.onScreen(x, y, 30)) { last = [x, y]; return; }
      if (!last) { last = [x, y]; lastT = now; return; }
      var dist = Math.hypot(x - last[0], y - last[1]);
      if (dist < 3) return;
      if (dist > GAP_DIST || now - lastT > GAP_TIME) {
        emit(x, y, now, Math.min(30, dist));
        last = [x, y];
        lastT = now;
      }
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();
      ctx.globalCompositeOperation = 'lighter';

      for (var i = waves.length - 1; i >= 0; i--) {
        var w = waves[i];
        var age = (now - w.t) / w.life;
        if (age >= 1 || w.r > w.max) { waves.splice(i, 1); continue; }

        // 越扩越慢，像水波耗散
        var speed = w.grow * (1 - age * 0.55);
        w.r += speed * sec;

        var k = C.clamp(1 - w.r / w.max, 0, 1);
        var a = Math.pow(k, 1.5) * 0.78;

        // 主环
        ctx.globalAlpha = a;
        ctx.strokeStyle = 'rgba(120,214,255,1)';
        ctx.lineWidth = Math.max(0.6, 2.8 * k);
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, w.r, w.r * (1 - Math.abs(w.tilt) * 0.35), w.tilt, 0, Math.PI * 2);
        ctx.stroke();

        // 内侧第二道，慢半拍
        if (w.r > 14) {
          var r2 = w.r * 0.62;
          ctx.globalAlpha = a * 0.5;
          ctx.strokeStyle = 'rgba(90,180,255,1)';
          ctx.lineWidth = Math.max(0.4, 1.2 * k);
          ctx.beginPath();
          ctx.ellipse(w.x, w.y, r2, r2 * (1 - Math.abs(w.tilt) * 0.35), w.tilt, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 环前沿的一抹亮，像光被水面折射
        if (w.r > 8) {
          var lit = w.tilt * 3 + now * 0.0006 + w.seed;
          ctx.globalAlpha = a * 0.75;
          ctx.strokeStyle = 'rgba(235,252,255,1)';
          ctx.lineWidth = Math.max(0.5, 1.5 * k);
          ctx.beginPath();
          ctx.ellipse(
            w.x, w.y,
            w.r, w.r * (1 - Math.abs(w.tilt) * 0.35), w.tilt,
            lit, lit + 0.85
          );
          ctx.stroke();
        }

        // 圆心刚起波时的一点水光
        if (age < 0.18) {
          var g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.r * 0.9);
          g.addColorStop(0, 'rgba(190,240,255,' + (0.20 * (1 - age / 0.18)) + ')');
          g.addColorStop(1, 'rgba(120,200,255,0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(w.x, w.y, w.r * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // 指针停住后，水面自己平息：不再起波，剩下的继续扩散
      if (now - lastMove > 1200) last = null;
    }

    var untrack = C.track({ move: onMove, leave: function () { last = null; } });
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

  window.FX.register('trail', 'ripplewave', {
    name: '水波',
    note: '走过的水面荡开同心圆环，缓慢扩散消失',
    free: true,
    icon: '💧',
  }, { mount: mount, unmount: unmount });
})();
