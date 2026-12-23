/**
 * vacuum.js —— 「吸尘器」光标（免费）
 *
 * 规则只有一条：鼠标走到哪，路过的元素就被一点点吸进去——
 * 每次经过 +14% 进度，位移朝向光标、缩小、旋转、淡出，吸满就彻底消失。
 * 状态全在 DOM 内联样式里，没有任何恢复入口：想找回界面，刷新页面。
 *
 * 保护名单：商城抽屉、toast、黑洞层这些系统层不吸（吸了就关不掉商城了）；
 * 面积超过 40 万平方像素的容器也不吸，避免一杆子把整个页面端走。
 */
(function () {
  'use strict';

  let active = false;
  let last = 0;
  let bound = false;

  const STEP = 0.14;        // 每次经过的吸取进度
  const COOLDOWN = 70;      // 采样间隔 ms
  const MAX_AREA = 400000;  // 超过这个面积的容器不吸

  function isProtected(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el === document.documentElement || el === document.body) return true;
    if (document.body && (document.body.classList.contains('admin') || document.body.classList.contains('admin-mode'))) return true;
    if (el.closest && el.closest('.cz, .toasts, .cz-bh, .vacuum-keep')) return true;
    return false;
  }

  function step(el, x, y) {
    if (el.dataset.vacuumGone === '1') return;

    let p = Number(el.dataset.vacuum || 0);
    p = Math.min(1, p + STEP);
    el.dataset.vacuum = String(p);

    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = x - cx;
    const dy = y - cy;

    // 位移朝光标、逐渐缩小并旋转、透明度跟着掉 —— 像被吸进管子里
    el.style.transition = 'transform .4s ease-in, opacity .4s ease-in, filter .4s ease-in';
    el.style.transform =
      'translate(' + (dx * p * 0.9).toFixed(1) + 'px,' + (dy * p * 0.9).toFixed(1) + 'px)' +
      ' scale(' + Math.max(0.02, 1 - p * 0.9).toFixed(3) + ')' +
      ' rotate(' + (p * 55).toFixed(1) + 'deg)';
    el.style.opacity = (1 - p * 0.96).toFixed(2);
    el.style.filter = 'blur(' + (p * 3).toFixed(1) + 'px)';

    if (p >= 1) {
      el.dataset.vacuumGone = '1';
      el.style.pointerEvents = 'none';
    }
  }

  function onMove(e) {
    if (!active) return;
    const now = performance.now();
    if (now - last < COOLDOWN) return;
    last = now;

    const x = e.clientX;
    const y = e.clientY;

    // elementsFromPoint 返回鼠标点上的整条元素栈，从最顶层的字到最外层的容器
    const stack = document.elementsFromPoint(x, y) || [];
    for (const el of stack) {
      if (isProtected(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height > MAX_AREA) continue;
      step(el, x, y);
    }
  }

  function init() {
    if (active) return;
    active = true;
    if (!bound) {
      document.addEventListener('pointermove', onMove, { passive: true });
      bound = true;
    }
  }

  function restore() {
    document.querySelectorAll('[data-vacuum]').forEach((el) => {
      el.style.transition = '';
      el.style.transform = '';
      el.style.opacity = '';
      el.style.filter = '';
      el.style.pointerEvents = '';
      delete el.dataset.vacuum;
      delete el.dataset.vacuumGone;
    });
  }

  function destroy() {
    active = false;
    restore();
  }

  window.VacuumCursor = { init, destroy, restore };

  // 自启动：不依赖 apply() 的调用链。用户存了 vacuum 就直接开吸，
  // 之后再由 applyCursorRule 在切换外观时 destroy/重新 init。
  try {
    const saved = JSON.parse(localStorage.getItem('cq:custom') || '{}');
    if (saved.cursor === 'vacuum') init();
  } catch { /* 隐私模式读不到就算了 */ }
})();
