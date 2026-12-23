/**
 * pulse.js —— ux-pulse 搭脉零号
 *
 * 交互：它伸三根手指搭在你手腕上（自绘细腕 + 三指，挂在 fab 左侧），
 * 键盘一响手指压 60ms；它按 5 秒滑动窗口算击键频率，在左侧小木牌上写脉象：
 * <1.2 脉迟 / 1.2–3.5 脉平 / >3.5 脉数 / >6 洪大；停手 3s 落回「脉平」并收指；
 * 连续 12s 无输入 → 「脉微欲绝」，它给自己搭脉摇头 0.5s。
 *
 * 挂载：fab 内装饰（overflow:visible + pointer-events:none）；关卡页 fab 隐藏时用 stage 迷你零号。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-pulse-css';

  var CSS = [
    '.ux-pulse-wrist{position:absolute;right:calc(100% + 2px);top:16px;width:56px;height:26px;pointer-events:none;}',
    '.ux-pulse-finger{transform-box:fill-box;transform-origin:50% 0%;transition:transform .06s ease-out;}',
    '.ux-pulse-tag{position:absolute;right:calc(100% + 2px);top:-15px;width:44px;height:17px;pointer-events:none;',
    '  display:grid;place-items:center;border:1px solid var(--line-2,#3d3475);background:var(--panel-2,#15122b);',
    '  font:700 10px/1 var(--font-mono,monospace);color:var(--amber,#ffd166);letter-spacing:.06em;',
    '  opacity:0;translate:3px 0;transition:opacity .25s,translate .25s;white-space:nowrap;}',
    '.ux-pulse-tag.is-on{opacity:1;translate:0 0;}',
    '.ux-pulse-tag.is-hot{color:var(--magenta,#ff2e97);border-color:var(--magenta,#ff2e97);}',
    '.ux-pulse-zz{animation:ux-pulse-shake .5s ease-in-out;}',
    '@keyframes ux-pulse-shake{0%{rotate:0}25%{rotate:-5deg}50%{rotate:4deg}75%{rotate:-2deg}100%{rotate:0}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var tagEl = null;
  var wristEl = null;
  var alive = false;
  var hits = [];
  var lastPaint = 0;
  var tIdle = 0;
  var tCalm = 0;
  var tHide = 0;

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 39h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
  }

  function wristSvg(c) {
    return '<svg class="ux-pulse-wrist" viewBox="0 0 56 26" aria-hidden="true">' +
      '<path d="M2 14h30" stroke="' + c.ink3 + '" stroke-width="3" stroke-linecap="round" opacity=".75"/>' +
      '<g class="ux-pulse-finger"><rect x="30" y="4" width="4" height="9" rx="2" fill="' + c.amber + '"/></g>' +
      '<g class="ux-pulse-finger"><rect x="37" y="3" width="4" height="10" rx="2" fill="' + c.amber + '"/></g>' +
      '<g class="ux-pulse-finger"><rect x="44" y="5" width="4" height="8" rx="2" fill="' + c.amber + '"/></g>' +
      '</svg>';
  }

  function buildHost() {
    var fab = document.querySelector('.tutor-fab');
    if (fab && fab.isConnected && fab.getBoundingClientRect().width > 2) {
      var prev = { pos: fab.style.position, ov: fab.style.overflow };
      fab.style.position = 'relative';
      fab.style.overflow = 'visible';
      HOST = { el: fab, mini: false, stage: null, prev: prev };
      return HOST;
    }
    var S = window.FXU.stage({ cls: 'ux-pulse-stage' });
    var box = window.FXU.el('div', 'ux-pulse-box');
    box.style.cssText = 'position:absolute;right:16px;bottom:16px;width:56px;height:56px;pointer-events:none;';
    box.innerHTML = miniZero(S.palette());
    S.add(box);
    HOST = { el: box, mini: true, stage: S, prev: null };
    return HOST;
  }

  function killHost() {
    if (!HOST) return;
    if (HOST.mini && HOST.stage) HOST.stage.destroy();
    else if (HOST.el && HOST.prev) {
      HOST.el.style.position = HOST.prev.pos;
      HOST.el.style.overflow = HOST.prev.ov;
    }
    HOST = null;
  }

  function clearNodes() {
    for (var i = 0; i < nodes.length; i += 1) {
      var n = nodes[i];
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    nodes = [];
    tagEl = wristEl = null;
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-pulse-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = wristSvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    wristEl = holder.querySelector('.ux-pulse-wrist');

    tagEl = window.FXU.el('div', 'ux-pulse-tag');
    tagEl.textContent = '脉平';
    HOST.el.appendChild(tagEl);
    nodes.push(tagEl);
  }

  function ensureHost() {
    var wantMini = document.body.classList.contains('is-level');
    if (HOST && HOST.mini === wantMini) return true;
    clearNodes();
    killHost();
    if (!buildHost()) return false;
    decorate();
    return true;
  }

  function rate() {
    var now = performance.now();
    var n = 0;
    for (var i = 0; i < hits.length; i += 1) if (now - hits[i] <= 5000) n += 1;
    return n / 5;
  }

  function label(r) {
    if (r > 6) return '洪大';
    if (r > 3.5) return '脉数';
    if (r >= 1.2) return '脉平';
    return '脉迟';
  }

  function paint(text, hot) {
    if (!tagEl) return;
    tagEl.textContent = text;
    tagEl.classList.add('is-on');
    tagEl.classList.toggle('is-hot', !!hot);
    clearTimeout(tHide);
    tHide = setTimeout(function () { if (tagEl) tagEl.classList.remove('is-on'); }, 1400);
  }

  function tapFingers() {
    if (!wristEl) return;
    var fs = wristEl.querySelectorAll('.ux-pulse-finger');
    for (var i = 0; i < fs.length; i += 1) fs[i].style.transform = 'scale(1,.55)';
    clearTimeout(tapFingers.t);
    tapFingers.t = setTimeout(function () {
      if (!wristEl) return;
      var g = wristEl.querySelectorAll('.ux-pulse-finger');
      for (var j = 0; j < g.length; j += 1) g[j].style.transform = '';
    }, 60);
  }

  function onKey(e) {
    if (!alive) return;
    if (e && (e.isComposing || e.keyCode === 229)) return;
    ensureHost();
    var now = performance.now();
    hits.push(now);
    while (hits.length > 80) hits.shift();
    tapFingers();

    if (now - lastPaint > 1000) {
      lastPaint = now;
      var r = rate();
      paint(label(r), r > 3.5);
    }

    clearTimeout(tIdle);
    tIdle = setTimeout(function () {
      if (!alive) return;
      paint('脉微欲绝', true);
      if (HOST && HOST.el) {
        HOST.el.classList.remove('ux-pulse-zz');
        void HOST.el.offsetWidth;
        HOST.el.classList.add('ux-pulse-zz');
        setTimeout(function () { if (HOST && HOST.el) HOST.el.classList.remove('ux-pulse-zz'); }, 520);
      }
    }, 12000);

    clearTimeout(tCalm);
    tCalm = setTimeout(function () {
      if (!alive) return;
      hits = [];
      paint('脉平', false);
    }, 3000);
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    U.styleOnce(STYLE_ID, CSS);
    alive = true;
    var tries = 0;
    (function wait() {
      if (!alive) return;
      if (document.querySelector('.tutor-fab')) { ensureHost(); return; }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', ensureHost);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', ensureHost);
    clearTimeout(tIdle);
    clearTimeout(tCalm);
    clearTimeout(tHide);
    clearTimeout(tapFingers.t);
    hits = [];
    clearNodes();
    killHost();
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-pulse', {
    name: '搭脉零号',
    note: '它给你搭脉：敲得越急，牌上越写「脉数」',
    icon: '脈'
  }, { mount: mount, unmount: unmount });
})();
