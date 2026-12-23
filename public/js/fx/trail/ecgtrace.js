/**
 * ecgtrace.js —— ux-ecgtrace 字脉心电
 *
 * 交互：扫过一段文字，那个文本块**真的被铺上心电图纸网格**（backgroundImage
 * 双向细格 + borderBottom 监护基线），它自己的每一个字在基线上升起一次心跳：
 * charCodeAt(0) 决定 QRS 波幅与间隔，峰顶印着那个字；走纸在覆盖层贴着该行滚动。
 * 1.2s 后网格与基线写回原串。医学：一页心电图，字就是心律。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var cv = null;
  var ctx = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var recs = [];
  var sheet = null;
  var MAXS = 120;

  var SHEET = [
    '.fxc-ec-hud{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);color:#ffb9bd;',
    'background:rgba(28,6,8,.8);border:1px solid rgba(214,64,72,.45);padding:2px 6px;border-radius:3px;',
    'white-space:pre;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-ec-css', SHEET);
    layer = U.layer('ecgtrace');
    cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;';
    layer.appendChild(cv);
    ctx = cv.getContext('2d');
    fit();
  }

  function fit() {
    if (!cv) return;
    var d = U.dpr();
    cv.width = Math.round(window.innerWidth * d);
    cv.height = Math.round(window.innerHeight * d);
    if (ctx) ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  /* ------------------------------------------------ 还原 */
  function keep(el, life) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    var r = {
      el: el, done: false,
      snap: U.grab(el, ['backgroundImage', 'backgroundSize', 'backgroundRepeat', 'backgroundPosition', 'borderBottom']),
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
    var off = 0;
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) { node = p.offsetNode; off = p.offset; }
      } else if (document.caretRangeFromPoint) {
        var r0 = document.caretRangeFromPoint(x, y);
        if (r0 && r0.startContainer && r0.startContainer.nodeType === 3) { node = r0.startContainer; off = r0.startOffset; }
      }
    } catch (e) { return null; }
    if (!node) return null;
    var host = node.parentElement;
    if (!host || U.skip(host)) return null;
    if (host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return null;
    if (host.isContentEditable) return null;
    var data = node.data || '';
    if (data.trim().length < 2) return null;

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
    if (r.height < 18 || r.width < 60) return null;      // 小 chip 不铺纸
    return { node: node, host: block, off: off, len: data.length, rect: r };
  }

  function paper(hit) {
    var r = hit.rect;
    var cell = 12;
    try {
      var fs = parseFloat(getComputedStyle(hit.host).fontSize) || 14;
      cell = Math.max(8, Math.min(18, Math.round(fs * 0.9)));
    } catch (e) { cell = 12; }
    var rec = keep(hit.host, 1200);
    if (rec) {
      hit.host.style.backgroundImage = 'repeating-linear-gradient(to bottom,rgba(214,64,72,.16) 0 1px,transparent 1px ' + cell + 'px),'
        + 'repeating-linear-gradient(to right,rgba(214,64,72,.16) 0 1px,transparent 1px ' + cell + 'px)';
      hit.host.style.backgroundSize = cell + 'px ' + cell + 'px';
      hit.host.style.backgroundRepeat = 'repeat';
      hit.host.style.borderBottom = '1px solid rgba(214,64,72,.5)';
    }
  }

  function feed(hit, x, y) {
    var r = hit.rect;
    if (!sheet || sheet.host !== hit.host || !sheet.host.isConnected) {
      sheet = {
        host: hit.host,
        base: r.top + r.height / 2,
        x0: r.left + 4,
        x1: Math.min(r.left + r.width * 0.7, window.innerWidth - 8),
        samples: [],
        stamp: performance.now(),
      };
      paper(hit);
    }
    sheet.base = r.top + r.height / 2;
    sheet.x1 = Math.min(r.left + r.width * 0.7, window.innerWidth - 8);

    var data = hit.node.data || '';
    var from = Math.max(0, hit.off - 6);
    var to = Math.min(data.length, hit.off + 6);
    for (var i = from; i < to; i += 1) {
      var ch = data.charAt(i);
      if (!ch || /\s/.test(ch)) { sheet.samples.push({ ch: '', a: 0 }); continue; }
      var code = ch.charCodeAt(0);
      var a = 4 + (code % 17);                                // 波幅 4~20px
      sheet.samples.push({ ch: ch, a: a, gap: (code % 3) });
    }
    while (sheet.samples.length > MAXS) sheet.samples.shift();
    sheet.stamp = performance.now();
    paint();
  }

  function paint() {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (!sheet || !sheet.samples.length || !sheet.host.isConnected) return;
    var s = sheet.samples;
    var w = Math.max(40, sheet.x1 - sheet.x0);
    var step = Math.max(3, w / Math.max(24, s.length));
    var base = sheet.base;

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(255,86,96,.95)';
    ctx.beginPath();
    var x = sheet.x0;
    var peak = null;
    for (var i = 0; i < s.length; i += 1) {
      var sd = s[i];
      var amp = sd.a;
      if (i === 0) ctx.moveTo(x, base);
      else ctx.lineTo(x, base);
      /* P 波 */
      ctx.lineTo(x + step * 0.18, base - 3);
      ctx.lineTo(x + step * 0.34, base + amp * 0.22);
      /* QRS */
      ctx.lineTo(x + step * 0.46, base - amp * 0.34);
      ctx.lineTo(x + step * 0.58, base + amp * 0.12);
      ctx.lineTo(x + step * 0.70, base - amp);
      ctx.lineTo(x + step * 0.82, base + amp * 0.16);
      /* T 波 */
      ctx.lineTo(x + step * 0.95, base - 4);
      ctx.lineTo(x + step, base);
      if (amp > 10 && sd.ch) peak = { x: x + step * 0.7, y: base - amp - 4, ch: sd.ch };
      x += step;
    }
    ctx.stroke();

    if (peak) {
      ctx.font = '700 10px ui-monospace,monospace';
      ctx.fillStyle = 'rgba(255,190,196,.95)';
      ctx.fillText(peak.ch, peak.x - 3, peak.y);
      ctx.strokeStyle = 'rgba(255,120,128,.4)';
      ctx.beginPath();
      ctx.moveTo(peak.x, peak.y + 2);
      ctx.lineTo(peak.x, base);
      ctx.stroke();
    }

    var hud = layer.querySelector('.fxc-ec-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.className = 'fxc-ec-hud';
      layer.appendChild(hud);
    }
    hud.textContent = '走纸 25mm/s · 增益 10mm/mV · ' + s.length + ' 拍';
    hud.style.transform = 'translate3d(' + sheet.x0.toFixed(1) + 'px,' + (base - 24).toFixed(1) + 'px,0)';
  }

  function loop() {
    if (!alive) return;
    if (sheet && !sheet.host.isConnected) { sheet = null; if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
    raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 33) return;
    last = now;
    var hit;
    try { hit = blockAt(e.clientX, e.clientY); } catch (err) { return; }
    if (!hit) return;
    try { feed(hit, e.clientX, e.clientY); } catch (err) { /* 忽略 */ }
  }

  function onResize() {
    fit();
    try { paint(); } catch (e) { /* 忽略 */ }
  }

  function flush() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
    sheet = null;
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    sheet = null;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
    window.addEventListener('resize', onResize);
    raf = window.requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('blur', flush);
    window.removeEventListener('resize', onResize);
    flush();
    ctx = null;
    cv = null;
    U.dropStyle('fxc-ec-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-ecgtrace', {
    name: '字脉心电',
    note: '段落被铺成心电图纸，每个字在基线上升起一次心跳',
    icon: '⌁',
  }, { mount: mount, unmount: unmount });
})();
