/**
 * levels.js —— 关卡地图 + 关卡详情
 *
 * 地图用 SVG 画一条蛇形「电路走线」，15 个节点串在上面：
 *   已过关 → 青色发光；可闯 → 琥珀呼吸；未解锁 → 暗淡
 * 走线不用曲线而用直角 + 折弯，是为了像素风；两段路径（已走/未走）
 * 用同一条折线拆开，保证接缝完全对齐。
 */

import { api, normalizeSubmission } from './api.js?v=20261224g';
import { esc, ICON, toast, zeroCanSpeak } from './ui.js?v=20261224g';
import { checkMilestones } from './milestone.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';
import { render as mdRender } from './md.js?v=20261224g';
import { createEditor, createDraftSaver, loadDraft, clearDraft } from './editor.js?v=20270102c';
import { buildMapSVG } from './map-render.js?v=20261224g';
import { MAP_SECTIONS, sectionProgress } from './map-sections.js?v=20261224g';
import { mountMapStage } from './map-stage.js?v=20261224g';
import { openKbDrawer } from './kb-drawer.js?v=20261224g';
import {
  createSubmission, pollSubmission, retrySubmission,
  renderResult, renderJudging, validateCode, newClientToken, topicStory,
} from './submit.js?v=20270102c';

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
  if (first.length <= 36) return first;
  let cut = first.slice(0, 36);
  const openQ = cut.lastIndexOf('「');
  const closeQ = cut.lastIndexOf('」');
  if (openQ > closeQ && openQ > 12) cut = cut.slice(0, openQ);
  return cut.replace(/[，、：]$/, '') + '……';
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


const cache = new Map();

function activeSubject(override = null) {
  if (override === 'cpp' || override === 'python' || override === 'scratch') return override;
  try {
    const v = window.CQSubject && window.CQSubject.get ? window.CQSubject.get() : 'cpp';
    return v === 'python' ? 'python' : (v === 'scratch' ? 'scratch' : 'cpp');
  } catch {
    return 'cpp';
  }
}

export function displayLevelNo(lv, fallbackIdx = 0) {
  if (lv && lv.subject === 'python' && Number(lv.orderIndex) > 30000) {
    return Number(lv.orderIndex) - 30000;
  }
  return fallbackIdx >= 0 ? fallbackIdx + 1 : Math.max(1, Number((lv && lv.orderIndex) || 1));
}

/**
 * 按赛道（subject）分桶缓存关卡列表，5 分钟内不重复请求。
 */
export async function loadLevels(force = false, subject = null) {
  const subj = activeSubject(subject);
  const bucket = cache.get(subj);
  const fresh = bucket && Date.now() - bucket.at < 5 * 60 * 1000;
  if (fresh && !force) return bucket.levels;
  const data = await api.get(`/api/levels?subject=${encodeURIComponent(subj)}`);
  const list = Array.isArray(data.levels) ? data.levels : [];
  cache.set(subj, { levels: list, at: Date.now() });
  return list;
}

export function peekLevels(subject = null) {
  const subj = activeSubject(subject);
  const bucket = cache.get(subj);
  return bucket ? bucket.levels : null;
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
  return buildMapSVG(levels, { cols: window.innerWidth <= 720 ? 3 : 4, fontScale: Math.min(1.15, Math.max(0.92, fs)), ...mapPaint() });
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

let _mapRenderSeq = 0;

function sectionLevels(sec, levels) {
  if (Array.isArray(sec.indices) && sec.indices.length) {
    return sec.indices.map((idx) => ({ lv: levels[idx], index: idx })).filter((x) => x.lv);
  }
  const out = [];
  for (let k = sec.from - 1; k < Math.min(sec.to, levels.length); k += 1) {
    out.push({ lv: levels[k], index: k });
  }
  return out;
}

function cssEsc(v) {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(String(v));
  return String(v).replace(/["\\]/g, '\\$&');
}

export async function renderMap(view, { forceReload = false } = {}) {
  const seq = ++_mapRenderSeq;
  view.classList.remove('is-wide');
  view.innerHTML = `<div class="empty"><strong>正在载入关卡</strong>马上就好</div>`;

  let justSlug = null;
  try { justSlug = sessionStorage.getItem('cq:justUnlocked'); } catch { /* 忽略 */ }

  let levels;
  try {
    levels = (await loadLevels(Boolean(forceReload || justSlug))).map(decorate);
  } catch (err) {
    if (seq !== _mapRenderSeq) return null;
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:24px">
        <h2 class="page-title">关卡没载入出来</h2>
        <p class="page-sub">${esc(err.message || '网络好像断了')}</p>
        <p style="margin-top:16px"><button type="button" class="btn btn-primary" data-act="reload">重新加载</button></p>
      </div>`;
    view.querySelector('[data-act="reload"]').addEventListener('click', () => {
      sfx.click();
      renderMap(view, { forceReload: true });
    });
    return null;
  }
  if (seq !== _mapRenderSeq) return null;

  if (!levels.length) {
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:28px;text-align:center">
        <h2 class="page-title">暂时还没有开放关卡</h2>
        <p class="page-sub">老师配置好题库后刷新一下就能看到全部关卡啦。</p>
      </div>`;
    return () => {};
  }

  const total = levels.length;
  const passed = levels.filter((l) => l.passed).length;
  let firstOpen = levels.findIndex((l) => l.unlocked && !l.passed);
  if (firstOpen < 0) firstOpen = levels.findIndex((l) => !l.passed && !l.locked);
  const nextLevel = firstOpen >= 0 ? levels[firstOpen] : null;
  const pct = total ? Math.round((passed / total) * 100) : 0;

  const sections = sectionProgress(levels);
  const groups = sections.map((sec) => ({
    secFrom: sec.from,
    name: sec.name,
    short: sec.short,
    items: sectionLevels(sec, levels),
  }));

  const curSubj = activeSubject();
  const mapTitle = curSubj === 'python' ? 'Python 闯关地图' : '闯关地图';
  const mapSub = curSubj === 'python'
    ? '按 Python 1–2 级入门路径排列：从 print/input 到列表、字符串与函数，过一关点亮下一关。'
    : '按 GESP 一级到八级考纲排列：从语法基础一路到高级 DP，过一关点亮下一关。';

  view.innerHTML = `
    <div class="map-top rise">
      <div>
        <h1 class="page-title">${esc(mapTitle)}</h1>
        <p class="page-sub">${esc(mapSub)}</p>
      </div>
      <div class="map-stats">
        <div class="stat is-cyan"><b>${passed}</b><span>/ ${total} 关</span></div>
        <div style="min-width:150px">
          <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}"
               aria-valuenow="${passed}" aria-valuetext="已通过 ${passed} / ${total} 关（${pct}%）" aria-label="通关进度"><i style="width:${pct}%"></i></div>
        </div>
        ${nextLevel
          ? `<a class="btn btn-primary btn-sm" href="#/level/${esc(nextLevel.slug)}" title="第 ${firstOpen + 1} 关 · ${esc(nextLevel.title)}">继续第 ${firstOpen + 1} 关 ${ICON.play}</a>`
          : '<span class="chip chip-cyan">全部通关</span>'}
      </div>
    </div>

    <details class="map-glossary panel">
      <summary>等级、关卡、题目怎么对应？</summary>
      <div class="mg-body">
        <p><b>级</b> = GESP 一级到八级（地图上 01–08 的色带，按考纲顺序）；<b>关</b> = 地图上的一块砖，对应一个知识点；<b>题</b> = 点进关卡后的页签，第 1 题是主关，后面是同一知识点的进阶题。</p>
        <p>每关有 5 道题、每题 10 组评测点。关内前 3 题决定能不能去下一关，第 4–5 题是加练、不当门槛；通过上一站才会点亮下一站。</p>
      </div>
    </details>

    <nav class="map-toc" aria-label="GESP 一至八级目录">
      <span class="map-toc-label">等级</span>
      <div class="map-toc-track">
        ${sections.map((sec, gi) => {
          const entries = sectionLevels(sec, levels);
          const p = entries.filter((x) => x.lv.passed).length;
          const done = entries.length > 0 && p >= entries.length;
          const short = ['', '一级', '二级', '三级', '四级', '五级', '六级', '七级', '八级'][Number(sec.grade)]
            || sec.short || String(sec.name).replace(/^.*?·\s*/, '');
          return `<button type="button" class="map-toc-item${done ? ' is-done' : ''}" data-toc="${sec.from}"
                  title="${esc(sec.name)}：${esc(sec.intro || '')}">
            <b>${gi + 1}</b><span>${esc(short)}</span><i>${p}/${entries.length}</i>
          </button>`;
        }).join('')}
      </div>
      <label class="map-find">
        <span class="sr-only">搜关卡</span>
        <input id="mapFind" list="mapFindList" type="search" aria-label="搜索关卡名、知识点或关号" placeholder="搜关卡名或关号" autocomplete="off">
      </label>
      <datalist id="mapFindList">
        ${levels.map((lv, idx) => `<option value="${esc(lv.title)}">${String(idx + 1).padStart(2, '0')} · ${esc(lv.topic || '')}</option>`).join('')}
      </datalist>
    </nav>

    <section class="panel panel-notch map-shell rise" aria-label="关卡路径">
      ${svgMap(levels)}
      ${nextLevel ? `<div class="map-you-are">
        <span>当前进度：第 ${firstOpen + 1} 关 · ${esc(nextLevel.title)}</span>
        <a class="btn btn-ghost btn-sm" href="#/level/${esc(nextLevel.slug)}">前往此关</a>
      </div>` : ''}
      <div class="plain-list">
        ${sections.map((sec) => {
          const entries = sectionLevels(sec, levels);
          const p = entries.filter((x) => x.lv.passed).length;
          return `
          <div class="map-section" id="sec-${sec.from}">
            <div class="ms-head">
              <b>${esc(sec.name)}</b>
              <span class="ms-progress">${p}/${entries.length} 已过</span>
            </div>
            <p class="ms-intro">${esc(sec.intro)}</p>
            <div class="ms-levels">
              ${entries.map(({ lv, index }) => `
                <a class="btn ${lv.passed ? 'btn-primary' : lv.locked ? 'btn-ghost' : 'btn-amber'} btn-block"
                   href="#/level/${esc(lv.slug)}" data-slug="${esc(lv.slug)}" data-title="${esc(lv.title || '')}"
                   ${lv.locked ? 'aria-disabled="true" data-locked="1"' : ''}
                   style="justify-content:flex-start">
                  <span class="mono">${String(index + 1).padStart(2, '0')}</span>
                  <span class="ms-lv-title">${esc(lv.title)}</span>
                  <span class="mono ms-lv-state">${lv.passed ? '已过' : lv.locked ? '未解锁' : '可闯'}</span>
                </a>`).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="map-legend">
        <span><i class="lg-passed"></i>已通过</span>
        <span><i class="lg-current"></i>当前挑战</span>
        <span><i class="lg-open"></i>可以挑战</span>
        <span><i class="lg-locked"></i>通过上一关后解锁</span>
        <span class="lg-note">砖心像素图 = 本关核心知识点</span>
      </div>
    </section>

    <div class="map-top map-all-head" style="margin-top:32px">
      <div>
        <h2 class="page-title" style="font-size:16px">全部关卡</h2>
        <p class="page-sub">按 GESP 1–8 级从易到难排列</p>
      </div>
      <div class="map-filter-bar" role="group" aria-label="按通关状态筛选">
        <button type="button" class="btn btn-sm btn-ghost is-active" data-map-filter="all" aria-pressed="true">全部 (${total})</button>
        <button type="button" class="btn btn-sm btn-ghost" data-map-filter="open" aria-pressed="false">可挑战</button>
        <button type="button" class="btn btn-sm btn-ghost" data-map-filter="passed" aria-pressed="false">已通过 (${passed})</button>
        <button type="button" class="btn btn-sm btn-ghost" data-map-filter="locked" aria-pressed="false">未解锁</button>
      </div>
    </div>

    <div class="map-all-groups">
      ${groups.map((g) => `
        <section class="map-all-sec" id="all-sec-${g.secFrom}" style="margin-bottom:24px">
          <h3 class="chip" style="margin-bottom:12px">${esc(g.name)}</h3>
          <div class="level-grid">
            ${g.items.map(({ lv, index }) => levelCard(lv, index)).join('')}
          </div>
        </section>`).join('')}
    </div>
  `;

  const prefersReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollBehavior = () => (prefersReduced() ? 'auto' : 'smooth');

  let findTimer = 0;
  let zeroTimer = 0;

  const tocCleanup = (() => {
    const toc = view.querySelector('.map-toc');
    if (!toc) return () => {};

    const spacer = document.createElement('div');
    spacer.className = 'map-toc-spacer';
    toc.parentNode.insertBefore(spacer, toc);

    const topbarH = () => (document.querySelector('.topbar')?.offsetHeight || 84);
    let anchorTop = 0;
    let geom = null;
    let scrollRaf = 0;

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

    const syncNow = () => {
      scrollRaf = 0;
      const tbH = topbarH();
      const limit = tbH + 6;
      const pinned = toc.classList.contains('is-pinned');
      const shouldPin = window.scrollY + limit >= anchorTop - 1;

      if (shouldPin && !pinned) {
        if (!geom) measure();
        spacer.style.height = geom.height + 'px';
        toc.style.left = geom.left + 'px';
        toc.style.width = geom.width + 'px';
        toc.style.top = limit + 'px';
        toc.classList.add('is-pinned');
      } else if (!shouldPin && pinned) {
        toc.style.top = '';
        unpin();
      }

      const svgEl = view.querySelector('.map-svg');
      const svgVisible = svgEl && svgEl.getBoundingClientRect().height > 20;
      const signs = svgVisible
        ? Array.from(view.querySelectorAll('.map-sec-sign[data-target]'))
        : Array.from(view.querySelectorAll('.plain-list .map-section[id^="sec-"]'));
      if (signs.length) {
        let activeTarget = signs[0].dataset.target || signs[0].id;
        const cut = tbH + 96;
        for (const s of signs) {
          if (s.getBoundingClientRect().top <= cut) activeTarget = s.dataset.target || s.id;
          else break;
        }
        const activeFrom = String(activeTarget || '').replace(/^sec-/, '');
        toc.querySelectorAll('.map-toc-item').forEach((x) => {
          const isAct = x.dataset.toc === activeFrom;
          const wasAct = x.classList.contains('is-active');
          x.classList.toggle('is-active', isAct);
          if (isAct) {
            x.setAttribute('aria-current', 'true');
            if (!wasAct && typeof x.scrollIntoView === 'function') {
              try { x.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'auto' }); } catch {}
            }
          } else {
            x.removeAttribute('aria-current');
          }
        });
      }
    };

    const onScroll = () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(syncNow);
    };

    const onResize = () => {
      if (toc.classList.contains('is-pinned')) unpin();
      measure();
      syncNow();
    };

    const glossary = view.querySelector('.map-glossary');
    const onGlossaryToggle = () => {
      if (toc.classList.contains('is-pinned')) unpin();
      requestAnimationFrame(() => { measure(); syncNow(); });
    };
    if (glossary) glossary.addEventListener('toggle', onGlossaryToggle);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    const onClick = (e) => {
      const btn = e.target.closest('[data-toc]');
      if (!btn) return;
      const from = btn.dataset.toc;
      const sign = view.querySelector(`.map-sec-sign[data-target="sec-${cssEsc(from)}"]`);
      const plainSec = view.querySelector(`.plain-list #sec-${cssEsc(from)}`);
      const allSec = view.querySelector(`#all-sec-${cssEsc(from)}`);
      const target = (sign && sign.getBoundingClientRect().height > 0)
        ? sign
        : (plainSec && plainSec.getBoundingClientRect().height > 0 ? plainSec : allSec);
      if (!target) return;
      const r = target.getBoundingClientRect();
      const top = r.top + window.scrollY - topbarH() - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: scrollBehavior() });
      toc.querySelectorAll('.map-toc-item').forEach((x) => {
        x.classList.toggle('is-active', x === btn);
        if (x === btn) x.setAttribute('aria-current', 'true');
        else x.removeAttribute('aria-current');
      });
    };
    toc.addEventListener('click', onClick);

    const find = toc.querySelector('#mapFind');
    let lastQuery = '';
    let lastHitIdx = -1;
    let lastEnterAt = 0;
    const onFind = (fromChange = false) => {
      if (fromChange && Date.now() - lastEnterAt < 250) return;
      const raw = (find.value || '').trim();
      const q = raw.toLowerCase();
      const qNum = /^\d+$/.test(q) ? String(Number(q)) : '';
      if (!q) {
        lastQuery = '';
        lastHitIdx = -1;
        view.querySelectorAll('.is-found').forEach((n) => n.classList.remove('is-found'));
        return;
      }
      const hits = [];
      levels.forEach((lv, idx) => {
        const no = String(idx + 1);
        const noPad = no.padStart(2, '0');
        const hitMatch =
          String(lv.title || '').toLowerCase().includes(q)
          || String(lv.topic || '').toLowerCase().includes(q)
          || String(lv.slug || '').toLowerCase().includes(q)
          || String(lv.section || '').toLowerCase().includes(q)
          || (qNum && (no === qNum || String(lv.orderIndex || '') === qNum))
          || noPad === q;
        if (hitMatch) hits.push({ lv, idx });
      });
      if (!hits.length) {
        toast(`没找到叫「${raw}」的关卡，换个关键词试试`, 'info');
        return;
      }
      if (q === lastQuery) lastHitIdx = (lastHitIdx + 1) % hits.length;
      else { lastQuery = q; lastHitIdx = 0; }
      const { lv: hit } = hits[lastHitIdx];
      const slugEsc = cssEsc(hit.slug);
      const svgNode = view.querySelector(`.node[data-slug="${slugEsc}"]`);
      const plainNode = view.querySelector(`.plain-list a[data-slug="${slugEsc}"]`);
      const cardNode = view.querySelector(`.level-card[href="#/level/${slugEsc}"]`);
      const node = (svgNode && svgNode.getBoundingClientRect().height > 0)
        ? svgNode
        : (plainNode && plainNode.getBoundingClientRect().height > 0 ? plainNode : cardNode);
      if (!node) return;
      view.querySelectorAll('.is-found').forEach((n) => n.classList.remove('is-found'));
      const r = node.getBoundingClientRect();
      const top = r.top + window.scrollY - topbarH() - 120;
      window.scrollTo({ top: Math.max(0, top), behavior: scrollBehavior() });
      node.classList.add('is-found');
      if (hits.length > 1) toast(`已定位第 ${lastHitIdx + 1}/${hits.length} 个匹配：${hit.title}（再按回车看下一个）`, 'info');
      if (findTimer) clearTimeout(findTimer);
      findTimer = setTimeout(() => { node.classList.remove('is-found'); findTimer = 0; }, 3400);
    };
    const onFindChange = () => onFind(true);
    const onFindKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        lastEnterAt = Date.now();
        onFind(false);
      } else if (e.key === 'Escape') {
        find.value = '';
        onFind(false);
        find.blur();
      }
    };
    if (find) {
      find.addEventListener('change', onFindChange);
      find.addEventListener('keydown', onFindKey);
    }
    measure();
    syncNow();
    return () => {
      toc.removeEventListener('click', onClick);
      if (find) {
        find.removeEventListener('change', onFindChange);
        find.removeEventListener('keydown', onFindKey);
      }
      if (glossary) glossary.removeEventListener('toggle', onGlossaryToggle);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    };
  })();

  let stageCleanup = mountMapStage(view);

  const mountStartZero = () => {
    const firstNode = levels.length ? view.querySelector(`.node[data-slug="${cssEsc(levels[0].slug)}"]`) : null;
    if (!firstNode || firstNode.querySelector('.start-zero')) return;
    const fx = Number(firstNode.dataset.x || 34);
    const fy = Number(firstNode.dataset.y || 94);
    const fs = Number(firstNode.dataset.s || 108);
    firstNode.classList.add('has-start-zero');
    const bubble = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    bubble.setAttribute('class', 'start-zero-bubble');
    bubble.setAttribute('x', String(fx + fs / 2));
    bubble.setAttribute('y', String(Math.max(18, fy - 10)));
    bubble.setAttribute('text-anchor', 'middle');
    bubble.setAttribute('aria-hidden', 'true');
    const lines = ['今天也从这里开始呀。', '第 1 关就在我身后，别怕。', '又见面了，加油。'];
    let n = 0;
    const zero = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    zero.setAttribute('class', 'start-zero');
    zero.setAttribute('transform', `translate(${fx + fs - 14} ${fy + fs - 14})`);
    zero.innerHTML = '<circle cx="0" cy="0" r="7"></circle><circle cx="-2.6" cy="-1" r="1.4" fill="#0b1220"></circle><circle cx="2.6" cy="-1" r="1.4" fill="#0b1220"></circle>';
    zero.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!zeroCanSpeak('map-start')) return;
      n += 1;
      bubble.textContent = lines[(n - 1) % lines.length];
      bubble.classList.add('is-on');
      sfx.tick();
      if (zeroTimer) clearTimeout(zeroTimer);
      zeroTimer = setTimeout(() => { bubble.classList.remove('is-on'); zeroTimer = 0; }, 3000);
    });
    firstNode.appendChild(zero);
    firstNode.appendChild(bubble);
  };
  mountStartZero();

  const fontNow = () => effectiveFontScale();
  const colsNow = () => (window.innerWidth <= 720 ? 3 : 4);
  let paintSig = `${mapPaint().theme}|${mapPaint().accent}|${fontNow()}|${colsNow()}`;
  let redrawRaf = 0;
  const redrawMap = () => {
    if (redrawRaf) return;
    redrawRaf = requestAnimationFrame(() => {
      redrawRaf = 0;
      const paint = mapPaint();
      const cols = colsNow();
      const sig = `${paint.theme}|${paint.accent}|${fontNow()}|${cols}`;
      if (sig === paintSig) return;
      const old = view.querySelector('.map-shell > .map-svg');
      if (!old) return;
      paintSig = sig;
      const box = document.createElement('div');
      box.innerHTML = buildMapSVG(levels, { cols, fontScale: Math.min(1.15, Math.max(0.92, fontNow())), ...paint });
      const fresh = box.firstElementChild;
      if (!fresh) return;
      if (typeof stageCleanup === 'function') stageCleanup();
      old.replaceWith(fresh);
      stageCleanup = mountMapStage(view, { instant: true });
      mountStartZero();
    });
  };
  window.addEventListener('themechange', redrawMap);
  window.addEventListener('skinchanged', redrawMap);
  window.addEventListener('fontscalechange', redrawMap);
  window.addEventListener('resize', redrawMap, { passive: true });

  const openLevel = (slug, locked, title) => {
    if (locked) {
      sfx.error();
      toast(`「${title || '这一关'}」还没解锁，先通过上一关`, 'warn');
      return;
    }
    sfx.tick();
    location.hash = `#/level/${slug}`;
  };

  if (justSlug) {
    const just = view.querySelector(`.node[data-slug="${cssEsc(justSlug)}"]`);
    if (just) {
      just.classList.add('node-just-unlocked');
      sfx.unlock();
      try { just.scrollIntoView({ behavior: scrollBehavior(), block: 'center' }); } catch {}
      setTimeout(() => just.classList.remove('node-just-unlocked'), 2600);
    }
    try { sessionStorage.removeItem('cq:justUnlocked'); } catch { /* 忽略 */ }
  }

  // 统一浮层提示卡：永远在最顶层，不与第二行卡片重叠，也不受 SVG fontScale 截断
  const mapShell = view.querySelector('.map-shell');
  let tipEl = mapShell ? mapShell.querySelector('.map-float-tip') : null;
  if (mapShell && !tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'map-float-tip';
    tipEl.setAttribute('role', 'tooltip');
    tipEl.hidden = true;
    mapShell.appendChild(tipEl);
  }
  const showTip = (node) => {
    if (!tipEl || !mapShell || !node) return;
    const title = node.dataset.title || '';
    const topic = node.dataset.topic || '';
    const diff = node.dataset.diff || '1';
    const mins = node.dataset.mins || '5';
    const st = node.dataset.state || 'open';
    const idx = Number(node.dataset.i || 0);
    const status = st === 'passed' ? '已通过 · 可以回来重做' : st === 'open' ? '现在就能闯' : (idx > 0 ? `先过第 ${idx} 关` : '暂未解锁');
    tipEl.innerHTML = `<div class="mft-title">${esc(title)}</div><div class="mft-meta">${esc(topic ? topic + ' · ' : '')}难度 ${esc(diff)} · 约 ${esc(mins)} 分</div><div class="mft-status is-${esc(st)}">${esc(status)}</div>`;
    tipEl.hidden = false;
    const sr = mapShell.getBoundingClientRect();
    const nr = node.getBoundingClientRect();
    const tw = tipEl.offsetWidth || 210;
    const th = tipEl.offsetHeight || 72;
    let left = nr.left - sr.left + nr.width / 2 - tw / 2;
    left = Math.max(8, Math.min(sr.width - tw - 8, left));
    let top = nr.top - sr.top - th - 10;
    if (top < 8) top = nr.bottom - sr.top + 8;
    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  };
  const hideTip = () => { if (tipEl) tipEl.hidden = true; };
  const onMapOver = (e) => {
    const node = e.target.closest ? e.target.closest('.node[data-slug]') : null;
    if (node) showTip(node);
    else hideTip();
  };
  const onMapFocusIn = (e) => {
    const node = e.target.closest ? e.target.closest('.node[data-slug]') : null;
    if (node) showTip(node);
  };
  const onMapFocusOut = (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.node[data-slug]')) hideTip();
  };
  if (mapShell) {
    mapShell.addEventListener('pointerover', onMapOver);
    mapShell.addEventListener('pointerleave', hideTip);
    mapShell.addEventListener('focusin', onMapFocusIn);
    mapShell.addEventListener('focusout', onMapFocusOut);
  }
  window.addEventListener('scroll', hideTip, { passive: true });

  const jumpToSection = (sign) => {
    const tid = String(sign.dataset.target || '');
    const fromNum = tid.replace(/^sec-/, '');
    const target = document.getElementById(tid)
      || document.getElementById('all-sec-' + fromNum)
      || document.getElementById('sec-' + tid);
    sfx.tick();
    if (target) {
      target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    }
  };

  const activateNode = (node) => {
    if (!node) return;
    openLevel(node.dataset.slug, node.dataset.locked === '1', node.dataset.title || '');
  };

  const onMapClick = (e) => {
    // 底部「全部关卡」四态筛选
    const fBtn = e.target.closest ? e.target.closest('[data-map-filter]') : null;
    if (fBtn) {
      const mode = fBtn.dataset.mapFilter;
      view.querySelectorAll('[data-map-filter]').forEach((b) => {
        const act = b === fBtn;
        b.classList.toggle('is-active', act);
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
      view.querySelectorAll('.map-all-sec').forEach((secEl) => {
        let shown = 0;
        secEl.querySelectorAll('.level-card').forEach((card) => {
          const ok = mode === 'all'
            || (mode === 'passed' && card.classList.contains('is-passed'))
            || (mode === 'open' && card.classList.contains('is-open'))
            || (mode === 'locked' && card.classList.contains('is-locked'));
          card.hidden = !ok;
          if (ok) shown += 1;
        });
        secEl.hidden = shown === 0;
      });
      return;
    }

    // 锁定卡片 / 列表项统一提示
    const lockedLink = e.target.closest ? e.target.closest('a[data-locked="1"]') : null;
    if (lockedLink) {
      e.preventDefault();
      openLevel('', true, lockedLink.dataset.title || lockedLink.querySelector('h3, .ms-lv-title')?.textContent || '');
      return;
    }

    const sign = e.target.closest ? e.target.closest('.map-sec-sign') : null;
    if (sign) {
      jumpToSection(sign);
      return;
    }

    const node = e.target.closest ? e.target.closest('.node[data-slug]') : null;
    if (!node || e.target.closest('.start-zero')) return;
    hideTip();
    activateNode(node);
  };

  const onMapKey = (e) => {
    if (e.key === 'Escape') { hideTip(); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const sign = e.target.closest ? e.target.closest('.map-sec-sign') : null;
    if (sign) { e.preventDefault(); jumpToSection(sign); return; }
    const node = e.target.closest ? e.target.closest('.node[data-slug]') : null;
    if (!node) return;
    e.preventDefault();
    activateNode(node);
  };
  view.addEventListener('click', onMapClick);
  view.addEventListener('keydown', onMapKey);

  // 路由切换时销毁舞台：不返回的话每次进地图都泄漏一套 scroll 监听 + 整棵 SVG
  return () => {
    window.removeEventListener('themechange', redrawMap);
    window.removeEventListener('skinchanged', redrawMap);
    window.removeEventListener('fontscalechange', redrawMap);
    window.removeEventListener('resize', redrawMap);
    window.removeEventListener('scroll', hideTip);
    view.removeEventListener('click', onMapClick);
    view.removeEventListener('keydown', onMapKey);
    if (mapShell) {
      mapShell.removeEventListener('pointerover', onMapOver);
      mapShell.removeEventListener('pointerleave', hideTip);
      mapShell.removeEventListener('focusin', onMapFocusIn);
      mapShell.removeEventListener('focusout', onMapFocusOut);
    }
    if (redrawRaf) cancelAnimationFrame(redrawRaf);
    if (findTimer) clearTimeout(findTimer);
    if (zeroTimer) clearTimeout(zeroTimer);
    if (typeof tocCleanup === 'function') tocCleanup();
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
  const hiddenTestCases = isTeacher && Array.isArray(detail.hiddenTestCases) ? detail.hiddenTestCases : [];
  const hints = Array.isArray(detail.hints) ? detail.hints : [];
  const resources = Array.isArray(detail.resources) ? detail.resources : [];
  const hintMax = Number(detail.hintMax || hints.length || 0);
  /* 知识库反向入口：题面之前先给「先读这几篇」——卡住的人不用回知识库自己找 */
  const related = Array.isArray(detail.relatedPoints) ? detail.relatedPoints : [];
  /* 创意 22：题面底部那一条「先听这一段」优先挑与本关 topic 最贴的一篇，
     找不到再退回已关联的第一篇；该关没关联任何故事时整行不渲染 */
  /* 洛谷式题面：`## 样例说明` 段拆出来放在样例区下面渲染，先看数据再看解释 */
  const rawStmt = String(level.statementMd || level.statement || '');
  const exMatch = /^##\s*样例说明\s*$/m.exec(rawStmt);
  const stmtMain = exMatch ? rawStmt.slice(0, exMatch.index) : rawStmt;
  const stmtExplain = exMatch ? rawStmt.slice(exMatch.index) : '';
  const sampleCollapsed = samples.length > 5;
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
        <div class="prose${stmtMain.replace(/\s/g, '').length > 600 ? ' prose-long' : ''}">${mdRender(stmtMain)}</div>
        ${stmtMain.replace(/\s/g, '').length > 600
          ? '<button type="button" class="prose-more-btn" data-expand-prose aria-expanded="false">展开完整题面 ↓</button>'
          : ''}

        ${samples.length ? `
          <p class="read-tag">给的例子，不用抄进代码</p>
          <details class="acc" open>
            <summary>样例（${samples.length} 组）</summary>
            <div class="acc-body">
              ${sampleCollapsed ? `<p class="sample-more">共 ${samples.length} 组样例，先展示前 2 组（不扣分，展开可看全部）</p>` : ''}
              <div class="sample-list">
              ${samples.map((s, si) => `
                <div class="sample-row"${sampleCollapsed && si >= 2 ? ' hidden data-sample-extra' : ''}>
                  <div class="mono" style="font-size:11.5px;color:var(--ink-3);margin-bottom:4px">
                    ${esc(s.name || `样例 ${s.seq}`)}
                  </div>
                  <div class="sample-grid">
                    <div class="sample">
                      <h4>INPUT <button type="button" class="sample-copy" data-sample-i="${samples.indexOf(s)}" title="把这段输入复制到剪贴板">复制</button></h4>
                      <pre>${esc(s.stdin ?? '')}</pre>
                    </div>
                    <div class="sample">
                      <h4>OUTPUT</h4>
                      <pre>${esc(s.expectedStdout ?? '')}</pre>
                    </div>
                  </div>
                </div>`).join('')}
              </div>
              ${sampleCollapsed ? `<button type="button" class="btn btn-ghost btn-sm sample-expand" data-expand-samples aria-expanded="false" data-total="${samples.length}">展开其余 ${samples.length - 2} 组样例 ▾</button>` : ''}
            </div>
          </details>` : ''}

        ${stmtExplain ? `
          <div class="sample-explain">
            <p class="read-tag">样例说明</p>
            <div class="prose">${mdRender(stmtExplain)}</div>
          </div>` : ''}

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
            ? ` · <a href="${esc(level.sourceUrl)}" target="_blank" rel="noopener noreferrer">官方解析 ↗</a>`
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
                  ? `，<a href="${esc(level.sourceUrl)}" target="_blank" rel="noopener noreferrer">官方解析页 ↗</a> 可作对照`
                  : ''}。`
              : ''}
          </p>`;
        })() : ''}

        ${isTeacher && level.solutionMd ? `
          <details class="acc teacher-sol" open>
            <summary>答案与解析（老师可见）</summary>
            <div class="acc-body prose">${mdRender(level.solutionMd)}</div>
          </details>` : ''}

        ${isTeacher && hiddenTestCases.length ? `
          <details class="acc teacher-hidden-cases">
            <summary>隐藏测试点（共 ${hiddenTestCases.length} 组 · 仅老师可见）</summary>
            <div class="acc-body thc-list">
              ${hiddenTestCases.map((tc, ti) => `
                <article class="thc-card" data-thc-idx="${ti}">
                  <header class="thc-head">
                    <b>#${esc(String(tc.seq || (ti + 1)))} ${esc(tc.name || ('隐藏 ' + (ti + 1)))}</b>
                    <span class="thc-tag mono">${esc(tc.visibility || 'hidden')}</span>
                    <span class="thc-actions">
                      <button type="button" class="btn btn-ghost btn-sm" data-thc-copy-in="${ti}">复制输入</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-thc-copy-out="${ti}">复制输出</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-thc-fill="${ti}">填入自测</button>
                    </span>
                  </header>
                  <div class="thc-grid">
                    <div class="thc-col">
                      <div class="thc-label">输入 (stdin)</div>
                      <pre class="thc-pre mono">${esc(String(tc.stdin ?? ''))}</pre>
                    </div>
                    <div class="thc-col">
                      <div class="thc-label">期望输出 (expectedStdout)</div>
                      <pre class="thc-pre mono">${esc(String(tc.expectedStdout ?? ''))}</pre>
                    </div>
                  </div>
                </article>`).join('')}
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

  const close = async (force = false) => {
    if (closed) return;
    if (!force && window.uiDialog && !(await window.uiDialog.confirm({ title: '退出投屏', message: '确定退出投屏？下次进来还从这一页接着讲。', confirmText: '退出投屏' }))) return;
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

  // 关内多题：parts = [第一题, 第二题, 第三题, 第四题]
  const parts = Array.isArray(detail.parts) ? detail.parts : [];
  const partNo = Math.max(1, Number(level.partNo) || 1);
  const isPart = partNo > 1;
  const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const isGesp = level.track === 'gesp';

  // 关卡序号：从缓存里找，找不到就用 orderIndex。
  // 关内题的 order_index 是「1000 × (第几题 - 1) + 主关序号」（为了避开唯一约束），显示时要减回来。
  const lvSubj = level.subject === 'python' ? 'python' : 'cpp';
  const all = peekLevels(lvSubj) || [];
  const idx = all.findIndex((l) => l.slug === slug);
  const rawOrd = Number(level.orderIndex || 1);
  const normOrd = lvSubj === 'python' && rawOrd > 30000 ? rawOrd - 30000 : rawOrd;
  const order = isDrill
    ? 0
    : (isPart
      ? Math.max(0, Number(level.orderIndex || 1000) - 1000 * (partNo - 1) - 1)
      : (idx >= 0 ? idx : Math.max(0, normOrd - 1)));

  // 附加题做完，下一站是下一关的「第一题」，不是回到自己关的第一题
  let next = idx >= 0 ? all[idx + 1] : null;
  if (isPart) {
    const parentSlug = parts[0] ? parts[0].slug : null;
    const pi = parentSlug ? all.findIndex((l) => l.slug === parentSlug) : -1;
    next = pi >= 0 ? all[pi + 1] : null;
  }
  const nextPart = parts.find((p) => Number(p.partNo) === partNo + 1 && p.slug !== slug) || null;
  const primaryNext = nextPart
    ? { slug: nextPart.slug, title: nextPart.title, kind: 'part', label: `下一题：${nextPart.title || '继续'}` }
    : (next ? { slug: next.slug, title: next.title, kind: 'level', label: `下一关：${next.title || '继续'}` } : null);

  const hwId = new URLSearchParams((location.hash.split('?')[1]) || '').get('hw');
  const isHwMode = Boolean(hwId);
  document.body.classList.toggle('is-hw-exam', isHwMode);

  const hwQuery = isHwMode ? `?hw=${encodeURIComponent(hwId)}` : '';
  const backHref = isDrill ? '#/knowledge' : (isGesp ? '#/gesp' : '#/map');
  const backLabel = isDrill ? '知识库' : (isGesp ? '考级刷题' : '地图');
  const lvNo = String(order + 1).padStart(2, '0');
  const lvGradeTxt = ['', '一', '二', '三', '四', '五', '六', '七', '八'][Number(level.grade)] || '';
  const levelBadge = isDrill
    ? '知识配套'
    : isGesp
      ? `GESP ${level.grade || ''}级`
      : (lvGradeTxt ? `LV.${lvNo} · GESP ${lvGradeTxt}级` : 'LV.' + lvNo);

  const stSamplePills = samples.slice(0, 4).map((s, si) =>
    `<button type="button" class="st-pill" data-st-pill="${si}" title="${esc(s.name || ('样例 ' + (s.seq || si + 1)))}">样例 ${esc(s.seq || si + 1)}</button>`
  ).join('');
  const stSampleOpts = samples.map((s, si) => `<option value="${si}">样例 ${esc(s.seq || si + 1)}</option>`).join('');
  const stSampleSelect = samples.length
    ? `<select class="selftest-sample" data-selftest-sample aria-label="填入一组样例的输入"><option value="">填入样例…</option>${stSampleOpts}</select>`
    : '';
  const stPlaceholderHtml = '<div class="st-placeholder">点击「运行自测」或按 <kbd>Ctrl+Shift+Enter</kbd>，输出与期望对比会显示在这里。<br>不提交、不计分、不存档。</div>';
  const selftestHtml = locked ? '' : `
        <div class="selftest" data-selftest>
          <div class="selftest-body" data-selftest-body>
            <div class="st-bar">
              <div class="st-sample-pills" role="group" aria-label="选择样例输入">
                ${stSamplePills}
                ${stSampleSelect}
              </div>
              <div class="st-bar-actions">
                <button type="button" class="btn btn-primary btn-sm" data-selftest-run>▶ 运行自测</button>
                <button type="button" class="btn btn-ghost btn-sm" data-selftest-clear>清空输出</button>
              </div>
            </div>
            <div class="st-split">
              <div class="st-col">
                <div class="st-col-head">
                  <label for="stIn-${esc(slug)}">标准输入 (stdin)</label>
                  <span class="st-tip-mini">Ctrl+Shift+Enter</span>
                </div>
                <textarea id="stIn-${esc(slug)}" class="selftest-input mono" data-selftest-input
                          spellcheck="false" autocomplete="off" placeholder="在这里输入要喂给程序的数据，例如：&#10;3 5"></textarea>
              </div>
              <div class="st-col">
                <div class="st-col-head">
                  <span>运行输出 (stdout)</span>
                  <span class="st-tip-mini" data-st-expect-label></span>
                </div>
                <div class="selftest-out" data-selftest-out aria-live="polite">${stPlaceholderHtml}</div>
              </div>
            </div>
          </div>
        </div>`;

  view.innerHTML = `
    <div class="level-head rise">
      <a class="btn btn-ghost btn-sm" href="${backHref}">${ICON.back} ${backLabel}</a>
      <h1>${esc(level.title || slug)}</h1>
      <div class="level-head-meta">
        <span class="chip">${levelBadge}</span>
        ${difficultyDots(level.difficulty)}
        <span class="chip chip-dim mono">${esc(detail.testCount ?? level.testCount ?? 0)} 点</span>
        ${(() => {
          const tests = Number(detail.testCount ?? level.testCount ?? 0);
          const mins = Math.max(5, Math.min(60, Math.round(tests * 3 + (Number(level.difficulty) || 1) * 2)));
          return `<span class="chip chip-dim lv-course-chip" title="按测试点数与难度估算">⏱ 约 ${mins} 分钟</span>`
            + (level.topic ? `<span class="chip chip-dim lv-course-chip">考点 · ${esc(level.topic)}</span>` : '')
            + `<span class="chip chip-dim lv-course-chip">${isDrill ? '知识配套 · 选做' : '主线必做'}</span>`;
        })()}
        ${locked ? '<span class="chip chip-dim">未解锁</span>' : ''}
      </div>
      ${isHwMode ? '<span class="chip hw-exam-chip" title="作业模式已关闭粘贴并统一使用万能头文件模板">📝 作业防粘贴 · 万能头</span><button type="button" class="btn btn-ghost btn-sm" data-act="back-inbox">返回作业箱</button>' : ''}
      <div class="seg" role="group" aria-label="布局切换">
        <button type="button" data-layout="stack" aria-pressed="${layout === 'stack'}">${ICON.stack} 上下</button>
        <button type="button" data-layout="split" aria-pressed="${layout === 'split'}">${ICON.split} 左右</button>
      </div>
      ${document.body.dataset.role === 'teacher' ? '<button type="button" class="btn btn-ghost btn-sm cast-open" data-act="cast" title="把这一关投到大屏幕讲（仅老师可用）">投屏讲</button>' : ''}
    </div>

    ${parts.length > 1 ? `
      <nav class="part-tabs" aria-label="本关共 ${parts.length} 道题，按由易到难排列">
        <span class="part-sort-note" aria-hidden="true">由易到难 →</span>
        ${parts.map((p) => {
          const pn = Number(p.partNo) || 1;
          const tierNames = ['', '入门', '巩固', '进阶', '挑战', '压轴'];
          const tierLabel = tierNames[pn] || `进阶 ${pn}`;
          const starN = Math.max(1, Math.min(5, Number(p.difficulty) || Number(level.difficulty) || 1));
          const tcN = Number(p.testCount) || 0;
          return `
          <a class="part-tab${p.slug === slug ? ' is-on' : ''}${p.unlocked ? '' : ' is-locked'}"
             href="#/level/${esc(p.slug)}${hwQuery}"
             title="${esc(p.title)} · ${tierLabel} · 难度 ${starN} 星${tcN ? ` · ${tcN} 个评测点` : ''}"
             aria-current="${p.slug === slug ? 'page' : 'false'}"
             aria-label="第${CN_NUM[pn - 1] || pn}题 ${tierLabel} ${esc(p.title)}，难度 ${starN} 星${tcN ? `，共 ${tcN} 个评测点` : ''}${p.progressStatus === 'passed' ? '，已通过' : (p.unlocked ? '' : '，未解锁')}">
            <span class="mono">第${CN_NUM[pn - 1] || pn}题 · ${tierLabel}</span>
            <b>${esc(p.title)}</b>
            <em class="part-diff" aria-hidden="true">${'★'.repeat(starN)}${tcN ? ` · ${tcN}点` : ''}</em>
            ${p.progressStatus === 'passed' ? '<i class="part-done">已通过</i>' : (p.unlocked ? '' : '<i class="part-lock">未解锁</i>')}
          </a>`;
        }).join('')}
      </nav>` : ''}

    ${locked ? `
      <div class="note note-warn" style="margin-bottom:16px">
        <div>这一关还没解锁 —— 题面可以先看，样例和提交要等上一关通过。</div>
        <span class="note-actions"><a class="btn btn-sm btn-ghost" href="${backHref}">回${backLabel}挑能打的</a></span>
      </div>` : ''}

    <div class="level-page" data-layout="${layout}">
      ${problemPane(detail)}

      <!-- 左右分栏之间这根：拖动可以改题面/代码的宽度，双击复原 -->
      <div class="pane-splitter" role="separator" aria-orientation="vertical"
           aria-label="拖动调整题面与代码的宽度，双击复原" tabindex="0"
           aria-valuemin="22" aria-valuemax="76" aria-valuenow="44">
        <i></i>
        <span class="pane-splitter-tip" aria-hidden="true">拖动调宽 · 双击复原</span>
      </div>

      <section class="pane-work workbench-shell" data-workbench>
        <div class="panel panel-notch is-pink editor-panel">
          <div class="editor-toolbar">
            <div class="ed-lang-switch mono" role="radiogroup" aria-label="切换答题语言">
              <button type="button" role="radio" class="ed-lang-opt is-active" data-lang="cpp" aria-checked="true">C++17</button>
              <button type="button" role="radio" class="ed-lang-opt" data-lang="python" aria-checked="false">Python 3.12</button>
            </div>
            <span class="mono" data-line-count>0 行</span>
            <span class="mono" data-char-count>0 / ${MAX_CODE_CHARS}</span>
            <span class="mono" data-save-state></span>
            <span class="spacer"></span>
            <button type="button" class="btn btn-ghost btn-sm ed-mini" data-act="undo" title="撤销 (Ctrl+Z)" aria-label="撤销"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/></svg></button>
            <button type="button" class="btn btn-ghost btn-sm ed-mini" data-act="redo" title="重做 (Ctrl+Y)" aria-label="重做"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 14l5-5l-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/></svg></button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="quick-format" title="整理缩进">整理</button>
            <button type="button" class="btn btn-ghost btn-sm ed-sub-btn" data-act="sub-records" aria-expanded="false" title="查看本题所有提交记录（AC / WA / TLE / MLE / RE / CE 等）与本人源代码">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span>提交记录</span>
            </button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="notepad">小抄</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="reset">${ICON.reset} ${isTeacher && refCode ? '参考答案' : '初始代码'}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="tools"
                    aria-expanded="false" aria-controls="edTools">工具 ▾</button>
          </div>
          <div class="notepad" data-notepad hidden>
            <textarea data-notepad-text rows="4"
              placeholder="只写给自己看的备忘：这一关的坑、想到一半的思路……只存在这台设备上"></textarea>
          </div>

          <div class="ed-tools" id="edTools" hidden role="menu" aria-label="编辑器工具">
            <button type="button" role="menuitem" data-tool="find"><b>搜索</b><span>Ctrl + F</span></button>
            <button type="button" role="menuitem" data-tool="replace"><b>查找替换</b><span>Ctrl + H</span></button>
            <button type="button" role="menuitem" data-tool="undo"><b>撤销</b><span>Ctrl + Z</span></button>
            <button type="button" role="menuitem" data-tool="redo"><b>重做</b><span>Ctrl + Y</span></button>
            <button type="button" role="menuitem" data-tool="format"><b>整理缩进</b><span>按大括号重排</span></button>
            <button type="button" role="menuitem" data-tool="goto"><b>跳到指定行</b><span>Ctrl + G</span></button>
            <button type="button" role="menuitem" data-tool="comment"><b>注释 / 取消注释</b><span>Ctrl + /</span></button>
            <button type="button" role="menuitem" data-tool="copy"><b>复制全文</b><span>到剪贴板</span></button>
            <button type="button" role="menuitem" data-tool="export"><b>导出 .cpp</b><span>下载到本机</span></button>
            <button type="button" role="menuitem" data-tool="history"><b>历史版本</b><span>本机快照，可恢复</span></button>
            <button type="button" role="menuitem" data-tool="save"><b>保存草稿</b><span>Ctrl + S</span></button>
            <button type="button" role="menuitem" data-tool="keys"><b>快捷键一览</b><span>?</span></button>
            <button type="button" role="menuitem" data-tool="feedback"><b>提需求</b><span>告诉老师</span></button>
            <button type="button" role="menuitem" data-tool="tutor"><b>问零号</b><span>AI 陪练</span></button>

            <i class="ed-tools-sep" aria-hidden="true"></i>
            <button type="button" role="menuitem" data-tool="line-up"><b>当前行上移</b><span>Alt + ↑</span></button>
            <button type="button" role="menuitem" data-tool="line-down"><b>当前行下移</b><span>Alt + ↓</span></button>
            <button type="button" role="menuitem" data-tool="dup-line"><b>复制当前行</b><span>Ctrl + Shift + D</span></button>
            <button type="button" role="menuitem" data-tool="del-line"><b>删除当前行</b><span>Ctrl + Shift + K</span></button>
            <button type="button" role="menuitem" data-tool="select-word"><b>选中相同单词</b><span>Ctrl + D · 可多光标</span></button>
            <button type="button" role="menuitem" data-tool="sort-lines"><b>选中行排序</b><span>A → Z</span></button>
            <button type="button" role="menuitem" data-tool="dedupe-lines"><b>选中行去重</b><span>保留首次出现</span></button>
            <button type="button" role="menuitem" data-tool="upper"><b>转大写</b><span>选中文本</span></button>
            <button type="button" role="menuitem" data-tool="lower"><b>转小写</b><span>选中文本</span></button>
            <button type="button" role="menuitem" data-tool="lint"><b>代码体检</b><span>中文标点 / 括号 / main</span></button>
            <button type="button" role="menuitem" data-tool="snippets"><b>插入代码片段</b><span>循环 / 数组 / 快排</span></button>
            <button type="button" role="menuitem" data-tool="best"><b>找回通过的代码</b><span>上次 AC 的那份</span></button>
            <button type="button" role="menuitem" data-tool="wrap"><b>自动换行开关</b><span>长行不横向滚</span></button>
            <button type="button" role="menuitem" data-tool="font-up"><b>字号加大</b><span>Ctrl + =</span></button>
            <button type="button" role="menuitem" data-tool="font-down"><b>字号减小</b><span>Ctrl + -</span></button>
            <button type="button" role="menuitem" data-tool="focus"><b>专注模式</b><span>隐藏题面 · Esc 退出</span></button>

            <i class="ed-tools-sep" aria-hidden="true"></i>
            <button type="button" role="menuitem" data-tool="hint"><b>智能提示</b><span>Ctrl + Space</span></button>
            <button type="button" role="menuitem" data-tool="fold"><b>折叠所有函数</b><span>看整体结构</span></button>
            <button type="button" role="menuitem" data-tool="unfold"><b>全部展开</b><span>回到完整代码</span></button>
            <button type="button" role="menuitem" data-tool="punct"><b>实时标点检查</b><span>全角标点标红</span></button>
            <button type="button" role="menuitem" data-tool="diff-best"><b>与上次通过对比</b><span>改了哪些行</span></button>
            <button type="button" role="menuitem" data-tool="precheck"><b>交卷前检查</b><span>错误先拦下</span></button>
            <button type="button" role="menuitem" data-tool="multi-cursor"><b>选中行行尾多光标</b><span>批量改行尾</span></button>
            <button type="button" role="menuitem" data-tool="mine"><b>我的代码片段</b><span>存自己的模板</span></button>
            <button type="button" role="menuitem" data-tool="paste-indent"><b>粘贴自动缩进</b><span>开关</span></button>
            <button type="button" role="menuitem" data-tool="outline"><b>函数大纲</b><span>点名字跳过去</span></button>
            <button type="button" role="menuitem" data-tool="tab2"><b>Tab 宽度 2</b><span>两空格缩进</span></button>
            <button type="button" role="menuitem" data-tool="tab4"><b>Tab 宽度 4</b><span>默认</span></button>
            <button type="button" role="menuitem" data-tool="tab8"><b>Tab 宽度 8</b><span>一格八格</span></button>
            <i class="ed-tools-sep" aria-hidden="true"></i>
            <button type="button" role="menuitem" data-act="clear"><b>清空代码</b><span>存历史快照后清空</span></button>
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

          <div class="ed-sub-records" hidden role="region" aria-label="本题提交记录">
            <div class="ed-sub-head">
              <div class="ed-sub-head-title">
                <b>提交记录</b>
                <span data-sub-summary>含 AC / WA / TLE / MLE / RE / CE / OLE / PE 等全部结果与本人源代码</span>
              </div>
              <div class="ed-sub-head-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-act="sub-refresh">刷新</button>
                <button type="button" class="ed-history-close" data-act="sub-close" aria-label="关闭">×</button>
              </div>
            </div>
            <div class="ed-sub-filters" data-sub-filters></div>
            <div class="ed-sub-list" data-sub-list></div>
          </div>

          <div class="ed-keys" hidden role="dialog" aria-modal="true" aria-label="快捷键一览">
            <div class="ed-keys-head"><b>快捷键</b><button type="button" data-act="keys-close" aria-label="关闭">×</button></div>
            <dl>
              <dt>Ctrl + F</dt><dd>搜索</dd>
              <dt>Ctrl + H</dt><dd>查找替换</dd>
              <dt>Ctrl + Z / Y</dt><dd>撤销 / 重做</dd>
              <dt>Ctrl + S</dt><dd>保存草稿到本机</dd>
              <dt>Ctrl + G</dt><dd>跳到指定行</dd>
              <dt>Ctrl + /</dt><dd>注释 / 取消注释</dd>
              <dt>Ctrl + Enter</dt><dd>提交评测</dd>
              <dt>Ctrl + Shift + Enter</dt><dd>运行在线自测</dd>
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
        </div>
        <div class="work-console" data-work-console hidden>
          <div class="work-console-resizer" data-console-resizer role="separator" aria-orientation="horizontal" aria-label="拖动调整控制台高度" tabindex="0"><i></i></div>
          <div class="wc-head">
            <div class="wc-tabs" role="tablist" aria-label="控制台面板">
              ${locked ? '' : '<button type="button" class="wc-tab" role="tab" data-console-tab="selftest" aria-selected="false">🧪 在线自测</button>'}
              <button type="button" class="wc-tab" role="tab" data-console-tab="result" aria-selected="true">📊 评测结果 <span class="wc-badge" data-console-badge hidden></span></button>
            </div>
            <div class="wc-actions">
              <button type="button" class="wc-icon-btn" data-console-expand title="放大 / 还原控制台" aria-label="放大或还原控制台" aria-pressed="false">⤢</button>
              <button type="button" class="wc-icon-btn" data-console-close title="收起控制台" aria-label="收起控制台">▾</button>
            </div>
          </div>
          <div class="wc-body">
            ${locked ? '' : `<div class="wc-pane" data-console-pane="selftest" role="tabpanel" hidden>${selftestHtml}</div>`}
            <div class="wc-pane" data-console-pane="result" role="tabpanel"><div data-result></div></div>
          </div>
        </div>
        <div class="editor-foot">
          ${locked ? '' : `<button type="button" class="wc-foot-tab" data-selftest-toggle data-foot-console-tab="selftest" aria-expanded="false">🧪 自测</button>`}
          <button type="button" class="wc-foot-tab" data-foot-console-tab="result" aria-expanded="false">📊 结果 <span class="wc-badge" data-foot-badge hidden></span></button>
          <span class="mono ed-cursor" data-cursor>L1:C1</span>
          <span class="mono ed-sel" data-sel></span>
          <span class="hint" data-editor-mode></span>
          <span class="spacer"></span>
          ${locked ? '' : `<button type="button" class="btn btn-ghost btn-sm btn-selftest-foot" data-foot-selftest title="Ctrl + Shift + Enter">▶ 自测</button>`}
          <button type="button" class="btn btn-submit btn-launchable" data-act="submit" ${locked ? 'disabled' : ''}>
            ${ICON.play} 提交评测
          </button>
        </div>
      </section>
    </div>`;

  const castBtn = view.querySelector('[data-act="cast"]');
  if (castBtn) castBtn.addEventListener('click', () => openCast(level, detail));
  const backInboxBtn = view.querySelector('[data-act="back-inbox"]');
  if (backInboxBtn) {
    backInboxBtn.addEventListener('click', () => {
      if (window.CQStudentInbox && window.CQStudentInbox.open) window.CQStudentInbox.open('homework');
    });
  }

  /* #38 样例默认只展示前 2 组；#28 长题面默认折叠，按需展开 */
  const onViewExtra = (e) => {
    const ex = e.target.closest('[data-expand-samples]');
    if (ex) {
      const list = view.querySelector('.sample-list');
      if (!list) return;
      const open = ex.getAttribute('aria-expanded') !== 'true';
      list.querySelectorAll('[data-sample-extra]').forEach((row) => { row.hidden = !open; });
      ex.setAttribute('aria-expanded', String(open));
      ex.textContent = open ? '收起，只看前 2 组 ▴' : `展开其余 ${Math.max(0, Number(ex.dataset.total) - 2)} 组样例 ▾`;
      sfx.tick();
      return;
    }
    const pm = e.target.closest('[data-expand-prose]');
    if (pm) {
      const prose = view.querySelector('.pane-problem .prose-long');
      if (!prose) return;
      const open = prose.classList.toggle('is-open');
      pm.setAttribute('aria-expanded', String(open));
      pm.textContent = open ? '收起题面 ↑' : '展开完整题面 ↓';
      sfx.tick();
    }
  };
  view.addEventListener('click', onViewExtra);

  /* 创意 22：题面里的「卡住了？先听这一段」——当前页开抽屉，不切路由、不动草稿 */
  const onViewKbStory = (e) => {
    const link = e.target.closest('[data-kb-story]');
    if (!link) return;
    e.preventDefault();
    openKbDrawer(link.dataset.kbStory, { title: link.dataset.kbTitle || '' });
  };
  view.addEventListener('click', onViewKbStory);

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
      syncWorkHeight();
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
      return Number.isFinite(v) && v >= 20 && v <= 80 ? v : 44;
    } catch { return 44; }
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
    let startPct = 44;

    /* 按「位移」算而不是按「光标绝对位置」算：抓在把手边上也不会一跳。
       以前抓哪儿边界就跳到哪儿，手一抖宽度会突然变 5%。 */
    const onMove = (e) => {
      if (!dragging) return;
      const box = page.getBoundingClientRect();
      if (!box.width) return;
      let pct = startPct + ((e.clientX - startX) / box.width) * 100;
      if (Math.abs(pct - 50) <= 1.5) pct = 50;
      applySplit(pct);
      e.preventDefault();
    };

    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      splitter.classList.remove('is-dragging');
      document.body.classList.remove('is-col-resizing');
      if (splitTip) splitTip.textContent = DEFAULT_TIP;
      const now = Number(splitter.getAttribute('aria-valuenow')) || 44;
      saveSplit(now);
      if (editor && editor.refresh) editor.refresh();
    };

    const onDown = (e) => {
      if (page.dataset.layout !== 'split') return;
      startX = e.clientX;
      startPct = Number(splitter.getAttribute('aria-valuenow')) || 44;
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
    const onSplitResize = () => {
      if (page.dataset.layout === 'split') applySplit(Number(splitter.getAttribute('aria-valuenow')) || readSplit());
    };
    window.addEventListener('resize', onSplitResize);
    page._splitCleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onSplitResize);
    };

    // 双击回到默认 44 / 56 比例
    splitter.addEventListener('dblclick', () => {
      applySplit(44);
      saveSplit(44);
      if (editor && editor.refresh) editor.refresh();
    });

    // 键盘：← → 每次 2%
    splitter.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const now = Number(splitter.getAttribute('aria-valuenow')) || 44;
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
  /* 手机端自动把当前激活小题标签滚进视野；拦截未解锁小题点击给友好提示 */
  const partTabsEl = view.querySelector('.part-tabs');
  if (partTabsEl) {
    const activeTab = partTabsEl.querySelector('.part-tab.is-on');
    if (activeTab && typeof activeTab.scrollIntoView === 'function') {
      requestAnimationFrame(() => { try { activeTab.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch {} });
    }
    partTabsEl.addEventListener('click', (e) => {
      const lockedTab = e.target.closest('.part-tab.is-locked');
      if (lockedTab) {
        e.preventDefault();
        sfx.error();
        toast('先通过前一题即可解锁这一小题', 'warn');
      }
    });
  }

  /* 样例输入一键复制：含 execCommand 降级，HTTP 局域网机房也稳 */
  const onViewSampleCopy = (e) => {
    const b = e.target.closest('.sample-copy');
    if (!b) return;
    const tc = samples[Number(b.dataset.sampleI)];
    if (!tc) return;
    const val = tc.stdin || '';
    const ok = () => {
      b.classList.add('is-copied');
      setTimeout(() => b.classList.remove('is-copied'), 1200);
      toast('样例输入已复制', 'ok');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(ok).catch(() => {
        try {
          const ta = document.createElement('textarea');
          ta.value = val; ta.style.cssText = 'position:fixed;opacity:0';
          document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove(); ok();
        } catch { toast('复制失败，请手动选中复制', 'warn'); }
      });
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = val; ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove(); ok();
      } catch { toast('复制失败，请手动选中复制', 'warn'); }
    }
  };
  view.addEventListener('click', onViewSampleCopy);

  const submitBtn = view.querySelector('[data-act="submit"]');
  const workbench = view.querySelector('[data-workbench]');
  const consoleEl = view.querySelector('[data-work-console]');
  const consoleResizer = view.querySelector('[data-console-resizer]');
  const consoleExpandBtn = view.querySelector('[data-console-expand]');
  const consoleCloseBtn = view.querySelector('[data-console-close]');
  const consoleTabs = Array.from(view.querySelectorAll('[data-console-tab]'));
  const consolePanes = Array.from(view.querySelectorAll('[data-console-pane]'));
  const footConsoleTabs = Array.from(view.querySelectorAll('[data-foot-console-tab]'));
  const consoleBadge = view.querySelector('[data-console-badge]');
  const footBadge = view.querySelector('[data-foot-badge]');
  const footRunSelfTestBtn = view.querySelector('[data-foot-selftest]');
  const quickFmtBtn = view.querySelector('[data-act="quick-format"]');

  let consoleTab = locked ? 'result' : 'selftest';
  let consoleOpen = false;
  let consoleExpanded = false;
  let consoleHeight = (() => {
    try {
      const n = Number(sessionStorage.getItem('cq:console-h'));
      return Number.isFinite(n) && n >= 180 && n <= 560 ? Math.round(n) : 310;
    } catch { return 310; }
  })();

  const applyConsoleHeight = (h, save = false) => {
    const maxH = Math.max(260, Math.min(560, Math.round(window.innerHeight * 0.62)));
    const v = Math.max(180, Math.min(maxH, Math.round(h)));
    consoleHeight = v;
    if (workbench) workbench.style.setProperty('--console-h', v + 'px');
    if (consoleResizer) consoleResizer.setAttribute('aria-valuenow', String(v));
    if (save) {
      try { sessionStorage.setItem('cq:console-h', String(v)); } catch { /* 忽略 */ }
    }
  };
  applyConsoleHeight(consoleHeight, false);

  const syncConsoleUI = () => {
    if (consoleEl) {
      consoleEl.hidden = !consoleOpen;
      consoleEl.classList.toggle('is-expanded', consoleExpanded);
    }
    if (workbench) {
      workbench.classList.toggle('has-console', consoleOpen);
      workbench.classList.toggle('is-console-expanded', consoleOpen && consoleExpanded);
    }
    consoleTabs.forEach((t) => {
      const on = t.dataset.consoleTab === consoleTab;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    consolePanes.forEach((p) => {
      p.hidden = p.dataset.consolePane !== consoleTab;
    });
    footConsoleTabs.forEach((t) => {
      const active = consoleOpen && t.dataset.footConsoleTab === consoleTab;
      t.classList.toggle('is-on', active);
      t.setAttribute('aria-expanded', String(active));
    });
    if (consoleExpandBtn) {
      consoleExpandBtn.setAttribute('aria-pressed', String(consoleExpanded));
      consoleExpandBtn.textContent = consoleExpanded ? '⤡' : '⤢';
    }
  };

  const refreshEditorSoon = () => {
    requestAnimationFrame(() => {
      if (editor && editor.refresh) editor.refresh();
    });
  };

  const setConsoleBadge = (text, tone = '') => {
    [consoleBadge, footBadge].forEach((el) => {
      if (!el) return;
      if (!text) {
        el.hidden = true;
        el.textContent = '';
        el.className = 'wc-badge';
        return;
      }
      el.hidden = false;
      el.textContent = text;
      el.className = 'wc-badge' + (tone ? ' is-' + tone : '');
    });
  };

  const openConsole = (tab, { focusInput = false } = {}) => {
    const target = (tab === 'selftest' && locked) ? 'result' : (tab || consoleTab || 'result');
    consoleTab = target;
    consoleOpen = true;
    syncConsoleUI();
    if (target === 'selftest') {
      const stIn = view.querySelector('[data-selftest-input]');
      if (stIn && !stIn.value && samples.length && typeof window !== 'undefined') {
        selectSelfTestSample(0, false);
      }
      if (focusInput && stIn) setTimeout(() => stIn.focus(), 20);
    }
    refreshEditorSoon();
  };

  const closeConsole = () => {
    consoleOpen = false;
    consoleExpanded = false;
    syncConsoleUI();
    refreshEditorSoon();
  };

  /* 动态计算左右分栏高度：让右侧工作台恰好填满可视区域且提交条永远 <= vh */
  let workHRaf = 0;
  let lastWorkH = 0;
  const syncWorkHeight = () => {
    if (!workbench || !page) return;
    const isDesktopShell = document.documentElement.dataset.skin === 'sk-desktop'
      && document.documentElement.classList.contains('dsk-shell-on');
    const isSplit = page.dataset.layout === 'split' && !page.classList.contains('is-focus');
    if (window.innerWidth <= 960 || !isSplit || isDesktopShell) {
      workbench.style.removeProperty('--work-h');
      if (splitter) splitter.style.removeProperty('--work-h');
      lastWorkH = 0;
      return;
    }
    const topPx = page.getBoundingClientRect().top;
    const stickyTop = Math.max(16, Math.min(window.innerHeight - 360, topPx));
    const h = Math.max(460, Math.round(window.innerHeight - stickyTop - 16));
    workbench.style.setProperty('--work-h', h + 'px');
    if (splitter) splitter.style.setProperty('--work-h', h + 'px');
    if (Math.abs(h - lastWorkH) > 24) {
      lastWorkH = h;
      refreshEditorSoon();
    }
  };
  const scheduleWorkHeight = () => {
    if (workHRaf) return;
    workHRaf = requestAnimationFrame(() => {
      workHRaf = 0;
      syncWorkHeight();
    });
  };
  syncWorkHeight();
  window.addEventListener('scroll', scheduleWorkHeight, { passive: true });
  window.addEventListener('resize', scheduleWorkHeight);

  /* 控制台顶部拖动条：竖直调整控制台高度 */
  let consoleCleanup = null;
  if (consoleResizer && consoleEl) {
    let cDrag = false;
    let cStartY = 0;
    let cStartH = consoleHeight;
    const onCMove = (e) => {
      if (!cDrag) return;
      const dy = cStartY - e.clientY;
      consoleExpanded = false;
      applyConsoleHeight(cStartH + dy, false);
      syncConsoleUI();
      e.preventDefault();
    };
    const onCUp = () => {
      if (!cDrag) return;
      cDrag = false;
      consoleResizer.classList.remove('is-dragging');
      document.body.classList.remove('is-row-resizing');
      applyConsoleHeight(consoleHeight, true);
      refreshEditorSoon();
    };
    const onCDown = (e) => {
      cDrag = true;
      cStartY = e.clientY;
      cStartH = consoleEl.getBoundingClientRect().height || consoleHeight;
      consoleResizer.classList.add('is-dragging');
      document.body.classList.add('is-row-resizing');
      consoleResizer.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    };
    const onCKey = (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      consoleExpanded = false;
      applyConsoleHeight(consoleHeight + (e.key === 'ArrowUp' ? 24 : -24), true);
      syncConsoleUI();
      refreshEditorSoon();
    };
    consoleResizer.addEventListener('pointerdown', onCDown);
    consoleResizer.addEventListener('keydown', onCKey);
    window.addEventListener('pointermove', onCMove, { passive: false });
    window.addEventListener('pointerup', onCUp);
    window.addEventListener('pointercancel', onCUp);
    consoleCleanup = () => {
      window.removeEventListener('pointermove', onCMove);
      window.removeEventListener('pointerup', onCUp);
      window.removeEventListener('pointercancel', onCUp);
    };
  }

  consoleTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      openConsole(btn.dataset.consoleTab);
    });
  });
  footConsoleTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      const target = btn.dataset.footConsoleTab;
      if (consoleOpen && consoleTab === target) closeConsole();
      else openConsole(target, { focusInput: target === 'selftest' });
    });
  });
  if (consoleCloseBtn) consoleCloseBtn.addEventListener('click', () => { sfx.click(); closeConsole(); });
  if (consoleExpandBtn) {
    consoleExpandBtn.addEventListener('click', () => {
      sfx.click();
      consoleExpanded = !consoleExpanded;
      syncConsoleUI();
      refreshEditorSoon();
    });
  }

  /* ---- 在线自测：自定义输入跑一次，不落库、不计分、不解锁 ---- */
  let stController = null;
  let stPickedSample = -1;
  let triggerSelfTest = null;
  let selectSelfTestSample = () => {};
  let loadSelfTestStdin = () => {};
  const stRoot = view.querySelector('[data-selftest]');
  if (stRoot) {
    const stBody = stRoot.querySelector('[data-selftest-body]');
    const stInput = stRoot.querySelector('[data-selftest-input]');
    const stOut = stRoot.querySelector('[data-selftest-out]');
    const stSample = stRoot.querySelector('[data-selftest-sample]');
    const stPills = Array.from(stRoot.querySelectorAll('[data-st-pill]'));
    const stExpectLabel = stRoot.querySelector('[data-st-expect-label]');
    const stRunBtns = Array.from(stRoot.querySelectorAll('[data-selftest-run]'));
    let stBusy = false;

    const stPreviewPlaceholder = (noteHtml = '') => {
      const cmp = stPickedSample >= 0 ? samples[stPickedSample] : null;
      if (stExpectLabel) {
        if (cmp) {
          const flat = String(cmp.expectedStdout ?? '').trim().replace(/\s+/g, ' ');
          stExpectLabel.textContent = `期望：${flat.slice(0, 28)}${flat.length > 28 ? '…' : ''}`;
        } else {
          stExpectLabel.textContent = '';
        }
      }
      if (!stOut) return;
      if (noteHtml) {
        stOut.innerHTML = noteHtml;
        return;
      }
      if (cmp) {
        stOut.innerHTML = `<div class="st-placeholder">已选「${esc(cmp.name || ('样例 ' + (cmp.seq || stPickedSample + 1)))}」，点「运行自测」或按 <kbd>Ctrl+Shift+Enter</kbd> 验证。<div class="st-block" style="margin-top:8px"><b>期望输出</b><pre>${esc(cmp.expectedStdout ?? '')}</pre></div></div>`;
      } else {
        stOut.innerHTML = stPlaceholderHtml;
      }
    };

    const stSyncPills = () => {
      stPills.forEach((p) => {
        const on = Number(p.dataset.stPill) === stPickedSample;
        p.classList.toggle('is-on', on);
        p.setAttribute('aria-pressed', String(on));
      });
      if (stSample) stSample.value = stPickedSample >= 0 ? String(stPickedSample) : '';
    };

    selectSelfTestSample = (idx, focus = true) => {
      if (!Number.isInteger(idx) || !samples[idx]) {
        stPickedSample = -1;
        stSyncPills();
        stPreviewPlaceholder();
        return;
      }
      stPickedSample = idx;
      if (stInput) stInput.value = String(samples[idx].stdin ?? '');
      stSyncPills();
      stPreviewPlaceholder();
      if (focus && stInput) stInput.focus();
    };

    loadSelfTestStdin = (stdin, seqLabel = '') => {
      stPickedSample = -1;
      if (stInput) stInput.value = String(stdin ?? '');
      stSyncPills();
      openConsole('selftest', { focusInput: true });
      stPreviewPlaceholder(seqLabel
        ? `<div class="st-placeholder">已带入 <b>第 ${esc(seqLabel)} 个测试点</b> 的输入，直接点「运行自测」或按 <kbd>Ctrl+Shift+Enter</kbd> 复现。</div>`
        : '');
    };

    const stSetBusy = (busy) => {
      stBusy = busy;
      stRunBtns.forEach((b) => {
        b.disabled = busy;
        if (b.classList.contains('btn-primary')) b.textContent = busy ? '编译运行中…' : '▶ 运行自测';
      });
      if (footRunSelfTestBtn) {
        footRunSelfTestBtn.disabled = busy;
        footRunSelfTestBtn.textContent = busy ? '自测中…' : '▶ 自测';
      }
    };

    const stRenderOut = (data) => {
      const verdict = data.verdict || 'OK';
      if (verdict === 'CE') {
        stOut.innerHTML = `
          <div class="st-verdict is-bad">编译没过</div>
          <div class="st-block"><b>编译器说了什么</b><pre>${esc(data.compile?.output || '（没有编译输出）')}</pre></div>
          ${data.compile?.explanation ? `<div class="st-note">${esc(data.compile.explanation).replace(/\n/g, '<br>')}</div>` : ''}`;
        return;
      }
      if (['TLE', 'MLE', 'RE', 'OLE', 'IE'].includes(verdict)) {
        const label = {
          TLE: '运行超时',
          MLE: '内存超限',
          RE: '运行时出错',
          OLE: '输出太长',
          IE: '判题服务开小差了',
        }[verdict] || '运行没成功';
        stOut.innerHTML = `
          <div class="st-verdict is-bad">${label}</div>
          <div class="st-block"><b>标准错误（stderr）</b><pre>${esc(data.run?.stderr || '（程序没有输出 stderr，可能是退出码非 0）')}</pre></div>
          ${data.run?.stdout ? `<div class="st-block"><b>已经输出的内容（stdout）</b><pre>${esc(data.run.stdout)}</pre></div>` : ''}
          <div class="st-note">${esc(data.message || '程序没有正常结束，检查数组越界、除以 0、死循环或读入格式。')}</div>`;
        return;
      }
      const out = String(data.run?.stdout ?? '');
      const cmp = samples[stPickedSample];
      if (cmp) {
        const norm = (s) => String(s ?? '').replace(/\r/g, '').trim();
        const same = norm(out) === norm(cmp.expectedStdout);
        const outBlock = `<div class="st-block"><b>你的程序输出（stdout）</b><pre>${out === '' ? '（程序没有输出任何内容）' : esc(out)}</pre></div>`;
        if (same) {
          stOut.innerHTML = `
            <div class="st-verdict is-ok">✓ 与「${esc(cmp.name || `样例 ${cmp.seq || stPickedSample + 1}`)}」期望一致</div>
            ${outBlock}
            ${data.run?.stderr ? `<div class="st-block"><b>标准错误（stderr）</b><pre>${esc(data.run.stderr)}</pre></div>` : ''}
            <div class="st-meta">耗时 ${Number(data.run?.timeMs) || 0} ms · 退出码 ${data.run?.exitCode ?? 0} · 自测不提交、不计分</div>`;
        } else {
          stOut.innerHTML = `
            <div class="st-verdict is-bad">✗ 与「${esc(cmp.name || `样例 ${cmp.seq || stPickedSample + 1}`)}」期望不一致</div>
            <div class="st-out-pair">
              <div class="st-block"><b>期望输出</b><pre>${esc(cmp.expectedStdout ?? '')}</pre></div>
              ${outBlock}
            </div>
            ${data.run?.stderr ? `<div class="st-block"><b>标准错误（stderr）</b><pre>${esc(data.run.stderr)}</pre></div>` : ''}
            <div class="st-meta">耗时 ${Number(data.run?.timeMs) || 0} ms · 退出码 ${data.run?.exitCode ?? 0} · 自测不提交、不计分</div>`;
        }
        return;
      }
      stOut.innerHTML = `
        <div class="st-verdict is-ok">运行完成</div>
        <div class="st-block"><b>你的程序输出（stdout）</b><pre>${out === '' ? '（程序没有输出任何内容）' : esc(out)}</pre></div>
        ${data.run?.stderr ? `<div class="st-block"><b>标准错误（stderr）</b><pre>${esc(data.run.stderr)}</pre></div>` : ''}
        <div class="st-meta">耗时 ${Number(data.run?.timeMs) || 0} ms · 退出码 ${data.run?.exitCode ?? 0} · 自测不提交、不计分</div>`;
    };

    const runSelfTest = async () => {
      if (stBusy || locked) return;
      const code = editor ? editor.getValue() : '';
      if (!code.trim()) { toast('先写几行代码，再点自测', 'warn'); return; }
      openConsole('selftest');
      const stdin = stInput ? stInput.value : '';
      const normIn = (s) => String(s ?? '').replace(/\r\n?/g, '\n').trim();
      const picked = Number(stSample && stSample.value);
      if (stSample && stSample.value !== '' && samples[picked]
        && normIn(samples[picked].stdin) === normIn(stdin)) {
        stPickedSample = picked;
      } else {
        stPickedSample = samples.findIndex((s) => normIn(s.stdin) === normIn(stdin));
      }
      stSyncPills();
      if (stBody) stBody.hidden = false;
      stOut.hidden = false;
      stOut.innerHTML = '<div class="st-meta">正在编译并运行这组输入…</div>';
      stSetBusy(true);
      if (stController) stController.abort();
      stController = new AbortController();
      try {
        const data = await api.post(`/api/levels/${encodeURIComponent(slug)}/self-test`, { code, stdin, language: currentLang }, {
          signal: stController.signal,
          timeoutMs: 30000,
          slowNotice: false,
        });
        if (!stRoot.isConnected) return;
        stRenderOut(data || {});
      } catch (err) {
        if (err && (err.name === 'AbortError' || err.code === 'CANCELLED')) return;
        if (!stRoot.isConnected) return;
        stOut.hidden = false;
        stOut.innerHTML = `<div class="st-verdict is-bad">自测没跑成</div><div class="st-note">${esc((err && err.message) || '网络或判题服务暂时不可用，稍后再试')}</div>`;
      } finally {
        if (stRoot.isConnected) stSetBusy(false);
      }
    };
    triggerSelfTest = runSelfTest;

    if (footRunSelfTestBtn) {
      footRunSelfTestBtn.addEventListener('click', () => {
        sfx.click();
        runSelfTest();
      });
    }

    stRoot.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-st-pill]');
      if (pill) {
        sfx.tick();
        selectSelfTestSample(Number(pill.dataset.stPill));
        return;
      }
      if (e.target.closest('[data-selftest-run]')) { runSelfTest(); return; }
      if (e.target.closest('[data-selftest-clear]')) {
        stPreviewPlaceholder();
      }
    });
    if (stSample) {
      stSample.addEventListener('change', () => {
        const idx = Number(stSample.value);
        if (stSample.value === '' || !Number.isInteger(idx) || !samples[idx]) {
          selectSelfTestSample(-1, false);
          return;
        }
        selectSelfTestSample(idx);
      });
    }
    if (stInput) {
      stInput.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          runSelfTest();
        }
      });
    }
  }

  /* 手机端提交条：编辑器面板带 backdrop-filter，会成为 fixed 定位的包含块，
     单纯把 .editor-foot 设成 fixed 仍然停在文档下方。这里挂到 body 上，
     点击时转发给真正的提交按钮，行为与桌面完全一致。 */
  let mobileSubmitBar = null;
  if (window.matchMedia && window.matchMedia('(max-width: 720px)').matches) {
    mobileSubmitBar = document.createElement('div');
    mobileSubmitBar.className = 'mobile-submit-bar';
    mobileSubmitBar.innerHTML = '<button type="button" class="btn btn-submit btn-launchable">▶ 提交评测</button>';
    document.body.appendChild(mobileSubmitBar);
    mobileSubmitBar.addEventListener('click', () => {
      if (!submitBtn.disabled) submitBtn.click();
    });
  }

  /* 全站统一的起始模板：任何关卡打开时，编辑器里只有这五行，
   学生从零写起。题库里的 starterCode 也统一成这一段（seed 后一致）。 */
const UNIVERSAL_HW_TEMPLATE = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    return 0;\n}\n';
const DEFAULT_STARTER = UNIVERSAL_HW_TEMPLATE;

const draftKeySlug = isHwMode ? `hw:${hwId}:${slug}` : slug;
// 除教师端外，任何学生账号打开任何题目（关卡地图、考级刷题、作业、配套题等），
// 无论之前是否写过或提交过代码，编辑器永远只加载「最基本头文件 + 快读」模板，绝不回填旧草稿或答案代码。
if (!isTeacher) {
  clearDraft(draftKeySlug);
  if (draftKeySlug !== slug) clearDraft(slug);
}
const draft = null;
  const isPyLevel = level.subject === 'python';
  const allowedLangs = Array.isArray(level.allowedLanguages) && level.allowedLanguages.length
    ? level.allowedLanguages.filter((l) => l === 'cpp' || l === 'python')
    : ['cpp', 'python'];
  if (!allowedLangs.length) allowedLangs.push(isPyLevel ? 'python' : 'cpp');
  const DEFAULT_PY_STARTER = '# Python 3.12 标准输入输出模板\nimport sys\n\ndef main():\n    data = sys.stdin.read().split()\n    if not data:\n        return\n    # 示例：a, b = map(int, data[:2])\n    \n\nif __name__ == "__main__":\n    main()\n';
  const pyStarter = isPyLevel
    ? (isTeacher && refCode ? refCode : (level.starterCode || level.starter_code || DEFAULT_PY_STARTER))
    : DEFAULT_PY_STARTER;
  const cppStarter = isPyLevel
    ? ''
    : (isTeacher
      ? (isHwMode ? UNIVERSAL_HW_TEMPLATE : (refCode || level.starterCode || level.starter_code || DEFAULT_STARTER))
      : UNIVERSAL_HW_TEMPLATE);
  const starter = isPyLevel ? pyStarter : cppStarter;
  const prefLang = (window.CQSubject && window.CQSubject.get && window.CQSubject.get() === 'python') ? 'python' : 'cpp';
  let currentLang = isPyLevel ? 'python' : prefLang;
  if (!allowedLangs.includes(currentLang)) currentLang = allowedLangs[0];
  const langBuffers = { cpp: null, python: null };
  const initial = currentLang === 'python' ? pyStarter : cppStarter;

  const saver = createDraftSaver(draftKeySlug);
  /* 自动更新会 reload 页面：卸载前必须把草稿落盘，否则最后半秒的输入会丢 */
  const flushDraft = () => saver.flush();
  const onVisHide = () => { if (document.visibilityState === 'hidden') saver.flush(); };
  window.addEventListener('pagehide', flushDraft);
  document.addEventListener('visibilitychange', onVisHide);
  let charWarned = false;
  let idleReset = null;
  let userEdited = false;

  const onEditorChange = (code, _lines, isInit = false) => {
    if (idleReset) idleReset();
    if (!isInit && (userEdited || code !== starter)) {
      userEdited = true;
      saver.push(code);
      saveEl.textContent = '草稿保存中…';
    }
    lineEl.textContent = `${code.split('\n').length} 行`;
    charEl.textContent = `${code.length} 字符 / ${MAX_CODE_CHARS}`;
    charEl.classList.toggle('is-warn', code.length > MAX_CODE_CHARS * 0.9);
    if (code.length > MAX_CODE_CHARS && !charWarned) {
      charWarned = true;
      toast(`代码超过 ${MAX_CODE_CHARS} 字符，提交会被拒绝`, 'warn');
    }
  };

  const toolRef = { save: null, jump: null, cursor: null, font: null, escape: null };
  let editor = null;
  try {
    editor = await createEditor(host, {
      value: initial,
      language: currentLang,
      placeholder: currentLang === 'python'
        ? '# 在这里编写你的 Python 3.12 代码（提交前可先点「运行自测」）'
        : '// 在这里编写你的 C++ 代码（提交前可先点「运行自测」）',
      onChange: onEditorChange,
      onSave: () => { if (toolRef.save) toolRef.save(); },
      onGoto: () => { if (toolRef.jump) toolRef.jump(); },
      onCursor: () => { if (toolRef.cursor) toolRef.cursor(); },
      onFont: (delta) => { if (toolRef.font) toolRef.font(delta); },
      onEscape: () => { if (toolRef.escape) toolRef.escape(); },
      examMode: isHwMode,
      onPasteBlocked: () => toast('📝 作业模式下禁止粘贴代码（已禁用 Ctrl+V 与右键粘贴），请自己输入', 'warn'),
    });
    if (isHwMode) {
      ['snippets', 'best', 'mine', 'history'].forEach((t) => {
        const b = view.querySelector(`#edTools [data-tool="${t}"]`);
        if (b) b.hidden = true;
      });
    }
    modeEl.textContent = editor.mode === 'fallback'
      ? (isHwMode ? '简易编辑器 · 作业防粘贴模式' : '编辑器降级模式（仍可写代码）')
      : (isHwMode ? '作业防粘贴模式 · 万能头文件模板 · Ctrl+Enter 提交' : 'Tab 缩进 4 空格 · Ctrl+Enter 提交');
    if (editor.degraded) toast('代码高亮组件没加载出来，已切到简易编辑器', 'warn');

    // 绑定编辑器内联 C++17 / Python 3.12 切换（按 allowedLanguages 控制可见性，各自保留编辑缓冲）
    const langBtns = Array.from(view.querySelectorAll('.ed-lang-switch [data-lang]'));
    langBtns.forEach((b) => {
      b.hidden = !allowedLangs.includes(b.dataset.lang);
    });
    const syncLangBtns = (lang) => {
      langBtns.forEach((b) => {
        const on = b.dataset.lang === lang;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', String(on));
      });
    };
    const applyLang = (nextLang) => {
      if (!allowedLangs.includes(nextLang)) return;
      if (nextLang === currentLang) { syncLangBtns(nextLang); return; }
      langBuffers[currentLang] = editor.getValue();
      currentLang = nextLang;
      if (typeof editor.setLanguage === 'function') editor.setLanguage(nextLang);
      const restored = langBuffers[nextLang] !== null
        ? langBuffers[nextLang]
        : (nextLang === 'python' ? pyStarter : cppStarter);
      editor.setValue(restored);
      syncLangBtns(nextLang);
      toast(nextLang === 'python' ? '已切换至 Python 3.12（2.5× 时限宽容 + 中文诊断）' : '已切换至 C++17', 'ok');
    };
    syncLangBtns(currentLang);
    langBtns.forEach((btn) => {
      btn.addEventListener('click', () => applyLang(btn.dataset.lang));
    });
  } catch (err) {
    host.innerHTML = `<div class="empty">编辑器没加载出来：${esc(err.message)}</div>`;
  }

  /* 创意 64：第一次真正写入草稿时，折一下纸角 */
  let draftSavedOnce = false;
  const onDraftSaved = (e) => {
    if (!e.detail || (e.detail.slug !== draftKeySlug && e.detail.slug !== slug)) return;
    if (saveEl) {
      const dt = new Date();
      const hhmm = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      saveEl.textContent = `已自动保存 · ${hhmm}`;
      saveEl.classList.add('is-saved');
      saveEl.title = `代码与草稿已存在这台电脑上（${dt.toLocaleString()}）`;
    }
    if (draftSavedOnce) return;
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

  const HIST_KEY = 'cq:hist:' + draftKeySlug;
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
    try { localStorage.setItem(HIST_KEY, JSON.stringify(list.slice(0, 15))); } catch { /* 隐私模式 */ }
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
  let onViewToolsClose = null;
  if (toolsBtn && toolsMenu) {
    toolsBtn.addEventListener('click', () => {
      const open = toolsMenu.hidden;
      toolsMenu.hidden = !open;
      toolsBtn.setAttribute('aria-expanded', String(open));
      sfx.tick();
    });
    // 挂在 view 上而不是 document：路由切走时随容器一起销毁，不累积监听
    onViewToolsClose = (e) => {
      if (toolsMenu.hidden) return;
      if (e.target.closest('#edTools') || e.target.closest('[data-act="tools"]')) return;
      closeTools();
    };
    view.addEventListener('click', onViewToolsClose);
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
    const ext = currentLang === 'python' ? '.py' : '.cpp';
    const blob = new Blob([editor.getValue()], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = slug + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
    toast('已导出 ' + slug + ext, 'ok');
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
  if (quickFmtBtn) {
    quickFmtBtn.addEventListener('click', () => {
      sfx.click();
      runTool('format');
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
      clearDraft(draftKeySlug);
      onEditorChange(starter);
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

  onEditorChange(initial, undefined, true);
  // 刻意不自动聚焦：进关卡先看题。自动 focus 会把页面滚到编辑器，
  // 学生还没读题就被带到代码框里（而且手机上会弹出键盘挡住题面）。

  // Ctrl/Cmd + Enter 快捷提交：写代码的人手指不想离开键盘。
  // handler 必须存引用并在 cleanup 里摘掉 —— 这个 view 是常驻节点，
  // 切页只清 innerHTML 不会清它身上的监听器。不摘的话，学生每进一关就
  // 多一个旧闭包：在地图页按一次 Ctrl+Enter，会把以前访问过的每关都提交一遍。
  const onKeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      if (triggerSelfTest && !locked) triggerSelfTest();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (submitBtn && !submitBtn.disabled) submitBtn.click();
    }
  };
  view.addEventListener('keydown', onKeydown);

  /* --- 初始代码 / 清空（防误触：先留历史快照 + 二次点击确认） --- */
  /* --- 本题提交记录（含全部 ACM / OI 评测状态与本人源代码） --- */
  const subRecordsBtn = view.querySelector('[data-act="sub-records"]');
  const subRecordsPanel = view.querySelector('.ed-sub-records');
  const subSummaryEl = view.querySelector('[data-sub-summary]');
  const subFiltersEl = view.querySelector('[data-sub-filters]');
  const subListEl = view.querySelector('[data-sub-list]');
  const subRefreshBtn = view.querySelector('[data-act="sub-refresh"]');
  const subCloseBtn = view.querySelector('[data-act="sub-close"]');

  const ACM_VERDICT_META = {
    AC:      { code: 'AC',      cn: '答案正确',   en: 'Accepted',                cls: 'is-ac' },
    WA:      { code: 'WA',      cn: '答案错误',   en: 'Wrong Answer',            cls: 'is-wa' },
    TLE:     { code: 'TLE',     cn: '运行超时',   en: 'Time Limit Exceeded',     cls: 'is-tle' },
    MLE:     { code: 'MLE',     cn: '内存超限',   en: 'Memory Limit Exceeded',   cls: 'is-mle' },
    RE:      { code: 'RE',      cn: '运行时错误', en: 'Runtime Error',           cls: 'is-re' },
    CE:      { code: 'CE',      cn: '编译错误',   en: 'Compile Error',           cls: 'is-ce' },
    OLE:     { code: 'OLE',     cn: '输出超限',   en: 'Output Limit Exceeded',   cls: 'is-ole' },
    PE:      { code: 'PE',      cn: '格式错误',   en: 'Presentation Error',      cls: 'is-pe' },
    SE:      { code: 'SE',      cn: '系统错误',   en: 'System Error',            cls: 'is-se' },
    IE:      { code: 'IE',      cn: '评测异常',   en: 'Internal Error',          cls: 'is-se' },
    QUEUED:  { code: 'PENDING', cn: '等待评测',   en: 'Pending',                 cls: 'is-pending' },
    PENDING: { code: 'PENDING', cn: '等待评测',   en: 'Pending',                 cls: 'is-pending' },
    RUNNING: { code: 'JUDGING', cn: '评测中',     en: 'Judging',                 cls: 'is-judging' },
    JUDGING: { code: 'JUDGING', cn: '评测中',     en: 'Judging',                 cls: 'is-judging' },
  };

  const resolveVerdictMeta = (row) => {
    const raw = String(row.verdict || row.status || 'PENDING').toUpperCase();
    return ACM_VERDICT_META[raw] || { code: raw, cn: '未知状态', en: raw, cls: 'is-se' };
  };

  const fmtSubTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  let cachedSubRows = [];
  let activeSubFilter = 'ALL';

  const renderSubRecords = () => {
    if (!subListEl || !subFiltersEl) return;
    const counts = { ALL: cachedSubRows.length };
    cachedSubRows.forEach((row) => {
      const m = resolveVerdictMeta(row);
      counts[m.code] = (counts[m.code] || 0) + 1;
    });

    if (subSummaryEl) {
      const acCnt = counts.AC || 0;
      subSummaryEl.textContent = cachedSubRows.length
        ? `共 ${cachedSubRows.length} 次提交 · AC ${acCnt} 次`
        : '本题还没有提交记录';
    }

    const filterOrder = ['ALL', 'AC', 'WA', 'TLE', 'MLE', 'RE', 'CE', 'OLE', 'PE', 'SE', 'IE', 'PENDING', 'JUDGING'];
    const present = filterOrder.filter((k) => k === 'ALL' || (counts[k] || 0) > 0);
    if (!present.includes(activeSubFilter)) activeSubFilter = 'ALL';

    subFiltersEl.innerHTML = present.map((k) => {
      const label = k === 'ALL' ? `全部 (${counts.ALL})` : `${k} (${counts[k]})`;
      return `<button type="button" class="ed-sub-chip${activeSubFilter === k ? ' is-active' : ''}" data-sub-filter="${k}">${esc(label)}</button>`;
    }).join('');

    const shown = activeSubFilter === 'ALL'
      ? cachedSubRows
      : cachedSubRows.filter((r) => resolveVerdictMeta(r).code === activeSubFilter);

    if (!shown.length) {
      subListEl.innerHTML = '<div class="ed-sub-empty">本题还没有符合条件的提交记录，写完代码点「提交评测」后会自动保存在这里。</div>';
      return;
    }

    subListEl.innerHTML = shown.map((row, idx) => {
      const m = resolveVerdictMeta(row);
      const passed = Number(row.passedTests) || 0;
      const total = Number(row.totalTests) || 0;
      const scoreText = total > 0 ? `${passed}/${total} 测试点` : '—';
      const timeText = row.maxTimeMs != null ? `${row.maxTimeMs} ms` : '';
      const errDetail = (row.compileOutput || row.errorMessage || '').trim();
      const src = String(row.sourceCode || '');
      const lineCnt = src ? src.split('\n').length : 0;
      return `
        <article class="ed-sub-item" data-sub-idx="${idx}">
          <div class="ed-sub-row">
            <span class="ed-sub-badge ${m.cls}" title="${esc(m.en)}">${esc(m.code)} · ${esc(m.cn)}</span>
            <span class="ed-sub-meta mono">#${esc(String(row.id))}</span>
            <span class="ed-sub-meta">${esc(scoreText)}</span>
            ${timeText ? `<span class="ed-sub-meta mono">${esc(timeText)}</span>` : ''}
            <span class="ed-sub-time mono">${esc(fmtSubTime(row.createdAt))}</span>
          </div>
          ${errDetail ? `<pre class="ed-sub-err">${esc(errDetail.slice(0, 600))}</pre>` : ''}
          <details class="ed-sub-code-box">
            <summary>
              <span>查看本人源代码（${lineCnt} 行）</span>
              <span class="ed-sub-code-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-sub-copy="${row.id}">复制代码</button>
                <button type="button" class="btn btn-ghost btn-sm" data-sub-load="${row.id}">载入编辑器</button>
              </span>
            </summary>
            <pre class="ed-sub-code"><code>${esc(src)}</code></pre>
          </details>
        </article>`;
    }).join('');
  };

  const loadSubRecords = async () => {
    if (!subListEl) return;
    subListEl.innerHTML = '<div class="ed-sub-empty">正在读取提交记录…</div>';
    try {
      const data = await api.get(`/api/levels/${encodeURIComponent(slug)}/submissions`);
      cachedSubRows = Array.isArray(data && data.submissions) ? data.submissions : [];
      renderSubRecords();
    } catch (err) {
      subListEl.innerHTML = `<div class="ed-sub-empty">读取提交记录失败：${esc((err && err.message) || '请稍后重试')}</div>`;
    }
  };

  if (subRecordsBtn && subRecordsPanel) {
    subRecordsBtn.addEventListener('click', () => {
      sfx.click();
      const willOpen = subRecordsPanel.hidden;
      subRecordsPanel.hidden = !willOpen;
      subRecordsBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (willOpen) loadSubRecords();
    });
  }
  if (subRefreshBtn) {
    subRefreshBtn.addEventListener('click', () => {
      sfx.click();
      loadSubRecords();
    });
  }
  if (subCloseBtn && subRecordsPanel) {
    subCloseBtn.addEventListener('click', () => {
      sfx.click();
      subRecordsPanel.hidden = true;
      if (subRecordsBtn) subRecordsBtn.setAttribute('aria-expanded', 'false');
    });
  }
  if (subFiltersEl) {
    subFiltersEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sub-filter]');
      if (!btn) return;
      sfx.click();
      activeSubFilter = btn.dataset.subFilter || 'ALL';
      renderSubRecords();
    });
  }
  if (subListEl) {
    subListEl.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('[data-sub-copy]');
      if (copyBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = String(copyBtn.dataset.subCopy);
        const rec = cachedSubRows.find((r) => String(r.id) === id);
        if (rec && rec.sourceCode != null) {
          navigator.clipboard?.writeText(rec.sourceCode).then(
            () => toast('已复制该次提交的源代码', 'ok'),
            () => toast('复制失败，请展开后手动选中复制', 'warn')
          );
        }
        return;
      }
      const loadBtn = e.target.closest('[data-sub-load]');
      if (loadBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = String(loadBtn.dataset.subLoad);
        const rec = cachedSubRows.find((r) => String(r.id) === id);
        if (rec && rec.sourceCode != null && editor) {
          if (typeof pushHist === 'function') pushHist('载入提交记录前');
          editor.setValue(rec.sourceCode);
          onEditorChange(rec.sourceCode);
          subRecordsPanel.hidden = true;
          if (subRecordsBtn) subRecordsBtn.setAttribute('aria-expanded', 'false');
          toast(`已载入提交 #${id} 的源代码到编辑器`, 'ok');
        }
      }
    });
  }

  let resetArm = 0;
  const resetBtn = view.querySelector('[data-act="reset"]');
  resetBtn.addEventListener('click', () => {
    sfx.click();
    if (!editor) return;
    const cur = editor.getValue().trim();
    if (cur && cur !== starter.trim() && !resetArm) {
      resetArm = setTimeout(() => { resetArm = 0; }, 3200);
      toast('再点一次「初始代码」确认恢复（会自动帮你存一份历史快照）', 'info');
      return;
    }
    clearTimeout(resetArm);
    resetArm = 0;
    if (typeof pushHist === 'function') pushHist('恢复初始前');
    editor.setValue(starter);
    saver.push(starter);
    onEditorChange(starter);
    if (editor.clearMarks) editor.clearMarks();
    toast(isTeacher && refCode
      ? '已填入参考答案，可以直接提交看效果'
      : '已恢复初始代码（原代码已自动存进「历史版本」，随时可找回）', 'info');
  });

  let clearArm = 0;
  const clearBtn = view.querySelector('[data-act="clear"]');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      sfx.click();
      if (toolsMenu) toolsMenu.hidden = true;
      if (toolsBtn) toolsBtn.setAttribute('aria-expanded', 'false');
      if (!editor) return;
      const cur = editor.getValue().trim();
      if (cur && !clearArm) {
        clearArm = setTimeout(() => { clearArm = 0; }, 3200);
        toast('再点一次「清空代码」确认清空（原代码会存进「历史版本」）', 'warn');
        return;
      }
      clearTimeout(clearArm);
      clearArm = 0;
      if (typeof pushHist === 'function') pushHist('清空前');
      editor.setValue('');
      saver.push('');
      onEditorChange('');
      editor.focus();
      toast('已清空代码（误点可在「工具 → 历史版本」找回）', 'info');
    });
  }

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
      const hook = step && step.querySelector('.hint-hook');
      if (full) full.hidden = false;
      if (hook) hook.hidden = true;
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
    if (mobileSubmitBar) {
      const mBtn = mobileSubmitBar.querySelector('button');
      if (mBtn) {
        mBtn.disabled = value || locked;
        mBtn.textContent = value ? '评测中…' : '▶ 提交评测';
      }
    }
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

  const showResult = (sub, extra, codeAtSubmit, opts = {}) => {
    const isAc = sub.verdict === 'AC' || (sub.totalTests > 0 && sub.passedTests === sub.totalTests);
    let combo = 0;
    if (isAc && !opts.silent) {
      combo = 1;
      try {
        combo = Number(sessionStorage.getItem('cq:combo') || 0) + 1;
        sessionStorage.setItem('cq:combo', String(combo));
      } catch { /* 无痕模式存不了就算了，音效照放 */ }
    }
    const out = renderResult(resultRoot, sub, {
      samples,
      /* 创意 66：用本轮（或编辑器里还在的）源码，检查有没有把样例答案写成字面量 */
      code: codeAtSubmit || (editor ? editor.getValue() : ''),
      /* 创意 38：失败卡按「错因 + 这一关的 topic」找对应故事篇目 */
      levelTopic: level.topic || '',
      onRetry: () => doRetry(currentId),
      noScroll: true,
      /* 创意 1：徽章要的数据——本关交了几次、看过提示没有（本地记录） */
      attemptInfo: {
        attempts: Number(localStorage.getItem('fb_attempt_' + slug) || 1),
        hintsUsed: Boolean(localStorage.getItem('fb_hint_' + slug)),
      },
      /* 创意 35 / 42：上一轮的成绩与错因（只在本标签页里记） */
      prev: (() => {
        try {
          const raw = sessionStorage.getItem('cq:prev:' + slug);
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })(),
      primaryNext,
      nextSlug: next ? next.slug : null,
      nextTitle: next ? next.title : '',
      backHref,
      backLabel,
      combo,
      /* 创意 3：连续 3 次编译不过，小人戴护士帽（只在本会话里数） */
      ceStreak: (() => {
        if (opts.silent) return 0;
        const n = sub.verdict === 'CE'
          ? Number(sessionStorage.getItem('cq:ce:streak') || 0) + 1
          : 0;
        try { sessionStorage.setItem('cq:ce:streak', String(n)); } catch { /* 无痕模式 */ }
        return n;
      })(),
    });

    // WA → 自测闭环：把挂掉测试点的 stdin 一键带入在线自测
    resultRoot.querySelectorAll('[data-try-selftest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.click();
        loadSelfTestStdin(btn.dataset.stStdin || '', btn.dataset.stSeq || '');
      });
    });

    // 记下这一轮，供下一次提交对比（创意 35 / 42）
    if (!opts.silent) {
      try {
        const fail = (sub.results || []).find((r) => r.verdict !== 'AC' && r.visibility !== 'hidden');
        sessionStorage.setItem('cq:prev:' + slug, JSON.stringify({
          passed: Number(sub.passedTests) || 0,
          total: Number(sub.totalTests) || 0,
          verdict: sub.verdict || null,
          failSeq: fail ? Number(fail.seq) : 0,
        }));
      } catch { /* 隐私模式 */ }
    }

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
      bar.style.margin = '0 0 8px';
      bar.textContent = extra;
      resultRoot.prepend(bar);
    }
    if (out.errorLine && editor && editor.markErrorLine) editor.markErrorLine(out.errorLine);

    if (isAc) {
      setConsoleBadge('AC', 'ok');
      if (!opts.silent) {
        sfx.pass(Math.max(0, combo - 1));
        checkMilestones();
      }
      const bucket = cache.get(lvSubj);
      const list = bucket ? bucket.levels : null;
      const cached = list && list.find((l) => l.slug === slug);
      if (cached) {
        cached.progressStatus = 'passed';
        cached.bestVerdict = 'AC';
        cached.passed = true;
        const i = list.indexOf(cached);
        if (list[i + 1]) list[i + 1].unlocked = true;
      }
      if (next) {
        try { sessionStorage.setItem('cq:justUnlocked', next.slug); } catch { /* 忽略 */ }
      }
      if (!opts.silent) {
        window.dispatchEvent(new CustomEvent('cq:level-passed', {
          detail: { slug, nextSlug: next ? next.slug : null },
        }));
      }
    } else if (sub.verdict === 'CE') {
      setConsoleBadge('CE', 'bad');
    } else {
      const p = Number(sub.passedTests) || 0;
      const t = Number(sub.totalTests) || 0;
      setConsoleBadge(`${sub.verdict || 'WA'} · ${p}/${t || '?'}`, 'warn');
    }

    if (!opts.silent) {
      openConsole('result');
    }
  };

  const watch = (submissionId, { isRetry = false, code = '' } = {}) => {
    currentId = submissionId;
    writeLast(slug, submissionId);
    if (pollHandle) pollHandle.stop();
    setConsoleBadge('评测中', 'run');
    openConsole('result');
    renderJudging(resultRoot, { done: 0, total: detail.testCount || 0, status: isRetry ? 'queued' : 'queued' });

    /* #83 判题超过 15 秒还没回来：明确告诉学生还在跑，不是卡死 */
    let slowTimer = 0;
    const clearSlow = () => { if (slowTimer) { clearTimeout(slowTimer); slowTimer = 0; } };
    if (!isRetry) {
      slowTimer = setTimeout(() => {
        if (!resultRoot.isConnected) return;
        const j = resultRoot.querySelector('.judging');
        if (j && !j.querySelector('.judging-slow')) {
          const p = document.createElement('p');
          p.className = 'judging-slow';
          p.textContent = '还在评测：测试点比较多，或评测机正忙。先别关页面；等太久可以回来看结果或重新评测。';
          j.appendChild(p);
        }
      }, 15000);
    }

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
        clearSlow();
        setBusy(false);
        showResult(sub, undefined, code);
      },
      onError: (err) => {
        clearSlow();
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
    setBusy(true);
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

  /* #44 提交前基础检查：缺 main / 还是空模板 / 中文分号 —— 先拦一次，可强制提交 */
  let precheckBypass = false;
  const basicCodeIssue = (src) => {
    if (currentLang === 'python') {
      const noComments = String(src || '')
        .replace(/"""[\s\S]*?"""/g, '')
        .replace(/'''[\s\S]*?'''/g, '')
        .replace(/#.*$/gm, '');
      const bareStarter = String(pyStarter || '')
        .replace(/"""[\s\S]*?"""/g, '')
        .replace(/'''[\s\S]*?'''/g, '')
        .replace(/#.*$/gm, '')
        .trim();
      if (!noComments.trim()) return '编辑器里还没写有效 Python 代码（只有空行或注释）。';
      if (bareStarter && noComments.trim() === bareStarter) return '编辑器里还是初始模板，先写几句再交。';
      if (/[：；，（）]/.test(noComments)) return '代码里出现了中文全角标点（：；，（）），Python 只认英文半角标点。';
      return '';
    }
    const noComments = String(src || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    if (!/\bmain\s*\(/.test(noComments)) return '代码里还没看到 main 函数，判题器不知道从哪里开始跑。';
    const bareStarter = String(cppStarter || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').trim();
    if (noComments.trim() === bareStarter) return '编辑器里还是初始模板，先写几句再交。';
    if (/；/.test(noComments)) return '代码里出现了中文分号「；」，C++ 只认英文半角分号「;」。';
    return '';
  };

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
    if (!precheckBypass) {
      const issue = basicCodeIssue(code);
      if (issue) {
        sfx.error();
        setConsoleBadge('待检查', 'warn');
        openConsole('result');
        resultRoot.innerHTML = `<div class="result"><div class="note note-warn precheck-stop" style="display:block">
          <b>交卷前发现一处小问题</b><br>${esc(issue)}
          <div class="precheck-stop-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-precheck-fix>回去改</button>
            <button type="button" class="btn btn-amber btn-sm" data-precheck-force>仍然提交</button>
          </div></div></div>`;
        const force = resultRoot.querySelector('[data-precheck-force]');
        const fix = resultRoot.querySelector('[data-precheck-fix]');
        if (fix) fix.addEventListener('click', () => { resultRoot.innerHTML = ''; if (editor && editor.focus) editor.focus(); });
        if (force) force.addEventListener('click', () => { resultRoot.innerHTML = ''; precheckBypass = true; submitBtn.click(); });
        return;
      }
    }
    precheckBypass = false;

    saver.flush();
    setBusy(true);
    sfx.submit();
    if (editor.clearMarks) editor.clearMarks();
    setConsoleBadge('评测中', 'run');
    openConsole('result');
    renderJudging(resultRoot, { done: 0, total: detail.testCount || 0, status: 'queued' });

    controller = new AbortController();
    try {
      const res = await createSubmission({
        levelSlug: slug,
        code,
        language: currentLang,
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
      const recoveryNote = err.recoveryKey
        ? `<br>服务端恢复码：<code>${esc(err.recoveryKey)}</code>`
        : '';
      const savedNote = err.outboxQueued
        ? `<br><b>代码已存进本机待发箱</b>，下次打开会自动补交${err.recoveryKey ? `；服务端恢复码：<code>${esc(err.recoveryKey)}</code>` : '；恢复码会在服务器返回时显示'}。`
        : recoveryNote;
      resultRoot.innerHTML = `
        <div class="result"><div class="judging">
          <div class="note note-bad"><div>
            <b>没交上去</b><br>${esc(err.message || '网络问题')}<br>
            代码还在编辑器里，也存了草稿，直接再点一次提交就行。${savedNote}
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
        showResult(sub, `这是上次提交（#${sub.id}）的结果，改完代码直接再交一次即可`, undefined, { silent: true });
      })
      .catch(() => { /* 回放失败不打扰学生 */ });
  }

  /* --- 清理：切页时停轮询、取消在途请求、落盘草稿 --- */
  return () => {
    if (page && typeof page._splitCleanup === 'function') page._splitCleanup();
    if (typeof consoleCleanup === 'function') consoleCleanup();
    if (workHRaf) cancelAnimationFrame(workHRaf);
    window.removeEventListener('scroll', scheduleWorkHeight);
    window.removeEventListener('resize', scheduleWorkHeight);
    document.body.classList.remove('is-row-resizing');
    window.removeEventListener('pagehide', flushDraft);
    document.removeEventListener('visibilitychange', onVisHide);
    if (mobileSubmitBar) mobileSubmitBar.remove();
    window.removeEventListener('cq:draft-saved', onDraftSaved);
    if (yawnTimer) clearTimeout(yawnTimer);
    if (yawnEl) yawnEl.remove();
    view.removeEventListener('keydown', onKeydown);
    view.removeEventListener('click', onViewExtra);
    view.removeEventListener('click', onViewKbStory);
    view.removeEventListener('click', onViewSampleCopy);
    if (onViewToolsClose) view.removeEventListener('click', onViewToolsClose);
    clearInterval(histTimer);
    if (pollHandle) pollHandle.stop();
    if (controller) controller.abort();
    if (stController) stController.abort();
    saver.flush();
    if (editor && editor.destroy) editor.destroy();
    document.body.classList.remove('is-hw-exam');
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
