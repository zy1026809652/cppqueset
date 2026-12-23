/**
 * kintsugi.js —— ux-kintsugi 金缮零号
 *
 * 交互：编译挂了它碎给你看，再用一条金线把自己粘回去 —— 裂了就补，不藏。
 * MutationObserver 盯 #view 里的判题结果（[data-result] .result）：首次失败把脸用 clip-path
 * 切成 3 块、向两侧错开 3px，0.5s 后沿裂缝描一条金线（dashoffset 60→0），0.45s 内合回，
 * 金线留 8s 淡出。连续 3 次失败 → 三道金线；攒够金线后再成功 → 全亮一次、崩成两颗小金星落地。
 *
 * 挂载：脸的自绘副本（不是改 .tutor-face）挂在 fab 内；关卡页 fab 是 display:none，
 * 必须用 FXU.stage 自绘 56px 迷你零号贴右下原位，否则最关键的反应看不见。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-kintsugi-css';

  var CSS = [
    '.ux-kintsugi-skin{position:absolute;inset:0;pointer-events:none;overflow:visible;}',
    '.ux-kintsugi-p{position:absolute;inset:0;transition:translate .22s ease-out;',
    '  animation:ux-kintsugi-breathe 4.2s ease-in-out infinite;}',
    '.ux-kintsugi-skin.is-open .ux-kintsugi-p1{translate:-3px 0;}',
    '.ux-kintsugi-skin.is-open .ux-kintsugi-p3{translate:3px 0;}',
    '.ux-kintsugi-skin.is-open .ux-kintsugi-p2{translate:0 2px;}',
    '@keyframes ux-kintsugi-breathe{0%,100%{scale:1}50%{scale:1.012}}',
    '.ux-kintsugi-gold{position:absolute;inset:0;pointer-events:none;overflow:visible;}',
    '.ux-kintsugi-gold path{fill:none;stroke:#ffd166;stroke-linecap:round;stroke-linejoin:round;',
    '  stroke-dasharray:60;stroke-dashoffset:60;transition:stroke-dashoffset .5s ease-out,opacity .9s;}',
    '.ux-kintsugi-gold.is-drawn path{stroke-dashoffset:0;}',
    '.ux-kintsugi-gold.is-fade{opacity:0;}',
    '.ux-kintsugi-star{position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4px 0 0 -4px;',
    '  pointer-events:none;opacity:0;}',
    '.ux-kintsugi-star.is-on{animation:ux-kintsugi-drop .85s ease-in forwards;}',
    '@keyframes ux-kintsugi-drop{0%{opacity:1;translate:0 0;scale:1}100%{opacity:0;translate:10px 44px;scale:.4}}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var skinEl = null;
  var goldEl = null;
  var alive = false;
  var obs = null;
  var rafTimer = 0;
  var fails = 0;
  var lastSig = '';
  var lastAt = 0;
  var tRun = 0;
  var tDraw = 0;
  var tClose = 0;
  var tFade = 0;

  function miniZero(c) {
    return '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true" style="position:absolute;inset:0">' +
      '<rect x="0" y="0" width="56" height="56" fill="' + c.panel + '"/>' +
      '<rect x="1.5" y="1.5" width="53" height="53" fill="none" stroke="' + c.cyan + '" stroke-width="2"/>' +
      '<rect x="15" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<rect x="34" y="20" width="7" height="12" fill="' + c.cyan + '"/>' +
      '<path d="M18 40h20" stroke="' + c.line + '" stroke-width="2"/></svg>';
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
    var S = window.FXU.stage({ cls: 'ux-kintsugi-stage' });
    var box = window.FXU.el('div', 'ux-kintsugi-box');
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
    skinEl = goldEl = null;
  }

  var CLIPS = [
    'polygon(0 0,36% 0,42% 33%,32% 66%,40% 100%,0 100%)',
    'polygon(36% 0,68% 0,62% 26%,72% 55%,62% 78%,68% 100%,40% 100%,32% 66%,42% 33%)',
    'polygon(68% 0,100% 0,100% 100%,68% 100%,62% 78%,72% 55%,62% 26%)'
  ];

  function decorate() {
    if (!HOST) return;
    var c = window.FXU.palette();
    skinEl = window.FXU.el('div', 'ux-kintsugi-skin');
    for (var i = 0; i < 3; i += 1) {
      var p = window.FXU.el('i', 'ux-kintsugi-p ux-kintsugi-p' + (i + 1));
      p.style.clipPath = CLIPS[i];
      p.style.webkitClipPath = CLIPS[i];
      p.innerHTML = miniZero(c);
      skinEl.appendChild(p);
    }
    HOST.el.appendChild(skinEl);
    nodes.push(skinEl);

    goldEl = window.FXU.el('div', 'ux-kintsugi-gold');
    goldEl.innerHTML = '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' +
      '<path data-k="1" d="M20 0L23.5 18L18 37L22 56" stroke-width="1.6"/>' +
      '<path data-k="2" d="M38 0L34.7 15L40 31L34.7 44L38 56" stroke-width="2.2"/>' +
      '<path data-k="3" d="M6 24L26 31L48 22" stroke-width="2.6"/>' +
      '</svg>';
    HOST.el.appendChild(goldEl);
    nodes.push(goldEl);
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

  function arms() {
    if (!goldEl) return [];
    return goldEl.querySelectorAll('path');
  }

  /* 每次失败：裂开 → 描金 → 合回 → 留 8s */
  function crack() {
    ensureHost();
    if (!skinEl || !goldEl) return;
    fails += 1;
    var lines = Math.min(3, Math.max(1, fails));
    var ps = arms();
    for (var i = 0; i < ps.length; i += 1) {
      ps[i].style.display = i < lines ? '' : 'none';
    }
    goldEl.classList.remove('is-fade');
    goldEl.classList.remove('is-drawn');
    skinEl.classList.add('is-open');

    clearTimeout(tDraw);
    tDraw = setTimeout(function () {
      if (goldEl) goldEl.classList.add('is-drawn');
    }, 500);

    clearTimeout(tClose);
    tClose = setTimeout(function () {
      if (skinEl) skinEl.classList.remove('is-open');
    }, 950);

    clearTimeout(tFade);
    tFade = setTimeout(function () {
      if (goldEl) goldEl.classList.add('is-fade');
    }, 8000);
  }

  function sparkle() {
    ensureHost();
    if (!HOST) return;
    var ps = arms();
    if (ps.length) {
      for (var i = 0; i < ps.length; i += 1) {
        ps[i].style.display = '';
        ps[i].style.strokeWidth = '3';
      }
      if (goldEl) {
        goldEl.classList.remove('is-fade');
        goldEl.classList.add('is-drawn');
      }
    }
    for (var s = 0; s < 2; s += 1) {
      (function (idx) {
        var star = window.FXU.el('div', 'ux-kintsugi-star');
        star.innerHTML = '<svg viewBox="0 0 10 10" width="9" height="9"><path d="M5 0l1.4 3.3L10 3.8 7.4 6.2 8.1 10 5 8.1 1.9 10l.7-3.8L0 3.8l3.6-.5z" fill="#ffd166"/></svg>';
        star.style.left = (idx ? 62 : 38) + '%';
        HOST.el.appendChild(star);
        nodes.push(star);
        setTimeout(function () { star.classList.add('is-on'); }, 40 * idx);
        setTimeout(function () {
          if (star.parentNode) star.parentNode.removeChild(star);
          var k = nodes.indexOf(star);
          if (k >= 0) nodes.splice(k, 1);
        }, 1400);
      })(s);
    }
    setTimeout(function () {
      var ps2 = arms();
      for (var j = 0; j < ps2.length; j += 1) ps2[j].style.strokeWidth = '';
      if (goldEl) goldEl.classList.add('is-fade');
      fails = 0;
    }, 1200);
  }

  function readVerdict() {
    var box = document.querySelector('#view [data-result]');
    if (!box) return null;
    var r = box.querySelector('.result');
    if (!r) return null;
    var num = r.querySelector('.verdict-num');
    var cap = r.querySelector('.verdict-cap');
    if (!num || !cap) return null;          // 评测中（轨道动画）没有 verdict-num，不算判题结果
    var capText = cap.textContent || '';
    var sig = capText + '|' + (num.textContent || '');
    if (!sig.replace(/[|\s]/g, '')) return null;
    var pass = !num.classList.contains('is-zero') && !num.classList.contains('is-partial') && /通过/.test(capText);
    return { pass: pass, sig: sig };
  }

  function check() {
    if (!alive) return;
    var v = readVerdict();
    if (!v) return;
    var now = performance.now();
    if (v.sig === lastSig && now - lastAt < 1200) return;   // 同一份结果不连刷；重交同错再裂一次
    lastSig = v.sig;
    lastAt = now;
    if (v.pass) {
      if (fails >= 3) sparkle();
      else if (goldEl) goldEl.classList.add('is-fade');
    } else {
      crack();
    }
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
      if (rafTimer) return;
      rafTimer = setTimeout(function () {
        rafTimer = 0;
        check();
      }, 800);
    });
    var view = document.querySelector('#view') || document.body;
    try { obs.observe(view, { childList: true, subtree: true, characterData: true }); }
    catch (e) { /* 忽略 */ }

    window.addEventListener('hashchange', onRoute);
  }

  function onRoute() {
    ensureHost();
    lastSig = '';
    fails = 0;
    if (goldEl) goldEl.classList.add('is-fade');
  }

  function unmount() {
    alive = false;
    if (obs) { obs.disconnect(); obs = null; }
    window.removeEventListener('hashchange', onRoute);
    clearTimeout(rafTimer);
    clearTimeout(tDraw);
    clearTimeout(tClose);
    clearTimeout(tFade);
    clearTimeout(tRun);
    clearNodes();
    killHost();
    fails = 0;
    lastSig = '';
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-kintsugi', {
    name: '金缮零号',
    note: '编译挂了它碎给你看，再用一条金线把自己粘回去',
    icon: '金'
  }, { mount: mount, unmount: unmount });
})();
