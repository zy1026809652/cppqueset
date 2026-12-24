/**
 * picktext.js —— ux-picktext 拾字
 *
 * 交互：光标划过页面上的文字，真的把指针下的那几个字「抄出来」——
 * 用 Range 精确取字符、连字形一起飘走，原地留一道荧光笔痕，1.6 秒后褪掉。
 * 尾迹不再是彩色小点，是你刚读过的那句话本身。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var chips = [];
  var MAX = 14;
  var lastDraw = 0;
  var px = -9999;
  var py = -9999;

  var CSS = [
    '.fxc-pt-chip{position:absolute;left:0;top:0;will-change:transform,opacity;',
    'font-family:var(--font-mono,monospace);font-weight:700;white-space:pre;pointer-events:none;',
    'color:#04121a;background:linear-gradient(180deg,#ffe9a3,#ffd166);padding:1px 4px;border-radius:2px;',
    'box-shadow:0 6px 16px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.18);}',
    '.fxc-pt-mark{position:absolute;left:0;top:0;background:rgba(255,209,102,.34);',
    'border-bottom:1px solid rgba(255,209,102,.9);border-radius:1px;will-change:opacity;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-pt-css', CSS);
    layer = U.layer('picktext');
  }

  /** 指针下的字符：返回 { text, rect } */
  function charAt(x, y) {
    var node = null;
    var offset = 0;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) { node = p.offsetNode; offset = p.offset; }
      } else if (document.caretRangeFromPoint) {
        var r = document.caretRangeFromPoint(x, y);
        if (r && r.startContainer && r.startContainer.nodeType === 3) { node = r.startContainer; offset = r.startOffset; }
      }
    } catch (err) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host) return null;
    if (U.skip(host)) return null;
    if (host.closest && host.closest('.fxc-layer, .cz, .cz-panel')) return null;

    var data = node.data || '';
    if (!data.trim() || data.length < 2) return null;

    /* 以指针为中心取 2–5 个字，避免把整段都抄走 */
    var from = Math.max(0, offset - 1);
    var take = Math.min(4, data.length - from);
    var piece = data.substr(from, take);
    if (!piece || !piece.trim()) {
      from = Math.max(0, offset - 3);
      take = Math.min(5, data.length - from);
      piece = data.substr(from, take);
    }
    if (!piece.trim()) return null;

    var rng = document.createRange();
    try {
      rng.setStart(node, from);
      rng.setEnd(node, Math.min(data.length, from + take));
      var rect = rng.getBoundingClientRect();
      if (!rect || rect.width < 1) return null;
      return { text: piece, rect: rect, host: host };
    } catch (err) { return null; }
  }

  function spawn(x, y) {
    var hit = charAt(x, y);
    if (!hit) return;
    var r = hit.rect;

    /* 原地留一道笔痕 */
    var mark = document.createElement('div');
    mark.className = 'fxc-pt-mark';
    mark.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
    mark.style.width = r.width + 'px';
    mark.style.height = r.height + 'px';
    layer.appendChild(mark);

    /* 抄出来的字 */
    var chip = document.createElement('div');
    chip.className = 'fxc-pt-chip';
    chip.textContent = hit.text.replace(/\s+/g, ' ');
    chip.style.fontSize = Math.max(10, Math.min(20, r.height * 0.92)) + 'px';
    chip.style.transform = 'translate3d(' + r.left + 'px,' + (r.top - 2) + 'px,0)';
    layer.appendChild(chip);

    chips.push({
      el: chip, mark: mark,
      x: r.left, y: r.top,
      vx: U.rand(-0.35, 0.35),
      vy: U.rand(-0.95, -0.45),
      rot: U.rand(-9, 9),
      t: 0,
      life: U.rand(900, 1500),
    });

    if (chips.length > MAX) {
      var dead = chips.shift();
      if (dead.el.parentNode) dead.el.parentNode.removeChild(dead.el);
      if (dead.mark && dead.mark.parentNode) dead.mark.parentNode.removeChild(dead.mark);
    }
    kick();
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(45) : 22;
    if (lastDraw && now - lastDraw < minGap) {
      if (chips.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    var dt = Math.min(50, now - (last || now));
    last = now;
    for (var i = chips.length - 1; i >= 0; i -= 1) {
      var c = chips[i];
      c.t += dt;
      var k = c.t / c.life;
      if (k >= 1) {
        if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
        if (c.mark && c.mark.parentNode) c.mark.parentNode.removeChild(c.mark);
        chips.splice(i, 1);
        continue;
      }
      c.x += c.vx * dt * 0.06;
      c.y += c.vy * dt * 0.06;
      c.rot += (c.vx > 0 ? 1 : -1) * dt * 0.01;
      c.el.style.transform = 'translate3d(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px,0) rotate(' + c.rot.toFixed(1) + 'deg)';
      c.el.style.opacity = (k < 0.62 ? 1 : 1 - (k - 0.62) / 0.38).toFixed(2);
      if (c.mark) {
        c.mark.style.opacity = Math.max(0, 0.9 - k * 1.8).toFixed(2);
        if (k > 0.55 && c.mark.parentNode) { c.mark.parentNode.removeChild(c.mark); c.mark = null; }
      }
    }
    if (chips.length) raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var now = performance.now();
    if (now - last2 < 75) return;      // 节流：一次移动只抄一小把
    last2 = now;
    spawn(px, py);
  }
  var last2 = 0;

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    lastDraw = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    for (var i = 0; i < chips.length; i += 1) {
      var c = chips[i];
      if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
      if (c.mark && c.mark.parentNode) c.mark.parentNode.removeChild(c.mark);
    }
    chips = [];
    U.dropStyle('fxc-pt-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-picktext', {
    name: '拾字',
    note: '划过文字把它抄走，原地留一道荧光笔痕',
    icon: '⌦',
  }, { mount: mount, unmount: unmount });
})();
