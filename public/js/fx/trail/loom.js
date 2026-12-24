/**
 * loom.js —— ux-loom 织字成布
 *
 * 交互：扫过一段，命中的块级元素**当场被织出经纬布纹**——backgroundImage 换成
 * 两组 repeating-linear-gradient，线色取自它自己的 getComputedStyle(color /
 * backgroundColor)，backgroundSize 按 DPR 取整定线宽；块里的字化作纬线被梭子
 * 带着横穿过去。900ms 后背景原串写回。织造：提花机的经纬。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var recs = [];
  var weaves = [];
  var shuttles = [];
  var lastDraw = 0;

  var SHEET = [
    '.fxc-lm-shuttle{position:absolute;left:0;top:0;height:18px;border-radius:2px;pointer-events:none;',
    'font:700 10px/18px var(--font-mono,monospace);letter-spacing:.18em;white-space:pre;overflow:hidden;',
    'box-shadow:0 4px 14px rgba(0,0,0,.28);}',
    '.fxc-lm-weft{position:absolute;left:0;top:0;pointer-events:none;border-radius:2px;}',
    '.fxc-lm-hud{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);color:#f6e6c8;',
    'background:rgba(26,18,10,.8);border:1px solid rgba(214,178,116,.42);padding:2px 6px;border-radius:3px;',
    'white-space:pre;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-lm-css', SHEET);
    layer = U.layer('loom');
  }

  /* ------------------------------------------------ 颜色 */
  function alphaOf(str, a) {
    var m = String(str || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return 'rgba(220,200,168,' + a + ')';
    var p = m[1].split(',');
    var r = parseFloat(p[0]) | 0;
    var g = parseFloat(p[1]) | 0;
    var b = parseFloat(p[2]) | 0;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ------------------------------------------------ 还原 */
  function keep(el, life) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = {
      el: el, done: false,
      snap: U.grab(el, ['backgroundImage', 'backgroundSize', 'backgroundRepeat', 'backgroundPosition', 'opacity']),
    };
    recs.push(r);
    r.timer = window.setTimeout(function () { restore(r); }, life);
    return r;
  }

  function restore(r) {
    if (r.done) return;
    r.done = true;
    if (r.timer) window.clearTimeout(r.timer);
    try { if (r.el && r.el.isConnected) U.put(r.el, r.snap); } catch (e) { /* 忽略 */ }
    var i = recs.indexOf(r);
    if (i >= 0) recs.splice(i, 1);
  }

  /* ------------------------------------------------ 命中 */
  function blockAt(x, y) {
    var node = null;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) node = p.offsetNode;
      } else if (document.caretRangeFromPoint) {
        var r0 = document.caretRangeFromPoint(x, y);
        if (r0 && r0.startContainer && r0.startContainer.nodeType === 3) node = r0.startContainer;
      }
    } catch (e) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host || U.skip(host)) return null;
    if (host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return null;
    if (host.isContentEditable) return null;
    var data = node.data || '';
    if (data.trim().length < 1) return null;

    var block = host;
    while (block && block !== document.body) {
      try {
        var dsp = getComputedStyle(block).display;
        if (dsp !== 'inline' && dsp !== 'inline-block' && dsp !== 'contents') break;
      } catch (e) { break; }
      block = block.parentElement;
    }
    if (!block || block === document.body || block === document.documentElement) return null;
    var r;
    try { r = block.getBoundingClientRect(); } catch (e) { return null; }
    if (r.width < 60 || r.height < 16) return null;
    return { block: block, rect: r, text: data };
  }

  function weave(hit) {
    var el = hit.block;
    var cs;
    try { cs = getComputedStyle(el); } catch (e) { return; }
    var d = U.dpr();
    var pw = Math.max(3, Math.round(5 * d) / d);
    var ph = Math.max(3, Math.round(5 * d) / d);
    var warp = alphaOf(cs.color, 0.42);
    var weft = alphaOf(cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'rgba(228,206,170,1)' : cs.backgroundColor, 0.3);

    var hasBg = cs.backgroundImage && cs.backgroundImage !== 'none';
    if (!hasBg) {
      var rec = keep(el, 900);
      if (rec) {
        el.style.backgroundImage = 'repeating-linear-gradient(90deg,' + warp + ' 0 1px,transparent 1px ' + pw + 'px),'
          + 'repeating-linear-gradient(0deg,' + weft + ' 0 1px,transparent 1px ' + ph + 'px)';
        el.style.backgroundSize = pw + 'px ' + ph + 'px';
        el.style.backgroundRepeat = 'repeat';
      }
    } else {
      /* 原本有主题图的块：不抢背景，改在覆盖层织一层 */
      var w = document.createElement('div');
      w.className = 'fxc-lm-weft';
      w.style.width = hit.rect.width + 'px';
      w.style.height = hit.rect.height + 'px';
      w.style.transform = 'translate3d(' + hit.rect.left + 'px,' + hit.rect.top + 'px,0)';
      w.style.backgroundImage = 'repeating-linear-gradient(90deg,' + warp + ' 0 1px,transparent 1px ' + pw + 'px),'
        + 'repeating-linear-gradient(0deg,' + weft + ' 0 1px,transparent 1px ' + ph + 'px)';
      w.style.backgroundSize = pw + 'px ' + ph + 'px';
      layer.appendChild(w);
      weaves.push({ el: w, t0: performance.now() });
    }

    /* 梭子：带着这一行的字横穿过去 */
    var txt = (hit.text || '').replace(/\s+/g, ' ').trim().slice(0, 14);
    if (txt) {
      var sh = document.createElement('div');
      sh.className = 'fxc-lm-shuttle';
      sh.textContent = txt;
      sh.style.width = Math.min(160, Math.max(46, hit.rect.width * 0.34)) + 'px';
      sh.style.color = cs.color;
      sh.style.background = 'linear-gradient(90deg,' + alphaOf(cs.color, 0.22) + ',' + alphaOf(cs.color, 0.05) + ')';
      sh.style.borderLeft = '2px solid ' + alphaOf(cs.color, 0.7);
      sh.style.transform = 'translate3d(' + hit.rect.left + 'px,' + (hit.rect.top + Math.max(0, hit.rect.height / 2 - 9)) + 'px,0)';
      layer.appendChild(sh);
      shuttles.push({ el: sh, x0: hit.rect.left, x1: hit.rect.left + Math.max(20, hit.rect.width - 60), t0: performance.now(), life: 820, y: hit.rect.top + Math.max(0, hit.rect.height / 2 - 9) });
    }

    var hud = layer.querySelector('.fxc-lm-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.className = 'fxc-lm-hud';
      layer.appendChild(hud);
    }
    hud.textContent = '经 ' + Math.round(pw) + 'px · 纬 ' + Math.round(ph) + 'px · ' + (hasBg ? '覆盖织纹' : '本块织纹');
    hud.style.transform = 'translate3d(' + (hit.rect.left + 8) + 'px,' + (hit.rect.top - 16) + 'px,0)';
    kick();
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = window.requestAnimationFrame(loop);
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(40) : 25;
    if (lastDraw && now - lastDraw < minGap) {
      if (shuttles.length || weaves.length) raf = window.requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = shuttles.length - 1; i >= 0; i -= 1) {
      var s = shuttles[i];
      var k = (now - s.t0) / s.life;
      if (k >= 1) {
        if (s.el.parentNode) s.el.parentNode.removeChild(s.el);
        shuttles.splice(i, 1);
        continue;
      }
      var x = s.x0 + (s.x1 - s.x0) * k;
      s.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px,0)';
      s.el.style.opacity = k > 0.82 ? (1 - (k - 0.82) / 0.18).toFixed(2) : '1';
    }
    for (var j = weaves.length - 1; j >= 0; j -= 1) {
      var w = weaves[j];
      var kk = (now - w.t0) / 900;
      if (kk >= 1) {
        if (w.el.parentNode) w.el.parentNode.removeChild(w.el);
        weaves.splice(j, 1);
        continue;
      }
      w.el.style.opacity = kk < 0.7 ? '1' : (1 - (kk - 0.7) / 0.3).toFixed(2);
    }
    if (shuttles.length || weaves.length) raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 140) return;
    last = now;
    var hit;
    try { hit = blockAt(e.clientX, e.clientY); } catch (err) { return; }
    if (!hit) return;
    try { weave(hit); } catch (err) { /* 忽略 */ }
  }

  function flush() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
    for (var j = shuttles.length - 1; j >= 0; j -= 1) if (shuttles[j].el.parentNode) shuttles[j].el.parentNode.removeChild(shuttles[j].el);
    shuttles = [];
    for (var k = weaves.length - 1; k >= 0; k -= 1) if (weaves[k].el.parentNode) weaves[k].el.parentNode.removeChild(weaves[k].el);
    weaves = [];
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    lastDraw = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('blur', flush);
    flush();
    U.dropStyle('fxc-lm-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-loom', {
    name: '织字成布',
    note: '扫过的块当场织出经纬布纹，线色是它自己的字色和底色',
    icon: '⊞',
  }, { mount: mount, unmount: unmount });
})();
