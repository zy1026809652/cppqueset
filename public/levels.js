/**
 * levels.js —— 关卡地图 + 关卡详情
 *
 * 地图用 SVG 画一条蛇形「电路走线」，15 个节点串在上面：
 *   已过关 → 青色发光；可闯 → 琥珀呼吸；未解锁 → 暗淡
 * 走线不用曲线而用直角 + 折弯，是为了像素风；两段路径（已走/未走）
 * 用同一条折线拆开，保证接缝完全对齐。
 */

import { api, normalizeSubmission } from './api.js';
import { esc, ICON, toast, zeroCanSpeak } from './ui.js';
import { checkMilestones } from './milestone.js';
import { sfx } from './sound.js';
import { render as mdRender } from './md.js';
import { createEditor, createDraftSaver, loadDraft, clearDraft } from './editor.js';
import { buildMapSVG } from './map-render.js?v=20261204f';
import { MAP_SECTIONS } from './map-sections.js';
import { mountMapStage } from './map-stage.js';
import { openKbDrawer } from './kb-drawer.js';
import {
  createSubmission, pollSubmission, retrySubmission,
  renderResult, renderJudging, validateCode, newClientToken, topicStory,
} from './submit.js';

const MAX_CODE_CHARS = 20000;        // 与 src/config.js 的 maxCodeChars 一致
const LAYOUT_KEY = 'cq:layout';
const LAST_KEY = 'cq:last:';

/* ------------------------------------------------------------
 * 创意 17：提示一次只露一点
 * 每级先只给一句钩子，点「看这一级的思路」才展开全文。
 * 钩子取正文第一句，让「瞄一眼方向」成为体面的停留点。
 * ---------------------------------------------------------- */
function hookLine(md) {
  const text = String(md || '').replace(/[#*`>]/g, ' ').replace(/\s+/g, ' ').trim();
  const first = text.split(/(?<=[。！？；])/)[0] || text;
  return first.length > 34 ? first.slice(0, 34) + '……' : first;
}

function renderHintStep(h) {
  return `
    <div class="hint-step">
      <div class="note" style="margin-bottom:8px">
        <div>
          <b>第 ${esc(h.level)} 级</b>
          <div class="hint-hook">${esc(hookLine(h.contentMd))}</div>
          <div class="hint-full" hidden><div class="prose" style="margin-top:4px">${mdRender(h.contentMd)}</div></div>
          <button type="button" class="link hint-reveal">看这一级的思路（不扣分）</button>
        </div>
      </div>
    </div>`;
}

/* ------------------------------------------------------------ 关卡数据缓存 */


const cache = {
  levels: null,
  at: 0,
};

/**
 * 所有关卡一次就拉回来，地图、进度页、详情页都用它。
 * 5 分钟内不重复请求：学生在地图上点来点去不该每次都打服务器。
 */
export async function loadLevels(force = false) {
  const fresh = cache.levels && Date.now() - cache.at < 5 * 60 * 1000;
  if (fresh && !force) return cache.levels;
  const data = await api.get('/api/levels');
  cache.levels = Array.isArray(data.levels) ? data.levels : [];
  cache.at = Date.now();
  return cache.levels;
}

export function peekLevels() {
  return cache.levels;
}

function decorate(level) {
  const passed = level.progressStatus === 'passed' || level.bestVerdict === 'AC';
  return {
    ...level,
    passed,
    locked: level.unlocked === false && !passed,
  };
}

/* ------------------------------------------------------------ 地图几何 */

/* 地图几何与绘制全部在 map-render.js —— 纯函数无 DOM 依赖，方便本地渲染快照自检 */

/** 当前主题 + 当前皮肤强调色：地图配色由这两者决定 */
function mapPaint() {
  const cs = getComputedStyle(document.documentElement);
  return {
    theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
    accent: (cs.getPropertyValue('--accent') || '').trim(),
  };
}

function svgMap(levels) {
  /* 地图 = 52 块图标砖。窄屏切成 4 列 84px 的紧凑版。 */
  const fs = effectiveFontScale();
  return buildMapSVG(levels, { cols: window.innerWidth <= 720 ? 3 : 4, fontScale: fs, ...mapPaint() });
}

/* ------------------------------------------------------------ 小零件 */

export function difficultyDots(level) {
  const n = Math.max(1, Math.min(5, Number(level) || 1));
  return `<span class="dots" aria-label="难度 ${n} / 5">${Array.from({ length: 5 },
    (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
}

function levelCard(lv, index) {
  const state = lv.passed ? 'is-passed' : lv.locked ? 'is-locked' : 'is-open';
  const badge = lv.passed
    ? '<span class="chip chip-cyan">已通过</span>'
    : lv.locked ? '<span class="chip chip-dim">未解锁</span>'
      : '<span class="chip chip-amber">可挑战</span>';
  return `
    <a class="level-card ${state}" href="#/level/${esc(lv.slug)}"
       ${lv.locked ? 'aria-disabled="true" data-locked="1"' : ''}>
      <div class="level-card-top">
        <span class="level-no">LV.${String(index + 1).padStart(2, '0')}</span>
        ${badge}
      </div>
      <h3>${esc(lv.title)}</h3>
      <div class="level-card-meta">
        <span>${esc(lv.section || '')}</span>
        <span aria-hidden="true">·</span>
        <span>${esc(lv.topic || '')}</span>
        ${difficultyDots(lv.difficulty)}
        <span class="mono">${esc(lv.testCount ?? 0)} 点</span>
      </div>
    </a>`;
}

/* ------------------------------------------------------------ 地图页 */

export async function renderMap(view) {
  view.classList.remove('is-wide');
  view.innerHTML = `<div class="empty"><strong>正在载入关卡</strong>马上就好</div>`;

  let levels;
  try {
    levels = (await loadLevels(true)).map(decorate);
  } catch (err) {
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:24px">
        <h2 class="page-title">关卡没载入出来</h2>
        <p class="page-sub">${esc(err.message || '网络好像断了')}</p>
        <p style="margin-top:16px"><button class="btn btn-primary" data-act="reload">重新加载</button></p>
      </div>`;
    view.querySelector('[data-act="reload"]').addEventListener('click', () => {
      sfx.click();
      renderMap(view);
    });
    return null;
  }

  const total = levels.length;
  const passed = levels.filter((l) => l.passed).length;
  const firstOpen = levels.findIndex((l) => l.unlocked && !l.passed);
  const nextLevel = firstOpen >= 0 ? levels[firstOpen] : null;
  const pct = total ? Math.round((passed / total) * 100) : 0;

  // 按 section 分组，老师排的关顺序就是学习顺序
  const groups = [];
  levels.forEach((lv, index) => {
    const key = lv.section || '未分类';
    let g = groups.find((item) => item.name === key);
    if (!g) {
      g = { name: key, items: [] };
      groups.push(g);
    }
    g.items.push({ lv, index });
  });

  view.innerHTML = `
    <div class="map-top rise">
      <div>
        <h1 class="page-title">闯关地图</h1>
        <p class="page-sub">每一关是一块砖，砖心的图形就是这一关的知识点；通过上一关才会点亮下一关。</p>
      </div>
      <div class="map-stats">
        <div class="stat is-cyan"><b>${passed}</b><span>/ ${total} 关</span></div>
        <div style="min-width:150px">
          <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}"
               aria-valuenow="${passed}" aria-label="通关进度"><i style="width:${pct}%"></i></div>
        </div>
        ${nextLevel
          ? `<a class="btn btn-primary btn-sm" href="#/level/${esc(nextLevel.slug)}">继续闯关 ${ICON.play}</a>`
          : '<span class="chip chip-cyan">全部通关</span>'}
      </div>
    </div>

    <nav class="map-toc" aria-label="九章目录">
      <span class="map-toc-label">九章</span>
      <div class="map-toc-track">
        ${MAP_SECTIONS.map((sec, gi) => {
          const lvls = levels.slice(sec.from - 1, sec.to);
          const p = lvls.filter((x) => x.passed).length;
          const done = lvls.length > 0 && p >= lvls.length;
          const short = String(sec.name).replace(/^第\s*\d+\s*炉\s*·\s*/, '').replace(/^终炉\s*·\s*/, '');
          return `<button type="button" class="map-toc-item${done ? ' is-done' : ''}" data-toc="${sec.from}">
            <b>${gi + 1}</b><span>${esc(short)}</span><i>${p}/${lvls.length}</i>
          </button>`;
        }).join('')}
      </div>
    </nav>

    <section class="panel panel-notch map-shell rise" aria-label="关卡路径">
      ${svgMap(levels)}
      ${(() => {
        const cur = levels.find((lv) => !lv.passed && !lv.locked);
        if (!cur) return '';
        return `<div class="map-you-are">
          <span>第 ${levels.indexOf(cur) + 1} 关 · ${esc(cur.title)}</span>
          <a class="btn btn-amber btn-sm" href="#/level/${esc(cur.slug)}">继续闯关</a>
        </div>`;
      })()}
      <div class="plain-list">
        ${MAP_SECTIONS.map((sec) => {
          const lvls = levels.slice(sec.from - 1, sec.to);
          const p = lvls.filter((x) => x.passed).length;
          return `
          <div class="map-section" id="sec-${sec.from}">
            <div class="ms-head">
              <b>${esc(sec.name)}</b>
              <span class="ms-progress">${p}/${lvls.length} 已过</span>
            </div>
            <p class="ms-intro">${esc(sec.intro)}</p>
            <div class="ms-levels">
              ${lvls.map((lv, k) => `
                <a class="btn ${lv.passed ? 'btn-primary' : lv.locked ? 'btn-ghost' : 'btn-amber'} btn-block"
                   href="#/level/${esc(lv.slug)}" ${lv.locked ? 'aria-disabled="true" data-locked="1"' : ''}
                   style="justify-content:flex-start">
                  <span class="mono">${String(sec.from + k).padStart(2, '0')}</span>
                  <span class="ms-lv-title">${esc(lv.title)}</span>
                  <span class="mono ms-lv-state">${lv.passed ? '已过' : lv.locked ? '锁' : '可闯'}</span>
                </a>`).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="map-legend">
        <span><i class="lg-passed"></i>已通过</span>
        <span><i class="lg-open"></i>可以挑战</span>
        <span><i class="lg-locked"></i>通过上一关后解锁</span>
        <span class="lg-note">砖心的图形 = 这一关的知识点</span>
      </div>
    </section>

    <div class="map-top" style="margin-top:32px">
      <h2 class="page-title" style="font-size:16px">全部关卡</h2>
      <p class="page-sub">按老师排的顺序，从易到难</p>
    </div>

    ${groups.map((g) => `
      <section style="margin-bottom:24px">
        <h3 class="chip" style="margin-bottom:12px">${esc(g.name)}</h3>
        <div class="level-grid">
          ${g.items.map(({ lv, index }) => levelCard(lv, index)).join('')}
        </div>
      </section>`).join('')}
  `;

  // 节点交互：点击 / 回车。锁定节点给出明确理由，不要静默无反应
  /* 创意 111：九炉目录。地图长 4000px，先给一眼能跳的地方。
     滚动目标取 SVG 里章节站牌的真实坐标——不能直接用 plain-list 的 id，
     那一列在桌面端是 display:none，scrollIntoView 对隐藏元素无效。 */
  const tocCleanup = (() => {
    const toc = view.querySelector('.map-toc');
    if (!toc) return () => {};

    /* 有些浏览器（Safari、部分国产内核）对 position:sticky 支持不稳，
       滚动时整条会跟着页面走。这里补一层「钉住」：顶到顶栏下面以后改成
       fixed，并用一个占位块撑住它原本的高度。注意不能把 nav 包进新容器 ——
       那会把 sticky 的包含块缩小成一条，反而让整条跟着滚。 */
    const spacer = document.createElement('div');
    spacer.className = 'map-toc-spacer';
    toc.parentNode.insertBefore(spacer, toc);

    const topbarH = () => (document.querySelector('.topbar')?.offsetHeight || 84);
    let anchorTop = 0;                 // 这条在文档里的原始 y
    let geom = null;                   // 原始位置下的 left / width / height

    const measure = () => {
      if (toc.classList.contains('is-pinned')) return;
      const r = toc.getBoundingClientRect();
      anchorTop = r.top + window.scrollY;
      geom = { left: r.left, width: r.width, height: r.height };
    };

    const unpin = () => {
      toc.classList.remove('is-pinned');
      spacer.style.height = '0px';
      toc.style.left = '';
      toc.style.width = '';
    };

    const sync = () => {
      const limit = 6;                 // 贴视口顶：顶栏本身不吸顶，不能按它留空
      const pinned = toc.classList.contains('is-pinned');
      const shouldPin = window.scrollY + limit >= anchorTop - 1;

      if (shouldPin && !pinned) {
        if (!geom) measure();
        spacer.style.height = geom.height + 'px';
        toc.style.left = geom.left + 'px';
        toc.style.width = geom.width + 'px';
        toc.classList.add('is-pinned');
      } else if (!shouldPin && pinned) {
        unpin();
      }
    };

    window.addEventListener('scroll', sync, { passive: true });
    const onResize = () => {
      if (toc.classList.contains('is-pinned')) unpin();
      measure();
      sync();
    };
    window.addEventListener('resize', onResize);

    const onClick = (e) => {
      const btn = e.target.closest('[data-toc]');
      if (!btn) return;
      const from = btn.dataset.toc;
      const sign = view.querySelector(`.map-sec-sign[data-target="sec-${from}"]`);
      const shell = view.querySelector('.map-shell');
      if (!sign || !shell) return;
      const r = sign.getBoundingClientRect();
      const top = r.top + window.scrollY - (document.querySelector('.topbar')?.offsetHeight || 0) - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      toc.querySelectorAll('.map-toc-item').forEach((x) => x.classList.toggle('is-active', x === btn));
    };
    toc.addEventListener('click', onClick);
    measure();
    sync();
    return () => {
      toc.removeEventListener('click', onClick);
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', onResize);
    };
  })();

  let stageCleanup = mountMapStage(view);   // 逐个绘制舞台；返回销毁函数

  // 地图把配色写死在 SVG 里，切主题必须重画一次（否则浅色页面留着一块黑板）
  /* 重画的三个限制，缺一个都会出现「刷新时图标一直闪」：
     1) 合帧：换皮肤时 customize.js 会连着发好几次事件，一帧只画一次；
     2) 同参数直接跳过：主题和强调色都没变，就没必要重建 DOM；
     3) instant：地图已经显示在学生眼前了，重画后直接呈现，不再收起来重放动画。 */
  const fontNow = () => effectiveFontScale();
  let paintSig = `${mapPaint().theme}|${mapPaint().accent}|${fontNow()}`;
  let redrawRaf = 0;
  const redrawMap = () => {
    if (window.innerWidth <= 720) return;
    if (redrawRaf) return;
    redrawRaf = requestAnimationFrame(() => {
      redrawRaf = 0;
      const paint = mapPaint();
      const sig = `${paint.theme}|${paint.accent}|${fontNow()}`;
      if (sig === paintSig) return;
      const old = view.querySelector('.map-shell > .map-svg');
      if (!old) return;
      paintSig = sig;
      const box = document.createElement('div');
      box.innerHTML = buildMapSVG(levels, { cols: 4, fontScale: fontNow(), ...paint });
      const fresh = box.firstElementChild;
      if (!fresh) return;
      if (typeof stageCleanup === 'function') stageCleanup();
      old.replaceWith(fresh);
      stageCleanup = mountMapStage(view, { instant: true });
    });
  };
  window.addEventListener('themechange', redrawMap);
  window.addEventListener('skinchanged', redrawMap);
  window.addEventListener('fontscalechange', redrawMap);

  // 站牌点击：平滑滚到下方对应炉的关卡清单
  view.querySelectorAll('.map-sec-sign').forEach((sign) => {
    sign.style.cursor = 'pointer';
    sign.addEventListener('click', () => {
      const target = document.getElementById('sec-' + sign.dataset.target);
      sfx.tick();
      if (target) {
        const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      }
    });
  });

  const openLevel = (slug, locked, title) => {
    if (locked) {
      sfx.error();
      toast(`「${title}」还没解锁，先通过上一关`, 'warn');
      return;
    }
    sfx.tick();
    location.hash = `#/level/${slug}`;
  };

  /* 创意 48：本次会话刚解锁的节点亮一次相 */
  let justSlug = null;
  try { justSlug = sessionStorage.getItem('cq:justUnlocked'); } catch { /* 忽略 */ }
  if (justSlug) {
    const just = view.querySelector(`.node[data-slug="${justSlug}"]`);
    if (just) {
      just.classList.add('node-just-unlocked');
      sfx.unlock();
      setTimeout(() => just.classList.remove('node-just-unlocked'), 2600);
    }
    try { sessionStorage.removeItem('cq:justUnlocked'); } catch { /* 忽略 */ }
  }

  /* 创意 21：起点节点里藏一只零号，点它冒一句话 */
  const firstNode = levels.length ? view.querySelector('.node[data-slug="' + levels[0].slug + '"]') : null;
  if (firstNode) {
    firstNode.classList.add('has-start-zero');
    const bubble = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    bubble.setAttribute('class', 'start-zero-bubble');
    bubble.setAttribute('x', '0');
    bubble.setAttribute('y', '-30');
    bubble.setAttribute('aria-hidden', 'true');
    const lines = ['今天也从这里开始呀。', '第 1 关就在我身后，别怕。', '又见面了，加油。'];
    let n = 0;
    firstNode.addEventListener('click', (e) => {
      if (!e.target.closest('.start-zero')) return;
      e.stopPropagation();
      if (!zeroCanSpeak('map-start')) return;
      n += 1;
      bubble.textContent = lines[(n - 1) % lines.length];
      bubble.classList.add('is-on');
      sfx.tick();
      setTimeout(() => bubble.classList.remove('is-on'), 3000);
    });
    const zero = document.createElement('g');
    zero.setAttribute('class', 'start-zero');
    zero.innerHTML = '<circle cx="14" cy="6" r="7"></circle><circle cx="11" cy="5" r="1.4" fill="#0b1220"></circle><circle cx="17" cy="5" r="1.4" fill="#0b1220"></circle>';
    firstNode.appendChild(zero);
    firstNode.appendChild(bubble);
  }

  /* 用事件委托，而不是给每个 .node 单独挂监听：
     redrawMap() 会在切主题 / 换皮肤（skinchanged 由 customize.js 在应用外观时派发）
     时整块替换 SVG，逐个绑定的监听会跟着旧节点一起消失，地图看起来正常但点不动。
     委托挂在 view 上，重画多少次都还能点。 */
  const activateNode = (node) => {
    if (!node) return;
    openLevel(node.dataset.slug, node.dataset.locked === '1', node.dataset.title || '');
  };
  const onMapClick = (e) => {
    const node = e.target.closest ? e.target.closest('.node[data-slug]') : null;
    // 起点那只零号自己处理点击，别再开关卡
    if (!node || e.target.closest('.start-zero')) return;
    activateNode(node);
  };
  const onMapKey = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const node = e.target.closest ? e.target.closest('.node[data-slug]') : null;
    if (!node) return;
    e.preventDefault();
    activateNode(node);
  };
  view.addEventListener('click', onMapClick);
  view.addEventListener('keydown', onMapKey);

  view.querySelectorAll('a[data-locked="1"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      sfx.error();
      toast('这一关还没解锁，先通过上一关', 'warn');
    });
  });

  // 刚通关回来时放一声解锁音（只在真的有进展时响）
  // 路由切换时销毁舞台：不返回的话每次进地图都泄漏一套 scroll 监听 + 整棵 SVG
  return () => {
    window.removeEventListener('themechange', redrawMap);
    window.removeEventListener('skinchanged', redrawMap);
    window.removeEventListener('fontscalechange', redrawMap);
    view.removeEventListener('click', onMapClick);
    view.removeEventListener('keydown', onMapKey);
    if (redrawRaf) cancelAnimationFrame(redrawRaf);
    if (typeof stageCleanup === 'function') stageCleanup();
  };
}

/* ------------------------------------------------------------ 关卡详情 */

/**
 * 实际字号倍率。
 * 不能直接读 --font-scale：它的值是 calc(1.69 * 0.62) 这种「未计算的 token」，
 * Number() 会得到 NaN；而 --font-global 又是桌面值，手机上会算大 1.6 倍 ——
 * 地图标签就是这么溢出到隔壁砖上的。量一个探针元素最稳。
 */
function effectiveFontScale() {
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;font-size:calc(100px * var(--font-scale))';
  probe.textContent = 'M';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return Number.isFinite(px) && px > 0 ? Math.round((px / 100) * 100) / 100 : 1;
}

function readLayout() {
  try {
    const saved = localStorage.getItem(LAYOUT_KEY);
    if (saved === 'split' || saved === 'stack') return saved;   // 学生自己选过，就听他的
  } catch { /* 隐私模式 */ }
  /* 没选过：宽屏给左右分栏（题面在左、代码在右、中间可拖），
     窄屏仍然上下堆——1000px 以下硬分两栏，两边都会挤到看不清。 */
  return window.innerWidth >= 1024 ? 'split' : 'stack';
}

function saveLayout(v) {
  try {
    localStorage.setItem(LAYOUT_KEY, v);
  } catch {
    /* 忽略 */
  }
}

function readLast(slug) {
  try {
    const raw = localStorage.getItem(LAST_KEY + slug);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLast(slug, id) {
  try {
    localStorage.setItem(LAST_KEY + slug, JSON.stringify({ id, at: Date.now() }));
  } catch {
    /* 忽略 */
  }
}

function problemPane(detail) {
  const level = detail.level || {};
  /* 这个函数是独立作用域：renderLevel 里的 isTeacher 在这里看不见，
     直接用会在详情页抛 ReferenceError（整页变成「页面出问题了」）。 */
  const isTeacher = document.body.dataset.role === 'teacher';
  const samples = Array.isArray(detail.samples) ? detail.samples : [];
  const hints = Array.isArray(detail.hints) ? detail.hints : [];
  const resources = Array.isArray(detail.resources) ? detail.resources : [];
  const hintMax = Number(detail.hintMax || hints.length || 0);
  /* 知识库反向入口：题面之前先给「先读这几篇」——卡住的人不用回知识库自己找 */
  const related = Array.isArray(detail.relatedPoints) ? detail.relatedPoints : [];
  /* 创意 22：题面底部那一条「先听这一段」优先挑与本关 topic 最贴的一篇，
     找不到再退回已关联的第一篇；该关没关联任何故事时整行不渲染 */
  const preferredStory = topicStory(level.topic);
  const storyPoint = (preferredStory && related.find((p) => p.slug === preferredStory)) || related[0] || null;

  return `
    <article class="panel panel-notch pane-problem">
      <div class="panel-head">
        <h2>题面</h2>
        <span class="mono" style="font-size:11.5px;color:var(--ink-3)">
          ${esc(level.section || '')} · ${esc(level.topic || '')}
        </span>
      </div>
      <div class="panel-body">
        ${related.length ? `
          <div class="kb-links">
            <b>${related.length > 1 ? '先读这几篇，再动手' : '先读这一篇，再动手'}</b>
            ${related.map((p) => `
              <a href="#/knowledge/${esc(p.slug)}" class="kb-link">${esc(p.title)}</a>`).join('')}
          </div>` : ''}
        <div data-archive data-archive-slug="${esc(level.slug)}"></div>
        <p class="read-tag">这关要你做的</p>
        <div class="prose">${mdRender(level.statementMd || level.statement || '')}</div>

        ${storyPoint ? `
          <p class="kb-story-row">
            <button type="button" class="kb-story-link"
                    data-kb-story="${esc(storyPoint.slug)}"
                    data-kb-title="${esc(storyPoint.title)}">卡住了？先听这一段 →</button>
          </p>` : ''}

        ${level.inputFormatMd ? `
          <details class="acc" open>
            <summary>输入格式与数据范围</summary>
            <div class="acc-body prose">${mdRender(level.inputFormatMd)}</div>
          </details>` : ''}

        ${level.outputFormatMd ? `
          <details class="acc">
            <summary>输出格式</summary>
            <div class="acc-body prose">${mdRender(level.outputFormatMd)}</div>
          </details>` : ''}

        ${level.sourceName ? `<p class="task-source">来源：${esc(level.sourceName)}${
          level.sourceUrl
            ? ` · <a href="${esc(level.sourceUrl)}" target="_blank" rel="noopener">官方解析 ↗</a>`
            : ''
        }</p>` : ''}

        ${level.track === 'gesp' ? (() => {
          const totalTests = Number(level.testCount || samples.length);
          const hiddenN = Math.max(0, totalTests - samples.length);
          return `<p class="gesp-judge-note">
            判题说明：本题共 ${totalTests} 组评测点，其中 ${samples.length} 组官方样例可见${hiddenN
              ? `，另有 ${hiddenN} 组隐藏评测点（由已通过全部官方样例实跑验证的参考程序生成，覆盖边界与一般数据）`
              : '；官方未公布额外评测数据，按样例判题'}。
            ${isTeacher
              ? `老师可在本页「答案与解析」看完整参考程序${level.sourceUrl
                  ? `，<a href="${esc(level.sourceUrl)}" target="_blank" rel="noopener">官方解析页 ↗</a> 可作对照`
                  : ''}。`
              : ''}
          </p>`;
        })() : ''}

        ${isTeacher && level.solutionMd ? `
          <details class="acc teacher-sol" open>
            <summary>答案与解析（老师可见）</summary>
            <div class="acc-body prose">${mdRender(level.solutionMd)}</div>
          </details>` : ''}

        ${samples.length ? `
          <p class="read-tag">给的例子，不用抄进代码</p>
          <details class="acc" open>
            <summary>样例（${samples.length} 组）</summary>
            <div class="acc-body">
              ${samples.length > 4 ? '<p class="sample-more">共 ' + samples.length + ' 组样例，往下滚动查看</p>' : ''}
              <div class="sample-list">
              ${samples.map((s) => `
                <div style="margin-bottom:10px">
                  <div class="mono" style="font-size:11.5px;color:var(--ink-3);margin-bottom:4px">
                    ${esc(s.name || `样例 ${s.seq}`)}
                  </div>
                  <div class="sample-grid">
                    <div class="sample">
                      <h4>INPUT</h4>
                      <pre>${esc(s.stdin ?? '')}</pre>
                    </div>
                    <div class="sample">
                      <h4>OUTPUT</h4>
                      <pre>${esc(s.expectedStdout ?? '')}</pre>
                    </div>
                  </div>
                </div>`).join('')}
              </div>
            </div>
          </details>` : ''}

        ${hintMax > 0 || hints.length ? '<p class="read-tag">想看再点，不扣分</p>' : ''}
        <details class="acc" data-hints ${hints.length ? '' : ''}>
          <summary>提示（共 ${hintMax} 级，不扣分）</summary>
          <div class="acc-body">
            <div data-hint-list>
              ${hints.map((h) => renderHintStep(h)).join('')}
            </div>
            ${hints.length < hintMax
              ? `<button type="button" class="btn btn-ghost btn-sm" data-act="hint">
                   先看第 ${hints.length + 1} 级的方向 ${ICON.key}
                 </button>`
              : hintMax > 0 ? '<p class="judging-tip">提示都给过了，剩下的靠你啦。</p>' : '<p class="judging-tip">这一关没有提示</p>'}
          </div>
        </details>

        ${resources.length ? `
          <details class="acc">
            <summary>想多练一点（洛谷 / OI Wiki）</summary>
            <div class="acc-body">
              <ul style="list-style:none;padding:0;display:grid;gap:8px">
                ${resources.map((r) => `
                  <li>
                    <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer"
                       style="display:flex;gap:8px;align-items:flex-start">
                      <span style="flex:0 0 auto;margin-top:3px;color:var(--amber)">${ICON.link}</span>
                      <span>
                        <b style="color:var(--ink)">${esc(r.title)}</b>
                        ${r.note ? `<span style="display:block;font-size:12.5px;color:var(--ink-3)">${esc(r.note)}</span>` : ''}
                      </span>
                    </a>
                  </li>`).join('')}
              </ul>
            </div>
          </details>` : ''}
      </div>
    </article>`;
}

/**
 * 创意 6 / 19 / 55 / 56：老师投屏讲解三页。
 * 学生端不渲染入口（55）；页码按关记（56）；可退格、退出确认（19）。
 */
function openCast(level, detail) {
  const key = 'cq:cast:page:' + level.slug;
  let page = Number(sessionStorage.getItem(key) || 0);
  if (![0, 1, 2].includes(page)) page = 0;
  let closed = false;

  const hints = Array.isArray(detail.hints) ? detail.hints : [];
  const samples = Array.isArray(detail.samples) ? detail.samples : [];
  const genericPitfalls = [
    '先把题目读完整：输入是什么、要输出什么、范围多大。',
    '样例是拿来对答案的，别把样例输出直接写进程序。',
    '写完先拿样例跑一遍，再看边界：0、1、最大值。',
  ];
  // 自建题（level-*）没有配易错点，不硬编三条假内容；内置关用通用三条，不读提示原文，避免投屏泄题。
  const isImported = String(level.slug || '').startsWith('level-');
  const pitfalls = isImported ? [] : genericPitfalls;

  const overlay = document.createElement('div');
  overlay.className = 'cast';
  overlay.innerHTML = `
    <div class="cast-stage">
      <div class="cast-page" data-cast-page></div>
      <div class="cast-foot">
        <span class="cast-tip">按空格往后翻，想回去按 ←</span>
        <span class="cast-source" data-cast-source aria-hidden="true"></span>
        <span class="cast-spacer"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-cast-prev>← 退一格</button>
        <button type="button" class="btn btn-ghost btn-sm" data-cast-exit>退出</button>
        <span class="cast-num" data-cast-num></span>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const pageEl = overlay.querySelector('[data-cast-page]');
  const numEl = overlay.querySelector('[data-cast-num]');
  const srcEl = overlay.querySelector('[data-cast-source]');
  const prevBtn = overlay.querySelector('[data-cast-prev]');

  const renderPage = () => {
    sessionStorage.setItem(key, String(page));
    const sources = ['题面从本题读取', '输入输出从本题读取', isImported ? '这题还没配易错点，照题面讲就好' : '易错点：本题知识点通用'];
    srcEl.textContent = `${page + 1}/3 · ${sources[page]}`;
    numEl.textContent = `${page + 1}/3`;
    prevBtn.disabled = page === 0;
    if (page === 0) {
      pageEl.innerHTML = `<h2>${esc(level.title || '')}</h2>
        <div class="cast-md">${mdRender(level.statementMd || '')}</div>`;
    } else if (page === 1) {
      const rows = samples.slice(0, 3).map((sm) => `<tr><td><pre>${esc(sm.stdin ?? '')}</pre></td><td><pre>${esc(sm.expectedStdout ?? '')}</pre></td></tr>`).join('');
      pageEl.innerHTML = `<h2>输入 / 输出</h2>
        ${rows ? `<table class="cast-io"><thead><tr><th>输入</th><th>输出</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="cast-empty">这道题没有公开样例，直接看题面讲。</p>'}
        ${level.inputFormatMd ? `<h3>输入格式</h3><div class="cast-md">${mdRender(level.inputFormatMd)}</div>` : ''}
        ${level.outputFormatMd ? `<h3>输出格式</h3><div class="cast-md">${mdRender(level.outputFormatMd)}</div>` : ''}`;
    } else {
      pageEl.innerHTML = pitfalls.length
        ? `<h2>三个最容易错的地方</h2>
        <ol class="cast-pitfalls">${pitfalls.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>`
        : `<h2>这题还没配易错点</h2><p class="cast-empty">照题面讲就好：读题、看样例、写完先跑样例。</p>`;
    }
  };

  const close = (force = false) => {
    if (closed) return;
    if (!force && !window.confirm('确定退出投屏？下次进来还从这一页接着讲。')) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.remove();
  };
  const go = (delta) => {
    const next = Math.min(2, Math.max(0, page + delta));
    if (next === page) return;
    page = next;
    renderPage();
  };
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); go(1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  }
  overlay.querySelector('[data-cast-prev]').addEventListener('click', () => go(-1));
  overlay.querySelector('[data-cast-exit]').addEventListener('click', () => close());
  document.addEventListener('keydown', onKey, true);
  renderPage();
  sfx.tick();
}

export async function renderLevel(view, slug, ctx) {
  view.classList.add('is-wide');
  view.innerHTML = `<div class="empty"><strong>正在打开关卡</strong>读取题面与代码…</div>`;

  let detail;
  try {
    detail = await api.get(`/api/levels/${encodeURIComponent(slug)}`);
  } catch (err) {
    const locked = err.status === 403;
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:24px;max-width:600px;margin:40px auto">
        <h1 class="page-title">${locked ? '这一关还没解锁' : '关卡打不开'}</h1>
        <p class="page-sub">${esc(err.message || '')}</p>
        <p style="margin-top:16px">
          <a class="btn btn-primary" href="#/map">${ICON.back} 回地图</a>
        </p>
      </div>`;
    return null;
  }

  const level = detail.level || detail;
  const isDrill = level.isDrill === true || level.is_drill === true;
  const samples = Array.isArray(detail.samples) ? detail.samples : [];
  const locked = detail.locked === true || level.locked === true;
  const layout = readLayout();
  const isTeacher = document.body.dataset.role === 'teacher';
  // 老师一进关就看完整解法：讲解、验题都省得自己再写一遍。
  // 学生永远拿不到 referenceCode（接口按角色裁过），这里只是给老师用。
  const refCode = isTeacher ? (level.referenceCode || '') : '';

  // 关内多题：parts = [第一题, 第二题, 第三题]
  const parts = Array.isArray(detail.parts) ? detail.parts : [];
  const partNo = Math.max(1, Number(level.partNo) || 1);
  const isPart = partNo > 1;
  const CN_NUM = ['一', '二', '三', '四', '五'];

  // 关卡序号：从缓存里找，找不到就用 orderIndex。
  // 关内题的 order_index 是「1000 × (第几题 - 1) + 主关序号」（为了避开唯一约束），显示时要减回来。
  const all = peekLevels() || [];
  const idx = all.findIndex((l) => l.slug === slug);
  const order = isDrill
    ? 0
    : (isPart
      ? Math.max(0, Number(level.orderIndex || 1000) - 1000 * (partNo - 1) - 1)
      : (idx >= 0 ? idx : Math.max(0, Number(level.orderIndex || 1) - 1)));

  // 附加题做完，下一站是下一关的「第一题」，不是回到自己关的第一题
  let next = idx >= 0 ? all[idx + 1] : null;
  if (isPart) {
    const parentSlug = parts[0] ? parts[0].slug : null;
    const pi = parentSlug ? all.findIndex((l) => l.slug === parentSlug) : -1;
    next = pi >= 0 ? all[pi + 1] : null;
  }

  view.innerHTML = `
    <div class="level-head rise">
      <a class="btn btn-ghost btn-sm" href="${isDrill ? '#/knowledge' : '#/map'}">${ICON.back} ${isDrill ? '知识库' : '地图'}</a>
      <h1>${esc(level.title || slug)}</h1>
      <div class="level-head-meta">
        <span class="chip">${isDrill ? '知识配套' : 'LV.' + String(order + 1).padStart(2, '0')}</span>
        ${difficultyDots(level.difficulty)}
        <span class="chip chip-dim mono">${esc(detail.testCount ?? level.testCount ?? 0)} 点</span>
        ${locked ? '<span class="chip chip-dim">未解锁</span>' : ''}
      </div>
      <div class="seg" role="group" aria-label="布局切换">
        <button type="button" data-layout="stack" aria-pressed="${layout === 'stack'}">${ICON.stack} 上下</button>
        <button type="button" data-layout="split" aria-pressed="${layout === 'split'}">${ICON.split} 左右</button>
      </div>
      ${document.body.dataset.role === 'teacher' ? '<button type="button" class="btn btn-ghost btn-sm cast-open" data-act="cast" title="把这一关投到大屏幕讲（仅老师可用）">投屏讲</button>' : ''}
    </div>

    ${parts.length > 1 ? `
      <nav class="part-tabs" aria-label="本关有三道题">
        ${parts.map((p) => `
          <a class="part-tab${p.slug === slug ? ' is-on' : ''}${p.unlocked ? '' : ' is-locked'}"
             href="#/level/${esc(p.slug)}"
             aria-current="${p.slug === slug ? 'page' : 'false'}">
            <span class="mono">第${CN_NUM[(Number(p.partNo) || 1) - 1] || (Number(p.partNo) || 1)}题</span>
            <b>${esc(p.title)}</b>
            ${p.progressStatus === 'passed' ? '<i class="part-done">已通过</i>' : (p.unlocked ? '' : '<i class="part-lock">未解锁</i>')}
          </a>`).join('')}
      </nav>` : ''}

    ${locked ? `
      <div class="note note-warn" style="margin-bottom:16px">
        <div>这一关还没解锁 —— 题面可以先看，样例和提交要等上一关通过。</div>
        <span class="note-actions"><a class="btn btn-sm btn-ghost" href="#/map">回地图挑能打的</a></span>
      </div>` : ''}

    <div class="level-page" data-layout="${layout}">
      ${problemPane(detail)}

      <!-- 左右分栏之间这根：拖动可以改题面/代码的宽度，双击复原 -->
      <div class="pane-splitter" role="separator" aria-orientation="vertical"
           aria-label="拖动调整题面与代码的宽度，双击复原" tabindex="0"
           aria-valuemin="28" aria-valuemax="72" aria-valuenow="48">
        <i></i>
        <span class="pane-splitter-tip" aria-hidden="true">拖动调宽 · 双击复原</span>
      </div>

      <section class="pane-work">
        <div class="panel panel-notch is-pink editor-panel">
          <div class="editor-toolbar">
            <span class="mono" data-line-count>0 行</span>
            <span class="mono" data-char-count>0 字符 / ${MAX_CODE_CHARS}</span>
            <span class="mono" data-save-state></span>
            <span class="spacer"></span>
            <button type="button" class="btn btn-ghost btn-sm ed-mini" data-act="undo" title="撤销 (Ctrl+Z)" aria-label="撤销">↶</button>
            <button type="button" class="btn btn-ghost btn-sm ed-mini" data-act="redo" title="重做 (Ctrl+Y)" aria-label="重做">↷</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="tools"
                    aria-expanded="false" aria-controls="edTools">工具 ▾</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="notepad">小抄</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="reset">${ICON.reset} ${isTeacher && refCode ? '参考答案' : '初始代码'}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="clear">清空</button>
          </div>
          <div class="notepad" data-notepad hidden>
            <textarea data-notepad-text rows="4"
              placeholder="只写给自己看的备忘：这一关的坑、想到一半的思路……只存在这台设备上"></textarea>
          </div>

          <div class="ed-tools" id="edTools" hidden role="menu" aria-label="编辑器工具">
            <button role="menuitem" data-tool="find"><b>搜索</b><span>Ctrl + F</span></button>
            <button role="menuitem" data-tool="replace"><b>查找替换</b><span>Ctrl + H</span></button>
            <button role="menuitem" data-tool="undo"><b>撤销</b><span>Ctrl + Z</span></button>
            <button role="menuitem" data-tool="redo"><b>重做</b><span>Ctrl + Y</span></button>
            <button role="menuitem" data-tool="format"><b>整理缩进</b><span>按大括号重排</span></button>
            <button role="menuitem" data-tool="goto"><b>跳到指定行</b><span>Ctrl + G</span></button>
            <button role="menuitem" data-tool="comment"><b>注释 / 取消注释</b><span>Ctrl + /</span></button>
            <button role="menuitem" data-tool="copy"><b>复制全文</b><span>到剪贴板</span></button>
            <button role="menuitem" data-tool="export"><b>导出 .cpp</b><span>下载到本机</span></button>
            <button role="menuitem" data-tool="history"><b>历史版本</b><span>本机快照，可恢复</span></button>
            <button role="menuitem" data-tool="save"><b>保存草稿</b><span>Ctrl + S</span></button>
            <button role="menuitem" data-tool="keys"><b>快捷键一览</b><span>?</span></button>
            <button role="menuitem" data-tool="feedback"><b>提需求</b><span>告诉老师</span></button>
            <button role="menuitem" data-tool="tutor"><b>问零号</b><span>AI 陪练</span></button>

            <i class="ed-tools-sep" aria-hidden="true"></i>
            <button role="menuitem" data-tool="line-up"><b>当前行上移</b><span>Alt + ↑</span></button>
            <button role="menuitem" data-tool="line-down"><b>当前行下移</b><span>Alt + ↓</span></button>
            <button role="menuitem" data-tool="dup-line"><b>复制当前行</b><span>Ctrl + Shift + D</span></button>
            <button role="menuitem" data-tool="del-line"><b>删除当前行</b><span>Ctrl + Shift + K</span></button>
            <button role="menuitem" data-tool="select-word"><b>选中相同单词</b><span>Ctrl + D · 可多光标</span></button>
            <button role="menuitem" data-tool="sort-lines"><b>选中行排序</b><span>A → Z</span></button>
            <button role="menuitem" data-tool="dedupe-lines"><b>选中行去重</b><span>保留首次出现</span></button>
            <button role="menuitem" data-tool="upper"><b>转大写</b><span>选中文本</span></button>
            <button role="menuitem" data-tool="lower"><b>转小写</b><span>选中文本</span></button>
            <button role="menuitem" data-tool="lint"><b>代码体检</b><span>中文标点 / 括号 / main</span></button>
            <button role="menuitem" data-tool="snippets"><b>插入代码片段</b><span>循环 / 数组 / 快排</span></button>
            <button role="menuitem" data-tool="best"><b>找回通过的代码</b><span>上次 AC 的那份</span></button>
            <button role="menuitem" data-tool="wrap"><b>自动换行开关</b><span>长行不横向滚</span></button>
            <button role="menuitem" data-tool="font-up"><b>字号加大</b><span>Ctrl + =</span></button>
            <button role="menuitem" data-tool="font-down"><b>字号减小</b><span>Ctrl + -</span></button>
            <button role="menuitem" data-tool="focus"><b>专注模式</b><span>隐藏题面 · Esc 退出</span></button>

            <i class="ed-tools-sep" aria-hidden="true"></i>
            <button role="menuitem" data-tool="hint"><b>智能提示</b><span>Ctrl + Space</span></button>
            <button role="menuitem" data-tool="fold"><b>折叠所有函数</b><span>看整体结构</span></button>
            <button role="menuitem" data-tool="unfold"><b>全部展开</b><span>回到完整代码</span></button>
            <button role="menuitem" data-tool="punct"><b>实时标点检查</b><span>全角标点标红</span></button>
            <button role="menuitem" data-tool="diff-best"><b>与上次通过对比</b><span>改了哪些行</span></button>
            <button role="menuitem" data-tool="precheck"><b>交卷前检查</b><span>错误先拦下</span></button>
            <button role="menuitem" data-tool="multi-cursor"><b>选中行行尾多光标</b><span>批量改行尾</span></button>
            <button role="menuitem" data-tool="mine"><b>我的代码片段</b><span>存自己的模板</span></button>
            <button role="menuitem" data-tool="paste-indent"><b>粘贴自动缩进</b><span>开关</span></button>
            <button role="menuitem" data-tool="outline"><b>函数大纲</b><span>点名字跳过去</span></button>
            <button role="menuitem" data-tool="tab2"><b>Tab 宽度 2</b><span>两空格缩进</span></button>
            <button role="menuitem" data-tool="tab4"><b>Tab 宽度 4</b><span>默认</span></button>
            <button role="menuitem" data-tool="tab8"><b>Tab 宽度 8</b><span>一格八格</span></button>
          </div>

          <div class="ed-jump" hidden>
            <label>跳到第 <input type="number" min="1" data-jump-input inputmode="numeric"> 行</label>
            <button type="button" class="btn btn-primary btn-sm" data-act="jump-go">跳</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="jump-cancel">取消</button>
          </div>

          <div class="ed-diff" hidden>
            <div class="ed-panel-head"><b>与上次通过的代码对比</b>
              <button type="button" data-act="diff-close" aria-label="关闭">×</button></div>
            <p class="ed-diff-sum" data-diff-sum></p>
            <div class="ed-diff-list" data-diff-list></div>
          </div>

          <div class="ed-outline" hidden>
            <div class="ed-panel-head"><b>函数大纲</b>
              <button type="button" data-act="outline-close" aria-label="关闭">×</button></div>
            <div class="ed-outline-list" data-outline-list></div>
          </div>

          <div class="ed-mine" hidden>
            <div class="ed-panel-head"><b>我的代码片段</b>
              <button type="button" data-act="mine-close" aria-label="关闭">×</button></div>
            <div class="ed-mine-save">
              <input data-mine-name maxlength="20" placeholder="片段名字（如：读入矩阵）">
              <button type="button" class="btn btn-primary btn-sm" data-act="mine-add">保存当前选中</button>
            </div>
            <div class="ed-mine-list" data-mine-list></div>
          </div>

          <div class="ed-precheck" hidden>
            <div class="ed-panel-head"><b>交卷前检查</b>
              <button type="button" data-act="precheck-close" aria-label="关闭">×</button></div>
            <div class="ed-report-list" data-precheck-list></div>
            <div class="ed-precheck-acts">
              <button type="button" class="btn btn-primary btn-sm" data-act="precheck-submit">仍然提交</button>
              <button type="button" class="btn btn-ghost btn-sm" data-act="precheck-fix">回去改改</button>
            </div>
          </div>

          <div class="ed-snippets" hidden>
            <div class="ed-panel-head"><b>插入代码片段</b>
              <button type="button" data-act="snip-close" aria-label="关闭">×</button></div>
            <div class="ed-snip-grid" data-snip-list></div>
          </div>

          <div class="ed-report" hidden>
            <div class="ed-panel-head"><b>代码体检</b>
              <button type="button" data-act="report-close" aria-label="关闭">×</button></div>
            <div class="ed-report-list" data-report-list></div>
          </div>

          <div class="ed-history" hidden>
            <div class="ed-history-head">
              <b>本机历史版本</b>
              <button type="button" class="ed-history-close" data-act="hist-close" aria-label="关闭">×</button>
            </div>
            <div class="ed-history-list" data-hist-list></div>
          </div>

          <div class="ed-keys" hidden role="dialog" aria-label="快捷键一览">
            <div class="ed-keys-head"><b>快捷键</b><button type="button" data-act="keys-close" aria-label="关闭">×</button></div>
            <dl>
              <dt>Ctrl + F</dt><dd>搜索</dd>
              <dt>Ctrl + H</dt><dd>查找替换</dd>
              <dt>Ctrl + Z / Y</dt><dd>撤销 / 重做</dd>
              <dt>Ctrl + S</dt><dd>保存草稿到本机</dd>
              <dt>Ctrl + G</dt><dd>跳到指定行</dd>
              <dt>Ctrl + /</dt><dd>注释 / 取消注释</dd>
              <dt>Ctrl + Enter</dt><dd>提交评测</dd>
              <dt>Alt + ↑ / ↓</dt><dd>当前行上移 / 下移</dd>
              <dt>Ctrl + Shift + D / K</dt><dd>复制 / 删除当前行</dd>
              <dt>Ctrl + D</dt><dd>选中下一个相同单词</dd>
              <dt>Ctrl + = / -</dt><dd>编辑器字号</dd>
              <dt>Ctrl + Space</dt><dd>智能提示（关键字/函数名）</dd>
              <dt>Tab / Shift+Tab</dt><dd>缩进 / 反缩进</dd>
            </dl>
          </div>
          <div class="symbol-bar" data-symbol-bar aria-label="常用符号，点一下插到光标处">
            ${[';', '{', '}', '(', ')', '<<', '>>', '=', '==', '"'].map((s) =>
              `<button type="button" class="sym-btn" data-sym="${esc(s)}">${esc(s)}</button>`).join('')}
          </div>
          <div class="editor-host" data-editor></div>
          <div class="editor-foot">
            <span class="mono ed-cursor" data-cursor>L1:C1</span>
            <span class="mono ed-sel" data-sel></span>
            <span class="hint" data-editor-mode></span>
            <span class="spacer"></span>
            <button type="button" class="btn btn-submit btn-launchable" data-act="submit" ${locked ? 'disabled' : ''}>
              ${ICON.play} 提交评测
            </button>
          </div>
        </div>
        <div data-result style="margin-top:16px"></div>
      </section>
    </div>`;

  const castBtn = view.querySelector('[data-act="cast"]');
  if (castBtn) castBtn.addEventListener('click', () => openCast(level, detail));

  /* 创意 22：题面里的「卡住了？先听这一段」——当前页开抽屉，不切路由、不动草稿 */
  view.addEventListener('click', (e) => {
    const link = e.target.closest('[data-kb-story]');
    if (!link) return;
    e.preventDefault();
    openKbDrawer(link.dataset.kbStory, { title: link.dataset.kbTitle || '' });
  });

  /* --- 布局切换：写 localStorage，下次进来还是他习惯的样子 --- */
  view.querySelectorAll('[data-layout]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLayout = btn.dataset.layout;
      sfx.click();
      view.querySelector('.level-page').dataset.layout = nextLayout;
      view.querySelectorAll('[data-layout]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.layout === nextLayout));
      });
      saveLayout(nextLayout);
      applySplit(readSplit());
      if (editor && editor.refresh) setTimeout(() => editor.refresh(), 60);
    });
  });

  /* --- 左右分栏拖拽：题面和代码谁占多宽，学生自己说了算 --- */
  const page = view.querySelector('.level-page');
  const splitter = view.querySelector('.pane-splitter');

  /* 读回比例：范围要和 applySplit 的 clamp 一致（24–76）。
     以前这里写 28–72，拖到最宽存了 75 再读就判为非法、悄悄回落到 48 ——
     表现就是「拖完松手又跳回一半」。 */
  function readSplit() {
    try {
      const v = Number(localStorage.getItem('cq:split'));
      return Number.isFinite(v) && v >= 20 && v <= 80 ? v : 48;
    } catch { return 48; }
  }

  const splitTip = splitter ? splitter.querySelector('.pane-splitter-tip') : null;
  const DEFAULT_TIP = '拖动调宽 · 双击复原';

  function applySplit(pct) {
    if (!page) return;
    /* 左栏至少 280px、右栏至少 400px：代码行太窄会被切成半截 */
    const box = page.getBoundingClientRect();
    const minPct = box.width ? Math.max(22, (280 / box.width) * 100) : 22;
    const maxPct = box.width ? Math.min(76, 100 - (400 / box.width) * 100) : 76;
    const v = Math.round(Math.min(maxPct, Math.max(minPct, pct)));
    page.style.setProperty('--split-left', v + '%');
    if (splitter) {
      splitter.setAttribute('aria-valuenow', String(v));
      splitter.setAttribute('aria-valuemin', String(Math.round(minPct)));
      splitter.setAttribute('aria-valuemax', String(Math.round(maxPct)));
      if (splitTip && splitter.classList.contains('is-dragging')) {
        splitTip.textContent = `题面 ${v}%`;
      }
    }
  }

  function saveSplit(pct) {
    try { localStorage.setItem('cq:split', String(Math.round(pct))); } catch { /* 忽略 */ }
  }

  applySplit(readSplit());

  if (splitter && page) {
    let dragging = false;
    let startX = 0;
    let startPct = 48;

    /* 按「位移」算而不是按「光标绝对位置」算：抓在把手边上也不会一跳。
       以前抓哪儿边界就跳到哪儿，手一抖宽度会突然变 5%。 */
    const onMove = (e) => {
      if (!dragging) return;
      const box = page.getBoundingClientRect();
      if (!box.width) return;
      applySplit(startPct + ((e.clientX - startX) / box.width) * 100);
      e.preventDefault();
    };

    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      splitter.classList.remove('is-dragging');
      document.body.classList.remove('is-col-resizing');
      if (splitTip) splitTip.textContent = DEFAULT_TIP;
      const now = Number(splitter.getAttribute('aria-valuenow')) || 48;
      saveSplit(now);
      if (editor && editor.refresh) editor.refresh();
    };

    const onDown = (e) => {
      if (page.dataset.layout !== 'split') return;
      startX = e.clientX;
      startPct = Number(splitter.getAttribute('aria-valuenow')) || 48;
      dragging = true;
      splitter.classList.add('is-dragging');
      document.body.classList.add('is-col-resizing');
      splitter.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    };

    splitter.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    // 双击回到对半
    splitter.addEventListener('dblclick', () => {
      applySplit(48);
      saveSplit(48);
      if (editor && editor.refresh) editor.refresh();
    });

    // 键盘：← → 每次 2%
    splitter.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const now = Number(splitter.getAttribute('aria-valuenow')) || 48;
      const next = now + (e.key === 'ArrowRight' ? 2 : -2);
      applySplit(next);
      saveSplit(Number(splitter.getAttribute('aria-valuenow')));
      if (editor && editor.refresh) editor.refresh();
    });
  }

  /* --- 编辑器 --- */
  const host = view.querySelector('[data-editor]');
  const lineEl = view.querySelector('[data-line-count]');
  const charEl = view.querySelector('[data-char-count]');
  const saveEl = view.querySelector('[data-save-state]');
  const modeEl = view.querySelector('[data-editor-mode]');
  const resultRoot = view.querySelector('[data-result]');
  const submitBtn = view.querySelector('[data-act="submit"]');

  /* 全站统一的起始模板：任何关卡打开时，编辑器里只有这五行，
   学生从零写起。题库里的 starterCode 也统一成这一段（seed 后一致）。 */
const DEFAULT_STARTER = '#include<bits/stdc++.h>\nusing namespace std;\nint main(){\nreturn 0;\n}\n';

const draft = loadDraft(slug);
  const starter = refCode || level.starterCode || level.starter_code || DEFAULT_STARTER;
  // 老师不读草稿：否则上次留下的旧模板会盖住参考答案，看起来像没生效
  const initial = (!isTeacher && draft && draft.code) ? draft.code : starter;

  const saver = createDraftSaver(slug);
  /* 自动更新会 reload 页面：卸载前必须把草稿落盘，否则最后半秒的输入会丢 */
  const flushDraft = () => saver.flush();
  window.addEventListener('pagehide', flushDraft);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saver.flush();
  });
  let charWarned = false;
  let idleReset = null;

  const onEditorChange = (code) => {
    if (idleReset) idleReset();
    saver.push(code);
    lineEl.textContent = `${code.split('\n').length} 行`;
    charEl.textContent = `${code.length} 字符 / ${MAX_CODE_CHARS}`;
    charEl.classList.toggle('is-warn', code.length > MAX_CODE_CHARS * 0.9);
    if (code.length > MAX_CODE_CHARS && !charWarned) {
      charWarned = true;
      toast(`代码超过 ${MAX_CODE_CHARS} 字符，提交会被拒绝`, 'warn');
    }
    saveEl.textContent = '草稿已存本机';
  };

  const toolRef = { save: null, jump: null, cursor: null, font: null, escape: null };
  let editor = null;
  try {
    editor = await createEditor(host, {
      value: initial,
      onChange: onEditorChange,
      onSave: () => { if (toolRef.save) toolRef.save(); },
      onGoto: () => { if (toolRef.jump) toolRef.jump(); },
      onCursor: () => { if (toolRef.cursor) toolRef.cursor(); },
      onFont: (delta) => { if (toolRef.font) toolRef.font(delta); },
      onEscape: () => { if (toolRef.escape) toolRef.escape(); },
    });
    modeEl.textContent = editor.mode === 'fallback'
      ? '编辑器降级模式（仍可写代码）'
      : 'Tab 缩进 4 空格 · Ctrl+Enter 提交';
    if (editor.degraded) toast('代码高亮组件没加载出来，已切到简易编辑器', 'warn');
  } catch (err) {
    host.innerHTML = `<div class="empty">编辑器没加载出来：${esc(err.message)}</div>`;
  }

  /* 创意 64：第一次真正写入草稿时，折一下纸角 */
  let draftSavedOnce = false;
  const onDraftSaved = (e) => {
    if (!e.detail || e.detail.slug !== slug || draftSavedOnce) return;
    draftSavedOnce = true;
    const panel = host.closest('.editor-panel') || host;
    const tip = document.createElement('span');
    tip.className = 'draft-psst';
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = '草稿收好了。';
    panel.appendChild(tip);
    sfx.saved();
    setTimeout(() => tip.remove(), 1900);
  };
  window.addEventListener('cq:draft-saved', onDraftSaved);

  /* 创意 10：连续 90 秒没输入，编辑器角落的零号打个哈欠 */
  let yawnTimer = null;
  let yawnEl = null;
  const yawn = () => {
    if (yawnEl || document.hidden) return;
    if (!zeroCanSpeak('editor')) return;
    let n = 1;
    try { n = Number(sessionStorage.getItem('cq:yawn') || 0) + 1; sessionStorage.setItem('cq:yawn', String(n)); } catch { /* 忽略 */ }
    yawnEl = document.createElement('div');
    yawnEl.className = 'zero-yawn';
    yawnEl.setAttribute('aria-hidden', 'true');
    yawnEl.innerHTML = `<i class="zy-eye"></i><i class="zy-eye"></i><span>${n % 3 === 0 ? '我也困了，但你再写两行就赢。' : '先保存草稿，去喝口水也行。'}</span>`;
    (host.closest('.editor-panel') || host).appendChild(yawnEl);
    setTimeout(() => { if (yawnEl) { yawnEl.remove(); yawnEl = null; } }, 4200);
  };
  const resetYawn = () => {
    if (yawnTimer) clearTimeout(yawnTimer);
    yawnTimer = setTimeout(yawn, 90000);
  };
  resetYawn();
  idleReset = resetYawn;

  /* ============================================================
     编辑器工具集（12 项）
     搜索/替换、撤销/重做、整理缩进、跳行、注释、复制、导出、
     历史版本、手动保存、快捷键表、光标状态、需求/AI 入口。
     全部可选增强：编辑器降级成 textarea 时基础项仍可用。
     ============================================================ */
  const undoBtn = view.querySelector('[data-act="undo"]');
  const redoBtn = view.querySelector('[data-act="redo"]');
  const toolsBtn = view.querySelector('[data-act="tools"]');
  const toolsMenu = view.querySelector('#edTools');
  const jumpBar = view.querySelector('.ed-jump');
  const jumpInput = view.querySelector('[data-jump-input]');
  const histPanel = view.querySelector('.ed-history');
  const histList = view.querySelector('[data-hist-list]');
  const keysPanel = view.querySelector('.ed-keys');
  const cursorEl = view.querySelector('[data-cursor]');
  const selEl = view.querySelector('[data-sel]');

  const HIST_KEY = 'cq:hist:' + slug;
  const readHist = () => {
    try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); } catch { return []; }
  };
  const pushHist = (why) => {
    if (!editor) return;
    const code = editor.getValue();
    if (!code.trim()) return;
    const list = readHist();
    if (list[0] && list[0].code === code) return;
    list.unshift({ t: Date.now(), code, why: why || '快照' });
    try { localStorage.setItem(HIST_KEY, JSON.stringify(list.slice(0, 8))); } catch { /* 隐私模式 */ }
  };

  /* 1. 撤销 / 重做 */
  const syncUndo = () => {
    if (!editor) return;
    if (undoBtn) undoBtn.disabled = editor.canUndo ? !editor.canUndo() : false;
    if (redoBtn) redoBtn.disabled = editor.canRedo ? !editor.canRedo() : false;
  };
  if (undoBtn) undoBtn.addEventListener('click', () => { if (editor) { editor.undo(); syncUndo(); } });
  if (redoBtn) redoBtn.addEventListener('click', () => { if (editor) { editor.redo(); syncUndo(); } });

  /* 2. 工具菜单 */
  const closeTools = () => {
    if (!toolsMenu) return;
    toolsMenu.hidden = true;
    if (toolsBtn) toolsBtn.setAttribute('aria-expanded', 'false');
  };
  if (toolsBtn && toolsMenu) {
    toolsBtn.addEventListener('click', () => {
      const open = toolsMenu.hidden;
      toolsMenu.hidden = !open;
      toolsBtn.setAttribute('aria-expanded', String(open));
      sfx.tick();
    });
    // 挂在 view 上而不是 document：路由切走时随容器一起销毁，不累积监听
    view.addEventListener('click', (e) => {
      if (toolsMenu.hidden) return;
      if (e.target.closest('#edTools') || e.target.closest('[data-act="tools"]')) return;
      closeTools();
    });
  }

  /* 3. 跳到指定行 */
  const openJump = () => {
    if (!jumpBar) return;
    jumpBar.hidden = false;
    if (jumpInput) { jumpInput.value = ''; jumpInput.focus(); }
  };
  const doJump = () => {
    if (!editor || !jumpInput) return;
    const n = Number(jumpInput.value);
    if (!Number.isFinite(n) || n < 1) { toast('输入一个行号', 'warn'); return; }
    const hit = editor.gotoLine ? editor.gotoLine(n) : 1;
    jumpBar.hidden = true;
    toast('已跳到第 ' + hit + ' 行', 'info');
  };
  if (jumpBar) {
    jumpBar.querySelector('[data-act="jump-go"]').addEventListener('click', doJump);
    jumpBar.querySelector('[data-act="jump-cancel"]').addEventListener('click', () => { jumpBar.hidden = true; });
    if (jumpInput) jumpInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doJump(); } });
  }

  /* 4. 历史版本（本机快照） */
  const renderHist = () => {
    if (!histList) return;
    const list = readHist();
    if (!list.length) {
      histList.innerHTML = '<p class="ed-hist-empty">还没有历史版本。按 Ctrl+S 保存或提交一次，就会在这里留档。</p>';
      return;
    }
    histList.innerHTML = list.map((v, i) => {
      const t = new Date(v.t);
      const hh = String(t.getHours()).padStart(2, '0');
      const mm = String(t.getMinutes()).padStart(2, '0');
      const first = String(v.code || '').split('\n').find((l) => l.trim()) || '';
      return '<div class="ed-hist-row">'
        + '<span class="mono ed-hist-time">' + hh + ':' + mm + '</span>'
        + '<span class="mono ed-hist-why">' + esc(v.why || '快照') + '</span>'
        + '<span class="ed-hist-preview">' + esc(first.slice(0, 42)) + '</span>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-hist="' + i + '">恢复</button>'
        + '</div>';
    }).join('');
  };
  const openHist = () => {
    if (!histPanel) return;
    renderHist();
    histPanel.hidden = false;
  };
  if (histPanel) {
    histPanel.querySelector('[data-act="hist-close"]').addEventListener('click', () => { histPanel.hidden = true; });
    histPanel.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hist]');
      if (!btn || !editor) return;
      const v = readHist()[Number(btn.dataset.hist)];
      if (!v) return;
      editor.setValue(v.code);
      saver.push(v.code);
      histPanel.hidden = true;
      toast('已恢复到这个时间点的版本', 'ok');
    });
  }

  /* 5. 快捷键面板 */
  if (keysPanel) {
    keysPanel.querySelector('[data-act="keys-close"]').addEventListener('click', () => { keysPanel.hidden = true; });
    keysPanel.addEventListener('click', (e) => { if (e.target === keysPanel) keysPanel.hidden = true; });
  }

  /* 6. 复制 / 导出 / 保存 */
  const copyAll = async () => {
    if (!editor) return;
    const code = editor.getValue();
    try {
      await navigator.clipboard.writeText(code);
      toast('已复制全文', 'ok');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      toast(ok ? '已复制全文' : '复制失败，请手动选中', ok ? 'ok' : 'warn');
    }
  };
  const exportCpp = () => {
    if (!editor) return;
    const blob = new Blob([editor.getValue()], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = slug + '.cpp';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
    toast('已导出 ' + slug + '.cpp', 'ok');
  };
  const saveNow = (why) => {
    if (!editor) return;
    saver.push(editor.getValue());
    pushHist(why || '手动保存');
    const t = new Date();
    if (saveEl) saveEl.textContent = '已保存 ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    toast('草稿已存到本机', 'ok');
  };


  /* ---------- 第二批：文本操作 / 体检 / 片段 / 找回 / 显示偏好 ---------- */
  const lintPanel = view.querySelector('.ed-report');
  const lintList = view.querySelector('[data-report-list]');
  const snipPanel = view.querySelector('.ed-snippets');
  const snipList = view.querySelector('[data-snip-list]');

  const needCursor = (fn, tip) => {
    if (!editor) return;
    const ok = fn();
    if (!ok) toast(tip || '先把光标放到要操作的行上', 'warn');
  };

  const openLint = () => {
    if (!editor || !editor.lint) { toast('当前编辑器不支持体检', 'warn'); return; }
    if (!lintPanel || !lintList) return;
    const issues = editor.lint();
    lintList.innerHTML = issues.length
      ? issues.map((i) => '<div class="ed-report-row is-' + i.level + '">'
        + '<span class="mono">' + (i.level === 'error' ? '错误' : '提醒') + '</span>'
        + '<span>' + esc(i.text) + '</span></div>').join('')
      : '<p class="ed-hist-empty">没有发现明显问题。逻辑对不对，还得靠样例和自己造数据。</p>';
    lintPanel.hidden = false;
  };

  const SNIPPETS = [
    ['读入一个整数', 'int n;\ncin >> n;\ncout << n << endl;'],
    ['for 循环', 'for (int i = 0; i < n; i++) {\n    \n}'],
    ['while 循环', 'while (n > 0) {\n    \n    n--;\n}'],
    ['if / else', 'if (x > 0) {\n    \n} else {\n    \n}'],
    ['读入数组', 'int a[1005];\nfor (int i = 0; i < n; i++) cin >> a[i];'],
    ['函数骨架', 'int solve(int x) {\n    return x;\n}'],
    ['结构体 + 排序', 'struct Node {\n    int v;\n};\nbool cmp(const Node &a, const Node &b) {\n    return a.v < b.v;\n}'],
    ['快排模板', 'void quickSort(int l, int r) {\n    if (l >= r) return;\n    int i = l, j = r, p = a[(l + r) / 2];\n    while (i <= j) {\n        while (a[i] < p) i++;\n        while (a[j] > p) j--;\n        if (i <= j) { swap(a[i], a[j]); i++; j--; }\n    }\n    quickSort(l, j);\n    quickSort(i, r);\n}'],
  ];
  if (snipList) {
    snipList.innerHTML = SNIPPETS.map((it, i) => '<button type="button" class="ed-snip" data-snip="' + i + '">'
      + '<b>' + esc(it[0]) + '</b><span class="mono">' + it[1].split('\n').length + ' 行</span></button>').join('');
    snipList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-snip]');
      if (!btn || !editor) return;
      const item = SNIPPETS[Number(btn.dataset.snip)];
      if (item) {
        editor.insert(item[1]);
        toast('已插入：' + item[0], 'ok');
      }
      if (snipPanel) snipPanel.hidden = true;
    });
  }
  if (snipPanel) snipPanel.querySelector('[data-act="snip-close"]').addEventListener('click', () => { snipPanel.hidden = true; });
  if (lintPanel) lintPanel.querySelector('[data-act="report-close"]').addEventListener('click', () => { lintPanel.hidden = true; });

  const restoreBest = async () => {
    if (!editor) return;
    try {
      const data = await api.get('/api/levels/' + encodeURIComponent(slug) + '/best-code');
      if (!data || !data.sourceCode) throw new Error('这一关还没有通过的记录');
      pushHist('找回前');
      editor.setValue(data.sourceCode);
      saver.push(data.sourceCode);
      const when = data.createdAt ? new Date(data.createdAt).toLocaleDateString('zh-CN') : '之前';
      toast('已把 ' + when + ' 通过的那份代码放回编辑器', 'ok');
    } catch (err) {
      toast(err && err.message ? err.message : '这一关还没有通过的代码', 'warn');
    }
  };

  const applyWrap = (on) => {
    if (!editor || !editor.setWrap) return;
    editor.setWrap(on);
    try { localStorage.setItem('cq:ed:wrap', on ? '1' : '0'); } catch { /* 忽略 */ }
    toast(on ? '自动换行已开' : '自动换行已关', 'info');
  };
  const applyFont = (d) => {
    if (!editor || !editor.setFontSize) return;
    const next = editor.setFontSize(editor.getFontSize() + d);
    try { localStorage.setItem('cq:ed:fs', String(next)); } catch { /* 忽略 */ }
    toast('编辑器字号 ' + next + 'px', 'info');
  };
  const toggleFocus = () => {
    const page = view.querySelector('.level-page');
    if (!page) return;
    const on = !page.classList.contains('is-focus');
    page.classList.toggle('is-focus', on);
    if (editor && editor.refresh) setTimeout(() => editor.refresh(), 60);
    if (on) toast('专注模式：只留编辑器，按 Esc 退出', 'info');
  };
  const exitFocus = () => {
    const page = view.querySelector('.level-page');
    if (!page || !page.classList.contains('is-focus')) return false;
    page.classList.remove('is-focus');
    if (editor && editor.refresh) setTimeout(() => editor.refresh(), 60);
    return true;
  };
  /* 恢复上次的显示偏好（静默） */
  try {
    if (localStorage.getItem('cq:ed:wrap') === '1' && editor && editor.setWrap) editor.setWrap(true);
    const fsPx = Number(localStorage.getItem('cq:ed:fs'));
    if (fsPx && editor && editor.setFontSize) editor.setFontSize(fsPx);
  } catch { /* 隐私模式 */ }


  /* ---------- 第三批：提示 / 折叠 / 标点 / 对比 / 检查 / 片段 / 大纲 ---------- */
  const diffPanel = view.querySelector('.ed-diff');
  const diffSum = view.querySelector('[data-diff-sum]');
  const diffList = view.querySelector('[data-diff-list]');
  const outlinePanel = view.querySelector('.ed-outline');
  const outlineList = view.querySelector('[data-outline-list]');
  const minePanel = view.querySelector('.ed-mine');
  const mineList = view.querySelector('[data-mine-list]');
  const mineName = view.querySelector('[data-mine-name]');
  const prePanel = view.querySelector('.ed-precheck');
  const preList = view.querySelector('[data-precheck-list]');
  const PREF = { punct: 'cq:ed:punct', paste: 'cq:ed:paste', tab: 'cq:ed:tab' };
  const MINE_KEY = 'cq:snippets';
  const getPref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 忽略 */ } };
  const readMine = () => { try { return JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch { return []; } };
  const NL = String.fromCharCode(10);

  const renderMine = () => {
    if (!mineList) return;
    const list = readMine();
    mineList.innerHTML = list.length
      ? list.map((it, i) => '<div class="ed-mine-row">'
        + '<span class="ed-mine-name">' + esc(it.name) + '</span>'
        + '<span class="mono ed-mine-prev">' + esc(String(it.code).replace(/\s+/g, ' ').slice(0, 30)) + '</span>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-mine-ins="' + i + '">插入</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-mine-del="' + i + '">删</button></div>').join('')
      : '<p class="ed-hist-empty">还没有自己的片段。写一段常用代码，选中后点「保存当前选中」。</p>';
  };
  const addMine = () => {
    if (!editor || !editor.getSelection) return;
    const sel = editor.getSelection();
    if (!sel.trim()) { toast('先在编辑器里选中一段代码', 'warn'); return; }
    const name = ((mineName && mineName.value) || '').trim()
      || sel.trim().split(NL)[0].slice(0, 16);
    const list = readMine();
    list.unshift({ name, code: sel, t: Date.now() });
    try { localStorage.setItem(MINE_KEY, JSON.stringify(list.slice(0, 12))); } catch { /* 忽略 */ }
    if (mineName) mineName.value = '';
    renderMine();
    toast('已存为片段：' + name, 'ok');
  };
  if (mineList) {
    mineList.addEventListener('click', (e) => {
      const ins = e.target.closest('[data-mine-ins]');
      const del = e.target.closest('[data-mine-del]');
      if (ins && editor) {
        const item = readMine()[Number(ins.dataset.mineIns)];
        if (item) { editor.insert(item.code); toast('已插入片段：' + item.name, 'ok'); }
        if (minePanel) minePanel.hidden = true;
        return;
      }
      if (del) {
        const list = readMine();
        list.splice(Number(del.dataset.mineDel), 1);
        try { localStorage.setItem(MINE_KEY, JSON.stringify(list)); } catch { /* 忽略 */ }
        renderMine();
      }
    });
  }
  if (minePanel) {
    minePanel.querySelector('[data-act="mine-close"]').addEventListener('click', () => { minePanel.hidden = true; });
    minePanel.querySelector('[data-act="mine-add"]').addEventListener('click', addMine);
  }

  const showDiff = async () => {
    if (!editor) return;
    try {
      const data = await api.get('/api/levels/' + encodeURIComponent(slug) + '/best-code');
      if (!data || !data.sourceCode) throw new Error('这一关还没有通过的记录');
      const ops = editor.diffWith(data.sourceCode);
      const adds = ops.filter((o) => o.type === 'add').length;
      const dels = ops.filter((o) => o.type === 'del').length;
      const when = data.createdAt ? new Date(data.createdAt).toLocaleDateString('zh-CN') : '上次';
      if (diffSum) diffSum.textContent = when + ' 通过 · 现在比它多 ' + adds + ' 行、少 ' + dels + ' 行（+ 绿 / − 红）';
      if (diffList) {
        diffList.innerHTML = ops.slice(0, 220).map((o) => '<div class="ed-diff-row is-' + o.type + '">'
          + '<span class="mono">' + (o.type === 'add' ? '+' : o.type === 'del' ? '−' : ' ') + '</span>'
          + '<code>' + esc(o.text || ' ') + '</code></div>').join('');
      }
      if (diffPanel) diffPanel.hidden = false;
    } catch (err) {
      toast(err && err.message ? err.message : '这一关还没有通过的代码', 'warn');
    }
  };
  if (diffPanel) diffPanel.querySelector('[data-act="diff-close"]').addEventListener('click', () => { diffPanel.hidden = true; });

  const showOutline = () => {
    if (!editor || !editor.outline) return;
    const list = editor.outline();
    if (outlineList) {
      outlineList.innerHTML = list.length
        ? list.map((f) => '<button type="button" class="ed-outline-row" data-line="' + f.line + '">'
          + '<span class="mono">' + f.line + '</span><b>' + esc(f.name) + '</b><span class="mono">( )</span></button>').join('')
        : '<p class="ed-hist-empty">还没找到函数定义。写好 int main() 再来看。</p>';
    }
    if (outlinePanel) outlinePanel.hidden = false;
  };
  if (outlineList) {
    outlineList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-line]');
      if (!btn || !editor) return;
      editor.gotoLine(Number(btn.dataset.line));
      if (outlinePanel) outlinePanel.hidden = true;
    });
  }
  if (outlinePanel) outlinePanel.querySelector('[data-act="outline-close"]').addEventListener('click', () => { outlinePanel.hidden = true; });

  const renderPrecheck = (issues) => {
    if (!preList) return;
    preList.innerHTML = issues.length
      ? issues.map((i) => '<div class="ed-report-row is-' + i.level + '"><span class="mono">'
        + (i.level === 'error' ? '错误' : '提醒') + '</span><span>' + esc(i.text) + '</span></div>').join('')
      : '<p class="ed-hist-empty">检查通过：没有全角标点、括号成对、有 main。可以交了。</p>';
    if (prePanel) prePanel.hidden = false;
  };

  let bypassPrecheck = false;
  const submitGuard = view.querySelector('[data-act="submit"]');
  if (submitGuard) {
    // 捕获阶段先检查：有「错误级」问题就拦下，学生确认后才能继续
    submitGuard.addEventListener('click', (e) => {
      if (bypassPrecheck) { bypassPrecheck = false; return; }
      if (!editor) return;
      const issues = editor.lint().filter((i) => i.level === 'error');
      if (!issues.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      renderPrecheck(editor.lint());
      toast('先看这几处，确认没问题可以点「仍然提交」', 'warn');
    }, true);
  }
  if (prePanel) {
    prePanel.querySelector('[data-act="precheck-close"]').addEventListener('click', () => { prePanel.hidden = true; });
    prePanel.querySelector('[data-act="precheck-fix"]').addEventListener('click', () => {
      prePanel.hidden = true;
      if (editor) editor.focus();
    });
    prePanel.querySelector('[data-act="precheck-submit"]').addEventListener('click', () => {
      prePanel.hidden = true;
      bypassPrecheck = true;
      if (submitGuard) submitGuard.click();
    });
  }

  const applyPunct = (on) => {
    if (!editor || !editor.setFullWidthCheck) return;
    editor.setFullWidthCheck(on);
    setPref(PREF.punct, on ? '1' : '0');
    const n = on ? editor.markFullWidth(true) : (editor.markFullWidth(false), 0);
    toast(on ? ('实时标点检查已开' + (n ? '，发现 ' + n + ' 处全角标点' : '')) : '实时标点检查已关', on && n ? 'warn' : 'info');
  };
  const applyPaste = (on) => {
    if (!editor || !editor.setPasteIndent) return;
    editor.setPasteIndent(on);
    setPref(PREF.paste, on ? '1' : '0');
    toast(on ? '粘贴自动缩进已开' : '粘贴自动缩进已关', 'info');
  };
  const applyTabWidth = (n) => {
    if (!editor || !editor.setTabWidth) return;
    const w = editor.setTabWidth(n);
    setPref(PREF.tab, String(w));
    toast('Tab 宽度：' + w + ' 空格', 'info');
  };

  /* 恢复第三批偏好（静默） */
  try {
    if (getPref(PREF.punct, '1') === '1' && editor && editor.setFullWidthCheck) {
      editor.setFullWidthCheck(true);
      editor.markFullWidth(true);
    }
    if (getPref(PREF.paste, '1') === '1' && editor && editor.setPasteIndent) editor.setPasteIndent(true);
    const tw = Number(getPref(PREF.tab, '4'));
    if ([2, 4, 8].includes(tw) && editor && editor.setTabWidth) editor.setTabWidth(tw);
  } catch { /* 忽略 */ }

  const runTool = (name) => {
    closeTools();
    if (!editor) return undefined;
    if (name === 'find') return editor.exec('find');
    if (name === 'replace') return editor.exec('replace');
    if (name === 'undo') { editor.undo(); return syncUndo(); }
    if (name === 'redo') { editor.redo(); return syncUndo(); }
    if (name === 'comment') return editor.exec('toggleComment');
    if (name === 'format') {
      editor.format();
      pushHist('整理缩进');
      toast('缩进整理好了（启发式，交之前扫一眼）', 'info');
      return undefined;
    }
    if (name === 'goto') return openJump();
    if (name === 'copy') return copyAll();
    if (name === 'export') return exportCpp();
    if (name === 'history') return openHist();
    if (name === 'save') return saveNow('手动保存');
    if (name === 'keys') { if (keysPanel) keysPanel.hidden = false; return undefined; }
    if (name === 'line-up') return needCursor(() => editor.moveLineUp(), '没有可上移的行');
    if (name === 'line-down') return needCursor(() => editor.moveLineDown(), '没有可下移的行');
    if (name === 'dup-line') return needCursor(() => editor.duplicateLine());
    if (name === 'del-line') return needCursor(() => editor.deleteLine());
    if (name === 'select-word') { if (!editor.selectNextOccurrence()) toast('先把光标放在一个单词上', 'warn'); return undefined; }
    if (name === 'sort-lines') { if (!editor.sortSelection(false)) toast('先选中要排序的几行', 'warn'); else toast('选中行已按 A→Z 排序', 'ok'); return undefined; }
    if (name === 'dedupe-lines') { if (!editor.dedupeSelection()) toast('先选中要去重的几行', 'warn'); else toast('重复行已去掉', 'ok'); return undefined; }
    if (name === 'upper') { if (!editor.upperSelection()) toast('先选中要转换的文本', 'warn'); return undefined; }
    if (name === 'lower') { if (!editor.lowerSelection()) toast('先选中要转换的文本', 'warn'); return undefined; }
    if (name === 'lint') return openLint();
    if (name === 'snippets') { if (snipPanel) snipPanel.hidden = false; return undefined; }
    if (name === 'best') return restoreBest();
    if (name === 'wrap') return applyWrap(!editor.getWrap());
    if (name === 'font-up') return applyFont(1);
    if (name === 'font-down') return applyFont(-1);
    if (name === 'focus') return toggleFocus();
    if (name === 'hint') { if (editor.showHint) editor.showHint(); else toast('提示插件没加载出来', 'warn'); return undefined; }
    if (name === 'fold') { if (editor.foldAll) editor.foldAll(); return undefined; }
    if (name === 'unfold') { if (editor.unfoldAll) editor.unfoldAll(); return undefined; }
    if (name === 'punct') { applyPunct(getPref(PREF.punct, '1') !== '1'); return undefined; }
    if (name === 'paste-indent') { applyPaste(getPref(PREF.paste, '1') !== '1'); return undefined; }
    if (name === 'tab2') return applyTabWidth(2);
    if (name === 'tab4') return applyTabWidth(4);
    if (name === 'tab8') return applyTabWidth(8);
    if (name === 'diff-best') return showDiff();
    if (name === 'precheck') { renderPrecheck(editor.lint()); return undefined; }
    if (name === 'outline') return showOutline();
    if (name === 'mine') { renderMine(); if (minePanel) minePanel.hidden = false; return undefined; }
    if (name === 'multi-cursor') {
      const n = editor.multiCursorLineEnds ? editor.multiCursorLineEnds() : 0;
      toast(n ? ('已放 ' + n + ' 个光标，可以直接批量输入') : '先选中两行以上', n ? 'ok' : 'warn');
      return undefined;
    }
    if (name === 'feedback') {
      const fab = document.querySelector('.fb-fab');
      if (fab) fab.click();
      return undefined;
    }
    if (name === 'tutor') {
      const fab = document.querySelector('.tutor-fab');
      if (fab) fab.click(); else toast('AI 小精灵还没加载出来', 'warn');
      return undefined;
    }
    return undefined;
  };

  if (toolsMenu) {
    toolsMenu.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tool]');
      if (!btn) return;
      sfx.click();
      runTool(btn.dataset.tool);
    });
  }

  /* 7. 光标 / 选区状态 */
  const refreshCursor = () => {
    if (!editor || !editor.cursorInfo) return;
    const info = editor.cursorInfo();
    if (cursorEl) cursorEl.textContent = 'L' + info.line + ':C' + info.col;
    if (selEl) selEl.textContent = info.selLen ? '选中 ' + info.selLen + ' 字符' : '';
    syncUndo();
  };

  /* 8. 自动快照：每 3 分钟（内容没变不写） */
  const histTimer = setInterval(() => { pushHist('自动'); }, 180000);

  /* 9. 提交前留档 */
  const submitAnchor = view.querySelector('[data-act="submit"]');
  if (submitAnchor) submitAnchor.addEventListener('click', () => pushHist('提交'));

  toolRef.save = () => saveNow('快捷键保存');
  toolRef.jump = openJump;
  toolRef.cursor = refreshCursor;
  toolRef.font = applyFont;
  toolRef.escape = exitFocus;
  refreshCursor();


  if (draft && draft.code && draft.code !== starter) {
    // 学生过几天回来看到旧代码，第一反应经常是「这是题目模板吧」——
    // toast 一闪就没了撑不住这个提醒，改成编辑器上方的横幅，写清楚是谁写的、什么时候写的，
    // 给两个都体面的出口：接着写，或者从头再来。
    const when = draft.savedAt ? new Date(draft.savedAt) : null;
    const whenText = when
      ? `${when.getMonth() + 1} 月 ${when.getDate()} 日 ${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`
      : '上次';
    const banner = document.createElement('div');
    banner.className = 'draft-banner';
    banner.innerHTML = `
      <span class="draft-banner-text">${esc(whenText)}你写到这里 —— 这是你自己的草稿，不是题目模板</span>
      <span class="draft-banner-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-act="draft-keep">接着写</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="draft-reset">换成新模板</button>
      </span>`;
    const hostEl = view.querySelector('.editor-host');
    if (hostEl && hostEl.parentNode) hostEl.parentNode.insertBefore(banner, hostEl);
    banner.querySelector('[data-act="draft-keep"]').addEventListener('click', () => {
      sfx.click();
      banner.remove();
    });
    banner.querySelector('[data-act="draft-reset"]').addEventListener('click', () => {
      sfx.click();
      if (editor) editor.setValue(starter);
      saver.push(starter);
      onEditorChange(starter);
      clearDraft(slug);
      banner.remove();
      toast('已换成新模板，旧草稿清掉了', 'info');
    });
  }

  // 符号快捷条：手机上写 C++ 要切好几层键盘才能打出 ; { } <<，
  // 不少人干脆放弃在手机上练。点一下把符号插到光标处，宽屏用不到所以隐藏。
  const symBar = view.querySelector('[data-symbol-bar]');
  if (symBar) {
    symBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sym]');
      if (!btn || !editor) return;
      sfx.tick();
      editor.insert(btn.dataset.sym);
    });
  }

  onEditorChange(initial);
  // 刻意不自动聚焦：进关卡先看题。自动 focus 会把页面滚到编辑器，
  // 学生还没读题就被带到代码框里（而且手机上会弹出键盘挡住题面）。

  // Ctrl/Cmd + Enter 快捷提交：写代码的人手指不想离开键盘。
  // handler 必须存引用并在 cleanup 里摘掉 —— 这个 view 是常驻节点，
  // 切页只清 innerHTML 不会清它身上的监听器。不摘的话，学生每进一关就
  // 多一个旧闭包：在地图页按一次 Ctrl+Enter，会把以前访问过的每关都提交一遍。
  const onKeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (submitBtn && !submitBtn.disabled) submitBtn.click();
    }
  };
  view.addEventListener('keydown', onKeydown);

  /* --- 初始代码 / 清空 --- */
  view.querySelector('[data-act="reset"]').addEventListener('click', () => {
    sfx.click();
    if (!editor) return;
    editor.setValue(starter);
    saver.push(starter);
    onEditorChange(starter);
    if (editor.clearMarks) editor.clearMarks();
    toast(isTeacher && refCode
      ? '已填入参考答案，可以直接提交看效果'
      : '已恢复初始代码（旧代码还在草稿里，除非你再改）', 'info');
  });

  view.querySelector('[data-act="clear"]').addEventListener('click', () => {
    sfx.click();
    if (!editor) return;
    editor.setValue('');
    saver.push('');
    onEditorChange('');
    editor.focus();
  });

  /* --- 提示逐级解锁 --- */
  /* --- 小抄本：只存在本机的便签，700ms 防抖自动保存 --- */
  const notepadBtn = view.querySelector('[data-act="notepad"]');
  const notepadBox = view.querySelector('[data-notepad]');
  const notepadText = view.querySelector('[data-notepad-text]');
  if (notepadBtn && notepadBox && notepadText) {
    const noteKey = 'cq:note:' + slug;
    let noteTimer = null;
    notepadText.value = localStorage.getItem(noteKey) || '';
    notepadBtn.addEventListener('click', () => {
      notepadBox.hidden = !notepadBox.hidden;
      sfx.click();
      if (!notepadBox.hidden) notepadText.focus();
    });
    notepadText.addEventListener('input', () => {
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        try { localStorage.setItem(noteKey, notepadText.value); } catch { /* 隐私模式记不了就算了 */ }
      }, 700);
    });
  }

  /* 创意 17：「看这一级的思路」展开全文（事件委托，解锁追加的也生效） */
  const hintListEl = view.querySelector('[data-hint-list]');
  if (hintListEl) {
    hintListEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.hint-reveal');
      if (!btn) return;
      const step = btn.closest('.hint-step');
      const full = step && step.querySelector('.hint-full');
      if (full) full.hidden = false;
      btn.remove();
      sfx.click();
    });
  }

  const hintBtn = view.querySelector('[data-act="hint"]');
  if (hintBtn) {
    hintBtn.addEventListener('click', async () => {
      const opened = view.querySelectorAll('[data-hint-list] .note').length;
      const nextLevel = opened + 1;
      hintBtn.disabled = true;
      hintBtn.textContent = '正在翻…';
      try {
        const res = await api.post(`/api/levels/${encodeURIComponent(slug)}/hints/${nextLevel}`, undefined, {
          slowNotice: false,
        });
        const list = view.querySelector('[data-hint-list]');
        const li = document.createElement('div');
        li.innerHTML = renderHintStep({ level: nextLevel, contentMd: res.contentMd || '' });
        list.appendChild(li);
        try { localStorage.setItem('fb_hint_' + slug, '1'); } catch { /* 隐私模式记不了就算了 */ }
        sfx.unlock();

        const max = Number(res.hintMax || opened + 1);
        if (nextLevel >= max) {
          hintBtn.remove();
        } else {
          hintBtn.disabled = false;
          hintBtn.innerHTML = `再看第 ${nextLevel + 1} 级的方向 ${ICON.key}`;
        }
      } catch (err) {
        hintBtn.disabled = false;
        hintBtn.innerHTML = `先看第 ${nextLevel} 级的方向 ${ICON.key}`;
        toast(err.message || '提示没打开', 'bad');
      }
    });
  }

  /* --- 提交与轮询 --- */
  let controller = null;       // 当前提交的 AbortController
  let pollHandle = null;
  let currentId = null;
  let busy = false;

  const setBusy = (value) => {
    busy = value;
    if (!submitBtn) return;
    submitBtn.disabled = value || locked;
    submitBtn.innerHTML = value ? '评测中…' : `${ICON.play} 提交评测`;
    /* 创意 20：提交瞬间按钮压扁回弹，让「交出去」在 100ms 内被看见 */
    if (value) {
      submitBtn.classList.remove('is-launch');
      void submitBtn.offsetWidth;   // 强制重排，连点时动画也从头播
      submitBtn.classList.add('is-launch');
      setTimeout(() => submitBtn.classList.remove('is-launch'), 420);
    }
  };

  const showResult = (sub, extra, codeAtSubmit) => {
    const out = renderResult(resultRoot, sub, {
      samples,
      /* 创意 66：用本轮（或编辑器里还在的）源码，检查有没有把样例答案写成字面量 */
      code: codeAtSubmit || (editor ? editor.getValue() : ''),
      /* 创意 38：失败卡按「错因 + 这一关的 topic」找对应故事篇目 */
      levelTopic: level.topic || '',
      onRetry: () => doRetry(currentId),
      /* 创意 1：徽章要的数据——本关交了几次、看过提示没有（本地记录） */
      attemptInfo: {
        attempts: Number(localStorage.getItem('fb_attempt_' + slug) || 1),
        hintsUsed: Boolean(localStorage.getItem('fb_hint_' + slug)),
      },
      /* 通关结算的「下一关」：下一关在通关瞬间由服务端自动解锁，这里直接给链接 */
      /* 创意 35 / 42：上一轮的成绩与错因（只在本标签页里记） */
      prev: (() => {
        try {
          const raw = sessionStorage.getItem('cq:prev:' + slug);
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })(),
      nextSlug: next ? next.slug : null,
      nextTitle: next ? next.title : '',
      /* 创意 3：连续 3 次编译不过，小人戴护士帽（只在本会话里数） */
      ceStreak: (() => {
        const n = sub.verdict === 'CE'
          ? Number(sessionStorage.getItem('cq:ce:streak') || 0) + 1
          : 0;
        try { sessionStorage.setItem('cq:ce:streak', String(n)); } catch { /* 无痕模式 */ }
        return n;
      })(),
    });

    // 记下这一轮，供下一次提交对比（创意 35 / 42）
    try {
      const fail = (sub.results || []).find((r) => r.verdict !== 'AC' && r.visibility !== 'hidden');
      sessionStorage.setItem('cq:prev:' + slug, JSON.stringify({
        passed: Number(sub.passedTests) || 0,
        total: Number(sub.totalTests) || 0,
        verdict: sub.verdict || null,
        failSeq: fail ? Number(fail.seq) : 0,
      }));
    } catch { /* 隐私模式 */ }

    // 「先看第 1 级提示」：展开提示区并解锁一级
    const pitLink = resultRoot.querySelector('[data-open-hint]');
    if (pitLink) {
      pitLink.addEventListener('click', () => {
        const box = view.querySelector('[data-hints]');
        if (box) {
          box.open = true;
          box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const btn = view.querySelector('[data-act="hint"]');
        if (btn && !btn.disabled) btn.click();
      });
    }

    // 编译错误里的「第 N 行」：点一下直接跳过去并闪一下
    const jump = resultRoot.querySelector('[data-goto-line]');
    if (jump && editor && editor.flashLine) {
      jump.addEventListener('click', () => {
        editor.flashLine(Number(jump.dataset.gotoLine));
      });
    }
    if (extra) {
      // 「上次提交」的说明放在结果上方，不打断主信息
      const bar = document.createElement('div');
      bar.className = 'judging-tip';
      bar.style.margin = '0 0 6px';
      bar.textContent = extra;
      resultRoot.prepend(bar);
    }
    if (out.errorLine && editor && editor.markErrorLine) editor.markErrorLine(out.errorLine);

    // 全过：缓存里的状态要立刻更新，回地图就能看到这一关亮了
    if (sub.verdict === 'AC' || (sub.totalTests > 0 && sub.passedTests === sub.totalTests)) {
      // 连击音效：之前 AC 从来没响过（sfx.pass 一次都没被调过），通关一直是静默的。
      // 连击数只存本会话，刷新归零，不进数据库 —— 这只是当场的情绪反馈，不是战绩。
      let combo = 1;
      try {
        combo = Number(sessionStorage.getItem('cq:combo') || 0) + 1;
        sessionStorage.setItem('cq:combo', String(combo));
      } catch { /* 无痕模式存不了就算了，音效照放 */ }
      sfx.pass(combo - 1);
      // 通关后结算里程碑：满 4 关会多 30 分，这里顺手弹通知
      checkMilestones();
      if (combo >= 2) {
        const note = document.createElement('div');
        note.className = 'combo-note';
        note.textContent = `连过 ${combo} 关 —— 状态不错`;
        resultRoot.appendChild(note);
      }

      const cached = cache.levels && cache.levels.find((l) => l.slug === slug);
      if (cached) {
        cached.progressStatus = 'passed';
        cached.bestVerdict = 'AC';
        cached.passed = true;
        // 下一关点亮（后端会在下次 /levels 时确认，这里只是让 UI 立刻跟上）
        const i = cache.levels.indexOf(cached);
        if (cache.levels[i + 1]) cache.levels[i + 1].unlocked = true;
      }
      if (next) {
        try { sessionStorage.setItem('cq:justUnlocked', next.slug); } catch { /* 忽略 */ }
        const bar = document.createElement('div');
        bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0';
        bar.innerHTML = `<a class="btn btn-primary btn-sm" href="#/level/${esc(next.slug)}">
            下一关：${esc(next.title)}</a>
          <a class="btn btn-ghost btn-sm" href="#/map">回地图看看</a>`;
        resultRoot.appendChild(bar);
      }
    }
  };

  const watch = (submissionId, { isRetry = false, code = '' } = {}) => {
    currentId = submissionId;
    writeLast(slug, submissionId);
    if (pollHandle) pollHandle.stop();
    renderJudging(resultRoot, { done: 0, total: detail.testCount || 0, status: isRetry ? 'queued' : 'queued' });

    pollHandle = pollSubmission(submissionId, {
      signal: controller.signal,
      onTick: (partial) => {
        setBusy(true);
        renderJudging(resultRoot, {
          done: partial.results.length,
          total: partial.totalTests || detail.testCount || 0,
          status: 'running',
        });
      },
      onSettled: (sub) => {
        setBusy(false);
        showResult(sub, undefined, code);
      },
      onError: (err) => {
        setBusy(false);
        resultRoot.innerHTML = `
          <div class="result"><div class="judging">
            <div class="note note-bad"><div>${esc(err.message || '查不到评测结果')}</div>
              <span class="note-actions">
                <button type="button" class="btn btn-amber btn-sm" data-act="again">再查一次</button>
              </span>
            </div>
          </div></div>`;
        const again = resultRoot.querySelector('[data-act="again"]');
        if (again) again.addEventListener('click', () => watch(submissionId));
      },
    });
  };

  async function doRetry(id) {
    if (!id) return;
    controller = new AbortController();
    try {
      await retrySubmission(id);
      sfx.submit();
      watch(id, { isRetry: true });
    } catch (err) {
      toast(err.message || '重新评测没成功', 'bad');
      sfx.error();
      setBusy(false);
    }
  }

  submitBtn.addEventListener('click', async () => {
    if (busy || locked || !editor) return;

    const code = editor.getValue();
    const problem = validateCode(code, MAX_CODE_CHARS);
    if (problem) {
      toast(problem, 'warn');
      sfx.error();
      editor.focus();
      return;
    }

    saver.flush();
    setBusy(true);
    sfx.submit();
    if (editor.clearMarks) editor.clearMarks();
    renderJudging(resultRoot, { done: 0, total: detail.testCount || 0, status: 'queued' });

    controller = new AbortController();
    try {
      const res = await createSubmission({
        levelSlug: slug,
        code,
        clientToken: newClientToken(),
        signal: controller.signal,
      });
      /* 创意 1：本关第几次提交——徽章「一次过」的数据源（本地计数，刷新不丢） */
      try {
        localStorage.setItem('fb_attempt_' + slug,
          String((Number(localStorage.getItem('fb_attempt_' + slug)) || 0) + 1));
      } catch { /* 隐私模式记不了就算了 */ }
      watch(res.submissionId, {}, code);
    } catch (err) {
      setBusy(false);
      if (err.code === 'CANCELLED') return;
      sfx.error();
      resultRoot.innerHTML = `
        <div class="result"><div class="judging">
          <div class="note note-bad"><div>
            <b>没交上去</b><br>${esc(err.message || '网络问题')}<br>
            代码还在编辑器里，也存了草稿，直接再点一次提交就行。
          </div></div>
        </div></div>`;
    }
  });

  /* --- 恢复上一次提交的结果（刷新页面不丢） --- */
  const last = readLast(slug);
  if (last && last.id) {
    api.get(`/api/submissions/${last.id}`, { slowNotice: false, timeoutMs: 20000 })
      .then((raw) => {
        const sub = normalizeSubmission(raw);
        if (!sub || busy) return null;

        /* 还没判完（排队/评测中）：直接把轮询接上。
           以前这里直接 return，刷新一次页面就再也看不到结果了 ——
           学生只能再交一次，白白多一条提交。 */
        if (sub.status === 'queued' || sub.status === 'running') {
          watch(sub.id);
          return null;
        }
        if (sub.status !== 'judged' && sub.status !== 'failed') return null;
        return sub;
      })
      .then((sub) => {
        if (!sub) return;
        showResult(sub, `这是上次提交（#${sub.id}）的结果，改完代码直接再交一次即可`);
      })
      .catch(() => { /* 回放失败不打扰学生 */ });
  }

  /* --- 清理：切页时停轮询、取消在途请求、落盘草稿 --- */
  return () => {
    window.removeEventListener('cq:draft-saved', onDraftSaved);
    if (yawnTimer) clearTimeout(yawnTimer);
    if (yawnEl) yawnEl.remove();
    view.removeEventListener('keydown', onKeydown);
    clearInterval(histTimer);
    if (pollHandle) pollHandle.stop();
    if (controller) controller.abort();
    saver.flush();
    if (editor && editor.destroy) editor.destroy();
    view.classList.remove('is-wide');
  };
}


/* ============================================================================
 * 金线回廊：已过关的学生回到这一关，能看到「你第一次通过时写的代码」。
 * 用 MutationObserver 挂在 document 上，而不是在每个渲染分支里手动调用——
 * 关卡页有三条渲染路径（整页/分题/重绘），漏一条就少一块。
 * ========================================================================= */
if (typeof window !== 'undefined') {
  const inflight = new Set();
  const loadArchive = async (el) => {
    const slug = el.dataset.archiveSlug;
    if (!slug || inflight.has(slug)) return;
    inflight.add(slug);
    el.dataset.loaded = '1';
    try {
      const r = await fetch(`/api/levels/${encodeURIComponent(slug)}/history`, { credentials: 'same-origin' });
      if (!r.ok) { el.remove(); return; }
      const d = await r.json();
      if (!d || !d.ac) { el.remove(); return; }
      const dt = d.firstAcAt ? new Date(d.firstAcAt) : null;
      const when = dt ? `${dt.getMonth() + 1} 月 ${dt.getDate()} 日` : '';
      el.innerHTML = `
        <details class="kb-archive">
          <summary>
            <b>金线回廊</b>
            <span>${d.attempts} 次提交 · ${when}通过${d.attempts > 1 ? ` · 第 ${d.attempts} 次才过` : ' · 一次就过'}</span>
          </summary>
          <div class="kb-archive-body">
            <p>这是你第一次通过时写的代码。回头看一遍，比再刷十道新题有用。</p>
            <pre class="kb-archive-code"><code>${esc(d.firstAcCode || '')}</code></pre>
          </div>
        </details>`;
    } catch (e) {
      el.remove();
    }
  };
  const scanArchive = () => {
    document.querySelectorAll('[data-archive][data-archive-slug]:not([data-loaded])').forEach(loadArchive);
  };
  new MutationObserver(scanArchive).observe(document.documentElement, { childList: true, subtree: true });
  scanArchive();
}

/* 关卡分栏页的视口高度同步：resize / 字号缩放 / 页面内容变化时重算（rAF 节流） */
let lvRaf = 0;
