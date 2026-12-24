/**
 * ufo —— UFO 零号
 *
 * 一架小飞碟悬在右下角，舱里亮着两只眼睛，底下一束牵引光一直开着。
 * 每隔两三秒，它会扫一遍页面，把「错误提示」找出来：
 * 报错的红字会被复制成一枚发光的字符碎片，从原位飘起来、卷进飞碟里，
 * 吸进去的时候飞碟会亮一下、抖一下，像打了个嗝。
 *
 * 全屏 canvas 只用来画，pointer-events:none，绝不吃点击；
 * 想手动催它干活，点飞碟附近的空白就行。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;
  var TAU = Math.PI * 2;

  var SELECTORS = [
    '.is-error', '.err', '.error', '.wrong', '.is-wrong', '.fail', '.failed',
    '[data-state="error"]', '[class*="error"]', '[class*="wrong"]',
    '.toast.warn', '.toast.error', '.fx-error'
  ].join(',');

  window.FX.register('tutor', 'ufo', {
    name: 'UFO',
    note: '把页面上的错误提示和红字都吸走',
    free: true,
    icon: '🛸'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-ufo' });
      active = S;

      var canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block;';
      S.el.appendChild(canvas);
      var ctx = null;
      try { ctx = canvas.getContext('2d', { alpha: true, desynchronized: true }); } catch (e) { ctx = null; }
      if (!ctx) ctx = canvas.getContext('2d');

      var W = 0;
      var H = 0;
      var dpr = 1;
      function fit() {
        var cap = (window.CQEnv && window.CQEnv.isLowEndLaptop) ? 1.25 : 2;
        dpr = Math.min(cap, window.devicePixelRatio || 1);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.max(1, Math.round(W * dpr));
        canvas.height = Math.max(1, Math.round(H * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      fit();
      S.on(window, 'resize', fit, { passive: true });

      var t0 = performance.now();
      var scanIn = 1.2;
      var pulse = 0;
      var rings = [];
      var chips = [];
      var dust = [];
      var seen = typeof WeakSet === 'function' ? new WeakSet() : null;
      var sucked = 0;

      function ufoPos(t) {
        return {
          x: W - 148 + Math.sin(t * 0.23) * 22,
          y: H - 232 + Math.sin(t * 1.4) * 7
        };
      }

      function collect() {
        var nodes;
        try { nodes = document.querySelectorAll(SELECTORS); } catch (e) { nodes = []; }
        var found = 0;
        for (var i = 0; i < nodes.length && found < 4; i += 1) {
          var el = nodes[i];
          if (seen && seen.has(el)) continue;
          var r = el.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) continue;
          if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
          var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt) continue;
          if (seen) seen.add(el);
          chips.push({
            x: r.left + Math.min(r.width, 180) / 2,
            y: r.top + Math.min(r.height, 30) / 2,
            text: txt.length > 26 ? txt.slice(0, 25) + '…' : txt,
            p: -found * 0.08,
            dur: 1.05 + Math.random() * 0.3,
            cx: r.left + Math.min(r.width, 180) / 2 + (Math.random() - 0.5) * 160,
            cy: Math.min(r.top, H - 260) - 40 - Math.random() * 60
          });
          found += 1;
        }
        return found;
      }

      /* 环境尘埃：一直往飞碟方向飘，让画面别死 */
      function dustUp(n) {
        for (var i = 0; i < n; i += 1) {
          dust.push({
            x: W - 200 + Math.random() * 260,
            y: H - 60 - Math.random() * 80,
            vx: (Math.random() - 0.5) * 16,
            vy: -20 - Math.random() * 26,
            life: 1.6 + Math.random() * 1.2,
            max: 2.8,
            r: 0.8 + Math.random() * 1.4
          });
        }
      }

      S.on(window, 'pointerdown', function (ev) {
        var up = ufoPos((performance.now() - t0) / 1000);
        var dx = ev.clientX - up.x;
        var dy = ev.clientY - up.y;
        if (dx * dx + dy * dy > 120 * 120) return;
        pulse = 1;
        scanIn = 0.12;
        dustUp(16);
        rings.push({ r: 12, life: 1 });
      }, { passive: true });

      /* 本地坐标预缓存渐变：零每帧 createLinearGradient/createRadialGradient 分配 */
      var gradKey = '';
      var beamGrad = null;
      var glowGrad = null;
      var discGrad = null;
      var domeGrad = null;
      function ensureGrads(c) {
        var k = c.cyan + '|' + c.magenta + '|' + c.ink + '|' + c.panel + '|' + c.panel2 + '|' + H;
        if (k === gradKey && beamGrad) return;
        gradKey = k;
        beamGrad = ctx.createLinearGradient(0, 0, 0, 260);
        beamGrad.addColorStop(0, S.hexA(c.cyan, 0.24));
        beamGrad.addColorStop(0.55, S.hexA(c.magenta, 0.1));
        beamGrad.addColorStop(1, 'rgba(0,0,0,0)');

        glowGrad = ctx.createRadialGradient(0, 12, 4, 0, 12, 88);
        glowGrad.addColorStop(0, S.hexA(c.cyan, 0.34));
        glowGrad.addColorStop(1, 'rgba(0,0,0,0)');

        discGrad = ctx.createLinearGradient(0, -6, 0, 20);
        discGrad.addColorStop(0, S.hexA(c.ink, 0.95));
        discGrad.addColorStop(0.45, S.hexA(c.panel2, 1));
        discGrad.addColorStop(1, S.hexA(c.panel, 1));

        domeGrad = ctx.createLinearGradient(-20, -26, 20, 4);
        domeGrad.addColorStop(0, S.hexA(c.ink, 0.5));
        domeGrad.addColorStop(0.55, S.hexA(c.cyan, 0.32));
        domeGrad.addColorStop(1, S.hexA(c.magenta, 0.22));
      }

      function drawBeam(c, ux, uy, t) {
        var len = H - uy;
        ctx.save();
        ctx.translate(ux, uy);
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(-30, 8);
        ctx.lineTo(30, 8);
        ctx.lineTo(110, len);
        ctx.lineTo(-110, len);
        ctx.closePath();
        ctx.fill();

        /* 光束里的横向扫描 */
        ctx.strokeStyle = S.hexA(c.cyan, 0.12);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var k = 0; k < 6; k += 1) {
          var dy = ((t * 40 + k * 40) % len);
          var spread = 30 + (dy / len) * 80;
          ctx.moveTo(-spread, dy);
          ctx.lineTo(spread, dy);
        }
        ctx.stroke();
        ctx.restore();
      }

      function drawUfo(c, ux, uy, t) {
        ctx.save();
        ctx.translate(ux, uy);

        /* 底光 */
        ctx.globalAlpha = Math.min(1, 0.85 + pulse * 0.7);
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(0, 12, 88, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;

        /* 下盘 */
        ctx.fillStyle = discGrad;
        ctx.strokeStyle = S.hexA(c.cyan, 0.8);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 6, 46, 13, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();

        /* 支脚 */
        ctx.strokeStyle = S.hexA(c.ink3, 0.9);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, 15); ctx.lineTo(-26, 24);
        ctx.moveTo(22, 15); ctx.lineTo(26, 24);
        ctx.stroke();

        /* 舷窗灯 */
        for (var i = 0; i < 7; i += 1) {
          var a = Math.PI * (0.14 + i * 0.12);
          var lx = -Math.cos(a) * 42;
          var ly = 6 + Math.sin(a) * 10;
          var on = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4 - i * 0.9));
          ctx.fillStyle = S.hexA(i % 2 ? c.amber : c.cyan, on);
          ctx.beginPath();
          ctx.arc(lx, ly, 1.9, 0, TAU);
          ctx.fill();
        }

        /* 舱盖 */
        ctx.fillStyle = domeGrad;
        ctx.strokeStyle = S.hexA(c.cyan, 0.85);
        ctx.beginPath();
        ctx.ellipse(0, -4, 23, 19, 0, Math.PI, TAU);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        /* 舱里的零号：两只眼睛 */
        var blink = Math.sin(t * 0.9) > 0.97 ? 0.2 : 1;
        ctx.fillStyle = c.amber;
        ctx.beginPath(); ctx.ellipse(-6, -8, 2.2, 3 * blink, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(6, -8, 2.2, 3 * blink, 0, 0, TAU); ctx.fill();

        /* 顶灯 */
        ctx.fillStyle = S.hexA(c.amber, 0.5 + 0.5 * Math.sin(t * 5));
        ctx.beginPath();
        ctx.arc(0, -25, 2.4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = S.hexA(c.ink3, 0.8);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(0, -27);
        ctx.stroke();
        ctx.restore();
      }

      var prevFull = true;
      function draw(now) {
        var c = S.palette();
        ensureGrads(c);
        var t = (now - t0) / 1000;
        var up = ufoPos(t);

        // 脏区局部擦除：无被吸错误字时仅清空右下角 UFO 区域（省 88% 全屏像素填充）
        if (chips.length > 0 || prevFull) {
          ctx.clearRect(0, 0, W, H);
          prevFull = chips.length > 0;
        } else {
          var bx = Math.max(0, Math.floor(W - 320));
          var by = Math.max(0, Math.floor(H - 350));
          ctx.clearRect(bx, by, W - bx, H - by);
        }

        drawBeam(c, up.x, up.y, t);

        /* 尘埃 */
        if (dust.length) {
          ctx.fillStyle = S.hexA(c.cyan, 0.8);
          for (var d = 0; d < dust.length; d += 1) {
            var du = dust[d];
            ctx.globalAlpha = Math.max(0, du.life / du.max) * 0.7;
            ctx.beginPath();
            ctx.arc(du.x, du.y, du.r, 0, TAU);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        /* 被吸的字（双层加色辉光替代 shadowBlur=10，零文字模糊停顿） */
        if (chips.length) {
          ctx.font = '600 11px ui-monospace,Consolas,monospace';
          ctx.textAlign = 'center';
          for (var i = 0; i < chips.length; i += 1) {
            var ch = chips[i];
            if (ch.p < 0) continue;
            var p = ch.p;
            var ease = p * p * (3 - 2 * p);
            var x = (1 - ease) * (1 - ease) * ch.x + 2 * (1 - ease) * ease * ch.cx + ease * ease * up.x;
            var y = (1 - ease) * (1 - ease) * ch.y + 2 * (1 - ease) * ease * ch.cy + ease * ease * up.y;
            var sc = 1 - ease * 0.55;
            var aChip = p > 0.78 ? Math.max(0, (1 - p) / 0.22) : Math.min(1, p * 6);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(sc, sc);
            ctx.globalAlpha = aChip * 0.34;
            ctx.strokeStyle = c.magenta;
            ctx.lineWidth = 4;
            ctx.strokeText(ch.text, 0, 0);
            ctx.globalAlpha = aChip;
            ctx.fillStyle = c.magenta;
            ctx.fillText(ch.text, 0, 0);
            ctx.restore();
          }
          ctx.textAlign = 'left';
        }

        drawUfo(c, up.x, up.y, t);

        /* 吸收波 */
        for (var r = rings.length - 1; r >= 0; r -= 1) {
          var rg = rings[r];
          ctx.strokeStyle = S.hexA(c.cyan, rg.life * 0.7);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(up.x, up.y, rg.r, 0, TAU);
          ctx.stroke();
        }

        ctx.font = '600 9px ui-monospace,Consolas,monospace';
        ctx.fillStyle = S.hexA(c.ink3, 0.7);
        ctx.textAlign = 'right';
        ctx.fillText('ABDUCTED ' + (sucked < 10 ? '0' + sucked : sucked), W - 16, H - 12);
        ctx.textAlign = 'left';
      }

      function step(t, dt) {
        var s = Math.min(0.05, dt / 1000);

        scanIn -= s;
        if (scanIn <= 0) {
          var n = collect();
          if (n) pulse = Math.min(1, pulse + 0.35 * n);
          scanIn = 2.4 + Math.random() * 1.6;
        }

        if (Math.random() < s * 2) dustUp(1);

        for (var i = chips.length - 1; i >= 0; i -= 1) {
          var ch = chips[i];
          ch.p += s / ch.dur;
          if (ch.p >= 1) {
            chips.splice(i, 1);
            pulse = Math.min(1, pulse + 0.5);
            rings.push({ r: 8, life: 1 });
            sucked += 1;
          }
        }

        for (var d = dust.length - 1; d >= 0; d -= 1) {
          var du = dust[d];
          var up = ufoPos(t);
          du.vx += (up.x - du.x) * s * 0.55;
          du.vy += (up.y - du.y) * s * 0.4;
          du.vx *= 0.99;
          du.vy *= 0.99;
          du.x += du.vx * s;
          du.y += du.vy * s;
          du.life -= s;
          if (du.life <= 0 || Math.hypot(up.x - du.x, up.y - du.y) < 26) dust.splice(d, 1);
        }

        for (var r = rings.length - 1; r >= 0; r -= 1) {
          rings[r].r += 120 * s;
          rings[r].life -= s * 1.3;
          if (rings[r].life <= 0) rings.splice(r, 1);
        }

        pulse *= 0.93;
        draw(t);
      }

      if (S.reduced) {
        chips = [{
          x: W * 0.5, y: H * 0.5, p: 0.5, dur: 1, text: 'Compile Error: expected ;',
          cx: W * 0.6, cy: H * 0.4
        }];
        for (var q = 0; q < 6; q += 1) {
          dust.push({ x: W - 180 + q * 14, y: H - 90 - q * 8, life: 2, max: 2, r: 1.2 });
        }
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
