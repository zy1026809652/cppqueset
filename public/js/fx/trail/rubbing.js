/**
 * rubbing.js —— ux-rubbing 拓片
 *
 * 交互：划过页面上的卡片/面板/代码块，它被整块 cloneNode 复制出来，
 * 在覆盖层里变成一张灰白拓本（去色 + 反相 + 高对比 + 纸纹），缓缓飘走；
 * 原位置同时盖一张半透明「宣纸补丁」，像刚拓过还湿着。
 * 金石学：你划过什么，就拓走什么。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = '.kb-card, .card, .panel, .lv-card, .lv-node, .shop-item, .badge, pre, .code-card, h2';
  var layer = null;
  var alive = false;
  var last = 0;
  var lastDraw = 0;
  var raf = 0;
  var sheets = [];
  var MAX = 3;

  var CSS = [
    '.fxc-rb-paper{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;',
    'background:linear-gradient(180deg,#f6f2e6,#e9e2cf);',
    'box-shadow:0 12px 30px rgba(0,0,0,.34),inset 0 0 0 1px rgba(60,40,20,.18);}',
    '.fxc-rb-paper::after{content:"";position:absolute;inset:0;border-radius:inherit;',
    'background:repeating-linear-gradient(45deg,rgba(80,60,30,.05) 0 2px,transparent 2px 5px),',
    'repeating-linear-gradient(-45deg,rgba(80,60,30,.04) 0 2px,transparent 2px 6px);}',
    '.fxc-rb-patch{position:absolute;left:0;top:0;pointer-events:none;',
    'background:rgba(246,242,230,.55);box-shadow:inset 0 0 0 1px rgba(60,40,20,.16);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-rb-css', CSS);
    layer = U.layer('rubbing');
  }

  function stripIds(node) {
    node.removeAttribute('id');
    var all = node.querySelectorAll('[id]');
    for (var i = 0; i < all.length; i += 1) all[i].removeAttribute('id');
    var bad = node.querySelectorAll('script, iframe, video, canvas, .fxc-layer');
    for (var j = 0; j < bad.length; j += 1) if (bad[j].parentNode) bad[j].parentNode.removeChild(bad[j]);
    var inputs = node.querySelectorAll('input, textarea, select');
    for (var k = 0; k < inputs.length; k += 1) inputs[k].setAttribute('value', inputs[k].value || '');
    return node;
  }

  function take(el, x, y) {
    var r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 25) return;
    if (U.isBackdrop(el)) return;
    if (r.width * r.height > (window.innerWidth * window.innerHeight) * 0.28) return;
    // 跳过巨型容器子树，避免深克隆数百 DOM 节点引发 115ms 掉帧
    if (el.getElementsByTagName && el.getElementsByTagName('*').length > 42) return;

    var w = Math.min(r.width, 360);
    var h = Math.min(r.height, 240);
    var scale = Math.min(w / r.width, h / r.height, 1);

    var store = document.createElement('div');
    store.style.cssText = 'position:absolute;left:0;top:0;width:' + r.width + 'px;height:' + r.height + 'px;'
      + 'transform-origin:0 0;pointer-events:none;';
    store.style.transform = 'scale(' + scale + ')';

    var clone;
    try { clone = stripIds(el.cloneNode(true)); } catch (err) { return; }

    /* 拓本：去色 + 反相 + 高对比，纸底的深字变成黑字 */
    clone.style.margin = '0';
    clone.style.pointerEvents = 'none';
    clone.style.filter = 'grayscale(1) invert(1) contrast(1.45) brightness(.92)';
    clone.style.background = 'transparent';
    store.appendChild(clone);

    var paper = document.createElement('div');
    paper.className = 'fxc-rb-paper';
    paper.style.width = (r.width * scale) + 'px';
    paper.style.height = (r.height * scale) + 'px';
    paper.style.borderRadius = getComputedStyle(el).borderRadius || '6px';
    paper.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    paper.appendChild(store);
    layer.appendChild(paper);

    /* 原地补一张湿宣纸 */
    var patch = document.createElement('div');
    patch.className = 'fxc-rb-patch';
    patch.style.borderRadius = getComputedStyle(el).borderRadius || '6px';
    patch.style.width = r.width + 'px';
    patch.style.height = r.height + 'px';
    patch.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    layer.appendChild(patch);

    sheets.push({
      paper: paper, patch: patch,
      x0: r.left, y0: r.top,
      vx: U.rand(-0.16, 0.16),
      vy: -0.34,
      rot: U.rand(-2.2, 2.2),
      t0: performance.now(),
      life: U.rand(1500, 2100),
    });

    if (sheets.length > MAX) {
      var d = sheets.shift();
      kill(d);
    }
    kick();
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function kill(s) {
    if (s.paper && s.paper.parentNode) s.paper.parentNode.removeChild(s.paper);
    if (s.patch && s.patch.parentNode) s.patch.parentNode.removeChild(s.patch);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(42) : 24;
    if (lastDraw && now - lastDraw < minGap) {
      if (sheets.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = sheets.length - 1; i >= 0; i -= 1) {
      var s = sheets[i];
      var k = (now - s.t0) / s.life;
      if (k >= 1) { kill(s); sheets.splice(i, 1); continue; }
      var x = s.x0 + s.vx * (now - s.t0) * 0.06;
      var y = s.y0 + s.vy * (now - s.t0) * 0.055;
      s.paper.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + (s.rot * k).toFixed(2) + 'deg)';
      s.paper.style.opacity = (k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45).toFixed(2);
      if (s.patch) {
        s.patch.style.opacity = Math.max(0, 0.85 - k * 2.4).toFixed(2);
        if (k > 0.42 && s.patch.parentNode) { s.patch.parentNode.removeChild(s.patch); s.patch = null; }
      }
    }
    if (sheets.length) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 260) return;
    last = now;
    var el = null;
    try {
      var stack = U.elementsAt ? U.elementsAt(e.clientX, e.clientY) : document.elementsFromPoint(e.clientX, e.clientY);
      for (var i = 0; i < stack.length; i += 1) {
        var n = stack[i];
        if (U.skip(n)) continue;
        if (!n.getBoundingClientRect) continue;
        var sz = n.getBoundingClientRect();
        if (sz.width < 40 || sz.height < 25) continue;
        var dsp = getComputedStyle(n).display;
        if (dsp === 'inline' || dsp === 'contents') continue;
        if (U.isBackdrop(n)) continue;
        if (n.matches && n.matches(SEL)) { el = n; break; }
        if (!el) el = n;
      }
    } catch (err) { return; }
    if (!el) return;
    take(el, e.clientX, e.clientY);
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    for (var i = 0; i < sheets.length; i += 1) kill(sheets[i]);
    sheets = [];
    U.dropStyle('fxc-rb-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-rubbing', {
    name: '拓片',
    note: '划过什么就把什么拓成灰白拓本带走，原地留湿宣纸',
    icon: '⬗',
  }, { mount: mount, unmount: unmount });
})();
