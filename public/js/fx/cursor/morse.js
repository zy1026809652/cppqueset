/**
 * morse.js —— ux-morse 电报码
 *
 * 交互：指针停进一块讲解区 → 区内每个文字块（6~30 个）的正文当场变成摩斯码
 * （字母→·−、词间 /）；点一下用 WebAudio 从第一块起逐块嘀嗒播出来（点 90ms、划 270ms），
 * 当前块描边点亮；再点停止、全部还原原文。离开/卸载立刻静音并复原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-ex-body,.kb-story,.kb-examples,.kb-pitfalls,.kb-notes,.kb-read,'
    + '.kb-module,.panel,.card,section,article,details,.kb-ex';
  var BLOCK = 'p,li,h3,h4,h5,blockquote,summary,dd';
  var MAX_BLOCK = 30;
  var MAX_CHARS = 120;
  var HOVER_GAP = 90;

  var MORSE = {
    a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....',
    i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.',
    q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-',
    y: '-.--', z: '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
    '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.',
    ':': '---...', ';': '-.-.-.', '-': '-....-', '(': '-.--.', ')': '-.--.-',
    '"': '.-..-.', "'": '.----.', '=': '-...-', '+': '.-.-.',
  };

  var alive = false;
  var layer = null;
  var host = null;
  var blocks = [];           // { el, html, text, saved }
  var playing = false;
  var token = 0;
  var timers = [];
  var audio = null;
  var hint = null;
  var lastAt = 0;
  var px = -9999;
  var py = -9999;
  var pendTimer = 0;

  var CSS = [
    '.fxc-mo-hint{position:absolute;left:0;top:0;padding:3px 9px;border-radius:3px;',
    'font:11px/1.6 var(--font-mono,monospace);color:#0d1a10;background:linear-gradient(180deg,#b9f0c4,#5fd07b);',
    'white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.35);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-mo-css', CSS);
    layer = U.layer('morse');
    hint = document.createElement('div');
    hint.className = 'fxc-mo-hint';
    hint.style.display = 'none';
    layer.appendChild(hint);
  }

  /* 汉字用「中文电码」的形态：四位数字码，按码点确定性生成（同一字永远同一码） */
  function cc4(cp) {
    var v = ((cp * 2654435761) >>> 0) % 10000;
    return ('000' + v).slice(-4);
  }

  function toMorse(text) {
    var out = '';
    var src = text.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
    for (var i = 0; i < src.length; i += 1) {
      if (out.length > 150) { out += ' …'; break; }
      var ch = src.charAt(i);
      if (ch === ' ') { out += ' / '; continue; }
      var key = ch.toLowerCase();
      var code = MORSE[key];
      if (code) { out += code + ' '; continue; }
      var cp = ch.codePointAt(0);
      if (cp > 0x2E80) {
        /* 汉字：四位电码 → 数字摩斯 */
        var digits = cc4(cp);
        var seg = '';
        for (var k = 0; k < 4; k += 1) seg += (MORSE[digits.charAt(k)] || '.') + ' ';
        out += seg + ' ';
        continue;
      }
      out += '.. ';
    }
    return out.trim();
  }

  function clearTimers() {
    for (var i = 0; i < timers.length; i += 1) clearTimeout(timers[i]);
    timers = [];
  }

  function beep(len, freq) {
    return len; // 2026-12-23 全站永久静音
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return 0;
      if (!audio) audio = new AC();
      if (audio.state === 'suspended') audio.resume();
      var t0 = audio.currentTime;
      var o = audio.createOscillator();
      var g = audio.createGain();
      o.type = 'square';
      o.frequency.value = freq || 640;
      o.connect(g);
      g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.008);
      g.gain.setValueAtTime(0.035, t0 + len / 1000 - 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len / 1000);
      o.start(t0);
      o.stop(t0 + len / 1000 + 0.01);
    } catch (e) { /* 静音也能跑 */ }
    return len;
  }

  function restoreBlocks() {
    for (var i = 0; i < blocks.length; i += 1) {
      var b = blocks[i];
      try {
        if (!b.el.isConnected) continue;
        if (b.html != null) b.el.innerHTML = b.html;
        else b.el.textContent = b.text;
        U.put(b.el, b.saved);
        b.el.removeAttribute('data-fxc-morse');
        delete b.el.__fxcMorse;
      } catch (e) { /* noop */ }
    }
    blocks = [];
    host = null;
    if (hint) hint.style.display = 'none';
  }

  function stop(silent) {
    playing = false;
    token += 1;
    clearTimers();
    for (var i = 0; i < blocks.length; i += 1) {
      try {
        blocks[i].el.style.outline = blocks[i].saved.outline || '';
        blocks[i].el.style.boxShadow = blocks[i].saved.boxShadow || '';
      } catch (e) { /* noop */ }
    }
    if (!silent) restoreBlocks();
    if (hint) hint.style.display = 'none';
  }

  function blocksOf(hostEl) {
    var found = hostEl.querySelectorAll(BLOCK);
    var list = [];
    for (var i = 0; i < found.length && list.length < MAX_BLOCK; i += 1) {
      var el = found[i];
      if (U.skip(el)) continue;
      if (el.closest('pre, code, textarea')) continue;
      if (el.querySelector && el.querySelector('a,button,input,svg,img,textarea,pre')) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 4 || txt.length > 400) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 40 || r.height < 12) continue;
      if (r.bottom < -40 || r.top > window.innerHeight + 40) continue;
      list.push({ el: el, text: txt, r: r });
    }
    return list;
  }

  function convert(hostEl) {
    if (!hostEl || hostEl === host) return;
    stop(false);
    ensure();
    var list = blocksOf(hostEl);
    if (list.length < 1) return;
    host = hostEl;
    for (var i = 0; i < list.length; i += 1) {
      var o = list[i];
      var el = o.el;
      var saved = U.grab(el, ['outline', 'outlineOffset', 'boxShadow', 'transition']);
      var html = el.innerHTML;
      var morse = toMorse(o.text);
      try {
        el.style.transition = 'outline-color .2s, box-shadow .2s';
        el.textContent = morse;
        el.setAttribute('data-fxc-morse', morse);
      } catch (e) { /* noop */ }
      blocks.push({ el: el, html: html, text: o.text, saved: saved });
    }
    if (hint) {
      hint.style.display = 'block';
      hint.textContent = '电报码 · ' + blocks.length + ' 块 · 点击开始嘀嗒';
      var r0 = list[0].r;
      hint.style.transform = 'translate3d(' + U.clamp(r0.left, 4, window.innerWidth - 240) + 'px,'
        + U.clamp(r0.top - 28, 6, window.innerHeight - 30) + 'px,0)';
    }
  }

  /** 逐块播放：块内按码元节奏排时间，块间留 400ms */
  function play() {
    if (!blocks.length) return;
    playing = true;
    var my = ++token;
    var total = 0;
    var limit = Math.min(blocks.length, 6);

    for (var i = 0; i < limit; i += 1) {
      (function (idx) {
        var b = blocks[idx];
        var full = b.el.getAttribute('data-fxc-morse') || '';
        var morse = full.slice(0, 72);          // 单块最多播 72 个码元，约 13s
        var t0 = total;
        var delay = setTimeout(function () {
          if (!alive || my !== token || !b.el.isConnected) return;
          try {
            b.el.style.outline = '1px solid rgba(95,208,123,.85)';
            b.el.style.outlineOffset = '3px';
            b.el.style.boxShadow = '0 0 22px rgba(95,208,123,.32)';
            if (hint) {
              var rr = b.el.getBoundingClientRect();
              hint.style.display = 'block';
              hint.textContent = '▶ 第 ' + (idx + 1) + '/' + limit + ' 块 · ' + morse.slice(0, 18);
              hint.style.transform = 'translate3d(' + U.clamp(rr.left, 4, window.innerWidth - 260) + 'px,'
                + U.clamp(rr.top - 28, 6, window.innerHeight - 30) + 'px,0)';
            }
          } catch (e) { /* noop */ }
        }, t0);
        timers.push(delay);

        /* 码元排程：点 90 / 划 270 / 元内 90 / 字符间 210 / 词间 420 */
        var cursor = t0;
        for (var c = 0; c < morse.length; c += 1) {
          var sym = morse.charAt(c);
          var len = 0;
          if (sym === '.') len = 90;
          else if (sym === '-') len = 270;
          else if (sym === '/') { cursor += 420; continue; }
          else { cursor += 210; continue; }
          (function (at, ms, ch) {
            var tm = setTimeout(function () {
              if (!alive || my !== token || playing !== true) return;
              beep(ms, ch === '-' ? 600 : 720);
            }, at);
            timers.push(tm);
          }(cursor, len, sym));
          cursor += len + 90;
        }
        total = total + cursor - t0 + 400;
      }(i));
    }

    var endTimer = setTimeout(function () {
      if (my !== token) return;
      stop(false);
    }, total + 200);
    timers.push(endTimer);

    if (hint) hint.textContent = '▶ 正在发报 ' + limit + ' 块…（再点一次停止）';
  }

  function probe() {
    if (playing) return;
    if (!document.elementsFromPoint) return;
    var stack = document.elementsFromPoint(px, py);
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      var h = el.closest ? el.closest(CONTAINER) : null;
      if (!h || U.skip(h)) continue;
      var r;
      try { r = h.getBoundingClientRect(); } catch (err) { continue; }
      if (r.width < 160 || r.height < 40) continue;
      if (h !== host) convert(h);
      return;
    }
  }

  /* 节流 90ms，但补一次尾调用：鼠标停下来那一刻也要生效 */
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

  function onClick(e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel')) return;
    if (!blocks.length) return;
    if (playing) stop(false);
    else play();
  }

  function onLeave() { if (playing) stop(false); else restoreBlocks(); }

  function onKey(e) { if (e.key === 'Escape' && blocks.length) stop(false); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onClick, true);
    document.addEventListener('pointerleave', onLeave, { passive: true });
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', onLeave, { passive: true });
  }

  function unmount() {
    alive = false;
    token += 1;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    clearTimers();
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onClick, true);
    document.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', onLeave);
    playing = false;
    restoreBlocks();
    try { if (audio) { audio.close(); audio = null; } } catch (e) { /* noop */ }
    if (layer) { U.kill(layer); layer = null; hint = null; }
  }

  window.FX.register('cursor', 'ux-morse', {
    name: '电报码',
    note: '一段话当场变成嘀嗒声，点一下真的从头播到尾',
    icon: '⌁',
  }, { mount: mount, unmount: unmount });
})();
