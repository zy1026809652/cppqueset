'use strict';

(function () {
  const DOMAIN_LABELS = {
    '129.204.5.3': '小铁匠本站',
    'luogu.com.cn': '洛谷 (luogu.com.cn)',
    'luogu.com': '洛谷国际',
    'wenshushu.cn': '文叔叔传文件',
    'gesp.ccf.org.cn': 'CCF GESP',
    'cppreference.com': 'cppreference',
    'noi.cn': 'NOI 官网',
  };

  let targetBlockedUrl = '';
  let serverOrigin = 'http://129.204.5.3';

  function $(id) { return document.getElementById(id); }

  function setMsg(text, kind = 'info') {
    const el = $('codeMsg');
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.dataset.kind = kind;
    el.textContent = text;
  }

  function isSafeHttpUrl(raw) {
    try {
      const u = new URL(raw);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function renderChips(domains) {
    const box = $('allowChips');
    if (!box) return;
    box.innerHTML = '';
    const list = Array.isArray(domains) ? domains : [];
    for (const d of list) {
      const a = document.createElement('a');
      a.className = 'chip';
      const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(d);
      a.href = isIp ? `http://${d}/` : `https://${d}/`;
      a.textContent = DOMAIN_LABELS[d] ? `${DOMAIN_LABELS[d]}` : d;
      box.appendChild(a);
    }
  }

  function renderStatus(status) {
    if (!status || !status.ok) return;
    if (status.serverOrigin) serverOrigin = status.serverOrigin;
    renderChips(status.domains);

    const qsUrl = new URLSearchParams(location.search).get('url') || '';
    targetBlockedUrl = isSafeHttpUrl(qsUrl) ? qsUrl : (isSafeHttpUrl(status.lastBlockedUrl) ? status.lastBlockedUrl : '');
    const box = $('blockedBox');
    const urlEl = $('blockedUrl');
    if (box && urlEl && targetBlockedUrl) {
      urlEl.textContent = targetBlockedUrl;
      box.hidden = false;
    }

    if (status.bypassActive && targetBlockedUrl) {
      setMsg('当前处于 10 分钟临时放行期间，正在前往目标网页…', 'ok');
      setTimeout(() => { location.href = targetBlockedUrl; }, 500);
    }
  }

  async function init() {
    try {
      const status = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
      renderStatus(status);
    } catch { /* ignore */ }

    $('goHomeBtn')?.addEventListener('click', () => {
      location.href = `${serverOrigin}/`;
    });

    $('syncBtn')?.addEventListener('click', async () => {
      setMsg('正在向服务器同步最新白名单…', 'info');
      try {
        const status = await chrome.runtime.sendMessage({ type: 'SYNC_NOW' });
        renderStatus(status);
        setMsg(`同步成功，当前白名单版本 v${status.whitelistVersion || 1}（共 ${(status.domains || []).length} 个域名）`, 'ok');
      } catch {
        setMsg('同步失败，请检查网络连接', 'bad');
      }
    });

    $('passcodeInput')?.addEventListener('input', (e) => {
      e.target.value = String(e.target.value || '').replace(/\D+/g, '').slice(0, 5);
    });

    $('codeForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('passcodeInput');
      const btn = $('passcodeBtn');
      const code = String(input ? input.value : '').trim();
      if (!/^\d{5}$/.test(code)) {
        setMsg('请输入老师给的 5 位纯数字权限码', 'bad');
        input?.focus();
        return;
      }
      if (btn) btn.disabled = true;
      setMsg('正在校验权限码…', 'info');
      try {
        const resp = await chrome.runtime.sendMessage({ type: 'VERIFY_PASSCODE', code });
        if (resp && resp.ok) {
          setMsg('校验通过！已临时放行 10 分钟无限制浏览，正在跳转…', 'ok');
          setTimeout(() => {
            if (targetBlockedUrl) location.href = targetBlockedUrl;
            else location.href = `${serverOrigin}/`;
          }, 600);
        } else {
          setMsg((resp && resp.message) || '权限码错误或已过期', 'bad');
        }
      } catch {
        setMsg('校验失败，请重试', 'bad');
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init, { once: true });
})();
