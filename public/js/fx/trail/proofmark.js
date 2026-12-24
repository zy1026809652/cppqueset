/**
 * proofmark.js —— ux-proofmark 校样批红
 *
 * 交互：在正文上扫一段，指针扫过的每一行文字**真的被划上红色波浪线**
 * （CSS Custom Highlight API，作用在页面自己的文字上），宿主文本块加一条
 * 无 reflow 的红色基线（backgroundImage），页边留一枚校对符号。
 * 900ms 后 Range 从 Highlight 注册表删除、基线写回、符号节点摘掉。
 * 印刷业：整页稿子刚被编辑批过。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var HL_OK = (function () {
    try { return ('highlights' in window.CSS) && typeof Highlight !== 'undefined'; } catch (e) { return false; }
  })();

  var KEY = 'fxc-pm-lines';
  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var hl = null;
  var ranges = [];     // { rng, rec }
  var MAXR = 6;
  var recs = [];
  var marks = [];
  var SIGNS = ['⌫', '¶', '⌐', '∕', '⌥', '≈', '⟲', '⌦'];
  var shot = 0;
  var lastDraw = 0;

  var SHEET = [
    '::highlight(fxc-pm-lines){text-decoration:underline wavy #e0483b 1.4px;text-underline-offset:3px;',
    'background-color:rgba(224,72,59,.07);color:inherit;}',
    '.fxc-pm-mark{position:absolute;left:0;top:0;font:700 12px/1 var(--font-mono,monospace);color:#e0483b;',
    'background:rgba(28,8,6,.82);border:1px solid rgba(224,72,59,.5);padding:2px 5px;border-radius:3px;',
    'white-space:pre;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.3);}',
    '.fxc-pm-note{position:absolute;left:0;top:0;font:600 9px/1.25 var(--font-mono,monospace);color:#f0b3ac;',
    'white-space:pre;pointer-events:none;max-width:96px;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-pm-css', SHEET);
    layer = U.layer('proofmark');
    if (HL_OK) {
      try {
        hl = new Highlight();
        window.CSS.highlights.set(KEY, hl);
      } catch (e) { hl = null; }
    }
  }

  /* ------------------------------------------------ 还原表（带看门狗） */
  function keep(el, life) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = { el: el, life: life, snap: U.grab(el, ['backgroundImage', 'backgroundSize', 'backgroundRepeat']), done: false };
    recs.push(r);
    r.timer = window.setTimeout(function () { restore(r); }, life);
    return r;
  }

  function restore(r) {
    if (r.done) return;
    r.done = true;
    if (r.timer) window.clearTimeout(r.timer);
    try { if (r.el && r.el.isConnected) U.put(r.el, r.snap); } catch (e) { /* 忽略 */ }
    var i = recs.indexOf(r);
    if (i >= 0) recs.splice(i, 1);
  }

  function restoreAll() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
  }

  /* ------------------------------------------------ 命中 */
  function textAt(x, y) {
    var node = null;
    var off = 0;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) { node = p.offsetNode; off = p.offset; }
      } else if (document.caretRangeFromPoint) {
        var r0 = document.caretRangeFromPoint(x, y);
        if (r0 && r0.startContainer && r0.startContainer.nodeType === 3) { node = r0.startContainer; off = r0.startOffset; }
      }
    } catch (e) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host) return null;
    if (U.skip(host)) return null;
    if (host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return null;
    if (host.isContentEditable) return null;
    var data = node.data || '';
    if (data.trim().length < 2) return null;
    return { node: node, host: host, off: off, len: data.length };
  }

  function markLine(hit, x, y) {
    var len = hit.len;
    /* 只批指针附近 ≤120 字，避免整段闪屏 */
    var from = Math.max(0, Math.min(len - 1, hit.off - 24));
    var to = Math.min(len, from + 120);
    if (to - from < 2) return false;

    var rng = document.createRange();
    try {
      rng.setStart(hit.node, from);
      rng.setEnd(hit.node, to);
    } catch (e) { return false; }

    addRange(rng, 900);

    /* 无 reflow 的红色基线：按行高重绘一条红线 */
    var block = hit.host;
    while (block && block !== document.body) {
      try {
        var dsp = getComputedStyle(block).display;
        if (dsp !== 'inline' && dsp !== 'inline-block' && dsp !== 'contents') break;
      } catch (e) { break; }
      block = block.parentElement;
    }
    if (block && block !== document.body && block !== document.documentElement) {
      try {
        var cs = getComputedStyle(block);
        var lh = parseFloat(cs.lineHeight);
        if (!lh || isNaN(lh)) lh = parseFloat(cs.fontSize) * 1.6;
        lh = Math.max(12, Math.min(64, lh));
        var b = Math.max(0, lh - 3);
        var bg = 'repeating-linear-gradient(to bottom,transparent 0 ' + b.toFixed(1) + 'px,'
          + 'rgba(224,72,59,.42) ' + b.toFixed(1) + 'px ' + (b + 1).toFixed(1) + 'px)';
        var rec = keep(block, 900);
        if (rec) {
          block.style.backgroundImage = bg;
          if (!block.style.backgroundSize) block.style.backgroundSize = '100% 100%';
          block.style.backgroundRepeat = 'repeat';
        }
      } catch (e) { /* 忽略 */ }
    }

    /* 页边校对符号：真插一个节点 */
    shot += 1;
    var sym = document.createElement('div');
    sym.className = 'fxc-pm-mark';
    sym.textContent = SIGNS[shot % SIGNS.length];
    var side = x > window.innerWidth * 0.62 ? -1 : 1;
    sym.style.transform = 'translate3d(' + (x + (side > 0 ? 18 : -34)).toFixed(1) + 'px,' + (y - 9).toFixed(1) + 'px,0)';
    layer.appendChild(sym);
    marks.push({ el: sym, t0: performance.now(), life: 900 });

    var note = document.createElement('div');
    note.className = 'fxc-pm-note';
    note.textContent = '第 ' + shot + ' 处 · 波浪线 12 行内';
    note.style.transform = 'translate3d(' + (x + (side > 0 ? 40 : -140)).toFixed(1) + 'px,' + (y + 8).toFixed(1) + 'px,0)';
    layer.appendChild(note);
    marks.push({ el: note, t0: performance.now(), life: 900 });

    while (marks.length > 6) {
      var m = marks.shift();
      if (m.el && m.el.parentNode) m.el.parentNode.removeChild(m.el);
    }
    kick();
    return true;
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = window.requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(30) : 33;
    if (lastDraw && now - lastDraw < minGap) {
      if (marks.length) raf = window.requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = marks.length - 1; i >= 0; i -= 1) {
      var m = marks[i];
      var k = (now - m.t0) / m.life;
      if (k >= 1) {
        if (m.el && m.el.parentNode) m.el.parentNode.removeChild(m.el);
        marks.splice(i, 1);
        continue;
      }
      if (m.el && k >= 0.72) m.el.style.opacity = (1 - (k - 0.72) / 0.28).toFixed(2);
    }
    if (marks.length) raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 150) return;
    last = now;
    var hit;
    try { hit = textAt(e.clientX, e.clientY); } catch (err) { return; }
    if (!hit) return;
    try { markLine(hit, e.clientX, e.clientY); } catch (err) { /* 忽略 */ }
  }

  function flush() {
    restoreAll();
    clearRanges();
    for (var i = 0; i < marks.length; i += 1) if (marks[i].el && marks[i].el.parentNode) marks[i].el.parentNode.removeChild(marks[i].el);
    marks = [];
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    shot = 0;
    lastDraw = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('blur', flush);
    flush();
    if (HL_OK) { try { window.CSS.highlights.delete(KEY); } catch (e) { /* 忽略 */ } }
    hl = null;
    U.dropStyle('fxc-pm-css');
    if (layer) { U.kill(layer); layer = null; }
  }


  /* ------------------------------------------------ 高亮注册（带到期，不许留疤） */
  function addRange(rng, life) {
    if (!hl) return;
    try { hl.add(rng); } catch (e) { return; }
    var rec = { rng: rng, done: false };
    ranges.push(rec);
    rec.timer = window.setTimeout(function () { dropRange(rec); }, life);
    var cap = typeof MAXR === 'number' ? MAXR : 8;
    while (ranges.length > cap) dropRange(ranges[0]);
  }

  function dropRange(rec) {
    if (!rec || rec.done) return;
    rec.done = true;
    if (rec.timer) window.clearTimeout(rec.timer);
    try { if (hl) hl.delete(rec.rng); } catch (e) { /* 忽略 */ }
    var i = ranges.indexOf(rec);
    if (i >= 0) ranges.splice(i, 1);
  }

  function clearRanges() {
    for (var i = 0; i < ranges.length; i += 1) {
      if (ranges[i].timer) window.clearTimeout(ranges[i].timer);
      try { if (hl && ranges[i].rng) hl.delete(ranges[i].rng); } catch (e) { /* 忽略 */ }
    }
    ranges = [];
    try { if (hl) hl.clear(); } catch (e) { /* 忽略 */ }
  }

  window.FX.register('trail', 'ux-proofmark', {
    name: '校样批红',
    note: '扫过的每一行都被划上红色波浪线，页边留校对符号',
    icon: '⌫',
  }, { mount: mount, unmount: unmount });
})();
