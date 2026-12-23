/**
 * protan.js —— ux-protan 色盲镜
 *
 * 交互：挂上即整页进入「红色盲」模拟（遮罩层 backdrop-filter 做 feColorMatrix，
 * 绝不碰 html 的 filter）；同时扫描视口内的文字元素，把对比度不达标的逐个虚线框出、
 * 标出比值；指针指到哪个就给「前景 / 背景 / 比值 / AA 是否通过」的读数，点一下复制。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var TEXT_SEL = 'p,li,h1,h2,h3,h4,h5,span,button,a,td,th,summary,label,strong,em,code,b';
  var SCAN_MAX = 60;
  var BADGE_MAX = 30;
  var MOVE_GAP = 60;

  var alive = false;
  var layer = null;
  var veil = null;
  var svg = null;
  var panel = null;
  var badges = [];
  var marked = [];        // { el, saved, ratio }
  var queue = new Map();
  var flushRaf = 0;
  var scanTimer = 0;
  var hoverEl = null;
  var lastAt = 0;
  var px = -9999, py = -9999;

  /* Machado 2009 protanopia 全强度矩阵 */
  var MATRIX = '0.152286 1.052583 -0.204868 0 0  0.114503 0.786281 0.099216 0 0  -0.003882 -0.048116 1.051998 0 0  0 0 0 1 0';

  var CSS = [
    '.fxc-pr-veil{position:absolute;inset:0;pointer-events:none;',
    'backdrop-filter:url(#fxc-pr-m) saturate(.92);-webkit-backdrop-filter:url(#fxc-pr-m) saturate(.92);',
    'background:rgba(4,26,40,.05);}',
    '.fxc-pr-badge{position:absolute;left:0;top:0;padding:1px 5px;border-radius:3px;white-space:nowrap;',
    'font:10px/1.5 var(--font-mono,monospace);color:#1b0606;background:rgba(255,120,110,.95);',
    'box-shadow:0 2px 8px rgba(0,0,0,.4);}',
    '.fxc-pr-panel{position:absolute;left:0;top:0;min-width:186px;padding:7px 9px;border-radius:6px;',
    'background:rgba(8,12,16,.92);border:1px solid rgba(120,200,240,.35);color:#dfeef7;',
    'font:11px/1.65 var(--font-mono,monospace);box-shadow:0 10px 26px rgba(0,0,0,.5);}',
    '.fxc-pr-panel b{color:#8fe0ff;}',
    '.fxc-pr-panel i{font-style:normal;color:#ff8a7a;}',
    '.fxc-pr-panel u{text-decoration:none;color:#7ce0a0;}',
    '.fxc-pr-panel s{display:block;text-decoration:none;color:#7f8f9b;font-size:10px;margin-top:2px;}',
    '.fxc-pr-sw{display:inline-block;width:9px;height:9px;border-radius:2px;vertical-align:-1px;margin-right:4px;',
    'box-shadow:0 0 0 1px rgba(255,255,255,.35);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-pr-css', CSS);
    layer = U.layer('protan');
    veil = document.createElement('div');
    veil.className = 'fxc-pr-veil';
    layer.appendChild(veil);
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;';
    svg.innerHTML = '<filter id="fxc-pr-m" color-interpolation-filters="sRGB">'
      + '<feColorMatrix type="matrix" values="' + MATRIX + '"/></filter>';
    layer.appendChild(svg);
    panel = document.createElement('div');
    panel.className = 'fxc-pr-panel';
    panel.style.display = 'none';
    layer.appendChild(panel);
  }

  /* ---------------------------------------------------------------- 颜色 */

  function parseRGB(str) {
    var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(str || '');
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
  }

  function hex(c) {
    if (!c) return '#--';
    function h2(n) { var s = Math.round(n).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h2(c.r) + h2(c.g) + h2(c.b);
  }

  function lum(c) {
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  function contrast(a, b) {
    var l1 = lum(a), l2 = lum(b);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function bgOf(el) {
    var node = el;
    var guard = 0;
    while (node && guard < 14) {
      var c = null;
      try { c = parseRGB(getComputedStyle(node).backgroundColor); } catch (e) { c = null; }
      if (c && c.a > 0.55) return c;
      node = node.parentElement;
      guard += 1;
    }
    return { r: 12, g: 14, b: 18, a: 1 };
  }

  function isLarge(el) {
    try {
      var cs = getComputedStyle(el);
      var fs = parseFloat(cs.fontSize) || 16;
      var bold = Number(cs.fontWeight) >= 700;
      var len = (el.textContent || '').trim().length;
      return (fs >= 24 && len > 0) || (bold && fs >= 18.66);
    } catch (e) { return false; }
  }

  /* ---------------------------------------------------------------- 写队列 */

  function scheduleFlush() {
    if (flushRaf) return;
    flushRaf = requestAnimationFrame(flush);
  }

  function flush() {
    flushRaf = 0;
    var done = [];
    queue.forEach(function (v, el) { if (done.length < 40) done.push([el, v]); });
    for (var i = 0; i < done.length; i += 1) {
      var el = done[i][0], v = done[i][1];
      queue.delete(el);
      try {
        if (!el.isConnected) continue;
        if (v.restore) U.put(el, v.saved);
        else v.write();
      } catch (e) { /* noop */ }
    }
    if (queue.size) scheduleFlush();
  }

  /* ---------------------------------------------------------------- 扫描 */

  function clearMarks() {
    for (var i = 0; i < marked.length; i += 1) {
      try { U.put(marked[i].el, marked[i].saved); } catch (e) { /* noop */ }
    }
    marked = [];
    for (var b = 0; b < badges.length; b += 1) if (badges[b].parentNode) badges[b].parentNode.removeChild(badges[b]);
    badges = [];
  }

  function scan() {
    clearMarks();
    var nodes = document.querySelectorAll(TEXT_SEL);
    var vh = window.innerHeight || 1;
    var seen = [];
    for (var i = 0; i < nodes.length && seen.length < SCAN_MAX; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      if (el.closest('.fxc-layer, .cz, .cz-panel, pre, code')) continue;
      var txt = (el.textContent || '').trim();
      if (txt.length < 2) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 30 || r.height < 10) continue;
      if (r.bottom < 0 || r.top > vh) continue;
      if (el.parentElement && el.parentElement.matches && el.parentElement.matches(TEXT_SEL)) continue;
      var cs;
      try { cs = getComputedStyle(el); } catch (e2) { continue; }
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      seen.push({ el: el, r: r, cs: cs, txt: txt });
    }

    var bad = 0;
    for (var k = 0; k < seen.length; k += 1) {
      var o = seen[k];
      var fg = parseRGB(o.cs.color);
      if (!fg) continue;
      if (fg.a < 0.35) continue;                       // 太淡的字（装饰）不判
      var bg = bgOf(o.el);
      var ratio = contrast(fg, bg);
      var need = isLarge(o.el) ? 3 : 4.5;
      if (ratio >= need) continue;
      bad += 1;
      if (bad > BADGE_MAX) break;

      var el = o.el;
      var saved = U.grab(el, ['outline', 'outlineOffset']);
      marked.push({ el: el, saved: saved, ratio: ratio, need: need, fg: hex(fg), bg: hex(bg) });
      (function (node) {
        queue.set(node, {
          write: function () {
            node.style.outline = '2px dashed rgba(255,110,100,.85)';
            node.style.outlineOffset = '2px';
          },
        });
      }(el));

      var badge = document.createElement('div');
      badge.className = 'fxc-pr-badge';
      badge.textContent = ratio.toFixed(1) + ':1 ✗ AA';
      badge.style.transform = 'translate3d(' + Math.round(Math.min(o.r.right, window.innerWidth - 76)) + 'px,'
        + Math.round(Math.max(o.r.top - 15, 2)) + 'px,0)';
      layer.appendChild(badge);
      badges.push(badge);
    }
    scheduleFlush();
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(function () { if (alive) { try { scan(); } catch (e) { /* noop */ } } }, 300);
  }

  /* ---------------------------------------------------------------- 指针 */

  function pickText(x, y) {
    if (!document.elementsFromPoint) return null;
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      if (!el.matches || !el.matches(TEXT_SEL)) continue;
      var t = (el.textContent || '').trim();
      if (t.length < 2) continue;
      return el;
    }
    return null;
  }

  function readout(el, x, y) {
    var cs = getComputedStyle(el);
    var fg = parseRGB(cs.color) || { r: 0, g: 0, b: 0 };
    var bg = bgOf(el);
    var ratio = contrast(fg, bg);
    var need = isLarge(el) ? 3 : 4.5;
    var ok = ratio >= need;
    panel.style.display = 'block';
    panel.innerHTML = '红色盲模拟 · <b>' + (el.tagName.toLowerCase()) + '</b>'
      + '<div><span class="fxc-pr-sw" style="background:' + hex(fg) + '"></span>前景 ' + hex(fg) + '</div>'
      + '<div><span class="fxc-pr-sw" style="background:' + hex(bg) + '"></span>背景 ' + hex(bg) + '</div>'
      + '<div>对比度 <b>' + ratio.toFixed(2) + ':1</b> ' + (ok ? '<u>✓ AA</u>' : '<i>✗ AA</i>')
      + ' (需 ' + need + ':1)</div>'
      + '<s>点击复制读数</s>';
    var w = panel.offsetWidth || 190;
    var h = panel.offsetHeight || 96;
    panel.style.transform = 'translate3d('
      + Math.round(U.clamp(x + 14, 4, window.innerWidth - w - 6)) + 'px,'
      + Math.round(U.clamp(y + 14, 4, window.innerHeight - h - 6)) + 'px,0)';
    panel.__data = hex(fg) + ' on ' + hex(bg) + ' = ' + ratio.toFixed(2) + ':1';
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var now = performance.now();
    if (now - lastAt < MOVE_GAP) return;
    lastAt = now;
    try {
      var el = pickText(px, py);
      if (!el) { if (hoverEl) { hoverEl = null; panel.style.display = 'none'; } return; }
      hoverEl = el;
      readout(el, px, py);
    } catch (err) { /* noop */ }
  }

  function onClick() {
    if (!hoverEl || !panel || !panel.__data) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(panel.__data);
      else {
        var ta = document.createElement('textarea');
        ta.value = panel.__data;
        ta.style.cssText = 'position:fixed;left:-9999px;';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      panel.innerHTML = '已复制 <b>' + panel.__data + '</b>';
    } catch (e) { /* noop */ }
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    scan();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onClick, true);
    window.addEventListener('scroll', scheduleScan, { passive: true });
    window.addEventListener('resize', scheduleScan);
  }

  function unmount() {
    alive = false;
    if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
    queue.clear();
    clearTimeout(scanTimer);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onClick, true);
    window.removeEventListener('scroll', scheduleScan);
    window.removeEventListener('resize', scheduleScan);
    clearMarks();
    hoverEl = null;
    if (layer) { U.kill(layer); layer = null; veil = null; svg = null; panel = null; }
  }

  window.FX.register('cursor', 'ux-protan', {
    name: '色盲镜',
    note: '整页摘掉红色，同时把对比度不达标的字一个个圈出来标比值',
    icon: '◎',
  }, { mount: mount, unmount: unmount });
})();
