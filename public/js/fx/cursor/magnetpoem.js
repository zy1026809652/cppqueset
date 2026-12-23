/**
 * magnetpoem.js —— ux-magnetpoem 磁贴诗
 *
 * 交互：点一下任何一段字 → 整段被切成 20~40 块冰箱磁贴（保留原字体与颜色、带厚度投影），
 * 原段淡到 0.25 继续占位；按住任意磁贴可以拖到页面别处粘住拼新句子；
 * 点空白处「清场」，磁贴全部飞回原位，原段恢复。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var PICK = 'p,li,blockquote,h3,h4,dd,.kb-card-hook,.kb-card-title';
  var MAX_TILE = 40;
  var MIN_TILE = 6;

  var alive = false;
  var layer = null;
  var host = null;
  var hostSaved = null;
  var tiles = [];
  var hint = null;
  var drag = null;
  var rafPending = false;
  var homeTimer = 0;

  var CSS = [
    '.fxc-mp-tile{position:absolute;left:0;top:0;pointer-events:auto !important;cursor:grab;',
    'padding:2px 6px;border-radius:3px;font-weight:600;line-height:1.35;white-space:pre;',
    'background:linear-gradient(180deg,#fbf7ec,#e8dfc9);color:#241a10;',
    'box-shadow:0 1px 0 #fff inset,0 3px 6px rgba(0,0,0,.32),0 1px 0 rgba(0,0,0,.28);',
    'transition:transform .28s cubic-bezier(.2,.8,.3,1),box-shadow .2s;will-change:transform;',
    'user-select:none;-webkit-user-select:none;touch-action:none;}',
    '.fxc-mp-tile.drag{cursor:grabbing;box-shadow:0 1px 0 #fff inset,0 12px 22px rgba(0,0,0,.45);z-index:2;}',
    '.fxc-mp-hint{position:absolute;left:0;top:0;padding:2px 8px;border-radius:3px;',
    'font:11px/1.6 var(--font-mono,monospace);color:#1d1409;background:rgba(251,247,236,.94);',
    'box-shadow:0 4px 14px rgba(0,0,0,.35);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-mp-css', CSS);
    layer = U.layer('magnetpoem');
    hint = document.createElement('div');
    hint.className = 'fxc-mp-hint';
    hint.style.display = 'none';
    layer.appendChild(hint);
  }

  function tokensOf(text) {
    var src = text.replace(/\s+/g, ' ').trim();
    if (src.length > 220) src = src.slice(0, 220);
    var raw = src.split(' ');
    var out = [];
    if (raw.length >= MIN_TILE) {
      for (var i = 0; i < raw.length && out.length < MAX_TILE; i += 1) {
        if (raw[i]) out.push(raw[i]);
      }
      return out;
    }
    /* 中文没有空格：按 2~3 字切块，凑到 20~40 块 */
    var chunk = src.length > 90 ? 3 : 2;
    for (var c = 0; c < src.length && out.length < MAX_TILE; c += chunk) {
      var piece = src.slice(c, c + chunk);
      if (piece.trim()) out.push(piece);
    }
    return out;
  }

  function clearTiles(flyHome) {
    if (homeTimer) { clearTimeout(homeTimer); homeTimer = 0; }
    var list = tiles;
    tiles = [];
    drag = null;
    if (flyHome && list.length) {
      for (var i = 0; i < list.length; i += 1) {
        var t = list[i];
        try {
          t.el.style.transition = 'transform .46s cubic-bezier(.3,.9,.3,1)';
          t.el.style.transform = 'translate3d(' + t.hx + 'px,' + t.hy + 'px,0) rotate(' + t.hr + 'deg)';
        } catch (e) { /* noop */ }
      }
      homeTimer = setTimeout(function () {
        for (var k = 0; k < list.length; k += 1) U.kill(list[k].el);
      }, 500);
    } else {
      for (var j = 0; j < list.length; j += 1) U.kill(list[j].el);
    }
    if (host && hostSaved) { try { U.put(host, hostSaved); } catch (e2) { /* noop */ } }
    host = null;
    hostSaved = null;
    if (hint) hint.style.display = 'none';
  }

  function build(el) {
    var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt.length < 6) return;
    var toks = tokensOf(txt);
    if (toks.length < MIN_TILE) return;
    if (toks.length > MAX_TILE) toks = toks.slice(0, MAX_TILE);

    ensure();
    clearTiles(false);
    host = el;
    hostSaved = U.grab(el, ['opacity', 'transition']);
    try {
      el.style.transition = 'opacity .25s';
      el.style.opacity = '0.25';
    } catch (e) { /* noop */ }

    var r;
    try { r = el.getBoundingClientRect(); } catch (e2) { return; }
    var cs;
    try { cs = getComputedStyle(el); } catch (e3) { cs = null; }
    var font = cs ? (cs.fontFamily || 'inherit') : 'inherit';
    var size = cs ? (cs.fontSize || '14px') : '14px';
    var color = cs ? (cs.color || '#241a10') : '#241a10';

    var startX = Math.max(8, r.left);
    var startY = Math.min(r.top, window.innerHeight - 90);
    var x = startX;
    var y = startY + 16;
    var rowH = 30;

    for (var i = 0; i < toks.length; i += 1) {
      var word = toks[i];
      var w = Math.max(26, word.length * 15 + 14);
      if (x + w > Math.min(r.right + 40, window.innerWidth - 8)) { x = startX; y += rowH; }
      if (y > window.innerHeight - 30) { y = window.innerHeight - 30; x = startX; }

      var node = document.createElement('div');
      node.className = 'fxc-mp-tile';
      node.textContent = word;
      node.style.fontFamily = font;
      node.style.fontSize = size;
      node.style.color = color;
      node.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
      layer.appendChild(node);

      tiles.push({
        el: node,
        hx: Math.round(x),
        hy: Math.round(y),
        hr: 0,
        word: word,
      });
      x += w + 6;
    }

    if (hint) {
      hint.style.display = 'block';
      hint.textContent = '磁贴 ' + tiles.length + ' 块 · 拖到别处造句 · 点空白处清场';
      hint.style.transform = 'translate3d(' + Math.round(U.clamp(r.left, 6, window.innerWidth - 300)) + 'px,'
        + Math.round(U.clamp(r.top - 26, 4, window.innerHeight - 26)) + 'px,0)';
    }
  }

  function pickParagraph(x, y) {
    if (!document.elementsFromPoint) return null;
    var stack = document.elementsFromPoint(x, y);
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      if (!el.matches || !el.matches(PICK)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 60 || r.height < 14) continue;
      return el;
    }
    return null;
  }

  function onDown(e) {
    if (e.button !== 0) return;
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel')) return;

    var tile = t.closest('.fxc-mp-tile');
    if (tile) {
      for (var i = 0; i < tiles.length; i += 1) if (tiles[i].el === tile) { startDrag(tiles[i], e); break; }
      return;
    }
    if (tiles.length) { clearTiles(true); return; }
    var el = pickParagraph(e.clientX, e.clientY);
    if (el) build(el);
  }

  function startDrag(t, e) {
    var m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(t.el.style.transform);
    drag = {
      tile: t,
      ox: m ? Number(m[1]) : t.hx,
      oy: m ? Number(m[2]) : t.hy,
      sx: e.clientX,
      sy: e.clientY,
      nx: m ? Number(m[1]) : t.hx,
      ny: m ? Number(m[2]) : t.hy,
    };
    try {
      t.el.classList.add('drag');
      t.el.style.transition = 'none';
    } catch (err) { /* noop */ }
    if (e.preventDefault) e.preventDefault();
  }

  function onMove(e) {
    if (!drag) return;
    drag.nx = drag.ox + (e.clientX - drag.sx);
    drag.ny = drag.oy + (e.clientY - drag.sy);
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(function () {
      rafPending = false;
      if (!drag) return;
      try {
        drag.tile.el.style.transform = 'translate3d(' + drag.nx.toFixed(1) + 'px,' + drag.ny.toFixed(1) + 'px,0)';
      } catch (err) { /* noop */ }
    });
  }

  function endDrag() {
    if (!drag) return;
    var t = drag.tile;
    t.hx = U.clamp(drag.nx, 0, window.innerWidth - 30);   // 粘在拖到的地方
    t.hy = U.clamp(drag.ny, 0, window.innerHeight - 26);
    try {
      t.el.classList.remove('drag');
      t.el.style.transition = '';
      t.el.style.transform = 'translate3d(' + Math.round(t.hx) + 'px,' + Math.round(t.hy) + 'px,0) rotate('
        + (Math.random() * 4 - 2).toFixed(1) + 'deg)';
    } catch (err) { /* noop */ }
    drag = null;
  }

  function onKey(e) {
    if (e.key === 'Escape' && tiles.length) clearTiles(true);
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', endDrag, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('blur', function () { if (tiles.length) clearTiles(true); });
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', endDrag, true);
    document.removeEventListener('keydown', onKey);
    clearTiles(false);
    if (layer) { U.kill(layer); layer = null; hint = null; }
  }

  window.FX.register('cursor', 'ux-magnetpoem', {
    name: '磁贴诗',
    note: '点一段话拆成冰箱贴，能真的拖着拼新句子',
    icon: '▦',
  }, { mount: mount, unmount: unmount });
})();
