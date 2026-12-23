/**
 * arc.js —— 电弧
 * 鼠标像拖着一根带电的线：折线闪电沿最近的指针轨迹游走，
 * 每 40~60ms 重新折一次看起来在抖动，主弧带青色辉光，还有细小的分叉。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var KEEP = 900;        // 轨迹在缓冲里保留多久
  var REGEN = 55;        // 重新折线间隔（ms）

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9973);
    var ctx = L.ctx;
    var buf = [];
    var lastMove = 0;
    var lastGen = 0;
    var path = [];
    var branches = [];
    var sparks = [];

    function onMove(x, y, e, d, now) {
      lastMove = now;
      var last = buf.length ? buf[buf.length - 1] : null;
      if (last && Math.hypot(x - last.x, y - last.y) < 3) {
        last.t = now;
        return;
      }
      buf.push({ x: x, y: y, t: now });
      if (buf.length > 34) buf.shift();

      // 鼠标快速划过时溅出几点电火花
      if (d > 14 && Math.random() < 0.5) {
        for (var i = 0; i < 2; i++) {
          sparks.push({
            x: x, y: y,
            vx: C.rnd(-90, 90),
            vy: C.rnd(-90, 90),
            t: now,
            life: C.rnd(180, 420),
          });
        }
      }
    }

    function trimBuf(now) {
      while (buf.length && now - buf[0].t > KEEP) buf.shift();
    }

    /** 在两点之间插入抖动折点 */
    function jag(x1, y1, x2, y2, depth, amp, out) {
      if (depth <= 0) {
        out.push([x2, y2]);
        return;
      }
      var mx = (x1 + x2) / 2;
      var my = (y1 + y2) / 2;
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len;
      var ny = dx / len;
      var off = C.rnd(-amp, amp);
      var px = mx + nx * off;
      var py = my + ny * off;
      jag(x1, y1, px, py, depth - 1, amp * 0.55, out);
      jag(px, py, x2, y2, depth - 1, amp * 0.55, out);
    }

    function build() {
      path = [];
      branches = [];
      if (buf.length < 2) return;
      path.push([buf[0].x, buf[0].y]);
      for (var i = 1; i < buf.length; i++) {
        var a = buf[i - 1];
        var b = buf[i];
        var seg = Math.hypot(b.x - a.x, b.y - a.y);
        if (seg < 0.5) continue;
        // 越靠近指针（越新）抖动越小，尾部散开
        var ageK = i / buf.length;
        var amp = C.clamp(seg * 0.65, 1.6, 26) * (1.25 - ageK * 0.65);
        jag(a.x, a.y, b.x, b.y, 2, amp, path);

        // 分叉：在部分点上甩出短电弧
        if (Math.random() < 0.34 && path.length > 3) {
          var bp = path[path.length - 2];
          var ba = Math.random() * Math.PI * 2;
          var blen = C.rnd(12, 46);
          var ex = bp[0] + Math.cos(ba) * blen;
          var ey = bp[1] + Math.sin(ba) * blen;
          var sub = [];
          jag(bp[0], bp[1], ex, ey, 2, blen * 0.35, sub);
          branches.push(sub);
        }
      }
    }

    function stroke(points, w, color, alpha, blur) {
      if (points.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (blur && blur > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#5fd0ff';
        ctx.lineWidth = w + blur * 0.7;
        ctx.globalAlpha = alpha * 0.14;
        ctx.stroke();
        ctx.restore();
      }
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function frame(dt, now) {
      trimBuf(now);
      L.clear();

      if (now - lastGen > REGEN) {
        lastGen = now;
        build();
      }

      var idle = now - lastMove;
      var fade = 1;
      if (idle > 260) fade = C.clamp(1 - (idle - 260) / 700, 0, 1);
      if (fade <= 0.01 || path.length < 2) {
        // 淡出期间火花继续飞
        drawSparks(dt, now);
        return;
      }

      // 抖动：整条路径在 0.6px 内左右晃
      var shake = (Math.random() - 0.5) * 1.3;

      // 外层辉光
      stroke(path, 9, 'rgba(90,190,255,0.10)', fade, 26);
      stroke(path, 5, 'rgba(120,205,255,0.22)', fade, 18);
      // 中芯
      stroke(path, 2.1, 'rgba(170,230,255,0.72)', fade, 12);
      // 白色细芯
      stroke(path, 1, 'rgba(255,255,255,0.95)', fade, 4);

      for (var b = 0; b < branches.length; b++) {
        var br = branches[b];
        stroke(br, 1.6, 'rgba(140,215,255,0.35)', fade * 0.85, 10);
        stroke(br, 0.7, 'rgba(240,250,255,0.6)', fade * 0.9, 5);
      }

      // 光标处一团电核
      if (buf.length) {
        var head = buf[buf.length - 1];
        var g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 22 + Math.random() * 6);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.5 * fade) + ')');
        g.addColorStop(0.35, 'rgba(120,220,255,' + (0.28 * fade) + ')');
        g.addColorStop(1, 'rgba(60,130,255,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 24, 0, Math.PI * 2);
        ctx.fill();

        // 大跳变时才画的那道横向爆闪
        if (Math.random() < 0.08) {
          ctx.strokeStyle = 'rgba(200,240,255,0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(head.x - 14 + shake, head.y);
          ctx.lineTo(head.x + 14 + shake, head.y);
          ctx.stroke();
        }
      }

      drawSparks(dt, now);
    }

    function drawSparks(dt, now) {
      var sec = dt / 1000;
      for (var i = sparks.length - 1; i >= 0; i--) {
        var p = sparks[i];
        var k = 1 - (now - p.t) / p.life;
        if (k <= 0) { sparks.splice(i, 1); continue; }
        p.x += p.vx * sec;
        p.y += p.vy * sec;
        p.vx *= 0.94;
        p.vy *= 0.94;
        ctx.globalAlpha = k;
        ctx.fillStyle = 'rgba(200,240,255,1)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.8 + k * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    var untrack = C.track({ move: onMove, leave: function () { buf.length = 0; } });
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

  window.FX.register('trail', 'arc', {
    name: '电弧',
    note: '折线闪电跟着鼠标，有辉光和分叉，边走边抖',
    free: false,
    icon: '⚡',
  }, { mount: mount, unmount: unmount });
})();
