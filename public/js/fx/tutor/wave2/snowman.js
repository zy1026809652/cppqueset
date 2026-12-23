/**
 * snowman —— 雪人零号
 *
 * 大夏天，右下角这个雪人正在慢慢化掉：三个雪球一起缩小，脚下的水洼一圈圈变大，
 * 身上往下滴水，头顶的太阳还在转着圈放热浪。
 * 鼠标点它就能补雪——融化度立刻退回去一截，还会炸开一团雪雾；
 * 点旁边的空白处，也会下一小撮雪。
 * 化光了会塌成一摊水，过两秒自己重新堆起来。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  window.FX.register('tutor', 'snowman', {
    name: '雪人',
    note: '夏天也会慢慢融化，戳它可以补雪',
    free: true,
    icon: '⛄'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-snowman' });
      active = S;

      var W = 224;
      var H = 214;
      var box = S.anchor(W, H, 8, 166);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.interactive(cv.canvas);
      S.closeButton('关掉雪人');

      var ctx = cv.ctx;
      var ground = H - 28;
      var sx = 104;
      var t0 = performance.now();

      var melt = 0.08;
      var meltRate = 0.0055;
      var collapsed = 0;
      var drops = [];
      var flakes = [];
      var puffs = [];
      var blink = 0;
      var wobble = 0;

      function radii() {
        var k = Math.min(1, melt);
        return {
          r1: 33 * (1 - 0.5 * k),
          r2: 25 * (1 - 0.52 * k),
          r3: 18 * (1 - 0.56 * k)
        };
      }

      function centers() {
        var r = radii();
        var y1 = ground - r.r1 * 0.9;
        var y2 = y1 - (r.r1 + r.r2) * 0.6;
        var y3 = y2 - (r.r2 + r.r3) * 0.6;
        return { y1: y1, y2: y2, y3: y3, r: r };
      }

      function snowPuff(x, y, n, power) {
        for (var i = 0; i < n; i += 1) {
          var a = Math.random() * TAU;
          puffs.push({
            x: x, y: y,
            vx: Math.cos(a) * (20 + Math.random() * power),
            vy: Math.sin(a) * (20 + Math.random() * power) - 20,
            r: 1 + Math.random() * 2.6,
            life: 0.5 + Math.random() * 0.5,
            max: 1
          });
        }
      }

      function snowAt(x, y, n) {
        for (var i = 0; i < n; i += 1) {
          flakes.push({
            x: x + (Math.random() - 0.5) * 40,
            y: y - 10,
            vx: (Math.random() - 0.5) * 34,
            vy: 18 + Math.random() * 26,
            r: 1.2 + Math.random() * 1.8,
            life: 2.4,
            max: 2.4,
            ph: Math.random() * TAU
          });
        }
      }

      function hitSnow(px, py) {
        var cc = centers();
        var d1 = Math.hypot(px - sx, py - cc.y1);
        var d2 = Math.hypot(px - sx, py - cc.y2);
        var d3 = Math.hypot(px - sx, py - cc.y3);
        return d1 < cc.r.r1 + 8 || d2 < cc.r.r2 + 8 || d3 < cc.r.r3 + 10;
      }

      cv.canvas.addEventListener('pointerdown', function (ev) {
        var r = cv.canvas.getBoundingClientRect();
        var x = ev.clientX - r.left;
        var y = ev.clientY - r.top;

        if (collapsed > 0 || hitSnow(x, y)) {
          melt = Math.max(0.02, melt - 0.24);
          wobble = 1;
          snowPuff(x, y, 16, 80);
          collapsed = 0;
        } else {
          snowAt(x, y, 10);
        }
        if (S.reduced) { melt = Math.max(0.06, melt); draw(performance.now()); }
      });

      function drawSun(c, t) {
        var x = 196;
        var y = 26;
        var gl = ctx.createRadialGradient(x, y, 2, x, y, 40);
        gl.addColorStop(0, S.hexA(c.amber, 0.5));
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.arc(x, y, 40, 0, TAU);
        ctx.fill();

        ctx.fillStyle = c.amber;
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, TAU);
        ctx.fill();

        ctx.strokeStyle = S.hexA(c.amber, 0.75);
        ctx.lineWidth = 1.6;
        for (var i = 0; i < 8; i += 1) {
          var a = (i / 8) * TAU + t * 0.4;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15);
          ctx.lineTo(x + Math.cos(a) * (19 + Math.sin(t * 3 + i) * 2), y + Math.sin(a) * (19 + Math.sin(t * 3 + i) * 2));
          ctx.stroke();
        }

        /* 热浪 */
        ctx.strokeStyle = S.hexA(c.amber, 0.3);
        ctx.lineWidth = 1;
        for (var k = 0; k < 2; k += 1) {
          ctx.beginPath();
          for (var yy = 0; yy < 22; yy += 2) {
            var xx = x - 22 - k * 9 + Math.sin(yy * 0.55 + t * 2.4 + k) * 3;
            if (yy === 0) ctx.moveTo(xx, y + 18 + yy); else ctx.lineTo(xx, y + 18 + yy);
          }
          ctx.stroke();
        }
      }

      function drawSnowman(c, t) {
        var cc = centers();
        var r1 = cc.r.r1;
        var r2 = cc.r.r2;
        var r3 = cc.r.r3;
        var lean = Math.sin(t * 0.9) * 0.6 + wobble * Math.sin(t * 14) * 2.4;

        /* 水洼 */
        var pw = 18 + melt * 56;
        ctx.fillStyle = S.hexA(c.cyan, 0.16 + melt * 0.14);
        ctx.beginPath();
        ctx.ellipse(sx, ground + 6, pw, 4 + melt * 6, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = S.hexA(c.cyan, 0.28);
        ctx.lineWidth = 1;
        ctx.stroke();

        if (collapsed > 0.5) {
          ctx.fillStyle = S.hexA(c.ink, 0.22);
          ctx.beginPath();
          ctx.ellipse(sx, ground + 2, 34, 7, 0, 0, TAU);
          ctx.fill();
          return;
        }

        var snowGrad = function (cx, cy, rr) {
          var g = ctx.createRadialGradient(cx - rr * 0.34, cy - rr * 0.4, rr * 0.14, cx, cy, rr * 1.15);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.55, S.hexA(c.ink, 0.94));
          g.addColorStop(1, S.hexA(c.cyan, 0.35));
          return g;
        };

        ctx.save();
        ctx.translate(lean, 0);

        /* 底球 */
        ctx.fillStyle = snowGrad(sx, cc.y1, r1);
        ctx.beginPath();
        ctx.arc(sx, cc.y1, r1, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = S.hexA(c.cyan, 0.4);
        ctx.lineWidth = 1.2;
        ctx.stroke();

        /* 树枝手臂 */
        ctx.strokeStyle = S.hexA('#8b5a2b', 0.95);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - r2 * 0.82, cc.y2 + 2);
        ctx.lineTo(sx - r2 - 20, cc.y2 - 14);
        ctx.moveTo(sx - r2 - 12, cc.y2 - 7);
        ctx.lineTo(sx - r2 - 17, cc.y2 - 18);
        ctx.moveTo(sx + r2 * 0.82, cc.y2 + 2);
        ctx.lineTo(sx + r2 + 20, cc.y2 - 12);
        ctx.moveTo(sx + r2 + 13, cc.y2 - 5);
        ctx.lineTo(sx + r2 + 18, cc.y2 - 17);
        ctx.stroke();

        /* 中球 */
        ctx.fillStyle = snowGrad(sx, cc.y2, r2);
        ctx.strokeStyle = S.hexA(c.cyan, 0.4);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, cc.y2, r2, 0, TAU);
        ctx.fill();
        ctx.stroke();

        /* 扣子 */
        ctx.fillStyle = S.hexA(c.panel, 0.75);
        for (var b = 0; b < 3; b += 1) {
          ctx.beginPath();
          ctx.arc(sx, cc.y2 - r2 * 0.36 + b * r2 * 0.36, 1.9, 0, TAU);
          ctx.fill();
        }

        /* 头 */
        ctx.fillStyle = snowGrad(sx, cc.y3, r3);
        ctx.beginPath();
        ctx.arc(sx, cc.y3, r3, 0, TAU);
        ctx.fill();
        ctx.stroke();

        /* 围巾：压在头的下沿，露出一截垂下来的尾巴 */
        var neckY = cc.y3 + r3 - 1.5;
        ctx.fillStyle = S.hexA(c.magenta, 0.9);
        ctx.fillRect(sx - r3 * 0.96, neckY, r3 * 1.92, 6);
        ctx.fillStyle = S.hexA(c.magenta, 0.72);
        ctx.fillRect(sx + r3 * 0.5, neckY + 4, 6, 15 + Math.sin(t * 2) * 2.5);
        ctx.fillStyle = S.hexA(c.ink, 0.35);
        ctx.fillRect(sx - r3 * 0.96, neckY + 5.4, r3 * 1.92, 1);

        /* 水桶帽 */
        ctx.save();
        ctx.translate(sx + 1, cc.y3 - r3 * 0.78);
        ctx.rotate(-0.12);
        ctx.fillStyle = S.hexA(c.panel2, 0.96);
        ctx.strokeStyle = S.hexA(c.line, 1);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-9, 2);
        ctx.lineTo(-7, -13);
        ctx.lineTo(7, -13);
        ctx.lineTo(9, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-11, 1, 22, 3);
        ctx.restore();

        /* 眼睛 + 胡萝卜鼻 + 嘴 */
        var open = blink > 3 ? 0.2 : 1;
        ctx.fillStyle = S.hexA(c.panel, 0.9);
        ctx.beginPath(); ctx.ellipse(sx - r3 * 0.34, cc.y3 - r3 * 0.16, 1.9, 2.6 * open, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx + r3 * 0.34, cc.y3 - r3 * 0.16, 1.9, 2.6 * open, 0, 0, TAU); ctx.fill();

        ctx.fillStyle = '#ff8a2e';
        ctx.beginPath();
        ctx.moveTo(sx + 1, cc.y3 + r3 * 0.06);
        ctx.lineTo(sx + 1 + 13, cc.y3 + r3 * 0.16);
        ctx.lineTo(sx + 1, cc.y3 + r3 * 0.32);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = S.hexA(c.panel, 0.7);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (var m2 = 0; m2 < 4; m2 += 1) {
          var ang = Math.PI * 0.22 + m2 * Math.PI * 0.19;
          var dotX = sx + Math.cos(ang) * r3 * 0.6;
          var dotY = cc.y3 + r3 * 0.5 + Math.sin(ang) * 2;
          if (m2 === 0) ctx.moveTo(dotX, dotY); else ctx.lineTo(dotX, dotY);
        }
        ctx.stroke();

        ctx.restore();
      }

      function draw(now) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        drawSun(c, t);

        /* 地面 */
        ctx.strokeStyle = S.hexA(c.ink3, 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(6, ground + 12.5);
        ctx.lineTo(W - 6, ground + 12.5);
        ctx.stroke();

        drawSnowman(c, t);

        /* 滴水 */
        for (var d = 0; d < drops.length; d += 1) {
          var dp = drops[d];
          ctx.globalAlpha = Math.max(0, Math.min(1, dp.life * 2));
          ctx.fillStyle = S.hexA(c.cyan, 0.7);
          ctx.beginPath();
          ctx.ellipse(dp.x, dp.y, 1.3, 2.6, 0, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        /* 雪雾 */
        for (var p = 0; p < puffs.length; p += 1) {
          var pf = puffs[p];
          ctx.globalAlpha = Math.max(0, pf.life / pf.max) * 0.85;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(pf.x, pf.y, pf.r, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        /* 雪花 */
        for (var f = 0; f < flakes.length; f += 1) {
          var fl = flakes[f];
          ctx.globalAlpha = Math.max(0, Math.min(1, fl.life)) * 0.85;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.r, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.font = '600 9px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.72);
        ctx.fillText('MELT ' + Math.round(Math.min(1, melt) * 100) + '%', 12, 16);
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);
        var now = t;

        if (collapsed > 0) {
          collapsed -= s;
          if (collapsed <= 0) {
            melt = 0.12;
            snowPuff(sx, ground - 10, 22, 60);
          }
        } else {
          melt += meltRate * s * (1 + Math.sin(t / 4200) * 0.3);
          if (melt >= 1) {
            melt = 1;
            collapsed = 2.2;
            snowPuff(sx, ground - 8, 20, 50);
          }
        }

        /* 滴水 */
        if (melt > 0.12 && Math.random() < s * (2 + melt * 8)) {
          var cc = centers();
          drops.push({
            x: sx + (Math.random() - 0.5) * cc.r.r1 * 1.3,
            y: cc.y1 + cc.r.r1 * 0.7,
            life: 0.5 + Math.random() * 0.3
          });
        }
        for (var d = drops.length - 1; d >= 0; d -= 1) {
          drops[d].y += 60 * s;
          drops[d].life -= s;
          if (drops[d].life <= 0 || drops[d].y > ground + 10) drops.splice(d, 1);
        }

        for (var p = puffs.length - 1; p >= 0; p -= 1) {
          var pf = puffs[p];
          pf.x += pf.vx * s;
          pf.y += pf.vy * s;
          pf.vy += 70 * s;
          pf.vx *= 0.97;
          pf.life -= s;
          if (pf.life <= 0) puffs.splice(p, 1);
        }

        for (var f = flakes.length - 1; f >= 0; f -= 1) {
          var fl = flakes[f];
          fl.x += (fl.vx + Math.sin(t / 500 + fl.ph) * 12) * s;
          fl.y += fl.vy * s;
          fl.life -= s;
          if (fl.life <= 0) flakes.splice(f, 1);
        }

        blink += s;
        if (blink > 3.8) blink = 0;
        wobble *= 0.9;

        draw(now);
      }

      if (S.reduced) {
        melt = 0.34;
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
