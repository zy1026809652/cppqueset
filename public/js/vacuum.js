/**
 * vacuum.js —— 已下线（强制清理兜底桩）
 *
 * 「吸尘器」光标已全站强制移除。保留此极简脚本仅用于兼容可能仍缓存旧版
 * index.html 的浏览器：一旦加载，立即把本地配置里的 vacuum 重置回 default，
 * 并还原页面上任何残留的 [data-vacuum] 样式。
 */
(function () {
  'use strict';

  function restore() {
    document.querySelectorAll('[data-vacuum], [data-vacuum-gone]').forEach((el) => {
      el.style.transition = '';
      el.style.transform = '';
      el.style.opacity = '';
      el.style.filter = '';
      el.style.pointerEvents = '';
      delete el.dataset.vacuum;
      delete el.dataset.vacuumGone;
    });
  }

  try {
    const raw = JSON.parse(localStorage.getItem('cq:custom') || '{}');
    if (raw && raw.cursor === 'vacuum') {
      raw.cursor = 'default';
      localStorage.setItem('cq:custom', JSON.stringify(raw));
    }
    if (document.documentElement && document.documentElement.dataset.cursor === 'vacuum') {
      document.documentElement.dataset.cursor = 'default';
    }
  } catch { /* 隐私模式忽略 */ }

  restore();

  const noop = function () {};
  window.VacuumCursor = { init: noop, destroy: restore, restore };
})();
