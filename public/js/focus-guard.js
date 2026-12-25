/**
 * focus-guard.js —— 学生端「课堂专注控制」
 *
 * 契约：
 *   · 只作用于已登录学生（role=student），教师账号与教师后台完全不受影响
 *   · 先锁后校验：localStorage 保存锁标记，刷新/关页重开先封禁再与服务端同步
 *   · 每 10 秒心跳上报在线状态并拉取锁状态；教师解除后即时释放
 *   · 断网时保留本地锁，不擅自放行，重连后自动同步
 *   · 拦截页面内一切键鼠输入、导航、页面内新标签页触发途径，并保持全屏/聚焦
 *
 * 技术边界（Web 平台安全模型决定，无法从网页代码突破）：
 *   Ctrl+T / Ctrl+N / Ctrl+W / 点击浏览器「+」号 / 地址栏导航 / 强制结束进程
 *   属于浏览器内核保留操作，网页无法禁止。此处已覆盖页面内所有可达路径，
 *   并通过全屏、失焦抢回与可见提示最大化课堂专注度。
 */
(function () {
  'use strict';

  const LS_KEY = 'cq:focus:lock:v1';
  const BOOT_KEY = 'cq:focus:boot:v1';
  const HEARTBEAT_MS = 10000;
  const NOTICE_MS = 2600;

  let locked = false;
  let lockVersion = '';
  let lockReason = '';
  let lockedHash = location.hash || '#/knowledge';
  let isStudent = false;
  let settledRole = false;
  let syncing = false;
  let noticeTimer = 0;
  let shield = null;
  let reasonEl = null;
  let netEl = null;
  let noticeEl = null;

  const readCookie = (name) => {
    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  };

  function getBootId() {
    try {
      let id = sessionStorage.getItem(BOOT_KEY);
      if (!id) {
        id = (crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
        sessionStorage.setItem(BOOT_KEY, id);
      }
      return id;
    } catch {
      return 'boot-anon';
    }
  }

  function readLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && obj.locked ? obj : null;
    } catch {
      return null;
    }
  }

  function writeLocal(ver, reason) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ locked: true, version: ver, reason: reason || '', at: Date.now() }));
    } catch { /* 隐私模式可能禁用存储，服务端仍会持续下发锁 */ }
  }

  function clearLocal() {
    try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
  }

  function ensureShield() {
    if (shield && document.body.contains(shield)) return;
    shield = document.createElement('div');
    shield.id = 'cqFocusShield';
    shield.className = 'cq-focus-shield';
    shield.hidden = true;
    shield.setAttribute('role', 'alertdialog');
    shield.setAttribute('aria-modal', 'true');
    shield.setAttribute('aria-label', '课堂专注管控');
    shield.innerHTML = `
      <div class="cq-focus-card">
        <div class="cq-focus-badge"><span aria-hidden="true">🔒</span> 课堂专注管控</div>
        <p class="cq-focus-reason" data-reason></p>
        <p class="cq-focus-tip">老师已开启课堂专注：键盘、鼠标与页面切换暂时不可用，也无法打开新标签页或离开本课程页面。请专心上课；如需恢复，请重启设备或由老师解除管控。</p>
        <div class="cq-focus-net" data-net hidden>与服务器连接中断，正在重连… 管控仍然生效</div>
      </div>`;
    document.body.appendChild(shield);
    reasonEl = shield.querySelector('[data-reason]');
    netEl = shield.querySelector('[data-net]');
    noticeEl = shield.querySelector('.cq-focus-net');
  }

  function showNotice(text, isNet) {
    ensureShield();
    if (isNet) {
      if (netEl) netEl.hidden = false;
      return;
    }
    if (noticeEl) {
      noticeEl.hidden = false;
      noticeEl.textContent = text;
      noticeEl.classList.add('is-flash');
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => {
        if (noticeEl) { noticeEl.classList.remove('is-flash'); noticeEl.hidden = true; }
      }, NOTICE_MS);
    }
  }

  function hideNetNotice() {
    if (netEl) netEl.hidden = true;
  }

  function requestFullScreen() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        const p = el.requestFullscreen();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch { /* 浏览器要求用户手势时会拒绝，忽略即可 */ }
  }

  function keepFocus() {
    try { window.focus(); } catch { /* ignore */ }
    if (!document.hidden) requestFullScreen();
  }

  function stop(e) {
    if (e && e.cancelable) e.preventDefault();
    if (e) {
      e.stopImmediatePropagation();
      e.stopPropagation();
    }
    return false;
  }

  function guardInput(e) {
    if (!locked) return;
    stop(e);
    // 浏览器保留快捷键（Ctrl+T/N/W）无法 cancel，仍尽量抢回焦点与全屏
    if (e.type === 'keydown' || e.type === 'mousedown') keepFocus();
  }

  function guardLink(e) {
    if (!locked) return;
    const t = e.target;
    const a = t && t.closest ? t.closest('a, area, form') : null;
    const isNewTab = Boolean(
      a && (
        (a.tagName === 'A' && (a.target === '_blank' || a.hasAttribute('download'))) ||
        (e.ctrlKey || e.metaKey || e.button === 1)
      ),
    );
    stop(e);
    if (isNewTab || e.button === 1) showNotice('课堂专注期间不能打开新标签页');
    else keepFocus();
  }

  function guardBeforeUnload(e) {
    if (!locked) return;
    e.preventDefault();
    e.returnValue = '';
    return '';
  }

  function guardHistory() {
    if (!locked) return;
    if (location.hash !== lockedHash) {
      try { history.replaceState(null, '', lockedHash); }
      catch { location.hash = lockedHash; }
    }
  }

  function guardPopState() {
    if (!locked) return;
    try { history.pushState(null, '', lockedHash); }
    catch { /* ignore */ }
    showNotice('课堂专注期间不能离开当前页面');
  }

  function guardVisibility() {
    if (!locked) return;
    if (document.hidden) {
      showNotice('请勿切换到其他标签页或应用');
    }
    keepFocus();
  }

  function bindGuards() {
    const CAPTURE = true;
    const INPUT_EVENTS = [
      'keydown', 'keyup', 'keypress', 'beforeinput', 'input', 'textInput',
      'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu',
      'wheel', 'pointerdown', 'pointerup', 'dragstart', 'drop',
      'selectstart', 'copy', 'cut', 'paste', 'submit', 'focusin',
    ];
    for (const type of INPUT_EVENTS) {
      window.addEventListener(type, INPUT_EVENTS.indexOf(type) < 6 ? guardInput : guardLink, CAPTURE);
    }
    window.addEventListener('beforeunload', guardBeforeUnload, CAPTURE);
    window.addEventListener('hashchange', guardHistory, CAPTURE);
    window.addEventListener('popstate', guardPopState, CAPTURE);
    window.addEventListener('blur', keepFocus, CAPTURE);
    document.addEventListener('visibilitychange', guardVisibility, CAPTURE);
    document.addEventListener('fullscreenchange', () => {
      if (locked && !document.fullscreenElement) requestFullScreen();
    }, CAPTURE);

    // 覆写 window.open：页面脚本无法再弹出新标签/新窗口
    const origOpen = window.open;
    window.open = function focusLockedOpen() {
      if (locked) {
        showNotice('课堂专注期间不能打开新标签页');
        return null;
      }
      return origOpen.apply(this, arguments);
    };
  }

  function applyLock(ver, reason) {
    ensureShield();
    const changed = !locked;
    locked = true;
    lockedHash = location.hash || '#/knowledge';
    lockVersion = String(ver || '');
    lockReason = String(reason || '课堂专注管控');
    writeLocal(lockVersion, lockReason);
    if (reasonEl) reasonEl.textContent = lockReason;
    shield.hidden = false;
    document.body.classList.add('cq-focus-locked');
    document.title = '🔒 课堂专注中 · ' + document.title.replace(/^🔒 课堂专注中 · /, '');
    if (changed) keepFocus();
  }

  function releaseLock() {
    if (!locked && !shield) {
      clearLocal();
      return;
    }
    const wasLocked = locked;
    locked = false;
    lockVersion = '';
    lockReason = '';
    clearLocal();
    ensureShield();
    shield.hidden = true;
    document.body.classList.remove('cq-focus-locked');
    document.title = document.title.replace(/^🔒 课堂专注中 · /, '');
    hideNetNotice();
    if (wasLocked) tryShowToast('老师已解除课堂专注管控');
  }

  function tryShowToast(msg) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  async function sync() {
    if (syncing || settledRole) return;
    syncing = true;
    try {
      const res = await fetch('/api/focus/heartbeat', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': readCookie('cs_crf'),
        },
        body: JSON.stringify({ bootId: getBootId() }),
      });
      if (res.status === 401 || res.status === 403) {
        // 未登录 / 会话过期：不拦截登录页，清理旧锁；登录后下一拍继续同步
        releaseLock();
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.teacher) {
        settledRole = true;
        releaseLock();
        return;
      }
      isStudent = true;
      hideNetNotice();
      if (data.locked) {
        applyLock(data.lockVersion, data.lockReason);
      } else {
        releaseLock();
      }
    } catch {
      // 断网：保留本地锁，只提示正在重连，绝不擅自放行
      if (locked) showNotice('', true);
    } finally {
      syncing = false;
    }
  }

  function boot() {
    if (location.pathname.endsWith('/admin.html')) return;
    bindGuards();
    // 先锁后校验：本地有锁标记就立即封禁，再向服务端确认
    const local = readLocal();
    if (local) applyLock(local.version, local.reason);
    sync();
    setTimeout(sync, 400);
    setInterval(() => {
      if (isStudent || !settledRole) sync();
    }, HEARTBEAT_MS);
    window.addEventListener('online', () => setTimeout(sync, 200));
    window.addEventListener('cq:focus-resync', () => setTimeout(sync, 60));
    window.CQFocusGuard = {
      get locked() { return locked; },
      get version() { return lockVersion; },
      sync,
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
