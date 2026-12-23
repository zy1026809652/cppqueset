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
  var dots = [];
  var names = [];
  var stars = [];
  var starAt = 0;
  var mx = -999;
  var my = -999;
  var t = 0;
  var MAXLIT = 12;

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
      snap: U.grab(el, ['boxShadow', 'transform', 'willChange', 'transition', 'zIndex']),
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
    for (var i = 0; i < dots.length; i += 1) if (dots[i].parentNode) dots[i].parentNode.removeChild(dots[i]);
    for (var j = 0; j < names.length; j += 1) if (names[j].parentNode) names[j].parentNode.removeChild(names[j]);
    dots = [];
    names = [];
  }

  /* ------------------------------------------------ 星表 */
  function catalog() {
    var out = [];
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var list;
    try { list = document.querySelectorAll(SEL); } catch (e) { return out; }
    for (var i = 0; i < list.length && out.length < 150; i += 1) {
      var el = list[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 14 || r.height < 12) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt) continue;
      var fs = 12;
      try { fs = parseFloat(getComputedStyle(el).fontSize) || 12; } catch (e) { fs = 12; }
      out.push({ el: el, x: r.left + r.width / 2, y: r.top + r.height / 2, name: txt.slice(0, 6), fs: fs, r: r });
    }
    return out;
  }

  function rebuild() {
    stars = catalog();
    starAt = performance.now();
  }

  /* ------------------------------------------------ 点亮 */
  function shine(x, y) {
    if (!stars.length || performance.now() - starAt > 3000) {
      try { rebuild(); } catch (e) { /* 忽略 */ }
      if (!stars.length) return;
    }
    var near = [];
    for (var i = 0; i < stars.length; i += 1) {
      var s = stars[i];
      if (!s.el.isConnected) continue;
      var d = Math.hypot(s.x - x, s.y - y);
      if (d > 430) continue;
      near.push({ s: s, d: d });
    }
    near.sort(function (a, b) { return a.d - b.d; });
    if (!near.length) return;

    clearMarks();
    var lit = 0;
    var pts = [{ x: x, y: y, d: 0 }];
    for (var k = 0; k < near.length && lit < MAXLIT; k += 1) {
      var s2 = near[k].s;
      var mag = U.clamp(18 - s2.fs, 2, 14);          // 星等：字号越大越亮
      var col = s2.fs >= 20 ? 'rgba(255,236,180,.95)' : (s2.fs >= 14 ? 'rgba(196,224,255,.95)' : 'rgba(150,180,255,.9)');
      var rec = keep(s2.el, 900);
      if (rec) {
        s2.el.style.boxShadow = '0 0 ' + (mag + 6) + 'px ' + col + ',0 0 2px rgba(255,255,255,.8)';
        s2.el.style.transform = 'scale(1.03)';
      }
      var dot = document.createElement('div');
      dot.className = 'fxc-sf-dot';
      dot.style.transform = 'translate3d(' + (s2.x - 2.5).toFixed(1) + 'px,' + (s2.y - 2.5).toFixed(1) + 'px,0)';
      dot.style.width = dot.style.height = (3 + Math.max(0, 8 - mag / 2)).toFixed(1) + 'px';
      layer.appendChild(dot);
      dots.push(dot);
      if (lit < 6) {
        var nm = document.createElement('div');
        nm.className = 'fxc-sf-name';
        nm.textContent = s2.name + '  ' + (s2.fs | 0) + 'pt';
        nm.style.transform = 'translate3d(' + (s2.x + 7).toFixed(1) + 'px,' + (s2.y + 3).toFixed(1) + 'px,0)';
        layer.appendChild(nm);
        names.push(nm);
      }
      pts.push({ x: s2.x, y: s2.y, d: near[k].d });
      lit += 1;
    }

    /* 星座线：光标 → 最近的几颗星，逐条连 */
    if (ctx) {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.lineWidth = 1;
      for (var p = 1; p < pts.length; p += 1) {
        var a = pts[p - 1];
        var b = pts[p];
        var alpha = U.clamp(0.42 - p * 0.03, 0.08, 0.42);
        ctx.strokeStyle = 'rgba(150,190,255,' + alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    /* 星表 HUD */
    var hud = layer.querySelector('.fxc-sf-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.className = 'fxc-sf-hud';
      layer.appendChild(hud);
    }
    hud.textContent = '星表 ' + stars.length + ' 颗 · 本次连线 ' + (lit - 1) + ' 条';
    hud.style.transform = 'translate3d(' + (x + 14).toFixed(1) + 'px,' + (y + 16).toFixed(1) + 'px,0)';
  }

  function loop(now) {
    if (!alive) return;
    /* 指针停了就把星图收掉，别留在页面上挡字 */
    if (dots.length && now - last > 320) {
      clearMarks();
      if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var hud = layer.querySelector('.fxc-sf-hud');
      if (hud) hud.textContent = '';
    }
    raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    var now = performance.now();
    if (now - last < 90) return;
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
    restoreAll();
    clearMarks();
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    mx = -999;
    my = -999;
    try { rebuild(); } catch (e) { stars = []; }
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, { passive: true });
    raf = window.requestAnimationFrame(loop);
  }

  function unmount() {
    alive = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    if (rtimer) window.clearTimeout(rtimer);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flush, true);
    window.removeEventListener('blur', flush);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('scroll', onResize);
    flush();
    stars = [];
    ctx = null;
    cv = null;
    U.dropStyle('fxc-sf-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-triangulate', {
    name: '星图连线',
    note: '页面上的按钮和标题就是星，扫过就亮起并连成星座',
    icon: '✳',
  }, { mount: mount, unmount: unmount });
})();
