/**
 * typoanatomy.js —— ux-typoanatomy 字骨解剖
 *
 * 交互：指针停进一块正文 → 块内每段逐行摊开：行框、基线、x 高三条线
 * （基线用 canvas measureText 的真字体度量算，不是猜的），右侧标出字号/行高/字距/字体，
 * 相邻行基线不齐时标红「偏 X px」。移开全部摘除。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-ex-body,.kb-story,.kb-examples,.kb-pitfalls,.kb-notes,.kb-read-head,'
    + '.panel,.card,.kb-module,section,article';
  var BLOCK = 'p,li,blockquote,dd,h3,h4';
  var MAX_BLOCK = 6;
  var MAX_LINE = 6;
  var HOVER_GAP = 90;

  var alive = false;
  var layer = null;
  var host = null;
  var nodes = [];
  var touched = [];
  var gauge = null;          // 离屏 canvas，用来量真字体度量
  var gctx = null;
  var lastAt = 0;
  var pendTimer = 0;
  var px = -9999, py = -9999;

  var CSS = [
    '.fxc-ta-line{position:absolute;left:0;top:0;border:1px dashed rgba(120,200,255,.35);border-radius:2px;',
    'box-sizing:border-box;}',
    '.fxc-ta-base{position:absolute;left:0;top:0;height:0;border-top:1px solid rgba(255,120,90,.9);}',
    '.fxc-ta-x{position:absolute;left:0;top:0;height:0;border-top:1px dashed rgba(120,255,180,.75);}',
    '.fxc-ta-cap{position:absolute;left:0;top:0;padding:0 4px;border-radius:2px;white-space:nowrap;',
    'font:10px/1.5 var(--font-mono,monospace);color:#cfe9f7;background:rgba(10,18,26,.86);',
    'border:1px solid rgba(120,200,255,.30);}',
    '.fxc-ta-bad{color:#ff9b8a;border-color:rgba(255,120,90,.7);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-ta-css', CSS);
    layer = U.layer('typoanatomy');
    if (!gauge) {
      gauge = document.createElement('canvas');
      gauge.width = 8;
      gauge.height = 8;
      gctx = gauge.getContext('2d');
    }
  }

  function clear() {
    for (var i = 0; i < nodes.length; i += 1) U.kill(nodes[i]);
    nodes = [];
    for (var k = 0; k < touched.length; k += 1) {
      try { U.put(touched[k].el, touched[k].saved); } catch (e) { /* noop */ }
    }
    touched = [];
    host = null;
  }

  function metricsOf(cs) {
    var size = parseFloat(cs.fontSize) || 16;
    var family = cs.fontFamily || 'sans-serif';
    var weight = cs.fontWeight || '400';
    var out = { ascent: size * 0.8, descent: size * 0.2, xh: size * 0.52, size: size };
    try {
      if (!gctx) return out;
      gctx.font = weight + ' ' + size + 'px ' + family;
      var m = gctx.measureText('Hg');
      if (m.fontBoundingBoxAscent) out.ascent = m.fontBoundingBoxAscent;
      if (m.fontBoundingBoxDescent) out.descent = m.fontBoundingBoxDescent;
      var xm = gctx.measureText('x');
      if (xm.actualBoundingBoxAscent) out.xh = xm.actualBoundingBoxAscent;
    } catch (e) { /* 用估算值兜底 */ }
    return out;
  }

  /** Range 逐行 rect（同一行的碎片按 top 合并） */
  function lineRects(el) {
    var rects = [];
    try {
      var range = document.createRange();
      range.selectNodeContents(el);
      var list = range.getClientRects();
      for (var i = 0; i < list.length; i += 1) {
        var r = list[i];
        if (r.width < 4 || r.height < 4) continue;
        rects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height });
      }
    } catch (e) { return []; }
    var lines = [];
    for (var k = 0; k < rects.length; k += 1) {
      var r2 = rects[k];
      var mid = (r2.top + r2.bottom) / 2;
      var found = null;
      for (var j = 0; j < lines.length; j += 1) {
        /* 竖直方向重叠超过一半就算同一行（同一行里 code/strong 的 top 会差好几个像素） */
        var lmid = (lines[j].top + lines[j].bottom) / 2;
        var hh = Math.max(6, Math.min(lines[j].height, r2.height));
        if (Math.abs(mid - lmid) < hh * 0.6) { found = lines[j]; break; }
      }
      if (found) {
        found.left = Math.min(found.left, r2.left);
        found.right = Math.max(found.right, r2.right);
        found.bottom = Math.max(found.bottom, r2.bottom);
        found.width = found.right - found.left;
        found.height = Math.max(found.height, r2.height);
      } else {
        lines.push(r2);
      }
    }
    lines.sort(function (a, b) { return a.top - b.top; });
    return lines.slice(0, MAX_LINE);
  }

  function draw(el) {
    var cs;
    try { cs = getComputedStyle(el); } catch (e) { return 0; }
    if (cs.display === 'inline') return 0;
    var met = metricsOf(cs);
    var lines = lineRects(el);
    if (!lines.length) return 0;
    var made = 0;
    var lhRaw = parseFloat(cs.lineHeight);
    var lh = (lhRaw && !isNaN(lhRaw)) ? lhRaw : met.size * 1.6;
    var lhKnown = Boolean(lhRaw && !isNaN(lhRaw));
    var prevBase = 0;

    for (var i = 0; i < lines.length; i += 1) {
      var L = lines[i];
      var base = L.top + (L.height - met.descent - met.ascent) / 2 + met.ascent;
      if (Math.abs(base - (L.top + met.ascent)) > L.height) base = L.top + met.ascent;

      var box = document.createElement('div');
      box.className = 'fxc-ta-line';
      box.style.width = Math.round(L.width) + 'px';
      box.style.height = Math.round(Math.max(L.height, met.size)) + 'px';
      box.style.transform = 'translate3d(' + Math.round(L.left) + 'px,' + Math.round(L.top) + 'px,0)';
      layer.appendChild(box);
      nodes.push(box);

      var bl = document.createElement('div');
      bl.className = 'fxc-ta-base';
      bl.style.width = Math.round(L.width) + 'px';
      bl.style.transform = 'translate3d(' + Math.round(L.left) + 'px,' + Math.round(base) + 'px,0)';
      layer.appendChild(bl);
      nodes.push(bl);

      var xh = document.createElement('div');
      xh.className = 'fxc-ta-x';
      xh.style.width = Math.round(L.width) + 'px';
      xh.style.transform = 'translate3d(' + Math.round(L.left) + 'px,' + Math.round(base - met.xh) + 'px,0)';
      layer.appendChild(xh);
      nodes.push(xh);
      made += 3;

      /* 相邻行基线不齐：真实行距与 line-height 的差 */
      if (i > 0 && lhKnown) {
        var drift = Math.abs((base - prevBase) - lh);
        if (drift > 1.5) {
          var flag = document.createElement('div');
          flag.className = 'fxc-ta-cap fxc-ta-bad';
          flag.textContent = '偏 ' + drift.toFixed(1) + 'px';
          flag.style.transform = 'translate3d(' + Math.round(L.right + 6) + 'px,' + Math.round(L.top + 2) + 'px,0)';
          layer.appendChild(flag);
          nodes.push(flag);
          made += 1;
        }
      }
      prevBase = base;
    }

    var cap = document.createElement('div');
    cap.className = 'fxc-ta-cap';
    var fam = (cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim();
    cap.textContent = met.size + 'px / ' + (lh / met.size).toFixed(2) + ' · ls ' + (cs.letterSpacing || '0')
      + ' · x 高 ' + met.xh.toFixed(1) + ' · ' + fam;
    var r = el.getBoundingClientRect();
    cap.style.transform = 'translate3d(' + Math.round(Math.min(r.right + 6, window.innerWidth - 210)) + 'px,'
      + Math.round(r.top + 2) + 'px,0)';
    layer.appendChild(cap);
    nodes.push(cap);
    made += 1;
    return made;
  }

  function build(hostEl) {
    if (!hostEl || hostEl === host || !hostEl.isConnected) return;
    clear();
    ensure();
    host = hostEl;
    var found = hostEl.querySelectorAll(BLOCK);
    var blocks = 0;
    for (var i = 0; i < found.length && blocks < MAX_BLOCK; i += 1) {
      var el = found[i];
      if (U.skip(el)) continue;
      if (el.closest('pre, code')) continue;
      var txt = (el.textContent || '').trim();
      if (txt.length < 6) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 90 || r.height < 12) continue;
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      var saved = U.grab(el, ['outline', 'outlineOffset']);
      try {
        el.style.outline = '1px solid rgba(120,200,255,.18)';
        el.style.outlineOffset = '2px';
      } catch (e2) { /* noop */ }
      touched.push({ el: el, saved: saved });
      draw(el);
      blocks += 1;
    }
    if (!blocks) { clear(); return; }
    /* 节点上限：超过就丢掉最早的标签，避免堆太多 */
    while (nodes.length > 90) U.kill(nodes.shift());
  }

  function probe() {
    if (!document.elementsFromPoint) return;
    var stack = document.elementsFromPoint(px, py);
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      var h = el.closest ? el.closest(CONTAINER) : null;
      if (!h || U.skip(h)) continue;
      var r;
      try { r = h.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 180 || r.height < 40) continue;
      if (h !== host) build(h);
      return;
    }
    if (host) clear();
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var now = performance.now();
    if (now - lastAt < HOVER_GAP) {
      if (!pendTimer) {
        pendTimer = setTimeout(function () { pendTimer = 0; lastAt = performance.now(); try { probe(); } catch (err) { /* noop */ } }, HOVER_GAP - (now - lastAt));
      }
      return;
    }
    lastAt = now;
    try { probe(); } catch (err2) { /* noop */ }
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', clear);
    window.addEventListener('scroll', clear, { passive: true });
  }

  function unmount() {
    alive = false;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('blur', clear);
    window.removeEventListener('scroll', clear);
    clear();
    gauge = null;
    gctx = null;
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('cursor', 'ux-typoanatomy', {
    name: '字骨解剖',
    note: '一段话被逐行解剖：行框、基线、x 高，全用真字体度量量出来',
    icon: '⌇',
  }, { mount: mount, unmount: unmount });
})();
