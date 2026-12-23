/**
 * glasskit.js —— 液态玻璃材质库（行为层）
 *
 * 为什么单独做一个库：
 *   之前每个组件各写各的玻璃（顶栏、Dock、公告、阅读页、奖励横幅），
 *   模糊半径从 24 到 34 不等，边缘高光 0.85–0.95 直接描整圈，
 *   圆角有的用超椭圆有的用普通圆角 —— 合在一起就是「五套玻璃」。
 *   这里把材质收敛成一套 token + 一个升级函数，组件只声明变体。
 *
 * 三件事：
 *   1) 几何：超椭圆半径补偿（n=4 ×1.84、n=6 ×2.69），否则 44px 的角看起来只有 16px；
 *   2) 光学：边缘折射 + 色散（位移的 4%），用 SVG 位移滤镜加在 backdrop-filter 上；
 *   3) 手感：指针驱动的镜面高光，60fps 以内、rAF 节流，暂停时全部停。
 *
 * 降级顺序：SVG 滤镜不可用 → 只剩 CSS 材质；减少透明度 / 低端机 → 实色；
 * 特效总闸（html[data-fx=off]）→ 关高光与折射。
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_REFRACT_W = 560;      // 超过这个宽度就不做折射：feImage 是按像素算的，大面板会掉帧
const BAND = 0.16;              // 折射带深度 = 半径 × BAND（规范区间 0.10–0.18）
const DISPERSION = 0.04;        // 色散 = 位移的 4%（规范区间 2–6%）

let filterSeq = 0;
let manualPaused = false;
let paused = false;
const registry = new Set();

function tierAllowsRefract() {
  if (typeof window === 'undefined' || !window.CQFxTier || typeof window.CQFxTier.getConfig !== 'function') {
    const p = typeof document !== 'undefined' ? document.documentElement.dataset.perf : 'full';
    return p !== 'lite' && p !== 'static';
  }
  return Boolean(window.CQFxTier.getConfig().allowGlassRefract);
}

/** 全站统一的曲线指数：优先取 tokens.css 的 --curve-order，读不到时退回 4。
    以前这里硬编码 3.4，与令牌表各改各的；现在只认令牌表一处。 */
function defaultOrder() {
  try {
    const v = Number(getComputedStyle(document.documentElement).getPropertyValue('--curve-order'));
    return Number.isFinite(v) && v >= 2 ? v : 3.4;
  } catch {
    return 3.4;
  }
}

/** 半径补偿：让超椭圆的 45° 角部凹深和同半径的圆角一致 */
export function radiusComp(order) {
  const n = Math.max(2, Number(order) || defaultOrder());
  return 0.2929 / (1 - 2 ** (-1 / n));
}

function supportsRefract() {
  try {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('lg-ready')) return false;
    if (typeof window !== 'undefined' && (window.__lq || (window.CQEnv && window.CQEnv.isLowEndLaptop))) return false;
    return typeof CSS !== 'undefined'
      && CSS.supports('backdrop-filter', 'url(#a)')
      && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
  } catch { return false; }
}

/**
 * 生成一张位移图：圆角矩形内部，离边越近位移越大，方向沿法线朝内。
 * R/G 通道编码 x/y 位移，feDisplacementMap 会用它把背景「掰弯」。
 */
function displacementMap(w, h, r, order = 3.4) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.height);
  const d = img.data;
  const band = Math.max(6, r * BAND);
  const half = Math.min(w, h) / 2;
  const exp = Math.max(2, Number(order) || 2);

  for (let y = 0; y < c.height; y += 1) {
    for (let x = 0; x < c.width; x += 1) {
      // 到超椭圆圆角矩形边界的最近距离（内部为正）
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = Math.max(r - px, px - (w - r), 0);
      const dy = Math.max(r - py, py - (h - r), 0);
      const inside = Math.min(px, w - px, py, h - py);
      let dist = inside;
      if (r > 0 && dx > 0 && dy > 0) {
        const ax = dx / r;
        const ay = dy / r;
        const t = (ax ** exp + ay ** exp) ** (1 / exp);
        dist = (1 - t) * r;
      }

      const i = (y * c.width + x) * 4;
      if (dist <= 0 || dist > band) {
        d[i] = 128; d[i + 1] = 128; d[i + 2] = 128; d[i + 3] = 255;
        continue;
      }
      // 越靠边位移越大，方向 = 指向中心
      const k = 1 - dist / band;
      const nx = (w / 2 - px) / half;
      const ny = (h / 2 - py) / half;
      const len = Math.hypot(nx, ny) || 1;
      const amp = k * k;                       // 二次衰减，边缘最亮、过渡不生硬
      d[i] = Math.round(128 + (nx / len) * amp * 127);
      d[i + 1] = Math.round(128 + (ny / len) * amp * 127);
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/** 三通道各自位移不同 → 边缘出现色散 */
function buildFilter(id, w, h, r, strength, order) {
  const map = displacementMap(w, h, r, order);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `
    <filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse"
            color-interpolation-filters="sRGB">
      <feImage href="${map}" x="0" y="0" width="${w}" height="${h}"
               preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${strength}"
                         xChannelSelector="R" yChannelSelector="G" result="r"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${(strength * (1 + DISPERSION)).toFixed(2)}"
                         xChannelSelector="R" yChannelSelector="G" result="g"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${(strength * (1 + DISPERSION * 2)).toFixed(2)}"
                         xChannelSelector="R" yChannelSelector="G" result="b"/>
      <feColorMatrix in="r" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="R"/>
      <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="G"/>
      <feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="B"/>
      <feBlend in="R" in2="G" mode="screen" result="RG"/>
      <feBlend in="RG" in2="B" mode="screen"/>
    </filter>`;
  document.body.appendChild(svg);
  return svg;
}

/** 从元素背后第一层「看得见的」背景取主色。
    不做全屏截屏（太贵），只取中心一点：elementsFromPoint 会给出该点的层叠顺序，
    跳过玻璃自己和它的子节点，找到第一个不透明的背景色即可。 */
function behindColor(el) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const stack = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2) || [];
  for (const node of stack) {
    if (el.contains(node)) continue;
    const bg = getComputedStyle(node).backgroundColor;
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(bg || '');
    if (m && Number(m[4] == null ? 1 : m[4]) > 0.15) {
      return [Number(m[1]), Number(m[2]), Number(m[3])];
    }
  }
  return null;
}

function applyAdaptiveTint(entry) {
  if (entry.el.dataset.gkAdaptive !== '1') return;
  const c = behindColor(entry.el);
  if (!c) return;   // 背景透明就保留皮肤给的静态 tint
  const avg = (Math.max(...c) + Math.min(...c)) / 2;
  const rgb = c.map((v) => Math.max(0, Math.min(255, Math.round(avg + (v - avg) * 1.18))));
  entry.el.style.setProperty('--gk-tint', 'rgb(' + rgb.join(',') + ')');
}

/** 把一个元素升级成玻璃材质 */
export function upgrade(el, opts = {}) {
  if (!el || el.dataset.gkReady === '1') return;
  el.dataset.gkReady = '1';
  el.classList.add('gk');

  const cs = getComputedStyle(el);
  const order = opts.order || Number(cs.getPropertyValue('--gk-order')) || defaultOrder();
  const radius = opts.radius || parseFloat(cs.getPropertyValue('--gk-radius')) || parseFloat(cs.getPropertyValue('--r-lg')) || 18;
  el.style.setProperty('--gk-order', String(order));
  /* CSS superellipse(K) 的幂次是 2^K：JS 里 order 是幂次 n，写入 K=log2(n) */
  el.style.setProperty('--gk-k', String(Math.log2(Math.max(1, order))));
  el.style.setProperty('--gk-radius', `${radius}px`);
  el.style.setProperty('--gk-radius-comp', radiusComp(order).toFixed(3));

  let glass = el.querySelector(':scope > .gk-glass');
  if (!glass) {
    glass = document.createElement('div');
    glass.className = 'gk-glass';
    el.prepend(glass);
  }

  const entry = { el, glass, filter: null, onMove: null };
  registry.add(entry);

  paused = manualPaused || !tierAllowsRefract();
  if (opts.refract !== false && supportsRefract() && tierAllowsRefract()) attachRefract(entry, radius);
  attachSpecular(entry);
  applyAdaptiveTint(entry);
  return entry;
}

function attachRefract(entry, radius) {
  if (typeof document !== 'undefined' && (document.documentElement.classList.contains('lg-ready') || Boolean(window.__lq) || (window.CQEnv && window.CQEnv.isLowEndLaptop))) {
    return;
  }
  const { el, glass } = entry;
  const build = () => {
    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    const maxW = (typeof window !== 'undefined' && window.CQFxTier && window.CQFxTier.get() === 'full') ? 720 : MAX_REFRACT_W;
    if (!w || !h || w > maxW) return;
    if (entry.filter) entry.filter.remove();
    const order = Number(el.style.getPropertyValue('--gk-order')) || defaultOrder();
    const r = radius * radiusComp(order);
    const strength = Math.max(4, Math.min(14, r * 0.16));   // 小控件峰值位移 6–14px
    const id = `gk-refract-${filterSeq += 1}`;
    entry.filter = buildFilter(id, w, h, Math.min(r, h / 2), strength, order);
    glass.style.backdropFilter = `url(#${id}) blur(var(--gk-blur)) saturate(var(--gk-sat))`;
    glass.style.webkitBackdropFilter = glass.style.backdropFilter;
  };
  build();

  // 尺寸变了才重建位移图；ResizeObserver 只在变化时触发，不常驻
  if (typeof ResizeObserver !== 'undefined') {
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(build);
    });
    ro.observe(el);
    entry.ro = ro;
  }
}

/** 指针驱动的镜面高光：只在元素范围内响应，缓存矩形 + 整数化跳过脏写 */
function attachSpecular(entry) {
  const { el } = entry;
  let raf = 0;
  let cachedRect = null;
  let lastMx = -1;
  let lastMy = -1;
  const clearRect = () => { cachedRect = null; };
  const apply = (e) => {
    raf = 0;
    if (!cachedRect) cachedRect = el.getBoundingClientRect();
    const r = cachedRect;
    if (!r.width || !r.height) return;
    const mx = Math.round(((e.clientX - r.left) / r.width) * 100);
    const my = Math.round(((e.clientY - r.top) / r.height) * 100);
    if (mx !== lastMx) { lastMx = mx; el.style.setProperty('--gk-mx', `${mx}%`); }
    if (my !== lastMy) { lastMy = my; el.style.setProperty('--gk-my', `${my}%`); }
  };
  entry.onMove = (e) => {
    if (paused) return;
    if (!raf) raf = requestAnimationFrame(() => apply(e));
  };
  entry.onEnter = () => {
    cachedRect = el.getBoundingClientRect();
    if (!paused) el.style.setProperty('--gk-spec', '1');
  };
  entry.onLeave = () => {
    cachedRect = null;
    el.style.setProperty('--gk-spec', '0');
  };
  el.addEventListener('pointermove', entry.onMove, { passive: true });
  el.addEventListener('pointerenter', entry.onEnter, { passive: true });
  el.addEventListener('pointerleave', entry.onLeave, { passive: true });
  window.addEventListener('scroll', clearRect, { passive: true, capture: true });
  window.addEventListener('resize', clearRect, { passive: true });
}

/** 特效总闸：登录页 / 公告期间不跑高光和折射 */
export function setPaused(on) {
  if (arguments.length > 0) manualPaused = Boolean(on);
  paused = manualPaused || !tierAllowsRefract();
  registry.forEach((e) => {
    if (paused) {
      e.el.style.setProperty('--gk-spec', '0');
      if (e.filter) {
        e.glass.style.backdropFilter = 'blur(var(--gk-blur)) saturate(var(--gk-sat))';
        e.glass.style.webkitBackdropFilter = e.glass.style.backdropFilter;
      }
    } else if (e.filter) {
      const id = e.filter.querySelector('filter').id;
      e.glass.style.backdropFilter = `url(#${id}) blur(var(--gk-blur)) saturate(var(--gk-sat))`;
      e.glass.style.webkitBackdropFilter = e.glass.style.backdropFilter;
    }
  });
}

/** 扫描页面里所有 [data-glass] */
export function init(root = document) {
  root.querySelectorAll('[data-glass]').forEach((el) => upgrade(el));
  refreshTints();
}

/** 主题/皮肤变了，玻璃的取色也要跟着变 */
export function refreshTints() {
  if (paused) return;
  registry.forEach(applyAdaptiveTint);
}

if (typeof window !== 'undefined') {
  window.addEventListener('themechange', () => requestAnimationFrame(refreshTints));
  window.addEventListener('skinchanged', () => requestAnimationFrame(refreshTints));
  window.addEventListener('fx-tier-change', () => {
    setPaused(manualPaused);
    if (!paused) requestAnimationFrame(refreshTints);
  });
}

export const GlassKit = { init, upgrade, setPaused, refreshTints, radiusComp };
