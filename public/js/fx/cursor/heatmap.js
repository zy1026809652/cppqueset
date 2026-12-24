/**
 * heatmap.js —— ux-heatmap 热成像
 *
 * 交互：挂上即开始测温 —— 指针在哪个元素上停留就给它加温（>2s 转橙、>4s 白热），
 * 最多 60 个停留过的元素各自叠一层冷蓝→紫→橙→白的热色与余温光晕（opacity ≤0.35 + screen 混合），
 * 左下角温度计读 20~80℃；点「冷却」全部退温。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var MAX = 36;
  var PICK_GAP = 140;
  var TICK = 220;

  var alive = false;
  var layer = null;
  var thermo = null;
  var coolBtn = null;
  var recs = [];            // { el, tile, temp, seen, hover, lastBucket }
  var loopRaf = 0;
  var lastTick = 0;
  var lastPick = 0;
  var lastThermoKey = '';
  var px = -9999, py = -9999;
  var cur = null;

  var CSS = [
    '.fxc-hm-tile{position:absolute;left:0;top:0;border-radius:6px;mix-blend-mode:screen;',
    'pointer-events:none;opacity:0;transition:opacity .4s linear;}',
    '.fxc-hm-thermo{position:absolute;left:16px;bottom:18px;padding:6px 10px;border-radius:8px;',
    'background:rgba(10,12,18,.86);border:1px solid rgba(255,150,90,.35);color:#ffd9c4;',
    'font:11px/1.6 var(--font-mono,monospace);white-space:nowrap;}',
    '.fxc-hm-thermo b{color:#fff;font-size:14px;}',
    '.fxc-hm-thermo s{display:block;height:3px;margin-top:4px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden;}',
    '.fxc-hm-thermo s i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4aa8ff,#b06bff,#ff9a3c,#fff);}',
    '.fxc-hm-cool{position:absolute;left:16px;bottom:74px;padding:3px 10px;border-radius:14px;cursor:pointer;',
    'pointer-events:auto !important;font:11px/1.6 var(--font-mono,monospace);color:#e9f4ff;',
    'background:rgba(18,26,38,.9);border:1px solid rgba(120,180,255,.4);}',
  ].join('');

  function ensure() {
    if (layer) return;
    U.injectBase();
    U.styleOnce('fxc-hm-css', CSS);
    layer = U.layer('heatmap');
    thermo = document.createElement('div');
    thermo.className = 'fxc-hm-thermo';
    thermo.innerHTML = '<b>20</b>℃ · 待测 <s><i></i></s>';
    layer.appendChild(thermo);
    coolBtn = document.createElement('div');
    coolBtn.className = 'fxc-hm-cool';
    coolBtn.textContent = '❄ 冷却';
    coolBtn.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      coolAll();
    });
    layer.appendChild(coolBtn);
  }

  function kick() {
    if (!alive || loopRaf || document.hidden) return;
    loopRaf = requestAnimationFrame(tick);
  }

  function heatColor(t) {
    /* 冷蓝 → 紫 → 橙 → 白 */
    var stops = [
      [0, [70, 150, 255]], [0.45, [170, 100, 255]], [0.75, [255, 150, 60]], [1, [255, 250, 235]],
    ];
    for (var i = 1; i < stops.length; i += 1) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i];
        var k = (t - a[0]) / (b[0] - a[0] || 1);
        return 'rgb(' + Math.round(a[1][0] + (b[1][0] - a[1][0]) * k) + ','
          + Math.round(a[1][1] + (b[1][1] - a[1][1]) * k) + ','
          + Math.round(a[1][2] + (b[1][2] - a[1][2]) * k) + ')';
      }
    }
    return 'rgb(255,250,235)';
  }

  function addRec(el) {
    for (var i = 0; i < recs.length; i += 1) if (recs[i].el === el) return recs[i];
    if (recs.length >= MAX) {
      var old = recs.shift();
      try { U.kill(old.tile); } catch (e) { /* noop */ }
    }
    var r;
    try { r = el.getBoundingClientRect(); } catch (e2) { return null; }
    var tile = document.createElement('div');
    tile.className = 'fxc-hm-tile';
    tile.style.width = Math.round(r.width) + 'px';
    tile.style.height = Math.round(r.height) + 'px';
    tile.style.transform = 'translate3d(' + Math.round(r.left) + 'px,' + Math.round(r.top) + 'px,0)';
    layer.appendChild(tile);
    var rec = {
      el: el, tile: tile, temp: 0, hover: 0, seen: performance.now(),
      lastBucket: -1,
      rect: r,
    };
    recs.push(rec);
    return rec;
  }

  function paint(rec) {
    var t = U.clamp(rec.temp, 0, 1);
    var bucket = Math.round(t * 16);
    if (bucket === rec.lastBucket) return;
    rec.lastBucket = bucket;
    var col = heatColor(t);
    rec.tile.style.opacity = (t * 0.42).toFixed(3);
    rec.tile.style.background = 'radial-gradient(circle at 50% 45%,' + col + ',rgba(0,0,0,0) 74%)';
  }

  function coolAll() {
    for (var i = 0; i < recs.length; i += 1) {
      try { U.kill(recs[i].tile); } catch (e) { /* noop */ }
    }
    recs = [];
    cur = null;
    lastThermoKey = '';
    if (thermo) thermo.innerHTML = '<b>20</b>℃ · 待测 <s><i></i></s>';
  }

  function pickAt(e) {
    var stack = U.elementsAt ? U.elementsAt(e.clientX, e.clientY) : (document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : []);
    for (var i = 0; i < stack.length; i += 1) {
      var el = stack[i];
      if (U.skip(el)) continue;
      if (U.isBackdrop(el)) continue;
      var r;
      try { r = el.getBoundingClientRect(); } catch (err) { continue; }
      if (r.width < 30 || r.height < 14) continue;
      return el;
    }
    return null;
  }

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    var now = performance.now();
    if (now - lastPick < PICK_GAP) return;
    lastPick = now;
    try {
      var el = pickAt(e);
      if (!el) { if (cur) cur.hover = 0; cur = null; return; }
      var rec = addRec(el);
      if (!rec) return;
      if (cur && cur !== rec) cur.hover = 0;
      cur = rec;
      rec.hover = 1;
      rec.seen = now;
      kick();
    } catch (err) { /* noop */ }
  }

  function tick(now) {
    loopRaf = 0;
    if (!alive || document.hidden) return;
    if (now - lastTick < TICK) { loopRaf = requestAnimationFrame(tick); return; }
    var dt = Math.min(0.5, (now - (lastTick || now)) / 1000);
    lastTick = now;
    var hottest = 0;
    var anyActive = false;
    for (var i = 0; i < recs.length; i += 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) { U.kill(rec.tile); recs.splice(i, 1); i -= 1; continue; }
      if (rec.hover) rec.temp = U.clamp(rec.temp + dt * 0.34, 0, 1);      // 约 3s 到顶
      else rec.temp = U.clamp(rec.temp - dt * 0.06, 0, 1);                // 余温慢退
      if (rec.temp > 0.02) {
        paint(rec);
        rec.painted = true;
        anyActive = true;
      } else if (rec.painted) {
        rec.painted = false;
        rec.lastBucket = -1;
        rec.tile.style.opacity = '0';
      }
      if (rec.hover) anyActive = true;
      hottest = Math.max(hottest, rec.temp);
    }
    if (thermo) {
      var c = Math.round(20 + hottest * 60);
      var pct = Math.round(hottest * 100);
      var key = c + ':' + recs.length + ':' + pct;
      if (key !== lastThermoKey) {
        lastThermoKey = key;
        thermo.innerHTML = '<b>' + c + '</b>℃ · ' + recs.length + ' 个测温点 <s><i style="width:' + pct + '%"></i></s>';
      }
    }
    if (anyActive) loopRaf = requestAnimationFrame(tick);
  }

  function onScroll() {
    for (var i = 0; i < recs.length; i += 1) {
      var rec = recs[i];
      if (!rec.el.isConnected) continue;
      var r;
      try { r = rec.el.getBoundingClientRect(); } catch (e) { continue; }
      rec.tile.style.transform = 'translate3d(' + Math.round(r.left) + 'px,' + Math.round(r.top) + 'px,0)';
      rec.tile.style.width = Math.round(r.width) + 'px';
      rec.tile.style.height = Math.round(r.height) + 'px';
    }
  }

  function mount() {
    if (!U.canRun()) return;
    alive = true;
    lastTick = 0;
    lastThermoKey = '';
    ensure();
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  function unmount() {
    alive = false;
    if (loopRaf) cancelAnimationFrame(loopRaf);
    loopRaf = 0;
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    coolAll();
    if (layer) { U.kill(layer); layer = null; thermo = null; coolBtn = null; }
  }

  window.FX.register('cursor', 'ux-heatmap', {
    name: '热成像',
    note: '停留越久的地方越烫，整页最后烧出一张热力图',
    icon: '▩',
  }, { mount: mount, unmount: unmount });
})();
