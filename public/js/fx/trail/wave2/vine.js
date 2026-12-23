/**
 * vine.js —— 藤蔓（第二批 #8）
 *
 * 指针像一根会发芽的枝条：走过的地方长出一条微微打卷的藤，
 * 藤上隔一段就冒一片叶子，走得越慢、停得越久，叶子越密，
 * 停下来还会在枝头开出小花。藤条会在几秒后慢慢枯黄、褪去。
 *
 * 三件事：
 *   1. 主干：节点串成曲线，越靠近枝头越粗，颜色从老绿到嫩绿；
 *   2. 叶片：贝塞尔画的水滴形叶子 + 叶脉，带一点生长的回弹；
 *   3. 开花：停留累计超过阈值后，在指针附近冒出小花与卷须。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var STEP = 11;          // 每走这么远长一节
  var NODE_LIFE = 7200;   // 藤条寿命
  var MAX_NODE = 240;
  var LEAF_CHANCE = 0.17; // 每节的出叶概率
  var MAX_LEAF = 260;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9971);
    var ctx = L.ctx;
    var nodes = [];      // {x, y, a, t}
    var leaves = [];     // {x, y, rot, size, hue, t, side}
    var flowers = [];    // {x, y, rot, size, t, hue}
    var last = null;
    var travel = 0;
    var dwell = 0;        // 停留累计（秒）
    var lastX = 0;
    var lastY = 0;
    var wander = 0;       // 摆动的相位，让藤自然打卷

    function leafShape(size, hue, alpha, t) {
      // 生长回弹：先冲过一点点再落回
      var g = 1 + Math.sin(Math.min(1, t) * Math.PI) * 0.12;
      var s = size * (0.55 + 0.45 * t) * g;
      ctx.fillStyle = C.hsla(hue, 64, 46, 0.94 * alpha);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.5, -s * 0.5, s, 0);
      ctx.quadraticCurveTo(s * 0.5, s * 0.5, 0, 0);
      ctx.fill();
      // 叶脉
      ctx.strokeStyle = C.hsla(hue - 8, 58, 66, 0.62 * alpha);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(s * 0.06, 0);
      ctx.lineTo(s * 0.86, 0);
      ctx.moveTo(s * 0.4, 0);
      ctx.lineTo(s * 0.62, -s * 0.2);
      ctx.moveTo(s * 0.4, 0);
      ctx.lineTo(s * 0.62, s * 0.2);
      ctx.stroke();
    }

    function drawLeaf(lf, now) {
      var age = now - lf.t;
      var t = C.clamp(age / 320, 0, 1);
      var fade = C.clamp(1 - (age - NODE_LIFE * 0.62) / (NODE_LIFE * 0.38), 0, 1);
      if (fade <= 0.02) return;
      var hue = lf.hue - Math.max(0, age - NODE_LIFE * 0.6) / 40;  // 老了往黄里走
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot + Math.sin(now * 0.0022 + lf.x * 0.01) * 0.05);
      ctx.scale(lf.side, 1);
      leafShape(lf.size, hue, fade, t);
      ctx.restore();
    }

    function drawFlower(fl, now) {
      var age = now - fl.t;
      var t = C.clamp(age / 420, 0, 1);
      var fade = C.clamp(1 - (age - NODE_LIFE * 0.5) / (NODE_LIFE * 0.5), 0, 1);
      if (fade <= 0.02) return;
      var s = fl.size * (0.4 + 0.6 * t);
      ctx.save();
      ctx.translate(fl.x, fl.y);
      ctx.rotate(fl.rot + Math.sin(now * 0.003 + fl.x) * 0.12);
      for (var i = 0; i < 5; i++) {
        var a = (i / 5) * Math.PI * 2;
        ctx.fillStyle = C.hsla(fl.hue, 78, 74, 0.9 * fade);
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.34, s * 0.26, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,224,120,' + (0.95 * fade) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /** 长一节，偶尔带叶子/卷须 */
    function grow(x, y, now) {
      var n = nodes.length;
      var prev = n ? nodes[n - 1] : null;
      wander += 0.5;
      var a = prev ? Math.atan2(y - prev.y, x - prev.x) : 0;
      // 横向偏移让藤打卷
      var off = Math.sin(wander) * 4.5;
      var nx = x + Math.cos(a + Math.PI / 2) * off;
      var ny = y + Math.sin(a + Math.PI / 2) * off;

      nodes.push({ x: nx, y: ny, a: a, t: now });
      if (nodes.length > MAX_NODE) nodes.shift();

      if (Math.random() < LEAF_CHANCE && leaves.length < MAX_LEAF) {
        var side = Math.random() < 0.5 ? -1 : 1;
        leaves.push({
          x: nx,
          y: ny,
          rot: a + side * C.rnd(0.7, 1.5),
          size: C.rnd(10, 18),
          hue: C.rnd(96, 138),
          t: now,
          side: side,
        });
      }
      // 卷须：细分一条小螺旋
      if (Math.random() < 0.09 && leaves.length < MAX_LEAF) {
        leaves.push({
          x: nx,
          y: ny,
          rot: a + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1),
          size: C.rnd(5, 9),
          hue: C.rnd(80, 110),
          t: now,
          side: 1,
        });
      }
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();

      while (nodes.length && now - nodes[0].t > NODE_LIFE) nodes.shift();

      // 停留判定：指针几乎不动就累积「茂盛度」
      if (last && Math.hypot(last[0] - lastX, last[1] - lastY) < 1.6) {
        dwell += sec;
      } else {
        dwell = Math.max(0, dwell - sec * 2.2);
      }
      lastX = last ? last[0] : 0;
      lastY = last ? last[1] : 0;

      // 停久了在指针附近继续冒叶子和小花（不移动也能越长越密）
      if (dwell > 0.35 && last && leaves.length < MAX_LEAF && Math.random() < 0.35) {
        var ang = C.rnd(0, Math.PI * 2);
        var rad = C.rnd(6, 26);
        leaves.push({
          x: last[0] + Math.cos(ang) * rad,
          y: last[1] + Math.sin(ang) * rad,
          rot: ang,
          size: C.rnd(9, 16),
          hue: C.rnd(96, 140),
          t: now,
          side: 1,
        });
      }
      if (dwell > 1.1 && last && Math.random() < 0.06 && flowers.length < 26) {
        flowers.push({
          x: last[0] + C.rnd(-22, 22),
          y: last[1] + C.rnd(-18, 18),
          rot: C.rnd(0, Math.PI * 2),
          size: C.rnd(5, 9),
          t: now,
          hue: C.pick([330, 345, 38, 280]),
        });
      }

      if (!nodes.length) return;

      // 主干（零 shadowBlur，用柔光底层描边替代）
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var i = 1; i < nodes.length; i++) {
        var p0 = nodes[i - 1];
        var p1 = nodes[i];
        var age = now - p1.t;
        var fade = C.clamp(1 - age / NODE_LIFE, 0, 1);
        if (fade <= 0.02) continue;
        var k = i / nodes.length;
        var hue = C.lerp(88, 126, k);              // 老枝深绿 → 嫩芽黄绿
        var mx = (p0.x + p1.x) / 2;
        var my = (p0.y + p1.y) / 2;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = 'rgba(120,255,150,' + (0.14 * fade) + ')';
        ctx.lineWidth = 4.6 + k * 2.8;
        ctx.stroke();
        ctx.strokeStyle = C.hsla(hue, 52, 38 + k * 18, 0.94 * fade);
        ctx.lineWidth = 1.3 + k * 2.4;
        ctx.stroke();

        // 迎光一侧的亮边
        ctx.strokeStyle = C.hsla(hue + 18, 60, 66, 0.5 * fade);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();

      // 叶子
      for (var j = 0; j < leaves.length; j++) drawLeaf(leaves[j], now);
      // 花
      for (var f = 0; f < flowers.length; f++) drawFlower(flowers[f], now);

      // 枝头一颗嫩芽，随指针呼吸
      if (last) {
        var pulse = 1 + Math.sin(now * 0.005) * 0.12;
        ctx.fillStyle = 'rgba(190,255,150,0.85)';
        ctx.beginPath();
        ctx.ellipse(last[0], last[1], 4.2 * pulse, 2.8 * pulse, Math.sin(now * 0.003), 0, Math.PI * 2);
        ctx.fill();
      }

      // 清理过期
      for (var m = leaves.length - 1; m >= 0; m--) {
        if (now - leaves[m].t > NODE_LIFE) leaves.splice(m, 1);
      }
      for (var q = flowers.length - 1; q >= 0; q--) {
        if (now - flowers[q].t > NODE_LIFE) flowers.splice(q, 1);
      }
    }

    function onMove(x, y, e, d, now) {
      if (!last) {
        last = [x, y];
        lastX = x;
        lastY = y;
        grow(x, y, now);
        return;
      }
      travel += Math.hypot(x - last[0], y - last[1]);
      last = [x, y];
      if (travel >= STEP) {
        travel = 0;
        grow(x, y, now);
      }
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝埋一颗种子，立刻长出小花
      for (var i = 0; i < 4; i++) {
        flowers.push({
          x: x + C.rnd(-14, 14),
          y: y + C.rnd(-14, 14),
          rot: C.rnd(0, Math.PI * 2),
          size: C.rnd(6, 10),
          t: now + i * 60,
          hue: C.pick([330, 345, 38, 280]),
        });
      }
      dwell += 0.8;
    }

    var untrack = C.track({ move: onMove, down: onDown, leave: function () { last = null; } });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      nodes.length = 0;
      leaves.length = 0;
      flowers.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'vine', {
    name: '藤蔓',
    note: '轨迹长出藤蔓与叶子，停得越久越茂盛，还会开花',
    free: true,
    icon: '❦',
  }, { mount: mount, unmount: unmount });
})();
