/**
 * poop.js —— 「💩 大便糊屏」光标（付费外观）
 *
 * 规则：鼠标走到哪，💩 就撒到哪——每 60ms 在鼠标位置糊一个，大小、角度、
 * 透明度随机，走得越多糊得越满。粒子层 pointer-events: none，不挡任何点击；
 * 超过 600 个就丢最早的，避免内存无限涨。刷新页面即复原。
 */
(function () {
  'use strict';

  let active = false;
  let bound = false;
  let layer = null;
  let last = 0;
  let count = 0;

  const COOLDOWN = 60;    // 采样间隔 ms
  const MAX = 600;        // 最多同时糊在屏上的💩数量
  const first = [];

  function ensureLayer() {
    if (layer) return;
    layer = document.createElement('div');
    layer.className = 'poop-layer vacuum-keep';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }

  function onMove(e) {
    if (!active || !layer) return;
    const now = performance.now();
    if (now - last < COOLDOWN) return;
    last = now;

    const s = document.createElement('span');
    s.className = 'poop';
    s.textContent = '💩';
    const size = 20 + Math.round(Math.random() * 42);          // 20~62px
    const rot = Math.round(Math.random() * 360);
    s.style.cssText =
      'position:absolute;' +
      'left:' + (e.clientX - size / 2 + (Math.random() * 14 - 7)).toFixed(0) + 'px;' +
      'top:' + (e.clientY - size / 2 + (Math.random() * 14 - 7)).toFixed(0) + 'px;' +
      'font-size:' + size + 'px;' +
      'line-height:1;' +
      'transform:rotate(' + rot + 'deg);' +
      'opacity:' + (0.62 + Math.random() * 0.38).toFixed(2) + ';';

    layer.appendChild(s);
    first.push(s);
    count += 1;

    if (count > MAX) {
      const old = first.shift();
      if (old && old.parentNode) old.remove();
      count -= 1;
    }
  }

  function init() {
    if (active) return;
    active = true;
    ensureLayer();
    if (!bound) {
      document.addEventListener('pointermove', onMove, { passive: true });
      bound = true;
    }
  }

  function destroy() {
    // 故意什么都不做：这个外观一旦开启就没有「退出」这回事，
    // 切光标、关面板都拦不住，唯一恢复方式是刷新页面。
    // （粒子层 pointer-events:none，点击不受影响，就是没法不糊。）
  }

  window.PoopCursor = { init, destroy, clear: () => { if (layer) layer.innerHTML = ''; count = 0; first.length = 0; } };

  // 自启动：不依赖 apply() 的调用链（和吸尘器同一个坑，同一个补法）
  try {
    const saved = JSON.parse(localStorage.getItem('cq:custom') || '{}');
    if (saved.cursor === 'poop') init();
  } catch { /* 隐私模式读不到就算了 */ }
})();
