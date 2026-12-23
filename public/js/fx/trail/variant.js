/**
 * variant.js —— ux-variant 异文对校
 *
 * 交互：扫过一行文字，指针下的词旁边**当场长出一枚竖排小字夹注**「異文：說」，
 * 这个 sup 是页面里的真节点（position:fixed，不进流、不 reflow）；
 * 原词用 CSS Highlight 加淡墨底，宿主块铺朱丝栏红格。1.5s 后夹注摘除、
 * 高亮与格子一并清掉。校勘学：一部书的不同版本，字与字之间的差别。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var HL_OK = (function () {
    try { return ('highlights' in window.CSS) && typeof Highlight !== 'undefined'; } catch (e) { return false; }
  })();

  var KEY = 'fxc-vr-word';
  var VARIANTS = {
    '说': '說', '里': '裏', '于': '於', '为': '爲', '学': '學', '后': '後',
    '国': '國', '时': '時', '个': '個', '这': '這', '发': '發', '经': '經',
    '过': '過', '题': '題', '读': '讀', '书': '書', '问': '問', '见': '見',
    '长': '長', '门': '門', '马': '馬', '鸟': '鳥', '风': '風', '云': '雲',
    '义': '義', '礼': '禮', '乐': '樂', '与': '與', '万': '萬', '机': '機',
    '数': '數', '组': '組', '语': '語', '词': '詞', '变': '變', '关': '關',
  };

  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var hl = null;
  var ranges = [];
  var MAXR = 12;
  var recs = [];
  var sups = [];
  var grid = {};
  var count = 0;

  var SHEET = [
    '::highlight(fxc-vr-word){background-color:rgba(58,42,28,.2);color:inherit;}',
    '.fxc-vr-sup{writing-mode:vertical-rl;text-orientation:upright;',
    'font:600 9px/1.1 var(--font-song,"Songti SC",serif);letter-spacing:.14em;',
    'color:#f4ead6;background:linear-gradient(180deg,#8e2f26,#6d211a);',
    'padding:3px 2px;border-radius:2px;box-shadow:0 3px 10px rgba(0,0,0,.36);',
    'pointer-events:none;z-index:61;white-space:nowrap;}',
    '.fxc-vr-sup i{font-style:normal;opacity:.62;font-size:7px;display:block;margin-top:2px;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-vr-css', SHEET);
    layer = U.layer('variant');
    if (HL_OK) {
      try { hl = new Highlight(); window.CSS.highlights.set(KEY, hl); } catch (e) { hl = null; }
    }
  }

  /* ------------------------------------------------ 还原 */
  function keep(el, life) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = {
      el: el, done: false,
      snap: U.grab(el, ['backgroundImage', 'backgroundSize', 'backgroundRepeat']),
    };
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

  /* ------------------------------------------------ 命中词 */
  function wordAt(x, y) {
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
    if (!host || U.skip(host)) return null;
    if (host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return null;
    if (host.isContentEditable) return null;
    var data = node.data || '';
    if (data.trim().length < 1) return null;

    /* 指针附近 1~4 字里找第一个有异文的 */
    var start = Math.max(0, Math.min(data.length - 1, off - 1));
    for (var i = 0; i < 4; i += 1) {
      var idx = start + i;
      if (idx >= data.length) break;
      var ch = data.charAt(idx);
      var alt = VARIANTS[ch];
      if (!alt) continue;
      var rng = document.createRange();
      try {
        rng.setStart(node, idx);
        rng.setEnd(node, idx + 1);
        var rect = rng.getBoundingClientRect();
        if (!rect || rect.width < 1) continue;
        return { ch: ch, alt: alt, kind: '字', rng: rng, rect: rect, host: host };
      } catch (e) { return null; }
    }

    /* 词表不中 → 退化为「字体异文」：读 fontFamily 做标注，不空转 */
    var fam = '';
    try { fam = getComputedStyle(host).fontFamily || ''; } catch (e) { fam = ''; }
    fam = fam.split(',')[0].replace(/["']/g, '').trim().slice(0, 12);
    if (!fam) return null;
    var r2 = document.createRange();
    try {
      var a = Math.max(0, Math.min(data.length - 1, off));
      var b = Math.min(data.length, a + 2);
      r2.setStart(node, a);
      r2.setEnd(node, b);
      var rect2 = r2.getBoundingClientRect();
      if (!rect2 || rect2.width < 1) return null;
      return { ch: data.substr(a, b - a), alt: fam, kind: '体', rng: r2, rect: rect2, host: host };
    } catch (e) { return null; }
  }

  function annotate(hit, x, y) {
    var r = hit.rect;
    /* 4px 网格去重：同一处不重复批 */
    var gk = Math.round(r.left / 4) + ':' + Math.round(r.top / 4);
    if (grid[gk]) return false;
    grid[gk] = 1;

    count += 1;
    var sup = document.createElement('sup');
    sup.className = 'fxc-vr-sup';
    sup.textContent = '異文·' + hit.alt;
    var sub = document.createElement('i');
    sub.textContent = hit.kind + ' ' + hit.ch;
    sup.appendChild(sub);
    var vertical = window.innerWidth >= 900;
    sup.style.position = 'fixed';
    sup.style.writingMode = vertical ? 'vertical-rl' : 'horizontal-tb';
    sup.style.left = (Math.min(window.innerWidth - 30, r.right + 2)).toFixed(1) + 'px';
    sup.style.top = Math.max(2, r.top - 6).toFixed(1) + 'px';
    if (!vertical) {
      sup.style.top = Math.max(2, r.top - 15).toFixed(1) + 'px';
      sup.style.left = Math.min(window.innerWidth - 74, r.left).toFixed(1) + 'px';
    }
    /* 真插进页面 DOM：挂在文本节点之后 */
    var anchor = hit.rng.startContainer;
    var holder = anchor && anchor.parentNode ? anchor.parentNode : hit.host;
    try {
      if (anchor && anchor.nextSibling) holder.insertBefore(sup, anchor.nextSibling);
      else holder.appendChild(sup);
    } catch (e) {
      try { layer.appendChild(sup); } catch (e2) { return false; }   // 退到覆盖层
    }
    var rec = { el: sup, done: false };
    sups.push(rec);
    rec.timer = window.setTimeout(function () { dropSup(rec); }, 1500);

    /* 原词淡墨底 */
    addRange(hit.rng, 1500);

    /* 宿主块朱丝栏红格 */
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
        var g = keep(block, 1500);
        if (g) {
          var cell = 22;
          block.style.backgroundImage = 'repeating-linear-gradient(to right,rgba(142,47,38,.2) 0 1px,transparent 1px ' + cell + 'px),'
            + 'repeating-linear-gradient(to bottom,rgba(142,47,38,.14) 0 1px,transparent 1px ' + cell + 'px)';
          block.style.backgroundRepeat = 'repeat';
          block.style.backgroundSize = cell + 'px ' + cell + 'px';
        }
      } catch (e) { /* 忽略 */ }
    }

    if (sups.length > 18) dropSup(sups.shift());
    return true;
  }

  function dropSup(rec) {
    if (!rec || rec.done) return;
    rec.done = true;
    if (rec.timer) window.clearTimeout(rec.timer);
    try { if (rec.el && rec.el.parentNode) rec.el.parentNode.removeChild(rec.el); } catch (e) { /* 忽略 */ }
    var i = sups.indexOf(rec);
    if (i >= 0) sups.splice(i, 1);
  }

  function loop() {
    if (!alive) return;
    raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 110) return;
    last = now;
    var hit;
    try { hit = wordAt(e.clientX, e.clientY); } catch (err) { return; }
    if (!hit) return;
    try { annotate(hit, e.clientX, e.clientY); } catch (err) { /* 忽略 */ }
  }

  function flush() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
    for (var j = sups.length - 1; j >= 0; j -= 1) dropSup(sups[j]);
    sups = [];
    clearRanges();
    grid = {};
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    count = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
    raf = window.requestAnimationFrame(loop);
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
    U.dropStyle('fxc-vr-css');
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

  window.FX.register('trail', 'ux-variant', {
    name: '异文对校',
    note: '扫过的词旁长出竖排夹注「異文：說」，整段铺上朱丝栏',
    icon: '斠',
  }, { mount: mount, unmount: unmount });
})();
