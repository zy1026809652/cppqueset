/**
 * newton.js —— ux-newton 牛顿摆
 *
 * 交互：你一滚页面（含 .cm-scroller 内部滚动），零号左侧的五球牛顿摆就甩起来；
 * 摆角按指数阻尼 τ≈2.4s 衰减，动量在两端相位交替交换；滚动方向决定先左先右。
 * 停滚 6s 摆架折叠收起；连续快速上下抖 3 次 → 满幅摆动 + 一圈冲击环。
 *
 * 挂载：摆架 78×58 贴在 fab 左侧（fab 内装饰，overflow:visible + pointer-events:none）；
 * 关卡页 fab 隐藏时用 FXU.stage 的迷你零号兜底。scroll 一律 passive，绝不改 scrollTop。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-newton-css';

  var CSS = [
    '.ux-newton-rig{position:absolute;right:calc(100% + 3px);bottom:2px;width:78px;height:58px;pointer-events:none;',
    '  transform-origin:100% 50%;transition:scale .4s ease-in,opacity .4s ease-in;}',
    '.ux-newton-rig.is-folded{scale:.1 .1;opacity:0;}',
    '.ux-newton-arm{transform-origin:0 0;}',
    '.ux-newton-ring{position:absolute;right:calc(100% + 3px);bottom:2px;width:78px;height:58px;pointer-events:none;',
    '  border:2px solid var(--amber,#ffd166);border-radius:50%;opacity:0;}',
    '.ux-newton-ring.is-on{animation:ux-newton-ring .5s ease-out;}',
    '@keyframes ux-newton-ring{0%{opacity:.7;scale:.35 .35}100%{opacity:0;scale:1.6 1.6}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var rigEl = null;
  var arms = [];
  var ringEl = null;
  var alive = false;
  var raf = 0;
  var amp = 0;
  var phase = 0;
  var lastT = 0;
  var lastScroll = 0;
  var lastScrollT = 0;
  var lastDir = 0;
  var revs = [];
  var idleT = 0;

  var W_ANGLE = 2 * Math.PI / 1.15;   // 摆动周期 1.15s

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="' + c.panel + '" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 40h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
  }

  function rigSvg(c) {
    var out = ['<svg class="ux-newton-rig" viewBox="0 0 78 58" aria-hidden="true">'];
    out.push('<path d="M6 6h66M12 6v6M66 6v6" stroke="' + c.ink3 + '" stroke-width="1.6" opacity=".8"/>');
    var xs = [12, 25, 38, 51, 64];
    for (var i = 0; i < xs.length; i += 1) {
      out.push('<g transform="translate(' + xs[i] + ',10)"><g class="ux-newton-arm">' +
        '<path d="M0 0v34" stroke="' + c.ink3 + '" stroke-width="1"/>' +
        '<circle cx="0" cy="38" r="6" fill="' + (i === 0 || i === 4 ? c.amber : c.cyan) + '" opacity=".92"/>' +
        '</g></g>');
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
    var S = window.FXU.stage({ cls: 'ux-newton-stage' });
    var box = window.FXU.el('div', 'ux-newton-box');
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
    rigEl = ringEl = null;
    arms = [];
  }

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    var holder = window.FXU.el('div', 'ux-newton-holder');
    holder.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    holder.innerHTML = rigSvg(c);
    HOST.el.appendChild(holder);
    nodes.push(holder);
    rigEl = holder.querySelector('.ux-newton-rig');
    arms = holder.querySelectorAll('.ux-newton-arm');

    ringEl = window.FXU.el('div', 'ux-newton-ring');
    HOST.el.appendChild(ringEl);
    nodes.push(ringEl);
    if (rigEl) rigEl.classList.add('is-folded');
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

  function paint() {
    if (!arms.length) return;
    var L = Math.max(0, Math.cos(phase)) * amp;
    var R = Math.max(0, -Math.cos(phase)) * amp;
    arms[0].style.transform = 'rotate(' + (-L).toFixed(2) + 'deg)';
    arms[4].style.transform = 'rotate(' + R.toFixed(2) + 'deg)';
  }

  function tick(now) {
    if (!alive) return;
    var dt = lastT ? Math.min(48, now - lastT) : 16;
    lastT = now;
    amp *= Math.exp(-dt / 2400);
    phase += W_ANGLE * (dt / 1000);
    paint();
    if (amp < 0.35) {
      amp = 0;
      paint();
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function kick(v, dir) {
    if (!alive) return;
    ensureHost();
    if (rigEl) rigEl.classList.remove('is-folded');
    var add = Math.min(26, Math.abs(v) * 26);
    amp = Math.min(40, amp + add + 3);
    phase = dir > 0 ? 0 : Math.PI;      // 先左先右
    lastT = 0;
    if (!raf) raf = requestAnimationFrame(tick);

    /* 连续快速上下抖三次 → 满幅 + 冲击环 */
    var now = performance.now();
    if (dir !== lastDir) {
      lastDir = dir;
      revs.push(now);
      while (revs.length && now - revs[0] > 900) revs.shift();
      if (revs.length >= 3) {
        revs = [];
        amp = 42;
        if (ringEl) {
          ringEl.classList.remove('is-on');
          void ringEl.offsetWidth;
          ringEl.classList.add('is-on');
        }
      }
    }

    clearTimeout(idleT);
    idleT = setTimeout(function () {
      if (rigEl) rigEl.classList.add('is-folded');
    }, 6000);
  }

  function onScroll(e) {
    if (!alive) return;
    var t = e.target;
    var pos;
    try {
      if (t && t.nodeType === 1 && typeof t.scrollTop === 'number' && t !== document.documentElement && t !== document.body) {
        pos = t.scrollTop;
      } else {
        pos = window.scrollY || document.documentElement.scrollTop || 0;
      }
    } catch (err) { return; }
    var now = performance.now();
    var dt = Math.max(8, now - (lastScrollT || now - 16));
    var dv = pos - (lastScroll || 0);
    lastScroll = pos;
    lastScrollT = now;
    if (!dv) return;
    kick(dv / dt, dv > 0 ? 1 : -1);
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    U.styleOnce(STYLE_ID, CSS);
    alive = true;
    var tries = 0;
    (function wait() {
      if (!alive) return;
      if (document.querySelector('.tutor .tutor-fab')) { ensureHost(); return; }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('hashchange', ensureHost);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('scroll', onScroll, { capture: true });
    window.removeEventListener('hashchange', ensureHost);
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(idleT);
    clearNodes();
    killHost();
    amp = 0;
    phase = 0;
    lastT = 0;
    revs = [];
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-newton', {
    name: '牛顿摆',
    note: '你滚页面它就甩起五球摆，按阻尼老老实实衰减给你看',
    icon: '⟳'
  }, { mount: mount, unmount: unmount });
})();
