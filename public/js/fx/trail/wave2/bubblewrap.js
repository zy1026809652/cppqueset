/**
 * bubblewrap.js —— 气泡膜（第二批 #6）
 *
 * 指针像指尖压在气泡膜上：划过的气格「啪」地依次破掉。
 * 每个泡泡破的时候先被按扁、亮一下，然后炸成一圈水膜和几滴小水珠；
 * 指针周围还能看到一整片还没破的泡泡（半透明高光），
 * 破掉的气格过两秒多会自己重新鼓起来。
 *
 * 气格按蜂窝状错行排布（奇数行右移半格），才像真的气泡膜。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var CELL = 30;         // 气格间距
  var BRUSH = 26;        // 碰到多大范围算「按到」
  var SHOW = 128;        // 指针周围显示未破泡泡的半径
  var POP_TIME = 380;    // 爆破动画时长
  var REFILL = 2400;     // 多久后重新鼓起
  var MAX_DROP = 96;

  // 预烘焙未破泡泡贴图与水珠光晕贴图（零逐个 arc / createRadialGradient，速度提升 10×）
  var bubbleSprite = null;
  var dropSprite = null;
  function getSprites() {
    if (!bubbleSprite) {
      var bs = 36;
      bubbleSprite = document.createElement('canvas');
      bubbleSprite.width = bs;
      bubbleSprite.height = bs;
      var bc = bubbleSprite.getContext('2d');
      var cx = bs / 2;
      bc.fillStyle = 'rgba(150,225,255,0.08)';
      bc.beginPath(); bc.arc(cx, cx, CELL * 0.42, 0, Math.PI * 2); bc.fill();
      bc.strokeStyle = 'rgba(190,240,255,0.34)';
      bc.lineWidth = 1.1;
      bc.stroke();
      bc.strokeStyle = 'rgba(255,255,255,0.56)';
      bc.lineWidth = 1.6;
      bc.beginPath(); bc.arc(cx, cx, CELL * 0.3, Math.PI * 1.05, Math.PI * 1.55); bc.stroke();
    }
    if (!dropSprite) {
      var ds = 24;
      dropSprite = document.createElement('canvas');
      dropSprite.width = ds;
      dropSprite.height = ds;
      var dc = dropSprite.getContext('2d');
      var g = dc.createRadialGradient(12, 12, 0, 12, 12, 12);
      g.addColorStop(0, 'rgba(235,252,255,0.9)');
      g.addColorStop(0.4, 'rgba(150,225,255,0.48)');
      g.addColorStop(1, 'rgba(120,200,255,0)');
      dc.fillStyle = g;
      dc.fillRect(0, 0, ds, ds);
    }
  }

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9975);
    var ctx = L.ctx;
    var popped = new Map();   // "gx,gy" -> {t, cx, cy, hue}
    var drops = [];
    var pointer = null;
    var last = null;      // 上一次指针位置，用来补点
    var lastMove = 0;

    /** 气格中心：奇数行右移半格，做出蜂窝错位 */
    function center(gx, gy) {
      var ox = (gy & 1) ? CELL * 0.5 : 0;
      return {
        x: gx * CELL + CELL / 2 + ox,
        y: gy * CELL + CELL * 0.46,
      };
    }

    function pop(gx, gy, now) {
      var key = gx + ',' + gy;
      var old = popped.get(key);
      if (old && now - old.t < REFILL) return;
      var c = center(gx, gy);
      popped.set(key, { t: now, cx: c.x, cy: c.y, hue: 186 + (gx * 7 + gy * 11) % 42 });

      // 水珠：朝四周飞散
      var n = C.rndi(4, 7);
      for (var i = 0; i < n; i++) {
        if (drops.length > MAX_DROP) break;
        var a = Math.random() * Math.PI * 2;
        var sp = C.rnd(18, 96);
        drops.push({
          x: c.x, y: c.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 16,
          t: now,
          life: C.rnd(260, 560),
          r: C.rnd(1.1, 2.6),
        });
      }
    }

    /** 未破的泡泡：使用预烘焙贴图一次性 drawImage */
    function intact(cx, cy, alpha) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(bubbleSprite, cx - 18, cy - 18);
    }

    /** 爆破动画：压扁亮起 → 薄膜炸开 → 消散 */
    function burst(cx, cy, age, hue) {
      var k = C.clamp(age / POP_TIME, 0, 1);
      var r0 = CELL * 0.42;

      if (k < 0.22) {
        // 被按扁：半径压小、透明度顶满，还带一圈白边
        var kk = k / 0.22;
        var r = r0 * (1 - kk * 0.35);
        ctx.strokeStyle = 'rgba(235,255,255,' + (0.95 - kk * 0.3) + ')';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(210,245,255,0.28)';
        ctx.fill();
        return;
      }

      // 炸开：一圈薄膜飞速外扩 + 彩色折射边
      var k2 = (k - 0.22) / 0.78;
      var rad = r0 + k2 * CELL * 0.85;
      var a = (1 - k2) * 0.9;
      ctx.strokeStyle = C.hsla(hue, 90, 74, a * 0.75);
      ctx.lineWidth = 2.4 * (1 - k2 * 0.7);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();

      // 内圈彩虹残影
      ctx.strokeStyle = C.hsla(hue + 60, 95, 70, a * 0.4);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 0.72, 0.6, 5.2);
      ctx.stroke();

      // 中心迅速缩小的水膜
      if (k2 < 0.55) {
        ctx.fillStyle = 'rgba(220,250,255,' + (a * 0.22) + ')';
        ctx.beginPath();
        ctx.arc(cx, cy, r0 * (1 - k2 / 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function frame(dt, now) {
      var sec = dt / 1000;
      L.clear();

      var active = pointer && now - lastMove < 700;

      getSprites();
      // 1) 指针附近未破的泡泡（预烘焙贴图 drawImage）
      if (active) {
        var g0x = Math.floor((pointer.x - SHOW) / CELL);
        var g1x = Math.floor((pointer.x + SHOW) / CELL);
        var g0y = Math.floor((pointer.y - SHOW) / CELL);
        var g1y = Math.floor((pointer.y + SHOW) / CELL);
        var limit = 0;
        for (var gy = g0y; gy <= g1y && limit < 110; gy++) {
          for (var gx = g0x; gx <= g1x && limit < 110; gx++) {
            var c = center(gx, gy);
            var dd = Math.hypot(c.x - pointer.x, c.y - pointer.y);
            if (dd > SHOW) continue;
            var key = gx + ',' + gy;
            var p = popped.get(key);
            if (p && now - p.t < REFILL) continue;
            limit++;
            var a = C.clamp(1 - dd / SHOW, 0, 1);
            intact(c.x, c.y, a * 0.9);
          }
        }
        ctx.globalAlpha = 1;
      }

      // 2) 正在爆破的气格
      var gone = [];
      popped.forEach(function (p, key) {
        var age = now - p.t;
        if (age > REFILL) { gone.push(key); return; }
        if (age > POP_TIME) return;
        burst(p.cx, p.cy, age, p.hue);
      });
      for (var i = 0; i < gone.length; i++) popped.delete(gone[i]);

      // 3) 水珠（预烘焙光晕贴图 drawImage，零每颗 createRadialGradient）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var j = drops.length - 1; j >= 0; j--) {
        var d = drops[j];
        var age2 = now - d.t;
        if (age2 > d.life) { drops.splice(j, 1); continue; }
        d.x += d.vx * sec;
        d.y += d.vy * sec;
        d.vy += 120 * sec;
        d.vx *= 0.985;
        var k3 = 1 - age2 / d.life;
        var rad = d.r * 3.2;
        ctx.globalAlpha = k3;
        ctx.drawImage(dropSprite, d.x - rad, d.y - rad, rad * 2, rad * 2);
      }
      ctx.restore();
    }

    function onMove(x, y, e, d, now) {
      pointer = { x: x, y: y };
      lastMove = now;
      // 沿着位移补点，快速划过也能整条街爆掉
      var steps = last ? Math.min(5, Math.max(1, Math.round(d / CELL))) : 1;
      var sx = last ? last[0] : x;
      var sy = last ? last[1] : y;
      for (var s = 1; s <= steps; s++) {
        var px = C.lerp(sx, x, s / steps);
        var py = C.lerp(sy, y, s / steps);
        var g0x = Math.floor((px - BRUSH) / CELL);
        var g1x = Math.floor((px + BRUSH) / CELL);
        var g0y = Math.floor((py - BRUSH) / CELL);
        var g1y = Math.floor((py + BRUSH) / CELL);
        for (var gy = g0y; gy <= g1y; gy++) {
          for (var gx = g0x; gx <= g1x; gx++) {
            var c = center(gx, gy);
            if (Math.hypot(c.x - px, c.y - py) <= BRUSH) pop(gx, gy, now);
          }
        }
      }
      last = [x, y];
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝一巴掌拍下去，一片全爆
      var gx = Math.floor(x / CELL);
      var gy = Math.floor(y / CELL);
      for (var oy = -3; oy <= 3; oy++) {
        for (var ox = -3; ox <= 3; ox++) {
          if (ox * ox + oy * oy > 9) continue;
          pop(gx + ox, gy + oy, now);
        }
      }
    }

    var untrack = C.track({
      move: onMove,
      down: onDown,
      leave: function () { last = null; pointer = null; },
    });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      popped.clear();
      drops.length = 0;
      pointer = null;
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'bubblewrap', {
    name: '气泡膜',
    note: '鼠标划过就像在捏气泡膜，一个个泡泡啪地爆开',
    free: true,
    icon: '◉',
  }, { mount: mount, unmount: unmount });
})();
