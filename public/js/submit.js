/**
 * submit.js —— 提交、轮询、结果呈现
 *
 * 交互原则（用户明确要求）：
 *   · 顶部永远先给「N/M 通过」，没过也让他看到进步，不许只给一个红叉
 *   · 每个测试点可展开成「输入 / 你的输出 / 正确输出」三栏
 *   · hidden 点只显示「附加测试未通过」，绝不下发数据（后端也已经裁掉了）
 *   · 编译错误左边 gcc 原文、右边中文解读
 *   · 评测服务挂了要说「不是你的问题」并给「重新评测」按钮
 */

import { api, normalizeSubmission, isFinished, ApiError } from './api.js?v=20261224g';
import { enqueue as enqueueOutOfBox } from './code-outbox.js?v=20270102c';
import { esc, clip, banner } from './ui.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';
import { celebrate } from './desktop-motion.js?v=20261224g';
import { openKbDrawer } from './kb-drawer.js?v=20261224g';

/* ------------------------------------------------------------ 常量表 */

/** 创意 53 的节拍表：三连音默认下线，保留 pass 音 + 徽章 + 下一关招手 */
export const BEAT = { tripleChime: false };

const VERDICT_TEXT = {
  AC: '通过',
  WA: '答案错误',
  TLE: '运行超时',
  MLE: '内存超限',
  RE: '运行错误',
  CE: '编译错误',
  OLE: '输出超限',
  IE: '评测失败',
};

/* 学长腔：像坐在旁边的学哥提点一句，不是机器在宣判（创意 13） */
const VERDICT_HINT = {
  AC: '输出和标准答案一致',
  WA: '错误是信息，不是评价。输出的和答案对不上，先拿样例在纸上走一遍，看看从哪一步开始不一样',
  TLE: '程序跑得比时限久。多半是循环停不下来，或者方法慢了点——先看看循环条件',
  MLE: '内存用超了。检查是不是开了特别大的数组，用不上的可以删掉',
  RE: '程序运行时崩了。常见的有数组越界、除以 0、递归太深——都是小问题，别慌',
  CE: '代码还没编译过。看下面的报错，先修那一行，再谈答案',
  OLE: '输出太多了。看看是不是循环里多打了一堆东西',
  IE: '评测这会儿没空，你的代码先存着，别丢——等会儿再交一次',
};

/* ------------------------------------------------------------
 * 创意 38：这个坑，故事里讲过
 * 错因 → 知识库篇目的映射写死在前端，只收讲得上的高频错因；
 * 映射不到就整行不渲染，绝不显示灰色空链接。
 * ---------------------------------------------------------- */
const WA_STORY = {
  输入输出: 'io-dialogue',
  整除取余: 'div-mod',
  多分支: 'boundary',
  循环: 'for-loop',
  数组: 'array',
  字符串: 'string',
  函数: 'function',
  递归: 'base-case',
  排序: 'sorting',
  二分: 'binary-search',
  前缀和: 'prefix-sum',
  栈: 'stack',
  并查集: 'dsu',
  BFS: 'bfs',
  '01 背包': 'dp',
  进制转换: 'base-convert',
  位运算: 'bit-op',
  枚举: 'enumeration',
  模拟: 'simulation',
  结构体与排序: 'struct',
  二维数组: 'matrix',
  数学函数: 'math-func',
  递推: 'dp-linear',
  数论: 'gcd-lcm',
  二叉树: 'tree-orders',
  DFS: 'graph',
  vector: 'stl-vector',
  优先队列: 'stl-heap',
  map: 'stl-map',
  差分: 'diff',
  双指针: 'two-pointer',
  图的存储: 'graph-storage',
  最短路: 'dijkstra',
  最小生成树: 'mst-kruskal',
  拓扑排序: 'topo-sort',
  '线性 DP': 'dp-linear',
  完全背包: 'knapsack-full',
  '区间 DP': 'dp-interval',
  '树形 DP': 'dp-tree',
  '状压 DP': 'dp-bitmask',
};

/* 编译错误：先看这一关最相关的语法篇，没配就回「变量」——讲声明、头文件、分号 */
const CE_STORY = {
  输入输出: 'io-dialogue',
  整除取余: 'div-mod',
  多分支: 'boolean',
  循环: 'for-loop',
};

function storyFor(verdict, topic) {
  if (verdict !== 'WA' && verdict !== 'CE') return null;
  if (verdict === 'CE') return CE_STORY[String(topic || '')] || 'variable';
  return WA_STORY[String(topic || '')] || null;
}

/** 创意 22 用：这一关的 topic 最像哪一篇故事（找不到返回 null，调用方再兜底） */
export function topicStory(topic) {
  const key = String(topic || '');
  return WA_STORY[key] || CE_STORY[key] || null;
}

/* ------------------------------------------------------------
 * 创意 66：你代码里的 8，正好是例子里的答案
 * 只在 CE 或首个公开样例点 WA 时，拿已下发的样例输出做一次
 * 「数字字面量是否出现」检测；不读隐藏点、不做 AST、不改代码。
 * ---------------------------------------------------------- */
function firstPublicFailed(sub) {
  const first = (sub.results || []).find((r) => r.visibility !== 'hidden');
  return Boolean(first && first.verdict !== 'AC');
}

function sampleAnswerLiteral(code, samples) {
  const src = String(code || '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ');
  if (!src.trim()) return null;

  const nums = [];
  for (const s of Array.isArray(samples) ? samples : []) {
    const out = String((s && s.expectedStdout) ?? '').trim();
    if (!out) continue;
    for (const m of out.matchAll(/-?\d+/g)) {
      const n = m[0];
      const digits = n.replace('-', '');
      if (!digits || digits.length > 9) continue;
      if (digits === '0') continue;
      if (digits === '1' && n[0] !== '-') continue;   // 1 太常见，误报不值当
      if (!nums.includes(n)) nums.push(n);
    }
  }

  for (const n of nums) {
    const re = new RegExp(`(^|[^0-9.])-?${n}(?![0-9.])`, 'g');
    let m;
    while ((m = re.exec(src))) {
      const before = src.slice(Math.max(0, m.index - 60), m.index);
      /* 只认「正在往屏幕输出」的那一段：cout << 8 / printf("8") / puts("8")。
         不碰赋值和循环初值 —— int i = 2 这类合法写法太容易误伤。 */
      const inOutput = /(?:cout|printf|puts|putchar|cerr)\b[^;{}]{0,60}$/.test(before);
      if (inOutput) return n;
    }
  }
  return null;
}

/** 失败卡只多说一行：重复踩坑 > 抄样例 > 故事回流 > 进步对比（创意 46） */
function renderExtraTips(sub, opts = {}, ctx = {}) {
  const prev = ctx.prev || null;
  const total = Number(ctx.total || 0);
  const passed = Number(ctx.passed || 0);
  const curFailSeq = Number(ctx.curFailSeq || 0);
  const allPassed = Boolean(ctx.allPassed);

  if (!allPassed && prev && prev.verdict && prev.verdict !== 'AC'
    && prev.verdict === sub.verdict && curFailSeq && Number(prev.failSeq) === curFailSeq) {
    const what = sub.verdict === 'CE' ? '上次也是编译没过，先看看那句中文解读' : `上次也是第 ${curFailSeq} 个点`;
    return `<div class="result-more"><p class="result-pit">${esc(what)}，这回又是它。
      <button type="button" class="result-pit-link" data-open-hint>看第 1 级提示</button></p></div>`;
  }

  if (sub.verdict === 'CE' || (sub.verdict === 'WA' && firstPublicFailed(sub))) {
    const lit = sampleAnswerLiteral(opts.code, opts.samples);
    if (lit !== null) {
      return `<div class="result-more"><p class="result-numline">你代码里的 <code>${esc(lit)}</code>，正好是例子里的答案。例子是给你对答案用的，别写进程序——让程序自己算。</p></div>`;
    }
  }

  const story = storyFor(sub.verdict, opts.levelTopic);
  if (story) {
    return `<div class="result-more"><p class="result-story-row"><button type="button" class="result-story-link"
      data-result-story="${esc(story)}">这个坑，故事里讲过 →</button></p></div>`;
  }

  if (!allPassed && prev && Number(prev.total) === total && total > 0) {
    const before = Number(prev.passed);
    let tail = '';
    if (passed > before) tail = `，比上次多过了 ${passed - before} 个点，方向对了。`;
    else if (passed < before) tail = ' —— 看看上次过、这次没过的那个点。';
    return `<div class="result-more"><p class="result-progress">上次 ${before}/${total} → 这次 ${passed}/${total}${tail}</p></div>`;
  }

  return '';
}

function bindStoryLinks(root) {
  root.querySelectorAll('[data-result-story]').forEach((btn) => {
    btn.addEventListener('click', () => openKbDrawer(btn.dataset.resultStory));
  });
}

/** 客户端幂等令牌：双击提交、网络重试都只算一次 */
export function newClientToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('').slice(0, 24);
}

/* ------------------------------------------------------------ 提交与轮询 */

export async function createSubmission({ levelSlug, code, clientToken, language = 'cpp', signal }) {
  try {
    const safeLang = language === 'python' ? 'python' : 'cpp';
    const res = await api.post('/api/submissions', {
      levelSlug,
      code,
      language: safeLang,
      clientToken,
    }, { signal, slowNotice: true });
    return {
      submissionId: Number(res.submissionId),
      status: res.status || 'queued',
      deduplicated: Boolean(res.deduplicated),
    };
  } catch (err) {
    // 网络断了、401（登录过期）、403（CSRF 过期）、429、服务器 5xx：先存本地待发箱，下次登录后自动补交。
    // 主动取消（CANCELLED）和其他 4xx 不入队，避免反复补交无效请求。
    const status = Number(err && err.status);
    const cancelled = Boolean(err && err.code === 'CANCELLED');
    const retryable = !cancelled && (!status || status === 401 || status === 403 || status === 429 || status >= 500);
    if (retryable && clientToken && code) {
      const safeLang = language === 'python' ? 'python' : 'cpp';
      try { await enqueueOutOfBox({ clientToken, levelSlug, code, language: safeLang }); err.outboxQueued = true; }
      catch { /* localStorage / IndexedDB 都写不进去，编辑器草稿still在 */ }
    }
    throw err;
  }
}

/**
 * 轮询用「setTimeout 递归」而不是 setInterval：
 * 请求慢的时候 setInterval 会把请求堆在一起，越堆越多；
 * 递归保证上一次回来了才排下一次。间隔 1.2s 起，每次 ×1.15，上限 5s —— 
 * 前面密一点让学生看到进度，后面稀一点省服务器。
 */
export function pollSubmission(id, { onTick, onSettled, onError, signal } = {}) {
  const CANCELLED = () => signal && signal.aborted;
  let delay = 1200;
  let timer = null;
  let consecutiveErrors = 0;
  let stopped = false;

  const schedule = () => {
    if (stopped || CANCELLED()) return;
    timer = setTimeout(tick, delay);
  };

  const tick = async () => {
    if (stopped || CANCELLED()) return;

    let data;
    try {
      const raw = await api.get(`/api/submissions/${id}`, {
        signal,
        timeoutMs: 30000,
        slowNotice: false,   // 后台轮询不弹遮罩，遮罩只给「学生正在等的动作」
      });
      data = normalizeSubmission(raw);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CANCELLED') return;
      consecutiveErrors += 1;
      // 轮询失败不等于判题失败：网抖一下就宣布「评测失败」是最糟的体验。
      // 连续 5 次连不上才认输。
      if (consecutiveErrors >= 5) {
        if (onError) onError(err);
        return;
      }
      delay = Math.min(Math.round(delay * 1.15), 5000);
      schedule();
      return;
    }

    consecutiveErrors = 0;

    if (isFinished(data)) {
      if (onSettled) onSettled(data);
      return;
    }

    if (onTick) onTick(data);
    delay = Math.min(Math.round(delay * 1.15), 5000);
    schedule();
  };

  // 首次 1.2 秒后再问：刚提交就查一定是 queued，白跑一趟
  schedule();

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}

export async function retrySubmission(id) {
  const res = await api.post(`/api/submissions/${id}/retry`, undefined, { slowNotice: true });
  return { submissionId: Number(res.submissionId || id), status: res.status || 'queued' };
}

/* ------------------------------------------------------------ 评测中 */

export function renderJudging(root, { done = 0, total = 0, status = 'queued' } = {}) {
  const t = total > 0 ? total : 0;
  const pct = t > 0 ? Math.round((done / t) * 100) : 0;

  // 赛道：每个测试点一个检查站，跑过的打勾，正在跑的站着一对发光的眼睛。
  // 之前只有一根进度条加数字，学生盯不出还要等多久，容易反复刷新。
  const stations = [];
  for (let i = 0; i < t; i += 1) {
    const state = i < done ? ' is-done' : i === done ? ' is-now' : '';
    const face = i === done
      ? '<i class="bot-eye"></i><i class="bot-eye"></i>'
      : (i < done ? '✓' : '');
    stations.push(`<span class="track-node${state}">${face}</span>`);
  }

  const line = status === 'queued'
    ? '评测小队出发了，先等它跑完这几个点。'
    : `已经跑过 <b>${esc(Math.min(done, t || done))}/${esc(t || '—')}</b> 个检查站`;

  const SCRIBBLES = [
    '分号是 C++ 里最容易丢的东西，比橡皮还容易丢。',
    '编译器不会读心，它只认你写下来的那一行。',
    '样例是拿来对答案的，不是拿来抄进代码的。',
    '变量名起得清楚，明天的你会谢今天的你。',
  ];
  const scribble = SCRIBBLES[(done + (status === 'queued' ? 0 : 1)) % SCRIBBLES.length];
  const nearEnd = t > 1 && done === t - 1;
  const flag = status === 'queued' ? '<span class="track-flag" aria-hidden="true"></span>' : '';

  root.innerHTML = `
    <div class="result">
      <div class="judging">
        <p class="judging-line">${line}</p>
        ${t > 0
          ? `<div class="track${nearEnd ? ' is-near-end' : ''}${done >= t ? ' is-cheer' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${esc(t)}" aria-valuenow="${esc(done)}">
               <div class="track-line"><i style="width:${pct}%"></i></div>
               <div class="track-stations">${flag}${stations.join('')}</div>
             </div>
             <p class="judging-scribble">贴士：${esc(scribble)}</p>`
          : '<div class="bar bar-lg" role="progressbar"><i style="width:40%"></i></div>'}
        <p class="judging-tip">
          ${status === 'queued'
            ? '前面可能还有别人的提交在排队，先别急着刷新。'
            : `已完成 <span class="mono">${esc(done)}/${esc(t)}</span>（${esc(pct)}%），每个点都要跑一遍完整程序`}
        </p>
      </div>
    </div>`;
}

/* ------------------------------------------------------------ 结果呈现 */

/** 把「你的输出 / 正确输出」按行比对，标出第一处不一样 */
function diffColumns(userText, wantText) {
  const u = String(userText ?? '').replace(/\n+$/, '').split('\n');
  const w = String(wantText ?? '').replace(/\n+$/, '').split('\n');
  const rows = Math.min(60, Math.max(u.length, w.length));
  const userLines = [];
  const wantLines = [];

  for (let i = 0; i < rows; i += 1) {
    const a = u[i] ?? '';
    const b = w[i] ?? '';
    // 后端 compare_mode 默认 trimmed：行尾空格不算错，这里跟着放宽，
    // 否则会给学生标出一堆「看起来一样却报错」的行
    const bad = a.replace(/\s+$/, '') !== b.replace(/\s+$/, '');
    userLines.push(`<span class="ln${bad ? ' bad' : ''}">${a === '' ? '&nbsp;' : esc(a)}</span>`);
    wantLines.push(`<span class="ln${bad ? ' bad' : ''}">${b === '' ? '&nbsp;' : esc(b)}</span>`);
  }
  if (Math.max(u.length, w.length) > rows) {
    userLines.push(`<span class="ln">…（只显示前 ${rows} 行）</span>`);
  }
  return { user: userLines.join(''), want: wantLines.join('') };
}

/**
 * 渲染单点详情。三栏对比的数据来源有两个：
 *   1. 结果里自带 stdin / expectedStdout（约定的目标形状）
 *   2. 关卡样例（GET /api/levels/:slug 的 samples，按 seq 对）
 * 两个都没有（hidden 点）就只说明「未通过」，不给任何数据。
 */
function renderTestDetail(result, samples) {
  const hasTeacherHiddenData = result.visibility === 'hidden'
    && ((result.stdin !== null && result.stdin !== undefined)
      || (result.expectedStdout !== null && result.expectedStdout !== undefined));

  if (result.visibility === 'hidden' && !hasTeacherHiddenData) {
    /* 学生端：隐藏点不泄露数据，区分已通过 / 未通过 */
    if (result.verdict === 'AC') {
      return `
        <div class="note note-ok">
          <div>
            <b>第 ${esc(result.seq)} 组隐藏测试点已通过</b><br>
            这一组为隐藏评测点，你的程序输出与标准答案完全一致。
          </div>
        </div>`;
    }
    return `
      <div class="note note-warn">
        <div>
          <b>第 ${esc(result.seq)} 组隐藏测试点没通过</b><br>
          这一组的输入输出不公开 —— 防止把答案「打表」写死在代码里。
          隐藏点大多是大规模数据或边界情况：0、1、最大值、负数、重复元素，按这几个方向再检查一遍。
          这不代表你不行，只是还有一类情况没覆盖到。
        </div>
      </div>`;
  }

  const hiddenTeacherBanner = hasTeacherHiddenData
    ? `<div class="note ${result.verdict === 'AC' ? 'note-ok' : 'note-warn'}" style="margin-bottom:8px">
         <div><b>第 ${esc(result.seq)} 组隐藏测试点（仅教师可见 · ${esc(result.verdict || '')}）</b></div>
       </div>`
    : '';

  const sample = samples.find((s) => Number(s.seq) === Number(result.seq));
  const stdin = result.stdin ?? (sample ? sample.stdin : null);
  const want = result.expectedStdout ?? (sample ? sample.expectedStdout : null);
  const got = result.stdout;

  if (stdin === null && want === null) {
    return `
      <div class="cmp">
        <div class="cmp-col is-user" style="grid-column: span 3">
          <h5>你的输出</h5>
          ${got === null || got === ''
            ? '<div class="cmp-empty">（没有任何输出）</div>'
            : `<pre>${esc(clip(got, 3000))}</pre>`}
        </div>
      </div>
      <p class="judging-tip">这个测试点的输入与期望输出没有下发，只回传了你的输出。</p>`;
  }

  const cols = diffColumns(got, want);
  return `${hiddenTeacherBanner}
    <div class="cmp">
      <div class="cmp-col">
        <h5>输入</h5>
        <pre>${stdin === null || stdin === '' ? '<span class="ln">&nbsp;</span>' : esc(clip(stdin, 3000))}</pre>
      </div>
      <div class="cmp-col is-user">
        <h5>你的输出</h5>
        ${got === null ? '<div class="cmp-empty">（没有输出）</div>' : `<pre>${cols.user}</pre>`}
      </div>
      <div class="cmp-col is-want">
        <h5>正确输出</h5>
        <pre>${cols.want}</pre>
      </div>
    </div>
    ${result.stderr ? `<div class="note note-bad" style="margin-top:8px"><pre style="margin:0;white-space:pre-wrap">${esc(clip(result.stderr, 1500))}</pre></div>` : ''}`;
}


/**
 * 编译错误「翻译官小人」：一句人话 + 可点的行号。
 * 不替代原文与中文解读，只是把「先看哪句」摆到学生眼前。
 */
function renderCompileCoach(sub, streak) {
  const explain = sub.explain || sub.compileExplanation || null;
  const tips = explain && Array.isArray(explain.tips) ? explain.tips : [];
  const first = tips[0] || null;
  const line = first && first.line ? Number(first.line) : firstErrorLine(sub);
  const say = (first && (first.fix || first.meaning)) || (explain && explain.summary)
    || '编译器没看懂这段代码，先看左边第一条带 error 的行。';
  // 连续 3 次编译不过：小人戴护士帽（纯本地计数，不影响判分）
  const nurse = streak >= 3;
  return `
    <div class="ce-coach">
      <div class="ce-bot${nurse ? ' is-nurse' : ''}" aria-hidden="true">
        <i class="ce-bot-hat"></i>
        <i class="ce-bot-eye"></i><i class="ce-bot-eye"></i>
        <i class="ce-bot-mouth"></i>
      </div>
      <div class="ce-sign">
        <p class="ce-sign-text">${esc(say)}</p>
        ${line
          ? `<button type="button" class="ce-jump" data-goto-line="${esc(line)}">第 ${esc(line)} 行 · 点这里跳过去改</button>`
          : '<span class="ce-sign-hint">这一条没有明确行号，看左边的 error 行</span>'}
      </div>
    </div>`;
}

function renderCompileError(sub) {
  const explain = sub.explain || sub.compileExplanation || null;
  const tips = explain && Array.isArray(explain.tips) ? explain.tips : [];
  const tipHtml = tips.length
    ? `<ul class="tips">${tips.map((t) => `
        <li>
          <p class="tip-meaning">${esc(t.meaning || '')}</p>
          <p class="tip-fix">${esc(t.fix || '')}</p>
          ${t.line ? `<p class="tip-line">大约在第 ${esc(t.line)} 行</p>` : ''}
        </li>`).join('')}</ul>`
    : `<div class="cmp-empty">${esc(explain && explain.summary ? explain.summary : '没有拿到中文解读，看左边第一条带 error 的行。')}</div>`;

  // 一句话人话放最顶上、放大 —— 初中生看到满屏红字会先愣住，
  // 必须让第一眼看到的是「这句话在说什么」，而不是编译器的行号。
  const firstTip = explain && Array.isArray(explain.tips) ? explain.tips[0] : null;
  const oneLiner = (firstTip && firstTip.meaning) || (explain && explain.summary) || '';

  return `
    <div class="detail-slot">
      ${oneLiner ? `<div class="ce-oneliner" role="status">
        ${esc(oneLiner)}${firstTip && firstTip.line ? `<span class="ce-where">大约在第 ${esc(firstTip.line)} 行</span>` : ''}
      </div>` : ''}
      <div class="ce-split">
        <div class="ce-pane">
          <h5>编译器原文</h5>
          <pre>${esc(clip(String(sub.compileOutput || '').replace(/\/tmp\/cq-judge\/[a-f0-9]+\//gi, ''), 6000))}</pre>
        </div>
        <div class="ce-pane is-zh">
          <h5>中文解读</h5>
          ${explain && explain.summary ? `<p class="judging-tip" style="margin:8px 10px 0">${esc(explain.summary)}</p>` : ''}
          ${tipHtml}
        </div>
      </div>
      <p class="judging-tip">左边是真实的 g++ 报错，考试和以后自学都会看到它。右边是同一句话的白话版本。</p>
    </div>`;
}

/** 从 gcc 输出或中文解读里抠出第一处错误行号，用于在编辑器里标红 */
export function firstErrorLine(sub) {
  const explain = sub.explain || sub.compileExplanation || null;
  if (explain && Array.isArray(explain.tips) && explain.tips.length) {
    const line = explain.tips.find((t) => t.line)?.line;
    if (line) return Number(line);
  }
  const m = /:(\d+):(?:\d+:)?\s*(?:fatal\s+)?error:/i.exec(sub.compileOutput || '');
  return m ? Number(m[1]) : 0;
}

/**
 * 主渲染。返回 { errorLine } 供调用方在编辑器里定位。
 * @param {HTMLElement} root
 * @param {object} sub   normalizeSubmission 的产物
 * @param {object} opts  { samples, onRetry, onSelect }
 */
let rewardedOnce = null;   // 同一份提交只弹一次奖励横幅（轮询会重复渲染）

export function renderResult(root, sub, opts = {}) {
  // 判题已经落库并加分：通知顶栏重拉 /api/auth/me，
  // 否则学生看到的还是登录那一刻的分数，里程碑也不弹。
  if (sub && sub.status === 'judged' && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('cq:points-changed'));

    /* 奖励横幅：只报「这次真的多出来的东西」。
       重复提交同一批测试点时后端会去重返回 0 分，这里也就不会弹，
       避免「每交一次都 +200」的假象。 */
    const gained = Number(sub.pointsGained) || 0;
    const gotVoucher = sub.voucherGranted === true;
    if ((gained > 0 || gotVoucher) && sub.id !== rewardedOnce) {
      rewardedOnce = sub.id;
      const bits = [];
      if (gained > 0) bits.push(`+${gained} 积分`);
      if (gotVoucher) bits.push('通关兑换券 ×1');
      banner({
        icon: gotVoucher ? '券' : '分',
        title: gotVoucher ? '过关了，还多一张兑换券' : `拿下 ${sub.passedTests || 0} 个测试点`,
        sub: `${bits.join(' · ')}　可以去右上角商城里花掉`,
      });
    }
  }
  const samples = Array.isArray(opts.samples) ? opts.samples : [];
  const total = sub.totalTests || sub.results.length;
  const passed = sub.passedTests;

  // ---------- 服务端故障：先说「不是你的问题」，再给按钮
  if (sub.status === 'failed' || sub.verdict === 'IE') {
    root.innerHTML = `
      <div class="result">
        <div class="result-head">
          <div class="verdict-num"><b>—</b>/${esc(total || '?')}</div>
          <div class="verdict-cap">
            <strong data-ie-title>评测服务暂时不可用</strong>
            <span data-ie-body>你的代码已经保存，不用重写</span>
          </div>
        </div>
        <div style="padding:0 16px 16px">
          <div class="note note-warn">
            <div>
              ${esc(sub.errorMessage || '评测机器这次没跑完，通常等一会儿再试就好。')}
            </div>
            <span class="note-actions">
              <button type="button" class="btn btn-amber btn-sm" data-act="retry">重新评测</button>
            </span>
          </div>
        </div>
      </div>`;
    /* 创意 89：断网和服务挂了是两件事——断网时让学生重试只会更沮丧。 */
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const t = root.querySelector('[data-ie-title]');
      const b = root.querySelector('[data-ie-body]');
      if (t) t.textContent = '这台电脑现在没联网';
      if (b) b.textContent = '代码已保存在本机，网络回来再点重试就行';
    }
    const btn = root.querySelector('[data-act="retry"]');
    if (btn && opts.onRetry) {
      btn.addEventListener('click', () => {
        sfx.click();
        btn.disabled = true;
        btn.textContent = '正在重新排队…';
        opts.onRetry();
      });
    }
    sfx.serviceDown();
    return { errorLine: 0 };
  }

function sanitizeErrLine(raw) {
  return String(raw || '')
    .replace(/\/tmp\/cq-judge\/[a-f0-9]+\//gi, '')
    .split(/\r?\n/)
    .find((l) => /error:|note:/i.test(l) || l.trim())
    ?.trim()
    .slice(0, 220) || '';
}

function buildTutorPrompt(ctx) {
  if (!ctx || !ctx.verdict) return '我的代码没过，能帮我看看哪里可能有问题吗？';
  if (ctx.verdict === 'CE') {
    return ctx.errorSummary
      ? `我提交后编译失败，报错是：${ctx.errorSummary}。能解释一下这句话是什么意思、该查哪里吗？`
      : '我提交后出现编译错误（CE），帮我排查一下语法可能错在哪？';
  }
  const scorePart = ctx.totalTests ? `通过了 ${ctx.passedTests}/${ctx.totalTests} 个点` : '没有全部通过';
  const seqPart = ctx.failSeq ? `，第 ${ctx.failSeq} 个点挂了` : '';
  return `这题我评测结果是 ${ctx.verdict}（${scorePart}${seqPart}），不要直接给我代码，帮我分析一下可能漏了什么边界或逻辑？`;
}

function bindJumpAndAsk(root, errorLine) {
  const jump = root.querySelector('[data-jump-code]');
  if (jump) {
    jump.addEventListener('click', () => {
      sfx.click();
      const host = document.querySelector('.editor-host');
      if (!host) return;
      host.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const cm = host.querySelector('.CodeMirror');
      if (cm && cm.CodeMirror) {
        cm.CodeMirror.focus();
        if (errorLine > 0) cm.CodeMirror.setCursor({ line: errorLine - 1, ch: 0 });
      } else {
        const ta = host.querySelector('textarea');
        if (ta) ta.focus();
      }
    });
  }
  const ask = root.querySelector('[data-ask-zero]');
  if (ask) {
    ask.addEventListener('click', () => {
      sfx.click();
      const ctx = root.__lastCtx || null;
      const detail = { prompt: buildTutorPrompt(ctx), context: ctx };
      if (typeof window.__CQTutorAsk === 'function') window.__CQTutorAsk(detail);
      else window.dispatchEvent(new CustomEvent('cq:tutor-ask', { detail }));
    });
  }
}

  // ---------- 编译错误：左边原文、右边中文
  if (sub.verdict === 'CE') {
    const errLine = firstErrorLine(sub);
    root.__lastCtx = {
      verdict: 'CE',
      passedTests: 0,
      totalTests: total || 0,
      errorSummary: sanitizeErrLine(sub.compileOutput),
    };
    root.innerHTML = `
      <div class="result">
        <div class="result-head">
          <div class="verdict-num is-zero"><b>0</b>/${esc(total || '?')}</div>
          <div class="verdict-cap">
            <strong>没编译过</strong>
            代码一行都没运行 —— 先修语法，再谈答案
          </div>
          <div class="spacer"></div>
          <span class="chip chip-pink">CE</span>
        </div>
        ${renderCompileCoach(sub, opts.ceStreak || 0)}
        ${renderExtraTips(sub, opts, { allPassed: false })}
        ${renderCompileError(sub)}
        <div class="result-jump-row">
          <button type="button" class="btn btn-ghost btn-sm result-jump" data-jump-code>
            ${errLine ? `↑ 回到第 ${esc(errLine)} 行修改` : '↑ 回到代码继续改'}
          </button>
          <button type="button" class="btn btn-ghost btn-sm result-ask-zero" data-ask-zero>🤖 让零号分析报错</button>
        </div>
      </div>`;
    sfx.compileError();
    bindStoryLinks(root);
    bindJumpAndAsk(root, errLine);
    return { errorLine: errLine };
  }

  // ---------- 正常判题
  const allPassed = sub.verdict === 'AC' || (total > 0 && passed === total);
  const zero = passed === 0;
  const tone = allPassed ? '' : zero ? ' is-zero' : ' is-partial';

  const chips = sub.results.map((r) => {
    const hidden = r.visibility === 'hidden';
    const label = hidden ? '附加' : `#${r.seq}`;
    const state = hidden ? (r.verdict === 'AC' ? 'AC' : 'WA') : r.verdict;
    return `<button type="button" class="tcell" data-seq="${esc(r.seq)}" data-v="${esc(hidden ? 'hidden' : r.verdict)}"
              aria-pressed="false" title="测试点 ${esc(r.seq)}：${esc(VERDICT_TEXT[state] || state)}">
              <span class="tseq">${esc(label)}</span>
              <span class="tstate">${hidden ? (r.verdict === 'AC' ? '过' : '未过') : esc(r.verdict)}</span>
              <i class="tmark" aria-hidden="true">${r.verdict === 'AC' ? '✓' : '△'}</i>
            </button>`;
  }).join('');

  const capTitle = allPassed
    ? '全部通过'
    : zero ? '还差得远，但已经跑起来了' : '有进步，就差几个点';
  const capBody = allPassed
    ? `${total} 个测试点全对，这一关点亮了`
    : `${total} 个点里过了 ${passed} 个 · 点下面的方块看具体差在哪`;

  /* --- 创意 1：三枚小徽章 —— 把「过了」翻成「怎么过的」 --- */
  const attemptInfo = opts.attemptInfo || {};
  const hiddenResults = sub.results.filter((r) => r.visibility === 'hidden');
  const hiddenAllPassed = hiddenResults.length > 0 && hiddenResults.every((r) => r.verdict === 'AC');
  const badgeDefs = [];
  if (allPassed) {
    badgeDefs.push({
      gold: attemptInfo.attempts === 1,
      label: attemptInfo.attempts === 1 ? '一次过' : '交了 ' + attemptInfo.attempts + ' 次',
    });
    badgeDefs.push({
      gold: !attemptInfo.hintsUsed,
      label: attemptInfo.hintsUsed ? '看了提示' : '没看提示',
    });
    if (hiddenResults.length > 0) badgeDefs.push({ gold: hiddenAllPassed, label: '隐藏点也过' });
  }
  const badgeRow = badgeDefs.length
    ? `<div class="badge-row">${badgeDefs.map((b) =>
        `<span class="pbadge${b.gold ? ' is-gold' : ''}">${esc(b.label)}</span>`).join('')}</div>`
    : '';


  /* 通关后的下一步就摆在这儿：优先进同关下一题，再进下一主关（只保留这一条操作栏） */
  const backHref = opts.backHref || '#/map';
  const backLabel = opts.backLabel || '地图';
  const pNext = opts.primaryNext || (opts.nextSlug ? { slug: opts.nextSlug, title: opts.nextTitle || '继续', kind: 'level', label: `下一关：${opts.nextTitle || '继续'}` } : null);
  const secondaryNext = (pNext && pNext.kind === 'part' && opts.nextSlug && opts.nextSlug !== pNext.slug)
    ? `<a class="btn btn-ghost btn-sm" href="#/level/${esc(opts.nextSlug)}">跳过到下一关</a>`
    : '';
  const acNextBar = allPassed
    ? `<div class="ac-next-bar">
        ${pNext
          ? `<a class="btn btn-primary btn-sm is-calling" href="#/level/${esc(pNext.slug)}">${esc(pNext.label)} →</a>`
          : `<span class="judging-tip">这是最后一关，全部通关。</span>`}
        <a class="btn btn-ghost btn-sm" href="${esc(backHref)}">回${esc(backLabel)}</a>
        ${secondaryNext}
      </div>`
    : '';

  const maxTimeMs = sub.results.reduce((acc, r) => Math.max(acc, Number(r.timeMs) || 0), Number(sub.timeMs) || 0);
  const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((passed / total) * 100))) : (allPassed ? 100 : 0);

  /* --- 创意 2：WA 不说「答案错误」，说「这次走到哪一步」 --- */
  const firstFailResult = sub.results.find((r) => r.verdict !== 'AC') || null;
  let advice = null;
  if (!allPassed && firstFailResult && sub.verdict === 'WA') {
    const publicResults = sub.results.filter((r) => r.visibility !== 'hidden');
    const publicAllPassed = publicResults.length > 0 && publicResults.every((r) => r.verdict === 'AC');
    if (passed === 0) {
      advice = '一个点都没过——先拿样例在纸上走一遍：把样例输进去，看打印出来的是不是那个答案';
    } else if (publicAllPassed) {
      advice = '公开点全过了，差的在隐藏点——边界情况再想想：0、1、最大的那个数，都试过没有';
    } else {
      advice = `这次走到第 ${esc(firstFailResult.seq)} 个点——先检查循环边界和输出格式，别急着重头再写`;
    }
  }
  const hintNote = advice || (sub.verdict && VERDICT_HINT[sub.verdict] && !allPassed ? VERDICT_HINT[sub.verdict] : null);
  const hintNoteClass = sub.verdict === 'WA' ? 'note-bad' : 'note-warn';
  const prev = opts.prev || null;
  const curFail = sub.results.find((r) => r.verdict !== 'AC' && r.visibility !== 'hidden') || null;
  const curFailSeq = curFail ? Number(curFail.seq) : 0;
  const curFailSample = curFail ? samples.find((s) => Number(s.seq) === Number(curFail.seq)) : null;
  const curFailStdin = curFail ? (curFail.stdin ?? (curFailSample ? curFailSample.stdin : null)) : null;

  if (allPassed) {
    root.innerHTML = `
      <div class="result is-ac">
        <div class="ac-hero">
          <div class="ac-check-ring" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="28" height="28" fill="none">
              <path d="M7 14.5l4.8 4.8L21 9.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <div class="ac-hero-body">
            <strong>全部通过 · Accepted</strong>
            <span class="ac-hero-sub">${esc(total)} 个测试点全对，这一关点亮了</span>
            <div class="ac-stats">
              <span class="ac-stat is-score mono">${esc(passed)}/${esc(total || '?')}</span>
              ${maxTimeMs > 0 ? `<span class="ac-stat mono">耗时 ${esc(maxTimeMs)} ms</span>` : ''}
              ${opts.combo >= 2 ? `<span class="ac-stat is-combo">连过 ${esc(opts.combo)} 关</span>` : ''}
            </div>
            ${badgeRow}
          </div>
        </div>
        ${acNextBar}
        ${renderExtraTips(sub, opts, { prev, total, passed, curFailSeq, allPassed })}
        <details class="ac-tests-fold">
          <summary>查看 ${esc(total || sub.results.length)} 个测试点详情</summary>
          <div class="test-grid">${chips}</div>
          <div class="test-legend">✓ 是过 · 附加 隐藏点 · 点方块看细节</div>
          <div class="detail-slot" data-detail></div>
        </details>
      </div>`;
  } else {
    root.innerHTML = `
      <div class="result is-fail">
        <div class="result-head">
          <div class="verdict-num${tone}" role="status" aria-label="${esc(passed)} 个测试点通过，共 ${esc(total)} 个">
            <b>${esc(passed)}</b>/${esc(total || '?')}
          </div>
          <div class="verdict-cap">
            <strong>${esc(capTitle)}</strong>
            ${esc(capBody)}
          </div>
          <div class="spacer"></div>
          <span class="chip chip-amber">${esc(sub.verdict || '—')}</span>
        </div>
        <div class="result-prog-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="测试点通过率 ${pct}%">
          <i class="${zero ? 'is-zero' : 'is-partial'}" style="width:${pct}%"></i>
        </div>
        ${hintNote
          ? `<div style="padding:0 16px 12px"><div class="note ${hintNoteClass}"><div>${esc(hintNote)}</div></div></div>`
          : ''}
        ${renderExtraTips(sub, opts, { prev, total, passed, curFailSeq, allPassed })}
        <div class="test-grid">${chips}</div>
        <div class="test-legend">✓ 是过 · △ 是没过 · 附加 隐藏点 · 点方块看细节</div>
        <div class="result-jump-row">
          <button type="button" class="btn btn-ghost btn-sm result-jump" data-jump-code>
            ${opts.errorLine ? '↑ 回到代码，改这一处' : '↑ 回到代码继续改'}
          </button>
          ${curFail && curFailStdin !== null && curFailStdin !== undefined
            ? `<button type="button" class="btn btn-primary btn-sm" data-try-selftest data-st-seq="${esc(curFailSeq)}" data-st-stdin="${esc(String(curFailStdin))}">🧪 带入第 ${esc(curFailSeq)} 点去自测</button>`
            : ''}
          <button type="button" class="btn btn-ghost btn-sm result-ask-zero" data-ask-zero>🤖 让零号分析报错</button>
          <span class="result-jump-hint">代码没丢，回来接着改就行</span>
        </div>
        <div class="detail-slot" data-detail></div>
        <button type="button" class="result-doodle" data-doodle aria-label="折角涂鸦"><i></i></button><div class="result-doodle-face" data-doodle-face hidden><b>零号：这题我当年也卡了半天。</b><span>别急，它陪你一起想。</span></div>
      </div>`;
  }

  root.__lastCtx = allPassed ? null : {
    verdict: sub.verdict || '',
    passedTests: passed,
    totalTests: total || 0,
    failSeq: curFailSeq || (firstFailResult ? Number(firstFailResult.seq) : 0),
    errorSummary: hintNote || '',
  };

  /* 过关庆祝（macOS 改版，用户选定）：结果卡光泽扫过 + 玻璃碎片粒子。
     只在全部通过时出现——没过的时候什么都不要跳出来。 */
  if (allPassed) celebrate(root.querySelector('.result'));

  bindStoryLinks(root);

  /* 提交后把结果卡带进视野：学生视线还停在编辑器，不能让他自己找结果 */
  if (!opts.noScroll && typeof root.scrollIntoView === 'function') {
    requestAnimationFrame(() => root.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  bindJumpAndAsk(root, opts.errorLine || 0);

  /* 创意 16：手机结果卡右下角折角，长按 400ms 翻出零号涂鸦 */
  const doodle = root.querySelector('[data-doodle]');
  const face = root.querySelector('[data-doodle-face]');
  if (doodle && face) {
    let t = null;
    const start = (e) => {
      e.preventDefault();
      t = setTimeout(() => {
        face.hidden = false;
        setTimeout(() => { face.hidden = true; }, 1600);
      }, 400);
    };
    const stop = () => { if (t) { clearTimeout(t); t = null; } };
    doodle.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => doodle.addEventListener(ev, stop));
  }

  // 默认展开第一个没过的点；全部通过（AC）时默认收起三栏详情，点方块按需展开，避免拉长庆祝页
  const firstFail = allPassed ? null : (sub.results.find((r) => r.verdict !== 'AC') || sub.results[0]);
  const slot = root.querySelector('[data-detail]');
  const buttons = Array.from(root.querySelectorAll('.tcell'));

  const show = (result, button) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    if (!slot || !result) return;
    slot.innerHTML = renderTestDetail(result, samples);
  };

  buttons.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      sfx.click();
      show(sub.results[i], btn);
    });
  });

  if (firstFail && buttons.length) {
    const idx = sub.results.indexOf(firstFail);
    show(firstFail, buttons[idx] || buttons[0]);
  }

  // 音效：全过 / 部分过 / 一个没过，三种不同的声音
  if (allPassed) { /* 过关音由 levels.js 带连击数统一播放，避免双响 */ }
  else if (zero) sfx.fail();
  else sfx.partial();

  return { errorLine: 0 };
}

/** 提交前的前端拦截（和服务端规则一致，只是省一次往返） */
export function validateCode(code, maxChars = 20000) {
  if (!code || !code.trim()) return '代码还是空的，先写点东西再交';
  if (code.length > maxChars) {
    return `代码有 ${code.length} 个字符，超过了 ${maxChars} 的上限 —— 检查一下是不是粘多了`;
  }
  return null;
}

export { VERDICT_TEXT, VERDICT_HINT };
