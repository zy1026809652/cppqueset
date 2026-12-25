/**
 * ui.js —— 纯 DOM 小工具：选择器、转义、提示条、主题、慢网遮罩、图标
 *
 * 为什么单独一层：上层视图全部用「模板字符串 + innerHTML」来写，
 * 拼 HTML 最快也最容易漏转义。所有动态文本必须先过 esc()，
 * Markdown 必须先过 md().render()（它内部先转义）。这里是唯一出口。
 */

import { GlassKit } from './glasskit.js?v=20261224g';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** 拼 DOM 用的转义。属性值和文本共用一套，宁可多转义。 */
export function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 把毫秒算成人话：940ms / 1.2s，判题结果里到处用 */
export function fmtMs(ms) {
  if (ms === null || ms === undefined || Number.isNaN(Number(ms))) return '—';
  const n = Number(ms);
  if (n < 1000) return `${n}ms`;
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}s`;
}

/** 截断长文本，避免一处 WA 输出把整页撑爆 */
export function clip(text, max = 4000) {
  const s = String(text ?? '');
  if (s.length <= max) return s;
  return `${s.slice(0, max)}\n…（后面还有 ${s.length - max} 个字符，已省略）`;
}

/* --------------------------------------------------------------- 主题切换 */
const THEME_KEY = 'cq:theme';

export function currentTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // 隐私模式下 localStorage 会抛，主题退化成「本次会话有效」，不值得报错
  }
  // 手机浏览器地址栏配色跟着走
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', next === 'light' ? 'light dark' : 'dark light');

  // 通知需要按主题重绘的部分（地图 SVG 的配色是写死的，不会自己跟着 CSS 走）
  try {
    window.dispatchEvent(new CustomEvent('themechange', { detail: next }));
  } catch { /* 老浏览器不支持 CustomEvent 构造就算了 */ }
}

export function initTheme() {
  const MIG_KEY = 'cq:mig-dunhuang-dark-20261210';
  const isValidTheme = (v) => v === 'dark' || v === 'light';
  const domTheme = document.documentElement?.dataset?.theme;
  let saved = null;
  try {
    const existing = localStorage.getItem(THEME_KEY);
    if (!localStorage.getItem(MIG_KEY)) {
      if (!isValidTheme(existing)) localStorage.setItem(THEME_KEY, 'dark');
      localStorage.setItem(MIG_KEY, '1');
    }
    saved = localStorage.getItem(THEME_KEY);
  } catch {
    saved = isValidTheme(domTheme) ? domTheme : null;
  }
  const theme = isValidTheme(saved) ? saved : isValidTheme(domTheme) ? domTheme : 'dark';
  applyTheme(theme);
}

export function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

/* --------------------------------------------------------------- 提示条 */
const MAX_TOASTS = 3;

export function toast(message, kind = 'info', title = '') {
  const box = document.getElementById('toasts');
  if (!box) return;

  // 超过 3 条就把最老的挤掉：机房环境下错误会连发，不能糊满屏幕
  while (box.children.length >= MAX_TOASTS) box.removeChild(box.firstElementChild);

  const el = document.createElement('div');
  el.className = `toast is-${kind}`;
  const head = title || { ok: '成功', bad: '出错了', warn: '注意', info: '提示' }[kind] || '提示';
  el.innerHTML = `<strong>${esc(head)}</strong>${esc(message)}`;
  box.appendChild(el);

  const kill = () => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 200);
  };
  el.addEventListener('click', kill, { once: true });
  setTimeout(kill, kind === 'bad' ? 7000 : 4200);
}

/* --------------------------------------------------------------- 横幅通知 */

/**
 * banner —— 顶部横向通知（加分 / 拿到兑换券 / 通关奖励）
 *
 * 和 toast 的分工：toast 说「发生了什么错」，banner 说「你赚到了什么」。
 * 奖励类信息必须比错误更显眼，所以它从顶部滑下来、带金色图标，
 * 且一次最多 2 条 —— 连刷三题时不会糊住半屏。
 */
export function banner({ title = '', sub = '', icon = '✦', ms = 4600 } = {}) {
  const box = document.getElementById('banners');
  if (!box) return;
  while (box.children.length >= 2) box.removeChild(box.firstElementChild);

  const el = document.createElement('div');
  el.className = 'banner';
  el.innerHTML = `<span class="banner-ico" aria-hidden="true">${esc(icon)}</span>
    <span class="banner-main">
      <span class="banner-title">${esc(title)}</span>
      ${sub ? `<span class="banner-sub">${esc(sub)}</span>` : ''}
    </span>`;

  const kill = () => {
    if (!el.isConnected || el.classList.contains('is-out')) return;
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 300);
  };
  el.addEventListener('click', kill);
  box.appendChild(el);
  /* 圆角与曲线指数跟全站一套走（tokens.css），不再各写各的数 */
  const rootStyle = getComputedStyle(document.documentElement);
  GlassKit.upgrade(el, {
    radius: parseFloat(rootStyle.getPropertyValue('--r-lg')) || 18,
    order: Number(rootStyle.getPropertyValue('--curve-order')) || 4,
  });
  setTimeout(kill, ms);
}

/* --------------------------------------------------------------- 慢网遮罩 */
let veilTimer = null;
let veilShownAt = 0;

export function showVeil(subText) {
  const veil = document.getElementById('veil');
  if (!veil) return;
  const sub = document.getElementById('veil-sub');
  if (subText && sub) sub.textContent = subText;
  veil.hidden = false;
  veilShownAt = Date.now();
  clearTimeout(veilTimer);
}

/**
 * 请求结束后收遮罩：如果遮罩只闪了不到 400ms 就撤，会像页面抽搐。
 * 补足到 400ms 再收，观感稳定。
 */
export function hideVeil() {
  const veil = document.getElementById('veil');
  if (!veil || veil.hidden) return;
  const left = Math.max(0, 400 - (Date.now() - veilShownAt));
  clearTimeout(veilTimer);
  veilTimer = setTimeout(() => { veil.hidden = true; }, left);
}

/* --------------------------------------------------------------- 内联图标 */
/** 图标一律内联 SVG：不占请求、能跟 currentColor 变主题 */
export const ICON = {
  back: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="7" width="2" height="2" fill="currentColor"/><rect x="4" y="5" width="2" height="2" fill="currentColor"/><rect x="4" y="9" width="2" height="2" fill="currentColor"/><rect x="6" y="3" width="2" height="2" fill="currentColor"/><rect x="6" y="11" width="2" height="2" fill="currentColor"/><rect x="8" y="7" width="6" height="2" fill="currentColor"/></svg>`,
  stack: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="4" fill="currentColor"/><rect x="2" y="9" width="12" height="4" fill="currentColor" opacity=".55"/></svg>`,
  split: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="5" height="10" fill="currentColor"/><rect x="9" y="3" width="5" height="10" fill="currentColor" opacity=".55"/></svg>`,
  play: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2" height="10" fill="currentColor"/><rect x="6" y="5" width="2" height="6" fill="currentColor"/><rect x="8" y="6" width="2" height="4" fill="currentColor"/><rect x="10" y="7" width="2" height="2" fill="currentColor"/></svg>`,
  reset: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="8" height="2" fill="currentColor"/><rect x="2" y="5" width="2" height="6" fill="currentColor"/><rect x="12" y="5" width="2" height="6" fill="currentColor"/><rect x="4" y="11" width="8" height="2" fill="currentColor"/><rect x="7" y="6" width="2" height="4" fill="currentColor"/></svg>`,
  lock: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="2" width="1" height="3" fill="currentColor"/><rect x="10" y="2" width="1" height="3" fill="currentColor"/><rect x="6" y="1" width="4" height="1" fill="currentColor"/><rect x="3" y="5" width="10" height="9" fill="currentColor"/><rect x="7" y="8" width="2" height="3" fill="var(--panel)"/></svg>`,
  key: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="6" width="2" height="4" fill="currentColor"/><rect x="4" y="4" width="3" height="8" fill="currentColor"/><rect x="7" y="7" width="7" height="2" fill="currentColor"/><rect x="11" y="9" width="2" height="2" fill="currentColor"/></svg>`,
  check: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="8" width="2" height="2" fill="currentColor"/><rect x="4" y="10" width="2" height="2" fill="currentColor"/><rect x="6" y="8" width="2" height="2" fill="currentColor"/><rect x="8" y="6" width="2" height="2" fill="currentColor"/><rect x="10" y="4" width="4" height="2" fill="currentColor"/></svg>`,
  link: `<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="6" width="2" height="4" fill="currentColor"/><rect x="4" y="4" width="2" height="2" fill="currentColor"/><rect x="4" y="10" width="2" height="2" fill="currentColor"/><rect x="6" y="6" width="4" height="4" fill="currentColor"/><rect x="10" y="4" width="2" height="2" fill="currentColor"/><rect x="10" y="10" width="2" height="2" fill="currentColor"/><rect x="12" y="6" width="2" height="4" fill="currentColor"/></svg>`,
};

/* --------------------------------------------------------------- 零号排演 */
/**
 * 同一屏同一时刻最多一只零号说话（创意 61）。
 * scope='kb' 时只跟知识库页内的零号互斥（创意 70），不跟全站抢。
 * 返回 false 表示这次别冒，直接放弃、不排队补播。
 */
const zeroScopes = new Map();
export function zeroCanSpeak(id, scope = 'global') {
  if (zeroScopes.has(scope)) return false;
  zeroScopes.set(scope, id);
  setTimeout(() => {
    if (zeroScopes.get(scope) === id) zeroScopes.delete(scope);
  }, 3000);
  return true;
}
