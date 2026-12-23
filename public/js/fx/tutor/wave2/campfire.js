/**
 * campfire —— 篝火零号
 *
 * 一小堆篝火在页面右下角烧着：三层火舌各自用不同的频率抖动，
 * 火堆里偶尔炸出几颗火星，暖光在地上铺一圈橙色的圆。
 * 零号抱着根树枝坐在旁边烤棉花糖，眼睛被火照得发亮，时不时眨一下。
 *
 * 点一下火堆会「啪」地爆一串火星；点零号它会往火里添一根柴。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  window.FX.register('tutor', 'campfire', {
    name: '篝火',
    note: '零号坐在火堆旁烤棉花糖，偶尔冒火星',
    free: true,
    icon: '🔥'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-campfire' });
      active = S;

      var W = 240;
      var H = 200;
      var box = S.anchor(W, H, 6, 170);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.interactive(cv.canvas);
      S.closeButton('关掉篝火');

      var ctx = cv.ctx;
      var fx = 100;
      var gy = H - 34;
      var t0 = performance.now();

      var embers = [];
      var logs = [
        { x: fx - 26, y: gy + 2, a: -0.34, w: 56 },
        { x: fx + 26, y: gy + 2, a: 0.34, w: 56 },
        { x: fx, y: gy - 4, a: 0.02, w: 52 }
      ];
      var blink = 0;
      var eat = 0;

      function burst(n, power) {
        for (var i = 0; i < n; i += 1) {
          embers.push({
            x: fx + (Math.random() - 0.5) * 26,
            y: gy - 8 - Math.random() * 16,
            vx: (Math.random() - 0.5) * power,
            vy: -40 - Math.random() * power,
            life: 0.7 + Math.random() * 0.9,
            max: 1.6,
            r: 0.9 + Math.random() * 1.6
          });
        }
      }

      function inFire(px, py) {
        return Math.abs(px - fx) < 42 && py > gy - 66 && py < gy + 12;
      }
      function inZero(px, py) {
        return Math.abs(px - 172) < 30 && py > gy - 52 && py < gy + 10;
      }

      cv.canvas.addEventListener('pointerdown', function (ev) {
        var r = cv.canvas.getBoundingClientRect();
        var x = ev.clientX - r.left;
        var y = ev.clientY - r.top;
        if (inFire(x, y)) burst(18, 90);
        else if (inZero(x, y)) { eat = 1; logs.push({ x: fx, y: gy - 8, a: (Math.random() - 0.5) * 0.8, w: 40, fresh: 1 }); burst(8, 50); }
        if (S.reduced) draw(performance.now());
      });

      function flame(x, y, w, h, sway, col, alpha) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x - w / 2, y);
        ctx.quadraticCurveTo(x - w * 0.66, y - h * 0.46, x - w * 0.1 + sway, y - h * 0.84);
        ctx.quadraticCurveTo(x + w * 0.06 + sway * 1.3, y - h * 1.03, x + sway * 1.6, y - h);
        ctx.quadraticCurveTo(x + w * 0.58, y - h * 0.52, x + w / 2, y);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      function drawZero(c, t) {
        var zx = 172;
        var zy = gy + 4;
        var sway = Math.sin(t * 1.6) * 1.6;

        /* 身体轮廓：一个坐着的圆角团子 */
        ctx.save();
        ctx.translate(zx + sway, zy);
        ctx.fillStyle = c.panel;
        ctx.strokeStyle = S.hexA(c.amber, 0.8);
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.quadraticCurveTo(-17, -26, -8, -32);
        ctx.quadraticCurveTo(0, -37, 8, -32);
        ctx.quadraticCurveTo(17, -26, 15, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        /* 天线 */
        ctx.strokeStyle = S.hexA(c.amber, 0.7);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, -32); ctx.lineTo(-9, -42);
        ctx.moveTo(6, -32); ctx.lineTo(9, -42);
        ctx.stroke();
        ctx.fillStyle = c.amber;
        ctx.beginPath(); ctx.arc(-9, -43, 2.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(9, -43, 2.2, 0, TAU); ctx.fill();

        /* 眼睛 + 眨 */
        var open = blink > 2.6 ? 0.16 : 1;
        ctx.fillStyle = c.amber;
        ctx.beginPath(); ctx.ellipse(-5.6, -20, 2.6, 3.4 * open, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(5.6, -20, 2.6, 3.4 * open, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath(); ctx.arc(-6.6, -21, 0.9, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(4.6, -21, 0.9, 0, TAU); ctx.fill();

        /* 小短腿 */
        ctx.strokeStyle = S.hexA(c.amber, 0.55);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-8, -2); ctx.lineTo(-11, 6);
        ctx.moveTo(8, -2); ctx.lineTo(11, 6);
        ctx.stroke();

        /* 树枝 + 棉花糖 */
        ctx.strokeStyle = c.ink3;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-11, -10);
        ctx.lineTo(-40, -34 + Math.sin(t * 2) * 1.2);
        ctx.stroke();
        ctx.fillStyle = '#f6efe0';
        ctx.beginPath();
        ctx.arc(-42, -36 + Math.sin(t * 2) * 1.2, 4.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = S.hexA('#c98a4b', 0.75 + Math.sin(t * 3) * 0.2);
        ctx.beginPath();
        ctx.arc(-43.4, -37.4 + Math.sin(t * 2) * 1.2, 1.8, 0, TAU);
        ctx.fill();

        if (eat > 0.02) {
          ctx.fillStyle = S.hexA(c.amber, eat * 0.8);
          ctx.beginPath();
          ctx.arc(-42, -38, 6 + (1 - eat) * 8, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      function draw(now) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        /* 地面暖光 */
        var glow = ctx.createRadialGradient(fx, gy - 12, 4, fx, gy, 118);
        glow.addColorStop(0, S.hexA(c.amber, 0.3));
        glow.addColorStop(0.45, S.hexA('#ff7a3c', 0.14));
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, H);

        /* 地面线 */
        ctx.strokeStyle = S.hexA(c.ink3, 0.35);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(6, gy + 10.5);
        ctx.lineTo(W - 6, gy + 10.5);
        ctx.stroke();

        /* 柴 */
        for (var l = 0; l < logs.length; l += 1) {
          var lg = logs[l];
          ctx.save();
          ctx.translate(lg.x, lg.y);
          ctx.rotate(lg.a);
          ctx.fillStyle = lg.fresh ? S.hexA(c.amber, 0.5) : S.hexA(c.panel2, 0.95);
          ctx.strokeStyle = S.hexA(c.amber, lg.fresh ? 0.9 : 0.4);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(-lg.w / 2, -4, lg.w, 8, 3) : ctx.rect(-lg.w / 2, -4, lg.w, 8);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        /* 炭火 */
        ctx.fillStyle = S.hexA('#ff5a2e', 0.5 + 0.24 * Math.sin(t * 5.2));
        ctx.beginPath();
        ctx.ellipse(fx, gy - 2, 24, 5.4, 0, 0, TAU);
        ctx.fill();

        /* 三层火 */
        flame(fx - 7, gy - 2, 30, 54 + Math.sin(t * 6.1) * 6, Math.sin(t * 4.3) * 3, S.hexA('#ff4d2e', 0.55), 0.9);
        flame(fx + 7, gy - 2, 24, 46 + Math.sin(t * 7.4 + 1) * 6, Math.sin(t * 5.2 + 2) * 3, S.hexA('#ff8a2e', 0.7), 0.9);
        flame(fx, gy - 4, 20, 40 + Math.sin(t * 9.1 + 2) * 5, Math.sin(t * 6.6) * 2.4, S.hexA(c.amber, 0.92), 0.95);
        flame(fx + 2, gy - 8, 8, 18 + Math.sin(t * 11.3) * 4, Math.sin(t * 8) * 2, 'rgba(255,250,220,.95)', 0.9);

        drawZero(c, t);

        /* 火星 */
        for (var e = 0; e < embers.length; e += 1) {
          var em = embers[e];
          var k = Math.max(0, em.life / em.max);
          ctx.globalAlpha = k;
          ctx.fillStyle = k > 0.55 ? c.amber : '#ff5a2e';
          ctx.fillRect(em.x - em.r / 2, em.y - em.r / 2, em.r, em.r);
        }
        ctx.globalAlpha = 1;

        ctx.font = '600 9px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.7);
        ctx.textAlign = 'left';
        ctx.fillText('CAMP 03:00 AM', 12, 16);
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);

        if (Math.random() < s * 3.2) burst(1, 30);
        if (Math.random() < s * 0.35) burst(5, 55);

        for (var e = embers.length - 1; e >= 0; e -= 1) {
          var em = embers[e];
          em.x += (em.vx + Math.sin((t + e * 30) / 400) * 12) * s;
          em.y += em.vy * s;
          em.vy += 6 * s;
          em.life -= s;
          if (em.life <= 0) embers.splice(e, 1);
        }

        blink += s;
        if (blink > 3.4) blink = 0;
        eat *= 0.94;

        draw(t);
      }

      if (S.reduced) {
        burst(4, 20);
        for (var q = 0; q < embers.length; q += 1) embers[q].y -= 6 + q * 4;
        draw(performance.now());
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
