'use strict';
/**
 * student-inbox.js —— 学生端「老师留言箱 & 班级作业」交互组件
 *
 * 全皮肤入口：
 *   1. 标准顶栏 #btn-inbox
 *   2. macOS 菜单栏 #dskMbInbox & 左侧边栏 [data-act="inbox"]
 *   3. 右下角脉冲浮窗胶囊 #cqInboxFab
 *   4. 新留言顶部提醒横幅 #cqInboxAlert
 *   5. 知识库阅读计时悬浮胶囊 #cqReadingTimerPill（#/knowledge* 页面自动上报）
 *
 * 所有 DB 内容经 esc() 转义，写请求携带 X-CSRF-Token，零内联事件。
 */
(function () {
  const READING_STORE_KEY = 'cq:hw:reading:v1';
  const LETTERS = ['A', 'B', 'C', 'D'];

  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function csrfToken() {
    const m = document.cookie.match(/(?:^|;\s*)cs_crf=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function api(path, opts) {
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

  function relTime(iso) {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(diff)) return '';
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    return new Date(iso).toLocaleDateString('zh-CN');
  }

  function fmtDue(iso) {
    if (!iso) return '不限时间';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function fmtMMSS(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function fmtSpentLabel(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m} 分 ${r} 秒` : `${r} 秒`;
  }

  function toast(msg) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  const st = {
    mounted: false,
    booting: false,
    recheckNeeded: false,
    user: null,
    cohort: null,
    unreadCount: 0,
    pendingHomeworkCount: 0,
    messages: [],
    assignments: [],
    activeTab: 'messages',
    expandedHw: new Set(),
    draftQuizAnswers: {},
    pollTimer: null,
    readTimer: null,
    unsentReadSec: 0,
  };

  function totalAlertCount() {
    return (Number(st.unreadCount) || 0) + (Number(st.pendingHomeworkCount) || 0);
  }

  function ensureEntryButtons() {
    const tools = document.querySelector('#topbar .topbar-tools');
    if (tools && !document.getElementById('btn-inbox')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-inbox';
      btn.className = 'icon-btn ib-top-btn';
      btn.title = '老师留言箱与班级作业';
      btn.setAttribute('aria-label', '打开老师留言箱');
      btn.innerHTML = '<span class="ico-letter" aria-hidden="true">📬</span><span class="tool-label">留言箱</span><span class="ib-badge" id="ibTopBadge" hidden>0</span>';
      btn.addEventListener('click', () => openModal(st.unreadCount > 0 ? 'messages' : (st.pendingHomeworkCount > 0 ? 'homework' : 'messages')));
      const tbBtn = document.getElementById('btn-toolbox');
      if (tbBtn) tools.insertBefore(btn, tbBtn);
      else tools.prepend(btn);
    }

    if (!document.getElementById('cqInboxFab')) {
      const fab = document.createElement('button');
      fab.type = 'button';
      fab.id = 'cqInboxFab';
      fab.className = 'ib-fab';
      fab.setAttribute('aria-label', '打开老师留言箱');
      fab.innerHTML = '<span>📬</span><span>老师留言箱</span><span class="ib-badge" id="ibFabBadge" hidden>0</span>';
      fab.addEventListener('click', () => openModal(st.unreadCount > 0 ? 'messages' : (st.pendingHomeworkCount > 0 ? 'homework' : 'messages')));
      document.body.appendChild(fab);
    }
    syncBadges();
  }

  function syncBadges() {
    const inAdmin = document.body.classList.contains('admin-mode') || (window.location.hash || '').startsWith('#/admin');
    const total = inAdmin ? 0 : totalAlertCount();
    const label = total > 99 ? '99+' : String(total);

    const topBtn = document.getElementById('btn-inbox');
    const topBadge = document.getElementById('ibTopBadge');
    const fab = document.getElementById('cqInboxFab');
    const fabBadge = document.getElementById('ibFabBadge');
    const dskMb = document.getElementById('dskMbInbox');
    const dskTopBadge = document.getElementById('dskTopInboxBadge');
    const dskSideBadge = document.getElementById('dskSideInboxBadge');

    if (topBtn) topBtn.classList.toggle('has-unread', total > 0);
    if (topBadge) {
      topBadge.hidden = total <= 0;
      topBadge.textContent = label;
    }
    if (fab) fab.classList.toggle('has-unread', total > 0);
    if (fabBadge) {
      fabBadge.hidden = total <= 0;
      fabBadge.textContent = label;
    }
    if (dskMb) {
      dskMb.hidden = !st.mounted;
      dskMb.classList.toggle('has-unread', total > 0);
    }
    if (dskTopBadge) {
      dskTopBadge.hidden = total <= 0;
      dskTopBadge.textContent = label;
    }
    if (dskSideBadge) {
      dskSideBadge.textContent = total > 0 ? label : '';
    }
  }

  function maybeShowFirstAlert() {
    if (st.unreadCount <= 0 || !st.messages.length) return;
    if (document.body.classList.contains('admin-mode')) return;
    const newest = st.messages.find((m) => !m.isRead) || st.messages[0];
    const key = `cq:inbox:alert:${newest.id}`;
    try {
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch { /* ignore */ }

    let bar = document.getElementById('cqInboxAlert');
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.id = 'cqInboxAlert';
    bar.className = 'ib-alert-banner';
    bar.innerHTML = `
      <span>📬 老师给你发了 <b>${st.unreadCount}</b> 条新留言（${esc(newest.title)}）</span>
      <button type="button" class="ib-alert-open" data-ib-alert-open>立即查看</button>
      <button type="button" class="ib-alert-close" data-ib-alert-close aria-label="关闭提醒">×</button>`;
    document.body.appendChild(bar);
    bar.addEventListener('click', (e) => {
      if (e.target.closest('[data-ib-alert-open]')) { bar.remove(); openModal('messages'); }
      else if (e.target.closest('[data-ib-alert-close]')) { bar.remove(); }
    });
    setTimeout(() => { if (bar.parentNode) bar.remove(); }, 12000);
  }

  // ------------------------------------------------------------
  // 知识库阅读作业计时器
  // ------------------------------------------------------------

  function readStoredTask() {
    try {
      const raw = sessionStorage.getItem(READING_STORE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function writeStoredTask(task) {
    try {
      if (!task) sessionStorage.removeItem(READING_STORE_KEY);
      else sessionStorage.setItem(READING_STORE_KEY, JSON.stringify(task));
    } catch { /* ignore */ }
  }

  function findMatchingOpenReadingTask() {
    const stored = readStoredTask();
    for (const hw of st.assignments) {
      if (hw.status !== 'open' || !Array.isArray(hw.readingTasks)) continue;
      for (const t of hw.readingTasks) {
        const log = (hw.readingLogs || []).find((l) => l.targetKey === t.targetKey);
        const targetSec = Math.max(60, Number(t.targetMinutes || 5) * 60);
        const spent = log ? Number(log.secondsSpent || 0) : 0;
        const done = Boolean(log && log.completedAt) || spent >= targetSec;
        if (stored && Number(stored.assignmentId) === Number(hw.id) && stored.targetKey === t.targetKey) {
          return {
            assignmentId: hw.id,
            targetKey: t.targetKey,
            title: `${t.moduleTitle}${t.pointTitle ? ' · ' + t.pointTitle : ''}`,
            targetMinutes: t.targetMinutes,
            targetSeconds: targetSec,
            secondsSpent: Math.max(spent, Number(stored.secondsSpent || 0)),
            completed: done || Boolean(stored.completed),
          };
        }
      }
    }
    // 未指定时，自动匹配当前页面或首个未完成阅读任务
    const curHash = String(location.hash || '');
    for (const hw of st.assignments) {
      if (hw.status !== 'open' || !Array.isArray(hw.readingTasks)) continue;
      for (const t of hw.readingTasks) {
        const log = (hw.readingLogs || []).find((l) => l.targetKey === t.targetKey);
        const targetSec = Math.max(60, Number(t.targetMinutes || 5) * 60);
        const spent = log ? Number(log.secondsSpent || 0) : 0;
        const done = Boolean(log && log.completedAt) || spent >= targetSec;
        if (!done && (!t.pointSlug || curHash.includes(t.pointSlug) || curHash === '#/knowledge')) {
          return {
            assignmentId: hw.id,
            targetKey: t.targetKey,
            title: `${t.moduleTitle}${t.pointTitle ? ' · ' + t.pointTitle : ''}`,
            targetMinutes: t.targetMinutes,
            targetSeconds: targetSec,
            secondsSpent: spent,
            completed: false,
          };
        }
      }
    }
    return null;
  }

  async function flushReadingPing(deltaSec) {
    const task = readStoredTask();
    if (!task || !task.assignmentId || !task.targetKey || deltaSec < 1) return;
    try {
      const res = await api(`/api/classroom/assignments/${task.assignmentId}/reading-ping`, {
        method: 'POST',
        body: { targetKey: task.targetKey, deltaSec },
      });
      if (res && res.log) {
        task.secondsSpent = Number(res.log.secondsSpent || task.secondsSpent);
        task.targetSeconds = Number(res.log.targetSeconds || task.targetSeconds);
        const newlyDone = !task.completed && Boolean(res.log.completedAt);
        task.completed = Boolean(res.log.completedAt);
        writeStoredTask(task);
        renderReadingPill(task);
        if (newlyDone) {
          toast(`阅读任务已达标：${task.title}`);
          refreshInbox();
        }
      }
    } catch { /* 静默 */ }
  }

  function renderReadingPill(task) {
    const inKnowledge = (location.hash || '').startsWith('#/knowledge');
    let pill = document.getElementById('cqReadingTimerPill');
    if (!st.mounted || !inKnowledge || !task) {
      if (pill) pill.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'cqReadingTimerPill';
      pill.className = 'ib-read-pill';
      pill.addEventListener('click', (e) => {
        if (e.target.closest('[data-ib-pill-close]')) {
          st.readPillDismissed = true;
          writeStoredTask(null);
          pill.remove();
        }
      });
      document.body.appendChild(pill);
    }
    pill.classList.toggle('is-done', Boolean(task.completed));
    pill.innerHTML = `
      <span>${task.completed ? '✅' : '📖'}</span>
      <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">阅读作业：${esc(task.title)}</span>
      <span class="ib-read-pill-time">${fmtMMSS(task.secondsSpent)} / ${fmtMMSS(task.targetSeconds)}</span>
      <button type="button" class="ib-read-pill-close" data-ib-pill-close aria-label="收起阅读计时">×</button>`;
  }

  function startReadingLoop() {
    if (st.readTimer) clearInterval(st.readTimer);
    st.readTimer = setInterval(() => {
      if (!st.mounted) return;
      const inKnowledge = (location.hash || '').startsWith('#/knowledge');
      if (!inKnowledge) {
        if (st.unsentReadSec >= 3) {
          const flush = st.unsentReadSec;
          st.unsentReadSec = 0;
          flushReadingPing(flush);
        }
        renderReadingPill(null);
        return;
      }
      let task = readStoredTask();
      if (!task && !st.readPillDismissed) {
        task = findMatchingOpenReadingTask();
        if (task) writeStoredTask(task);
      }
      if (!task) {
        renderReadingPill(null);
        return;
      }
      if (document.visibilityState === 'visible') {
        task.secondsSpent = (Number(task.secondsSpent) || 0) + 1;
        if (task.secondsSpent >= task.targetSeconds) task.completed = true;
        writeStoredTask(task);
        st.unsentReadSec += 1;
        if (st.unsentReadSec >= 15) {
          const d = st.unsentReadSec;
          st.unsentReadSec = 0;
          flushReadingPing(d);
        }
      }
      renderReadingPill(task);
    }, 1000);
  }

  // ------------------------------------------------------------
  // 弹窗视图（留言 + 班级作业 + 关卡直跳 + 选择题 + 阅读任务）
  // ------------------------------------------------------------

  function ensureModal() {
    let m = document.getElementById('cqInboxModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'cqInboxModal';
    m.className = 'ib-modal';
    m.hidden = true;
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', '老师留言与班级作业');
    document.body.appendChild(m);

    m.addEventListener('change', (e) => {
      const radio = e.target.closest('input[type="radio"][data-ib-quiz-hw]');
      if (!radio) return;
      const hwId = Number(radio.dataset.ibQuizHw);
      const qid = radio.dataset.ibQuizId;
      const val = Number(radio.value);
      if (!st.draftQuizAnswers[hwId]) st.draftQuizAnswers[hwId] = {};
      st.draftQuizAnswers[hwId][qid] = val;
      const group = radio.closest('.ib-quiz-opts');
      if (group) {
        group.querySelectorAll('.ib-quiz-opt').forEach((lbl) => {
          lbl.classList.toggle('is-picked', lbl.contains(radio));
        });
      }
    });

    m.addEventListener('paste', (e) => {
      const ta = e.target.closest('[data-ib-hw-code]');
      if (!ta) return;
      e.preventDefault();
      toast('作业代码区已禁用粘贴，请手动编写或点击上方关卡前往手写提交');
    });

    m.addEventListener('click', async (e) => {
      if (e.target === m || e.target.closest('[data-ib-close]')) {
        m.hidden = true;
        return;
      }
      const tabBtn = e.target.closest('[data-ib-tab]');
      if (tabBtn) {
        st.activeTab = tabBtn.dataset.ibTab;
        renderModal();
        return;
      }
      if (e.target.closest('#ibReadAllBtn')) {
        try {
          await api('/api/classroom/messages/read-all', { method: 'POST', body: {} });
          st.messages.forEach((x) => { x.isRead = true; });
          st.unreadCount = 0;
          syncBadges();
          renderModal();
          toast('已全部标为已读');
        } catch (err) { toast(err.message || '操作失败'); }
        return;
      }
      const readBtn = e.target.closest('[data-ib-read]');
      if (readBtn) {
        const id = Number(readBtn.dataset.ibRead);
        readBtn.disabled = true;
        try {
          await api(`/api/classroom/messages/${id}/read`, { method: 'POST', body: {} });
          const item = st.messages.find((x) => Number(x.id) === id);
          if (item && !item.isRead) {
            item.isRead = true;
            st.unreadCount = Math.max(0, st.unreadCount - 1);
          }
          syncBadges();
          renderModal();
          toast('已标为已读');
        } catch (err) {
          readBtn.disabled = false;
          toast((err && err.message) || '标记已读失败，请稍后重试');
        }
        return;
      }
      const goHw = e.target.closest('[data-ib-gohw]');
      if (goHw) {
        const hwId = Number(goHw.dataset.ibGohw);
        if (hwId) st.expandedHw.add(hwId);
        st.activeTab = 'homework';
        renderModal();
        return;
      }
      const replyBtn = e.target.closest('[data-ib-reply-send]');
      if (replyBtn) {
        const id = Number(replyBtn.dataset.ibReplySend);
        const ta = m.querySelector(`[data-ib-reply-text="${id}"]`);
        const reply = (ta && ta.value || '').trim();
        if (!reply) { toast('请先填写回复内容'); return; }
        replyBtn.disabled = true;
        try {
          await api(`/api/classroom/messages/${id}/reply`, { method: 'POST', body: { reply } });
          const item = st.messages.find((x) => Number(x.id) === id);
          if (item) {
            if (!item.isRead) { item.isRead = true; st.unreadCount = Math.max(0, st.unreadCount - 1); }
            item.studentReply = reply;
            item.repliedAt = new Date().toISOString();
          }
          syncBadges();
          renderModal();
          toast('已回复给老师');
        } catch (err) {
          toast(err.message || '回复失败');
          replyBtn.disabled = false;
        }
        return;
      }
      const toggleHw = e.target.closest('[data-ib-hw-toggle]');
      if (toggleHw) {
        const id = Number(toggleHw.dataset.ibHwToggle);
        if (st.expandedHw.has(id)) st.expandedHw.delete(id);
        else st.expandedHw.add(id);
        renderModal();
        return;
      }
      const lvLink = e.target.closest('[data-ib-lv], [data-ib-msg-lv]');
      if (lvLink) {
        const msgId = Number(lvLink.dataset.ibMsgId || 0);
        if (msgId) {
          const item = st.messages.find((x) => Number(x.id) === msgId);
          if (item && !item.isRead) {
            item.isRead = true;
            st.unreadCount = Math.max(0, st.unreadCount - 1);
            syncBadges();
            api(`/api/classroom/messages/${msgId}/read`, { method: 'POST' }).catch(() => {});
          }
        }
        m.hidden = true;
        return;
      }
      const readGo = e.target.closest('[data-ib-read-go]');
      if (readGo) {
        const hwId = Number(readGo.dataset.ibHwId);
        const key = readGo.dataset.ibTargetKey;
        const pointSlug = readGo.dataset.ibPointSlug || '';
        const hw = st.assignments.find((a) => Number(a.id) === hwId);
        const task = hw && Array.isArray(hw.readingTasks)
          ? hw.readingTasks.find((t) => t.targetKey === key)
          : null;
        if (task) {
          const log = (hw.readingLogs || []).find((l) => l.targetKey === key);
          const targetSec = Math.max(60, Number(task.targetMinutes || 5) * 60);
          writeStoredTask({
            assignmentId: hwId,
            targetKey: key,
            title: `${task.moduleTitle}${task.pointTitle ? ' · ' + task.pointTitle : ''}`,
            targetMinutes: task.targetMinutes,
            targetSeconds: targetSec,
            secondsSpent: log ? Number(log.secondsSpent || 0) : 0,
            completed: Boolean(log && log.completedAt),
          });
        }
        m.hidden = true;
        location.hash = pointSlug ? `#/knowledge/${encodeURIComponent(pointSlug)}` : '#/knowledge';
        return;
      }
      const subBtn = e.target.closest('[data-ib-hw-submit]');
      if (subBtn) {
        const id = Number(subBtn.dataset.ibHwSubmit);
        const content = (m.querySelector(`[data-ib-hw-content="${id}"]`)?.value || '').trim();
        const code = m.querySelector(`[data-ib-hw-code="${id}"]`)?.value || '';
        const hw = st.assignments.find((x) => Number(x.id) === id);
        const baseAns = (hw && hw.quizAnswers && typeof hw.quizAnswers === 'object') ? hw.quizAnswers : {};
        const mergedAns = { ...baseAns, ...(st.draftQuizAnswers[id] || {}) };
        if (!content && !code.trim() && Object.keys(mergedAns).length === 0) {
          toast('请完成选择题、填写作业说明或输入代码');
          return;
        }
        subBtn.disabled = true;
        subBtn.textContent = '提交中…';
        try {
          const res = await api(`/api/classroom/assignments/${id}/submit`, {
            method: 'POST',
            body: { content, code, quizAnswers: mergedAns },
          });
          if (res && res.submission && res.submission.quizTotal > 0) {
            toast(`作业已提交！选择题得分 ${res.submission.quizScore} / ${res.submission.quizTotal}`);
          } else {
            toast('作业已提交给老师！');
          }
          st.expandedHw.add(id);
          await refreshInbox();
          renderModal();
        } catch (err) {
          toast(err.message || '提交失败');
          subBtn.disabled = false;
          subBtn.textContent = '提交作业';
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && m && !m.hidden) m.hidden = true;
    });
    return m;
  }

  function renderLevelsSection(hw) {
    const items = Array.isArray(hw.levelItems) ? hw.levelItems : [];
    if (!items.length) return '';
    return `
      <div class="ib-sec-box">
        <div class="ib-sec-head">
          <span>🎯 关内编程作业（点击直接跳转 · 自动锁定防粘贴与万能头模板）</span>
        </div>
        <div class="ib-lv-links">
          ${items.map((it) => {
            const noTxt = it.levelNo ? `第${it.levelNo}关` : '关卡';
            const partTxt = it.partNo ? `·第${it.partNo}题` : '';
            const href = `#/level/${encodeURIComponent(it.slug)}?hw=${encodeURIComponent(hw.id)}`;
            return `<a class="ib-lv-link${it.passed ? ' is-passed' : ''}" href="${href}" data-ib-lv="${esc(it.slug)}">${esc(noTxt + partTxt)} · ${esc(it.title)}${it.passed ? ' ✓' : ' →'}</a>`;
          }).join('')}
        </div>
      </div>`;
  }

  function renderReadingSection(hw) {
    const tasks = Array.isArray(hw.readingTasks) ? hw.readingTasks : [];
    if (!tasks.length) return '';
    const logs = Array.isArray(hw.readingLogs) ? hw.readingLogs : [];
    return `
      <div class="ib-sec-box">
        <div class="ib-sec-head"><span>📖 知识库阅读任务（进入知识库后自动开始计时并记录后台）</span></div>
        ${tasks.map((t) => {
          const log = logs.find((l) => l.targetKey === t.targetKey);
          const targetSec = Math.max(60, Number(t.targetMinutes || 5) * 60);
          const spent = log ? Number(log.secondsSpent || 0) : 0;
          const pct = Math.min(100, Math.round((spent / targetSec) * 100));
          const done = Boolean(log && log.completedAt) || spent >= targetSec;
          return `
            <div class="ib-read-row">
              <div class="ib-read-meta">
                <div class="ib-read-title">${esc(t.moduleTitle)}${t.pointTitle ? ` · ${esc(t.pointTitle)}` : ''}</div>
                <div class="ib-read-sub">要求阅读 <b>${Number(t.targetMinutes || 5)}</b> 分钟 · 已记录 <b>${fmtSpentLabel(spent)}</b> ${done ? '<span class="ib-pill is-ok">已达标</span>' : `(${pct}%)`}</div>
                <div class="ib-read-bar"><i style="width:${pct}%"></i></div>
              </div>
              <button type="button" class="ib-btn${done ? '' : ' primary'}"
                      data-ib-read-go
                      data-ib-hw-id="${hw.id}"
                      data-ib-target-key="${esc(t.targetKey)}"
                      data-ib-point-slug="${esc(t.pointSlug || '')}">${done ? '继续阅读' : '去阅读计时 →'}</button>
            </div>`;
        }).join('')}
      </div>`;
  }

  function renderQuizSection(hw, editable) {
    const quizzes = Array.isArray(hw.quizzes) ? hw.quizzes : [];
    if (!quizzes.length) return '';
    const saved = (hw.quizAnswers && typeof hw.quizAnswers === 'object') ? hw.quizAnswers : {};
    const draft = st.draftQuizAnswers[hw.id] || {};
    const hasReviewed = Boolean(hw.submissionId);
    const scoreLine = hw.quizTotal > 0 && hw.quizScore !== null && hw.quizScore !== undefined
      ? `<span class="ib-pill ${hw.quizScore === hw.quizTotal ? 'is-ok' : 'is-warn'}">客观题得分：${hw.quizScore} / ${hw.quizTotal}</span>`
      : '';

    return `
      <div class="ib-sec-box">
        <div class="ib-sec-head">
          <span>✅ 知识点随堂选择题（共 ${quizzes.length} 题，提交后自动批改解析）</span>
          ${scoreLine}
        </div>
        <div class="ib-quiz-list">
          ${quizzes.map((q, idx) => {
            const picked = (q.id in draft) ? draft[q.id] : (q.id in saved ? Number(saved[q.id]) : null);
            const showReview = hasReviewed && Number.isInteger(q.answer);
            return `
              <div class="ib-quiz-card">
                <div class="ib-quiz-q"><span class="ib-quiz-tag">${esc(q.pointTitle || q.moduleTitle)}</span>${idx + 1}. ${esc(q.question)}</div>
                <div class="ib-quiz-opts">
                  ${(q.options || []).map((opt, oi) => {
                    const isPicked = picked === oi;
                    let cls = 'ib-quiz-opt';
                    if (showReview) {
                      if (oi === q.answer) cls += ' is-right';
                      else if (isPicked) cls += ' is-wrong';
                    } else if (isPicked) {
                      cls += ' is-picked';
                    }
                    return `
                      <label class="${cls}">
                        <input type="radio"
                               name="quiz_${hw.id}_${esc(q.id)}"
                               value="${oi}"
                               data-ib-quiz-hw="${hw.id}"
                               data-ib-quiz-id="${esc(q.id)}"
                               ${isPicked ? 'checked' : ''}
                               ${editable ? '' : 'disabled'}>
                        <span><b>${LETTERS[oi] || ''}.</b> ${esc(opt)}</span>
                      </label>`;
                  }).join('')}
                </div>
                ${showReview && q.explanation
                  ? `<div class="ib-quiz-exp">${picked === q.answer ? '✅ 回答正确！' : `❌ 正确答案：<b>${LETTERS[q.answer]}</b>。`}${esc(q.explanation)}</div>`
                  : ''}
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  const draftReplies = Object.create(null);
  const draftHwContent = Object.create(null);
  const draftHwCode = Object.create(null);

  function captureDraftInputs(m) {
    if (!m) return;
    m.querySelectorAll('[data-ib-reply-text]').forEach((el) => {
      draftReplies[el.dataset.ibReplyText] = el.value;
    });
    m.querySelectorAll('[data-ib-hw-content]').forEach((el) => {
      draftHwContent[el.dataset.ibHwContent] = el.value;
    });
    m.querySelectorAll('[data-ib-hw-code]').forEach((el) => {
      draftHwCode[el.dataset.ibHwCode] = el.value;
    });
  }

  function renderModal() {
    const m = ensureModal();
    captureDraftInputs(m);
    const KIND_LABELS = {
      message: '💬 老师留言',
      homework: '📝 新作业通知',
      grade: '✅ 作业批改',
      praise: '🌟 老师表扬',
    };

    let bodyHtml = '';
    if (st.activeTab === 'messages') {
      bodyHtml = st.messages.length ? st.messages.map((msg) => `
        <article class="ib-card${msg.isRead ? '' : ' is-unread'}">
          <div class="ib-card-head">
            ${msg.isRead ? '' : '<span class="ib-pill is-new">新留言</span>'}
            <span class="ib-pill">${KIND_LABELS[msg.kind] || '💬 留言'}</span>
            <b>${esc(msg.teacherName || '老师')}</b>
            ${msg.isRead ? '<span class="ib-pill is-read" title="这条留言你已经看过">已读</span>' : ''}
            ${msg.repliedAt || msg.studentReply ? '<span class="ib-pill is-replied" title="你已经回复过老师">已回复</span>' : ''}
            <span style="margin-left:auto;font-size:12px;color:var(--ib-muted)">${esc(relTime(msg.createdAt))}</span>
            ${msg.isRead ? '' : `<button type="button" class="ib-btn" data-ib-read="${msg.id}">标为已读</button>`}
            ${(msg.kind === 'homework' || msg.kind === 'grade') && msg.refId
              ? `<button type="button" class="ib-btn primary" data-ib-gohw="${msg.refId}">查看作业 →</button>`
              : ''}
          </div>
          <div class="ib-msg-title">${esc(msg.title)}</div>
          <div class="ib-msg-text">${esc(msg.content)}</div>
          ${msg.levelSlug
            ? `<div style="margin-top:8px"><a class="ib-btn primary" href="#/level/${esc(msg.levelSlug)}" data-ib-msg-lv="${esc(msg.levelSlug)}" data-ib-msg-id="${msg.id}">🚀 去「${esc(msg.levelTitle || msg.levelSlug)}」修改 →</a></div>`
            : ''}
          ${msg.studentReply
            ? `<div class="ib-my-reply"><b>我的回复：</b>${esc(msg.studentReply)}</div>`
            : `<div class="ib-reply-box">
                <textarea rows="1" data-ib-reply-text="${msg.id}" placeholder="写一句回复给老师（如：收到，马上完成）…">${esc(draftReplies[String(msg.id)] || '')}</textarea>
                <button type="button" class="ib-btn primary" data-ib-reply-send="${msg.id}">回复老师</button>
              </div>`}
        </article>`).join('')
        : '<div class="ib-empty">留言箱暂时空空的～ 老师给你发留言或批改作业后，这里会第一时间提醒你！</div>';
    } else {
      const sortedHw = [...st.assignments].sort((a, b) => {
        const rank = (x) => {
          if (x.submissionStatus === 'revision') return 0;
          if (x.status === 'open' && !x.submissionId) return 1;
          if (x.status === 'open') return 2;
          return 3;
        };
        const d = rank(a) - rank(b);
        if (d !== 0) return d;
        const da = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
        const db = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
        return da - db;
      });
      const nowMs = Date.now();
      bodyHtml = sortedHw.length ? sortedHw.map((hw) => {
        const openForm = st.expandedHw.has(Number(hw.id)) || (!hw.submissionId && hw.status === 'open') || hw.submissionStatus === 'revision';
        let stLabel = '待提交';
        let stCls = 'is-warn';
        if (hw.submissionStatus === 'submitted') { stLabel = '已提交 · 待批改'; stCls = ''; }
        else if (hw.submissionStatus === 'graded') { stLabel = `已批改 · ${hw.grade || '已阅'}`; stCls = 'is-ok'; }
        else if (hw.submissionStatus === 'revision') { stLabel = '需订正重交'; stCls = 'is-warn'; }
        else if (hw.status !== 'open') { stLabel = '已截止'; stCls = ''; }

        const dueMs = hw.dueAt ? new Date(hw.dueAt).getTime() : NaN;
        const pending = hw.status === 'open' && !hw.submissionId;
        const isOverdue = pending && Number.isFinite(dueMs) && dueMs < nowMs;
        const isDueSoon = pending && Number.isFinite(dueMs) && dueMs >= nowMs && (dueMs - nowMs) <= 24 * 3600 * 1000;
        const dueStyle = isOverdue
          ? 'color:#ef4444;font-weight:700'
          : (isDueSoon ? 'color:#f59e0b;font-weight:700' : 'color:var(--ib-muted)');
        const duePrefix = isOverdue ? '⚠ 已逾期 · ' : (isDueSoon ? '⏰ 即将截止 · ' : '截止：');

        const gradeHtml = (hw.submissionStatus === 'graded' || hw.submissionStatus === 'revision') ? `
          <div class="ib-grade-box${hw.submissionStatus === 'revision' ? ' is-rev' : ''}">
            <b>老师批改：${esc(hw.grade || '已阅')}</b>
            ${hw.score !== null && hw.score !== undefined ? ` · <b>${hw.score} 分</b>` : ''}
            ${hw.bonusPoints > 0 ? ` · <b>+${hw.bonusPoints} 积分</b>` : ''}
            ${hw.teacherComment ? `<div style="margin-top:4px;white-space:pre-wrap">评语：${esc(hw.teacherComment)}</div>` : ''}
          </div>` : '';

        const contentVal = (String(hw.id) in draftHwContent) ? draftHwContent[String(hw.id)] : (hw.submissionContent || '');
        const codeVal = (String(hw.id) in draftHwCode) ? draftHwCode[String(hw.id)] : (hw.submissionCode || '');

        return `
          <article class="ib-hw-card">
            <div class="ib-card-head">
              <span class="ib-pill">${esc(hw.cohort || '全部班级')}</span>
              <span class="ib-pill ${stCls}">${esc(stLabel)}</span>
              <span style="margin-left:auto;font-size:12px;${dueStyle}">${duePrefix}${esc(fmtDue(hw.dueAt))}</span>
              ${hw.status === 'open' ? `<button type="button" class="ib-btn" data-ib-hw-toggle="${hw.id}">${openForm ? '收起作答区' : (hw.submissionId ? '查看/修改' : '去做作业')}</button>` : ''}
            </div>
            <div class="ib-msg-title">${esc(hw.title)}</div>
            ${hw.description ? `<div class="ib-msg-text">${esc(hw.description)}</div>` : ''}
            ${renderLevelsSection(hw)}
            ${renderReadingSection(hw)}
            ${openForm ? renderQuizSection(hw, hw.status === 'open') : ''}
            ${gradeHtml}
            ${openForm && hw.status === 'open' ? `
              <div class="ib-hw-form" style="display:grid;gap:8px;margin-top:4px">
                <textarea data-ib-hw-content="${hw.id}" placeholder="填写解题心得、遇到的问题或答案说明…">${esc(contentVal)}</textarea>
                <textarea class="is-code" data-ib-hw-code="${hw.id}" placeholder="// 可选：补充手写代码（本区域已禁用粘贴，关内编程题请直接点上方关卡跳转）">${esc(codeVal)}</textarea>
                <div style="display:flex;justify-content:flex-end">
                  <button type="button" class="ib-btn primary" data-ib-hw-submit="${hw.id}">${hw.submissionId ? '更新提交' : '提交作业'}</button>
                </div>
              </div>` : ''}
          </article>`;
      }).join('')
        : '<div class="ib-empty">当前班级还没有布置作业～</div>';
    }

    m.innerHTML = `
      <div class="ib-dialog">
        <div class="ib-head">
          <div class="ib-head-title">
            <h2>📬 老师留言箱与班级作业</h2>
            <span class="ib-cohort-chip">${esc(st.cohort ? `班级：${st.cohort}` : '暂未分班')}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            ${st.activeTab === 'messages' && st.unreadCount > 0 ? '<button type="button" class="ib-btn" id="ibReadAllBtn">全部已读</button>' : ''}
            <button type="button" class="ib-btn" data-ib-close>关闭</button>
          </div>
        </div>
        <div class="ib-tabs">
          <button type="button" class="ib-tab${st.activeTab === 'messages' ? ' is-on' : ''}" data-ib-tab="messages">
            💌 老师留言 ${st.unreadCount > 0 ? `<span class="ib-badge">${st.unreadCount}</span>` : `(${st.messages.length})`}
          </button>
          <button type="button" class="ib-tab${st.activeTab === 'homework' ? ' is-on' : ''}" data-ib-tab="homework">
            📝 班级作业 ${st.pendingHomeworkCount > 0 ? `<span class="ib-badge">${st.pendingHomeworkCount}</span>` : `(${st.assignments.length})`}
          </button>
        </div>
        <div class="ib-body">${bodyHtml}</div>
      </div>`;
  }

  async function openModal(defaultTab) {
    if (defaultTab) st.activeTab = defaultTab;
    const alertBar = document.getElementById('cqInboxAlert');
    if (alertBar) alertBar.remove();
    const m = ensureModal();
    m.hidden = false;
    renderModal();
    await refreshInbox();
    renderModal();
  }

  async function refreshInbox() {
    try {
      const data = await api('/api/classroom/inbox');
      if (!data) return;
      st.cohort = data.cohort || null;
      st.unreadCount = Number(data.unreadCount) || 0;
      st.pendingHomeworkCount = Number(data.pendingHomeworkCount) || 0;
      st.messages = Array.isArray(data.messages) ? data.messages : [];
      st.assignments = Array.isArray(data.assignments) ? data.assignments : [];
      syncBadges();
    } catch { /* ignore */ }
  }

  function resetOnLogout() {
    st.mounted = false;
    st.user = null;
    st.cohort = null;
    st.unreadCount = 0;
    st.pendingHomeworkCount = 0;
    st.messages = [];
    st.assignments = [];
    if (st.pollTimer) { clearInterval(st.pollTimer); st.pollTimer = null; }
    if (st.readTimer) { clearInterval(st.readTimer); st.readTimer = null; }
    document.getElementById('cqInboxFab')?.remove();
    document.getElementById('cqInboxAlert')?.remove();
    document.getElementById('cqReadingTimerPill')?.remove();
    const m = document.getElementById('cqInboxModal');
    if (m) m.hidden = true;
    syncBadges();
  }

  async function boot() {
    if (st.mounted) return;
    if (st.booting) {
      st.recheckNeeded = true;
      return;
    }
    st.booting = true;
    st.recheckNeeded = false;
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (!data || !data.user) {
        if (st.mounted) resetOnLogout();
        return;
      }
      st.user = data.user;
      st.mounted = true;
      ensureEntryButtons();
      await refreshInbox();
      maybeShowFirstAlert();
      startReadingLoop();
      if (st.pollTimer) clearInterval(st.pollTimer);
      st.pollTimer = setInterval(() => {
        if (document.visibilityState === 'visible') refreshInbox();
      }, 45000);
    } catch { /* 未登录静默 */ } finally {
      st.booting = false;
      const hasRole = document.body.dataset.role && document.body.dataset.role !== 'guest';
      if (!st.mounted && (st.recheckNeeded || hasRole)) {
        st.recheckNeeded = false;
        setTimeout(boot, 50);
      } else {
        st.recheckNeeded = false;
      }
    }
  }

  function watchLogin() {
    const syncState = () => {
      const role = document.body.dataset.role || '';
      if (!role || role === 'guest') {
        if (st.mounted) resetOnLogout();
        return;
      }
      if (!st.mounted) boot();
    };

    new MutationObserver(syncState).observe(document.body, {
      attributes: true,
      attributeFilter: ['data-role'],
    });

    const topbar = document.getElementById('topbar');
    if (topbar) {
      new MutationObserver(() => {
        if (!topbar.hidden && !st.mounted) boot();
      }).observe(topbar, { attributes: true, attributeFilter: ['hidden'] });
    }

    window.addEventListener('hashchange', () => {
      if (!st.mounted && (document.body.dataset.role || '')) boot();
    });

    window.addEventListener('cq:level-passed', () => {
      if (st.mounted) refreshInbox();
    });

    boot();
  }

  function getLevelContext(slug) {
    if (!slug) return { teacherNote: null, homework: null };
    const teacherNote = st.messages.find((m) => m.levelSlug === slug) || null;
    const homework = st.assignments.find((a) =>
      a.status === 'open' && Array.isArray(a.levels) && a.levels.some((l) => l.slug === slug)) || null;
    return { teacherNote, homework };
  }

  function getActiveHomeworkLevels() {
    const seen = new Set();
    const out = [];
    for (const hw of st.assignments) {
      if (hw.status !== 'open' || !Array.isArray(hw.levels)) continue;
      for (const lv of hw.levels) {
        if (!lv || !lv.slug || seen.has(lv.slug)) continue;
        seen.add(lv.slug);
        out.push({
          slug: lv.slug,
          title: lv.title || lv.slug,
          partNo: lv.partNo || 1,
          passed: Boolean(lv.passed),
          assignmentId: hw.id,
          assignmentTitle: hw.title,
          dueAt: hw.dueAt || null,
        });
      }
    }
    return out;
  }

  window.CQStudentInbox = {
    open: openModal,
    refresh: refreshInbox,
    boot,
    getLevelContext,
    getActiveHomeworkLevels,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchLogin, { once: true });
  else watchLogin();
})();
