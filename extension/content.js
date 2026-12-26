'use strict';

/**
 * content.js —— 小铁匠网页端 <-> 守护扩展通信桥
 *
 * 只在站内页面运行，零 DOM 修改、零主线程阻塞：
 *   - 响应页面 cq:ext-ping，回报扩展存活状态、版本、白名单版本与角色
 *   - 接收教师通过 SSE 推送的 cq:whitelist-sync 并即时转发给 background.js
 */
(function () {
  function postPong(data) {
    if (!data || !data.ok) return;
    window.postMessage(
      {
        source: 'cq-ext',
        type: 'cq:ext-pong',
        version: data.version || '1.0.0',
        guardActive: Boolean(data.guardActive),
        whitelistVersion: Number(data.whitelistVersion || 1),
        bypassUntil: Number(data.bypassUntil || 0),
        role: data.role || 'student',
      },
      window.location.origin,
    );
  }

  async function sendToBg(payload) {
    try {
      const resp = await chrome.runtime.sendMessage(payload);
      postPong(resp);
    } catch { /* extension reloaded */ }
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || ev.origin !== window.location.origin) return;
    const msg = ev.data;
    if (!msg || msg.source !== 'cq-page') return;

    if (msg.type === 'cq:ext-ping') {
      sendToBg({ type: 'GET_STATUS' });
    } else if (msg.type === 'cq:whitelist-sync') {
      sendToBg({
        type: 'SYNC_WHITELIST_PUSH',
        config: msg.config || null,
        activeControl: typeof msg.activeControl === 'boolean' ? msg.activeControl : undefined,
        bypassRevoked: Boolean(msg.bypassRevoked),
        userRole: msg.userRole || undefined,
        serverOrigin: window.location.origin,
      });
    }
  });

  // 注入即握手一次
  sendToBg({ type: 'GET_STATUS' });
})();
