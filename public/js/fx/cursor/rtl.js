/**
 * rtl.js —— ux-rtl 倒着读
 *
 * 交互：光标压在段落上，这段文字**真的被倒过来排版**（direction:rtl + bidi-override），
 * 字序从右往左重排、标点跑到行首；移开后 0.8 秒恢复正常书写方向。
 * 文字学：书写方向本来就不是天生的，NaCl 时代人人都从右往左。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = 'p, li, h1, h2, h3, h4, .kb-card p, .lv-card, .panel p, td, blockquote, .note, .tip';
  var alive = false;
  var raf = 0;
  var target = null;
  var saved = null;
  var releasedAt = 0;
  var lastSet = 0;
  var px = -9999;
  var py = -9999;

  function pickText(x, y) {
    if (!document.elementsFromPoint) return null;
    var list = document.elementsFromPoint(x, y);
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      if (U.skip(el)) continue;
      if (!el.matches || !el.matches(SEL)) continue;
      var txt = (el.textContent || '').trim();
      if (txt.length < 4 || txt.length > 400) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 14) continue;
      return el;
    }
    return null;
  }

  function flip(el) {
    if (el === target) { lastSet = performance.now(); return; }
    if (target && saved) U.put(target, saved);
    target = el;
    if (!el) return;
    saved = U.grab(el, ['direction', 'unicodeBidi', 'textAlign', 'transition']);
    el.style.transition = 'letter-spacing .3s';
    el.style.direction = 'rtl';
    el.style.unicodeBidi = 'bidi-override';
    el.style.textAlign = 'right';
    lastSet = performance.now();
    releasedAt = 0;
  }

  function loop() {
    if (!alive) return;
    if (target && lastSet && performance.now() - lastSet > 820) {
      if (saved) U.put(target, saved);
      saved = null;
      target = null;
    }
    raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var el = pickText(px, py);
    if (el) flip(el);
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    if (target && saved) U.put(target, saved);
    target = null;
    saved = null;
  }

  window.FX.register('cursor', 'ux-rtl', {
    name: '倒着读',
    note: '压住的段落真的从右往左重排，标点全跑到行首',
    icon: '⇤',
  }, { mount: mount, unmount: unmount });
})();
