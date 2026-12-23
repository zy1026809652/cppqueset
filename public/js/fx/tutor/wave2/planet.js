/**
 * planet —— 小行星零号
 *
 * 零号把自己压缩成一颗带光环的小行星：表面有几块会随自转移动的环形山，
 * 一圈倾斜的光环从星球背后绕到前面，一颗小卫星沿着椭圆轨道慢慢转，
 * 后面拖着几颗渐暗的轨迹点。偶尔有流星从画面角落划过去。
 *
 * 点一下星球会加速自转，光环亮一下——像被拨了一下的陀螺。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  window.FX.register('tutor', 'planet', {
    name: '小行星',
    note: '一颗带光环和卫星的小行星，点它会加速自转',
    free: true,
    icon: '🪐'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-planet' });
      active = S;

      var W = 150;
      var H = 150;
      /* 之前 226×226 挂在 right:6 / bottom:168，正好盖住零号面板正文。
         缩到 150 并压到面板下沿以下，只在边角露出一颗小行星。 */
      var box = S.anchor(W, H, 8, 96);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.interactive(cv.canvas);
      S.closeButton('关掉小行星');

      var ctx = cv.ctx;
      var cx = W / 2;
      var cy = H / 2 + 2;
      var R = 44;
      var t0 = performance.now();

      var spin = 0.22;
      var spinBoost = 0;
      var ringFlash = 0;
      var moonA = 0.6;
      var stars = [];
      var meteor = null;
      var nextMeteor = 3.5;

      var i;
      for (i = 0; i < 42; i += 1) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: Math.random() < 0.82 ? 0.7 : 1.4,
          ph: Math.random() * TAU
        });
      }

      cv.canvas.addEventListener('pointerdown', function () {
        spinBoost = 7.5;
        ringFlash = 1;
        if (S.reduced) draw(performance.now(), 0);
      });

      function planetPath(rr, wobble) {
        ctx.beginPath();
        for (var a = 0; a <= TAU + 0.001; a += 0.09) {
          var r = rr * (1 + wobble * Math.sin(5 * a + 0.7) + wobble * 0.55 * Math.sin(3 * a - 1.1));
          var x = Math.cos(a) * r;
          var y = Math.sin(a) * r * 0.96;
          if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }

      function drawPlanet(c) {
        ctx.save();
        ctx.translate(cx, cy);

        /* 大气光晕 */
        var halo = ctx.createRadialGradient(0, 0, R * 0.86, 0, 0, R * 1.6);
        halo.addColorStop(0, S.hexA(c.cyan, 0.2));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.6, 0, TAU);
        ctx.fill();

        /* 球体 */
        var g = ctx.createRadialGradient(-R * 0.36, -R * 0.4, R * 0.12, 0, 0, R * 1.12);
        g.addColorStop(0, S.hexA(c.cyan, 0.9));
        g.addColorStop(0.34, S.hexA(c.cyan, 0.42));
        g.addColorStop(0.72, S.hexA(c.magenta, 0.28));
        g.addColorStop(1, S.hexA(c.panel, 0.96));
        ctx.fillStyle = g;
        planetPath(R, 0.045);
        ctx.fill();
        ctx.strokeStyle = S.hexA(c.cyan, 0.85);
        ctx.lineWidth = 1.6;
        ctx.stroke();

        /* 随自转移动的环形山（裁在球体里） */
        ctx.save();
        planetPath(R, 0.045);
        ctx.clip();
        for (var k = 0; k < 6; k += 1) {
          var a = spin + k * 1.15;
          var d = 0.34 + (k % 3) * 0.2;
          var px = Math.cos(a) * R * d;
          var py = Math.sin(a * 1.13) * R * d * 0.8;
          var pr = 3 + (k % 4) * 2.4;
          ctx.fillStyle = S.hexA(c.panel, 0.55);
          ctx.beginPath();
          ctx.ellipse(px, py, pr, pr * 0.78, a, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = S.hexA(c.cyan, 0.35);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
        /* 一条亮色的地貌带 */
        ctx.strokeStyle = S.hexA(c.ink, 0.16);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, R * 0.18, R * 0.9, R * 0.24, -0.2, 0, TAU);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }

      function drawRing(c, front) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.42);
        var col = ringFlash > 0.05 ? c.amber : c.cyan;
        ctx.strokeStyle = S.hexA(col, front ? 0.72 : 0.3);
        ctx.lineWidth = front ? 5 : 3;
        ctx.beginPath();
        if (front) ctx.ellipse(0, 0, 78, 24, 0, 0, Math.PI);
        else ctx.ellipse(0, 0, 78, 24, 0, Math.PI, TAU);
        ctx.stroke();
        ctx.strokeStyle = S.hexA(col, front ? 0.3 : 0.14);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 88, 29, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.stroke();
        ctx.restore();
      }

      function drawMoon(c) {
        var a = moonA;
        var mx = cx + Math.cos(a) * 88;
        var my = cy + Math.sin(a) * 30 - 6;
        var behind = Math.sin(a) < 0;

        for (var k = 5; k >= 1; k -= 1) {
          var aa = a - k * 0.1;
          var tx = cx + Math.cos(aa) * 88;
          var ty = cy + Math.sin(aa) * 30 - 6;
          ctx.globalAlpha = 0.24 * (1 - k / 6);
          ctx.fillStyle = c.amber;
          ctx.beginPath();
          ctx.arc(tx, ty, 2.4 - k * 0.22, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.fillStyle = behind ? S.hexA(c.amber, 0.42) : c.amber;
        ctx.beginPath();
        ctx.arc(mx, my, 5.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = S.hexA(c.panel, 0.5);
        ctx.beginPath();
        ctx.arc(mx - 1.6, my + 1, 1.6, 0, TAU);
        ctx.fill();
        if (!behind) {
          ctx.strokeStyle = S.hexA(c.amber, 0.5);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(mx, my, 9 + Math.sin(moonA * 2) * 1.2, 0, TAU);
          ctx.stroke();
        }
      }

      function draw(now, dt) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        /* 星尘背景 */
        for (var s = 0; s < stars.length; s += 1) {
          var st = stars[s];
          ctx.globalAlpha = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.ph));
          ctx.fillStyle = c.ink;
          ctx.fillRect(st.x, st.y, st.r, st.r);
        }
        ctx.globalAlpha = 1;

        /* 流星 */
        if (meteor) {
          ctx.strokeStyle = S.hexA(c.ink, meteor.life * 0.9);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(meteor.x, meteor.y);
          ctx.lineTo(meteor.x - meteor.vx * 0.07, meteor.y - meteor.vy * 0.07);
          ctx.stroke();
        }

        drawRing(c, false);
        drawPlanet(c);
        drawRing(c, true);
        drawMoon(c);

        /* 环闪光的外扩波 */
        if (ringFlash > 0.02) {
          ctx.strokeStyle = S.hexA(c.amber, ringFlash * 0.6);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, R + (1 - ringFlash) * 46, 0, TAU);
          ctx.stroke();
        }

        ctx.font = '600 9px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.65);
        ctx.textAlign = 'center';
        ctx.fillText('ZERO-2049', W / 2, H - 7);
        ctx.textAlign = 'left';
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);
        spin += (0.22 + spinBoost) * s;
        spinBoost *= 0.94;
        ringFlash *= 0.93;
        moonA += (0.5 + spinBoost * 0.06) * s;

        nextMeteor -= s;
        if (nextMeteor <= 0 && !meteor) {
          nextMeteor = 6 + Math.random() * 8;
          meteor = {
            x: 30 + Math.random() * (W - 60),
            y: 10 + Math.random() * 40,
            vx: 120 + Math.random() * 80,
            vy: 70 + Math.random() * 40,
            life: 1
          };
        }
        if (meteor) {
          meteor.x += meteor.vx * s;
          meteor.y += meteor.vy * s;
          meteor.life -= s * 1.1;
          if (meteor.life <= 0 || meteor.x > W + 40) meteor = null;
        }

        draw(t, dt);
      }

      if (S.reduced) {
        moonA = 0.9;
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
