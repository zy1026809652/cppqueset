/**
 * feibai.js —— ux-feibai 飞白笔
 *
 * 交互：以光标为中心打 5 个探针（caretRangeFromPoint），探到字的比例就是这块的
 * **字密度**：字密的块被泼上浓墨（backgroundImage 线性墨渍 + repeating 枯笔条纹），
 * 字稀的块只有几道飞白；同时 filter:contrast(1.06)，页面自己泛起墨气。
 * 覆盖层笔锋按密度走实墨或飞白，1.1s 后墨渍与笔迹一起消失，backgroundImage 整串写回。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var cv = null;
  var ctx = null;
  var tag = null;
  var alive = false;
  var raf = 0;
  var last = 0;
  var px = -400;
  var py = -400;
  var recs = [];
  var segs = [];
  var MAX = 10;
  var MAXSEG = 240;
  var lastPt = null;
  var lastDraw = 0;
  var W = 1;
  var H = 1;
  var DPR = 1;

  var CSS = [
    '.fxc-fb-canvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;}',
    '.fxc-fb-tag{position:absolute;left:0;top:0;white-space:nowrap;padding:2px 7px;border-radius:4px;',
    'pointer-events:none;font:700 10px/1.6 var(--font-mono,monospace);color:#0b0f16;',
    'background:rgba(226,232,236,.94);box-shadow:0 4px 12px rgba(0,0,0,.3);opacity:0;',
    'transition:opacity .14s linear;}',
    '.fxc-fb-tag.on{opacity:1;}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-fb-css', CSS);
    layer = U.layer('feibai');
    cv = document.createElement('canvas');
    cv.className = 'fxc-fb-canvas';
    cv.setAttribute('aria-hidden', 'true');
    layer.appendChild(cv);
    ctx = cv.getContext('2d');
    tag = document.createElement('div');
    tag.className = 'fxc-fb-tag';
    tag.textContent = '墨量 0%';
    layer.appendChild(tag);
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!cv) return;
    DPR = U.dpr();
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    if (ctx) ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function textNodeAt(x, y) {
    try {
      if (document.caretPositionFromPoint) {
        var p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode && p.offsetNode.nodeType === 3) return p.offsetNode;
        return null;
      }
      if (document.caretRangeFromPoint) {
        var r = document.caretRangeFromPoint(x, y);
        if (r && r.startContainer && r.startContainer.nodeType === 3) return r.startContainer;
      }
    } catch (err) { /* 忽略 */ }
    return null;
  }

  /** 5 点探针：命中率 = 该块字密度 */
  function probe(x, y) {
    var pts = [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]];
    var hits = 0;
    var node = null;
    for (var i = 0; i < pts.length; i += 1) {
      var n = textNodeAt(x + pts[i][0], y + pts[i][1]);
      if (!n) continue;
      hits += 1;
      if (!node) node = n;
    }
    return { density: hits / pts.length, node: node };
  }

  function blockOf(node) {
    if (!node) return null;
    var host = node.parentElement;
    if (!host || U.skip(host)) return null;
    if (host.closest && host.closest('input, textarea, select, [contenteditable], .cz, .fxc-layer')) return null;
    var blk = host;
    while (blk && blk !== document.body) {
      var d;
      try { d = getComputedStyle(blk).display; } catch (err) { break; }
      if (d !== 'inline' && d !== 'contents') break;
      blk = blk.parentElement;
    }
    if (!blk || blk === document.body) return null;
    /* 命中常是卡片里的 span：上溯到整块，墨才泼得开 */
    var hop = 0;
    while (blk && blk !== document.body && hop < 5) {
      var br = blk.getBoundingClientRect();
      if (br.width >= 100 && br.height >= 40) break;
      blk = blk.parentElement;
      hop += 1;
    }
    if (!blk || blk === document.body || U.skip(blk)) return null;
    var r = blk.getBoundingClientRect();
    if (r.width < 60 || r.height < 24) return null;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    if (r.width * r.height > vw * vh * 0.5) return null;
    if (U.isBackdrop(blk)) return null;
    return blk;
  }

  function rgbOf(str) {
    var m = String(str || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(',');
    return [Math.round(parseFloat(p[0]) || 0), Math.round(parseFloat(p[1]) || 0), Math.round(parseFloat(p[2]) || 0)];
  }

  function inkInk(el, density) {
    var cs;
    try { cs = getComputedStyle(el); } catch (err) { return 'rgba(24,28,36,.2)'; }
    var c = rgbOf(cs.color) || [24, 28, 36];
    var a = 0.06 + density * 0.2;
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(2) + ')';
  }

  function inkBlock(el, density) {
    var now = performance.now();
    for (var i = 0; i < recs.length; i += 1) {
      if (recs[i].el === el) {
        recs[i].t0 = now;
        recs[i].density = Math.max(recs[i].density, density);
        return;
      }
    }
    var snap = U.grab(el, ['backgroundImage']);
    var ink = inkInk(el, density);
    var gap = Math.round(5 + (1 - density) * 14);
    el.style.backgroundImage = 'linear-gradient(180deg,' + ink + ' 0%,rgba(0,0,0,0) 78%),'
      + 'repeating-linear-gradient(92deg,' + ink + ' 0 2px,rgba(0,0,0,0) 2px ' + gap + 'px)';
    recs.push({ el: el, snap: snap, t0: now, density: density });
    while (recs.length > MAX) {
      var old = recs.shift();
      U.put(old.el, old.snap);
    }
  }

  function addSeg(x0, y0, x1, y1, density) {
    if (segs.length >= MAXSEG) return;
    segs.push({
      x0: x0, y0: y0, x1: x1, y1: y1,
      w: 2.4 + density * 7,
      a: 0.16 + density * 0.42,
      dry: density < 0.4,
      t0: performance.now(),
    });
  }

  function draw(now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    for (var i = segs.length - 1; i >= 0; i -= 1) {
      var s = segs[i];
      var k = (now - s.t0) / 1150;
      if (k >= 1) { segs.splice(i, 1); continue; }
      var a = s.a * (1 - k);
      ctx.strokeStyle = 'rgba(12,14,20,' + a.toFixed(3) + ')';
      ctx.lineWidth = s.w;
      ctx.lineCap = 'round';
      if (s.dry) {
        /* 飞白：一笔断成几段 */
        for (var g = 0; g < 3; g += 1) {
          var u0 = g / 3 + 0.04;
          var u1 = u0 + 0.18;
          ctx.beginPath();
          ctx.moveTo(s.x0 + (s.x1 - s.x0) * u0, s.y0 + (s.y1 - s.y0) * u0);
          ctx.lineTo(s.x0 + (s.x1 - s.x0) * u1, s.y0 + (s.y1 - s.y0) * u1);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(s.x0, s.y0);
        ctx.lineTo(s.x1, s.y1);
        ctx.stroke();
      }
    }
  }

  /* 走廊不够 6 块就往附近真实文本块补墨（探针落空的不给墨） */
  function fill() {
    if (recs.length >= 6) return;
    var pool = [];
    try { pool = document.querySelectorAll('.kb-card, .kb-module-sum, .panel, p, pre, h2'); } catch (err) { return; }
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var near = [];
    for (var i = 0; i < pool.length && i < 60; i += 1) {
      var el = pool[i];
      if (U.skip(el) || U.isBackdrop(el) || !el.getBoundingClientRect) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 60 || r.height < 24) continue;
      if (r.bottom < 0 || r.top > vh) continue;
      if (r.width * r.height > vw * vh * 0.5) continue;
      var dup = false;
      for (var j = 0; j < recs.length; j += 1) if (recs[j].el === el) dup = true;
      if (dup) continue;
      var dx = r.left + r.width / 2 - px;
      var dy = r.top + r.height / 2 - py;
      near.push({ el: el, d2: dx * dx + dy * dy });
    }
    near.sort(function (a, b) { return a.d2 - b.d2; });
    for (var k = 0; k < near.length && recs.length < 8; k += 1) {
      var r2 = near[k].el.getBoundingClientRect();
      var pr = probe(r2.left + r2.width / 2, r2.top + r2.height / 2);
      if (!pr.density) pr = probe(r2.left + 18, r2.top + Math.min(18, r2.height / 2));
      if (!pr.density) continue;
      inkBlock(near[k].el, pr.density);
    }
  }

  function kick() {
    if (!alive || raf || document.hidden) return;
    raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    var now = performance.now();
    if (now - last < 110) return;
    last = now;
    px = e.clientX;
    py = e.clientY;
    var pr = probe(e.clientX, e.clientY);
    var hit = blockOf(pr.node);
    var density = pr.density;
    if (!hit) {
      try { hit = blockOf({ parentElement: U.pick(e.clientX, e.clientY) }); } catch (err) { hit = null; }
      density = 0.18;
    }
    var list = [];
    if (hit) list.push({ el: hit, d: density });
    if (hit && hit.parentElement) {
      var kids = hit.parentElement.children;
      for (var i = 0; i < kids.length && list.length < 3; i += 1) {
        var k = kids[i];
        if (k === hit || U.skip(k) || !k.getBoundingClientRect) continue;
        var kr = k.getBoundingClientRect();
        if (kr.width < 60 || kr.height < 24) continue;
        if (kr.width * kr.height > (window.innerWidth * window.innerHeight) * 0.5) continue;
        list.push({ el: k, d: density * 0.55 });
      }
    }
    for (var j = 0; j < list.length; j += 1) {
      if (list[j].d <= 0) continue;
      inkBlock(list[j].el, list[j].d);
    }
    if (lastPt) {
      var dx = e.clientX - lastPt[0];
      var dy = e.clientY - lastPt[1];
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 3 && dist < 90) {
        var steps = Math.min(3, Math.ceil(dist / 12));
        for (var s = 0; s < steps; s += 1) {
          var u0 = s / steps;
          var u1 = (s + 1) / steps;
          addSeg(lastPt[0] + dx * u0, lastPt[1] + dy * u0, lastPt[0] + dx * u1, lastPt[1] + dy * u1, density);
        }
      }
    }
    lastPt = [e.clientX, e.clientY];
    if (tag) {
      tag.classList.add('on');
      tag.textContent = '墨量 ' + Math.round(density * 100) + '% · ' + (density < 0.4 ? '飞白' : '实墨');
      tag.style.transform = 'translate3d(' + U.clamp(e.clientX + 16, 4, (window.innerWidth || 800) - 120) + 'px,'
        + U.clamp(e.clientY + 14, 4, (window.innerHeight || 600) - 30) + 'px,0)';
    }
    if (recs.length || segs.length) kick();
  }

  function loop(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(40) : 25;
    if (lastDraw && now - lastDraw < minGap) {
      if (recs.length || segs.length) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    for (var i = recs.length - 1; i >= 0; i -= 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) { recs.splice(i, 1); continue; }
      if (now - rec.t0 > 1180) {
        U.put(rec.el, rec.snap);
        recs.splice(i, 1);
      }
    }
    draw(now);
    if (tag && !recs.length && !segs.length) tag.classList.remove('on');
    if (recs.length || segs.length) raf = requestAnimationFrame(loop);
  }

  function flushAll() {
    for (var i = 0; i < recs.length; i += 1) U.put(recs[i].el, recs[i].snap);
    recs = [];
    segs = [];
    lastPt = null;
    if (ctx) ctx.clearRect(0, 0, W, H);
    if (tag) tag.classList.remove('on');
  }

  function mount() {
    if (!U.canRun()) return;
    ensure();
    alive = true;
    lastDraw = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', flushAll, true);
    window.addEventListener('blur', flushAll);
    document.addEventListener('visibilitychange', flushAll);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', flushAll, true);
    window.removeEventListener('blur', flushAll);
    document.removeEventListener('visibilitychange', flushAll);
    window.removeEventListener('resize', resize);
    flushAll();
    U.dropStyle('fxc-fb-css');
    if (layer) { U.kill(layer); layer = null; }
    cv = null;
    ctx = null;
    tag = null;
  }

  window.FX.register('trail', 'ux-feibai', {
    name: '飞白笔',
    note: '扫过一片，字密的块浓墨、字稀的块当场枯成飞白',
    icon: '⼃',
  }, { mount: mount, unmount: unmount });
})();
