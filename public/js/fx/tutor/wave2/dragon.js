/**
 * dragon —— 像素小恐龙
 *
 * 一条像素小恐龙在页面最底下那条缝隙里来回跑：遇到仙人掌就起跳，
 * 跑一段还会换个位置继续跑。点它一下，它会鼓一口气长大一圈（最多长到 1.7 倍），
 * 长大以后跳得更高、落地更重，扬起一小片尘土。
 *
 * 整条跑道只有 76px 高、贴在最底边，canvas 是 pointer-events:none，
 * 点击靠全局 pointerdown + 命中矩形判断，所以不会挡住任何按钮。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  /* 14 列 × 10 行的身体，b 本体 / d 暗部 / w 眼白 / k 瞳孔 / m 背刺 */
  var BODY = [
    '.........bbbb.',
    '........bbbbbb',
    '........bbwwbb',
    '........bbwkbb',
    '........bbbbbb',
    'b.......bbbbbb',
    'bb.....bbbbbb.',
    'bbb..bbbbbbbb.',
    'mbbbbbbbbbb...',
    '.mbbbbbbbb....'
  ];

  /* 仙人掌 5 列 × 7 行 */
  var CACT = [
    '..g..',
    '.ggg.',
    'g.g.g',
    'g.g.g',
    'ggggg',
    '..g..',
    '..g..'
  ];

  window.FX.register('tutor', 'dragon', {
    name: '小恐龙',
    note: '像素小恐龙在页脚跑酷，戳一下会长大',
    free: true,
    icon: '🦖'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-dragon' });
      active = S;

      var H = 76;
      var GROUND = H - 13;

      var box = document.createElement('div');
      box.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:' + H + 'px;pointer-events:none;' +
        'mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);' +
        '-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);';
      S.el.appendChild(box);

      var canvas = document.createElement('canvas');
      canvas.style.cssText = 'display:block;width:100%;height:' + H + 'px;pointer-events:none;';
      box.appendChild(canvas);
      var ctx = canvas.getContext('2d');

      var W = 0;
      var dpr = 1;
      function fit() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = window.innerWidth;
        canvas.width = Math.max(1, Math.round(W * dpr));
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (dino.x > W - 60) dino.x = W - 60;
      }

      var dino = {
        x: 96,
        tx: 96,
        face: 1,
        jump: 0,
        vy: 0,
        air: false,
        run: 0,
        scale: 1,
        target: 1,
        blink: 0,
        hold: 0,
        squash: 1
      };
      var obstacles = [];
      var dust = [];
      var sparks = [];
      var dashes = [];
      var spawnIn = 1.4;
      var jumps = 0;
      var t0 = performance.now();
      var moveIn = 6;

      fit();
      S.on(window, 'resize', fit, { passive: true });

      var i;
      for (i = 0; i < 26; i += 1) dashes.push({ x: Math.random() * 2400, y: 0, w: 5 + Math.random() * 16 });

      function spawnObstacle() {
        var kind = Math.random() < 0.28 ? 'tall' : 'small';
        obstacles.push({
          x: W + 24,
          w: kind === 'tall' ? 14 : 11,
          h: kind === 'tall' ? 26 : 18,
          kind: kind
        });
      }

      function puff(x, y, n, power) {
        for (var k = 0; k < n; k += 1) {
          dust.push({
            x: x + (Math.random() - 0.5) * 12,
            y: y,
            vx: (Math.random() - 0.5) * power,
            vy: -Math.random() * power * 0.8,
            life: 0.45 + Math.random() * 0.35,
            max: 0.8,
            r: 1 + Math.random() * 1.8
          });
        }
      }

      function sparkle(x, y) {
        var c = S.palette();
        for (var k = 0; k < 12; k += 1) {
          var a = (k / 12) * Math.PI * 2;
          sparks.push({
            x: x, y: y,
            vx: Math.cos(a) * (40 + Math.random() * 40),
            vy: Math.sin(a) * (40 + Math.random() * 40) - 20,
            life: 0.7, max: 0.7,
            col: k % 2 ? c.amber : c.cyan
          });
        }
      }

      /* 点击命中：把视口坐标换成跑道坐标，再和恐龙的身体矩形比 */
      function hitTest(cxp, cyp) {
        var r = canvas.getBoundingClientRect();
        var x = cxp - r.left;
        var y = cyp - r.top;
        var u = 2.1 * dino.scale;
        var bx = dino.x;
        var by = GROUND - dino.jump - 12 * u;
        return x > bx - 4 && x < bx + 14 * u + 6 && y > by - 4 && y < by + 13 * u + 4;
      }

      S.on(window, 'pointerdown', function (ev) {
        if (!hitTest(ev.clientX, ev.clientY)) return;
        if (dino.target < 1.68) dino.target = Math.min(1.68, dino.target + 0.16);
        dino.squash = 0.7;
        dino.vy = -160;
        dino.air = true;
        sparkle(dino.x + 12 * dino.scale, GROUND - dino.jump - 12 * dino.scale);
        if (S.reduced) render(performance.now());
      }, { passive: true });

      function drawPixel(grid, x, y, u, pal, mirror) {
        var rows = grid.length;
        var cols = grid[0].length;
        for (var r = 0; r < rows; r += 1) {
          for (var c = 0; c < cols; c += 1) {
            var ch = grid[r].charAt(mirror ? cols - 1 - c : c);
            if (ch === '.') continue;
            var col = pal[ch];
            if (!col) continue;
            ctx.fillStyle = col;
            ctx.fillRect(Math.round(x + c * u), Math.round(y + r * u), Math.ceil(u) + 0.4, Math.ceil(u) + 0.4);
          }
        }
      }

      function render(now) {
        var c = S.palette();
        var t = (now - t0) / 1000;
        ctx.clearRect(0, 0, W, H);

        /* 地面：一条发光线 + 一起向右滚的短划线 */
        var g = ctx.createLinearGradient(0, GROUND, 0, H);
        g.addColorStop(0, S.hexA(c.cyan, 0.16));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, GROUND, W, H - GROUND);

        ctx.strokeStyle = S.hexA(c.cyan, 0.4);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, GROUND + 0.5);
        ctx.lineTo(W, GROUND + 0.5);
        ctx.stroke();

        ctx.fillStyle = S.hexA(c.ink3, 0.45);
        for (var d = 0; d < dashes.length; d += 1) {
          var dx = ((dashes[d].x % (W + 200)) + W + 200) % (W + 200) - 100;
          ctx.fillRect(dx, GROUND + 4 + (d % 2) * 3, dashes[d].w, 1);
        }

        /* 仙人掌 */
        for (var o = 0; o < obstacles.length; o += 1) {
          var ob = obstacles[o];
          var gx = ob.x;
          var gy = GROUND - 7 * (ob.w / 5) * 1.1;
          drawPixel(CACT, gx, gy, (ob.w / 5) * 1.1, {
            g: S.hexA(c.magenta, 0.9)
          }, false);
          ctx.fillStyle = S.hexA(c.dark ? '#000' : c.panel, 0.35);
          ctx.fillRect(gx, GROUND - 1, ob.w, 1);
        }

        /* 尘土 */
        for (var p = dust.length - 1; p >= 0; p -= 1) {
          var du = dust[p];
          ctx.globalAlpha = Math.max(0, du.life / du.max) * 0.55;
          ctx.fillStyle = c.ink3;
          ctx.beginPath();
          ctx.arc(du.x, du.y, du.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        /* 恐龙本体 */
        var u = 2.1 * dino.scale;
        var baseY = GROUND - dino.jump - 4;
        var bx = dino.x;
        var bodyY = baseY - 10 * u;

        ctx.save();
        ctx.translate(bx + 7 * u, baseY);
        ctx.scale(dino.face, dino.squash);
        ctx.translate(-(bx + 7 * u), -baseY);

        /* 影子 */
        ctx.globalAlpha = 0.22 + 0.16 * (1 - Math.min(1, dino.jump / 60));
        ctx.fillStyle = c.dark ? '#000' : c.ink3;
        ctx.beginPath();
        ctx.ellipse(bx + 7 * u, GROUND + 1.5, 9 * dino.scale, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        drawPixel(BODY, bx, bodyY, u, {
          b: c.cyan,
          d: S.hexA(c.cyan, 0.55),
          w: '#ffffff',
          k: c.dark ? '#0a0817' : '#1a1030',
          m: c.magenta
        }, dino.face < 0);

        /* 两条腿，跑起来交替 */
        var runF = Math.floor(dino.run * 9) % 2;
        ctx.fillStyle = S.hexA(c.cyan, 0.9);
        if (!dino.air) {
          ctx.fillRect(bx + (runF ? 3 : 2) * u, bodyY + 10 * u, 2 * u, 2.4 * u);
          ctx.fillRect(bx + (runF ? 9 : 10) * u, bodyY + 10 * u, 2 * u, 2.4 * u);
        } else {
          ctx.fillRect(bx + 3 * u, bodyY + 10 * u, 2 * u, 1.6 * u);
          ctx.fillRect(bx + 9 * u, bodyY + 10.4 * u, 2 * u, 1.6 * u);
        }
        ctx.restore();

        /* 眨眼：眼睛那一格偶尔压扁 */
        if (dino.blink > 0.72) {
          ctx.fillStyle = c.dark ? '#0a0817' : '#1a1030';
          ctx.fillRect(bx + 10 * u, bodyY + 2 * u, 2 * u, u * 0.6);
        }

        /* 闪光 / 星尘 */
        for (var s = sparks.length - 1; s >= 0; s -= 1) {
          var sp = sparks[s];
          ctx.globalAlpha = Math.max(0, sp.life / sp.max);
          ctx.fillStyle = sp.col;
          ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
        }
        ctx.globalAlpha = 1;

        /* 计数器 */
        ctx.font = '600 10px ' + (getComputedStyle(document.documentElement).getPropertyValue('--font-mono') || 'monospace');
        ctx.textAlign = 'right';
        ctx.fillStyle = S.hexA(c.ink3, 0.7);
        ctx.fillText('JUMP ' + (jumps < 10 ? '0' + jumps : jumps) + '  ·  x' + dino.scale.toFixed(2), W - 16, 14);
        ctx.textAlign = 'left';
      }

      function step(t, dt) {
        var s = dt / 1000;
        var now = t;

        dino.scale += (dino.target - dino.scale) * Math.min(1, s * 7);
        dino.squash += (1 - dino.squash) * Math.min(1, s * 9);
        dino.run += s * (dino.air ? 1.2 : 2.4);
        dino.blink += s;
        if (dino.blink > 3.6) dino.blink = 0;

        /* 换位置：跑一段就换个 x，来回晃 */
        moveIn -= s;
        if (moveIn <= 0) {
          moveIn = 6 + Math.random() * 5;
          dino.tx = 40 + Math.random() * Math.max(60, window.innerWidth * 0.42);
        }
        var dx = dino.tx - dino.x;
        if (Math.abs(dx) > 2) {
          dino.x += Math.sign(dx) * Math.min(Math.abs(dx), s * 62);
          dino.face = dx > 0 ? 1 : -1;
        }

        /* 跳跃 */
        if (dino.air) {
          dino.vy += 1500 * s;
          dino.jump -= dino.vy * s;
          if (dino.jump <= 0) {
            dino.jump = 0;
            dino.air = false;
            dino.squash = 0.72;
            puff(dino.x + 7 * dino.scale, GROUND - 1, 5, 26 * dino.scale);
          }
        }

        /* 障碍物行进 + 自动起跳 */
        var speed = 74 + 22 * (dino.scale - 1);
        for (var i2 = obstacles.length - 1; i2 >= 0; i2 -= 1) {
          var ob = obstacles[i2];
          ob.x -= speed * s;
          var gap = ob.x - (dino.x + 12 * dino.scale);
          if (!dino.air && gap < 74 * dino.scale && gap > -8) {
            dino.vy = -430 - 60 * (dino.scale - 1);
            dino.air = true;
            jumps += 1;
            puff(dino.x + 3 * dino.scale, GROUND - 1, 4, 30);
          }
          if (ob.x < -40) obstacles.splice(i2, 1);
        }

        spawnIn -= s;
        if (spawnIn <= 0) {
          spawnIn = 1.5 + Math.random() * 1.9;
          spawnObstacle();
        }

        /* 地面刻线 */
        for (var k = 0; k < dashes.length; k += 1) dashes[k].x -= speed * s * 0.85;

        /* 粒子 */
        for (var p2 = dust.length - 1; p2 >= 0; p2 -= 1) {
          var du = dust[p2];
          du.x += du.vx * s;
          du.y += du.vy * s;
          du.vy += 60 * s;
          du.life -= s;
          if (du.life <= 0) dust.splice(p2, 1);
        }
        for (var s2 = sparks.length - 1; s2 >= 0; s2 -= 1) {
          var sp = sparks[s2];
          sp.x += sp.vx * s;
          sp.y += sp.vy * s;
          sp.vy += 120 * s;
          sp.life -= s;
          if (sp.life <= 0) sparks.splice(s2, 1);
        }

        render(now);
      }

      if (S.reduced) {
        /* 静态帧：站好、前面放一棵仙人掌、计数器归零 */
        dino.air = false;
        dino.jump = 0;
        obstacles = [{ x: dino.x + 120, w: 11, h: 18, kind: 'small' }];
        render(performance.now());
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
