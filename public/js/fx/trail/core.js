/**
 * core.js —— 鼠标拖尾特效公共底座（普通 script，无 import/export）
 *
 * 只负责三件事，特效本身不管这些：
 *   1. 全屏 canvas 覆盖层：fixed / pointer-events:none / z-index 9970，随窗口与 dpr 自适应；
 *   2. 指针采样：window 上监听 pointermove，把坐标与位移交给特效；
 *   3. 帧循环：requestAnimationFrame 统一驱动，dt 做了上限截断（切标签页回来不会炸）。
 *
 * 另带一份「动效偏好」守卫：系统开了减少动态效果、或主指针是粗指针（触屏）时
 * C.enabled() 返回 false，各特效 mount 里直接不启动。
 */
(function () {
  if (window.FXTrailCore) return;

  var rm = null;
  var coarse = null;
  try { rm = matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { rm = null; }
  try { coarse = matchMedia('(pointer: coarse)'); } catch (e) { coarse = null; }

  // 运行中被切成「减少动态效果」时，通知所有已挂载特效自行卸载
  var stopHandlers = new Set();
  if (rm && rm.addEventListener) {
    rm.addEventListener('change', function (e) {
      if (!e.matches) return;
      stopHandlers.forEach(function (fn) {
        try { fn(); } catch (err) { /* 单个特效挂掉不影响其他 */ }
      });
    });
  }

  var C = {
    Z: 9970,

    /** 是否允许启动：触屏、减少动效都不启动 */
    enabled: function () {
      if (window.CQFxTier && !window.CQFxTier.getConfig().allowTrailFx) return false;
      if (rm && rm.matches) return false;
      if (coarse && coarse.matches) return false;
      // 双保险：触屏设备有时 media 查询不准，用 maxTouchPoints 再挡一次
      if (navigator.maxTouchPoints > 0 && (coarse === null || coarse.matches)) return false;
      return true;
    },

    /** 注册一个「该停了」的回调，返回取消函数 */
    onReduced: function (fn) {
      stopHandlers.add(fn);
      return function () { stopHandlers.delete(fn); };
    },

    /**
     * 建覆盖层。返回 { canvas, ctx, w, h, dpr, clear(), dispose() }
     * @param {number} [z] 默认 9970，必须 ≤ 9980，别盖住商城和 toast
     */
    layer: function (z) {
      var canvas = document.createElement('canvas');
      canvas.className = 'fx-trail-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      var st = canvas.style;
      st.position = 'fixed';
      st.left = '0';
      st.top = '0';
      st.width = '100%';
      st.height = '100%';
      st.pointerEvents = 'none';
      st.zIndex = String(z || C.Z);
      st.display = 'block';
      st.opacity = '1';
      document.body.appendChild(canvas);

      var ctx = canvas.getContext('2d');
      var api = { canvas: canvas, ctx: ctx, w: 0, h: 0, dpr: 1 };

      function resize() {
        var cfg = window.CQFxTier && typeof window.CQFxTier.getConfig === 'function' ? window.CQFxTier.getConfig() : null;
        var w = Math.max(1, window.innerWidth);
        var h = Math.max(1, window.innerHeight);
        var dpr = cfg && cfg.superRes4K
          ? Math.min(3840 / Math.max(w, h), 3.0)
          : Math.min(window.devicePixelRatio || 1, (cfg && cfg.dprCap) || 2);
        api.w = w; api.h = h; api.dpr = dpr;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', resize);
      window.addEventListener('fx-tier-change', resize);

      api.clear = function () { ctx.clearRect(0, 0, api.w, api.h); };
      api.dispose = function () {
        window.removeEventListener('resize', resize);
        window.removeEventListener('orientationchange', resize);
        window.removeEventListener('fx-tier-change', resize);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      };
      return api;
    },

    /**
     * 指针采样。只在 pointermove 里记录，不做任何绘制。
     * @param {{move?:Function, down?:Function, up?:Function, leave?:Function}} o
     *        move(x, y, event, distThisEvent)
     * @returns {Function} dispose
     */
    track: function (o) {
      o = o || {};
      var last = null;
      var lastT = 0;

      function onMove(e) {
        if (e.pointerType === 'touch') { last = null; return; }
        var x = e.clientX, y = e.clientY;
        var d = last ? Math.hypot(x - last[0], y - last[1]) : 0;
        last = [x, y];
        lastT = C.now();
        if (o.move) o.move(x, y, e, d, lastT);
      }
      function onDown(e) {
        if (e.pointerType === 'touch') return;
        last = [e.clientX, e.clientY];
        if (o.down) o.down(e.clientX, e.clientY, e);
      }
      function onUp(e) { if (o.up) o.up(e); }
      function onOut() {
        last = null;
        if (o.leave) o.leave(C.now());
      }
      function onVis() { if (document.hidden) onOut(); }

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      window.addEventListener('pointerup', onUp, { passive: true });
      window.addEventListener('blur', onOut);
      document.addEventListener('mouseleave', onOut);
      document.addEventListener('visibilitychange', onVis);

      return function dispose() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('blur', onOut);
        document.removeEventListener('mouseleave', onOut);
        document.removeEventListener('visibilitychange', onVis);
      };
    },

    /**
     * 帧循环。回调签名 fn(dtMs, nowMs)。
     * dt 截断到 50ms：页面切回来不会一次性跳一大步。
     * @returns {Function} 取消函数
     */
    raf: function (fn) {
      var id = 0;
      var prev = C.now();
      var lastDraw = prev;
      var alive = true;
      function tick(now) {
        if (!alive) return;
        var fps = (window.CQFxTier && window.CQFxTier.getConfig().fps) || 60;
        var gap = fps >= 100 ? 0 : (fps >= 55 ? 16 : Math.max(16, Math.round(1000 / Math.max(12, fps))));
        if (!gap || now - lastDraw >= gap) {
          var dt = Math.min(50, Math.max(0, now - prev));
          prev = now;
          lastDraw = now;
          try { fn(dt, now); } catch (err) { /* 单帧出错不打断循环 */ }
        }
        id = window.requestAnimationFrame(tick);
      }
      id = window.requestAnimationFrame(tick);
      return function stop() {
        alive = false;
        if (id) window.cancelAnimationFrame(id);
      };
    },
  };

  /* ---------- 小工具 ---------- */
  C.now = function () {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  };
  C.rnd = function (a, b) {
    if (a === undefined) return Math.random();
    if (b === undefined) return Math.random() * a;
    return a + Math.random() * (b - a);
  };
  C.rndi = function (a, b) { return Math.floor(C.rnd(a, b + 1)); };
  C.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  C.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  C.lerp = function (a, b, k) { return a + (b - a) * k; };
  C.hsla = function (h, s, l, a) {
    return 'hsla(' + ((h % 360) + 360) % 360 + ',' + s + '%,' + l + '%,' + a + ')';
  };
  /** 读一个 CSS 变量，读不到就用兜底色 */
  C.cssVar = function (name, fallback) {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue(name);
      v = (v || '').trim();
      return v || fallback;
    } catch (e) { return fallback; }
  };
  /** #rgb / #rrggbb 是否偏亮（用来决定用深色还是浅色墨/粉） */
  C.isLight = function (color) {
    var h = String(color || '').trim();
    var m = h.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return false;
    var hex = m[1];
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var r = parseInt(hex.substr(0, 2), 16);
    var g = parseInt(hex.substr(2, 2), 16);
    var b = parseInt(hex.substr(4, 2), 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) > 150;
  };
  /** 页面底色是否偏亮 */
  C.pageIsLight = function () {
    return C.isLight(C.cssVar('--bg', C.cssVar('--panel', '#0d1020')));
  };

  /** 圆角矩形轨迹点是否在视口内（画布外的点直接跳过） */
  C.onScreen = function (x, y, pad) {
    pad = pad || 80;
    return x > -pad && y > -pad && x < window.innerWidth + pad && y < window.innerHeight + pad;
  };

  window.FXTrailCore = C;
})();
