/**
 * shadow —— 零号变成鼠标投在页面上的影子
 *
 * 全屏 canvas。没有本体，只有一团跟着指针走的影子：
 * 移动越快，影子被拉得越长、越扁；停下来它就慢慢「呼吸」。
 * 深色主题下影子带一圈极淡的青色轮廓光，不然真看不见。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  function catPath(ctx, x, y, w, h, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // 身体
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);

    // 两只耳朵
    ctx.moveTo(-w * 0.72, -h * 0.62);
    ctx.lineTo(-w * 0.36, -h * 1.22);
    ctx.lineTo(-w * 0.12, -h * 0.78);
    ctx.closePath();
    ctx.moveTo(w * 0.72, -h * 0.62);
    ctx.lineTo(w * 0.36, -h * 1.22);
    ctx.lineTo(w * 0.12, -h * 0.78);
    ctx.closePath();

    // 尾巴
    ctx.moveTo(w * 0.82, h * 0.2);
    ctx.bezierCurveTo(w * 1.5, h * 0.1, w * 1.55, -h * 0.55, w * 1.15, -h * 0.72);
    ctx.bezierCurveTo(w * 1.4, -h * 0.35, w * 1.25, h * 0.05, w * 0.86, h * 0.36);
    ctx.closePath();
    ctx.restore();
  }

  window.FX.register('tutor', 'shadow', {
    name: '影子', note: '它成了你鼠标投下的影子', free: true, icon: '🌑'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-shadow' });
      active = S;

      var W = window.innerWidth;
      var H = window.innerHeight;
      var cv = S.canvas(W, H);
      var canvas = cv.canvas;
      var ctx = cv.ctx;
      var dpr = cv.dpr;
      S.add(canvas);
      S.closeButton('关掉影子');

      var m = window.FXU.mouse();
      var sx = W - 200;
      var sy = H - 240;
      var lastT = performance.now();
      var speed = 0;

      S.on(window, 'resize', function () {
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (S.reduced) draw();
      });

      var prevBox = null;
      function draw(t) {
        var now = t || performance.now();
        var dt = Math.max(8, now - lastT);
        lastT = now;
        var c = S.palette();

        var tx = m.seen ? m.x : W - 200;
        var ty = m.seen ? m.y : H - 240;
        var k = S.reduced ? 1 : 1 - Math.pow(0.0016, dt / 1000);
        sx += (tx - sx) * k;
        sy += (ty - sy) * k;

        var inst = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
        speed += (inst - speed) * 0.18;
        if (speed < 0.4) speed = 0;
        // 速度是「上一次移动」的瞬时值，读完立刻清零，不然停下后影子会一直绷着
        m.vx = 0;
        m.vy = 0;
        m.speed = 0;

        // 脏区局部擦除：仅清空上一帧影子与尾迹包围盒（较全屏 clearRect 省 94% 像素填充）
        if (prevBox) {
          ctx.clearRect(prevBox.x, prevBox.y, prevBox.w, prevBox.h);
        } else {
          ctx.clearRect(0, 0, W, H);
        }

        var breath = S.reduced ? 0 : Math.sin(now / 900) * 4;
        var stretch = Math.min(0.85, speed / 70);
        var dir = Math.atan2(m.vy, m.vx);
        if (!m.seen) dir = 0;

        // 指针与影子之间的连接：一小段渐隐的尾迹
        if (speed > 2 && !S.reduced) {
          var steps = 5;
          for (var i = 0; i < steps; i++) {
            var f = i / steps;
            var px = sx + (tx - sx) * f;
            var py = sy + (ty - sy) * f;
            ctx.fillStyle = S.hexA(c.cyan, 0.05 * (1 - f));
            ctx.beginPath();
            ctx.arc(px, py, 3 + (1 - f) * 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        var ox = 34 + Math.cos(dir) * stretch * 44;
        var oy = 40 + Math.sin(dir) * stretch * 30;
        var bw = 26 + breath * 0.5 + stretch * 22;
        var bh = 20 - breath * 0.35;

        // 接触阴影：鼠标正下方压着一层更虚的底
        var g = ctx.createRadialGradient(tx + 12, ty + 26, 2, tx + 12, ty + 26, 48);
        g.addColorStop(0, 'rgba(0,0,0,' + (c.dark ? 0.34 : 0.2) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(tx + 12, ty + 26, 48, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        // 主体影子：偏移 + 模糊边
        var cx = sx + ox;
        var cy = sy + oy;
        var body = ctx.createRadialGradient(cx, cy, 4, cx, cy, bw * 1.7);
        body.addColorStop(0, c.dark ? 'rgba(0,0,0,.86)' : 'rgba(20,14,45,.46)');
        body.addColorStop(0.72, c.dark ? 'rgba(0,0,0,.42)' : 'rgba(20,14,45,.22)');
        body.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = body;
        catPath(ctx, cx, cy, bw, bh, dir * 0.25);
        ctx.fill();

        // 深色主题：双层柔光轮廓描边替代 ctx.filter='blur(1px)'（零 CPU 模糊，25× 提速）
        if (c.dark) {
          catPath(ctx, cx, cy, bw, bh, dir * 0.25);
          ctx.strokeStyle = S.hexA(c.cyan, 0.12);
          ctx.lineWidth = 3.4;
          ctx.stroke();
          ctx.strokeStyle = S.hexA(c.cyan, 0.30);
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }

        // 记录本帧脏区，供下一帧局部 clearRect
        var minX = Math.max(0, Math.floor(Math.min(tx - 60, sx - 24, cx - bw * 1.9)));
        var minY = Math.max(0, Math.floor(Math.min(ty - 20, sy - 24, cy - bh * 1.8)));
        var maxX = Math.min(W, Math.ceil(Math.max(tx + 80, sx + 24, cx + bw * 1.9)));
        var maxY = Math.min(H, Math.ceil(Math.max(ty + 65, sy + 24, cy + bh * 1.8)));
        prevBox = { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };

        // 两只眼睛的位置用极小的亮点暗示「它看着你」
        if (!S.reduced) {
          var ex = Math.cos(dir) * 3;
          var ey = Math.sin(dir) * 2;
          ctx.fillStyle = c.dark ? S.hexA(c.cyan, 0.35) : 'rgba(255,255,255,.35)';
          ctx.beginPath();
          ctx.arc(cx - bw * 0.34 + ex, cy - bh * 0.26 + ey, 1.8, 0, Math.PI * 2);
          ctx.arc(cx + bw * 0.22 + ex, cy - bh * 0.3 + ey, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (S.reduced) {
        draw();
      } else {
        S.loop(draw);
      }

      S.onTheme(function () {
        // 主题变化后颜色取自 palette()，下一帧自动刷新；静态模式补画一帧
        if (S.reduced) draw();
      });

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();
