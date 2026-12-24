/**
 * static.js —— ux-static 静电炸毛
 *
 * 交互：鼠标擦着零号飞快划过（离 fab 中心 <90px 且单帧位移 >40px）→ 被静电吸得炸毛：
 * 耳朵甩起、整只抖一下，同时画 2–3 道青色折线电弧闪 0.12s，0.8s 弹性落回。
 * 同一秒最多触发 2 次；光标离开 180px 立即清场。
 *
 * 挂载：电弧画在 FXU.stage 的固定 canvas 上（会伸出 fab 之外）；
 * 关卡页 fab 隐藏时用 stage 迷你零号兜底（电弧照画）。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-static-css';
  var CW = 240;
  var CH = 200;

  var CSS = [
    '.ux-static-wrap{position:fixed;right:0;bottom:0;width:' + CW + 'px;height:' + CH + 'px;',
    '  pointer-events:none;z-index:46;contain:strict;}',
    '.ux-static-cv{position:absolute;left:0;top:0;pointer-events:none;}',
    '.ux-static-zap{animation:ux-static-buzz .8s cubic-bezier(.2,1.6,.4,1);}',
    '@keyframes ux-static-buzz{',
    '  0%{rotate:0deg;scale:1}',
    '  12%{rotate:-3.4deg;scale:1.05}',
    '  30%{rotate:2.6deg;scale:1.02}',
    '  52%{rotate:-1.4deg;scale:1.01}',
    '  74%{rotate:.8deg;scale:1}',
    '  100%{rotate:0deg;scale:1}}',
    '.ux-static-zap .tf-ear-l{rotate:-26deg;}',
    '.ux-static-zap .tf-ear-r{rotate:26deg;}',
    '.ux-static-zap .tf-mark{rotate:-18deg;translate:0 -2px;}'
  ].join('\n');

  var HOST = null;
  var nodes = [];
  var S = null;
  var cv = null;
  var cvp = null;
  var alive = false;
  var lastX = 0;
  var lastY = 0;
  var lastT = 0;
  var lastMove = 0;
  var zapTimes = [];
  var arcT = 0;
  var arcs = [];
  var raf = 0;
  var centerCache = null;
  var centerAt = 0;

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
      var prev = { pos: fab.style.position, ov: fab.style.overflow };
      fab.style.position = 'relative';
      fab.style.overflow = 'visible';
      HOST = { el: fab, mini: false, stage: null, prev: prev };
      return HOST;
    }
    var St = window.FXU.stage({ cls: 'ux-static-stage' });
    var box = window.FXU.el('div', 'ux-static-box');
    box.style.cssText = 'position:absolute;right:16px;bottom:16px;width:56px;height:56px;pointer-events:none;';
    box.innerHTML = miniZero(St.palette());
    St.add(box);
    HOST = { el: box, mini: true, stage: St, prev: null };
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
  }

  function ensureHost() {
    var wantMini = document.body.classList.contains('is-level');
    if (HOST && HOST.mini === wantMini) return true;
    killHost();
    return !!buildHost();
  }

  function ensureLayer() {
    if (S) return;
    U.styleOnce(STYLE_ID, CSS);
    S = window.FXU.stage({ cls: 'ux-static-arcs', z: 46 });
    var wrap = window.FXU.el('div', 'ux-static-wrap');
    cv = window.FXU.el('canvas', 'ux-static-cv');
    var dpr = U.dpr ? U.dpr() : Math.min(1.35, window.devicePixelRatio || 1);
    cv.width = Math.round(CW * dpr);
    cv.height = Math.round(CH * dpr);
    cv.style.width = CW + 'px';
    cv.style.height = CH + 'px';
    cvp = cv.getContext('2d');
    cvp.setTransform(dpr, 0, 0, dpr, 0, 0);
    wrap.appendChild(cv);
    S.add(wrap);
  }

  function hostCenter(now) {
    if (!HOST || !HOST.el) return null;
    if (centerCache && now && now - centerAt < 600) return centerCache;
    var r = HOST.el.getBoundingClientRect();
    if (!r.width) return null;
    centerAt = now || performance.now();
    centerCache = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r };
    return centerCache;
  }

  function drawArcs(ts) {
    if (!cvp) return;
    var c = S.palette();
    cvp.clearRect(0, 0, CW, CH);
    var left = window.innerWidth - CW;
    var top = window.innerHeight - CH;
    var k = Math.max(0, 1 - (ts - arcT) / 130);
    if (k <= 0) { arcs = []; raf = 0; cvp.clearRect(0, 0, CW, CH); return; }
    cvp.lineCap = 'round';
    cvp.lineJoin = 'round';
    cvp.strokeStyle = c.cyan;
    // 双层柔光电弧替代 shadowBlur=6（零逐弧模糊）
    for (var i = 0; i < arcs.length; i += 1) {
      var a = arcs[i];
      cvp.beginPath();
      cvp.moveTo(a[0].x - left, a[0].y - top);
      for (var j = 1; j < a.length; j += 1) cvp.lineTo(a[j].x - left, a[j].y - top);
      cvp.globalAlpha = k * 0.28;
      cvp.lineWidth = 5;
      cvp.stroke();
      cvp.globalAlpha = k;
      cvp.lineWidth = 1.5;
      cvp.stroke();
    }
    cvp.globalAlpha = 1;
    raf = requestAnimationFrame(drawArcs);
  }

  function zap() {
    ensureLayer();
    var c = hostCenter();
    if (!c) return;
    var n = 2 + Math.round(Math.random());
    arcs = [];
    for (var i = 0; i < n; i += 1) {
      var ang = Math.random() * Math.PI * 2;
      var r0 = 26;
      var pts = [{ x: c.x + Math.cos(ang) * r0, y: c.y + Math.sin(ang) * r0 }];
      for (var s = 1; s <= 4; s += 1) {
        var rr = r0 + s * (6 + Math.random() * 5);
        var aa = ang + (Math.random() - 0.5) * 0.8;
        pts.push({ x: c.x + Math.cos(aa) * rr, y: c.y + Math.sin(aa) * rr });
      }
      arcs.push(pts);
    }
    arcT = performance.now();
    if (!raf) raf = requestAnimationFrame(drawArcs);

    if (HOST && HOST.el) {
      HOST.el.classList.remove('ux-static-zap');
      void HOST.el.offsetWidth;
      HOST.el.classList.add('ux-static-zap');
      clearTimeout(zap.t);
      zap.t = setTimeout(function () {
        if (HOST && HOST.el) HOST.el.classList.remove('ux-static-zap');
      }, 820);
    }
  }

  function onMove(e) {
    if (!alive) return;
    var now = performance.now();
    if (now - lastMove < 40) return;        // 节流 40ms
    lastMove = now;
    var dx = e.clientX - lastX;
    var dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    var disp = Math.sqrt(dx * dx + dy * dy);
    if (!lastT) { lastT = now; return; }
    lastT = now;

    ensureHost();
    var c = hostCenter(now);
    if (!c) return;
    var d = Math.sqrt((e.clientX - c.x) * (e.clientX - c.x) + (e.clientY - c.y) * (e.clientY - c.y));

    if (d > 180) {                       // 离开就清场
      if (cvp) cvp.clearRect(0, 0, CW, CH);
      arcs = [];
      return;
    }
    if (d < 90 && disp > 40) {
      while (zapTimes.length && now - zapTimes[0] > 1000) zapTimes.shift();
      if (zapTimes.length >= 2) return;
      zapTimes.push(now);
      zap();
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
      if (document.querySelector('.tutor .tutor-fab')) { ensureHost(); return; }
      tries += 1;
      if (tries > 40) return;
      setTimeout(wait, 120);
    })();
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('hashchange', ensureHost);
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('hashchange', ensureHost);
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(zap.t);
    arcs = [];
    zapTimes = [];
    if (HOST && HOST.el) HOST.el.classList.remove('ux-static-zap');
    clearNodes();
    killHost();
    if (S) { S.destroy(); S = null; }
    cv = cvp = null;
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-static', {
    name: '静电炸毛',
    note: '鼠标飞快擦过它就炸毛，噼啪冒几道电弧',
    icon: 'ϟ'
  }, { mount: mount, unmount: unmount });
})();
