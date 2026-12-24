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
      st.contain = 'strict';
      document.body.appendChild(canvas);

      var ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) ctx = canvas.getContext('2d');
      var api = { canvas: canvas, ctx: ctx, w: 0, h: 0, dpr: 1, _clean: true };

      function resize() {
        var cfg = window.CQFxTier && typeof window.CQFxTier.getConfig === 'function' ? window.CQFxTier.getConfig() : null;
        var w = Math.max(1, window.innerWidth);
        var h = Math.max(1, window.innerHeight);
        var isLowLaptop = Boolean(window.CQEnv && window.CQEnv.isLowEndLaptop);
        var active = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 1;
        // 粒子/柔光拖尾在 1.0~1.35x DPR 下视觉完全一致，可减少 2.5~4 倍 GPU 像素填充与清屏带宽
        var cap = isLowLaptop ? 1.0 : (active >= 2 ? 1.15 : ((cfg && cfg.superRes4K) ? 1.5 : 1.25));
        var dpr = Math.min(window.devicePixelRatio || 1, cap);
        api.w = w; api.h = h; api.dpr = dpr;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        api._clean = true;
      }
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', resize);
      window.addEventListener('fx-tier-change', resize);
      window.addEventListener('fx-active-change', resize);

      api.clear = function () { ctx.clearRect(0, 0, api.w, api.h); };
      api.dispose = function () {
        window.removeEventListener('resize', resize);
        window.removeEventListener('orientationchange', resize);
        window.removeEventListener('fx-tier-change', resize);
        window.removeEventListener('fx-active-change', resize);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      };
      return api;
    },

    _lastInputAt: 0,
    _wakeFns: new Set(),
    _wake: function () {
      C._lastInputAt = C.now();
      C._wakeFns.forEach(function (fn) { try { fn(); } catch (e) {} });
    },

    /**
     * 指针采样。只在 pointermove 里记录，不做任何绘制，并唤醒休眠的拖尾 rAF。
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
        C._wake();
        if (o.move) o.move(x, y, e, d, lastT);
      }
      function onDown(e) {
        if (e.pointerType === 'touch') return;
        last = [e.clientX, e.clientY];
        C._wake();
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
     * 帧循环：按当前档位与并行特效数智能限幅（30–60fps，杜绝 165Hz 空烧 CPU/GPU），
     * 切后台立即停帧，静止超过 1.8s 自动休眠 0% CPU/GPU，下一次指针移动/点击立即唤醒。
     */
    raf: function (fn, opts) {
      var id = 0;
      var prev = C.now();
      var alive = true;
      var idleSleepMs = (opts && opts.idleSleepMs) || 1800;
      var maxFpsOpt = (opts && opts.maxFps) || 60;
      function minInterval() {
        var cfg = window.CQFxTier && typeof window.CQFxTier.getConfig === 'function' ? window.CQFxTier.getConfig() : null;
        var active = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 1;
        var target = (cfg && cfg.fps) ? Math.min(Math.max(24, cfg.fps), maxFpsOpt) : maxFpsOpt;
        if (active >= 3) target = Math.min(target, 45);
        return (1000 / target) - 1.2;
      }
      var wake = function () {
        if (!alive || id || document.hidden) return;
        prev = C.now();
        id = window.requestAnimationFrame(tick);
      };
      var onVis = function () {
        if (document.hidden) {
          if (id) { window.cancelAnimationFrame(id); id = 0; }
        } else if (alive && C._lastInputAt > 0 && C.now() - C._lastInputAt <= idleSleepMs) {
          wake();
        }
      };
      C._wakeFns.add(wake);
      document.addEventListener('visibilitychange', onVis);
      function tick(now) {
        id = 0;
        if (!alive || document.hidden) return;
        if (C._lastInputAt > 0 && now - C._lastInputAt > idleSleepMs) {
          return; // 彻底休眠：等待 pointermove/pointerdown 唤醒
        }
        var elapsed = now - prev;
        if (elapsed < minInterval()) {
          id = window.requestAnimationFrame(tick);
          return;
        }
        var dt = Math.min(50, Math.max(0, elapsed));
        prev = now;
        try { fn(dt, now); } catch (err) { /* 单帧出错不打断循环 */ }
        id = window.requestAnimationFrame(tick);
      }
      if (!C._lastInputAt) C._lastInputAt = prev;
      if (!document.hidden) id = window.requestAnimationFrame(tick);
      return function stop() {
        alive = false;
        C._wakeFns.delete(wake);
        document.removeEventListener('visibilitychange', onVis);
        if (id) { window.cancelAnimationFrame(id); id = 0; }
      };
    },

    /** 零 shadowBlur 柔和加色辉光：2 层半透明粗描边/填充，比 Canvas shadowBlur 快 10–30× */
    drawSoftGlow: function (ctx, drawPathFn, color, blurRadius, alpha, isStroke) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (isStroke) {
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = (alpha || 0.25) * 0.42;
        ctx.lineWidth = Math.max(2, blurRadius * 1.15);
        drawPathFn();
        ctx.stroke();
        ctx.globalAlpha = (alpha || 0.25) * 0.65;
        ctx.lineWidth = Math.max(1.2, blurRadius * 0.48);
        drawPathFn();
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.globalAlpha = (alpha || 0.25) * 0.45;
        ctx.lineWidth = Math.max(2, blurRadius * 1.0);
        drawPathFn();
        ctx.stroke();
        ctx.globalAlpha = (alpha || 0.25) * 0.65;
        ctx.lineWidth = Math.max(1.2, blurRadius * 0.42);
        drawPathFn();
        ctx.stroke();
        ctx.fill();
      }
      ctx.restore();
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
  /** 读一个 CSS 变量（优先命中 CQEnv 缓存，零高频 getComputedStyle 回流） */
  var _varCache = Object.create(null);
  var _lightCache = null;
  function _resetVarCache() { _varCache = Object.create(null); _lightCache = null; }
  window.addEventListener('themechange', _resetVarCache);
  window.addEventListener('skinchanged', _resetVarCache);
  C.cssVar = function (name, fallback) {
    if (window.CQEnv && typeof window.CQEnv.getCssVar === 'function') {
      return window.CQEnv.getCssVar(name, fallback);
    }
    if (Object.prototype.hasOwnProperty.call(_varCache, name)) return _varCache[name] || fallback;
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue(name);
      v = (v || '').trim();
      _varCache[name] = v;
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
  /** 页面底色是否偏亮（带主题/皮肤缓存） */
  C.pageIsLight = function () {
    if (_lightCache !== null) return _lightCache;
    _lightCache = C.isLight(C.cssVar('--bg', C.cssVar('--panel', '#0d1020')));
    return _lightCache;
  };

  /** 圆角矩形轨迹点是否在视口内（画布外的点直接跳过） */
  C.onScreen = function (x, y, pad) {
    pad = pad || 80;
    return x > -pad && y > -pad && x < window.innerWidth + pad && y < window.innerHeight + pad;
  };

  window.FXTrailCore = C;
})();
