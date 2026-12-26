/**
 * admin-focus.js —— 教师端专属「极域风格 · 课堂管控中心」
 *
 * 兼容双入口：
 *   · 独立 /admin.html：自动 boot()
 *   · 内嵌 #/admin：由 admin.js mountAdmin()/disposeAdmin() 显式调用 CQAdminFocusInit()/CQAdminFocusDispose()
 * 实时通道：SSE（/api/admin/focus/stream）+ 断流自动降级 6s 轮询
 * 严格遵守永久静音红线（仅视觉红闪置顶与消息提示，不发声音）
 */
(function () {
  'use strict';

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

  // 运行时状态（每次 init 干净初始化，dispose 彻底清理）
  let roster = [];
  let cohorts = [];
  let targets = null;
  let targetCat = 'levels';
  let scopeMode = 'all'; // 'all' | 'cohort' | 'selected'
  let panelOpen = false;
  let busy = false;
  let es = null;
  let esRetryTimer = 0;
  let esRetryMs = 2000;
  let pollTimer = 0;
  let bgTimer = 0;
  let awayTickTimer = 0;
  let serverOffsetMs = 0;
  let docListenersBound = false;
  let connMode = 'poll';
  const selected = new Set();
  const PROTECTED_DOMAINS = new Set(['129.204.5.3']);
  let wlState = {
    enabled: true,
    mode: 'always',
    domains: ['129.204.5.3', 'luogu.com.cn', 'luogu.com', 'wenshushu.cn'],
    version: 1,
    passcode: '',
    passcodeDate: '',
  };

  function showMsg(text, kind = 'info') {
    const el = $('#cqFpMsg');
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = text;
    el.dataset.kind = kind;
  }

  function confirmDialog(opts) {
    if (window.uiDialog && typeof window.uiDialog.confirm === 'function') {
      return window.uiDialog.confirm(opts);
    }
    return Promise.resolve(window.confirm(opts.message));
  }

  function getScopePayload() {
    if (scopeMode === 'all') return { selectAllOnline: true };
    if (scopeMode === 'cohort') {
      const c = ($('#cqFpCohort')?.value || '').trim();
      return c ? { cohort: c } : null;
    }
    const ids = Array.from(selected).filter((id) => roster.some((s) => String(s.id) === id && s.online));
    return ids.length ? { studentIds: ids } : null;
  }

  function getScopedOnlineStudents() {
    if (scopeMode === 'all') return roster.filter((s) => s.online);
    if (scopeMode === 'cohort') {
      const c = ($('#cqFpCohort')?.value || '').trim();
      return c ? roster.filter((s) => s.online && s.cohort === c) : [];
    }
    return roster.filter((s) => s.online && selected.has(String(s.id)));
  }

  function getDurationMin() {
    const v = $('#cqFpDuration')?.value;
    if (v === undefined || v === '') return 45;
    const n = Number(v);
    return Number.isFinite(n) ? n : 45;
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

  function updateConnBadge() {
    const el = $('#cqFpConn');
    if (!el) return;
    el.dataset.conn = connMode;
    el.textContent = connMode === 'sse' ? '● 实时' : '○ 轮询';
  }

  function renderCohortSelect() {
    const sel = $('#cqFpCohort');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = cohorts.length
      ? cohorts.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')
      : '<option value="">暂无班级</option>';
    if (prev && cohorts.includes(prev)) sel.value = prev;
    sel.hidden = scopeMode !== 'cohort';
  }

  function renderMatrixState() {
    const scoped = getScopedOnlineStudents();
    const matrix = [
      ['fullscreen', (s) => s.controls?.fullscreen],
      ['blockKeyboard', (s) => s.controls?.blockKeyboard],
      ['blockMouse', (s) => s.controls?.blockMouse],
      ['blackout', (s) => s.controls?.blackout],
      ['blockPaste', (s) => s.controls?.blockPaste],
      ['requireExtension', (s) => s.controls?.requireExtension],
    ];
    for (const [key, fn] of matrix) {
      const btn = document.querySelector(`[data-fp-toggle="${key}"]`);
      if (!btn) continue;
      const cnt = scoped.filter(fn).length;
      const allOn = scoped.length > 0 && cnt === scoped.length;
      btn.classList.toggle('is-on', cnt > 0);
      btn.dataset.active = allOn ? '1' : '0';
      const badge = btn.querySelector('small');
      if (badge) {
        if (!scoped.length) badge.textContent = '关';
        else if (allOn) badge.textContent = '开';
        else if (cnt > 0) badge.textContent = `${cnt}/${scoped.length}`;
        else badge.textContent = '关';
      }
    }
  }

  function renderTargets() {
    const sel = $('#cqFpTargetSelect');
    if (!sel) return;
    const list = (targets && Array.isArray(targets[targetCat])) ? targets[targetCat] : [];
    const q = String($('#cqFpTargetSearch')?.value || '').trim().toLowerCase();
    const filtered = q
      ? list.filter((it) => `${it.label} ${it.group} ${it.hash}`.toLowerCase().includes(q))
      : list;
    if (!filtered.length) {
      sel.innerHTML = '<option value="">没有匹配的跳转目标</option>';
      return;
    }
    const groups = [];
    const byGroup = new Map();
    for (const it of filtered.slice(0, 260)) {
      const g = it.group || '其他';
      if (!byGroup.has(g)) { byGroup.set(g, []); groups.push(g); }
      byGroup.get(g).push(it);
    }
    sel.innerHTML = groups.map((g) => `<optgroup label="${esc(g)}">${
      byGroup.get(g).map((it) => `<option value="${esc(it.hash)}" data-label="${esc(it.label)}">${esc(it.label)}</option>`).join('')
    }</optgroup>`).join('');
  }

  function calcAwaySec(s) {
    if (!s || !s.online || !s.tabHidden || !s.tabHiddenSince) return 0;
    const startMs = new Date(s.tabHiddenSince).getTime();
    if (!startMs) return 0;
    return Math.max(0, Math.floor((Date.now() + serverOffsetMs - startMs) / 1000));
  }

  function calcBypassRemSec(s) {
    if (!s || !s.bypassUntil) return 0;
    const endMs = new Date(s.bypassUntil).getTime();
    if (!endMs) return 0;
    return Math.max(0, Math.ceil((endMs - (Date.now() + serverOffsetMs)) / 1000));
  }

  function fmtMmSs(sec) {
    const m = Math.floor(sec / 60);
    const r = sec % 60;
    return `${m}m${String(r).padStart(2, '0')}s`;
  }

  function sanitizeClientDomain(raw) {
    let s = String(raw || '').trim().toLowerCase();
    if (!s || /[\s\r\n\t<>'"`\\]/.test(s)) return '';
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').split(/[/?#]/)[0];
    if (s.includes('@')) s = s.split('@').pop();
    s = s.replace(/:\d{1,5}$/, '').replace(/^(?:\*\.)+/, '').replace(/\.+$/, '');
    if (!s || s.length > 253) return '';
    if (s === 'localhost') return 'localhost';
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(s)) {
      return s.split('.').every((p) => Number(p) >= 0 && Number(p) <= 255 && String(Number(p)) === p) ? s : '';
    }
    if (/^\d+(?:\.\d+)+$/.test(s)) return '';
    if (/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(s)) {
      return s;
    }
    return '';
  }

  function renderWhitelist() {
    const codeEl = $('#cqFpPasscode');
    const dateEl = $('#cqFpPasscodeDate');
    const enEl = $('#cqFpWlEnabled');
    const modeEl = $('#cqFpWlMode');
    const tagsEl = $('#cqFpWlTags');
    const metaEl = $('#cqFpWlMeta');

    if (codeEl) codeEl.textContent = wlState.passcode || '-----';
    if (dateEl) dateEl.textContent = wlState.passcodeDate ? `${wlState.passcodeDate}` : '';
    if (enEl) enEl.checked = Boolean(wlState.enabled);
    if (modeEl) modeEl.value = wlState.mode === 'class_only' ? 'class_only' : 'always';
    if (metaEl) metaEl.textContent = `v${wlState.version || 1} · 共 ${(wlState.domains || []).length} 个域名`;

    if (tagsEl) {
      tagsEl.innerHTML = (wlState.domains || []).map((d) => {
        const prot = PROTECTED_DOMAINS.has(d);
        return `<span class="cq-fp-wl-tag${prot ? ' is-protected' : ''}">`
          + `<span>${esc(d)}${prot ? ' (本站)' : ''}</span>`
          + (prot ? '' : `<button type="button" data-fp-wl-del="${esc(d)}" aria-label="移除 ${esc(d)}">×</button>`)
          + '</span>';
      }).join('');
    }
  }

  async function loadWhitelist() {
    try {
      const data = await api('/api/admin/focus/whitelist');
      if (data && data.ok) {
        wlState = {
          enabled: Boolean(data.enabled),
          mode: data.mode === 'class_only' ? 'class_only' : 'always',
          domains: Array.isArray(data.domains) ? data.domains : [...wlState.domains],
          version: Number(data.version || 1),
          passcode: String(data.passcode || ''),
          passcodeDate: String(data.passcodeDate || ''),
        };
        renderWhitelist();
      }
    } catch (err) {
      showMsg('白名单与权限码读取失败：' + (err.message || '网络异常'), 'warn');
    }
  }

  async function saveWhitelist() {
    if (busy) return;
    busy = true;
    try {
      const data = await api('/api/admin/focus/whitelist', {
        method: 'PUT',
        body: {
          enabled: Boolean($('#cqFpWlEnabled')?.checked),
          mode: $('#cqFpWlMode')?.value === 'class_only' ? 'class_only' : 'always',
          domains: wlState.domains,
        },
      });
      if (data && data.ok) {
        wlState = {
          enabled: Boolean(data.enabled),
          mode: data.mode === 'class_only' ? 'class_only' : 'always',
          domains: Array.isArray(data.domains) ? data.domains : wlState.domains,
          version: Number(data.version || wlState.version + 1),
          passcode: String(data.passcode || wlState.passcode),
          passcodeDate: String(data.passcodeDate || wlState.passcodeDate),
        };
        renderWhitelist();
        showMsg(`已保存并实时推送白名单 v${wlState.version}（共 ${wlState.domains.length} 个域名，学生扩展免重装同步）`, 'ok');
      }
    } catch (err) {
      showMsg('保存白名单失败：' + (err.message || '网络异常'), 'bad');
    } finally {
      busy = false;
    }
  }

  async function rotatePasscode() {
    if (busy) return;
    busy = true;
    try {
      const data = await api('/api/admin/focus/whitelist/rotate-code', { method: 'POST', body: {} });
      if (data && data.ok) {
        wlState.passcode = String(data.passcode || '');
        wlState.passcodeDate = String(data.passcodeDate || '');
        renderWhitelist();
        showMsg(`已生成新的今日 5 位权限码：${wlState.passcode}（旧码立即失效）`, 'ok');
      }
    } catch (err) {
      showMsg('换码失败：' + (err.message || '网络异常'), 'bad');
    } finally {
      busy = false;
    }
  }

  function addWhitelistDomain(raw) {
    const parts = String(raw || '').split(/[,，;\s]+/);
    let added = 0;
    for (const p of parts) {
      const d = sanitizeClientDomain(p);
      if (d && !wlState.domains.includes(d)) {
        wlState.domains.push(d);
        added += 1;
      }
    }
    if (added > 0) {
      renderWhitelist();
      showMsg(`已添加 ${added} 个域名，请点「保存并实时推送」生效`, 'info');
    } else if (String(raw || '').trim()) {
      showMsg('域名格式不正确或已存在', 'warn');
    }
  }

  function updateAwayClockDom() {
    const awayList = roster.filter((s) => s.online && s.tabHidden && s.tabHiddenSince);
    const banner = $('#cqFpAwayBanner');
    if (banner) {
      if (!awayList.length) {
        banner.hidden = true;
        banner.textContent = '';
      } else {
        banner.hidden = false;
        const summary = awayList.slice(0, 4)
          .map((s) => `${s.displayName} 已离开 ${calcAwaySec(s)} 秒`)
          .join('；');
        const more = awayList.length > 4 ? ` 等 ${awayList.length} 人` : '';
        banner.textContent = `正在切屏中：${summary}${more}`;
      }
    }
    const nodes = document.querySelectorAll('#cqFpList [data-away-id]');
    nodes.forEach((el) => {
      const id = el.dataset.awayId;
      const st = roster.find((x) => String(x.id) === id);
      if (st && st.online && st.tabHidden) {
        el.textContent = `正在切屏 · ${calcAwaySec(st)}s`;
      }
    });
    document.querySelectorAll('#cqFpList [data-bypass-id]').forEach((el) => {
      const id = el.dataset.bypassId;
      const st = roster.find((x) => String(x.id) === id);
      const rem = st ? calcBypassRemSec(st) : 0;
      if (rem > 0) el.textContent = `🎟 临时放行 · 剩 ${fmtMmSs(rem)}`;
      else el.remove();
    });
  }

  function syncAwayTimer() {
    const need = panelOpen && roster.some((s) => (s.online && s.tabHidden) || calcBypassRemSec(s) > 0);
    if (need && !awayTickTimer) {
      awayTickTimer = setInterval(updateAwayClockDom, 1000);
    } else if (!need && awayTickTimer) {
      clearInterval(awayTickTimer);
      awayTickTimer = 0;
    }
    updateAwayClockDom();
  }

  function render() {
    const online = roster.filter((s) => s.online);
    const locked = roster.filter((s) => s.locked);
    const awayNow = online.filter((s) => s.tabHidden);
    const alertStudents = roster.filter((s) => s.controlDisconnected || (s.online && (s.tabHidden || s.controls?.frozen || s.violationCount > 0)));
    const discCount = roster.filter((s) => s.controlDisconnected).length;

    // 顶栏按钮与角标
    const btn = $('#adminFocusBtn');
    const btnText = $('#cqFocusBtnText');
    const alertBadge = $('#cqFocusAlertBadge');
    if (btn && btnText) {
      btnText.textContent = `课堂管控 · 在线 ${online.length}/${roster.length}`;
      btn.dataset.online = online.length > 0 ? '1' : '0';
      btn.dataset.alert = alertStudents.length > 0 ? '1' : '0';
    }
    if (alertBadge) {
      alertBadge.textContent = String(alertStudents.length);
      alertBadge.hidden = alertStudents.length === 0;
    }

    // 面板统计
    const setText = (id, v) => { const el = $(id); if (el) el.textContent = String(v); };
    setText('#cqFpOnline', online.length);
    setText('#cqFpLocked', locked.length);
    setText('#cqFpAwayNow', awayNow.length);
    setText('#cqFpViolations', roster.filter((s) => s.online && s.violationCount > 0).length);
    setText('#cqFpDisc', discCount);

    // 保留仍在线勾选
    const onlineIds = new Set(online.map((s) => String(s.id)));
    for (const id of Array.from(selected)) {
      if (!onlineIds.has(id)) selected.delete(id);
    }
    const selAll = $('#cqFpSelectOnline');
    if (selAll) {
      selAll.checked = online.length > 0 && online.every((s) => selected.has(String(s.id)));
      selAll.indeterminate = !selAll.checked && online.some((s) => selected.has(String(s.id)));
    }
    setText('#cqFpSelected', `已选 ${selected.size} 人`);

    document.querySelectorAll('[data-fp-scope]').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.fpScope === scopeMode);
    });
    renderCohortSelect();
    renderMatrixState();

    // 列表渲染
    const listEl = $('#cqFpList');
    if (!listEl) return;
    const q = String($('#cqFpSearch')?.value || '').trim().toLowerCase();
    const cohortFilter = scopeMode === 'cohort' ? ($('#cqFpCohort')?.value || '').trim() : '';
    const viewList = roster.filter((s) => {
      if (cohortFilter && s.cohort !== cohortFilter) return false;
      if (q && !`${s.displayName} ${s.username} ${s.cohort} ${s.currentLabel}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!viewList.length) {
      listEl.innerHTML = `<div class="cq-fp-empty">${roster.length ? '当前筛选下没有学生' : '名下暂无学生账号，请先在「班级」建号。'}</div>`;
      return;
    }

    listEl.innerHTML = viewList.map((s) => {
      const id = String(s.id);
      const on = Boolean(s.online);
      const c = s.controls || {};
      const isAlert = Boolean(s.controlDisconnected || c.frozen || (on && (s.tabHidden || s.violationCount > 0)));
      const cls = `cq-fp-item${on ? '' : ' is-offline'}${s.locked ? ' is-locked' : ''}${isAlert ? ' is-alert' : ''}`;
      const checked = selected.has(id) ? ' checked' : '';
      const tags = [];
      if (on && s.tabHidden) {
        tags.push(`<span class="cq-fp-tag is-away" data-away-id="${esc(id)}">正在切屏 · ${calcAwaySec(s)}s</span>`);
      }
      if (s.controlDisconnected) tags.push(`<span class="cq-fp-tag is-bad">管控中失联 ${s.disconnectSec}s</span>`);
      else if (on) tags.push('<span class="cq-fp-tag is-online">● 在线</span>');
      else tags.push('<span class="cq-fp-tag is-offline">○ 离线</span>');

      if (on) {
        tags.push(s.isKiosk
          ? '<span class="cq-fp-tag is-kiosk">🖥 专窗</span>'
          : '<span class="cq-fp-tag is-offline">🌐 普通浏览器</span>');
        tags.push(s.hasExtension
          ? '<span class="cq-fp-tag is-ext">🛡 扩展守护中</span>'
          : '<span class="cq-fp-tag is-offline">未装扩展</span>');
      }
      const bypassRem = calcBypassRemSec(s);
      if (bypassRem > 0) {
        tags.push(`<span class="cq-fp-tag is-bypass" data-bypass-id="${esc(id)}">🎟 临时放行 · 剩 ${fmtMmSs(bypassRem)}</span>`);
      }

      if (c.frozen) tags.push('<span class="cq-fp-tag is-bad">已冻结</span>');
      if (s.isFullscreen && on) tags.push('<span class="cq-fp-tag is-fs">全屏</span>');
      else if (c.fullscreen && on) tags.push('<span class="cq-fp-tag is-bad">未全屏</span>');
      if (c.blackout) tags.push('<span class="cq-fp-tag is-ctrl">黑屏肃静</span>');
      if (c.blockKeyboard) tags.push('<span class="cq-fp-tag is-ctrl">断键盘</span>');
      if (c.blockMouse) tags.push('<span class="cq-fp-tag is-ctrl">断鼠标</span>');
      if (c.blockPaste) tags.push('<span class="cq-fp-tag is-ctrl">禁粘贴</span>');
      if (c.requireExtension) tags.push('<span class="cq-fp-tag is-ctrl">强装扩展</span>');
      if (c.pinRoute) tags.push('<span class="cq-fp-tag is-ctrl">锁页</span>');
      if (s.violationCount > 0) {
        tags.push(`<span class="cq-fp-tag is-bad">违纪 ${s.violationCount}次/${s.violationSec}s${s.lastViolationReason ? '·' + esc(s.lastViolationReason) : ''}</span>`);
      }

      const acts = [];
      if (bypassRem > 0) {
        acts.push(`<button type="button" class="cq-fp-mini" data-fp-revoke-bypass="${esc(id)}">收回放行</button>`);
      }
      if (c.frozen) {
        acts.push(`<button type="button" class="cq-fp-mini" data-fp-unfreeze="${esc(id)}">放行</button>`);
      }
      if (s.locked) {
        acts.push(`<button type="button" class="cq-fp-mini" data-fp-unlock-one="${esc(id)}">解锁</button>`);
      }

      return `<div class="${cls}">
        <input type="checkbox" data-fp-id="${esc(id)}"${on ? '' : ' disabled'}${checked} aria-label="选择 ${esc(s.displayName)}">
        <div class="cq-fp-body">
          <div class="cq-fp-row1">
            <b>${esc(s.displayName)}</b>
            <span class="cq-fp-meta">${esc(s.username)}${s.cohort ? ' · ' + esc(s.cohort) : ''}</span>
            ${tags.join('')}
          </div>
          <div class="cq-fp-row2">
            <span class="cq-fp-page" title="${esc(s.currentLabel || s.currentHash || '')}">${on ? `📍 ${esc(s.currentLabel || s.currentHash || '刚登录')}` : '当前离线，不接收实时管控'}</span>
          </div>
        </div>
        ${acts.length ? `<div class="cq-fp-item-acts">${acts.join('')}</div>` : ''}
      </div>`;
    }).join('');
    syncAwayTimer();
  }

  async function refresh({ silent = false, force = false } = {}) {
    if (busy && !force) return;
    try {
      const data = await api('/api/admin/focus/roster');
      if (data.serverTime) serverOffsetMs = Number(data.serverTime) - Date.now();
      roster = Array.isArray(data.students) ? data.students : [];
      cohorts = Array.isArray(data.cohorts) ? data.cohorts : [];
      syncRosterToAdminTable();
      render();
      if (!silent) showMsg('');
    } catch (err) {
      const btnText = $('#cqFocusBtnText');
      if (btnText) btnText.textContent = '课堂管控 · ?';
      if (!silent) showMsg(err.message || '拉取在线学生失败，请点「刷新」重试', 'bad');
    }
  }

  async function loadTargets() {
    if (targets) { renderTargets(); return; }
    try {
      const data = await api('/api/admin/focus/targets');
      targets = {
        levels: data.levels || [],
        gesp: data.gesp || [],
        knowledge: data.knowledge || [],
        rescue: data.rescue || [],
      };
      renderTargets();
    } catch (err) {
      showMsg('跳转目录加载失败：' + (err.message || '网络异常'), 'warn');
    }
  }

  async function applyAction({ patch, navigate, label }) {
    if (busy) return;
    const scope = getScopePayload();
    if (!scope) {
      showMsg(scopeMode === 'cohort' ? '请先选择一个班级' : '请先勾选至少一位在线学生', 'warn');
      return;
    }
    const scopedOnline = getScopedOnlineStudents();
    if (!scopedOnline.length) {
      showMsg('当前范围内没有在线学生（离线账号不会被管控）', 'warn');
      return;
    }
    busy = true;
    try {
      const res = await api('/api/admin/focus/apply', {
        method: 'POST',
        body: {
          ...scope,
          patch,
          navigate,
          durationMin: getDurationMin(),
        },
      });
      const n = (res.applied || []).length;
      const skip = (res.skippedOffline || []).length;
      // 立即更新本地 roster 视图，防止老师连点不同开关时读到旧状态或被 busy 吞掉
      if (patch && n > 0) {
        const ids = new Set((res.applied || []).map((a) => String(a.id)));
        for (const s of roster) {
          if (ids.has(String(s.id))) s.controls = { ...(s.controls || {}), ...patch };
        }
        render();
      }
      showMsg(`已对 ${n} 位在线学生执行「${label}」${skip ? `（跳过 ${skip} 位离线学生）` : ''}`, n ? 'ok' : 'warn');
    } catch (err) {
      showMsg(err.message || '下发管控失败', 'bad');
    } finally {
      busy = false;
    }
    refresh({ silent: true });
  }

  async function onToggleControl(key) {
    const scoped = getScopedOnlineStudents();
    if (!scoped.length) {
      showMsg('当前范围内没有在线学生', 'warn');
      return;
    }
    const allOn = scoped.every((s) => Boolean(s.controls && s.controls[key]));
    const nextVal = !allOn;
    const names = {
      fullscreen: '强制全屏+防切屏',
      blockKeyboard: '切断键盘',
      blockMouse: '切断鼠标',
      blackout: '黑屏肃静',
      blockPaste: '禁止粘贴代码',
      requireExtension: '强制要求开启守护扩展',
    };
    const patch = { [key]: nextVal };
    if (key === 'fullscreen' && nextVal) {
      patch.autoFreezeAfter = Number($('#cqFpAutoFreeze')?.value || '0') || 0;
    }
    const bc = ($('#cqFpBroadcast')?.value || '').trim();
    if (bc && (key === 'blackout' || nextVal)) patch.broadcast = bc;
    await applyAction({ patch, label: `${nextVal ? '开启' : '关闭'}${names[key] || key}` });
  }

  async function onJump() {
    const sel = $('#cqFpTargetSelect');
    const opt = sel && sel.selectedOptions && sel.selectedOptions[0];
    const hash = sel ? sel.value : '';
    if (!hash) { showMsg('请先选择一个跳转目标', 'warn'); return; }
    const label = (opt && opt.dataset.label) || hash;
    const pin = Boolean($('#cqFpPinCheck')?.checked);
    await applyAction({
      navigate: { hash, label, pin },
      label: `${pin ? '跳转并锁页' : '强制跳转'} → ${label}`,
    });
  }

  async function releaseScope(opts, okText) {
    if (busy) return;
    busy = true;
    try {
      const res = await api('/api/admin/focus/release', { method: 'POST', body: opts });
      const n = (res.unlocked || []).length;
      showMsg(okText(n), 'ok');
    } catch (err) {
      showMsg(err.message || '解除失败', 'bad');
    } finally {
      busy = false;
    }
    refresh({ silent: true });
  }

  async function onReleaseAll() {
    const ok = await confirmDialog({
      title: '一键全部解除管控',
      message: '将立即解除你名下所有学生的全部管控（全屏、键鼠、黑屏、锁页、禁粘贴、冻结），并清零本堂违纪计数。确认？',
      confirmText: '全部解除',
      danger: true,
    });
    if (!ok) return;
    await releaseScope({ unlockAll: true, clearViolations: true }, () => '已解除全部学生的课堂管控并清零违纪记录');
  }

  function connectSse() {
    if (es || typeof EventSource === 'undefined') return;
    try {
      es = new EventSource('/api/admin/focus/stream');
      es.addEventListener('ready', () => {
        connMode = 'sse';
        esRetryMs = 2000;
        updateConnBadge();
      });
      es.addEventListener('roster_refresh', () => {
        refresh({ silent: true });
      });
      es.addEventListener('whitelist_update', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data && Array.isArray(data.domains)) {
            wlState = {
              enabled: Boolean(data.enabled),
              mode: data.mode === 'class_only' ? 'class_only' : 'always',
              domains: data.domains,
              version: Number(data.version || wlState.version),
              passcode: String(data.passcode || wlState.passcode),
              passcodeDate: String(data.passcodeDate || wlState.passcodeDate),
            };
            renderWhitelist();
          }
        } catch { /* ignore */ }
      });
      es.addEventListener('student_update', (ev) => {
        try {
          const d = JSON.parse(ev.data);
          const item = roster.find((s) => String(s.id) === String(d.studentId));
          if (item) {
            if (typeof d.online === 'boolean') item.online = d.online;
            if (typeof d.tabHidden === 'boolean') item.tabHidden = d.tabHidden;
            if (d.tabHiddenSince !== undefined) item.tabHiddenSince = d.tabHiddenSince;
            if (typeof d.isKiosk === 'boolean') item.isKiosk = d.isKiosk;
            if (typeof d.hasExtension === 'boolean') item.hasExtension = d.hasExtension;
            if (typeof d.extensionVersion === 'string') item.extensionVersion = d.extensionVersion;
            if (d.bypassUntil !== undefined) item.bypassUntil = d.bypassUntil;
            if (typeof d.isFullscreen === 'boolean') item.isFullscreen = d.isFullscreen;
            if (d.currentHash) item.currentHash = d.currentHash;
            if (d.currentLabel) item.currentLabel = d.currentLabel;
            render();
          }
        } catch { /* ignore */ }
        refresh({ silent: true });
      });
      es.addEventListener('violation', (ev) => {
        try {
          const d = JSON.parse(ev.data);
          if (!d.durationOnly) {
            const frozenTxt = d.newlyFrozen ? '（已自动冻结）' : '';
            showMsg(`⚠ ${d.displayName || d.username}：${d.reason || '违纪'} · 第 ${d.violationCount} 次${frozenTxt}`, 'bad');
          }
        } catch { /* ignore */ }
        refresh({ silent: true });
      });
      es.onerror = () => {
        try { es.close(); } catch { /* ignore */ }
        es = null;
        connMode = 'poll';
        updateConnBadge();
        clearTimeout(esRetryTimer);
        esRetryTimer = setTimeout(connectSse, esRetryMs);
        esRetryMs = Math.min(15000, esRetryMs * 1.8);
      };
    } catch {
      connMode = 'poll';
      updateConnBadge();
    }
  }

  function disconnectSse() {
    clearTimeout(esRetryTimer);
    esRetryTimer = 0;
    if (es) {
      try { es.close(); } catch { /* ignore */ }
      es = null;
    }
    connMode = 'poll';
    updateConnBadge();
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
      loadTargets();
      loadWhitelist();
      clearInterval(pollTimer);
      pollTimer = setInterval(() => { if (connMode !== 'sse') refresh({ silent: true }); }, 6000);
    } else {
      clearInterval(pollTimer);
      pollTimer = 0;
      clearInterval(awayTickTimer);
      awayTickTimer = 0;
    }
  }

  function onDocKeydown(e) {
    if (e.key === 'Escape' && panelOpen) togglePanel(false);
  }

  function onDocClick(e) {
    if (!panelOpen) return;
    // 若点击目标在面板内触发 re-render 后被同步移除，document.body.contains 会为 false，不能误判为点到面板外
    if (!e.target || !document.body.contains(e.target)) return;
    if (e.target.closest('#cqFocusPanel') || e.target.closest('#adminFocusBtn') || e.target.closest('.hig-dialog-backdrop')) return;
    togglePanel(false);
  }

  function bindPanelEvents() {
    const btn = $('#adminFocusBtn');
    const panel = $('#cqFocusPanel');
    if (!btn || !panel || btn.dataset.focusBound === '1') return;
    btn.dataset.focusBound = '1';

    btn.addEventListener('click', (e) => { e.preventDefault(); togglePanel(); });
    $('#cqFpClose')?.addEventListener('click', () => togglePanel(false));
    $('#cqFpRefresh')?.addEventListener('click', () => refresh());
    $('#cqFpReleaseAll')?.addEventListener('click', onReleaseAll);
    $('#cqFpClear')?.addEventListener('click', () => { selected.clear(); render(); showMsg(''); });
    $('#cqFpSearch')?.addEventListener('input', () => render());
    $('#cqFpCohort')?.addEventListener('change', () => render());
    $('#cqFpJumpBtn')?.addEventListener('click', onJump);
    $('#cqFpUnpinBtn')?.addEventListener('click', () => applyAction({ patch: { pinRoute: '', pinLabel: '' }, label: '解除锁页' }));
    $('#cqFpTargetSearch')?.addEventListener('input', () => renderTargets());
    $('#cqFpWlAdd')?.addEventListener('click', () => {
      const inp = $('#cqFpWlInput');
      if (!inp) return;
      addWhitelistDomain(inp.value);
      inp.value = '';
    });
    $('#cqFpWlInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addWhitelistDomain(e.target.value);
        e.target.value = '';
      }
    });
    $('#cqFpWlSave')?.addEventListener('click', saveWhitelist);
    $('#cqFpRotateCode')?.addEventListener('click', rotatePasscode);
    $('#cqFpCopyCode')?.addEventListener('click', async () => {
      const code = String(wlState.passcode || '').trim();
      if (!/^\d{5}$/.test(code)) return;
      try {
        await navigator.clipboard.writeText(code);
        showMsg(`已复制今日 5 位权限码：${code}`, 'ok');
      } catch {
        showMsg(`今日 5 位权限码：${code}（请手动复制）`, 'info');
      }
    });

    $('#cqFpSelectOnline')?.addEventListener('change', (e) => {
      const on = e.target.checked;
      for (const s of roster) {
        if (!s.online) continue;
        if (on) selected.add(String(s.id));
        else selected.delete(String(s.id));
      }
      if (on && selected.size > 0 && scopeMode === 'all') {
        scopeMode = 'selected';
      }
      render();
    });

    panel.addEventListener('click', (e) => {
      const scopeBtn = e.target.closest('[data-fp-scope]');
      if (scopeBtn) { scopeMode = scopeBtn.dataset.fpScope; render(); return; }

      const toggleBtn = e.target.closest('[data-fp-toggle]');
      if (toggleBtn) { onToggleControl(toggleBtn.dataset.fpToggle); return; }

      if (e.target.closest('#cqFpUnlockSelected')) {
        const scope = getScopePayload();
        if (!scope) { showMsg('请先选择要解除管控的学生', 'warn'); return; }
        releaseScope({ ...scope, clearViolations: false }, (n) => `已解除 ${n} 位学生的管控`);
        return;
      }

      const chip = e.target.closest('[data-fp-phrase]');
      if (chip) {
        const inp = $('#cqFpBroadcast');
        if (inp) inp.value = chip.dataset.fpPhrase;
        return;
      }

      const jtab = e.target.closest('[data-fp-jtab]');
      if (jtab) {
        targetCat = jtab.dataset.fpJtab;
        panel.querySelectorAll('[data-fp-jtab]').forEach((b) => b.classList.toggle('is-on', b === jtab));
        renderTargets();
        return;
      }

      const unfreeze = e.target.closest('[data-fp-unfreeze]');
      if (unfreeze) {
        releaseScope({ studentIds: [unfreeze.dataset.fpUnfreeze], unfreezeOnly: true }, () => '已放行该学生，可重新全屏继续上课');
        return;
      }

      const revBypass = e.target.closest('[data-fp-revoke-bypass]');
      if (revBypass) {
        releaseScope({ studentIds: [revBypass.dataset.fpRevokeBypass], revokeBypassOnly: true }, () => '已收回该学生的 10 分钟临时放行');
        return;
      }

      const wlDel = e.target.closest('[data-fp-wl-del]');
      if (wlDel) {
        const d = wlDel.dataset.fpWlDel;
        if (!PROTECTED_DOMAINS.has(d)) {
          wlState.domains = wlState.domains.filter((x) => x !== d);
          renderWhitelist();
          showMsg(`已移出「${d}」，请点「保存并实时推送」生效`, 'info');
        }
        return;
      }

      const wlPreset = e.target.closest('[data-fp-wl-preset]');
      if (wlPreset) {
        addWhitelistDomain(wlPreset.dataset.fpWlPreset);
        return;
      }

      const unlockOne = e.target.closest('[data-fp-unlock-one]');
      if (unlockOne) {
        releaseScope({ studentIds: [unlockOne.dataset.fpUnlockOne], clearViolations: false }, () => '已解除该学生的全部管控');
      }
    });

    $('#cqFpList')?.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-fp-id]');
      if (!cb) return;
      const id = cb.dataset.fpId;
      if (cb.checked) selected.add(id);
      else selected.delete(id);
      if (selected.size > 0 && scopeMode === 'all') scopeMode = 'selected';
      render();
    });

    $('#cqFpAutoFreeze')?.addEventListener('change', (e) => {
      const val = Number(e.target.value || '0') || 0;
      const scoped = getScopedOnlineStudents();
      if (scoped.some((s) => s.controls?.fullscreen)) {
        applyAction({ patch: { autoFreezeAfter: val }, label: val > 0 ? `违纪达 ${val} 次自动冻结` : '关闭自动冻结' });
      }
    });

    if (!docListenersBound) {
      docListenersBound = true;
      document.addEventListener('keydown', onDocKeydown);
      document.addEventListener('click', onDocClick);
    }
  }

  function init() {
    const btn = $('#adminFocusBtn');
    const panel = $('#cqFocusPanel');
    if (!btn || !panel) return;
    dispose();
    bindPanelEvents();
    panelOpen = false;
    panel.hidden = true;
    setTimeout(() => refresh({ silent: true }), 400);
    connectSse();
    bgTimer = setInterval(() => {
      if (connMode !== 'sse') refresh({ silent: true });
    }, 12000);
  }

  function dispose() {
    disconnectSse();
    clearInterval(pollTimer); pollTimer = 0;
    clearInterval(bgTimer); bgTimer = 0;
    clearInterval(awayTickTimer); awayTickTimer = 0;
    panelOpen = false;
    if (docListenersBound) {
      docListenersBound = false;
      document.removeEventListener('keydown', onDocKeydown);
      document.removeEventListener('click', onDocClick);
    }
  }

  window.CQAdminFocusInit = init;
  window.CQAdminFocusDispose = dispose;

  // 独立 /admin.html 自动启动；内嵌 #/admin 由 admin.js 调用 CQAdminFocusInit()
  const isStandalone = location.pathname.endsWith('/admin.html');
  if (isStandalone) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
  }
})();
