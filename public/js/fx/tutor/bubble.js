/**
 * bubble —— 液态气泡
 *
 * 零号是一团会呼吸的液态泡泡。戳它，会炸成一群小泡泡四散，
 * 过一会儿又被表面张力拉回来、重新合并成一大团。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  window.FX.register('tutor', 'bubble', {
    name: '气泡', note: '一团会呼吸的液态气泡，戳它试试', free: true, icon: '🫧'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-bubble' });
      active = S;

      var W = 236;
      var H = 210;
      var box = S.anchor(W, H, 14, 186);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.closeButton('关掉气泡');

      var ctx = cv.ctx;
      var R = 42;
      var cx = W / 2;
      var cy = H / 2 + 4;
      var scale = 1;
      var squash = 1;
      var parts = [];
      var ripple = 0;
      var merged = 0;
      var t0 = performance.now();

      function blobRadius(a, t, extra) {
        var wob = 1
          + 0.055 * Math.sin(3 * a + t * 1.7)
          + 0.035 * Math.sin(5 * a - t * 1.1)
          + 0.02 * Math.sin(7 * a + t * 0.6);
        return R * wob * (extra == null ? 1 : extra);
      }

      function drawBlob(now, alpha) {
        var c = S.palette();
        ctx.save();
        ctx.globalAlpha = alpha == null ? 1 : alpha;
        ctx.translate(cx, cy);
        ctx.scale(scale, scale * squash);

        var g = ctx.createRadialGradient(-R * 0.34, -R * 0.4, R * 0.12, 0, 0, R * 1.24);
        g.addColorStop(0, 'rgba(255,255,255,.95)');
        g.addColorStop(0.28, S.hexA(c.cyan, 0.5));
        g.addColorStop(0.62, S.hexA(c.cyan, 0.24));
        g.addColorStop(0.86, S.hexA(c.magenta, 0.18));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        for (var a = 0; a <= Math.PI * 2 + 0.12; a += 0.12) {
          var r = blobRadius(a, now / 1000);
          var x = Math.cos(a) * r;
          var y = Math.sin(a) * r;
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();

        // 薄膜高光
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (var b = -2.2; b <= -0.5; b += 0.1) {
          var rr = blobRadius(b, now / 1000) * 0.98;
          var xx = Math.cos(b) * rr;
          var yy = Math.sin(b) * rr;
          if (b === -2.2) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();

        // 内层小气泡
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        for (var i = 0; i < 4; i++) {
          var ang = now / 2600 + i * 1.7;
          var dist = R * (0.24 + 0.18 * Math.sin(now / 1800 + i));
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 1.6 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }

        // 眼睛：两点，带一点斜视
        var lookX = Math.sin(now / 2400) * 2.4;
        ctx.fillStyle = '#07101c';
        ctx.beginPath();
        ctx.ellipse(-9 + lookX, -4, 3.4, 4.6, 0, 0, Math.PI * 2);
        ctx.ellipse(9 + lookX, -4, 3.4, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillRect(-10.2 + lookX, -6, 1.3, 1.7);
        ctx.fillRect(7.8 + lookX, -6, 1.3, 1.7);

        // 嘴：随呼吸开合
        var mouth = 1.6 + Math.sin(now / 900) * 1.2;
        ctx.strokeStyle = 'rgba(7,16,28,.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(lookX, 6, mouth + 2, 0.15, Math.PI - 0.15);
        ctx.stroke();

        ctx.restore();
      }

      function drawParts(now) {
        var c = S.palette();
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          var r = p.r;
          var g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, 0.5, p.x, p.y, r * 1.15);
          g.addColorStop(0, 'rgba(255,255,255,.9)');
          g.addColorStop(0.5, S.hexA(c.cyan, 0.45));
          g.addColorStop(1, S.hexA(c.magenta, 0.12));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.35)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      function split() {
        var n = 10;
        for (var i = 0; i < n; i++) {
          var a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
          var sp = 1.4 + Math.random() * 2.6;
          parts.push({
            x: cx + Math.cos(a) * R * 0.55,
            y: cy + Math.sin(a) * R * 0.42,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 0.6,
            r: 5 + Math.random() * 7,
            back: false,
            delay: 240 + Math.random() * 380
          });
        }
        merged = 0;
        squash = 0.55;
      }

      S.on(window, 'pointerdown', function (ev) {
        var r = cv.canvas.getBoundingClientRect();
        var bx = r.left + cx;
        var by = r.top + cy;
        var d = Math.hypot(ev.clientX - bx, ev.clientY - by);
        if (d > R * 1.6) return;
        ripple = 1;
        if (S.reduced) return;
        split();
      });

      function frame(t, dt) {
        var now = t || performance.now();
        ctx.clearRect(0, 0, W, H);

        var breath = S.reduced ? 1 : 1 + Math.sin(now / 780) * 0.035;
        scale += ((merged > 0 ? 1 : (parts.length ? 0.88 : 1)) * breath - scale) * 0.12;
        squash += (1 - squash) * 0.08;

        // 分裂出的小泡泡
        for (var i = parts.length - 1; i >= 0; i--) {
          var p = parts[i];
          if (!p.back) {
            p.delay -= Math.max(8, dt || 16);
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.965;
            p.vy = p.vy * 0.965 + 0.03;
            if (p.delay <= 0) p.back = true;
          } else {
            var dx = cx - p.x;
            var dy = cy - p.y;
            p.vx += dx * 0.006;
            p.vy += dy * 0.006;
            p.vx *= 0.9;
            p.vy *= 0.9;
            p.x += p.vx;
            p.y += p.vy;
            if (Math.hypot(dx, dy) < 16) {
              parts.splice(i, 1);
              merged += 1;
              squash = 1.12;
            }
          }
          if (p.x < 4 || p.x > W - 4) p.vx *= -0.7;
          if (p.y < 4 || p.y > H - 4) p.vy *= -0.7;
          p.x = Math.max(6, Math.min(W - 6, p.x));
          p.y = Math.max(6, Math.min(H - 6, p.y));
        }

        var a = 1;
        if (parts.length) a = Math.max(0.25, scale);
        drawBlob(now, a);
        drawParts(now);

        if (ripple > 0) {
          ripple = Math.max(0, ripple - 0.02);
          ctx.strokeStyle = 'rgba(190,250,255,' + (ripple * 0.55) + ')';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, R * (1 + (1 - ripple) * 1.4), 0, Math.PI * 2);
          ctx.stroke();
        }

        if (merged > 0 && merged < 10) {
          ctx.fillStyle = 'rgba(255,255,255,' + (0.10 * merged) + ')';
          ctx.beginPath();
          ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (S.reduced) {
        frame(performance.now(), 16);
      } else {
        S.loop(frame);
      }

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();
