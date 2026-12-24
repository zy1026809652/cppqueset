/**
 * pixelate.js —— 像素化（第二批 #4）
 *
 * 鼠标扫过的区域会被切成 16px 的大像素块：每块取的是「它下面那块页面」
 * 的真实颜色（elementFromPoint + 逐层回溯 background-color），
 * 所以整片区域看起来像是被降采样成了 8-bit 画面。
 * 每一块停留一小会儿后自己缩回中心、消失，页面就「还原」了。
 *
 * 为了不每帧都去问样式，按元素做了颜色缓存（1s 有效），
 * 换肤/换主题后最多 1 秒就能跟上。
 */
(function () {
  if (!window.FXTrailCore || !window.FX) return;
  var C = window.FXTrailCore;

  var GRID = 18;        // 像素块边长
  var BRUSH = 34;       // 触碰半径
  var DELAY = 150;      // 出现后延迟多久开始还原
  var DUR = 430;        // 还原动画时长
  var MAX_CELLS = 360;

  var S = null;

  function mount() {
    if (!C.enabled()) return null;

    var L = C.layer(9972);
    var ctx = L.ctx;
    var cells = new Map();       // "gx,gy" -> {gx, gy, color, t, delay}
    var cache = typeof WeakMap === 'function' ? new WeakMap() : new Map();
    var last = null;
    var light = C.pageIsLight();
    var fallback = toRgb(C.cssVar('--bg', C.cssVar('--panel', '#0d1020')));

    /** #rgb / #rrggbb → [r,g,b] */
    function hexToRgb(hex) {
      var m = String(hex || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
      if (!m) return null;
      var h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
    }

    /** 把 computed 的 rgb()/rgba() 转成 [r,g,b]；完全透明返回 null */
    function parseColor(str) {
      if (!str) return null;
      var m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i);
      if (!m) return null;
      var a = m[4] === undefined ? 1 : parseFloat(m[4]);
      if (a < 0.08) return null;
      // 半透明底色按比例混到兜底色上，取到的才是「看上去」的颜色
      var r = +m[1], g = +m[2], b = +m[3];
      if (a < 0.99) {
        var base = fallback || [13, 16, 32];
        r = r * a + base[0] * (1 - a);
        g = g * a + base[1] * (1 - a);
        b = b * a + base[2] * (1 - a);
      }
      return [Math.round(r), Math.round(g), Math.round(b)];
    }

    function toRgb(v) {
      if (Array.isArray(v)) return v;
      return hexToRgb(v) || parseColor(v) || [13, 16, 32];
    }

    /** 采样 (x,y) 处页面的底色：自身没有就一路往上找 */
    function sample(x, y) {
      var el = null;
      try { el = document.elementFromPoint(x, y); } catch (err) { el = null; }
      var guard = 0;
      while (el && guard++ < 12) {
        var hit = cache.get(el);
        if (hit && C.now() - hit.t < 1000) {
          if (hit.rgb) return hit.rgb;
        } else {
          var col = null;
          try { col = parseColor(getComputedStyle(el).backgroundColor); } catch (err2) { col = null; }
          cache.set(el, { rgb: col, t: C.now() });
          if (col) return col;
        }
        el = el.parentElement;
      }
      return fallback;
    }

    /**
     * 像素块的颜色：把采样到的颜色做「亮度分级 + 抖动」，
     * 否则在纯色背景上像素块和背景一模一样，等于没效果。
     */
    function quantize(rgb, gx, gy) {
      var r = rgb[0], g = rgb[1], b = rgb[2];
      var lum = r * 0.299 + g * 0.587 + b * 0.114;
      var q = Math.round(lum / 26) * 26;
      // 分级差放大到 1.5 倍，再叠一点按格子的固定抖动（哈希，不闪）
      var h = ((gx * 73856093) ^ (gy * 19349663)) % 17;
      var d = (q - lum) * 1.5 + (h - 8) * 0.9;
      r = C.clamp(r + d, 0, 255);
      g = C.clamp(g + d, 0, 255);
      b = C.clamp(b + d, 0, 255);
      return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
    }

    function put(gx, gy, now) {
      var key = gx + ',' + gy;
      var exist = cells.get(key);
      if (exist) {
        // 还在显示：只把生命周期往回续一点，避免同一块反复闪
        if (now - exist.t < 260) return;
      }
      var cx = gx * GRID + GRID / 2;
      var cy = gy * GRID + GRID / 2;
      var rgb = sample(cx, cy);
      cells.set(key, {
        gx: gx,
        gy: gy,
        color: quantize(rgb, gx, gy),
        tint: (((gx * 5 + gy * 3) & 7) === 0),
        t: now,
        delay: DELAY + C.rnd(0, 380),
        dur: DUR * C.rnd(0.8, 1.25),
        jx: C.rnd(-1.2, 1.2),
        jy: C.rnd(-1.2, 1.2),
      });
      if (cells.size > MAX_CELLS) {
        var oldest = null;
        cells.forEach(function (v, k) {
          if (!oldest || v.t < oldest.v.t) oldest = { k: k, v: v };
        });
        if (oldest) cells.delete(oldest.k);
      }
    }

    function brush(x, y, now) {
      var g0x = Math.floor((x - BRUSH) / GRID);
      var g1x = Math.floor((x + BRUSH) / GRID);
      var g0y = Math.floor((y - BRUSH) / GRID);
      var g1y = Math.floor((y + BRUSH) / GRID);
      for (var gy = g0y; gy <= g1y; gy++) {
        for (var gx = g0x; gx <= g1x; gx++) {
          var cx = gx * GRID + GRID / 2;
          var cy = gy * GRID + GRID / 2;
          var dx = cx - x, dy = cy - y;
          if (dx * dx + dy * dy > BRUSH * BRUSH) continue;
          put(gx, gy, now);
        }
      }
    }

    function frame(dt, now) {
      L.clear();
      if (!cells.size) return;

      var dead = [];
      cells.forEach(function (c, key) {
        var age = now - c.t - c.delay;
        if (age > c.dur) { dead.push(key); return; }

        var bx = c.gx * GRID;
        var by = c.gy * GRID;
        var size = GRID;
        var alpha = 1;

        if (age > 0) {
          // 还原：块往中心缩，并淡出
          var k = C.clamp(age / c.dur, 0, 1);
          var ease = 1 - Math.pow(1 - k, 3);
          size = GRID * (1 - ease * 0.92);
          alpha = 1 - ease;
        } else {
          // 刚盖上去：一个极短的「啪」的放大，像像素被摁上屏幕
          var born = C.clamp((now - c.t) / 90, 0, 1);
          size = GRID * (0.6 + 0.4 * born);
        }
        if (alpha <= 0.02 || size <= 0.6) return;

        var ox = bx + (GRID - size) / 2 + c.jx;
        var oy = by + (GRID - size) / 2 + c.jy;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = c.color;
        ctx.fillRect(ox, oy, size, size);

        // 块边高光（仅在较大块上绘制，省去半数 strokeRect）
        if (size > GRID * 0.72) {
          ctx.strokeStyle = light ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 1;
          ctx.strokeRect(ox + 0.5, oy + 0.5, size - 1, size - 1);
          if (c.tint) {
            ctx.fillStyle = 'rgba(90,225,255,0.09)';
            ctx.fillRect(ox, oy, size, size);
          }
        }
      });

      ctx.globalAlpha = 1;
      for (var i = 0; i < dead.length; i++) cells.delete(dead[i]);
    }

    function onMove(x, y, e, d, now) {
      if (!last) {
        last = [x, y];
        brush(x, y, now);
        return;
      }
      // 快速移动时插值补几笔，不然只剩断点
      var dist = Math.hypot(x - last[0], y - last[1]);
      var steps = Math.min(6, Math.max(1, Math.round(dist / (GRID * 0.7))));
      for (var i = 1; i <= steps; i++) {
        brush(C.lerp(last[0], x, i / steps), C.lerp(last[1], y, i / steps), now);
      }
      last = [x, y];
    }

    function onDown(x, y) {
      var now = C.now();
      // 单击＝一块更大的方形区域被「降采样」
      for (var gy = -4; gy <= 4; gy++) {
        for (var gx = -4; gx <= 4; gx++) {
          put(Math.floor(x / GRID) + gx, Math.floor(y / GRID) + gy, now);
        }
      }
    }

    var untrack = C.track({ move: onMove, down: onDown, leave: function () { last = null; } });
    var stopRaf = C.raf(frame);
    var offReduced = C.onReduced(teardown);

    function teardown() {
      try { offReduced(); } catch (err) { /* 忽略 */ }
      try { stopRaf(); } catch (err) { /* 忽略 */ }
      try { untrack(); } catch (err) { /* 忽略 */ }
      try { L.dispose(); } catch (err) { /* 忽略 */ }
      cells.clear();
      if (cache.clear) cache.clear();
      S = null;
    }

    S = { teardown: teardown };
    return { destroy: teardown };
  }

  function unmount() {
    if (S && S.teardown) S.teardown();
    S = null;
  }

  window.FX.register('trail', 'pixelate', {
    name: '像素化',
    note: '鼠标扫过的地方碎成 16px 大像素，然后又慢慢拼回去',
    free: true,
    icon: '▩',
  }, { mount: mount, unmount: unmount });
})();
