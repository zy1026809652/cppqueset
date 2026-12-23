/**
 * snake.js —— 贪吃蛇（第二批 #5）
 *
 * 一条小蛇的头始终追着指针爬，身子一节一节跟上来（经典的链条跟随），
 * 路过的小红点会被它一口吞掉：吃掉一个身子长两节，还会冒一圈小气泡。
 * 停着不动时它会原地扭两下、吐吐信子，像在等你继续走。
 *
 * 全部在一张 canvas 上画：身体由一串渐小的圆点连成，头部有眼睛和分叉舌头。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var SPACING = 9;        // 相邻两节的间距
  var START_LEN = 14;     // 初始节数
  var MAX_LEN = 60;       // 最长节数
  var FOOD_STEP = 96;     // 每爬这么远放一颗果子
  var EAT_DIST = 13;      // 判定吃到的距离

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9977);
    var ctx = L.ctx;
    var head = null;         // 蛇头位置
    var hist = [];           // 头走过的路径（新→旧），身子沿它取点
    var segs = [];           // 每帧重采样出来的身体节点，头在 0
    var len = START_LEN;     // 目标节数
    var foods = [];         // 果子
    var pops = [];          // 吃到时的小气泡
    var target = null;      // 指针位置
    var grow = 0;           // 待生长的节数
    var travelled = 0;      // 自上次放果子走了多远
    var lastFood = null;
    var tongue = 0;         // 吐信子计时
    var dir = 0;            // 头部朝向
    var idle = 0;           // 静止时长

    function reset(x, y) {
      head = { x: x, y: y };
      hist = [{ x: x, y: y }];
      len = START_LEN;
      segs = [];
      for (var i = 0; i < START_LEN; i++) segs.push({ x: x - i * SPACING, y: y });
      target = { x: x, y: y };
    }

    function spawnFood(x, y, now) {
      if (foods.length > 9) foods.shift();
      foods.push({ x: x, y: y, t: now, phase: Math.random() * 6.28 });
    }

    /**
     * 沿路径重采样：把头走过的折线按弧长切成 SPACING 一段，
     * 这样身子才会真的「顺着你划过的弯」弯，而不是被拉成一根直棍。
     */
    function resample() {
      if (!hist.length) return;
      var cum = new Array(hist.length);
      cum[0] = 0;
      var i;
      for (i = 1; i < hist.length; i++) {
        cum[i] = cum[i - 1] + Math.hypot(hist[i].x - hist[i - 1].x, hist[i].y - hist[i - 1].y);
      }
      var total = cum[cum.length - 1];
      segs = [{ x: hist[0].x, y: hist[0].y }];
      var j = 0;
      for (var k = 1; k < len; k++) {
        var want = k * SPACING;
        if (want > total) break;
        while (j < cum.length - 2 && cum[j + 1] < want) j++;
        var span = cum[j + 1] - cum[j];
        var t = span > 0.001 ? (want - cum[j]) / span : 0;
        segs.push({
          x: C.lerp(hist[j].x, hist[j + 1].x, t),
          y: C.lerp(hist[j].y, hist[j + 1].y, t),
        });
      }
    }

    /** 头追指针，路径记进 hist，再重采样身子 */
    function step(sec, now) {
      if (!head) return;

      if (target) {
        var dx = target.x - head.x;
        var dy = target.y - head.y;
        var d = Math.hypot(dx, dy);
        if (d > 0.4) {
          // 距离越远爬得越快，但有速度上限：太快身子会被拉直，
          // 慢一点才能顺着你划过的路「拐弯」。
          var maxSpeed = 260 + Math.min(d, 320) * 3.4;
          var speed = Math.min(d, maxSpeed * sec);
          head.x += (dx / d) * speed;
          head.y += (dy / d) * speed;
          dir = Math.atan2(dy, dx);
          travelled += speed;
          idle = 0;
        } else {
          idle += sec;
        }
      }

      // 记录路径：移动超过 2px 才记一点，避免原地堆点
      var d0 = Math.hypot(head.x - hist[0].x, head.y - hist[0].y);
      if (d0 >= 2) {
        hist.unshift({ x: head.x, y: head.y });
        if (hist.length > 900) hist.length = 900;
      } else if (d0 > 0.2) {
        hist[0].x = head.x;
        hist[0].y = head.y;
      }

      // 长身子：直接把目标节数加长，重采样自然就多了
      if (grow > 0) {
        var add = Math.min(grow, MAX_LEN - len);
        len += add;
        grow -= add;
      }

      resample();

      var hx = segs.length ? segs[0].x : head.x;
      var hy = segs.length ? segs[0].y : head.y;

      // 沿路放果子
      if (travelled > FOOD_STEP) {
        travelled = 0;
        var tx = hx + C.rnd(-70, 70);
        var ty = hy + C.rnd(-70, 70);
        if (C.onScreen(tx, ty, 30)) {
          if (!lastFood || Math.hypot(tx - lastFood[0], ty - lastFood[1]) > 40) {
            spawnFood(tx, ty, now);
            lastFood = [tx, ty];
          }
        }
      }

      // 吃果子
      for (var i = foods.length - 1; i >= 0; i--) {
        var f = foods[i];
        if (Math.hypot(f.x - hx, f.y - hy) < EAT_DIST) {
          foods.splice(i, 1);
          grow += 2;
          len = Math.min(MAX_LEN, len + 2);
          lastFood = null;
          for (var p = 0; p < 8; p++) {
            var ang = Math.random() * Math.PI * 2;
            var sp = C.rnd(20, 70);
            pops.push({
              x: f.x, y: f.y,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp - 20,
              t: now, life: C.rnd(300, 620), r: C.rnd(1, 2.6),
            });
          }
        }
      }

      // 太久没吃就自己掉一颗果子在附近，避免干等着
      if (!foods.length && Math.random() < 0.02) {
        spawnFood(hx + C.rnd(-90, 90), hy + C.rnd(-90, 90), now);
      }
    }

    function draw(now) {
      if (!segs.length) return;
      var i;

      // 果子
      for (i = 0; i < foods.length; i++) {
        var f = foods[i];
        var pulse = 0.75 + Math.sin(now * 0.007 + f.phase) * 0.25;
        var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12);
        g.addColorStop(0, 'rgba(255,240,190,0.95)');
        g.addColorStop(0.35, 'rgba(255,120,60,0.75)');
        g.addColorStop(1, 'rgba(255,60,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 12 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff5a3c';
        ctx.beginPath();
        ctx.arc(f.x, f.y, 4 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(f.x - 1.2, f.y - 1.4, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // 身子：从尾往头画，圆点逐渐变大（零 shadowBlur）
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (i = segs.length - 1; i >= 1; i--) {
        var s = segs[i];
        var k = 1 - i / segs.length;
        var r = 3 + k * 4.2;
        // 停下来的时候身子轻轻左右扭
        var sway = idle > 0.2 ? Math.sin(now * 0.006 + i * 0.55) * 1.1 * k : 0;
        var hue = C.lerp(152, 98, k);       // 尾青绿 → 头黄绿
        // 柔光外晕
        ctx.fillStyle = 'rgba(130,255,160,0.14)';
        ctx.beginPath();
        ctx.arc(s.x + sway, s.y, r + 3.4, 0, Math.PI * 2);
        ctx.fill();
        // 暗描边
        ctx.fillStyle = 'rgba(6,26,18,0.9)';
        ctx.beginPath();
        ctx.arc(s.x + sway, s.y, r + 1.2, 0, Math.PI * 2);
        ctx.fill();
        // 身体：中间亮、靠两边暗，像一节圆柱
        var bg = ctx.createLinearGradient(s.x + sway - r, s.y - r, s.x + sway + r, s.y + r);
        bg.addColorStop(0, C.hsla(hue, 70, 34 + k * 10, 1));
        bg.addColorStop(0.45, C.hsla(hue, 82, 52 + k * 14, 1));
        bg.addColorStop(1, C.hsla(hue - 10, 72, 34 + k * 8, 1));
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(s.x + sway, s.y, r, 0, Math.PI * 2);
        ctx.fill();
        // 背脊高光
        ctx.fillStyle = 'rgba(230,255,225,0.42)';
        ctx.beginPath();
        ctx.arc(s.x + sway - r * 0.26, s.y - r * 0.32, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 头
      var h = segs[0];
      var hr = 9.4;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(dir);
      ctx.fillStyle = 'rgba(6,26,18,0.9)';
      ctx.beginPath();
      ctx.ellipse(0, 0, hr + 1.4, hr * 0.9 + 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,255,170,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, hr + 4.5, hr * 0.9 + 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.hsla(96, 82, 64, 1);
      ctx.beginPath();
      ctx.ellipse(0, 0, hr, hr * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 舌头：时不时弹一下
      if (now - tongue > 1400) {
        tongue = now;
      }
      var tk = (now - tongue) / 180;
      if (tk < 1) {
        var len = 10 * Math.sin(tk * Math.PI);
        ctx.strokeStyle = '#ff3b6b';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(hr * 0.9, 0);
        ctx.lineTo(hr * 0.9 + len, 0);
        ctx.moveTo(hr * 0.9 + len * 0.7, 0);
        ctx.lineTo(hr * 0.9 + len, -3);
        ctx.moveTo(hr * 0.9 + len * 0.7, 0);
        ctx.lineTo(hr * 0.9 + len, 3);
        ctx.stroke();
      }

      // 眼睛（朝前偏两侧）
      var blink = (Math.sin(now * 0.0016) > 0.985) ? 0.15 : 1;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(hr * 0.3, -hr * 0.46, 3, 3 * blink, 0, 0, Math.PI * 2);
      ctx.ellipse(hr * 0.3, hr * 0.46, 3, 3 * blink, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#12251c';
      ctx.beginPath();
      ctx.arc(hr * 0.44, -hr * 0.46, 1.5 * blink + 0.35, 0, Math.PI * 2);
      ctx.arc(hr * 0.44, hr * 0.46, 1.5 * blink + 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function frame(dt, now) {
      var sec = Math.min(0.05, dt / 1000);
      L.clear();
      step(sec, now);
      draw(now);

      // 吃东西的小气泡
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i = pops.length - 1; i >= 0; i--) {
        var p = pops[i];
        var age = now - p.t;
        if (age > p.life) { pops.splice(i, 1); continue; }
        p.x += p.vx * sec;
        p.y += p.vy * sec;
        p.vy += 60 * sec;
        var k = 1 - age / p.life;
        ctx.fillStyle = 'rgba(255,' + Math.round(150 + 80 * k) + ',120,' + (0.7 * k) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + k), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 果子过久没被吃就淡掉，防止越积越多
      for (var j = foods.length - 1; j >= 0; j--) {
        if (now - foods[j].t > 12000) foods.splice(j, 1);
      }
    }

    function onMove(x, y, e, d, now) {
      if (!segs.length) {
        reset(x, y);
        spawnFood(x + C.rnd(-60, 60), y + C.rnd(-60, 60), now);
        return;
      }
      target = { x: x, y: y };
    }

    function onDown(x, y, now) {
      if (!segs.length) { reset(x, y); return; }
      target = { x: x, y: y };
      // 单击＝把附近的果子都吸过来（贪吃蛇开饭）
      for (var i = 0; i < foods.length; i++) {
        foods[i].x = C.lerp(foods[i].x, x, 0.5);
        foods[i].y = C.lerp(foods[i].y, y, 0.5);
      }
    }

    var untrack = C.track({
      move: onMove,
      down: function (x, y, e) { onDown(x, y, C.now()); },
      leave: function () { target = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      segs.length = 0;
      foods.length = 0;
      pops.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'snake', {
    name: '贪吃蛇',
    note: '小蛇跟着鼠标爬，吃掉路上的果子就变长',
    free: true,
    icon: '🐍',
  }, { mount: mount, unmount: unmount });
})();
