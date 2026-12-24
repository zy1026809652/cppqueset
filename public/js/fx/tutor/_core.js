/**
 * _core.js —— 零号外表特效的共享内核
 *
 * 每个特效文件只关心「画什么」，脏活都在这里：
 *   · 建一个 position:fixed 的舞台（z-index 44，低于商城面板 75 / tutor 50 / fb-fab 45）
 *   · 统一收集事件、定时器、rAF，unmount 时一次性清干净
 *   · prefers-reduced-motion 降级：loop() 只画一帧静态画面
 *   · 主题色板、颜色变化监听、右下角安全锚点、关闭按钮
 *
 * 约定：普通 script，不能用 import/export；加载顺序由 index.js 保证。
 */
(function () {
  if (window.FXU) return;

  var Z_BASE = 44; // 低于 .fb-fab(45) / .fb-panel(46) / .tutor(50) / .cz(75) / toast(80)

  var CSS = [
    '.fxu-stage{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:44;contain:strict;',
    '  font-family:var(--font-mono,ui-monospace,Consolas,monospace);',
    '  -webkit-font-smoothing:antialiased;}',
    '.fxu-stage *{box-sizing:border-box;}',
    '.fxu-close{position:absolute;top:64px;right:12px;width:26px;height:26px;padding:0;',
    '  display:grid;place-items:center;pointer-events:auto;cursor:pointer;',
    '  font:600 13px/1 var(--font-ui,sans-serif);',
    '  color:var(--ink-3,#716a9c);background:var(--panel,#0f0d1e);',
    '  border:2px solid var(--line-2,#3d3475);opacity:.55;transition:opacity .12s,color .12s,border-color .12s;}',
    '.fxu-close:hover{opacity:1;color:var(--magenta,#ff2e97);border-color:var(--magenta,#ff2e97);}',
    '.fxu-close:focus-visible{outline:2px solid var(--cyan,#00f0ff);outline-offset:2px;opacity:1;}',
    '.fxu-tag{position:absolute;right:16px;bottom:196px;pointer-events:none;',
    '  font:600 11px/1 var(--font-mono,monospace);letter-spacing:.14em;text-transform:uppercase;',
    '  color:var(--ink-3,#716a9c);opacity:.6;}'
  ].join('\n');

  function ensureCSS() {
    if (document.getElementById('fxu-base-css')) return;
    var s = document.createElement('style');
    s.id = 'fxu-base-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function prefersReduced() {
    if (window.CQFxTier && !window.CQFxTier.getConfig().allowTutorFx) return true;
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var _palCache = null;
  var _palKey = '';
  function invalidatePalette() { _palCache = null; _palKey = ''; }
  window.addEventListener('themechange', invalidatePalette);
  window.addEventListener('skinchanged', invalidatePalette);

  function palette() {
    var root = document.documentElement;
    var gen = window.CQEnv ? window.CQEnv.cssCacheGen : 0;
    var key = (root.dataset.theme || '') + '|' + (root.dataset.skin || '') + '|' + gen;
    if (_palCache && _palKey === key) return _palCache;
    var get;
    if (window.CQEnv && typeof window.CQEnv.getCssVar === 'function') {
      get = window.CQEnv.getCssVar;
    } else {
      var cs = getComputedStyle(root);
      get = function (name, fallback) {
        var v = (cs.getPropertyValue(name) || '').trim();
        return v || fallback;
      };
    }
    _palKey = key;
    _palCache = {
      cyan: get('--cyan', '#00f0ff'),
      magenta: get('--magenta', '#ff2e97'),
      amber: get('--amber', '#ffd166'),
      ok: get('--ok', '#05ffa1'),
      ink: get('--ink', '#ecebff'),
      ink3: get('--ink-3', '#716a9c'),
      panel: get('--panel', '#0f0d1e'),
      panel2: get('--panel-2', '#15122b'),
      line: get('--line-2', '#3d3475'),
      code: get('--code-bg', '#0a0817'),
      dark: root.dataset.theme !== 'light'
    };
    return _palCache;
  }

  function hexA(hex, a) {
    var h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return 'rgba(0,240,255,' + a + ')';
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /** 创建一个受管舞台。返回的对象里的每个注册方法都会在 destroy 时自动撤销。 */
  function stage(opts) {
    ensureCSS();
    opts = opts || {};

    var root = document.createElement('div');
    root.className = 'fxu-stage' + (opts.cls ? ' ' + opts.cls : '');
    root.style.zIndex = String(opts.z == null ? Z_BASE : opts.z);
    document.body.appendChild(root);

    var dead = false;
    var offs = [];
    var timers = new Set();
    var intervals = new Set();
    var canvasScales = [];

    var S = {
      el: root,
      reduced: prefersReduced(),
      palette: palette,
      hexA: hexA,
      clamp: clamp,

      add: function (node, parent) {
        (parent || root).appendChild(node);
        return node;
      },

      on: function (target, type, fn, options) {
        target.addEventListener(type, fn, options);
        offs.push(function () { target.removeEventListener(type, fn, options); });
        return fn;
      },

      timeout: function (fn, ms) {
        var id = setTimeout(function () { timers.delete(id); if (!dead) fn(); }, ms);
        timers.add(id);
        return id;
      },

      interval: function (fn, ms) {
        var id = setInterval(function () { if (!dead) fn(); }, ms);
        intervals.add(id);
        return id;
      },

      /** 动画主循环：按档位与多特效数自动限幅在 30–45fps，避免 165Hz 伴随动画烧光主线程；后台标签停帧。 */
      loop: function (fn, opts) {
        if (S.reduced) {
          try { fn(0, 0); } catch (e) { console.warn('[fx/tutor] static frame failed', e); }
          return;
        }
        var last = performance.now();
        var id = 0;
        var alive = true;
        var maxFps = (opts && opts.maxFps) || 45;
        function minGap() {
          var cfg = window.CQFxTier && typeof window.CQFxTier.getConfig === 'function' ? window.CQFxTier.getConfig() : null;
          var active = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 1;
          var target = (cfg && cfg.fps) ? Math.min(Math.max(24, cfg.fps), maxFps) : maxFps;
          if (active >= 2) target = Math.min(target, 36);
          if (active >= 3) target = Math.min(target, 30);
          return (1000 / target) - 1.2;
        }
        function tick(t) {
          id = 0;
          if (!alive || dead || document.hidden) return;
          var elapsed = t - last;
          if (elapsed < minGap()) {
            id = requestAnimationFrame(tick);
            return;
          }
          var dt = clamp(elapsed, 0, 50);
          last = t;
          try { fn(t, dt); } catch (e) { alive = false; console.warn('[fx/tutor] frame failed', e); }
          if (alive && !dead && !document.hidden) id = requestAnimationFrame(tick);
        }
        function onVis() {
          if (document.hidden) {
            if (id) { cancelAnimationFrame(id); id = 0; }
          } else if (alive && !dead && !id) {
            last = performance.now();
            id = requestAnimationFrame(tick);
          }
        }
        document.addEventListener('visibilitychange', onVis);
        if (!document.hidden) id = requestAnimationFrame(tick);
        offs.push(function () {
          alive = false;
          document.removeEventListener('visibilitychange', onVis);
          if (id) { cancelAnimationFrame(id); id = 0; }
        });
      },

      /** 建一块按智能 DPR 缩放的画布（1.0~1.35×，避免 4K 全屏叠加拖垮带宽）。 */
      canvas: function (w, h, cssClass) {
        var isLow = Boolean(window.CQEnv && window.CQEnv.isLowEndLaptop);
        var active = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 1;
        var cap = isLow ? 1.0 : (active >= 2 ? 1.15 : 1.35);
        var dpr = Math.min(cap, window.devicePixelRatio || 1);
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * dpr));
        c.height = Math.max(1, Math.round(h * dpr));
        c.style.width = w + 'px';
        c.style.height = h + 'px';
        if (cssClass) c.className = cssClass;
        var ctx = c.getContext('2d', { alpha: true }) || c.getContext('2d');
        ctx.scale(dpr, dpr);
        canvasScales.push(ctx);
        return { canvas: c, ctx: ctx, w: w, h: h, dpr: dpr };
      },

      /** 主题切换（data-theme）回调；注册时立刻执行一次。 */
      onTheme: function (fn) {
        var mo = new MutationObserver(function () { try { fn(); } catch (e) { console.warn(e); } });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        offs.push(function () { mo.disconnect(); });
        fn();
      },

      /** 右下角安全锚点：避开 tutor 圆钮(16,16) 与需求箱(16,84)。 */
      anchor: function (w, h, right, bottom) {
        var box = el('div');
        box.style.cssText = 'position:absolute;right:' + (right == null ? 16 : right) + 'px;bottom:' +
          (bottom == null ? 196 : bottom) + 'px;width:' + w + 'px;height:' + h + 'px;pointer-events:none;';
        // 窄屏整块缩小，别糊在题目上
        var fit = function () {
          if (window.innerWidth < 720) {
            box.style.transform = 'scale(.8)';
            box.style.transformOrigin = 'bottom right';
          } else {
            box.style.transform = '';
          }
        };
        fit();
        window.addEventListener('resize', fit, { passive: true });
        offs.push(function () { window.removeEventListener('resize', fit); });
        root.appendChild(box);
        return box;
      },

      /** 可点区域：只有它自己接收指针事件，页面其它地方照常可点。 */
      interactive: function (node) {
        node.style.pointerEvents = 'auto';
        return node;
      },

      /** 右上角小 ✕。默认清空 data-tutor，由 fx-bridge 走正规 unmount。 */
      closeButton: function (label, onClose) {
        var b = el('button', 'fxu-close', '✕');
        b.type = 'button';
        b.title = label || '关掉这个外表';
        b.setAttribute('aria-label', b.title);
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          try { if (typeof onClose === 'function') onClose(); }
          catch (e) { console.warn(e); }
          try { document.documentElement.dataset.tutor = ''; } catch (e) { /* ignore */ }
        });
        root.appendChild(b);
        return b;
      },

      destroy: function () {
        if (dead) return;
        dead = true;
        offs.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
        offs.length = 0;
        timers.forEach(function (id) { clearTimeout(id); });
        timers.clear();
        intervals.forEach(function (id) { clearInterval(id); });
        intervals.clear();
        canvasScales.length = 0;
        root.remove();
      }
    };

    return S;
  }

  /** 鼠标位置（视口坐标），多个特效共用一份。返回 {x,y,vx,vy,speed}。 */
  var mouse = { x: -999, y: -999, px: -999, py: -999, vx: 0, vy: 0, speed: 0, seen: false };
  var mouseBound = false;
  function bindMouse() {
    if (mouseBound) return;
    mouseBound = true;
    function move(e) {
      if (mouse.seen) {
        var dx = e.clientX - mouse.x;
        var dy = e.clientY - mouse.y;
        mouse.vx = dx;
        mouse.vy = dy;
        mouse.speed = Math.sqrt(dx * dx + dy * dy);
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.seen = true;
    }
    window.addEventListener('pointermove', move, { passive: true });
  }

  window.FXU = {
    stage: stage,
    el: el,
    palette: palette,
    hexA: hexA,
    clamp: clamp,
    reduced: prefersReduced,
    mouse: function () { bindMouse(); return mouse; },
    mouseMove: function (e) {
      if (mouse.seen) {
        mouse.vx = e.clientX - mouse.x;
        mouse.vy = e.clientY - mouse.y;
        mouse.speed = Math.sqrt(mouse.vx * mouse.vx + mouse.vy * mouse.vy);
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.seen = true;
    },
    text: function (s, n) {
      s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
      return s.length > n ? s.slice(0, n - 1) + '…' : s;
    }
  };
})();
