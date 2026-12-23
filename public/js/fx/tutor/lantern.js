/**
 * lantern —— 提灯零号
 *
 * 零号提着一盏小灯，在页面右侧慢慢巡游。深色主题下整页会压暗一层，
 * 只有灯周围留一圈暖光；浅色主题只留光晕和几点飞尘，不压暗页面。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  function svgZero(c) {
    return [
      '<svg viewBox="0 0 96 120" width="96" height="120" aria-hidden="true">',
      // 灯杆
      '<path d="M56 62 q14 2 16 12" fill="none" stroke="' + c.line + '" stroke-width="3" stroke-linecap="round"/>',
      // 灯笼外壳
      '<g class="fxu-lamp">',
      '<rect x="66" y="72" width="24" height="28" fill="' + window.FXU.hexA(c.amber, 0.18) + '" stroke="' + c.amber + '" stroke-width="2"/>',
      '<rect x="70" y="76" width="16" height="20" fill="' + window.FXU.hexA(c.amber, 0.5) + '"/>',
      '<path d="M78 72 v-6 M78 100 v8" stroke="' + c.amber + '" stroke-width="2"/>',
      '<rect x="64" y="106" width="28" height="4" fill="' + c.amber + '"/>',
      '</g>',
      // 零号本体
      '<rect x="20" y="46" width="42" height="44" rx="9" fill="' + c.panel2 + '" stroke="' + c.cyan + '" stroke-width="2.5"/>',
      '<path d="M41 46 v-8" stroke="' + c.cyan + '" stroke-width="2.5"/>',
      '<rect x="37" y="30" width="8" height="8" fill="' + c.amber + '"/>',
      '<rect x="30" y="60" width="6" height="9" fill="' + c.cyan + '"/>',
      '<rect x="46" y="60" width="6" height="9" fill="' + c.cyan + '"/>',
      '<path d="M35 78 q6 5 12 0" fill="none" stroke="' + c.cyan + '" stroke-width="2" stroke-linecap="round"/>',
      // 小短腿
      '<path d="M30 90 v8 M52 90 v8" stroke="' + c.cyan + '" stroke-width="3" stroke-linecap="round"/>',
      '</svg>'
    ].join('');
  }

  window.FX.register('tutor', 'lantern', {
    name: '提灯', note: '它提着灯，照亮页面暗下去的地方', free: true, icon: '🏮'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-lantern' });
      active = S;

      var W = window.innerWidth;
      var H = window.innerHeight;
      var cv = S.canvas(W, H);
      var canvas = cv.canvas;
      var ctx = cv.ctx;
      var dpr = cv.dpr;
      S.add(canvas);
      S.closeButton('关掉提灯');

      var sprite = window.FXU.el('div');
      sprite.style.cssText = 'position:absolute;left:0;top:0;width:96px;height:120px;will-change:transform;' +
        'pointer-events:none;filter:drop-shadow(0 10px 18px rgba(0,0,0,.45));';
      sprite.innerHTML = svgZero(S.palette());
      S.add(sprite);

      var lamp = sprite.querySelector('.fxu-lamp');
      var zx = W - 260;
      var zy = H - 360;
      var t0 = performance.now();
      var phase = 0;
      var embers = [];

      S.on(window, 'resize', function () {
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (S.reduced) frame();
      });

      function lightPos() {
        return { x: zx + 78, y: zy + 88 };
      }

      function drawEmber(c, lp, now) {
        if (!S.reduced && Math.random() < 0.05 && embers.length < 26) {
          embers.push({
            x: lp.x + (Math.random() - 0.5) * 26,
            y: lp.y + (Math.random() - 0.5) * 20,
            vy: -0.25 - Math.random() * 0.5,
            vx: (Math.random() - 0.5) * 0.25,
            r: 0.7 + Math.random() * 1.6,
            life: 1
          });
        }
        for (var i = embers.length - 1; i >= 0; i--) {
          var e = embers[i];
          e.x += e.vx;
          e.y += e.vy;
          e.life -= 0.008;
          if (e.life <= 0) { embers.splice(i, 1); continue; }
          ctx.fillStyle = S.hexA(c.amber, 0.15 + e.life * 0.6);
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function frame(t) {
        var now = t || performance.now();
        var c = S.palette();
        var sec = (now - t0) / 1000;

        // 缓慢巡游，停在右侧，不往正文中间跑
        var rangeX = Math.min(120, W * 0.12);
        var rangeY = Math.min(70, H * 0.08);
        if (!S.reduced) {
          zx = W - 240 + Math.sin(sec * 0.32) * rangeX;
          zy = H * 0.52 + Math.sin(sec * 0.47 + 1.2) * rangeY;
        } else {
          zx = W - 260;
          zy = H * 0.5;
        }
        sprite.style.transform = 'translate3d(' + zx.toFixed(1) + 'px,' + zy.toFixed(1) + 'px,0)';

        var flicker = S.reduced ? 1 : 0.9 + Math.sin(now / 90) * 0.05 + Math.sin(now / 31) * 0.03;
        if (lamp) lamp.style.opacity = flicker.toFixed(3);

        var lp = lightPos();
        var R = 210 + Math.sin(now / 700) * 10;

        ctx.clearRect(0, 0, W, H);

        if (c.dark) {
          // 压暗：正文区域盖一层，再在灯的位置挖一个洞。顶栏保持原样，别像弹了层遮罩
          var top = 56;
          ctx.save();
          ctx.fillStyle = 'rgba(2,3,10,.40)';
          ctx.fillRect(0, top, W, H - top);
          ctx.globalCompositeOperation = 'destination-out';
          var hole = ctx.createRadialGradient(lp.x, lp.y, 20, lp.x, lp.y, R);
          hole.addColorStop(0, 'rgba(0,0,0,.95)');
          hole.addColorStop(0.55, 'rgba(0,0,0,.6)');
          hole.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = hole;
          ctx.beginPath();
          ctx.arc(lp.x, lp.y, R, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 暖光叠加
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var warm = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, R * 0.95);
        warm.addColorStop(0, S.hexA(c.amber, 0.30 * flicker));
        warm.addColorStop(0.35, S.hexA(c.amber, 0.10 * flicker));
        warm.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = warm;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, R * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 光的锥形：灯向斜下方洒出去的一束
        ctx.save();
        ctx.globalAlpha = c.dark ? 0.13 : 0.07;
        var beam = ctx.createLinearGradient(lp.x, lp.y, lp.x - 120, lp.y + 260);
        beam.addColorStop(0, S.hexA(c.amber, 0.9));
        beam.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(lp.x - 8, lp.y + 6);
        ctx.lineTo(lp.x + 8, lp.y + 6);
        ctx.lineTo(lp.x - 40, lp.y + 260);
        ctx.lineTo(lp.x - 170, lp.y + 260);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 灯芯
        ctx.fillStyle = 'rgba(255,244,200,' + (0.85 * flicker) + ')';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        drawEmber(c, lp, now);

        // 浅色主题：地面上一圈暖色投影，证明光是真的
        if (!c.dark) {
          ctx.fillStyle = S.hexA(c.amber, 0.10);
          ctx.beginPath();
          ctx.ellipse(lp.x - 30, lp.y + 150, 110, 26, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (S.reduced) frame();
      else S.loop(frame);

      S.onTheme(function () { if (S.reduced) frame(); });

      return { stage: S };
    },
    unmount: function () {
      if (active) { active.destroy(); active = null; }
    }
  });
})();
