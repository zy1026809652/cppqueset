/**
 * narrator.js —— ux-narrator 开口
 *
 * 交互：点一下某块讲解 → 块内 6~20 段进播放队列，TTS 一段段念：
 * 念到哪个字，那个字背后就亮起一块半透明高亮（Range 定位），当前段描边、未读段压暗，
 * 角落电平条跟着跳。再点一下静音并全部还原。只在用户点击后发声（浏览器手势策略）。
 * 没有语音引擎时降级为「静默演示」：按每字 90ms 的节奏照样点亮。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-ex-body,.kb-story,.kb-examples,.kb-pitfalls,.kb-notes,.kb-read,'
    + '.panel,.card,section,article,.kb-module';
  var BLOCK = 'p,li,blockquote';
  var MAX_BLOCK = 20;
  var MAX_CHARS = 400;

  var alive = false;
  var layer = null;
  var hint = null;
  var meter = null;
  var bars = [];
  var hi = null;              // 逐字高亮块
  var host = null;
  var blocks = [];            // { el, saved, text }
  var idx = 0;
  var speaking = false;
  var utter = null;
  var fallbackTimer = 0;
  var meterRaf = 0;
  var amp = 0;
  var token = 0;

  var CSS = [
    '.fxc-na-hint{position:absolute;left:0;top:0;padding:2px 8px;border-radius:3px;white-space:nowrap;',
    'font:11px/1.6 var(--font-mono,monospace);color:#1a0f06;background:rgba(255,214,120,.94);',
    'box-shadow:0 4px 14px rgba(0,0,0,.35);}',
    '.fxc-na-hi{position:absolute;left:0;top:0;border-radius:2px;background:rgba(255,226,140,.42);',
    'box-shadow:0 0 10px rgba(255,210,110,.35);transition:transform .12s linear,width .12s linear,height .12s linear;}',
    '.fxc-na-meter{position:absolute;right:16px;bottom:18px;display:flex;align-items:flex-end;gap:3px;',
    'height:34px;padding:6px 8px;border-radius:6px;background:rgba(12,14,20,.82);',
    'border:1px solid rgba(255,214,120,.35);}',
    '.fxc-na-meter i{display:block;width:4px;height:4px;border-radius:1px;background:linear-gradient(180deg,#ffe08a,#e8a33c);',
    'transition:height .08s linear;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-na-css', CSS);
    layer = U.layer('narrator');
    hint = document.createElement('div');
    hint.className = 'fxc-na-hint';
    hint.style.display = 'none';
    layer.appendChild(hint);
    hi = document.createElement('div');
    hi.className = 'fxc-na-hi';
    hi.style.display = 'none';
    layer.appendChild(hi);
    meter = document.createElement('div');
    meter.className = 'fxc-na-meter';
    meter.style.display = 'none';
    for (var i = 0; i < 7; i += 1) {
      var bar = document.createElement('i');
      meter.appendChild(bar);
      bars.push(bar);
    }
    layer.appendChild(meter);
  }

  function clearAll() {
    token += 1;
    speaking = false;
    if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = 0; }
    if (meterRaf) { cancelAnimationFrame(meterRaf); meterRaf = 0; }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* noop */ }
    utter = null;
    try { window.getSelection && window.getSelection().removeAllRanges(); } catch (e2) { /* noop */ }
    for (var i = 0; i < blocks.length; i += 1) {
      try { if (blocks[i].el.isConnected) U.put(blocks[i].el, blocks[i].saved); } catch (e3) { /* noop */ }
    }
    blocks = [];
    host = null;
    idx = 0;
    if (hi) hi.style.display = 'none';
    if (meter) meter.style.display = 'none';
    if (hint) hint.style.display = 'none';
  }

  function showHint(text, el) {
    if (!hint) return;
    hint.style.display = 'block';
    hint.textContent = text;
    var r;
    try { r = el.getBoundingClientRect(); } catch (e) { r = { left: 20, top: 20 }; }
    hint.style.transform = 'translate3d(' + Math.round(U.clamp(r.left, 6, window.innerWidth - 260)) + 'px,'
      + Math.round(U.clamp(r.top - 26, 4, window.innerHeight - 28)) + 'px,0)';
  }

  function states(cur) {
    for (var i = 0; i < blocks.length; i += 1) {
      var el = blocks[i].el;
      if (!el.isConnected) continue;
      try {
        if (i < cur) {
          el.style.outline = '';
          el.style.outlineOffset = '';
          el.style.opacity = '1';
        } else if (i === cur) {
          el.style.outline = '1px solid rgba(255,206,110,.9)';
          el.style.outlineOffset = '3px';
          el.style.opacity = '1';
        } else {
          el.style.outline = '';
          el.style.opacity = '0.42';
        }
      } catch (e) { /* noop */ }
    }
  }

  function markChar(blockEl, at) {
    if (!hi || !blockEl) return;
    var text = (blockEl.textContent || '');
    if (at < 0) at = 0;
    if (at >= text.length) at = Math.max(0, text.length - 1);
    /* 在真实文本节点里定位到第 at 个字 */
    var node = null, offset = 0, acc = 0;
    var walker = document.createTreeWalker(blockEl, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) {
      var len = n.nodeValue.length;
      if (acc + len > at) { node = n; offset = at - acc; break; }
      acc += len;
    }
    if (!node) return;
    var r = null;
    try {
      var range = document.createRange();
      range.setStart(node, Math.min(offset, node.nodeValue.length));
      range.setEnd(node, Math.min(offset + 1, node.nodeValue.length));
      var rects = range.getClientRects();
      if (rects.length) r = rects[0];
    } catch (e) { /* noop */ }
    if (!r || (!r.width && !r.height)) { hi.style.display = 'none'; return; }
    hi.style.display = 'block';
    hi.style.width = Math.max(4, r.width) + 'px';
    hi.style.height = Math.max(10, r.height) + 'px';
    hi.style.transform = 'translate3d(' + r.left.toFixed(1) + 'px,' + r.top.toFixed(1) + 'px,0)';
  }

  function meterLoop() {
    if (!speaking) { if (meterRaf) cancelAnimationFrame(meterRaf); meterRaf = 0; return; }
    amp = Math.max(0, amp * 0.86 + Math.random() * 6);
    for (var i = 0; i < bars.length; i += 1) {
      var h = 4 + Math.abs(Math.sin(performance.now() / (140 + i * 23))) * (6 + amp);
      bars[i].style.height = Math.min(24, h).toFixed(1) + 'px';
    }
    meterRaf = requestAnimationFrame(meterLoop);
  }

  function speakNext(my) {
    if (!speaking || my !== token || !alive) return;
    if (idx >= blocks.length) {
      showHint('念完了 · 再点一次关掉', blocks[blocks.length - 1].el);
      speaking = false;
      if (meter) meter.style.display = 'none';
      if (hi) hi.style.display = 'none';
      return;
    }
    var b = blocks[idx];
    states(idx);
    var text = b.text.slice(0, MAX_CHARS);

    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
      silentDemo(b, text, my);
      return;
    }

    try {
      utter = new window.SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      utter.rate = 0.98;
      utter.pitch = 1.02;
      utter.onboundary = function (ev) {
        if (my !== token) return;
        if (typeof ev.charIndex === 'number') markChar(b.el, ev.charIndex);
        amp = Math.min(18, amp + 5);
      };
      utter.onend = function () {
        if (my !== token) return;
        idx += 1;
        speakNext(my);
      };
      utter.onerror = function () {
        if (my !== token) return;
        /* 引擎报错：降级成静默演示，不残留声音 */
        speaking = true;
        silentDemo(b, text, my);
      };
      window.speechSynthesis.speak(utter);
      if (!meterRaf) meterRaf = requestAnimationFrame(meterLoop);
    } catch (e) {
      silentDemo(b, text, my);
    }
  }

  function silentDemo(b, text, my) {
    var chars = Math.max(1, text.length);
    var at = 0;
    showHint('静默演示（无语音引擎）· 第 ' + (idx + 1) + '/' + blocks.length + ' 段', b.el);
    if (meter) meter.style.display = 'flex';
    if (!meterRaf) meterRaf = requestAnimationFrame(meterLoop);
    function step() {
      if (!speaking || my !== token || !alive) return;
      if (at >= chars) { idx += 1; speakNext(my); return; }
      markChar(b.el, at);
      at += 2;
      amp = Math.min(18, amp + 3);
      fallbackTimer = setTimeout(step, 120);
    }
    step();
  }

  function start(hostEl) {
    ensure();
    var found = hostEl.querySelectorAll(BLOCK);
    var list = [];
    for (var i = 0; i < found.length && list.length < MAX_BLOCK; i += 1) {
      var el = found[i];
      if (U.skip(el)) continue;
      if (el.closest('pre, code, textarea')) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 4) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 60 || r.height < 12) continue;
      list.push({ el: el, text: txt, saved: U.grab(el, ['outline', 'outlineOffset', 'opacity', 'transition']) });
    }
    if (!list.length) return false;

    clearAll();
    token += 1;
    var my = token;
    host = hostEl;
    blocks = list;
    idx = 0;
    speaking = true;
    if (meter) meter.style.display = 'flex';
    showHint('开口 · ' + blocks.length + ' 段 · 再点静音', blocks[0].el);
    states(0);
    speakNext(my);
    return true;
  }

  function onDown(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    if (speaking || host) { clearAll(); return; }
    var stack;
    try { stack = document.elementsFromPoint(e.clientX, e.clientY) || []; } catch (err) { stack = []; }
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      var h = el.closest ? el.closest(CONTAINER) : null;
      if (!h || U.skip(h)) continue;
      var r;
      try { r = h.getBoundingClientRect(); } catch (e2) { continue; }
      if (r.width < 160 || r.height < 40) continue;
      if (start(h)) return;
    }
  }

  function onKey(e) { if (e.key === 'Escape' && (speaking || host)) clearAll(); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', function () { if (speaking) clearAll(); });
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('keydown', onKey);
    clearAll();
    bars = [];
    if (layer) { U.kill(layer); layer = null; hint = null; meter = null; hi = null; }
  }

  window.FX.register('cursor', 'ux-narrator', {
    name: '开口',
    note: '点一段讲解，它真的念出来，念到哪个字哪个字就亮',
    icon: '◔',
  }, { mount: mount, unmount: unmount });
})();
