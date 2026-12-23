/**
 * slime —— 史莱姆零号
 *
 * 一坨半透明的荧光史莱姆，平时像呼吸一样起伏。戳它一下：
 *   · 被戳的地方先凹进去，再带着阻尼弹回来（真的会抖两下）
 *   · 如果戳得够狠，它会「啪」地分裂成四只小史莱姆，绕一圈再被吸回本体
 *   · 小史莱姆全部合并时，本体会胀一下，挤出一点黏液飞沫
 *
 * 眼睛会跟着鼠标转。右下角 220×190 的小舞台，只有这块接收点击。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  window.FX.register('tutor', 'slime', {
    name: '史莱姆',
    note: '戳一下会凹陷、回弹、分裂又合并的液态史莱姆',
    free: true,
    icon: '🟢'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-slime' });
      active = S;

      var W = 224;
      var H = 190;
      var box = S.anchor(W, H, 10, 176);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.interactive(cv.canvas);
      S.closeButton('关掉史莱姆');

      var ctx = cv.ctx;
      var cx = W / 2;
      var cy = H / 2 + 14;
      var R = 44;
      var t0 = performance.now();

      var dent = 0;       /* 当前凹陷幅度 */
      var dentVel = 0;
      var dentAng = 0;
      var squash = 1;
      var squashVel = 0;
      var scale = 1;
      var scaleTarget = 1;
      var blink = 0;
      var look = { x: 0, y: 0 };
      var drops = [];
      var minis = [];
      var mergeAt = 0;
      var bounce = 0;
      var splats = [];

      function radiusAt(a, t) {
        return R * (1
          + 0.045 * Math.sin(3 * a + t * 1.5)
          + 0.028 * Math.sin(5 * a - t * 1.1)
          + 0.016 * Math.sin(8 * a + t * 0.7));
      }

      function dentAt(a) {
        if (Math.abs(dent) < 0.01) return 0;
        var d = Math.atan2(Math.sin(a - dentAng), Math.cos(a - dentAng));
        return dent * Math.exp(-(d * d) / 0.42);
      }

      function pathBlob(ox, oy, rad, t, wob, dAmp, dAng) {
        ctx.beginPath();
        for (var a = 0; a <= TAU + 0.001; a += 0.1) {
          var r = rad * (1 + 0.045 * Math.sin(3 * a + t * 1.5) + 0.028 * Math.sin(5 * a - t * 1.1));
          r += wob * Math.sin(7 * a - t * 2.2) * 0.5;
          if (dAmp) {
            var d = Math.atan2(Math.sin(a - dAng), Math.cos(a - dAng));
            r += dAmp * Math.exp(-(d * d) / 0.42);
          }
          var x = ox + Math.cos(a) * r;
          var y = oy + Math.sin(a) * r * squash;
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }

      function paintBody(ox, oy, rad, alpha, t) {
        var c = S.palette();
        var g = ctx.createRadialGradient(ox - rad * 0.32, oy - rad * 0.44, rad * 0.1, ox, oy, rad * 1.3);
        g.addColorStop(0, 'rgba(255,255,255,.92)');
        g.addColorStop(0.26, S.hexA(c.ok, 0.55));
        g.addColorStop(0.6, S.hexA(c.ok, 0.26));
        g.addColorStop(0.88, S.hexA(c.cyan, 0.2));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      function poke(px, py) {
        var dx = px - cx;
        var dy = py - cy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        dentAng = Math.atan2(dy, dx);
        dent = -Math.min(13, 6 + dist * 0.16);
        dentVel = -160;
        squashVel += 2.4;
        bounce = Math.min(1, bounce + 0.5);

        if (scale > 0.8 && minis.length === 0 && Math.random() < 0.75) split(px, py);

        for (var i = 0; i < 7; i += 1) {
          var a = Math.random() * TAU;
          drops.push({
            x: px, y: py,
            vx: Math.cos(a) * (30 + Math.random() * 80),
            vy: Math.sin(a) * (30 + Math.random() * 80) - 40,
            r: 1.4 + Math.random() * 2.4,
            life: 0.5 + Math.random() * 0.4,
            max: 0.9
          });
        }
      }

      function split(px, py) {
        scaleTarget = 0.62;
        var base = Math.atan2(py - cy, px - cx);
        for (var i = 0; i < 4; i += 1) {
          var a = base + (i - 1.5) * 0.9;
          minis.push({
            x: cx + Math.cos(a) * 10,
            y: cy + Math.sin(a) * 10,
            vx: Math.cos(a) * (70 + Math.random() * 50),
            vy: Math.sin(a) * (70 + Math.random() * 50) - 40,
            r: 9 + Math.random() * 3,
            ph: Math.random() * TAU
          });
        }
        mergeAt = performance.now() + 1000;
      }

      function merge() {
        for (var i = 0; i < minis.length; i += 1) {
          for (var k = 0; k < 5; k += 1) {
            var a = Math.random() * TAU;
            drops.push({
              x: minis[i].x, y: minis[i].y,
              vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
              r: 1.2 + Math.random() * 1.8,
              life: 0.35, max: 0.35
            });
          }
        }
        minis.length = 0;
        scaleTarget = 1;
        squashVel += 3.4;
      }

      cv.canvas.addEventListener('pointerdown', function (ev) {
        var r = cv.canvas.getBoundingClientRect();
        poke(ev.clientX - r.left, ev.clientY - r.top);
        if (S.reduced) draw(performance.now(), 0);
      });

      function drawEyes(t) {
        var c = S.palette();
        var ex = 15;
        var ey = -8;
        var blinkK = blink > 2.9 ? 0.2 : 1;
        for (var s = -1; s <= 1; s += 2) {
          var x = cx + s * ex + look.x * 3;
          var y = cy + ey + look.y * 3;
          ctx.fillStyle = c.dark ? '#07100c' : '#10312a';
          ctx.beginPath();
          ctx.ellipse(x, y, 4.2, 5.6 * blinkK, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.9)';
          ctx.beginPath();
          ctx.arc(x - 1.4, y - 2, 1.35, 0, TAU);
          ctx.fill();
        }
        /* 小嘴 */
        ctx.strokeStyle = S.hexA(c.panel, 0.8);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy + 8, 5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }

      function draw(now, dt) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        var g = ctx.createRadialGradient(cx, cy + 30, 4, cx, cy + 30, 90);
        g.addColorStop(0, S.hexA(c.ok, 0.16));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        /* 影子 */
        ctx.fillStyle = 'rgba(0,0,0,.28)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + R * squash + 10, R * 0.82 * scale, 6, 0, 0, TAU);
        ctx.fill();

        /* 本体 */
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
        pathBlob(cx, cy, R, t, bounce * 2, dent, dentAng);
        paintBody(cx, cy, R, 1, t);
        ctx.restore();

        /* 分裂体 */
        for (var i = 0; i < minis.length; i += 1) {
          var m = minis[i];
          var mr = m.r * (1 + 0.12 * Math.sin(t * 5 + m.ph));
          pathBlob(m.x, m.y, mr, t + m.ph, 1.6, 0, 0);
          paintBody(m.x, m.y, mr, 0.85, t + m.ph);
        }

        /* 黏液飞沫 */
        for (var d = drops.length - 1; d >= 0; d -= 1) {
          var dp = drops[d];
          ctx.globalAlpha = Math.max(0, dp.life / dp.max) * 0.8;
          ctx.fillStyle = S.hexA(c.ok, 0.85);
          ctx.beginPath();
          ctx.arc(dp.x, dp.y, dp.r, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        drawEyes(t);

        /* 状态字 */
        ctx.font = '600 10px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.7);
        ctx.textAlign = 'center';
        ctx.fillText('GEL · ' + Math.round(scale * 100) + '%', W / 2, H - 8);
        ctx.textAlign = 'left';
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);
        var now = t;

        /* 凹陷：一个欠阻尼弹簧，会从负值荡回 0 */
        dentVel += (-dent * 130 - dentVel * 8.5) * s;
        dent += dentVel * s;
        if (Math.abs(dent) < 0.02 && Math.abs(dentVel) < 0.02) { dent = 0; dentVel = 0; }

        squashVel += (-(squash - 1) * 90 - squashVel * 7) * s;
        squash += squashVel * s;
        squash = Math.max(0.82, Math.min(1.16, squash));

        scale += (scaleTarget - scale) * Math.min(1, s * 8);
        bounce *= 0.9;

        blink += s;
        if (blink > 3.4) blink = 0;

        /* 眼睛看向鼠标 */
        var mo = window.FXU.mouse();
        if (mo.seen) {
          var rect = cv.canvas.getBoundingClientRect();
          var mx = mo.x - rect.left - cx;
          var my = mo.y - rect.top - cy;
          var len = Math.sqrt(mx * mx + my * my) || 1;
          look.x += (Math.max(-1, Math.min(1, mx / len)) - look.x) * Math.min(1, s * 8);
          look.y += (Math.max(-1, Math.min(1, my / len)) - look.y) * Math.min(1, s * 8);
        }

        /* 小史莱姆：先四散，再被本体吸回 */
        for (var i = minis.length - 1; i >= 0; i -= 1) {
          var m = minis[i];
          if (now < mergeAt) {
            m.x += m.vx * s;
            m.y += m.vy * s;
            m.vx *= 0.97;
            m.vy *= 0.97;
            m.vy += 110 * s;
            if (m.y > cy + 60) { m.y = cy + 60; m.vy *= -0.45; }
            m.x = Math.max(20, Math.min(W - 20, m.x));
          } else {
            var dx = cx - m.x;
            var dy = cy - m.y;
            var dist = Math.sqrt(dx * dx + dy * dy) || 1;
            m.x += (dx / dist) * 220 * s;
            m.y += (dy / dist) * 220 * s;
            if (dist < 12) {
              minis.splice(i, 1);
              squashVel += 1.2;
            }
          }
        }

        if (minis.length === 0 && scaleTarget < 0.9) {
          scaleTarget = 1;
          squashVel += 2.2;
        }

        /* 飞沫 */
        for (var d = drops.length - 1; d >= 0; d -= 1) {
          var dp = drops[d];
          dp.vy += 340 * s;
          dp.x += dp.vx * s;
          dp.y += dp.vy * s;
          dp.life -= s;
          if (dp.life <= 0) drops.splice(d, 1);
        }
        for (var sp = splats.length - 1; sp >= 0; sp -= 1) {
          splats[sp].life -= s;
          if (splats[sp].life <= 0) splats.splice(sp, 1);
        }

        draw(now, dt);
      }

      if (S.reduced) {
        minis = [];
        scale = 1;
        draw(performance.now(), 0);
      } else {
        S.loop(step);
      }

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();
