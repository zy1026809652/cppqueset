/**
 * constellation —— 零号散成星点，再连成星座
 *
 * 一幅全屏星空：零号先化成一团乱星，然后被「引力」收拢，
 * 拼成猫咪 / 猫头鹰的轮廓，停一会儿眨个眼，再散开换下一只。
 * 只占用页面右侧，不挡中间正文。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var CAT = [
    [-0.55, -0.55], [-0.70, -0.98], [-0.36, -0.72], [-0.16, -0.80],
    [0.16, -0.80], [0.36, -0.72], [0.70, -0.98], [0.55, -0.55],
    [0.74, -0.26], [0.78, 0.06], [0.60, 0.42], [0.34, 0.66],
    [0.12, 0.80], [0, 0.84], [-0.12, 0.80], [-0.34, 0.66],
    [-0.60, 0.42], [-0.78, 0.06], [-0.74, -0.26],
    [-0.26, -0.04], [0.26, -0.04], [0, 0.18],
    [-0.48, 0.22], [0.48, 0.22], [-0.44, 0.34], [0.44, 0.34]
  ];
  var CAT_EYES = [19, 20];

  var OWL = [
    [0, -0.86], [0.30, -0.80], [0.55, -0.50], [0.68, -0.10],
    [0.62, 0.36], [0.40, 0.66], [0.16, 0.81], [0, 0.85],
    [-0.16, 0.81], [-0.40, 0.66], [-0.62, 0.36], [-0.68, -0.10],
    [-0.55, -0.50], [-0.30, -0.80], [-0.38, -0.96], [0.38, -0.96],
    [-0.42, 0.06], [-0.30, -0.10], [-0.10, 0.04], [-0.14, 0.20],
    [-0.30, 0.24], [-0.44, 0.16], [0.42, 0.06], [0.30, -0.10],
    [0.10, 0.04], [0.14, 0.20], [0.30, 0.24], [0.44, 0.16],
    [0, 0.16], [0, 0.30], [-0.62, 0.30], [0.62, 0.30]
  ];
  var OWL_EYES = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27];

  var active = null;

  window.FX.register('tutor', 'constellation', {
    name: '星座', note: '它散成星点，又连成一只猫', free: true, icon: '✨'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-constellation' });
      active = S;

      var W = window.innerWidth;
      var H = window.innerHeight;
      var cv = S.canvas(W, H, 'fxu-const-canvas');
      var canvas = cv.canvas;
      var ctx = cv.ctx;
      var dpr = cv.dpr;
      S.add(canvas);
      S.closeButton('关掉星座');

      var COUNT = 76;
      var pal = S.palette();
      var stars = [];
      for (var i = 0; i < COUNT; i++) {
        stars.push({
          sx: Math.random() * W,
          sy: Math.random() * H,
          x: 0, y: 0,
          r: 0.8 + Math.random() * 1.6,
          tw: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.9
        });
      }
      stars.forEach(function (s) { s.x = s.sx; s.y = s.sy; });

      var shapeIndex = 0;
      var t0 = performance.now();
      var CYCLE = 15000;
      var lastShape = -1;
      var mouse = window.FXU.mouse();

      S.on(window, 'resize', function () {
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (var i = 0; i < stars.length; i++) {
          stars[i].sx = Math.random() * W;
          stars[i].sy = Math.random() * H;
        }
        lastShape = -1;
        if (S.reduced) draw();
      });

      function targets(shape, cx, cy, scale) {
        var pts = shape === 0 ? CAT : OWL;
        var out = [];
        for (var i = 0; i < pts.length; i++) {
          out.push({ x: cx + pts[i][0] * scale, y: cy + pts[i][1] * scale });
        }
        return out;
      }

      function draw(t) {
        var c = pal;
        var now = t || performance.now();
        var local = (now - t0) % CYCLE;
        if (local < 0) local += CYCLE;

        var shape = Math.floor((now - t0) / CYCLE) % 2;
        var gather = 0;
        if (local < 700) gather = 0;
        else if (local < 3000) gather = (local - 700) / 2300;
        else if (local < 10500) gather = 1;
        else if (local < 12700) gather = 1 - (local - 10500) / 2200;
        else gather = 0;
        if (S.reduced) { gather = 1; shape = 0; }

        var cx = W > 900 ? W * 0.71 : W * 0.5;
        var cy = H > 700 ? H * 0.44 : H * 0.42;
        var scale = Math.min(W, H) * (W > 900 ? 0.30 : 0.34);
        var tg = targets(shape, cx, cy, scale);
        if (lastShape !== shape) {
          lastShape = shape;
          // 换形状时给每颗星重新洗牌，避免同一颗星总走同一条线
          stars.forEach(function (s) { s.rand = Math.random(); });
        }

        ctx.clearRect(0, 0, W, H);

        var pause = 0;
        if (!S.reduced && gather > 0.98) {
          var since = local - 3000;
          if (since > 0 && since < 260) pause = Math.sin(Math.PI * since / 260);
        }

        for (var i = 0; i < stars.length; i++) {
          var s = stars[i];
          var tx, ty;
          if (i < tg.length) {
            tx = tg[i].x + Math.sin(now / 1600 + s.rand * 6) * 2.5;
            ty = tg[i].y + Math.cos(now / 1900 + s.rand * 6) * 2.5;
          } else {
            tx = s.sx + Math.sin(now / 2400 + s.tw) * 9;
            ty = s.sy + Math.cos(now / 2800 + s.tw) * 9;
          }
          var ease = i < tg.length ? gather : 0;
          var targetX = s.sx + (tx - s.sx) * ease;
          var targetY = s.sy + (ty - s.sy) * ease;
          s.x += (targetX - s.x) * (S.reduced ? 1 : 0.06 + (i < tg.length ? gather * 0.12 : 0));
          s.y += (targetY - s.y) * (S.reduced ? 1 : 0.06 + (i < tg.length ? gather * 0.12 : 0));
        }

        // 连星线：只连外轮廓，眼睛/鼻子/胡须是散点，不能穿脸
        var outline = shape === 0 ? 19 : 16;
        ctx.lineWidth = 1.1;
        for (var j = 0; j < outline; j++) {
          var a = stars[j];
          var b = stars[(j + 1) % outline];
          if (!a || !b) continue;
          var d = Math.hypot(a.x - b.x, a.y - b.y);
          var alpha = gather * 0.62 * Math.max(0, 1 - d / (scale * 0.62));
          if (alpha <= 0.01) continue;
          ctx.strokeStyle = S.hexA(c.cyan, alpha);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        // 随机相邻星点之间的弱连接，让星空不空
        if (gather < 0.6) {
          for (var k = 0; k < stars.length; k += 2) {
            var p = stars[k];
            var q = stars[(k + 7) % stars.length];
            var dd = Math.hypot(p.x - q.x, p.y - q.y);
            if (dd < 82) {
              ctx.strokeStyle = S.hexA(c.ink, 0.05 * (1 - gather));
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.stroke();
            }
          }
        }

        // 星星本体
        for (var m2 = 0; m2 < stars.length; m2++) {
          var st = stars[m2];
          var tw = S.reduced ? 1 : 0.62 + 0.38 * Math.sin(now / 620 + st.tw);
          var isEye = (shape === 0 ? CAT_EYES : OWL_EYES).indexOf(m2) >= 0;
          var size = st.r * (isEye ? 1.5 : 1) * (0.8 + tw * 0.4);

          if (isEye && gather > 0.7) {
            var blink = !S.reduced && (local % 5000) > 4700 && (local % 5000) < 4830;
            if (blink) {
              ctx.strokeStyle = S.hexA(c.cyan, 0.5 * gather);
              ctx.beginPath();
              ctx.moveTo(st.x - 4, st.y);
              ctx.lineTo(st.x + 4, st.y);
              ctx.stroke();
              continue;
            }
            ctx.fillStyle = S.hexA(c.cyan, 0.22 * gather);
            ctx.beginPath();
            ctx.arc(st.x, st.y, size * 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          var starA = 0.35 + tw * 0.55;
          if (m2 >= tg.length && gather > 0.25) starA *= (1 - gather * 0.68);
          ctx.fillStyle = isEye && gather > 0.7 ? c.cyan : S.hexA(c.ink, starA);
          if (size <= 1.8) {
            ctx.fillRect(st.x - size, st.y - size, size * 2, size * 2);
          } else {
            ctx.beginPath();
            ctx.arc(st.x, st.y, size, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = S.hexA(c.ink, 0.22 * tw);
            ctx.beginPath();
            ctx.moveTo(st.x - size * 2.6, st.y);
            ctx.lineTo(st.x + size * 2.6, st.y);
            ctx.moveTo(st.x, st.y - size * 2.6);
            ctx.lineTo(st.x, st.y + size * 2.6);
            ctx.stroke();
          }
        }

        // 鼠标靠近时点亮附近的星
        if (mouse.seen && !S.reduced) {
          for (var n = 0; n < stars.length; n += 3) {
            var sp = stars[n];
            var dist = Math.hypot(sp.x - mouse.x, sp.y - mouse.y);
            if (dist < 90) {
              ctx.fillStyle = S.hexA(c.amber, 0.18 * (1 - dist / 90));
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, 9, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        if (pause > 0) {
          ctx.strokeStyle = S.hexA(c.cyan, 0.25 * pause);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, scale * 1.12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (S.reduced) draw();
      else S.loop(draw);

      S.onTheme(function () { pal = S.palette(); if (S.reduced) draw(); });

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();
