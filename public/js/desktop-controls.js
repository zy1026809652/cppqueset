/* ==========================================================================
 * desktop-controls.js —— 桌面皮肤控件全套（批 E）的行为层
 *
 * 所有者：控件代理。只允许改这个文件、desktop-controls.css、icons.css、/vendor/icons/。
 * 入口：index.html 里以 type="module" 在 app.js 之后加载。
 *
 * 职责：开关、复选、单选、滑块、输入、搜索、下拉、标签页 / 分段控件、
 *       表格、弹窗 / Sheet、滚动条、进度条的原生形态与交互细节（按下态、焦点环淡入等）。
 * 约束：
 *   - 样式规格全部来自 desktop-hig.css 的 --desk-* 变量。
 *   - 动效只用 tokens.css 的 --spring-* 曲线。
 *   - 不改动其它现有模块；只做增强，脚本缺失时页面必须照常可用。
 *
 * 本文件只做三件事：
 *   ① 把页面里的像素图标 / 字符图标换成开源线条图标（Lucide，ISC，自托管精灵表）
 *   ② 给分段控件插一个跟着选中项滑动的滑块
 *   ③ 给滑块写「已填充百分比」，让轨道左半段是强调色
 * 换回其它皮肤时 ①②③ 全部撤销，页面回到原样。
 * ========================================================================== */

const SKIN = 'sk-desktop';
const SPRITE = '/vendor/icons/lucide-sprite.svg';
const SVG_NS = 'http://www.w3.org/2000/svg';

const root = document.documentElement;
const isDesktop = () => root.getAttribute('data-skin') === SKIN;
const reduceMotion = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/* ==========================================================================
 * ① 图标：像素 / 字符 → Lucide 线条
 * ========================================================================== */

/* 按类名认：顶栏那几个固定图标 */
const CLASS_MAP = {
  'ico-sound-on': 'volume-2',
  'ico-sound-off': 'volume-x',
  'ico-moon': 'moon',
  'ico-sun': 'sun',
  'shop-cta-ico': 'shopping-bag',
};

/* 按几何签名认：ui.js 的 ICON 表（back / stack / split / play / reset / lock / key / check / link）
   签名 = 该 SVG 里全部 <rect> 的 x,y,width,height 按文档顺序拼起来。
   ui.js 改了图标，签名对不上就不替换 —— 像素图标原样留着，不会缺图。 */
const SIG_MAP = {
  '2,7,2,2;4,5,2,2;4,9,2,2;6,3,2,2;6,11,2,2;8,7,6,2': 'arrow-left',
  '2,3,12,4;2,9,12,4': 'rows-2',
  '2,3,5,10;9,3,5,10': 'columns-2',
  '4,3,2,10;6,5,2,6;8,6,2,4;10,7,2,2': 'play',
  '4,3,8,2;2,5,2,6;12,5,2,6;4,11,8,2;7,6,2,4': 'rotate-ccw',
  '5,2,1,3;10,2,1,3;6,1,4,1;3,5,10,9;7,8,2,3': 'lock',
  '2,6,2,4;4,4,3,8;7,7,7,2;11,9,2,2': 'key-round',
  '2,8,2,2;4,10,2,2;6,8,2,2;8,6,2,2;10,4,4,2': 'check',
  '2,6,2,4;4,4,2,2;4,10,2,2;6,6,4,4;10,4,2,2;10,10,2,2;12,6,2,4': 'link',
};

/* 商城面板里已经手写的线条图标（线宽 1.5），换成 Lucide 的同名图形，线宽才统一 */
const SNIPPET_MAP = [
  { test: 'M4 20h16', name: 'pen-line' },
  { test: 'x="3" y="7" width="18" height="13"', name: 'camera' },
  { test: 'M6 9h12l-1.4 10.2', name: 'popcorn' },
  { test: 'M12 3.2c3.4 0 6 2.5 6 5.7', name: 'lightbulb' },
];

/* 字符图标：按钮里只有一个字形时替换 */
const GLYPH_HOSTS = [
  { sel: '.cz-close', name: 'x' },
  { sel: '.tutor-close', name: 'x' },
  { sel: '.ico-letter', name: 'volume-1' },
  { sel: '.ed-mini[data-act="undo"]', name: 'undo-2' },
  { sel: '.ed-mini[data-act="redo"]', name: 'redo-2' },
];
/* 折叠三角：内容会随 aria-expanded 变，单独处理 */
const DISCLOSURE = { sel: '.mod-toggle', open: 'chevron-down', closed: 'chevron-right' };

let spriteOk = false;
const swapped = new Set();      // 已替换的节点，换皮肤时用来撤销

function makeIcon(name, extraClass) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', ('desk-ico' + (extraClass ? ' ' + extraClass : '')).trim());
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.dataset.dcIcon = name;
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', SPRITE + '#' + name);
  svg.appendChild(use);
  return svg;
}

function rectSig(svg) {
  const rects = svg.querySelectorAll('rect');
  if (!rects.length) return '';
  const parts = [];
  for (const r of rects) {
    parts.push([r.getAttribute('x'), r.getAttribute('y'), r.getAttribute('width'), r.getAttribute('height')].join(','));
  }
  return parts.join(';');
}

/* 把一个 <svg> 整体换成线条图标（保留原节点引用，撤销时放回去） */
function swapSvg(svg, name) {
  if (!svg || svg.dataset.dcIcon) return false;
  const icon = makeIcon(name);
  icon.__dcFrom = svg;
  svg.replaceWith(icon);
  swapped.add(icon);
  return true;
}

/* 把一个元素的文字内容换成线条图标 */
function swapGlyph(host, name) {
  if (!host || host.dataset.dcIcon) return false;
  const text = (host.textContent || '').trim();
  const icon = makeIcon(name);
  icon.__dcHost = host;
  icon.__dcText = text;
  host.textContent = '';
  host.appendChild(icon);
  host.dataset.dcIcon = name;
  swapped.add(icon);
  return true;
}

function swapIcons(scope) {
  if (!spriteOk) return;

  /* 1) 按类名 */
  for (const [cls, name] of Object.entries(CLASS_MAP)) {
    for (const svg of scope.querySelectorAll('svg.' + cls)) swapSvg(svg, name);
  }

  /* 2) 按几何签名（ui.js 的 ICON 表） */
  for (const svg of scope.querySelectorAll('svg.ico')) {
    if (svg.dataset.dcIcon) continue;
    const name = SIG_MAP[rectSig(svg)];
    if (name) swapSvg(svg, name);
  }

  /* 3) 商城里手写的线条图标 */
  for (const svg of scope.querySelectorAll('svg[viewBox="0 0 24 24"]:not(.desk-ico)')) {
    if (svg.dataset.dcIcon) continue;
    const html = svg.innerHTML;
    for (const { test, name } of SNIPPET_MAP) {
      if (html.includes(test)) { swapSvg(svg, name); break; }
    }
  }

  /* 4) 字符图标 */
  for (const { sel, name } of GLYPH_HOSTS) {
    for (const host of scope.querySelectorAll(sel)) swapGlyph(host, name);
  }

  /* 5) 折叠三角：跟着 aria-expanded 走 */
  for (const host of scope.querySelectorAll(DISCLOSURE.sel)) {
    if (host.dataset.dcIcon) continue;
    const name = host.getAttribute('aria-expanded') === 'true' ? DISCLOSURE.open : DISCLOSURE.closed;
    swapGlyph(host, name);
  }
}

function syncDisclosure(host) {
  const icon = host.querySelector('.desk-ico');
  if (!icon) return;
  const want = host.getAttribute('aria-expanded') === 'true' ? DISCLOSURE.open : DISCLOSURE.closed;
  if (icon.dataset.dcIcon === want) return;
  icon.dataset.dcIcon = want;
  const use = icon.querySelector('use');
  if (use) use.setAttribute('href', SPRITE + '#' + want);
}

function revertIcons() {
  for (const icon of swapped) {
    if (icon.__dcFrom) {
      icon.replaceWith(icon.__dcFrom);
    } else if (icon.__dcHost) {
      const host = icon.__dcHost;
      host.textContent = icon.__dcText || '';
      delete host.dataset.dcIcon;
    }
  }
  swapped.clear();
}

/* ==========================================================================
 * ② 分段控件：跟着选中项滑动的滑块
 * ========================================================================== */
const segs = new Set();

function placeThumb(seg, instant) {
  const thumb = seg.querySelector(':scope > .desk-seg-thumb');
  if (!thumb) return;
  const btn = seg.querySelector('button[aria-pressed="true"]');
  if (!btn) { thumb.style.opacity = '0'; return; }
  const sr = seg.getBoundingClientRect();
  const br = btn.getBoundingClientRect();
  if (!br.width) return;
  if (instant) {
    thumb.style.transition = 'none';
    thumb.style.width = br.width + 'px';
    thumb.style.transform = 'translateX(' + (br.left - sr.left) + 'px)';
    void thumb.offsetWidth;
    thumb.style.transition = '';
  } else {
    thumb.style.width = br.width + 'px';
    thumb.style.transform = 'translateX(' + (br.left - sr.left) + 'px)';
  }
  thumb.style.opacity = '1';
}

function ensureThumb(seg) {
  let thumb = seg.querySelector(':scope > .desk-seg-thumb');
  if (!thumb) {
    thumb = document.createElement('i');
    thumb.className = 'desk-seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    thumb.style.opacity = '0';
    seg.insertBefore(thumb, seg.firstChild);
    seg.classList.add('has-thumb');
    segs.add(seg);
    placeThumb(seg, true);
  } else {
    placeThumb(seg, false);
  }
}

function initSegs(scope) {
  for (const seg of scope.querySelectorAll('.seg')) {
    if (seg.closest('.topbar')) continue;      // 外壳的地盘，不碰
    ensureThumb(seg);
  }
}

function revertSegs() {
  for (const seg of segs) {
    const thumb = seg.querySelector(':scope > .desk-seg-thumb');
    if (thumb) thumb.remove();
    seg.classList.remove('has-thumb');
  }
  segs.clear();
}

/* ==========================================================================
 * ③ 滑块：把「已填充百分比」写给 CSS，轨道左半段变强调色
 * ========================================================================== */
const ranges = new Set();

function syncRange(r) {
  const min = Number(r.min) || 0;
  const max = Number(r.max) || 100;
  const val = Number(r.value);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  r.style.setProperty('--dc-range-pct', Math.max(0, Math.min(100, pct)).toFixed(2) + '%');
}

function initRanges(scope) {
  for (const r of scope.querySelectorAll('input[type="range"]')) {
    ranges.add(r);
    syncRange(r);
  }
}

function revertRanges() {
  for (const r of ranges) r.style.removeProperty('--dc-range-pct');
  ranges.clear();
}

/* ==========================================================================
 * 装配 / 撤销
 * ========================================================================== */
function apply(scope) {
  if (!isDesktop()) return;
  const host = scope || document;
  swapIcons(host);
  initSegs(host);
  initRanges(host);
}

function revertAll() {
  revertIcons();
  revertSegs();
  revertRanges();
}

let mo = null;

function start() {
  apply(document);
  if (mo) return;
  /* 页面是 hash 路由：#view 会被整体重绘，所以盯着它的子树 */
  mo = new MutationObserver((records) => {
    if (!isDesktop()) return;
    for (const rec of records) {
      if (rec.type === 'childList') {
        for (const n of rec.addedNodes) {
          if (n.nodeType !== 1) continue;
          apply(n);
          if (n.matches && n.matches('.seg')) ensureThumb(n);
        }
      } else if (rec.type === 'attributes') {
        const t = rec.target;
        if (rec.attributeName === 'aria-pressed') {
          const seg = t.closest && t.closest('.seg');
          if (seg) placeThumb(seg, false);
        } else if (rec.attributeName === 'aria-expanded') {
          if (t.matches && t.matches(DISCLOSURE.sel)) syncDisclosure(t);
        } else if (rec.attributeName === 'value' || rec.attributeName === 'min' || rec.attributeName === 'max') {
          if (t.matches && t.matches('input[type="range"]')) syncRange(t);
        }
      }
    }
  });
  mo.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-pressed', 'aria-expanded', 'value', 'min', 'max'],
  });
}

function stop() {
  if (mo) { mo.disconnect(); mo = null; }
  revertAll();
}

/* 滑块拖动：跟手 —— 只改 CSS 变量，不加任何过渡 */
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t && t.matches && t.matches('input[type="range"]') && isDesktop()) syncRange(t);
}, true);

window.addEventListener('resize', () => {
  if (!isDesktop()) return;
  for (const seg of segs) placeThumb(seg, false);
});

/* 皮肤切换：换到桌面皮肤就装配，换走就全部撤销 */
function watchSkin() {
  const onAttr = () => {
    if (isDesktop()) { if (!spriteOk) { void loadSprite().then(() => { if (isDesktop()) start(); }); } else start(); }
    else stop();
  };
  new MutationObserver(onAttr).observe(root, { attributes: true, attributeFilter: ['data-skin'] });
  onAttr();
}

async function loadSprite() {
  try {
    const res = await fetch(SPRITE, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('sprite ' + res.status);
    const text = await res.text();
    if (!text.includes('<symbol')) throw new Error('sprite empty');
    spriteOk = true;
  } catch (err) {
    /* 精灵表拿不到就完全不替换：像素图标原样保留，页面照常可用 */
    spriteOk = false;
    if (typeof console !== 'undefined') console.warn('[desktop-controls] 图标精灵表不可用，保留原图标', err);
  }
}

/* 对外只暴露一个调试入口，方便自测脚本断言；不参与任何页面逻辑 */
window.__deskControls = {
  ready: () => spriteOk,
  isDesktop,
  reapply: () => apply(document),
  revert: () => { stop(); },
  swappedCount: () => swapped.size,
  segCount: () => segs.size,
  rangeCount: () => ranges.size,
  reduceMotion,
};

void loadSprite().then(() => {
  if (isDesktop()) start();
  watchSkin();
});
