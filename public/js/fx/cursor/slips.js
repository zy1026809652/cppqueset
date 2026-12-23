/**
 * slips.js —— ux-slips 简牍卷
 *
 * 交互：指针停进一块讲解区 → 区内所有段落被 cloneNode 成 6~24 列竖排竹简，
 * 文字自上而下、自右而左（writing-mode:vertical-rl），两道麻绳横跨捆住；
 * 原文一个字都不动。移开时整卷向左卷拢、0.3s 消失，卸载删全部克隆。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-ex-body,.kb-story,.kb-examples,.kb-pitfalls,.kb-notes,.kb-read,'
    + '.kb-module,.kb-ex-card,.panel,.card,section,article,details';
  var BLOCK = 'p,li,h3,h4,blockquote,dd';
  var MAX_COL = 18;
  var CHAR_PER_COL = 20;
  var HOVER_GAP = 100;

  var alive = false;
  var layer = null;
  var roll = null;
  var host = null;
  var strips = [];
  var lastAt = 0;
  var pendTimer = 0;
  var px = -9999, py = -9999;
  var closeTimer = 0;
  var closing = null;

  var CSS = [
    '.fxc-sl-roll{position:absolute;left:0;top:0;display:flex;flex-direction:row-reverse;gap:0;',
    'padding:16px 14px;border-radius:6px;box-sizing:border-box;transform-origin:100% 50%;',
    'background:linear-gradient(180deg,#3a2a17,#241a0e 60%,#1a1209);',
    'box-shadow:0 16px 40px rgba(0,0,0,.55),0 0 0 1px rgba(196,164,106,.35) inset;',
    'transition:transform .32s cubic-bezier(.4,0,.6,1), opacity .32s;}',
    '.fxc-sl-strip{position:relative;flex:0 0 auto;width:26px;height:100%;margin-left:2px;',
    'background:linear-gradient(90deg,#c9a76a,#e0c48d 30%,#d3b478 65%,#a9864e);',
    'border-radius:2px;box-shadow:0 1px 0 rgba(255,255,255,.25) inset,0 0 8px rgba(0,0,0,.35);',
    'writing-mode:vertical-rl;text-orientation:upright;overflow:hidden;',
    'font-size:12px;line-height:1.35;color:#231708;padding:6px 2px;box-sizing:border-box;',
    'letter-spacing:1px;word-break:break-all;}',
    '.fxc-sl-rope{position:absolute;left:6px;right:6px;height:3px;border-radius:2px;',
    'background:repeating-linear-gradient(90deg,#8d6b3c 0 4px,#b48b52 4px 8px);',
    'box-shadow:0 1px 2px rgba(0,0,0,.5);}',
    '.fxc-sl-cap{position:absolute;left:8px;bottom:-18px;font:10px/1.4 var(--font-mono,monospace);',
    'color:#d9bd85;white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sl-css', CSS);
    layer = U.layer('slips');
  }

  function killClosing() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = 0; }
    if (closing) { U.kill(closing); closing = null; }
  }

  function close(now) {
    if (!roll) { if (now) killClosing(); return; }
    var node = roll;
    roll = null;
    strips = [];
    host = null;
    if (now) { U.kill(node); killClosing(); return; }
    killClosing();
    closing = node;
    try {
      node.style.transform = node.__base + ' scaleX(.04)';
      node.style.opacity = '0';
    } catch (e) { /* noop */ }
    closeTimer = setTimeout(function () {
      closeTimer = 0;
      if (closing && closing !== node) return;
      U.kill(node);
      if (closing === node) closing = null;
    }, 340);
  }

  function collect(hostEl) {
    var found = hostEl.querySelectorAll(BLOCK);
    var list = [];
    for (var i = 0; i < found.length && list.length < MAX_COL; i += 1) {
      var el = found[i];
      if (U.skip(el)) continue;
      if (el.closest('pre, code')) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 2 || txt.length > 400) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 40 || r.height < 12) continue;
      list.push({ el: el, txt: txt.slice(0, CHAR_PER_COL), r: r });
    }
    return list;
  }

  function build(hostEl) {
    if (!hostEl || hostEl === host) return;
    var list = collect(hostEl);
    if (list.length < 1) return;
    killClosing();
    close(true);
    ensure();
    host = hostEl;

    var hr;
    try { hr = hostEl.getBoundingClientRect(); } catch (e) { return; }
    var cols = Math.min(list.length, MAX_COL);
    var w = cols * 28 + 28;
    var h = U.clamp(Math.min(hr.height, window.innerHeight * 0.62), 140, 520);

    var left = hr.left - w - 18;
    var dark = false;
    if (left < 8) {                              /* 左边放不下就叠右侧并压暗 */
      left = Math.min(hr.left + 12, window.innerWidth - w - 8);
      dark = true;
    }
    var top = U.clamp(hr.top, 8, window.innerHeight - h - 26);

    roll = document.createElement('div');
    roll.className = 'fxc-sl-roll';
    roll.style.width = w + 'px';
    roll.style.height = h + 'px';
    roll.__base = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)';
    roll.style.transform = roll.__base;
    roll.style.opacity = dark ? '0.62' : '1';

    for (var i = 0; i < cols; i += 1) {
      var s = document.createElement('div');
      s.className = 'fxc-sl-strip';
      s.textContent = list[i].txt;
      roll.appendChild(s);
      strips.push(s);
    }
    var cap = document.createElement('div');
    cap.className = 'fxc-sl-cap';
    cap.textContent = cols + ' 简 · 每简 ' + CHAR_PER_COL + ' 字 · cloneNode';
    roll.appendChild(cap);

    for (var k = 0; k < 2; k += 1) {
      var rope = document.createElement('div');
      rope.className = 'fxc-sl-rope';
      rope.style.top = (26 + k * (h - 60)) + 'px';
      roll.appendChild(rope);
    }
    layer.appendChild(roll);
    roll.style.transform = roll.__base + ' scaleX(.04)';
    void roll.offsetWidth;
    roll.style.transform = roll.__base;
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
      if (r.width < 200 || r.height < 60) continue;
      if (h !== host) build(h);
      return;
    }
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

  function onLeave() { close(false); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave);
    window.addEventListener('scroll', onLeave, { passive: true });
  }

  function unmount() {
    alive = false;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    killClosing();
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('scroll', onLeave);
    close(true);
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('cursor', 'ux-slips', {
    name: '简牍卷',
    note: '悬停一段话，它被抄成一卷竖排竹简，还捆着两道麻绳',
    icon: '▤',
  }, { mount: mount, unmount: unmount });
})();
