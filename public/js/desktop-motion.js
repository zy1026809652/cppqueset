/* ============================================================================
 * desktop-motion.js —— macOS 改版阶段一 · 动效行为层
 *
 * 样式都在 desktop-material.css，这里只负责「什么时候加哪个类 / 插入哪个节点」：
 *   beginPageTransition()  切页：旧页缩到 97% 淡出 → 玻璃骨架屏 → 新页推拉 / 生长
 *   initSheen()            悬停高光扫过（事件委托，不占卡片的 ::before / ::after）
 *   celebrate()             过关庆祝：结果卡光泽扫过 + 玻璃碎片粒子
 *   applyThemeReveal()      主题切换从按钮位置圆形扩散
 *
 * 所有动效都尊重 prefers-reduced-motion：系统要求减弱时直接给出最终状态。
 * ========================================================================== */
import { sfx } from './sound.js';

let cachedReduced = false;
try {
  const rmMql = matchMedia('(prefers-reduced-motion: reduce)');
  cachedReduced = rmMql.matches;
  if (rmMql.addEventListener) rmMql.addEventListener('change', (e) => { cachedReduced = e.matches; });
} catch { cachedReduced = false; }
const reduceMotion = () => cachedReduced || Boolean(document.body && document.body.classList.contains('no-motion'));
const reflow = (el) => { void el.offsetWidth; };

/* ------------------------------------------------------------ 前进 / 后退 */
/* 浏览器后退回到上一个地址：把它认成「后退」，新页从左推入；
   其余（点链接、点导航）都算「前进」。靠地址栈判断，不依赖浏览器是否支持
   Navigation API。这个监听必须在 app.js 的 hashchange → render 之前跑：
   app.js 先 import 本模块，模块体先执行，所以注册在前。 */
let navType = 'push';
const routeStack = [];
let lastHash = location.hash;
window.addEventListener('hashchange', () => {
  const h = location.hash;
  if (routeStack.length >= 2 && routeStack[routeStack.length - 2] === h) {
    routeStack.pop();
    navType = 'back';
  } else {
    routeStack.push(h);
    navType = 'push';
  }
  lastHash = h;
});
if (lastHash) routeStack.push(lastHash);

/* ------------------------------------------------------------ 玻璃骨架屏 */
function skeletonOver(target) {
  const rect = target.getBoundingClientRect();
  const sk = document.createElement('div');
  sk.className = 'mat-skeleton';
  sk.setAttribute('aria-hidden', 'true');
  const top = Math.max(8, rect.top + window.scrollY);
  sk.style.left = Math.round(rect.left + window.scrollX) + 'px';
  sk.style.top = Math.round(top) + 'px';
  sk.style.width = Math.max(0, Math.round(rect.width)) + 'px';
  sk.style.height = Math.max(96, Math.round(Math.min(rect.height, window.innerHeight * 0.62))) + 'px';
  for (let i = 0; i < 5; i += 1) sk.appendChild(document.createElement('i'));
  document.body.appendChild(sk);
  return sk;
}

/* ------------------------------------------------------------ 切页 */
export function beginPageTransition(view, routeName) {
  const noop = { finish() {}, abort() {} };
  const allowMotion = !window.CQFxTier || window.CQFxTier.getConfig().allowMotionFx;
  if (!view || !allowMotion) return noop;
  if (reduceMotion()) {
    return {
      finish() {
        if (typeof view.animate === 'function') {
          try { view.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' }); } catch {}
        }
      },
      abort() {},
    };
  }

  /* 旧页：缩到 97% 淡出 */
  view.classList.remove('is-page-in', 'is-page-in-right', 'is-page-in-left', 'is-page-grow');
  reflow(view);
  view.classList.add('is-page-exit');

  /* 骨架屏：加载超过 110ms 才出现 —— 缓存命中的瞬时切页不该闪一下 */
  const sk = skeletonOver(view);
  let done = false;
  const showTimer = setTimeout(() => { if (!done) sk.classList.add('is-on'); }, 110);
  // 兜底：若异步路由耗时超过 1.1s，提前撤掉 exit 遮隐，避免主视图长久停在 opacity: 0
  const safetyTimer = setTimeout(() => {
    if (done) return;
    sk.classList.remove('is-on');
    sk.classList.add('is-out');
    view.classList.remove('is-page-exit');
  }, 1100);

  /* 进入方式：关卡 / 知识点 = 窗口生长；后退 = 从左；其余 = 从右 */
  const detail = routeName === 'level' || routeName === 'knowledge-point';
  const mode = detail ? 'grow' : navType === 'back' ? 'left' : 'right';
  const enterClass = mode === 'grow' ? 'is-page-grow' : `is-page-in-${mode}`;

  return {
    finish() {
      if (done) return;
      done = true;
      clearTimeout(showTimer);
      clearTimeout(safetyTimer);
      sk.classList.remove('is-on');
      sk.classList.add('is-out');
      setTimeout(() => sk.remove(), 220);

      view.classList.remove('is-page-exit');
      view.classList.add(enterClass);                // 入场前位置：此时没有过渡，瞬移过去
      reflow(view);
      requestAnimationFrame(() => {
        view.classList.add('is-page-in');             // 有过渡了：弹簧长到位
        if (mode !== 'grow') sfx.whoosh();            // 生长那一类不配音，免得两段声音叠在一起
        /* 等窗口弹簧走完（稳定约 568ms）再摘类，别在动画中途把 transform 拆掉 */
        setTimeout(() => {
          view.classList.remove('is-page-in-right', 'is-page-in-left', 'is-page-grow', 'is-page-in');
        }, 620);
      });
    },
    abort() {
      if (done) return;
      done = true;
      clearTimeout(showTimer);
      clearTimeout(safetyTimer);
      sk.remove();
      view.classList.remove('is-page-exit');
    },
  };
}

/* ------------------------------------------------------------ 悬停高光 */
const SHEEN_SEL = '.kb-card, .level-card, .lv-card, .stat-cell, .cz-card, .card';
let finePointer = true;
try { finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches; } catch { /* 默认当作鼠标 */ }

export function initSheen() {
  if (!finePointer) return;
  document.addEventListener('pointerover', (e) => {
    if (reduceMotion() || (window.CQEnv && window.CQEnv.scrolling)) return;
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const card = target.closest(SHEEN_SEL);
    /* 从卡片内部移到卡片内部不算一次新的悬停；relatedTarget 为 null 是窗口外的指针进入 */
    if (!card) return;
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;

    /* 同一张卡 900ms 内只扫一次，免得在卡片上来回移动时闪个不停 */
    const now = performance.now();
    if (now - (card.__matSheenAt || 0) < 900) return;
    card.__matSheenAt = now;

    if (!card.__matPosChecked) {
      card.__matPosChecked = true;
      if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    }
    const sheen = document.createElement('i');
    sheen.className = 'mat-sheen';
    sheen.setAttribute('aria-hidden', 'true');
    card.appendChild(sheen);
    sheen.addEventListener('animationend', () => sheen.remove(), { once: true });
    setTimeout(() => { if (sheen.parentNode) sheen.remove(); }, 1200);          // 动画被打断时的兜底
  });
  initGlassLight();
}

/* ------------------------------------------------------------ 指针驱动玻璃镜面高光（全皮肤全局生效） */
let glassLightMounted = false;
export function initGlassLight() {
  if (glassLightMounted || !finePointer) return;
  glassLightMounted = true;
  const TARGETS = '.card, .kb-card, .level-card, .lv-card, .cz-card, .stat-cell, .btn, .icon-btn, .shop-cta, .dsk-dock-tile, .dq-bar, .ad-kpi, .ad-insight-card, .gesp-card, .achv-card';
  let raf = 0;
  let lastEv = null;
  let lastSpotAt = 0;
  let cachedEl = null;
  let cachedRect = null;
  const clearRect = () => { cachedRect = null; };
  window.addEventListener('scroll', clearRect, { passive: true, capture: true });
  window.addEventListener('resize', clearRect, { passive: true });
  const flush = (now) => {
    raf = 0;
    const e = lastEv;
    if (!e) return;
    if (window.CQEnv && window.CQEnv.scrolling) return;
    const minGap = (window.CQEnv && window.CQEnv.isLowEndLaptop) ? 33 : 20;
    if (now - lastSpotAt < minGap) return;
    lastSpotAt = now;
    const root = document.documentElement;
    if (root.dataset.fx === 'off' || reduceMotion()) return;
    const perf = root.dataset.perf || 'full';
    if (perf === 'lite' || perf === 'static') return;
    const el = e.target && typeof e.target.closest === 'function' ? e.target.closest(TARGETS) : null;
    if (!el) { cachedEl = null; cachedRect = null; return; }
    if (el !== cachedEl || !cachedRect) {
      cachedEl = el;
      cachedRect = el.getBoundingClientRect();
    }
    const r = cachedRect;
    if (!r.width || !r.height) return;
    // 量化到 3% 步进：视觉镜面追光完全连续，消除 65% 无意义样式重算
    const mx = Math.round(((e.clientX - r.left) / r.width) * 33) * 3;
    const my = Math.round(((e.clientY - r.top) / r.height) * 33) * 3;
    if (el._lgMx === mx && el._lgMy === my) return;
    el._lgMx = mx;
    el._lgMy = my;
    el.style.setProperty('--lg-mx', mx + '%');
    el.style.setProperty('--lg-my', my + '%');
  };
  document.addEventListener('pointermove', (e) => {
    lastEv = e;
    if (!raf) raf = requestAnimationFrame(flush);
  }, { passive: true });
}

/* ------------------------------------------------------------ 过关庆祝 */
export function celebrate(host) {
  const allowMotion = !window.CQFxTier || window.CQFxTier.getConfig().allowMotionFx;
  if (!host || reduceMotion() || !allowMotion) return;
  const rect = host.getBoundingClientRect();
  host.classList.add('is-celebrating');
  setTimeout(() => host.classList.remove('is-celebrating'), 980);

  /* 玻璃碎片：从结果卡上沿弹起、落下。挂在 body 上用 fixed 定位，能飞出卡片外 */
  const count = 26;
  for (let i = 0; i < count; i += 1) {
    const shard = document.createElement('i');
    shard.className = 'mat-shard';
    shard.setAttribute('aria-hidden', 'true');
    const size = 6 + Math.random() * 9;
    shard.style.width = size + 'px';
    shard.style.height = size * 1.4 + 'px';
    shard.style.left = Math.round(rect.left + rect.width * (0.08 + 0.84 * Math.random())) + 'px';
    shard.style.top = Math.round(rect.top + rect.height * 0.22) + 'px';
    shard.style.position = 'fixed';
    document.body.appendChild(shard);

    const dir = Math.random() < 0.5 ? -1 : 1;
    const dx = dir * (40 + Math.random() * 220);
    const up = -(120 + Math.random() * 240);
    const spin = dir * (200 + Math.random() * 420);
    const anim = shard.animate([
      { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${up}px) rotate(${spin * 0.4}deg) scale(1)`, opacity: 1, offset: 0.42 },
      { transform: `translate(${dx}px, ${up + 520}px) rotate(${spin}deg) scale(.55)`, opacity: 0 },
    ], {
      duration: 1150 + Math.random() * 520,
      delay: 110 + Math.random() * 260,
      easing: 'cubic-bezier(.22, 1, .36, 1)',
      fill: 'forwards',
    });
    anim.onfinish = () => shard.remove();
  }
  /* 不在这里配音：过关本来就有专门的过关音效（sound.js），再叠一个会抢戏 */
}

/* ------------------------------------------------------------ 主题圆形扩散 */
export function applyThemeReveal(x, y, apply) {
  const can = typeof document.startViewTransition === 'function' && !reduceMotion();
  if (!can) { apply(); return; }
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  let vt;
  try { vt = document.startViewTransition(() => { apply(); }); } catch { apply(); return; }
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(.3, 1.2, .5, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => { /* 浏览器跳过了这次过渡：主题已经换好，不用管 */ });
}
