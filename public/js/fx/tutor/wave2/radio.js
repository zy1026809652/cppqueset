/**
 * radio —— 收音机零号
 *
 * 一台老式收音机蹲在右下角。零号是屏幕里那条声波：
 * 页面往下一滚，频率就被拨走一点——滚得越快，波形越密、越高，
 * 停下来之后又会慢慢飘回默认频道 88.7。
 *
 * 点一下调谐盘可以「手动换台」：指针甩过去，屏幕先炸一层雪花噪点，
 * 然后在新频率上稳定下来。滚轮也会改变频率。
 *
 * 只有机身接收点击；波形与眼睛都画在 canvas 里。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  window.FX.register('tutor', 'radio', {
    name: '收音机',
    note: '老收音机，滚动页面会改变频率',
    free: true,
    icon: '📻'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-radio' });
      active = S;

      var W = 240;
      var H = 180;
      var box = S.anchor(W, H, 6, 174);
      var cv = S.canvas(W, H);
      box.appendChild(cv.canvas);
      S.interactive(cv.canvas);
      S.closeButton('关掉收音机');

      var ctx = cv.ctx;
      var t0 = performance.now();

      var screen = { x: 20, y: 32, w: 200, h: 44 };
      var dial = { x: 128, y: 88, w: 88, h: 44 };
      var bodyRect = { x: 8, y: 22, w: 224, h: 150 };

      var freq = 3.2;
      var targetFreq = 3.2;
      var amp = 7;
      var targetAmp = 7;
      var noise = 0;
      var needle = 0.5;
      var needleTarget = 0.5;
      var lastY = window.scrollY || 0;
      var lastScrollAt = 0;
      var blink = 0;
      var seconds = 0;
      var mhz = 88.7;

      function retune() {
        var r = Math.random();
        mhz = 87 + Math.round(r * 200) / 10;
        targetFreq = 2 + r * 7;
        targetAmp = 6 + Math.random() * 9;
        needleTarget = 0.08 + r * 0.84;
        noise = 1;
        seconds = 0;
        if (S.reduced) { freq = targetFreq; amp = targetAmp; needle = needleTarget; noise = 0; draw(performance.now()); }
      }

      function onScroll() {
        var y = window.scrollY || 0;
        var dy = y - lastY;
        lastY = y;
        var kick = Math.min(1, Math.abs(dy) / 90);
        targetFreq = 2.4 + ((Math.abs(y) % 520) / 90) + kick * 5;
        targetAmp = 6 + kick * 12;
        needleTarget = Math.min(0.95, 0.05 + ((Math.abs(y) % 520) / 520) * 0.9);
        lastScrollAt = performance.now();
      }

      S.on(window, 'scroll', onScroll, { passive: true });
      S.on(window, 'wheel', function (ev) {
        targetFreq = Math.max(1.4, Math.min(10, targetFreq + (ev.deltaY > 0 ? 0.8 : -0.8)));
        targetAmp = Math.max(4, targetAmp + Math.min(6, Math.abs(ev.deltaY) / 24));
        needleTarget = Math.max(0.05, Math.min(0.95, needleTarget + (ev.deltaY > 0 ? 0.04 : -0.04)));
        lastScrollAt = performance.now();
      }, { passive: true });

      S.on(cv.canvas, 'pointerdown', function (ev) {
        var r = cv.canvas.getBoundingClientRect();
        var x = ev.clientX - r.left;
        var y = ev.clientY - r.top;
        if (x > dial.x - 6 && x < dial.x + dial.w && y > dial.y - 8 && y < dial.y + dial.h) retune();
      });

      function waveY(x, t) {
        var lx = x - screen.x;
        var n = lx / screen.w;
        var env = Math.sin(Math.PI * Math.min(1, Math.max(0, n)));
        env = Math.pow(env, 0.7);
        var phase = n * TAU * freq + t * (1.6 + freq * 0.22);
        var v = Math.sin(phase) * 0.68
          + Math.sin(phase * 2.3 + 1.1) * 0.22
          + Math.sin(phase * 0.47 - 0.6) * 0.18;
        return screen.y + screen.h / 2 + v * amp * env;
      }

      function drawScreen(c, t) {
        /* 屏底 */
        var g = ctx.createLinearGradient(0, screen.y, 0, screen.y + screen.h);
        g.addColorStop(0, S.hexA(c.cyan, 0.16));
        g.addColorStop(1, S.hexA(c.cyan, 0.04));
        ctx.fillStyle = S.hexA('#04070c', 0.92);
        ctx.fillRect(screen.x, screen.y, screen.w, screen.h);
        ctx.fillStyle = g;
        ctx.fillRect(screen.x, screen.y, screen.w, screen.h);

        /* 中轴线 */
        ctx.strokeStyle = S.hexA(c.cyan, 0.16);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(screen.x, screen.y + screen.h / 2 + 0.5);
        ctx.lineTo(screen.x + screen.w, screen.y + screen.h / 2 + 0.5);
        ctx.stroke();

        /* 声波 */
        ctx.save();
        ctx.beginPath();
        ctx.rect(screen.x, screen.y, screen.w, screen.h);
        ctx.clip();

        var pts = [];
        for (var x = screen.x; x <= screen.x + screen.w; x += 1.5) pts.push([x, waveY(x, t)]);

        ctx.strokeStyle = S.hexA(c.cyan, 0.22);
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (var p = 0; p < pts.length; p += 1) {
          if (p === 0) ctx.moveTo(pts[p][0], pts[p][1]); else ctx.lineTo(pts[p][0], pts[p][1]);
        }
        ctx.stroke();

        ctx.strokeStyle = c.cyan;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (var q = 0; q < pts.length; q += 1) {
          if (q === 0) ctx.moveTo(pts[q][0], pts[q][1]); else ctx.lineTo(pts[q][0], pts[q][1]);
        }
        ctx.stroke();

        /* 零号的眼睛，坐在波峰上 */
        var c1 = screen.x + screen.w * 0.42;
        var c2 = c1 + 11;
        var y1 = waveY(c1, t);
        var y2 = waveY(c2, t);
        var open = blink > 3 ? 0.25 : 1;
        ctx.fillStyle = c.amber;
        ctx.beginPath(); ctx.ellipse(c1, y1 - 8, 2.4, 3.2 * open, 0.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(c2, y2 - 8, 2.4, 3.2 * open, -0.2, 0, TAU); ctx.fill();

        /* 雪花噪点 */
        if (noise > 0.02) {
          for (var n = 0; n < 40; n += 1) {
            ctx.globalAlpha = noise * 0.45 * Math.random();
            ctx.fillStyle = Math.random() < 0.5 ? '#fff' : c.cyan;
            ctx.fillRect(
              screen.x + Math.random() * screen.w,
              screen.y + Math.random() * screen.h,
              1 + Math.random() * 2, 1
            );
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();

        /* 扫屏线 */
        ctx.globalAlpha = 0.05;
        ctx.fillStyle = c.ink;
        for (var sy = screen.y; sy < screen.y + screen.h; sy += 3) ctx.fillRect(screen.x, sy, screen.w, 1);
        ctx.globalAlpha = 1;

        /* 文字 */
        ctx.font = '700 8px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.9);
        ctx.textAlign = 'left';
        ctx.fillText('ZERO FM', screen.x + 5, screen.y + 10);

        ctx.textAlign = 'right';
        ctx.font = '700 13px ui-monospace,Consolas,monospace';
        ctx.fillStyle = c.amber;
        ctx.fillText(mhz.toFixed(1), screen.x + screen.w - 5, screen.y + 15);
        ctx.font = '600 7px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.8);
        ctx.fillText('MHz', screen.x + screen.w - 5, screen.y + 24);
        ctx.textAlign = 'left';
      }

      function drawBody(c) {
        /* 机身 */
        var g = ctx.createLinearGradient(0, bodyRect.y, 0, bodyRect.y + bodyRect.h);
        g.addColorStop(0, S.hexA(c.panel2, 1));
        g.addColorStop(0.6, S.hexA(c.panel, 1));
        g.addColorStop(1, S.hexA('#0a0817', 1));
        ctx.fillStyle = g;
        ctx.strokeStyle = S.hexA(c.line, 1);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(bodyRect.x, bodyRect.y, bodyRect.w, bodyRect.h, 9)
          : ctx.rect(bodyRect.x, bodyRect.y, bodyRect.w, bodyRect.h);
        ctx.fill();
        ctx.stroke();

        /* 木纹 */
        ctx.strokeStyle = S.hexA(c.amber, 0.07);
        ctx.lineWidth = 1;
        for (var i = 0; i < 5; i += 1) {
          ctx.beginPath();
          ctx.moveTo(bodyRect.x + 6, bodyRect.y + 20 + i * 26);
          ctx.lineTo(bodyRect.x + bodyRect.w - 6, bodyRect.y + 16 + i * 26);
          ctx.stroke();
        }

        /* 喇叭格栅 */
        var sp = { x: 22, y: 88, w: 92, h: 66 };
        ctx.fillStyle = S.hexA('#000', 0.35);
        ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
        ctx.strokeStyle = S.hexA(c.line, 0.9);
        ctx.lineWidth = 1;
        ctx.strokeRect(sp.x + 0.5, sp.y + 0.5, sp.w - 1, sp.h - 1);
        ctx.fillStyle = S.hexA(c.ink3, 0.5);
        for (var r = 0; r < 6; r += 1) {
          for (var k = 0; k < 9; k += 1) {
            ctx.fillRect(sp.x + 8 + k * 9, sp.y + 8 + r * 9, 5, 4);
          }
        }

        /* 调谐盘 */
        ctx.fillStyle = S.hexA('#04070c', 0.75);
        ctx.strokeStyle = S.hexA(c.line, 0.9);
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(dial.x, dial.y, dial.w, dial.h, 4)
          : ctx.rect(dial.x, dial.y, dial.w, dial.h);
        ctx.fill();
        ctx.stroke();

        var dx0 = dial.x + 8;
        var dx1 = dial.x + dial.w - 8;
        var dy = dial.y + dial.h - 10;
        ctx.strokeStyle = S.hexA(c.ink3, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx0, dy);
        ctx.lineTo(dx1, dy);
        ctx.stroke();
        for (var tk = 0; tk <= 10; tk += 1) {
          var tx = dx0 + (dx1 - dx0) * (tk / 10);
          ctx.beginPath();
          ctx.moveTo(tx, dy - (tk % 5 === 0 ? 6 : 3));
          ctx.lineTo(tx, dy);
          ctx.stroke();
        }
        var nx = dx0 + (dx1 - dx0) * needle;
        ctx.strokeStyle = c.magenta;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(nx, dy - 13);
        ctx.lineTo(nx, dy + 2);
        ctx.stroke();
        ctx.fillStyle = c.magenta;
        ctx.beginPath();
        ctx.arc(nx, dy - 13, 2, 0, TAU);
        ctx.fill();

        /* 旋钮 */
        var knobs = [
          { x: 140, y: 140, r: 11, a: seconds * 0.6 },
          { x: 184, y: 140, r: 11, a: -seconds * 0.35 }
        ];
        for (var kn = 0; kn < knobs.length; kn += 1) {
          var kb = knobs[kn];
          ctx.fillStyle = S.hexA(c.panel2, 1);
          ctx.strokeStyle = S.hexA(c.cyan, 0.55);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(kb.x, kb.y, kb.r, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = c.amber;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(kb.x, kb.y);
          ctx.lineTo(kb.x + Math.cos(kb.a) * (kb.r - 3), kb.y + Math.sin(kb.a) * (kb.r - 3));
          ctx.stroke();
        }

        /* 天线 */
        ctx.fillStyle = S.hexA(c.line, 1);
        ctx.fillRect(192, bodyRect.y + 1, 9, 3);
        ctx.strokeStyle = S.hexA(c.ink, 0.5);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(196, bodyRect.y + 3);
        ctx.lineTo(224, 7);
        ctx.stroke();
        ctx.fillStyle = c.amber;
        ctx.beginPath();
        ctx.arc(224, 7, 2.8, 0, TAU);
        ctx.fill();

        /* 铭牌 */
        ctx.font = '700 7px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.85);
        ctx.fillText('MODEL Z-0', 24, bodyRect.y + bodyRect.h - 7);
      }

      function draw(now) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        var halo = ctx.createRadialGradient(120, 100, 10, 120, 100, 130);
        halo.addColorStop(0, S.hexA(c.cyan, 0.12));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, W, H);

        drawBody(c);
        drawScreen(c, t);
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);
        seconds += s;

        /* 停手 4 秒后频率慢慢飘回默认 */
        if (performance.now() - lastScrollAt > 4000) {
          targetFreq += (3.2 - targetFreq) * s * 0.5;
          targetAmp += (7 - targetAmp) * s * 0.5;
        }

        freq += (targetFreq - freq) * Math.min(1, s * 3.4);
        amp += (targetAmp - amp) * Math.min(1, s * 3.4);
        needle += (needleTarget - needle) * Math.min(1, s * 2.6);
        noise *= 0.9;

        blink += s;
        if (blink > 3.6) blink = 0;

        draw(t);
      }

      if (S.reduced) {
        freq = 3.4;
        amp = 8;
        needle = 0.42;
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
