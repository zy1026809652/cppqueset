/**
 * app.js —— 启动引导 + hash 路由 + 顶栏
 *
 * 为什么用 hash 而不是 history API：
 *   静态服务端只有一个 index.html，用 history 需要后端配 fallback 路由；
 *   而这个项目不许改 src，hash 路由零后端配合，双击打开也能跑。
 *
 * 启动顺序：
 *   1. 先把主题、音效、顶栏接好（这些不依赖网络）
 *   2. GET /api/auth/me 判断登录态（网络慢时这里会等一会儿，遮罩负责解释）
 *   3. 移除启动占位，进入路由
 */

import { api, setUnauthorizedHandler } from './api.js';
import { boot as authBoot, logout, currentUser, syncUser } from './auth.js';
import { checkMilestones } from './milestone.js';
import { $, esc, applyTheme, initTheme, toggleTheme, toast, zeroCanSpeak } from './ui.js';
import { initCustomize, setFxPaused } from './customize.js';
import { maybeShowWhatsNew } from './whatsnew.js?v=20261205a';
import { GlassKit } from './glasskit.js';
import { initLiveUpdate } from './live-update.js?v=20261205a';
import { sfx, wakeAudioOnFirstGesture } from './sound.js';
import { renderKnowledge, renderKnowledgePoint } from './knowledge.js?v=20261205a';
import { initTutor } from './tutor.js';
import { renderLogin } from './login.js?v=20261205a';
import { renderPassword } from './password.js';
import { renderMap, renderLevel } from './levels.js?v=20261205a';
import { renderProgress } from './progress.js';
import { renderGesp } from './gesp.js?v=20261205a';

const view = $('#view');
const topbar = $('#topbar');
const nav = $('.nav');
const userChip = $('#user-chip');
const logoutBtn = $('#btn-logout');
const soundBtn = $('#btn-sound');
const themeBtn = $('#btn-theme');
const volBtn = $('#btn-vol');
const fontCtl = $('#font-ctl');
const FONT_KEY = 'cq:font';
const FONT_SCALE_KEY = 'cq:font:scale';
const FONT_MIN = 0.8;
const FONT_MAX = 2.8;
const FONT_STEP = 0.1;

let cleanup = null;     // 上一个页面留下的清理函数（停轮询、取消请求、存草稿）
let renderSeq = 0;      // 防止快速切页时旧页面回写 DOM

/* ------------------------------------------------------------ 路由表 */

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/knowledge';
  const path = raw.split('?')[0];

  if (path === '/' || path === '' || path === '/map') return { name: 'map' };
  if (path === '/gesp') return { name: 'gesp' };
  if (path === '/login') return { name: 'login' };
  if (path === '/progress') return { name: 'progress' };
  if (path === '/password') return { name: 'password' };
  if (path === '/knowledge') return { name: 'knowledge' };
  if (path === '/admin') return { name: 'admin' };

  const kp = /^\/knowledge\/([a-z0-9][a-z0-9-]{0,63})$/.exec(path);
  if (kp) return { name: 'knowledge-point', slug: kp[1] };

  const m = /^\/level\/([a-z0-9][a-z0-9-]{0,47})$/.exec(path);
  if (m) return { name: 'level', slug: m[1] };

  return { name: 'unknown', path };
}

function markNav(name) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    a.classList.toggle('is-active', a.dataset.nav === name);
    if (a.dataset.nav === name) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function refreshHeader() {
  const user = currentUser();
  const loggedIn = Boolean(user);

  nav.hidden = !loggedIn;
  logoutBtn.hidden = !loggedIn;
  document.body.dataset.role = loggedIn ? (user.role || 'student') : '';

  // 教师后台入口：只有老师账号看得见，学生端不出现
  const adminLink = document.getElementById('nav-admin');
  if (adminLink) adminLink.hidden = !(loggedIn && user.role === 'teacher');

  if (loggedIn) {
    userChip.hidden = false;
    const points = user.role === 'student' && typeof user.points === 'number'
      ? `<button type="button" class="user-points" id="user-points" title="通过测试点可以赚积分" aria-label="我的积分，点开看说明">${Number(user.points) || 0} 分</button>`
      : '';
    userChip.innerHTML = `<i></i><b>${esc(user.displayName || user.username || '同学')}</b>${points}`;
    userChip.title = `${user.username || ''}${user.role === 'teacher' ? '（老师）' : ''}`;

    // 右上角那颗大按钮上的余额：老师没有积分，显示 “∞”
    const bal = document.getElementById('shop-balance');
    if (bal) {
      bal.textContent = user.role === 'teacher'
        ? '∞'
        : String(Number(user.points) || 0);
    }
  } else {
    userChip.hidden = true;
  }
}

/* ------------------------------------------------------------ 渲染 */

function fatal(err) {
  view.innerHTML = `
    <div class="panel panel-notch" style="padding:28px;max-width:640px;margin:40px auto">
      <h1 class="page-title">页面出问题了</h1>
      <p class="page-sub">${esc(err && err.message ? err.message : '未知错误')}</p>
      <p style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" data-act="retry">重新加载</button>
        <a class="btn btn-ghost" href="#/knowledge">回知识库</a>
      </p>
    </div>`;
  const btn = view.querySelector('[data-act="retry"]');
  if (btn) btn.addEventListener('click', () => render());
}

async function render() {
  let route = parseHash();
  const loggedIn = Boolean(currentUser());

  // 没登录：除了登录页，其它路由一律先回登录页。
  // 这里用 replaceState 而不是改 location.hash —— 后者会再触发一次 hashchange，
  // 变成「渲染→跳转→再渲染」的双份工作，而且 hash 已经是 #/login 时根本不触发。
  if (!loggedIn && route.name !== 'login') {
    history.replaceState(null, '', '#/login');
    route = { name: 'login' };
  }
  // 已登录还去登录页：直接进知识库（登录后默认页是知识库，先读再闯关）
  if (loggedIn && route.name === 'login') {
    history.replaceState(null, '', '#/knowledge');
    route = { name: 'knowledge' };
  }
  // 统一初始密码还没改：不管点哪个页面，一律拦到改密页。
  // 老师批量建号发的是同一个密码，不做这一步就等于全班共用账号 ——
  // 谁都能登别人的号看进度、替别人交作业。
  if (loggedIn && route.name !== 'password') {
    const me = currentUser();
    if (me && me.mustChangePassword) {
      history.replaceState(null, '', '#/password');
      route = { name: 'password' };
    }
  }

  /* 教师后台是主站的一条路由（不再新开标签页）。
     学生账号点进来直接回落，别让他看到一堆空表格。 */
  if (route.name === 'admin') {
    const me = currentUser();
    if (!me || me.role !== 'teacher') {
      toast('教师后台只对老师开放', 'warn');
      history.replaceState(null, '', '#/knowledge');
      route = { name: 'knowledge' };
    }
  }

  const mySeq = (renderSeq += 1);

  // 小精灵是常驻的，只在登录后挂一次；initTutor 内部幂等
  initTutor();

  if (cleanup) {
    try {
      cleanup();
    } catch {
      // 清理函数里出错不能挡住新页面
    }
    cleanup = null;
  }

  refreshHeader();
  // 登录页只要输入框和按钮：光标透镜、拖尾、悬停放大一律停掉
  setFxPaused('login', route.name === 'login');
  GlassKit.setPaused(route.name === 'login');
  // 每次换页都要重新扫一遍：新渲染出来的公告、阅读页、横幅都是新节点
  requestAnimationFrame(() => GlassKit.init());

  markNav(route.name === 'level' ? 'map' : route.name === 'knowledge-point' ? 'knowledge' : route.name);
  // 关卡页把浮动入口收进工具栏，避免压住编辑器与提交按钮
  document.body.classList.toggle('is-level', route.name === 'level');
  view.classList.toggle('is-wide', route.name === 'level');
  view.innerHTML = '';
  window.scrollTo(0, 0);

  let result = null;
  try {
    switch (route.name) {
      case 'login':
        result = renderLogin(view, { afterLogin: refreshHeader });
        break;
      case 'map':
        result = await renderMap(view);
        break;
      case 'level':
        result = await renderLevel(view, route.slug, {});
        break;
      case 'progress':
        result = await renderProgress(view);
        break;
      case 'password':
        result = renderPassword(view);
        break;
      case 'knowledge':
        result = await renderKnowledge(view);
        break;
      case 'knowledge-point':
        result = await renderKnowledgePoint(view, route.slug);
        break;
      case 'gesp':
        result = await renderGesp(view);
        break;
      case 'admin':
        result = await renderAdmin(view);
        break;
      default:
        view.innerHTML = `
          <div class="panel panel-notch" style="padding:28px;max-width:560px;margin:40px auto">
            <h1 class="page-title">这个地址不存在</h1>
            <p class="page-sub mono">${esc(route.path || '')}</p>
            <p style="margin-top:18px"><a class="btn btn-primary" href="#/map">回关卡地图</a></p>
          </div>`;
    }
  } catch (err) {
    if (mySeq === renderSeq) fatal(err);
    return;
  }

  // 渲染期间学生又点了别的关：丢弃这次结果，并把它的清理函数跑掉
  if (mySeq !== renderSeq) {
    if (typeof result === 'function') {
      try { result(); } catch { /* 忽略 */ }
    }
    return;
  }

  cleanup = typeof result === 'function' ? result : null;
  view.focus({ preventScroll: true });
}

/* ------------------------------------------------------------ 教师后台
   以前「教师后台」是新开一个标签页（/admin.html），老师要来回切窗口。
   现在它是主站的一条路由：同一个标签页里打开，返回键、字号、导航都还在。
   admin.js 是经典脚本（不是 module），这里按需注入，再让它自己挂载。 */
let adminAssetsPromise = null;

function loadAdminAssets() {
  if (adminAssetsPromise) return adminAssetsPromise;
  const addCss = (href) => {
    if (document.querySelector(`link[data-admin-css="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.adminCss = href;
    document.head.appendChild(link);
  };
  addCss('/css/admin.css?v=20261205a');
  addCss('/css/ideas-admin.css?v=20261205a');

  const loadScript = (src) => new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-admin-src="${src}"]`)) return resolve();
    const el = document.createElement('script');
    el.src = src;
    el.dataset.adminSrc = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error('后台脚本加载失败：' + src));
    document.body.appendChild(el);
  });

  adminAssetsPromise = loadScript('/js/admin.js?v=20261205a')
    .then(() => loadScript('/js/admin-cast.js?v=20261205a'))
    .then(() => {
      if (!window.CQAdmin) throw new Error('后台没挂上（CQAdmin 未就绪）');
      return window.CQAdmin;
    });
  return adminAssetsPromise;
}

async function renderAdmin(host) {
  /* 后台有自己的字号（默认 100%）：进来时接管 --font-global，离开时还回去 */
  const studentScale = currentFontScale();
  document.body.classList.add('admin-mode', 'admin-scope');
  host.classList.add('is-admin');
  host.innerHTML = '<div class="admin-mount" id="adminMount"><p class="admin-loading">正在打开教师后台…</p></div>';
  const mount = document.getElementById('adminMount');

  const admin = await loadAdminAssets();
  if (!document.body.classList.contains('admin-mode')) return null;   // 期间已经切走
  mount.innerHTML = '';
  await admin.mount(mount);

  return () => {
    try { admin.dispose(); } catch { /* 忽略 */ }
    document.body.classList.remove('admin-mode', 'admin-scope');
    host.classList.remove('is-admin');
    document.documentElement.style.setProperty('--font-global', String(studentScale));
  };
}

/* ------------------------------------------------------------ 顶栏交互 */

function wireHeader() {
  soundBtn.addEventListener('click', () => {
    const nextMuted = !sfx.isMuted();
    sfx.setMuted(nextMuted);
    soundBtn.setAttribute('aria-pressed', String(!nextMuted));
    soundBtn.title = nextMuted ? '音效已关闭' : '音效已开启';
    if (!nextMuted) sfx.tick();
  });

  themeBtn.addEventListener('click', () => {
    const next = toggleTheme();
    sfx.tick();
    toast(next === 'light' ? '已切到浅色主题' : '已切到深色主题', 'info');
    if (next === 'dark') nightLight();
  });

  if (volBtn) {
    volBtn.addEventListener('click', () => {
      const light = !sfx.isLight();
      sfx.setLight(light);
      volBtn.setAttribute('aria-pressed', String(light));
      volBtn.title = light ? '音效：轻（机房用，点击切到响）' : '音效：响（点击切到轻）';
      volBtn.setAttribute('aria-label', `切换音效音量档位，当前：${light ? '轻' : '响'}`);
      volBtn.querySelector('.tool-label').textContent = light ? '轻音' : '响音';
      if (light) toast('已切到轻音，机房里不吵', 'info');
    });
  }

  if (fontCtl) {
    fontCtl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-font-step]');
      if (!btn) return;
      setFontScale(currentFontScale() + Number(btn.dataset.fontStep) * FONT_STEP);
      sfx.tick();
    });
  }

  document.addEventListener('click', (e) => {
    const chip = e.target.closest('#user-points');
    if (!chip) return;
    showPointsPsst(chip);
  });

  logoutBtn.addEventListener('click', async () => {
    sfx.click();
    logoutBtn.disabled = true;
    await logout();
    logoutBtn.disabled = false;
    refreshHeader();
    if (location.hash === '#/login') render();
    else location.replace('#/login');
    toast('已退出登录', 'info');
  });
}

/* ------------------------------------------------------------ 启动 */

/**
 * 性能档位：full / balanced / lite / static
 * 决定氛围层、粒子、故障闪烁、地图绘制等特效的开销上限。
 * 支持 ?perf=xxx 手动覆盖（投屏、机房低端机、视觉验收用）。
 */
function detectPerf() {
  const PREF_KEY = 'cq:perf';
  const q = new URLSearchParams(location.search).get('perf');
  if (q === 'auto') { try { localStorage.removeItem(PREF_KEY); } catch { /* 忽略 */ } }
  else if (['full', 'balanced', 'lite', 'static'].includes(q)) {
    try { localStorage.setItem(PREF_KEY, q); } catch { /* 忽略 */ }
    return q;
  } else {
    try {
      const saved = localStorage.getItem(PREF_KEY);
      if (saved) return saved;
    } catch { /* 隐私模式 */ }
  }

  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection && navigator.connection.saveData;
  if (rm || saveData) return 'lite';

  const narrow = matchMedia('(max-width: 720px)').matches;
  const mem = navigator.deviceMemory || 8;
  const cpu = navigator.hardwareConcurrency || 8;
  if (narrow || mem <= 4 || cpu <= 4) return 'balanced';
  return 'full';
}

function readFont() {
  try { return localStorage.getItem(FONT_KEY) === 'large'; } catch { return false; }
}

/** 当前全局字号倍率（0.8–2.8），没存过就用 tokens.css 里的默认 1.69 */
function currentFontScale() {
  try {
    const v = Number(localStorage.getItem(FONT_SCALE_KEY));
    if (Number.isFinite(v) && v > 0) return Math.min(FONT_MAX, Math.max(FONT_MIN, v));
  } catch { /* 隐私模式 */ }
  return 1.69;
}

/**
 * 写全局字号：改一个 CSS 变量，420 处 calc() 一起跟着变；
 * 再广播一次，让地图 SVG 的字号属性重算（它是静态字符串，不会自动响应变量）。
 */
function setFontScale(raw, { quiet = false } = {}) {
  const v = Math.round(Math.min(FONT_MAX, Math.max(FONT_MIN, raw)) * 100) / 100;
  const root = document.documentElement;
  root.style.setProperty('--font-global', String(v));
  root.dataset.font = '';                    // 旧的两档大字号规则不再参与
  const label = document.querySelector('[data-font-val]');
  if (label) label.textContent = Math.round(v * 100) + '%';
  const minus = fontCtl && fontCtl.querySelector('[data-font-step="-1"]');
  const plus = fontCtl && fontCtl.querySelector('[data-font-step="1"]');
  if (minus) minus.disabled = v <= FONT_MIN + 0.001;
  if (plus) plus.disabled = v >= FONT_MAX - 0.001;
  try { localStorage.setItem(FONT_SCALE_KEY, String(v)); } catch { /* 忽略 */ }
  window.dispatchEvent(new CustomEvent('fontscalechange', { detail: v }));
  if (!quiet) toast('全局字号 ' + Math.round(v * 100) + '%', 'info');
}

function applyFont() { setFontScale(currentFontScale(), { quiet: true }); }

function nightLight() {
  if (sessionStorage.getItem('cq:theme:psst') === '1') return;
  if (!zeroCanSpeak('theme')) return;
  sessionStorage.setItem('cq:theme:psst', '1');
  const tip = document.createElement('span');
  tip.className = 'theme-psst';
  tip.setAttribute('aria-hidden', 'true');
  tip.innerHTML = '<i class="zero-dot"></i>零号：天黑啦，我也开灯了。';
  themeBtn.parentElement.appendChild(tip);
  setTimeout(() => tip.remove(), 2000);
}

let pointsTimer = null;
function showPointsPsst(chip) {
  if (chip.dataset.seen === '1') return;
  if (!zeroCanSpeak('points')) return;
  chip.dataset.seen = '1';
  const n = Number((chip.textContent || '').replace(/[^0-9]/g, '')) || 0;
  const tip = document.createElement('span');
  tip.className = 'points-psst';
  tip.textContent = n > 0
    ? '这是你自己攒的分，零号也想要，可它只会数数。'
    : '还没攒到分，过测试点就有了。';
  chip.parentElement.appendChild(tip);
  clearTimeout(pointsTimer);
  pointsTimer = setTimeout(() => tip.remove(), 2500);
}

function startWakeTip() {
  const boot = document.getElementById('boot');
  if (!boot) return;
  const timer = setTimeout(() => {
    if (!document.body.contains(boot)) return;
    if (!zeroCanSpeak('wake')) return;
    const tip = document.createElement('p');
    tip.className = 'wake-psst';
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = '零号陪你等着，它刚睡醒，动作慢。';
    boot.appendChild(tip);
    const t2 = setTimeout(() => {
      if (tip.isConnected) tip.textContent = '还在醒……零号先替你把草稿看好了。';
    }, 7000);
    setTimeout(() => { clearTimeout(t2); tip.remove(); }, 20000);
  }, 3000);
  const clear = () => clearTimeout(timer);
  window.addEventListener('hashchange', clear, { once: true });
  setTimeout(clear, 60000);
}

async function start() {
  document.documentElement.dataset.perf = detectPerf();
  // ?theme=dark|light 供截图与验收固定主题；不带参数时走 localStorage/系统偏好
  const qt = new URLSearchParams(location.search).get('theme');
  if (qt === 'light' || qt === 'dark') applyTheme(qt);
  initTheme();
  initCustomize();   // 全局外观：皮肤/光标/拖尾/零号，选择即生效
  wakeAudioOnFirstGesture();

  soundBtn.setAttribute('aria-pressed', String(!sfx.isMuted()));
  soundBtn.title = sfx.isMuted() ? '音效已关闭' : '音效已开启';
  applyFont(readFont());
  if (volBtn) {
    volBtn.setAttribute('aria-pressed', String(sfx.isLight()));
    volBtn.title = sfx.isLight() ? '音效：轻（机房用，点击切到响）' : '音效：响（点击切到轻）';
    volBtn.querySelector('.tool-label').textContent = sfx.isLight() ? '轻音' : '响音';
  }
  wireHeader();
  startWakeTip();

  /* 会话过期（401）时统一处理：清 UI 登录态，回登录页。
     但「从来没登录过的人」第一次打开站点也是 401 —— 那不是过期，
     再弹一句「登录过期了」只会让人以为自己弄丢了什么。 */
  let hadSession = false;
  setUnauthorizedHandler(() => {
    const onLogin = parseHash().name === 'login';
    refreshHeader();
    if (onLogin) return;
    location.replace('#/login');
    if (hadSession) toast('登录过期了，请重新登录', 'warn');
  });

  try {
    await authBoot();
    hadSession = Boolean(currentUser());
  } catch (err) {
    // 后端连不上也要让人看到登录页（而不是白屏），错误交给登录时的提示
    console.warn('[启动] 读取登录态失败：', err.message);
    // 401 只是「还没登录」，不是故障，别拿红字吓唬人
    if (!err || err.status !== 401) toast('服务器没连上，可以稍后刷新重试', 'bad');
  }

  // 部署了新版本就自动载入，不用学生手动刷新
  initLiveUpdate();

  topbar.hidden = false;
  const bootEl = document.getElementById('boot');
  if (bootEl) bootEl.remove();

  refreshHeader();
  checkMilestones();   // 有未读的里程碑就弹半屏通知（每满 4 关 +30）
  maybeShowWhatsNew(); // 每个学生接下来三次打开站点会看到「本次更新」

  // 判题加分发生在页面停留期间：顶栏原来要刷新整页才变，这里主动重拉一次本人信息。
  window.addEventListener('cq:points-changed', () => {
    const user = currentUser();
    if (!user || user.role !== 'student') return;
    syncUser()
      .then(() => {
        refreshHeader();
        checkMilestones();
      })
      .catch(() => { /* 拿不到就保留旧值，不影响当前页面 */ });
  });

  window.addEventListener('hashchange', render);
  await render();
}

start();
