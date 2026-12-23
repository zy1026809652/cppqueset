/**
 * radical.js —— ux-radical 拆字
 *
 * 交互：划过一个汉字，它当场裂成左右两半向两侧飞开，
 * 而且**宿主元素的字距真的被撑开**——页面上的文字跟着挪位，700ms 后合拢。
 * 这是文字学（小学·字形）的「部件拆解」：把字当零件看。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var alive = false;
  var last = 0;
  var raf = 0;
  var pieces = [];
  var restore = [];
  var MAX = 7;
  var HAN = /[\u3400-\u9fff]/;

  var CSS = [
    '.fxc-rp-half{position:absolute;left:0;top:0;pointer-events:none;white-space:pre;',
    'font-weight:700;will-change:transform,opacity;text-shadow:0 0 10px rgba(0,240,255,.35);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-rp-css', CSS);
    layer = U.layer('radical');
  }

  function putBack(el, prop, val) {
    if (!el || !el.isConnected) return;
    if (val === '') el.style[prop] = '';
    else el.style[prop] = val;
  }

  function charAt(x, y) {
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
    } catch (err) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host || U.skip(host)) return null;
    var data = node.data || '';
    if (data.length < 1) return null;
    /* 取指针附近的一个汉字（不是汉字就放弃，保持克制） */
    var idx = Math.min(off, data.length - 1);
    if (!HAN.test(data.charAt(idx))) {
      var back = idx - 1;
      if (back < 0 || !HAN.test(data.charAt(back))) return null;
      idx = back;
    }
    var ch = data.charAt(idx);
    var rng = document.createRange();
    try {
      rng.setStart(node, idx);
      rng.setEnd(node, idx + 1);
      var rect = rng.getBoundingClientRect();
      if (!rect || rect.width < 2) return null;
      return { ch: ch, rect: rect, host: host };
    } catch (err) { return null; }
  }

  function split(x, y) {
    var hit = charAt(x, y);
    if (!hit) return;
    var r = hit.rect;
    var cs = getComputedStyle(hit.host);
    var size = Math.min(64, r.height * 1.06);

    /* 真去撑开字距：inline 元素上无效，要作用到最近的块级宿主 */
    var blk = hit.host;
    while (blk && blk !== document.body && getComputedStyle(blk).display === 'inline') blk = blk.parentElement;
    if (blk && blk !== document.body && !blk.getAttribute('data-fxc-rp')) {
      var prevLs = blk.style.letterSpacing || '';
      blk.setAttribute('data-fxc-rp', '1');
      restore.push({ el: blk, prop: 'letterSpacing', val: prevLs, at: performance.now() + 700 });
      blk.style.transition = 'letter-spacing .34s cubic-bezier(.34,1.2,.64,1)';
      blk.style.letterSpacing = '0.16em';
    }

    var mk = function (clip, dir) {
      var d = document.createElement('div');
      d.className = 'fxc-rp-half';
      d.textContent = hit.ch;
      d.style.fontSize = size + 'px';
      d.style.fontFamily = cs.fontFamily;
      d.style.fontWeight = cs.fontWeight;
      d.style.color = cs.color;
      d.style.lineHeight = String(size);
      d.style.transform = 'translate3d(' + r.left + 'px,' + (r.top - (size - r.height) / 2) + 'px,0)';
      d.style.clipPath = clip;
      layer.appendChild(d);
      return { el: d, x: r.left, y: r.top - (size - r.height) / 2, dir: dir, t: 0, life: 760, rot: 0 };
    };
    pieces.push(mk('inset(0 50% 0 0)', -1));
    pieces.push(mk('inset(0 0 0 50%)', 1));

    if (pieces.length > MAX) {
      var dead = pieces.shift();
      if (dead.el.parentNode) dead.el.parentNode.removeChild(dead.el);
    }
  }

  function loop(now) {
    if (!alive) return;
    for (var i = pieces.length - 1; i >= 0; i -= 1) {
      var p = pieces[i];
      if (!p.t) p.t0 = now;
      p.t = now - p.t0;
      var k = p.t / p.life;
      if (k >= 1) {
        if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
        pieces.splice(i, 1);
        continue;
      }
      /* 前 55% 裂开，后 45% 合拢 */
      var s = k < 0.55 ? (k / 0.55) : (1 - (k - 0.55) / 0.45);
      var push = Math.sin(s * Math.PI * 0.5) * 13 * p.dir;
      var rise = -Math.sin(s * Math.PI) * 3;
      p.rot = p.dir * Math.sin(s * Math.PI) * 7;
      p.el.style.transform = 'translate3d(' + (p.x + push) + 'px,' + (p.y + rise) + 'px,0) rotate(' + p.rot.toFixed(2) + 'deg)';
      p.el.style.opacity = String(k > 0.86 ? (1 - k) / 0.14 : 1);
    }
    /* 合拢完成后把字距还原 */
    for (var j = restore.length - 1; j >= 0; j -= 1) {
      var rec = restore[j];
      if (!rec.el.isConnected) { restore.splice(j, 1); continue; }
      if (performance.now() - rec.at > 760) {
        putBack(rec.el, rec.prop, rec.val);
        rec.el.removeAttribute('data-fxc-rp');
        restore.splice(j, 1);
      } else if (!rec.at) rec.at = performance.now();
    }
    raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 170) return;
    last = now;
    split(e.clientX, e.clientY);
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    for (var i = 0; i < pieces.length; i += 1) if (pieces[i].el.parentNode) pieces[i].el.parentNode.removeChild(pieces[i].el);
    pieces = [];
    for (var j = 0; j < restore.length; j += 1) {
      putBack(restore[j].el, restore[j].prop, restore[j].val);
      if (restore[j].el) restore[j].el.removeAttribute('data-fxc-rp');
    }
    restore = [];
    U.dropStyle('fxc-rp-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-radical', {
    name: '拆字',
    note: '划过汉字裂成两半，页面字距真的被撑开',
    icon: '⼢',
  }, { mount: mount, unmount: unmount });
})();
