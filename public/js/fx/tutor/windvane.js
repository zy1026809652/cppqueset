/**
 * windvane.js —— ux-windvane 风向标
 *
 * 交互：鼠标就是风。pointermove 的速度向量 → 0–12 级风速与风向角；
 * 零号头顶的自绘风向标以 0.16s 线性补间追风向，风速越大尾羽抖得越凶，
 * fab 用 rotate 长写属性被吹得侧倾（最多 ±8°）。停手 1.5s → 风速归零，箭头缓动找北，零号站直。
 *
 * 挂载：风向标挂在 fab 内（overflow:visible + pointer-events:none，最高超出 52px）；
 * 关卡页 fab 隐藏时用 FXU.stage 的 56px 迷你零号兜底。只改 rotate/transform 长写，不碰 fab:hover 的 transform。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-windvane-css';

  var CSS = [
    '.ux-windvane-vane{position:absolute;right:2px;bottom:calc(100% + 1px);width:44px;height:54px;pointer-events:none;',
    '  filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));}',
    '.ux-windvane-rot{transform-box:fill-box;transform-origin:50% 88%;transition:transform .16s linear;}',
    '.ux-windvane-lv{position:absolute;right:calc(100% + 4px);top:2px;padding:1px 4px;pointer-events:none;',
    '  border:1px solid var(--line-2,#3d3475);background:var(--panel-2,#15122b);',
    '  font:700 9px/1.2 var(--font-mono,monospace);color:var(--cyan,#00f0ff);opacity:0;transition:opacity .2s;white-space:nowrap;}',
    '.ux-windvane-lv.is-on{opacity:.92;}',
    '.ux-windvane-calm{animation:ux-windvane-sway 3s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 88%;}',
    '@keyframes ux-windvane-sway{0%,100%{rotate:0deg}50%{rotate:2deg}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var rotEl = null;
  var lvEl = null;
  var alive = false;
  var lastX = 0;
  var lastY = 0;
  var lastT = 0;
  var angle = 0;
  var lastMove = 0;
  var idleT = 0;
  var moveT = 0;
  var lastLvText = '';
  var lastTilt = 0;
  var lastAngQ = -9999;

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 40h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
  }

  function vaneSvg(c) {
    return '<svg class="ux-windvane-vane" viewBox="0 0 44 54" aria-hidden="true">' +
      '<path d="M22 50V14" stroke="' + c.ink3 + '" stroke-width="2" stroke-linecap="round"/>' +
      '<g class="ux-windvane-calm"><g class="ux-windvane-rot">' +
      '<path d="M22 8l7 9H15z" fill="' + c.cyan + '"/>' +
      '<path d="M22 17v7" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<path d="M22 24l-9 6M22 24l9 6" stroke="' + c.amber + '" stroke-width="2" stroke-linecap="round"/>' +
      '</g></g>' +
      '<circle cx="22" cy="50" r="2.2" fill="' + c.line + '"/></svg>';
  }

  function buildHost() {
    var fab = document.querySelector('.tutor .tutor-fab');
    if (fab && fab.isConnected && fab.getBoundingClientRect().width > 2) {
      var prev = { pos: fab.style.position, ov: fab.style.overflow, tr: fab.style.transition };
      fab.style.position = 'relative';
      fab.style.overflow = 'visible';
      HOST = { el: fab, mini: false, stage: null, prev: prev };
      return HOST;
    }
    var S = window.FXU.stage({ cls: 'ux-windvane-stage' });
    var box = window.FXU.el('div', 'ux-windvane-box');
    box.style.cssText = 'position:absolute;right:16px;bottom:16px;width:56px;height:56px;pointer-events:none;';
    box.innerHTML = miniZero(S.palette());
    S.add(box);
    HOST = { el: box, mini: true, stage: S, prev: null };
    return HOST;
  }

  function killHost() {
    if (!HOST) return;
    if (HOST.mini && HOST.stage) {
      HOST.stage.destroy();
    } else if (HOST.el && HOST.prev) {
      HOST.el.style.position = HOST.prev.pos;
      HOST.el.style.overflow = HOST.prev.ov;
      HOST.el.style.transition = HOST.prev.tr;
      HOST.el.style.rotate = '';
    }
    HOST = null;
  }

  function clearNodes() {
    for (var i = 0; i < nodes.length; i += 1) {
      var n = nodes[i];
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    nodes = [];
    rotEl = lvEl = null;
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-windvane-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = vaneSvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    rotEl = holder.querySelector('.ux-windvane-rot');

    lvEl = window.FXU.el('div', 'ux-windvane-lv');
    HOST.el.appendChild(lvEl);
    nodes.push(lvEl);

    if (!HOST.mini) {
      HOST.el.style.transition = 'transform .12s, box-shadow .12s, rotate .2s ease-out';
    }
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

  function applyAngle(deg) {
    var q = Math.round(deg / 3) * 3;
    if (q === lastAngQ) return;
    lastAngQ = q;
    angle = q;
    if (rotEl) rotEl.style.transform = 'rotate(' + q + 'deg)';
  }

  function tilt(deg) {
    if (!HOST) return;
    var q = Math.round(deg * 2) / 2;
    if (q === lastTilt) return;
    lastTilt = q;
    HOST.el.style.rotate = q ? q + 'deg' : '';
  }

  function calm() {
    if (!alive) return;
    applyAngle(0);
    tilt(0);
    if (lvEl) lvEl.classList.remove('is-on');
  }

  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    if (!lastT) { lastX = e.clientX; lastY = e.clientY; lastT = now; return; }
    var dt = now - lastT;
    if (dt < 75) return;                              // 节流 75ms，消除 250Hz 原始 pointermove 触发 235 次布局
    var dx = e.clientX - lastX;
    var dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    lastT = now;
    var v = Math.sqrt(dx * dx + dy * dy) / dt * 1000;   // px/s
    lastMove = now;
    ensureHost();

    if (v < 30) return;
    var dir = Math.atan2(dy, dx) * 180 / Math.PI;
    applyAngle(dir + 90);
    var lv = Math.min(12, Math.round(v / 150));
    tilt((dx >= 0 ? 1 : -1) * Math.min(8, lv * 0.9));

    if (lvEl) {
      var txt = lv + ' 级 ' + Math.round(v / 10) + 'm/s';
      if (txt !== lastLvText) {
        lastLvText = txt;
        lvEl.textContent = txt;
      }
      lvEl.classList.add('is-on');
    }

    clearTimeout(idleT);
    idleT = setTimeout(calm, 1500);
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    U.styleOnce(STYLE_ID, CSS);
    alive = true;
    var tries = 0;
    (function wait() {
      if (!alive) return;
      if (document.querySelector('.tutor .tutor-fab')) { ensureHost(); calm(); return; }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('hashchange', ensureHost);
    window.addEventListener('blur', calm);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('hashchange', ensureHost);
    window.removeEventListener('blur', calm);
    clearTimeout(idleT);
    clearTimeout(moveT);
    clearNodes();
    killHost();
    lastT = 0;
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-windvane', {
    name: '风向标',
    note: '鼠标是风：甩得越快风标转得越猛，零号被吹得侧倾',
    icon: '⇗'
  }, { mount: mount, unmount: unmount });
})();
