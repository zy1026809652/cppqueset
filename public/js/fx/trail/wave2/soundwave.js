/**
 * soundwave.js —— 声波（第二批 #9）
 *
 * 指针后面拖出一串律动的竖条，像把音频频谱铺在轨迹上：
 * 每根条子的高度由「移动速度 + 节拍包络 + 正弦起伏」共同决定，
 * 有个每 620ms 一次的假节拍，整排会一起往上顶一下。
 * 竖条上下都有（下面那截是淡淡的倒影），前端还有跳动的小圆点。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var STEP = 13;        // 每走这么远立一根条
  var LIFE = 640;       // 竖条寿命
  var MAX_BAR = 96;
  var BEAT = 620;       // 假节拍周期

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9979);
    var ctx = L.ctx;
    var bars = [];         // {x, y, t, h, hue, phase}
    var last = null;
    var travel = 0;
    var beatAt = C.now();
    var beatEnv = 0;
    var pointer = null;

    /** 拍子：越接近节拍点，包络越强 */
    function beatLevel(now) {
      var phase = ((now - beatAt) % BEAT) / BEAT;
      return Math.pow(1 - phase, 2.4);
    }

    function push(x, y, now, speed) {
      if (!C.onScreen(x, y, 60)) return;
      var b = beatLevel(now);
      bars.push({
        x: x,
        y: y,
        t: now,
        h: C.rnd(9, 20) + speed * 8 + b * 16,
        hue: C.lerp(186, 320, Math.random() * 0.55 + b * 0.35),
        phase: Math.random() * Math.PI * 2,
        top: Math.random() < 0.14,
      });
      if (bars.length > MAX_BAR) bars.shift();
    }

    function frame(dt, now) {
      L.clear();
      if (!bars.length) return;

      // 节拍包络本身也随时间衰减，画在指针处
      beatEnv = beatLevel(now);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (var i = 0; i < bars.length; i++) {
        var bar = bars[i];
        var age = now - bar.t;
        if (age > LIFE) continue;
        var k = 1 - age / LIFE;
        // 频谱起伏：两根不同频率的正弦，加一点随机抖动
        var wave = 0.55 + 0.45 * Math.sin(now * 0.016 + bar.phase + age * 0.004);
        var h = bar.h * k * (0.45 + wave * 0.9) * (1 + beatEnv * 0.7);
        if (h < 0.8) continue;
        var alpha = k * 0.9;

        var g = ctx.createLinearGradient(bar.x, bar.y - h, bar.x, bar.y + h * 0.35);
        g.addColorStop(0, C.hsla(bar.hue + 20, 100, 76, alpha));
        g.addColorStop(0.45, C.hsla(bar.hue, 100, 62, alpha * 0.95));
        g.addColorStop(1, C.hsla(bar.hue - 18, 100, 56, alpha * 0.25));
        ctx.strokeStyle = g;
        ctx.lineWidth = 2.6;

        // 上半：从基线往上
        ctx.beginPath();
        ctx.moveTo(bar.x, bar.y);
        ctx.lineTo(bar.x, bar.y - h);
        ctx.stroke();

        // 下半：倒影（更短更淡）
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(bar.x, bar.y);
        ctx.lineTo(bar.x, bar.y + h * 0.42);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // 条顶的亮点
        ctx.fillStyle = C.hsla(bar.hue + 25, 100, 84, alpha);
        ctx.beginPath();
        ctx.arc(bar.x, bar.y - h, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // 特别高的条子加一个光晕
        if (bar.top) {
          var gg = ctx.createRadialGradient(bar.x, bar.y - h, 0, bar.x, bar.y - h, 12);
          gg.addColorStop(0, C.hsla(bar.hue, 100, 80, 0.5 * k));
          gg.addColorStop(1, C.hsla(bar.hue, 100, 70, 0));
          ctx.fillStyle = gg;
          ctx.beginPath();
          ctx.arc(bar.x, bar.y - h, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 指针处的「当前电平」：一小段竖条 + 拍子脉冲
      if (pointer) {
        var lvl = 8 + beatEnv * 26;
        ctx.strokeStyle = 'rgba(180,255,255,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pointer.x, pointer.y);
        ctx.lineTo(pointer.x, pointer.y - lvl);
        ctx.stroke();

        var pulseR = 5 + beatEnv * 14;
        ctx.strokeStyle = 'rgba(120,240,255,' + (0.5 * (1 - beatEnv * 0.4)) + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      while (bars.length && now - bars[0].t > LIFE) bars.shift();
    }

    function onMove(x, y, e, d, now) {
      pointer = { x: x, y: y };
      if (!last) {
        last = [x, y];
        push(x, y, now, 0.6);
        return;
      }
      var px = last[0], py = last[1];
      var dist = Math.hypot(x - px, y - py);
      travel += dist;
      var speed = C.clamp(dist / 12, 0.2, 2.4);
      last = [x, y];
      while (travel >= STEP) {
        travel -= STEP;
        push(x + C.rnd(-2, 2), y + C.rnd(-2, 2), now, speed);
      }
      // 快速划过时补一根，频谱才连得上
      if (dist > 40) {
        push((x + px) / 2, (y + py) / 2, now, speed);
      }
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝一次重拍：横向排一排高条
      for (var i = -5; i <= 5; i++) {
        bars.push({
          x: x + i * STEP,
          y: y + Math.sin(i * 0.7) * 6,
          t: now + Math.abs(i) * 18,
          h: 46 - Math.abs(i) * 5,
          hue: C.lerp(186, 320, (i + 5) / 10),
          phase: i * 0.8,
          top: i === 0,
        });
      }
      beatAt = now;
    }

    var untrack = C.track({ move: onMove, down: onDown, leave: function () { last = null; pointer = null; } });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      bars.length = 0;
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

  window.FX.register('trail', 'soundwave', {
    name: '声波',
    note: '一串律动的竖条跟着鼠标，像把音频频谱拖在身后',
    free: true,
    icon: '▮',
  }, { mount: mount, unmount: unmount });
})();
