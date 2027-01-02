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

import { api, setUnauthorizedHandler } from './api.js?v=20261224g';
import { boot as authBoot, logout, currentUser, syncUser, clearLocalSession } from './auth.js?v=20261224g';
import { checkMilestones } from './milestone.js?v=20261224g';
import { $, esc, applyTheme, initTheme, toggleTheme, currentTheme, toast, zeroCanSpeak } from './ui.js?v=20261224g';
import { beginPageTransition, initSheen, applyThemeReveal } from './desktop-motion.js?v=20261224g';
import { initCustomize, setFxPaused } from './customize.js?v=20261224g';
import { maybeShowWhatsNew } from './whatsnew.js?v=20261224g';
import { GlassKit } from './glasskit.js?v=20261224g';
import { initLiveUpdate } from './live-update.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';
import { renderKnowledge, renderKnowledgePoint } from './knowledge.js?v=20270102c';
import { initTutor } from './tutor.js?v=20261226c';
import { renderLogin } from './login.js?v=20261224g';
import { renderPassword } from './password.js?v=20261224g';
import { renderMap, renderLevel } from './levels.js?v=20270102c';
import { renderProgress } from './progress.js?v=20270102c';
import { renderGesp } from './gesp.js?v=20270102c';
import { renderRescue } from './rescue.js?v=20261224g';
import { flushPending as flushSubmissionOutbox } from './code-outbox.js?v=20270102c';

const view = $('#view');
const topbar = $('#topbar');
const nav = $('.nav');
const userChip = $('#user-chip');
const logoutBtn = $('#btn-logout');
const themeBtn = $('#btn-theme');
const fontCtl = $('#font-ctl');
const FONT_KEY = 'cq:font';
const FONT_SCALE_KEY = 'cq:font:scale';
/* 旧版把默认 1.69 静默写进了 localStorage，导致改默认值后老用户仍停在 169% */
const FONT_MIGRATE_KEY = 'cq:font:migrated-99';
const FONT_MIN = 0.8;
const FONT_MAX = 2.8;
const FONT_STEP = 0.1;

let cleanup = null;     // 上一个页面留下的清理函数（停轮询、取消请求、存草稿）
let renderSeq = 0;      // 防止快速切页时旧页面回写 DOM
/* #22 记住每个页面离开时的滚动位置：地图 / 知识库 / 考级动辄几千像素，回来不该回到顶部 */
const scrollMemo = new Map();
let lastRenderedHash = '';
let hadSession = false;
let onlineFlushBound = false;

function bindOnlineOutboxFlush() {
  if (onlineFlushBound) return;
  onlineFlushBound = true;
  window.addEventListener('online', () => {
    if (currentUser()) flushSubmissionOutbox().catch(() => {});
  });
}

/* ------------------------------------------------------------ 路由表 */

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/knowledge';
  const cleaned = raw.split('?')[0].replace(/\/+$/, '').toLowerCase() || '/';
  const path = cleaned;

  if (path === '/' || path === '' || path === '/map') return { name: 'map' };
  if (path === '/gesp') return { name: 'gesp' };
  if (path === '/rescue') return { name: 'rescue' };
  if (path === '/login') return { name: 'login' };
  if (path === '/progress') return { name: 'progress' };
  if (path === '/password') return { name: 'password' };
  if (path === '/knowledge') return { name: 'knowledge' };
  if (path === '/admin') return { name: 'admin' };

  const kp = /^\/knowledge\/([a-z0-9][a-z0-9-]{0,63})$/.exec(path);
  if (kp) return { name: 'knowledge-point', slug: kp[1] };

  const m = /^\/level\/([a-z0-9][a-z0-9-]{0,47})$/.exec(path);
  if (m) return { name: 'level', slug: m[1] };

  return { name: 'unknown', path: raw.split('?')[0] };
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
  document.body.classList.toggle('is-logged-out', !loggedIn);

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
    if (window.CQStudentInbox && typeof window.CQStudentInbox.boot === 'function') {
      window.CQStudentInbox.boot();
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
        <button type="button" class="btn btn-primary" data-act="retry">重新加载</button>
        <button type="button" class="btn btn-ghost" data-act="copy-err">复制错误信息</button>
        <a class="btn btn-ghost" href="#/knowledge">回知识库</a>
      </p>
    </div>`;
  const btn = view.querySelector('[data-act="retry"]');
  if (btn) btn.addEventListener('click', () => render());
  /* #84 错误边界补「复制错误信息」：老师远程排查不用让学生手抄一屏报错 */
  const copyBtn = view.querySelector('[data-act="copy-err"]');
  if (copyBtn) copyBtn.addEventListener('click', () => {
    const text = `页面：${location.href}\n时间：${new Date().toLocaleString()}\n错误：${(err && err.message) || '未知错误'}\n${(err && err.stack) ? String(err.stack).slice(0, 1600) : ''}`;
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        toast(ok ? '错误信息已复制，发给老师就行' : '复制失败，请截图发给老师', ok ? 'ok' : 'warn');
      } catch { toast('复制失败，请截图发给老师', 'warn'); }
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => toast('错误信息已复制，发给老师就行', 'ok')).catch(fallback);
    else fallback();
  });
}

async function render() {
  /* #22 离开旧页前先记下滚动位置（此时 DOM 还是旧页，scrollY 才是真实值） */
  if (lastRenderedHash && lastRenderedHash !== (location.hash || '#/knowledge')) {
    scrollMemo.set(lastRenderedHash, window.scrollY || 0);
  }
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
    history.replaceState(null, '', '#/map');
    route = { name: 'map' };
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

  /* 浏览器标签 / 历史记录里能看出每一页是什么，而不是永远一个站名 */
  const TITLES = {
    login: '登录', map: '闯关地图', gesp: '考级刷题', rescue: 'GESP 救急', progress: '我的进度',
    knowledge: '知识库', 'knowledge-point': '知识文章', level: '做题', password: '修改密码', admin: '教师后台', unknown: '页面不存在',
  };
  document.title = `${TITLES[route.name] || '学习'} · 小铁匠少儿编程`;

  const mySeq = (renderSeq += 1);
  view.dataset.renderSeq = String(mySeq);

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
  // 做题页自动静心模式：停掉娱乐浮层粒子与花哨拖尾，把注意力 100% 留给题目与代码
  setFxPaused('level-quiet', route.name === 'level');
  GlassKit.setPaused(route.name === 'login');
  // 每次换页都要重新扫一遍：新渲染出来的公告、阅读页、横幅都是新节点
  requestAnimationFrame(() => GlassKit.init());

  markNav(route.name === 'level' ? 'map' : route.name === 'knowledge-point' ? 'knowledge' : route.name);
  // 关卡页把浮动入口收进工具栏，避免压住编辑器与提交按钮
  document.body.classList.toggle('is-level', route.name === 'level');
  document.body.classList.toggle('is-level-quiet', route.name === 'level');
  // 内嵌教师后台自带顶栏，隐藏学生顶栏避免双顶栏叠加
  topbar.hidden = route.name === 'admin';
  /* 切页动效（macOS 改版）：旧页缩到 97% 淡出 → 玻璃骨架屏 → 新页推拉 / 窗口生长。
     必须在清空 view 之前开始，骨架屏才知道旧页占多大一块。 */
  const pageFx = beginPageTransition(view, route.name);
  /* 版心类由各自的渲染函数再加回来：不先清掉，从知识库切到地图会
     带着 is-shelf 的宽版心走 */
  view.classList.remove('is-reading', 'is-shelf');
  view.classList.toggle('is-wide', route.name === 'level');
  view.innerHTML = '';
  window.scrollTo(0, 0);

  let result = null;
  try {
    switch (route.name) {
      case 'login':
        result = renderLogin(view, {
          afterLogin: () => {
            hadSession = true;
            refreshHeader();
            flushSubmissionOutbox().catch(() => {});
            bindOnlineOutboxFlush();
            checkMilestones();
            if (currentUser()?.role !== 'teacher' && parseHash().name !== 'admin') maybeShowWhatsNew();
          },
        });
        break;
      case 'map':
        result = await renderMap(view);
        break;
      case 'level':
        result = await renderLevel(view, route.slug, {});
        try {
          const lvTitle = (view.querySelector('h1, .lv-title')?.textContent || route.slug).trim();
          localStorage.setItem('cq:resume:v1', JSON.stringify({
            hash: `#/level/${route.slug}`,
            title: lvTitle,
            kind: 'level',
            sub: '闯关做题',
            at: Date.now(),
          }));
        } catch {}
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
      case 'rescue':
        result = renderRescue(view);
        break;
      case 'admin':
        result = await renderAdmin(view);
        break;
      default:
        view.innerHTML = `
          <div class="panel panel-notch" style="padding:28px;max-width:560px;margin:40px auto">
            <h1 class="page-title">这个地址不存在</h1>
            <p class="page-sub mono">${esc(route.path || '')}</p>
            <p style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap">
              <a class="btn btn-primary" href="#/map">回关卡地图</a>
              <a class="btn btn-ghost" href="#/knowledge">回知识库</a>
            </p>
          </div>`;
    }
  } catch (err) {
    pageFx.abort();
    if (mySeq === renderSeq) fatal(err);
    return;
  }

  // 渲染期间学生又点了别的关：丢弃这次结果，并把它的清理函数跑掉
  if (mySeq !== renderSeq) {
    pageFx.abort();
    if (typeof result === 'function') {
      try { result(); } catch { /* 忽略 */ }
    }
    return;
  }

  cleanup = typeof result === 'function' ? result : null;
  pageFx.finish();     // 内容已就绪：收起骨架屏，新页弹入
  view.focus({ preventScroll: true });
  /* #22 回到之前离开的页面：恢复滚动位置（新页面没有记录就保持顶部） */
  const finalHash = location.hash || '#/knowledge';
  lastRenderedHash = finalHash;
  const restoreY = route.name === 'admin' ? 0 : (scrollMemo.get(finalHash) || 0);
  if (restoreY > 0) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try { window.scrollTo(0, restoreY); } catch { /* 忽略 */ }
    }));
  }
}

/* ------------------------------------------------------------ 教师后台
   以前「教师后台」是新开一个标签页（/admin.html），老师要来回切窗口。
   现在它是主站的一条路由：同一个标签页里打开，返回键、字号、导航都还在。
   admin.js 是经典脚本（不是 module），这里按需注入，再让它自己挂载。 */
let adminAssetsPromise = null;

function loadAdminAssets() {
  if (adminAssetsPromise) return adminAssetsPromise;
  const typoLink = document.querySelector('link[href*="/css/typography.css"]');
  const loadCss = (href) => new Promise((resolve) => {
    const existing = document.querySelector(`link[data-admin-css="${href}"]`);
    if (existing) { existing.disabled = false; return resolve(); }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.adminCss = href;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    // 插入到 apple-hig-layout.css 之前，与 /admin.html 保持相同级联顺序
    const anchor = document.querySelector('link[href*="/css/apple-hig-layout.css"]');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(link, anchor);
    else document.head.appendChild(link);
  });
  // 与 /admin.html 保持完全一致的层叠顺序：admin CSS 全部位于 apple-hig-layout.css 之前
  const cssPromises = [
    loadCss('/css/admin.css?v=20261224g'),
    loadCss('/css/ideas-admin.css?v=20261224g'),
    loadCss('/css/admin-v4.css?v=20261224g'),
    loadCss('/css/admin-v6.css?v=20261224g'),
    loadCss('/css/admin-dock-home.css?v=20261224g'),
    loadCss('/css/admin-hig.css?v=20261226c'),
    loadCss('/css/admin-focus.css?v=20261226f'),
    loadCss('/css/learning-loop-2027.css?v=20270102a'),
  ];

  const loadScript = (src) => new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-admin-src="${src}"]`)) return resolve();
    const el = document.createElement('script');
    el.src = src;
    el.dataset.adminSrc = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error('后台脚本加载失败：' + src));
    document.body.appendChild(el);
  });

  const scriptChain = loadScript('/js/admin.js?v=20270102a')
    .then(() => loadScript('/js/admin-v5.js?v=20261224g'))
    .then(() => loadScript('/js/admin-v6.js?v=20261224g'))
    .then(() => loadScript('/js/admin-classroom.js?v=20261224g'))
    .then(() => loadScript('/js/admin-cast.js?v=20261224g'))
    .then(() => loadScript('/js/admin-focus.js?v=20261226f'))
    .then(() => {
      if (!window.CQAdmin) throw new Error('后台没挂上（CQAdmin 未就绪）');
      return window.CQAdmin;
    });

  adminAssetsPromise = Promise.all([Promise.all(cssPromises), scriptChain])
    .then(([, api]) => api)
    .catch((err) => {
      adminAssetsPromise = null;
      throw err;
    });
  return adminAssetsPromise;
}

async function renderAdmin(host) {
  /* 后台有自己的字号（默认 100%）与独立顶栏：进来时隐藏学生顶栏、挂载 admin 类，离开时全部复原 */
  const studentScale = currentFontScale();
  topbar.hidden = true;
  document.body.classList.add('admin', 'admin-mode', 'admin-scope');
  document.querySelectorAll('link[data-admin-css]').forEach((l) => { l.disabled = false; });
  host.classList.add('is-admin');
  host.innerHTML = '<div class="admin-mount" id="adminMount"><p class="admin-loading">正在打开教师后台…</p></div>';
  const mount = document.getElementById('adminMount');

  const admin = await loadAdminAssets();
  if (!document.body.classList.contains('admin-mode')) return null;   // 期间已经切走
  mount.innerHTML = '';
  await admin.mount(mount);

  return () => {
    try { admin.dispose(); } catch { /* 忽略 */ }
    document.body.classList.remove('admin', 'admin-mode', 'admin-scope');
    document.querySelectorAll('link[data-admin-css]').forEach((l) => { l.disabled = true; });
    host.classList.remove('is-admin');
    topbar.hidden = false;
    document.documentElement.style.setProperty('--font-global', String(studentScale));
  };
}

/* ------------------------------------------------------------ 顶栏交互 */

function wireHeader() {
  themeBtn.addEventListener('click', () => {
    /* macOS 改版：主题从按钮位置圆形扩散开（View Transitions）。
       圆心取按钮自身中心，键盘触发点击时也能落在对的地方。 */
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    const box = themeBtn.getBoundingClientRect();
    applyThemeReveal(box.left + box.width / 2, box.top + box.height / 2, () => { toggleTheme(); });
    sfx.tick();
    toast(next === 'light' ? '已切到浅色主题' : '已切到深色主题', 'info');
    if (next === 'dark') nightLight();
  });

  if (fontCtl) {
    fontCtl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-font-step]');
      if (!btn) return;
      setFontScale(currentFontScale() + Number(btn.dataset.fontStep) * FONT_STEP);
      sfx.tick();
    });
  }

  // 顶栏「显示」收纳气泡：将字号 / 主题 / 特效 / 趣味收拢，保持顶栏清爽
  const dispBtn = document.getElementById('btn-display-menu');
  const dispPop = document.getElementById('stu-prefs-pop');
  if (dispBtn && dispPop) {
    const setDispOpen = (open) => {
      dispPop.hidden = !open;
      dispBtn.setAttribute('aria-expanded', String(open));
    };
    dispBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setDispOpen(dispPop.hidden);
      sfx.tick();
    });
    dispPop.addEventListener('click', (e) => {
      if (e.target.closest('#btn-fx-tier, #btn-fun-menu')) setDispOpen(false);
    });
    document.addEventListener('click', (e) => {
      if (!dispPop.hidden && !dispPop.contains(e.target) && !dispBtn.contains(e.target)) {
        setDispOpen(false);
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dispPop.hidden) setDispOpen(false);
    });
  }

  document.addEventListener('click', (e) => {
    const chip = e.target.closest('#user-points');
    if (chip) { showPointsPsst(chip); return; }
    const userBtn = e.target.closest('#user-chip');
    if (userBtn && !userBtn.hidden && !e.target.closest('#user-points')) {
      location.hash = '#/password';
      return;
    }
    const navLink = e.target.closest('.topbar .nav a[href^="#/"]');
    if (navLink && location.hash.startsWith('#/login')) {
      toast('请先登录后再查看学习内容', 'info');
    }
  });

  logoutBtn.addEventListener('click', async () => {
    if (logoutBtn.disabled) return;
    sfx.click();
    logoutBtn.disabled = true;
    try {
      await logout();
    } finally {
      logoutBtn.disabled = false;
    }
    refreshHeader();
    try {
      ['user-chip', 'btn-logout', 'nav-admin', 'ib-nav-btn', 'ib-fab'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.hidden = true;
      });
      if (userChip) userChip.innerHTML = '';
    } catch { /* 忽略 */ }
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
  if (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function') {
    return window.CQFxTier.getConfig().perf || 'balanced';
  }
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

/** 当前全局字号倍率（0.8–2.8），默认 1.0（100%） */
function currentFontScale() {
  try {
    if (localStorage.getItem(FONT_MIGRATE_KEY) !== '1') {
      const old = Number(localStorage.getItem(FONT_SCALE_KEY));
      if (Math.abs(old - 1.69) < 0.001 || Math.abs(old - 0.99) < 0.001) localStorage.setItem(FONT_SCALE_KEY, '1');
      localStorage.setItem(FONT_MIGRATE_KEY, '1');
    }
    const v = Number(localStorage.getItem(FONT_SCALE_KEY));
    if (Number.isFinite(v) && v > 0) return Math.min(FONT_MAX, Math.max(FONT_MIN, v));
  } catch { /* 隐私模式 */ }
  return 1;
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
  tip.innerHTML = '<i class="zero-dot"></i>零号：深色护眼模式已开启。';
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
  initSheen();       // 悬停高光扫过：只接一次全局委托
  initCustomize();   // 全局外观：皮肤/光标/拖尾/零号，选择即生效
  applyFont(readFont());
  wireHeader();
  startWakeTip();

  /* 会话过期（401）时统一处理：清本地与 UI 登录态，回登录页。
     但「从来没登录过的人」第一次打开站点也是 401 —— 那不是过期，
     再弹一句「登录过期了」只会让人以为自己弄丢了什么。 */
  setUnauthorizedHandler(() => {
    const onLogin = parseHash().name === 'login';
    clearLocalSession();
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
  /* 实时更新已关闭（用户要求）：原来每 20 秒探一次版本号、变了就自动刷新，
     学生在写代码时会被无预警刷一下。要恢复只需把下面这行取消注释。 */
  // initLiveUpdate();

  topbar.hidden = parseHash().name === 'admin';
  const bootEl = document.getElementById('boot');
  if (bootEl) bootEl.remove();

  refreshHeader();
  if (currentUser()) {
    // 登录态确立后立刻同步课堂专注锁状态，避免被管控学生趁首拍间隔操作
    window.dispatchEvent(new Event('cq:focus-resync'));
    // 上次断网 / 带宽打满时留下的提交，登录后安静地补交；失败会继续留在本地
    flushSubmissionOutbox().catch(() => {});
    bindOnlineOutboxFlush();
    checkMilestones();   // 有未读的里程碑就弹半屏通知（每满 4 关 +30）
    if (currentUser()?.role !== 'teacher' && parseHash().name !== 'admin') maybeShowWhatsNew(); // 教师后台不弹学生版「本次更新」
  }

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

  window.addEventListener('cq:subject-change', () => {
    const r = parseHash();
    if (r.name === 'level') {
      location.hash = '#/map';
      return;
    }
    if (r.name === 'knowledge-point') {
      location.hash = '#/knowledge';
      return;
    }
    if (r.name === 'knowledge' || r.name === 'map' || r.name === 'gesp' || r.name === 'progress') {
      render();
    }
  });

  window.addEventListener('hashchange', render);
  await render();
}

start();
