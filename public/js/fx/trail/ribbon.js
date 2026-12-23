/**
 * ribbon.js —— 彩虹缎带
 * 一条有厚度的渐变带子追着光标跑：头节点是弹簧（会冲过头再被拉回），
 * 后面 27 个节点逐节跟随，形成延迟与惯性，尾端收窄、半透明。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var N = 34;          // 节点数
  var SEG = 8;         // 节点间距
  var WIDTH = 21;      // 最大半宽

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9979);
    var ctx = L.ctx;
    var nodes = [];
    var px = -9999, py = -9999;
    var hasPointer = false;
    var lastMove = 0;
    var headVX = 0, headVY = 0;
    var hue = Math.random() * 360;

    for (var i = 0; i < N; i++) nodes.push({ x: -9999, y: -9999 });
    // 预分配 TypedArray 缓冲，避免 60fps 每帧创建 68 个 [x, y] 临时数组产生 GC
    var lx = new Float32Array(N), ly = new Float32Array(N);
    var rx = new Float32Array(N), ry = new Float32Array(N);

    function onMove(x, y, e, d, now) {
      if (!hasPointer) {
        // 第一次进入：整条带子先盘在指针下面
        for (var i = 0; i < N; i++) nodes[i].x = x, nodes[i].y = y + i * SEG * 0.4;
      }
      px = x; py = y;
      hasPointer = true;
      lastMove = now;
    }

    function frame(dt, now) {
      var sec = Math.min(0.05, dt / 1000);
      L.clear();
      if (!hasPointer) return;

      var idle = now - lastMove;
      var global = C.clamp(1 - (idle - 450) / 900, 0, 1);
      hue = (hue + dt * 0.045) % 360;

      // ---- 头节点：弹簧，带冲过头的手感 ----
      var h = nodes[0];
      var k = 26;                       // 弹簧刚度
      var damp = Math.pow(0.0016, sec); // 阻尼
      var ax = (px - h.x) * k;
      var ay = (py - h.y) * k;
      headVX = (headVX + ax * sec) * damp;
      headVY = (headVY + ay * sec) * damp;
      h.x += headVX * sec;
      h.y += headVY * sec;

      // ---- 后续节点：距离约束 + 延迟跟随 ----
      for (var i = 1; i < N; i++) {
        var prev = nodes[i - 1];
        var cur = nodes[i];
        var dx = cur.x - prev.x;
        var dy = cur.y - prev.y;
        var dist = Math.hypot(dx, dy) || 0.0001;
        var tx = prev.x + (dx / dist) * SEG;
        var ty = prev.y + (dy / dist) * SEG;
        // 越靠后跟上得越慢 → 惯性 & 拖尾延迟
        var ease = 1 - Math.exp(-(9 - i * 0.12) * sec);
        cur.x += (tx - cur.x) * Math.max(0.1, ease);
        cur.y += (ty - cur.y) * Math.max(0.1, ease);
        // 投影回固定间距：像一根绳子，节点既不会被拉散，也不会叠成一团
        var ddx = cur.x - prev.x;
        var ddy = cur.y - prev.y;
        var dl = Math.hypot(ddx, ddy) || 0.0001;
        cur.x = prev.x + (ddx / dl) * SEG;
        cur.y = prev.y + (ddy / dl) * SEG;
        // 一点点横向波动，像布在飘
        var wob = Math.sin(now * 0.004 - i * 0.45) * 0.55 * (i / N);
        cur.x += -(dy / dist) * wob;
        cur.y += (dx / dist) * wob;
      }

      if (global <= 0.01) return;

      // ---- 生成左右两条边线（零堆分配 Float32Array）----
      for (var j = 0; j < N; j++) {
        var n = nodes[j];
        var a = nodes[Math.max(0, j - 1)];
        var b = nodes[Math.min(N - 1, j + 1)];
        var tx2 = b.x - a.x;
        var ty2 = b.y - a.y;
        var len = Math.hypot(tx2, ty2) || 1;
        var nx = -ty2 / len;
        var ny = tx2 / len;
        // 宽度：中间饱满，两端收细
        var f = j / (N - 1);
        var wRaw = WIDTH * Math.sin(Math.PI * (0.16 + f * 0.84));
        var w = Math.max(0.8, wRaw) * (1 - f * 0.25);
        lx[j] = n.x + nx * w; ly[j] = n.y + ny * w;
        rx[j] = n.x - nx * w; ry[j] = n.y - ny * w;
      }

      function bodyPath() {
        ctx.beginPath();
        ctx.moveTo(lx[0], ly[0]);
        for (var q = 1; q < N; q++) ctx.lineTo(lx[q], ly[q]);
        for (var r = N - 1; r >= 0; r--) ctx.lineTo(rx[r], ry[r]);
        ctx.closePath();
      }

      // ---- 零 shadowBlur 双层加色光晕（视觉等价，速度快 15–25×）----
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      bodyPath();
      ctx.fillStyle = 'hsla(' + (hue + 20) + ',100%,60%,' + (0.12 * global) + ')';
      ctx.strokeStyle = 'hsla(' + (hue + 30) + ',100%,65%,' + (0.08 * global) + ')';
      ctx.lineWidth = 24;
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'hsla(' + (hue + 30) + ',100%,68%,' + (0.15 * global) + ')';
      ctx.stroke();
      ctx.fill();
      ctx.restore();

      // ---- 主体渐变（沿长度彩虹）----
      var grad = ctx.createLinearGradient(nodes[0].x, nodes[0].y, nodes[N - 1].x, nodes[N - 1].y);
      for (var s = 0; s <= 6; s++) {
        var hh = hue + s * 42;
        grad.addColorStop(s / 6, 'hsla(' + hh + ',100%,' + (62 - s * 2) + '%,' + (0.86 - s * 0.09) * global + ')');
      }
      ctx.fillStyle = grad;
      bodyPath();
      ctx.fill();

      // ---- 边线：白色细高光 ----
      ctx.globalAlpha = 0.5 * global;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(lx[0], ly[0]);
      for (var m = 1; m < N; m++) ctx.lineTo(lx[m], ly[m]);
      ctx.stroke();
      ctx.globalAlpha = 0.28 * global;
      ctx.beginPath();
      ctx.moveTo(rx[0], ry[0]);
      for (var m2 = 1; m2 < N; m2++) ctx.lineTo(rx[m2], ry[m2]);
      ctx.stroke();

      // ---- 中线珠光 ----
      ctx.globalAlpha = 0.35 * global;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (var m3 = 1; m3 < N; m3++) ctx.lineTo(nodes[m3].x, nodes[m3].y);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // ---- 头部亮点 ----
      var g2 = ctx.createRadialGradient(nodes[0].x, nodes[0].y, 0, nodes[0].x, nodes[0].y, 30);
      g2.addColorStop(0, 'rgba(255,255,255,' + (0.7 * global) + ')');
      g2.addColorStop(0.45, 'hsla(' + hue + ',100%,72%,' + (0.3 * global) + ')');
      g2.addColorStop(1, 'hsla(' + hue + ',100%,60%,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(nodes[0].x, nodes[0].y, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      // 头部偶尔掉两颗星
      if (Math.random() < 0.12) {
        ctx.globalAlpha = 0.8 * global;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        var sx = nodes[0].x + C.rnd(-26, 26);
        var sy = nodes[0].y + C.rnd(-26, 26);
        ctx.fillRect(sx, sy, 1.8, 1.8);
        ctx.globalAlpha = 1;
      }
    }

    var untrack = C.track({
      move: onMove,
      leave: function () { hasPointer = false; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      nodes.length = 0;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'ribbon', {
    name: '彩虹缎带',
    note: '一条有厚度的渐变带子跟着光标，带延迟和惯性',
    free: false,
    icon: '🎀',
  }, { mount: mount, unmount: unmount });
})();
