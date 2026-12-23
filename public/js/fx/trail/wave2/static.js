/**
 * static.js —— 电视雪花（第二批 #7）
 *
 * 指针拖过的地方像老 CRT 失灵：一片跳动的灰白噪点、横向扫描线、
 * 偶尔一道红青色差错位的故障条，还有几粒特别亮的「信号火花」。
 * 雪花在 0.7 秒里逐渐变淡，像信号重新锁上。
 *
 * 亮色皮肤下自动改用深色噪点（白噪点在白底上是看不见的）。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var LIFE = 760;      // 雪花寿命
  var STEP = 7;        // 采样间距
  var MAX_PTS = 150;
  var NOISE = 14;      // 每个采样点撒几粒噪点

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9973);
    var ctx = L.ctx;
    var pts = [];          // {x, y, t}
    var bars = [];         // 故障条 {x, y, w, t, life, hue}
    var last = null;
    var travel = 0;
    var light = C.pageIsLight();
    var noiseRGB = light ? '12,14,24' : '236,244,255';
    var boost = light ? 1.9 : 1;     // 亮底上加深一点才看得见

    function add(x, y, now) {
      pts.push({ x: x, y: y, t: now });
      if (pts.length > MAX_PTS) pts.shift();
    }

    function frame(dt, now) {
      L.clear();
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      if (!pts.length) return;

      ctx.save();

      // 1) 雪花噪点：每个采样点周围撒一把小方块
      for (var i = 0; i < pts.length; i += 2) {
        var p = pts[i];
        var fade = C.clamp(1 - (now - p.t) / LIFE, 0, 1);
        if (fade <= 0.02) continue;

        // 先铺一层很淡的横向亮带，噪点才有「曝光过度」的底子
        var bg = ctx.createLinearGradient(p.x - 34, 0, p.x + 34, 0);
        bg.addColorStop(0, 'rgba(' + noiseRGB + ',0)');
        bg.addColorStop(0.5, 'rgba(' + noiseRGB + ',' + (0.055 * fade) + ')');
        bg.addColorStop(1, 'rgba(' + noiseRGB + ',0)');
        ctx.fillStyle = bg;
        ctx.fillRect(p.x - 34, p.y - 16, 68, 32);

        for (var n = 0; n < NOISE; n++) {
          var a = Math.random() * Math.PI * 2;
          var rad = Math.pow(Math.random(), 0.55) * 29;
          var nx = p.x + Math.cos(a) * rad;
          var ny = p.y + Math.sin(a) * rad * 0.6;    // 横向拉宽，像扫描出来的
          var lum = Math.random();
          var alpha = (0.2 + lum * 0.78) * fade * (1 - rad / 36) * boost;
          var sz = lum > 0.9 ? 2.2 : (lum > 0.55 ? 1.5 : 1);
          ctx.fillStyle = 'rgba(' + noiseRGB + ',' + C.clamp(alpha, 0, 0.95) + ')';
          ctx.fillRect(nx, ny, sz, sz);
        }
      }

      // 2) 扫描线：横着拖几根，随指针纵向扫过
      for (var j = 0; j < pts.length; j += 3) {
        var q = pts[j];
        var f2 = C.clamp(1 - (now - q.t) / LIFE, 0, 1);
        if (f2 <= 0.02) continue;
        var offset = (now * 0.22 + j * 9) % 26;
        ctx.fillStyle = 'rgba(' + noiseRGB + ',' + (0.2 * f2 * boost) + ')';
        for (var s = 0; s < 3; s++) {
          var ly = q.y - 13 + s * 13 + offset * 0.2;
          ctx.fillRect(q.x - 32, ly, 64, 1);
        }
        // 一条更亮的滚动亮线
        if (j % 6 === 0) {
          ctx.fillStyle = 'rgba(' + noiseRGB + ',' + (0.34 * f2) + ')';
          ctx.fillRect(q.x - 28, q.y + Math.sin(now * 0.01 + j) * 12, 56, 1.2);
        }
      }

      // 3) 偶尔横向撕裂一条故障条（红/青错位）
      if (pts.length > 6 && Math.random() < 0.3 && bars.length < 12) {
        var base = pts[C.rndi(0, pts.length - 1)];
        bars.push({
          x: base.x,
          y: base.y + C.rnd(-20, 20),
          w: C.rnd(26, 76),
          h: C.rnd(1.5, 3.5),
          t: now,
          life: C.rnd(90, 220),
          dx: C.rnd(-6, 6),
        });
      }
      for (var b = bars.length - 1; b >= 0; b--) {
        var bar = bars[b];
        var age = now - bar.t;
        if (age > bar.life) { bars.splice(b, 1); continue; }
        var bk = 1 - age / bar.life;
        ctx.fillStyle = 'rgba(255,60,90,' + (0.34 * bk) + ')';
        ctx.fillRect(bar.x - bar.w / 2, bar.y, bar.w, bar.h);
        ctx.fillStyle = 'rgba(60,230,255,' + (0.34 * bk) + ')';
        ctx.fillRect(bar.x - bar.w / 2 + bar.dx, bar.y + 1.4, bar.w, bar.h);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.18 * bk) + ')';
        ctx.fillRect(bar.x - bar.w / 2, bar.y + 0.7, bar.w, 0.7);
      }

      // 4) 信号火花：随机亮点
      for (var k = 0; k < 5; k++) {
        var sp = pts[C.rndi(0, pts.length - 1)];
        var sf = C.clamp(1 - (now - sp.t) / LIFE, 0, 1);
        if (sf <= 0.05) continue;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.75 * sf) + ')';
        ctx.fillRect(sp.x + C.rnd(-26, 26), sp.y + C.rnd(-16, 16), 1.6, 1.6);
      }

      ctx.restore();

      // 头端一圈聚焦环，暗示「镜头在跟」
      if (last) {
        var ring = 0.18 + Math.sin(now * 0.012) * 0.06;
        ctx.strokeStyle = 'rgba(' + noiseRGB + ',' + ring + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(last[0], last[1], 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function onMove(x, y, e, d, now) {
      if (!last) {
        last = [x, y];
        add(x, y, now);
        return;
      }
      travel += Math.hypot(x - last[0], y - last[1]);
      last = [x, y];
      if (travel >= STEP) {
        travel = 0;
        add(x, y, now);
      }
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝信号彻底崩一下
      for (var i = 0; i < 6; i++) {
        add(x + C.rnd(-26, 26), y + C.rnd(-18, 18), now);
      }
      for (var b = 0; b < 4; b++) {
        bars.push({
          x: x + C.rnd(-30, 30),
          y: y + C.rnd(-24, 24),
          w: C.rnd(40, 110),
          h: C.rnd(2, 5),
          t: now,
          life: C.rnd(160, 320),
          dx: C.rnd(-10, 10),
        });
      }
    }

    var untrack = C.track({ move: onMove, down: onDown, leave: function () { last = null; } });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      pts.length = 0;
      bars.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'static', {
    name: '电视雪花',
    note: '轨迹上冒出 CRT 雪花噪点与扫描线，慢慢淡掉',
    free: true,
    icon: '▚',
  }, { mount: mount, unmount: unmount });
})();
