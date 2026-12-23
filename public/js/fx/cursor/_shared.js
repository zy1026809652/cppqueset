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
      /* 62：高于 tutor(50) / dock(46)，低于商城遮罩 .cz(75) 与 toast(80) */
      '.fxc-layer{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:62;contain:layout style;}',
      '.fxc-layer *{pointer-events:none;}',
      /* 藏光标；但商城面板和表单控件要还回去，否则用户选不了东西 */
      'html.fx-nocursor,html.fx-nocursor body,html.fx-nocursor body *{cursor:none !important;}',
      'html.fx-nocursor .cz,html.fx-nocursor .cz *,html.fx-nocursor .cz-panel,html.fx-nocursor .cz-panel *{cursor:auto !important;}',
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

  /** 铺满视口的纯背景层不值得做特效 */
  function isBackdrop(el) {
    if (!el || !el.getBoundingClientRect) return true;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const big = r.width * r.height > vw * vh * 0.62;
    if (!big) return false;
    const txt = (el.textContent || '').trim();
    return txt.length < 24;   // 大面积又没有字：当成背景
  }

  /**
   * 指针下第一个可用元素。
   * @param {number} x
   * @param {number} y
   * @param {(el:Element)=>boolean} [accept]
   */
  function pick(x, y, accept) {
    if (!document.elementsFromPoint) return null;
    const list = document.elementsFromPoint(x, y);
    for (let i = 0; i < list.length; i += 1) {
      const el = list[i];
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

  function put(el, saved) {
    if (!el || !saved) return;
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
    return Math.min(2, window.devicePixelRatio || 1);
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
    pick: pick,
    grab: grab,
    put: put,
    clamp: clamp,
    rand: rand,
    dpr: dpr,
    behind: behind,
    PROPS: PROPS,
  };
})();
