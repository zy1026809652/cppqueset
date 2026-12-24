/**
 * annotate.js —— ux-annotate 数据标注
 *
 * 交互：光标扫过页面上的任何元素，马上在它旁边拉开一个「测量框」，
 * 标出 标签.class / 宽×高 / 背景色 HEX；按下鼠标，色值复制进剪贴板。
 * 这不是换个光标形状——它在读真实 DOM、真的给你数据，像一个随手可用的取材器。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var box = null;
  var tint = null;
  var tag = null;
  var colorEl = null;
  var raf = 0;
  var alive = false;
  var target = null;
  var saved = null;
  var px = -9999;
  var py = -9999;
  var w = 0;
  var h = 0;
  var flip = false;
  var copyTimer = 0;
  var bgCache = null;

  var CSS = [
    '.fxc-an-box{position:absolute;left:0;top:0;border:1px solid rgba(0,240,255,.85);',
    'box-shadow:0 0 0 1px rgba(0,0,0,.35),0 0 14px rgba(0,240,255,.25) inset;border-radius:2px;}',
    '.fxc-an-box::before,.fxc-an-box::after,.fxc-an-box i::before,.fxc-an-box i::after{',
    'content:"";position:absolute;width:5px;height:5px;background:#00f0ff;box-shadow:0 0 4px #00f0ff;}',
    '.fxc-an-box::before{left:-2px;top:-2px}.fxc-an-box::after{right:-2px;top:-2px}',
    '.fxc-an-box i::before{left:-2px;bottom:-2px}.fxc-an-box i::after{right:-2px;bottom:-2px}',
    '.fxc-an-tint{position:absolute;left:0;top:0;background:rgba(0,240,255,.10);mix-blend-mode:screen;border-radius:2px;}',
    '.fxc-an-tag{position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;',
    'padding:3px 7px;font-family:var(--font-mono,monospace);font-size:11px;line-height:1.4;',
    'color:#04121a;background:linear-gradient(180deg,#9bf0ff,#00dbe8);border-radius:3px;',
    'white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35);}',
    '.fxc-an-tag b{font-weight:700;}',
    '.fxc-an-tag s{text-decoration:none;opacity:.62;}',
    '.fxc-an-sw{display:inline-block;width:9px;height:9px;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.35);}',
    '.fxc-an-hint{position:absolute;left:0;top:0;padding:2px 6px;font-size:10px;border-radius:3px;',
    'color:#04121a;background:#ffd166;opacity:0;transition:opacity .18s;font-family:var(--font-mono,monospace);}',
    '.fxc-an-hint.on{opacity:1;}',
  ].join('');

  function rgb2hex(v) {
    var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(v || '');
    if (!m) return v || '';
    function h2(n) { var s = Math.round(Number(n)).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h2(m[1]) + h2(m[2]) + h2(m[3]);
  }

  /** 元素背景色：本身透明就往上找到有底色的一层（WeakMap 缓存消除反复 getComputedStyle） */
  function bgOf(el) {
    if (bgCache && bgCache.has(el)) return bgCache.get(el);
    var node = el;
    var guard = 0;
    var res = '#------';
    while (node && guard < 12) {
      var c = getComputedStyle(node).backgroundColor;
      var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(c || '');
      if (m && (m[4] === undefined || Number(m[4]) > 0.15)) { res = rgb2hex(c); break; }
      node = node.parentElement;
      guard += 1;
    }
    if (bgCache) bgCache.set(el, res);
    return res;
  }

  function labelOf(el) {
    var name = el.tagName.toLowerCase();
    var cls = (el.className && typeof el.className === 'string') ? el.className.trim().split(/\s+/)[0] : '';
    return cls ? name + '.' + cls : name;
  }

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-an-css', CSS);
    layer = U.layer('annotate');
    box = document.createElement('div');
    box.className = 'fxc-an-box';
    box.innerHTML = '<i></i>';
    tint = document.createElement('div');
    tint.className = 'fxc-an-tint';
    tag = document.createElement('div');
    tag.className = 'fxc-an-tag';
    colorEl = document.createElement('div');
    colorEl.className = 'fxc-an-hint';
    layer.appendChild(tint);
    layer.appendChild(box);
    layer.appendChild(tag);
    layer.appendChild(colorEl);
  }

  function release() {
    if (saved && target) { U.put(target, saved); }
    saved = null;
    target = null;
    if (box) box.style.display = 'none';
    if (tint) tint.style.display = 'none';
    if (tag) tag.style.display = 'none';
    if (colorEl) colorEl.classList.remove('on');
  }

  function measure() {
    if (!target || !target.isConnected) { release(); return; }
    var r = target.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) { release(); return; }

    box.style.display = 'block';
    box.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    box.style.width = r.width + 'px';
    box.style.height = r.height + 'px';

    tint.style.display = 'block';
    tint.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    tint.style.width = r.width + 'px';
    tint.style.height = r.height + 'px';

    var lbl = labelOf(target);
    var dim = Math.round(r.width) + '×' + Math.round(r.height);
    var bg = bgOf(target);
    tag.style.display = 'flex';
    tag.innerHTML = '<b>' + lbl + '</b><s>' + dim + '</s><span class="fxc-an-sw" style="background:' + bg + '"></span>';
    // 用字符数估算标签宽度，消除写入 innerHTML 后立刻读 offsetWidth 造成的 165Hz 强制同步布局
    var tw = Math.min(260, Math.max(96, (lbl.length + dim.length) * 7 + 34));
    var th = 22;
    var tx = Math.max(2, Math.min(r.left, (window.innerWidth || 0) - tw - 4));
    var ty = r.top - th - 4;
    flip = ty < 2;
    if (flip) ty = Math.min(r.top + 3, (window.innerHeight || 0) - th - 4);
    tag.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
    colorEl.style.transform = 'translate3d(' + tx + 'px,' + (ty + th + 2) + 'px,0)';
  }

  var lastMoveAt = 0;
  function scheduleMeasure() {
    if (!alive || raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      if (alive) measure();
    });
  }

  function onMove(e) {
    var now = performance.now();
    if (now - lastMoveAt < 50) return;
    lastMoveAt = now;
    px = e.clientX;
    py = e.clientY;
    var el = U.pick(px, py);
    if (el === target) return;
    if (saved && target) U.put(target, saved);
    target = el;
    saved = el ? U.grab(el, ['outline', 'outlineOffset']) : null;
    if (el) {
      el.style.outline = '1px solid rgba(0,240,255,.30)';
      el.style.outlineOffset = '0px';
    }
    scheduleMeasure();
  }

  function onDown(e) {
    if (!target) return;
    var hex = bgOf(target);
    if (!hex || hex === '#------') { return; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(hex);
      else {
        var ta = document.createElement('textarea');
        ta.value = hex;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      colorEl.textContent = '已复制 ' + hex;
      colorEl.classList.add('on');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { if (colorEl) colorEl.classList.remove('on'); }, 1400);
    } catch (err) {
      colorEl.textContent = hex;
      colorEl.classList.add('on');
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { if (colorEl) colorEl.classList.remove('on'); }, 1000);
    }
  }

  function onLeave() { release(); }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    bgCache = typeof WeakMap === 'function' ? new WeakMap() : null;
    alive = true;
    U.hideCursor();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', release, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(copyTimer);
    copyTimer = 0;
    bgCache = null;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', release);
    release();
    U.showCursor();
    U.dropStyle('fxc-an-css');
    if (layer) { U.kill(layer); layer = null; }
    box = tint = tag = colorEl = null;
  }

  window.FX.register('cursor', 'ux-annotate', {
    name: '数据标注',
    note: '扫过任何元素，立刻量出尺寸与配色，按一下复制色值',
    icon: '⌗',
  }, { mount: mount, unmount: unmount });
})();
