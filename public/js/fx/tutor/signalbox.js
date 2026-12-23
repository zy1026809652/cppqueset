/**
 * signalbox.js —— ux-signalbox 信号楼
 *
 * 交互：window 的 offline / online 事件（挂载时先看 navigator.onLine 补一次）。
 *       断网 → 零号举红牌左右摆、fab 描边转琥珀；页面里 3–12 个「要联网」的元素
 *       （.btn / .level-card / #user-points）filter:grayscale(1) + opacity .55，
 *       并各加 1px 虚线边表示「此刻不可用」（**只做视觉，绝不真 disable**）。
 *       恢复 → 逐块错 50ms 去灰并配一次绿色 box-shadow 闪，零号换绿牌敲两下，2s 后收牌。
 *       离线 8s 未恢复 → 红牌缩成角落常驻小点，元素保持灰。
 * 还原：每块的原 filter/opacity/outline 全量存下，恢复时写回；unmount 强制全量还原。
 */
(function () {
  'use strict';
  if (!window.FX || !window.FXU) return;

  var S = null;
  var mini = null;
  var alive = false;
  var poll = 0;
  var obs = null;

  var grays = [];     // { el, filter, opacity, outline, offset } 原值
  var grayed = false;
  var flag = null;    // 信号牌元素
  var dotTimer = 0;
  var closeTimer = 0;
  var flashTimers = [];

  var AMBER = 'rgba(255,190,80,.85)';
  var OKGREEN = 'rgba(60,220,140,.85)';

  var CSS = [
    '.ux-sgb-mini{position:absolute;right:16px;bottom:16px;width:56px;height:56px;',
    '  border:2px solid var(--cyan,#00f0ff);background:var(--panel,#0f0d1e);',
    '  box-shadow:3px 3px 0 0 rgba(0,0,0,.35);display:block;pointer-events:none;}',
    '.ux-sgb-mini>i{position:absolute;width:8px;height:12px;background:var(--cyan,#00f0ff);',
    '  box-shadow:0 0 8px var(--cyan,#00f0ff);}',
    '.ux-sgb-mini>i:nth-child(1){left:15px;top:22px;}',
    '.ux-sgb-mini>i:nth-child(2){left:33px;top:22px;}',

    /* 让信号牌能贴到 fab 内侧；overflow 必须放出来 */
    '.tutor-fab.ux-sgb-fab{position:relative;overflow:visible;}',

    /* 信号牌：旗杆 + 旗面 */
    '.ux-sgb-flag{position:absolute;right:-16px;top:-34px;width:2px;height:38px;',
    '  background:#8b8ba0;pointer-events:none;opacity:0;',
    '  animation:ux-sgb-in .25s ease-out forwards;transition:translate .3s,scale .3s;}',
    '@keyframes ux-sgb-in{from{opacity:0;translate:0 -8px}to{opacity:1;translate:0 0}}',
    '.ux-sgb-flag>b{position:absolute;left:2px;top:2px;display:block;width:22px;height:13px;',
    '  background:#e2454f;transform-origin:0 50%;box-shadow:0 0 6px rgba(226,69,79,.55);}',
    '.ux-sgb-flag>b::after{content:"";position:absolute;inset:0;background:rgba(255,255,255,.22);',
    '  clip-path:polygon(0 0,100% 0,78% 50%,100% 100%,0 100%);}',
    '.ux-sgb-flag.is-off>b{animation:ux-sgb-wave 1.1s ease-in-out infinite;}',
    '@keyframes ux-sgb-wave{0%,100%{rotate:0}25%{rotate:-9deg}75%{rotate:9deg}}',
    '.ux-sgb-flag.is-on>b{background:#3adc8c;box-shadow:0 0 6px rgba(58,220,140,.6);}',
    '.ux-sgb-flag.is-on{animation:ux-sgb-in .25s ease-out forwards,ux-sgb-knock .34s ease-in-out 2;}',
    '@keyframes ux-sgb-knock{0%,100%{rotate:0}40%{rotate:-6deg}70%{rotate:5deg}}',
    '.ux-sgb-flag.is-dot{translate:16px 40px;scale:.22;}',
    '.ux-sgb-flag.is-dot>b{animation:none;}'
  ].join('\n');

  function fabBox() {
    var f = document.querySelector('.tutor-fab');
    if (!f) return null;
    var r = f.getBoundingClientRect();
    return r.width > 24 ? { el: f, box: r } : null;
  }

  function ensureMini() {
    if (mini || !S) return;
    mini = document.createElement('div');
    mini.className = 'ux-sgb-mini';
    mini.innerHTML = '<i></i><i></i>';
    S.add(mini);
  }

  function syncHost() {
    if (!alive) return;
    if (!fabBox()) {
      ensureMini();
      if (mini) mini.style.display = '';
      if (flag && flag.parentNode && flag.parentNode !== mini) {
        if (flag.parentNode.removeChild) flag.parentNode.removeChild(flag);
        mini.appendChild(flag);
      }
    } else if (mini) {
      mini.style.display = 'none';
      var fb = fabBox();
      if (fb && flag && flag.parentNode !== fb.el) {
        if (flag.parentNode) flag.parentNode.removeChild(flag);
        fb.el.classList.add('ux-sgb-fab');
        fb.el.appendChild(flag);
      }
    }
  }

  function holder() {
    var f = fabBox();
    if (f) { f.el.classList.add('ux-sgb-fab'); return f.el; }
    if (mini) return mini;
    return null;
  }

  /* ── 信号牌 ───────────────────────────────────────────── */
  function raise(kind) {
    var host = holder();
    if (!host) return;
    if (!flag) {
      flag = document.createElement('div');
      flag.className = 'ux-sgb-flag';
      flag.innerHTML = '<b></b>';
    }
    if (flag.parentNode !== host) {
      if (flag.parentNode) flag.parentNode.removeChild(flag);
      host.appendChild(flag);
    }
    flag.className = 'ux-sgb-flag ' + (kind === 'on' ? 'is-on' : 'is-off');
    if (dotTimer) { clearTimeout(dotTimer); dotTimer = 0; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = 0; }
  }

  function shrinkToDot() {
    if (!flag) return;
    flag.classList.remove('is-off');
    flag.classList.add('is-dot');
  }

  function dropFlag(delay) {
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      closeTimer = 0;
      if (flag && flag.parentNode) flag.parentNode.removeChild(flag);
      flag = null;
    }, delay);
  }

  /* ── 熄灯（只视觉降级）──────────────────────────────────── */
  function netTargets() {
    var out = [];
    var seen = [];
    function push(el) {
      if (!el || !el.isConnected || seen.indexOf(el) >= 0) return;
      if (el.closest('.cz') || el.closest('.tutor') || el.closest('.fxu-stage')) return;
      seen.push(el);
      out.push(el);
    }
    var pts = document.querySelector('#user-points');
    push(pts);
    var btn = document.querySelectorAll('#view .btn');
    for (var i = 0; i < btn.length && out.length < 12; i += 1) {
      if (btn[i].closest('.topbar')) continue;
      push(btn[i]);
    }
    var cards = document.querySelectorAll('.level-card');
    for (var j = 0; j < cards.length && out.length < 12; j += 1) push(cards[j]);
    /* 至少凑到 3 个：拿 #view 里的大块兜底 */
    if (out.length < 3) {
      var panels = document.querySelectorAll('#view .panel');
      for (var k = 0; k < panels.length && out.length < 3; k += 1) push(panels[k]);
    }
    return out.slice(0, 12);
  }

  function grayOn() {
    if (grayed) return;
    grayed = true;
    var list = netTargets();
    grays = [];
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      grays.push({
        el: el,
        filter: el.style.getPropertyValue('filter'),
        fpri: el.style.getPropertyPriority('filter'),
        opacity: el.style.getPropertyValue('opacity'),
        opri: el.style.getPropertyPriority('opacity'),
        outline: el.style.getPropertyValue('outline'),
        orpri: el.style.getPropertyPriority('outline'),
        offset: el.style.getPropertyValue('outline-offset'),
        offpri: el.style.getPropertyPriority('outline-offset')
      });
      try {
        var f = el.style.getPropertyValue('filter');
        el.style.setProperty('filter', (f ? f + ' ' : '') + 'grayscale(1)');
        el.style.setProperty('opacity', '.55');
        el.style.setProperty('outline', '1px dashed ' + AMBER);
        el.style.setProperty('outline-offset', '3px');
      } catch (e) { /* 忽略 */ }
    }
  }

  function restoreOne(rec) {
    if (!rec || !rec.el || !rec.el.isConnected) return;
    try {
      if (rec.filter) rec.el.style.setProperty('filter', rec.filter, rec.fpri);
      else rec.el.style.removeProperty('filter');
      if (rec.opacity) rec.el.style.setProperty('opacity', rec.opacity, rec.opri);
      else rec.el.style.removeProperty('opacity');
      if (rec.outline) rec.el.style.setProperty('outline', rec.outline, rec.orpri);
      else rec.el.style.removeProperty('outline');
      if (rec.offset) rec.el.style.setProperty('outline-offset', rec.offset, rec.offpri);
      else rec.el.style.removeProperty('outline-offset');
    } catch (e) { /* 忽略 */ }
  }

  function flashGreen(el) {
    if (!el || !el.isConnected) return;
    var old = el.style.getPropertyValue('box-shadow');
    var pri = el.style.getPropertyPriority('box-shadow');
    try { el.style.setProperty('box-shadow', '0 0 0 2px ' + OKGREEN + ', 0 0 12px rgba(58,220,140,.35)', pri); } catch (e) { return; }
    var id = setTimeout(function () {
      if (!el.isConnected) return;
      try {
        if (old) el.style.setProperty('box-shadow', old, pri);
        else el.style.removeProperty('box-shadow');
      } catch (e) { /* 忽略 */ }
    }, 700);
    flashTimers.push(id);
  }

  function grayOff() {
    if (!grayed) return;
    grayed = false;
    var list = grays;
    grays = [];
    for (var i = 0; i < list.length; i += 1) {
      (function (rec, idx) {
        var id = setTimeout(function () {
          restoreOne(rec);
          flashGreen(rec.el);
        }, idx * 50);
        flashTimers.push(id);
      })(list[i], i);
    }
  }

  function clearFlashTimers() {
    while (flashTimers.length) clearTimeout(flashTimers.pop());
  }

  /* ── 主交互 ───────────────────────────────────────────── */
  function goOffline() {
    if (!alive || !S) return;
    if (!document.getElementById('ux-sgb-css')) {
      var st = document.createElement('style');
      st.id = 'ux-sgb-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    syncHost();
    raise('off');
    grayOn();
    if (dotTimer) clearTimeout(dotTimer);
    dotTimer = setTimeout(function () { dotTimer = 0; shrinkToDot(); }, 8000);
  }

  function goOnline() {
    if (!alive) return;
    syncHost();
    if (!grayed) return;          // 本来就在线，不用表演
    grayOff();
    raise('on');
    dropFlag(2000);
  }

  function onOff() { goOffline(); }
  function onOn() { goOnline(); }

  function mount() {
    if (!window.FXU || window.FXU.reduced()) return;

    S = window.FXU.stage({ cls: 'ux-sgb-stage' });
    var st = document.createElement('style');
    st.id = 'ux-sgb-css';
    st.textContent = CSS;
    document.head.appendChild(st);

    alive = true;
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);

    var tries = 0;
    poll = setInterval(function () {
      tries += 1;
      syncHost();
      if ((fabBox() && tries > 2) || tries > 24) { clearInterval(poll); poll = 0; }
    }, 150);
    syncHost();

    obs = new MutationObserver(function () { syncHost(); });
    try { obs.observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* 忽略 */ }

    /* 打开页面时就已经断网 */
    if (navigator.onLine === false) goOffline();
  }

  function unmount() {
    alive = false;
    if (poll) { clearInterval(poll); poll = 0; }
    if (dotTimer) { clearTimeout(dotTimer); dotTimer = 0; }
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = 0; }
    clearFlashTimers();
    if (obs) { obs.disconnect(); obs = null; }
    window.removeEventListener('offline', onOff);
    window.removeEventListener('online', onOn);

    /* 强制全量还原 */
    for (var i = 0; i < grays.length; i += 1) restoreOne(grays[i]);
    grays = [];
    grayed = false;

    if (flag && flag.parentNode) flag.parentNode.removeChild(flag);
    flag = null;

    var f = document.querySelector('.tutor-fab');
    if (f) f.classList.remove('ux-sgb-fab');
    var st = document.getElementById('ux-sgb-css');
    if (st) st.remove();
    if (S) { S.destroy(); S = null; }
    mini = null;
  }

  window.FX.register('tutor', 'ux-signalbox', {
    name: '信号楼',
    note: '网一断它就举红牌，要靠网络的按钮先熄灯',
    icon: '⚑'
  }, { mount: mount, unmount: unmount });
})();
