/**
 * map-render.js —— 关卡矩阵：动态 GESP 1–8 级图形化砖阵
 *
 * 每一关是一块**图形化的砖**，不是一行字：
 *   · 砖心是这一关知识点的图形符号（数组、树、图、栈、放大镜…），一眼能认出类型；
 *   · 砖角是关卡号，砖底是 1–5 级难度点，砖右上角是状态徽章（✓ / ▶ / 锁）；
 *   · 9 章各占一条色带，色相从青一路烧到金，砖面用本章色，章头是大号章序 + 分段进度。
 *   · 当前关是唯一放大、唯一发光、唯一带名字的那块砖，其余砖都安静。
 *
 * 版式与关卡数解耦：砖的绝对尺寸恒定，加关就多一块砖、多一行，不会重排或溢出。
 *
 * 交互约定（levels.js / map-stage.js 依赖）：
 *   - 每块砖 <g class="node">，带 data-slug / data-i / data-locked / data-title
 *   - 必须有 .node-disc（砖体）、.node-name（砖下标题）、[data-draw-at]
 */

import { MAP_SECTIONS, sectionProgress } from './map-sections.js?v=20261224g';
import { pixelArtFor, pixelGlyphSVG } from './pixel-glyphs.js?v=20261224g';

/* ------------------------------------------------------------------ 九章色相：青 → 金 */

const HUES = [
  '#2dd4bf', // 学徒工坊 · 青
  '#38bdf8', // 淬火台 · 天蓝
  '#60a5fa', // 零件柜 · 蓝
  '#818cf8', // 百炼间 · 靛
  '#a78bfa', // 工具墙 · 紫
  '#f472b6', // 精密车间 · 粉
  '#fb7185', // 图纸室 · 玫瑰
  '#fbbf24', // 深水区 · 琥珀
  '#f59e0b', // 大师工坊 · 金
];

const INK = {
  dark: {
    board: '#080c14', boardTop: '#0c1322', edge: '#1b2740',
    grid: '#7ef7ff', ink: '#e6eefc', dim: '#8fa2bf', faint: '#7488a8',
    tile: '#101a2c', tileTop: '#16233a',
    lockedTile: '#0d1421', lockedEdge: '#26324a',
    name: '#c2d2e8', nameLocked: '#5f6d86', nameCur: '#ecfdff',
    cur: '#7ef7ff', pass: '#ffc857',
    card: 'rgba(9, 15, 28, .96)', cardEdge: 'rgba(126, 247, 255, .34)',
    cardInk: '#e6eefc', cardSub: '#8fa2bf',
  },
  light: {
    board: '#fdfbf3', boardTop: '#ffffff', edge: '#e2dbc8',
    grid: '#0e7490', ink: '#101826', dim: '#4d5a6e', faint: '#a8b0bd',
    tile: '#ffffff', tileTop: '#f7f2e4',
    lockedTile: '#f2eee2', lockedEdge: '#d8d0bc',
    name: '#33404f', nameLocked: '#9aa3b2', nameCur: '#0b6b84',
    cur: '#0b6b84', pass: '#a15c00',
    card: 'rgba(255, 253, 246, .98)', cardEdge: 'rgba(11, 107, 132, .3)',
    cardInk: '#101826', cardSub: '#5a6678',
  },
};

const hex2rgb = (h) => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => {
  const A = hex2rgb(a);
  const B = hex2rgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};

/* ------------------------------------------------------------------
 * 形状引擎：超椭圆（squircle）用**多段三次贝塞尔**拼出来。
 * 每个角 3 段三次曲线，四个角共 12 段 —— 这是 iOS 连续曲率圆角的做法，
 * 也是整张图所有「玻璃件」（大板 / 图标砖 / 章头 / 浮卡）的统一轮廓。
 * ------------------------------------------------------------------ */

const SHAPE_CACHE = new Map();
const f1 = (v) => Number(v.toFixed(1));

/** 角上一段超椭圆的采样点（n=4 时接近 squircle） */
function cornerPts(cx, cy, a0, a1, rr, seg, n) {
  const out = [];
  for (let k = 0; k <= seg; k += 1) {
    const t = a0 + (a1 - a0) * (k / seg);
    const c = Math.cos(t);
    const s = Math.sin(t);
    out.push([
      cx + rr * Math.sign(c) * Math.abs(c) ** (2 / n),
      cy + rr * Math.sign(s) * Math.abs(s) ** (2 / n),
    ]);
  }
  return out;
}

/** 把一串点连成三次贝塞尔（Catmull-Rom → cubic），端点切线由 prev/next 决定，保证与直边相切 */
function crChain(pts, prev, next) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = i === 0 ? prev : pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = i + 2 < pts.length ? pts[i + 2] : next;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${f1(c1x)} ${f1(c1y)} ${f1(c2x)} ${f1(c2y)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}

/**
 * 超椭圆路径：宽 w 高 h 圆角 r，每角分 seg 段三次曲线。
 * 所有玻璃件都走这一个函数，轮廓语言完全一致。
 */
export function squircle(w, h, r, seg = 3) {
  const key = `${w}|${h}|${r}|${seg}`;
  const hit = SHAPE_CACHE.get(key);
  if (hit) return hit;
  const rr = Math.min(r, w / 2, h / 2);
  const n = 4;
  const tr = cornerPts(w - rr, rr, -Math.PI / 2, 0, rr, seg, n);
  const br = cornerPts(w - rr, h - rr, 0, Math.PI / 2, rr, seg, n);
  const bl = cornerPts(rr, h - rr, Math.PI / 2, Math.PI, rr, seg, n);
  const tl = cornerPts(rr, rr, Math.PI, Math.PI * 1.5, rr, seg, n);

  let d = `M${f1(rr)} 0L${f1(w - rr)} 0`;
  d += crChain(tr, [w - rr, 0], [w, rr]);
  d += `L${f1(w)} ${f1(h - rr)}`;
  d += crChain(br, [w, h - rr], [w - rr, h]);
  d += `L${f1(rr)} ${f1(h)}`;
  d += crChain(bl, [rr, h], [0, h - rr]);
  d += `L0 ${f1(rr)}`;
  d += crChain(tl, [0, rr], [rr, 0]);
  d += 'Z';
  SHAPE_CACHE.set(key, d);
  return d;
}

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const grab = (s, max) => {
  const str = String(s || '');
  const limit = max * 2;
  let w = 0;
  let out = '';
  for (const ch of str) {
    const cw = /[\u0000-\u00ff]/.test(ch) ? 1 : 2;
    if (w + cw > limit) return `${out}…`;
    out += ch;
    w += cw;
  }
  return str;
};

/* ------------------------------------------------------------------ 图形符号（16×16 像素画） */

/* 旧版是 34×34 圆头描边矢量图，而且只有 58 关有专属图形，后面的关全落到同一个
   循环箭头 / 九宫格。现在统一换成 pixel-glyphs.js 的像素印章：每关一张、逐题对应。
   这里只保留「关卡 → 图形 id」和「画到砖心」两件事。 */
function glyphOf(lv) {
  return pixelArtFor(lv);
}

/** 把 16×16 像素图居中画在 (cx,cy)，边长 s */
function glyph(id, cx, cy, s, color) {
  return pixelGlyphSVG(id, cx, cy, s * 1.06, color);
}

/** 徽章：右上角状态章 */
function badge(x, y, kind, color, inkColor) {
  if (kind === 'passed') {
    return `<g class="tile-badge"><circle cx="${x}" cy="${y}" r="8.5" fill="${color}"/>
      <path d="M${x - 3.8} ${y + 0.2}l2.6 3.1l4.9 -6" fill="none" stroke="${inkColor}" stroke-width="1.9"
            stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  if (kind === 'open') {
    return `<g class="tile-badge"><circle cx="${x}" cy="${y}" r="6.8" fill="none" stroke="${color}" stroke-width="1.5" opacity=".72"/><circle cx="${x}" cy="${y}" r="2.2" fill="${color}" opacity=".85"/></g>`;
  }
  if (kind === 'current') {
    return `<g class="tile-badge"><circle cx="${x}" cy="${y}" r="9" fill="${color}"/>
      <path d="M${x - 3} ${y - 4}l7 4l-7 4z" fill="${inkColor}"/></g>`;
  }
  return `<g class="tile-badge" opacity=".55"><circle cx="${x}" cy="${y}" r="8" fill="none"
      stroke="${color}" stroke-width="1.3"/>
    <rect x="${x - 3.4}" y="${y - 1}" width="6.8" height="5.2" rx="1.3" fill="${color}"/>
    <path d="M${x - 2} ${y - 1}v-2a2 2 0 0 1 4 0v2" fill="none" stroke="${color}" stroke-width="1.3"/></g>`;
}

/* ------------------------------------------------------------------ 尺寸 */

function metrics(cols, vbw) {
  const narrow = vbw <= 560;
  return narrow
    ? {
      narrow, vbw, pad: 16, cols: 4, tile: 84, gap: 0, rowGap: 34, labelGap: 17,
      headH: 42, headGap: 18, labelFont: 10, numFont: 9.5, headFont: 14, bigFont: 26,
    }
    : {
      narrow, vbw, pad: 34, cols: 6, tile: 108, gap: 0, rowGap: 36, labelGap: 19,
      headH: 46, headGap: 20, labelFont: 11, numFont: 10, headFont: 15.5, bigFont: 34,
    };
}

/* ------------------------------------------------------------------ 布局 */

function build(levels, M) {
  const contentW = M.vbw - M.pad * 2;
  const gap = M.gap || (contentW - M.cols * M.tile) / Math.max(1, M.cols - 1);
  const rowPitch = M.tile + M.labelGap + M.rowGap;
  const blocks = [];
  let y = M.pad;

  sectionProgress(levels).forEach((sec, gi) => {
    const from = sec.from - 1;
    const to = Math.min(sec.to, levels.length);
    const entries = Array.isArray(sec.indices) && sec.indices.length
      ? sec.indices.map((idx) => ({ lv: levels[idx], idx })).filter((e) => e.lv)
      : levels.slice(from, to).map((lv, k) => ({ lv, idx: from + k }));
    if (!entries.length) return;
    const passed = entries.filter((e) => e.lv.passed).length;

    blocks.push({ kind: 'head', y, h: M.headH, gi, items: entries.length, passed, from, secFrom: sec.from, name: sec.name });
    y += M.headH + 22;

    const rows = Math.ceil(entries.length / M.cols);
    entries.forEach(({ lv, idx }, k) => {
      const r = Math.floor(k / M.cols);
      const c = k % M.cols;
      const inRow = Math.min(M.cols, entries.length - r * M.cols);
      const x0 = M.pad + (contentW - (inRow * M.tile + (inRow - 1) * gap)) / 2;
      blocks.push({
        kind: 'tile',
        i: idx,
        lv,
        gi,
        x: x0 + c * (M.tile + gap),
        y: y + r * rowPitch,
        h: M.tile,
        last: k === entries.length - 1,
      });
    });
    y += rows * rowPitch;
    y += M.headGap;
  });

  return { blocks, height: y + 34, gap };
}

/* ------------------------------------------------------------------ 砖 */

function tile(b, M, C, cur) {
  const { lv, x, y, i, gi } = b;
  const s = M.tile;
  const hue = HUES[gi % HUES.length];
  const state = lv.passed ? 'passed' : lv.unlocked ? 'open' : 'locked';
  const cx = x + s / 2;
  const cy = y + s / 2 + 2;
  const rad = s * 0.22;

  const label = grab(String(lv.title || '').replace(/^.*?：/, '').replace(/^GESP\s*\d+\s*·\s*/i, ''), M.narrow ? 7 : 7);
  const titleY = y + s + M.labelGap;
  const cellBottom = titleY + M.labelFont + (cur ? 15 : 6) + 4;
  const diff = Math.max(1, Math.min(5, Number(lv.difficulty) || 1));

  /* 已通过 = 整块砖被章色填满（收集感）；可挑战 = 空心发光；未解锁 = 暗砖 + 虚边 */
  const fill = state === 'passed' ? `url(#tileHue${gi % HUES.length})`
    : cur ? C.cur : state === 'locked' ? C.lockedTile : C.tile;
  const edge = state === 'locked' ? C.lockedEdge : hue;
  const edgeOp = state === 'passed' ? '.55' : state === 'open' ? '.66' : '.30';
  const glyphColor = state === 'locked' ? C.faint : state === 'passed' || cur ? '#08111c' : hue;
  const glyphW = state === 'locked' ? 0.85 : 1;
  const dash = state === 'locked' ? ' stroke-dasharray="3 4"' : '';

  const body = `
    ${cur ? `<g class="tile-glow" transform="translate(${x - 12} ${y - 12})"><path d="${squircle(s + 24, s + 24, rad + 12, 3)}"
      fill="url(#tileGlow)"/></g>` : ''}
    <g class="tile-plate" transform="translate(${x} ${y})">
      <use href="#shTile" fill="${fill}" fill-opacity="${cur ? '.82' : state === 'locked' ? '.6' : state === 'passed' ? '.88' : '.66'}"/>
      <use href="#shTile" fill="${hue}" fill-opacity="${state === 'passed' || cur ? '0' : state === 'open' ? '.17' : '.08'}"/>
      <use href="#shTile" fill="url(#glassSheen)"/>
      <use href="#shTile" fill="url(#glassDeep)"/>
      <ellipse class="tile-spec" cx="${(s * 0.34).toFixed(1)}" cy="${(s * 0.16).toFixed(1)}"
        rx="${(s * 0.42).toFixed(1)}" ry="${(s * 0.26).toFixed(1)}" fill="url(#glassSpec)"/>
      <use href="#shTile" fill="none" stroke="${state === 'locked' ? edge : 'url(#glassRim)'}" stroke-opacity="${state === 'locked' ? edgeOp : '1'}" stroke-width="1.15"${dash}/>
    </g>
    ${cur ? `<g transform="translate(${x - 7} ${y - 7})"><use href="#shTile"
      transform="translate(${s / 2} ${s / 2}) scale(${((s + 14) / s).toFixed(3)}) translate(${-s / 2} ${-s / 2})"
      fill="none" stroke="${C.cur}" stroke-width="1.3" opacity=".45"/></g>` : ''}
    <rect class="node-disc tile-hit" x="${x}" y="${y}" width="${s}" height="${s}" rx="${rad}"
      fill="transparent" stroke="none" pointer-events="all"/>
    <text class="tile-no" x="${x + 10}" y="${y + 16}"
      font-family="var(--font-mono, ui-monospace, monospace)"
      font-size="${M.numFont}" font-weight="700"
      fill="${state === 'locked' ? C.faint : state === 'passed' || cur ? '#08111c' : hue}"
      opacity="${state === 'locked' ? '.78' : '.88'}">${String(i + 1).padStart(2, '0')}</text>
    ${badge(x + s - 11, y + 11, cur ? 'current' : state === 'passed' ? 'passed' : state === 'open' ? 'open' : 'locked',
    cur ? '#08111c' : state === 'passed' ? C.pass : state === 'open' ? hue : C.faint,
    cur ? C.cur : state === 'passed' ? (C.dark ? '#08111c' : '#fff6e2') : '#08111c')}
    ${glyph(glyphOf(lv), cx, cy - 1, s * 0.46, glyphColor)}
    ${Array.from({ length: diff }, (_, k) => `<circle cx="${(cx - ((diff - 1) * 5.2) / 2 + k * 5.2).toFixed(1)}" cy="${(y + s - 8).toFixed(1)}" r="1.5" fill="${state === 'locked' ? C.faint : state === 'passed' || cur ? '#08111c' : hue}" opacity="${state === 'locked' ? '.62' : '.82'}"/>`).join('')}`;

  const mins = Math.max(3, Math.round((Number(lv.testCount) || 6) * 0.9));
  return `<g class="node tile is-${state}${cur ? ' is-current' : ''}"
      data-slug="${esc(lv.slug)}" data-i="${i}" data-locked="${lv.unlocked || lv.passed ? '0' : '1'}"
      data-title="${esc(lv.title || '')}" data-topic="${esc(lv.topic || '')}"
      data-diff="${diff}" data-mins="${mins}" data-state="${state}"
      data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" data-s="${s}"
      role="link" tabindex="0"${state === 'locked' ? ' aria-disabled="true"' : ''}
      aria-label="${esc(`第 ${i + 1} 关 ${lv.title || ''}，${
        state === 'passed' ? '已通过' : state === 'open' ? '可以挑战' : '还没解锁'}`)}">
    <g class="tile-body"${cur
    ? ` transform="translate(${cx} ${cy}) scale(1.06) translate(${-cx} ${-cy})"` : ''}>${body}</g>
    <text class="node-name tile-label" x="${cx}" y="${titleY}" text-anchor="middle"
      font-size="${M.labelFont}"
      fill="${cur ? C.nameCur : state === 'locked' ? C.nameLocked : C.name}"
      opacity="${state === 'locked' ? '.85' : '1'}">${esc(label)}</text>
    ${cur ? `<text class="tile-here" x="${cx}" y="${titleY + 13}" text-anchor="middle"
      font-family="var(--font-mono, ui-monospace, monospace)" font-size="${M.labelFont - 2}" letter-spacing="1.6"
      fill="${C.cur}" opacity=".9">NOW</text>` : ''}
    <rect class="ripple" x="${cx - 5}" y="${cy - 1}" width="10" height="2" rx="1" fill="${hue}" opacity="0"/>
    <rect class="tile-cell" x="${(x - 8).toFixed(1)}" y="${(y - 6).toFixed(1)}"
      width="${(s + 16).toFixed(1)}" height="${(cellBottom - (y - 2)).toFixed(1)}"
      fill="transparent" pointer-events="all" aria-hidden="true"/>
  </g>`;
}

function card(lv, i, state, cx, top, s, M, C) {
  const w = M.narrow ? 156 : 196;
  const h = 62;
  const x = Math.min(M.vbw - M.pad - w / 2, Math.max(M.pad + w / 2, cx));
  const y = (top - h - 10 < M.pad + M.headH + 10) ? (top + s + 10) : (top - h - 10);
  const diff = Math.max(1, Math.min(5, Number(lv.difficulty) || 1));
  const mins = Math.max(3, Math.round((Number(lv.testCount) || 6) * 0.9));
  const status = state === 'passed' ? '已通过 · 可以回来重做' : state === 'open' ? '现在就能闯' : (i > 0 ? `先过第 ${i} 关` : '暂未解锁');
  return `<g class="node-card" pointer-events="none">
    <g transform="translate(${(x - w / 2).toFixed(0)} ${y.toFixed(0)})">
      <use href="#shCard" fill="${C.card}"/>
      <use href="#shCard" fill="url(#glassSheen)" opacity=".5"/>
      <use href="#shCard" fill="none" stroke="${C.cardEdge}" stroke-width="1"/>
    </g>
    <text x="${(x - w / 2 + 11).toFixed(0)}" y="${(y + 19).toFixed(0)}" font-size="12" font-weight="600"
      fill="${C.cardInk}">${esc(grab(lv.title || '', M.narrow ? 12 : 16))}</text>
    <text x="${(x - w / 2 + 11).toFixed(0)}" y="${(y + 34).toFixed(0)}" font-size="10"
      fill="${C.cardSub}">${esc(grab(`${lv.topic || ''} · 难度 ${diff} · 约 ${mins} 分`, M.narrow ? 18 : 26))}</text>
    <text x="${(x - w / 2 + 11).toFixed(0)}" y="${(y + 50).toFixed(0)}" font-size="10"
      fill="${state === 'locked' ? C.cardSub : C.cur}">${esc(status)}</text>
  </g>`;
}

/* ------------------------------------------------------------------ 章头 */

function head(b, M, C) {
  const name = String(b.name).replace(/^第\s*\d+\s*炉\s*·\s*/, '').replace(/^终炉\s*·\s*/, '');
  const hue = HUES[b.gi % HUES.length];
  const done = b.passed >= b.items;
  const contentW = M.vbw - M.pad * 2;
  const barW = M.narrow ? 84 : 150;
  const barX = M.vbw - M.pad - barW;
  const segGap = b.items > 12 ? 1.5 : 3;
  const segW = Math.max(1.5, (barW - Math.max(0, b.items - 1) * segGap) / Math.max(1, b.items));
  let segs = '';
  for (let k = 0; k < b.items; k += 1) {
    segs += `<rect x="${(barX + k * (segW + segGap)).toFixed(1)}" y="${b.y + b.h - 14}" width="${segW.toFixed(1)}"
      height="4" rx="1.5" fill="${k < b.passed ? (done ? C.pass : hue) : C.faint}" opacity="${k < b.passed ? '.95' : '.30'}"/>`;
  }
  const safeName = grab(name, M.narrow ? 10 : 18);
  return `<g class="tile-head map-sec-sign" role="button" tabindex="0" aria-label="${esc(`${name}，共 ${b.items} 关，已过 ${b.passed} 关，点击跳转`)}" data-draw-at="${b.from}" data-target="sec-${b.secFrom ?? (b.from + 1)}">
    <g transform="translate(${M.pad - 8} ${b.y})">
      <use href="#shBand" fill="${hue}" fill-opacity=".09"/>
      <use href="#shBand" fill="url(#glassSheen)" opacity=".28"/>
      <use href="#shBand" fill="none" stroke="${hue}" stroke-opacity=".18" stroke-width="1"/>
    </g>
    <rect x="${M.pad - 8}" y="${b.y + 8}" width="3" height="${b.h - 16}" rx="1.5" fill="${hue}" opacity=".9"/>
    <text x="${M.pad + 4}" y="${b.y + b.h / 2 + M.bigFont * 0.34}" font-family="var(--font-mono, ui-monospace, monospace)"
      font-size="${M.bigFont}" font-weight="800" fill="${hue}" opacity=".9">${String(b.gi + 1).padStart(2, '0')}</text>
    <text x="${M.pad + 16 + M.bigFont * 1.65}" y="${b.y + b.h / 2 + 1}" font-size="${M.headFont}" font-weight="600"
      fill="${C.ink}">${esc(safeName)}</text>
    <text x="${M.pad + 16 + M.bigFont * 1.65}" y="${b.y + b.h / 2 + 16}" font-size="${M.labelFont - 0.5}"
      fill="${C.dim}">${b.items} 关 · 已过 ${b.passed}</text>
    ${segs}
  </g>`;
}

/* ------------------------------------------------------------------ 主绘制 */

export function buildMapSVG(levels, { cols = 4, theme = 'dark', accent = '', fontScale = 1 } = {}) {
  const dark = theme !== 'light';
  const C = Object.assign({}, INK[dark ? 'dark' : 'light']);
  C.dark = dark;
  if (accent) C.cur = accent;
  const vbw = cols <= 3 ? 500 : 1000;
  const M = metrics(cols, vbw);
  const { blocks, height } = build(levels, M);
  const h = height;
  const contentW = vbw - M.pad * 2;

  const firstOpen = levels.findIndex((l) => l.unlocked && !l.passed);
  const passedCount = levels.filter((l) => l.passed).length;
  const pct = levels.length ? Math.round((passedCount / levels.length) * 100) : 0;

  const body = blocks.map((b) => (
    b.kind === 'head' ? head(b, M, C) : tile(b, M, C, b.i === firstOpen)
  )).join('');

  const svg = `
  <svg class="map-svg tilemap" viewBox="0 0 ${vbw} ${h}" width="${vbw}" height="${h}"
       role="group" aria-label="关卡矩阵：${levels.length} 关">
    <defs>
      <path id="shBoard" d="${squircle(vbw, h, 26, 4)}"/>
      <path id="shBand" d="${squircle(contentW + 16, M.headH, M.headH / 2, 3)}"/>
      <path id="shTile" d="${squircle(M.tile, M.tile, M.tile * 0.26, 3)}"/>
      <linearGradient id="glassSheen" x1="0" y1="0" x2="0.15" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${dark ? '.16' : '.62'}"/>
        <stop offset="34%" stop-color="#ffffff" stop-opacity="${dark ? '.04' : '.16'}"/>
        <stop offset="60%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="${dark ? '.05' : '.10'}"/>
      </linearGradient>
      <linearGradient id="glassDeep" x1="0" y1="0" x2="0" y2="1">
        <stop offset="52%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="${dark ? '.34' : '.10'}"/>
      </linearGradient>
      <linearGradient id="glassRim" x1="0.12" y1="0" x2="0.7" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${dark ? '.95' : '1'}"/>
        <stop offset="26%" stop-color="#ffffff" stop-opacity="${dark ? '.30' : '.55'}"/>
        <stop offset="72%" stop-color="#ffffff" stop-opacity="${dark ? '.05' : '.12'}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="${dark ? '.14' : '.2'}"/>
      </linearGradient>
      <radialGradient id="glassSpec" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${dark ? '.30' : '.55'}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="tileBoard" x1="0" y1="0" x2="0" y2="${h}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${C.boardTop}"/><stop offset="100%" stop-color="${C.board}"/>
      </linearGradient>
      <radialGradient id="tileGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${C.cur}" stop-opacity=".30"/>
        <stop offset="62%" stop-color="${C.cur}" stop-opacity=".10"/>
        <stop offset="100%" stop-color="${C.cur}" stop-opacity="0"/>
      </radialGradient>
      ${HUES.map((hue, gi) => `<linearGradient id="tileHue${gi}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${mix(hue, '#ffffff', 0.10)}"/>
        <stop offset="58%" stop-color="${hue}"/>
        <stop offset="100%" stop-color="${mix(hue, '#000000', 0.22)}"/>
      </linearGradient>`).join('')}
      <pattern id="tileDots" width="22" height="22" patternUnits="userSpaceOnUse">
        <circle cx="1.4" cy="1.4" r="1.2" fill="${C.grid}" opacity=".13"/>
      </pattern>
    </defs>
    <use href="#shBoard" fill="url(#tileBoard)"/>
    <use href="#shBoard" fill="url(#tileDots)"/>
    <use href="#shBoard" fill="url(#glassSheen)" opacity=".3"/>
    <use href="#shBoard" fill="none" stroke="url(#glassRim)" stroke-width="1.1"/>
    ${body}
    <text x="${M.pad}" y="${h - 14}" font-family="var(--font-mono, ui-monospace, monospace)" font-size="${M.labelFont - 1}"
      fill="${C.faint}" letter-spacing="1.6">${passedCount} / ${levels.length} 关 · 已完成 ${pct}%</text>
  </svg>`;

  /* 全站字号总倍率：SVG 里的字号是写死在属性上的，统一乘一遍 --font-scale */
  const safeScale = Math.min(1.15, Math.max(0.92, Number(fontScale) || 1));
  if (safeScale !== 1) {
    return svg.replace(/font-size="([\d.]+)"/g, (m, v) => `font-size="${(Number(v) * safeScale).toFixed(1)}"`);
  }
  return svg;
}

/* ------------------------------------------------------------------ 兼容旧接口 */

export function mapHeight(count, cols = 4) {
  const vbw = cols <= 3 ? 500 : 1000;
  const M = metrics(cols, vbw);
  const lv = Array.from({ length: Math.max(1, count) }, (_, i) => ({
    slug: `x${i}`, title: '', topic: '', difficulty: 1, unlocked: i === 0, passed: false,
  }));
  return build(lv, M).height;
}

export function nodePos(index = 0, cols = 4) {
  const vbw = cols <= 3 ? 500 : 1000;
  const M = metrics(cols, vbw);
  const lv = Array.from({ length: Math.max(116, index + 1) }, (_, i) => ({
    slug: `x${i}`, title: '', topic: '', difficulty: 1, unlocked: true, passed: false,
  }));
  const b = build(lv, M).blocks.find((s) => s.kind === 'tile' && s.i === index);
  return b ? { x: b.x + M.tile / 2, y: b.y + M.tile / 2 } : { x: M.pad, y: M.pad };
}

export function starLayout(levels, cols = 4) {
  const vbw = cols <= 3 ? 500 : 1000;
  const M = metrics(cols, vbw);
  const { blocks, height } = build(levels, M);
  return {
    points: blocks.filter((s) => s.kind === 'tile').map((s) => ({ x: s.x, y: s.y })),
    clusters: [],
    vbw,
    height,
  };
}
