/**
 * triangulate.js —— ux-triangulate 星图连线
 *
 * 交互：页面上的按钮/标题/卡片就是星表里的星。扫过一段，光标附近的元素
 * **真的亮起**（boxShadow 光晕 + transform scale(1.03)），它们的星名来自
 * textContent 前 6 字、星等来自 fontSize；覆盖层把它们连成星座。
 * 每次重连先摘上一轮星点、写回 boxShadow 原串，unmount 全清。
 * 天文学：星表编目与星座连线。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = ':is(a,button,h1,h2,h3,h4,[role="button"],.kb-card,.lv-card,.kb-card-title,.kb-card-hook,.shop-item)';
  var layer = null;
  var cv = null;
  var ctx = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var recs = [];
  var stars = [];
  var starAt = 0;
  var mx = -999;
  var my = -999;
  var hasDrawn = false;
  var hideTimer = 0;
  var hudEl = null;
  var MAXLIT = 7;
  var TAG_FS = { H1: 24, H2: 20, H3: 16, H4: 14 };

  var SHEET = [
    '.fxc-sf-dot{position:absolute;left:0;top:0;width:5px;height:5px;border-radius:50%;',
    'background:radial-gradient(circle,#fff 0 22%,rgba(196,224,255,.9) 30%,rgba(120,170,255,0) 70%);',
    'pointer-events:none;}',
    '.fxc-sf-name{position:absolute;left:0;top:0;font:600 9px/1 var(--font-mono,monospace);color:#cfe2ff;',
    'text-shadow:0 1px 4px rgba(0,0,0,.8);white-space:pre;pointer-events:none;letter-spacing:.04em;}',
    '.fxc-sf-hud{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);color:#9fc4ff;',
    'background:rgba(8,14,30,.78);border:1px solid rgba(120,170,255,.4);padding:2px 6px;border-radius:3px;',
    'white-space:pre;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sf-css', SHEET);
    layer = U.layer('starfig');
    cv = document.createElement('canvas');
    cv.className = 'fxc-sf-cv';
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
      snap: U.grab(el, ['transform', 'transition']),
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

  function restoreAll() {
    for (var i = recs.length - 1; i >= 0; i -= 1) restore(recs[i]);
    recs = [];
  }

  function clearMarks() {
    hasDrawn = false;
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (hudEl) hudEl.style.display = 'none';
  }

  /* ------------------------------------------------ 星表（零 getComputedStyle，消除 157ms 建表卡顿） */
  function catalog() {
    var out = [];
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var list;
    try { list = document.querySelectorAll(SEL); } catch (e) { return out; }
    for (var i = 0; i < list.length && out.length < 75; i += 1) {
      var el = list[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 14 || r.height < 12) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt) continue;
      var fs = TAG_FS[el.tagName] || (r.height > 44 ? 15 : 13);
      out.push({ el: el, x: r.left + r.width / 2, y: r.top + r.height / 2, name: txt.slice(0, 6), fs: fs, r: r });
    }
    return out;
  }

  function rebuild() {
    stars = catalog();
    starAt = performance.now();
  }

  /* ------------------------------------------------ 点亮（星点与星名全用 Canvas 绘制，零 DOM 增删抖动） */
  function shine(x, y) {
    if (!stars.length || performance.now() - starAt > 4000) {
      try { rebuild(); } catch (e) { /* 忽略 */ }
      if (!stars.length) return;
    }
    var near = [];
    for (var i = 0; i < stars.length; i += 1) {
      var s = stars[i];
      if (!s.el.isConnected) continue;
      var d = Math.hypot(s.x - x, s.y - y);
      if (d > 420) continue;
      near.push({ s: s, d: d });
    }
    near.sort(function (a, b) { return a.d - b.d; });
    if (!near.length) return;

    var lit = 0;
    var pts = [{ x: x, y: y, d: 0, s: null }];
    for (var k = 0; k < near.length && lit < MAXLIT; k += 1) {
      var s2 = near[k].s;
      var rec = keep(s2.el, 850);
      if (rec) {
        s2.el.style.transition = 'transform .18s ease';
        s2.el.style.transform = 'scale(1.025)';
      }
      pts.push({ x: s2.x, y: s2.y, d: near[k].d, s: s2 });
      lit += 1;
    }

    if (ctx) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.lineWidth = 1;
      for (var p = 1; p < pts.length; p += 1) {
        var a = pts[p - 1];
        var b = pts[p];
        var alpha = U.clamp(0.45 - p * 0.04, 0.10, 0.45);
        ctx.strokeStyle = 'rgba(150,190,255,' + alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.font = '600 9px ui-monospace, Menlo, monospace';
      for (var q = 1; q < pts.length; q += 1) {
        var st = pts[q].s;
        var col = st.fs >= 20 ? 'rgba(255,236,180,.92)' : (st.fs >= 14 ? 'rgba(196,224,255,.92)' : 'rgba(150,180,255,.88)');
        ctx.fillStyle = 'rgba(150,190,255,0.22)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (q <= 5) {
          ctx.fillStyle = '#cfe2ff';
          ctx.fillText(st.name + ' ' + (st.fs | 0) + 'pt', st.x + 8, st.y + 4);
        }
      }
      hasDrawn = true;
    }
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.className = 'fxc-sf-hud';
      layer.appendChild(hudEl);
    }
    hudEl.style.display = 'block';
    hudEl.textContent = '星表 ' + stars.length + ' 颗 · 本次连线 ' + lit + ' 条';
    hudEl.style.transform = 'translate3d(' + (x + 14).toFixed(1) + 'px,' + (y + 16).toFixed(1) + 'px,0)';

    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(clearMarks, 420);
  }

  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    var now = performance.now();
    if (now - last < 140) return;
    last = now;
    try { shine(mx, my); } catch (err) { /* 忽略 */ }
  }

  var rtimer = 0;
  function onResize() {
    fit();
    if (rtimer) window.clearTimeout(rtimer);
    rtimer = window.setTimeout(function () { try { rebuild(); } catch (e) { /* 忽略 */ } }, 600);
  }

  function flush() {
    if (hideTimer) { window.clearTimeout(hideTimer); hideTimer = 0; }
    restoreAll();
    clearMarks();
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    mx = -999;
    my = -999;
    stars = [];
    starAt = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    if (rtimer) window.clearTimeout(rtimer);
    if (hideTimer) window.clearTimeout(hideTimer);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('blur', flush);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onResize);
    flush();
    stars = [];
    ctx = null;
    cv = null;
    hudEl = null;
    U.dropStyle('fxc-sf-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-triangulate', {
    name: '星图连线',
    note: '页面上的按钮和标题就是星，扫过就亮起并连成星座',
    icon: '✳',
  }, { mount: mount, unmount: unmount });
})();
