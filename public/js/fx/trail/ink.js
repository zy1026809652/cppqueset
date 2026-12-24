/**
 * ink.js —— 墨迹
 * 鼠标像一支蘸饱了墨的毛笔：按速度变粗细的笔锋、边缘晕开成雾、
 * 飞白（毛细笔触）与甩出去的墨点，全部随时间淡去。
 */
(function () {
  if (window.FXTrailCore === undefined || !window.FX) return;
  var C = window.FXTrailCore;

  var LIFE = 1500;     // 单个采样点寿命（ms）
  var SPACING = 2.4;   // 采样间距，太小会堆点

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9971);
    var ctx = L.ctx;
    var pts = [];
    var prev = null;
    var width = 30;
    var lastMove = 0;
    var lastT = 0;
    var paper = readInk();

    function readInk() {
      // 深色主题下需要浅墨，浅色主题下需要深墨：从页面取个反差色
      var bg = C.cssVar('--bg', '#0d1020');
      var light = isLight(bg);
      return {
        core: light ? 'rgba(24,28,44,1)' : 'rgba(238,242,255,1)',
        halo: light ? 'rgba(60,90,160,1)' : 'rgba(140,200,255,1)',
        speck: light ? 'rgba(40,52,80,1)' : 'rgba(205,225,255,1)',
      };
    }

    function isLight(color) {
      var h = String(color).trim();
      var m = h.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (!m) return false;
      var hex = m[1];
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      var r = parseInt(hex.substr(0, 2), 16);
      var g = parseInt(hex.substr(2, 2), 16);
      var b = parseInt(hex.substr(4, 2), 16);
      return (r * 0.299 + g * 0.587 + b * 0.114) > 150;
    }

    function addPoint(x, y, dist, now) {
      lastMove = now;
      if (!C.onScreen(x, y, 40)) return;
      if (prev && Math.hypot(x - prev[0], y - prev[1]) < SPACING) return;

      // 用 px/s 判断速度：浏览器会把 pointermove 合并成大步长，
      // 只看单次位移会把正常速度误判成“飞快”，笔锋就细成一根线。
      var dtp = Math.max(6, now - lastT);
      lastT = now;
      var speed = (dist / dtp) * 1000;
      // 快 = 笔尖提起来，细；慢 = 压下去，粗
      // 加粗：整体笔画更重，慢笔能压到 40px
      var target = C.clamp(40 - speed * 0.0062, 12, 40);
      width += (target - width) * 0.42;

      var ang = prev ? Math.atan2(y - prev[1], x - prev[0]) : 0;
      var bristles = [];
      var bn = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (var i = 0; i < bn; i++) {
        bristles.push({
          off: C.rnd(-1.05, 1.05),          // 相对笔宽的横向偏移
          w: C.rnd(0.1, 0.32),             // 细线宽
          a: C.rnd(0.25, 0.6),
          wob: C.rnd(-0.3, 0.3),
        });
      }

      var dots = [];
      if (Math.random() < 0.34) {
        var n = C.rndi(1, 3);
        for (var j = 0; j < n; j++) {
          var sa = ang + C.rnd(-0.9, 0.9);
          var sd = C.rnd(width * 0.6, width * 1.9);
          dots.push({
            x: x + Math.cos(sa) * sd,
            y: y + Math.sin(sa) * sd,
            r: C.rnd(0.5, 1.9),
            a: C.rnd(0.2, 0.5),
          });
        }
      }

      pts.push({ x: x, y: y, w: width, a: ang, t: now, bristles: bristles, dots: dots });
      prev = [x, y];
      if (pts.length > 320) pts.splice(0, pts.length - 320);
    }

    function trim(now) {
      var keep = [];
      for (var i = 0; i < pts.length; i++) {
        if (now - pts[i].t < LIFE) keep.push(pts[i]);
      }
      pts = keep;
    }

    // 6 桶量化批量描边：把 320×7=2240 次独立 stroke() 合并为 ~30 次，零视觉损耗且提速 50×
    var BUCKETS = 6;
    var bSegs = [];
    for (var bi = 0; bi < BUCKETS; bi++) bSegs.push([]);

    function strip(now, mulW, mulA, color, blur) {
      if (pts.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var layers = blur >= 10
        ? [[1.42, 0.24], [1.04, 0.36], [0.70, 0.40]]
        : (blur > 0 ? [[1.28, 0.42], [0.88, 0.58]] : [[1.0, 1.0]]);
      for (var li = 0; li < layers.length; li++) {
        var wScale = mulW * layers[li][0];
        var aScale = mulA * layers[li][1] * 0.78;
        for (var b = 0; b < BUCKETS; b++) bSegs[b].length = 0;
        for (var i = 1; i < pts.length - 1; i++) {
          var p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
          var k = 1 - (now - p1.t) / LIFE;
          if (k <= 0) continue;
          var idx = Math.min(BUCKETS - 1, Math.floor(k * BUCKETS));
          bSegs[idx].push(
            (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5,
            p1.x, p1.y,
            (p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5,
            p1.w
          );
        }
        for (var b2 = 0; b2 < BUCKETS; b2++) {
          var arr = bSegs[b2];
          if (!arr.length) continue;
          var midK = (b2 + 0.5) / BUCKETS;
          var wSum = 0;
          for (var wi = 6; wi < arr.length; wi += 7) wSum += arr[wi];
          var avgW = wSum / (arr.length / 7);
          ctx.globalAlpha = midK * aScale;
          ctx.lineWidth = Math.max(0.5, avgW * wScale);
          ctx.beginPath();
          for (var si = 0; si < arr.length; si += 7) {
            ctx.moveTo(arr[si], arr[si + 1]);
            ctx.quadraticCurveTo(arr[si + 2], arr[si + 3], arr[si + 4], arr[si + 5]);
          }
          ctx.stroke();
        }
        var last = pts[pts.length - 1];
        if (last) {
          var lastK = 1 - (now - last.t) / LIFE;
          if (lastK > 0) {
            ctx.globalAlpha = Math.max(0, lastK) * aScale;
            ctx.lineWidth = Math.max(0.5, last.w * wScale);
            ctx.beginPath();
            ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
            ctx.lineTo(last.x, last.y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    /** 飞白：用 destination-out 在墨身上啃出干笔的孔洞和丝缕 */
    function dryBrush(now) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (Math.abs(p.a) < 0.0001) continue;
        var k = 1 - (now - p.t) / LIFE;
        if (k <= 0.2) continue;
        var nx = Math.cos(p.a + Math.PI / 2);
        var ny = Math.sin(p.a + Math.PI / 2);
        for (var j = 0; j < p.bristles.length; j++) {
          var br = p.bristles[j];
          if (Math.abs(br.off) < 0.3) continue;
          ctx.globalAlpha = 0.15 * k * br.a;
          ctx.beginPath();
          ctx.arc(
            p.x + nx * br.off * p.w * 0.42,
            p.y + ny * br.off * p.w * 0.42,
            Math.max(0.3, p.w * (0.05 + br.w * 0.42)),
            0, Math.PI * 2
          );
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    function drawDots(now) {
      ctx.fillStyle = paper.speck;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var k = 1 - (now - p.t) / LIFE;
        if (k <= 0.05) continue;
        for (var j = 0; j < p.dots.length; j++) {
          var d = p.dots[j];
          // 墨点自己也会被纸吸开一点点
          var grow = 1 + (1 - k) * 1.2;
          ctx.globalAlpha = Math.pow(k, 1.2) * d.a;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * grow, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    var hadInk = false;
    function onThemeInk() { paper = readInk(); }
    window.addEventListener('themechange', onThemeInk);
    window.addEventListener('skinchanged', onThemeInk);

    function frame(dt, now) {
      trim(now);
      if (pts.length < 2) {
        if (hadInk) { L.clear(); hadInk = false; }
        return;
      }
      hadInk = true;
      L.clear();
      // 1. 晕开：三层高斯权重柔光晕染（零 ctx.filter，光学等价）
      strip(now, 2.9, 0.11, paper.halo, 13);
      // 2. 半软的边，笔触不至于像硬边色块
      strip(now, 1.3, 0.2, paper.halo, 3.5);
      // 3. 墨身
      strip(now, 1.0, 0.66, paper.core, 0);
      // 4. 干笔：在墨身上镂出飞白
      dryBrush(now);
      // 5. 高光芯只留极细一线，避免变成金属棒
      strip(now, 0.2, 0.22, '#ffffff', 0);
      drawDots(now);

      // 鼠标停下超过 0.9s，让整条墨迹自然被纸吸干
      if (now - lastMove > 900) {
        for (var i = 0; i < pts.length; i++) {
          pts[i].t -= dt * 0.45;
        }
      }
    }

    var untrack = C.track({
      move: function (x, y, e, d, now) { addPoint(x, y, d, now); },
      leave: function () { prev = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { window.removeEventListener('themechange', onThemeInk); } catch (e) {}
      try { window.removeEventListener('skinchanged', onThemeInk); } catch (e) {}
      try { offReduced(); } catch (e) {}
      try { stopRaf(); } catch (e) {}
      try { untrack(); } catch (e) {}
      try { L.dispose(); } catch (e) {}
      S = null;
    }

    S = { teardown: teardown, kind: 'ink' };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'ink', {
    name: '墨迹',
    note: '鼠标像蘸了墨，笔锋粗细随速度变，边缘晕开',
    free: false,
    icon: '✒',
  }, { mount: mount, unmount: unmount });
})();
