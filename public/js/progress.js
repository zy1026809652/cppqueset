/**
 * progress.js —— 进度总览（增强版）
 *
 * 设计意图（来自产品）：展示「模块掌握度」而不是「刷了几关」。
 * 学生看到「数据结构 1/3」比看到「通关 4 关」更有方向感。
 * 所以主轴是各个 section 的进度条，总进度只是一个环。
 *
 * 本轮新增的 24 项能力全部是前端派生，不新增接口、不写库：
 *   概览统计 / 关卡-模块双口径 / 剩余题量 / 下一步预览 / 三条备选路径
 *   薄弱模块聚焦 / 模块排序 / 模块展开 / 模块直达 / 模块状态
 *   成就墙 / 徽章详情 / 清单搜索 / 四态筛选 / 三种排序 / 两种视图
 *   筛选空状态 / 最佳判定与提示级 / 草稿续写 / 复制小结 / 打印
 *   页内导航 / 快捷键 / 偏好记忆 / 清单计数
 */

import { api } from './api.js?v=20261224g';
import { esc, ICON, toast } from './ui.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';
import { loadLevels, difficultyDots } from './levels.js?v=20270102c';

const CIRC = 2 * Math.PI * 62;   // 圆环周长，和下方 SVG 里的 r 必须一致
const PREF_KEY = 'cq:progress:prefs';
const DRAFT_PREFIX = 'cq:draft:';

/* 8px 零号像素头像：纯装饰，跟着 currentColor 无关，只用本地 SVG，不占请求 */
const ZERO_AVATAR = `<svg class="zero-px" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
  <path d="M4 6 L2.6 2 L6.4 4 Z" fill="#ffd166"></path>
  <path d="M12 6 L13.4 2 L9.6 4 Z" fill="#ffd166"></path>
  <circle cx="8" cy="9" r="5.6" fill="#ffd166"></circle>
  <circle cx="6" cy="8" r="1.2" fill="#0f0d1e"></circle>
  <circle cx="10" cy="8" r="1.2" fill="#0f0d1e"></circle>
  <path d="M6.4 10.6 Q8 11.8 9.6 10.6" fill="none" stroke="#0f0d1e" stroke-width="1" stroke-linecap="round"></path>
</svg>`;

const SEC_GUIDE = {
  '基础': '输入输出、分支循环、数组函数递归——C++ 的手感从这里练出来',
  '基础算法': '排序、二分、前缀和——从「会做」走向「做得快」',
  '数据结构': '栈、并查集——把数据摆对地方，问题就简单一半',
  '拓展': '主战场：从进制到 DP，一关一个知识点，一路打穿',
  '图论': '点与点连成的世界，BFS 一圈一圈扩出去',
  '动态规划': '把大问题拆成小问题，记住中间的答案',
};

/** 上一次渲染留下的监听清理器：刷新/重进时必须先拆，否则点一次跑两遍 */
let activeCleanup = null;
/** 连点刷新时丢弃旧请求的回写，避免两套 DOM 抢同一个 view */
let renderSeq = 0;

const DEFAULT_PREFS = {
  metric: 'levels',     // levels | modules
  modSort: 'order',     // order | rate | gap
  filter: 'all',        // all | passed | open | locked
  lvSort: 'order',      // order | difficulty | tests
  lvView: 'grid',       // grid | list
};

function readPrefs() {
  let p = { ...DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(PREF_KEY);
    const obj = raw ? JSON.parse(raw) : null;
    if (obj && typeof obj === 'object') p = { ...p, ...obj };
  } catch {
    /* 坏偏好用默认值 */
  }
  if (!['levels', 'modules'].includes(p.metric)) p.metric = 'levels';
  if (!['order', 'rate', 'gap'].includes(p.modSort)) p.modSort = 'order';
  if (!['all', 'passed', 'open', 'locked'].includes(p.filter)) p.filter = 'all';
  if (!['order', 'difficulty', 'tests'].includes(p.lvSort)) p.lvSort = 'order';
  if (!['grid', 'list'].includes(p.lvView)) p.lvView = 'grid';
  return p;
}

function savePrefs(state) {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({
      metric: state.metric,
      modSort: state.modSort,
      filter: state.filter,
      lvSort: state.lvSort,
      lvView: state.lvView,
    }));
  } catch {
    /* 隐私模式：只影响本次记忆 */
  }
}

const isPassed = (lv) => lv.progressStatus === 'passed' || lv.bestVerdict === 'AC' || lv.passed === true;
const isLocked = (lv) => !isPassed(lv) && lv.unlocked === false;
const n = (v) => Number(v) || 0;

/** 扫描本机草稿：只认当前题库里还存在的关卡，避免幽灵链接 */
function scanDrafts(levelList) {
  const bySlug = new Map(levelList.map((lv) => [lv.slug, lv]));
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(DRAFT_PREFIX)) continue;
      const slug = key.slice(DRAFT_PREFIX.length);
      const lv = bySlug.get(slug);
      if (!lv) continue;
      let savedAt = 0;
      let code = '';
      try {
        const d = JSON.parse(localStorage.getItem(key) || 'null');
        if (d && typeof d.code === 'string') {
          code = d.code;
          savedAt = n(d.savedAt);
        }
      } catch {
        /* 坏草稿跳过 */
      }
      if (!code.trim()) continue;
      out.push({ slug, title: lv.title, orderIndex: n(lv.orderIndex), savedAt, codeLen: code.length });
    }
  } catch {
    /* 隐私模式 */
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}

function ago(ts) {
  if (!ts) return '之前';
  const diff = Math.max(0, Date.now() - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前`;
  return `${Math.floor(hour / 24)} 天前`;
}

/** http 页面没有 navigator.clipboard，必须留 execCommand 兜底 */
function copyText(text) {
  return new Promise((resolve) => {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        resolve(ok);
      } catch {
        resolve(false);
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => resolve(true)).catch(fallback);
    } else {
      fallback();
    }
  });
}

function ring(pct, big, label) {
  const offset = CIRC * (1 - Math.min(1, Math.max(0, pct / 100)));
  return `
    <div class="ring-wrap">
      <svg viewBox="0 0 148 148" aria-hidden="true">
        <circle class="ring-bg" cx="74" cy="74" r="62"></circle>
        <circle class="ring-fg" cx="74" cy="74" r="62"
                stroke-dasharray="${CIRC.toFixed(1)}"
                stroke-dashoffset="${offset.toFixed(1)}"></circle>
      </svg>
      <div class="ring-text">
        <b>${esc(big)}</b>
        <span>${esc(label)}</span>
      </div>
      <span class="ring-whisper" aria-hidden="true"></span>
    </div>`;
}

export async function renderProgress(view) {
  if (activeCleanup) {
    try { activeCleanup(); } catch { /* 旧页面已拆，忽略 */ }
    activeCleanup = null;
  }
  const mySeq = (renderSeq += 1);
  view.classList.remove('is-wide');
  view.innerHTML = `<div class="empty"><strong>正在算进度</strong>马上就好</div>`;

  let data;
  let levels = [];
  let wrongbook = { unresolved: [], reviewed: [] };
  const subj = (window.CQSubject && window.CQSubject.get && window.CQSubject.get() === 'python') ? 'python' : 'cpp';
  try {
    // 三个请求并行：进度是主角，关卡列表算「下一关」，错题复盘本零迁移聚合 WA/TLE/RE 历史
    const [p, l, wb] = await Promise.all([
      api.get(`/api/progress?subject=${encodeURIComponent(subj)}`),
      loadLevels(false, subj).catch(() => []),
      api.get(`/api/progress/wrongbook?subject=${encodeURIComponent(subj)}`, { slowNotice: false }).catch(() => ({ unresolved: [], reviewed: [] })),
    ]);
    data = p;
    levels = Array.isArray(l) ? l : [];
    if (wb && typeof wb === 'object') {
      wrongbook = {
        unresolved: Array.isArray(wb.unresolved) ? wb.unresolved : [],
        reviewed: Array.isArray(wb.reviewed) ? wb.reviewed : [],
      };
    }
  } catch (err) {
    if (mySeq !== renderSeq) return null;
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:24px">
        <h1 class="page-title">进度没算出来</h1>
        <p class="page-sub">${esc(err.message || '网络问题')}</p>
        <p style="margin-top:16px"><button type="button" class="btn btn-primary" data-act="reload">重新加载</button></p>
      </div>`;
    const btn = view.querySelector('[data-act="reload"]');
    if (btn) btn.addEventListener('click', () => { sfx.click(); renderProgress(view); });
    return null;
  }

  // 期间又点了一次刷新：这次结果作废，别覆盖新页面
  if (mySeq !== renderSeq) return null;

  const state = readPrefs();
  state.query = '';
  state.expanded = new Set();

  const passedCount = n(data.passed);
  const totalCount = n(data.total) || levels.length;
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const oneShot = n(data.oneShot);
  /* #49 / #50 / #107 / #110：本周目标、连续学习天数、学生周报（overview 接口一起返回） */
  const weekPassed = n(data.weekPassed);
  const streakDays = n(data.streakDays);
  const WEEK_GOAL_KEY = 'cq:week-goal';
  let weekGoal = 3;
  try {
    const g = Number(localStorage.getItem(WEEK_GOAL_KEY));
    if (Number.isFinite(g) && g >= 1 && g <= 20) weekGoal = Math.round(g);
  } catch { /* 隐私模式用默认 3 */ }

  const passedLevels = levels.filter(isPassed);
  const openLevels = levels.filter((lv) => !isPassed(lv) && !isLocked(lv));
  const lockedLevels = levels.filter(isLocked);
  const remaining = Math.max(0, totalCount - passedCount);
  const totalTests = levels.reduce((s, lv) => s + n(lv.testCount), 0);
  const remainingTests = levels.filter((lv) => !isPassed(lv)).reduce((s, lv) => s + n(lv.testCount), 0);
  const masteredSections = sections.filter((s) => n(s.total) > 0 && n(s.passed) >= n(s.total));
  const nextUp = openLevels[0] || null;
  const allPassed = totalCount > 0 && passedCount >= totalCount;

  /* #31 下一站说明：顺序解锁是硬规则，只解释为什么是这一关 */
  const nextIdx = nextUp ? levels.indexOf(nextUp) : -1;
  const prevLv = nextIdx > 0 ? levels[nextIdx - 1] : null;
  const prevDone = prevLv
    ? (prevLv.progressStatus === 'passed' || prevLv.bestVerdict === 'AC' || prevLv.passed === true)
    : false;
  const teacherJump = !!nextUp && nextIdx > 0 && !prevDone;
  let nextWhy = '';
  if (nextUp) {
    const no = n(nextUp.orderIndex) || nextIdx + 1;
    if (teacherJump) {
      nextWhy = '老师已经替你开好了这一关，先从它开始。';
    } else if (nextIdx <= 0) {
      nextWhy = `下一站：第 1 关「${esc(nextUp.title)}」——先从第一关开始。`;
    } else {
      const topic = nextUp.topic || nextUp.section || '新内容';
      nextWhy = `下一站：第 ${no} 关「${esc(nextUp.title)}」——因为你刚过了第 ${no - 1} 关，这关接着讲 ${esc(topic)}。`;
    }
  } else if (allPassed) {
    nextWhy = '全部通关，回去复习也行。';
  }

  /* 薄弱模块：优先推荐已开始但未满的模块，其次按课程先后顺序推荐最靠前的未满模块，避免把高阶「拓展」推给初学者 */
  const weakest = sections
    .filter((s) => n(s.total) > 0 && n(s.passed) < n(s.total))
    .sort((a, b) => {
      const aStarted = n(a.passed) > 0 ? 0 : 1;
      const bStarted = n(b.passed) > 0 ? 0 : 1;
      if (aStarted !== bStarted) return aStarted - bStarted;
      if (aStarted === 0) return (n(a.passed) / n(a.total)) - (n(b.passed) / n(b.total));
      return 0; // 均未开始时保持课程先后顺序
    })[0] || null;

  const sectionLevels = (name) => levels.filter((lv) => lv.section === name);
  const firstOpenIn = (name) => sectionLevels(name).find((lv) => !isPassed(lv) && !isLocked(lv)) || null;

  const passedSlugSet = new Set(levels.filter(isPassed).map((lv) => lv.slug));
  const drafts = scanDrafts(levels).filter((d) => !passedSlugSet.has(d.slug));
  const gespInfo = (data && data.gesp) || { passed: 0, total: 0 };

  /* #41 插班生起点：passed=0 但已开了两关以上（或老师手动解锁）时给三条起步路径 */
  const hasTeacherUnlock = levels.some((lv) => lv.teacherUnlocked === true);
  const isTransfer = passedCount === 0 && (hasTeacherUnlock || openLevels.length >= 2);
  const catchUp = isTransfer
    ? [...openLevels]
      .sort((a, b) => (n(a.orderIndex) || 0) - (n(b.orderIndex) || 0))
      .slice(0, 3)
    : [];
  const teacherEntry = hasTeacherUnlock || (catchUp.length > 0 && (n(catchUp[0].orderIndex) || 1) > 1);

  /* 成就墙：只统计「过程」，全部能用现有数据算出来 */
  const half = Math.ceil(totalCount / 2);
  const badges = [
    { id: 'first', icon: '▲', name: '第一步', desc: '通过第 1 关', got: passedCount >= 1, prog: `${Math.min(passedCount, 1)}/1` },
    { id: 'stand', icon: '◆', name: '站稳脚跟', desc: '通过 5 关', got: passedCount >= 5, prog: `${Math.min(passedCount, 5)}/5` },
    { id: 'ten', icon: '▣', name: '十关在手', desc: '通过 10 关', got: passedCount >= 10, prog: `${Math.min(passedCount, 10)}/10` },
    { id: 'half', icon: '◐', name: '过半', desc: `通过 ${half} 关`, got: totalCount > 0 && passedCount >= half, prog: `${Math.min(passedCount, half)}/${half}` },
    { id: 'full', icon: '★', name: '满程', desc: `全部 ${totalCount} 关`, got: allPassed, prog: `${Math.min(passedCount, totalCount)}/${totalCount}` },
    { id: 'oneshot', icon: '⚡', name: '一击即中', desc: '一次过 ≥ 3 关', got: oneShot >= 3, prog: `${Math.min(oneShot, 3)}/3` },
    { id: 'sniper', icon: '◎', name: '百发百中', desc: '一次过 ≥ 10 关', got: oneShot >= 10, prog: `${Math.min(oneShot, 10)}/10` },
    { id: 'clean', icon: '◈', name: '模块清台', desc: '拿下一整个模块', got: masteredSections.length >= 1, prog: `${Math.min(masteredSections.length, 1)}/1` },
    { id: 'hexa', icon: '⬢', name: '六边形战士', desc: '所有模块都掌握', got: sections.length > 0 && masteredSections.length === sections.length, prog: `${masteredSections.length}/${sections.length}` },
    { id: 'draft', icon: '✎', name: '草稿收藏家', desc: '留下 3 份未交草稿', got: drafts.length >= 3, prog: `${Math.min(drafts.length, 3)}/3` },
  ];
  const litBadges = badges.filter((b) => b.got).length;

  const metricPct = () => {
    if (state.metric === 'modules') {
      return sections.length ? Math.round((masteredSections.length / sections.length) * 100) : 0;
    }
    return totalCount ? Math.round((passedCount / totalCount) * 100) : 0;
  };

  const headline = () => {
    const pct = metricPct();
    if (state.metric === 'modules') {
      if (sections.length && masteredSections.length >= sections.length) return '所有模块都拿下了';
      if (masteredSections.length > 0) return `已拿下 ${masteredSections.length} 个模块`;
      return '模块还没开张';
    }
    if (pct >= 100) return '全部通关，收工';
    if (pct >= 60) return '过半了，稳住';
    if (pct >= 20) return '已经入门了';
    if (passedCount >= 1) return `已点亮 ${passedCount} 关，继续往前冲`;
    return '刚起步，先过第一关';
  };

  const summaryText = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const lines = [];
    lines.push(`我的 C++ 闯关进度（${todayStr}）`);
    lines.push(`主线地图：已通过 ${passedCount}/${totalCount} 关（${totalCount ? Math.round((passedCount / totalCount) * 100) : 0}%）· 一次过 ${oneShot} 关`);
    if (gespInfo.total > 0) {
      lines.push(`GESP 考级真题：已通过 ${gespInfo.passed}/${gespInfo.total} 题`);
    }
    if (sections.length) {
      lines.push('模块掌握度：');
      sections.forEach((s) => lines.push(`- ${s.section}：${n(s.passed)}/${n(s.total)}`));
    }
    if (nextUp) {
      lines.push(`下一步：第 ${n(nextUp.orderIndex) || '?'} 关「${nextUp.title}」（${nextUp.section || ''}）`);
    } else if (allPassed) {
      lines.push('下一步：全部通关，挑一关复习。');
    }
    if (weakest) lines.push(`最该补：${weakest.section}（还差 ${n(weakest.total) - n(weakest.passed)} 关）`);
    return lines.join('\n');
  };

  /* ------------------------------------------------------------ 页面骨架 */
  view.innerHTML = `
    <div class="progress-page">
    <div class="pg-toolbar rise">
      <div class="pg-title">
        <h1 class="page-title">我的进度</h1>
        <p class="page-sub">按模块看掌握度，也比「还剩多少」看得清</p>
      </div>
      <div class="pg-actions">
        ${nextUp ? `<a class="btn btn-primary btn-sm" href="#/level/${esc(nextUp.slug)}">继续闯关 ${ICON.play}</a>` : ''}
        ${drafts.length ? `<a class="btn btn-amber btn-sm" href="#/level/${esc(drafts[0].slug)}">继续上次草稿</a>` : ''}
        <details class="pg-more-actions">
          <summary>更多</summary>
          <div class="pg-more-menu" role="menu">
            <a class="btn btn-ghost btn-sm" role="menuitem" href="#/map">${ICON.back} 回地图</a>
            <button type="button" class="btn btn-ghost btn-sm" role="menuitem" data-act="refresh">刷新进度</button>
            <button type="button" class="btn btn-ghost btn-sm" role="menuitem" data-act="copy">复制小结</button>
            <button type="button" class="btn btn-ghost btn-sm" role="menuitem" data-act="print">打印</button>
            <button type="button" class="btn btn-ghost btn-sm" role="menuitem" data-act="kbd" aria-expanded="false" aria-controls="pg-kbd">快捷键</button>
          </div>
        </details>
      </div>
    </div>

    <nav class="pg-subnav" aria-label="页内导航">
      <button type="button" data-scroll="pg-overview">概览</button>
      <button type="button" data-scroll="pg-next">下一步</button>
      <button type="button" data-scroll="pg-wrongbook">错题复盘本</button>
      <button type="button" data-scroll="pg-modules">模块</button>
      <button type="button" data-scroll="pg-levels">关卡清单</button>
    </nav>

    <div id="pg-kbd" class="kbd-help" hidden>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <p class="kbd-help-h" style="margin:0">键盘也能走完这一页</p>
        <button type="button" class="btn btn-ghost btn-sm" data-act="kbd" aria-label="关闭快捷键说明">×</button>
      </div>
      <p><kbd>/</kbd> 搜关卡 <kbd>c</kbd> 继续闯关 <kbd>g</kbd> 回地图 <kbd>r</kbd> 刷新 <kbd>?</kbd> 开关这张表 <kbd>Esc</kbd> 关闭</p>
      <p class="kbd-help-foot">在输入框里打字时不会触发；按 Esc 先退出输入框。</p>
    </div>

    <div id="pg-overview"></div>
    <div id="pg-next"></div>
    <div id="pg-wrongbook"></div>
    <div id="pg-catchup"></div>
    <div id="pg-focus"></div>
    <div id="pg-recap"></div>
    <div id="pg-badges"></div>
    <div id="pg-modules"></div>
    <div id="pg-levels"></div>
    <div class="end-note" data-end-note aria-hidden="true"></div>
    </div>
  `;

  /* ------------------------------------------------------------ 本周目标 / 学生周报 */
  function weekCardHtml() {
    const pct = Math.min(100, Math.round((weekPassed / Math.max(1, weekGoal)) * 100));
    const done = weekPassed >= weekGoal;
    return `<section class="panel panel-notch week-card rise" style="margin-bottom:20px">
      <div class="panel-head">
        <h2>本周目标</h2>
        <span class="chip ${done ? 'chip-cyan' : 'chip-amber'}">${done ? '已达成' : '进行中'}</span>
      </div>
      <div class="panel-body">
        <div class="week-row">
          <label>这一周想通过
            <select id="pgWeekGoal" aria-label="每周目标关卡数">${[1, 2, 3, 5, 8, 10].map((x) => `<option value="${x}"${x === weekGoal ? ' selected' : ''}>${x} 关</option>`).join('')}</select>
          </label>
          <span class="week-num"><b>${weekPassed}</b> / ${weekGoal} 关</span>
          <span class="week-streak">连续学习 <b>${streakDays}</b> 天</span>
        </div>
        <div class="bar bar-lg" role="progressbar" aria-valuemin="0" aria-valuemax="${weekGoal}" aria-valuenow="${weekPassed}" aria-label="本周目标进度"><i style="width:${pct}%"></i></div>
        <p class="page-sub" style="margin:8px 0 0">${done
          ? '这周的目标已经拿下，想多练可以顺手把目标订高一点。'
          : `还差 ${Math.max(0, weekGoal - weekPassed)} 关就达成，今天先过一小关也算数。`}</p>
      </div>
    </section>`;
  }

  function reportHtml() {
    const nextLine = nextUp
      ? `下一站：第 ${n(nextUp.orderIndex) || '?'} 关「${esc(nextUp.title)}」`
      : (allPassed ? '地图已全部通关，可以去考级刷题。' : '先过面前这一关。');
    return `<section class="panel panel-notch week-card rise" style="margin-bottom:20px">
      <div class="panel-head">
        <h2>我这周学了什么</h2>
        <button type="button" class="btn btn-ghost btn-sm" data-week-report>导出周报</button>
      </div>
      <div class="panel-body">
        <p class="page-sub" style="margin:0 0 8px">这一周新通过 <b class="mono">${weekPassed}</b> 关，连续学习 <b class="mono">${streakDays}</b> 天；总共已过 <b class="mono">${passedCount}/${totalCount}</b> 关。</p>
        <p class="page-sub" style="margin:0 0 8px">${weakest ? `最该补的是「${esc(weakest.section)}」（已过 ${n(weakest.passed)}/${n(weakest.total)}）。` : '各模块没有明显短板。'}${nextLine}。</p>
        <p class="judging-tip" style="margin:0">周报只包含你自己的进度、错点和下一步建议，不含账号密码，也不会自动发给任何人。</p>
      </div>
    </section>`;
  }

  function exportWeeklyReport() {
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) { toast('浏览器拦住了新窗口，允许弹出窗口后再导出', 'warn'); return; }
    const now = new Date();
    const dateTxt = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日`;
    const me = document.getElementById('user-chip')?.textContent || '';
    const myName = String(me).replace(/\d+\s*分$/, '').trim() || '同学';
    const secRows = sections.map((x) => `<tr><td>${esc(x.section)}</td><td>${n(x.passed)} / ${n(x.total)}</td><td>${n(x.total) ? Math.round((n(x.passed) / n(x.total)) * 100) : 0}%</td></tr>`).join('');
    const nextTxt = nextUp ? `第 ${n(nextUp.orderIndex) || '?'} 关「${esc(nextUp.title)}」` : (allPassed ? '全部通关，进入复习或考级刷题' : '先完成眼前这一关');
    win.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>C++ 闯关周报 · ${dateTxt}</title>
      <style>
        body{margin:0;padding:32px 40px;font-family:'Microsoft YaHei',system-ui,sans-serif;color:#1f2328;line-height:1.65}
        h1{font-size:24px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px;border-left:4px solid #e0a800;padding-left:8px}
        .sub{color:#667085;font-size:13px;margin:0 0 18px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
        .cell{border:1px solid #e3e6eb;border-radius:10px;padding:10px 12px}.cell b{display:block;font-size:22px}.cell span{font-size:12px;color:#667085}
        table{width:100%;border-collapse:collapse;font-size:14px}th,td{border:1px solid #e3e6eb;padding:6px 10px;text-align:left}th{background:#f6f7f9}
        .tip{background:#fff8e6;border:1px solid #f2d78c;border-radius:10px;padding:10px 14px;font-size:14px}
        .sign{margin-top:28px;color:#667085;font-size:12px;display:flex;justify-content:space-between}
        @media print{body{padding:16px 20px}}
      </style></head><body>
      <h1>小铁匠少儿编程 · C++ 闯关周报</h1>
      <p class="sub">${dateTxt} · ${esc(myName)} · 只含本人学习数据</p>
      <div class="grid">
        <div class="cell"><b>${weekPassed}</b><span>本周新通过关卡</span></div>
        <div class="cell"><b>${streakDays} 天</b><span>连续学习</span></div>
        <div class="cell"><b>${passedCount}/${totalCount}</b><span>累计已过关卡</span></div>
        <div class="cell"><b>${sections.length ? masteredSections.length + '/' + sections.length : '—'}</b><span>已掌握模块</span></div>
      </div>
      <h2>各模块掌握度</h2>
      <table><thead><tr><th>模块 / 等级</th><th>已过 / 总关数</th><th>完成度</th></tr></thead><tbody>${secRows || '<tr><td colspan="3">暂无模块数据</td></tr>'}</tbody></table>
      <h2>下周建议</h2>
      <div class="tip">
        ${weakest ? `优先补齐「${esc(weakest.section)}」：还差 ${n(weakest.total) - n(weakest.passed)} 关，先把这一块练熟。` : '各模块比较均衡，保持节奏即可。'}<br>
        下一步：${nextTxt}。
      </div>
      <div class="sign"><span>学生：${esc(myName)}</span><span>老师签字：__________</span></div>
      <script>setTimeout(function(){try{window.focus();window.print()}catch(e){}},350)<\/script>
    </body></html>`);
    win.document.close();
    toast('周报已生成，可直接打印或另存为 PDF', 'ok');
  }

  /* ------------------------------------------------------------ 概览 */
  function paintOverview() {
    const box = view.querySelector('#pg-overview');
    if (!box) return;
    const pct = metricPct();
    const isModules = state.metric === 'modules';
    const big = isModules ? masteredSections.length : passedCount;
    const label = isModules ? `共 ${sections.length} 个模块` : `共 ${totalCount} 关`;
    const subParts = [`完成度 <span class="mono pg-cyan">${pct}%</span>`];
    if (!isModules) {
      subParts.push(
        nextUp
          ? `下一站：第 ${nextUp.orderIndex} 关 · ${esc(nextUp.title)}`
          : (levels.length > 0 && allPassed ? '全部关卡已点亮，去考级刷题接着走' : '关卡列表加载中，可点「刷新进度」重试')
      );
    }
    if (weakest) subParts.push(`先巩固「${esc(weakest.section)}」：已过 ${n(weakest.passed)}/${n(weakest.total)}`);
    if (gespInfo.total > 0) subParts.push(`GESP 考级已过 <span class="mono">${gespInfo.passed}/${gespInfo.total}</span> 题`);

    const remainingLevels = Math.max(0, totalCount - passedCount);
    const stats = [
      ['已通过', passedCount, '关', '统计地图主关卡（共 ' + totalCount + ' 关）'],
      ['可挑战', openLevels.length, '关', '只统计地图主关卡，进阶题在关内切换'],
      ['未解锁', lockedLevels.length, '关', '只统计地图主关卡'],
      ['剩余关卡', remainingLevels, '关', `共含 ${remainingTests} 个未通过测试点`],
      ['一次过', oneShot, '关', '一次提交就通过的关卡'],
      ['已掌握模块', `${masteredSections.length}/${sections.length}`, '', '模块内所有关卡都通过'],
    ];

    box.innerHTML = `
      <section class="panel panel-notch progress-hero rise" style="margin-bottom:20px">
        ${ring(pct, big, label)}
        <div class="pg-hero-main">
          <div class="pg-hero-head">
            <h2>${esc(headline())}</h2>
            <div class="seg" role="group" aria-label="进度口径">
              <button type="button" data-metric="levels" aria-pressed="${!isModules}">按关卡</button>
              <button type="button" data-metric="modules" aria-pressed="${isModules}">按模块</button>
            </div>
          </div>
          <p class="page-sub pg-hero-sub">${subParts.join(' · ')}</p>
          <div class="bar bar-lg" role="progressbar" aria-valuemin="0" aria-valuemax="${isModules ? sections.length : totalCount}"
               aria-valuenow="${big}" aria-label="总进度"><i style="width:${pct}%"></i></div>
          ${totalCount === 0 ? '<p class="judging-tip">还没有关卡数据，等老师把题库导进去</p>' : ''}
          <div class="stat-grid">
            ${stats.map(([k, v, u, tip]) => `<div class="stat-cell"${tip ? ` title="${esc(tip)}"` : ''}><span>${k}</span><b>${esc(v)}</b>${u ? `<i>${u}</i>` : ''}</div>`).join('')}
          </div>
        </div>
      </section>
      ${weekCardHtml()}
      ${reportHtml()}`;
    wireRingWhisper();
  }

  /* ------------------------------------------------------------ 下一步 */
  function paintNext() {
    const box = view.querySelector('#pg-next');
    if (!box) return;
    if (!levels.length) {
      box.innerHTML = `
        <section class="panel panel-notch rise" style="margin-bottom:20px">
          <div class="panel-body empty-guide">
            <strong>题库还没放进来</strong>
            <p>先找老师确认一下，刷新后就有了。</p>
            <button type="button" class="btn btn-primary btn-sm" data-act="refresh">再试一次</button>
          </div>
        </section>`;
      return;
    }

    if (nextUp) {
      const no = n(nextUp.orderIndex) || nextIdx + 1;
      const weakTarget = weakest ? firstOpenIn(weakest.section) : null;
      box.innerHTML = `
        <section class="panel panel-notch next-card rise" style="margin-bottom:20px">
          <div class="panel-head">
            <h2>下一步：从这一关开始</h2>
            <span class="chip chip-amber">已解锁</span>
          </div>
          <div class="panel-body next-body">
            <div class="next-main">
              <p class="next-kicker">第 ${no} 关 · ${esc(nextUp.section || '')}</p>
              <h3 class="next-title">${esc(nextUp.title)}</h3>
              <p class="next-reason">${nextWhy}</p>
              <div class="next-meta">
                ${difficultyDots(nextUp.difficulty)}
                <span class="mono">${n(nextUp.testCount)} 个测试点</span>
                ${nextUp.topic ? `<span class="chip chip-dim">${esc(nextUp.topic)}</span>` : ''}
              </div>
              <div class="next-actions">
                <a class="btn btn-primary btn-sm" href="#/level/${esc(nextUp.slug)}">开始这一关 ${ICON.play}</a>
                <a class="btn btn-ghost btn-sm" href="#/knowledge">先去知识库</a>
                ${drafts.length ? `<a class="btn btn-ghost btn-sm" href="#/level/${esc(drafts[0].slug)}">继续草稿</a>` : ''}
              </div>
            </div>
            <aside class="next-side">
              <p class="next-side-h">也可以先补这里</p>
              ${weakest ? `
                <p class="next-side-line"><b>${esc(weakest.section)}</b> 还差 ${n(weakest.total) - n(weakest.passed)} 关</p>
                ${weakTarget ? `<button type="button" class="btn btn-amber btn-sm" data-goto="${esc(weakTarget.slug)}" data-locked="${isLocked(weakTarget) ? '1' : '0'}">补最弱的一块</button>` : '<span class="chip chip-dim">这一块暂时锁着</span>'}
              ` : '<p class="next-side-line">每个模块都没有明显短板，接着往下走。</p>'}
              ${drafts.length ? `<p class="next-side-note">本机有 ${drafts.length} 份草稿，最近一次 ${esc(ago(drafts[0].savedAt))}。</p>` : ''}
            </aside>
          </div>
        </section>`;
      return;
    }

    if (allPassed) {
      box.innerHTML = `
        <section class="panel panel-notch next-card rise" style="margin-bottom:20px">
          <div class="panel-head"><h2>全部通关，接下来随便挑</h2><span class="chip chip-cyan">满程</span></div>
          <div class="panel-body">
            <p class="next-reason">${passedCount} 关都过了。想稳一稳，挑一关重做；想往前，去知识库翻故事。</p>
            <div class="next-actions">
              <a class="btn btn-primary btn-sm" href="#/map">回地图挑一关</a>
              <a class="btn btn-ghost btn-sm" href="#/knowledge">去知识库</a>
              <button type="button" class="btn btn-ghost btn-sm" data-act="copy">复制小结</button>
            </div>
          </div>
        </section>`;
    } else {
      box.innerHTML = '';
    }
  }

  /* ------------------------------------------------------------ 自动编程错题复盘本 */
  let wbTab = wrongbook.unresolved.length ? 'unresolved' : 'reviewed';
  const VERDICT_LABEL = {
    WA: '答案不对', TLE: '运行超时', CE: '编译报错', RE: '运行出错', MLE: '内存超限', AC: '已攻克',
  };

  function paintWrongbook() {
    const box = view.querySelector('#pg-wrongbook');
    if (!box) return;
    const uList = wrongbook.unresolved;
    const rList = wrongbook.reviewed;
    const totalWb = uList.length + rList.length;
    const activeList = wbTab === 'unresolved' ? uList : rList;

    box.innerHTML = `
      <section class="panel panel-notch wb-panel rise" aria-label="自动编程错题复盘本">
        <div class="panel-head">
          <h2>自动编程错题复盘本</h2>
          <span class="chip ${uList.length ? 'chip-amber' : 'chip-cyan'}">
            ${uList.length ? `待攻克 ${uList.length} 题` : (totalWb ? '待攻克已清空 ✓' : '暂无卡壳题')}
          </span>
        </div>
        <div class="panel-body">
          ${totalWb ? `
            <div class="wb-tabs" role="tablist" aria-label="错题分类">
              <button type="button" class="wb-tab${wbTab === 'unresolved' ? ' is-on' : ''}" data-wb-tab="unresolved" role="tab" aria-selected="${wbTab === 'unresolved'}">
                待攻克（${uList.length}）
              </button>
              <button type="button" class="wb-tab${wbTab === 'reviewed' ? ' is-on' : ''}" data-wb-tab="reviewed" role="tab" aria-selected="${wbTab === 'reviewed'}">
                曾卡壳巩固 · 提交 ≥3 次（${rList.length}）
              </button>
            </div>
            ${activeList.length ? `
              <div class="wb-grid">
                ${activeList.map((item) => {
                  const vd = String(item.lastVerdict || item.bestVerdict || (wbTab === 'reviewed' ? 'AC' : 'WA')).toUpperCase();
                  const vdCls = ['WA', 'TLE', 'CE', 'RE', 'AC'].includes(vd) ? `is-${vd}` : 'is-WA';
                  const scope = item.track === 'gesp'
                    ? `GESP ${item.grade || ''}级`
                    : (item.section || '主线闯关');
                  return `
                    <article class="wb-card">
                      <div class="wb-card-top">
                        <h3 class="wb-title">${esc(item.title || item.slug)}</h3>
                        <span class="wb-verdict ${vdCls}">${esc(vd)} · ${esc(VERDICT_LABEL[vd] || '需排查')}</span>
                      </div>
                      <div class="wb-meta">
                        <span>${esc(scope)}</span>
                        <span>已提交 <b>${n(item.attempts)}</b> 次</span>
                        ${n(item.hintOpened) > 0 ? `<span>开过 ${n(item.hintOpened)} 级提示</span>` : ''}
                      </div>
                      <div>
                        <a class="btn ${wbTab === 'unresolved' ? 'btn-primary' : 'btn-ghost'} btn-sm" href="#/level/${esc(item.slug)}">
                          ${wbTab === 'unresolved' ? '立即攻克 →' : '再刷巩固 →'}
                        </a>
                      </div>
                    </article>`;
                }).join('')}
              </div>
            ` : `<p class="page-sub" style="margin:0">${wbTab === 'unresolved' ? '当前没有未攻克的错题，棒极了！可以切到右侧复习曾经卡壳过的题。' : '还没有提交 ≥3 次才通过的题，继续保持！'}</p>`}
          ` : '<p class="page-sub" style="margin:0">系统会自动收录你提交出错（WA / TLE / RE / CE）的关卡和曾卡壳 ≥3 次的题目，考前直接来这里一键清空错题即可。</p>'}
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------ 插班生起点 */
  function paintCatchUp() {
    const box = view.querySelector('#pg-catchup');
    if (!box) return;
    if (!catchUp.length) {
      box.innerHTML = '';
      return;
    }
    const firstNo = n(catchUp[0].orderIndex) || 1;
    box.innerHTML = `
      <section class="panel panel-notch start-card rise" style="margin-bottom:20px">
        <div class="panel-head">
          <h2>你从这三关补起</h2>
          <span class="chip chip-amber">起点已经开好</span>
        </div>
        <div class="panel-body">
          <p class="start-lead">第 ${catchUp.map((lv) => esc(n(lv.orderIndex) || '?')).join('、')} 关 —— 前面的先不慌，按顺序来。</p>
          <div class="start-chips">
            ${catchUp.map((lv) => `<span class="chip chip-dim">第 ${esc(n(lv.orderIndex) || '?')} 关「${esc(lv.title)}」</span>`).join('')}
          </div>
          <p class="start-foot">${teacherEntry ? '老师替你开好了入口，从它开始就行。' : '补完这三关，就和大家汇合了。'}</p>
          <a class="btn btn-primary btn-sm" href="#/level/${esc(catchUp[0].slug)}">从第 ${esc(firstNo)} 关补起</a>
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------ 薄弱模块 */
  function paintFocus() {
    const box = view.querySelector('#pg-focus');
    if (!box) return;
    if (!weakest) {
      box.innerHTML = '';
      return;
    }
    const gap = n(weakest.total) - n(weakest.passed);
    const list = sectionLevels(weakest.section).filter((lv) => !isPassed(lv)).slice(0, 4);
    const gapTests = sectionLevels(weakest.section)
      .filter((lv) => !isPassed(lv))
      .reduce((s, lv) => s + n(lv.testCount), 0);
    const target = firstOpenIn(weakest.section);
    box.innerHTML = `
      <section class="panel panel-notch focus-card rise" style="margin-bottom:20px">
        <div class="panel-head">
          <h2>最该补的一块</h2>
          <span class="chip chip-amber">还差 ${gap} 关</span>
        </div>
        <div class="panel-body">
          <p class="focus-lead"><b>${esc(weakest.section)}</b> · ${n(weakest.passed)}/${n(weakest.total)} · 约 ${gapTests} 个测试点</p>
          ${SEC_GUIDE[weakest.section] ? `<p class="focus-why">${esc(SEC_GUIDE[weakest.section])}</p>` : ''}
          <div class="focus-chips">
            ${list.map((lv) => {
              const lock = isLocked(lv);
              const rawNo = n(lv.orderIndex);
          const no = (lv.subject === 'python' && rawNo > 30000) ? rawNo - 30000 : (rawNo || '');
              return lock
                ? `<span class="chip chip-dim">第 ${esc(no)} 关「${esc(lv.title)}」未解锁</span>`
                : `<a class="chip chip-dim focus-lv" href="#/level/${esc(lv.slug)}">第 ${esc(no)} 关「${esc(lv.title)}」</a>`;
            }).join('')}
          </div>
          ${target ? `<button type="button" class="btn btn-amber btn-sm" data-goto="${esc(target.slug)}" data-locked="${isLocked(target) ? '1' : '0'}">补这一块</button>` : ''}
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------ 这一路小结 */
  function paintRecap() {
    const box = view.querySelector('#pg-recap');
    if (!box) return;
    if (!(passedCount > 0 && sections.length)) {
      box.innerHTML = '';
      return;
    }
    const firstLine = masteredSections.length
      ? `这一路你拿下了 ${masteredSections.length} 个模块：${masteredSections.map((s) => `<b class="recap-ok">${esc(s.section)}</b>`).join('、')}。`
      : `这一路你过了 ${passedCount} 关，还在打地基。`;
    const secondLine = weakest
      ? `还差一点的是 <b class="recap-todo">「${esc(weakest.section)}」</b>（${n(weakest.passed)}/${n(weakest.total)}），回头补它最划算。`
      : '每个模块都没有明显短板，接着往下走就行。';
    const thirdLine = oneShot > 0 ? `其中 ${oneShot} 关一次就过，手感在线。` : '';
    box.innerHTML = `
      <section class="panel panel-notch recap-card rise" style="margin-bottom:20px">
        <div class="panel-head">
          <h2>这一路你学到了什么</h2>
          ${masteredSections.length ? `<span class="chip chip-dim">${masteredSections.length} 个模块已掌握</span>` : ''}
        </div>
        <div class="panel-body">
          <p class="recap-line">${firstLine}</p>
          <p class="recap-line">${secondLine}</p>
          ${thirdLine ? `<p class="recap-line">${thirdLine}</p>` : ''}
          <div class="recap-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-act="copy">复制这段话</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="print">打印带回家</button>
          </div>
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------ 成就墙 */
  function paintBadges() {
    const box = view.querySelector('#pg-badges');
    if (!box) return;
    box.innerHTML = `
      <section class="panel panel-notch" style="margin-bottom:20px">
        <div class="panel-head">
          <h2>成就墙</h2>
          <span class="chip chip-dim">点亮 ${litBadges}/${badges.length}</span>
        </div>
        <div class="panel-body">
          <div class="achv-grid">
            ${badges.map((b) => `
              <button type="button" class="achv ${b.got ? 'is-on' : ''}" data-badge="${b.id}"
                      aria-label="成就：${esc(b.name)}，${esc(b.desc)}，进度 ${esc(b.prog)}" title="${esc(b.desc)}">
                <span class="achv-ico" aria-hidden="true">${b.icon}</span>
                <span class="achv-name">${esc(b.name)}</span>
                <span class="achv-desc">${esc(b.desc)}</span>
                <span class="achv-prog mono">${esc(b.prog)}</span>
              </button>`).join('')}
          </div>
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------ 模块掌握度 */
  function paintModules() {
    const box = view.querySelector('#pg-modules');
    if (!box) return;
    const rows = sections.map((s, i) => ({ ...s, i }));
    if (state.modSort === 'rate') {
      rows.sort((a, b) => (n(a.passed) / Math.max(1, n(a.total))) - (n(b.passed) / Math.max(1, n(b.total))));
    } else if (state.modSort === 'gap') {
      rows.sort((a, b) => (n(b.total) - n(b.passed)) - (n(a.total) - n(a.passed)));
    } else {
      rows.sort((a, b) => a.i - b.i);
    }

    box.innerHTML = `
      <section class="panel panel-notch" id="pg-modules-panel" style="margin-bottom:20px">
        <div class="panel-head">
          <h2>模块掌握度</h2>
          <div class="mod-tools">
            <span class="chip chip-dim">${sections.length} 个模块</span>
            <div class="seg" role="group" aria-label="模块排序">
              <button type="button" data-mod-sort="order" aria-pressed="${state.modSort === 'order'}">课程顺序</button>
              <button type="button" data-mod-sort="rate" aria-pressed="${state.modSort === 'rate'}">完成率</button>
              <button type="button" data-mod-sort="gap" aria-pressed="${state.modSort === 'gap'}">缺口</button>
            </div>
          </div>
        </div>
        <div class="panel-body">
          ${sections.length ? `<div class="section-list">
            ${rows.map((s) => {
              const t = n(s.total);
              const p = n(s.passed);
              const ratio = t ? Math.round((p / t) * 100) : 0;
              const done = t > 0 && p >= t;
              const target = firstOpenIn(s.section);
              const gap = t - p;
              const open = state.expanded.has(s.section);
              return `
                <div class="section-row mod-row ${done ? 'is-done' : ''}">
                  <div class="section-row-head">
                    <span class="mod-name">
                      <button type="button" class="mod-toggle" data-act="toggle-mod" data-sec="${esc(s.section)}"
                              aria-expanded="${open}" aria-controls="mod-body-${s.i}" title="展开这一模块的关卡">${open ? '▾' : '▸'}</button>
                      ${esc(s.section)}
                      ${SEC_GUIDE[s.section] ? `<span class="sec-guide">${esc(SEC_GUIDE[s.section])}</span>` : ''}
                    </span>
                    <span class="mod-num"><b>${p}/${t}</b> <span class="pct">${ratio}%</span></span>
                  </div>
                  <div class="bar ${done ? '' : ratio > 0 ? 'is-amber' : ''}"
                       role="progressbar" aria-valuemin="0" aria-valuemax="${t}"
                       aria-valuenow="${p}" aria-label="${esc(s.section)} 进度">
                    <i style="width:${ratio}%"></i>
                  </div>
                  <div class="mod-foot">
                    <span class="chip ${done ? 'chip-cyan' : p > 0 ? 'chip-amber' : 'chip-dim'}">${done ? '已掌握' : p > 0 ? '进行中' : '未开始'}</span>
                    <span class="mod-gap mono">${done ? '没有缺口' : `还差 ${gap} 关`}</span>
                    ${!done && target ? `<button type="button" class="btn btn-ghost btn-sm" data-goto="${esc(target.slug)}" data-locked="${isLocked(target) ? '1' : '0'}">补这一块</button>` : ''}
                  </div>
                  <div class="mod-detail" id="mod-body-${s.i}" ${open ? '' : 'hidden'}>
                    ${sectionLevels(s.section).length ? sectionLevels(s.section).map((lv) => {
                      const lvNo = n(lv.orderIndex) || '';
                      const st = isPassed(lv) ? 'passed' : isLocked(lv) ? 'locked' : 'open';
                      const label = st === 'passed' ? '已过' : st === 'locked' ? '未解锁' : '可挑战';
                      return st === 'locked'
                        ? `<span class="mod-lv is-locked">第 ${esc(lvNo)} 关「${esc(lv.title)}」<i>${label}</i></span>`
                        : `<a class="mod-lv is-${st}" href="#/level/${esc(lv.slug)}">第 ${esc(lvNo)} 关「${esc(lv.title)}」<i>${label}</i></a>`;
                    }).join('') : '<span class="chip chip-dim">这一模块还没有关卡</span>'}
                  </div>
                </div>`;
            }).join('')}
          </div>` : `
            <div class="empty-guide">
              <strong>这里还空着，因为你还没开始</strong>
              <p>没关系，从第一关走起。</p>
              <a class="btn btn-primary btn-sm" href="#/map">去看第 1 关</a>
            </div>`}
        </div>
      </section>`;
  }

  /* ------------------------------------------------------------ 关卡清单 */
  function filteredLevels() {
    const q = state.query.trim().toLowerCase();
    return levels.filter((lv) => {
      const passed = isPassed(lv);
      const locked = isLocked(lv);
      if (state.filter === 'passed' && !passed) return false;
      if (state.filter === 'open' && (passed || locked)) return false;
      if (state.filter === 'locked' && !locked) return false;
      if (!q) return true;
      return `${lv.title || ''} ${lv.section || ''} ${lv.topic || ''}`.toLowerCase().includes(q);
    });
  }

  function sortLevels(list) {
    const arr = [...list];
    if (state.lvSort === 'difficulty') {
      arr.sort((a, b) => n(a.difficulty) - n(b.difficulty) || n(a.orderIndex) - n(b.orderIndex));
    } else if (state.lvSort === 'tests') {
      arr.sort((a, b) => n(b.testCount) - n(a.testCount) || n(a.orderIndex) - n(b.orderIndex));
    } else {
      arr.sort((a, b) => n(a.orderIndex) - n(b.orderIndex));
    }
    return arr;
  }

  function levelBadge(lv) {
    if (isPassed(lv)) return '<span class="chip chip-cyan">已过</span>';
    if (isLocked(lv)) return '<span class="chip chip-dim">未解锁</span>';
    return `<span class="chip chip-amber">${esc(lv.bestVerdict || '待挑战')}</span>`;
  }

  function paintLevelBody() {
    const body = view.querySelector('#pg-lv-body');
    const count = view.querySelector('#pg-lv-count');
    if (!body) return;
    const list = sortLevels(filteredLevels());
    if (count) count.textContent = `${list.length} / ${levels.length} 关`;

    if (!list.length) {
      body.innerHTML = `
        <div class="empty-guide">
          <strong>没有符合条件的关卡</strong>
          <p>换个词，或者把筛选放宽一点。</p>
          <button type="button" class="btn btn-primary btn-sm" data-act="reset-filter">清除筛选</button>
        </div>`;
      return;
    }

    if (state.lvView === 'list') {
      body.innerHTML = `<div class="lv-rows">
        ${list.map((lv) => {
          const passed = isPassed(lv);
          const locked = isLocked(lv);
          const rawNo = n(lv.orderIndex);
          const no = (lv.subject === 'python' && rawNo > 30000) ? rawNo - 30000 : (rawNo || '');
          const hint = n(lv.hintOpened);
          return `
            <a class="lv-row ${passed ? 'is-passed' : locked ? 'is-locked' : 'is-open'}" href="#/level/${esc(lv.slug)}">
              <span class="lv-no mono">${esc(String(no).padStart(2, '0'))}</span>
              <span class="lv-row-main">
                <b>${esc(lv.title)}</b>
                <small>${esc(lv.section || '')}${lv.topic ? ` · ${esc(lv.topic)}` : ''}${hint > 0 ? ` · 提示 ${hint}/3` : ''}</small>
              </span>
              <span class="lv-row-meta">${difficultyDots(lv.difficulty)}<span class="mono">${n(lv.testCount)} 点</span></span>
              ${levelBadge(lv)}
            </a>`;
        }).join('')}
      </div>`;
      return;
    }

    body.innerHTML = `<div class="level-grid">
      ${list.map((lv) => {
        const passed = isPassed(lv);
        const locked = isLocked(lv);
        const rawNo = n(lv.orderIndex);
          const no = (lv.subject === 'python' && rawNo > 30000) ? rawNo - 30000 : (rawNo || '');
        const hint = n(lv.hintOpened);
        return `
          <a class="level-card ${passed ? 'is-passed' : locked ? 'is-locked' : 'is-open'}"
             href="#/level/${esc(lv.slug)}">
            <div class="level-card-top">
              <span class="level-no">LV.${String(no).padStart(2, '0')}</span>
              ${levelBadge(lv)}
            </div>
            <h3>${esc(lv.title)}</h3>
            <div class="level-card-meta">
              <span>${esc(lv.section || '')}</span>
              ${difficultyDots(lv.difficulty)}
              <span class="mono">${n(lv.testCount)} 点</span>
            </div>
            <div class="lv-extra">
              ${hint > 0 ? `<span>提示 ${hint}/3</span>` : '<span>没用提示</span>'}
              ${!passed && lv.bestVerdict ? `<span>上次 ${esc(lv.bestVerdict)}</span>` : ''}
            </div>
          </a>`;
      }).join('')}
    </div>`;
  }

  function paintLevels() {
    const box = view.querySelector('#pg-levels');
    if (!box) return;
    if (!levels.length) {
      box.innerHTML = '';
      return;
    }
    const counts = {
      all: levels.length,
      passed: passedLevels.length,
      open: openLevels.length,
      locked: lockedLevels.length,
    };
    box.innerHTML = `
      <section class="panel panel-notch" id="pg-levels-panel">
        <div class="panel-head">
          <h2>关卡清单</h2>
          <span class="chip chip-dim" id="pg-lv-count" aria-live="polite">${levels.length} / ${levels.length} 关</span>
        </div>
        <div class="lv-tools">
          <div class="search-box">
            <input id="pg-search" type="search" autocomplete="off" placeholder="搜关卡名 / 模块 / 知识点"
                   aria-label="搜索关卡" value="${esc(state.query)}">
            <button type="button" class="search-clear" data-act="clear-search" aria-label="清空搜索">×</button>
          </div>
          <div class="seg" role="group" aria-label="筛选关卡">
            <button type="button" data-filter="all" aria-pressed="${state.filter === 'all'}">全部 ${counts.all}</button>
            <button type="button" data-filter="passed" aria-pressed="${state.filter === 'passed'}">已过 ${counts.passed}</button>
            <button type="button" data-filter="open" aria-pressed="${state.filter === 'open'}">可挑战 ${counts.open}</button>
            <button type="button" data-filter="locked" aria-pressed="${state.filter === 'locked'}">未解锁 ${counts.locked}</button>
          </div>
          <label class="lv-sort">排序
            <select data-lv-sort aria-label="关卡排序">
              <option value="order" ${state.lvSort === 'order' ? 'selected' : ''}>关卡顺序</option>
              <option value="difficulty" ${state.lvSort === 'difficulty' ? 'selected' : ''}>难度从低到高</option>
              <option value="tests" ${state.lvSort === 'tests' ? 'selected' : ''}>题量从多到少</option>
            </select>
          </label>
          <div class="seg" role="group" aria-label="清单视图">
            <button type="button" data-lv-view="grid" aria-pressed="${state.lvView === 'grid'}">卡片</button>
            <button type="button" data-lv-view="list" aria-pressed="${state.lvView === 'list'}">列表</button>
          </div>
        </div>
        <div class="panel-body" id="pg-lv-body"></div>
      </section>`;
    paintLevelBody();
  }

  /* ------------------------------------------------------------ 事件绑定 */
  const timers = [];
  let ringTimers = [];

  function wireRingWhisper() {
    ringTimers.forEach((t) => clearTimeout(t));
    ringTimers = [];
    const wrap = view.querySelector('.ring-wrap');
    const whisper = view.querySelector('.ring-whisper');
    if (!wrap || !whisper || totalCount === 0) return;
    const pct = metricPct();
    const words = pct >= 100 ? '数完了，我服你。'
      : pct >= 50 ? '过半啦，我数得清。'
        : pct >= 1 ? '零号替你数着呢，慢慢来。'
          : '我也在起点等你。';
    let armTimer = null;
    let hideTimer = null;
    let shown = false;
    const hide = () => {
      shown = false;
      clearTimeout(hideTimer);
      whisper.classList.remove('is-on');
      wrap.classList.remove('is-whispering');
    };
    const show = () => {
      if (shown) return;
      shown = true;
      whisper.textContent = words;
      whisper.classList.add('is-on');
      wrap.classList.add('is-whispering');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(hide, 3000);
      ringTimers.push(hideTimer);
    };
    const arm = (ms) => {
      clearTimeout(armTimer);
      armTimer = setTimeout(show, ms);
      ringTimers.push(armTimer);
    };
    const disarm = () => clearTimeout(armTimer);

    if (!window.matchMedia || window.matchMedia('(hover: hover)').matches) {
      wrap.addEventListener('mouseenter', () => arm(1000));
      wrap.addEventListener('mouseleave', () => { disarm(); hide(); });
    }
    wrap.addEventListener('touchstart', () => arm(600), { passive: true });
    wrap.addEventListener('touchend', () => disarm());
    wrap.addEventListener('touchmove', () => { disarm(); hide(); }, { passive: true });
    wrap.addEventListener('touchcancel', () => { disarm(); hide(); });
  }

  function onClick(e) {
    const lockedLink = e.target.closest('.level-card.is-locked, .lv-row.is-locked');
    if (lockedLink) {
      e.preventDefault();
      sfx.error();
      toast('这一关还没解锁，先通过上一关', 'warn');
      return;
    }

    const scrollBtn = e.target.closest('[data-scroll]');
    if (scrollBtn) {
      const target = view.querySelector(`#${scrollBtn.dataset.scroll}`);
      const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (target) target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      sfx.tick();
      return;
    }

    const wbTabBtn = e.target.closest('[data-wb-tab]');
    if (wbTabBtn) {
      wbTab = wbTabBtn.dataset.wbTab === 'reviewed' ? 'reviewed' : 'unresolved';
      sfx.tick();
      paintWrongbook();
      return;
    }

    const metricBtn = e.target.closest('[data-metric]');
    if (metricBtn) {
      state.metric = metricBtn.dataset.metric === 'modules' ? 'modules' : 'levels';
      savePrefs(state);
      sfx.tick();
      paintOverview();
      return;
    }

    const modSortBtn = e.target.closest('[data-mod-sort]');
    if (modSortBtn) {
      state.modSort = modSortBtn.dataset.modSort;
      savePrefs(state);
      sfx.tick();
      paintModules();
      return;
    }

    const toggle = e.target.closest('[data-act="toggle-mod"]');
    if (toggle) {
      const sec = toggle.dataset.sec;
      if (state.expanded.has(sec)) state.expanded.delete(sec);
      else state.expanded.add(sec);
      sfx.click();
      paintModules();
      return;
    }

    const goto = e.target.closest('[data-goto]');
    if (goto) {
      if (goto.dataset.locked === '1') {
        sfx.error();
        toast('这一关还没解锁，先把前面的补上', 'warn');
        return;
      }
      sfx.click();
      location.hash = `#/level/${goto.dataset.goto}`;
      return;
    }

    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) {
      state.filter = filterBtn.dataset.filter;
      savePrefs(state);
      sfx.tick();
      paintLevels();
      return;
    }

    const viewBtn = e.target.closest('[data-lv-view]');
    if (viewBtn) {
      state.lvView = viewBtn.dataset.lvView;
      savePrefs(state);
      sfx.tick();
      paintLevels();
      return;
    }

    const clearSearch = e.target.closest('[data-act="clear-search"]');
    if (clearSearch) {
      state.query = '';
      sfx.click();
      paintLevels();
      const input = view.querySelector('#pg-search');
      if (input) input.focus();
      return;
    }

    const resetFilter = e.target.closest('[data-act="reset-filter"]');
    if (resetFilter) {
      state.filter = 'all';
      state.query = '';
      savePrefs(state);
      sfx.click();
      paintLevels();
      return;
    }

    const badgeBtn = e.target.closest('[data-badge]');
    if (badgeBtn) {
      const b = badges.find((x) => x.id === badgeBtn.dataset.badge);
      if (b) {
        if (b.got) toast(`${b.name}已点亮：${b.desc}`, 'ok', '成就');
        else toast(`还差一点：${b.desc}（${b.prog}）`, 'info', '成就');
        sfx.tick();
      }
      return;
    }

    const repBtn = e.target.closest('[data-week-report]');
    if (repBtn) {
      sfx.click();
      exportWeeklyReport();
      return;
    }

    const act = e.target.closest('[data-act]');
    if (!act) return;

    if (act.dataset.act === 'refresh') {
      sfx.click();
      renderProgress(view);
    } else if (act.dataset.act === 'copy') {
      copyText(summaryText()).then((ok) => {
        if (ok) toast('学习小结已复制，可以贴到作业本或发给老师。', 'ok');
        else toast('这台机器不让复制，先按打印保存一份。', 'warn');
        sfx.tick();
      });
    } else if (act.dataset.act === 'print') {
      sfx.click();
      window.print();
    } else if (act.dataset.act === 'kbd') {
      const panel = view.querySelector('#pg-kbd');
      const open = panel && panel.hidden;
      if (panel) panel.hidden = !open;
      act.setAttribute('aria-expanded', String(!!open));
      sfx.tick();
    }
  }

  function onInput(e) {
    if (e.target && e.target.id === 'pg-search') {
      state.query = e.target.value;
      paintLevelBody();
    }
  }

  function onChange(e) {
    if (e.target && e.target.id === 'pgWeekGoal') {
      weekGoal = Math.max(1, Math.min(20, Number(e.target.value) || 3));
      try { localStorage.setItem(WEEK_GOAL_KEY, String(weekGoal)); } catch { /* 隐私模式 */ }
      sfx.tick();
      paintOverview();
      return;
    }
    if (e.target && e.target.matches('[data-lv-sort]')) {
      state.lvSort = e.target.value;
      savePrefs(state);
      sfx.tick();
      paintLevels();
    }
  }

  function onKey(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (e.key === 'Escape') {
      const panel = view.querySelector('#pg-kbd');
      if (panel && !panel.hidden) {
        panel.hidden = true;
        const btn = view.querySelector('[data-act="kbd"]');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === '/') {
      e.preventDefault();
      e.stopPropagation();
      const input = view.querySelector('#pg-search');
      if (input) input.focus();
    } else if (key === 'g') {
      location.hash = '#/map';
    } else if (key === 'c' && nextUp) {
      location.hash = `#/level/${nextUp.slug}`;
    } else if (key === 'r') {
      renderProgress(view);
    } else if (e.key === '?' || e.key === '？' || (e.shiftKey && e.code === 'Slash')) {
      const panel = view.querySelector('#pg-kbd');
      const btn = view.querySelector('[data-act="kbd"]');
      if (panel) {
        panel.hidden = !panel.hidden;
        if (btn) btn.setAttribute('aria-expanded', String(!panel.hidden));
      }
    }
  }

  const closeMoreActions = () => {
    const det = view.querySelector('details.pg-more-actions[open]');
    if (det) det.open = false;
  };
  const onDocClickCloseMore = (e) => {
    const det = view.querySelector('details.pg-more-actions[open]');
    if (!det) return;
    if (!det.contains(e.target) || e.target.closest('[data-act="print"]')) {
      det.open = false;
    }
  };
  const onEscCloseMore = (e) => {
    if (e.key === 'Escape') closeMoreActions();
  };
  view.addEventListener('click', onClick);
  view.addEventListener('input', onInput);
  view.addEventListener('change', onChange);
  window.addEventListener('keydown', onKey);
  document.addEventListener('click', onDocClickCloseMore);
  window.addEventListener('keydown', onEscCloseMore);
  window.addEventListener('beforeprint', closeMoreActions);

  paintOverview();
  paintNext();
  paintWrongbook();
  paintCatchUp();
  paintFocus();
  paintRecap();
  paintBadges();
  paintModules();
  paintLevels();

  /* #34 页尾哨兵：滚到清单末尾 20px 内出现一次，3 秒后自己走 */
  const tail = view.querySelector('[data-end-note]');
  let io = null;
  if (tail && 'IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      io.disconnect();
      tail.innerHTML = `${ZERO_AVATAR}<span>${allPassed
        ? '全看完了，零号服了，去歇会儿吧。'
        : '翻到底啦，后面真的没有了 —— 零号也找过。'}</span>`;
      requestAnimationFrame(() => tail.classList.add('is-in'));
      const t = setTimeout(() => {
        tail.classList.add('is-out');
        setTimeout(() => tail.remove(), 300);
      }, 3000);
      timers.push(t);
    }, { rootMargin: '0px 0px 20px 0px', threshold: 0 });
    io.observe(tail);
  }

  activeCleanup = () => {
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('click', onDocClickCloseMore);
    window.removeEventListener('keydown', onEscCloseMore);
    window.removeEventListener('beforeprint', closeMoreActions);
    view.removeEventListener('click', onClick);
    view.removeEventListener('input', onInput);
    view.removeEventListener('change', onChange);
    if (io) io.disconnect();
    timers.forEach((t) => clearTimeout(t));
    ringTimers.forEach((t) => clearTimeout(t));
  };
  return activeCleanup;
}
