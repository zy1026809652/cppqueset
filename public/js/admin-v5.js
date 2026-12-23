'use strict';
/**
 * admin-v5.js —— 教师后台「整理 + 增强」层
 *
 * 不改 admin.js 一行代码：它是老脚本，直接用全局的 state / api / esc。
 * 这一层只做两件事：
 *   1. 把已有功能重新排布（概览 → 待办 → 名单），每行只留两个按钮，其余收进「更多」
 *   2. 补一批老师真正会用的小功能（见 FEATURES）
 *
 * FEATURES
 *   1  概览统计条：在读 / 今日提交 / 今日通过 / 待办
 *   2  待办摘要：兑现 · 需求 · 掉队，点一下跳到对应位置
 *   3  行操作收纳：每行 2 个按钮 + 更多菜单
 *   4  学生详情抽屉
 *   5  批量选择 + 批量重置密码
 *   6  快捷筛选：全部 / 掉队 / 新生 / 本周活跃
 *   7  命令面板（Ctrl+K 搜学生、关卡）
 *   8  表格列显隐（记住选择）
 *   9  密度切换：舒适 / 紧凑
 *   10 导出当前筛选结果为 CSV
 *   11 自动刷新开关 + 最后更新时间
 *   12 键盘快捷键：/ 搜索、Ctrl+K 面板、Esc 关闭、g+l 关卡
 */

(function () {
  if (!document.body.classList.contains('admin') && !document.body.classList.contains('admin-mode')) return;

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('cq:admin:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('cq:admin:' + k, JSON.stringify(v)); } catch { /* 隐私模式忽略 */ } },
  };

  const sel = new Set();          // 批量选中的学生 id
  let filter = 'all';             // all | risk | new | active
  let lastUpdated = null;         // 最近一次数据刷新时间
  let autoTimer = null;

  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  // admin.js 里的 state 是顶层 const：它进的是全局词法环境，不挂在 window 上。
  // 所以这里必须用裸的 state，直接读 window.state 会永远拿到 undefined。
  const S = () => {
    try { if (typeof state !== 'undefined' && state) return state; } catch { /* 未定义 */ }
    return (typeof window !== 'undefined' && window.state) || {};
  };
  const students = () => (Array.isArray(S().students) ? S().students : []);
  const levels = () => (Array.isArray(S().levels) ? S().levels : []);

  function api(path, opts) {
    if (typeof window.api === 'function') return window.api(path, opts);
    return fetch(path, { credentials: 'same-origin', ...(opts || {}) }).then((r) => r.json());
  }

  function rel(iso) {
    if (!iso) return '从未';
    const d = (Date.now() - new Date(iso).getTime()) / 1000;
    if (d < 60) return '刚刚';
    if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
    if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
    return Math.floor(d / 86400) + ' 天前';
  }

  const isNew = (s) => s.createdAt && (Date.now() - new Date(s.createdAt).getTime()) < 7 * 86400000;
  const isActive = (s) => s.lastActiveAt && (Date.now() - new Date(s.lastActiveAt).getTime()) < 7 * 86400000;

  // ── 1/2. 概览条 + 待办摘要 ─────────────────────────────────────────────
  function buildOverview() {
    if ($('#adOverview')) return;
    const box = document.createElement('div');
    box.id = 'adOverview';
    box.className = 'ad-overview';
    box.innerHTML = `
      <div class="ad-kpi" data-kpi="students">
        <span class="ad-kpi-k">在读学生</span>
        <b class="ad-kpi-v" data-v="students">—</b>
        <span class="ad-kpi-sub" data-s="students"></span>
      </div>
      <div class="ad-kpi" data-kpi="today">
        <span class="ad-kpi-k">今日提交</span>
        <b class="ad-kpi-v" data-v="today">—</b>
        <span class="ad-kpi-sub" data-s="today"></span>
      </div>
      <div class="ad-kpi" data-kpi="ac">
        <span class="ad-kpi-k">今日通过</span>
        <b class="ad-kpi-v" data-v="ac">—</b>
        <span class="ad-kpi-sub" data-s="ac"></span>
      </div>
      <div class="ad-kpi" data-kpi="active">
        <span class="ad-kpi-k">本周活跃</span>
        <b class="ad-kpi-v" data-v="active">—</b>
        <span class="ad-kpi-sub" data-s="active">—</span>
      </div>`;
    const slot = $('#adOverviewSlot');
    if (slot) slot.appendChild(box);
    else {
      const anchor = $('#unlockAllBar');
      if (anchor) anchor.parentNode.insertBefore(box, anchor.nextSibling);
      else $('#tab-today').insertBefore(box, $('#tab-today').firstElementChild);
    }

    // 待办清单：三条今天可以顺手处理的事
    const todo = $('#adTodoList');
    if (todo) {
      todo.addEventListener('click', (e) => {
        const b = e.target.closest('[data-todo]');
        if (!b) return;
        const what = b.dataset.todo;
        if (what === 'special') {
          const el = $('#specialPanel');
          if (el && !el.hidden) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          else toast('现在没有待兑现的特殊奖励。');
        } else if (what === 'feedback') {
          switchTab('feedback');
        } else if (what === 'risk') {
          switchTab('students');
          setFilter('risk');
        }
      });
    }
  }

  function refreshOverview() {
    if (!$('#adOverview')) return;
    const list = students();
    const t = S().today || {};
    const ac = Number(t.AC) || 0;
    const fail = (Number(t.CE) || 0) + (Number(t.WA) || 0) + (Number(t.TLE) || 0) + (Number(t.RE) || 0);
    const risk = list.filter((s) => s.atRisk).length;
    const special = numFromText($('#specialCount'));
    const feedback = numFromText($('#fbBadge'));
    const at = (k, v) => { const el = $(`#adOverview [data-v="${k}"]`); if (el) el.textContent = v; };
    const sub = (k, v) => { const el = $(`#adOverview [data-s="${k}"]`); if (el) el.textContent = v; };
    at('students', list.length);
    at('today', ac + fail);
    at('ac', ac);
    const active = list.filter((s) => isActive(s)).length;
    at('active', active);
    at('special', special);
    at('feedback', feedback);
    at('risk', risk);
    sub('active', active ? `占在读 ${Math.round((active / Math.max(1, list.length)) * 100)}%` : '这周还没人登录');
    renderTodo({ special, feedback, risk });
    sub('students', risk ? `掉队 ${risk} 人` : '都在正常进度');
    sub('today', (ac + fail) === 0 ? '今天还没有提交' : (fail ? `未通过 ${fail} 次` : '没有失败提交'));
    sub('ac', ac ? `通过率 ${Math.round((ac / Math.max(1, ac + fail)) * 100)}%` : ((ac + fail) === 0 ? '还没有提交' : '今天还没人通过'));
  }

  function renderTodo({ special, feedback, risk }) {
    const box = $('#adTodoList');
    if (!box) return;
    const rows = [
      { k: 'special', n: special, t: '特殊奖励待兑现', d: '学生用积分换的签名 / 合照，兑现后点掉', a: '去兑现' },
      { k: 'feedback', n: feedback, t: '学生需求待回复', d: '学生在右下角提的，回一句就行', a: '去回复' },
      { k: 'risk', n: risk, t: '掉队学生', d: '7 天没有任何动作，建议单独聊一次', a: '看名单' },
    ];
    box.innerHTML = rows.map((r) => `
      <div class="ad-todo-row${r.n ? '' : ' is-empty'}">
        <span class="ad-todo-dot"></span>
        <div class="ad-todo-main"><b>${r.t}</b><span>${r.d}</span></div>
        <span class="ad-todo-n">${r.n}</span>
        <button type="button" class="btn btn-sm${r.n ? '' : ' btn-ghost'}" data-todo="${r.k}"${r.n ? '' : ' disabled'}>${r.n ? r.a : '没有了'}</button>
      </div>`).join('');
  }

  function numFromText(el) {
    if (!el) return 0;
    const m = String(el.textContent || '').match(/\d+/);
    return m ? Number(m[0]) : 0;
  }

  // ── 6. 快捷筛选 ────────────────────────────────────────────────────────
  function buildChips() {
    if ($('#adChips')) return;
    const bar = document.createElement('div');
    bar.id = 'adChips';
    bar.className = 'ad-chips';
    bar.innerHTML = [
      ['all', '全部'],
      ['risk', '掉队'],
      ['new', '新生'],
      ['active', '本周活跃'],
    ].map(([k, label]) => `<button type="button" class="ad-chip${k === 'all' ? ' is-on' : ''}" data-f="${k}">${label}<i></i></button>`).join('');
    const toolbar = $('#tab-students .toolbar');
    if (!toolbar) return;
    toolbar.parentNode.insertBefore(bar, toolbar);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (b) setFilter(b.dataset.f);
    });
  }

  function setFilter(f) {
    filter = f;
    $$('#adChips .ad-chip').forEach((b) => b.classList.toggle('is-on', b.dataset.f === f));
    applyFilter();
  }

  function applyFilter() {
    const rows = $$('#studentTableWrap tbody tr:not(.group-row)');
    let shown = 0;
    rows.forEach((tr) => {
      const id = Number((tr.querySelector('[data-id]') || {}).dataset?.id || 0);
      const s = students().find((x) => Number(x.id) === id);
      let ok = true;
      if (filter === 'risk') ok = Boolean(s && s.atRisk);
      else if (filter === 'new') ok = Boolean(s && isNew(s));
      else if (filter === 'active') ok = Boolean(s && isActive(s));
      tr.classList.toggle('ad-hide', !ok);
      if (ok) shown += 1;
    });
    // 分组行：组里没人了就一起藏起来
    $$('#studentTableWrap tbody tr.group-row').forEach((g) => {
      let n = g.nextElementSibling;
      let any = false;
      while (n && !n.classList.contains('group-row')) {
        if (!n.classList.contains('ad-hide')) any = true;
        n = n.nextElementSibling;
      }
      g.classList.toggle('ad-hide', !any);
    });
    const badge = $('#adChips .ad-chip.is-on i');
    if (badge) badge.textContent = filter === 'all' ? '' : String(shown);
  }

  // ── 3. 行操作收纳 ──────────────────────────────────────────────────────
  function collapseRowActions() {
    $$('#studentTableWrap .row-actions, #studentCards .row-actions').forEach((box) => {
      if (box.dataset.tidy) return;
      box.dataset.tidy = '1';
      const btns = Array.from(box.querySelectorAll('button'));
      if (btns.length <= 3) return;
      // 常用动作固定留在外面：发留言、看报告；重置密码/改学号/解锁/积分/归档/删除收进「更多」
      const keep = ['message', 'report']
        .map((a) => box.querySelector(`[data-act="${a}"]`))
        .filter(Boolean);
      const rest = btns.filter((b) => !keep.includes(b));
      const more = document.createElement('details');
      more.className = 'ad-more';
      more.innerHTML = '<summary class="btn sm" aria-label="更多操作">更多</summary><div class="ad-more-menu"></div>';
      const menu = more.querySelector('.ad-more-menu');
      rest.forEach((b) => menu.appendChild(b));
      // 防止表格 overflow-x: auto 裁剪下拉菜单：展开时按按钮视口坐标 fixed 定位，靠底时自动向上展开
      more.addEventListener('toggle', () => {
        if (!more.open) {
          menu.style.position = '';
          menu.style.top = '';
          menu.style.bottom = '';
          menu.style.left = '';
          menu.style.right = '';
          return;
        }
        $$('.ad-more[open]').forEach((o) => { if (o !== more) o.open = false; });
        const sum = more.querySelector('summary');
        const r = sum.getBoundingClientRect();
        const menuW = Math.max(156, menu.offsetWidth || 156);
        const menuH = Math.min(320, menu.scrollHeight || 220);
        const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, r.right - menuW));
        menu.style.position = 'fixed';
        menu.style.right = 'auto';
        menu.style.left = `${Math.round(left)}px`;
        menu.style.zIndex = '85';
        if (window.innerHeight - r.bottom < menuH + 16 && r.top > menuH + 16) {
          menu.style.top = 'auto';
          menu.style.bottom = `${Math.round(window.innerHeight - r.top + 6)}px`;
        } else {
          menu.style.bottom = 'auto';
          menu.style.top = `${Math.round(r.bottom + 6)}px`;
        }
      });
      box.innerHTML = '';
      keep.forEach((b) => box.appendChild(b));
      box.appendChild(more);
    });
  }

  // ── 5. 批量选择 ────────────────────────────────────────────────────────
  function enhanceSelect() {
    const table = $('#studentTableWrap table');
    if (!table || table.dataset.selReady) return;
    table.dataset.selReady = '1';
    const headRow = table.querySelector('thead tr');
    const th = document.createElement('th');
    th.className = 'ad-col-check';
    th.innerHTML = '<input type="checkbox" id="adCheckAll" aria-label="全选当前页学生">';
    headRow.insertBefore(th, headRow.firstElementChild);
    table.querySelectorAll('tbody tr:not(.group-row)').forEach((tr) => {
      const td = document.createElement('td');
      td.className = 'ad-col-check';
      const id = Number((tr.querySelector('[data-id]') || {}).dataset?.id || 0);
      td.innerHTML = id ? `<input type="checkbox" class="ad-check" data-sid="${id}" aria-label="选择这一行">` : '';
      tr.insertBefore(td, tr.firstElementChild);
      const cb = td.querySelector('input');
      if (cb && sel.has(id)) cb.checked = true;
    });
    table.querySelectorAll('tbody tr.group-row td[colspan]').forEach((td) => {
      td.colSpan = Number(td.colSpan) + 1;
    });
    const all = $('#adCheckAll');
    if (all) {
      all.checked = false;
      all.addEventListener('change', () => {
        table.querySelectorAll('tbody .ad-check').forEach((cb) => {
          cb.checked = all.checked;
          const id = Number(cb.dataset.sid);
          const row = cb.closest('tr');
          if (row) row.classList.toggle('is-selected', all.checked);
          if (all.checked) sel.add(id); else sel.delete(id);
        });
        syncBatchBar();
      });
    }
    if (!table.dataset.cbBound) {
      table.dataset.cbBound = '1';
      table.addEventListener('change', (e) => {
        const cb = e.target;
        if (!cb || !cb.classList || !cb.classList.contains('ad-check')) return;
        const id = Number(cb.dataset.sid);
        if (!id) return;
        const row = cb.closest('tr');
        if (row) row.classList.toggle('is-selected', cb.checked);
        if (cb.checked) sel.add(id); else sel.delete(id);
        syncBatchBar();
      });
    }
  }

  function syncBatchBar() {
    let bar = $('#adBatch');
    if (!sel.size) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'adBatch';
      bar.className = 'ad-batch';
      bar.innerHTML = '<b><i id="adBatchN">0</i> 人已选</b>'
        + '<button type="button" class="btn btn-sm" data-b="reset">批量重置密码</button>'
        + '<button type="button" class="btn btn-sm btn-ghost" data-b="clear">取消选择</button>';
      document.body.appendChild(bar);
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-b]');
        if (!b) return;
        if (b.dataset.b === 'clear') { sel.clear(); $$('.ad-check').forEach((c) => { c.checked = false; const r = c.closest('tr'); if (r) r.classList.remove('is-selected'); }); syncBatchBar(); }
        if (b.dataset.b === 'reset') batchReset();
      });
    }
    bar.hidden = false;
    $('#adBatchN').textContent = String(sel.size);
  }

  async function batchReset() {
    const ids = Array.from(sel);
    if (!ids.length) return;
    if (!confirm(`给选中的 ${ids.length} 位学生重置密码？\n\n重置后他们的登录会话会失效，需要把新密码念给他们。`)) return;
    const btn = $('#adBatch [data-b="reset"]');
    if (btn) { btn.disabled = true; btn.textContent = '正在重置…'; }
    const lines = [];
    for (const id of ids) {
      const s = students().find((x) => Number(x.id) === Number(id));
      try {
        const r = await api(`/api/admin/users/${id}/reset-password`, { method: 'POST', body: {} });
        lines.push(`${s ? s.username : id}\t${s ? s.displayName : ''}\t${(r && r.password) || '已重置'}`);
      } catch (e) {
        lines.push(`${s ? s.username : id}\t${s ? s.displayName : ''}\t失败：${(e && e.message) || '未知错误'}`);
      }
    }
    if (btn) { btn.disabled = false; btn.textContent = '批量重置密码'; }
    showText('新密码（念给学生，或复制到群里）', '学号\t昵称\t新密码\n' + lines.join('\n'));
    sel.clear();
    $$('.ad-check').forEach((c) => { c.checked = false; });
    syncBatchBar();
  }

  function showText(title, text) {
    let m = $('#adTextModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adTextModal';
      m.className = 'ad-modal';
      m.innerHTML = '<div class="ad-modal-card"><h3></h3><textarea readonly></textarea>'
        + '<div class="ad-modal-acts"><button type="button" class="btn btn-sm" data-a="copy">复制</button>'
        + '<button type="button" class="btn btn-sm btn-primary" data-a="close">关闭</button></div></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-a="close"]')) m.hidden = true;
        if (e.target.closest('[data-a="copy"]')) {
          const ta = m.querySelector('textarea');
          ta.select(); document.execCommand('copy'); toast('已复制。');
        }
      });
    }
    m.querySelector('h3').textContent = title;
    m.querySelector('textarea').value = text;
    m.hidden = false;
  }

  // ── 4. 学生详情抽屉 ────────────────────────────────────────────────────
  function openDrawer(id) {
    const s = students().find((x) => Number(x.id) === Number(id));
    if (!s) return;
    let d = $('#adDrawer');
    if (!d) {
      d = document.createElement('div');
      d.id = 'adDrawer';
      d.className = 'ad-drawer';
      d.innerHTML = '<div class="ad-drawer-mask"></div><aside class="ad-drawer-body" role="dialog" aria-modal="true" aria-label="学生详情"></aside>';
      document.body.appendChild(d);
      d.addEventListener('click', (e) => {
        if (e.target.classList.contains('ad-drawer-mask') || e.target.closest('[data-close]')) d.hidden = true;
        const act = e.target.closest('[data-dact]');
        if (act) drawerAction(act.dataset.dact, Number(act.dataset.did));
      });
    }
    const pct = Math.round((Number(s.passedCount || 0) / Math.max(1, Number(s.totalLevels || 58))) * 100);
    d.querySelector('.ad-drawer-body').innerHTML = `
      <header>
        <div>
          <h3>${esc(s.displayName || s.username)}</h3>
          <p class="muted">${esc(s.username)} · ${esc(s.cohort || '未分班')}</p>
        </div>
        <button type="button" class="btn btn-sm btn-ghost" data-close>关闭</button>
      </header>
      <div class="ad-drawer-stats">
        <div><b>${s.passedCount || 0}</b><span>已过关</span></div>
        <div><b>${s.totalLevels || 58}</b><span>总关数</span></div>
        <div><b>${esc(rel(s.lastActiveAt))}</b><span>最后活跃</span></div>
      </div>
      <div class="ad-progress"><i style="width:${pct}%"></i></div>
      <p class="muted">进度 ${pct}%　${s.atRisk ? '· 已掉队，建议单独聊一次' : ''}</p>
      <div class="ad-drawer-acts">
        <button type="button" class="btn btn-sm primary" data-dact="message" data-did="${s.id}">✉ 给 TA 留言</button>
        <button type="button" class="btn btn-sm" data-dact="report" data-did="${s.id}">完整学习报告</button>
        <button type="button" class="btn btn-sm" data-dact="reset" data-did="${s.id}">重置密码</button>
        <button type="button" class="btn btn-sm" data-dact="copy" data-did="${s.id}">复制学号</button>
      </div>
      <p class="muted ad-drawer-note">想看逐题轨迹，用「完整学习报告」；这里只做快速核对。</p>`;
    d.hidden = false;
  }

  async function drawerAction(act, id) {
    const s = students().find((x) => Number(x.id) === Number(id));
    if (!s) return;
    if (act === 'message') {
      $('#adDrawer').hidden = true;
      if (window.CQAdminClassroom && typeof window.CQAdminClassroom.openQuickMessage === 'function') {
        window.CQAdminClassroom.openQuickMessage(s);
      }
      return;
    }
    if (act === 'copy') {
      navigator.clipboard?.writeText(s.username);
      toast('学号已复制。');
      return;
    }
    if (act === 'report') {
      $('#adDrawer').hidden = true;
      const btn = document.querySelector(`#studentTableWrap [data-act="report"][data-id="${id}"]`);
      if (btn) btn.click();
      return;
    }
    if (act === 'reset') {
      try {
        const r = await api(`/api/admin/users/${id}/reset-password`, { method: 'POST', body: {} });
        showText(`${s.displayName} 的新密码`, `学号\t${s.username}\n昵称\t${s.displayName}\n新密码\t${(r && r.password) || '已重置'}`);
      } catch (e) {
        toast('重置失败：' + ((e && e.message) || '请稍后再试'));
      }
    }
  }

  // ── 7. 命令面板 ────────────────────────────────────────────────────────
  function buildPalette() {
    if ($('#adPalette')) return;
    const p = document.createElement('div');
    p.id = 'adPalette';
    p.className = 'ad-palette';
    p.hidden = true;
    p.innerHTML = '<div class="ad-palette-card"><input type="search" placeholder="搜学生、关卡、功能…（↑↓ 选择，回车打开）" aria-label="命令面板搜索">'
      + '<div class="ad-palette-list"></div></div>';
    document.body.appendChild(p);
    p.addEventListener('click', (e) => { if (e.target === p) closePalette(); });
    const input = p.querySelector('input');
    input.addEventListener('input', () => renderPalette(input.value));
    input.addEventListener('keydown', (e) => {
      const items = $$('#adPalette .ad-pal-item');
      const cur = items.findIndex((x) => x.classList.contains('is-on'));
      if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, cur + 1)]?.classList.add('is-on'); items[cur]?.classList.remove('is-on'); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[Math.max(0, cur - 1)]?.classList.add('is-on'); items[cur]?.classList.remove('is-on'); }
      if (e.key === 'Enter') { e.preventDefault(); (items.find((x) => x.classList.contains('is-on')) || items[0])?.click(); }
    });
    renderPalette('');
  }

  function openPalette() {
    const p = $('#adPalette');
    if (!p) return;
    p.hidden = false;
    const input = p.querySelector('input');
    input.value = '';
    renderPalette('');
    input.focus();
  }

  function closePalette() { const p = $('#adPalette'); if (p) p.hidden = true; }

  function renderPalette(q) {
    const list = $('#adPalette .ad-palette-list');
    if (!list) return;
    const kw = q.trim().toLowerCase();
    const acts = [
      { t: '去今天概览', k: '今天 首页 概览', run: () => switchTab('today') },
      { t: '去作业与批改', k: '作业 批改', run: () => switchTab('homework') },
      { t: '去学生留言', k: '留言 回复', run: () => switchTab('messages') },
      { t: '去学生名单', k: '学生 名单', run: () => switchTab('students') },
      { t: '刷新学生名单', k: '刷新 学生', run: () => $('#refreshStudents')?.click() },
      { t: '去关卡页', k: '关卡 通过率', run: () => switchTab('levels') },
      { t: '去提交页', k: '提交 实时', run: () => switchTab('submissions') },
      { t: '去开班页（批量建号）', k: '开班 建号 班级', run: () => switchTab('classes') },
      { t: '去需求页', k: '需求 反馈', run: () => switchTab('feedback') },
      { t: '导出当前名单 CSV', k: '导出 csv', run: exportCsv },
    ];
    const stu = students()
      .filter((s) => !kw || `${s.username} ${s.displayName} ${s.cohort || ''}`.toLowerCase().includes(kw))
      .slice(0, 6)
      .map((s) => ({ t: `${s.displayName} · ${s.username}`, k: s.cohort || '未分班', run: () => openDrawer(s.id) }));
    const lv = levels()
      .filter((l) => kw && `${l.slug} ${l.title}`.toLowerCase().includes(kw))
      .slice(0, 5)
      .map((l) => ({ t: l.title, k: '关卡 ' + l.slug, run: () => window.open('/#/level/' + l.slug, '_blank') }));
    const hits = [...stu, ...lv, ...acts.filter((a) => !kw || (a.t + a.k).toLowerCase().includes(kw))].slice(0, 10);
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<button type="button" class="ad-pal-item${i === 0 ? ' is-on' : ''}" data-i="${i}"><b>${esc(h.t)}</b><span>${esc(h.k)}</span></button>`).join('')
      : '<p class="ad-pal-empty">没找到。换个关键词试试。</p>';
    list.querySelectorAll('.ad-pal-item').forEach((el, i) => {
      el.addEventListener('click', () => { closePalette(); hits[i].run(); });
    });
  }

  // ── 8/9/10/11. 工具栏增强 ─────────────────────────────────────────────
  function buildTools() {
    const bar = $('#tab-students .toolbar');
    if (!bar || bar.dataset.tools) return;
    bar.dataset.tools = '1';

    // 视图菜单：列显隐 + 密度 + 导出本页，三件事合成一个入口，工具条不再挤成一团
    const cols = ['学号', '昵称', '班级', '注册', '已过关', '考级', '最后活跃', '状态', '操作'];
    const hidden = new Set(LS.get('hiddenCols', [3, 5]));
    const viewMenu = document.createElement('details');
    viewMenu.className = 'ad-menu';
    viewMenu.innerHTML = '<summary class="btn">视图</summary><div class="ad-menu-body">'
      + '<b class="ad-menu-h">显示列</b>'
      + cols.map((c, i) => `<label><input type="checkbox" data-col="${i}"${hidden.has(i) ? '' : ' checked'}> ${c}</label>`).join('')
      + '<hr>'
      + '<button type="button" class="btn btn-sm" data-view="dense">紧凑模式</button>'
      + '<button type="button" class="btn btn-sm" data-view="export">导出当前名单</button>'
      + '<a class="btn btn-sm" href="/api/admin/export.csv" download>导出全部（服务器）</a>'
      + '</div>';
    document.body.classList.toggle('ad-dense', Boolean(LS.get('dense', false)));
    const denseBtn = viewMenu.querySelector('[data-view="dense"]');
    const paintDense = () => {
      const on = document.body.classList.contains('ad-dense');
      denseBtn.textContent = on ? '舒适模式' : '紧凑模式';
    };
    paintDense();
    viewMenu.addEventListener('change', (e) => {
      const i = Number(e.target.dataset.col);
      if (e.target.checked) hidden.delete(i); else hidden.add(i);
      LS.set('hiddenCols', Array.from(hidden));
      applyCols();
    });
    viewMenu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]');
      if (!b) return;
      if (b.dataset.view === 'dense') {
        document.body.classList.toggle('ad-dense');
        LS.set('dense', document.body.classList.contains('ad-dense'));
        paintDense();
      }
      if (b.dataset.view === 'export') { exportCsv(); viewMenu.open = false; }
    });

    // 自动刷新
    const auto = document.createElement('button');
    auto.type = 'button';
    auto.className = 'btn btn-ghost';
    auto.innerHTML = '<i class="ad-dot"></i>自动刷新';
    auto.title = '每 30 秒刷新一次数据';
    auto.addEventListener('click', () => toggleAuto(auto));

    // 原来的「导出 CSV」按钮收进视图菜单，工具条只留一个视图入口
    const csv = bar.querySelector('a[href*="export.csv"]');
    if (csv) csv.hidden = true;
    bar.insertBefore(viewMenu, bar.lastElementChild);
    bar.insertBefore(auto, bar.lastElementChild);

    // 最后更新时间
    const stamp = document.createElement('span');
    stamp.id = 'adUpdated';
    stamp.className = 'muted';
    stamp.textContent = '更新于 —';
    bar.appendChild(stamp);
    applyCols();
  }

  function applyCols() {
    const hidden = new Set(LS.get('hiddenCols', [3, 5]));
    const table = $('#studentTableWrap table');
    if (!table) return;
    table.querySelectorAll('tr').forEach((tr) => {
      Array.from(tr.children).forEach((cell, i) => {
        // 第 0 列是后来插入的勾选框，列号整体后移一位
        const idx = i - 1;
        cell.hidden = idx >= 0 && hidden.has(idx);
      });
    });
  }

  function exportCsv() {
    const table = $('#studentTableWrap table');
    if (!table) return;
    const rows = [];
    table.querySelectorAll('tr').forEach((tr) => {
      if (tr.classList.contains('ad-hide')) return;
      const cells = Array.from(tr.children).filter((c) => !c.hidden && !c.classList.contains('ad-col-check'));
      if (!cells.length) return;
      rows.push(cells.map((c) => {
        const t = (c.textContent || '').replace(/\s+/g, ' ').trim();
        return '"' + t.replace(/"/g, '""') + '"';
      }).join(','));
    });
    const blob = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `学生名单-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function toggleAuto(btn) {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
      btn.classList.remove('is-on');
      btn.innerHTML = '<i class="ad-dot"></i>自动刷新';
      return;
    }
    autoTimer = setInterval(() => { $('#refreshStudents')?.click(); }, 30000);
    btn.classList.add('is-on');
    btn.innerHTML = '<i class="ad-dot"></i>自动刷新中';
  }

  // ── 12. 快捷键 ────────────────────────────────────────────────────────
  let keysBound = false;
  function bindKeys() {
    if (keysBound) return;
    keysBound = true;
    let g = false;
    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
      if (e.key === 'Escape') { closePalette(); const d = $('#adDrawer'); if (d) d.hidden = true; return; }
      if (typing) return;
      if (e.key === '/') { e.preventDefault(); $('#studentSearch')?.focus(); return; }
      if (e.key === 'g') { g = true; setTimeout(() => { g = false; }, 800); return; }
      if (g && e.key === 'l') { switchTab('levels'); g = false; }
    });
  }

  function switchTab(name) {
    const b = document.querySelector(`#tabs [data-tab="${name}"]`);
    if (b) b.click();
  }

  function toast(msg) {
    let t = $('#adToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'adToast';
      t.className = 'ad-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('is-on'), 2200);
  }

  // ── 生命周期 ──────────────────────────────────────────────────────────
  function enhanceTable() {
    collapseRowActions();
    enhanceSelect();
    applyFilter();
    applyCols();
    syncBatchBar();
  }

  function bindRowClick() {
    const wrap = $('#studentTableWrap');
    if (!wrap || wrap.dataset.rowclick) return;
    wrap.dataset.rowclick = '1';
    wrap.addEventListener('click', (e) => {
      if (e.target.closest('button, a, select, input, summary, .ad-more-menu')) return;
      const tr = e.target.closest('tbody tr');
      if (!tr || tr.classList.contains('group-row')) return;
      const id = Number((tr.querySelector('[data-id]') || {}).dataset?.id || 0);
      if (id) openDrawer(id);
    });
  }

  function watchTable() {
    const wrap = $('#studentTableWrap');
    if (!wrap) return;
    bindRowClick();
    new MutationObserver(() => { enhanceTable(); }).observe(wrap, { childList: true, subtree: true });
    const cards = $('#studentCards');
    if (cards) new MutationObserver(() => collapseRowActions()).observe(cards, { childList: true, subtree: true });
  }

  function watchSummary() {
    const targets = [$('#studentSummary'), $('#specialCount'), $('#fbBadge')];
    const mo = new MutationObserver(() => { refreshOverview(); lastUpdated = new Date(); paintStamp(); });
    targets.forEach((t) => t && mo.observe(t, { childList: true, characterData: true, subtree: true }));
    ['#specialPanel', '#todayPanel'].forEach((s) => {
      const el = $(s);
      if (el) new MutationObserver(() => refreshOverview()).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  function paintStamp() {
    const el = $('#adUpdated');
    if (!el) return;
    const t = lastUpdated || new Date();
    el.textContent = '更新于 ' + t.toTimeString().slice(0, 8);
  }

  let v5Interval = null;
  function boot() {
    if (!$('#app') || $('#app').hidden) { setTimeout(boot, 400); return; }
    buildOverview();
    buildChips();
    buildTools();
    buildPalette();
    bindKeys();
    watchTable();
    watchSummary();
    enhanceTable();
    bindRowClick();
    refreshOverview();
    lastUpdated = new Date();
    paintStamp();
    // 数据到位后再刷一遍（overview 是异步拉的）
    setTimeout(() => { enhanceTable(); refreshOverview(); }, 1200);
    if (v5Interval) clearInterval(v5Interval);
    v5Interval = setInterval(refreshOverview, 5000);
  }

  function dispose() {
    if (v5Interval) { clearInterval(v5Interval); v5Interval = null; }
    sel.clear();
    ['adDrawer', 'adPalette', 'adBatch', 'adTextModal', 'adToast'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  window.CQAdminV5Init = boot;
  window.CQAdminV5Dispose = dispose;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
