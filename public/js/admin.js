'use strict';

/**
 * 教师后台前端
 *
 * 三个硬约束（都是因为用的人是老师，不是工程师）：
 *   1. 每个动作都是按钮，页面上不出现任何命令、路径、SQL
 *   2. 出错要给「接下来做什么」，不是给错误码
 *   3. 所有来自数据库的文字都要 esc()，学生昵称里可能有 < > &
 *
 * 与后端约定：
 *   - 所有写操作带 X-CSRF-Token（值来自 cs_crf cookie）
 *   - passRate 是 0-100 的整数，null 表示还没人提交过
 */

const state = {
  me: null,
  students: [],
  levels: [],
  hints: [],
  view: 'table',
  search: '',
  classFilter: '',                       // ''=全部班级；'__none__'=未分班；其他=班名
  sort: { key: 'createdAt', dir: -1 },   // 新注册的排前面
  unlock: null,                          // 全站限时解锁状态 { until, active }
  levelSort: { key: 'orderIndex', dir: 1 },
  levelSection: '',
  bulkMode: 'count',
  resets: [],
  tab: 'today',
  classes: [],
  submissions: [],
  subSince: 0,
  subFilter: 'all',
  subUnseen: 0,
  today: null,
  attention: [],
  created: [],
};
window.CQAdminState = state;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

// ---------- 基础工具 ----------

function esc(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csrfToken() {
  const m = document.cookie.match(/(?:^|;\s*)cs_crf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && method !== 'HEAD') headers['X-CSRF-Token'] = csrfToken();

  const res = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 204) return null;

  const raw = await res.text();
  let data = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const message = (data && data.error && data.error.message) || `请求失败（${res.status}）`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

let toastTimer = null;
function toast(message, bad = false) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.toggle('bad', Boolean(bad));
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, bad ? 5200 : 2600);
}

function fmtAbs(iso) {
  if (!iso) return '';
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  // 用浏览器本地时区即可：老师坐在国内，机器也是国内时区
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
}

function fmtRel(iso) {
  if (!iso) return '从未';
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '从未';
  const diff = Date.now() - t;
  if (diff < 60 * 1000) return '刚刚';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  if (diff < 30 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / 86400000)} 天前`;
  return fmtAbs(iso).slice(0, 10);
}

// ---------- 5 秒可撤销 ----------

/**
 * 「先别发请求，给你 5 秒后悔」。
 * 原来的确认弹窗照旧留着：确认是防误点，撤销是防「确认完才发现点错人」。
 */
let undoTimer = null;
let undoCountdown = null;
let undoToken = 0;
let undoRunning = false;

function clearUndoTimers() {
  if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
  if (undoCountdown) { clearInterval(undoCountdown); undoCountdown = null; }
}

function undoPending() {
  return Boolean(undoTimer) || undoRunning;
}

function showUndoBar({ label, run, onCancel, onDone }) {
  const bar = $('#undoBar');
  if (!bar) return;
  // 两个动作挤在同一个 5 秒里时，早的那个会被后来的覆盖 —— 直接挡住，
  // 不能静默丢掉老师已经确认过的操作
  if (undoPending()) {
    toast('上一个操作还在 5 秒撤销期，等它走完再点。', true);
    return;
  }
  clearUndoTimers();
  const token = ++undoToken;
  let left = 5;
  let running = false;

  bar.hidden = false;
  bar.classList.remove('bad');
  bar.innerHTML = '<span class="undo-text">' + esc(label) + '</span>'
    + '<button type="button" class="btn sm" id="undoCancel">撤销 (' + left + ')</button>';

  const cancelBtn = $('#undoCancel');
  cancelBtn.addEventListener('click', () => {
    clearUndoTimers();
    undoToken += 1;
    if (onCancel) onCancel();
    bar.classList.remove('bad');
    bar.innerHTML = '<span class="undo-text">已撤销，什么都没改。</span>';
    setTimeout(() => {
      // 这期间要是又排了新的动作，就别把新提示条关掉
      if (token + 1 === undoToken && !bar.classList.contains('bad')) {
        bar.hidden = true;
        bar.innerHTML = '';
      }
    }, 2600);
  });

  undoCountdown = setInterval(() => {
    left -= 1;
    if (left > 0 && cancelBtn.isConnected) cancelBtn.textContent = '撤销 (' + left + ')';
  }, 1000);

  const attempt = async () => {
    if (running) return;
    running = true;
    undoRunning = true;
    clearUndoTimers();
    bar.hidden = false;
    bar.classList.remove('bad');
    bar.innerHTML = '<span class="undo-text">' + esc(label) + ' 正在处理…</span>';
    try {
      await run();
      bar.hidden = true;
      bar.innerHTML = '';
    } catch (e) {
      bar.hidden = false;
      bar.classList.add('bad');
      bar.innerHTML = '<span class="undo-text">没成功，可重试。' + esc(e.message || '') + '</span>';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn sm';
      retry.textContent = '重试';
      retry.addEventListener('click', () => {
        retry.disabled = true;
        running = false;
        attempt();
      });
      bar.appendChild(retry);
    } finally {
      undoRunning = false;
      if (onDone) onDone();
    }
  };

  undoTimer = setTimeout(attempt, 5000);
}

// ---------- 启动与登录 ----------

// bindStatic 只绑一次：登录成功后会再跑一次 boot()，重复绑会变成点一下发两次请求
let bound = false;
let statusTimer = null;

async function boot() {
  if (!bound) {
    bindStatic();
    initDock();
    initTableHScroll();
    bound = true;
  }

  let me = null;
  try {
    const data = await api('/api/auth/me');
    me = data.user;
  } catch {
    me = null;
  }

  if (!me) return showLogin('');
  if (me.role !== 'teacher') return showLogin('这个账号是学生账号，教师后台只能用老师账号登录。');

  state.me = me;
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#whoami').textContent = `${me.displayName || me.username}（老师）`;
  $('#footTime').textContent = fmtAbs(new Date().toISOString());
  renderMonthCheck();

  // 报表拉失败（例如数据库挂了）只弹提示，不能把老师踢回登录页 ——
  // 他还登录着，踢回去只会让人以为账号出问题了
  try {
    await Promise.all([loadUnlockState(), loadClasses(), loadOverview()]);
  } catch (e) {
    toast(`数据没加载出来：${e.message}`, true);
  }

  refreshStatus();
  if (!statusTimer) statusTimer = setInterval(refreshStatus, 30 * 1000);
  if (typeof watchBuild === 'function') watchBuild();
  initFeedback();
  refreshSubmissions(true);
  if (!subTimer) subTimer = setInterval(() => {
    const modal = document.getElementById('adCodeInspectModal');
    if ((typeof subExpanded !== 'undefined' && subExpanded.size > 0) || (modal && !modal.hidden)) return;
    refreshSubmissions(false);
  }, 5000);
  return undefined;
}

function showLogin(message) {
  if (typeof statusTimer !== 'undefined' && statusTimer) { clearInterval(statusTimer); statusTimer = null; }
  if (typeof subTimer !== 'undefined' && subTimer) { clearInterval(subTimer); subTimer = null; }
  if (typeof fbPollTimer !== 'undefined' && fbPollTimer) { clearInterval(fbPollTimer); fbPollTimer = null; }
  closeDockPanel();   // 退出登录时收起「更多」，别让焦点留在隐藏节点上
  $('#app').hidden = true;
  $('#login').hidden = false;
  const err = $('#loginErr');
  err.textContent = message;
  err.hidden = !message;
  $('#loginUser').focus();
}

async function doLogin(event) {
  event.preventDefault();
  const username = $('#loginUser').value.trim();
  const password = $('#loginPass').value;
  const btn = $('#loginForm button[type="submit"]');
  const err = $('#loginErr');
  err.hidden = true;
  btn.disabled = true;
  btn.textContent = '登录中…';

  try {
    // 登录接口不校验 CSRF（那时还没有令牌），所以这里只发 JSON
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error((data && data.error && data.error.message) || '登录失败，请检查账号密码');
    }
    $('#loginPass').value = '';
    await boot();
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = '登录';
  }
}

// ---------- 状态灯 ----------

function setLamp(name, level, title) {
  const el = document.querySelector(`.lamp[data-lamp="${name}"]`);
  if (!el) return;
  el.classList.remove('ok', 'warn', 'bad');
  if (level) el.classList.add(level);
  if (title) el.title = title;
}

async function refreshStatus() {
  let health = null;
  let queueInfo = null;

  try {
    const res = await fetch('/api/health?deep=1', { credentials: 'same-origin' });
    health = await res.json();
  } catch {
    health = null;
  }
  try {
    queueInfo = await api('/api/admin/status');
  } catch {
    queueInfo = null;
  }

  const notes = [];
  const checks = (health && health.checks) || {};

  // 数据库
  if (!health) {
    setLamp('database', 'bad', '连不上服务器');
    notes.push({ bad: true, text: '连不上服务器：先刷新页面；一直不行就问技术同事，看云服务器上的程序是不是还在运行。' });
  } else if (checks.database && checks.database.ok) {
    setLamp('database', 'ok', checks.database.message || '连接正常');
  } else {
    setLamp('database', 'bad', (checks.database && checks.database.message) || '连不上数据库');
    const d = checks.database || {};
    notes.push({
      bad: true,
      text: `数据库这会儿连不上，先看一眼服务器上的数据库是不是停了。${d.hint || ''} 处理完回来点右上角「刷新」即可，不用重启服务。`,
    });
  }

  // 判题服务
  if (!health) {
    setLamp('judge', 'bad', '未知');
  } else if (checks.judge && checks.judge.ok) {
    setLamp('judge', 'ok', checks.judge.message || '可用');
  } else {
    const j = checks.judge || {};
    setLamp('judge', 'bad', j.message || '不可用');
    notes.push({
      bad: false,
      text: `判题这会儿慢，代码先存着，别反复交。${j.hint || '学生可以继续看题和写代码，等它恢复后再交。'}`,
    });
  }

  // 队列
  if (!queueInfo || !queueInfo.queue) {
    setLamp('queue', null, '读不到队列状态');
  } else {
    const q = queueInfo.queue;
    if (q.queued > 20) {
      setLamp('queue', 'warn', `排队 ${q.queued}`);
      notes.push({
        bad: false,
        text: `队列：有 ${q.queued} 份代码在排队（正在评测 ${q.running} 份）。这是判题服务变慢的正常表现，先让学生继续写下一题，别让大家反复点「提交」。`,
      });
    } else if (q.queued > 0) {
      setLamp('queue', 'ok', `排队 ${q.queued}，评测中 ${q.running}`);
    } else {
      setLamp('queue', 'ok', `空闲（同时最多评测 ${q.concurrency} 份）`);
    }
  }

  const strip = $('#statusStrip');
  if (notes.length === 0) {
    strip.hidden = true;
    strip.innerHTML = '';
    return;
  }
  strip.hidden = false;
  strip.innerHTML = notes
    .map((n) => `<div class="item${n.bad ? ' bad' : ''}">${esc(n.text)}</div>`)
    .join('');
}

// ---------- 数据加载 ----------

async function loadOverview() {
  const data = await api('/api/admin/overview');
  state.students = data.students || [];
  state.levels = data.levels || [];
  state.hints = data.hints || [];
  state.today = data.today || null;
  state.attention = data.attention || [];
  state.wrongRadar = data.wrongRadar || [];
  renderUnlockBar();
  loadSpecial();
  renderStudents();
  renderLevels();
  renderTodayPanel();
  renderWrongRadar();
  renderAttention();
  refreshHomeHero();
}

// ---------- 学生 ----------

function studentValue(s, key) {
  if (key === 'createdAt') return s.createdAt ? new Date(s.createdAt).getTime() : 0;
  switch (key) {
    case 'passedCount':
      return s.passedCount;
    case 'gespPassed':
      return s.gespPassed || 0;
    case 'lastActiveAt':
      return s.lastActiveAt ? new Date(s.lastActiveAt).getTime() : 0;
    case 'cohort':
      return s.cohort || '（未分班）';
    case 'displayName':
      return s.displayName || '';
    default:
      return s.username || '';
  }
}

/** 考级列：没刷过显示 —；刷过给「通过数/总数 · 最高级别」，悬停看完整说明 */
function gespCell(s) {
  const total = s.gespTotal || 0;
  if (!s.gespAttempted) return '<span class="muted">—</span>';
  const grade = s.gespMaxGrade ? ` · ${s.gespMaxGrade} 级` : '';
  const tip = `考级刷题：做过 ${s.gespAttempted} 道，通过 ${s.gespPassed} 道，最高刷到 ${s.gespMaxGrade || '—'} 级（共 ${total} 道）`;
  return `<span title="${esc(tip)}"><b>${s.gespPassed}</b>/${total}${grade}</span>`;
}

function sortedStudents() {
  const keyword = state.search.trim().toLowerCase();
  const rows = state.students.filter((s) => {
    // 班级筛选：''=全部；'__none__'=未分班；其他值精确匹配班名
    if (state.classFilter === '__none__' && s.cohort) return false;
    if (state.classFilter && state.classFilter !== '__none__' && s.cohort !== state.classFilter) return false;
    if (!keyword) return true;
    return `${s.username} ${s.displayName} ${s.cohort || ''}`.toLowerCase().includes(keyword);
  });

  const { key, dir } = state.sort;
  rows.sort((a, b) => {
    const va = studentValue(a, key);
    const vb = studentValue(b, key);
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    const cmp = String(va).localeCompare(String(vb), 'zh-CN');
    return cmp * dir;
  });
  return rows;
}

function groupByCohort(rows) {
  const map = new Map();
  for (const s of rows) {
    const key = s.cohort || '（未分班）';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(s);
  }
  // 按注册时间排序时：哪个班有最新的学生，哪个班排最前（新账号优先可见）
  if (state.sort.key === 'createdAt') {
    const newest = (arr) => Math.max.apply(null, arr.map((x) => (x.createdAt ? new Date(x.createdAt).getTime() : 0)));
    return Array.from(map.entries()).sort(([, a], [, b]) => newest(b) - newest(a));
  }
  // 其余排序：班级名按拼音，未分班放最后
  return Array.from(map.entries()).sort(([a], [b]) => {
    if (a === '（未分班）') return 1;
    if (b === '（未分班）') return -1;
    return a.localeCompare(b, 'zh-CN');
  });
}

function sortHeader(key, label, extraClass = '') {
  const active = state.sort.key === key;
  const arrow = active ? `<span class="arrow">${state.sort.dir > 0 ? '▲' : '▼'}</span>` : '';
  return `<th class="sortable ${extraClass}" data-sort="${key}">${label}${arrow}</th>`;
}

/** 行内分班下拉：选完立即调接口，支持当场新建班级 */
function cohortSelect(s) {
  const opts = ['<option value="">未分班</option>']
    .concat(state.classes.map((c) => '<option value="' + esc(c.name) + '"'
      + (c.name === s.cohort ? ' selected' : '') + '>' + esc(c.name) + '</option>'))
    .concat(['<option value="__NEW__">＋ 新建并分入班级…</option>'])
    .join('');
  return '<select class="cohort-select" data-cohort-id="' + s.id + '"'
    + ' title="选择班级，选完立即生效">' + opts + '</select>';
}

function actionButtons(s) {
  return `<div class="row-actions">
    <button type="button" class="btn sm" data-act="message" data-id="${s.id}">✉ 留言</button>
    <button type="button" class="btn sm" data-act="report" data-id="${s.id}">学习报告</button>
    <button type="button" class="btn sm" data-act="rename" data-id="${s.id}">改学号</button>
    <button type="button" class="btn sm" data-act="reset" data-id="${s.id}">重置密码</button>
    <button type="button" class="btn sm" data-act="unlock" data-id="${s.id}">解锁关卡</button>
    <button type="button" class="btn sm" data-act="points" data-id="${s.id}">积分纠错</button>
    <button type="button" class="btn sm danger" data-act="archive" data-id="${s.id}">归档</button>
    <button type="button" class="btn sm danger" data-act="delete" data-id="${s.id}">删除</button>
  </div>`;
}

function statusTag(s) {
  const tags = [];
  if (s.online) tags.push('<span class="tag online">● 在线</span>');
  else if (s.online === false) tags.push('<span class="tag offline">○ 离线</span>');
  if (s.locked) tags.push('<span class="tag locked">🔒 管控中</span>');
  if (s.atRisk) tags.push('<span class="tag bad">掉队</span>');
  else if (s.passedCount > 0) tags.push('<span class="tag ok">正常</span>');
  else tags.push('<span class="tag">未开始</span>');
  return tags.join(' ');
}

function renderStudents() {
  const rows = sortedStudents();
  const total = state.students.length;
  const atRisk = state.students.filter((s) => s.atRisk).length;
  // 摘要按「筛选后」算：老师选了某个班时，看到的是这个班的口径
  const shownRisk = rows.filter((s) => s.atRisk).length;
  $('#studentSummary').textContent = rows.length === total
    ? `共 ${total} 人 · 掉队 ${atRisk} 人`
    : `筛选出 ${rows.length} 人（共 ${total} 人） · 掉队 ${shownRisk} 人`;

  const wrap = $('#studentTableWrap');
  const cards = $('#studentCards');
  wrap.hidden = state.view !== 'table';
  cards.hidden = state.view !== 'cards';

  if (rows.length === 0) {
    const why = state.classFilter
      ? '这个筛条件下没有学生。换一个班级，或清掉筛选。'
      : '还没有学生。到「开班」标签页批量建号。';
    wrap.innerHTML = `<div class="empty">${why}</div>`;
    cards.innerHTML = `<div class="empty">${why}</div>`;
    return;
  }

  if (state.view === 'cards') {
    cards.innerHTML = rows
      .map((s) => `
        <div class="student-card${s.atRisk ? ' at-risk' : ''}">
          <div class="name">${esc(s.displayName)} <span class="muted">${esc(s.username)}</span></div>
          <div class="meta">班级：${cohortSelect(s)} · 已过 ${s.passedCount}/${s.totalLevels} 关${isNewStudent(s) ? ' · <span class="tag new">新</span>' : ''}</div>
          <div class="meta">考级：${gespCell(s)} · 最后活跃：${esc(fmtRel(s.lastActiveAt))} ${statusTag(s)}</div>
          <div class="acts">${actionButtons(s)}</div>
        </div>`)
      .join('');
    return;
  }

  const head = `<thead><tr>
    ${sortHeader('username', '学号')}
    ${sortHeader('displayName', '昵称')}
    ${sortHeader('cohort', '班级')}
    ${sortHeader('createdAt', '注册')}
    ${sortHeader('passedCount', '已过关', 'num')}
    ${sortHeader('gespPassed', '考级', 'num')}
    ${sortHeader('lastActiveAt', '最后活跃')}
    <th>状态</th>
    <th>操作</th>
  </tr></thead>`;

  const body = groupByCohort(rows)
    .map(([cohort, group]) => {
      const groupRow = `<tr class="group-row"><td colspan="9">${esc(cohort)} · ${group.length} 人</td></tr>`;
      const items = group
        .map((s) => `<tr class="${s.atRisk ? 'at-risk' : ''}">
          <td class="mono">${esc(s.username)}${isNewStudent(s) ? '<span class="tag new">新</span>' : ''}</td>
          <td>${esc(s.displayName)}</td>
          <td>${cohortSelect(s)}</td>
          <td class="mono">${s.createdAt ? esc(fmtAbs(s.createdAt).slice(5, 10)) : ''}</td>
          <td class="num">${s.passedCount}/${s.totalLevels}</td>
          <td class="num">${gespCell(s)}</td>
          <td title="${esc(fmtAbs(s.lastActiveAt))}">${esc(fmtRel(s.lastActiveAt))}</td>
          <td>${statusTag(s)}</td>
          <td>${actionButtons(s)}</td>
        </tr>`)
        .join('');
      return groupRow + items;
    })
    .join('');

  wrap.innerHTML = `<table>${head}<tbody>${body}</tbody></table>`;
}
window.CQAdminRenderStudents = renderStudents;

// ---------- 今日卡点 & 谁没来 ----------

/**
 * 三色条：形状 + 中文 + 颜色三者同时在场。
 * 只靠颜色的话，色弱老师 / 投屏偏色时等于没信息（创意 #27）。
 */
const TODAY_BARS = [
  { key: 'CE', shape: '▲', cls: 'ce', label: 'CE 没编译过' },
  { key: 'WA', shape: '■', cls: 'wa', label: 'WA 答案不对' },
  { key: 'TLE', shape: '—', cls: 'tle', label: 'TLE 超时' },
];

function todayTip(key, n, isTop) {
  if (key === 'CE') {
    if (!n) return '今天没有 CE，编译这一关稳。';
    if (isTop) return 'CE 偏多：今天花 3 分钟讲 #include 和 main。';
    return `有 ${n} 次 CE：让学生先看报错第一行，多半是少个分号或括号。`;
  }
  if (key === 'WA') {
    if (!n) return '今天没有 WA，答案都对上了。';
    if (isTop) return 'WA 偏多：拿一组样例，带学生在纸上手动走一遍。';
    return `有 ${n} 次 WA：先对输出格式，再查边界。`;
  }
  if (!n) return '今天没有 TLE，速度都够。';
  if (isTop) return 'TLE 偏多：今天讲一下循环边界和数据范围。';
  return `有 ${n} 次 TLE：可能没看清数据范围，O(n²) 顶不住。`;
}

function syncTodayPanel() {
  const panel = $('#todayPanel');
  if (!panel) return;
  const bars = $('#todayBars');
  const attn = $('#todayAttn');
  const barsEmpty = !bars || bars.hidden || !bars.innerHTML;
  const attnEmpty = !attn || attn.hidden || !attn.innerHTML;
  panel.hidden = barsEmpty && attnEmpty;
}

/* ---------- 特殊奖励兑现 ---------- */
async function loadSpecial() {
  const box = $('#specialPanel');
  const list = $('#specialList');
  if (!box || !list) return;
  try {
    const data = await api('/api/admin/special-redemptions');
    const items = data.items || [];
    if (!items.length) { box.hidden = true; return; }
    box.hidden = false;
    $('#specialCount').textContent = data.pending
      ? '待兑现 ' + data.pending + ' 条'
      : '都已兑现';
    list.innerHTML = items.map((x) => `
      <div class="special-row${x.redeemedAt ? ' is-done' : ''}">
        <b>${esc(x.displayName || x.username)}</b>
        <span class="special-item">${esc(x.itemName)}</span>
        <span class="muted">${esc(x.cohort || '')}</span>
        <span class="muted">${new Date(x.createdAt).toLocaleString('zh-CN')}</span>
        ${x.redeemedAt
          ? '<span class="special-ok">已兑现</span>'
          : `<button type="button" class="btn btn-sm btn-primary" data-redeem="${x.id}">标记已兑现</button>`}
      </div>`).join('');
  } catch {
    box.hidden = true;
  }
}

/* ---------- 全站限时解锁 ---------- */
async function loadUnlockState() {
  try {
    const r = await api('/api/admin/unlock-all');
    state.unlock = { until: r.until || null, active: Boolean(r.active) };
  } catch {
    state.unlock = null;
  }
  renderUnlockBar();
}

function renderUnlockBar() {
  const bar = $('#unlockAllBar');
  const text = $('#unlockAllText');
  const off = $('#unlockOff');
  const week = $('#unlockWeek');
  if (!bar || !text) return;
  const u = state.unlock;
  if (!u) { bar.hidden = true; return; }

  if (!u.active) {
    bar.hidden = false;
    bar.classList.remove('is-on');
    text.textContent = '所有关卡现在是按顺序解锁的。集训或开学前想让大家先全摸一遍？';
    week.hidden = false;
    week.textContent = '全站解锁一周';
    off.hidden = true;
    return;
  }

  const left = Math.max(0, Math.ceil((new Date(u.until).getTime() - Date.now()) / 86400000));
  const d = new Date(u.until);
  const when = `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  bar.hidden = false;
  bar.classList.add('is-on');
  text.textContent = `全站已解锁：所有学生现在能进任意一关，到 ${when} 自动恢复（还剩 ${left} 天）。`;
  week.hidden = true;
  off.hidden = false;
}

async function setUnlockAll(days, off) {
  const r = await api('/api/admin/unlock-all', { method: 'POST', body: off ? { off: true } : { days } });
  state.unlock = { until: r.until || null, active: Boolean(r.active) };
  renderUnlockBar();
  if (off) toast('已恢复按顺序解锁。');
  else toast(`已全站解锁，到 ${new Date(r.until).toLocaleString('zh-CN')} 自动恢复。`);
}

function renderWrongRadar() {
  const panel = $('#wrongRadarPanel');
  const list = $('#wrongRadarList');
  if (!panel || !list) return;
  const rows = Array.isArray(state.wrongRadar) ? state.wrongRadar.slice(0, 5) : [];
  if (!rows.length) {
    panel.hidden = true;
    list.innerHTML = '';
    return;
  }
  const VD_ZH = { WA: '答案不对', CE: '编译报错', TLE: '超时', RE: '运行出错' };
  panel.hidden = false;
  list.innerHTML = rows.map((r, idx) => {
    const vd = String(r.topVerdict || 'WA').toUpperCase();
    const vdCls = ['WA', 'TLE', 'CE', 'RE'].includes(vd) ? `is-${vd}` : 'is-WA';
    const scope = r.track === 'gesp' ? `GESP ${r.grade || ''}级` : (r.section || '主线闯关');
    const detail = [
      r.waCount ? `WA ${r.waCount}` : '',
      r.ceCount ? `CE ${r.ceCount}` : '',
      r.tleCount ? `TLE ${r.tleCount}` : '',
      r.reCount ? `RE ${r.reCount}` : '',
    ].filter(Boolean).join(' · ');
    return `
      <div class="ad-radar-row">
        <span class="ad-radar-rank">${idx + 1}</span>
        <div class="ad-radar-info">
          <div class="ad-radar-title" title="${esc(r.title || r.slug)}">${esc(r.title || r.slug)}</div>
          <div class="ad-radar-sub">${esc(scope)}${detail ? ` · ${esc(detail)}` : ''}</div>
        </div>
        <span class="wb-verdict ${vdCls}">${esc(vd)} · ${esc(VD_ZH[vd] || '高频错因')}</span>
        <span class="ad-radar-nums">卡住 <b>${Number(r.stuckNow) || 0}</b> 人 · 错 <b>${Number(r.failSubmits) || 0}</b> 次</span>
        <a class="btn btn-sm btn-ghost" href="/#/level/${esc(r.slug)}" target="_blank" rel="noopener noreferrer">看原题</a>
      </div>`;
  }).join('');
}

function renderTodayPanel() {
  const barsBox = $('#todayBars');
  if (!barsBox) return;
  const t = state.today || {};
  const counts = {
    CE: Number(t.CE) || 0,
    WA: Number(t.WA) || 0,
    TLE: Number(t.TLE) || 0,
  };
  const total = counts.CE + counts.WA + counts.TLE;
  const ac = Number(t.AC) || 0;

  // 今天一次没交过：三根条不渲染，别让老师以为数据坏了
  if (!total && !ac) {
    barsBox.hidden = true;
    barsBox.innerHTML = '';
    syncTodayPanel();
    return;
  }

  const max = Math.max(counts.CE, counts.WA, counts.TLE, 1);
  const topKey = TODAY_BARS.reduce((a, b) => (counts[b.key] > counts[a.key] ? b : a)).key;

  barsBox.hidden = false;
  barsBox.innerHTML = '<div class="today-h">今天的卡点'
    + `<span class="muted">${total} 次没通过 · AC ${ac} 次</span></div>`
    + TODAY_BARS.map((b) => {
      const n = counts[b.key];
      const pct = Math.round((n / max) * 100);
      return '<div class="today-bar' + (n ? '' : ' is-zero') + '">'
        + `<span class="today-shape ${b.cls}" aria-hidden="true">${b.shape}</span>`
        + `<span class="today-key">${b.label}</span>`
        + '<span class="today-track"><i class="' + b.cls + '" style="width:' + pct + '%"></i></span>'
        + `<b class="today-num">${n}</b>`
        + '</div>'
        + `<p class="today-tip">${esc(todayTip(b.key, n, n === counts[topKey] && n > 0))}</p>`;
    }).join('');
  syncTodayPanel();
}

function renderAttention() {
  const box = $('#todayAttn');
  if (!box) return;
  const all = state.attention || [];
  const rows = all.filter((r) => Number(r.days) > 0);

  // 没有学生，或返回的名单是空的：整张卡片不出现
  if (!all.length) {
    box.hidden = true;
    box.innerHTML = '';
    syncTodayPanel();
    return;
  }

  box.hidden = false;
  if (!rows.length) {
    box.innerHTML = '<div class="today-attn-h">这节课，先看看谁没来</div>'
      + '<p class="today-attn-ok">这周都在，不用操心。</p>';
    syncTodayPanel();
    return;
  }

  box.innerHTML = '<div class="today-attn-h">这节课，先看看谁没来</div>'
    + rows.map((r) => '<button type="button" class="today-attn-row" data-attn-id="' + r.id + '">'
      + '<b>' + esc(r.displayName) + '</b>'
      + '<span>· ' + Number(r.days) + ' 天没来了</span>'
      + '</button>').join('');
  syncTodayPanel();
}

// ---------- 关卡 ----------

function levelValue(l, key) {
  const v = l[key];
  // 没人提交过的关没有通过率，排到最后：它们是「还没讲」，不是「太难」
  if (key === 'passRate') return v === null || v === undefined ? 999 : v;
  if (key === 'avgAttempts' || key === 'avgHintLevel') return Number(v) || 0;
  if (typeof v === 'number') return v;
  return v === null || v === undefined ? '' : String(v);
}

function levelRateCell(rate) {
  if (rate === null || rate === undefined) return '<span class="muted">—</span>';
  const cls = rate < 50 ? 'bad' : rate < 70 ? 'warn' : '';
  return `<span class="bar ${cls}"><span style="width:${Math.max(0, Math.min(100, rate))}%"></span></span>${rate}%`;
}

function renderLevels() {
  const all = Array.isArray(state.levels) ? state.levels : [];
  const mains = all.filter((l) => (Number(l.partNo) || 1) === 1);
  const byOrder = new Map(mains.map((l) => [Number(l.orderIndex), l]));
  const partsOf = new Map(mains.map((l) => [l.slug, []]));

  // 关内题的 order_index = 1000 × (第几题 - 1) + 主关序号，用这个反推它属于哪一关
  for (const l of all) {
    const no = Number(l.partNo) || 1;
    if (no === 1) continue;
    const parentOrder = Number(l.orderIndex) - 1000 * (no - 1);
    const parent = byOrder.get(parentOrder);
    if (parent) partsOf.get(parent.slug).push(l);
  }
  for (const arr of partsOf.values()) {
    arr.sort((a, b) => (Number(a.partNo) || 2) - (Number(b.partNo) || 2));
  }

  // 模块下拉：选项从数据里来，切换只影响列表，不影响接口
  const secSel = $('#levelSection');
  if (secSel) {
    const secs = [...new Set(mains.map((l) => l.section).filter(Boolean))];
    const keep = state.levelSection;
    if (secSel.options.length !== secs.length + 1) {
      secSel.innerHTML = '<option value="">全部模块</option>'
        + secs.map((s2) => `<option value="${esc(s2)}">${esc(s2)}</option>`).join('');
      secSel.value = keep || '';
    }
    secSel.onchange = () => {
      state.levelSection = secSel.value;
      renderLevels();
    };
  }
  const shown = state.levelSection ? mains.filter((l) => l.section === state.levelSection) : mains;

  const rated = shown.filter((l) => l.passRate !== null && l.passRate !== undefined);
  const avg = rated.length
    ? Math.round(rated.reduce((sum, l) => sum + l.passRate, 0) / rated.length)
    : null;
  const shownQ = shown.reduce((n, l) => n + 1 + (partsOf.get(l.slug) || []).length, 0);
  $('#levelSummary').textContent = `${state.levelSection ? state.levelSection + ' · ' : ''}共 ${shown.length} 关 · ${shownQ} 道题 · 平均通过率 ${avg === null ? '暂无数据' : `${avg}%`}`;

  if (mains.length === 0) {
    $('#levelTableWrap').innerHTML = '<div class="empty">还没有关卡。用下面的「粘贴导入」加第一道题。</div>';
    return;
  }

  const hintMap = new Map(state.hints.map((h) => [h.slug, h]));
  const { key, dir } = state.levelSort;
  const rows = [...shown].sort((a, b) => {
    const va = levelValue(a, key);
    const vb = levelValue(b, key);
    if (va < vb) return -1 * dir;
    if (va > vb) return 1 * dir;
    return Number(a.orderIndex) - Number(b.orderIndex);
  });

  const th = (k, label, cls = '') => {
    const active = state.levelSort.key === k;
    const arrow = active ? `<span class="arrow">${state.levelSort.dir > 0 ? '▲' : '▼'}</span>` : '';
    return `<th class="sortable ${cls}" data-lsort="${k}">${label}${arrow}</th>`;
  };

  const head = `<thead><tr>
    ${th('orderIndex', '序号', 'num')}
    ${th('title', '关卡')}
    ${th('section', '模块')}
    ${th('passRate', '通过率')}
    ${th('attempted', '提交人数', 'num')}
    ${th('avgAttempts', '平均尝试', 'num')}
    ${th('avgHintLevel', '平均提示', 'num')}
  </tr></thead>`;

  const body = rows.map((l) => {
    const parts = partsOf.get(l.slug) || [];
    const partRows = parts.map((p, i) => {
      const h = hintMap.get(p.slug) || {};
      const hintCell = `${h.h0 || 0} / ${h.h1 || 0} / ${h.h2 || 0} / ${h.h3 || 0}`;
      const no = Number(p.partNo) || i + 2;
      return `<tr class="ad-part-row">
        <td class="num">${no === 1 ? '—' : `第 ${no} 题`}</td>
        <td>${esc(p.title)}</td>
        <td>${levelRateCell(p.passRate)}</td>
        <td class="num">${p.attempted}</td>
        <td class="num">${p.avgAttempts}</td>
        <td class="mono" title="看过 0 级 / 1 级 / 2 级 / 3 级提示的人数">${hintCell}</td>
      </tr>`;
    }).join('');

    return `<tr class="ad-main-row" data-expand="${esc(l.slug)}" title="点一下展开本关的 ${parts.length + 1} 道题">
        <td class="num">${l.orderIndex}</td>
        <td><b>${esc(l.title)}</b><span class="ad-qcount">${parts.length + 1} 题</span></td>
        <td>${esc(l.section)}</td>
        <td>${levelRateCell(l.passRate)}</td>
        <td class="num">${l.attempted}</td>
        <td class="num">${l.avgAttempts}</td>
        <td class="num">${l.avgHintLevel}</td>
      </tr>
      <tr class="ad-parts-row" data-parts="${esc(l.slug)}" hidden>
        <td></td>
        <td colspan="6">
          <table class="ad-parts-table"><thead><tr>
            <th class="num">题号</th><th>题目</th><th>通过率</th><th class="num">提交</th><th class="num">平均尝试</th><th>提示开启</th>
          </tr></thead><tbody>${partRows || '<tr><td colspan="6" class="muted">这一关只有一道题。</td></tr>'}</tbody></table>
        </td>
      </tr>`;
  }).join('');

  $('#levelTableWrap').innerHTML = `<table class="ad-level-table">${head}<tbody>${body}</tbody></table>`;
}

// ---------- 弹窗 ----------

let modalOnOk = null;

function openModal({ title, body, okText = '确定', onOk }) {
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = body;
  $('#modalOk').textContent = okText;
  $('#modal').hidden = false;
  modalOnOk = onOk;
  const firstInput = $('#modalBody input, #modalBody select');
  if (firstInput) firstInput.focus();
}

function closeModal() {
  $('#modal').hidden = true;
  modalOnOk = null;
}

async function confirmModal() {
  if (!modalOnOk) return closeModal();
  const btn = $('#modalOk');
  btn.disabled = true;
  try {
    const keepOpen = await modalOnOk();
    if (keepOpen === false) return;
    closeModal();
  } catch (e) {
    toast(e.message, true);
  } finally {
    btn.disabled = false;
  }
}

function findStudent(id) {
  return state.students.find((s) => String(s.id) === String(id)) || null;
}

function openRename(user) {
  openModal({
    title: `改学号 · ${user.displayName}`,
    okText: '保存',
    body: `<p class="muted">当前学号 <b>${esc(user.username)}</b>。改完这个学生要用新学号重新登录，旧会话立即失效。</p>
      <label>新学号（2-20 位字母、数字、下划线或连字符）
        <input id="modalUsername" maxlength="20" value="${esc(user.username)}">
      </label>`,
    onOk: async () => {
      const username = ($('#modalUsername').value || '').trim();
      if (!/^[A-Za-z0-9_-]{2,20}$/.test(username)) {
        toast('学号格式不对', true);
        return false;
      }
      await api(`/api/admin/users/${user.id}/rename`, {
        method: 'POST',
        body: { username },
      });
      user.username = username;
      renderStudents();
      toast('学号已改，让学生用新学号登录');
    },
  });
}

function openReset(user) {
  openModal({
    title: `重置密码 · ${user.displayName}`,
    okText: '重置',
    body: `<p class="muted">留空则随机生成一个好念的密码（例如 k7m2x9df）。</p>
      <label>指定新密码（可空）
        <input id="modalPw" maxlength="200" placeholder="至少 6 位；留空就随机生成">
      </label>`,
    onOk: async () => {
      const value = ($('#modalPw').value || '').trim();
      if (value && value.length < 6) {
        toast('密码至少 6 位', true);
        return false;
      }
      const data = await api(`/api/admin/users/${user.id}/reset-password`, {
        method: 'POST',
        body: value ? { newPassword: value } : {},
      });
      state.resets.unshift({
        name: user.displayName,
        username: user.username,
        password: data.password,
      });
      state.resets = state.resets.slice(0, 8);
      renderResetPanel();
      toast(`已重置：${user.displayName} 的新密码是 ${data.password}`);
    },
  });
}

function openUnlock(user) {
  const options = [...state.levels]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((l) => `<option value="${esc(l.slug)}">第 ${l.orderIndex} 关 · ${esc(l.title)}</option>`)
    .join('');

  openModal({
    title: `解锁关卡 · ${user.displayName}`,
    okText: '解锁',
    body: `<p class="muted">解锁只是把这一关打开，不会替他通关。适合卡在某一关太久的学生。</p>
      <label>选择要解锁的关卡
        <select id="modalLevel">${options}</select>
      </label>`,
    onOk: async () => {
      const slug = $('#modalLevel').value;
      if (!slug) {
        toast('先选一关', true);
        return false;
      }
      await api(`/api/admin/users/${user.id}/unlock-level`, {
        method: 'POST',
        body: { levelSlug: slug },
      });
      toast('已解锁，学生刷新页面就能看到这一关');
    },
  });
}

/** 积分纠错：老师改错分/误奖励时的留痕入口，不用碰数据库 */
async function openPoints(user) {
  let info;
  try {
    info = await api(`/api/admin/users/${user.id}/points`);
  } catch (e) {
    toast(e.message, true);
    return;
  }
  const recent = (info.events || []).slice(0, 5)
    .map((ev) => `<li>${esc(ev.createdAt || '')} · ${esc(ev.kind)} · ${ev.points > 0 ? '+' : ''}${ev.points} · ${esc(ev.ref)}</li>`)
    .join('');
  openModal({
    title: `积分纠错 · ${user.displayName}`,
    okText: '保存调整',
    body: `<p class="muted">当前 <b>${Number(info.points) || 0}</b> 分。负数表示扣分；每次调整都会记进流水。</p>
      <label>调整分数（非零整数）
        <input id="modalDelta" type="number" step="1" max="10000" min="-10000" placeholder="例如 -6 或 30">
      </label>
      <label>原因（至少 2 个字，会写进流水）
        <input id="modalReason" maxlength="100" placeholder="例如：误发奖励，撤回 30 分">
      </label>
      <details><summary>最近 5 条流水</summary><ul>${recent || '<li>暂无记录</li>'}</ul></details>`,
    onOk: async () => {
      const delta = Number(($('#modalDelta').value || '').trim());
      const reason = ($('#modalReason').value || '').trim();
      if (!Number.isSafeInteger(delta) || delta === 0) {
        toast('请填非零整数', true);
        return false;
      }
      if (reason.length < 2) {
        toast('请写清楚原因', true);
        return false;
      }
      const out = await api(`/api/admin/users/${user.id}/points/adjust`, {
        method: 'POST',
        body: { delta, reason },
      });
      toast(`已调整为 ${out.points} 分，原因已留痕`);
      await loadOverview();
    },
  });
}

async function archiveStudent(user) {
  const ok = window.uiDialog ? await window.uiDialog.confirm({
    title: '归档学生账号',
    message: `确定把「${user.displayName}」（${user.username}）归档吗？\n\n归档后这个账号不能登录，历史成绩仍然保留在数据库里。`,
    confirmText: '确认归档',
    danger: true,
  }) : false;
  if (!ok) return;
  // 确认之后先不请求：顶部给 5 秒撤销
  showUndoBar({
    label: `5 秒后归档「${user.displayName}」，点撤销还来得及。`,
    run: async () => {
      await api(`/api/admin/users/${user.id}/archive`, { method: 'POST', body: {} });
      toast(`已归档 ${user.displayName}`);
      await loadOverview();
    },
  });
}

function renderResetPanel() {
  const panel = $('#resetPanel');
  if (state.resets.length === 0) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;
  $('#resetList').innerHTML = state.resets
    .map(
      (r) => `<div class="reset-item">
        <span class="who-name">${esc(r.name)} <span class="muted">${esc(r.username)}</span></span>
        <span class="pw">${esc(r.password)}</span>
      </div>`,
    )
    .join('');
}

// ---------- 投屏念号（老师专用） ----------

let chantKeyHandler = null;

function closeChantMode() {
  const el = document.getElementById('chantOverlay');
  if (el) el.remove();
  if (chantKeyHandler) {
    document.removeEventListener('keydown', chantKeyHandler);
    chantKeyHandler = null;
  }
}

/**
 * 全屏深色念号：一次只出一条，字号够最后一排看清。
 * 不写 localStorage、不记进度 —— 关掉就销毁，下次用不到上次停在哪。
 */
function openChantMode(entries, title) {
  if (!entries || !entries.length) return;
  closeChantMode();

  let index = 0;
  const el = document.createElement('div');
  el.className = 'chant-overlay';
  el.id = 'chantOverlay';
  el.tabIndex = -1;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', title || '投屏念号');
  document.body.appendChild(el);

  const draw = () => {
    const item = entries[index];
    const last = index === entries.length - 1;
    el.innerHTML = '<div class="chant-top"><span>' + esc(title || '投屏念号') + '</span>'
      + '<span class="chant-count">' + (index + 1) + ' / ' + entries.length + '</span></div>'
      + '<div class="chant-mid">'
      + '<div class="chant-who">' + esc(item.who || '') + '</div>'
      + '<div class="chant-kind">' + esc(item.kind || '') + '</div>'
      + '<div class="chant-value">' + esc(item.value) + '</div>'
      + '</div>'
      + '<div class="chant-acts">'
      + '<button type="button" class="chant-btn" data-chant-close>关闭</button>'
      + '<button type="button" class="chant-btn primary" data-chant-next>'
      + (last ? `念完了 (${entries.length}/${entries.length})` : `下一个 (${index + 1}/${entries.length})`)
      + '</button>'
      + '</div>'
      + '<div class="chant-hint">按 Esc 关闭 · 空格 / 回车 看下一个</div>';
  };
  draw();
  // 把焦点从「投屏念号」按钮上拿走，否则回车会同时触发按钮和这里的「下一个」
  el.focus();

  const next = () => {
    if (index < entries.length - 1) {
      index += 1;
      draw();
    } else {
      closeChantMode();
    }
  };

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-chant-close]')) { closeChantMode(); return; }
    if (e.target.closest('[data-chant-next]')) next();
  });

  chantKeyHandler = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeChantMode();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    }
  };
  document.addEventListener('keydown', chantKeyHandler);
}

function chantCreated() {
  const entries = [];
  for (const a of state.created) {
    entries.push({ who: a.displayName, kind: '学号', value: a.username });
    entries.push({ who: a.displayName, kind: '密码', value: a.password });
  }
  if (!entries.length) {
    toast('还没有账号可以念，先生成账号', true);
    return;
  }
  openChantMode(entries, '账号条 · 投屏念号');
}

function chantResets() {
  const entries = state.resets.map((r) => ({
    who: `${r.name} · ${r.username}`,
    kind: '新密码',
    value: r.password,
  }));
  if (!entries.length) {
    toast('还没有新密码可以念', true);
    return;
  }
  openChantMode(entries, '新密码 · 放大念');
}

// ---------- 每月看一眼（纯静态，不连任何外部接口） ----------

const MONTHCHECK_KEY = 'cq:monthcheck';

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function readMonthCheck() {
  try {
    return localStorage.getItem(MONTHCHECK_KEY) || '';
  } catch {
    return '';
  }
}

function writeMonthCheck(value) {
  try {
    if (value) localStorage.setItem(MONTHCHECK_KEY, value);
    else localStorage.removeItem(MONTHCHECK_KEY);
  } catch {
    /* 隐私模式不让写就算了，卡片只是不折叠 */
  }
}

function updateMonthCheckConclusion() {
  const box = $('#monthCheck');
  if (!box) return;
  const line = box.querySelector('.monthcheck-call');
  if (!line) return;
  const over = box.querySelectorAll('[data-month-line]:checked').length;
  line.textContent = over
    ? '有一项过线：按上面那行调一次设置，别等网站打不开。'
    : '三项都没过线：这个月不用动。';
  line.classList.toggle('bad', over > 0);
}

function renderMonthCheck() {
  const box = $('#monthCheck');
  if (!box) return;

  if (readMonthCheck() === currentMonth()) {
    box.innerHTML = '<div class="monthcheck-done">'
      + '<span>本月已核对，系统没替你查。想再看点重置。</span>'
      + '<button type="button" class="link" id="monthCheckReset">重置</button>'
      + '</div>';
    return;
  }

  box.innerHTML = '<h2>每月看一眼</h2>'
    + '<p class="muted">不用天天看。每月扫一遍这三项，网站就不会在关键时候打不开。</p>'
    + '<label class="monthcheck-row"><input type="checkbox" data-month-line>'
    + '<span><b>数据库存储</b>：Neon 控制台里用量超过 80%。</span></label>'
    + '<label class="monthcheck-row"><input type="checkbox" data-month-line>'
    + '<span><b>判题服务内存</b>：Render 里长期贴着上限，或者这个月反复重启。</span></label>'
    + '<label class="monthcheck-row"><input type="checkbox" data-month-line>'
    + '<span><b>成绩备份</b>：这个月还没用「导出 CSV」存过一份到自己的电脑。</span></label>'
    + '<p class="monthcheck-call">三项都没过线：这个月不用动。</p>'
    + '<p class="muted monthcheck-note">勾上的项 = 过线了，要按提示去调一次设置。</p>'
    + '<div class="monthcheck-acts"><button type="button" class="btn" id="monthCheckDone">本月看过了</button></div>';
}

// ---------- 开班：批量建号 ----------

function renderSlips(accounts, cohort) {
  state.created = accounts || [];
  const url = `${location.origin}/`;
  $('#printArea').innerHTML = accounts
    .map(
      (a) => `<div class="slip">
        <div class="slip-h">C++ 闯关练习 · 账号条</div>
        <div class="slip-row"><span>班级</span><b>${esc(cohort || '—')}</b></div>
        <div class="slip-row"><span>学号</span><b>${esc(a.username)}</b></div>
        <div class="slip-row"><span>昵称</span><b>${esc(a.displayName)}</b></div>
        <div class="slip-row"><span>密码</span><b>${esc(a.password)}</b></div>
        <div class="slip-url">网址：${esc(url)}</div>
        <div class="slip-tip">登录后请自己改密码；这张纸条别弄丢。</div>
      </div>`,
    )
    .join('');
  $('#printSummary').textContent = `共 ${accounts.length} 个账号`;
  $('#printSection').hidden = accounts.length === 0;
}

async function submitBulk() {
  const btn = $('#bulkSubmit');
  const hint = $('#bulkHint');
  const cohort = $('#bulkCohort').value.trim();

  const body = {
    mode: state.bulkMode,
    cohort,
    initialPassword: $('#bulkPassword').value.trim() || undefined,
  };

  if (state.bulkMode === 'count') {
    body.count = Number.parseInt($('#bulkCount').value, 10);
    body.prefix = $('#bulkPrefix').value.trim() || undefined;
  } else {
    body.list = $('#bulkList').value;
  }

  // 建号也是「点一下出来几十个号」，给 5 秒后悔时间
  if (undoPending()) {
    toast('上一个操作还在 5 秒撤销期，等它走完再点。', true);
    return;
  }
  btn.disabled = true;
  hint.textContent = '5 秒后开始建号，点上方「撤销」可以取消。';

  showUndoBar({
    label: '5 秒后生成账号，点撤销还来得及。',
    onCancel: () => {
      btn.disabled = false;
      hint.textContent = '';
    },
    onDone: () => {
      btn.disabled = false;
    },
    run: async () => {
      hint.textContent = '正在生成账号…';
      try {
        const data = await api('/api/admin/users/bulk-create', { method: 'POST', body });
        renderSlips(data.created || [], data.cohort || cohort);
        const skipped = data.skipped || [];
        hint.textContent = `建好 ${data.created.length} 个${skipped.length ? `，跳过 ${skipped.length} 个` : ''}`;
        if (skipped.length) {
          const detail = skipped
            .slice(0, 5)
            .map((s) => `${s.username}（${s.reason}）`)
            .join('；');
          toast(`有 ${skipped.length} 个没建成：${detail}${skipped.length > 5 ? '…' : ''}`, true);
        } else {
          toast('账号已生成，往下看「账号条」就能打印');
        }
        await loadOverview();
      } catch (e) {
        hint.textContent = '';
        throw e;
      }
    },
  });
}

// ---------- 粘贴导入 ----------

const IMPORT_SAMPLE = [
  '标题: 循环：1 到 n 的和',
  '知识点: 循环',
  '描述:',
  '输入一个整数 n，求 1 到 n 的和。',
  '输入格式:',
  '一行一个整数 n（1 ≤ n ≤ 1000000）',
  '输出格式:',
  '一行一个整数',
  '提示:',
  '先把 n 读进来，再想怎么从 1 加到 n。',
  '样例:',
  '10 -> 55',
  '1 -> 1',
  '测试:',
  '100 -> 5050',
  '1000000 -> 500000500000',
  '7 -> 28',
].join('\n');

async function submitImport() {
  const text = $('#importText').value;
  const err = $('#importError');
  const hint = $('#importHint');
  const btn = $('#importSubmit');

  err.hidden = true;
  hint.textContent = '';
  clearImportBadLine();

  if (!text.trim()) {
    err.textContent = '还没有粘贴内容。可以先点「填入示例」看看格式。';
    err.hidden = false;
    return;
  }

  btn.disabled = true;
  hint.textContent = '正在检查格式…';
  try {
    const data = await api('/api/admin/import-level', { method: 'POST', body: { text } });
    hint.textContent = `导入成功：第 ${data.orderIndex} 关「${data.title}」，共 ${data.testCount} 组测试数据${data.hintCount ? '，已带上 1 条提示' : ''}。`;
    $('#importText').value = '';
    clearImportBadLine();
    toast('已加入课程，学生刷新页面就能看到');
    await loadOverview();
  } catch (e) {
    // 格式错误带行号：直接原样显示，老师照着改那一行就行
    const info = e.data && e.data.error;
    const message = (info && info.message) || e.message;
    if (info && info.line) {
      err.textContent = `${info.message}（第 ${info.line} 行）`;
    } else {
      err.textContent = message;
    }
    err.hidden = false;
    hint.textContent = '';
    // 再进一步：把出错那一行的原文捞出来，别让老师数行
    showImportBadLine(text, message);
  } finally {
    btn.disabled = false;
  }
}

/** 导入失败定位条：只认「第 N 行」，拿原文给老师对着改 */
function clearImportBadLine() {
  const box = $('#importBadLine');
  if (!box) return;
  box.hidden = true;
  box.textContent = '';
}

function showImportBadLine(sourceText, message) {
  const box = $('#importBadLine');
  if (!box) return;
  const m = /第\s*(\d+)\s*行/.exec(String(message || ''));
  if (!m) { clearImportBadLine(); return; }

  const no = Number(m[1]);
  const lines = String(sourceText || '').split(/\r?\n/);
  if (!Number.isInteger(no) || no < 1 || no > lines.length) { clearImportBadLine(); return; }

  let raw = lines[no - 1].trim();
  if (!raw) raw = '（这一行是空的）';
  else if ([...raw].length > 80) raw = `${[...raw].slice(0, 80).join('')}…`;

  box.textContent = `第 ${no} 行：${raw}`;
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- 事件绑定 ----------

/** 字号：写 CSS 变量 --font-global，admin.css 里 43 处 calc() 会一起变 */
/* 后台用自己的字号键：老师把学生端调到 169%，不该连带把后台也撑大 */
const FONT_KEY = 'cq:admin:font:scale';
function readFontScale() {
  try {
    const v = Number(localStorage.getItem(FONT_KEY));
    if (Number.isFinite(v) && v > 0) return Math.min(2.8, Math.max(0.8, v));
  } catch { /* 隐私模式 */ }
  // 后台默认按 100% 起（学生端那套 169% 是给他们看的，办公室屏幕不需要）
  return 1;
}
function setFontScale(raw) {
  const v = Math.round(Math.min(2.8, Math.max(0.8, Number(raw) || 1)) * 100) / 100;
  document.documentElement.style.setProperty('--font-global', String(v));
  const box = document.getElementById('adminFont');
  const label = (box && box.querySelector('[data-font-val]')) || document.querySelector('.admin-scope [data-font-val]');
  if (label) label.textContent = Math.round(v * 100) + '%';
  const minus = box ? box.querySelector('[data-font-step="-1"]') : document.querySelector('.admin-scope [data-font-step="-1"]');
  const plus = box ? box.querySelector('[data-font-step="1"]') : document.querySelector('.admin-scope [data-font-step="1"]');
  if (minus) minus.disabled = v <= 0.801;
  if (plus) plus.disabled = v >= 2.799;
  try { localStorage.setItem(FONT_KEY, String(v)); } catch { /* 忽略 */ }
}

function wireFontCtl() {
  const box = document.getElementById('adminFont');
  if (!box || box.dataset.wired === '1') return;
  box.dataset.wired = '1';
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-font-step]');
    if (!btn) return;
    setFontScale(readFontScale() + Number(btn.dataset.fontStep) * 0.1);
  });
  setFontScale(readFontScale());
}

/* ============================================================
   底部 Dock + 首页精简工作台
   原则：一行业务都不重写，点击全部落到现有 #tabs 按钮或顶栏按钮。
   ============================================================ */
let dockListeners = null;
let dockTimer = null;

function dockBadgeNum(id) {
  const el = document.getElementById(id);
  if (!el || el.hidden) return 0;
  const n = Number(String(el.textContent || '').replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** 首页四个关键数字 + Dock 小圆点：跟着徽标/state 走，不自己维护数据源 */
function refreshHomeHero() {
  const set = (key, value, sub) => {
    const v = document.querySelector(`#adHomeStats [data-home-v="${key}"]`);
    if (v) v.textContent = String(value);
    const s = document.querySelector(`#adHomeStats [data-home-s="${key}"]`);
    if (s && sub !== undefined) s.textContent = sub;
  };
  const t = state.today || {};
  const submitted = ['AC', 'CE', 'WA', 'TLE', 'RE']
    .reduce((sum, k) => sum + (Number(t[k]) || 0), 0);
  const grade = dockBadgeNum('hwBadge');
  const msg = dockBadgeNum('msgBadge');
  const attention = Array.isArray(state.attention)
    ? state.attention.filter((x) => Number(x && x.days) > 0).length : 0;
  const atRisk = Array.isArray(state.students)
    ? state.students.filter((s) => s && s.atRisk).length : 0;
  const need = Math.max(atRisk, attention);

  set('grade', grade, grade ? '份作业等你评分' : '都批完了');
  set('msg', msg, msg ? '条学生回复待处理' : '没有新留言');
  set('today', submitted, submitted ? '今天的提交笔数' : '今天还没有提交');
  set('risk', need, need ? (atRisk && attention && atRisk !== attention ? `掉队 ${atRisk} 人 · 其中 ${attention} 人长期未上线` : '没来或掉队，点名看看') : '都在正常进度');

  document.querySelectorAll('#adDockMorePanel [data-badge]').forEach((el) => {
    const n = dockBadgeNum(el.dataset.badge);
    el.textContent = n > 0 ? String(n) : '';
    el.hidden = !n;
  });
  const hwDot = document.getElementById('dockHwDot');
  const msgDot = document.getElementById('dockMsgDot');
  if (hwDot) hwDot.hidden = grade <= 0;
  if (msgDot) msgDot.hidden = msg <= 0;
}

/** Dock 激活态始终跟 #tabs 一致 */
function syncDockActive(name) {
  const dock = document.getElementById('adDock');
  if (!dock) return;
  dock.querySelectorAll('[data-dock-tab]').forEach((b) => {
    const on = b.dataset.dockTab === name;
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  dock.querySelectorAll('[data-dock-act]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.dockAct === 'tab:' + name);
  });
}

function closeDockPanel(restoreFocus) {
  const more = document.getElementById('adDockMore');
  const panel = document.getElementById('adDockMorePanel');
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  if (more) {
    more.setAttribute('aria-expanded', 'false');
    more.classList.remove('is-open');
    if (restoreFocus) more.focus();
  }
}

function toggleDockPanel() {
  const more = document.getElementById('adDockMore');
  const panel = document.getElementById('adDockMorePanel');
  if (!more || !panel) return;
  const opening = panel.hidden;
  panel.hidden = !opening;
  more.setAttribute('aria-expanded', String(opening));
  more.classList.toggle('is-open', opening);
  if (opening) {
    const first = panel.querySelector('[data-dock-act]');
    if (first) first.focus();
  }
}

const DOCK_TABS = ['today', 'students', 'homework', 'messages', 'levels', 'submissions', 'classes', 'feedback'];
const DOCK_ID_ACTIONS = {
  class: 'adminClassToolBtn',   // 课堂工具
  cast: 'adminPrivacyBtn',      // 投屏隐私
  theme: 'adminThemeBtn',       // 浅色 / 深色
  back: 'backToApp',            // 回学生端
  logout: 'logoutBtn',          // 退出
};

/** 所有 Dock 动作都是「替老师点一下现有按钮」 */
function runDockAction(kind) {
  const tab = kind.startsWith('tab:') ? kind.slice(4) : kind;
  if (DOCK_TABS.indexOf(tab) >= 0) {
    const btn = document.querySelector(`#tabs [data-tab="${tab}"]`);
    if (btn) btn.click();
    return;
  }
  if (kind === 'stuck') {
    const details = document.getElementById('adHomeMore');
    if (details) details.open = true;
    const slot = document.getElementById('adInsightsSlot')
      || document.getElementById('adMasterySlot');
    if (slot) slot.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const id = DOCK_ID_ACTIONS[kind];
  if (id) {
    const el = document.getElementById(id);
    if (el) el.click();
  }
}

function initDock() {
  const dock = document.getElementById('adDock');
  if (!dock || dock.dataset.bound === '1') return;
  dock.dataset.bound = '1';

  dock.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-dock-tab]');
    if (tabBtn) {
      closeDockPanel();
      runDockAction(tabBtn.dataset.dockTab);
      return;
    }
    if (e.target.closest('#adDockMore')) { toggleDockPanel(); return; }
    const act = e.target.closest('[data-dock-act]');
    if (act) { closeDockPanel(); runDockAction(act.dataset.dockAct); }
  });

  const hero = document.getElementById('adHomeHero');
  if (hero) {
    hero.addEventListener('click', (e) => {
      const go = e.target.closest('[data-home-go]');
      if (!go) return;
      if (go.dataset.homeGo === 'new-hw') {
        const hwBtn = document.querySelector('#tabs button[data-tab="homework"]');
        if (hwBtn) hwBtn.click();
        if (window.CQAdminClassroom && typeof window.CQAdminClassroom.openCompose === 'function') {
          setTimeout(() => window.CQAdminClassroom.openCompose(), 40);
        }
        return;
      }
      runDockAction(go.dataset.homeGo);
    });
  }

  // Control Center「显示」弹出面板
  const prefsBtn = document.getElementById('adminPrefsBtn');
  const prefsPop = document.getElementById('adminPrefsPop');
  const closePrefs = () => {
    if (!prefsPop || !prefsBtn) return;
    prefsPop.hidden = true;
    prefsBtn.setAttribute('aria-expanded', 'false');
  };
  if (prefsBtn && prefsPop) {
    prefsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = prefsPop.hidden;
      prefsPop.hidden = !open;
      prefsBtn.setAttribute('aria-expanded', String(open));
    });
  }

  // 滚动边缘发丝分隔（Apple scroll-edge effect）
  const onAdminScroll = () => {
    const tb = document.querySelector('#app > .topbar');
    if (!tb) return;
    const viewEl = document.getElementById('view');
    const y = Math.max(window.scrollY || 0, viewEl ? viewEl.scrollTop : 0);
    tb.classList.toggle('is-scrolled', y > 8);
  };
  window.addEventListener('scroll', onAdminScroll, { passive: true });
  const viewNode = document.getElementById('view');
  if (viewNode) viewNode.addEventListener('scroll', onAdminScroll, { passive: true });
  onAdminScroll();

  const onDocClick = (e) => {
    const panel = document.getElementById('adDockMorePanel');
    if (panel && !panel.hidden && !e.target.closest('#adDock')) closeDockPanel();
    if (prefsPop && !prefsPop.hidden && !e.target.closest('#adminPrefsPop') && !e.target.closest('#adminPrefsBtn')) closePrefs();
  };
  const onDocKey = (e) => {
    if (e.key !== 'Escape') return;
    if (prefsPop && !prefsPop.hidden) { e.preventDefault(); closePrefs(); prefsBtn?.focus(); return; }
    const panel = document.getElementById('adDockMorePanel');
    if (panel && !panel.hidden) { e.preventDefault(); closeDockPanel(true); return; }
    for (const id of ['adTextModal', 'adClassReportModal', 'adTrashModal', 'adPdfModal', 'adQuickMsgModal', 'adCodeInspectModal', 'adShortcutModal', 'adClassToolModal', 'adV6Modal', 'adDrawer']) {
      const el = document.getElementById(id);
      if (el && !el.hidden) { el.hidden = true; return; }
    }
  };
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKey);

  // 徽标由其它脚本异步刷新，监听它们即可，不去改别人的业务
  let badgeObs = null;
  if (window.MutationObserver) {
    badgeObs = new MutationObserver(() => refreshHomeHero());
    ['hwBadge', 'msgBadge', 'fbBadge', 'subBadge'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) badgeObs.observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
    });
  }
  // 投屏讲评全屏层（.ac）出现时隐藏 Dock
  let castObs = null;
  if (window.MutationObserver) {
    castObs = new MutationObserver(() => {
      document.body.classList.toggle('ad-casting', Boolean(document.querySelector('.ac')));
    });
    castObs.observe(document.body, { childList: true });
  }
  dockListeners = { onDocClick, onDocKey, onAdminScroll, viewNode, badgeObs, castObs };

  // 恢复本会话上次停留的页签
  let initTab = 'today';
  try {
    const saved = sessionStorage.getItem('cq:admin:tab');
    if (saved && document.querySelector(`#tabs button[data-tab="${saved}"]`)) initTab = saved;
  } catch { /* 忽略 */ }
  if (initTab !== 'today') {
    const b = document.querySelector(`#tabs button[data-tab="${initTab}"]`);
    if (b) b.click();
  } else {
    syncDockActive('today');
  }
  refreshHomeHero();
  // 作业/留言徽标由 classroom 脚本晚一步写入，补一次刷新
  clearTimeout(dockTimer);
  dockTimer = setTimeout(refreshHomeHero, 1200);
}

function disposeDock() {
  clearTimeout(dockTimer);
  dockTimer = null;
  if (dockListeners) {
    document.removeEventListener('click', dockListeners.onDocClick);
    document.removeEventListener('keydown', dockListeners.onDocKey);
    if (dockListeners.onAdminScroll) {
      window.removeEventListener('scroll', dockListeners.onAdminScroll);
      if (dockListeners.viewNode) dockListeners.viewNode.removeEventListener('scroll', dockListeners.onAdminScroll);
    }
    if (dockListeners.badgeObs) dockListeners.badgeObs.disconnect();
    if (dockListeners.castObs) dockListeners.castObs.disconnect();
    dockListeners = null;
  }
  document.body.classList.remove('ad-casting');
}

function bindStatic() {
  wireFontCtl();
  $('#loginForm').addEventListener('submit', doLogin);

  $('#logoutBtn').addEventListener('click', async () => {
    try {
      await api('/api/auth/logout', { method: 'POST', body: {} });
    } catch {
      // 会话可能已经过期，照样把界面切回登录页
    }
    state.me = null;
    if (document.body.classList.contains('admin-mode')) {
      location.href = '/#/login';
      location.reload();
      return;
    }
    showLogin('');
  });

  const TAB_META = {
    today: { title: '今天', sub: '课前概览与待处理事项' },
    homework: { title: '作业与批改', sub: '发布任务、阅卷评分与代码记录' },
    messages: { title: '学生留言', sub: '一对一与班级消息沟通' },
    students: { title: '学生', sub: '名册筛选、分班与批量管理' },
    levels: { title: '关卡', sub: '通过率分析与粘贴导入新题' },
    submissions: { title: '提交', sub: '实时评测流与代码审阅' },
    classes: { title: '班级', sub: '班级管理与批量建号打印' },
    feedback: { title: '需求', sub: '学生建议与问题反馈' },
  };
  const syncWayfinding = (name) => {
    const meta = TAB_META[name] || { title: name, sub: '' };
    const tEl = document.getElementById('adPageTitle');
    const sEl = document.getElementById('adPageSub');
    if (tEl) tEl.textContent = meta.title;
    if (sEl) sEl.textContent = meta.sub;
    try { sessionStorage.setItem('cq:admin:tab', name); } catch { /* 忽略 */ }
  };

  // 标签页
  $('#tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tab]');
    if (!btn) return;
    const rawName = btn.dataset.tab;
    const target = document.getElementById(`tab-${rawName}`);
    const name = target ? rawName : 'today';
    const activeBtn = target ? btn : document.querySelector('#tabs button[data-tab="today"]');
    state.tab = name;
    $$('#tabs button').forEach((b) => b.classList.toggle('active', b === activeBtn));
    $$('#app main > section').forEach((s) => {
      s.hidden = s.id !== `tab-${name}`;
    });
    syncWayfinding(name);
    try {
      window.scrollTo(0, 0);
      const v = document.getElementById('view');
      if (v) v.scrollTop = 0;
    } catch { /* 忽略 */ }
    if (name === 'feedback') refreshFeedback();
    if (name === 'classes') loadClasses();
    if (name === 'submissions') {
      state.subUnseen = 0;
      const badge = $('#subBadge');
      if (badge) badge.hidden = true;
      refreshSubmissions(true);
    }
    if (window.CQAdminClassroom && typeof window.CQAdminClassroom.onTab === 'function') {
      window.CQAdminClassroom.onTab(name);
    }
    // 底部 Dock / 首页数字跟着页签走
    syncDockActive(name);
    refreshHomeHero();
  });

  // 提交页：筛选 / 立即刷新 / 展开源码
  const subFilter = $('#subFilter');
  if (subFilter) {
    subFilter.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sub]');
      if (!btn) return;
      state.subFilter = btn.dataset.sub;
      $$('#subFilter button').forEach((b) => b.classList.toggle('active', b === btn));
      renderSubmissions();
    });
  }
  const classNewBtn = $('#classNewBtn');
  if (classNewBtn) classNewBtn.addEventListener('click', () => createClass().catch((e) => toast(e.message, true)));
  const classNewName = $('#classNewName');
  if (classNewName) {
    classNewName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); createClass().catch((err) => toast(err.message, true)); }
    });
  }
  const classList = $('#classList');
  if (classList) {
    classList.addEventListener('click', (e) => {
      const view = e.target.closest('[data-class-view]');
      if (view) {
        // 从班级直接跳到这个班的名单：老师不用先回学生页再挑班级
        state.classFilter = view.dataset.classView;
        const sel = $('#classFilter');
        if (sel) sel.value = state.classFilter;
        document.querySelector('#tabs [data-tab="students"]')?.click();
        renderStudents();
        return;
      }
      const btn = e.target.closest('[data-class-del]');
      if (btn) openDeleteClass(btn.dataset.classDel);
    });
  }

  const subRefresh = $('#subRefresh');
  if (subRefresh) subRefresh.addEventListener('click', () => refreshSubmissions(true));
  const subList = $('#subList');
  if (subList) {
    subList.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-sub-toggle]');
      if (!btn) return;
      const card = btn.closest('[data-sub-id]');
      const pre = card && card.querySelector('.sub-code');
      if (!pre) return;
      const sid = Number(card.dataset.subId);
      if (!pre.hidden) {
        pre.hidden = true;
        btn.textContent = '展开代码';
        subExpanded.delete(sid);
        return;
      }
      btn.disabled = true;
      try {
        const data = await api('/api/admin/submissions/' + card.dataset.subId + '/code');
        pre.textContent = data.sourceCode || '（源码为空）';
        pre.hidden = false;
        btn.textContent = '收起代码';
        subExpanded.add(sid);
        subCodeCache.set(sid, pre.textContent);
      } catch (err) {
        toast(err.message || '源码没读出来', true);
      }
      btn.disabled = false;
    });
  }

  // 班级筛选：选完立即重渲染，和搜索框叠加生效
  $('#classFilter').addEventListener('change', (e) => {
    state.classFilter = e.target.value;
    renderStudents();
  });

  // 视图切换
  $('#viewSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (!btn) return;
    state.view = btn.dataset.view;
    $$('#viewSwitch button').forEach((b) => b.classList.toggle('active', b === btn));
    renderStudents();
  });

  $('#studentSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderStudents();
  });

  $('#refreshStudents').addEventListener('click', () => {
    loadOverview().catch((e) => toast(e.message, true));
  });
  $('#refreshLevels').addEventListener('click', () => {
    loadOverview().catch((e) => toast(e.message, true));
  });

  const specialRefresh = $('#specialRefresh');
  if (specialRefresh) specialRefresh.addEventListener('click', () => loadSpecial());

  const specialList = $('#specialList');
  if (specialList) {
    specialList.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-redeem]');
      if (!btn) return;
      btn.disabled = true;
      try {
        await api('/api/admin/special-redemptions/' + btn.dataset.redeem + '/redeem', { method: 'POST', body: {} });
        toast('已标记兑现');
        loadSpecial();
      } catch (err) {
        toast(err.message || '操作失败', true);
        btn.disabled = false;
      }
    });
  }

  const unlockWeekBtn = $('#unlockWeek');
  if (unlockWeekBtn) {
    unlockWeekBtn.addEventListener('click', () => {
      setUnlockAll(7, false).catch((e) => toast(e.message, true));
    });
  }
  const unlockOffBtn = $('#unlockOff');
  if (unlockOffBtn) {
    unlockOffBtn.addEventListener('click', () => {
      setUnlockAll(0, true).catch((e) => toast(e.message, true));
    });
  }

  // 表头排序 + 行内动作（事件委托：表格是整块重绘的，绑在行上会丢）
  $('#studentTableWrap').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]');
    if (th) {
      const key = th.dataset.sort;
      if (state.sort.key === key) state.sort.dir *= -1;
      else state.sort = { key, dir: 1 };
      renderStudents();
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act) handleStudentAction(act.dataset.act, act.dataset.id);
  });

  // 行内分班（表格 + 卡片视图共用）：change 即保存，支持就地新建班级
  async function handleCohortChange(sel) {
    const id = Number(sel.dataset.cohortId);
    const row = state.students.find((x) => x.id === id);
    const prev = row ? (row.cohort || '') : '';
    let next = sel.value;

    if (next === '__NEW__') {
      const created = window.uiDialog ? await window.uiDialog.prompt({ title: '新建班级', message: '输入新班级名称（例如：2026春提高班）：', placeholder: '例如：2026春提高班', confirmText: '创建班级' }) : '';
      const clean = (created || '').trim().slice(0, 32);
      if (!clean) { sel.value = prev; return; }
      sel.disabled = true;
      try {
        await api('/api/admin/classes', { method: 'POST', body: { name: clean } });
        await loadClasses();
        next = clean;
      } catch (err) {
        sel.value = prev;
        sel.disabled = false;
        toast(err.message || '新建班级失败', true);
        return;
      }
    }

    sel.disabled = true;
    try {
      await api('/api/admin/users/' + id + '/cohort', { method: 'POST', body: { cohort: next } });
      if (row) row.cohort = next || null;
      toast(next ? ('已实时分配至「' + next + '」') : '已设为未分班');
      loadClasses().catch(() => {});
      renderStudents();
    } catch (err) {
      sel.value = prev;
      toast(err.message || '分班失败', true);
    } finally {
      sel.disabled = false;
    }
  }

  $('#studentTableWrap').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-cohort-id]');
    if (sel) handleCohortChange(sel);
  });

  $('#studentCards').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-cohort-id]');
    if (sel) handleCohortChange(sel);
  });

  $('#studentCards').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    if (act) handleStudentAction(act.dataset.act, act.dataset.id);
  });

  $('#levelTableWrap').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-lsort]');
    if (th) {
      const key = th.dataset.lsort;
      if (state.levelSort.key === key) state.levelSort.dir *= -1;
      else state.levelSort = { key, dir: 1 };
      renderLevels();
      return;
    }
    // 点主关那一行 → 展开/收起本关的四道题
    const row = e.target.closest('tr[data-expand]');
    if (!row) return;
    const slug = row.dataset.expand;
    const parts = document.querySelector(`tr[data-parts="${slug}"]`);
    if (!parts) return;
    parts.hidden = !parts.hidden;
    row.classList.toggle('is-open', !parts.hidden);
  });

  $('#closeResetPanel').addEventListener('click', () => {
    state.resets = [];
    renderResetPanel();
  });

  // 批量建号
  $('#modeSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (!btn) return;
    state.bulkMode = btn.dataset.mode;
    $$('#modeSwitch button').forEach((b) => b.classList.toggle('active', b === btn));
    $$('[data-panel]').forEach((p) => {
      p.hidden = p.dataset.panel !== state.bulkMode;
    });
  });

  $('#bulkSubmit').addEventListener('click', submitBulk);
  $('#printBtn').addEventListener('click', () => window.print());
  $('#chantBtn').addEventListener('click', chantCreated);
  $('#resetChantBtn').addEventListener('click', chantResets);

  // 「谁没来」点一行 → 打开这个学生的报告（和学生行上的「学习报告」同一个入口）
  const attn = $('#todayAttn');
  if (attn) {
    attn.addEventListener('click', (e) => {
      const row = e.target.closest('[data-attn-id]');
      if (!row) return;
      const user = findStudent(row.dataset.attnId);
      if (user) openStudentReport(user);
    });
  }

  // 每月看一眼：本地勾选 → 结论；「本月看过了」只写 localStorage
  const month = $('#monthCheck');
  if (month) {
    month.addEventListener('change', (e) => {
      if (e.target.closest('[data-month-line]')) updateMonthCheckConclusion();
    });
    month.addEventListener('click', (e) => {
      if (e.target.closest('#monthCheckDone')) {
        writeMonthCheck(currentMonth());
        renderMonthCheck();
      } else if (e.target.closest('#monthCheckReset')) {
        writeMonthCheck('');
        renderMonthCheck();
      }
    });
  }

  $('#importSubmit').addEventListener('click', submitImport);
  $('#importSample').addEventListener('click', () => {
    $('#importText').value = IMPORT_SAMPLE;
    $('#importError').hidden = true;
    clearImportBadLine();
    $('#importText').focus();
  });

  // 弹窗
  $('#modalCancel').addEventListener('click', closeModal);
  $('#modalOk').addEventListener('click', confirmModal);
  $('#modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal') closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
  });
}


/** 7 天内注册的账号标一个「新」，方便老师在长名单里一眼找到 */
function isNewStudent(s) {
  if (!s.createdAt) return false;
  return Date.now() - new Date(s.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000;
}

/**
 * 移入 7 天回收站删除账号：无需学生验证码/学号，只需输入当前老师自己的账号名确认。
 */
async function openDelete(user) {
  let impact = null;
  try {
    impact = (await api(`/api/admin/users/${user.id}/impact`)).impact;
  } catch (e) {
    toast(e.message, true);
    return;
  }
  const teacherName = (state.me && state.me.username) ? String(state.me.username) : '';
  openModal({
    title: '删除账号（7 天内可撤回）· ' + user.displayName,
    okText: '确认移入回收站',
    body: '<p class="muted">将学生 <b>' + esc(user.displayName) + '</b>（<code>' + esc(user.username) + '</code>）移入后台回收站并立即停用登录。</p>'
      + '<p class="muted">账号数据（<b>' + (impact ? impact.submissions : '?') + '</b> 条提交、<b>'
      + (impact ? impact.progress : '?') + '</b> 条关卡进度、<b>'
      + (impact ? impact.reads : '?') + '</b> 条阅读记录）会在回收站<b>保留 7 天</b>，期间老师可随时一键撤回恢复。</p>'
      + '<label>请输入您自己的老师账号名 <b>' + esc(teacherName || '当前老师账号') + '</b> 确认删除'
      + '<input id="modalConfirmName" autocomplete="off" placeholder="输入老师账号名：' + esc(teacherName) + '"></label>',
    onOk: async () => {
      const typed = ($('#modalConfirmName').value || '').trim();
      if (!typed || (teacherName && typed.toLowerCase() !== teacherName.toLowerCase())) {
        toast('老师账号名不一致，未删除', true);
        return false;
      }
      await api('/api/admin/users/' + user.id + '/delete', {
        method: 'POST',
        body: { confirm: typed },
      });
      state.students = state.students.filter((x) => x.id !== user.id);
      renderStudents();
      if (typeof window.CQAdminReload === 'function') window.CQAdminReload();
      toast('已将 ' + user.displayName + ' 移入回收站（保留 7 天，可随时恢复）');
      return true;
    },
  });
}


function handleStudentAction(act, id) {
  const user = findStudent(id);
  if (!user) return;
  if (act === 'message') return window.CQAdminClassroom && window.CQAdminClassroom.openQuickMessage(user);
  if (act === 'report') return openStudentReport(user);
  if (act === 'rename') return openRename(user);
  if (act === 'reset') return openReset(user);
  if (act === 'unlock') return openUnlock(user);
  if (act === 'points') return openPoints(user);
  if (act === 'archive') {
    archiveStudent(user).catch((e) => toast(e.message, true));
  }
  if (act === 'delete') return openDelete(user);
  return undefined;
}

document.addEventListener('DOMContentLoaded', () => {
  // 主站 #/admin 路由挂载时不会走到这里：那时 DOM 由 mount 注入，boot 由路由调用
  if (!document.body.classList.contains('admin')) return;
  boot().catch((e) => {
    showLogin(e.message || '页面加载失败，请刷新');
  });
});

/* ============================================================
   需求箱（教师端）
   学生在右下角提的需求，这里实时看。
   用 4 秒轮询而不是 SSE —— 比 SSE 简单，几十人同时在线的量级完全够。
   ============================================================ */
const FB_CAT = { level: '想要关卡', feature: '功能建议', bug: '发现问题', other: '其他' };
let fbStatusFilter = 'open';
let fbPollTimer = null;
let fbBound = false;

function renderFbList(items) {
  const box = document.getElementById('fbAdminList');
  if (!box) return;
  if (!items || !items.length) {
    box.innerHTML = `<p class="muted" style="padding:18px">${
      fbStatusFilter === 'open' ? '没有待处理的需求，清爽。' : '还没有处理过的记录。'
    }</p>`;
    return;
  }
  box.innerHTML = items.map((it) => {
    const open = it.status === 'open';
    return `
    <div class="fb-card" data-id="${it.id}">
      <div class="fb-card-top">
        <b>${esc(it.display_name || it.username)}</b>
        <span class="fb-chip fb-chip-${esc(it.category)}">${FB_CAT[it.category] || '其他'}</span>
        ${it.cohort ? `<span class="fb-chip">${esc(it.cohort)}</span>` : ''}
        <span class="fb-when">${fmtRel(it.created_at)}</span>
      </div>
      <div class="fb-body">${esc(it.content)}</div>
      <div class="fb-acts">
        ${open
          ? `<button type="button" class="btn-mini" data-fb-done="${it.id}">标记已处理</button>
             <button type="button" class="btn-mini" data-fb-reply="${it.id}">回一句</button>`
          : `<button type="button" class="btn-mini" data-fb-open="${it.id}">重新打开</button>`}
      </div>
      ${open ? `
      <div class="fb-reply" hidden>
        <textarea maxlength="500" rows="2" placeholder="回一句，回复后将自动奖励该学生 +80 积分（最多 500 字）"></textarea>
        <div class="fb-reply-acts">
          <button type="button" class="btn-mini" data-fb-reply-send="${it.id}">回复并完成（+80积分）</button>
          <button type="button" class="btn-mini" data-fb-reply-cancel="${it.id}">取消</button>
          <span class="fb-reply-hint muted" aria-live="polite"></span>
        </div>
      </div>` : ''}
    </div>`;
  }).join('');
}

function openFbReply(card, focus) {
  if (!card) return;
  const box = card.querySelector('.fb-reply');
  if (!box) return;
  box.hidden = false;
  const btn = card.querySelector('[data-fb-reply]');
  if (btn) btn.hidden = true;
  if (focus) {
    const ta = box.querySelector('textarea');
    if (ta) ta.focus();
  }
}

function closeFbReplies() {
  $$('#fbAdminList .fb-reply').forEach((box) => { box.hidden = true; });
  $$('#fbAdminList [data-fb-reply]').forEach((btn) => { btn.hidden = false; });
}

/**
 * 「最久没回的一条」：不额外请求，用列表里已有的 created_at 本地算。
 * 没有待处理、全都处理完、接口失败 —— 三种情况都不出现。
 */
function renderOldestFb(items, stats) {
  const el = document.getElementById('fbOldest');
  if (!el) return;
  if (fbStatusFilter !== 'open' || !items || !items.length) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }

  let oldest = items[0];
  for (const it of items) {
    if (new Date(it.created_at).getTime() < new Date(oldest.created_at).getTime()) oldest = it;
  }
  const t = new Date(oldest.created_at).getTime();
  if (!Number.isFinite(t)) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }

  const days = Math.floor((Date.now() - t) / 86400000);
  // 今天刚提的还谈不上「躺了几天」，不打扰老师
  if (days < 1) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }

  const openTotal = Number(stats && stats.open_total) || items.length;
  const scope = openTotal > 200 ? '（近 200 条里）' : '';
  el.hidden = false;
  el.innerHTML = '<span>' + esc(scope) + '最久的一条躺了 ' + days + ' 天，回一句就好。</span>'
    + '<button type="button" class="link" data-fb-oldest="' + oldest.id + '">去看看</button>';
}



/* ------------------------------------------------------------ 班级管理 */

async function loadClasses() {
  try {
    const data = await api('/api/admin/classes');
    state.classes = (data && data.classes) || [];
  } catch {
    state.classes = [];
  }
  fillClassFilter();
  renderClasses();
  if (state.students.length) renderStudents();
}

/** 班级筛选下拉：跟班名单同步刷新，保留老师当前的选择 */
function fillClassFilter() {
  const sel = $('#classFilter');
  if (!sel) return;
  const keep = state.classFilter || '';
  sel.innerHTML = '<option value="">全部班级</option>'
    + state.classes.map((c) => '<option value="' + esc(c.name) + '">' + esc(c.name) + '</option>').join('')
    + '<option value="__none__">未分班</option>';
  // 班级被删掉时旧选择会落空，回落到「全部」
  sel.value = [...sel.options].some((o) => o.value === keep) ? keep : '';
  state.classFilter = sel.value;
}

function renderClasses() {
  const box = $('#classList');
  const select = $('#bulkCohort');
  if (select) {
    const keep = select.value;
    select.innerHTML = '<option value="">（不分班）</option>'
      + state.classes.map((c) => '<option value="' + esc(c.name) + '">' + esc(c.name) + '</option>').join('');
    if (keep) select.value = keep;
  }
  if (!box) return;
  if (!state.classes.length) {
    box.innerHTML = '<p class="muted">还没有班级。上面输入班级名，点「新建班级」，学生注册时就能选到。</p>';
    return;
  }
  box.innerHTML = state.classes.map((c) => '<div class="class-row">'
    + '<b>' + esc(c.name) + '</b>'
    + '<span class="muted">' + Number(c.students || 0) + ' 人</span>'
    + '<span class="muted">' + esc(fmtAbs(c.createdAt).slice(0, 10)) + ' 创建</span>'
    + '<button type="button" class="btn sm" data-class-view="' + esc(c.name) + '">看名单</button>'
    + '<button type="button" class="btn sm danger btn-ghost" data-class-del="' + c.id + '">删除</button>'
    + '</div>').join('');
}

async function createClass() {
  const input = $('#classNewName');
  if (!input) return;
  const name = input.value.trim();
  if (!name) { toast('先输入班级名', true); input.focus(); return; }
  try {
    await api('/api/admin/classes', { method: 'POST', body: { name } });
    input.value = '';
    toast('班级「' + name + '」已创建');
    await loadClasses();
    if (state.tab === 'classes') loadOverview().catch(() => {});
  } catch (e) {
    toast(e.message, true);
  }
}

function openDeleteClass(id) {
  const cls = state.classes.find((c) => Number(c.id) === Number(id));
  if (!cls) return;
  const n = Number(cls.students || 0);
  openModal({
    title: '删除班级 · ' + cls.name,
    okText: n > 0 ? '删除并改为未分班' : '删除',
    body: n > 0
      ? '<p class="muted">这个班还有 <b>' + n + '</b> 名学生。删除后他们会变成「未分班」，历史提交与进度不受影响。</p>'
      : '<p class="muted">这个班还没有学生，可以直接删除。</p>',
    onOk: async () => {
      await api('/api/admin/classes/' + cls.id + '/delete', {
        method: 'POST',
        body: { detach: n > 0 ? '1' : '0' },
      });
      toast('班级「' + cls.name + '」已删除');
      await loadClasses();
      loadOverview().catch(() => {});
      return true;
    },
  });
}

/* ------------------------------------------------------------ 提交实时流 */

let subTimer = null;
let lastSubSig = '';
const subExpanded = new Set();     // 老师展开过的提交 id：重渲染后保持展开
const subCodeCache = new Map();    // 已取到的源码：重渲染不再请求第二次

function fmtSubTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

const SUB_VERDICT_INFO = {
  AC:      { cls: 'ok v-ac',      label: 'AC',  tip: '答案正确 (Accepted)' },
  WA:      { cls: 'bad v-wa',     label: 'WA',  tip: '答案错误 (Wrong Answer)' },
  CE:      { cls: 'bad v-ce',     label: 'CE',  tip: '编译错误 (Compile Error)' },
  TLE:     { cls: 'warn v-tle',   label: 'TLE', tip: '运行超时 (Time Limit Exceeded)' },
  MLE:     { cls: 'bad v-mle',    label: 'MLE', tip: '内存超限 (Memory Limit Exceeded)' },
  RE:      { cls: 'bad v-re',     label: 'RE',  tip: '运行时错误 (Runtime Error)' },
  OLE:     { cls: 'warn v-ole',   label: 'OLE', tip: '输出超限 (Output Limit Exceeded)' },
  PE:      { cls: 'warn v-pe',    label: 'PE',  tip: '格式错误 (Presentation Error)' },
  SE:      { cls: 'warn v-se',    label: 'SE',  tip: '系统错误 (System Error)' },
  IE:      { cls: 'warn v-ie',    label: 'IE',  tip: '评测异常 (Internal Error)' },
  PENDING: { cls: 'v-pending',    label: '评测中', tip: '等待/正在评测' },
  JUDGING: { cls: 'v-judging',    label: '评测中', tip: '正在评测' },
};

function normalizeSubVerdict(s) {
  if (s.status === 'queued') return 'PENDING';
  if (s.status === 'running') return 'JUDGING';
  const raw = String(s.verdict || '').toUpperCase().trim();
  if (!raw) return 'PENDING';
  return raw;
}

function subTag(s) {
  const code = normalizeSubVerdict(s);
  const info = SUB_VERDICT_INFO[code] || { cls: 'bad', label: code, tip: code };
  return '<span class="tag ' + info.cls + '" title="' + esc(info.tip) + '">' + esc(info.label) + '</span>';
}

function syncSubClassFilterOptions() {
  const sel = $('#subClassFilter');
  if (!sel) return;
  const cur = state.subClassFilter || '';
  const names = new Set();
  (state.classes || []).forEach((c) => { if (c && c.name) names.add(String(c.name).trim()); });
  (state.submissions || []).forEach((s) => { if (s && s.cohort) names.add(String(s.cohort).trim()); });
  const sorted = Array.from(names).filter(Boolean).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const html = '<option value="">全部班级</option>'
    + sorted.map((n) => '<option value="' + esc(n) + '"' + (cur === n ? ' selected' : '') + '>' + esc(n) + '</option>').join('')
    + '<option value="__none__"' + (cur === '__none__' ? ' selected' : '') + '>未分班</option>';
  if (sel.dataset.sig !== html) {
    sel.innerHTML = html;
    sel.dataset.sig = html;
    sel.value = cur;
  }
  if (!sel.dataset.bound) {
    sel.dataset.bound = '1';
    sel.addEventListener('change', () => {
      state.subClassFilter = sel.value || '';
      refreshSubmissions(true);
    });
  }
  const grpBtn = $('#subGroupByClass');
  if (grpBtn && !grpBtn.dataset.bound) {
    grpBtn.dataset.bound = '1';
    grpBtn.addEventListener('click', () => {
      state.subGroupByClass = !state.subGroupByClass;
      grpBtn.setAttribute('aria-pressed', state.subGroupByClass ? 'true' : 'false');
      grpBtn.classList.toggle('active', !!state.subGroupByClass);
      renderSubmissions();
    });
  }
}

function renderOneSubCard(s) {
  const vCode = normalizeSubVerdict(s);
  const cohortName = String(s.cohort || '').trim();
  const cohortLabel = cohortName || '未分班';
  return '<article class="sub-card" data-sub-id="' + s.id + '" data-verdict="' + esc(vCode) + '" data-cohort="' + esc(cohortName) + '">'
    + '<header class="sub-head">'
    + '<span class="mono sub-time">' + esc(fmtSubTime(s.createdAt)) + '</span>'
    + '<span class="tag sub-cohort-tag">' + esc(cohortLabel) + '</span>'
    + '<b class="sub-who">' + esc(s.displayName || s.username) + '<i>' + esc(s.username) + '</i></b>'
    + '<span class="sub-level">#' + String(s.levelNo).padStart(2, '0') + ' · ' + esc(s.levelTitle) + '</span>'
    + subTag(s)
    + '<span class="sub-len mono">' + Number(s.codeLength || 0) + ' 字符</span>'
    + '<button type="button" class="btn sm" data-sub-toggle>展开代码</button>'
    + '</header>'
    + '<pre class="sub-preview mono">' + esc(String(s.preview || '')) + '</pre>'
    + '<pre class="sub-code mono" hidden></pre>'
    + '</article>';
}

function renderSubmissions() {
  syncSubClassFilterOptions();
  const box = $('#subList');
  if (!box) return;
  const f = state.subFilter;
  const cf = state.subClassFilter || '';
  const rows = state.submissions.filter((s) => {
    const passOk = f === 'all' || (f === 'ac' ? s.verdict === 'AC' : s.verdict !== 'AC');
    if (!passOk) return false;
    if (!cf) return true;
    const c = String(s.cohort || '').trim();
    return cf === '__none__' ? !c : c === cf;
  });
  const acN = rows.filter((s) => s.verdict === 'AC').length;
  const hint = $('#subHint');
  if (hint) {
    const clsTip = cf ? (' · ' + (cf === '__none__' ? '未分班' : cf)) : '';
    hint.textContent = `最近 ${rows.length} 次提交${clsTip} · 通过 ${acN} · 未通过 ${rows.length - acN} · 每 5 秒自动刷新`;
  }
  if (!rows.length) {
    box.innerHTML = '<div class="empty">当前筛选条件下没有提交记录。</div>';
    return;
  }
  if (state.subGroupByClass) {
    const groups = new Map();
    rows.forEach((s) => {
      const key = String(s.cohort || '').trim() || '未分班';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    });
    const keys = Array.from(groups.keys()).sort((a, b) => {
      if (a === '未分班') return 1;
      if (b === '未分班') return -1;
      return a.localeCompare(b, 'zh-CN');
    });
    box.innerHTML = keys.map((k) => {
      const list = groups.get(k);
      const gAc = list.filter((x) => x.verdict === 'AC').length;
      return '<section class="sub-class-group" data-class-group="' + esc(k) + '">'
        + '<div class="sub-class-group-head"><b>' + esc(k) + '</b><span>共 ' + list.length + ' 条 · AC ' + gAc + ' 条</span></div>'
        + list.map(renderOneSubCard).join('')
        + '</section>';
    }).join('');
  } else {
    box.innerHTML = rows.map(renderOneSubCard).join('');
  }

  // 重渲染后把老师展开过的代码原地放回去，避免每 5 秒被收起
  subExpanded.forEach((id) => {
    const card = box.querySelector('[data-sub-id="' + id + '"]');
    if (!card) return;
    const pre = card.querySelector('.sub-code');
    const btn = card.querySelector('[data-sub-toggle]');
    const code = subCodeCache.get(id);
    if (pre && code != null) {
      pre.textContent = code;
      pre.hidden = false;
      if (btn) btn.textContent = '收起代码';
    }
  });
}

async function refreshSubmissions(reset) {
  try {
    if (reset) { state.submissions = []; state.subSince = 0; }
    const cfParam = state.subClassFilter ? ('&cohort=' + encodeURIComponent(state.subClassFilter)) : '';
    const data = await api('/api/admin/submissions?since=' + state.subSince + '&limit=60' + cfParam);
    const rows = (data && data.submissions) || [];
    if (reset) {
      state.submissions = rows;
    } else if (rows.length) {
      state.submissions = rows.concat(state.submissions).slice(0, 100);
    }
    if (rows.length) state.subSince = Math.max(state.subSince, Number(rows[0].id) || 0);

    if (rows.length && state.tab !== 'submissions') {
      state.subUnseen += rows.length;
      const badge = $('#subBadge');
      if (badge) {
        badge.hidden = false;
        badge.textContent = String(Math.min(state.subUnseen, 99));
      }
    }
    const sig = state.submissions.map((x) => x.id + ':' + (x.verdict || x.status)).join(',');
    if (state.tab === 'submissions' && (reset || rows.length || sig !== lastSubSig)) {
      lastSubSig = sig;
      renderSubmissions();
    }
  } catch {
    /* 网络抖动不打扰老师，下一轮自动重试 */
  }
}

async function refreshFeedback() {
  try {
    const data = await api(`/api/feedback?status=${fbStatusFilter}`);
    const badge = document.getElementById('fbBadge');
    const stats = (data && data.stats) || { open_total: 0, open_today: 0 };
    if (badge) {
      badge.textContent = stats.open_total > 99 ? '99+' : String(stats.open_total);
      badge.hidden = !stats.open_total;
    }
    const stat = document.getElementById('fbAdminStat');
    if (stat) {
      stat.textContent = `待处理 ${stats.open_total} 条 · 今天新增 ${stats.open_today} 条`;
    }

    const items = (data && data.items) || [];
    renderOldestFb(items, stats);
    // 老师正在打字时不要重绘列表，否则 4 秒一次会把光标和文字冲掉
    if (!document.querySelector('#fbAdminList .fb-reply:not([hidden])')) {
      renderFbList(items);
    }
  } catch {
    // 接口失败：软提醒收起来，列表保持原样，等下一轮
    const el = document.getElementById('fbOldest');
    if (el) {
      el.hidden = true;
      el.innerHTML = '';
    }
  }
}

async function sendFbReply(card, id, btn) {
  const ta = card.querySelector('.fb-reply textarea');
  const hint = card.querySelector('.fb-reply-hint');
  const value = (ta && ta.value ? ta.value : '').trim();
  if (!value) {
    if (hint) hint.textContent = '写一句再发。';
    if (ta) ta.focus();
    return;
  }
  if ([...value].length > 500) {
    if (hint) hint.textContent = '最多 500 字，删一点再发。';
    return;
  }
  btn.disabled = true;
  if (hint) hint.textContent = '正在发…';
  try {
    const res = await api(`/api/feedback/${id}`, { method: 'PATCH', body: { status: 'done', adminReply: value } });
    toast(res && res.pointsAwarded > 0
      ? `回好了，已自动奖励该学生 +${res.pointsAwarded} 积分。`
      : '回好了，学生那边能看到。');
    closeFbReplies();
    await refreshFeedback();
  } catch (err) {
    // 失败时文字原样留着，老师不用重打一遍
    btn.disabled = false;
    if (hint) hint.textContent = `没发出去：${err.message || '稍后再试'}`;
  }
}

function initFeedback() {
  if (fbBound) return;
  fbBound = true;

  const seg = document.getElementById('fbAdminSeg');
  if (seg) {
    seg.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-st]');
      if (!btn) return;
      fbStatusFilter = btn.dataset.st;
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      closeFbReplies();
      refreshFeedback();
    });
  }

  const list = document.getElementById('fbAdminList');
  if (list) {
    list.addEventListener('click', async (e) => {
      const card = e.target.closest('.fb-card');
      if (!card) return;

      const replyBtn = e.target.closest('button[data-fb-reply]');
      if (replyBtn) {
        openFbReply(card, true);
        return;
      }
      const cancelBtn = e.target.closest('button[data-fb-reply-cancel]');
      if (cancelBtn) {
        const box = card.querySelector('.fb-reply');
        if (box) { box.hidden = true; box.querySelector('textarea').value = ''; }
        const back = card.querySelector('[data-fb-reply]');
        if (back) back.hidden = false;
        return;
      }
      const sendBtn = e.target.closest('button[data-fb-reply-send]');
      if (sendBtn) {
        await sendFbReply(card, Number(sendBtn.dataset.fbReplySend), sendBtn);
        return;
      }

      const done = e.target.closest('button[data-fb-done]');
      const reopen = e.target.closest('button[data-fb-open]');
      const btn = done || reopen;
      if (!btn) return;
      const id = Number(done ? btn.dataset.fbDone : btn.dataset.fbOpen);
      btn.disabled = true;
      try {
        await api(`/api/feedback/${id}`, { method: 'PATCH', body: { status: done ? 'done' : 'open' } });
        toast(done ? '已标记处理' : '已重新打开');
        refreshFeedback();
      } catch (err) {
        toast(err.message || '操作失败', true);
        btn.disabled = false;
      }
    });
  }

  // 「去看看」→ 滚到那张卡，并把回复框展开
  const oldest = document.getElementById('fbOldest');
  if (oldest) {
    oldest.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-fb-oldest]');
      if (!btn) return;
      const card = document.querySelector(`#fbAdminList .fb-card[data-id="${btn.dataset.fbOldest}"]`);
      if (!card) return;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      openFbReply(card, true);
    });
  }

  refreshFeedback();
  if (!fbPollTimer) fbPollTimer = setInterval(refreshFeedback, 4000);
}

/* ============================================================
   学习报告（创意之外的正式功能）
   学生行「学习报告」→ 新窗口渲染可打印页。
   为什么不是 PDF：浏览器自带「打印 → 存为 PDF」，
   不用引库、老师还能顺手改页边距。报告白底黑字，专为打印设计。
   ============================================================ */
const REPORT_VERDICT = {
  AC: '通过', WA: '答案不对', TLE: '超时', MLE: '内存超限',
  RE: '运行出错', CE: '没编译过', OLE: '输出超限', IE: '评测失败',
};

function reportStatus(status) {
  if (status === 'passed') return '<span class="st st-ok">已过关</span>';
  if (status === 'attempting') return '<span class="st st-doing">进行中</span>';
  return '<span class="st st-none">未开始</span>';
}

function reportDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('zh-CN');
}

function buildReportHtml(data) {
  const { student, totals, sections, levels } = data;
  const acRate = totals.submitCount > 0
    ? Math.round((100 * totals.acCount) / totals.submitCount)
    : 0;
  const passPct = totals.totalLevels > 0
    ? Math.round((100 * totals.passedCount) / totals.totalLevels)
    : 0;

  const sectionRows = sections.map((s) => {
    const pct = s.total > 0 ? Math.round((100 * s.passed) / s.total) : 0;
    return `<div class="sec-row">
      <span class="sec-name">${esc(s.section)}</span>
      <span class="sec-bar"><i style="width:${pct}%"></i></span>
      <span class="sec-num">${s.passed}/${s.total}</span>
    </div>`;
  }).join('');

  /* 考级刷题（GESP）：按级别一块，没刷过就整块不渲染，别放一个空表格占纸面 */
  const GRADE_CN = ['', '一级', '二级', '三级', '四级', '五级', '六级', '七级', '八级'];
  /* 服务端 studentReport 返回的是数组（[grade,total,attempted,passed]），
     早期版本这里读的是 gesp.grades 对象，导致整块考级进度永远不渲染。两种形状都兼容。 */
  const gespRaw = data.gesp;
  const gespGrades = Array.isArray(gespRaw) ? gespRaw : ((gespRaw && gespRaw.grades) || []);
  const gespTotal = gespGrades.reduce((n, g) => n + g.total, 0);
  const gespPassedAll = gespGrades.reduce((n, g) => n + g.passed, 0);
  const gespHtml = gespGrades.length ? `
  <h2>考级刷题（GESP 一至八级）</h2>
  <div class="kpi">
    <div class="box"><b>${gespPassedAll}<span style="font-size:19px;color:#666">/${gespTotal}</span></b><span>考级题已通过</span></div>
    <div class="box"><b>${gespGrades.reduce((n, g) => n + g.attempted, 0)}</b><span>做过（含未通过）</span></div>
    <div class="box"><b>${gespGrades.filter((g) => g.passed > 0).length}</b><span>已有通过的级别</span></div>
  </div>
  ${gespGrades.map((g) => {
    const pct = g.total > 0 ? Math.round((100 * g.passed) / g.total) : 0;
    return `<div class="sec-row">
      <span class="sec-name">${GRADE_CN[g.grade] || (g.grade + ' 级')}</span>
      <span class="sec-bar"><i style="width:${pct}%"></i></span>
      <span class="sec-num">${g.passed}/${g.total}${g.attempted > g.passed ? '（做 ' + g.attempted + '）' : ''}</span>
    </div>`;
  }).join('')}` : '';

  const levelRows = levels.map((l, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td>${esc(l.title)}</td>
      <td>${esc(l.section)}</td>
      <td>${reportStatus(l.status)}</td>
      <td class="num">${l.attempts}</td>
      <td class="num">${l.hintLevel > 0 ? '第 ' + l.hintLevel + ' 级' : '—'}</td>
      <td>${l.lastVerdict ? (REPORT_VERDICT[l.lastVerdict] || l.lastVerdict) : '—'}</td>
      <td>${reportDate(l.lastSubmitAt)}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>学习报告 · ${esc(student.displayName)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  /* 报告页是独立文档，内联样式也要走连续曲率圆角（与主站一致） */
  @supports (corner-shape: superellipse(1.77)) {
    .who, .ai-card, .box, .kpi, button, .tag { corner-shape: superellipse(1.77); }
  }
  * { box-sizing: border-box; }
  body {
    font: 15.5px/1.72 "Inter Variable", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", sans-serif;
    color: #161922;
    background: #fff;
    margin: 0;
    padding: 28px 34px;
    max-width: 800px;
    line-break: strict;
    text-spacing-trim: trim-start;
    text-autospace: normal;
    font-variant-numeric: tabular-nums;
    -webkit-font-smoothing: antialiased;
  }
  h1 { font-size: 23px; font-weight: 700; margin: 0 0 4px; letter-spacing: -0.02em; }
  .sub { color: #525e6f; font-size: 14px; margin-bottom: 18px; }
  .who {
    border: 1px solid #d5dbe3;
    border-radius: 10px;
    padding: 14px 18px;
    margin-bottom: 16px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px 28px;
    break-inside: avoid;
  }
  .who b { font-size: 17px; margin-right: 8px; font-weight: 660; }
  h2 {
    font-size: 17px;
    font-weight: 660;
    margin: 22px 0 10px;
    border-bottom: 1px solid #d5dbe3;
    padding-bottom: 6px;
    letter-spacing: -0.01em;
  }
  .kpi { display: flex; gap: 10px; flex-wrap: wrap; break-inside: avoid; }
  .kpi .box {
    flex: 1;
    min-width: 108px;
    border: 1px solid #d5dbe3;
    border-radius: 10px;
    padding: 12px 8px;
    text-align: center;
  }
  .kpi .box b { display: block; font-size: 23px; font-weight: 700; color: #161922; }
  .kpi .box span { font-size: 13.5px; color: #525e6f; }
  .sec-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .sec-name { width: 132px; font-size: 14.5px; color: #161922; }
  .sec-bar { flex: 1; height: 10px; border: 1px solid #d5dbe3; border-radius: 999px; overflow: hidden; background: #f4f6f9; }
  .sec-bar i { display: block; height: 100%; background: #1a5fb4; border-radius: 999px; }
  .sec-num { width: 56px; text-align: right; font-variant-numeric: tabular-nums; font-size: 14.5px; color: #525e6f; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  tr { break-inside: avoid; }
  th, td { border: 0; border-bottom: 1px solid #e2e7ef; padding: 7px 10px; font-size: 14px; text-align: left; }
  th { background: #f6f8fb; font-weight: 640; color: #3d4653; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  .st { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 13px; font-weight: 560; }
  .st-ok { background: #e7f6ee; color: #14784a; }
  .st-doing { background: #fdf4e3; color: #8a5300; }
  .st-none { background: #f1f3f6; color: #5f6b7a; }
  .foot { margin-top: 22px; color: #525e6f; font-size: 13.5px; line-height: 1.6; }
  .no-print { position: fixed; top: 14px; right: 16px; }
  .no-print button {
    font: 600 15px/1 inherit;
    padding: 9px 18px;
    border: 1px solid #1a5fb4;
    border-radius: 10px;
    background: #1a5fb4;
    color: #fff;
    cursor: pointer;
  }
  .ai-card {
    border: 1px solid #d5dbe3;
    border-radius: 10px;
    padding: 15px 18px;
    margin-bottom: 16px;
    background: #f8fafc;
    break-inside: avoid;
  }
  .ai-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .ai-head b { font-size: 16.5px; font-weight: 660; letter-spacing: -0.01em; }
  .ai-meta { color: #525e6f; font-size: 13.5px; margin-left: auto; }
  .ai-body { margin: 0; font-size: 15.5px; line-height: 1.92; text-indent: 2em; color: #161922; }
  .ai-regen button {
    font: 13.5px/1 inherit;
    padding: 5px 12px;
    border: 1px solid #d5dbe3;
    border-radius: 8px;
    background: #fff;
    color: #161922;
    cursor: pointer;
  }
  .ai-regen button:hover { background: #f1f5f9; }
  @media print { .no-print { display: none; } body { padding: 0; } .ai-card { background: #fff; } }
</style>
</head>
<body>
  <div class="no-print"><button type="button" onclick="window.print()">打印 / 存为 PDF</button></div>
  <h1>C++ 闯关练习 · 学习报告</h1>
  <div class="sub">生成时间：${new Date().toLocaleString('zh-CN')}</div>

  <div class="who">
    <div><b>${esc(student.displayName)}</b></div>
    <div>学号：${esc(student.username)}</div>
    <div>班级：${esc(student.cohort || '未分班')}</div>
    <div>注册：${reportDate(student.createdAt)}</div>
    <div>最近登录：${reportDate(student.lastLoginAt)}</div>
  </div>

  <div class="ai-card">
    <div class="ai-head">
      <b>老师的话</b>
      <span class="ai-meta" id="aiMeta"></span>
      <span class="no-print ai-regen"><button type="button" onclick="regenComment()">重新生成</button></span>
    </div>
    <p class="ai-body" id="aiBody">正在根据学习数据写评语，大概要十几秒…</p>
  </div>

  <h2>总览</h2>
  <div class="kpi">
    <div class="box"><b>${totals.passedCount}<span style="font-size:19px;color:#666">/${totals.totalLevels}</span></b><span>已过关卡</span></div>
    <div class="box"><b>${totals.submitCount}</b><span>提交次数</span></div>
    <div class="box"><b>${acRate}%</b><span>AC 率</span></div>
    <div class="box"><b>${totals.hintLevelsUsed}</b><span>用过提示的关卡</span></div>
    <div class="box"><b>${totals.hintLevelSum}</b><span>提示累计级数</span></div>
    <div class="box"><b>${gespPassedAll}<span style="font-size:19px;color:#666">/${gespTotal}</span></b><span>考级题已通过</span></div>
  </div>

  <h2>各模块进度</h2>
  ${sectionRows}

  ${gespHtml}

  <h2>关卡明细</h2>
  <table>
    <thead><tr>
      <th class="num">#</th><th>关卡</th><th>模块</th><th>状态</th>
      <th class="num">尝试</th><th>提示</th><th>最近成绩</th><th>最近提交</th>
    </tr></thead>
    <tbody>${levelRows}</tbody>
  </table>

  <div class="foot">
    点浏览器打印（Ctrl+P）可选择「另存为 PDF」。提示只统计解锁到第几级，不扣分；
    AC 率 = 通过的提交 ÷ 全部提交，交三次才过也是真过程。
  </div>
</body>
</html>`;
}

async function loadAiComment(win, id, force) {
  const body = win.document.getElementById('aiBody');
  const meta = win.document.getElementById('aiMeta');
  if (!body) return;
  body.textContent = force ? '正在重新写评语…（十几秒）' : '正在根据学习数据写评语，大概要十几秒…';
  if (meta) meta.textContent = '';
  try {
    const data = await api(`/api/admin/users/${id}/report-comment`, { method: 'POST', body: { force } });
    body.textContent = data.content || '（这次没写出来，点「重新生成」再试一次）';
    if (meta) {
      meta.textContent = `${data.source === 'ai' ? 'AI 生成' : '模板生成'}`
        + ` · ${new Date(data.createdAt).toLocaleString('zh-CN')}${data.cached ? ' · 有新数据前沿用' : ''}`;
    }
  } catch (err) {
    body.textContent = '评语没生成出来：' + (err.message || '稍后点「重新生成」再试');
  }
}

async function openStudentReport(user) {
  const win = window.open('', '_blank');
  if (!win) {
    toast('浏览器拦下了新窗口，请允许本站弹窗后重试', true);
    return;
  }
  try {
    const data = await api(`/api/admin/users/${user.id}/report`);
    win.document.write(buildReportHtml(data));
    win.document.close();
    win.regenComment = () => loadAiComment(win, user.id, true);   // 报告页上的「重新生成」按钮
    loadAiComment(win, user.id, false);
  } catch (err) {
    win.close();
    toast(err.message || '报告没打开', true);
  }
}


/* ============================================================
   主站 #/admin 路由挂载
   以前点「教师后台」会新开一个标签页（/admin.html），
   现在直接把后台的 DOM 搬进主站，顶栏、返回、路由都在同一个页面里。
   独立地址 /admin.html 仍然可用（老师收藏过）。
   ============================================================ */
async function mountAdmin(container) {
  if (!container) return;
  if (document.getElementById('app')) disposeAdmin();

  // ?v= 跟着主站版本走：模板改了老师端必须立刻拿到新的，不能吃浏览器缓存
  const html = await fetch('/admin.html?v=20261226f', { credentials: 'same-origin' }).then((r) => {
    if (!r.ok) throw new Error('后台模板没取到（HTTP ' + r.status + '）');
    return r.text();
  });
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocked = doc.querySelector('template, script[data-block]');
  if (blocked) throw new Error('后台模板异常');

  for (const id of ['login', 'app', 'modal', 'toast']) {
    const node = doc.getElementById(id);
    if (node) container.appendChild(node);
  }
  if (!document.getElementById('app')) throw new Error('后台结构不完整');

  bound = false;              // DOM 是新的，静态事件要重新绑
  // 先绑定课堂管控中心，避免 boot() 中途显示 #app 时顶栏按钮尚未挂事件
  if (typeof window.CQAdminFocusInit === 'function') window.CQAdminFocusInit();
  await boot();
  if (typeof window.CQAdminCastInit === 'function') window.CQAdminCastInit();
  if (typeof window.CQAdminV5Init === 'function') window.CQAdminV5Init();
  if (typeof window.CQAdminV6Init === 'function') window.CQAdminV6Init();
  if (typeof window.CQAdminClassroomInit === 'function') window.CQAdminClassroomInit();
}

function disposeAdmin() {
  if (statusTimer) { clearInterval(statusTimer); statusTimer = null; }
  if (subTimer) { clearInterval(subTimer); subTimer = null; }
  if (fbPollTimer) { clearInterval(fbPollTimer); fbPollTimer = null; }
  if (buildWatch) { clearInterval(buildWatch); buildWatch = null; }
  if (typeof toastTimer !== 'undefined' && toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  if (typeof undoTimer !== 'undefined' && undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
  if (typeof undoCountdown !== 'undefined' && undoCountdown) { clearInterval(undoCountdown); undoCountdown = null; }
  if (typeof dockTimer !== 'undefined' && dockTimer) { clearTimeout(dockTimer); dockTimer = null; }
  if (typeof window.CQAdminV5Dispose === 'function') window.CQAdminV5Dispose();
  if (typeof window.CQAdminV6Dispose === 'function') window.CQAdminV6Dispose();
  if (typeof window.CQAdminClassroomDispose === 'function') window.CQAdminClassroomDispose();
  if (typeof window.CQAdminCastDispose === 'function') window.CQAdminCastDispose();
  if (typeof window.CQAdminFocusDispose === 'function') window.CQAdminFocusDispose();
  if (Array.isArray(window.__cqAdminDispose)) {
    window.__cqAdminDispose.forEach((fn) => {
      try { if (typeof fn === 'function') fn(); } catch { /* 忽略单个卸载异常 */ }
    });
  }
  disposeDock();   // 移除 Dock 的全局监听/观察器，dispose 后不留残余
  for (const id of ['login', 'app', 'modal', 'toast']) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }
  bound = false;
  fbBound = false;
  state.me = null;
}

/* 后台也跟主站一样自动载入新版：老师开着页面改作业时，部署完不用手动刷 */
let buildWatch = null;
function watchBuild() {
  if (buildWatch) return;
  let mine = null;
  const check = async () => {
    try {
      const r = await fetch('/api/version', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) return;
      const v = (await r.json()).v;
      if (!v) return;
      if (!mine) { mine = v; return; }
      if (v !== mine && document.visibilityState === 'visible') location.reload();
    } catch { /* 忽略 */ }
  };
  check();
  buildWatch = setInterval(check, 20000);
}

/* 为宽表格（学生名单 / 关卡分析）提供「左滑 / 右滑」按钮条，仅在横向溢出时显示 */
let hscrollCleanup = [];
function initTableHScroll() {
  disposeTableHScroll();
  for (const id of ['studentTableWrap', 'levelTableWrap']) {
    const wrap = document.getElementById(id);
    if (!wrap || !wrap.parentNode) continue;
    const bar = document.createElement('div');
    bar.className = 'ad-hscroll-bar no-print';
    bar.setAttribute('aria-label', '表格横向滑动控制');
    bar.hidden = true;
    bar.innerHTML = `
      <button type="button" class="ad-hscroll-btn" data-dir="-1" aria-label="向左滑动表格">← 左滑</button>
      <span class="ad-hscroll-hint muted">表格较宽，可点击按钮左右滑动查看操作列</span>
      <button type="button" class="ad-hscroll-btn" data-dir="1" aria-label="向右滑动表格">右滑 →</button>
    `;
    wrap.parentNode.insertBefore(bar, wrap);
    const btnL = bar.querySelector('[data-dir="-1"]');
    const btnR = bar.querySelector('[data-dir="1"]');

    const sync = () => {
      const max = Math.max(0, wrap.scrollWidth - wrap.clientWidth);
      const overflow = max > 4;
      bar.hidden = !overflow;
      if (overflow) {
        btnL.disabled = wrap.scrollLeft <= 2;
        btnR.disabled = wrap.scrollLeft >= max - 2;
      }
    };
    const onClick = (e) => {
      const b = e.target.closest('[data-dir]');
      if (!b || b.disabled) return;
      const dir = Number(b.getAttribute('data-dir')) || 1;
      const step = Math.max(220, Math.round(wrap.clientWidth * 0.65));
      wrap.scrollBy({ left: dir * step, behavior: 'smooth' });
    };
    bar.addEventListener('click', onClick);
    wrap.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    if (ro) ro.observe(wrap);
    const mo = typeof MutationObserver === 'function' ? new MutationObserver(sync) : null;
    if (mo) mo.observe(wrap, { childList: true, subtree: true });
    sync();
    hscrollCleanup.push(() => {
      bar.removeEventListener('click', onClick);
      wrap.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      bar.remove();
    });
  }
}
function disposeTableHScroll() {
  for (const fn of hscrollCleanup) { try { fn(); } catch {} }
  hscrollCleanup = [];
}

window.CQAdminReload = () => Promise.all([loadOverview(), loadClasses()]);
window.CQAdmin = { mount: mountAdmin, dispose: disposeAdmin, setFontScale, readFontScale, watchBuild };
