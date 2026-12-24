/**
 * _shared.js —— 光标特效公用底座
 *
 * 只做五件事，别在这里堆特效：
 *   1. 能力检测（reduce-motion / 触屏）
 *   2. 注入全局底座 CSS（图层、隐藏原生光标、input 例外）
 *   3. 建/拆全屏覆盖层
 *   4. 隐藏 / 恢复原生光标（引用计数，两个特效抢着用也不会互相拆台）
 *   5. 命中测试：拿到指针下面那个「值得动」的元素
 *
 * 依赖：window.FX（fx-bridge.js）已加载。本文件必须排在特效之前。
 */
(function () {
  'use strict';
  if (window.FXCursorUtil) return;

  const BASE_ID = 'fxc-base-css';
  let hideCount = 0;

  /* ------------------------------------------------------------ 能力检测 */

  function canRun() {
    if (!document.body) return false;
    if (!window.FX) return false;
    if (window.CQFxTier && !window.CQFxTier.getConfig().allowCursorFx) return false;
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      if (window.matchMedia('(pointer: coarse)').matches) return false;
    } catch (err) {
      /* 没有 matchMedia 的浏览器当桌面端处理 */
    }
    return true;
  }

  /* ------------------------------------------------------------ 样式 */

  function injectBase() {
    if (document.getElementById(BASE_ID)) return;
    const st = document.createElement('style');
    st.id = BASE_ID;
    st.textContent = [
      /* 62：高于 tutor(50) / dock(46)，低于商城遮罩 .cz(75) 与 toast(80)；strict 隔离防止内部变更波及整页重排 */
      '.fxc-layer{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:62;contain:strict;}',
      '.fxc-layer *{pointer-events:none;}',
      /* 藏光标：利用 cursor 属性天然继承，摒弃 body * 全站通配重算炸弹，仅覆盖自带 pointer 的交互标签 */
      'html.fx-nocursor,html.fx-nocursor body,html.fx-nocursor a,html.fx-nocursor button,html.fx-nocursor [role="button"],html.fx-nocursor .btn,html.fx-nocursor .kb-card,html.fx-nocursor .level-card,html.fx-nocursor summary,html.fx-nocursor label{cursor:none !important;}',
      'html.fx-nocursor .cz,html.fx-nocursor .cz button,html.fx-nocursor .cz a,html.fx-nocursor .cz input,html.fx-nocursor .cz-panel{cursor:auto !important;}',
      'html.fx-nocursor input,html.fx-nocursor textarea,html.fx-nocursor select,html.fx-nocursor [contenteditable]{cursor:auto !important;}',
      '@media (prefers-reduced-motion: reduce){.fxc-layer{display:none !important;}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function styleOnce(id, css) {
    let st = document.getElementById(id);
    if (!st) {
      st = document.createElement('style');
      st.id = id;
      (document.head || document.documentElement).appendChild(st);
    }
    if (css != null) st.textContent = css;
    return st;
  }

  function dropStyle(id) {
    const st = document.getElementById(id);
    if (st && st.parentNode) st.parentNode.removeChild(st);
  }

  /* ------------------------------------------------------------ 图层 */

  function layer(name) {
    const el = document.createElement('div');
    el.className = 'fxc-layer fxc-' + name;
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    return el;
  }

  function kill(el) {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  /* ------------------------------------------------------------ 光标 */

  function hideCursor() {
    hideCount += 1;
    injectBase();
    document.documentElement.classList.add('fx-nocursor');
  }

  function showCursor() {
    hideCount = Math.max(0, hideCount - 1);
    if (!hideCount) document.documentElement.classList.remove('fx-nocursor');
  }

  /* ------------------------------------------------------------ 命中测试 */

  const TAGS_SKIP = { HTML: 1, BODY: 1, HEAD: 1, SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, TITLE: 1, NOSCRIPT: 1 };

  function skip(el) {
    if (!el || el.nodeType !== 1) return true;
    if (TAGS_SKIP[el.tagName]) return true;
    if (el.classList) {
      if (el.classList.contains('fxc-layer') || el.classList.contains('fxc-laser-half')) return true;
      if (el.classList.contains('cz') || el.classList.contains('cz-veil')) return true;
    }
    if (el.closest && el.closest('.cz, .cz-panel, .fxc-layer, #fxc-stamp-layer')) return true;
    return false;
  }

  /** 有界 O(24) 文本探测：最多扫到 24 个非空字符即停止，杜绝拼接整棵 50KB DOM 子树 textContent */
  function hasTextAtLeast(el, minChars) {
    let count = 0;
    const stack = [el];
    let visited = 0;
    while (stack.length && visited < 64) {
      const node = stack.pop();
      visited += 1;
      if (node.nodeType === 3) {
        const s = node.nodeValue || '';
        for (let i = 0; i < s.length; i += 1) {
          if (s.charCodeAt(i) > 32) {
            count += 1;
            if (count >= minChars) return true;
          }
        }
      } else if (node.nodeType === 1) {
        const kids = node.childNodes;
        for (let i = kids.length - 1; i >= 0; i -= 1) stack.push(kids[i]);
      }
    }
    return count >= minChars;
  }

  /** 铺满视口的纯背景层不值得做特效 */
  function isBackdrop(el) {
    if (!el || !el.getBoundingClientRect) return true;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const big = r.width * r.height > vw * vh * 0.62;
    if (!big) return false;
    return !hasTextAtLeast(el, 24);   // 大面积又没有字：当成背景
  }

  // 原始 elementsFromPoint 命中栈时空缓存（45ms / 10px 内复用，大幅降低高频 HitTest 回流开销）
  let _stackT = 0;
  let _stackX = -9999;
  let _stackY = -9999;
  let _stackList = null;

  function elementsAtCached(x, y) {
    const now = performance.now();
    if (_stackList && now - _stackT < 45 && Math.abs(x - _stackX) + Math.abs(y - _stackY) <= 10) {
      return _stackList;
    }
    _stackT = now;
    _stackX = x;
    _stackY = y;
    _stackList = document.elementsFromPoint(x, y);
    return _stackList;
  }

  /**
   * 指针下第一个可用元素。
   * @param {number} x
   * @param {number} y
   * @param {(el:Element)=>boolean} [accept]
   */
  function pick(x, y, accept) {
    if (!document.elementsFromPoint) return null;
    const list = elementsAtCached(x, y);
    for (let i = 0; i < list.length; i += 1) {
      const el = list[i];
      if (!el || !el.isConnected) continue;
      if (skip(el)) continue;
      if (isBackdrop(el)) continue;
      if (accept && !accept(el)) continue;
      return el;
    }
    return null;
  }

  /* ------------------------------------------------------------ 样式快照 */

  const PROPS = ['transform', 'transition', 'filter', 'willChange', 'transformOrigin', 'clipPath', 'borderRadius', 'opacity', 'zIndex', 'position', 'mixBlendMode'];

  function grab(el, props) {
    const list = props || PROPS;
    const out = {};
    for (let i = 0; i < list.length; i += 1) out[list[i]] = el.style[list[i]];
    return out;
  }

  function setTransform(el, tr) {
    if (!el) return;
    if (!tr) { clearTransform(el); return; }
    if (el.__fxcLastTr === tr) return;
    el.__fxcLastTr = tr;
    el.style.transform = tr;
  }

  function clearTransform(el) {
    if (!el) return;
    var anim = el.__fxcAnim;
    if (anim) {
      try { anim.cancel(); } catch (e) {}
      el.__fxcAnim = null;
    }
    el.__fxcLastTr = '';
    if (el.style.transform) el.style.transform = '';
  }

  function put(el, saved) {
    if (!el) return;
    clearTransform(el);
    if (!saved) return;
    Object.keys(saved).forEach((k) => { el.style[k] = saved[k]; });
  }

  /* ------------------------------------------------------------ 小工具 */

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function dpr() {
    const active = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 1;
    const isLow = Boolean(window.CQEnv && window.CQEnv.isLowEndLaptop);
    const cap = isLow ? 1.0 : (active >= 2 ? 1.2 : 1.35);
    return Math.min(cap, window.devicePixelRatio || 1);
  }

  /** 目标帧间隔（ms）：在高刷屏(120/165Hz)下把光标插件稳定限幅在 45~60fps，避免空烧 CPU */
  function frameIntervalMs(maxFps) {
    const cfg = (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function') ? window.CQFxTier.getConfig() : null;
    const active = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 1;
    let target = (cfg && cfg.fps) ? Math.min(cfg.fps, maxFps || 60) : (maxFps || 60);
    if (target < 24) target = 24;
    if (active >= 3) target = Math.min(target, 45);
    return 1000 / target;
  }

  function behind(el, other) {
    // 元素是否包含另一个元素（命中测试常拿到最内层）
    return el !== other && el.contains(other);
  }

  window.FXCursorUtil = {
    canRun: canRun,
    injectBase: injectBase,
    styleOnce: styleOnce,
    dropStyle: dropStyle,
    layer: layer,
    kill: kill,
    hideCursor: hideCursor,
    showCursor: showCursor,
    skip: skip,
    isBackdrop: isBackdrop,
    elementsAt: elementsAtCached,
    pick: pick,
    grab: grab,
    put: put,
    setTransform: setTransform,
    clearTransform: clearTransform,
    clamp: clamp,
    rand: rand,
    dpr: dpr,
    frameIntervalMs: frameIntervalMs,
    behind: behind,
    PROPS: PROPS,
  };
})();
