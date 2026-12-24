/**
 * ui-motion.js —— 列表增删/移动的统一动效
 *
 * 用开源库 @formkit/auto-animate（MIT，2KB）：对一个容器调用一次，
 * 里面子元素的新增、移除、换位就会自动做 FLIP 过渡，不需要改任何渲染逻辑。
 * 库默认尊重 prefers-reduced-motion。
 *
 * 只挂在「子元素会增删」的几处，避免大面积 FLIP 掉帧。
 */
import autoAnimate from '/vendor/auto-animate.min.mjs';

const TARGETS = ['#toasts', '#specialList', '#studentCards'];

let timer = 0;

function wire() {
  for (const sel of TARGETS) {
    document.querySelectorAll(sel).forEach((el) => {
      if (el.dataset.aa) return;
      el.dataset.aa = '1';
      try {
        autoAnimate(el, { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
      } catch {
        /* 单个容器失败不影响其它 */
      }
    });
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(wire, 120);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', schedule, { once: true });
} else {
  schedule();
}

// SPA：路由切换会重建子树，等渲染稳定后再挂一次
window.addEventListener('hashchange', schedule);
function isDecorative(mutations) {
  for (let i = 0; i < mutations.length; i += 1) {
    const m = mutations[i];
    const t = m.target;
    if (t && t.nodeType === 1 && (t.matches('.cz-trail-layer, #cyberParticles') || t.closest('.cz-trail-layer, #cyberParticles'))) {
      continue;
    }
    const total = m.addedNodes.length + m.removedNodes.length;
    if (!total) return false;
    let onlyDeco = true;
    for (let j = 0; j < m.addedNodes.length; j += 1) {
      const n = m.addedNodes[j];
      if (!n || n.nodeType !== 1 || !n.matches('.cz-tr, .mat-sheen, .mat-shard, .cy-particle, #cq4kSweep')) { onlyDeco = false; break; }
    }
    if (onlyDeco) {
      for (let j = 0; j < m.removedNodes.length; j += 1) {
        const n = m.removedNodes[j];
        if (!n || n.nodeType !== 1 || !n.matches('.cz-tr, .mat-sheen, .mat-shard, .cy-particle, #cq4kSweep')) { onlyDeco = false; break; }
      }
    }
    if (!onlyDeco) return false;
  }
  return true;
}

new MutationObserver((mutations) => {
  if (window.CQEnv && window.CQEnv.isDecorativeMutations(mutations)) return;
  if (isDecorative(mutations)) return;
  schedule();
}).observe(document.body, { childList: true, subtree: true });
