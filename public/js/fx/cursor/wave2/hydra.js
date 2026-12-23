/**
 * hydra.js —— 分裂
 *
 * 点谁，谁就分裂：原件轻轻一跳，原地弹出一对半透明小副本，
 * 一边旋转一边朝左右两个方向跑开、缩小、消失，
 * 同时留下两圈水波纹。超过 10 个副本就自动节流，避免连点卡死。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var COOLDOWN = 110;
  var MAX_LIVE = 10;
  var CSS = [
    '.fxc-hy-clone{position:fixed;margin:0 !important;transform-origin:50% 50%;pointer-events:none !important;',
    'overflow:hidden;will-change:transform,opacity;z-index:3;box-shadow:0 10px 30px rgba(255,46,151,.28);}',
    '.fxc-hy-ring{position:absolute;left:0;top:0;border-radius:50%;border:1.5px solid rgba(255,120,190,.75);',
    'box-shadow:0 0 18px rgba(255,46,151,.45);will-change:transform,opacity;}',
    '.fxc-hy-spark{position:absolute;left:0;top:0;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;',
    'background:#ff9ecb;box-shadow:0 0 8px #ff2e97;}',
  ].join('');

  var layer = null;
  var alive = false;
  var live = 0;
  var last = 0;
  var rings = [];
  var raf = 0;
  var t0 = 0;

  function ringAt(x, y, delay) {
    var r = document.createElement('i');
    r.className = 'fxc-hy-ring';
    r.style.width = '18px';
    r.style.height = '18px';
    r.style.margin = '-9px 0 0 -9px';
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    layer.appendChild(r);
    rings.push({ el: r, x: x, y: y, born: performance.now() + delay });

    var a = r.animate([
      { transform: 'scale(.3)', opacity: 0.9 },
      { transform: 'scale(5.6)', opacity: 0 },
    ], { duration: 720, delay: delay, easing: 'cubic-bezier(.16,.72,.28,1)' });
    a.onfinish = function () {
      U.kill(r);
      var i = rings.indexOf(r);
      if (i >= 0) rings.splice(i, 1);
    };
  }

  function sparks(x, y) {
    for (var i = 0; i < 6; i += 1) {
      var s = document.createElement('i');
      s.className = 'fxc-hy-spark';
      s.style.left = x + 'px';
      s.style.top = y + 'px';
      layer.appendChild(s);
      var ang = U.rand(0, Math.PI * 2);
      var dist = U.rand(18, 54);
      var a = s.animate([
        { transform: 'translate3d(0,0,0) scale(.4)', opacity: 0.2 },
        { transform: 'translate3d(' + (Math.cos(ang) * dist) + 'px,' + (Math.sin(ang) * dist) + 'px,0) scale(1)', opacity: 1, offset: 0.3 },
        { transform: 'translate3d(' + (Math.cos(ang) * dist * 1.8) + 'px,' + (Math.sin(ang) * dist * 1.8 + 26) + 'px,0) scale(.5)', opacity: 0 },
      ], { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(.2,.6,.4,1)' });
      (function (node) {
        a.onfinish = function () { U.kill(node); };
      }(s));
    }
  }

  function split(el, x, y) {
    var rect = el.getBoundingClientRect();
    if (rect.width < 26 || rect.height < 18) return;
    if (rect.width > 720 || rect.height > 520) return;
    var cs = getComputedStyle(el);
    var radius = cs.borderRadius;

    // 原件被点了一下：轻微弹跳，不改内联样式，WAAPI 结束后自动还原
    try {
      el.animate([
        { transform: 'scale(1)' },
        { transform: 'scale(1.045)', offset: 0.28 },
        { transform: 'scale(.99)', offset: 0.62 },
        { transform: 'scale(1)' },
      ], { duration: 380, easing: 'cubic-bezier(.3,1.4,.4,1)' });
    } catch (err) { /* 老浏览器忽略 */ }

    for (var side = 0; side < 2; side += 1) {
      var node = el.cloneNode(true);
      node.removeAttribute('id');
      var inner = node.querySelectorAll('[id]');
      for (var i = 0; i < inner.length; i += 1) inner[i].removeAttribute('id');
      node.className = node.className + ' fxc-hy-clone';
      node.style.left = rect.left + 'px';
      node.style.top = rect.top + 'px';
      node.style.width = rect.width + 'px';
      node.style.height = rect.height + 'px';
      node.style.borderRadius = radius;
      node.style.opacity = '0.88';
      layer.appendChild(node);
      live += 1;

      var dir = side ? 1 : -1;
      var dx = dir * U.rand(120, 250);
      var dy = U.rand(-150, -60);
      var rot = dir * U.rand(22, 62);
      var anim = node.animate([
        { transform: 'translate3d(0,0,0) scale(1) rotate(0deg)', opacity: 0.88, filter: 'blur(0px)' },
        { transform: 'translate3d(' + (dx * 0.42) + 'px,' + (dy * 0.8) + 'px,0) scale(.72) rotate(' + (rot * 0.4) + 'deg)',
          opacity: 0.72, filter: 'blur(.4px)', offset: 0.45 },
        { transform: 'translate3d(' + dx + 'px,' + (dy + 190) + 'px,0) scale(.18) rotate(' + rot + 'deg)',
          opacity: 0, filter: 'blur(3px)' },
      ], { duration: 760 + side * 90, easing: 'cubic-bezier(.22,.7,.32,1)' });

      (function (n, a) {
        a.onfinish = function () {
          U.kill(n);
          live = Math.max(0, live - 1);
        };
      }(node, anim));
    }

    ringAt(x, y, 0);
    ringAt(x, y, 120);
    sparks(x, y);
  }

  function onClick(e) {
    if (!alive || e.button !== 0) return;
    if (!e.target || !e.target.closest) return;
    if (e.target.closest('.cz, .cz-panel, input, textarea, select, [contenteditable]')) return;
    var now = performance.now();
    if (now - last < COOLDOWN || live >= MAX_LIVE) return;
    var el = U.pick(e.clientX, e.clientY);
    if (!el) return;
    last = now;
    split(el, e.clientX, e.clientY);
  }

  function frame() {
    if (!alive) return;
    // 环形波本身由 WAAPI 驱动，这里只维护一点呼吸光（半径外扩的第二圈）
    if (rings.length) {
      var now = performance.now();
      for (var i = 0; i < rings.length; i += 1) {
        var r = rings[i];
        var p = (now - r.born) / 760;
        if (p > 0 && p < 1) {
          r.el.style.boxShadow = '0 0 ' + (10 + p * 26).toFixed(0) + 'px rgba(255,46,151,' + (0.4 * (1 - p)).toFixed(3) + ')';
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-hy-css', CSS);
    layer = U.layer('hydra');
    alive = true;
    t0 = performance.now();
    live = 0;
    last = 0;
    document.addEventListener('click', onClick);
    raf = requestAnimationFrame(frame);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('click', onClick);
    for (var i = 0; i < rings.length; i += 1) U.kill(rings[i].el);
    rings = [];
    live = 0;
    U.dropStyle('fxc-hy-css');
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'hydra', {
    name: '分裂',
    note: '点一下，元素分裂成两个小副本四散跑开',
    free: false,
    icon: '⑂',
  }, { mount: mount, unmount: unmount });
})();
