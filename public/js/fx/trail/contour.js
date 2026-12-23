/**
 * contour.js —— ux-contour 等高线图
 *
 * 交互：页面上的每块（section / 卡片 / 面板 / 代码块 / 标题）都是一座岛。
 * 光标经过时，最近的 6 座岛**真的被套上等高环**——box-shadow 多重外环按该块
 * 高度决定环数与间距，outline 虚线画海岸线；光标所在的那座弹出「▲ 海拔 + 地名」，
 * 覆盖层再补一圈等高接缝。850ms 后环、线、标签一起撤掉并整串写回。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = 'section, article, .kb-card, .level-card, .panel, pre, .kb-module, .kb-module-head, .badge, h1, h2';
  var layer = null;
  var tag = null;
  var seam = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var px = -400;
  var py = -400;
  var islands = [];
  var recs = [];
  var MAX = 18;
  var cacheAt = 0;
  var repaint = 0;

  var CSS = [
    '.fxc-ct-tag{position:absolute;left:0;top:0;white-space:nowrap;padding:3px 8px;border-radius:5px;',
    'pointer-events:none;opacity:0;transition:opacity .16s linear;',
    'font:700 10px/1.6 var(--font-mono,monospace);color:#04170f;background:rgba(146,226,188,.95);',
    'box-shadow:0 5px 16px rgba(0,0,0,.32);}',
    '.fxc-ct-tag.on{opacity:1;}',
    '.fxc-ct-tag i{font-style:normal;opacity:.6;margin-left:5px;}',
    '.fxc-ct-seam{position:absolute;left:0;top:0;border:1px dashed rgba(126,232,180,.8);',
    'border-radius:42%;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-ct-css', CSS);
    layer = U.layer('contour');
    tag = document.createElement('div');
    tag.className = 'fxc-ct-tag';
    tag.textContent = '▲ 1240';
    layer.appendChild(tag);
    seam = document.createElement('div');
    seam.className = 'fxc-ct-seam';
    seam.style.opacity = '0';
    layer.appendChild(seam);
  }

  function cache() {
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var out = [];
    var nodes;
    try { nodes = document.querySelectorAll(SEL); } catch (err) { nodes = []; }
    for (var i = 0; i < nodes.length && out.length < 44; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 70 || r.height < 34) continue;
      if (r.bottom < -80 || r.top > vh + 80 || r.right < -80 || r.left > vw + 80) continue;
      if (r.width * r.height > vw * vh * 0.62) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      out.push({
        el: el, r: r, h: r.height,
        name: txt.slice(0, 12) || el.tagName.toLowerCase(),
        alt: Math.round(r.height * 3 + (vh - r.top) * 0.4 + 120),
        x: r.left + r.width / 2, y: r.top + r.height / 2, d2: 0,
      });
    }
    islands = out;
    cacheAt = performance.now();
  }

  function ringsFor(isl) {
    var step = isl.h > 260 ? 11 : (isl.h > 90 ? 8 : 6);
    var n = U.clamp(Math.round(isl.h / 55), 1, 5);
    var parts = [];
    for (var i = 1; i <= n; i += 1) {
      parts.push('0 0 0 ' + (i * step) + 'px rgba(96,206,158,' + (0.17 - i * 0.022).toFixed(3) + ')');
    }
    return parts.join(',');
  }

  function contour(isl) {
    var now = performance.now();
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === isl.el) { recs[i].t0 = now; return false; }
    var snap = U.grab(isl.el, ['boxShadow', 'outline', 'outlineOffset']);
    isl.el.style.boxShadow = ringsFor(isl);
    isl.el.style.outline = '1px dashed rgba(126,232,180,.8)';
    isl.el.style.outlineOffset = '1px';
    recs.push({ el: isl.el, snap: snap, t0: now, island: isl });
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
    }
    return true;
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 110) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    if (!islands.length || now - cacheAt > 4000) cache();
    var vh = window.innerHeight || 1;
    var near = [];
    for (var i = 0; i < islands.length; i += 1) {
      var isl = islands[i];
      var dx = isl.x - e.clientX;
      var dy = isl.y - e.clientY;
      var d2 = dx * dx + dy * dy;
      if (d2 > 560 * 560) continue;
      isl.d2 = d2;
      near.push(isl);
    }
    near.sort(function (a, b) { return a.d2 - b.d2; });
    var lead = null;
    for (var k = 0; k < near.length && k < 8; k += 1) {
      contour(near[k]);
      if (!lead) lead = near[k];
    }
    if (lead) {
      tag.innerHTML = '▲ ' + lead.alt + ' · ' + lead.name + '<i>等高距 ' + Math.round(lead.h / 55 * 2) + 'm</i>';
      tag.classList.add('on');
      tag.style.transform = 'translate3d(' + U.clamp(px + 18, 4, (window.innerWidth || 800) - 190) + 'px,'
        + U.clamp(py + 16, 4, vh - 34) + 'px,0)';
      seam.style.width = lead.r.width + 'px';
      seam.style.height = lead.r.height + 'px';
      seam.style.transform = 'translate3d(' + (lead.r.left - 5) + 'px,' + (lead.r.top - 5) + 'px,0)';
      seam.style.opacity = '0.55';
      seam.dataset.t = String(now);
    }
  }

  function loop(now) {
    if (!alive) return;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) { recs.splice(i, 1); continue; }
      if (now - rec.t0 > 880) {
        U.put(rec.el, rec.snap);
        recs.splice(i, 1);
      }
    }
    if (seam) {
      var st = Number(seam.dataset.t || 0);
      seam.style.opacity = String(now - st > 820 ? Math.max(0, 0.55 - (now - st - 820) / 300) : 0.55);
    }
    raf = requestAnimationFrame(loop);
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) U.put(recs[i].el, recs[i].snap);
    recs = [];
    if (tag) tag.classList.remove('on');
    if (seam) seam.style.opacity = '0';
  }

  function onScroll() {
    var now = performance.now();
    if (now - repaint < 520) return;
    repaint = now;
    cache();
    flushAll();
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    cache();
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flushAll, true);
    window.addEventListener('blur', flushAll);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('visibilitychange', flushAll);
    raf = requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flushAll, true);
    window.removeEventListener('blur', flushAll);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    document.removeEventListener('visibilitychange', flushAll);
    flushAll();
    islands = [];
    U.dropStyle('fxc-ct-css');
    if (layer) { U.kill(layer); layer = null; }
    tag = seam = null;
  }

  window.FX.register('trail', 'ux-contour', {
    name: '等高线图',
    note: '页面每块是一座岛，扫过浮出等高环并报出海拔与地名',
    icon: '⛰',
  }, { mount: mount, unmount: unmount });
})();
