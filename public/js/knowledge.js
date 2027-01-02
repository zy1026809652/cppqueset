/**
 * knowledge.js —— 漫画风自学习知识库
 *
 * 定位：做题之前先自学。每一篇统一按「五步漫画讲义」节奏排布：
 *   ① 登场·一句话看懂（外号人设卡 + 暖黄胶带便签 + 生活故事与配图）
 *   ② 掀开盖子看原理（浅蓝原理卡 + 双列操作速查表 + 严谨定义与模板代码）
 *   ③ 手把手例题精讲（虚线题目卡 + 人话思路 + macOS 三点代码框 + 浅绿复杂度体检）
 *   ④ 选型对比 & 翻车踩坑警报（岔路口决策卡 + 去重合并后的玫瑰红翻车警报）
 *   ⑤ 爬楼梯练手（4 阶递增例题 + 考场速查口袋本 + 一键跳转实战关卡）
 *
 * 页面结构：
 *   #/knowledge        18 个模块，每个模块下面挂知识点卡片
 *   #/knowledge/:slug  单篇漫画讲义（自适应全站 21 套皮肤 + 6 套专属阅读纸色）
 */

import { api } from './api.js?v=20261224g';
import { render as md, renderInline as mdInline } from './md.js?v=20261224g';
import { esc, toast, zeroCanSpeak } from './ui.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';

/* ------------------------------------------------------------
 * 1) 全局「继续上次学习」记忆 + 2) 漫画讲义 ↔ 32 算法动画精确映射
 * ---------------------------------------------------------- */
const RESUME_KEY = 'cq:resume:v1';
const KB_QUIZ_DONE_PREFIX = 'cq:kb:quiz-done:';

const KB_VISUAL_MAP = {
  sorting: 'sortvis',
  'sort-three': 'sortvis',
  'quick-sort-inside': 'sortvis',
  'stl-sort': 'sortvis',
  'sort-stability': 'sortvis',
  'merge-sort-inner': 'mergevis',
  'divide-and-conquer': 'mergevis',
  'count-sort': 'countsortvis',
  'counting-stable': 'countsortvis',
  'binary-search': 'bsvis',
  'binary-search-answer': 'bsvis',
  'sliding-window': 'twoptrvis',
  'two-pointer': 'twoptrvis',
  'palindrome-ptr': 'twoptrvis',
  'sorted-dedup': 'twoptrvis',
  'three-sum': 'twoptrvis',
  'monotonic-stack': 'monostackvis',
  deque: 'monoqvis',
  'stl-deque': 'monoqvis',
  'binary-heap': 'heapvis',
  'stl-heap': 'heapvis',
  dsu: 'dsuvis',
  graph: 'graph',
  'graph-storage': 'graph',
  'bipartite-color': 'graph',
  bfs: 'maze',
  'zero-one-bfs': 'maze',
  'multi-source': 'maze',
  connectivity: 'dfsgridvis',
  'dfs-backtrack': 'nqueensvis',
  dijkstra: 'dijkvis',
  'shortest-count': 'dijkvis',
  'mst-kruskal': 'mstvis',
  'topo-sort': 'topovis',
  'tree-orders': 'treevis',
  'tree-restore': 'treevis',
  'tree-level': 'treevis',
  dp: 'knapvis',
  'knapsack-full': 'knapvis',
  'dp-space': 'knapvis',
  lcs: 'lcsvis',
  'edit-distance': 'lcsvis',
  'dp-linear': 'lisvis',
  'prefix-sum': 'prefix2dvis',
  diff: 'prefix2dvis',
  'diff-2d': 'prefix2dvis',
  'diff-prefix-inverse': 'prefix2dvis',
  'bit-op': 'bitvis',
  'dp-bitmask-ops': 'bitvis',
};

let visualEnginePromise = null;
function loadVisualEngine() {
  if (Array.isArray(window.CQToolsVisual) && window.CQVisCore) {
    return Promise.resolve(window.CQToolsVisual);
  }
  if (visualEnginePromise) return visualEnginePromise;
  const loadOne = (src) => new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src^="${src.split('?')[0]}"]`);
    if (existing && (existing.dataset.loaded === '1' || window.CQVisCore && src.includes('core') || Array.isArray(window.CQToolsVisual) && !src.includes('core'))) {
      return resolve();
    }
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => { el.dataset.loaded = '1'; resolve(); };
    el.onerror = () => reject(new Error('动画模块加载失败'));
    document.head.appendChild(el);
  });
  visualEnginePromise = loadOne('/js/tools-visual-core.js?v=20261226a')
    .then(() => loadOne('/js/tools-visual.js?v=20261226a'))
    .then(() => window.CQToolsVisual || [])
    .catch((err) => { visualEnginePromise = null; throw err; });
  return visualEnginePromise;
}

function readResumeBarHtml() {
  try {
    const raw = localStorage.getItem(RESUME_KEY);
    if (!raw) return '';
    const item = JSON.parse(raw);
    if (!item || !item.hash || !item.title) return '';
    const tag = item.kind === 'level' ? '上次在做题' : '上次在看讲义';
    const sub = item.sub ? ` · ${item.sub}` : '';
    return `
      <div class="cq-resume-bar" role="region" aria-label="继续上次学习">
        <div class="cq-resume-lead">
          <span class="cq-resume-tag">${esc(tag)}</span>
          <span class="cq-resume-title">${esc(item.title)}</span>
          ${sub ? `<span class="cq-resume-sub">${esc(sub)}</span>` : ''}
        </div>
        <div class="cq-resume-acts">
          <a class="btn btn-primary btn-sm" href="${esc(item.hash)}">1 步继续 →</a>
          <a class="btn btn-ghost btn-sm" href="#/progress">我的错题本</a>
        </div>
      </div>`;
  } catch {
    return '';
  }
}

function saveResumePoint(slug, title, moduleTitle) {
  try {
    localStorage.setItem(RESUME_KEY, JSON.stringify({
      hash: `#/knowledge/${slug}`,
      title: String(title || slug),
      kind: 'knowledge',
      sub: moduleTitle || '',
      at: Date.now(),
    }));
  } catch {}
}

/* ------------------------------------------------------------
 * 题面解析：把 Markdown 题面拆成「标题 / 正文 / 输入输出 / 样例 / 问」
 * ---------------------------------------------------------- */
const Q_LABEL = /^\*\*(输入|输出|样例输入|样例输出|数据范围|提示|问)\*\*\s*[：:]?\s*(.*)$/;

export function parseQuestion(raw) {
  const text = String(raw || '').replace(/\r\n/g, '\n').trim();
  const lines = text.split('\n');
  const out = { title: '', body: [], specs: [], samples: [], ask: '' };

  let i = 0;
  const head = (lines[0] || '').trim();
  const hm = /^\*\*(.+?)\*\*$/.exec(head);
  if (hm) { out.title = hm[1].trim(); i = 1; }

  let buf = [];
  const flush = () => {
    const chunk = buf.join('\n').trim();
    if (chunk) out.body.push(chunk);
    buf = [];
  };

  for (; i < lines.length; i++) {
    const line = lines[i];
    const lm = Q_LABEL.exec(line.trim());

    if (!lm) { buf.push(line); continue; }

    flush();
    const label = lm[1];
    const rest = (lm[2] || '').trim();

    if (label === '样例输入' || label === '样例输出') {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const fence = /^```(\w*)\s*$/.exec((lines[j] || '').trim());
      if (fence) {
        const code = [];
        j += 1;
        while (j < lines.length && !/^```\s*$/.test(lines[j].trim())) { code.push(lines[j]); j++; }
        out.samples.push({ label, code: code.join('\n') });
        i = j;
        continue;
      }
      const chunk = [];
      let k = i + 1;
      while (k < lines.length && !Q_LABEL.test(lines[k].trim()) && !/^```/.test(lines[k].trim())) {
        chunk.push(lines[k]); k++;
      }
      out.samples.push({ label, code: chunk.join('\n').trim() });
      i = k - 1;
      continue;
    }

    if (label === '问') {
      const chunk = rest ? [rest] : [];
      let k = i + 1;
      while (k < lines.length && !Q_LABEL.test(lines[k].trim()) && !/^```/.test(lines[k].trim())) {
        if (lines[k].trim()) chunk.push(lines[k].trim());
        k++;
      }
      out.ask = chunk.join(' ').trim();
      i = k - 1;
      continue;
    }

    const chunk = rest ? [rest] : [];
    let k = i + 1;
    while (k < lines.length && !Q_LABEL.test(lines[k].trim()) && !/^```/.test(lines[k].trim())) {
      if (lines[k].trim()) chunk.push(lines[k].trim());
      k++;
    }
    out.specs.push({ label, text: chunk.join(' ') });
    i = k - 1;
  }
  flush();
  return out;
}

/** 题面 → HTML。老格式（没有标题也没有标签）原样走 md()。 */
export function renderQuestion(raw) {
  const q = parseQuestion(raw);
  if (!q.title && !q.specs.length && !q.samples.length && !q.ask) return md(raw || '');

  const parts = [];
  if (q.title) parts.push(`<h4 class="kb-ex-title">${esc(q.title)}</h4>`);
  if (q.body.length) parts.push(`<div class="kb-ex-body">${q.body.map((b) => md(b)).join('')}</div>`);
  if (q.specs.length) {
    parts.push(`<dl class="kb-spec">${q.specs.map((s) => `
      <div class="kb-spec-row">
        <dt>${esc(s.label)}</dt>
        <dd>${md(s.text || '—')}</dd>
      </div>`).join('')}</dl>`);
  }
  if (q.samples.length) {
    parts.push(`<div class="kb-samples">${q.samples.map((s) => `
      <figure class="kb-sample">
        <figcaption>${esc(s.label)}</figcaption>
        <pre><code>${esc(s.code)}</code></pre>
      </figure>`).join('')}</div>`);
  }
  if (q.ask) parts.push(`<div class="kb-ex-ask"><b>问</b><span>${md(q.ask)}</span></div>`);
  return parts.join('');
}

/* ------------------------------------------------------------
 * 漫画讲义结构化解析器：把 131 篇故事正文统一重排为 5 步自学流
 * ---------------------------------------------------------- */

const SECTION_HEAD_RE = /^(?:##\s+(.+)|###\s+[一二三四五六七八九十]+、\s*(.+))$/;
const PERSONA_LINE_RE = /^>\s*\*\*外号[：:]\s*(.+?)\*\*\s*$/;

/** 从正文与标题中提取「外号 + 特性胶囊」 */
function extractPersona(storyMd, title, conceptMd) {
  let nickname = '';
  let traits = [];
  let cleaned = String(storyMd || '').replace(/\r\n?/g, '\n');

  const lines = cleaned.split('\n');
  const kept = [];
  let foundPersona = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const m = !foundPersona && PERSONA_LINE_RE.exec(trimmed);
    if (m) {
      foundPersona = true;
      const raw = m[1].trim();
      const parts = raw.split(/\s*[·•]\s*性格[：:]\s*/);
      nickname = (parts[0] || '').trim();
      if (parts[1]) {
        traits = parts[1].split(/[、，,\/｜|]+/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
      }
      continue;
    }
    kept.push(lines[i]);
  }
  cleaned = kept.join('\n').trim();

  if (!nickname) {
    const tParts = String(title || '').split(/[：:]/);
    nickname = (tParts[1] || tParts[0] || '').trim();
  }
  if (!traits.length && conceptMd) {
    const bullets = String(conceptMd).match(/^[-*]\s+(.+)$/gm) || [];
    traits = bullets.slice(0, 3).map((b) => {
      const s = b.replace(/^[-*]\s+/, '').replace(/[`*]/g, '').split(/[：:，,；;。—]/)[0].trim();
      return s.slice(0, 14);
    }).filter((s) => s.length >= 2);
  }
  return { nickname, traits, cleaned };
}

/** 把一个二级小节归类到 5 步自学习流里的语义桶 */
function classifyHeading(heading) {
  const h = String(heading || '').trim();
  if (/^(?:例题|最小例题|实战|看一道题|练一道|例\s*[12一二])/.test(h) || /例题[：:]/.test(h)) return 'example';
  if (/(?:翻车现场|踩坑|易错|最危险|别掉进|常见错)/.test(h)) return 'pitfalls';
  if (/(?:速查卡|速查表|常用操作|语法表)/.test(h)) return 'cheatsheet';
  if (/(?:什么时候|用它|比，差|对比|选型|差别|关系|硬限制|优缺点)/.test(h)) return 'compare';
  if (/(?:课后练手|动手试|自己试)/.test(h)) return 'practice';
  return 'principle';
}

/** 把 storyMd 拆成五步结构 */
export function parseHandbook(p) {
  const { nickname, traits, cleaned } = extractPersona(p.storyMd || '', p.title, p.conceptMd);
  const lines = cleaned.split('\n');

  const introLines = [];
  const sections = [];
  let current = null;
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const m = !inFence && SECTION_HEAD_RE.exec(line.trim());
    if (m) {
      if (current) sections.push(current);
      const heading = (m[1] || m[2] || '').trim();
      current = { heading, kind: classifyHeading(heading), lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      introLines.push(line);
    }
  }
  if (current) sections.push(current);

  const buckets = {
    introMd: introLines.join('\n').trim(),
    principle: [],
    cheatsheet: [],
    example: [],
    compare: [],
    pitfalls: [],
    practice: [],
  };

  for (const sec of sections) {
    const body = sec.lines.join('\n').trim();
    if (!body) continue;
    // 如果首段就是“一、xxx”故事开篇且 introMd 为空，归入登场故事
    if (!buckets.introMd && sec.kind === 'principle' && buckets.principle.length === 0) {
      buckets.introMd = `### ${sec.heading}\n\n${body}`;
      continue;
    }
    buckets[sec.kind].push({ heading: sec.heading, body });
  }

  return { nickname, traits, buckets };
}

/** 速查卡 Markdown 列表 → 双列《常用操作速查表》 */
function renderCheatSheet(blocks) {
  // 如果正文已经是 Markdown 表格（如 4 列《常用操作速查表》），直接装进薄荷表头盒
  if (blocks.some((b) => /^\|.+\|$/m.test(b.body))) {
    return blocks.map((b) => `
      <div class="kb-cheat-box">
        <div class="kb-cheat-head">
          <span>${esc(b.heading || '常用操作速查表')}</span>
          <span class="mono">速查</span>
        </div>
        <div class="kb-cheat-md">${md(b.body)}</div>
      </div>`).join('');
  }
  const rows = [];
  const fallback = [];
  for (const blk of blocks) {
    const lines = blk.body.split('\n');
    for (const line of lines) {
      const m = /^\s*[-*+]\s+(.+?)\s*(?:——|--|—)\s*(.+)$/.exec(line);
      if (m) {
        rows.push({ syntax: m[1].trim(), desc: m[2].trim() });
      } else if (line.trim()) {
        fallback.push(line);
      }
    }
  }
  if (rows.length >= 2) {
    return `
      <div class="kb-cheat-box">
        <div class="kb-cheat-head">
          <span>常用写法速查表</span>
          <span class="mono">${rows.length} 条</span>
        </div>
        <div class="md-table-wrap" style="margin:0;border:none;border-radius:0">
          <table class="kb-cheat-table">
            <thead><tr><th>写法 / 关键词</th><th>说人话</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td>${md(r.syntax).replace(/^<p>|<\/p>$/g, '')}</td><td>${md(r.desc).replace(/^<p>|<\/p>$/g, '')}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }
  return blocks.map((b) => `<div class="kb-card-blue"><h3>${esc(b.heading)}</h3>${md(b.body)}</div>`).join('');
}

/** 例题小节增强：虚线题目卡 + 人话思路 + 代码 + 浅绿复杂度体检卡 */
function renderStoryExample(blk) {
  const lines = blk.body.split('\n');
  const qLines = [];
  const restLines = [];
  let inQ = true;
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inQ && !inFence && (/^\s*>\s?/.test(line) || (!line.trim() && qLines.length === 0))) {
      if (line.trim()) qLines.push(line.replace(/^\s*>\s?/, ''));
    } else {
      inQ = false;
      restLines.push(line);
    }
  }

  // 从末尾抽出「复杂度：...」独立放进薄荷体检卡
  let complexityLine = '';
  const bodyLines = [];
  let fence2 = false;
  for (const line of restLines) {
    if (/^\s*```/.test(line)) fence2 = !fence2;
    if (!fence2 && /^\s*(?:\*\*)?复杂度(?:\*\*)?[：:]/.test(line)) {
      complexityLine = line.trim().replace(/^(?:\*\*)?复杂度(?:\*\*)?[：:]\s*/, '');
    } else {
      bodyLines.push(line);
    }
  }

  return `
    <div class="kb-story-ex">
      <h3 class="kb-story-ex-title">${esc(blk.heading)}</h3>
      ${qLines.length ? `
        <div class="kb-dashed-q">
          <span class="kb-dashed-badge">虚线题目卡 · 先看清输入输出</span>
          ${md(qLines.join('\n'))}
        </div>` : ''}
      <div class="kb-story-ex-body">${md(bodyLines.join('\n'))}</div>
      ${complexityLine ? `
        <div class="kb-mint-card">
          <span class="kb-mint-tag">复杂度体检</span>
          <div>${md(complexityLine)}</div>
        </div>` : ''}
    </div>`;
}

/** 合并并去重 storyMd 里的「三个翻车现场」与 p.pitfalls[] */
function renderPitfallsCard(storyPitfallBlocks, pointPitfalls) {
  const items = [];
  for (const blk of storyPitfallBlocks) {
    const paras = blk.body.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
    for (const para of paras) {
      if (/^[-*+]\s+/.test(para)) {
        para.split('\n').forEach((l) => {
          const clean = l.replace(/^[-*+]\s+/, '').trim();
          if (clean) items.push(clean);
        });
      } else {
        items.push(para);
      }
    }
  }
  // 只有当正文里没有写翻车现场时，才用 point.pitfalls 兜底，避免同一段踩坑重复两遍
  if (!items.length && Array.isArray(pointPitfalls)) {
    for (const t of pointPitfalls) {
      if (typeof t === 'string' && t.trim()) items.push(t.trim());
    }
  }
  if (!items.length) return '';

  return `
    <div class="kb-warn-card">
      <h3 class="kb-warn-head">⚡ 踩坑警报 · 这些跤别人已经替你摔过了</h3>
      <ol class="kb-warn-list">
        ${items.map((txt, idx) => `
          <li class="kb-warn-item">
            <span class="kb-warn-no">${idx + 1}</span>
            <div class="kb-warn-body">${md(txt)}</div>
          </li>`).join('')}
      </ol>
    </div>`;
}

/** 4 阶例题答案增强：把末尾「坑：...」拆成独立玫瑰红避坑条 */
function renderExampleAnswer(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n').trim();
  const parts = text.split(/\n{2,}/);
  let pitText = '';
  if (parts.length > 1 && /^(?:\*\*)?坑(?:\*\*)?[：:]/.test(parts[parts.length - 1].trim())) {
    pitText = parts.pop().trim().replace(/^(?:\*\*)?坑(?:\*\*)?[：:]\s*/, '');
  }
  const mainHtml = md(parts.join('\n\n'));
  const pitHtml = pitText
    ? `<div class="kb-ex-pit"><span class="kb-ex-pit-tag">避坑</span><div>${md(pitText)}</div></div>`
    : '';
  return mainHtml + pitHtml;
}

const STEP_META = [
  { cls: 'is-s1', badge: '① 热身' },
  { cls: 'is-s2', badge: '② 探雷' },
  { cls: 'is-s3', badge: '③ 排雷' },
  { cls: 'is-s4', badge: '④ 进阶' },
];

/* 零号悄悄说（创意 25）：按 slug 配一句，只放在「严谨定义」正文末尾。 */
const KB_PSST = {
  'why-main': 'main 只是入口的名字，程序总得从某一行开始跑。',
  variable: '变量像贴了标签的盒子，标签写什么，以后就只能往里放什么。',
  'io-dialogue': 'cin 和 cout 是两条水管，一条往里灌，一条往外放。',
  'div-mod': '整除会直接把小数那一截扔掉，取余留的正是被扔掉的那截。',
  'if-fork': 'if 不是在判对错，它只是帮你挑一条路走。',
  'for-loop': '循环最容易把人自己绕进去，写之前先想清楚从哪开始、在哪停。',
  'zero-index': '从 0 开始数不是为难你，是让第一格的偏移量刚好等于 0。',
  array: '数组像一排连号的储物柜，柜门编号从 0 开始。',
  function: '函数就是给一段活儿起个名字，叫一次干一次。',
  recursion: '递归得先想好什么时候不再往下叫，不然它会一直往下钻。',
  'base-case': '递出去的出口比递归本身更要紧，先写出口，再写往里走。',
  sorting: '排序是把乱糟糟的一堆按大小排好，排好之后很多事才好办。',
  'binary-search': '二分每次砍掉一半，所以它才快得有点离谱。',
  'prefix-sum': '前缀和是提前把前面的账记下来，用的时候一减就有。',
  stack: '栈只有一个口，后进去的那位先出来。',
  queue: '队列两头开口，先进去的那位先走。',
  graph: '图只是点和线的集合，名字听着吓人，内容很朴素。',
  bfs: '广搜像水波，一圈一圈往外扩，先近后远。',
  dp: '动态规划是把小问题的答案先攒着，大问题直接拿来用。',
};

const KB_BOOT = {
  'for-loop': '> 零号 v1.0 已上线，这章它绕了 8 圈。',
  'io-dialogue': '> 零号 v1.0 已上线，这章它先去跟 cin 打了个招呼。',
  array: '> 零号 v1.0 已上线，这章它从第 0 格开始数。',
  recursion: '> 零号 v1.0 已上线，这章它已经钻到底了。',
  sorting: '> 零号 v1.0 已上线，这章它把数字排好了队。',
};

/* ------------------------------------------------------------ 列表页 */

export async function renderKnowledge(view) {
  view.classList.remove('is-wide');
  view.innerHTML = '<div class="panel panel-notch" style="padding:24px"><p class="page-sub">正在翻开书…</p></div>';

  const mySeq = view.dataset.renderSeq;
  const subj = (window.CQSubject && window.CQSubject.get) ? window.CQSubject.get() : 'cpp';
  const reqSubj = subj === 'python' ? 'python' : 'cpp';
  const data = await api.get(`/api/knowledge?subject=${encodeURIComponent(reqSubj)}`);
  if (view.dataset.renderSeq !== mySeq) return () => {};
  const modules = data.modules || [];
  const stats = data.stats || { total: 0, read: 0 };

  const BM_KEY = 'cq:kb:bookmarks:v1';
  const LEGACY_BM_KEY = 'cq:read:bookmarks';
  let bmSet = new Set();
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_BM_KEY) || '[]');
    if (Array.isArray(legacy)) legacy.forEach((s) => { if (s) bmSet.add(String(s)); });
  } catch {}
  try {
    const cur = JSON.parse(localStorage.getItem(BM_KEY) || '[]');
    if (Array.isArray(cur)) cur.forEach((s) => { if (s) bmSet.add(String(s)); });
  } catch {}
  let savedOpenMods = null;
  try {
    const raw = sessionStorage.getItem('cq:kb:openmods');
    if (raw) savedOpenMods = new Set(JSON.parse(raw));
  } catch {}

  const moduleHtml = modules.map((mod, mIdx) => {
    const dispNo = String(mIdx + 1).padStart(2, '0');
    const cards = mod.points.map((p) => {
      const searchVal = `${p.title || ''} ${p.hook || ''} ${mod.title || ''} ${p.slug || ''}`.toLowerCase();
      const tagHtml = p.kind === 'angle'
        ? '<span class="kb-card-tag">换个讲法</span>'
        : (p.kind === 'solving' ? '<span class="kb-card-tag is-solving">解题思路</span>' : '');
      return `
      <a class="kb-card${p.read ? ' is-read' : ''}" href="#/knowledge/${esc(p.slug)}" data-slug="${esc(p.slug)}" data-read="${p.read ? '1' : '0'}" data-bm="${bmSet.has(p.slug) ? '1' : '0'}" data-search="${esc(searchVal)}">
        <span class="kb-card-mark" aria-hidden="true">${p.read ? '✓' : '○'}</span>
        ${tagHtml}
        <span class="kb-card-title">${esc(p.title)}</span>
        <span class="kb-card-hook">${mdInline(p.hook || '')}</span>
        <span class="kb-card-meta">${p.estimatedMinutes || 4} 分钟</span>
      </a>`;
    }).join('');

    const readCount = mod.points.filter((p) => p.read).length;
    const isCollapsed = savedOpenMods ? !savedOpenMods.has(String(mod.orderIndex)) : mIdx >= 2;

    return `
      <section class="kb-module${isCollapsed ? ' is-collapsed' : ''}" id="kb-mod-${mod.orderIndex}" data-mod="${mod.orderIndex}">
        <header class="kb-module-head">
          <span class="kb-module-no mono">${dispNo}</span>
          <h2 class="kb-module-title">${esc(mod.title)}</h2>
          <span class="kb-module-count mono">${readCount}/${mod.points.length}</span>
          <button type="button" class="kb-module-fold" aria-expanded="${isCollapsed ? 'false' : 'true'}">${isCollapsed ? '展开' : '收起'}</button>
        </header>
        ${mod.summary ? `<p class="kb-module-sum">${esc(mod.summary)}</p>` : ''}
        <div class="kb-cards">${cards}</div>
      </section>`;
  }).join('');

  const tocHtml = modules.map((mod, mIdx) => {
    const read = mod.points.filter((p) => p.read).length;
    const done = read >= mod.points.length && mod.points.length > 0;
    const pct = mod.points.length ? Math.round((read / mod.points.length) * 100) : 0;
    return `<a class="kb-toc-item${done ? ' is-done' : ''}" href="#/knowledge"
      data-jump="${mod.orderIndex}" data-mod="${mod.orderIndex}" title="${esc(mod.title)}">
      <span class="kb-toc-dot" aria-hidden="true"></span>
      <span class="kb-toc-no mono">${String(mIdx + 1).padStart(2, '0')}</span>
      <span class="kb-toc-name">${esc(mod.title)}</span>
      <span class="kb-toc-count mono">${read}/${mod.points.length}</span>
      <span class="kb-toc-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </a>`;
  }).join('');

  view.classList.add('is-shelf');
  view.innerHTML = `
    <div class="kb-shelf rise">
      <aside class="kb-toc" aria-label="知识库目录">
        <div class="kb-toc-head">
          <b>目录</b>
          <span class="kb-toc-total mono">${stats.read}/${stats.total}</span>
        </div>
        <nav class="kb-toc-list">${tocHtml}</nav>
        <a class="kb-toc-top" href="#/knowledge" data-jump="top">回到顶部 ↑</a>
      </aside>

      <div class="kb-page" id="kb-top">
      <header class="kb-hero">
        <span class="auth-kicker">${reqSubj === 'python' ? 'PYTHON KNOWLEDGE BASE · 自学讲义' : 'KNOWLEDGE BASE · 自学漫画讲义'}</span>
        <h1 class="page-title">${reqSubj === 'python' ? 'Python 零基础到进阶' : '先听故事，再动手'}</h1>
        <p class="page-sub">
          ${reqSubj === 'python'
            ? '首批精选 4 大模块 8 篇五步讲义，覆盖输入输出、整除取余、分支逻辑、循环拆位、列表字符串与自定义函数。'
            : '每篇都按「① 登场看懂 → ② 原理速查 → ③ 精讲例题 → ④ 踩坑警报 → ⑤ 爬楼梯练手」五步排好，零基础也能照着一步步自学通关。'}
        </p>
        <p class="kb-progress mono">已读 ${stats.read} / ${stats.total}</p>
        <div class="kb-filter-bar" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px">
          <label class="kb-search" style="margin:0"><span>找一篇</span><input id="kbSearch" type="search" placeholder="题名 / 关键词" autocomplete="off"></label>
          <div class="seg" role="group" aria-label="知识库筛选" data-kb-filters>
            <button type="button" data-kb-flt="all" aria-pressed="true" class="active">全部</button>
            <button type="button" data-kb-flt="unread" aria-pressed="false">只看未读</button>
            <button type="button" data-kb-flt="bm" aria-pressed="false">★ 收藏 (${bmSet.size})</button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm kb-fold-all" data-kb-fold-all>展开全部模块</button>
        </div>
      </header>
      ${readResumeBarHtml()}
      ${modules.length ? moduleHtml : '<p class="page-sub">知识库还没有内容。</p>'}
      </div>
    </div>`;

  const tocBox = view.querySelector('.kb-toc');
  let lockUntil = 0;
  const onTocClick = (e) => {
    const link = e.target.closest('[data-jump]');
    if (!link || !tocBox || !tocBox.contains(link)) return;
    e.preventDefault();
    const key = link.dataset.jump;
    if (key === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const sec = view.querySelector(`.kb-module[data-mod="${key}"]`);
    if (!sec || sec.hidden) return;
    if (sec.classList.contains('is-collapsed')) {
      sec.classList.remove('is-collapsed');
      const fb = sec.querySelector('.kb-module-fold');
      if (fb) { fb.textContent = '收起'; fb.setAttribute('aria-expanded', 'true'); }
    }
    const gap = (document.querySelector('.topbar')?.offsetHeight || 84) + 16;
    const target = () => sec.getBoundingClientRect().top + window.scrollY - gap;

    lockUntil = Date.now() + 1600;
    window.scrollTo({ top: Math.max(0, target()), behavior: 'smooth' });

    const fix = () => {
      const d = sec.getBoundingClientRect().top - gap;
      if (Math.abs(d) > 8) window.scrollBy({ top: d, behavior: 'auto' });
    };
    setTimeout(fix, 420);
    setTimeout(fix, 900);

    tocBox.querySelectorAll('.kb-toc-item').forEach((a) => a.classList.toggle('is-current', a === link));
  };
  if (tocBox) tocBox.addEventListener('click', onTocClick);

  const saveOpenMods = () => {
    try {
      const openIds = [...view.querySelectorAll('.kb-module:not(.is-collapsed)')].map((m) => String(m.dataset.mod));
      sessionStorage.setItem('cq:kb:openmods', JSON.stringify(openIds));
    } catch {}
  };
  let allOpen = false;
  let kbFlt = 'all';
  const onFold = (e) => {
    const fltBtn = e.target.closest('[data-kb-flt]');
    if (fltBtn) {
      kbFlt = fltBtn.dataset.kbFlt || 'all';
      view.querySelectorAll('[data-kb-flt]').forEach((b) => {
        const on = b === fltBtn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      onSearch();
      return;
    }
    const all = e.target.closest('[data-kb-fold-all]');
    if (all) {
      allOpen = !allOpen;
      view.querySelectorAll('.kb-module').forEach((mod) => {
        mod.classList.toggle('is-collapsed', !allOpen);
        const b = mod.querySelector('.kb-module-fold');
        if (b) { b.textContent = allOpen ? '收起' : '展开'; b.setAttribute('aria-expanded', String(allOpen)); }
      });
      all.textContent = allOpen ? '收起全部模块' : '展开全部模块';
      saveOpenMods();
      return;
    }
    const btn = e.target.closest('.kb-module-fold');
    if (!btn) return;
    const mod = btn.closest('.kb-module');
    if (!mod) return;
    const collapsed = mod.classList.toggle('is-collapsed');
    btn.textContent = collapsed ? '展开' : '收起';
    btn.setAttribute('aria-expanded', String(!collapsed));
    saveOpenMods();
  };
  view.addEventListener('click', onFold);

  const kbSearch = view.querySelector('#kbSearch');
  let kbEmptyEl = null;
  let preSearchCollapsed = null;
  const onSearch = () => {
    const q = (kbSearch.value || '').trim().toLowerCase();
    const activeFilter = !!q || kbFlt !== 'all';
    if (activeFilter && !preSearchCollapsed) {
      preSearchCollapsed = new Map([...view.querySelectorAll('.kb-module')].map((m) => [m.dataset.mod, m.classList.contains('is-collapsed')]));
    }
    let totalHit = 0;
    view.querySelectorAll('.kb-module').forEach((mod) => {
      let n = 0;
      mod.querySelectorAll('.kb-card').forEach((card) => {
        const hay = card.dataset.search || card.textContent.toLowerCase();
        const textOk = !q || hay.includes(q);
        const fltOk = kbFlt === 'all' || (kbFlt === 'unread' ? card.dataset.read !== '1' : card.dataset.bm === '1');
        const show = textOk && fltOk;
        card.hidden = !show;
        if (show) n += 1;
      });
      mod.hidden = activeFilter && n === 0;
      if (activeFilter && n) mod.classList.remove('is-collapsed');
      else if (!activeFilter && preSearchCollapsed && preSearchCollapsed.has(mod.dataset.mod)) {
        const was = preSearchCollapsed.get(mod.dataset.mod);
        mod.classList.toggle('is-collapsed', was);
        const fb = mod.querySelector('.kb-module-fold');
        if (fb) { fb.textContent = was ? '展开' : '收起'; fb.setAttribute('aria-expanded', String(!was)); }
      }
      totalHit += n;
      const tocLink = tocBox && tocBox.querySelector(`.kb-toc-item[data-mod="${mod.dataset.mod}"]`);
      if (tocLink) tocLink.hidden = activeFilter && n === 0;
    });
    if (!activeFilter) preSearchCollapsed = null;
    if (!kbEmptyEl) {
      kbEmptyEl = document.createElement('div');
      kbEmptyEl.className = 'empty';
      kbEmptyEl.hidden = true;
      kbEmptyEl.innerHTML = '<strong>没找到相关故事</strong><span>换个关键词或切回「全部」查看全部 18 个模块</span><p style="margin-top:12px"><button type="button" class="btn btn-ghost btn-sm" data-kb-clear>恢复全部</button></p>';
      kbEmptyEl.addEventListener('click', (e) => {
        if (!e.target.closest('[data-kb-clear]')) return;
        kbSearch.value = '';
        kbFlt = 'all';
        view.querySelectorAll('[data-kb-flt]').forEach((b) => {
          const on = b.dataset.kbFlt === 'all';
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        onSearch();
        kbSearch.focus();
      });
      const pageEl = view.querySelector('.kb-page') || view;
      pageEl.appendChild(kbEmptyEl);
    }
    kbEmptyEl.hidden = !activeFilter || totalHit > 0;
  };
  if (kbSearch) kbSearch.addEventListener('input', onSearch);

  const sections = [...view.querySelectorAll('.kb-module')];
  const items = new Map([...view.querySelectorAll('.kb-toc-item')].map((a) => [a.dataset.mod, a]));
  if (sections.length) {
    const firstItem = items.get(sections[0].dataset.mod);
    if (firstItem) firstItem.classList.add('is-current');
  }
  let io = null;
  if ('IntersectionObserver' in window && sections.length) {
    io = new IntersectionObserver((entries) => {
      if (Date.now() < lockUntil) return;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const mod = en.target.dataset.mod;
        items.forEach((a) => a.classList.remove('is-current'));
        const cur = items.get(mod);
        if (cur) {
          cur.classList.add('is-current');
          try { cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
        }
      }
    }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
    sections.forEach((sec) => io.observe(sec));
  }

  return () => {
    view.removeEventListener('click', onFold);
    if (kbSearch) kbSearch.removeEventListener('input', onSearch);
    if (io) io.disconnect();
    if (tocBox) tocBox.removeEventListener('click', onTocClick);
    view.classList.remove('is-reading', 'is-shelf');
  };
}

/* ------------------------------------------------------------ 故事页（五步漫画自学讲义） */

export async function renderKnowledgePoint(view, slug) {
  view.classList.remove('is-wide');
  view.classList.add('is-reading');
  view.innerHTML = '<div class="panel panel-notch" style="padding:24px"><p class="page-sub">正在加载这一篇…</p></div>';

  const mySeq = view.dataset.renderSeq;
  let data;
  try {
    data = await api.get(`/api/knowledge/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (view.dataset.renderSeq !== mySeq) return () => {};
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:28px;max-width:560px;margin:40px auto">
        <h1 class="page-title">找不到这一篇</h1>
        <p class="page-sub">${esc(err && err.message ? err.message : '这篇故事可能已经下线了')}</p>
        <p style="margin-top:18px"><a class="btn btn-primary" href="#/knowledge">回知识库</a></p>
      </div>`;
    return () => {};
  }
  if (view.dataset.renderSeq !== mySeq) return () => {};

  const p = data.point || {};
  const mod = data.module || {};
  const levels = data.relatedLevels || [];

  const hb = parseHandbook(p);
  const examples = Array.isArray(p.examples) ? p.examples.filter((x) => x && x.q && x.a) : [];
  const notes = Array.isArray(p.notes) ? p.notes.filter((x) => typeof x === 'string' && x.trim()) : [];

  const hasStage2 = hb.buckets.principle.length || hb.buckets.cheatsheet.length || (p.conceptMd && p.conceptMd.trim()) || p.codeSample;
  const hasStage3 = hb.buckets.example.length > 0;
  const pitfallsHtml = renderPitfallsCard(hb.buckets.pitfalls, p.pitfalls);
  const hasStage4 = hb.buckets.compare.length > 0 || !!pitfallsHtml;
  const hasStage5 = examples.length > 0 || hb.buckets.practice.length > 0 || notes.length > 0 || levels.length > 0;

  const stepNavItems = [
    { id: 'kb-s1', no: '1', label: '登场看懂', show: true },
    { id: 'kb-s2', no: '2', label: '原理速查', show: !!hasStage2 },
    { id: 'kb-s3', no: '3', label: '精讲例题', show: !!hasStage3 },
    { id: 'kb-s4', no: '4', label: '避坑选型', show: !!hasStage4 },
    { id: 'kb-s5', no: '5', label: '爬楼梯练手', show: !!hasStage5 },
  ].filter((x) => x.show);

  const topNotes = notes.slice(0, 4);
  const moreNotes = notes.slice(4);

  const estMins = Math.max(Number(p.estimatedMinutes) || 4, Math.round((String(p.storyMd || '').length + JSON.stringify(p.examples || []).length) / 550));

  view.innerHTML = `
    <article class="kb-read rise" data-est-mins="${estMins}" data-glass data-gk-variant="panel" data-gk-radius="44" data-gk-order="6">
      <a class="kb-back" href="#/knowledge">← 回知识库</a>
      ${data.counterpart && data.counterpart.slug ? `<a class="btn btn-ghost btn-sm" style="margin-left:8px" href="#/knowledge/${esc(data.counterpart.slug)}">对照看 ${data.counterpart.subject === 'python' ? 'Python' : 'C++'} 版：${esc(data.counterpart.title)} →</a>` : ''}
      <div class="kb-read-meter" data-kb-meter role="progressbar" aria-label="本篇阅读进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <i></i><b>0%</b>
      </div>

      <header class="kb-read-head">
        <span class="kb-read-module mono">${esc(mod.title || '')}</span>
        <h1 class="kb-read-title">${esc(p.title || '')}</h1>
        <span class="kb-read-meta mono">预计 ${estMins} 分钟自学 · 共 ${stepNavItems.length} 步</span>
        <div class="kb-skins" role="group" aria-label="阅读皮肤">
          <span class="tone-chip" data-kb-tone aria-hidden="true">学长陪读中</span>
          <span class="kb-skins-label">纸色</span>
          <button type="button" data-kb-skin="auto" aria-pressed="true">跟随皮肤</button>
          <button type="button" data-kb-skin="paper" aria-pressed="false">纸页</button>
          <button type="button" data-kb-skin="green" aria-pressed="false">护眼</button>
          <button type="button" data-kb-skin="night" aria-pressed="false">夜读</button>
          <button type="button" data-kb-skin="term" aria-pressed="false">终端</button>
          <button type="button" data-kb-skin="mono" aria-pressed="false">高对比</button>
          <button type="button" data-kb-skin="matrix" aria-pressed="false">代码雨</button>
        </div>
      </header>

      <nav class="kb-step-nav" aria-label="五步自学路径">
        ${stepNavItems.map((s, idx) => `
          <button type="button" class="kb-step-pill${idx === 0 ? ' is-active' : ''}" data-step-jump="${s.id}">
            <i>${s.no}</i><span>${s.label}</span>
          </button>`).join('')}
      </nav>

      <div class="kb-story">
        <!-- ① 登场 · 一句话看懂 -->
        <section class="kb-stage" id="kb-s1">
          <div class="kb-stage-head">
            <span class="kb-stage-no">01</span>
            <h2 class="kb-stage-title">登场 · 先看人设与故事</h2>
            <span class="kb-stage-sub">生活类比</span>
          </div>

          ${(hb.nickname || hb.traits.length) ? `
          <div class="kb-persona-card">
            ${hb.nickname ? `<div class="kb-persona-nick"><span class="kb-persona-badge">外号</span><span>${esc(hb.nickname)}</span></div>` : ''}
            ${hb.traits.length ? `<div class="kb-trait-pills">${hb.traits.map((t) => `<span class="kb-trait-pill">${esc(t)}</span>`).join('')}</div>` : ''}
          </div>` : ''}

          ${p.hook ? `
          <div class="kb-sticky-note">
            <span class="kb-sticky-label">📌 一句话记住它</span>
            <p class="kb-sticky-text">${mdInline(p.hook)}</p>
          </div>` : ''}

          ${hb.buckets.introMd ? `<div class="kb-intro-body">${md(hb.buckets.introMd)}</div>` : ''}
        </section>

        <!-- ② 掀开盖子看原理 + 操作速查表 -->
        ${hasStage2 ? `
        <section class="kb-stage" id="kb-s2">
          <div class="kb-stage-head">
            <span class="kb-stage-no">02</span>
            <h2 class="kb-stage-title">掀开盖子看原理 &amp; 速查表</h2>
            <span class="kb-stage-sub">翻成人话</span>
          </div>

          ${hb.buckets.principle.map((b) => `
            <div class="kb-card-blue">
              <h3>${esc(b.heading)}</h3>
              ${md(b.body)}
            </div>`).join('')}

          ${hb.buckets.cheatsheet.length ? renderCheatSheet(hb.buckets.cheatsheet) : ''}

          ${KB_VISUAL_MAP[slug] ? `
          <div class="kb-vis-card" id="kbVisCard" tabindex="0" aria-label="本节互动算法步进动画">
            <div class="kb-vis-head">
              <h3 class="kb-vis-title">
                <span>🎬 动态演示</span>
                <span class="kb-vis-badge">可单步操作</span>
                <span id="kbVisName" class="kb-vis-hint"></span>
              </h3>
              <div class="kb-vis-actions">
                <span class="kb-vis-hint">支持 ← / → 键单步</span>
                <button type="button" class="btn btn-ghost btn-sm" id="kbVisFsBtn">全屏投屏</button>
              </div>
            </div>
            <div class="kb-vis-host" id="kbVisHost"><p class="kb-vis-hint">正在载入本节步进动画…</p></div>
          </div>` : ''}

          ${p.conceptMd && p.conceptMd.trim()
            ? `<details class="kb-details">
              <summary>严谨定义（考纲版，想深究再展开）</summary>
              <div class="kb-details-body" data-kb-concept>${md(p.conceptMd)}</div>
            </details>` : ''}

          ${p.codeSample ? `
          <details class="kb-details">
            <summary>完整可运行演示代码（带逐行注释）</summary>
            <div class="kb-details-body">${md('```' + ((p.subject === 'python' || mod.subject === 'python') ? 'python' : 'cpp') + '\n' + p.codeSample + '\n```')}</div>
          </details>` : ''}
        </section>` : ''}

        <!-- ③ 手把手例题精讲 -->
        ${hasStage3 ? `
        <section class="kb-stage" id="kb-s3">
          <div class="kb-stage-head">
            <span class="kb-stage-no">03</span>
            <h2 class="kb-stage-title">手把手例题精讲</h2>
            <span class="kb-stage-sub">先想人话再写码</span>
          </div>
          ${hb.buckets.example.map((b) => renderStoryExample(b)).join('')}
        </section>` : ''}

        <!-- ④ 选型对比 & 翻车踩坑警报 -->
        ${hasStage4 ? `
        <section class="kb-stage" id="kb-s4">
          <div class="kb-stage-head">
            <span class="kb-stage-no">04</span>
            <h2 class="kb-stage-title">什么时候用它 &amp; 翻车警报</h2>
            <span class="kb-stage-sub">避坑指南</span>
          </div>
          ${hb.buckets.compare.map((b) => `
            <div class="kb-compare-card">
              <h3>🧭 ${esc(b.heading)}</h3>
              ${md(b.body)}
            </div>`).join('')}
          ${pitfallsHtml}
        </section>` : ''}
      </div>

      <!-- ⑤ 爬楼梯练手 + 考场口袋本 + 去刷题 -->
      ${hasStage5 ? `
      <section class="kb-stage" id="kb-s5">
        <div class="kb-stage-head">
          <span class="kb-stage-no">05</span>
          <h2 class="kb-stage-title">课后练手 · 爬楼梯自测</h2>
          <span class="kb-stage-sub">${examples.length} 阶递进</span>
        </div>

        ${hb.buckets.practice.map((b) => `
          <div class="kb-sticky-note">
            <span class="kb-sticky-label">🎯 动手热身</span>
            <div class="kb-sticky-text" style="font-weight:500">${md(b.body)}</div>
          </div>`).join('')}

        ${examples.length ? `
        <div class="kb-examples" aria-label="配套例题">
          <p class="kb-sec-sub">从热身模板到边界探雷、找错排雷、实战变形，先自己想 1 分钟再点开「看思路与代码」。</p>
          ${examples.map((ex, k) => {
            const st = STEP_META[k] || { cls: 'is-s4', badge: `例 ${k + 1}` };
            return `
            <article class="kb-ex">
              <div class="kb-ex-head">
                <span class="kb-ex-step ${st.cls}">${st.badge}${ex.tag ? ` · ${esc(ex.tag)}` : ''}</span>
                <span class="kb-ex-no mono">第 ${k + 1} 阶</span>
              </div>
              <div class="kb-ex-q">${renderQuestion(ex.q || '')}</div>
              <details class="kb-ex-sol">
                <summary><span class="sol-closed">展开人话思路、代码与避坑提示</span><span class="sol-open">收起思路与代码</span></summary>
                <div class="kb-ex-a">${renderExampleAnswer(ex.a || '')}</div>
              </details>
            </article>`;
          }).join('')}
        </div>` : ''}

        ${notes.length ? `
        <section class="kb-notes" aria-label="考场速查口袋本">
          <div class="kb-sec-head">
            <h2>考场速查口袋本</h2>
            <span class="kb-sec-count mono">精选 ${topNotes.length} / 共 ${notes.length} 条</span>
          </div>
          <p class="kb-sec-sub">做题卡壳时直接对照这几条核心口诀，不用重翻全文。</p>
          <div class="kb-pocket-grid">
            ${topNotes.map((n, idx) => `
              <div class="kb-pocket-item">
                <span class="kb-pocket-no">${idx + 1}</span>
                <div>${md(String(n).replace(/^\s*\d+[.)、]\s*/, ""))}</div>
              </div>`).join('')}
          </div>
          ${moreNotes.length ? `
          <details class="kb-details">
            <summary>展开其余 ${moreNotes.length} 条进阶考场口诀</summary>
            <div class="kb-details-body">
              <ol class="kb-note-list" start="${topNotes.length + 1}">
                ${moreNotes.map((n) => `<li>${md(String(n))}</li>`).join('')}
              </ol>
            </div>
          </details>` : ''}
        </section>` : ''}

        <section class="kb-quiz-card" id="kbSelfQuiz" hidden aria-label="防走神随堂小测">
          <div class="kb-quiz-head">
            <h3>✅ 2 分钟防走神随堂小测</h3>
            <span class="kb-quiz-score" id="kbQuizScore">概念自检 · 读完即测</span>
          </div>
          <div class="kb-quiz-list" id="kbQuizList"></div>
        </section>
      </section>` : ''}

      <footer class="kb-read-foot">
        ${levels.length
          ? levels.map((lv) => {
              const short = String(lv.title || '').replace(/^[^：:]*[：:]\s*/, '').slice(0, 16);
              return `<a class="btn ${lv.passed ? 'btn-ghost' : 'btn-primary'} btn-block" style="margin-bottom:8px"
                 href="#/level/${esc(lv.slug)}" title="${esc(lv.title)}">${lv.passed ? '✓ 再练 · ' : '去实战闯关 · '}${esc(short)}</a>`;
            }).join('')
          : '<p class="page-sub">这一篇暂时没有配套关卡。</p>'}
      </footer>

      <nav class="kb-pager" aria-label="上一篇下一篇">
        ${(() => {
          const sibs = Array.isArray(data.siblings) ? data.siblings : [];
          const cross = data.crossNav || {};
          const cur = sibs.findIndex((s) => s.slug === slug);
          const prev = cur > 0 ? sibs[cur - 1] : null;
          const next = cur >= 0 && cur < sibs.length - 1 ? sibs[cur + 1] : null;
          const tag = (s) => (s && s.is_read ? ' ✓' : '');
          const prevEl = prev
            ? `<a class="kb-pager-link" href="#/knowledge/${esc(prev.slug)}"><span class="kb-pager-dir">上一篇</span><span class="kb-pager-title">${esc(prev.title)}${tag(prev)}</span></a>`
            : (cross.prev
              ? `<a class="kb-pager-link" href="#/knowledge/${esc(cross.prev.slug)}"><span class="kb-pager-dir">上一模块 · ${esc(cross.prev.moduleTitle || '')}</span><span class="kb-pager-title">${esc(cross.prev.title)}</span></a>`
              : '<span class="kb-pager-link is-empty"></span>');
          const nextEl = next
            ? `<a class="kb-pager-link is-next" href="#/knowledge/${esc(next.slug)}"><span class="kb-pager-dir">下一篇</span><span class="kb-pager-title">${esc(next.title)}${tag(next)}</span></a>`
            : (cross.next
              ? `<a class="kb-pager-link is-next" href="#/knowledge/${esc(cross.next.slug)}"><span class="kb-pager-dir">下一模块 · ${esc(cross.next.moduleTitle || '')}</span><span class="kb-pager-title">${esc(cross.next.title)}</span></a>`
              : '<span class="kb-pager-link is-empty"></span>');
          return prevEl + nextEl;
        })()}
      </nav>
    </article>`;

  // 记录「继续上次学习」位置
  saveResumePoint(slug, p.title, mod.title);

  // 原位挂载对应算法步进可视化（懒加载，不拖慢首屏）
  let visCleanup = null;
  let onVisKey = null;
  const visId = KB_VISUAL_MAP[slug];
  const visCard = view.querySelector('#kbVisCard');
  const visHost = view.querySelector('#kbVisHost');
  const visFsBtn = view.querySelector('#kbVisFsBtn');
  if (visId && visCard && visHost) {
    loadVisualEngine()
      .then((tools) => {
        if (view.dataset.renderSeq !== mySeq || !visHost.isConnected) return;
        const tool = (tools || []).find((t) => t && t.id === visId);
        if (!tool || typeof tool.render !== 'function') {
          visCard.hidden = true;
          return;
        }
        const nameEl = view.querySelector('#kbVisName');
        if (nameEl && tool.label) nameEl.textContent = tool.label;
        visHost.innerHTML = '';
        const kit = {
          copy: (txt, msg) => {
            if (navigator.clipboard && window.isSecureContext) {
              navigator.clipboard.writeText(String(txt || '')).then(() => toast(msg || '已复制', 'ok')).catch(() => {});
            }
          },
          toast: (msg) => toast(msg),
        };
        const c = tool.render(visHost, kit);
        if (typeof c === 'function') visCleanup = c;
      })
      .catch(() => {
        if (visHost.isConnected) visHost.innerHTML = '<p class="kb-vis-hint">动画模块暂未加载，可在右上角「工具箱 → 可视化」里打开。</p>';
      });

    if (visFsBtn) {
      visFsBtn.addEventListener('click', () => {
        const fs = visCard.classList.toggle('is-fullscreen');
        visFsBtn.textContent = fs ? '退出全屏 (Esc)' : '全屏投屏';
        if (fs) visCard.focus({ preventScroll: true });
      });
    }

    onVisKey = (e) => {
      const tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const active = visCard.classList.contains('is-fullscreen') || visCard.contains(document.activeElement);
      if (!active) return;
      if (e.key === 'Escape' && visCard.classList.contains('is-fullscreen')) {
        e.preventDefault();
        visCard.classList.remove('is-fullscreen');
        if (visFsBtn) visFsBtn.textContent = '全屏投屏';
        return;
      }
      if (e.key === 'ArrowRight') {
        const btn = visCard.querySelector('[data-vp="next"]');
        if (btn) { e.preventDefault(); btn.click(); }
      } else if (e.key === 'ArrowLeft') {
        const btn = visCard.querySelector('[data-vp="prev"]');
        if (btn) { e.preventDefault(); btn.click(); }
      } else if (e.key === ' ') {
        const btn = visCard.querySelector('[data-vp="play"]');
        if (btn) { e.preventDefault(); btn.click(); }
      }
    };
    window.addEventListener('keydown', onVisKey);
  }

  // 异步载入本篇「2 分钟防走神随堂小测」（3 题）
  const quizCard = view.querySelector('#kbSelfQuiz');
  const quizListEl = view.querySelector('#kbQuizList');
  const quizScoreEl = view.querySelector('#kbQuizScore');
  if (quizCard && quizListEl) {
    api.get(`/api/knowledge/${encodeURIComponent(slug)}/quizzes`, { slowNotice: false })
      .then((res) => {
        if (view.dataset.renderSeq !== mySeq || !quizCard.isConnected) return;
        const list = (res && Array.isArray(res.quizzes)) ? res.quizzes : [];
        if (!list.length) return;
        quizCard.hidden = false;
        const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
        const answered = new Map();
        const prevDone = (() => { try { return localStorage.getItem(KB_QUIZ_DONE_PREFIX + slug) === '1'; } catch { return false; } })();
        if (prevDone && quizScoreEl) {
          quizScoreEl.textContent = '已通关本节随堂自检 ✓';
          quizScoreEl.classList.add('is-all-ok');
        }
        quizListEl.innerHTML = list.map((q, qi) => `
          <div class="kb-quiz-item" data-qid="${esc(q.id)}">
            <p class="kb-quiz-q">${qi + 1}. ${esc(q.question)}</p>
            <div class="kb-quiz-opts">
              ${(q.options || []).map((opt, oi) => `
                <button type="button" class="kb-quiz-opt" data-qopt="${oi}">
                  <span class="kb-quiz-opt-key">${LETTERS[oi] || oi}</span>
                  <span>${esc(opt)}</span>
                </button>`).join('')}
            </div>
            <p class="kb-quiz-exp" data-qexp hidden></p>
          </div>`).join('');

        quizListEl.addEventListener('click', async (ev) => {
          const btn = ev.target.closest('[data-qopt]');
          if (!btn) return;
          const item = btn.closest('[data-qid]');
          if (!item || item.dataset.locked === '1') return;
          const qid = item.dataset.qid;
          const choice = Number(btn.dataset.qopt);
          item.dataset.locked = '1';
          try {
            const chk = await api.post(`/api/knowledge/${encodeURIComponent(slug)}/quizzes/check`, { quizId: qid, choice }, { slowNotice: false });
            const opts = item.querySelectorAll('[data-qopt]');
            opts.forEach((b) => {
              const idx = Number(b.dataset.qopt);
              if (idx === chk.answer) b.classList.add('is-right');
              else if (idx === choice && !chk.correct) b.classList.add('is-wrong');
            });
            const expEl = item.querySelector('[data-qexp]');
            if (expEl) {
              expEl.textContent = `${chk.correct ? '✓ 回答正确！' : `✗ 正确答案是 ${LETTERS[chk.answer] || chk.answer}。`}${chk.explanation ? ' ' + chk.explanation : ''}`;
              expEl.hidden = false;
            }
            answered.set(qid, Boolean(chk.correct));
            const rightCnt = [...answered.values()].filter(Boolean).length;
            if (quizScoreEl) {
              if (answered.size >= list.length && rightCnt === list.length) {
                quizScoreEl.textContent = `全部答对 ${rightCnt}/${list.length} ✓`;
                quizScoreEl.classList.add('is-all-ok');
                try { localStorage.setItem(KB_QUIZ_DONE_PREFIX + slug, '1'); } catch {}
                markRead();
              } else {
                quizScoreEl.textContent = `已答 ${answered.size}/${list.length} · 正确 ${rightCnt}`;
                quizScoreEl.classList.remove('is-all-ok');
              }
            }
          } catch {
            item.dataset.locked = '0';
            toast('校验失败，请重试', 'warn');
          }
        });
      })
      .catch(() => {});
  }

  // 延迟 4 秒再标已读，避免学生误触 1 秒退出就误标已读
  let readMarked = false;
  const markRead = () => {
    if (readMarked) return;
    readMarked = true;
    api.post(`/api/knowledge/${encodeURIComponent(slug)}/read`, {}, { slowNotice: false }).catch(() => {});
  };
  const readTimer = setTimeout(markRead, 4000);

  // 五步导航点击跳转
  const stepNav = view.querySelector('.kb-step-nav');
  const onStepClick = (e) => {
    const btn = e.target.closest('[data-step-jump]');
    if (!btn) return;
    const target = view.querySelector(`#${btn.dataset.stepJump}`);
    if (!target) return;
    stepNav.querySelectorAll('.kb-step-pill').forEach((b) => b.classList.toggle('is-active', b === btn));
    const gap = (document.querySelector('.topbar')?.offsetHeight || 84) + 18;
    const y = target.getBoundingClientRect().top + window.scrollY - gap;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  };
  if (stepNav) stepNav.addEventListener('click', onStepClick);

  /* 图片懒加载 + alt 兜底；macOS 三点代码块工具条（复制 / 超过 22 行折叠） */
  const articleEl = view.querySelector('.kb-read');
  if (articleEl) {
    articleEl.querySelectorAll('img').forEach((img) => {
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      if (!img.getAttribute('alt')) img.setAttribute('alt', '文章配图');
    });
    articleEl.querySelectorAll('pre').forEach((pre) => {
      if (pre.closest('.kb-code-wrap') || pre.closest('.kb-pro-toc') || pre.closest('.kb-sample')) return;
      const codeEl = pre.querySelector('code') || pre;
      const text = codeEl.textContent || '';
      if (!text.trim()) return;
      const langCls = Array.from(codeEl.classList).find((c) => c.startsWith('lang-'));
      const rawLang = langCls ? langCls.replace('lang-', '').toLowerCase() : ''; const langLabel = (rawLang === 'cpp' || rawLang === 'c++' || rawLang === 'cc') ? 'C++' : rawLang ? rawLang.toUpperCase() : '示例 / 输出';
      const wrap = document.createElement('div');
      wrap.className = 'kb-code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      const lines = text.replace(/\n$/, '').split('\n');
      const tools = document.createElement('div');
      tools.className = 'kb-code-tools';
      tools.innerHTML = `<span class="kb-code-dots" aria-hidden="true"><i></i><i></i><i></i><span class="kb-code-lang">${esc(langLabel)}</span></span><button type="button" class="kb-code-btn" data-copy-code>复制代码</button>${lines.length > 22 ? `<button type="button" class="kb-code-btn" data-fold-code aria-expanded="false">展开全部（${lines.length} 行）</button>` : ''}`;
      wrap.insertBefore(tools, pre);
      if (lines.length > 22) pre.classList.add('is-code-folded');
      const copyBtn2 = tools.querySelector('[data-copy-code]');
      if (copyBtn2) {
        copyBtn2.addEventListener('click', () => {
          const done = () => { copyBtn2.textContent = '已复制 ✓'; setTimeout(() => { copyBtn2.textContent = '复制代码'; }, 1500); };
          const fallback = () => {
            try {
              const ta = document.createElement('textarea');
              ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
              document.body.appendChild(ta); ta.select();
              if (document.execCommand('copy')) done();
              ta.remove();
            } catch { toast('复制失败，请手动选择代码复制', 'warn'); }
          };
          if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(fallback);
          else fallback();
        });
      }
      const foldBtn = tools.querySelector('[data-fold-code]');
      if (foldBtn) {
        foldBtn.addEventListener('click', () => {
          const folded = pre.classList.toggle('is-code-folded');
          foldBtn.textContent = folded ? `展开全部（${lines.length} 行）` : '收起代码';
          foldBtn.setAttribute('aria-expanded', String(!folded));
        });
      }
    });
  }

  /* 正文顶部阅读进度 + 五步高亮联动 */
  const meterEl = view.querySelector('[data-kb-meter]');
  const meterFill = meterEl ? meterEl.querySelector('i') : null;
  const meterTxt = meterEl ? meterEl.querySelector('b') : null;
  const stageEls = [...view.querySelectorAll('.kb-stage')];
  const onArtScroll = () => {
    if (!articleEl || !meterEl) return;
    const rect = articleEl.getBoundingClientRect();
    const totalPx = Math.max(1, articleEl.offsetHeight - innerHeight * 0.72);
    const pct = Math.max(0, Math.min(100, Math.round(((-rect.top + 90) / totalPx) * 100)));
    if (meterFill) meterFill.style.width = pct + '%';
    if (meterTxt) meterTxt.textContent = pct >= 98 ? '读完 ✓' : pct + '%';
    meterEl.setAttribute('aria-valuenow', String(pct));
    if (stepNav && stageEls.length) {
      let activeId = stageEls[0].id;
      for (const s of stageEls) {
        if (s.getBoundingClientRect().top <= 160) activeId = s.id;
      }
      stepNav.querySelectorAll('.kb-step-pill').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.stepJump === activeId);
      });
    }
  };
  window.addEventListener('scroll', onArtScroll, { passive: true });
  onArtScroll();

  /* 阅读皮肤：跟随全站 21 套皮肤 (auto) + 6 套专属纸色 */
  const KB_SKIN_KEY = 'cq:kb:skin';
  const KB_LEGACY_KEY = 'cq:kb:term';
  const SKINS = ['auto', 'paper', 'term', 'night', 'green', 'mono', 'matrix'];
  const skinBtns = Array.from(view.querySelectorAll('[data-kb-skin]'));
  const rainHost = view.querySelector('.kb-story');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rainCanvas = null;
  let rainRaf = 0;
  let rainResize = null;

  const stopRain = () => {
    if (rainRaf) cancelAnimationFrame(rainRaf);
    rainRaf = 0;
    if (rainResize) {
      window.removeEventListener('resize', rainResize);
      rainResize = null;
    }
    if (rainCanvas && rainCanvas.parentNode) rainCanvas.remove();
    rainCanvas = null;
  };

  const startRain = () => {
    if (!rainHost || rainCanvas) return;
    rainCanvas = document.createElement('canvas');
    rainCanvas.className = 'kb-rain';
    rainCanvas.setAttribute('aria-hidden', 'true');
    rainHost.appendChild(rainCanvas);
    const ctx = rainCanvas.getContext('2d');
    if (!ctx) {
      rainCanvas.remove();
      rainCanvas = null;
      return;
    }
    const glyphs = '01{}();<>=+-*/#intforwhilecin>>a'.split('');
    const FS = 18;
    let cols = 0;
    let drops = [];
    let w = 1;
    let h = 1;

    const resize = () => {
      const rect = rainHost.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      rainCanvas.width = Math.floor(w * dpr);
      rainCanvas.height = Math.floor(h * dpr);
      rainCanvas.style.width = w + 'px';
      rainCanvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / (FS + 4));
      drops = Array.from({ length: cols }, () => Math.random() * (h / FS));
    };
    resize();
    rainResize = resize;
    window.addEventListener('resize', rainResize, { passive: true });

    if (reduceMotion) {
      ctx.fillStyle = 'rgba(0,0,0,.9)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = FS + 'px monospace';
      for (let i = 0; i < cols; i += 1) {
        for (let k = 0; k < 10; k += 1) {
          ctx.fillStyle = 'rgba(0,255,102,' + (0.5 - k * 0.04) + ')';
          ctx.fillText(glyphs[(i * 7 + k) % glyphs.length], i * (FS + 4) + 2, k * FS + FS);
        }
      }
      return;
    }

    let last = 0;
    const draw = (t) => {
      rainRaf = requestAnimationFrame(draw);
      if (t - last < 80) return;
      last = t;
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = FS + 'px monospace';
      for (let i = 0; i < cols; i += 1) {
        const ch = glyphs[Math.floor(Math.random() * glyphs.length)];
        const x = i * (FS + 4) + 2;
        const y = drops[i] * FS;
        ctx.fillStyle = Math.random() > 0.97 ? 'rgba(200,255,215,.95)' : 'rgba(0,255,102,.72)';
        ctx.fillText(ch, x, y);
        if (y > h && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 1;
      }
    };
    rainRaf = requestAnimationFrame(draw);
  };

  const toneChip = view.querySelector('[data-kb-tone]');
  const conceptBody = view.querySelector('[data-kb-concept]');
  const conceptDetails = conceptBody ? conceptBody.closest('details') : null;
  const bootAnchor = view.querySelector('.kb-read-module');
  const psstText = KB_PSST[slug] || '';
  let toneTimer = 0;

  const dropTone = () => {
    view.querySelectorAll('.kb-psst, .kb-boot').forEach((n) => n.remove());
  };

  const paintPsst = () => {
    if (!conceptBody || !psstText) return;
    const el = document.createElement('p');
    el.className = 'kb-psst';
    el.innerHTML = `<i class="kb-zero-px" aria-hidden="true"></i>零号悄悄说：${esc(psstText)}`;
    conceptBody.appendChild(el);
  };

  const paintBoot = () => {
    if (!bootAnchor) return;
    const el = document.createElement('p');
    el.className = 'kb-boot mono';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = KB_BOOT[slug] || '> 零号 v1.0 已上线，正在陪你读…';
    bootAnchor.insertAdjacentElement('afterend', el);
  };

  const retryTone = (wantTerm) => {
    toneTimer = setTimeout(() => {
      toneTimer = 0;
      if ((document.documentElement.dataset.kb === 'term') !== wantTerm) return;
      if (wantTerm) {
        if (zeroCanSpeak('kb:boot', 'kb')) paintBoot();
      } else if (zeroCanSpeak('kb:psst', 'kb')) {
        paintPsst();
      }
    }, 3100);
  };

  const syncTone = (skin) => {
    clearTimeout(toneTimer);
    toneTimer = 0;
    if (toneChip) toneChip.textContent = skin === 'term' ? '终端记录模式' : '学长陪读中';
    dropTone();
    if (skin === 'term') {
      if (zeroCanSpeak('kb:boot', 'kb')) paintBoot();
      else retryTone(true);
    } else if (psstText && conceptBody && conceptDetails && conceptDetails.open) {
      if (zeroCanSpeak('kb:psst', 'kb')) paintPsst();
      else retryTone(false);
    }
  };

  if (conceptDetails && psstText) {
    conceptDetails.addEventListener('toggle', () => {
      if (!conceptDetails.open || document.documentElement.dataset.kb === 'term') return;
      if (view.querySelector('.kb-psst')) return;
      if (zeroCanSpeak('kb:psst', 'kb')) paintPsst();
    });
  }

  const applySkin = (skin) => {
    const s2 = SKINS.includes(skin) ? skin : 'auto';
    document.documentElement.dataset.kb = s2;
    skinBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kbSkin === s2)));
    syncTone(s2);
    if (s2 === 'matrix') startRain(); else stopRain();
  };
  let savedSkin = 'auto';
  try {
    const saved = localStorage.getItem(KB_SKIN_KEY);
    if (saved && SKINS.includes(saved)) savedSkin = saved;
    else if (localStorage.getItem(KB_LEGACY_KEY) === '1') savedSkin = 'term';
  } catch { /* 隐私模式 */ }
  applySkin(savedSkin);
  skinBtns.forEach((b) => {
    b.addEventListener('click', () => {
      applySkin(b.dataset.kbSkin);
      try { localStorage.setItem(KB_SKIN_KEY, b.dataset.kbSkin); } catch { /* 隐私模式 */ }
    });
  });

  return () => {
    clearTimeout(readTimer);
    window.removeEventListener('scroll', onArtScroll);
    if (stepNav) stepNav.removeEventListener('click', onStepClick);
    if (onVisKey) window.removeEventListener('keydown', onVisKey);
    if (visCleanup) { try { visCleanup(); } catch {} }
    stopRain();
    clearTimeout(toneTimer);
    dropTone();
  };
}
