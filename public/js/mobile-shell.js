/* ==========================================================================
 * mobile-shell.js —— 移动端外壳的行为层
 *
 * 所有者：移动端代理。只允许改这个文件与 mobile-shell.css。
 * 入口：index.html 里以 type="module" 在 app.js 之后加载。
 *
 * 职责：视口 ≤768px 或主指针为触屏时切换外壳——状态栏、桌面图标网格、底部横条、
 *       全屏视图滑入（桌面端的浮窗在移动端映射为全屏视图）、侧滑返回。
 * 约束：
 *   - 一律用中性名，禁止商标词。
 *   - 动效只用 tokens.css 的 --spring-* 弹簧（经 desktop-material.css 的 --sp-* 别名
 *     引用，时长用 --sp-*-dur，不写死毫秒）；尊重 prefers-reduced-motion 与 data-perf。
 *   - 桌面端形态必须完全不受影响：桌面视口下不注入任何节点、不写任何属性、
 *     不加任何样式类。
 *   - 本脚本加载失败时页面必须照常可用：所有样式都挂在 html[data-m-shell] 上，
 *     属性不存在 → 一条规则都不生效。
 * ========================================================================== */

const root = document.documentElement;
const body = document.body;

/* ------------------------------------------------------------ 形态判定 */

const MQ_MOBILE = '(max-width: 899px)';
let mq = null;
try { mq = window.matchMedia(MQ_MOBILE); } catch { mq = null; }

/* ?shell=desktop | mobile 手动覆盖（投屏、验收、触屏笔记本用），默认 auto */
function shellOverride() {
  try {
    const v = new URLSearchParams(location.search).get('shell');
    return v === 'desktop' || v === 'mobile' ? v : 'auto';
  } catch { return 'auto'; }
}

function wantsMobile() {
  const o = shellOverride();
  if (o === 'desktop') return false;
  if (o === 'mobile') return true;
  return Boolean(mq && mq.matches);
}

/* 只有桌面皮肤才有移动外壳（样式全部带 html[data-skin="sk-desktop"] 前缀） */
function skinOk() {
  return root.dataset.skin === 'sk-desktop';
}

const reduceMotion = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/* 从 CSS 变量里读弹簧的稳定时间（毫秒），不写死数字 */
function durMs(name, fallback) {
  try {
    const raw = getComputedStyle(root).getPropertyValue(name).trim();
    if (raw.endsWith('ms')) return parseFloat(raw) || fallback;
    if (raw.endsWith('s')) return (parseFloat(raw) || 0) * 1000 || fallback;
  } catch { /* 读不到就用兜底 */ }
  return fallback;
}

const perfLow = () => root.dataset.perf === 'lite' || root.dataset.perf === 'static';

/* ------------------------------------------------------------ 图标（内联 SVG 占位） */
/* 线条风格，24×24，描边宽度由 CSS 里的 --desk-icon-stroke 决定 */
const ICONS = {
  knowledge: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4.5h6a2.5 2.5 0 0 1 2 1 2.5 2.5 0 0 1 2-1h6v14h-6a2.5 2.5 0 0 0-2 1 2.5 2.5 0 0 0-2-1H4z"/><path d="M12 5.5v14"/></svg>',
  map: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5"/><path d="m15.2 8.8-2 4.4-4.4 2 2-4.4z"/></svg>',
  gesp: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="9" r="5"/><path d="m8.8 13.2-1.3 7 4.5-2.4 4.5 2.4-1.3-7"/></svg>',
  progress: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 4-5"/><circle cx="12" cy="17" r="1"/></svg>',
  shop: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 8h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
  tools: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="m8.5 10-2 2 2 2"/><path d="m15.5 10 2 2-2 2"/><path d="m13 9-2 6"/></svg>',
  admin: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M16 5.6a3.2 3.2 0 0 1 0 5.8"/><path d="M17.5 14.2a5.5 5.5 0 0 1 3 4.8"/></svg>',
  theme: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15.5 3.6a8.6 8.6 0 1 0 4.9 15.2 9.2 9.2 0 0 1-4.9-15.2z"/></svg>',
  sound: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5h3l4.5-3.5v12L7 14.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18.2 6.3a8 8 0 0 1 0 11.4"/></svg>',
  inbox: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/></svg>',
  tutor: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 5.5h15v10h-8.5l-4 3.5v-3.5h-2.5z"/><circle cx="9.5" cy="10.5" r="1"/><circle cx="14.5" cy="10.5" r="1"/></svg>',
  fun: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12 3 2.2 6.2L20.5 11l-6.3 1.8L12 19l-2.2-6.2L3.5 11l6.3-1.8z"/></svg>',
  more: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h9"/><path d="M17 7h3"/><circle cx="15" cy="7" r="2"/><path d="M4 17h3"/><path d="M11 17h9"/><circle cx="9" cy="17" r="2"/></svg>',
  back: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m14.5 5-7 7 7 7"/></svg>',
  signal: '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><g fill="currentColor" stroke="none"><rect class="m-sig-bar" x="2" y="13" width="3" height="5" rx="1"/><rect class="m-sig-bar" x="6.5" y="10" width="3" height="8" rx="1"/><rect class="m-sig-bar" x="11" y="6.5" width="3" height="11.5" rx="1"/><rect class="m-sig-bar" x="15.5" y="3" width="3" height="15" rx="1"/></g></svg>',
  wifi: '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M2.5 7.5a11 11 0 0 1 15 0"/><path d="M5.5 10.8a7 7 0 0 1 9 0"/><circle cx="10" cy="14.6" r="1.2" fill="currentColor" stroke="none"/></svg>',
  battery: '<svg class="ico m-sb-batt" viewBox="0 0 28 20" aria-hidden="true" focusable="false"><rect x="1" y="4" width="22" height="12" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".5"/><rect class="m-batt-fill" x="3" y="6" width="18" height="8" rx="2" fill="currentColor"/><rect x="24.5" y="8" width="2.2" height="4" rx="1.1" fill="currentColor" opacity=".5"/></svg>',
};

/* ------------------------------------------------------------ 图标网格的条目 */

const APPS = [
  { key: 'knowledge', name: '知识库', hash: '#/knowledge', tint: 'blue' },
  { key: 'map', name: '关卡地图', hash: '#/map', tint: 'green' },
  { key: 'gesp', name: '考级刷题', hash: '#/gesp', tint: 'orange' },
  { key: 'progress', name: '我的进度', hash: '#/progress', tint: 'purple' },
  { key: 'shop', name: '积分商城', proxy: '#btn-customize', tint: 'pink' },
  { key: 'tools', name: '工具箱', proxy: '#btn-toolbox', tint: 'indigo' },
  { key: 'inbox', name: '留言作业', proxy: '#cqInboxFab', tint: 'blue' },
  { key: 'tutor', name: '问问零号', proxy: '.tutor-fab', tint: 'teal' },
  { key: 'fun', name: '趣味菜单', proxy: '#btn-fun-menu', tint: 'orange' },
  { key: 'admin', name: '教师后台', hash: '#/admin', tint: 'indigo', teacherOnly: true },
  { key: 'theme', name: '主题', proxy: '#btn-theme', tint: 'teal' },
  { key: 'more', name: '更多', sheet: true, tint: 'gray' },
];

/* 工具面板：全部代理到现有控件，外壳不复制任何业务逻辑 */
const SHEET = [
  { label: '学习工具箱（80模板+128工具）', ico: 'tools', proxy: '#btn-toolbox' },
  { label: '老师留言箱与班级作业', ico: 'inbox', proxy: '#cqInboxFab' },
  { label: '问问零号（AI 助教）', ico: 'tutor', proxy: '.tutor-fab' },
  { label: '趣味互动菜单', ico: 'fun', proxy: '#btn-fun-menu' },
  { label: '切换主题', ico: 'theme', proxy: '#btn-theme' },
  { label: '特效分级（11档调节）', ico: 'theme', proxy: '#btn-fx-tier', hideIfLocked: true },
  { sep: true },
  { label: '字号缩小', ico: 'more', proxy: '[data-font-step="-1"]' },
  { label: '字号放大', ico: 'more', proxy: '[data-font-step="1"]' },
  { sep: true },
  { label: '搜索知识库', ico: 'knowledge', proxy: '.gdk-more-item[data-more="search"]' },
  { label: '回到顶部', ico: 'progress', proxy: '.gdk-more-item[data-more="top"]' },
  { label: '提个需求', ico: 'gesp', proxy: '.gdk-more-item[data-more="feedback"]' },
  { label: '积分商城', ico: 'shop', proxy: '#btn-customize' },
  { label: '退出登录', ico: 'admin', proxy: '#btn-logout', hideIfHidden: true },
];

/* ------------------------------------------------------------ 路由（与 app.js 的解析保持一致） */

function parseRoute() {
  const raw = (location.hash || '').replace(/^#/, '') || '/knowledge';
  const path = raw.split('?')[0];
  if (path === '/' || path === '' || path === '/map') return { name: 'map' };
  if (path === '/gesp') return { name: 'gesp' };
  if (path === '/login') return { name: 'login' };
  if (path === '/progress') return { name: 'progress' };
  if (path === '/password') return { name: 'password' };
  if (path === '/knowledge') return { name: 'knowledge' };
  if (path === '/admin') return { name: 'admin' };
  if (/^\/knowledge\/[a-z0-9][a-z0-9-]{0,63}$/.test(path)) return { name: 'knowledge-point' };
  if (/^\/level\/[a-z0-9][a-z0-9-]{0,47}$/.test(path)) return { name: 'level' };
  return { name: 'unknown' };
}

const TITLES = {
  knowledge: '知识库',
  'knowledge-point': '知识点',
  map: '关卡地图',
  level: '关卡',
  gesp: '考级刷题',
  progress: '我的进度',
  admin: '教师后台',
  login: '登录',
  password: '修改密码',
  unknown: '小铁匠',
};

/* 顶层页面：桌面态可以直接从图标进；深层页面（关卡 / 知识点）直接开全屏视图 */
const TOP_LEVEL = { knowledge: 1, map: 1, gesp: 1, progress: 1, admin: 1 };

/* ------------------------------------------------------------ 状态 */

let mounted = false;
let state = 'app';              // 'home' | 'app'
let nodes = null;               // 注入的节点
let stack = [];                 // 本会话走过的地址，用于「返回上一级」
let timers = [];
let clockTimer = null;
let drag = null;
let userActed = false;          // 学生是否已经自己点过东西（没点过才允许落到桌面态）
let lastRoute = parseRoute().name;

const view = () => document.getElementById('view');

function loggedIn() {
  const chip = document.getElementById('user-chip');
  return Boolean(chip && !chip.hidden);
}

/* 没登录 / 被迫改密时不允许回桌面：桌面上的图标全都进不去 */
function locked() {
  const r = parseRoute().name;
  return !loggedIn() || r === 'login' || r === 'password';
}

/* ------------------------------------------------------------ 构建节点 */

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}

function build() {
  const statusbar = el('div', 'm-statusbar', `
    <span class="m-sb-time" data-m-clock>--:--</span>
    <span class="m-sb-right">${ICONS.signal}${ICONS.wifi}${ICONS.battery}</span>`);
  statusbar.setAttribute('role', 'presentation');

  const appbar = el('div', 'm-appbar', `
    <button type="button" class="m-iconbtn" data-m-back aria-label="返回上一级">${ICONS.back}</button>
    <span class="m-appbar-title" data-m-title>小铁匠</span>
    <button type="button" class="m-iconbtn" data-m-tools aria-label="更多功能">${ICONS.more}</button>`);

  const grid = el('div', 'm-grid');
  grid.setAttribute('role', 'list');
  APPS.forEach((app) => {
    const tag = app.hash ? 'a' : 'button';
    const n = el(tag, 'm-app', `<span class="m-app-ico">${ICONS[app.key] || ''}</span><span class="m-app-name">${app.name}</span>`);
    if (app.hash) n.href = app.hash;
    else n.type = 'button';
    n.dataset.mApp = app.key;
    n.dataset.mTint = app.tint;
    n.setAttribute('role', 'listitem');
    grid.appendChild(n);
  });

  const home = el('div', 'm-home', `
    <div class="m-home-head">
      <p class="m-home-hello" data-m-hello>你好</p>
      <p class="m-home-sub" data-m-sub></p>
    </div>`);
  home.appendChild(grid);
  home.appendChild(el('p', 'm-home-tip', '点图标打开 · 底部横条上滑回桌面'));

  const bar = el('button', 'm-bar', '<i class="m-bar-pill"></i>');
  bar.type = 'button';
  bar.setAttribute('aria-label', '回到桌面');

  const zoom = el('div', 'm-zoom', '<span class="m-zoom-glyph"></span>');
  zoom.setAttribute('aria-hidden', 'true');

  const backdrop = el('div', 'm-sheet-backdrop');
  const sheet = el('div', 'm-sheet', '<div class="m-sheet-grab"></div><p class="m-sheet-title">更多功能</p>');
  const list = el('div', 'm-sheet-list');
  SHEET.forEach((it) => {
    if (it.sep) { list.appendChild(el('div', 'm-sheet-sep')); return; }
    const b = el('button', 'm-sheet-item', `${ICONS[it.ico] || ''}<span>${it.label}</span>`);
    b.type = 'button';
    b.dataset.mProxy = it.proxy;
    if (it.hideIfLocked && document.documentElement.dataset.fxLocked === '1') return;
    if (it.hideIfHidden) b.dataset.mHideIfHidden = '1';
    list.appendChild(b);
  });
  sheet.appendChild(list);
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', '更多功能');

  return { statusbar, appbar, home, bar, zoom, backdrop, sheet };
}

/* ------------------------------------------------------------ 挂载 / 卸载 */

function mount() {
  if (mounted) return;
  nodes = build();
  body.appendChild(nodes.home);
  body.appendChild(nodes.zoom);
  body.appendChild(nodes.appbar);
  body.appendChild(nodes.statusbar);
  body.appendChild(nodes.bar);
  body.appendChild(nodes.backdrop);
  body.appendChild(nodes.sheet);
  mounted = true;

  if (stack[stack.length - 1] !== location.hash) stack.push(location.hash);

  wire();
  startClock();
  syncAll();

  const r = parseRoute().name;
  state = (TOP_LEVEL[r] && !locked()) ? 'home' : 'app';
  root.dataset.mShell = state;
  if (state === 'home') { try { window.scrollTo(0, 0); } catch { /* 忽略 */ } }
}

function unmount() {
  if (!mounted) return;
  if (nodes) {
    Object.values(nodes).forEach((n) => { if (n && n.parentNode) n.parentNode.removeChild(n); });
  }
  nodes = null;
  mounted = false;
  timers.forEach(clearTimeout);
  timers = [];
  clearInterval(clockTimer);
  clockTimer = null;
  drag = null;
  delete root.dataset.mShell;
  const v = view();
  if (v) v.classList.remove('m-is-dragging', 'm-app-in', 'm-app-out');
  root.style.removeProperty('--m-drag');
  root.style.removeProperty('--m-drag-p');
}

function syncAll() {
  if (!mounted) return;
  syncTitle();
  syncHome();
  syncSheetItems();
}

function syncTitle() {
  if (!nodes) return;
  const t = nodes.appbar.querySelector('[data-m-title]');
  const r = parseRoute().name;
  if (t) t.textContent = TITLES[r] || TITLES.unknown;
  const back = nodes.appbar.querySelector('[data-m-back]');
  if (back) back.hidden = locked();
}

function syncHome() {
  if (!nodes) return;
  const hello = nodes.home.querySelector('[data-m-hello]');
  const sub = nodes.home.querySelector('[data-m-sub]');
  const chip = document.getElementById('user-chip');
  const nameEl = chip && chip.querySelector('b');
  const name = nameEl ? nameEl.textContent.trim() : '';
  const h = new Date().getHours();
  const greet = h < 6 ? '夜深了' : h < 11 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好';
  if (hello) hello.textContent = name ? `${greet}，${name}` : greet;
  if (sub) {
    const bal = document.getElementById('shop-balance');
    const pts = bal ? bal.textContent.trim() : '';
    sub.textContent = pts && pts !== '0' ? `当前积分 ${pts}` : '选一个应用开始';
  }
  const adminLink = document.getElementById('nav-admin');
  const teacher = Boolean(adminLink && !adminLink.hidden);
  nodes.home.querySelectorAll('[data-m-app]').forEach((n) => {
    const app = APPS.find((a) => a.key === n.dataset.mApp);
    if (app && app.teacherOnly) n.hidden = !teacher;
  });
}

function syncSheetItems() {
  if (!nodes) return;
  nodes.sheet.querySelectorAll('[data-m-hide-if-hidden]').forEach((b) => {
    const t = document.querySelector(b.dataset.mProxy);
    b.hidden = !t || t.hidden;
  });
}

/* ------------------------------------------------------------ 状态栏：真实时间与电量 */

function pad2(n) { return (n < 10 ? '0' : '') + n; }

function tickClock() {
  if (!nodes) return;
  const d = new Date();
  const c = nodes.statusbar.querySelector('[data-m-clock]');
  if (c) c.textContent = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function startClock() {
  tickClock();
  clearInterval(clockTimer);
  clockTimer = setInterval(tickClock, 15000);

  /* 电量：能拿到真实数据就用真实的，拿不到就留中性占位（满格、不写数字） */
  try {
    if (typeof navigator.getBattery === 'function') {
      navigator.getBattery().then((b) => {
        const apply = () => {
          const box = nodes && nodes.statusbar.querySelector('.m-sb-batt');
          if (!box) return;
          box.style.setProperty('--m-batt', String(Math.max(0.06, Math.min(1, b.level || 1))));
          box.setAttribute('aria-label', `电量 ${Math.round((b.level || 1) * 100)}%`);
        };
        apply();
        b.addEventListener('levelchange', apply);
        b.addEventListener('chargingchange', apply);
      }).catch(() => { /* 不支持就算了 */ });
    }
  } catch { /* 忽略 */ }

  /* 信号格：按网络类型给一个中性读数，没有就满格 */
  try {
    const conn = navigator.connection;
    const bars = nodes.statusbar.querySelectorAll('.m-sig-bar');
    const apply = () => {
      const t = conn && conn.effectiveType;
      const n = t === 'slow-2g' ? 1 : t === '2g' ? 2 : t === '3g' ? 3 : 4;
      bars.forEach((b, i) => { b.style.opacity = i < n ? '1' : '0.28'; });
    };
    apply();
    if (conn && conn.addEventListener) conn.addEventListener('change', apply);
  } catch { /* 忽略 */ }
}

/* ------------------------------------------------------------ 放大层（共享元素过渡） */

function setZoomFrom(tile) {
  const z = nodes.zoom;
  const r = tile.getBoundingClientRect();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const rad = parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 0;
  z.style.setProperty('--mz-t', r.top + 'px');
  z.style.setProperty('--mz-r', (W - r.right) + 'px');
  z.style.setProperty('--mz-b', (H - r.bottom) + 'px');
  z.style.setProperty('--mz-l', r.left + 'px');
  z.style.setProperty('--mz-rad', rad + 'px');
  z.style.setProperty('--mz-s', '0.9');
  z.style.setProperty('--mz-ox', (r.left + r.width / 2) + 'px');
  z.style.setProperty('--mz-oy', (r.top + r.height / 2) + 'px');
  z.style.setProperty('--mz-gx', (r.left + r.width / 2) + 'px');
  z.style.setProperty('--mz-gy', (r.top + r.height / 2) + 'px');
  z.style.setProperty('--mz-gs', Math.round(r.width) + 'px');
  const g = z.querySelector('.m-zoom-glyph');
  if (g) {
    g.innerHTML = tile.innerHTML;
    try { g.style.color = getComputedStyle(tile).color; } catch { /* 忽略 */ }
  }
}

function zoomRun() {
  const z = nodes.zoom;
  z.classList.remove('is-to', 'is-run', 'is-fade');
  z.classList.add('is-on');
  void z.offsetWidth;                 // 起点先落地，再给过渡
  z.classList.add('is-run');
  void z.offsetWidth;
  z.classList.add('is-to');
}

function zoomEnd() {
  if (!nodes) return;
  const z = nodes.zoom;
  z.classList.remove('is-on', 'is-run', 'is-to', 'is-fade');
}

function later(fn, ms) {
  const id = setTimeout(() => {
    timers = timers.filter((t) => t !== id);
    fn();
  }, ms);
  timers.push(id);
  return id;
}

/* 打开：图标矩形 → 铺满全屏 */
function openFromTile(tile, after) {
  if (!mounted || state !== 'home') { if (after) after(); return; }
  if (reduceMotion() || perfLow()) {
    state = 'app';
    root.dataset.mShell = 'app';
    try { window.scrollTo(0, 0); } catch { /* 忽略 */ }
    if (after) after();
    return;
  }
  setZoomFrom(tile);
  state = 'app';
  root.dataset.mShell = 'app';
  try { window.scrollTo(0, 0); } catch { /* 忽略 */ }
  zoomRun();
  if (after) after();
  const d = durMs('--m-dur-window', 600);
  later(() => {
    if (!nodes) return;
    nodes.zoom.classList.add('is-fade');
    later(zoomEnd, durMs('--m-dur-menu', 380));
  }, d);
}

/* 收起：全屏 → 缩回对应图标 */
function closeToTile(tile) {
  if (!mounted) return;
  if (reduceMotion() || perfLow() || !tile) {
    state = 'home';
    root.dataset.mShell = 'home';
    zoomEnd();
    return;
  }
  setZoomFrom(tile);
  const z = nodes.zoom;
  z.classList.remove('is-to', 'is-fade');
  z.classList.add('is-on');
  void z.offsetWidth;
  z.classList.add('is-run');
  state = 'home';
  root.dataset.mShell = 'home';
  later(zoomEnd, durMs('--m-dur-window', 600) + 40);
}

function tileForRoute(name) {
  if (!nodes) return null;
  const key = name === 'level' ? 'map' : name === 'knowledge-point' ? 'knowledge' : name;
  return nodes.home.querySelector(`[data-m-app="${key}"] .m-app-ico`)
    || nodes.home.querySelector('[data-m-app="knowledge"] .m-app-ico');
}

/* ------------------------------------------------------------ 导航动作 */

function goHome() {
  if (!mounted || state !== 'app') return;
  if (locked()) return;
  closeToTile(tileForRoute(parseRoute().name));
  try { window.scrollTo(0, 0); } catch { /* 忽略 */ }
}

function goBack() {
  if (!mounted) return;
  if (state === 'home') return;
  if (locked()) return;
  const prev = prevHash();
  if (prev && prev !== location.hash) {
    location.hash = prev;
  } else {
    goHome();
  }
}

/* 地址栈的栈顶可能因为 app.js 的 replaceState 而过期，这里做一次对齐 */
function prevHash() {
  const h = location.hash;
  if (stack[stack.length - 1] !== h) return stack[stack.length - 1] || null;
  return stack.length >= 2 ? stack[stack.length - 2] : null;
}

function openSheet() {
  if (!nodes) return;
  syncSheetItems();
  nodes.sheet.classList.add('is-on');
  nodes.backdrop.classList.add('is-on');
}

function closeSheet() {
  if (!nodes) return;
  nodes.sheet.classList.remove('is-on');
  nodes.backdrop.classList.remove('is-on');
}

function proxyClick(sel) {
  const t = document.querySelector(sel);
  if (!t || t.hidden) return false;
  try { t.click(); return true; } catch { return false; }
}

/* ------------------------------------------------------------ 事件接线 */

function isFormField(node) {
  if (!node || !node.closest) return false;
  return Boolean(node.closest('input, textarea, select, [contenteditable="true"], .CodeMirror, .cm-editor'));
}

function inDialog(node) {
  if (!node || !node.closest) return false;
  return Boolean(node.closest('[role="dialog"], .cz-panel, .gdk-more, .m-sheet'));
}

function onHashChange() {
  const h = location.hash;
  const prevRoute = lastRoute;
  lastRoute = parseRoute().name;
  /* 登录 / 改密页是「还没进系统」，从它们跳出来不算学生自己点的 */
  if (prevRoute !== 'login' && prevRoute !== 'password') userActed = true;
  if (stack.length >= 2 && stack[stack.length - 2] === h) stack.pop();
  else stack.push(h);
  if (!mounted) return;
  syncAll();
  const r = lastRoute;
  if (locked()) {
    if (state === 'home') { state = 'app'; root.dataset.mShell = 'app'; }
    return;
  }
  /* 刚登录完 / 改完密码：落到桌面（图标网格），像开机进桌面一样 */
  if ((prevRoute === 'login' || prevRoute === 'password') && TOP_LEVEL[r] && state !== 'home') {
    state = 'home';
    root.dataset.mShell = 'home';
    try { window.scrollTo(0, 0); } catch { /* 忽略 */ }
    return;
  }
  /* 桌面态下换成了深层地址（关卡 / 知识点）：直接进全屏视图 */
  if (state === 'home' && !TOP_LEVEL[r]) {
    state = 'app';
    root.dataset.mShell = 'app';
  }
}

function wire() {
  /* 图标网格 */
  nodes.home.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-m-app]');
    if (!tile || tile.hidden) return;
    const app = APPS.find((a) => a.key === tile.dataset.mApp);
    if (!app) return;
    e.preventDefault();
    userActed = true;
    const ico = tile.querySelector('.m-app-ico') || tile;
    if (app.sheet) { openSheet(); return; }
    if (app.proxy) { proxyClick(app.proxy); return; }
    if (app.hash) {
      openFromTile(ico, () => {
        if (location.hash !== app.hash) location.hash = app.hash;
        else { state = 'app'; root.dataset.mShell = 'app'; }
      });
    }
  });

  /* 应用栏 */
  nodes.appbar.addEventListener('click', (e) => {
    if (e.target.closest('[data-m-back]')) { goBack(); return; }
    if (e.target.closest('[data-m-tools]')) openSheet();
  });

  /* 工具面板 */
  nodes.sheet.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m-proxy]');
    if (!b) return;
    closeSheet();
    proxyClick(b.dataset.mProxy);
    later(syncAll, 120);
  });
  nodes.backdrop.addEventListener('click', closeSheet);

  /* 底部横条：上滑（或轻点）回桌面 */
  nodes.bar.addEventListener('click', () => goHome());
  nodes.bar.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    drag = { kind: 'home', x0: e.touches[0].clientX, y0: e.touches[0].clientY, t0: Date.now(), active: false };
  }, { passive: true });

  /* 侧滑返回：从左边缘往右拖 */
  document.addEventListener('touchstart', (e) => {
    if (!mounted || state !== 'app' || locked()) return;
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX > 28) return;
    if (isFormField(e.target) || inDialog(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('.m-bar, .part-tabs, .symbol-bar, .map-toc-track, pre, table, .kb-code, .st-tabs, .cz-tabs')) return;
    drag = { kind: 'back', x0: t.clientX, y0: t.clientY, t0: Date.now(), active: false, dx: 0 };
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!drag || !mounted) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    const dx = t.clientX - drag.x0;
    const dy = t.clientY - drag.y0;
    if (!drag.active) {
      if (drag.kind === 'back') {
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
        drag.active = true;
        const v = view();
        if (v) v.classList.add('m-is-dragging');
      } else {
        if (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(dx)) return;
        drag.active = true;
      }
    }
    if (drag.kind === 'back') {
      const w = window.innerWidth || 1;
      const p = Math.max(0, Math.min(1, dx / (w * 0.7)));
      drag.dx = Math.max(0, dx);
      root.style.setProperty('--m-drag', String(Math.round(drag.dx)));
      root.style.setProperty('--m-drag-p', p.toFixed(3));
      if (e.cancelable) e.preventDefault();
    } else if (drag.kind === 'home' && drag.active) {
      if (dy < -36) { drag = null; goHome(); }
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false });

  const endDrag = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!mounted) return;
    const v = view();
    if (v) v.classList.remove('m-is-dragging');
    if (d.kind !== 'back' || !d.active) return;
    const w = window.innerWidth || 1;
    const dt = Math.max(12, Date.now() - d.t0);
    const velocityPxPerSec = (d.dx / dt) * 1000;
    const projected = d.dx + (velocityPxPerSec / 1000) * (0.998 / (1 - 0.998));
    const commit = d.dx > w * 0.30 || (projected > w * 0.42 && d.dx > 28);
    root.style.setProperty('--m-drag', '0');
    root.style.setProperty('--m-drag-p', '0');
    if (commit) {
      if (reduceMotion()) {
        goBack();
      } else {
        root.style.setProperty('--m-drag', String(Math.round(w)));
        later(() => { root.style.setProperty('--m-drag', '0'); goBack(); }, 140);
      }
    }
  };
  document.addEventListener('touchend', endDrag, { passive: true });
  document.addEventListener('touchcancel', endDrag, { passive: true });

  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('skinchanged', reevaluate);
  window.addEventListener('cq:points-changed', () => later(syncHome, 400));
  window.addEventListener('resize', reevaluate);
  if (mq && mq.addEventListener) mq.addEventListener('change', reevaluate);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nodes && nodes.sheet.classList.contains('is-on')) closeSheet();
  });
}

/* ------------------------------------------------------------ 形态切换 */

function reevaluate() {
  const want = wantsMobile() && skinOk();
  if (want && !mounted) { mount(); return; }
  if (!want && mounted) { unmount(); return; }
  if (mounted) {
    /* 皮肤换成了别的：桌面皮肤之外没有移动外壳的样式，直接收起 */
    syncAll();
  }
}

/* 启动：地址栈先记一格，形态就绪后再挂 */
stack.push(location.hash);
reevaluate();

/* 登录态在 app.js 的 authBoot 之后才定：等它把顶栏亮出来、并且确认已登录后，
   学生还没自己点过任何东西、落点又是顶层页面时，先给桌面（图标网格）。 */
let bootDone = false;
const bootWatch = setInterval(() => {
  if (!mounted || bootDone) return;
  const top = document.getElementById('topbar');
  if (!top || top.hidden) return;
  syncAll();
  if (locked()) return;              // 还没登录：继续等
  bootDone = true;
  clearInterval(bootWatch);
  if (!userActed && TOP_LEVEL[parseRoute().name] && state !== 'home') {
    state = 'home';
    root.dataset.mShell = 'home';
    try { window.scrollTo(0, 0); } catch { /* 忽略 */ }
  }
}, 200);
later(() => clearInterval(bootWatch), 10000);

/* 调试与自测用的只读出口（不影响页面行为） */
window.__mobileShell = {
  get mounted() { return mounted; },
  get state() { return state; },
  open: () => { if (mounted && state === 'home') { state = 'app'; root.dataset.mShell = 'app'; } },
  home: () => goHome(),
};
