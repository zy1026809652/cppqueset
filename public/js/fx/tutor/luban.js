/**
 * luban.js —— ux-luban 鲁班锁
 *
 * 交互：判题一过（AC / 全部通过），它「咔哒」把六柱鲁班锁拆开又合上 —— 那是它给你放的解锁音；
 * cq:points-changed 带来加分也算过关。六件依次抽出散开 26px（每件错 40ms），0.3s 后回插合拢，
 * 合拢瞬间零号弹 scale 1.14，掉三粒木屑。整套 1.1s 后销毁。
 * 同一关重复 AC 只做「只拆不合」的半套（sessionStorage 记）。
 *
 * 挂载：锁体 76×68 向上越出 fab（overflow:visible + pointer-events:none）；
 * 关卡页 fab 隐藏 → 用 FXU.stage 自绘 56px 迷你零号，否则通过的那一下看不见。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-luban-css';

  var CSS = [
    '.ux-luban-lock{position:absolute;right:-8px;bottom:calc(100% + 2px);width:76px;height:68px;',
    '  pointer-events:none;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35));}',
    '.ux-luban-b{transition:transform .18s cubic-bezier(.2,1.4,.4,1);}',
    '.ux-luban-lock.is-out .ux-luban-b1{transform:translate(-26px,0);}',
    '.ux-luban-lock.is-out .ux-luban-b2{transform:translate(26px,0);}',
    '.ux-luban-lock.is-out .ux-luban-b3{transform:translate(-26px,0);}',
    '.ux-luban-lock.is-out .ux-luban-b4{transform:translate(0,-26px);}',
    '.ux-luban-lock.is-out .ux-luban-b5{transform:translate(0,26px);}',
    '.ux-luban-lock.is-out .ux-luban-b6{transform:translate(0,-26px);}',
    '.ux-luban-lock .ux-luban-b2{transition-delay:.04s}.ux-luban-lock .ux-luban-b3{transition-delay:.08s}',
    '.ux-luban-lock .ux-luban-b4{transition-delay:.12s}.ux-luban-lock .ux-luban-b5{transition-delay:.16s}',
    '.ux-luban-lock .ux-luban-b6{transition-delay:.2s}',
    '.ux-luban-dust{position:absolute;right:16px;bottom:4px;width:5px;height:5px;background:#c98a5b;',
    '  pointer-events:none;opacity:0;}',
    '.ux-luban-dust.is-on{animation:ux-luban-fall .7s ease-in forwards;}',
    '@keyframes ux-luban-fall{0%{opacity:.9;translate:0 0}100%{opacity:0;translate:-14px 26px}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var lockEl = null;
  var alive = false;
  var obs = null;
  var throttle = 0;
  var lastSig = '';
  var lastAt = 0;
  var pointsSeen = null;
  var timers = [];

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 40h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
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
    var S = window.FXU.stage({ cls: 'ux-luban-stage' });
    var box = window.FXU.el('div', 'ux-luban-box');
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
      HOST.el.style.transition = HOST.prev.tr;
      HOST.el.style.scale = '';
    }
    HOST = null;
  }

  function clearNodes() {
    for (var i = 0; i < nodes.length; i += 1) {
      var n = nodes[i];
      if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    nodes = [];
    lockEl = null;
  }

  function lockSvg(c) {
    var wood = '#c98a5b';
    var dk = '#8a5a33';
    var out = ['<svg class="ux-luban-lock" viewBox="0 0 76 68" aria-hidden="true">'];
    var rows = [[22, 'b1'], [33, 'b2'], [46, 'b3']];
    for (var i = 0; i < rows.length; i += 1) {
      out.push('<g class="ux-luban-b ' + rows[i][1] + '"><rect x="6" y="' + rows[i][0] + '" width="64" height="7" rx="1.5" ' +
        'fill="' + wood + '" stroke="' + dk + '" stroke-width="1"/></g>');
    }
    var cols = [[24, 'b4'], [36, 'b5'], [48, 'b6']];
    for (var j = 0; j < cols.length; j += 1) {
      out.push('<g class="ux-luban-b ' + cols[j][1] + '"><rect x="' + cols[j][0] + '" y="12" width="7" height="44" rx="1.5" ' +
        'fill="' + wood + '" stroke="' + dk + '" stroke-width="1" opacity=".92"/></g>');
    }
    out.push('</svg>');
    return out.join('');
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-luban-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = lockSvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    lockEl = holder.querySelector('.ux-luban-lock');
    if (lockEl) lockEl.style.opacity = '0';

    if (!HOST.mini) HOST.el.style.transition = 'transform .12s, box-shadow .12s, scale .18s ease-out';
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

  function see(key) {
    try {
      if (sessionStorage.getItem(key)) return true;
      sessionStorage.setItem(key, '1');
    } catch (e) { return false; }
    return false;
  }

  function dust() {
    if (!HOST) return;
    for (var i = 0; i < 3; i += 1) {
      (function (k) {
        var d = window.FXU.el('div', 'ux-luban-dust');
        d.style.right = (10 + k * 12) + 'px';
        HOST.el.appendChild(d);
        nodes.push(d);
        setTimeout(function () { d.classList.add('is-on'); }, 260 + k * 60);
        setTimeout(function () {
          if (d.parentNode) d.parentNode.removeChild(d);
          var ix = nodes.indexOf(d);
          if (ix >= 0) nodes.splice(ix, 1);
        }, 1400);
      })(i);
    }
  }

  function pop() {
    if (!HOST) return;
    HOST.el.style.scale = '1.14';
    var t = setTimeout(function () { if (HOST) HOST.el.style.scale = ''; }, 180);
    timers.push(t);
  }

  function play(full) {
    ensureHost();
    if (!lockEl) return;
    lockEl.style.opacity = '1';
    lockEl.classList.remove('is-out');
    void lockEl.offsetWidth;
    lockEl.classList.add('is-out');

    if (full) {
      timers.push(setTimeout(function () {
        if (lockEl) lockEl.classList.remove('is-out');
        pop();
        dust();
      }, 320));
    }
    timers.push(setTimeout(function () {
      if (lockEl) lockEl.style.opacity = '0';
    }, 1100));
  }

  function playOnce() {
    var key = 'cq:luban:' + (location.hash || '#/');
    var seen = see(key);
    play(!seen);
  }

  function readPass() {
    var box = document.querySelector('#view [data-result]');
    if (!box) return null;
    var r = box.querySelector('.result');
    if (!r) return null;
    var num = r.querySelector('.verdict-num');
    var cap = r.querySelector('.verdict-cap');
    if (!num || !cap) return null;          // 评测中：没有 verdict-num，直接跳过
    var capText = cap.textContent || '';
    var sig = capText + '|' + (num.textContent || '');
    var pass = !num.classList.contains('is-zero') && !num.classList.contains('is-partial') && /通过/.test(capText);
    return { pass: pass, sig: sig };
  }

  function check() {
    if (!alive) return;
    var v = readPass();
    if (!v) return;
    var now = performance.now();
    if (v.sig === lastSig && now - lastAt < 1200) return;
    lastSig = v.sig;
    lastAt = now;
    if (v.pass) playOnce();
  }

  function onPoints() {
    if (!alive) return;
    var el = document.getElementById('shop-balance') || document.getElementById('user-points') || document.querySelector('.cz-balance');
    if (!el) return;                       // 没读数就不乱播，避免挂载瞬间空放
    var n = parseInt(String(el.textContent).replace(/[^\d-]/g, ''), 10);
    if (isNaN(n)) return;
    if (pointsSeen !== null && n > pointsSeen) playOnce();
    pointsSeen = n;
  }

  /* 顶栏数字是判题之后异步重拉的：事件当下读到的还是旧值，稍后再核一次。 */
  function onPointsEvt() {
    if (!alive) return;
    onPoints();
    clearTimeout(onPoints.d);
    onPoints.d = setTimeout(onPoints, 1200);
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
        return;
      }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();

    obs = new MutationObserver(function () {
      if (!document.body.classList.contains('is-level') || throttle) return;
      throttle = setTimeout(function () { throttle = 0; check(); }, 600);
    });
    var view = document.querySelector('#view') || document.body;
    try { obs.observe(view, { childList: true, subtree: true }); }
    catch (e) { /* 忽略 */ }

    window.addEventListener('cq:points-changed', onPointsEvt);
    window.addEventListener('hashchange', onRoute);
    onPoints();
  }

  function onRoute() {
    ensureHost();
    lastSig = '';
  }

  function unmount() {
    alive = false;
    if (obs) { obs.disconnect(); obs = null; }
    clearTimeout(throttle);
    for (var i = 0; i < timers.length; i += 1) clearTimeout(timers[i]);
    timers = [];
    window.removeEventListener('cq:points-changed', onPointsEvt);
    clearTimeout(onPoints.d);
    window.removeEventListener('hashchange', onRoute);
    clearNodes();
    killHost();
    lastSig = '';
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-luban', {
    name: '鲁班锁',
    note: '判题一过它就咔哒拆开又合上六柱锁，还掉木屑',
    icon: '榫'
  }, { mount: mount, unmount: unmount });
})();
