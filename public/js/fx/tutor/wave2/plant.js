/**
 * plant —— 盆栽零号
 *
 * 一盆会跟着做题进度长的植物：数页面上「已通过的关卡」，
 * 每过一关就多抽一片叶子，叶子从茎上「啵」地弹出来，还会撒一圈绿光。
 *
 * 通关数 ≥ 6 时，顶端会开一朵小花；点一下花盆可以浇水，
 * 水珠落进土里，整株会舒服地抖一下。
 *
 * 进度每 2.5 秒重数一次，地图页翻页、关卡状态变化都能跟上。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  window.FX.register('tutor', 'plant', {
    name: '盆栽',
    note: '过一关长一片叶，会跟着进度慢慢长大',
    free: true,
    icon: '🌱'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-plant' });
      active = S;

      var W = 214;
      var H = 236;
      var box = S.anchor(W, H, 6, 164);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.interactive(cv.canvas);
      S.closeButton('关掉盆栽');

      var ctx = cv.ctx;
      var cx = W / 2;
      var potTop = H - 62;
      var baseY = potTop + 4;
      var topY = 34;
      var t0 = performance.now();

      var passed = 0;
      var leaves = 2;
      var grow = 2;
      var petals = 0;
      var petalGrow = 0;
      var sparkles = [];
      var drops = [];
      var wiggle = 0;
      var popAt = -1;
      var popT = 0;

      function countPassed() {
        var n = document.querySelectorAll('.map-node.is-passed, .map-node.is-done, .map-node.done').length;
        if (!n) n = document.querySelectorAll('.lv-item.is-passed, .level-card.is-passed').length;
        if (!n) {
          var m = /第\s*(\d+)\s*关/.exec(document.title || '');
          if (m) n = Math.max(0, Number(m[1]) - 1);
        }
        return Math.max(0, Math.min(10, n));
      }

      function refresh() {
        passed = countPassed();
        var target = 2 + passed;
        if (target > leaves) {
          popAt = leaves;
          popT = 0;
          burst(leaves);
        }
        leaves = target;
        petals = passed >= 6 ? 5 : 0;
      }

      function burst(idx) {
        var p = stemPoint((idx + 1.4) / (leaves + 2.2));
        for (var i = 0; i < 10; i += 1) {
          var a = Math.random() * TAU;
          sparkles.push({
            x: p.x, y: p.y,
            vx: Math.cos(a) * (24 + Math.random() * 44),
            vy: Math.sin(a) * (24 + Math.random() * 44) - 20,
            life: 0.6 + Math.random() * 0.4,
            max: 1,
            r: 1 + Math.random() * 1.8
          });
        }
      }

      function stemPoint(u) {
        var sway = Math.sin(performance.now() / 1400) * 3 + wiggle * Math.sin(performance.now() / 90) * 6;
        var x = cx + sway * u * u + Math.sin(u * 3.1) * 2;
        var y = baseY - (baseY - topY) * u;
        return { x: x, y: y };
      }

      function leafShape(x, y, len, side, tilt, alpha, c) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(side > 0 ? tilt : Math.PI - tilt);
        ctx.globalAlpha = alpha;

        var g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, S.hexA(c.ok, 0.95));
        g.addColorStop(0.6, S.hexA(c.ok, 0.6));
        g.addColorStop(1, S.hexA(c.cyan, 0.5));
        ctx.fillStyle = g;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.5, -len * 0.44, len, 0);
        ctx.quadraticCurveTo(len * 0.5, len * 0.44, 0, 0);
        ctx.fill();

        ctx.strokeStyle = S.hexA(c.panel, 0.5);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(1, 0);
        ctx.lineTo(len * 0.88, 0);
        ctx.stroke();
        for (var v = 1; v <= 3; v += 1) {
          var vx = (len * 0.22) * v;
          ctx.beginPath();
          ctx.moveTo(vx, 0);
          ctx.lineTo(vx + len * 0.12, (v % 2 ? -1 : 1) * len * 0.12);
          ctx.stroke();
        }
        ctx.restore();
      }

      function inPot(px, py) {
        return px > cx - 44 && px < cx + 44 && py > potTop - 14 && py < H - 6;
      }

      cv.canvas.addEventListener('pointerdown', function (ev) {
        var r = cv.canvas.getBoundingClientRect();
        var x = ev.clientX - r.left;
        var y = ev.clientY - r.top;
        if (!inPot(x, y)) return;

        for (var i = 0; i < 12; i += 1) {
          drops.push({
            x: x + (Math.random() - 0.5) * 30,
            y: y - 70 - Math.random() * 26,
            vy: 90 + Math.random() * 80,
            life: 1
          });
        }
        wiggle = 1;
        if (S.reduced) draw(performance.now());
      });

      function drawPot(c) {
        var topW = 82;
        var botW = 62;
        var y0 = potTop;
        var y1 = H - 10;

        /* 光晕 */
        var gl = ctx.createRadialGradient(cx, y0 - 60, 8, cx, y0 - 20, 110);
        gl.addColorStop(0, S.hexA(c.ok, 0.12));
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(0, 0, W, H);

        /* 盆身 */
        ctx.beginPath();
        ctx.moveTo(cx - topW / 2, y0);
        ctx.lineTo(cx + topW / 2, y0);
        ctx.lineTo(cx + botW / 2, y1);
        ctx.lineTo(cx - botW / 2, y1);
        ctx.closePath();
        var g = ctx.createLinearGradient(cx - topW / 2, 0, cx + topW / 2, 0);
        g.addColorStop(0, S.hexA(c.line, 1));
        g.addColorStop(0.5, S.hexA(c.panel2, 1));
        g.addColorStop(1, S.hexA(c.line, 1));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = S.hexA(c.amber, 0.45);
        ctx.lineWidth = 1.6;
        ctx.stroke();

        /* 盆沿 */
        ctx.fillStyle = S.hexA(c.panel, 1);
        ctx.strokeStyle = S.hexA(c.amber, 0.5);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(cx - topW / 2 - 5, y0 - 9, topW + 10, 11, 3)
          : ctx.rect(cx - topW / 2 - 5, y0 - 9, topW + 10, 11);
        ctx.fill();
        ctx.stroke();

        /* 土 */
        ctx.fillStyle = S.hexA('#2a1c14', 1);
        ctx.beginPath();
        ctx.ellipse(cx, y0, topW / 2 - 4, 5.5, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = S.hexA(c.ok, 0.18);
        ctx.beginPath();
        ctx.ellipse(cx, y0 - 1, topW / 2 - 9, 3.4, 0, 0, TAU);
        ctx.fill();
      }

      function draw(now) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        drawPot(c);

        /* 株高跟着叶数长：叶子越多，顶芽越高 */
        topY = 34 + Math.max(0, 8 - Math.min(10, grow)) * 11;

        /* 茎 */
        var n = Math.max(1, grow);
        ctx.strokeStyle = S.hexA(c.ok, 0.9);
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (var u = 0; u <= 1.001; u += 0.05) {
          var p = stemPoint(u);
          if (u === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';

        /* 叶子 */
        var total = Math.max(1, leaves);
        for (var i = 0; i < Math.floor(grow + 0.001); i += 1) {
          var uu = (i + 1.35) / (total + 2.4);
          var pt = stemPoint(Math.min(1, uu));
          var side = i % 2 === 0 ? 1 : -1;
          var len = 20 + Math.min(14, i * 2.2);
          var alpha = 1;
          if (popAt === i) {
            var k = Math.min(1, popT * 2.2);
            len *= 0.4 + 0.6 * k;
            alpha = k;
          }
          leafShape(pt.x, pt.y, len, side, -0.34 + Math.sin(t * 1.2 + i) * 0.06, alpha, c);
        }

        /* 顶芽 / 花 */
        var tip = stemPoint(1);
        if (petalGrow > 0.02) {
          for (var pth = 0; pth < 5; pth += 1) {
            var pa = (pth / 5) * TAU + t * 0.25;
            ctx.fillStyle = S.hexA(c.magenta, 0.75 * petalGrow);
            ctx.beginPath();
            ctx.ellipse(tip.x + Math.cos(pa) * 5 * petalGrow, tip.y + Math.sin(pa) * 5 * petalGrow,
              4.2 * petalGrow, 2.6 * petalGrow, pa, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = S.hexA(c.amber, petalGrow);
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 3.2 * petalGrow, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = S.hexA(c.ok, 0.9);
          ctx.beginPath();
          ctx.ellipse(tip.x, tip.y - 2, 3.4, 5.2, 0.2, 0, TAU);
          ctx.fill();
        }

        /* 浇水的水珠 */
        for (var d = 0; d < drops.length; d += 1) {
          var dr = drops[d];
          ctx.globalAlpha = Math.max(0, Math.min(1, dr.life));
          ctx.fillStyle = S.hexA(c.cyan, 0.8);
          ctx.beginPath();
          ctx.ellipse(dr.x, dr.y, 1.6, 3, 0, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        /* 生长光点 */
        for (var s = 0; s < sparkles.length; s += 1) {
          var sp = sparkles[s];
          ctx.globalAlpha = Math.max(0, sp.life / sp.max);
          ctx.fillStyle = s % 2 ? c.ok : c.amber;
          ctx.fillRect(sp.x - sp.r / 2, sp.y - sp.r / 2, sp.r, sp.r);
        }
        ctx.globalAlpha = 1;

        /* 计数 */
        ctx.font = '600 9px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.75);
        ctx.textAlign = 'left';
        ctx.fillText('LV ' + passed + '  ·  LEAF ' + Math.floor(grow), 10, 14);
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);

        grow += (leaves - grow) * Math.min(1, s * 2.4);
        petalGrow += ((petals ? 1 : 0) - petalGrow) * Math.min(1, s * 2);
        popT += s;
        if (popAt >= 0 && popT > 1.4) popAt = -1;
        wiggle *= 0.9;

        for (var d = drops.length - 1; d >= 0; d -= 1) {
          var dr = drops[d];
          dr.y += dr.vy * s;
          dr.life -= s * 0.7;
          if (dr.y > potTop + 2) {
            drops.splice(d, 1);
            for (var k = 0; k < 2; k += 1) {
              sparkles.push({
                x: cx + (Math.random() - 0.5) * 50, y: potTop,
                vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30,
                life: 0.5, max: 0.5, r: 1.6
              });
            }
          } else if (dr.life <= 0) drops.splice(d, 1);
        }

        for (var sp = sparkles.length - 1; sp >= 0; sp -= 1) {
          var p2 = sparkles[sp];
          p2.x += p2.vx * s;
          p2.y += p2.vy * s;
          p2.vy += 60 * s;
          p2.life -= s;
          if (p2.life <= 0) sparkles.splice(sp, 1);
        }

        draw(t);
      }

      refresh();
      S.interval(refresh, 2500);
      S.onTheme(function () { if (S.reduced) draw(performance.now()); });

      if (S.reduced) {
        grow = leaves;
        petalGrow = petals ? 1 : 0;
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
