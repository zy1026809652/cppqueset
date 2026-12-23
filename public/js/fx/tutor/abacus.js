/**
 * abacus.js —— ux-abacus 算盘珠子
 *
 * 交互：每得一分它拨一颗算珠。监听 cq:points-changed 读当前积分（#user-points / .cz-balance），
 * 和上一次比对出 Δ：零号腰侧的 5 档小算盘直接把「总分的末五位」拨出来
 * （>5 拨上珠、余数拨下珠），每颗错 90ms 拨动，同时「+Δ」漂浮 1.2s；
 * 兑换花分（Δ<0）时珠子往上倒拨一下再合上算盘。商城面板开着时不展开，免得两处数字打架。
 *
 * 挂载：算盘挂在 fab 左侧（fab 内装饰，pointer-events:none），关卡页用 stage 迷你零号兜底。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-abacus-css';
  var COLS = 5;

  var CSS = [
    '.ux-abacus-frame{position:absolute;right:calc(100% + 4px);bottom:1px;width:92px;height:52px;pointer-events:none;',
    '  opacity:0;translate:6px 0;transition:opacity .25s,translate .25s;transform-origin:100% 50%;',
    '  animation:ux-abacus-sway 3.4s ease-in-out infinite;}',
    '.ux-abacus-frame.is-on{opacity:1;translate:0 0;}',
    '@keyframes ux-abacus-sway{0%,100%{rotate:0deg}50%{rotate:-2deg}}',
    '.ux-abacus-bead{transition:translate .16s ease-out;}',
    '.ux-abacus-bead.is-up{translate:0 5px;}',
    '.ux-abacus-bead.is-down{translate:0 -4px;}',
    '.ux-abacus-delta{position:absolute;right:calc(100% + 8px);bottom:34px;pointer-events:none;',
    '  font:700 12px/1 var(--font-mono,monospace);color:var(--ok,#05ffa1);opacity:0;white-space:nowrap;',
    '  text-shadow:0 0 8px rgba(5,255,161,.5);}',
    '.ux-abacus-delta.is-on{animation:ux-abacus-float 1.2s ease-out forwards;}',
    '@keyframes ux-abacus-float{0%{opacity:0;translate:0 4px}25%{opacity:1}100%{opacity:0;translate:0 -18px}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var frameEl = null;
  var deltaEl = null;
  var alive = false;
  var prevPoints = null;
  var beads = [];      // [{ node, kind:'up'|'low', col }]
  var obs = null;

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 40h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
  }

  function abacusSvg(c) {
    var out = ['<svg class="ux-abacus-frame" viewBox="0 0 92 52" aria-hidden="true">'];
    out.push('<rect x="1" y="1" width="90" height="50" fill="' + c.panel2 + '" stroke="' + c.line + '" stroke-width="1.4"/>');
    out.push('<path d="M1 17h90" stroke="' + c.line + '" stroke-width="1.2"/>');
    for (var i = 0; i < COLS; i += 1) {
      var x = 10 + i * 17;
      out.push('<path d="M' + x + ' 3v46" stroke="' + c.ink3 + '" stroke-width="1.4" opacity=".85"/>');
      out.push('<g class="ux-abacus-bead ux-abacus-up" data-col="' + i + '" data-kind="up">' +
        '<rect x="' + (x - 5.5) + '" y="6" width="11" height="7" rx="2.5" fill="' + c.amber + '"/></g>');
      for (var j = 0; j < 4; j += 1) {
        out.push('<g class="ux-abacus-bead ux-abacus-low" data-col="' + i + '" data-kind="low" data-order="' + j + '">' +
          '<rect x="' + (x - 5.5) + '" y="' + (22 + j * 7) + '" width="11" height="6" rx="2.5" fill="' + c.cyan + '" opacity=".9"/></g>');
      }
    }
    out.push('</svg>');
    return out.join('');
  }

  function buildHost() {
    var fab = document.querySelector('.tutor .tutor-fab');
    if (fab && fab.isConnected && fab.getBoundingClientRect().width > 2) {
      var prev = { pos: fab.style.position, ov: fab.style.overflow };
      fab.style.position = 'relative';
      fab.style.overflow = 'visible';
      HOST = { el: fab, mini: false, stage: null, prev: prev };
      return HOST;
    }
    var S = window.FXU.stage({ cls: 'ux-abacus-stage' });
    var box = window.FXU.el('div', 'ux-abacus-box');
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
    frameEl = deltaEl = null;
    beads = [];
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-abacus-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = abacusSvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    frameEl = holder.querySelector('.ux-abacus-frame');

    beads = [];
    var all = holder.querySelectorAll('.ux-abacus-bead');
    for (var i = 0; i < all.length; i += 1) {
      beads.push({
        node: all[i],
        kind: all[i].getAttribute('data-kind'),
        col: Number(all[i].getAttribute('data-col'))
      });
    }

    deltaEl = window.FXU.el('div', 'ux-abacus-delta');
    HOST.el.appendChild(deltaEl);
    nodes.push(deltaEl);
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

  function readPoints() {
    var shop = document.getElementById('shop-balance');
    if (shop) {
      var sn = parseInt(String(shop.textContent).replace(/[^\d]/g, ''), 10);
      if (!isNaN(sn)) return sn;
    }
    var el = document.getElementById('user-points') || document.querySelector('.cz-balance');
    if (!el) return null;
    var n = parseInt(String(el.textContent).replace(/[^\d]/g, ''), 10);
    return isNaN(n) ? null : n;
  }

  function czOpen() {
    var cz = document.querySelector('.cz');
    if (!cz) return false;
    return cz.classList.contains('is-open') || cz.getAttribute('aria-hidden') === 'false';
  }

  /* 把 pad 后的 5 位数字拨出来：上珠管 5，下珠管 1 */
  function apply(digits) {
    for (var i = 0; i < beads.length; i += 1) {
      var b = beads[i];
      var d = digits[b.col] || 0;
      var on;
      if (b.kind === 'up') {
        on = d >= 5;
      } else {
        var order = Number(b.node.getAttribute('data-order'));
        on = order < (d % 5);
      }
      b.node.classList.toggle('is-up', b.kind === 'up' && on);
      b.node.classList.toggle('is-down', b.kind === 'low' && on);
      b.node.style.transitionDelay = (b.col * 90) + 'ms';
    }
  }

  function digitsOf(n) {
    var s = String(Math.max(0, Math.abs(n)));
    s = s.slice(-COLS);
    while (s.length < COLS) s = '0' + s;
    return s.split('').map(Number);
  }

  function show() {
    if (!frameEl) return;
    frameEl.classList.add('is-on');
  }

  function float(delta) {
    if (!deltaEl) return;
    deltaEl.textContent = (delta > 0 ? '+' : '') + delta;
    deltaEl.style.color = delta > 0 ? '' : 'var(--magenta,#ff2e97)';
    deltaEl.classList.remove('is-on');
    void deltaEl.offsetWidth;
    deltaEl.classList.add('is-on');
  }

  function onPoints() {
    if (!alive) return;
    var n = readPoints();
    if (n === null) return;
    ensureHost();
    if (czOpen()) { prevPoints = n; return; }

    var delta = prevPoints === null ? 0 : n - prevPoints;
    prevPoints = n;
    if (!frameEl) return;

    if (delta === 0) return;
    if (Math.abs(delta) > 12) {
      show();
      float(delta);
      apply(digitsOf(n));
      return;
    }
    show();
    float(delta);
    apply(digitsOf(n));
    clearTimeout(onPoints.t);
    onPoints.t = setTimeout(function () {
      if (frameEl && delta < 0) frameEl.classList.remove('is-on');
    }, 2600);
  }

  /* 顶栏积分是 cq:points-changed 之后异步重拉的，事件那一刻读到的还是旧值，
     所以再盯一眼顶栏数字的文本变化（真实 DOM 信号，不是定时器轮询）。 */
  function watchPoints() {
    var target = document.querySelector('.user-chip') || document.getElementById('shop-balance') || document.getElementById('user-points');
    if (!target) return false;
    if (obs) obs.disconnect();
    obs = new MutationObserver(function () { onPoints(); });
    try { obs.observe(target, { childList: true, subtree: true, characterData: true }); }
    catch (e) { obs = null; return false; }
    return true;
  }

  function onPointsEvt() {
    if (!alive) return;
    onPoints();                     // 立刻试一次（有些加分路径会同步写顶栏）
    watchPoints();                  // 顶栏还没更新时，靠文本变化补上
    clearTimeout(onPoints.d);
    onPoints.d = setTimeout(onPoints, 1200);   // 兜底一次，不循环
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    U.styleOnce(STYLE_ID, CSS);
    alive = true;
    var tries = 0;
    (function wait() {
      if (!alive) return;
      if (document.body.classList.contains('is-level') || document.querySelector('.tutor .tutor-fab')) {
        ensureHost();
        prevPoints = readPoints();
        watchPoints();
        return;
      }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    window.addEventListener('cq:points-changed', onPointsEvt);
    window.addEventListener('hashchange', ensureHost);
  }

  function unmount() {
    alive = false;
    window.removeEventListener('cq:points-changed', onPointsEvt);
    window.removeEventListener('hashchange', ensureHost);
    clearTimeout(onPoints.t);
    clearTimeout(onPoints.d);
    if (obs) { obs.disconnect(); obs = null; }
    clearNodes();
    killHost();
    prevPoints = null;
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-abacus', {
    name: '算盘珠子',
    note: '每得一分它拨一颗算珠，把「+N」算给你看',
    icon: '珠'
  }, { mount: mount, unmount: unmount });
})();
