/**
 * entropy.js —— ux-entropy 熵增
 *
 * 交互：指针停进一块内容 → 块内 3~8 段、共 80~400 个字逐字拆成 span，
 * 各自散到段内随机位置（带旋转、越远越淡），右上读数 S↑；
 * 点一下全体沿直线结晶归位（S↓）；离开 1.5s 自动把原文整段写回。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CONTAINER = '.kb-ex-body,.kb-story,.kb-examples,.kb-pitfalls,.kb-notes,.kb-read-head,'
    + '.panel,.card,.kb-module,section,article,details';
  var BLOCK = 'p,li,h3,h4,blockquote,dd';
  var MAX_CHARS = 400;
  var MAX_BLOCK = 8;
  var HOVER_GAP = 110;

  var alive = false;
  var layer = null;
  var badge = null;
  var host = null;
  var blocks = [];         // { el, html, spans: [] }
  var queue = new Map();
  var flushRaf = 0;
  var leaveTimer = 0;
  var lastAt = 0;
  var pendTimer = 0;
  var px = -9999, py = -9999;
  var crystallized = false;

  var CSS = [
    '.fxc-en-badge{position:absolute;left:0;top:0;padding:2px 8px;border-radius:3px;',
    'font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;color:#fff3e0;',
    'background:linear-gradient(180deg,rgba(70,18,10,.92),rgba(120,30,14,.92));',
    'border:1px solid rgba(255,140,80,.5);box-shadow:0 4px 14px rgba(0,0,0,.4);}',
    '.fxc-en-badge b{color:#ffb27a;}',
    '.fxc-en-ch{display:inline-block;will-change:transform,opacity;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-en-css', CSS);
    layer = U.layer('entropy');
    badge = document.createElement('div');
    badge.className = 'fxc-en-badge';
    badge.style.display = 'none';
    layer.appendChild(badge);
  }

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
        if (v.tr !== undefined) el.style.transition = v.tr;
        if (v.t !== undefined) el.style.transform = v.t;
        if (v.o !== undefined) el.style.opacity = v.o;
      } catch (e) { /* noop */ }
    }
    if (queue.size) scheduleFlush();
  }

  function restoreText() {
    if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = 0; }
    if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
    queue.clear();
    for (var i = 0; i < blocks.length; i += 1) {
      var b = blocks[i];
      try { if (b.el.isConnected && b.html != null) b.el.innerHTML = b.html; } catch (e) { /* noop */ }
    }
    blocks = [];
    host = null;
    crystallized = false;
    if (badge) badge.style.display = 'none';
  }

  function collect(hostEl) {
    var found = hostEl.querySelectorAll(BLOCK);
    var list = [];
    var total = 0;
    for (var i = 0; i < found.length && list.length < MAX_BLOCK; i += 1) {
      var el = found[i];
      if (U.skip(el)) continue;
      if (el.closest('pre, code, textarea')) continue;
      if (el.querySelector && el.querySelector('a,button,input,img,svg')) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length < 8) continue;
      if (txt.length > 200) txt = txt.slice(0, 200);
      if (total + txt.length > MAX_CHARS) txt = txt.slice(0, Math.max(0, MAX_CHARS - total));
      if (txt.length < 4) break;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 60 || r.height < 14) continue;
      list.push({ el: el, txt: txt, r: r });
      total += txt.length;
      if (total >= MAX_CHARS) break;
    }
    return list;
  }

  function scatter(hostEl) {
    if (!hostEl || hostEl === host) return;
    if (!hostEl.isConnected) return;
    restoreText();
    ensure();
    var list = collect(hostEl);
    if (list.length < 1) return;
    host = hostEl;

    var made = 0;
    for (var i = 0; i < list.length; i += 1) {
      var o = list[i];
      var el = o.el;
      var html = el.innerHTML;
      var spans = [];
      var frag = document.createDocumentFragment();
      for (var c = 0; c < o.txt.length; c += 1) {
        var ch = o.txt.charAt(c);
        if (ch === ' ') {
          frag.appendChild(document.createTextNode(' '));
          continue;
        }
        var sp = document.createElement('span');
        sp.className = 'fxc-en-ch';
        sp.textContent = ch;
        frag.appendChild(sp);
        spans.push(sp);
        made += 1;
      }
      try {
        el.textContent = '';
        el.appendChild(frag);
      } catch (e) { continue; }

      for (var s = 0; s < spans.length; s += 1) {
        var sp2 = spans[s];
        var ang = Math.random() * Math.PI * 2;
        var rad = 3 + Math.random() * 13;
        var dx = Math.cos(ang) * rad;
        var dy = Math.sin(ang) * rad;
        var rot = (Math.random() * 2 - 1) * 26;
        var op = 0.55 + Math.random() * 0.45;
        (function (node, x, y, r, a) {
          queue.set(node, {
            t: 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + r.toFixed(1) + 'deg)',
            o: String(a.toFixed(2)),
          });
        }(sp2, dx, dy, rot, op));
      }
      blocks.push({ el: el, html: html, spans: spans });
    }
    scheduleFlush();

    if (badge) {
      var hr = hostEl.getBoundingClientRect();
      var live = document.querySelectorAll('.fxc-en-ch').length || made;
      badge.style.display = 'block';
      badge.innerHTML = 'S <b>↑</b> 熵增 · ' + live + ' 字散架';
      badge.style.transform = 'translate3d(' + Math.round(U.clamp(hr.right - 168, 6, window.innerWidth - 180)) + 'px,'
        + Math.round(U.clamp(hr.top - 26, 4, window.innerHeight - 26)) + 'px,0)';
    }
    crystallized = false;
    scheduleLeave();
  }

  function crystallize() {
    if (!blocks.length) return;
    crystallized = true;
    var moved = 0;
    for (var i = 0; i < blocks.length; i += 1) {
      var spans = blocks[i].spans;
      for (var s = 0; s < spans.length; s += 1) {
        queue.set(spans[s], {
          tr: 'transform ' + (1.0 + Math.random() * 0.35).toFixed(2) + 's cubic-bezier(.2,.85,.25,1), opacity .8s',
          t: '',
          o: '1',
        });
        moved += 1;
      }
    }
    scheduleFlush();
    if (badge && host) {
      var hr = host.getBoundingClientRect();
      badge.innerHTML = 'S <b>↓</b> 结晶归位 · ' + moved + ' 字';
      badge.style.transform = 'translate3d(' + Math.round(U.clamp(hr.right - 186, 6, window.innerWidth - 196)) + 'px,'
        + Math.round(U.clamp(hr.top - 26, 4, window.innerHeight - 26)) + 'px,0)';
    }
    scheduleLeave();
  }

  function scheduleLeave() {
    if (leaveTimer) clearTimeout(leaveTimer);
    leaveTimer = setTimeout(function () {
      if (!alive) return;
      restoreText();
    }, crystallized ? 1500 : 2600);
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
      if (r.width < 160 || r.height < 40) continue;
      if (h !== host) scatter(h);
      else scheduleLeave();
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

  function onClick(e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel')) return;
    if (!blocks.length) return;
    if (!crystallized) crystallize();
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onClick, true);
    window.addEventListener('blur', restoreText);
    window.addEventListener('scroll', restoreText, { passive: true });
  }

  function unmount() {
    alive = false;
    if (pendTimer) { clearTimeout(pendTimer); pendTimer = 0; }
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onClick, true);
    window.removeEventListener('blur', restoreText);
    window.removeEventListener('scroll', restoreText);
    restoreText();
    if (layer) { U.kill(layer); layer = null; badge = null; }
  }

  window.FX.register('cursor', 'ux-entropy', {
    name: '熵增',
    note: '一段字逐字散架，点一下全体结晶归位',
    icon: '✳',
  }, { mount: mount, unmount: unmount });
})();
