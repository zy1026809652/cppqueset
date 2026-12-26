/**
 * admin-focus.js —— 教师后台「课堂专注控制」
 *
 * 顶栏「在线 X / 总 Y」按钮：清晰区分已登录在线与离线账号；
 * 面板支持一键全选在线、按需勾选、批量启用/解除管控、离线禁用勾选、异常提示。
 * 仅对当前教师名下、有效会话且 60 秒内有心跳的学生生效。
 */
(function () {
  'use strict';
  if (window.__cqAdminFocusBooted) return;
  window.__cqAdminFocusBooted = true;

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const readCookie = (name) => {
    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  };

  async function api(path, { method = 'GET', body } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRF-Token'] = readCookie('cs_crf');
    const res = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const raw = await res.text();
    let data = null;
    if (raw) { try { data = JSON.parse(raw); } catch { data = null; } }
    if (!res.ok) {
      const err = new Error((data && data.error && data.error.message) || `请求失败（${res.status}）`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  let roster = [];
  const selected = new Set();
  let panelOpen = false;
  let busy = false;
  let timer = 0;

  function showMsg(text, kind = 'info') {
    const el = $('#cqFpMsg');
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = text;
    el.dataset.kind = kind;
  }

  function syncRosterToAdminTable() {
    const st = window.CQAdminState;
    if (!st || !Array.isArray(st.students)) return;
    const byId = new Map(roster.map((s) => [String(s.id), s]));
    let changed = false;
    for (const s of st.students) {
      const p = byId.get(String(s.id));
      if (!p) continue;
      if (s.online !== p.online || s.locked !== p.locked) changed = true;
      s.online = p.online;
      s.locked = p.locked;
    }
    if (changed && typeof window.CQAdminRenderStudents === 'function') {
      window.CQAdminRenderStudents();
    }
  }

  function render() {
    const btn = $('#adminFocusBtn');
    const btnText = $('#cqFocusBtnText');
    const online = roster.filter((s) => s.online);
    const locked = roster.filter((s) => s.locked);
    if (btn && btnText) {
      btnText.textContent = `在线 ${online.length} / ${roster.length}`;
      btn.dataset.online = online.length > 0 ? '1' : '0';
    }
    $('#cqFpOnline').textContent = online.length;
    $('#cqFpOffline').textContent = roster.length - online.length;
    $('#cqFpLocked').textContent = locked.length;
    // 保留仍在线的勾选，剔除离线项
    const onlineIds = new Set(online.map((s) => String(s.id)));
    for (const id of Array.from(selected)) if (!onlineIds.has(id)) selected.delete(id);
    const selAll = $('#cqFpSelectOnline');
    if (selAll) {
      selAll.checked = online.length > 0 && online.every((s) => selected.has(String(s.id)));
      selAll.indeterminate = !selAll.checked && online.some((s) => selected.has(String(s.id)));
    }
    $('#cqFpSelected').textContent = `已选 ${selected.size} 人`;

    const list = $('#cqFpList');
    if (!list) return;
    if (!roster.length) {
      list.innerHTML = '<div class="cq-fp-empty">名下暂无学生账号，请先在「开班」批量建号。</div>';
      return;
    }
    list.innerHTML = roster.map((s) => {
      const id = String(s.id);
      const on = Boolean(s.online);
      const lk = Boolean(s.locked);
      const checked = selected.has(id) ? ' checked' : '';
      const cls = `cq-fp-item${on ? ' is-online' : ' is-offline'}${lk ? ' is-locked' : ''}`;
      const status = lk
        ? '<span class="cq-fp-tag is-locked">🔒 管控中</span>'
        : (on ? '<span class="cq-fp-tag is-online">● 在线</span>' : '<span class="cq-fp-tag is-offline">○ 离线</span>');
      const title = on
        ? `最近心跳：${s.lastSeenAt ? new Date(s.lastSeenAt).toLocaleString('zh-CN', { hour12: false }) : '刚刚'}`
        : '未登录或连接已断开，不能启用管控';
      return `<label class="${cls}" title="${esc(title)}">
        <input type="checkbox" data-fp-id="${esc(id)}"${on ? '' : ' disabled'}${checked}>
        <span class="cq-fp-name">${esc(s.displayName)}<small>${esc(s.username)}${s.cohort ? ' · ' + esc(s.cohort) : ''}</small></span>
        ${status}
      </label>`;
    }).join('');
  }

  async function refresh({ silent = false } = {}) {
    if (busy) return;
    try {
      const data = await api('/api/admin/focus/roster');
      roster = Array.isArray(data.students) ? data.students : [];
      if (data.rebootGraceMs) {
        const g = $('#cqFpGrace');
        if (g) g.textContent = String(Math.round(data.rebootGraceMs / 60000));
      }
      syncRosterToAdminTable();
      render();
      if (!silent) showMsg('');
    } catch (err) {
      const btnText = $('#cqFocusBtnText');
      if (btnText) btnText.textContent = '在线 ?';
      const btn = $('#adminFocusBtn');
      if (btn) btn.title = '学生在线状态加载失败，点击打开面板并重试';
      if (!silent) showMsg(err.message || '连接服务器失败，请点「刷新」重试', 'bad');
    }
  }

  function confirmDialog(opts) {
    if (window.uiDialog && typeof window.uiDialog.confirm === 'function') {
      return window.uiDialog.confirm(opts);
    }
    return Promise.resolve(window.confirm(opts.message));
  }

  async function doLock() {
    if (busy) return;
    const ids = Array.from(selected).filter((id) => roster.some((s) => String(s.id) === id && s.online));
    if (!ids.length) { showMsg('请先勾选至少一位在线学生，离线账号不会被管控', 'warn'); return; }
    const reason = ($('#cqFpReason')?.value || '').trim();
    const ok = await confirmDialog({
      title: '启用课堂专注管控',
      message: `将对 ${ids.length} 位在线学生启用管控：\n· 键盘与鼠标输入失效\n· 不能切换、关闭或退出当前课程网站\n· 不能打开浏览器新标签页\n\n刷新页面或重新登录无法自行解除，仅重启设备或由老师解除后恢复。确认启用？`,
      confirmText: '启用管控',
      danger: true,
    });
    if (!ok) return;
    busy = true;
    try {
      const r = await api('/api/admin/focus/lock', { method: 'POST', body: { studentIds: ids, reason } });
      const n = (r.locked || []).length;
      const skip = (r.skippedOffline || []).length;
      showMsg(`已对 ${n} 位在线学生启用管控${skip ? `；${skip} 位学生已离线，未生效` : ''}`, n ? 'ok' : 'warn');
      selected.clear();
      await refresh({ silent: true });
    } catch (err) {
      showMsg(err.message || '启用失败，请刷新后重试', 'bad');
    } finally {
      busy = false;
    }
  }

  async function doUnlock() {
    if (busy) return;
    const ids = Array.from(selected).filter((id) => roster.some((s) => String(s.id) === id && s.locked));
    if (!ids.length) { showMsg('请先勾选需要解除管控的学生', 'warn'); return; }
    const ok = await confirmDialog({
      title: '解除课堂专注管控',
      message: `确认解除这 ${ids.length} 位学生的管控？解除后他们可立即恢复正常操作。`,
      confirmText: '解除管控',
    });
    if (!ok) return;
    busy = true;
    try {
      const r = await api('/api/admin/focus/unlock', { method: 'POST', body: { studentIds: ids } });
      showMsg(`已解除 ${(r.unlocked || []).length} 位学生的管控`, 'ok');
      await refresh({ silent: true });
    } catch (err) {
      showMsg(err.message || '解除失败，请刷新后重试', 'bad');
    } finally {
      busy = false;
    }
  }

  function togglePanel(force) {
    const panel = $('#cqFocusPanel');
    const btn = $('#adminFocusBtn');
    if (!panel) return;
    panelOpen = typeof force === 'boolean' ? force : panel.hidden;
    panel.hidden = !panelOpen;
    if (btn) btn.setAttribute('aria-expanded', String(panelOpen));
    if (panelOpen) {
      showMsg('');
      refresh();
      clearInterval(timer);
      timer = setInterval(() => refresh({ silent: true }), 8000);
    } else {
      clearInterval(timer);
      timer = 0;
    }
  }

  function boot() {
    const btn = $('#adminFocusBtn');
    const panel = $('#cqFocusPanel');
    if (!btn || !panel) return;
    btn.addEventListener('click', (e) => { e.preventDefault(); togglePanel(); });
    $('#cqFpClose')?.addEventListener('click', () => togglePanel(false));
    $('#cqFpRefresh')?.addEventListener('click', () => refresh());
    $('#cqFpClear')?.addEventListener('click', () => { selected.clear(); render(); showMsg(''); });
    $('#cqFpLock')?.addEventListener('click', doLock);
    $('#cqFpUnlock')?.addEventListener('click', doUnlock);
    $('#cqFpSelectOnline')?.addEventListener('change', (e) => {
      const on = e.target.checked;
      for (const s of roster) {
        if (!s.online) continue;
        if (on) selected.add(String(s.id));
        else selected.delete(String(s.id));
      }
      render();
    });
    $('#cqFpList')?.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-fp-id]');
      if (!cb) return;
      const id = cb.dataset.fpId;
      if (cb.checked) selected.add(id);
      else selected.delete(id);
      render();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && panelOpen) togglePanel(false);
    });
    document.addEventListener('click', (e) => {
      if (!panelOpen) return;
      if (e.target.closest('#cqFocusPanel') || e.target.closest('#adminFocusBtn')) return;
      togglePanel(false);
    });

    setTimeout(() => refresh({ silent: true }), 700);
    setInterval(() => refresh({ silent: true }), 20000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
