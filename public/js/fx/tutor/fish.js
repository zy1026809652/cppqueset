/**
 * fish —— 零号住进了鱼缸
 *
 * 右下角一只像素玻璃鱼缸：水、沙、会摇的水草，零号是里面唯一一条鱼。
 * 点一下鱼缸丢鱼食，它会游过去吃；平时自己吐泡泡。
 */
(function () {
  if (!window.FX || !window.FXU) return;

  var active = null;

  window.FX.register('tutor', 'fish', {
    name: '鱼缸零号', note: '它住进了鱼缸，会吐泡泡', free: true, icon: '🐟'
  }, {
    mount: function () {
      var S = window.FXU.stage({ cls: 'fxu-fish' });
      active = S;

      var TW = 176;
      var TH = 190;
      var box = S.anchor(TW, TH, 16, 178);
      S.interactive(box);
      box.style.cursor = 'pointer';
      box.style.borderRadius = '0';
      box.style.overflow = 'hidden';
      box.style.border = '2px solid ' + S.palette().line;
      box.style.background = 'rgba(4,10,22,.72)';
      box.style.boxShadow = '4px 4px 0 rgba(0,0,0,.4)';
      box.title = '戳鱼缸喂零号';

      var cv = S.canvas(TW - 4, TH - 4);
      box.appendChild(cv.canvas);
      S.closeButton('关掉鱼缸');

      var label = window.FXU.el('div');
      label.style.cssText = 'position:absolute;left:8px;bottom:6px;font:600 10px/1 var(--font-mono,monospace);' +
        'letter-spacing:.16em;color:rgba(230,250,255,.55);pointer-events:none;';
      label.textContent = 'ZERO · TANK';
      box.appendChild(label);

      var W = TW - 4;
      var H = TH - 4;
      var waterTop = 22;
      var sandY = H - 26;

      var fish = { x: W * 0.4, y: H * 0.48, vx: 0.6, vy: 0, dir: 1, size: 1, mouth: 0 };
      var bubbles = [];
      var foods = [];
      var ripples = [];
      var t0 = performance.now();

      S.on(box, 'click', function (ev) {
        ev.preventDefault();
        var r = box.getBoundingClientRect();
        var fx = ev.clientX - r.left;
        var fy = ev.clientY - r.top;
        // 落点在水面附近才有意义，太靠下就当成敲玻璃
        fy = Math.max(waterTop + 8, Math.min(fy, H - 50));
        foods.push({ x: Math.max(10, Math.min(W - 10, fx)), y: fy, vy: 0.35 });
        ripples.push({ x: fx, y: fy, life: 1 });
        for (var i = 0; i < 4; i++) {
          bubbles.push({
            x: fx, y: fy, r: 1.2 + Math.random() * 2.2,
            vy: -(0.2 + Math.random() * 0.4), ph: Math.random() * 6, life: 1
          });
        }
      });

      function drawWater(ctx, now, c) {
        var g = ctx.createLinearGradient(0, waterTop, 0, H);
        g.addColorStop(0, 'rgba(0,120,170,.42)');
        g.addColorStop(0.55, 'rgba(0,70,120,.30)');
        g.addColorStop(1, 'rgba(4,10,30,.55)');
        ctx.fillStyle = g;
        ctx.fillRect(0, waterTop, W, H - waterTop);

        // 水面亮线
        ctx.strokeStyle = 'rgba(140,240,255,.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (var x = 0; x <= W; x += 6) {
          var y = waterTop + Math.sin(x / 16 + now / 700) * 1.6;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // 光柱
        ctx.save();
        ctx.globalAlpha = 0.10;
        ctx.fillStyle = '#bff6ff';
        for (var i = 0; i < 3; i++) {
          var bx = 26 + i * 52 + Math.sin(now / 2200 + i) * 6;
          ctx.beginPath();
          ctx.moveTo(bx, waterTop);
          ctx.lineTo(bx + 14, waterTop);
          ctx.lineTo(bx + 40, sandY);
          ctx.lineTo(bx + 10, sandY);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // 沙
        ctx.fillStyle = 'rgba(226,205,150,.42)';
        ctx.beginPath();
        ctx.moveTo(0, sandY + 4);
        for (var sx = 0; sx <= W; sx += 8) {
          ctx.lineTo(sx, sandY + Math.sin(sx / 21) * 3);
        }
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();

        // 石子
        var stones = [[18, H - 12, 7], [40, H - 9, 5], [W - 30, H - 13, 8], [W - 52, H - 8, 4]];
        for (var s = 0; s < stones.length; s++) {
          ctx.fillStyle = s % 2 ? 'rgba(0,240,255,.28)' : 'rgba(255,46,151,.24)';
          ctx.beginPath();
          ctx.ellipse(stones[s][0], stones[s][1], stones[s][2], stones[s][2] * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      function drawWeed(ctx, now, c) {
        ctx.strokeStyle = 'rgba(60,220,170,.55)';
        ctx.lineWidth = 3;
        var base = [[14, sandY + 4, 40], [26, sandY + 4, 54], [W - 20, sandY + 4, 46]];
        for (var i = 0; i < base.length; i++) {
          ctx.beginPath();
          ctx.moveTo(base[i][0], base[i][1]);
          for (var y = 0; y < base[i][2]; y += 6) {
            var xx = base[i][0] + Math.sin(now / 800 + y / 14 + i) * (y / base[i][2]) * 7;
            ctx.lineTo(xx, base[i][1] - y);
          }
          ctx.stroke();
        }
      }

      function drawFish(ctx, now) {
        var f = fish;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(f.dir * f.size, f.size);

        // 尾巴
        var wag = Math.sin(now / 160) * 0.45;
        ctx.fillStyle = 'rgba(255,120,80,.9)';
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.quadraticCurveTo(-19, -8 + wag * 6, -17, wag * 10);
        ctx.quadraticCurveTo(-13, 0, -17, 8 + wag * 6);
        ctx.closePath();
        ctx.fill();

        // 身体
        var bg = ctx.createLinearGradient(-10, -8, 10, 8);
        bg.addColorStop(0, '#ffb26b');
        bg.addColorStop(0.5, '#ff7f50');
        bg.addColorStop(1, '#ff5c8a');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 8.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,10,20,.45)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 背鳍 / 胸鳍
        ctx.fillStyle = 'rgba(255,209,102,.8)';
        ctx.beginPath();
        ctx.moveTo(-2, -8);
        ctx.lineTo(2, -13);
        ctx.lineTo(6, -7);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(6, 7 + Math.sin(now / 200) * 2);
        ctx.lineTo(-1, 6);
        ctx.closePath();
        ctx.fill();

        // 条纹
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath();
        ctx.moveTo(-4, -7); ctx.lineTo(-2, 7);
        ctx.moveTo(1, -8); ctx.lineTo(3, 8);
        ctx.stroke();

        // 眼睛：零号的两块方眼睛
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(5, -3.5, 3.4, 4.2);
        ctx.fillStyle = '#eaffff';
        ctx.fillRect(6, -2.6, 1.2, 1.4);

        // 嘴：吃东西时张开
        ctx.strokeStyle = '#7a2233';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (fish.mouth > 0.4) {
          ctx.arc(10, 2, 2.2, 0, Math.PI);
        } else {
          ctx.moveTo(9, 2); ctx.lineTo(11, 2);
        }
        ctx.stroke();
        ctx.restore();
      }

      function drawBubbles(ctx, now) {
        for (var i = bubbles.length - 1; i >= 0; i--) {
          var b = bubbles[i];
          b.y += b.vy;
          b.x += Math.sin(now / 500 + b.ph) * 0.25;
          if (b.y < waterTop + 2) bubbles.splice(i, 1);
          if (bubbles.length > 60) bubbles.splice(0, bubbles.length - 60);

          ctx.strokeStyle = 'rgba(190,250,255,.65)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.55)';
          ctx.fillRect(b.x - b.r * 0.45, b.y - b.r * 0.45, 1, 1);
        }
      }

      function drawFoods(ctx) {
        for (var i = foods.length - 1; i >= 0; i--) {
          var f = foods[i];
          f.y += f.vy;
          f.vy = Math.min(1.1, f.vy + 0.004);
          if (f.y > sandY) { foods.splice(i, 1); continue; }
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(f.x - 1.5, f.y - 1.5, 3, 3);
        }
      }

      function drawRipples(ctx) {
        for (var i = ripples.length - 1; i >= 0; i--) {
          var r = ripples[i];
          r.life -= 0.02;
          if (r.life <= 0) { ripples.splice(i, 1); continue; }
          ctx.strokeStyle = 'rgba(180,245,255,' + (r.life * 0.5) + ')';
          ctx.beginPath();
          ctx.arc(r.x, r.y, (1 - r.life) * 26, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      function step(now, dt) {
        var c = S.palette();
        var ctx = cv.ctx;

        // 找最近的食物
        var target = null;
        var best = 1e9;
        for (var i = 0; i < foods.length; i++) {
          var d = Math.hypot(foods[i].x - fish.x, foods[i].y - fish.y);
          if (d < best) { best = d; target = foods[i]; }
        }

        if (target) {
          var ax = (target.x - fish.x) * 0.004;
          var ay = (target.y - fish.y) * 0.004;
          fish.vx += ax;
          fish.vy += ay;
          if (best < 7) {
            fish.mouth = 1;
            foods.splice(foods.indexOf(target), 1);
            for (var b = 0; b < 3; b++) {
              bubbles.push({
                x: fish.x + 8, y: fish.y, r: 1 + Math.random() * 1.6,
                vy: -0.35, ph: Math.random() * 6, life: 1
              });
            }
          }
        } else {
          fish.vx += (Math.cos(now / 2600) * 0.22 - fish.vx) * 0.02;
          fish.vy += (Math.sin(now / 1700) * 0.16 - fish.vy) * 0.03;
        }

        fish.vx = Math.max(-1.6, Math.min(1.6, fish.vx * 0.985));
        fish.vy = Math.max(-1.1, Math.min(1.1, fish.vy * 0.98));
        fish.x += fish.vx;
        fish.y += fish.vy;
        fish.mouth = Math.max(0, fish.mouth - 0.03);

        // 撞墙掉头
        if (fish.x < 16) { fish.x = 16; fish.vx = Math.abs(fish.vx) * 0.7; }
        if (fish.x > W - 16) { fish.x = W - 16; fish.vx = -Math.abs(fish.vx) * 0.7; }
        if (fish.y < waterTop + 16) { fish.y = waterTop + 16; fish.vy = Math.abs(fish.vy) * 0.6; }
        if (fish.y > sandY - 10) { fish.y = sandY - 10; fish.vy = -Math.abs(fish.vy) * 0.6; }
        if (Math.abs(fish.vx) > 0.08) fish.dir = fish.vx >= 0 ? 1 : -1;

        // 偶尔自己吐泡泡
        if (!S.reduced && Math.random() < 0.018) {
          bubbles.push({
            x: fish.x + 9 * fish.dir, y: fish.y - 1, r: 1 + Math.random() * 2.2,
            vy: -0.3, ph: Math.random() * 6, life: 1
          });
        }

        ctx.clearRect(0, 0, W, H);
        drawWater(ctx, now, c);
        drawWeed(ctx, now, c);
        drawFoods(ctx);
        drawBubbles(ctx, now);
        drawFish(ctx, now);
        drawRipples(ctx);
      }

      if (S.reduced) {
        // 静态：鱼停在中间，泡泡定格
        for (var i = 0; i < 6; i++) {
          bubbles.push({ x: 30 + i * 20, y: sandY - 20 - i * 12, r: 1.4 + (i % 3), vy: 0, ph: i, life: 1 });
        }
        step(performance.now(), 16);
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
