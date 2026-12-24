/**
 * lava.js —— 熔岩（第二批 #2）
 *
 * 指针走过的地方像地面被撕开：顺着移动方向炸出一条锯齿裂缝，
 * 缝里透出橙金色的岩浆光，还会往上冒火星；
 * 几秒后岩浆慢慢冷却、从亮黄 → 暗红 → 焦黑，最后只剩一道黑痕淡掉。
 *
 * 三层绘制：
 *   1. 底层暗色岩壳（正常混合）——让裂缝有「陷进去」的体积感；
 *   2. 中层岩浆（lighter + shadowBlur）——随温度从亮黄降到暗红；
 *   3. 表层残渣黑线——温度归零后保留一段时间再消失。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var STEP = 36;        // 走这么远裂一次
  var LIFE = 2600;      // 一条裂缝的完整寿命
  var HOT = 0.62;       // 前 62% 寿命里还有岩浆，之后变黑
  var MAX_CRACK = 18;

  var sparkSprite = null;
  function getSparkSprite() {
    if (sparkSprite) return sparkSprite;
    var c = document.createElement('canvas');
    c.width = 24; c.height = 24;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(12, 12, 0, 12, 12, 12);
    rg.addColorStop(0, 'rgba(255,228,110,0.95)');
    rg.addColorStop(0.4, 'rgba(255,120,30,0.55)');
    rg.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 24, 24);
    sparkSprite = c;
    return c;
  }

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9974);
    var ctx = L.ctx;
    var cracks = [];
    var sparks = [];
    var last = null;
    var travel = 0;
    var lastMove = 0;
    var light = C.pageIsLight();
    var shellA = light ? 0.2 : 0.5;    // 岩壳暗色
    var sootA = light ? 0.3 : 0.62;    // 冷却后的焦黑

    /** 在 a→b 之间拉一条带锯齿的裂缝，附带分叉 */
    function makeCrack(ax, ay, bx, by, power, now) {
      var dx = bx - ax, dy = by - ay;
      var len = Math.hypot(dx, dy) || 1;
      var ux = dx / len, uy = dy / len;
      var nx = -uy, ny = ux;              // 法线，用来横向抖
      var steps = C.rndi(5, 9);
      var main = [];
      var i, t, jit;
      for (i = 0; i <= steps; i++) {
        t = i / steps;
        jit = (Math.random() - 0.5) * (5 + len * 0.16) * (i === 0 || i === steps ? 0.15 : 1);
        main.push({
          x: ax + ux * len * t + nx * jit,
          y: ay + uy * len * t + ny * jit,
        });
      }

      var paths = [{ pts: main, w: C.rnd(2.6, 5) * (0.8 + power * 0.3) }];

      // 1~3 条分叉，从中间某点斜着撕出去
      var forks = C.rndi(1, 3);
      for (var f = 0; f < forks; f++) {
        var base = main[C.rndi(1, main.length - 2)];
        var ang = Math.atan2(uy, ux) + (Math.random() < 0.5 ? 1 : -1) * C.rnd(0.5, 1.25);
        var flen = len * C.rnd(0.25, 0.62);
        var fx = base.x, fy = base.y;
        var fp = [{ x: fx, y: fy }];
        var fsteps = C.rndi(3, 6);
        for (var s = 0; s < fsteps; s++) {
          ang += C.rnd(-0.35, 0.35);
          var seg = (flen / fsteps) * C.rnd(0.7, 1.3);
          fx += Math.cos(ang) * seg;
          fy += Math.sin(ang) * seg;
          fp.push({ x: fx, y: fy });
        }
        paths.push({ pts: fp, w: C.rnd(1, 2.4) });
      }

      cracks.push({
        paths: paths,
        t: now,
        life: LIFE * C.rnd(0.85, 1.15),
        seed: Math.random() * 100,
      });
      if (cracks.length > MAX_CRACK) cracks.shift();
    }

    /** 从裂缝里往上飘的火星 */
    function spawnSparks(now) {
      if (sparks.length > 72) return;
      for (var i = 0; i < cracks.length; i++) {
        var c = cracks[i];
        var age = now - c.t;
        var heat = C.clamp(1 - age / (c.life * HOT), 0, 1);
        if (heat < 0.25) continue;
        if (Math.random() > heat * 0.22) continue;
        var path = c.paths[0];
        var p = path.pts[C.rndi(0, path.pts.length - 1)];
        sparks.push({
          x: p.x + C.rnd(-3, 3),
          y: p.y + C.rnd(-2, 2),
          vx: C.rnd(-14, 14),
          vy: C.rnd(-58, -20),
          t: now,
          life: C.rnd(420, 1000),
          r: C.rnd(0.8, 2.2),
        });
      }
    }

    /** 一条路径的岩浆描边：整条一次性 stroke（替代逐段 beginPath/stroke，提速 6×） */
    function hotStroke(path, heat, now) {
      var pts = path.pts;
      if (pts.length < 2) return;
      var swirl = Math.sin(now * 0.006 + path.w * 3) * 0.5 + 0.5;
      var hue = C.lerp(52, 8, (1 - heat) * 0.92);
      var light = C.clamp(C.lerp(72, 26, 1 - heat) + swirl * 5, 14, 82);
      ctx.strokeStyle = C.hsla(hue, 100, light, C.clamp(heat * 0.95, 0, 1));
      ctx.lineWidth = path.w * (0.55 + heat * 0.75);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();
      if (!cracks.length && !sparks.length) return;

      // 1) 岩壳：深色底，让裂缝看起来是陷下去的
      ctx.save();
      for (var i = 0; i < cracks.length; i++) {
        var c = cracks[i];
        var age = now - c.t;
        if (age > c.life) continue;
        var alive = C.clamp(1 - (age - c.life * 0.7) / (c.life * 0.3), 0, 1);
        for (var p = 0; p < c.paths.length; p++) {
          var pts = c.paths[p].pts;
          ctx.strokeStyle = 'rgba(22,12,10,' + (shellA * alive) + ')';
          ctx.lineWidth = c.paths[p].w * 2.6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (var q = 1; q < pts.length; q++) ctx.lineTo(pts[q].x, pts[q].y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 2) 岩浆：加色混合 + 零 shadowBlur 外扩辉光
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var j = 0; j < cracks.length; j++) {
        var cr = cracks[j];
        var ag = now - cr.t;
        if (ag > cr.life) continue;
        var heat = C.clamp(1 - ag / (cr.life * HOT), 0, 1);
        if (heat <= 0.02) continue;
        for (var m = 0; m < cr.paths.length; m++) {
          var hp = cr.paths[m].pts;
          if (hp.length > 1) {
            ctx.strokeStyle = 'rgba(255,110,24,' + (0.20 * heat) + ')';
            ctx.lineWidth = cr.paths[m].w * (3.2 + heat * 2.4);
            ctx.beginPath();
            ctx.moveTo(hp[0].x, hp[0].y);
            for (var qh = 1; qh < hp.length; qh++) ctx.lineTo(hp[qh].x, hp[qh].y);
            ctx.stroke();
          }
          hotStroke(cr.paths[m], heat, now);
        }
      }
      ctx.restore();

      // 3) 冷却后的黑痕
      ctx.save();
      for (var k2 = 0; k2 < cracks.length; k2++) {
        var ck = cracks[k2];
        var a2 = now - ck.t;
        var heat2 = C.clamp(1 - a2 / (ck.life * HOT), 0, 1);
        if (heat2 > 0.22) continue;
        var dark = C.clamp(1 - (a2 - ck.life * HOT) / (ck.life * (1 - HOT)), 0, 1);
        for (var n2 = 0; n2 < ck.paths.length; n2++) {
          var ps = ck.paths[n2].pts;
          ctx.strokeStyle = 'rgba(12,8,8,' + (sootA * dark) + ')';
          ctx.lineWidth = Math.max(1, ck.paths[n2].w * 0.85);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ps[0].x, ps[0].y);
          for (var r2 = 1; r2 < ps.length; r2++) ctx.lineTo(ps[r2].x, ps[r2].y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 4) 火星（预烘焙光晕贴图 drawImage，零逐颗 createRadialGradient）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      spawnSparks(now);
      var spImg = getSparkSprite();
      for (var s = sparks.length - 1; s >= 0; s--) {
        var sp = sparks[s];
        var sage = now - sp.t;
        if (sage > sp.life) { sparks.splice(s, 1); continue; }
        sp.x += sp.vx * sec;
        sp.y += sp.vy * sec;
        sp.vy += 42 * sec;
        sp.vx += Math.sin(now * 0.01 + sp.y * 0.05) * 24 * sec;
        var k3 = 1 - sage / sp.life;
        var sr = sp.r * 3.8;
        ctx.globalAlpha = k3;
        ctx.drawImage(spImg, sp.x - sr, sp.y - sr, sr * 2, sr * 2);
      }
      ctx.restore();

      while (cracks.length && now - cracks[0].t > cracks[0].life) cracks.shift();
      if (now - lastMove > 1800) travel = 0;
    }

    function onMove(x, y, e, d, now) {
      lastMove = now;
      if (!last) { last = [x, y]; return; }
      travel += Math.hypot(x - last[0], y - last[1]);
      var px = last[0], py = last[1];
      last = [x, y];
      if (travel >= STEP) {
        makeCrack(px, py, x, y, C.clamp(d / 20, 0.5, 2.2), now);
        travel = 0;
      }
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝一记重击，炸出放射状裂纹
      for (var i = 0; i < 5; i++) {
        var ang = (i / 5) * Math.PI * 2 + C.rnd(-0.3, 0.3);
        var len = C.rnd(26, 54);
        makeCrack(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, 2.1, now);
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
      cracks.length = 0;
      sparks.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'lava', {
    name: '熔岩',
    note: '走过的地方裂开，缝里透出岩浆，慢慢冷却变黑',
    free: true,
    icon: '🔥',
  }, { mount: mount, unmount: unmount });
})();
