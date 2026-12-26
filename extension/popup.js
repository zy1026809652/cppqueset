'use strict';

(function () {
  let state = null;
  let teacherCsrf = '';
  let tickTimer = 0;

  function $(id) { return document.getElementById(id); }

  function setMsg(id, text, kind = 'info') {
    const el = $(id);
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.dataset.kind = kind;
    el.textContent = text;
  }

  function formatMmSs(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderChips(boxId, domains) {
    const box = $(boxId);
    if (!box) return;
    box.innerHTML = '';
    for (const d of (Array.isArray(domains) ? domains : [])) {
      const span = document.createElement('span');
      span.className = 'chip';
      span.textContent = d;
      box.appendChild(span);
    }
  }

  function startBypassTick() {
    clearInterval(tickTimer);
    tickTimer = 0;
    if (!state || !state.bypassActive || !state.bypassUntil) return;
    const update = () => {
      const rem = Number(state.bypassUntil) - Date.now();
      const el = $('bypassTimer');
      if (rem <= 0) {
        clearInterval(tickTimer);
        tickTimer = 0;
        refresh(false);
        return;
      }
      if (el) el.textContent = `剩余 ${formatMmSs(rem)} · 无限制浏览`;
    };
    update();
    tickTimer = setInterval(update, 1000);
  }

  function render(status) {
    state = status;
    if (!status || !status.ok) return;

    const badge = $('statusBadge');
    const roleLabel = $('roleLabel');
    const isTeacher = status.role === 'teacher' && status.teacher;

    $('teacherView').hidden = !isTeacher;
    $('studentView').hidden = isTeacher;

    if (isTeacher) {
      roleLabel.textContent = '教师端 · 免拦截管理模式';
      badge.dataset.state = 'teacher';
      badge.textContent = '教师免拦';
      teacherCsrf = status.teacher.csrfToken || teacherCsrf;
      $('teacherCode').textContent = status.teacher.passcode || '-----';
      $('teacherCodeDate').textContent = `生效日期：${status.teacher.passcodeDate || '今日'}（每日 00:00 自动更新）`;
      $('teacherWlMeta').textContent = `v${status.whitelistVersion || 1}`;
      renderChips('teacherChips', status.domains);
      clearInterval(tickTimer);
      tickTimer = 0;
      return;
    }

    roleLabel.textContent = '学生端 · 网站白名单守护';
    if (status.bypassActive) {
      badge.dataset.state = 'bypass';
      badge.textContent = '放行 10 分钟';
    } else if (status.guardActive) {
      badge.dataset.state = 'on';
      badge.textContent = '白名单守护中';
    } else {
      badge.dataset.state = 'off';
      badge.textContent = status.enabled ? '待机中' : '已暂停';
    }

    $('bypassBanner').hidden = !status.bypassActive;
    $('wlMeta').textContent = `v${status.whitelistVersion || 1}`;
    $('blockedCount').textContent = String(status.blockedCount || 0);
    if (status.lastSyncAt) {
      const dt = new Date(status.lastSyncAt);
      $('syncMeta').textContent = `已同步 ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    } else {
      $('syncMeta').textContent = '本地默认白名单';
    }
    renderChips('stuChips', status.domains);
    startBypassTick();
  }

  async function refresh(checkRole = true) {
    try {
      const status = await chrome.runtime.sendMessage({ type: checkRole ? 'GET_STATUS' : 'SYNC_NOW', checkRole });
      render(status);
    } catch {
      setMsg('stuMsg', '无法读取扩展状态', 'bad');
    }
  }

  async function init() {
    // 先立即渲染本地缓存状态（零延迟），再后台校验身份与云端白名单
    try {
      const fast = await chrome.runtime.sendMessage({ type: 'GET_STATUS', checkRole: false });
      render(fast);
    } catch { /* ignore */ }
    refresh(true);

    $('stuCodeInput')?.addEventListener('input', (e) => {
      e.target.value = String(e.target.value || '').replace(/\D+/g, '').slice(0, 5);
    });

    $('stuCodeForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = String($('stuCodeInput')?.value || '').trim();
      if (!/^\d{5}$/.test(code)) {
        setMsg('stuMsg', '请输入 5 位纯数字权限码', 'bad');
        return;
      }
      setMsg('stuMsg', '正在校验权限码…', 'info');
      const resp = await chrome.runtime.sendMessage({ type: 'VERIFY_PASSCODE', code });
      if (resp && resp.ok) {
        $('stuCodeInput').value = '';
        setMsg('stuMsg', '已临时放行 10 分钟无限制浏览', 'ok');
        render(resp.status);
      } else {
        setMsg('stuMsg', (resp && resp.message) || '权限码错误或已过期', 'bad');
      }
    });

    $('endBypassBtn')?.addEventListener('click', async () => {
      const status = await chrome.runtime.sendMessage({ type: 'END_BYPASS' });
      render(status);
      setMsg('stuMsg', '已提前恢复白名单拦截', 'info');
    });

    $('stuSyncBtn')?.addEventListener('click', async () => {
      setMsg('stuMsg', '同步中…', 'info');
      const status = await chrome.runtime.sendMessage({ type: 'SYNC_NOW' });
      render(status);
      setMsg('stuMsg', `白名单已同步（v${status.whitelistVersion || 1}）`, 'ok');
    });

    $('stuOpenSiteBtn')?.addEventListener('click', async () => {
      const origin = (state && state.serverOrigin) || 'http://129.204.5.3';
      await chrome.tabs.create({ url: `${origin}/` });
    });

    $('teacherCopyBtn')?.addEventListener('click', async () => {
      const code = String($('teacherCode')?.textContent || '').trim();
      if (!/^\d{5}$/.test(code)) return;
      try {
        await navigator.clipboard.writeText(code);
        setMsg('teacherMsg', `已复制今日权限码：${code}`, 'ok');
      } catch {
        setMsg('teacherMsg', `权限码：${code}（请手动复制）`, 'info');
      }
    });

    $('teacherRotateBtn')?.addEventListener('click', async () => {
      setMsg('teacherMsg', '正在刷新今日权限码…', 'info');
      const resp = await chrome.runtime.sendMessage({ type: 'TEACHER_ROTATE_CODE', csrfToken: teacherCsrf });
      if (resp && resp.ok && resp.status) {
        render(resp.status);
        setMsg('teacherMsg', '已生成新的 5 位权限码，旧码立即失效', 'ok');
      } else {
        setMsg('teacherMsg', (resp && resp.message) || '换码失败', 'bad');
      }
    });

    $('teacherSyncBtn')?.addEventListener('click', async () => {
      await refresh(false);
      setMsg('teacherMsg', '已同步最新状态', 'ok');
    });

    $('teacherOpenAdminBtn')?.addEventListener('click', async () => {
      const origin = (state && state.serverOrigin) || 'http://129.204.5.3';
      await chrome.tabs.create({ url: `${origin}/admin.html` });
    });
  }

  document.addEventListener('DOMContentLoaded', init, { once: true });
})();
