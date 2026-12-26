/**
 * focus-guard.js —— 学生端「极域风格 · 浏览器课堂管控」执行器
 *
 * 契约：
 *   · 仅作用于已登录学生（role=student），教师账号与 /admin.html 完全跳过
 *   · SSE 毫秒级接收老师指令（/api/focus/stream）+ 10s 心跳兜底与在线上报
 *   · 刷新/重登自动续锁（本地先恢复，服务端为准，到期自动释放）
 *   · 6 大独立管控：强制全屏+防切屏闭环、断键盘、断鼠标、黑屏肃静广播、强制跳转+锁页、禁止粘贴代码
 *   · 严格遵守 .pane-work / .CodeMirror 零 backdrop-filter 与永久静音红线
 */
(function () {
  'use strict';

  const LS_STATE = 'cq:focus:state:v2';
  const LS_LEGACY = 'cq:focus:lock:v1';
  const LS_NAVSEQ = 'cq:focus:navseq:v2';
  const BOOT_KEY = 'cq:focus:boot:v1';
  const KIOSK_KEY = 'cq:focus:kiosk:v1';
  const HEARTBEAT_MS = 10000;
  const NOTICE_MS = 2800;

  function detectKiosk() {
    try {
      if (/[?&]kiosk=1\b/.test(location.search || '')) {
        sessionStorage.setItem(KIOSK_KEY, '1');
        return true;
      }
      if (sessionStorage.getItem(KIOSK_KEY) === '1') return true;
      if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
    } catch { /* ignore */ }
    return false;
  }

  const EMPTY_CTRL = () => ({
    fullscreen: false,
    blockKeyboard: false,
    blockMouse: false,
    blackout: false,
    blockPaste: false,
    requireExtension: false,
    pinRoute: '',
    pinLabel: '',
    autoFreezeAfter: 0,
    frozen: false,
    broadcast: '',
  });

  let controls = EMPTY_CTRL();
  let expiresAt = null;
  let serverOffsetMs = 0;
  let lockVersion = '';
  let violationCount = 0;
  let violationSec = 0;
  let navSeq = 0;
  let isStudent = false;
  let settledRole = false;
  let syncing = false;
  let netDown = false;
  let es = null;
  let esRetryMs = 2000;
  let esRetryTimer = 0;
  let awayStartedAt = 0;
  let lastViolationPostedAt = 0;
  let fsWasEntered = false;
  let flashText = '';
  let flashTimer = 0;
  let cmObserver = null;
  let guardObserver = null;
  let selfMutating = false;
  let integrityTimer = 0;
  let barTickTimer = 0;
  let fsEnteredAt = 0;
  let lastTamperAt = 0;
  let lastDevtoolsAt = 0;
  let lastMultiTabAt = 0;
  let lastPasteAttemptAt = 0;
  let lastExtMissingAt = 0;
  let extVersion = '';
  let extLastPongAt = 0;
  let latestWhitelist = null;
  let tabChannel = null;
  const myTabId = getBootId();

  function isExtAlive() {
    return Boolean(extVersion && Date.now() - extLastPongAt < 35000);
  }

  function pingExt() {
    try {
      window.postMessage({ source: 'cq-page', type: 'cq:ext-ping' }, window.location.origin);
    } catch { /* ignore */ }
  }

  function pushWhitelistToExt(wl, opts = {}) {
    try {
      window.postMessage(
        {
          source: 'cq-page',
          type: 'cq:whitelist-sync',
          config: wl || latestWhitelist || null,
          activeControl: hasAnyActive(controls),
          bypassRevoked: Boolean(opts.bypassRevoked),
          userRole: opts.userRole || (isStudent ? 'student' : undefined),
        },
        window.location.origin,
      );
    } catch { /* ignore */ }
  }

  // DOM 节点
  let barEl = null;
  let barPillsEl = null;
  let barMsgEl = null;
  let barExpEl = null;
  let mouseTrapEl = null;
  let blackoutEl = null;
  let fsGateEl = null;
  let fsGateBtn = null;
  let fsGateTitle = null;
  let fsGateDesc = null;
  let fsGateStats = null;

  const trackedCM = new WeakSet();

  const readCookie = (name) => {
    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  };

  function getBootId() {
    try {
      let id = sessionStorage.getItem(BOOT_KEY);
      if (!id) {
        id = (crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        sessionStorage.setItem(BOOT_KEY, id);
      }
      return id;
    } catch {
      return 'boot-anon';
    }
  }

  function hasAnyActive(c) {
    return Boolean(
      c.fullscreen || c.blockKeyboard || c.blockMouse
      || c.blackout || c.blockPaste || c.requireExtension || c.pinRoute || c.frozen,
    );
  }

  function effKeyboard() {
    return Boolean(controls.blockKeyboard || controls.blackout || controls.frozen);
  }

  function effMouse() {
    return Boolean(controls.blockMouse || controls.blackout || controls.frozen);
  }

  function readLastNavSeq() {
    try { return Number(localStorage.getItem(LS_NAVSEQ) || '0') || 0; } catch { return 0; }
  }

  function writeLastNavSeq(seq) {
    try { localStorage.setItem(LS_NAVSEQ, String(seq)); } catch { /* ignore */ }
  }

  function readLocalState() {
    try {
      const raw = localStorage.getItem(LS_STATE);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && obj.controls && hasAnyActive(obj.controls)) {
          if (obj.expiresAt && new Date(obj.expiresAt).getTime() <= Date.now()) {
            localStorage.removeItem(LS_STATE);
            return null;
          }
          return obj;
        }
      }
    } catch { /* ignore */ }
    return null;
  }

  function saveLocalState() {
    try {
      if (hasAnyActive(controls)) {
        localStorage.setItem(LS_STATE, JSON.stringify({
          controls,
          expiresAt,
          lockVersion,
          violationCount,
          violationSec,
          savedAt: Date.now(),
        }));
      } else {
        localStorage.removeItem(LS_STATE);
      }
      localStorage.removeItem(LS_LEGACY);
    } catch { /* ignore */ }
  }

  function pageInfo() {
    const hash = (location.hash || '#/knowledge').slice(0, 160);
    const title = String(document.title || '')
      .replace(/^🔒\s*课堂管控中\s*·\s*/i, '')
      .replace(/\s*·\s*小铁匠少儿编程\s*$/i, '')
      .trim();
    const h1 = document.querySelector('#view h1, #view .level-title, #view .kb-read-title');
    const h1Text = h1 ? String(h1.textContent || '').trim().slice(0, 48) : '';
    let label = h1Text || title || hash;
    if (hash.startsWith('#/level/') && h1Text) label = `做题 · ${h1Text}`;
    else if (hash.startsWith('#/knowledge/') && h1Text) label = `知识库 · ${h1Text}`;
    else if (hash.startsWith('#/knowledge')) label = '知识库总览';
    else if (hash.startsWith('#/map')) label = '关卡地图';
    else if (hash.startsWith('#/gesp')) label = '考级刷题';
    else if (hash.startsWith('#/rescue')) label = 'GESP 救急';
    else if (hash.startsWith('#/progress')) label = '我的进度';
    return { currentHash: hash, currentLabel: label.slice(0, 120) };
  }

  function showToast(msg) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const text = String(msg || '');
    const dup = Array.from(box.querySelectorAll('.toast')).find((x) => x.textContent === text);
    if (dup) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function flashBar(text) {
    flashText = text;
    renderUi();
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      flashText = '';
      renderUi();
    }, NOTICE_MS);
  }

  function ensureDom() {
    if (!document.body) return false;
    if (!barEl || !document.body.contains(barEl)) {
      barEl = document.createElement('div');
      barEl.id = 'cqFocusBar';
      barEl.className = 'cq-focus-bar';
      barEl.hidden = true;
      barEl.setAttribute('role', 'status');
      barEl.setAttribute('aria-live', 'polite');
      barEl.innerHTML = `
        <span class="cq-fb-dot" aria-hidden="true"></span>
        <span class="cq-fb-pills" data-fb-pills></span>
        <span class="cq-fb-msg" data-fb-msg></span>
        <span class="cq-fb-exp" data-fb-exp></span>
      `;
      document.body.appendChild(barEl);
      barPillsEl = barEl.querySelector('[data-fb-pills]');
      barMsgEl = barEl.querySelector('[data-fb-msg]');
      barExpEl = barEl.querySelector('[data-fb-exp]');
    }
    if (!mouseTrapEl || !document.body.contains(mouseTrapEl)) {
      mouseTrapEl = document.createElement('div');
      mouseTrapEl.id = 'cqFocusMouseTrap';
      mouseTrapEl.className = 'cq-focus-mouse-trap';
      mouseTrapEl.hidden = true;
      mouseTrapEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(mouseTrapEl);
    }
    if (!blackoutEl || !document.body.contains(blackoutEl)) {
      blackoutEl = document.createElement('div');
      blackoutEl.id = 'cqFocusShield';
      blackoutEl.className = 'cq-focus-shield cq-focus-blackout';
      blackoutEl.hidden = true;
      blackoutEl.setAttribute('role', 'alertdialog');
      blackoutEl.setAttribute('aria-modal', 'true');
      blackoutEl.setAttribute('aria-label', '课堂黑屏肃静');
      blackoutEl.innerHTML = `
        <div class="cq-focus-card is-blackout">
          <div class="cq-focus-badge">课堂肃静</div>
          <p class="cq-focus-reason" data-bo-reason>老师正在讲题，请抬头看屏幕</p>
          <p class="cq-focus-tip">当前键盘与鼠标已由老师暂时锁定，讲题结束后会自动恢复。</p>
          <div class="cq-focus-net" data-bo-net hidden>与服务器连接中断，正在重连… 管控仍然生效</div>
        </div>
      `;
      document.body.appendChild(blackoutEl);
    }
    if (!fsGateEl || !document.body.contains(fsGateEl)) {
      fsGateEl = document.createElement('div');
      fsGateEl.id = 'cqFocusFsGate';
      fsGateEl.className = 'cq-focus-shield cq-focus-fs-gate';
      fsGateEl.hidden = true;
      fsGateEl.setAttribute('role', 'alertdialog');
      fsGateEl.setAttribute('aria-modal', 'true');
      fsGateEl.setAttribute('aria-label', '强制全屏课堂管控');
      fsGateEl.innerHTML = `
        <div class="cq-focus-card" data-fs-card>
          <div class="cq-focus-badge" data-fs-badge>课堂全屏管控</div>
          <p class="cq-focus-reason" data-fs-title>老师已开启强制全屏与防切屏</p>
          <p class="cq-focus-tip" data-fs-desc>请点击下方按钮进入全屏继续上课。退出全屏或切换标签页会实时通知老师。</p>
          <p class="cq-focus-stats" data-fs-stats hidden></p>
          <button type="button" class="cq-focus-cta" id="cqFocusFsBtn">立即进入全屏继续上课</button>
          <div class="cq-focus-net" data-fs-net hidden>与服务器连接中断，正在重连… 管控仍然生效</div>
        </div>
      `;
      document.body.appendChild(fsGateEl);
      fsGateTitle = fsGateEl.querySelector('[data-fs-title]');
      fsGateDesc = fsGateEl.querySelector('[data-fs-desc]');
      fsGateStats = fsGateEl.querySelector('[data-fs-stats]');
      fsGateBtn = fsGateEl.querySelector('#cqFocusFsBtn');
      fsGateBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (controls.frozen) return;
        if (controls.requireExtension && !isExtAlive()) {
          pingExt();
          sendHeartbeat(true);
          return;
        }
        enterFullscreen();
      });
      const extDlLink = document.createElement('a');
      extDlLink.id = 'cqFocusExtDlBtn';
      extDlLink.className = 'cq-focus-cta';
      extDlLink.style.marginTop = '10px';
      extDlLink.style.display = 'inline-block';
      extDlLink.style.textDecoration = 'none';
      extDlLink.hidden = true;
      extDlLink.href = '/api/focus/extension-bundle';
      extDlLink.setAttribute('download', '小铁匠课堂守护-一键安装.zip');
      extDlLink.textContent = '⬇ 下载「小铁匠课堂守护」扩展安装包';
      fsGateBtn.parentNode.insertBefore(extDlLink, fsGateBtn.nextSibling);
    }
    return true;
  }

  function isFsGateInteractiveTarget(target) {
    return Boolean(
      !controls.frozen
      && !controls.blackout
      && fsGateEl && !fsGateEl.hidden
      && target && target.closest && target.closest('#cqFocusFsBtn, #cqFocusExtDlBtn'),
    );
  }

  function syncCodeMirror() {
    const lockKb = effKeyboard();
    const nodes = document.querySelectorAll('.CodeMirror');
    nodes.forEach((el) => {
      const cm = el.CodeMirror;
      if (!cm) return;
      if (typeof cm.setOption === 'function') {
        const want = lockKb ? 'nocursor' : false;
        if (cm.getOption('readOnly') !== want) cm.setOption('readOnly', want);
      }
      if (!trackedCM.has(cm) && typeof cm.on === 'function') {
        trackedCM.add(cm);
        cm.on('beforeChange', (_inst, change) => {
          if (!change) return;
          if (effKeyboard()) {
            if (typeof change.cancel === 'function') change.cancel();
            return;
          }
          if (controls.blockPaste && change.origin !== 'setValue') {
            const insLen = Array.isArray(change.text) ? change.text.join('\n').length : 0;
            const isPasteOrigin = change.origin === 'paste' || change.origin === 'drop';
            if (isPasteOrigin || insLen > 25) {
              if (typeof change.cancel === 'function') change.cancel();
              flashBar(insLen > 25 && !isPasteOrigin
                ? '检测到瞬时大段输入（已拦截并记录），请自己动手敲代码'
                : '老师已开启「禁止粘贴代码」，请自己动手输入');
              if (Date.now() - lastPasteAttemptAt > 3000) {
                lastPasteAttemptAt = Date.now();
                postViolation('paste_attempt', 0, false);
              }
            }
          }
        });
      }
    });
  }

  function formatRemaining() {
    if (!expiresAt) return '手动解除';
    const ms = new Date(expiresAt).getTime() - (Date.now() + serverOffsetMs);
    if (ms <= 0) return '即将解除';
    const mins = Math.ceil(ms / 60000);
    return `约剩 ${mins} 分钟`;
  }

  function renderUi() {
    selfMutating = true;
    try {
      if (!ensureDom()) return;
      const active = hasAnyActive(controls);
      const lockKb = effKeyboard();
      const lockMouse = effMouse();
      const needExtGate = Boolean(isStudent && controls.requireExtension && !isExtAlive() && !controls.frozen && !controls.blackout);
      const needFsGate = Boolean(controls.frozen || needExtGate || (controls.fullscreen && !document.fullscreenElement && !controls.blackout));

      document.body.classList.toggle('cq-focus-locked', Boolean(controls.blackout || controls.frozen || needFsGate));
      document.body.classList.toggle('cq-focus-kb-off', lockKb);
      document.body.classList.toggle('cq-focus-mouse-off', lockMouse && !needFsGate);
      document.body.classList.toggle('cq-focus-bar-on', active && !controls.blackout && !controls.frozen && !needFsGate);

      const baseTitle = document.title.replace(/^🔒\s*课堂管控中\s*·\s*/i, '');
      document.title = active ? `🔒 课堂管控中 · ${baseTitle}` : baseTitle;

      // 1. 黑屏肃静（最高遮挡优先级）
      blackoutEl.hidden = !controls.blackout || controls.frozen;
      if (!blackoutEl.hidden) {
        blackoutEl.style.cssText = '';
        const rEl = blackoutEl.querySelector('[data-bo-reason]');
        if (rEl) rEl.textContent = controls.broadcast || '老师正在讲题，请抬头看屏幕';
        const nEl = blackoutEl.querySelector('[data-bo-net]');
        if (nEl) nEl.hidden = !netDown;
      }

      // 2. 强制全屏门禁 / 扩展缺失门禁 / 超次冻结
      fsGateEl.hidden = !needFsGate;
      if (!fsGateEl.hidden) {
        fsGateEl.style.cssText = '';
        const card = fsGateEl.querySelector('[data-fs-card]');
        const badge = fsGateEl.querySelector('[data-fs-badge]');
        const nEl = fsGateEl.querySelector('[data-fs-net]');
        const dlBtn = fsGateEl.querySelector('#cqFocusExtDlBtn');
        if (nEl) nEl.hidden = !netDown;
        if (dlBtn) {
          dlBtn.hidden = !needExtGate;
          if (needExtGate && latestWhitelist && latestWhitelist.storeUrl) {
            dlBtn.href = latestWhitelist.storeUrl;
            dlBtn.removeAttribute('download');
            dlBtn.target = '_blank';
            dlBtn.rel = 'noopener noreferrer';
            dlBtn.textContent = '一键安装「小铁匠课堂守护」扩展';
          } else {
            dlBtn.href = '/api/focus/extension-bundle';
            dlBtn.setAttribute('download', '小铁匠课堂守护-一键安装.zip');
            dlBtn.removeAttribute('target');
            dlBtn.textContent = '⬇ 下载「小铁匠课堂守护」扩展安装包';
          }
        }
        if (controls.frozen) {
          if (card) card.dataset.mode = 'frozen';
          if (badge) badge.textContent = '已冻结';
          if (fsGateTitle) fsGateTitle.textContent = '切屏违纪已达上限，页面已冻结';
          if (fsGateDesc) fsGateDesc.textContent = '请举手联系老师在后台点击「放行」后恢复上课。';
          if (fsGateBtn) fsGateBtn.hidden = true;
        } else if (needExtGate) {
          if (card) card.dataset.mode = 'fullscreen';
          if (badge) badge.textContent = '缺少守护扩展';
          if (fsGateTitle) fsGateTitle.textContent = '请先安装并开启「小铁匠课堂守护」扩展';
          if (fsGateDesc) fsGateDesc.textContent = '老师已开启浏览器白名单扩展保护。安装并开启扩展后点击下方「重新检测」即可自动恢复上课。';
          if (fsGateBtn) { fsGateBtn.hidden = false; fsGateBtn.textContent = '我已开启，重新检测'; }
          if (Date.now() - lastExtMissingAt > 20000) {
            lastExtMissingAt = Date.now();
            postViolation('ext_missing', 0, false);
          }
        } else {
          if (card) card.dataset.mode = 'fullscreen';
          if (badge) badge.textContent = '全屏防切屏';
          if (fsGateTitle) fsGateTitle.textContent = violationCount > 0 ? '检测到离开全屏或切屏' : '老师已开启强制全屏模式';
          if (fsGateDesc) {
            fsGateDesc.textContent = controls.autoFreezeAfter > 0
              ? `点击下方按钮进入全屏继续上课；违纪达 ${controls.autoFreezeAfter} 次将自动冻结需老师放行。`
              : '点击下方按钮进入全屏继续上课。退出全屏或切走标签页会实时通知老师。';
          }
          if (fsGateBtn) { fsGateBtn.hidden = false; fsGateBtn.textContent = '立即进入全屏继续上课'; }
        }
        if (fsGateStats) {
          if (violationCount > 0) {
            fsGateStats.hidden = false;
            fsGateStats.textContent = `本堂已记录违纪 ${violationCount} 次 · 累计离开 ${violationSec} 秒`;
          } else {
            fsGateStats.hidden = true;
          }
        }
      }

      // 3. 独立断鼠标透明捕获层（保持画面可读，当全屏门禁显示时让门禁按钮可点）
      mouseTrapEl.hidden = !(lockMouse && !controls.blackout && !needFsGate);
      if (!mouseTrapEl.hidden) mouseTrapEl.style.cssText = '';

      // 4. 顶部精简状态条
      const showBar = active && !controls.blackout && !controls.frozen && !needFsGate;
      barEl.hidden = !showBar;
      if (showBar) {
        barEl.style.cssText = '';
        const pills = [];
        if (controls.fullscreen) pills.push('全屏防切屏');
        if (controls.blockKeyboard) pills.push('键盘已断');
        if (controls.blockMouse) pills.push('鼠标已断');
        if (controls.blockPaste) pills.push('禁止粘贴');
        if (controls.requireExtension) pills.push('扩展守护');
        if (controls.pinRoute) pills.push('锁定页面');
        barPillsEl.innerHTML = pills.map((t) => `<span class="cq-fb-pill">${t}</span>`).join('');
        const msg = flashText || (netDown ? '网络重连中，管控仍生效' : (controls.broadcast || ''));
        barMsgEl.textContent = msg;
        barMsgEl.hidden = !msg;
        barExpEl.textContent = formatRemaining();
      }

      syncCodeMirror();
    } finally {
      selfMutating = false;
    }
  }

  function applyPinRoute() {
    if (!controls.pinRoute) return;
    if (location.hash !== controls.pinRoute) {
      try { history.replaceState(null, '', controls.pinRoute); }
      catch { location.hash = controls.pinRoute; }
      flashBar(`老师已锁定当前页面：${controls.pinLabel || controls.pinRoute}`);
    }
  }

  function handleState(state, { fromServer = true } = {}) {
    if (!state || typeof state !== 'object') return;
    if (fromServer && state.serverTime) {
      serverOffsetMs = Number(state.serverTime) - Date.now();
    }
    const prevActive = hasAnyActive(controls);
    const prevFrozen = controls.frozen;
    const prevFs = controls.fullscreen;

    controls = { ...EMPTY_CTRL(), ...(state.controls || {}) };
    expiresAt = state.expiresAt || null;
    lockVersion = String(state.lockVersion || '');
    if (typeof state.violationCount === 'number') violationCount = state.violationCount;
    if (typeof state.violationSec === 'number') violationSec = state.violationSec;

    if (fromServer && typeof state.navSeq === 'number' && state.navSeq > 0) {
      const seenSeq = readLastNavSeq();
      navSeq = state.navSeq;
      if (state.navSeq > seenSeq && state.navTarget) {
        writeLastNavSeq(state.navSeq);
        if (location.hash !== state.navTarget) {
          location.hash = state.navTarget;
        }
        showToast(`老师已将你跳转至：${state.navLabel || state.navTarget}`);
      }
    }

    if (controls.blockKeyboard || controls.blackout || controls.frozen) {
      try { document.activeElement?.blur?.(); } catch { /* ignore */ }
    }

    if (controls.fullscreen && !prevFs && document.fullscreenElement) {
      fsWasEntered = true;
      lockEscapeKey();
    }
    if (!controls.fullscreen) {
      fsWasEntered = false;
      unlockEscapeKey();
    }

    saveLocalState();
    applyPinRoute();
    renderUi();

    if (state.whitelist && typeof state.whitelist === 'object') {
      latestWhitelist = state.whitelist;
      pushWhitelistToExt(latestWhitelist);
    } else if (prevActive !== hasAnyActive(controls)) {
      pushWhitelistToExt(latestWhitelist);
    }

    const nowActive = hasAnyActive(controls);
    if (fromServer && prevActive && !nowActive) {
      showToast('老师已解除课堂管控');
    } else if (fromServer && prevFrozen && !controls.frozen) {
      showToast('老师已放行，请回到全屏继续上课');
    }
  }

  function lockEscapeKey() {
    try {
      if (navigator.keyboard && typeof navigator.keyboard.lock === 'function') {
        navigator.keyboard.lock(['Escape']).catch(() => {});
      }
    } catch { /* ignore */ }
  }

  function unlockEscapeKey() {
    try {
      if (navigator.keyboard && typeof navigator.keyboard.unlock === 'function') {
        navigator.keyboard.unlock();
      }
    } catch { /* ignore */ }
  }

  function enterFullscreen() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        const p = el.requestFullscreen();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            fsWasEntered = true;
            lockEscapeKey();
            flushAwayDuration();
            renderUi();
            sendHeartbeat(true);
          }).catch(() => {});
        }
      } else {
        fsWasEntered = true;
        lockEscapeKey();
        renderUi();
      }
    } catch { /* ignore */ }
  }

  async function postViolation(kind, awaySec = 0, durationOnly = false) {
    const isSecurity = kind === 'dom_tamper' || kind === 'devtools_open' || kind === 'multi_tab' || kind === 'paste_attempt' || kind === 'ext_missing';
    if (!isStudent || !hasAnyActive(controls)) return;
    if (!isSecurity && (!controls.fullscreen || controls.blackout)) return;
    if (!durationOnly && !isSecurity && Date.now() - lastViolationPostedAt < 900) return;
    if (!durationOnly && !isSecurity) lastViolationPostedAt = Date.now();
    const pg = pageInfo();
    try {
      const res = await fetch('/api/focus/violation', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': readCookie('cs_crf'),
        },
        body: JSON.stringify({
          kind,
          awaySec: Math.max(0, Math.round(awaySec)),
          durationOnly,
          currentHash: pg.currentHash,
          currentLabel: pg.currentLabel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        handleState(data, { fromServer: true });
      }
    } catch { /* 断网时仍保持本地拦截 */ }
  }

  function flushAwayDuration() {
    if (!awayStartedAt) return;
    const sec = Math.max(0, Math.round((Date.now() - awayStartedAt) / 1000));
    awayStartedAt = 0;
    if (sec >= 1) postViolation('tab_hidden', sec, true);
  }

  function onViolation(kind) {
    if (!controls.fullscreen || controls.blackout) return;
    if (!awayStartedAt) awayStartedAt = Date.now();
    renderUi();
    postViolation(kind, 0, false);
  }

  function stopEvent(e) {
    if (e && e.cancelable) e.preventDefault();
    if (e) {
      e.stopImmediatePropagation();
      e.stopPropagation();
    }
    return false;
  }

  function bindGuards() {
    const CAPTURE = true;

    // 键盘拦截（独立断键盘 / 黑屏 / 冻结）与禁止粘贴快捷键
    const kbEvents = ['keydown', 'keyup', 'keypress', 'beforeinput', 'input', 'compositionstart', 'compositionupdate'];
    for (const ev of kbEvents) {
      window.addEventListener(ev, (e) => {
        // 管控激活时拦截开发者工具快捷键（F12 / Ctrl+Shift+I/J/C / Ctrl+U）
        if (ev === 'keydown' && hasAnyActive(controls)) {
          const k = String(e.key || '').toLowerCase();
          const devCombo = e.key === 'F12'
            || ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'i' || k === 'j' || k === 'c'))
            || (e.metaKey && e.altKey && (k === 'i' || k === 'j' || k === 'c'))
            || ((e.ctrlKey || e.metaKey) && !e.shiftKey && k === 'u');
          if (devCombo) {
            flashBar('课堂管控期间已禁用开发者工具');
            if (Date.now() - lastDevtoolsAt > 6000) {
              lastDevtoolsAt = Date.now();
              postViolation('devtools_open', 0, false);
            }
            return stopEvent(e);
          }
        }
        if (effKeyboard()) {
          if (ev === 'keydown' && e.key === 'F11' && controls.fullscreen) return stopEvent(e);
          return stopEvent(e);
        }
        if (controls.blockPaste) {
          if (ev === 'keydown' && ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v')) {
            flashBar('老师已开启「禁止粘贴代码」，请自己动手输入');
            if (Date.now() - lastPasteAttemptAt > 3000) {
              lastPasteAttemptAt = Date.now();
              postViolation('paste_attempt', 0, false);
            }
            return stopEvent(e);
          }
          if (ev === 'keydown' && e.shiftKey && e.key === 'Insert') {
            flashBar('老师已开启「禁止粘贴代码」，请自己动手输入');
            if (Date.now() - lastPasteAttemptAt > 3000) {
              lastPasteAttemptAt = Date.now();
              postViolation('paste_attempt', 0, false);
            }
            return stopEvent(e);
          }
          if (ev === 'beforeinput' && (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop')) {
            flashBar('老师已开启「禁止粘贴代码」，请自己动手输入');
            return stopEvent(e);
          }
        }
      }, CAPTURE);
    }

    // 鼠标拦截（独立断鼠标 / 黑屏 / 冻结；放行全屏门禁按钮防死锁）
    const ptrEvents = ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel', 'pointerdown', 'pointerup', 'touchstart'];
    for (const ev of ptrEvents) {
      window.addEventListener(ev, (e) => {
        if (!effMouse()) return;
        if (isFsGateInteractiveTarget(e.target)) return;
        return stopEvent(e);
      }, CAPTURE);
    }

    // 禁止粘贴 & 拖放
    for (const ev of ['paste', 'drop']) {
      window.addEventListener(ev, (e) => {
        if (effKeyboard() || controls.blockPaste) {
          if (controls.blockPaste && !effKeyboard()) {
            flashBar('老师已开启「禁止粘贴代码」，请自己动手输入');
          }
          return stopEvent(e);
        }
      }, CAPTURE);
    }

    // 锁页 / 禁用页面内新标签页
    window.addEventListener('click', (e) => {
      if (!controls.pinRoute && !controls.blackout && !controls.frozen) return;
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (controls.blackout || controls.frozen) return stopEvent(e);
      if (controls.pinRoute && href.startsWith('#/') && href !== controls.pinRoute) {
        flashBar(`老师已锁定当前页面：${controls.pinLabel || controls.pinRoute}`);
        return stopEvent(e);
      }
      if (controls.pinRoute && (a.target === '_blank' || e.ctrlKey || e.metaKey || e.button === 1)) {
        flashBar('老师已锁定当前页面，不能打开新标签页');
        return stopEvent(e);
      }
    }, CAPTURE);

    window.addEventListener('hashchange', () => {
      if (controls.pinRoute && location.hash !== controls.pinRoute) {
        applyPinRoute();
        return;
      }
      if (isStudent) sendHeartbeat(true);
    }, CAPTURE);

    window.addEventListener('popstate', () => {
      if (controls.pinRoute && location.hash !== controls.pinRoute) {
        applyPinRoute();
      }
    }, CAPTURE);

    window.addEventListener('beforeunload', (e) => {
      if (hasAnyActive(controls)) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    }, CAPTURE);

    // 强制全屏 & 防切屏违纪闭环
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement) {
        fsWasEntered = true;
        fsEnteredAt = Date.now();
        lockEscapeKey();
        flushAwayDuration();
      } else if (controls.fullscreen && !controls.blackout && fsWasEntered) {
        onViolation('exit_fullscreen');
      }
      renderUi();
      if (isStudent) sendHeartbeat(true);
    }, CAPTURE);

    document.addEventListener('visibilitychange', () => {
      if (!isStudent) return;
      if (document.hidden) {
        if (controls.fullscreen && !controls.blackout) onViolation('tab_hidden');
        // 无论是否开启管控，切走标签瞬间用 keepalive 上报给教师端实时跳秒
        sendHeartbeat(true, { keepalive: true, forceTabHidden: true });
      } else {
        flushAwayDuration();
        renderUi();
        sendHeartbeat(true, { forceTabHidden: false });
      }
    }, CAPTURE);

    window.addEventListener('blur', () => {
      if (!isStudent || document.hidden) return;
      if (controls.fullscreen && !controls.blackout && document.fullscreenElement) {
        onViolation('window_blur');
      }
    }, CAPTURE);

    window.addEventListener('focus', () => {
      if (!isStudent) return;
      flushAwayDuration();
      renderUi();
    }, CAPTURE);

    const origOpen = window.open;
    window.open = function focusLockedOpen() {
      if (controls.blackout || controls.frozen || controls.pinRoute || controls.fullscreen) {
        flashBar('课堂管控期间不能打开新窗口');
        return null;
      }
      return origOpen.apply(this, arguments);
    };
  }

  function connectSse() {
    if (es || !isStudent || settledRole || typeof EventSource === 'undefined') return;
    try {
      es = new EventSource('/api/focus/stream');
      es.addEventListener('state', (ev) => {
        esRetryMs = 2000;
        netDown = false;
        try {
          const data = JSON.parse(ev.data);
          handleState(data, { fromServer: true });
        } catch { /* ignore */ }
      });
      es.addEventListener('whitelist', (ev) => {
        try {
          const wl = JSON.parse(ev.data);
          latestWhitelist = wl;
          pushWhitelistToExt(wl);
        } catch { /* ignore */ }
      });
      es.addEventListener('bypass_revoked', () => {
        pushWhitelistToExt(latestWhitelist, { bypassRevoked: true });
        showToast('老师已收回你的 10 分钟临时放行');
      });
      es.onerror = () => {
        try { es.close(); } catch { /* ignore */ }
        es = null;
        if (!isStudent || settledRole) return;
        clearTimeout(esRetryTimer);
        esRetryTimer = setTimeout(connectSse, esRetryMs);
        esRetryMs = Math.min(15000, esRetryMs * 1.8);
      };
    } catch {
      es = null;
    }
  }

  function disconnectSse() {
    clearTimeout(esRetryTimer);
    if (es) {
      try { es.close(); } catch { /* ignore */ }
      es = null;
    }
  }

  async function sendHeartbeat(force = false, opts = {}) {
    if (settledRole) return;
    if (!readCookie('cs_crf')) {
      // 未登录页不发心跳，避免触发无意义的 401 控制台报错；登录后 cq:focus-resync 会立即唤醒
      isStudent = false;
      disconnectSse();
      return;
    }
    if (syncing && !opts.keepalive) return;
    if (!opts.keepalive) syncing = true;
    const pg = pageInfo();
    const tabHiddenNow = typeof opts.forceTabHidden === 'boolean' ? opts.forceTabHidden : Boolean(document.hidden);
    try {
      const res = await fetch('/api/focus/heartbeat', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        keepalive: Boolean(opts.keepalive),
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': readCookie('cs_crf'),
        },
        body: JSON.stringify({
          bootId: getBootId(),
          currentHash: pg.currentHash,
          currentLabel: pg.currentLabel,
          isFullscreen: Boolean(document.fullscreenElement),
          tabHidden: tabHiddenNow,
          isKiosk: detectKiosk(),
          hasExtension: isExtAlive(),
          extensionVersion: extVersion,
          force,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        isStudent = false;
        disconnectSse();
        handleState({ controls: EMPTY_CTRL(), expiresAt: null, lockVersion: '' }, { fromServer: false });
        return;
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.teacher) {
        settledRole = true;
        isStudent = false;
        disconnectSse();
        pushWhitelistToExt(null, { userRole: 'teacher' });
        handleState({ controls: EMPTY_CTRL(), expiresAt: null, lockVersion: '' }, { fromServer: false });
        return;
      }
      isStudent = true;
      netDown = false;
      handleState(data, { fromServer: true });
      connectSse();
    } catch {
      if (hasAnyActive(controls)) {
        netDown = true;
        renderUi();
      }
    } finally {
      if (!opts.keepalive) syncing = false;
    }
  }

  function reportTamper() {
    if (Date.now() - lastTamperAt < 4000) return;
    lastTamperAt = Date.now();
    postViolation('dom_tamper', 0, false);
  }

  function isElementHiddenByStyle(el, checkPointer = true) {
    if (!el || !document.body.contains(el) || el.hidden) return true;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    if (Number(cs.opacity) < 0.85) return true;
    if (checkPointer && cs.pointerEvents === 'none') return true;
    return false;
  }

  function verifyIntegrity() {
    if (selfMutating || !hasAnyActive(controls)) return;
    let tampered = false;
    const needFsGate = Boolean(controls.frozen || (controls.fullscreen && !document.fullscreenElement && !controls.blackout));
    const needBlackout = Boolean(controls.blackout && !controls.frozen);
    const needTrap = Boolean(effMouse() && !controls.blackout && !needFsGate);
    const needBar = Boolean(!controls.blackout && !controls.frozen && !needFsGate);

    if (needBlackout && isElementHiddenByStyle(blackoutEl, true)) tampered = true;
    if (needFsGate && isElementHiddenByStyle(fsGateEl, true)) tampered = true;
    if (needTrap && isElementHiddenByStyle(mouseTrapEl, true)) tampered = true;
    if (needBar && isElementHiddenByStyle(barEl, false)) tampered = true;

    if (tampered) {
      renderUi();
      reportTamper();
    }

    // 停靠式 DevTools 检测（仅在全屏模式下可靠判断，避免书签栏/侧边栏误报）
    if (
      isStudent
      && document.fullscreenElement
      && Date.now() - fsEnteredAt > 2000
      && (controls.fullscreen || controls.blackout || controls.frozen)
      && window.outerWidth > 0 && window.innerWidth > 0
    ) {
      const dw = Math.abs(window.outerWidth - window.innerWidth);
      const dh = Math.abs(window.outerHeight - window.innerHeight);
      if ((dw > 180 || dh > 180) && Date.now() - lastDevtoolsAt > 12000) {
        lastDevtoolsAt = Date.now();
        flashBar('检测到开发者工具窗口，已通知老师');
        postViolation('devtools_open', 0, false);
      }
    }
  }

  function initTabChannel() {
    if (tabChannel || typeof BroadcastChannel === 'undefined') return;
    try {
      tabChannel = new BroadcastChannel('cq:focus:tab');
      tabChannel.onmessage = (ev) => {
        const msg = ev && ev.data;
        if (!msg || msg.tabId === myTabId) return;
        if (msg.type === 'hello') {
          tabChannel.postMessage({ type: 'ack', tabId: myTabId });
        }
        if (isStudent && hasAnyActive(controls) && Date.now() - lastMultiTabAt > 10000) {
          lastMultiTabAt = Date.now();
          flashBar('检测到多开标签页，已实时通知老师');
          postViolation('multi_tab', 0, false);
        }
      };
      tabChannel.postMessage({ type: 'hello', tabId: myTabId });
    } catch {
      tabChannel = null;
    }
  }

  function boot() {
    if (location.pathname.endsWith('/admin.html')) return;
    ensureDom();
    bindGuards();

    // 先锁后校验：刷新瞬间先恢复本地状态，服务端响应为准
    const cached = readLocalState();
    if (cached) {
      controls = { ...EMPTY_CTRL(), ...cached.controls };
      expiresAt = cached.expiresAt || null;
      lockVersion = String(cached.lockVersion || '');
      violationCount = Number(cached.violationCount || 0);
      violationSec = Number(cached.violationSec || 0);
      renderUi();
    }

    // 监听 CodeMirror 动态挂载，实时同步只读 & 禁粘贴钩子
    if (typeof MutationObserver !== 'undefined') {
      cmObserver = new MutationObserver(() => {
        if (effKeyboard() || controls.blockPaste) syncCodeMirror();
      });
      cmObserver.observe(document.body, { childList: true, subtree: true });

      // DOM 自愈哨兵：监测遮罩节点被删除或被 F12 改样式
      guardObserver = new MutationObserver((mutations) => {
        if (selfMutating || !hasAnyActive(controls)) return;
        for (const m of mutations) {
          if (m.type === 'childList' && m.removedNodes && m.removedNodes.length) {
            for (const node of m.removedNodes) {
              if (node === blackoutEl || node === fsGateEl || node === mouseTrapEl || node === barEl) {
                renderUi();
                reportTamper();
                return;
              }
            }
          } else if (m.type === 'attributes') {
            if (m.target === blackoutEl || m.target === fsGateEl || m.target === mouseTrapEl || m.target === barEl) {
              verifyIntegrity();
              return;
            }
          }
        }
      });
      guardObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden', 'style', 'class'],
      });
    }

    window.addEventListener('message', (ev) => {
      if (ev.source !== window || ev.origin !== window.location.origin) return;
      const msg = ev.data;
      if (!msg || msg.source !== 'cq-ext' || msg.type !== 'cq:ext-pong') return;
      const wasAlive = isExtAlive();
      extVersion = String(msg.version || '1.0.0').slice(0, 24);
      extLastPongAt = Date.now();
      if (!wasAlive && (controls.requireExtension || isStudent)) {
        renderUi();
        sendHeartbeat(true);
      }
    });

    initTabChannel();
    integrityTimer = setInterval(verifyIntegrity, 1500);

    pingExt();
    sendHeartbeat(true);
    setTimeout(() => { pingExt(); sendHeartbeat(false); }, 600);
    setInterval(() => {
      pingExt();
      if (isStudent || !settledRole) sendHeartbeat(false);
    }, HEARTBEAT_MS);

    barTickTimer = setInterval(() => {
      if (barEl && !barEl.hidden && barExpEl) barExpEl.textContent = formatRemaining();
    }, 30000);

    window.addEventListener('online', () => {
      netDown = false;
      sendHeartbeat(true);
      connectSse();
    });
    window.addEventListener('cq:focus-resync', () => {
      settledRole = false;
      setTimeout(() => sendHeartbeat(true), 80);
    });

    window.CQFocusGuard = Object.freeze({
      get locked() { return hasAnyActive(controls); },
      get controls() { return Object.freeze({ ...controls }); },
      get violationCount() { return violationCount; },
      get frozen() { return controls.frozen; },
      get navSeq() { return navSeq; },
      sync: () => sendHeartbeat(true),
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
