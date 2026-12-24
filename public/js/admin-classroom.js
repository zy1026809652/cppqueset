'use strict';
/**
 * admin-classroom.js —— 教师课堂工作台
 *
 * 功能：
 *   1. 班级作业编排（支持选定第 X 关第 1..4 题、知识库 131 点×5 选择题、知识阅读计时任务）
 *   2. 一键导出 A4 排版 PDF（学生空白卷 / 教师含答案解析卷，CSP 安全无弹窗拦截）
 *   3. 分屏批改台（查看学生阅读时长、选择题得分、以及关卡代码提交记录 + AC/WA/TLE/CE/RE 状态筛选）
 *   4. 7 天账号回收站弹窗（支持一键撤回恢复与老师账号名确认彻底清理）
 *   5. 师生留言中心与快捷群发
 */
(function () {
  if (!document.body.classList.contains('admin') && !document.body.classList.contains('admin-mode')) return;

  const $ = (s) => document.querySelector(s);
  const LETTERS = ['A', 'B', 'C', 'D'];
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function getState() {
    return window.CQAdminState || { me: null, students: [], classes: [], levels: [] };
  }

  function csrfToken() {
    const m = document.cookie.match(/(?:^|;\s*)cs_crf=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function apiCall(path, opts) {
    if (typeof window.api === 'function') return window.api(path, opts);
    const { method = 'GET', body } = opts || {};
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
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.error && data.error.message) || `请求失败（${res.status}）`);
    return data;
  }

  function showToast(msg, bad) {
    if (typeof window.toast === 'function') { window.toast(msg, bad); return; }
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
    t._timer = setTimeout(() => t.classList.remove('is-on'), 2600);
  }

  function fmtDateTime(iso) {
    if (!iso) return '不限时间';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function fmtRel(iso) {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(diff)) return '';
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    return fmtDateTime(iso).slice(0, 10);
  }

  function fmtSpent(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}分${r}秒` : `${r}秒`;
  }

  const local = {
    catalog: null,
    catalogPromise: null,
    pickerLevelId: 0,
    pickerModSlug: '',
    pickerPointSlug: '',
    selectedLevelSlugs: new Set(),
    selectedQuizIds: new Set(),
    readingTasks: [],
    assignments: [],
    composeOpen: false,
    composeDraft: { title: '', cohort: '', dueAt: '', description: '', notify: true },
    gradingAssignment: null,
    gradingRows: [],
    gradingFilter: 'all',
    gradingStudentId: 0,
    codeVerdict: 'ALL',
    codeSubLoading: false,
    codeSubmissions: [],
    codeCounts: { ALL: 0, AC: 0, WA: 0, TLE: 0, CE: 0, RE: 0 },
    trashItems: [],
    messages: [],
    msgMode: 'single',
    msgKind: 'message',
    msgFilter: 'all',
    msgSearch: '',
    pollTimer: null,
  };

  async function ensureCatalog() {
    if (local.catalog) return local.catalog;
    if (local.catalogPromise) return local.catalogPromise;
    local.catalogPromise = apiCall('/api/admin/classroom/catalog')
      .then((data) => {
        local.catalog = {
          levelGroups: (data && data.levelGroups) || [],
          knowledgeModules: ((data && data.knowledgeModules) || []).map((m) => ({
            slug: m.slug || m.moduleSlug || '',
            title: m.title || m.moduleTitle || '',
            orderIndex: m.orderIndex || 999,
            points: (m.points || []).map((p) => ({
              slug: p.slug || p.pointSlug || '',
              title: p.title || p.pointTitle || '',
              orderIndex: p.orderIndex || 999,
              estimatedMinutes: p.estimatedMinutes || 5,
              quizzes: p.quizzes || [],
            })),
          })),
        };
        if (!local.pickerLevelId && local.catalog.levelGroups.length) {
          local.pickerLevelId = Number(local.catalog.levelGroups[0].id);
        }
        if (!local.pickerModSlug && local.catalog.knowledgeModules.length) {
          const m = local.catalog.knowledgeModules[0];
          local.pickerModSlug = m.slug;
          if (m.points && m.points.length) local.pickerPointSlug = m.points[0].slug;
        }
        return local.catalog;
      })
      .catch(() => ({ levelGroups: [], knowledgeModules: [] }))
      .finally(() => { local.catalogPromise = null; });
    return local.catalogPromise;
  }

  // ============================================================
  // 徽标 & 回收站计数同步
  // ============================================================
  async function syncBadges() {
    if (!$('#app') || $('#app').hidden) return;
    try {
      const [hwData, msgData, trashData] = await Promise.all([
        apiCall('/api/admin/assignments'),
        apiCall('/api/admin/messages?limit=80'),
        apiCall('/api/admin/users/trash').catch(() => null),
      ]);
      local.assignments = (hwData && hwData.assignments) || [];
      local.messages = (msgData && msgData.messages) || [];
      if (trashData && Array.isArray(trashData.items)) local.trashItems = trashData.items;

      const hwBadge = $('#hwBadge');
      const pending = Number((hwData && hwData.totalPendingGrade) || 0);
      if (hwBadge) {
        hwBadge.hidden = pending <= 0;
        hwBadge.textContent = String(pending);
      }
      const msgBadge = $('#msgBadge');
      const replied = Number((msgData && msgData.repliedCount) || 0);
      if (msgBadge) {
        msgBadge.hidden = replied <= 0;
        msgBadge.textContent = String(replied);
      }
      syncTrashButton();
      syncOnboardingGuide();
    } catch { /* 静默 */ }
  }

  function syncTrashButton() {
    const toolbar = document.querySelector('#tab-students .toolbar');
    if (!toolbar) return;
    const bulkBtn = toolbar.querySelector('#openBulkCreateBtn');
    if (!$('#adClassReportBtn')) {
      const rptBtn = document.createElement('button');
      rptBtn.type = 'button';
      rptBtn.id = 'adClassReportBtn';
      rptBtn.className = 'btn sm';
      rptBtn.textContent = '📊 班级周报';
      rptBtn.addEventListener('click', openClassReportModal);
      if (bulkBtn) toolbar.insertBefore(rptBtn, bulkBtn);
      else toolbar.appendChild(rptBtn);
    }
    let btn = $('#adTrashBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'adTrashBtn';
      btn.className = 'btn sm danger';
      btn.innerHTML = '🗑 回收站 <span class="tag" id="adTrashBadge" hidden>0</span>';
      btn.addEventListener('click', openTrashModal);
      if (bulkBtn) toolbar.insertBefore(btn, bulkBtn);
      else toolbar.appendChild(btn);
    }
    const badge = $('#adTrashBadge');
    const n = local.trashItems.length;
    if (badge) {
      badge.hidden = n <= 0;
      badge.textContent = String(n);
    }
  }

  function syncOnboardingGuide() {
    const tabToday = $('#tab-today');
    if (!tabToday) return;
    const s = getState();
    const emptyTeacher = (!s.classes || s.classes.length === 0) && (!s.students || s.students.length === 0);
    let box = $('#adOnboardCard');
    if (!emptyTeacher) {
      if (box) box.remove();
      return;
    }
    if (box) return;
    box = document.createElement('section');
    box.id = 'adOnboardCard';
    box.className = 'ad-onboard-card';
    box.innerHTML = `
      <div>
        <h2 style="margin:0;font-size:17px">👋 欢迎开启独立教师后台（3 步快速开班）</h2>
        <p class="muted" style="margin:4px 0 0;font-size:13px">当前后台与其它老师完全隔离。按下面三步，1 分钟即可开始上课：</p>
      </div>
      <div class="ad-onboard-steps">
        <div class="ad-onboard-step">
          <b>1. 创建您的第一个班级</b>
          <span class="muted" style="font-size:12.5px">学生在注册页面就能直接勾选您的班级并自动归属到您名下。</span>
          <button type="button" class="btn sm primary" data-ob-tab="classes">去创建班级 →</button>
        </div>
        <div class="ad-onboard-step">
          <b>2. 导入学生或批量发号</b>
          <span class="muted" style="font-size:12.5px">支持粘贴 Excel 名单一键生成账号与初始密码，或直接让学生自助注册。</span>
          <button type="button" class="btn sm" data-ob-tab="students">管理学生 →</button>
        </div>
        <div class="ad-onboard-step">
          <b>3. 布置关内编程 / 选择题 / 阅读作业</b>
          <span class="muted" style="font-size:12.5px">支持关内第 1~4 题防粘贴锁、知识库 5 题精选及一键导出 PDF。</span>
          <button type="button" class="btn sm" data-ob-tab="homework">布置首份作业 →</button>
        </div>
      </div>`;
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ob-tab]');
      if (!btn) return;
      const tabBtn = document.querySelector(`#tabs [data-tab="${btn.dataset.obTab}"]`);
      if (tabBtn) tabBtn.click();
    });
    tabToday.prepend(box);
  }

  function openClassReportModal() {
    const s = getState();
    const students = Array.isArray(s.students) ? s.students : [];
    const classes = Array.isArray(s.classes) ? s.classes : [];
    const filterSel = $('#classFilter');
    let selectedCohort = filterSel ? filterSel.value : '';

    let m = $('#adClassReportModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adClassReportModal';
      m.className = 'ad-modal';
      m.hidden = true;
      m.innerHTML = '<div class="ad-modal-card" style="width:min(740px,95vw)"><div id="adClassReportBody"></div></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-cr-close]')) m.hidden = true;
      });
    }

    const renderReport = () => {
      const rows = selectedCohort
        ? students.filter((x) => String(x.cohort || '').trim() === selectedCohort)
        : students;
      const total = rows.length;
      const now = Date.now();
      const weekMs = 7 * 86400000;
      const active7d = rows.filter((x) => x.lastActiveAt && (now - new Date(x.lastActiveAt).getTime() <= weekMs));
      const atRisk = rows.filter((x) => x.atRisk);
      const sumPassed = rows.reduce((acc, x) => acc + Number(x.passedCount || 0), 0);
      const avgPassed = total ? (sumPassed / total).toFixed(1) : '0.0';
      const activePct = total ? Math.round((active7d.length / total) * 100) : 0;
      const top5 = rows.slice().sort((a, b) => Number(b.passedCount || 0) - Number(a.passedCount || 0)).slice(0, 5);
      const titleScope = selectedCohort || '全部在读班级';

      const shareText = [
        `【C++ 编程班学情周报 · ${titleScope}】`,
        `在读学生：${total} 人｜近 7 天活跃：${active7d.length} 人（${activePct}%）｜人均过关：${avgPassed} 关`,
        top5.length ? `本周学习之星：${top5.map((x, i) => `${i + 1}.${x.displayName}(${x.passedCount}关)`).join('、')}` : '',
        atRisk.length ? `需重点关注（超过 7 天未练习）：${atRisk.map((x) => x.displayName).join('、')}` : '全员本周均保持练习节奏，继续加油！',
      ].filter(Boolean).join('\n');

      const body = $('#adClassReportBody');
      if (!body) return;
      body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px">
          <div>
            <h3 style="margin:0">📊 班级学情周报生成器</h3>
            <p class="muted" style="margin:2px 0 0;font-size:12px">一键汇总进度、活跃率与掉队预警，可直接复制发微信家长群。</p>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <select id="crCohortSel" style="min-width:150px">
              <option value="">全部班级</option>
              ${classes.map((c) => `<option value="${esc(c.name)}"${c.name === selectedCohort ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
            <button type="button" class="btn sm primary" id="crCopyBtn">📋 复制周报文案</button>
            <button type="button" class="btn sm" data-cr-close>关闭</button>
          </div>
        </div>
        <div class="ad-report-box">
          <div class="ad-report-grid">
            <div class="ad-report-stat"><span class="muted">统计人数</span><b>${total}</b></div>
            <div class="ad-report-stat"><span class="muted">7 天活跃率</span><b>${activePct}%</b></div>
            <div class="ad-report-stat"><span class="muted">人均过关数</span><b>${avgPassed}</b></div>
            <div class="ad-report-stat"><span class="muted">待关注人数</span><b style="color:var(--ad-warn)">${atRisk.length}</b></div>
          </div>
          <div>
            <div class="muted" style="font-size:12px;margin-bottom:4px">Top 5 进度榜</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px">
              ${top5.length ? top5.map((x, i) => `<span class="ad-hw-pill is-ok">#${i + 1} ${esc(x.displayName)} · ${x.passedCount || 0}关</span>`).join('') : '<span class="muted">暂无学生数据</span>'}
            </div>
          </div>
          <textarea id="crPreviewText" rows="5" readonly style="width:100%">${esc(shareText)}</textarea>
        </div>`;

      $('#crCohortSel')?.addEventListener('change', (ev) => {
        selectedCohort = ev.target.value || '';
        renderReport();
      });
      $('#crCopyBtn')?.addEventListener('click', () => {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(shareText).then(() => showToast('周报已复制到剪贴板，可直接发给家长群！'));
        }
      });
    };

    m.hidden = false;
    renderReport();
  }

  // ============================================================
  // 7 天账号回收站弹窗
  // ============================================================
  function ensureTrashModal() {
    let m = $('#adTrashModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'adTrashModal';
    m.className = 'ad-modal';
    m.hidden = true;
    m.innerHTML = '<div class="ad-modal-card" style="width:min(680px,95vw)"><div id="adTrashBody"></div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', async (e) => {
      if (e.target === m || e.target.closest('[data-tr-close]')) {
        m.hidden = true;
        return;
      }
      const resOne = e.target.closest('[data-tr-restore]');
      if (resOne) {
        const id = Number(resOne.dataset.trRestore);
        resOne.disabled = true;
        try {
          await apiCall('/api/admin/users/restore', { method: 'POST', body: { studentIds: [id] } });
          showToast('已恢复学生账号');
          await reloadTrashAndStudents();
        } catch (err) {
          showToast(err.message || '恢复失败', true);
          resOne.disabled = false;
        }
        return;
      }
      if (e.target.closest('#trRestoreAllBtn')) {
        const ids = local.trashItems.map((x) => x.id);
        if (!ids.length) return;
        try {
          await apiCall('/api/admin/users/restore', { method: 'POST', body: { studentIds: ids } });
          showToast(`已恢复全部 ${ids.length} 个账号`);
          await reloadTrashAndStudents();
        } catch (err) {
          showToast(err.message || '恢复失败', true);
        }
        return;
      }
      const purgeOne = e.target.closest('[data-tr-purge]');
      if (purgeOne) {
        const id = Number(purgeOne.dataset.trPurge);
        const teacherName = (getState().me && getState().me.username) || '';
        const typed = window.uiDialog ? await window.uiDialog.prompt({ title: '永久清理账号', message: `彻底清理将永久删除全部记录且无法恢复！\n请输入您的老师账号名（${teacherName}）确认：`, placeholder: teacherName, confirmText: '永久清理', danger: true }) : null;
        if (!typed) return;
        try {
          await apiCall('/api/admin/users/purge', {
            method: 'POST',
            body: { studentIds: [id], confirmTeacher: typed.trim() },
          });
          showToast('已永久清理该账号');
          await reloadTrashAndStudents();
        } catch (err) {
          showToast(err.message || '清理失败', true);
        }
      }
    });
    return m;
  }

  async function reloadTrashAndStudents() {
    const data = await apiCall('/api/admin/users/trash');
    local.trashItems = (data && data.items) || [];
    renderTrashModal();
    syncTrashButton();
    if (typeof window.CQAdminReload === 'function') await window.CQAdminReload();
  }

  function renderTrashModal() {
    const m = ensureTrashModal();
    const host = $('#adTrashBody');
    if (!host) return;
    const rows = local.trashItems;
    const now = Date.now();
    const listHtml = rows.length ? rows.map((u) => {
      const expMs = u.expiresAt ? new Date(u.expiresAt).getTime() - now : 0;
      const daysLeft = Math.max(0, Math.ceil(expMs / 86400000));
      return `
        <div class="ad-trash-row">
          <div>
            <b>${esc(u.displayName)}</b> <span class="muted">(${esc(u.username)}) · ${esc(u.cohort || '未分班')}</span>
            <div class="muted" style="font-size:12px;margin-top:2px">删除于 ${esc(fmtDateTime(u.deletedAt))} · 剩余 <b>${daysLeft}</b> 天自动清理</div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            <button type="button" class="btn sm primary" data-tr-restore="${u.id}">撤回恢复</button>
            <button type="button" class="btn sm danger" data-tr-purge="${u.id}">彻底清理</button>
          </div>
        </div>`;
    }).join('') : '<div class="empty">回收站当前为空（已删除账号会在这里保留 7 天）</div>';

    host.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px">
        <div>
          <h3 style="margin:0">🗑 7 天账号回收站</h3>
          <p class="muted" style="margin:3px 0 0;font-size:12.5px">删除后的学生账号保留 7 天，随时可一键撤回恢复所有进度与提交记录。</p>
        </div>
        <div style="display:flex;gap:6px">
          ${rows.length ? '<button type="button" class="btn sm primary" id="trRestoreAllBtn">全部恢复</button>' : ''}
          <button type="button" class="btn sm" data-tr-close>关闭</button>
        </div>
      </div>
      <div style="display:grid;gap:8px;max-height:58vh;overflow-y:auto">${listHtml}</div>`;
  }

  async function openTrashModal() {
    const m = ensureTrashModal();
    m.hidden = false;
    renderTrashModal();
    try {
      const data = await apiCall('/api/admin/users/trash');
      local.trashItems = (data && data.items) || [];
      renderTrashModal();
      syncTrashButton();
    } catch (err) {
      showToast(err.message || '加载回收站失败', true);
    }
  }

  // ============================================================
  // 一、作业导出 A4 PDF（CSP 安全隐藏打印框）
  // ============================================================
  function buildAssignmentPrintHtml(hw, withAnswers) {
    const levelItems = Array.isArray(hw.levelItems) ? hw.levelItems : [];
    const readingTasks = Array.isArray(hw.readingTasks) ? hw.readingTasks : [];
    const quizzes = Array.isArray(hw.quizzes) ? hw.quizzes : [];

    const lvSec = levelItems.length ? `
      <section class="sec">
        <h2>一、编程上机作业（关内防粘贴手写作答）</h2>
        <ol class="lv-list">
          ${levelItems.map((it) => `<li><b>第 ${it.levelNo || '?'} 关 · 第 ${it.partNo || 1} 题</b>：${esc(it.title)} <code>${esc(it.slug)}</code></li>`).join('')}
        </ol>
      </section>` : '';

    const readSec = readingTasks.length ? `
      <section class="sec">
        <h2>${levelItems.length ? '二' : '一'}、知识库阅读任务</h2>
        <ul class="lv-list">
          ${readingTasks.map((t) => `<li><b>${esc(t.moduleTitle)}${t.pointTitle ? ' · ' + esc(t.pointTitle) : ''}</b> —— 要求认真阅读不少于 <b>${Number(t.targetMinutes || 5)} 分钟</b>（系统后台自动计时记录）</li>`).join('')}
        </ul>
      </section>` : '';

    const qSecNum = 1 + (levelItems.length ? 1 : 0) + (readingTasks.length ? 1 : 0);
    const numZh = ['零', '一', '二', '三', '四'][qSecNum] || String(qSecNum);
    const quizSec = quizzes.length ? `
      <section class="sec">
        <h2>${numZh}、知识点随堂选择题（共 ${quizzes.length} 题）</h2>
        ${quizzes.map((q, idx) => `
          <div class="q-item">
            <div class="q-title"><b>${idx + 1}.</b> [${esc(q.pointTitle || q.moduleTitle)}] ${esc(q.question)}</div>
            <div class="q-opts">
              ${(q.options || []).map((opt, oi) => `<div><span>${LETTERS[oi]}.</span> ${esc(opt)}</div>`).join('')}
            </div>
            ${withAnswers && Number.isInteger(q.answer)
              ? `<div class="q-ans"><b>参考答案：${LETTERS[q.answer]}</b>${q.explanation ? ` ｜ 解析：${esc(q.explanation)}` : ''}</div>`
              : '<div class="q-blank">答：_______</div>'}
          </div>`).join('')}
      </section>` : '';

    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(hw.title)}</title>
<style>
  @page { size: A4; margin: 15mm; }
  body { font-family: "PingFang SC", "Microsoft YaHei", sans-serif; color: #111827; margin: 0; line-height: 1.6; font-size: 13px; }
  .head { border-bottom: 2px solid #1f2937; padding-bottom: 10px; margin-bottom: 14px; }
  .head h1 { margin: 0 0 6px; font-size: 20px; }
  .meta { font-size: 12px; color: #4b5563; display: flex; flex-wrap: wrap; gap: 14px; }
  .desc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; margin-bottom: 14px; white-space: pre-wrap; }
  .sec { margin-bottom: 16px; }
  .sec h2 { font-size: 15px; border-left: 4px solid #0a68ff; padding-left: 8px; margin: 0 0 8px; }
  .lv-list { margin: 4px 0 0 18px; padding: 0; }
  .lv-list li { margin-bottom: 4px; }
  code { font-family: Consolas, monospace; background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-size: 11.5px; }
  .q-item { break-inside: avoid; border-bottom: 1px dashed #cbd5e1; padding: 8px 0; }
  .q-title { font-weight: 600; margin-bottom: 4px; }
  .q-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 16px; padding-left: 14px; }
  .q-blank { margin-top: 4px; font-size: 12px; color: #475569; }
  .q-ans { margin-top: 5px; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 4px 8px; border-radius: 4px; font-size: 12px; color: #065f46; }
  .sign { margin-top: 18px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 12px; color: #475569; }
</style></head><body>
  <div class="head">
    <h1>${esc(hw.title)}${withAnswers ? '（教师答案解析卷）' : '（学生作业单）'}</h1>
    <div class="meta">
      <span>班级：${esc(hw.cohort || '全部班级')}</span>
      <span>截止时间：${esc(fmtDateTime(hw.dueAt))}</span>
      <span>姓名：______________</span>
      <span>学号：______________</span>
    </div>
  </div>
  ${hw.description ? `<div class="desc"><b>作业要求：</b>\n${esc(hw.description)}</div>` : ''}
  ${lvSec}${readSec}${quizSec}
  <div class="sign"><span>C++ 闯关教学系统导出 · 可直接打印或另存为 PDF</span><span>布置老师：${esc((getState().me && getState().me.displayName) || '老师')}</span></div>
</body></html>`;
  }

  function openPdfExportModal(assignmentId) {
    const hw = local.assignments.find((a) => Number(a.id) === Number(assignmentId));
    if (!hw) return;

    let m = $('#adPdfModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adPdfModal';
      m.className = 'ad-modal';
      m.hidden = true;
      m.innerHTML = '<div class="ad-modal-card" style="width:min(860px,96vw)"><div id="adPdfModalBody"></div></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-pdf-close]')) m.hidden = true;
      });
    }

    let withAns = false;
    const renderPreview = () => {
      const htmlDoc = buildAssignmentPrintHtml(hw, withAns);
      const bodyEl = $('#adPdfModalBody');
      if (!bodyEl) return;
      bodyEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <h3 style="margin:0">📄 作业 PDF 导出预览</h3>
            <p class="muted" style="margin:2px 0 0;font-size:12px">在下方切换学生空白卷 / 教师解析卷，点击「打印 / 保存为 PDF」即可导出文件。</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn sm ${!withAns ? 'primary' : ''}" id="pdfModeStu">学生卷（无答案）</button>
            <button type="button" class="btn sm ${withAns ? 'primary' : ''}" id="pdfModeTea">教师卷（含答案解析）</button>
            <button type="button" class="btn sm primary" id="pdfPrintBtn">🖨 打印 / 导出 PDF</button>
            <button type="button" class="btn sm" data-pdf-close>关闭</button>
          </div>
        </div>
        <iframe id="adPdfFrame" title="作业 PDF 预览" style="width:100%;height:66vh;border:1px solid var(--ad-line);border-radius:10px;background:#ffffff"></iframe>`;

      const frame = $('#adPdfFrame');
      if (frame) frame.srcdoc = htmlDoc;
      $('#pdfModeStu')?.addEventListener('click', () => { withAns = false; renderPreview(); });
      $('#pdfModeTea')?.addEventListener('click', () => { withAns = true; renderPreview(); });
      $('#pdfPrintBtn')?.addEventListener('click', () => {
        const f = $('#adPdfFrame');
        if (f && f.contentWindow) {
          f.contentWindow.focus();
          f.contentWindow.print();
        }
      });
    };

    m.hidden = false;
    renderPreview();
  }

  // ============================================================
  // 二、作业列表 & 编排发布（#tab-homework）
  // ============================================================
  const HW_TEMPLATES = {
    practice: '1. 点击下方指定关卡进入做题模式，禁止复制粘贴代码；\n2. 完成随堂选择题与知识库阅读计时任务；\n3. 遇到报错可在说明栏写下思路总结。',
    debug: '请手动复现并调试指定关内题目，记录出错原因后提交。',
    quiz: '请先阅读对应知识章节，再完成随堂选择题与关内编程题。',
  };

  function classOptionsHtml(includeAll) {
    const classes = Array.isArray(getState().classes) ? getState().classes : [];
    const first = includeAll ? '<option value="">全部班级（全员可见）</option>' : '';
    return first + classes.map((c) => (
      `<option value="${esc(c.name)}">${esc(c.name)}${c.students ? `（${c.students}人）` : ''}</option>`
    )).join('');
  }

  function findPartMeta(slug) {
    const groups = (local.catalog && local.catalog.levelGroups) || [];
    for (const g of groups) {
      const p = (g.parts || []).find((x) => x.slug === slug);
      if (p) return { levelNo: g.levelNo, partNo: p.partNo, title: p.title, slug };
    }
    return { levelNo: 0, partNo: 1, title: slug, slug };
  }

  function findQuizMeta(qid) {
    const mods = (local.catalog && local.catalog.knowledgeModules) || [];
    for (const m of mods) {
      for (const p of (m.points || [])) {
        const q = (p.quizzes || []).find((x) => x.id === qid);
        if (q) return { ...q, pointTitle: p.title, moduleTitle: m.title };
      }
    }
    return null;
  }

  function renderComposePickers() {
    const cat = local.catalog || { levelGroups: [], knowledgeModules: [] };
    const groups = cat.levelGroups || [];
    const curGroup = groups.find((g) => Number(g.id) === Number(local.pickerLevelId)) || groups[0] || null;
    const mods = cat.knowledgeModules || [];
    const curMod = mods.find((m) => m.slug === local.pickerModSlug) || mods[0] || null;
    const points = (curMod && curMod.points) || [];
    const curPoint = points.find((p) => p.slug === local.pickerPointSlug) || points[0] || null;
    const pointQuizzes = (curPoint && curPoint.quizzes) || [];

    const selectedLvHtml = Array.from(local.selectedLevelSlugs).map((slug) => {
      const meta = findPartMeta(slug);
      return `<button type="button" class="ad-part-chip is-on" data-hw-lv-rm="${esc(slug)}" title="点击移除">第${meta.levelNo || '?'}关·第${meta.partNo}题 ${esc(meta.title)} ×</button>`;
    }).join('');

    const selectedQuizHtml = Array.from(local.selectedQuizIds).map((qid, i) => {
      const q = findQuizMeta(qid);
      return `<button type="button" class="ad-part-chip is-on" data-hw-q-rm="${esc(qid)}" title="${q ? esc(q.question) : ''}">#${i + 1} ${esc(q ? q.pointTitle : qid)} ×</button>`;
    }).join('');

    const readingChipsHtml = local.readingTasks.map((t, idx) => (
      `<button type="button" class="ad-part-chip is-on" data-hw-rt-rm="${idx}">📖 ${esc(t.moduleTitle)}${t.pointTitle ? '·' + esc(t.pointTitle) : ''} (${t.targetMinutes}分钟) ×</button>`
    )).join('');

    return `
      <!-- 1. 关卡地图与子题选择器 -->
      <div class="ad-picker-box full">
        <div class="ad-picker-title">
          <span>🎯 选择关内编程题目（可选第 1~4 题，学生端一键跳转并锁定防粘贴）</span>
          <span class="muted" style="font-size:12px">已选 ${local.selectedLevelSlugs.size} / 30 题</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="hwLvGroupSel" style="min-width:240px">
            ${groups.map((g) => `<option value="${g.id}"${curGroup && Number(curGroup.id) === Number(g.id) ? ' selected' : ''}>第 ${g.levelNo} 关 · ${esc(g.title)}（共${(g.parts || []).length}题）</option>`).join('')}
          </select>
          <div class="ad-lv-parts">
            ${(curGroup ? curGroup.parts : []).map((p) => {
              const on = local.selectedLevelSlugs.has(p.slug);
              return `<button type="button" class="ad-part-chip${on ? ' is-on' : ''}" data-hw-lv="${esc(p.slug)}">第 ${p.partNo} 题：${esc(p.title)}</button>`;
            }).join('')}
            ${curGroup && curGroup.parts.length > 1 ? `<button type="button" class="btn sm" data-hw-lv-all="${curGroup.id}">全选本关 ${curGroup.parts.length} 题</button>` : ''}
          </div>
        </div>
        ${selectedLvHtml ? `<div class="ad-lv-parts">${selectedLvHtml}</div>` : '<div class="muted" style="font-size:12px">尚未选择关卡题；点击上方「第 1~4 题」芯片即可加入。</div>'}
      </div>

      <!-- 2. 知识库每点 5 道选择题挑选器 -->
      <div class="ad-picker-box full">
        <div class="ad-picker-title">
          <span>✅ 挑选知识库随堂选择题（每个知识点配备 5 道精选题目）</span>
          <span class="muted" style="font-size:12px">已选 ${local.selectedQuizIds.size} / 40 题</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="hwKbModSel">
            ${mods.map((m) => `<option value="${esc(m.slug)}"${curMod && curMod.slug === m.slug ? ' selected' : ''}>${esc(m.title)}（${(m.points || []).length}点）</option>`).join('')}
          </select>
          <select id="hwKbPtSel">
            ${points.map((p) => `<option value="${esc(p.slug)}"${curPoint && curPoint.slug === p.slug ? ' selected' : ''}>${esc(p.title)}（${(p.quizzes || []).length}题）</option>`).join('')}
          </select>
          ${pointQuizzes.length ? `<button type="button" class="btn sm" id="hwPickPointAllBtn">全选本知识点 ${pointQuizzes.length} 题</button>` : ''}
        </div>
        <div class="ad-quiz-pick-list">
          ${pointQuizzes.map((q, qi) => {
            const on = local.selectedQuizIds.has(q.id);
            return `
              <label class="ad-quiz-pick-row">
                <input type="checkbox" data-hw-quiz="${esc(q.id)}" ${on ? 'checked' : ''} style="width:auto;margin-top:3px">
                <div>
                  <div><b>${qi + 1}.</b> ${esc(q.question)}</div>
                  <div class="muted" style="font-size:11.5px;margin-top:2px">答案：${LETTERS[q.answer] || ''} · ${(q.options || []).map((o, oi) => `${LETTERS[oi]}.${esc(o)}`).join(' / ')}</div>
                </div>
              </label>`;
          }).join('')}
        </div>
        ${selectedQuizHtml ? `<div class="ad-lv-parts">${selectedQuizHtml}</div>` : ''}
      </div>

      <!-- 3. 知识库阅读任务 -->
      <div class="ad-picker-box full">
        <div class="ad-picker-title">
          <span>📖 布置知识库章节阅读任务（学生端进入后自动计时记录后台）</span>
          <span class="muted" style="font-size:12px">已添加 ${local.readingTasks.length} / 10 项</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="hwReadModSel">
            ${mods.map((m) => `<option value="${esc(m.slug)}"${curMod && curMod.slug === m.slug ? ' selected' : ''}>${esc(m.title)}</option>`).join('')}
          </select>
          <select id="hwReadPtSel">
            <option value="">整章通读</option>
            ${points.map((p) => `<option value="${esc(p.slug)}">${esc(p.title)}</option>`).join('')}
          </select>
          <select id="hwReadMinSel" style="width:120px">
            <option value="5">5 分钟</option>
            <option value="10">10 分钟</option>
            <option value="15">15 分钟</option>
            <option value="20">20 分钟</option>
            <option value="30">30 分钟</option>
          </select>
          <button type="button" class="btn sm primary" id="hwAddReadBtn">＋ 添加阅读任务</button>
        </div>
        ${readingChipsHtml ? `<div class="ad-lv-parts">${readingChipsHtml}</div>` : ''}
      </div>`;
  }

  function renderHomeworkTab() {
    const host = $('#tab-homework');
    if (!host) return;

    if (local.gradingAssignment) {
      renderGradingView(host);
      return;
    }

    const prevForm = $('#hwComposeForm');
    if (prevForm && !prevForm.hidden) {
      local.composeDraft = {
        title: $('#hwTitle')?.value || '',
        cohort: $('#hwCohort')?.value || '',
        dueAt: $('#hwDueAt')?.value || '',
        description: $('#hwDesc')?.value || '',
        notify: $('#hwNotify') ? Boolean($('#hwNotify').checked) : true,
      };
    }

    const cardsHtml = local.assignments.length ? local.assignments.map((a) => {
      const target = Math.max(0, Number(a.targetCount) || 0);
      const sub = Math.max(0, Number(a.submittedCount) || 0);
      const pending = Math.max(0, Number(a.pendingGradeCount) || 0);
      const graded = Math.max(0, Number(a.gradedCount) || 0);
      const rev = Math.max(0, Number(a.revisionCount) || 0);
      const pct = target > 0 ? Math.min(100, Math.round((sub / target) * 100)) : 0;

      const lvCount = (a.levelItems || []).length;
      const qCount = (a.quizzes || []).length;
      const rCount = (a.readingTasks || []).length;

      return `
        <article class="ad-hw-card" data-hw-id="${a.id}">
          <div class="ad-hw-card-top">
            <div>
              <h3 class="ad-hw-card-title">${esc(a.title)}</h3>
              <div class="ad-hw-badges">
                <span class="ad-hw-pill is-accent">${esc(a.cohort || '全部班级')}</span>
                ${(() => { const overdue = a.status === 'open' && a.dueAt && new Date(a.dueAt).getTime() < Date.now(); return `<span class="ad-hw-pill ${overdue ? 'is-warn' : a.status === 'open' ? 'is-ok' : ''}">${overdue ? '已逾期' : a.status === 'open' ? '进行中' : '已截止'}</span>`; })()}
                <span class="ad-hw-pill">截止：${esc(fmtDateTime(a.dueAt))}</span>
                <span class="ad-hw-pill ${pending > 0 ? 'is-warn' : ''}">待批改 ${pending}</span>
                <span class="ad-hw-pill">已批改 ${graded}${rev ? ` · 需订正 ${rev}` : ''}</span>
                ${lvCount ? `<span class="ad-hw-pill">🎯 关内题 ${lvCount}</span>` : ''}
                ${qCount ? `<span class="ad-hw-pill">✅ 选择题 ${qCount}</span>` : ''}
                ${rCount ? `<span class="ad-hw-pill">📖 阅读任务 ${rCount}</span>` : ''}
              </div>
            </div>
            <div class="ad-today-bar-acts">
              <button type="button" class="btn sm" data-hw-pdf="${a.id}">📄 导出 PDF</button>
              ${a.status === 'open' ? `<button type="button" class="btn sm" data-hw-remind="${a.id}">🔔 催交未交</button>` : ''}
              <button type="button" class="btn primary sm" data-hw-grade="${a.id}">批改与代码记录${pending ? ` (${pending})` : ''}</button>
              <button type="button" class="btn sm" data-hw-toggle="${a.id}" data-hw-next="${a.status === 'open' ? 'closed' : 'open'}">${a.status === 'open' ? '截止' : '重开'}</button>
              <button type="button" class="btn sm danger" data-hw-del="${a.id}">删除</button>
            </div>
          </div>
          ${a.description ? `<p class="muted" style="margin:0;white-space:pre-wrap">${esc(a.description)}</p>` : ''}
          <div>
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px" class="muted">
              <span>已提交 ${sub} / ${target} 人</span>
              <span>${pct}%</span>
            </div>
            <div class="ad-hw-progress"><i style="width:${pct}%"></i></div>
          </div>
        </article>`;
    }).join('') : '<div class="card"><div class="empty">还没有发布过班级作业。点击右上方「发布新作业」即可布置。</div></div>';

    host.innerHTML = `
      <div class="card">
        <div class="ad-hw-compose-head">
          <div>
            <h2 style="margin:0">班级作业、随堂选择题与批改</h2>
            <p class="muted" style="margin:4px 0 0">支持精确布置关卡地图第 1~4 题、知识库 5 题精选、阅读时长任务，并一键导出 A4 排版 PDF。</p>
          </div>
          <div class="ad-today-bar-acts">
            <button type="button" class="btn primary" id="hwToggleComposeBtn">${local.composeOpen ? '收起发布栏' : '＋ 发布新作业'}</button>
            <button type="button" class="btn" id="hwRefreshBtn">刷新</button>
          </div>
        </div>

        <form id="hwComposeForm" class="ad-hw-form-grid" ${local.composeOpen ? '' : 'hidden'}>
          <label>发布给哪个班级
            <select id="hwCohort">${classOptionsHtml(true)}</select>
          </label>
          <label>作业标题
            <input id="hwTitle" maxlength="160" placeholder="例如：第 5 周除法取余与随堂检测" required>
          </label>
          <label>截止时间（可选）
            <input id="hwDueAt" type="datetime-local">
          </label>
          <label class="full">作业要求与说明
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:2px">
              <button type="button" class="ad-v7-chip" data-hw-tpl="practice">+ 关内防粘贴模板</button>
              <button type="button" class="ad-v7-chip" data-hw-tpl="debug">+ 错题复盘模板</button>
              <button type="button" class="ad-v7-chip" data-hw-tpl="quiz">+ 阅读+选择模板</button>
            </div>
            <textarea id="hwDesc" rows="2" placeholder="写清楚要完成哪些题目或阅读任务…"></textarea>
          </label>
          ${local.composeOpen ? renderComposePickers() : ''}
          <div class="full" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
            <label style="display:inline-flex;align-items:center;gap:6px;font-weight:500;cursor:pointer">
              <input type="checkbox" id="hwNotify" checked style="width:auto">
              发布后同步推送提醒到学生留言箱
            </label>
            <button type="submit" class="btn primary" id="hwPublishBtn">确认发布作业</button>
          </div>
        </form>
      </div>
      <div class="ad-hw-list" id="hwList">${cardsHtml}</div>`;

    if (local.composeOpen) {
      const d = local.composeDraft;
      if ($('#hwCohort') && d.cohort) $('#hwCohort').value = d.cohort;
      if ($('#hwTitle') && d.title) $('#hwTitle').value = d.title;
      if ($('#hwDueAt') && d.dueAt) $('#hwDueAt').value = d.dueAt;
      if ($('#hwDesc') && d.description) $('#hwDesc').value = d.description;
      if ($('#hwNotify')) $('#hwNotify').checked = d.notify !== false;
    }
  }

  function bindHomeworkEvents() {
    const host = $('#tab-homework');
    if (!host || host.dataset.hwBound) return;
    host.dataset.hwBound = '1';

    host.addEventListener('change', (e) => {
      if (e.target.id === 'hwLvGroupSel') {
        local.pickerLevelId = Number(e.target.value || 0);
        renderHomeworkTab();
        return;
      }
      if (e.target.id === 'hwKbModSel') {
        local.pickerModSlug = e.target.value || '';
        const mods = (local.catalog && local.catalog.knowledgeModules) || [];
        const m = mods.find((x) => x.slug === local.pickerModSlug);
        local.pickerPointSlug = (m && m.points && m.points[0]) ? m.points[0].slug : '';
        renderHomeworkTab();
        return;
      }
      if (e.target.id === 'hwKbPtSel') {
        local.pickerPointSlug = e.target.value || '';
        renderHomeworkTab();
        return;
      }
      if (e.target.id === 'hwReadModSel') {
        local.pickerModSlug = e.target.value || '';
        const mods = (local.catalog && local.catalog.knowledgeModules) || [];
        const m = mods.find((x) => x.slug === local.pickerModSlug);
        local.pickerPointSlug = (m && m.points && m.points[0]) ? m.points[0].slug : '';
        renderHomeworkTab();
        return;
      }
      const qCb = e.target.closest('input[data-hw-quiz]');
      if (qCb) {
        const qid = qCb.dataset.hwQuiz;
        if (qCb.checked) {
          if (local.selectedQuizIds.size >= 40) {
            qCb.checked = false;
            showToast('最多勾选 40 道选择题', true);
            return;
          }
          local.selectedQuizIds.add(qid);
        } else {
          local.selectedQuizIds.delete(qid);
        }
        renderHomeworkTab();
      }
    });

    host.addEventListener('click', async (e) => {
      if (e.target.closest('#hwToggleComposeBtn')) {
        local.composeOpen = !local.composeOpen;
        if (local.composeOpen) await ensureCatalog();
        renderHomeworkTab();
        return;
      }
      if (e.target.closest('#hwRefreshBtn')) {
        await loadAssignments(true);
        return;
      }
      const tpl = e.target.closest('[data-hw-tpl]');
      if (tpl) {
        const desc = $('#hwDesc');
        if (desc) desc.value = HW_TEMPLATES[tpl.dataset.hwTpl] || '';
        return;
      }
      const lv = e.target.closest('[data-hw-lv]');
      if (lv) {
        const slug = lv.dataset.hwLv;
        if (local.selectedLevelSlugs.has(slug)) local.selectedLevelSlugs.delete(slug);
        else if (local.selectedLevelSlugs.size < 30) local.selectedLevelSlugs.add(slug);
        else { showToast('最多关联 30 道关卡题', true); return; }
        renderHomeworkTab();
        return;
      }
      const lvRm = e.target.closest('[data-hw-lv-rm]');
      if (lvRm) {
        local.selectedLevelSlugs.delete(lvRm.dataset.hwLvRm);
        renderHomeworkTab();
        return;
      }
      const lvAll = e.target.closest('[data-hw-lv-all]');
      if (lvAll) {
        const gid = Number(lvAll.dataset.hwLvAll);
        const g = (local.catalog && local.catalog.levelGroups || []).find((x) => Number(x.id) === gid);
        if (g) {
          for (const p of (g.parts || [])) {
            if (local.selectedLevelSlugs.size < 30) local.selectedLevelSlugs.add(p.slug);
          }
          renderHomeworkTab();
        }
        return;
      }
      if (e.target.closest('#hwPickPointAllBtn')) {
        const mods = (local.catalog && local.catalog.knowledgeModules) || [];
        const curMod = mods.find((m) => m.slug === local.pickerModSlug);
        const curPt = curMod && (curMod.points || []).find((p) => p.slug === local.pickerPointSlug);
        if (curPt) {
          for (const q of (curPt.quizzes || [])) {
            if (local.selectedQuizIds.size < 40) local.selectedQuizIds.add(q.id);
          }
          renderHomeworkTab();
        }
        return;
      }
      const qRm = e.target.closest('[data-hw-q-rm]');
      if (qRm) {
        local.selectedQuizIds.delete(qRm.dataset.hwQRm);
        renderHomeworkTab();
        return;
      }
      if (e.target.closest('#hwAddReadBtn')) {
        if (local.readingTasks.length >= 10) { showToast('最多添加 10 项阅读任务', true); return; }
        const modSlug = $('#hwReadModSel')?.value || '';
        const ptSlug = $('#hwReadPtSel')?.value || '';
        const mins = Math.min(180, Math.max(1, Math.round(Number($('#hwReadMinSel')?.value || 5))));
        const mods = (local.catalog && local.catalog.knowledgeModules) || [];
        const mod = mods.find((m) => m.slug === modSlug);
        if (!mod) return;
        const pt = ptSlug ? (mod.points || []).find((p) => p.slug === ptSlug) : null;
        const targetKey = pt ? `pt:${pt.slug}:${mins}m` : `mod:${mod.slug}:${mins}m`;
        if (!local.readingTasks.some((t) => t.targetKey === targetKey)) {
          local.readingTasks.push({
            targetKey,
            moduleSlug: mod.slug,
            moduleTitle: mod.title,
            pointSlug: pt ? pt.slug : null,
            pointTitle: pt ? pt.title : null,
            targetMinutes: mins,
          });
        }
        renderHomeworkTab();
        return;
      }
      const rtRm = e.target.closest('[data-hw-rt-rm]');
      if (rtRm) {
        local.readingTasks.splice(Number(rtRm.dataset.hwRtRm), 1);
        renderHomeworkTab();
        return;
      }
      const pdfBtn = e.target.closest('[data-hw-pdf]');
      if (pdfBtn) {
        openPdfExportModal(Number(pdfBtn.dataset.hwPdf));
        return;
      }
      const remBtn = e.target.closest('[data-hw-remind]');
      if (remBtn) {
        const id = Number(remBtn.dataset.hwRemind);
        remBtn.disabled = true;
        try {
          const r = await apiCall(`/api/admin/assignments/${id}/remind-missing`, { method: 'POST', body: {} });
          const n = Number((r && r.remindedCount) || 0);
          showToast(n > 0 ? `已向 ${n} 位未完成学生发送催交提醒` : '太棒了，全班学生均已提交这份作业！');
        } catch (err) {
          showToast(err.message || '催交失败', true);
        } finally {
          remBtn.disabled = false;
        }
        return;
      }
      const gradeBtn = e.target.closest('[data-hw-grade]');
      if (gradeBtn) {
        await openGradingWorkbench(Number(gradeBtn.dataset.hwGrade));
        return;
      }
      const toggleBtn = e.target.closest('[data-hw-toggle]');
      if (toggleBtn) {
        const id = Number(toggleBtn.dataset.hwToggle);
        const next = toggleBtn.dataset.hwNext;
        toggleBtn.disabled = true;
        try {
          await apiCall(`/api/admin/assignments/${id}`, { method: 'PATCH', body: { status: next } });
          showToast(next === 'closed' ? '作业已截止' : '作业已重新开放');
          await loadAssignments(true);
        } catch (err) {
          showToast(err.message || '操作失败', true);
          toggleBtn.disabled = false;
        }
        return;
      }
      const delBtn = e.target.closest('[data-hw-del]');
      if (delBtn) {
        const id = Number(delBtn.dataset.hwDel);
        if (window.uiDialog ? !(await window.uiDialog.confirm({ title: '删除作业', message: '确定删除这份作业及全部提交记录？删除后不可恢复。', confirmText: '确定删除', danger: true })) : false) return;
        delBtn.disabled = true;
        try {
          await apiCall(`/api/admin/assignments/${id}`, { method: 'DELETE' });
          showToast('已删除作业');
          await loadAssignments(true);
        } catch (err) {
          showToast(err.message || '删除失败', true);
          delBtn.disabled = false;
        }
        return;
      }
      if (e.target.closest('#gradeBackBtn')) {
        local.gradingAssignment = null;
        local.gradingRows = [];
        local.codeSubmissions = [];
        renderHomeworkTab();
        loadAssignments(true);
        return;
      }
      const fBtn = e.target.closest('[data-gfilter]');
      if (fBtn) {
        local.gradingFilter = fBtn.dataset.gfilter;
        renderHomeworkTab();
        return;
      }
      const stuBtn = e.target.closest('[data-gstu]');
      if (stuBtn) {
        local.gradingStudentId = Number(stuBtn.dataset.gstu);
        renderHomeworkTab();
        loadStudentCodeSubmissions();
        return;
      }
      const cvBtn = e.target.closest('[data-cverdict]');
      if (cvBtn) {
        local.codeVerdict = cvBtn.dataset.cverdict || 'ALL';
        loadStudentCodeSubmissions();
        return;
      }
      const gChip = e.target.closest('[data-grade]');
      if (gChip) {
        const g = gChip.dataset.grade;
        const scMap = { 'A+': 100, A: 92, 'B+': 85, B: 75, '需订正': 60 };
        const inpGrade = $('#gradeVal');
        const inpScore = $('#gradeScore');
        const selStatus = $('#gradeStatus');
        if (inpGrade) inpGrade.value = g;
        if (inpScore && scMap[g] !== undefined) inpScore.value = String(scMap[g]);
        if (selStatus) selStatus.value = g === '需订正' ? 'revision' : 'graded';
        host.querySelectorAll('[data-grade]').forEach((b) => b.classList.toggle('is-on', b === gChip));
        return;
      }
      const bChip = e.target.closest('[data-bonus]');
      if (bChip) {
        const inpBonus = $('#gradeBonus');
        if (inpBonus) inpBonus.value = bChip.dataset.bonus;
        return;
      }
      const cChip = e.target.closest('[data-gcomment]');
      if (cChip) {
        const ta = $('#gradeComment');
        if (ta) {
          const line = cChip.dataset.gcomment;
          ta.value = ta.value.trim() ? (ta.value.trimEnd() + '\n' + line) : line;
          ta.focus();
        }
        return;
      }
      if (e.target.closest('#gradeQuickMsgBtn')) {
        const cur = local.gradingRows.find((r) => Number(r.studentId) === Number(local.gradingStudentId));
        if (cur) openQuickMessage({ id: cur.studentId, username: cur.username, displayName: cur.displayName, cohort: cur.cohort });
        return;
      }
      if (e.target.closest('#gradeCopyCodeBtn')) {
        const cur = local.gradingRows.find((r) => Number(r.studentId) === Number(local.gradingStudentId));
        if (cur && cur.code && navigator.clipboard) {
          navigator.clipboard.writeText(cur.code).then(() => showToast('学生代码已复制'));
        }
        return;
      }
      if (e.target.closest('#gradeSaveBtn')) {
        await submitGrade(false);
        return;
      }
      if (e.target.closest('#gradeNextBtn')) {
        await submitGrade(true);
      }
    });

    host.addEventListener('submit', async (e) => {
      if (e.target.id !== 'hwComposeForm') return;
      e.preventDefault();
      const title = ($('#hwTitle')?.value || '').trim();
      const cohort = $('#hwCohort')?.value || '';
      const dueRaw = $('#hwDueAt')?.value || '';
      const description = ($('#hwDesc')?.value || '').trim();
      const notifyStudents = Boolean($('#hwNotify')?.checked);
      if (title.length < 2) { showToast('请填写作业标题（至少 2 个字）', true); return; }

      const btn = $('#hwPublishBtn');
      if (btn) { btn.disabled = true; btn.textContent = '发布中…'; }
      try {
        const dueAt = dueRaw ? new Date(dueRaw).toISOString() : null;
        const r = await apiCall('/api/admin/assignments', {
          method: 'POST',
          body: {
            title,
            cohort,
            dueAt,
            description,
            levelSlugs: Array.from(local.selectedLevelSlugs),
            quizIds: Array.from(local.selectedQuizIds),
            readingTasks: local.readingTasks.slice(),
            notifyStudents,
          },
        });
        local.composeOpen = false;
        local.composeDraft = { title: '', cohort: '', dueAt: '', description: '', notify: true };
        local.selectedLevelSlugs.clear();
        local.selectedQuizIds.clear();
        local.readingTasks = [];
        showToast(`作业已发布${r && r.notifiedCount ? `，并通知了 ${r.notifiedCount} 名学生` : ''}`);
        await loadAssignments(true);
      } catch (err) {
        showToast(err.message || '发布失败', true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '确认发布作业'; }
      }
    });
  }

  async function loadAssignments(render = true) {
    try {
      const data = await apiCall('/api/admin/assignments');
      local.assignments = (data && data.assignments) || [];
      const hwBadge = $('#hwBadge');
      const pending = Number((data && data.totalPendingGrade) || 0);
      if (hwBadge) { hwBadge.hidden = pending <= 0; hwBadge.textContent = String(pending); }
      if (render) renderHomeworkTab();
    } catch (err) {
      if (render) showToast(err.message || '作业加载失败', true);
    }
  }

  // ============================================================
  // 三、分屏批改台 + 代码提交筛选（AC / WA / TLE / CE / RE）
  // ============================================================
  async function loadStudentCodeSubmissions() {
    const hw = local.gradingAssignment;
    const stuId = local.gradingStudentId;
    const box = $('#adCodeSubsBox');
    if (!hw || !stuId) return;
    local.codeSubLoading = true;
    if (box) box.innerHTML = renderCodeSubPanelHtml();
    try {
      const qs = new URLSearchParams({
        studentId: String(stuId),
        verdict: local.codeVerdict || 'ALL',
      });
      const data = await apiCall(`/api/admin/assignments/${hw.id}/code-submissions?${qs.toString()}`);
      local.codeSubmissions = (data && (data.items || data.rows)) || [];
      local.codeCounts = (data && data.counts) || { ALL: 0, AC: 0, WA: 0, TLE: 0, CE: 0, RE: 0 };
    } catch {
      local.codeSubmissions = [];
      local.codeCounts = { ALL: 0, AC: 0, WA: 0, TLE: 0, CE: 0, RE: 0 };
    } finally {
      local.codeSubLoading = false;
      const target = $('#adCodeSubsBox');
      if (target) target.innerHTML = renderCodeSubPanelHtml();
    }
  }

  function renderCodeSubPanelHtml() {
    const verdicts = [
      ['ALL', '全部'],
      ['AC', 'AC'],
      ['WA', 'WA'],
      ['TLE', 'TLE'],
      ['CE', 'CE'],
      ['RE', 'RE'],
    ];
    const counts = local.codeCounts || {};
    const lvItems = (local.gradingAssignment && local.gradingAssignment.levelItems) || [];
    const lvNoBySlug = new Map(lvItems.map((it) => [it.slug, it.levelNo]));
    const rows = local.codeSubmissions || [];
    const listHtml = local.codeSubLoading
      ? '<div class="muted" style="padding:8px 0">正在加载评测提交记录…</div>'
      : rows.length
        ? rows.map((r) => {
          const partNo = Number(r.partNo || 1);
          const lvNo = lvNoBySlug.get(r.levelSlug) || (partNo > 1 ? Math.max(1, Number(r.orderIndex || 1) - 1000 * (partNo - 1)) : Number(r.orderIndex || 1));
          const src = r.sourceCode || r.code || '';
          const passTxt = r.totalTests ? `通过 ${r.passedTests || 0}/${r.totalTests}` : '';
          return `
          <details class="ad-csub-row">
            <summary class="ad-csub-head" style="cursor:pointer">
              <span class="ad-v-pill v-${esc(r.verdict)}">${esc(r.verdict || r.status || 'OTHER')}</span>
              <b>第${lvNo}关·第${partNo}题 ${esc(r.levelTitle)}</b>
              <span class="muted">${esc(fmtDateTime(r.createdAt))}</span>
              ${passTxt ? `<span class="muted">${esc(passTxt)}</span>` : ''}
              <span class="muted" style="margin-left:auto">展开代码 (${src.length} 字符)</span>
            </summary>
            <pre class="ad-grade-code">${esc(src)}</pre>
          </details>`;
        }).join('')
        : '<div class="muted" style="padding:8px 0">该筛选状态下暂无代码提交记录。</div>';

    return `
      <div class="ad-csub-wrap">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
          <b style="font-size:13px">🧪 关卡代码评测提交记录</b>
          <div class="ad-verdict-chips">
            ${verdicts.map(([k, label]) => `<button type="button" class="${local.codeVerdict === k ? 'is-on' : ''}" data-cverdict="${k}">${label} ${Number(counts[k] || 0)}</button>`).join('')}
          </div>
        </div>
        <div class="ad-csub-list">${listHtml}</div>
      </div>`;
  }

  async function openGradingWorkbench(assignmentId) {
    try {
      const data = await apiCall(`/api/admin/assignments/${assignmentId}/submissions`);
      local.gradingAssignment = data.assignment;
      local.gradingRows = data.rows || [];
      local.gradingFilter = 'all';
      local.codeVerdict = 'ALL';
      const firstPending = local.gradingRows.find((r) => r.status === 'submitted') || local.gradingRows[0];
      local.gradingStudentId = firstPending ? Number(firstPending.studentId) : 0;
      renderHomeworkTab();
      loadStudentCodeSubmissions();
    } catch (err) {
      showToast(err.message || '加载提交列表失败', true);
    }
  }

  const STATUS_META = {
    submitted: { label: '待批改', cls: 'is-warn' },
    revision: { label: '需订正', cls: 'is-warn' },
    graded: { label: '已批改', cls: 'is-ok' },
    missing: { label: '未交', cls: '' },
  };

  function renderGradingView(host) {
    const hw = local.gradingAssignment;
    const rows = local.gradingRows || [];
    const counts = {
      all: rows.length,
      submitted: rows.filter((r) => r.status === 'submitted').length,
      revision: rows.filter((r) => r.status === 'revision').length,
      graded: rows.filter((r) => r.status === 'graded').length,
      missing: rows.filter((r) => r.status === 'missing').length,
    };

    const filtered = local.gradingFilter === 'all'
      ? rows
      : rows.filter((r) => r.status === local.gradingFilter);

    let cur = filtered.find((r) => Number(r.studentId) === Number(local.gradingStudentId));
    if (!cur) cur = rows.find((r) => Number(r.studentId) === Number(local.gradingStudentId)) || filtered[0] || null;
    if (cur) local.gradingStudentId = Number(cur.studentId);

    const filterChips = [
      ['all', `全部 ${counts.all}`],
      ['submitted', `待批改 ${counts.submitted}`],
      ['revision', `需订正 ${counts.revision}`],
      ['graded', `已批改 ${counts.graded}`],
      ['missing', `未交 ${counts.missing}`],
    ].map(([k, label]) => `<button type="button" class="ad-v7-chip${local.gradingFilter === k ? ' is-on' : ''}" data-gfilter="${k}">${label}</button>`).join('');

    const listHtml = filtered.length ? filtered.map((r) => {
      const sm = STATUS_META[r.status] || STATUS_META.missing;
      const active = cur && Number(cur.studentId) === Number(r.studentId);
      const badge = r.grade ? `${r.grade}${r.score !== null && r.score !== undefined ? ` · ${r.score}分` : ''}` : sm.label;
      const cs = r.codeStats || { total: 0, AC: 0 };
      return `
        <button type="button" class="ad-grade-stu${active ? ' is-active' : ''}" data-gstu="${r.studentId}">
          <span>
            <b>${esc(r.displayName || r.username)}</b>
            <small>${esc(r.username)} · 提交${cs.total}次 (AC ${cs.AC})</small>
          </span>
          <span class="ad-hw-pill ${sm.cls}">${esc(badge)}</span>
        </button>`;
    }).join('') : '<div class="empty">这个筛选下没有学生</div>';

    let editorHtml = '<div class="empty">左侧选择一位学生开始批改</div>';
    if (cur) {
      const curGrade = cur.grade || '';
      const curScore = cur.score !== null && cur.score !== undefined ? String(cur.score) : '';
      const curStatus = cur.status === 'revision' ? 'revision' : 'graded';

      const readTasks = Array.isArray(hw.readingTasks) ? hw.readingTasks : [];
      const readLogs = Array.isArray(cur.readingLogs) ? cur.readingLogs : [];
      const readSummaryHtml = readTasks.length ? `
        <div class="ad-grade-sub-box">
          <b style="font-size:13px">📖 知识库阅读打卡进度</b>
          <div style="display:grid;gap:6px;margin-top:6px">
            ${readTasks.map((t) => {
              const log = readLogs.find((l) => l.targetKey === t.targetKey);
              const spent = log ? Number(log.secondsSpent || 0) : 0;
              const target = Math.max(60, Number(t.targetMinutes || 5) * 60);
              const done = Boolean(log && log.completedAt) || spent >= target;
              return `<div style="display:flex;justify-content:space-between;font-size:12.5px">
                <span>${esc(t.moduleTitle)}${t.pointTitle ? ' · ' + esc(t.pointTitle) : ''}</span>
                <span class="ad-hw-pill ${done ? 'is-ok' : 'is-warn'}">${fmtSpent(spent)} / ${t.targetMinutes}分钟 ${done ? '✓ 达标' : '未满'}</span>
              </div>`;
            }).join('')}
          </div>
        </div>` : '';

      const quizzes = Array.isArray(hw.quizzes) ? hw.quizzes : [];
      const qAns = (cur.quizAnswers && typeof cur.quizAnswers === 'object') ? cur.quizAnswers : {};
      const quizSummaryHtml = quizzes.length ? `
        <div class="ad-grade-sub-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <b style="font-size:13px">✅ 随堂选择题作答结果</b>
            <span class="ad-hw-pill ${cur.quizTotal > 0 && cur.quizScore === cur.quizTotal ? 'is-ok' : ''}">
              ${cur.quizTotal > 0 ? `得分 ${cur.quizScore} / ${cur.quizTotal}` : '未作答'}
            </span>
          </div>
          <div style="display:grid;gap:4px;font-size:12px">
            ${quizzes.map((q, qi) => {
              const picked = q.id in qAns ? Number(qAns[q.id]) : null;
              const ok = picked === q.answer;
              return `<div><b>${qi + 1}.</b> ${esc(q.pointTitle)}：学生选 <b>${picked !== null ? LETTERS[picked] : '未选'}</b> ${picked !== null ? (ok ? '✅' : `❌(正解 ${LETTERS[q.answer]})`) : ''}</div>`;
            }).join('')}
          </div>
        </div>` : '';

      editorHtml = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
          <div>
            <h3 style="margin:0;font-size:18px">${esc(cur.displayName || cur.username)} <span class="muted" style="font-size:13px">${esc(cur.username)} · ${esc(cur.cohort || '未分班')}</span></h3>
            <div class="muted" style="font-size:12.5px;margin-top:3px">
              ${cur.submittedAt ? `提交于 ${esc(fmtDateTime(cur.submittedAt))}` : '该生尚未在线提交文字（下方仍可查看关卡代码提交记录）'}
              ${cur.gradedAt ? ` · 上次批改 ${esc(fmtDateTime(cur.gradedAt))}` : ''}
            </div>
          </div>
          <button type="button" class="btn sm" id="gradeQuickMsgBtn">✉ 单独留言</button>
        </div>

        ${readSummaryHtml}
        ${quizSummaryHtml}

        <div class="ad-grade-sub-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <b style="font-size:13px">学生文字/附加代码提交</b>
            ${cur.code ? '<button type="button" class="btn sm" id="gradeCopyCodeBtn">复制代码</button>' : ''}
          </div>
          <div style="white-space:pre-wrap;font-size:14px">${cur.content ? esc(cur.content) : '<span class="muted">（未填写文字说明）</span>'}</div>
          ${cur.code ? `<pre class="ad-grade-code">${esc(cur.code)}</pre>` : ''}
        </div>

        <div id="adCodeSubsBox">${renderCodeSubPanelHtml()}</div>

        <div>
          <div class="muted" style="font-size:12.5px;margin-bottom:6px">1. 快速定档</div>
          <div class="ad-grade-chips">
            ${['A+', 'A', 'B+', 'B', '需订正'].map((g) => (
              `<button type="button" class="ad-grade-chip${curGrade === g ? ' is-on' : ''}" data-grade="${esc(g)}">${esc(g)}</button>`
            )).join('')}
          </div>
        </div>

        <div class="ad-hw-form-grid">
          <label>等第标签
            <input id="gradeVal" maxlength="16" value="${esc(curGrade || 'A')}" placeholder="如 A+ / A / 优秀">
          </label>
          <label>得分（0–100，可选）
            <input id="gradeScore" type="number" min="0" max="100" value="${esc(curScore)}" placeholder="95">
          </label>
          <label>批改状态
            <select id="gradeStatus">
              <option value="graded"${curStatus === 'graded' ? ' selected' : ''}>已通过 / 已批改</option>
              <option value="revision"${curStatus === 'revision' ? ' selected' : ''}>打回，需订正重交</option>
            </select>
          </label>
        </div>

        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="muted" style="font-size:12.5px">额外奖励积分：</span>
            <input id="gradeBonus" type="number" min="0" max="500" value="${Number(cur.bonusPoints) || 0}" style="width:90px;padding:5px 8px;border-radius:8px;border:1px solid var(--ad-line-strong);background:var(--ad-panel-solid);color:var(--ad-ink)">
            ${[0, 10, 20, 50].map((bp) => `<button type="button" class="ad-v7-chip" data-bonus="${bp}">${bp === 0 ? '无加分' : '+' + bp + '分'}</button>`).join('')}
          </div>
        </div>

        <div>
          <div class="muted" style="font-size:12.5px;margin-bottom:6px">2. 老师评语</div>
          <div class="ad-v7-memo-chips" style="margin-bottom:8px">
            <button type="button" class="ad-v7-chip" data-gcomment="思路清晰，代码非常规范，继续保持！">+ 思路清晰</button>
            <button type="button" class="ad-v7-chip" data-gcomment="整体不错，注意边界条件和循环终止条件再测两组样例。">+ 注意边界</button>
            <button type="button" class="ad-v7-chip" data-gcomment="大数据范围注意用 long long，防止乘法或求和溢出。">+ 防溢出</button>
            <button type="button" class="ad-v7-chip" data-gcomment="请按课堂讲的方法修改后重新提交一次。">+ 请订正重交</button>
          </div>
          <textarea id="gradeComment" rows="3" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--ad-line-strong);background:var(--ad-panel-solid);color:var(--ad-ink)" placeholder="写几句具体肯定或修改建议…">${esc(cur.teacherComment || '')}</textarea>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
            <input type="checkbox" id="gradeNotify" checked> 批改后自动发结果到学生留言箱
          </label>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn" id="gradeSaveBtn">保存批改</button>
            <button type="button" class="btn primary" id="gradeNextBtn">保存并批下一位 →</button>
          </div>
        </div>`;
    }

    host.innerHTML = `
      <div class="card">
        <div class="ad-hw-compose-head" style="margin-bottom:10px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <button type="button" class="btn sm" id="gradeBackBtn">← 返回作业列表</button>
            <h2 style="margin:0">${esc(hw.title)}</h2>
            <span class="ad-hw-pill is-accent">${esc(hw.cohort || '全部班级')}</span>
            ${hw.status === 'open' ? `<button type="button" class="btn sm" data-hw-remind="${hw.id}">🔔 催交未交</button>` : ''}
          </div>
          <div class="ad-v7-filters" style="margin:0">${filterChips}</div>
        </div>
        <div class="ad-grade-shell">
          <div class="ad-grade-list">${listHtml}</div>
          <div class="ad-grade-editor">${editorHtml}</div>
        </div>
      </div>`;
  }

  async function submitGrade(goNext) {
    const hw = local.gradingAssignment;
    const studentId = local.gradingStudentId;
    if (!hw || !studentId) return;

    const grade = ($('#gradeVal')?.value || '').trim() || 'A';
    const scoreRaw = ($('#gradeScore')?.value || '').trim();
    const score = scoreRaw === '' ? null : Number(scoreRaw);
    const status = $('#gradeStatus')?.value || 'graded';
    const bonusPoints = Number($('#gradeBonus')?.value || 0) || 0;
    const teacherComment = ($('#gradeComment')?.value || '').trim();
    const notifyStudent = Boolean($('#gradeNotify')?.checked);

    try {
      const res = await apiCall(`/api/admin/assignments/${hw.id}/grade`, {
        method: 'POST',
        body: { studentId, status, grade, score, bonusPoints, teacherComment, notifyStudent },
      });
      const row = local.gradingRows.find((r) => Number(r.studentId) === Number(studentId));
      if (row && res && res.submission) {
        row.status = res.submission.status;
        row.grade = res.submission.grade;
        row.score = res.submission.score;
        row.teacherComment = res.submission.teacherComment;
        row.bonusPoints = res.submission.bonusPoints;
        row.gradedAt = res.submission.gradedAt;
      }
      showToast(goNext ? '已保存，已切至下一位' : '批改已保存');
      if (goNext) {
        const nextPending = local.gradingRows.find((r) => Number(r.studentId) !== Number(studentId) && r.status === 'submitted')
          || local.gradingRows.find((r) => Number(r.studentId) !== Number(studentId) && r.status === 'revision');
        if (nextPending) local.gradingStudentId = Number(nextPending.studentId);
        else showToast('当前没有更多待批改的学生啦');
      }
      renderHomeworkTab();
      loadStudentCodeSubmissions();
      syncBadges();
    } catch (err) {
      showToast(err.message || '保存批改失败', true);
    }
  }

  // ============================================================
  // 四、师生留言中心（#tab-messages） + 快捷留言弹窗
  // ============================================================
  function renderMessagesTab() {
    const host = $('#tab-messages');
    if (!host) return;
    const students = Array.isArray(getState().students) ? getState().students : [];
    const stuOpts = students.map((s) => (
      `<option value="${s.id}">${esc(s.displayName || s.username)}（${esc(s.username)} · ${esc(s.cohort || '未分班')}）</option>`
    )).join('');

    const q = local.msgSearch.trim().toLowerCase();
    const filtered = (local.messages || []).filter((m) => {
      if (local.msgFilter === 'replied' && !m.studentReply) return false;
      if (local.msgFilter === 'unread' && m.isRead) return false;
      if (!q) return true;
      return `${m.displayName} ${m.username} ${m.cohort || ''} ${m.title} ${m.content} ${m.studentReply || ''}`.toLowerCase().includes(q);
    });

    const KIND_LABELS = {
      message: '💬 老师留言',
      praise: '🌟 表扬鼓励',
      homework: '📝 作业提醒',
      grade: '✅ 批改通知',
    };

    const listHtml = filtered.length ? filtered.map((m) => `
      <article class="ad-msg-card">
        <div class="ad-msg-head">
          <b>${esc(m.displayName || m.username)}</b>
          <span class="muted" style="font-size:12px">${esc(m.username)} · ${esc(m.cohort || '未分班')}</span>
          <span class="ad-hw-pill">${KIND_LABELS[m.kind] || '💬 留言'}</span>
          <span class="ad-hw-pill ${m.isRead ? 'is-ok' : 'is-warn'}">${m.isRead ? '学生已读' : '未读'}</span>
          <span class="muted" style="font-size:12px;margin-left:auto">${esc(fmtRel(m.createdAt))}</span>
          <button type="button" class="btn sm" data-msg-replyto="${m.studentId}">再发一条</button>
          <button type="button" class="btn sm danger" data-msg-del="${m.id}">删除</button>
        </div>
        <div style="font-weight:650;margin-bottom:4px">${esc(m.title)}</div>
        <div class="ad-msg-body">${esc(m.content)}</div>
        ${m.studentReply ? `<div class="ad-msg-reply"><b>学生回复（${esc(fmtRel(m.repliedAt))}）：</b>${esc(m.studentReply)}</div>` : ''}
      </article>`).join('') : '<div class="card"><div class="empty">暂无符合条件的留言记录</div></div>';

    host.innerHTML = `
      <div class="card">
        <div class="ad-hw-compose-head">
          <div>
            <h2 style="margin:0">给学生留言（直达学生端醒目留言箱）</h2>
            <p class="muted" style="margin:4px 0 0">支持单人私信、按班级群发或全员通知；学生打开网页就会看到小红点提醒。</p>
          </div>
        </div>

        <form id="msgComposeForm" style="display:grid;gap:12px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <div class="seg" id="msgModeSeg">
              <button type="button" data-mmode="single" class="${local.msgMode === 'single' ? 'active' : ''}">发给单个学生</button>
              <button type="button" data-mmode="cohort" class="${local.msgMode === 'cohort' ? 'active' : ''}">按班级群发</button>
              <button type="button" data-mmode="all" class="${local.msgMode === 'all' ? 'active' : ''}">发给全部学生</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${[['message', '💬 普通留言'], ['praise', '🌟 表扬鼓励'], ['homework', '📝 作业提醒']].map(([k, txt]) => (
                `<button type="button" class="ad-v7-chip${local.msgKind === k ? ' is-on' : ''}" data-mkind="${k}">${txt}</button>`
              )).join('')}
            </div>
          </div>

          <div class="ad-hw-form-grid">
            ${local.msgMode === 'single' ? `<label>选择学生
              <select id="msgTargetStudent">${stuOpts || '<option value="">暂无学生</option>'}</select>
            </label>` : ''}
            ${local.msgMode === 'cohort' ? `<label>选择班级
              <select id="msgTargetCohort">${classOptionsHtml(false) || '<option value="">暂无班级</option>'}</select>
            </label>` : ''}
            <label>留言标题
              <input id="msgTitle" maxlength="120" placeholder="例如：今天进步很大 / 周末作业提醒">
            </label>
            <div class="full">
              <div class="ad-v7-memo-chips" style="margin-bottom:6px">
                <button type="button" class="ad-v7-chip" data-mtpl="今天做题非常认真，进步很明显，继续保持！">+ 表扬进步</button>
                <button type="button" class="ad-v7-chip" data-mtpl="这道题卡住没关系，先看一眼提示或重读样例，下课老师带你过一遍。">+ 关心卡关</button>
                <button type="button" class="ad-v7-chip" data-mtpl="请记得在截止时间前完成本周班级作业哦，有问题随时回复我。">+ 作业催交</button>
              </div>
              <textarea id="msgContent" rows="3" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--ad-line-strong);background:var(--ad-panel-solid);color:var(--ad-ink)" placeholder="输入给学生的留言内容…" required></textarea>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end">
            <button type="submit" class="btn primary" id="msgSendBtn">发送留言</button>
          </div>
        </form>
      </div>

      <div class="toolbar">
        <div class="ad-v7-filters" style="margin:0">
          ${[['all', '全部记录'], ['replied', '学生已回复'], ['unread', '学生未读']].map(([k, txt]) => (
            `<button type="button" class="ad-v7-chip${local.msgFilter === k ? ' is-on' : ''}" data-mfilter="${k}">${txt}</button>`
          )).join('')}
        </div>
        <input id="msgSearchInp" type="search" value="${esc(local.msgSearch)}" placeholder="搜学生 / 内容 / 回复">
        <span class="spacer"></span>
        <button type="button" class="btn sm" id="msgRefreshBtn">刷新记录</button>
      </div>
      <div class="ad-msg-list">${listHtml}</div>`;
  }

  function bindMessagesEvents() {
    const host = $('#tab-messages');
    if (!host || host.dataset.msgBound) return;
    host.dataset.msgBound = '1';

    host.addEventListener('click', async (e) => {
      const mBtn = e.target.closest('[data-mmode]');
      if (mBtn) { local.msgMode = mBtn.dataset.mmode; renderMessagesTab(); return; }
      const kBtn = e.target.closest('[data-mkind]');
      if (kBtn) { local.msgKind = kBtn.dataset.mkind; renderMessagesTab(); return; }
      const tpl = e.target.closest('[data-mtpl]');
      if (tpl) { const ta = $('#msgContent'); if (ta) { ta.value = tpl.dataset.mtpl; ta.focus(); } return; }
      const fBtn = e.target.closest('[data-mfilter]');
      if (fBtn) { local.msgFilter = fBtn.dataset.mfilter; renderMessagesTab(); return; }
      if (e.target.closest('#msgRefreshBtn')) { await loadMessages(true); return; }
      const replyTo = e.target.closest('[data-msg-replyto]');
      if (replyTo) {
        const sid = Number(replyTo.dataset.msgReplyto);
        const stu = (getState().students || []).find((x) => Number(x.id) === sid);
        if (stu) openQuickMessage(stu);
        return;
      }
      const del = e.target.closest('[data-msg-del]');
      if (del) {
        const id = Number(del.dataset.msgDel);
        del.disabled = true;
        try {
          await apiCall(`/api/admin/messages/${id}`, { method: 'DELETE' });
          showToast('已删除留言');
          await loadMessages(true);
        } catch (err) {
          showToast(err.message || '删除失败', true);
          del.disabled = false;
        }
      }
    });

    host.addEventListener('input', (e) => {
      if (e.target.id === 'msgSearchInp') {
        local.msgSearch = e.target.value;
        renderMessagesTab();
        const inp = $('#msgSearchInp');
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }
    });

    host.addEventListener('submit', async (e) => {
      if (e.target.id !== 'msgComposeForm') return;
      e.preventDefault();
      const content = ($('#msgContent')?.value || '').trim();
      const title = ($('#msgTitle')?.value || '').trim();
      if (!content) { showToast('请填写留言内容', true); return; }

      const payload = { title, content, kind: local.msgKind };
      if (local.msgMode === 'single') payload.studentId = Number($('#msgTargetStudent')?.value || 0);
      else if (local.msgMode === 'cohort') payload.cohort = $('#msgTargetCohort')?.value || '';
      else payload.cohort = '__ALL__';

      const btn = $('#msgSendBtn');
      if (btn) { btn.disabled = true; btn.textContent = '发送中…'; }
      try {
        const r = await apiCall('/api/admin/messages', { method: 'POST', body: payload });
        showToast(`已成功发送给 ${(r && r.sentCount) || 1} 位学生`);
        if ($('#msgContent')) $('#msgContent').value = '';
        await loadMessages(true);
      } catch (err) {
        showToast(err.message || '发送失败', true);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '发送留言'; }
      }
    });
  }

  async function loadMessages(render = true) {
    try {
      const data = await apiCall('/api/admin/messages?limit=80');
      local.messages = (data && data.messages) || [];
      const msgBadge = $('#msgBadge');
      const replied = Number((data && data.repliedCount) || 0);
      if (msgBadge) { msgBadge.hidden = replied <= 0; msgBadge.textContent = String(replied); }
      if (render) renderMessagesTab();
    } catch (err) {
      if (render) showToast(err.message || '留言记录加载失败', true);
    }
  }

  let quickTarget = null;
  function ensureQuickModal() {
    let m = $('#adQuickMsgModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'adQuickMsgModal';
    m.className = 'ad-modal';
    m.hidden = true;
    m.innerHTML = `
      <div class="ad-modal-card">
        <h3 id="qmTitle">给学生留言</h3>
        <div style="display:grid;gap:10px">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="ad-v7-chip is-on" data-qkind="message">💬 留言</button>
            <button type="button" class="ad-v7-chip" data-qkind="praise">🌟 表扬</button>
            <button type="button" class="ad-v7-chip" data-qkind="homework">📝 作业提醒</button>
          </div>
          <input id="qmSubject" maxlength="120" placeholder="标题（可留空，默认：老师留言）" style="padding:8px 10px;border-radius:8px;border:1px solid var(--ad-line-strong);background:var(--ad-panel-2);color:var(--ad-ink)">
          <div class="ad-v7-memo-chips">
            <button type="button" class="ad-v7-chip" data-qtpl="这次思路很清晰，点赞！">+ 思路很清晰</button>
            <button type="button" class="ad-v7-chip" data-qtpl="有不懂的地方可以随时在留言箱回复我，我们一起看。">+ 随时找我</button>
          </div>
          <textarea id="qmBody" rows="4" placeholder="写下想对学生说的话（学生端会直接亮起留言箱提醒）…" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--ad-line-strong);background:var(--ad-panel-2);color:var(--ad-ink)"></textarea>
        </div>
        <div class="ad-modal-acts">
          <button type="button" class="btn btn-sm btn-ghost" data-qm-close>取消</button>
          <button type="button" class="btn btn-sm primary" id="qmSendBtn">立即发送</button>
        </div>
      </div>`;
    document.body.appendChild(m);

    m.dataset.qkind = 'message';
    m.addEventListener('click', async (e) => {
      if (e.target === m || e.target.closest('[data-qm-close]')) { m.hidden = true; return; }
      const kb = e.target.closest('[data-qkind]');
      if (kb) {
        m.dataset.qkind = kb.dataset.qkind;
        m.querySelectorAll('[data-qkind]').forEach((b) => b.classList.toggle('is-on', b === kb));
        return;
      }
      const tb = e.target.closest('[data-qtpl]');
      if (tb) {
        const ta = $('#qmBody');
        if (ta) { ta.value = tb.dataset.qtpl; ta.focus(); }
        return;
      }
      if (e.target.id === 'qmSendBtn' && quickTarget) {
        const content = ($('#qmBody')?.value || '').trim();
        const title = ($('#qmSubject')?.value || '').trim();
        if (!content) { showToast('请输入留言内容', true); return; }
        const btn = $('#qmSendBtn');
        btn.disabled = true;
        btn.textContent = '发送中…';
        try {
          const body = { ...quickTarget, title, content, kind: m.dataset.qkind || 'message' };
          const r = await apiCall('/api/admin/messages', { method: 'POST', body });
          m.hidden = true;
          showToast(`已发送留言给 ${(r && r.sentCount) || 1} 位学生`);
          syncBadges();
        } catch (err) {
          showToast(err.message || '发送失败', true);
        } finally {
          btn.disabled = false;
          btn.textContent = '立即发送';
        }
      }
    });
    return m;
  }

  function openQuickMessage(student) {
    if (!student) return;
    const m = ensureQuickModal();
    quickTarget = { studentId: Number(student.id) };
    $('#qmTitle').textContent = `给 ${student.displayName || student.username} 留言`;
    $('#qmSubject').value = '';
    $('#qmBody').value = '';
    m.hidden = false;
    setTimeout(() => $('#qmBody')?.focus(), 50);
  }

  function openBatchMessage(studentIds) {
    const ids = Array.isArray(studentIds) ? studentIds.map(Number).filter(Boolean) : [];
    if (!ids.length) { showToast('请先勾选至少一名学生', true); return; }
    const m = ensureQuickModal();
    quickTarget = { studentIds: ids };
    $('#qmTitle').textContent = `批量留言（已选 ${ids.length} 位学生）`;
    $('#qmSubject').value = '';
    $('#qmBody').value = '';
    m.hidden = false;
    setTimeout(() => $('#qmBody')?.focus(), 50);
  }

  function onTab(name) {
    if (name === 'homework') {
      ensureCatalog().then(() => { renderHomeworkTab(); loadAssignments(true); });
    } else if (name === 'messages') {
      renderMessagesTab();
      loadMessages(true);
    } else if (name === 'students') {
      syncTrashButton();
    } else if (name === 'today') {
      syncOnboardingGuide();
    }
  }

  let initTimer = null;
  function init() {
    if (!$('#app') || $('#app').hidden) { initTimer = setTimeout(init, 350); return; }
    initTimer = null;
    bindHomeworkEvents();
    bindMessagesEvents();
    syncTrashButton();
    syncOnboardingGuide();
    syncBadges();
    if (local.pollTimer) clearInterval(local.pollTimer);
    local.pollTimer = setInterval(syncBadges, 30000);
  }

  async function openCompose() {
    local.composeOpen = true;
    local.gradingAssignment = null;
    await ensureCatalog();
    renderHomeworkTab();
    loadAssignments(false);
    setTimeout(() => $('#hwTitle')?.focus(), 60);
  }

  function dispose() {
    if (initTimer) { clearTimeout(initTimer); initTimer = null; }
    if (local.pollTimer) { clearInterval(local.pollTimer); local.pollTimer = null; }
    ['adClassReportModal', 'adTrashModal', 'adPdfModal', 'adQuickMsgModal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  window.CQAdminClassroom = { onTab, openCompose, openQuickMessage, openBatchMessage, syncBadges, openTrashModal };
  window.CQAdminClassroomInit = init;
  window.CQAdminClassroomDispose = dispose;
  (window.__cqAdminDispose = window.__cqAdminDispose || []).push(dispose);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
