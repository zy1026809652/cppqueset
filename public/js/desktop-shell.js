/* ==========================================================================
 * desktop-shell.js —— 桌面外壳（批 D）的行为层
 *
 * 所有者：外壳代理。只允许改这个文件与 desktop-shell.css。
 * 入口：index.html 里以 type="module" 在 app.js 之后加载，DOM 已就绪。
 *
 * 职责：菜单栏下拉、窗口（标题栏 + 工具栏 + 红黄绿真按钮）、
 *       侧边栏（分组 / 选中胶囊 / 计数 / 整隐整现）、Dock（自动隐藏 / 邻近放大 / 指示点）。
 * 约束：
 *   - 一律用中性名（文件 / 浏览器 / 应用 / 作品集），禁止商标词。
 *   - 动效只用 tokens.css 里的 --spring-* 弹簧曲线。
 *   - 尊重 prefers-reduced-motion 与 html[data-perf] 弱机降级。
 *   - 不改动 app.js / 其它现有模块；需要联动时监听 hashchange、themechange 等既有事件。
 *
 * 「增强不是依赖」：本模块任何一步失败都只是没有外壳，页面照常可用。
 * 菜单项只做真功能 —— 全部通过点击页面上已有的真实控件（#btn-theme / #font-ctl /
 * .tutor-fab / .fb-fab / #btn-logout …）或改 hash 来触发，不另写一套假逻辑。
 * ========================================================================== */

import { sfx } from './sound.js';
import { currentUser } from './auth.js';
import { toast, applyTheme, currentTheme } from './ui.js';
import { applyThemeReveal } from './desktop-motion.js';

const SKIN = 'sk-desktop';
const WIDE = '(min-width: 900px)';
const root = document.documentElement;

/* 侧边栏 / Dock / 菜单的图标：内联矢量占位（另一个代理在准备统一图标库，
   之后只要把 <svg class="ico"> 换掉即可，类名与尺寸都走 CSS 变量） */
const svg = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const I = {
  book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
  map: svg('<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3-6-3z"/><path d="M9 3v15"/><path d="M15 6v15"/>'),
  award: svg('<circle cx="12" cy="9" r="6"/><path d="m8.2 13.9-1.2 7.1 5-3 5 3-1.2-7.1"/>'),
  chart: svg('<path d="M3 20h18"/><path d="M6 16v-5"/><path d="M11 16V7"/><path d="M16 16V8"/>'),
  bag: svg('<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  chat: svg('<path d="M4 5h16v11H9.5L5 20v-4H4z"/><path d="M9 9.5h.01"/><path d="M15 9.5h.01"/>'),
  inbox: svg('<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6H3v-6z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>'),
  moon: svg('<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>'),
  volume: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6"/>'),
  mute: svg('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l4 5"/><path d="M21 9.5l-4 5"/>'),
  panel: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>'),
  x: svg('<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'),
  minus: svg('<path d="M6 12h12"/>'),
  plus: svg('<path d="M12 6v12"/><path d="M6 12h12"/>'),
  logout: svg('<path d="M10 20H5V4h5"/><path d="M16 16l4-4-4-4"/><path d="M20 12H9"/>'),
  users: svg('<path d="M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="3.5"/><path d="M20 20v-2a4 4 0 0 0-3-3.9"/>'),
  layers: svg('<path d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/>'),
  file: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
  school: svg('<path d="M3 10 12 5l9 5-9 5z"/><path d="M7 12.5V17c0 1.2 2.2 2 5 2s5-.8 5-2v-4.5"/>'),
  list: svg('<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3.5 6h.01"/><path d="M3.5 12h.01"/><path d="M3.5 18h.01"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 16.5v-5"/><path d="M12 8h.01"/>'),
  type: svg('<path d="M4 7V5h16v2"/><path d="M12 5v14"/><path d="M9 19h6"/>'),
  window: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  menu: svg('<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>'),
};

/* 页面：hash、标题、图标、Dock 色（色值全部来自 desktop-hig.css 的系统色） */
const PAGES = [
  { key: 'knowledge', href: '#/knowledge', label: '知识库', icon: 'book', color: 'var(--desk-blue)', count: '.kb-card, .kb-module' },
  { key: 'map', href: '#/map', label: '关卡地图', icon: 'map', color: 'var(--desk-green)', count: '.level-card, .lv-card' },
  { key: 'gesp', href: '#/gesp', label: '考级刷题', icon: 'award', color: 'var(--desk-purple)', count: '.gs-card, .gesp-card' },
  { key: 'progress', href: '#/progress', label: '我的进度', icon: 'chart', color: 'var(--desk-orange)', count: '.progress-card, .stat-cell' },
];
/* 教师后台的页签（真实存在于后台模板里，点的是后台自己的页签按钮） */
const ADMIN_TABS = [
  { tab: 'students', label: '学生', icon: 'users' },
  { tab: 'homework', label: '作业与批改', icon: 'file' },
  { tab: 'messages', label: '学生留言', icon: 'chat' },
  { tab: 'levels', label: '关卡', icon: 'layers' },
  { tab: 'submissions', label: '提交', icon: 'file' },
  { tab: 'classes', label: '开班', icon: 'school' },
  { tab: 'feedback', label: '需求', icon: 'inbox' },
];

const reduceMotion = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
const isWide = () => {
  try { return matchMedia(WIDE).matches; } catch { return true; }
};
const isDesktopSkin = () => root.dataset.skin === SKIN;
const shellOn = () => isDesktopSkin() && isWide();
const view = () => document.getElementById('view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let els = null;          // 外壳的 DOM 引用
let built = false;
let openMenu = null;     // 当前展开的菜单 { id, trigger }
let hideTimer = 0;
let outlineSig = '';
let spyRaf = 0;

/* ------------------------------------------------------------ 滚动代理
   #view 变成窗口内容区的滚动容器后，document 不再滚动。为了让 app.js / knowledge.js /
   levels.js 里「window.scrollTo / window.scrollY」的写法照常成立，这里把它们代理到 #view。
   换回其它皮肤或关掉外壳时原样还原。 */
const proxy = { installed: false, scrollTo: null, scroll: null, descs: [] };

function scroller() {
  const el = view();
  return el && root.classList.contains('dsk-shell-on') ? el : null;
}

function installScrollProxy() {
  if (proxy.installed) return;
  proxy.installed = true;
  proxy.scrollTo = window.scrollTo;
  proxy.scroll = window.scroll;

  const toEl = (a, b) => {
    const el = scroller();
    if (!el) return false;
    if (a && typeof a === 'object') {
      el.scrollTo({
        top: Number.isFinite(a.top) ? a.top : el.scrollTop,
        left: Number.isFinite(a.left) ? a.left : el.scrollLeft,
        behavior: a.behavior || 'auto',
      });
    } else {
      el.scrollTo(Number(a) || 0, Number(b) || 0);
    }
    return true;
  };

  window.scrollTo = function (a, b) {
    if (toEl(a, b)) return;
    return proxy.scrollTo.apply(window, arguments);
  };
  window.scroll = function (a, b) {
    if (toEl(a, b)) return;
    return proxy.scroll.apply(window, arguments);
  };

  const map = { scrollY: 'scrollTop', pageYOffset: 'scrollTop', scrollX: 'scrollLeft', pageXOffset: 'scrollLeft' };
  for (const name of Object.keys(map)) {
    const own = Object.getOwnPropertyDescriptor(window, name);
    const d = own || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(window), name);
    if (!d || typeof d.get !== 'function' || d.configurable === false) continue;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get() {
          const el = scroller();
          return el ? el[map[name]] : d.get.call(window);
        },
      });
      proxy.descs.push({ name, own });
    } catch { /* 定义不了就保持原样 */ }
  }
}

function removeScrollProxy() {
  if (!proxy.installed) return;
  proxy.installed = false;
  if (proxy.scrollTo) window.scrollTo = proxy.scrollTo;
  if (proxy.scroll) window.scroll = proxy.scroll;
  for (const item of proxy.descs) {
    try {
      if (item.own) Object.defineProperty(window, item.name, item.own);
      else delete window[item.name];
    } catch { /* 忽略 */ }
  }
  proxy.descs = [];
  proxy.scrollTo = null;
  proxy.scroll = null;
}

/* ------------------------------------------------------------ 触发真实功能 */
const clickReal = (sel) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  el.click();                     // 隐藏元素上的 click() 同样会触发它自己的监听
  return true;
};
const go = (hash) => {
  if (location.hash === hash) return false;
  location.hash = hash;
  return true;
};
const fontStep = (step) => clickReal(`#font-ctl [data-font-step="${step}"]`);
const FONT_KEY = 'cq:font:scale';
const FONT_DEFAULT = 0.99;
function fontReset() {
  /* app.js 的 setFontScale 没导出；这里按同一套写法把默认值写回去（键名与范围一致） */
  try {
    root.style.setProperty('--font-global', String(FONT_DEFAULT));
    const label = document.querySelector('[data-font-val]');
    if (label) label.textContent = Math.round(FONT_DEFAULT * 100) + '%';
    localStorage.setItem(FONT_KEY, String(FONT_DEFAULT));
    window.dispatchEvent(new CustomEvent('fontscalechange', { detail: FONT_DEFAULT }));
    toast('全局字号已恢复 ' + Math.round(FONT_DEFAULT * 100) + '%', 'info');
  } catch { /* 隐私模式：只影响本次会话 */ }
}
function setTheme(next, anchor) {
  const box = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
  const x = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const y = box ? box.top + box.height / 2 : 0;
  applyThemeReveal(x, y, () => { applyTheme(next); });
  sfx.tick();
  toast(next === 'light' ? '已切到浅色主题' : '已切到深色主题', 'info');
}
function toggleThemeFrom(anchor) {
  setTheme(currentTheme() === 'dark' ? 'light' : 'dark', anchor);
}
function openShop() { return clickReal('#btn-customize'); }
function openZero() { return clickReal('.tutor-fab'); }
function openFeedback() { return clickReal('.fb-fab'); }
function doLogout() { return clickReal('#btn-logout'); }

/* ------------------------------------------------------------ 侧边栏整隐整现 */
function toggleSidebar(force) {
  const off = typeof force === 'boolean' ? force : !root.classList.contains('dsk-side-off');
  root.classList.toggle('dsk-side-off', off);
  sfx.tick();
  syncSidebarCheck();
  return off;
}

/* ------------------------------------------------------------ 全屏 / 最小化 */
function toggleFullscreen() {
  const doc = document;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) {
    (doc.exitFullscreen || doc.webkitExitFullscreen || (() => {})).call(doc);
    return;
  }
  const el = root;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) { toast('这个浏览器不支持全屏', 'warn'); return; }
  try {
    const p = req.call(el);
    if (p && typeof p.catch === 'function') p.catch(() => toast('浏览器没让进全屏', 'warn'));
  } catch { toast('浏览器没让进全屏', 'warn'); }
}

function setMinimized(on) {
  root.classList.toggle('dsk-min', on);
  if (on) showDock(true);
  sfx.tick();
}

/* ------------------------------------------------------------ Dock：自动隐藏 */
function showDock(on) {
  if (!els) return;
  clearTimeout(hideTimer);
  if (on) {
    els.dockRel = null;          /* 出现时重新量一次基准位置 */
    els.dock.classList.add('is-on');
    requestAnimationFrame(() => {
      measureDock();
      if (els && els.dock) els.dockBox = els.dock.getBoundingClientRect();
    });
  } else {
    els.dock.classList.remove('is-on');
  }
}
function scheduleHideDock() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => showDock(false), 260);
}

/* Dock 邻近放大：按鼠标 X 到每个图标中心的距离做高斯衰减，1.0 → 1.5 连续变化。
   关键：距离要用「所有图标都是 1.0 时」的位置来算。若用当前（已放大）的位置，
   图标被撑开后离鼠标更远 → 缩回去 → 再撑开，会来回抖。所以每次都拿基准位置算。 */
const SIGMA = 78;
const FLOOR = 0.004;
function scaleFor(dist) {
  const g = Math.exp(-(dist * dist) / (2 * SIGMA * SIGMA));
  const k = Math.max(0, (g - FLOOR) / (1 - FLOOR));
  return 1 + 0.5 * k;
}
/* 量一次「未放大」时每个图标相对 Dock 中心的偏移 */
function measureDock() {
  if (!els) return;
  const items = els.dockItems;
  const prev = items.map((i) => i.style.getPropertyValue('--dsk-s'));
  for (const i of items) i.style.setProperty('--dsk-s', '1');
  const dockW = els.dock.offsetWidth;
  els.dockRel = items.map((i) => (
    i.hidden || i.offsetWidth === 0 ? null : i.offsetLeft + i.offsetWidth / 2 - dockW / 2
  ));
  items.forEach((i, k) => {
    if (prev[k]) i.style.setProperty('--dsk-s', prev[k]);
    else i.style.removeProperty('--dsk-s');
  });
}
function trackDock(clientX) {
  if (!els) return;
  if (window.CQFxTier && !window.CQFxTier.getConfig().allowDockMag) {
    releaseDock();
    return;
  }
  if (!els.dockRel) measureDock();
  const r = els.dock.getBoundingClientRect();
  const centerX = r.left + r.width / 2;
  els.dock.classList.add('is-tracking');
  els.dockItems.forEach((item, i) => {
    const rel = els.dockRel[i];
    if (rel === null || rel === undefined) return;
    item.style.setProperty('--dsk-s', scaleFor(Math.abs(clientX - (centerX + rel))).toFixed(4));
  });
}
function releaseDock() {
  if (!els) return;
  els.dock.classList.remove('is-tracking');
  for (const item of els.dockItems) item.style.setProperty('--dsk-s', '1');
}

/* ------------------------------------------------------------ 菜单 */
function menuDef(id) {
  const teacher = (currentUser() || {}).role === 'teacher';
  const sidebarOff = root.classList.contains('dsk-side-off');
  const muted = sfx.isMuted();
  const light = sfx.isLight();
  const theme = currentTheme();
  /* 需求箱 / 零号的入口是页面上真实存在的控件；它们没挂上时这一项就不放（不做假功能） */
  const hasFb = Boolean(document.querySelector('.fb-fab'));
  const hasZero = Boolean(document.querySelector('.tutor-fab'));
  const items = [];
  const sep = () => items.push({ sep: true });

  if (id === 'app') {
    items.push({ label: '关于本站', icon: 'info', act: () => openAbout() });
    sep();
    items.push({ label: '退出登录', icon: 'logout', kbd: 'Ctrl+Q', act: () => doLogout() });
  } else if (id === 'page') {
    PAGES.forEach((p, i) => items.push({ label: p.label, icon: p.icon, kbd: 'Ctrl+' + (i + 1), act: () => go(p.href) }));
    sep();
    items.push({ label: '积分商城', icon: 'bag', kbd: 'Ctrl+5', act: () => openShop() });
    if (teacher) items.push({ label: '教师后台', icon: 'users', kbd: 'Ctrl+6', act: () => go('#/admin') });
  } else if (id === 'view') {
    items.push({ label: '浅色外观', icon: 'sun', checked: theme === 'light', act: () => setTheme('light') });
    items.push({ label: '深色外观', icon: 'moon', checked: theme === 'dark', act: () => setTheme('dark') });
    sep();
    items.push({ label: '放大字号', icon: 'type', kbd: 'Ctrl+=', act: () => fontStep(1) });
    items.push({ label: '缩小字号', icon: 'type', kbd: 'Ctrl+-', act: () => fontStep(-1) });
    items.push({ label: '恢复默认字号', icon: 'type', kbd: 'Ctrl+0', act: () => fontReset() });
    sep();
    items.push({ label: '侧边栏', icon: 'panel', kbd: 'Ctrl+\\', checked: !sidebarOff, act: () => toggleSidebar() });
    items.push({ label: '全屏', icon: 'window', kbd: 'Ctrl+Shift+F', act: () => toggleFullscreen() });
    sep();
    if (window.CQFxTier && !(window.CQFxTier.isLocked && window.CQFxTier.isLocked())) {
      sep();
      const curTier = window.CQFxTier.get();
      window.CQFxTier.ORDER.forEach((tid) => {
        const cfg = window.CQFxTier.TIERS[tid];
        items.push({
          label: `特效：${cfg.name}`,
          icon: tid === 'off' ? 'info' : 'check',
          checked: curTier === tid,
          act: () => window.CQFxTier.set(tid),
        });
      });
    }
  } else if (id === 'help') {
    if (hasFb) items.push({ label: '提个需求', icon: 'inbox', act: () => openFeedback() });
    if (hasZero) items.push({ label: '问问零号', icon: 'chat', act: () => openZero() });
    if (hasFb || hasZero) sep();
    items.push({ label: '关于本站', icon: 'info', act: () => openAbout() });
  } else if (id === 'font') {
    items.push({ label: '放大字号', icon: 'type', kbd: 'Ctrl+=', act: () => fontStep(1) });
    items.push({ label: '缩小字号', icon: 'type', kbd: 'Ctrl+-', act: () => fontStep(-1) });
    items.push({ label: '恢复默认字号', icon: 'type', kbd: 'Ctrl+0', act: () => fontReset() });
  }
  return items;
}

function renderMenu(id) {
  const items = menuDef(id);
  const html = items.map((it) => {
    if (it.sep) return '<hr class="dsk-menu-sep" role="separator">';
    return `<button type="button" class="dsk-menu-item${it.checked ? ' is-checked' : ''}" role="menuitem" data-mi>
      ${I[it.icon] || ''}<span class="dsk-label">${esc(it.label)}</span>
      ${it.kbd ? `<span class="dsk-kbd">${esc(it.kbd)}</span>` : ''}
      <span class="dsk-check">${I.check}</span>
    </button>`;
  }).join('');
  els.menu.innerHTML = html;
  els.menu._items = items;
}

function placeMenu(trigger) {
  const box = trigger.getBoundingClientRect();
  const menu = els.menu;
  menu.style.left = '0px';
  menu.style.top = '0px';
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  const left = Math.max(8, Math.min(box.left, window.innerWidth - w - 8));
  const top = Math.min(box.bottom + 4, window.innerHeight - h - 8);
  menu.style.left = Math.round(left) + 'px';
  menu.style.top = Math.round(top) + 'px';
}

function closeMenu() {
  if (!openMenu) return;
  openMenu.trigger.classList.remove('is-open');
  openMenu.trigger.setAttribute('aria-expanded', 'false');
  openMenu = null;
  els.menu.classList.remove('is-open');
  els.menu._items = null;
}

function openMenuFor(trigger) {
  const id = trigger.dataset.menu;
  if (openMenu && openMenu.id === id) { closeMenu(); return; }
  if (openMenu) openMenu.trigger.classList.remove('is-open');
  renderMenu(id);
  placeMenu(trigger);
  trigger.classList.add('is-open');
  trigger.setAttribute('aria-expanded', 'true');
  openMenu = { id, trigger };
  /* 先让浏览器把「入场前」的位置画出来，再加 is-open 走菜单弹簧 */
  void els.menu.offsetWidth;
  els.menu.classList.add('is-open');
  sfx.tick();
}

function activateMenuItem(btn) {
  const list = els.menu._items || [];
  const idx = Array.prototype.indexOf.call(els.menu.querySelectorAll('[data-mi]'), btn);
  const it = list.filter((x) => !x.sep)[idx];
  closeMenu();
  if (it && typeof it.act === 'function') {
    try { it.act(); } catch { /* 菜单项失败不能连累外壳 */ }
  }
}

/* ------------------------------------------------------------ 关于（Sheet） */
function openAbout() {
  els.sheet.classList.add('is-on');
  els.scrim.classList.add('is-on');
  els.sheet.setAttribute('aria-hidden', 'false');
  sfx.tick();
}
function closeAbout() {
  els.sheet.classList.remove('is-on');
  els.scrim.classList.remove('is-on');
  els.sheet.setAttribute('aria-hidden', 'true');
}

/* ------------------------------------------------------------ 同步：路由 / 用户 / 状态 */
function routeName() {
  const path = (location.hash.replace(/^#/, '') || '/knowledge').split('?')[0];
  if (path === '/' || path === '' || path === '/map') return 'map';
  if (path === '/gesp') return 'gesp';
  if (path === '/progress') return 'progress';
  if (path === '/knowledge') return 'knowledge';
  if (path === '/admin') return 'admin';
  if (path === '/login') return 'login';
  if (path === '/password') return 'password';
  if (path.startsWith('/knowledge/')) return 'knowledge-point';
  if (path.startsWith('/level/')) return 'level';
  return 'unknown';
}

const TITLES = {
  knowledge: '知识库', map: '关卡地图', gesp: '考级刷题', progress: '我的进度',
  admin: '教师后台', login: '登录', password: '修改密码',
};

let savedSideBeforeLevel = null;
let inLevelAutoHide = false;

function syncRoute() {
  if (!els) return;
  const name = routeName();
  const navKey = name === 'level' ? 'map' : name === 'knowledge-point' ? 'knowledge' : name;

  if (name === 'level' && !inLevelAutoHide) {
    savedSideBeforeLevel = root.classList.contains('dsk-side-off');
    inLevelAutoHide = true;
    root.classList.add('dsk-side-off');
    syncSidebarCheck();
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  } else if (name !== 'level' && inLevelAutoHide) {
    inLevelAutoHide = false;
    if (savedSideBeforeLevel === false) {
      root.classList.remove('dsk-side-off');
      syncSidebarCheck();
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    }
  }

  /* 窗口标题：优先用页面上真实的主标题 */
  let title = TITLES[name] || '';
  const h1 = view() && view().querySelector('h1');
  if (h1 && (name === 'level' || name === 'knowledge-point')) title = h1.textContent.trim().slice(0, 40);
  if (!title) title = '小铁匠';
  els.title.textContent = title;

  for (const a of els.sideNav.querySelectorAll('[data-nav]')) {
    const on = a.dataset.nav === navKey;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  for (const b of els.dockItems) {
    const key = b.dataset.dock;
    if (!key) continue;
    b.classList.toggle('is-running', key === navKey);
  }
  /* 侧边栏计数：只在当前页能数出来时才显示 */
  for (const a of els.sideNav.querySelectorAll('[data-count]')) {
    const key = a.dataset.nav;
    const page = PAGES.find((p) => p.key === key);
    const slot = a.querySelector('.dsk-count');
    if (!slot || !page) continue;
    if (key !== navKey) { slot.textContent = ''; continue; }
    const n = view() ? view().querySelectorAll(page.count).length : 0;
    slot.textContent = n > 0 ? String(n) : '';
  }
  buildOutline();
  syncAdminGroup(name === 'admin');
}

function syncAdminGroup(onAdmin) {
  if (!els) return;
  const teacher = (currentUser() || {}).role === 'teacher';
  els.adminGroup.hidden = !teacher;
  if (!teacher) return;
  els.adminGroup.classList.toggle('is-on-page', onAdmin);
  for (const b of els.adminGroup.querySelectorAll('[data-admin-tab]')) {
    const tab = b.dataset.adminTab;
    const real = document.querySelector(`#tabs [data-tab="${tab}"]`);
    const active = Boolean(real && real.classList.contains('active'));
    b.classList.toggle('is-active', onAdmin && active);
    /* 计数直接读后台自己的角标（提交 / 需求 的待处理数） */
    const badge = real && real.querySelector('.tab-badge');
    const slot = b.querySelector('.dsk-count');
    if (slot) slot.textContent = badge && !badge.hidden ? (badge.textContent || '').trim() : '';
  }
}

/* 当前页大纲：扫 #view 里的 h2 / h3，点一下滚过去 */
function buildOutline() {
  if (!els) return;
  const host = view();
  const heads = host ? Array.from(host.querySelectorAll('h2, h3')).filter((h) => h.textContent.trim() && h.offsetParent !== null && !h.closest('.level-card')) : [];
  const sig = heads.map((h) => h.tagName + h.textContent.trim()).join('|');
  if (sig === outlineSig) return;
  outlineSig = sig;
  const list = heads.slice(0, 14);
  els.outlineCount.textContent = list.length ? String(list.length) : '';
  if (!list.length) {
    els.outline.innerHTML = '<p class="dsk-outline-empty">这一页没有小标题</p>';
    return;
  }
  els.outline.innerHTML = list.map((h, i) => (
    `<button type="button" class="dsk-item is-outline${h.tagName === 'H3' ? ' is-deep' : ''}" data-outline="${i}">
      <span class="dsk-label">${esc(h.textContent.trim().slice(0, 28))}</span>
    </button>`
  )).join('');
  els.outline._heads = list;
}

function syncSidebarCheck() {
  if (!openMenu || openMenu.id !== 'view') return;
  renderMenu('view');
}

function syncStatus() {
  if (!els) return;
  const dark = currentTheme() === 'dark';
  els.mbTheme.innerHTML = (dark ? I.sun : I.moon) + '<span class="dsk-mb-text">主题</span>';
  els.mbTheme.title = dark ? '切到浅色' : '切到深色';

  const label = document.querySelector('[data-font-val]');
  const pct = label ? label.textContent.trim() : '';
  els.mbFont.innerHTML = I.type + `<span class="dsk-mb-text dsk-num">${esc(pct || '99%')}</span>`;
  els.mbFont.title = '全局字号';

  const user = currentUser();
  const logged = Boolean(user);
  els.mbPoints.hidden = !logged;
  els.mbLogout.hidden = !logged;
  els.mbZero.hidden = !logged || !document.querySelector('.tutor-fab');
  if (logged) {
    const pts = user.role === 'student' ? (Number(user.points) || 0) + ' 分' : '∞';
    els.mbPoints.innerHTML = I.bag + `<span class="dsk-mb-text dsk-num">${esc(pts)}</span>`;
    els.mbPoints.title = '积分商城';
  }
  /* Dock 里指向真实控件的图标：目标没挂上就不显示（不做点不动的图标） */
  let changed = false;
  for (const item of els.dockItems) {
    const needs = item.dataset.needs;
    if (!needs) continue;
    const hide = !document.querySelector(needs);
    if (item.hidden !== hide) { item.hidden = hide; changed = true; }
  }
  if (changed) els.dockRel = null;   /* 图标集合变了：基准位置要重量 */
}

/* ------------------------------------------------------------ 构建 DOM */
function build() {
  const wrap = document.createElement('div');
  wrap.className = 'dsk-root';
  wrap.id = 'dskRoot';

  const pageItems = PAGES.map((p) => (
    `<a class="dsk-item" href="${p.href}" data-nav="${p.key}" data-count>
      ${I[p.icon]}<span class="dsk-label">${esc(p.label)}</span><span class="dsk-count"></span>
    </a>`
  )).join('');

  const adminItems = ADMIN_TABS.map((t) => (
    `<button type="button" class="dsk-item" data-admin-tab="${t.tab}">
      ${I[t.icon]}<span class="dsk-label">${esc(t.label)}</span><span class="dsk-count"></span>
    </button>`
  )).join('');

  const dockItem = (it) => (
    `<button type="button" class="dsk-dock-item" data-dock="${it.key}"${it.needs ? ` data-needs="${it.needs}"` : ''} style="--dsk-c:${it.color}" aria-label="${esc(it.label)}">
      <span class="dsk-dock-tile">${I[it.icon]}</span>
      <span class="dsk-dock-tip">${esc(it.label)}</span>
      <i class="dsk-dock-dot" aria-hidden="true"></i>
    </button>`
  );
  const dockMain = PAGES.map((p) => dockItem({ key: p.key, label: p.label, icon: p.icon, color: p.color })).join('');
  const dockApps = [
    { key: 'shop', label: '积分商城', icon: 'bag', color: 'var(--desk-pink)', needs: '#btn-customize' },
    { key: 'tools', label: '学习工具箱', icon: 'search', color: 'var(--desk-blue)', needs: '#btn-toolbox' },
    { key: 'zero', label: '问问零号', icon: 'chat', color: 'var(--desk-teal)', needs: '.tutor-fab' },
    { key: 'feedback', label: '提个需求', icon: 'inbox', color: 'var(--desk-indigo)', needs: '.fb-fab' },
  ].map(dockItem).join('');

  wrap.innerHTML = `
    <div class="dsk-window" id="dskWindow" aria-hidden="true"></div>

    <div class="dsk-win-bar" id="dskWinBar">
      <div class="dsk-lights" role="group" aria-label="窗口控制">
        <button type="button" class="dsk-light is-close" data-light="close" title="回到知识库首页" aria-label="回到知识库首页">${I.x}</button>
        <button type="button" class="dsk-light is-min" data-light="min" title="最小化到 Dock" aria-label="最小化到 Dock">${I.minus}</button>
        <button type="button" class="dsk-light is-max" data-light="max" title="全屏" aria-label="全屏">${I.plus}</button>
      </div>
      <div class="dsk-win-title" id="dskWinTitle">小铁匠</div>
      <div class="dsk-win-tools">
        <button type="button" class="dsk-tool" data-act="sidebar" title="显示 / 隐藏侧边栏（Ctrl+\\）" aria-label="显示或隐藏侧边栏">${I.panel}</button>
      </div>
    </div>

    <aside class="dsk-sidebar" id="dskSidebar" aria-label="侧边栏">
      <div class="dsk-side-inner">
        <div class="dsk-group">
          <p class="dsk-group-label">主导航</p>
          <nav class="dsk-side-nav" aria-label="主导航">${pageItems}
            <button type="button" class="dsk-item" data-act="inbox">${I.inbox}<span class="dsk-label">留言与作业</span><span class="dsk-count" id="dskSideInboxBadge"></span></button>
            <button type="button" class="dsk-item" data-act="fun">${I.palette || I.info}<span class="dsk-label">趣味彩蛋</span></button>
            <button type="button" class="dsk-item" data-act="shop">${I.bag}<span class="dsk-label">积分商城</span></button>
            <button type="button" class="dsk-item" data-act="tools">${I.search}<span class="dsk-label">学习工具箱</span></button>
          </nav>
        </div>
        <div class="dsk-group" id="dskAdminGroup" hidden>
          <p class="dsk-group-label">教师后台</p>
          <div class="dsk-side-admin">${adminItems}</div>
        </div>
        <div class="dsk-group">
          <p class="dsk-group-label">当前页大纲<span class="dsk-count" id="dskOutlineCount"></span></p>
          <div class="dsk-outline" id="dskOutline"></div>
        </div>
      </div>
    </aside>

    <div class="dsk-menubar" id="dskMenubar" role="menubar" aria-label="菜单栏">
      <div class="dsk-mb-left">
        <button type="button" class="dsk-mb-item dsk-mb-app" role="menuitem" data-menu="app" aria-haspopup="true" aria-expanded="false">小铁匠</button>
        <button type="button" class="dsk-mb-item" role="menuitem" data-menu="page" aria-haspopup="true" aria-expanded="false">页面</button>
        <button type="button" class="dsk-mb-item" role="menuitem" data-menu="view" aria-haspopup="true" aria-expanded="false">显示</button>
        <button type="button" class="dsk-mb-item" role="menuitem" data-menu="help" aria-haspopup="true" aria-expanded="false">帮助</button>
      </div>
      <div class="dsk-mb-right">
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbInbox" data-act="inbox" title="老师留言箱与班级作业">${I.inbox}<span class="dsk-mb-text">留言与作业</span><span class="ib-badge" id="dskTopInboxBadge" hidden>0</span></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbFun" data-act="fun" title="趣味彩蛋菜单 (Alt+G)">✨<span class="dsk-mb-text">趣味</span></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbTools" data-act="tools" title="学习工具箱与全站搜索 (Ctrl+K)">${I.search}<span class="dsk-mb-text">⌘K 工具</span></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbZero" data-act="zero" title="问问零号">${I.chat}<span class="dsk-mb-text">零号</span></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbFont" data-menu="font" aria-haspopup="true" aria-expanded="false" title="全局字号"></button>
        <button type="button" class="dsk-mb-item dsk-mb-status cq-fxt-btn" id="dskMbFxTier" data-fx-tier-btn aria-haspopup="dialog" aria-expanded="false" title="全局特效分级">✦ <span class="dsk-mb-text" data-fx-tier-label>特效·炫酷</span></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbTheme" data-act="theme" title="切换深色 / 浅色"></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbPoints" data-act="points" title="积分商城"></button>
        <button type="button" class="dsk-mb-item dsk-mb-status" id="dskMbLogout" data-act="logout" title="退出登录">${I.logout}<span class="dsk-mb-text">退出</span></button>
      </div>
    </div>

    <div class="dsk-menu" id="dskMenu" role="menu" aria-label="菜单"></div>

    <div class="dsk-dock-zone" id="dskDockZone" aria-hidden="true"></div>
    <nav class="dsk-dock" id="dskDock" aria-label="程序坞">
      ${dockMain}
      <i class="dsk-dock-sep" aria-hidden="true"></i>
      ${dockApps}
      <i class="dsk-dock-sep" aria-hidden="true"></i>
      <button type="button" class="dsk-dock-item dsk-dock-win" data-dock="window" style="--dsk-c:var(--desk-gray)" aria-label="恢复窗口">
        <span class="dsk-dock-tile">${I.window}</span>
        <span class="dsk-dock-tip">恢复窗口</span>
        <i class="dsk-dock-dot" aria-hidden="true"></i>
      </button>
    </nav>

    <p class="dsk-hint" id="dskHint">窗口已收进程序坞 · 点下面的窗口图标或按 Esc 恢复</p>

    <div class="dsk-scrim" id="dskScrim"></div>
    <div class="dsk-sheet" id="dskSheet" role="dialog" aria-modal="true" aria-label="关于本站" aria-hidden="true">
      <h2>小铁匠少儿编程 · C++ 闯关</h2>
      <p>一课一关，逐关点亮。桌面外壳只是这套界面的一部分，随时可以在商城里换回别的皮肤。</p>
      <p>专注青少年 C++ 编程思维训练，界面融合现代桌面与液态玻璃美学。</p>
      <div class="dsk-sheet-foot"><button type="button" class="dsk-btn" data-act="about-close">好</button></div>
    </div>
  `;

  document.body.appendChild(wrap);

  els = {
    root: wrap,
    window: wrap.querySelector('#dskWindow'),
    winBar: wrap.querySelector('#dskWinBar'),
    title: wrap.querySelector('#dskWinTitle'),
    sidebar: wrap.querySelector('#dskSidebar'),
    sideNav: wrap.querySelector('.dsk-side-nav'),
    adminGroup: wrap.querySelector('#dskAdminGroup'),
    outline: wrap.querySelector('#dskOutline'),
    outlineCount: wrap.querySelector('#dskOutlineCount'),
    menubar: wrap.querySelector('#dskMenubar'),
    menu: wrap.querySelector('#dskMenu'),
    dock: wrap.querySelector('#dskDock'),
    dockZone: wrap.querySelector('#dskDockZone'),
    dockItems: Array.from(wrap.querySelectorAll('.dsk-dock-item')),
    hint: wrap.querySelector('#dskHint'),
    scrim: wrap.querySelector('#dskScrim'),
    sheet: wrap.querySelector('#dskSheet'),
    mbFont: wrap.querySelector('#dskMbFont'),
    mbTheme: wrap.querySelector('#dskMbTheme'),
    mbPoints: wrap.querySelector('#dskMbPoints'),
    mbLogout: wrap.querySelector('#dskMbLogout'),
    mbZero: wrap.querySelector('#dskMbZero'),
  };
  built = true;
  if (window.CQFxTier && typeof window.CQFxTier.syncTriggers === 'function') window.CQFxTier.syncTriggers();
}

function destroy() {
  closeMenu();
  if (els && els.root.isConnected) els.root.remove();
  els = null;
  built = false;
  openMenu = null;
  outlineSig = '';
}

/* ------------------------------------------------------------ 事件接线 */
function wire() {
  const wrap = els.root;

  /* 菜单栏：点开 / 悬停切换（已经展开时，鼠标移到别的菜单名上直接换） */
  els.menubar.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-menu]');
    if (trigger) { openMenuFor(trigger); return; }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const kind = act.dataset.act;
    if (kind === 'inbox') { if (window.CQStudentInbox) window.CQStudentInbox.open(); else clickReal('#btn-inbox'); }
    else if (kind === 'fun') { if (window.CQFunMenu) window.CQFunMenu.open(); else clickReal('#btn-fun-menu'); }
    else if (kind === 'theme') toggleThemeFrom(act);
    else if (kind === 'points') openShop();
    else if (kind === 'tools') { if (window.CQStudentTools) window.CQStudentTools.open('search'); else clickReal('#btn-toolbox'); }
    else if (kind === 'zero') openZero();
    else if (kind === 'logout') doLogout();
  });
  els.menubar.addEventListener('pointerover', (e) => {
    const trigger = e.target.closest('[data-menu]');
    if (!trigger || !openMenu) return;
    if (openMenu.trigger === trigger) return;
    openMenuFor(trigger);
  });

  /* 下拉菜单：点项执行；点外面 / Esc 关闭 */
  els.menu.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mi]');
    if (btn) activateMenuItem(btn);
  });
  els.menu.addEventListener('pointerover', (e) => {
    const btn = e.target.closest('[data-mi]');
    if (!btn) return;
    for (const b of els.menu.querySelectorAll('.is-focus')) b.classList.remove('is-focus');
    btn.classList.add('is-focus');
  });
  document.addEventListener('pointerdown', (e) => {
    if (!openMenu) return;
    if (els.menu.contains(e.target) || els.menubar.contains(e.target)) return;
    closeMenu();
  });

  /* 窗口：红黄绿 + 工具栏 */
  els.winBar.addEventListener('click', (e) => {
    const light = e.target.closest('[data-light]');
    if (light) {
      const kind = light.dataset.light;
      if (kind === 'close') {
        if (!go('#/knowledge')) toast('已经在知识库首页了', 'info');
        sfx.click();
      } else if (kind === 'min') {
        setMinimized(true);
      } else if (kind === 'max') {
        toggleFullscreen();
      }
      return;
    }
    if (e.target.closest('[data-act="sidebar"]')) toggleSidebar();
  });

  /* 侧边栏：主导航 / 商城 / 教师后台页签 / 大纲 */
  els.sidebar.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="inbox"]')) {
      if (window.CQStudentInbox) window.CQStudentInbox.open();
      else clickReal('#btn-inbox');
      return;
    }
    if (e.target.closest('[data-act="fun"]')) {
      if (window.CQFunMenu) window.CQFunMenu.open();
      else clickReal('#btn-fun-menu');
      return;
    }
    if (e.target.closest('[data-act="shop"]')) { openShop(); return; }
    if (e.target.closest('[data-act="tools"]')) {
      if (window.CQStudentTools) window.CQStudentTools.open('search');
      else clickReal('#btn-toolbox');
      return;
    }
    const tab = e.target.closest('[data-admin-tab]');
    if (tab) {
      const real = document.querySelector(`#tabs [data-tab="${tab.dataset.adminTab}"]`);
      if (real) real.click();
      else go('#/admin');
      syncAdminGroup(true);
      return;
    }
    const ol = e.target.closest('[data-outline]');
    if (ol) {
      const heads = els.outline._heads || [];
      const target = heads[Number(ol.dataset.outline)];
      if (target) {
        target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
        sfx.tick();
      }
    }
  });

  /* Dock：点击 + 自动隐藏 + 邻近放大 */
  els.dock.addEventListener('click', (e) => {
    const item = e.target.closest('.dsk-dock-item');
    if (!item) return;
    const key = item.dataset.dock;
    sfx.click();
    if (key === 'shop') openShop();
    else if (key === 'tools') {
      if (window.CQStudentTools) window.CQStudentTools.open('search');
      else clickReal('#btn-toolbox');
    }
    else if (key === 'zero') openZero();
    else if (key === 'feedback') openFeedback();
    else if (key === 'window') setMinimized(false);
    else {
      const page = PAGES.find((p) => p.key === key);
      if (page) go(page.href);
    }
  });
  els.dock.addEventListener('pointermove', (e) => { trackDock(e.clientX); clearTimeout(hideTimer); });
  els.dock.addEventListener('pointerleave', () => { releaseDock(); scheduleHideDock(); });
  els.dockZone.addEventListener('pointerenter', () => showDock(true));
  els.dockZone.addEventListener('pointerleave', () => scheduleHideDock());
  window.addEventListener('pointermove', (e) => {
    if (!els) return;
    if (e.clientY >= window.innerHeight - 12) { showDock(true); return; }
    if (!els.dock.classList.contains('is-on')) return;
    const box = els.dockBox || (els.dockBox = els.dock.getBoundingClientRect());
    /* 指针只是横向飘出一点时不要急着收：留一圈余量，只有真的离开了才收 */
    const inside = e.clientX >= box.left - 56 && e.clientX <= box.right + 56 && e.clientY >= box.top - 40;
    if (!inside && !root.classList.contains('dsk-min')) scheduleHideDock();
  }, { passive: true });

  /* 关于 Sheet */
  els.scrim.addEventListener('click', closeAbout);
  els.sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="about-close"]')) closeAbout();
  });

  /* 键盘：菜单导航 + 全局快捷键（都不抢输入框 / 编辑器里的按键） */
  document.addEventListener('keydown', (e) => {
    if (!els) return;
    const t = e.target;
    const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || (t.closest && t.closest('.cm-editor')));

    if (e.key === 'Escape') {
      if (els.sheet.classList.contains('is-on')) { closeAbout(); return; }
      if (openMenu) { closeMenu(); return; }
      if (root.classList.contains('dsk-min')) { setMinimized(false); return; }
    }
    if (openMenu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const list = Array.from(els.menu.querySelectorAll('[data-mi]'));
      if (!list.length) return;
      e.preventDefault();
      let i = list.findIndex((b) => b.classList.contains('is-focus'));
      i = e.key === 'ArrowDown' ? (i + 1) % list.length : (i <= 0 ? list.length - 1 : i - 1);
      for (const b of list) b.classList.remove('is-focus');
      list[i].classList.add('is-focus');
      return;
    }
    if (openMenu && e.key === 'Enter') {
      /* 焦点已经在菜单项上时，浏览器自己会点它，别再执行一次 */
      if (t && t.closest && t.closest('[data-mi]')) return;
      const f = els.menu.querySelector('.is-focus');
      if (f) { e.preventDefault(); activateMenuItem(f); }
      return;
    }
    if (typing) return;

    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === '\\') { e.preventDefault(); toggleSidebar(); return; }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); toggleFullscreen(); return; }
    if (mod && !e.shiftKey && !e.altKey) {
      const k = e.key;
      if (k === '=' || k === '+') { e.preventDefault(); fontStep(1); return; }
      if (k === '-' || k === '_') { e.preventDefault(); fontStep(-1); return; }
      if (k === '0') { e.preventDefault(); fontReset(); return; }
      if (k.toLowerCase() === 'q') { e.preventDefault(); doLogout(); return; }
      const n = Number(k);
      if (n >= 1 && n <= 4) { e.preventDefault(); go(PAGES[n - 1].href); return; }
      if (n === 5) { e.preventDefault(); openShop(); return; }
      if (n === 6 && (currentUser() || {}).role === 'teacher') { e.preventDefault(); go('#/admin'); return; }
    }
  });

  /* #view 滚动时补一个 window 的 scroll 事件（原来监听 window 滚动的模块照常收到） */
  const v = view();
  if (v) {
    v.addEventListener('scroll', () => {
      try { window.dispatchEvent(new Event('scroll')); } catch { /* 忽略 */ }
      if (spyRaf) return;
      spyRaf = requestAnimationFrame(() => { spyRaf = 0; spyOutline(); });
    }, { passive: true });
  }
}

function spyOutline() {
  if (!els || !els.outline._heads || !els.outline._heads.length) return;
  const top = window.innerHeight * 0.32;
  let cur = -1;
  els.outline._heads.forEach((h, i) => { if (h.getBoundingClientRect().top <= top) cur = i; });
  els.outline.querySelectorAll('[data-outline]').forEach((b, i) => b.classList.toggle('is-active', i === cur));
}

/* 骨架屏是 desktop-motion.js 按「视口坐标 + 文档滚动量」插到 body 上的；
   外壳把滚动搬进 #view 之后，文档滚动量是 0，这里把它贴回窗口内容区 */
function fixSkeleton() {
  const sk = document.querySelector('body > .mat-skeleton');
  const v = view();
  if (!sk || !v || !root.classList.contains('dsk-shell-on')) return;
  const r = v.getBoundingClientRect();
  sk.style.left = Math.round(r.left) + 'px';
  sk.style.top = Math.round(r.top) + 'px';
  sk.style.width = Math.round(r.width) + 'px';
}

/* ------------------------------------------------------------ 生命周期 */
function activate() {
  if (!shellOn()) { deactivate(); return; }
  if (!built) { build(); wire(); }
  root.classList.add('dsk-shell-on');
  installScrollProxy();
  syncStatus();
  syncRoute();
}

function deactivate() {
  root.classList.remove('dsk-shell-on', 'dsk-side-off', 'dsk-min');
  removeScrollProxy();
  destroy();
}

function sync() {
  if (!shellOn()) { if (built) deactivate(); return; }
  if (!built || !root.classList.contains('dsk-shell-on')) { activate(); return; }
  syncStatus();
  syncRoute();
}

function boot() {
  try { activate(); } catch (err) { console.warn('[外壳] 初始化失败，页面照常可用：', err); }

  window.addEventListener('hashchange', () => {
    /* 在 app.js 的 render() 之前把内容区滚回顶部：骨架屏按「视口坐标 + 滚动量」定位，
       归零后它才会落在窗口内容区里 */
    const v = view();
    if (v && root.classList.contains('dsk-shell-on')) v.scrollTop = 0;
    sync();
    requestAnimationFrame(fixSkeleton);
    setTimeout(() => { fixSkeleton(); sync(); }, 420);
  });
  window.addEventListener('resize', () => {
    try { if (els) { els.dockRel = null; els.dockBox = null; } sync(); } catch { /* 忽略 */ }
  });
  window.addEventListener('skinchanged', () => { try { sync(); } catch { /* 忽略 */ } });
  window.addEventListener('themechange', () => { try { syncStatus(); } catch { /* 忽略 */ } });
  window.addEventListener('fontscalechange', () => { try { syncStatus(); } catch { /* 忽略 */ } });
  window.addEventListener('cq:points-changed', () => { setTimeout(() => { try { syncStatus(); } catch { /* 忽略 */ } }, 900); });

  /* 页面内容是异步渲染的：盯着 #view，内容落定后再刷新大纲与计数 */
  const v = view();
  if (v) {
    let timer = 0;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { fixSkeleton(); syncRoute(); syncAdminGroup(routeName() === 'admin'); } catch { /* 忽略 */ }
      }, 260);
    }).observe(v, { childList: true, subtree: true });
  }
  /* 登录态变化（body[data-role] 由 app.js 维护） */
  new MutationObserver(() => { try { syncStatus(); syncAdminGroup(routeName() === 'admin'); } catch { /* 忽略 */ } })
    .observe(document.body, { attributes: true, attributeFilter: ['data-role'] });
  /* 零号 / 需求箱这些入口是别的模块异步挂到 body 上的：它们出现后外壳要跟着显示对应入口 */
  let bodyTimer = 0;
  new MutationObserver(() => {
    clearTimeout(bodyTimer);
    bodyTimer = setTimeout(() => { try { syncStatus(); } catch { /* 忽略 */ } }, 200);
  }).observe(document.body, { childList: true });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();

/* 自测用的只读探针（不影响功能） */
window.__dskShell = {
  get on() { return root.classList.contains('dsk-shell-on'); },
  /* 只报可见图标的放大倍数（隐藏 / display:none 的图标不参与） */
  get scale() {
    return els
      ? els.dockItems.filter((i) => !i.hidden && i.offsetWidth > 0).map((i) => Number(i.style.getPropertyValue('--dsk-s') || 1))
      : [];
  },
  /* 按 key 报放大倍数：自测要逐个图标比较，不能按下标比（图标会动态出现 / 隐藏） */
  get scaleMap() {
    const out = {};
    if (!els) return out;
    for (const i of els.dockItems) {
      if (i.hidden || i.offsetWidth === 0) continue;
      out[i.dataset.dock] = Number(i.style.getPropertyValue('--dsk-s') || 1);
    }
    return out;
  },
  scaleFor,
};
