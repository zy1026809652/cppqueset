/**
 * kb-drawer.js —— 关卡页不跳走的「先听这一段」抽屉
 *
 * 创意 22：关卡页题面下部给一条回知识库的路；
 * 创意 38：失败结果卡上按错因再给一条。
 * 两个入口共用同一个抽屉：不改 hash 路由、不动编辑器草稿、不打断评测态。
 *
 * 只在学生主动点开时才发一次现成的 GET /api/knowledge/:slug；
 * 故事正文用 md.js 的既有渲染器（先转义再白名单，和知识库页同一套安全模型）。
 */

import { api } from './api.js';
import { esc } from './ui.js';
import { render as md } from './md.js?v=20261223l';
import { sfx } from './sound.js';

let openEl = null;
let lastFocus = null;
let seq = 0;

function onKey(e) {
  if (e.key === 'Escape') {
    e.stopPropagation();
    closeDrawer();
    return;
  }
  if (e.key !== 'Tab' || !openEl) return;
  /* 焦点圈在抽屉里：关掉后回到原来那个链接，不把学生丢到页面顶上 */
  const focusables = Array.from(
    openEl.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ).filter((n) => n.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

export function closeDrawer(instant = false) {
  if (!openEl) return;
  const el = openEl;
  openEl = null;
  document.removeEventListener('keydown', onKey, true);
  el.classList.remove('is-open');
  window.setTimeout(() => el.remove(), instant ? 0 : 200);
  if (lastFocus && typeof lastFocus.focus === 'function') {
    try { lastFocus.focus({ preventScroll: true }); } catch { /* 旧浏览器忽略 */ }
  }
  lastFocus = null;
}

/**
 * @param {string} slug     知识库篇目 slug
 * @param {object} opts     { title?: 打开前先显示的名字 }
 */
export function openKbDrawer(slug, opts = {}) {
  if (!slug) return;
  closeDrawer(true);
  lastFocus = document.activeElement;

  const titleId = 'kbd-title-' + (++seq);
  const el = document.createElement('div');
  el.className = 'kbd';
  el.innerHTML = `
    <div class="kbd-mask" data-kbd-close></div>
    <aside class="kbd-panel" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      <header class="kbd-head">
        <span class="kbd-kicker">知识库 · 先听这一段</span>
        <h3 class="kbd-title" id="${titleId}">${esc(opts.title || '正在翻那一段…')}</h3>
        <button type="button" class="kbd-x" data-kbd-close aria-label="关掉，回到这一关">×</button>
      </header>
      <div class="kbd-body">
        <p class="kbd-loading">正在翻知识库…</p>
      </div>
      <footer class="kbd-foot">
        <span class="kbd-note">看完回来接着写，草稿和评测都没动。</span>
        <a class="kbd-full" href="#/knowledge/${encodeURIComponent(slug)}">在知识库里打开全文</a>
        <button type="button" class="btn btn-primary btn-sm" data-kbd-close>回到这一关</button>
      </footer>
    </aside>`;

  document.body.appendChild(el);
  openEl = el;
  document.addEventListener('keydown', onKey, true);
  requestAnimationFrame(() => el.classList.add('is-open'));
  sfx.tick();
  try { el.querySelector('.kbd-x').focus({ preventScroll: true }); } catch { /* 忽略 */ }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-kbd-close]')) {
      e.preventDefault();
      sfx.tick();
      closeDrawer();
      return;
    }
    /* 「在知识库里打开全文」：正常跳转，只把抽屉收掉 */
    if (e.target.closest('.kbd-full')) closeDrawer(true);
  });

  api.get(`/api/knowledge/${encodeURIComponent(slug)}`, { slowNotice: false })
    .then((data) => {
      if (openEl !== el) return;               // 已经关掉/换了另一篇
      const point = (data && data.point) || {};
      el.querySelector('.kbd-title').textContent = point.title || '这一段';
      el.querySelector('.kbd-body').innerHTML = `
        ${point.hook ? `<div class="kb-sticky-note"><span class="kb-sticky-label">📌 一句话记住它</span><p class="kb-sticky-text">${esc(point.hook)}</p></div>` : ''}
        <div class="kb-story">${md(point.storyMd || '')}</div>
        <p class="kbd-tail">这段讲的是你正在卡的这个地方，看完回来接着写。</p>`;
      el.querySelector('.kbd-body').scrollTop = 0;
    })
    .catch(() => {
      if (openEl !== el) return;
      el.querySelector('.kbd-title').textContent = '先接着做这题';
      el.querySelector('.kbd-body').innerHTML =
        '<p class="kbd-empty">这段故事暂时打不开，先接着做这题。</p>';
    });
}
