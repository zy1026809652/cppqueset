/**
 * termite.js —— 白蚁
 *
 * 光标沿着卡片边缘爬，走过的地方被啃出锯齿缺口：
 *   每次经过边缘就在该位置记一颗"咬痕"（位置/宽度/深度），
 *   再把四边重采样成 polygon（约 112 个点）套到元素的 clip-path 上，
 *   缺口随咬痕累积越来越烂，同时崩出木屑、光标旁边跟着一只小白蚁。
 * 卸载时把 clip-path 全部还原。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var CSS = [
    '.fxc-termite{position:fixed;left:0;top:0;width:11px;height:7px;border-radius:50%;',
    'background:linear-gradient(90deg,#3a2414,#8a5a33 60%,#c98a5b);z-index:63;pointer-events:none;',
    'box-shadow:0 0 6px rgba(201,138,91,.5);opacity:0;transition:opacity .2s;}',
    '.fxc-termite::before,.fxc-termite::after{content:"";position:absolute;top:-4px;width:1.4px;height:6px;',
    'background:#c98a5b;transform-origin:50% 100%;}',
    '.fxc-termite::before{left:3px;transform:rotate(-26deg);}',
    '.fxc-termite::after{left:7px;transform:rotate(26deg);}',
    '.fxc-chip{position:fixed;pointer-events:none;z-index:62;background:#8a5a33;',
    'box-shadow:0 1px 0 rgba(0,0,0,.4);}',
    '.fxc-termite-dust{position:fixed;pointer-events:none;z-index:61;border-radius:50%;',
    'background:rgba(201,138,91,.55);}',
  ].join('');

  var layer = null;
  var alive = false;
  var records = [];
  var bug = null;
  var bugRaf = 0;
  var bx = -9999;
  var by = -9999;
  var acceptCache = null;
  var lastAt = 0;
  var lastEl = null;
  var lastSpawn = 0;

  var SAMPLES = 18;

  function accept(el) {
    if (acceptCache && acceptCache.has(el)) return acceptCache.get(el);
    var r = el.getBoundingClientRect();
    var ok = true;
    if (r.width < 90 || r.height < 50) ok = false;
    else if (r.width * r.height < 6000) ok = false;
    else if (r.width > window.innerWidth * 0.95 || r.height > window.innerHeight * 0.95) ok = false;
    else {
      var cs = getComputedStyle(el);
      if (cs.display === 'inline') ok = false;
      else {
        ok = cs.backgroundColor !== 'rgba(0, 0, 0, 0)'
          || cs.backgroundImage !== 'none'
          || parseFloat(cs.borderTopWidth) > 0;
      }
    }
    if (acceptCache) acceptCache.set(el, ok);
    return ok;
  }

  function findRec(el) {
    for (var i = 0; i < records.length; i += 1) {
      if (records[i].el === el) return records[i];
    }
    return null;
  }

  function newRec(el) {
    var rec = {
      el: el,
      savedClip: el.style.clipPath,
      bites: { top: [], right: [], bottom: [], left: [] },
      count: 0,
      rect: null,
    };
    records.push(rec);
    el.setAttribute('data-fxc-t', '1');
    return rec;
  }

  function edgeDepth(bites, along, width) {
    var max = 0;
    for (var i = 0; i < bites.length; i += 1) {
      var b = bites[i];
      var dx = Math.abs(along - b.pos);
      var half = Math.max(1, b.w / 2);
      if (dx < half) {
        /* 三角形缺口 + 一点锯齿，边缘才像被啃过而不是被剪刀剪过 */
        var t = 1 - dx / half;
        var jag = 0.72 + 0.28 * Math.abs(Math.sin((along + b.pos) * 0.21));
        var d = b.depth * t * jag;
        if (d > max) max = d;
      }
    }
    return max;
  }

  function buildPath(rec) {
    var r = rec.rect;
    if (!r) return;
    if (rec.count === 0) {
      rec.el.style.clipPath = rec.savedClip || '';
      return;
    }
    var pts = [];
    var i;
    var u;
    var d;

    for (i = 0; i <= SAMPLES; i += 1) {
      u = (i / SAMPLES) * r.width;
      d = edgeDepth(rec.bites.top, u, r.width);
      pts.push(((u / r.width) * 100).toFixed(2) + '% ' + ((d / r.height) * 100).toFixed(2) + '%');
    }
    for (i = 1; i <= SAMPLES; i += 1) {
      u = (i / SAMPLES) * r.height;
      d = edgeDepth(rec.bites.right, u, r.height);
      pts.push((100 - (d / r.width) * 100).toFixed(2) + '% ' + ((u / r.height) * 100).toFixed(2) + '%');
    }
    for (i = SAMPLES - 1; i >= 0; i -= 1) {
      u = (i / SAMPLES) * r.width;
      d = edgeDepth(rec.bites.bottom, u, r.width);
      pts.push(((u / r.width) * 100).toFixed(2) + '% ' + (100 - (d / r.height) * 100).toFixed(2) + '%');
    }
    for (i = SAMPLES - 1; i >= 1; i -= 1) {
      u = (i / SAMPLES) * r.height;
      d = edgeDepth(rec.bites.left, u, r.height);
      pts.push(((d / r.width) * 100).toFixed(2) + '% ' + ((u / r.height) * 100).toFixed(2) + '%');
    }

    rec.el.style.clipPath = 'polygon(' + pts.join(',') + ')';
  }

  function chips(x, y, color) {
    var n = 3;
    for (var i = 0; i < n; i += 1) {
      var c = document.createElement('i');
      c.className = 'fxc-chip';
      var w = U.rand(2, 6);
      var h = U.rand(1.5, 3.5);
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      c.style.left = x + 'px';
      c.style.top = y + 'px';
      c.style.background = i === 0 ? '#c98a5b' : color;
      layer.appendChild(c);
      var a = c.animate([
        { transform: 'translate3d(0,0,0) rotate(0deg)', opacity: 1 },
        {
          transform: 'translate3d(' + U.rand(-22, 22) + 'px,' + U.rand(26, 70) + 'px,0) rotate('
            + U.rand(-160, 160) + 'deg)',
          opacity: 0,
        },
      ], { duration: U.rand(700, 1200), easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' });
      (function (node) {
        a.onfinish = function () { U.kill(node); };
      }(c));
    }
    var dust = document.createElement('i');
    dust.className = 'fxc-termite-dust';
    dust.style.left = (x - 10) + 'px';
    dust.style.top = (y - 10) + 'px';
    dust.style.width = '20px';
    dust.style.height = '20px';
    layer.appendChild(dust);
    var da = dust.animate([{ opacity: 0.6, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(2.2)' }],
      { duration: 620, easing: 'ease-out' });
    da.onfinish = function () { U.kill(dust); };
  }

  function bite(el, x, y) {
    var r = el.getBoundingClientRect();
    if (r.width < 60 || r.height < 40) return;
    var rec = findRec(el) || newRec(el);
    rec.rect = { width: r.width, height: r.height };

    var dt = y - r.top;
    var db = r.bottom - y;
    var dl = x - r.left;
    var dr = r.right - x;
    var edge = 'top';
    var dist = dt;
    if (db < dist) { edge = 'bottom'; dist = db; }
    if (dl < dist) { edge = 'left'; dist = dl; }
    if (dr < dist) { edge = 'right'; dist = dr; }

    var along = (edge === 'top' || edge === 'bottom') ? U.clamp(x - r.left, 0, r.width) : U.clamp(y - r.top, 0, r.height);
    var len = (edge === 'top' || edge === 'bottom') ? r.width : r.height;
    if (along < 6 || along > len - 6) return;   // 四角留着，不然形状会崩

    var w = U.clamp(r.width * 0.16, 16, 60);
    var depth = U.rand(4, Math.min(15, r.height * 0.22));
    var bites = rec.bites[edge];
    bites.push({ pos: along, w: w, depth: depth });
    if (bites.length > 42) bites.shift();
    rec.count += 1;
    if (rec.count > 150) rec.count = 150;
    buildPath(rec);

    var cx = x;
    var cy = y;
    if (edge === 'top') cy = r.top + 2;
    if (edge === 'bottom') cy = r.bottom - 2;
    if (edge === 'left') cx = r.left + 2;
    if (edge === 'right') cx = r.right - 2;
    chips(cx, cy, '#6b4326');
  }

  function moveBug(x, y) {
    bx = x;
    by = y;
    if (bugRaf || !bug) return;
    bugRaf = requestAnimationFrame(function () {
      bugRaf = 0;
      if (!bug || !alive) return;
      bug.style.opacity = '1';
      bug.style.transform = 'translate3d(' + (bx + 9) + 'px,' + (by - 5) + 'px,0) rotate('
        + Math.round(Math.sin(performance.now() / 90) * 12) + 'deg)';
    });
  }

  function onMove(e) {
    if (!alive) return;
    var x = e.clientX;
    var y = e.clientY;
    moveBug(x, y);

    var now = performance.now();
    if (now - lastAt < 120) return;
    lastAt = now;

    var el = U.pick(x, y, accept);
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (x < r.left - 26 || x > r.right + 26 || y < r.top - 26 || y > r.bottom + 26) return;

    var near = Math.min(y - r.top, r.bottom - y, x - r.left, r.right - x);
    if (near > 24) return;

    bite(el, x, y);
    lastEl = el;
    lastSpawn = now;
  }

  function onLeave() {
    if (bug) bug.style.opacity = '0';
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-termite-css', CSS);
    layer = U.layer('termite');
    bug = document.createElement('i');
    bug.className = 'fxc-termite';
    layer.appendChild(bug);
    acceptCache = typeof WeakMap === 'function' ? new WeakMap() : null;
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('blur', onLeave);
  }

  function unmount() {
    alive = false;
    if (bugRaf) cancelAnimationFrame(bugRaf);
    bugRaf = 0;
    acceptCache = null;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    for (var i = 0; i < records.length; i += 1) {
      records[i].el.style.clipPath = records[i].savedClip || '';
      records[i].el.removeAttribute('data-fxc-t');
    }
    records = [];
    bug = null;
    lastEl = null;
    lastSpawn = 0;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'termite', {
    name: '白蚁',
    note: '沿卡片边缘啃出锯齿缺口',
    free: false,
    icon: '⌇',
  }, { mount: mount, unmount: unmount });
})();
