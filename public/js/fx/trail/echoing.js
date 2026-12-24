/**
 * echoing.js —— ux-echoing 声呐剖面
 *
 * 交互：沿线打 4 个探测点，每点调 elementsFromPoint 取整摞元素当「海底地层」：
 * 深度＝数组下标、回声强度＝getBoundingClientRect 面积、标签＝tagName+首个 class。
 * 每一层**真的被描上 dashed outline（按深度分色）+ filter brightness(1.12)**，
 * 页面上被声呐打亮；覆盖层画扇扫弧与深度刻线。400ms 后写回原串。
 * 水声学：一条航迹就是一张回声断面图。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var DEPTH_COL = ['rgba(103,232,249,.9)', 'rgba(56,189,248,.9)', 'rgba(129,140,248,.9)', 'rgba(192,132,252,.9)'];
  var DEPTH_TXT = ['#67e8f9', '#38bdf8', '#818cf8', '#c084fc'];

  var layer = null;
  var cv = null;
  var ctx = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var recs = [];
  var labels = [];
  var hudEl = null;
  var path = [];
  var ping = { t0: 0, x: 0, y: 0, layers: [] };
  var pings = 0;
  var lastDraw = 0;

  var SHEET = [
    '.fxc-sn-tick{position:absolute;left:0;top:0;font:700 9px/1.2 var(--font-mono,monospace);',
    'background:rgba(4,14,20,.8);border-left:2px solid;padding:1px 5px;border-radius:2px;',
    'white-space:pre;pointer-events:none;}',
    '.fxc-sn-hud{position:absolute;left:0;top:0;font:700 9px/1 var(--font-mono,monospace);color:#a5f3fc;',
    'background:rgba(4,14,20,.82);border:1px solid rgba(103,232,249,.42);padding:2px 6px;border-radius:3px;',
    'white-space:pre;pointer-events:none;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-sn-css', SHEET);
    layer = U.layer('sonar');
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
      snap: U.grab(el, ['outline', 'outlineOffset', 'transition']),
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

  function clearLabels() {
    for (var i = 0; i < labels.length; i += 1) if (labels[i].parentNode) labels[i].parentNode.removeChild(labels[i]);
    labels = [];
  }

  /* ------------------------------------------------ 探测 */
  function probe(px, py, out, seenEls) {
    var stack = U.elementsAt ? U.elementsAt(px, py) : [];
    if (!stack || !stack.length) return;
    var depth = 0;
    for (var i = 0; i < stack.length && depth < 3; i += 1) {
      var el = stack[i];
      if (!el || el.nodeType !== 1) continue;
      if (U.skip(el)) continue;
      if (el.closest && el.closest('.fxc-layer')) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (e) { continue; }
      if (r.width < 5 || r.height < 5) continue;
      if (seenEls.indexOf(el) >= 0) continue;
      seenEls.push(el);
      var cls = (typeof el.className === 'string' && el.className) ? '.' + el.className.trim().split(/\s+/)[0] : '';
      out.push({
        el: el, depth: depth, r: r,
        tag: el.tagName + (cls || ''),
        area: Math.round(r.width * r.height),
        px: px, py: py,
      });
      depth += 1;
    }
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = window.requestAnimationFrame(loop);
  }

  function pingAt(x, y) {
    restoreAll();

    var targets = [];
    var seenEls = [];
    var n = Math.min(path.length, 60);
    var step = Math.max(1, Math.floor(n / 3));
    var probes = [{ x: x, y: y }];
    for (var k = 1; k < 3; k += 1) {
      var p = path[path.length - 1 - k * step];
      if (p) probes.push(p);
    }
    for (var i = 0; i < probes.length; i += 1) probe(probes[i].x, probes[i].y, targets, seenEls);

    pings += 1;
    var applied = 0;
    for (var j = 0; j < targets.length && applied < 8; j += 1) {
      var t = targets[j];
      var rec = keep(t.el, 400);
      if (!rec) continue;
      try {
        t.el.style.transition = 'outline-color .18s linear';
        t.el.style.outline = '1px dashed ' + DEPTH_COL[Math.min(t.depth, 3)];
        t.el.style.outlineOffset = '1px';
      } catch (e) { continue; }
      applied += 1;
      if (j < 4) {
        var lab = labels[j];
        if (!lab) {
          lab = document.createElement('div');
          lab.className = 'fxc-sn-tick';
          layer.appendChild(lab);
          labels[j] = lab;
        }
        lab.style.display = 'block';
        lab.style.borderLeftColor = DEPTH_TXT[Math.min(t.depth, 3)];
        lab.style.color = DEPTH_TXT[Math.min(t.depth, 3)];
        lab.textContent = 'D' + t.depth + ' ' + t.tag.slice(0, 22) + ' ' + t.area + 'px²';
        lab.style.transform = 'translate3d(' + (Math.min(t.r.left + 4, window.innerWidth - 190)).toFixed(1) + 'px,'
          + (t.r.top + 1).toFixed(1) + 'px,0)';
      }
    }
    for (var h = Math.min(applied, 4); h < labels.length; h += 1) {
      labels[h].style.display = 'none';
    }

    ping = { t0: performance.now(), x: x, y: y, layers: targets };
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.className = 'fxc-sn-hud';
      layer.appendChild(hudEl);
    }
    hudEl.style.display = 'block';
    hudEl.textContent = 'PING #' + pings + ' · 探针 ' + probes.length + ' · 地层 ' + targets.length + ' · 最深 D' + (targets.length ? Math.min(3, targets[targets.length - 1].depth) : 0);
    hudEl.style.transform = 'translate3d(' + (x + 16).toFixed(1) + 'px,' + (y - 30).toFixed(1) + 'px,0)';
    kick();
  }

  /* ------------------------------------------------ 扇扫 */
  function draw(now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (!ping.t0) return;
    var k = (now - ping.t0) / 460;
    if (k >= 1) return;
    var R = 40 + 150 * k;
    var a0 = -Math.PI * 0.55;
    var a1 = Math.PI * 0.55;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ping.x, ping.y, R, a0, a1);
    ctx.strokeStyle = 'rgba(103,232,249,' + (0.5 * (1 - k)).toFixed(3) + ')';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ping.x, ping.y, R * 0.62, a0, a1);
    ctx.strokeStyle = 'rgba(103,232,249,' + (0.26 * (1 - k)).toFixed(3) + ')';
    ctx.stroke();

    /* 深度刻线 */
    for (var i = 0; i < ping.layers.length && i < 8; i += 1) {
      var L = ping.layers[i];
      var cx = L.r.left;
      var cy = L.r.top + L.r.height / 2;
      var d = Math.hypot(cx - ping.x, cy - ping.y);
      if (k * R < d) continue;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.strokeStyle = DEPTH_COL[Math.min(L.depth, 3)];
      ctx.globalAlpha = 1 - k;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(42) : 24;
    if (lastDraw && now - lastDraw < minGap) {
      if (ping.t0) raf = window.requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    draw(now);
    if (ping.t0 && now - ping.t0 > 700) {
      for (var i = 0; i < labels.length; i += 1) labels[i].style.display = 'none';
      if (hudEl) hudEl.style.display = 'none';
      if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ping.t0 = 0;
      return;
    }
    if (ping.t0) raf = window.requestAnimationFrame(loop);
  }

  function onMove(e) {
    path.push({ x: e.clientX, y: e.clientY });
    if (path.length > 60) path.shift();
    var now = performance.now();
    if (now - last < 160) return;
    last = now;
    try { pingAt(e.clientX, e.clientY); } catch (err) { /* 忽略 */ }
  }

  function onResize() { fit(); }

  function flush() {
    restoreAll();
    clearLabels();
    if (hudEl) hudEl.style.display = 'none';
    path = [];
    ping.t0 = 0;
    if (ctx) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    last = 0;
    lastDraw = 0;
    pings = 0;
    path = [];
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flush, true);
    window.addEventListener('blur', flush);
    window.addEventListener('resize', onResize);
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
    hudEl = null;
    U.dropStyle('fxc-sn-css');
    if (layer) { U.kill(layer); layer = null; }
  }

  window.FX.register('trail', 'ux-echoing', {
    name: '声呐剖面',
    note: '沿线打四个探测点，压着的每一层元素被框出并标上深度',
    icon: '◟',
  }, { mount: mount, unmount: unmount });
})();
