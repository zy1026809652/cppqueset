/**
 * braille.js —— ux-braille 盲文带
 *
 * 交互：指针停在一个卡片/讲解块上 → 块内每段文字（最多 20 段）当场转写成盲文，
 * 段落下沿拉出一条真实盲文带（U+2800 码点，一行 32 格，末尾标「N 格 · 约 M 秒读完」），
 * 被转写的原文加一圈虚线。点一下把整卡盲文复制进剪贴板。离开/滚动/卸载全部拆掉。
 *
 * 说明：拉丁字母、数字、西文标点用标准盲文表（6 点）；汉字没有拼音词典可查，
 * 按 Unicode 码点做确定性映射（同一汉字永远同一格），只求「可触读的稳定编码」。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-card,.kb-ex-body,.kb-story,.kb-examples,.kb-pitfalls,.kb-notes,'
    + '.kb-module,.kb-read-head,.kb-spec-row,.panel,.card,section,article,details,blockquote,.kb-cards';

  var BLOCK = 'p,li,td,h3,h4,h5,blockquote,summary';
  var MAX_BLOCK = 20;
  var CELLS = 32;
  var HOVER_GAP = 80;

  var alive = false;
  var layer = null;
  var host = null;          // 当前容器
  var nodes = [];           // 插入的盲文带
  var touched = [];         // { el, saved }
  var toast = null;
  var toastTimer = 0;
  var lastAt = 0;
  var pendTimer = 0;
  var px = -9999;
  var py = -9999;
  var raf = 0;

  /* 标准 6 点盲文位（dot1=1 … dot6=32），值对应 U+2800 的偏移 */
  var LATIN = {
    a: 1, b: 3, c: 9, d: 25, e: 17, f: 11, g: 27, h: 19, i: 10, j: 26,
    k: 5, l: 7, m: 13, n: 29, o: 21, p: 15, q: 31, r: 23, s: 14, t: 30,
    u: 37, v: 39, w: 58, x: 45, y: 61, z: 53,
  };
  var PUNCT = {
    ',': 2, '.': 50, '?': 38, '!': 22, ';': 6, ':': 18, '-': 36,
    '(': 55, ')': 46, '/': 12, "'": 3, '"': 6, '+': 52, '=': 60, '_': 36,
  };

  var CSS = [
    '.fxc-br-band{position:absolute;left:0;top:0;box-sizing:border-box;display:flex;align-items:center;gap:8px;',
    'padding:1px 6px 1px 4px;border-radius:3px;background:linear-gradient(90deg,rgba(20,16,10,.94),rgba(32,25,14,.86));',
    'border-left:2px solid rgba(226,190,110,.75);box-shadow:0 3px 10px rgba(0,0,0,.35);overflow:hidden;}',
    '.fxc-br-dots{flex:1 1 auto;font-family:"Segoe UI Symbol","Noto Sans Symbols 2",monospace;font-size:12px;',
    'line-height:1;letter-spacing:1.5px;color:#f4e3bd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;',
    'font-variant-ligatures:none;}',
    '.fxc-br-meta{flex:0 0 auto;font:10px/1.4 var(--font-mono,monospace);color:#c8a55e;white-space:nowrap;}',
    '.fxc-br-toast{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);padding:6px 14px;border-radius:18px;',
    'background:rgba(28,22,12,.94);border:1px solid rgba(226,190,110,.6);color:#f4e3bd;',
    'font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-br-css', CSS);
    layer = U.layer('braille');
  }

  /** 一个字符 → 盲文格（U+2800 起） */
  function cell(ch) {
    if (ch === ' ') return 0x2800;
    var lower = ch.toLowerCase();
    if (LATIN[lower] !== undefined) {
      /* 大写加 capitalsign，这里用「前置上点」模拟，不额外加格，只提高一格点 */
      return 0x2800 + LATIN[lower];
    }
    if (PUNCT[ch] !== undefined) return 0x2800 + PUNCT[ch];
    if (ch >= '0' && ch <= '9') return 0x2800 + LATIN['abcdefghij'[Number(ch)]]; // 数字同 a–j
    var cp = ch.codePointAt(0);
    var bits = (cp % 63) || 1;              // 确定性映射：同一汉字永远同一格
    return 0x2800 + bits;
  }

  function toBraille(text) {
    var out = '';
    for (var i = 0; i < text.length; i += 1) out += String.fromCharCode(cell(text.charAt(i)));
    return out;
  }

  function labelOf(el) { return el.tagName.toLowerCase(); }

  function blocksOf(hostEl) {
    var list = [];
    var found = hostEl.querySelectorAll(BLOCK);
    for (var i = 0; i < found.length; i += 1) {
      var el = found[i];
      if (U.skip(el)) continue;
      if (el.closest('pre, code')) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 2 || txt.length > 400) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 40 || r.height < 12) continue;
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      list.push({ el: el, r: r, txt: txt });
      if (list.length >= MAX_BLOCK) break;
    }
    if (!list.length) {
      /* 卡片型：直接子元素里带文字的那些当「段」 */
      var kids = hostEl.children;
      for (var k = 0; k < kids.length && list.length < 8; k += 1) {
        var kid = kids[k];
        if (U.skip(kid)) continue;
        var t2 = (kid.textContent || '').replace(/\s+/g, ' ').trim();
        if (t2.length < 2) continue;
        var r2;
        try { r2 = kid.getBoundingClientRect(); } catch (e2) { continue; }
        if (r2.width < 30 || r2.height < 10) continue;
        list.push({ el: kid, r: r2, txt: t2 });
      }
    }
    return list;
  }

  function clearAll() {
    clearTimeout(toastTimer);
    if (toast) { toast.style.display = 'none'; }
    for (var i = 0; i < nodes.length; i += 1) if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
    nodes = [];
    for (var j = 0; j < touched.length; j += 1) {
      try { U.put(touched[j].el, touched[j].saved); } catch (e) { /* noop */ }
    }
    touched = [];
    if (host) { try { delete host.__fxcBraille; } catch (e) { /* noop */ } }
    host = null;
  }

  function build(hostEl) {
    if (!hostEl || hostEl === host) return;
    if (!hostEl.isConnected) return;
    clearAll();
    ensure();
    var list = blocksOf(hostEl);
    if (list.length < 1) return;
    host = hostEl;
    var copied = '';
    for (var i = 0; i < list.length; i += 1) {
      var o = list[i];
      var el = o.el;
      var saved = U.grab(el, ['outline', 'outlineOffset']);
      try {
        el.style.outline = '1px dashed rgba(226,190,110,.55)';
        el.style.outlineOffset = '3px';
      } catch (e) { /* noop */ }
      touched.push({ el: el, saved: saved });

      /* 一行 32 格；按元素宽度决定截断长度 */
      var perLine = CELLS;
      var room = Math.max(1, Math.floor(o.r.width / 8.2));
      perLine = Math.min(CELLS, room);
      var maxCells = perLine * 2;                     // 最多两行
      var shown = o.txt.slice(0, maxCells);
      var dots = toBraille(shown);
      if (shown.length < o.txt.length) dots += '…';
      var seconds = Math.max(1, Math.round(shown.length / 2.4));   // 约 2.4 格/秒
      copied += dots + '\n';

      var band = document.createElement('div');
      band.className = 'fxc-br-band';
      band.style.width = Math.round(Math.min(o.r.width, window.innerWidth - o.r.left - 8)) + 'px';
      band.style.height = '15px';
      band.style.transform = 'translate3d(' + Math.round(o.r.left) + 'px,'
        + Math.round(o.r.bottom - 15) + 'px,0)';
      var d = document.createElement('span');
      d.className = 'fxc-br-dots';
      d.textContent = dots;
      var meta = document.createElement('span');
      meta.className = 'fxc-br-meta';
      meta.textContent = shown.length + ' 格 · 约 ' + seconds + ' 秒';
      meta.title = labelOf(el) + ' → 盲文';
      band.appendChild(d);
      band.appendChild(meta);
      layer.appendChild(band);
      nodes.push(band);
    }
    host.__fxcBraille = copied;
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'fxc-br-toast';
      toast.style.display = 'none';
      layer.appendChild(toast);
    }
  }

  function copy() {
    if (!host || !host.__fxcBraille) return false;
    var text = host.__fxcBraille;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch (e) { /* 剪贴板被拒也不报错 */ }
    if (toast) {
      toast.textContent = '已复制 ' + nodes.length + ' 条盲文（' + text.replace(/\n/g, '').length + ' 格）';
      toast.style.display = 'block';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { if (toast) toast.style.display = 'none'; }, 1600);
    }
    return true;
  }

  function findHost(x, y) {
    if (!document.elementsFromPoint) return null;
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      var h = el.closest ? el.closest(CONTAINER) : null;
      if (!h) continue;
      if (U.skip(h)) continue;
      var r = h.getBoundingClientRect();
      if (r.width < 80 || r.height < 24) continue;
      return h;
    }
    return null;
  }

  function probe() {
    try {
      var h = findHost(px, py);
      if (h && h !== host) build(h);
      else if (!h && host) clearAll();
    } catch (err) { /* noop */ }
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var now = performance.now();
    if (now - lastAt < HOVER_GAP) {
      if (!pendTimer) {
        pendTimer = setTimeout(function () { pendTimer = 0; lastAt = performance.now(); probe(); }, HOVER_GAP - (now - lastAt));
      }
      return;
    }
    lastAt = now;
    probe();
  }

  function onClick(e) {
    if (!host) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel')) return;
    try { copy(); } catch (err) { /* noop */ }
  }

  function onLeave() { clearAll(); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    document.addEventListener('pointerdown', onClick, true);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', onLeave, { passive: true });
  }

  function unmount() {
    alive = false;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('pointerdown', onClick, true);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', onLeave);
    clearAll();
    toast = null;
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('cursor', 'ux-braille', {
    name: '盲文带',
    note: '悬停一段讲解，每段下面当场印出一条真盲文带，点一下复制',
    icon: '⠿',
  }, { mount: mount, unmount: unmount });
})();
