/**
 * sonar.js —— ux-sonar 海床剖面
 *
 * 交互：点一下 = 发一声 380Hz 声呐。视口底部浮出一条海床剖面：每个元素是一座礁体
 * （顶边=海拔、宽度=礁宽、高度=隆起），同时视口内元素被描一圈青色声呐轮廓；
 * 滚动后 120ms 重新测绘；再点一下收回。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SEL = [
    'main .kb-card', '.kb-cards', '.kb-module-title', '.kb-module-head', '.kb-hero p',
    '.kb-toc-item', '.kb-read-head', 'h1', 'h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li',
    'button', '.btn', '.panel', '.badge', 'summary', 'details', '.kb-story',
    '.kb-examples', '.kb-notes', '.kb-pitfalls', '.kb-back', '.kb-pager a', '.kb-spec-row',
  ].join(',');

  var MAX = 200;
  var BAND = 0.26;          // 剖面占视口底部 26%
  var alive = false;
  var raf = 0;
  var layer = null;
  var canvas = null;
  var ctx = null;
  var ruler = null;
  var hint = null;
  var active = false;
  var targets = [];         // { el, saved, r }
  var queue = new Map();
  var flushRaf = 0;
  var scrollTimer = 0;
  var audio = null;
  var W = 0, H = 0;

  var CSS = [
    '.fxc-so-band{position:absolute;left:0;right:0;bottom:0;height:26%;',
    'background:linear-gradient(180deg,rgba(0,26,40,0),rgba(0,20,34,.92) 26%,rgba(0,10,20,.97));',
    'border-top:1px solid rgba(70,220,255,.28);}',
    '.fxc-so-ruler{position:absolute;left:10px;bottom:0;height:26%;width:64px;',
    'font:10px/1 var(--font-mono,monospace);color:rgba(140,235,255,.75);}',
    '.fxc-so-ruler i{position:absolute;left:0;font-style:normal;transform:translateY(50%);}',
    '.fxc-so-ruler i::after{content:"";position:absolute;left:34px;top:50%;width:22px;height:1px;background:rgba(70,220,255,.35);}',
    '.fxc-so-hint{position:absolute;left:50%;bottom:calc(26% + 10px);transform:translateX(-50%);',
    'padding:3px 10px;border-radius:20px;background:rgba(0,26,40,.86);border:1px solid rgba(70,220,255,.4);',
    'color:#9fe9ff;font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-so-css', CSS);
    layer = U.layer('sonar');
    var band = document.createElement('div');
    band.className = 'fxc-so-band';
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;left:0;bottom:0;pointer-events:none;';
    band.appendChild(canvas);
    layer.appendChild(band);
    ruler = document.createElement('div');
    ruler.className = 'fxc-so-ruler';
    for (var i = 0; i < 5; i += 1) {
      var t = document.createElement('i');
      t.style.bottom = (i * 25) + '%';
      t.textContent = (i * 10) + 'm';
      ruler.appendChild(t);
    }
    layer.appendChild(ruler);
    hint = document.createElement('div');
    hint.className = 'fxc-so-hint';
    layer.appendChild(hint);
    ctx = canvas.getContext('2d');
  }

  function resize() {
    if (!canvas) return;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    W = vw;
    H = Math.max(80, Math.round(vh * BAND));
    var d = U.dpr();
    canvas.width = Math.round(W * d);
    canvas.height = Math.round(H * d);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    try { ctx.setTransform(d, 0, 0, d, 0, 0); } catch (e) { /* noop */ }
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
        if (v.restore) U.put(el, v.saved);
        else v.write(el);
      } catch (e) { /* noop */ }
    }
    if (queue.size) scheduleFlush();
  }

  /** 收集视口内元素（含 rect 快照） */
  function collect() {
    var nodes = document.querySelectorAll(SEL);
    var vw = window.innerWidth, vh = window.innerHeight;
    var out = [];
    for (var i = 0; i < nodes.length && out.length < MAX; i += 1) {
      var el = nodes[i];
      if (U.skip(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 18 || r.height < 10) continue;
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      if (r.width * r.height > vw * vh * 0.6) continue;
      try { if (getComputedStyle(el).display === 'inline') continue; } catch (e2) { continue; }
      out.push({ el: el, r: r });
    }
    return out;
  }

  function depths() {
    /* 深度色调：靠上的元素偏青，靠下的偏蓝紫 */
    var vh = window.innerHeight || 1;
    return function (r) { return U.clamp(1 - (r.top + r.height / 2) / vh, 0, 1); };
  }

  function outline(list, add) {
    var dOf = depths();
    for (var i = 0; i < list.length; i += 1) {
      var o = list[i];
      var el = o.el;
      if (!el || !el.isConnected) continue;
      if (add) {
        var saved = U.grab(el, ['outline', 'outlineOffset', 'boxShadow', 'filter', 'transition']);
        targets.push({ el: el, saved: saved });
        queue.set(el, { write: writer(el, dOf(o.r)) });
      } else {
        queue.set(el, { restore: true, saved: o.saved });
      }
    }
    scheduleFlush();
  }

  /* 轮廓样式写进闭包，交给分帧器每帧最多 40 次写入 */
  function writer(el, d) {
    return function () {
      el.style.transition = 'outline-color .3s, box-shadow .3s';
      el.style.outline = '1px solid rgba(' + Math.round(60 + 80 * d) + ',220,255,' + (0.30 + 0.35 * d).toFixed(2) + ')';
      el.style.outlineOffset = '2px';
      el.style.boxShadow = '0 0 ' + Math.round(10 + 16 * d) + 'px rgba(0,200,255,' + (0.10 + 0.18 * d).toFixed(2) + ')';
      el.style.filter = 'hue-rotate(' + Math.round(-24 * d) + 'deg) saturate(1.05)';
    };
  }

  function draw(list) {
    if (!ctx) return;
    resize();
    ctx.clearRect(0, 0, W, H);
    var vh = window.innerHeight || 1;
    /* 背景网格 */
    ctx.strokeStyle = 'rgba(70,220,255,.10)';
    ctx.lineWidth = 1;
    for (var g = 0; g < 8; g += 1) {
      var gx = (g + 1) * (W / 9);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    /* 海床：每个元素一座礁体 */
    var pts = [];
    for (var i = 0; i < list.length; i += 1) {
      var r = list[i].r;
      var cx = r.left + r.width / 2;
      var elev = U.clamp(1 - r.top / vh, 0, 1);      // 顶边越高海拔越大
      var hgt = U.clamp(r.height / vh, 0.02, 0.5);   // 高度=隆起
      var y = H - (elev * 0.72 + hgt * 0.34) * H;
      pts.push({ x: cx, y: y, w: Math.max(6, Math.min(90, r.width * 0.36)) });
    }
    pts.sort(function (a, b) { return a.x - b.x; });
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var k = 0; k < pts.length; k += 1) {
      var p = pts[k];
      ctx.lineTo(p.x - p.w / 2, H);
      ctx.lineTo(p.x - p.w / 4, p.y);
      ctx.lineTo(p.x + p.w / 6, p.y - 6);
      ctx.lineTo(p.x + p.w / 2, H);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(90,240,255,.42)');
    grad.addColorStop(0.55, 'rgba(20,150,200,.30)');
    grad.addColorStop(1, 'rgba(4,30,50,.10)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,245,255,.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    /* 礁体顶部的回波点 */
    ctx.fillStyle = 'rgba(190,255,255,.85)';
    for (var j = 0; j < pts.length; j += 1) {
      ctx.beginPath();
      ctx.arc(pts[j].x, pts[j].y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hint) {
      var peak = 0;
      for (var m = 0; m < pts.length; m += 1) peak = Math.max(peak, H - pts[m].y);
      hint.textContent = '声呐测绘 · ' + pts.length + ' 座礁体 · 最高隆起 ' + Math.round(peak) + 'px · 380Hz';
    }
  }

  function remeasure() {
    var list = collect();
    /* 撤掉旧轮廓里已经不在集合中的 */
    var keep = new Set(list.map(function (o) { return o.el; }));
    var next = [];
    for (var i = 0; i < targets.length; i += 1) {
      var t = targets[i];
      if (keep.has(t.el)) next.push(t);
      else { try { U.put(t.el, t.saved); } catch (e) { /* noop */ } }
    }
    targets = next;
    var have = new Set(targets.map(function (t) { return t.el; }));
    var fresh = list.filter(function (o) { return !have.has(o.el); });
    outline(fresh, true);
    draw(list);
  }

  function ping() {
    return; // 2026-12-23 全站永久静音
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audio) audio = new AC();
      if (audio.state === 'suspended') audio.resume();
      var o = audio.createOscillator();
      var g = audio.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(380, audio.currentTime);
      o.frequency.exponentialRampToValueAtTime(300, audio.currentTime + 0.28);
      o.connect(g);
      g.connect(audio.destination);
      var t0 = audio.currentTime;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
      o.start(t0);
      o.stop(t0 + 0.32);
    } catch (e) { /* 没有音频就静音跑 */ }
  }

  function activate() {
    active = true;
    ensure();
    ping();
    remeasure();
  }

  function deactivate() {
    active = false;
    clearTimeout(scrollTimer);
    if (flushRaf) { cancelAnimationFrame(flushRaf); flushRaf = 0; }
    queue.clear();
    for (var i = 0; i < targets.length; i += 1) {
      try { U.put(targets[i].el, targets[i].saved); } catch (e) { /* noop */ }
    }
    targets = [];
    if (ctx) ctx.clearRect(0, 0, W, H);
    if (canvas) canvas.style.display = 'none';
    if (ruler) ruler.style.display = 'none';
    if (hint) hint.style.display = 'none';
  }

  function onClick(e) {
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable], .cz, .cz-panel, .fxc-layer')) return;
    if (active) deactivate();
    else activate();
  }

  function onScroll() {
    if (!active) return;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(function () { if (active) remeasure(); }, 120);
  }

  function onKey(e) { if (e.key === 'Escape' && active) deactivate(); }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    ensure();
    canvas.style.display = 'none';
    ruler.style.display = 'none';
    hint.style.display = 'none';
    document.addEventListener('pointerdown', onClick, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    raf = requestAnimationFrame(function loop() { if (!alive) return; raf = requestAnimationFrame(loop); });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointerdown', onClick, true);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    deactivate();
    try { if (audio) { audio.close(); audio = null; } } catch (e) { /* noop */ }
    if (layer) { U.kill(layer); layer = null; canvas = null; ctx = null; ruler = null; hint = null; }
  }

  window.FX.register('cursor', 'ux-sonar', {
    name: '海床剖面',
    note: '点一下发一声声呐，整页元素浮成海底山脉',
    icon: '⌇',
  }, { mount: mount, unmount: unmount });
})();
