/**
 * inkjet.js —— 喷墨
 *
 * 光标是一支六色喷笔：划过的轨迹上不断叠上彩色墨团（多瓣形状 + 飞溅小点），
 * 墨会一直留在页面上，越喷越厚；偶尔挂下一滴墨，慢慢往下淌。
 * 按下鼠标是一记大喷溅。最底层的墨迹画在常驻 canvas 上，不会每帧重绘。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var INKS = ['#ff2e63', '#ffb703', '#2ec4b6', '#38bdf8', '#a259ff', '#ff7a00'];
  var SPACING = 13;
  var MAX_BLOBS = 760;

  var layer = null;
  var base = null;
  var live = null;
  var bctx = null;
  var lctx = null;
  var raf = 0;
  var alive = false;
  var px = -9999;
  var py = -9999;
  var lx = -9999;
  var ly = -9999;
  var has = false;
  var inkIndex = 0;
  var blobs = 0;
  var drips = [];
  var t0 = 0;
  var lastT = 0;

  var CSS = [
    '.fxc-ij-tag{position:absolute;left:16px;bottom:14px;display:flex;gap:6px;align-items:center;',
    'font:600 9px/1 ui-monospace,Menlo,monospace;letter-spacing:.24em;color:rgba(255,255,255,.55);}',
    '.fxc-ij-chip{width:10px;height:10px;border-radius:3px;box-shadow:0 0 10px currentColor;}',
  ].join('');

  function resize() {
    var d = U.dpr();
    [base, live].forEach(function (cv) {
      cv.width = Math.floor(window.innerWidth * d);
      cv.height = Math.floor(window.innerHeight * d);
      cv.style.width = window.innerWidth + 'px';
      cv.style.height = window.innerHeight + 'px';
    });
    bctx.setTransform(d, 0, 0, d, 0, 0);
    lctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function nextInk() {
    inkIndex = (inkIndex + 1) % INKS.length;
    return INKS[inkIndex];
  }

  /* ------------------------------------------------------------ 墨团 */

  function splat(ctx, x, y, r, color, lobes) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';

    // 外圈淡淡的晕开（像纸纤维吃墨）
    var halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
    halo.addColorStop(0, hexA(color, 0.20));
    halo.addColorStop(0.6, hexA(color, 0.08));
    halo.addColorStop(1, hexA(color, 0));
    ctx.beginPath();
    ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
    ctx.fillStyle = halo;
    ctx.fill();

    // 主体：一圈不规则的瓣
    var n = lobes || 7;
    var pts = [];
    for (var i = 0; i < n; i += 1) {
      var a = (i / n) * Math.PI * 2;
      var rr = r * U.rand(0.66, 1.16);
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    ctx.beginPath();
    for (var j = 0; j < pts.length; j += 1) {
      var p = pts[j];
      var q = pts[(j + 1) % pts.length];
      var mx = (p[0] + q[0]) / 2;
      var my = (p[1] + q[1]) / 2;
      if (j === 0) ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(q[0], q[1], (q[0] + pts[(j + 2) % pts.length][0]) / 2, (q[1] + pts[(j + 2) % pts.length][1]) / 2);
    }
    ctx.closePath();
    var body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.2);
    body.addColorStop(0, mix(color, '#ffffff', 0.28));
    body.addColorStop(0.55, color);
    body.addColorStop(1, mix(color, '#000000', 0.22));
    ctx.fillStyle = body;
    ctx.fill();

    // 高光
    ctx.beginPath();
    ctx.arc(x - r * 0.32, y - r * 0.36, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fill();

    // 飞溅
    var splash = Math.max(3, Math.round(r / 2));
    for (var k = 0; k < splash; k += 1) {
      var sa = U.rand(0, Math.PI * 2);
      var sd = r * U.rand(1.15, 2.35);
      var sr = U.rand(0.8, Math.max(1.2, r * 0.22));
      ctx.beginPath();
      ctx.arc(x + Math.cos(sa) * sd, y + Math.sin(sa) * sd, sr, 0, Math.PI * 2);
      ctx.fillStyle = hexA(color, U.rand(0.35, 0.9));
      ctx.fill();
    }
    ctx.restore();
  }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    var n = parseInt(h, 16);
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
  }

  function mix(a, b, t) {
    var ha = parseInt(a.replace('#', ''), 16);
    var hb = parseInt(b.replace('#', ''), 16);
    var r = Math.round(((ha >> 16) & 255) * (1 - t) + ((hb >> 16) & 255) * t);
    var g = Math.round(((ha >> 8) & 255) * (1 - t) + ((hb >> 8) & 255) * t);
    var bl = Math.round((ha & 255) * (1 - t) + (hb & 255) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function fadeInk() {
    bctx.save();
    bctx.globalCompositeOperation = 'destination-out';
    bctx.fillStyle = 'rgba(0,0,0,.16)';
    bctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    bctx.restore();
    blobs = Math.floor(blobs * 0.72);
  }

  function drop(x, y, r, color) {
    if (blobs >= MAX_BLOBS) fadeInk();
    bctx.save();
    splat(bctx, x, y, r, color, 7);
    bctx.restore();
    blobs += 1;

    if (Math.random() < 0.12) {
      drips.push({
        x: x + U.rand(-r * 0.4, r * 0.4),
        y: y + r * 0.4,
        vy: U.rand(4, 16),
        r: U.rand(1.2, r * 0.24),
        color: color,
        life: 1,
        trail: 0,
      });
      if (drips.length > 90) drips.shift();
    }
    if (drips.length > 80) drips.splice(0, drips.length - 80);
  }

  /* ------------------------------------------------------------ 事件 */

  function onMove(e) {
    px = e.clientX;
    py = e.clientY;
    if (!has) {
      has = true;
      lx = px;
      ly = py;
    }
    var dx = px - lx;
    var dy = py - ly;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < SPACING) return;

    var steps = Math.min(14, Math.floor(dist / SPACING));
    for (var i = 1; i <= steps; i += 1) {
      var t = i / steps;
      var x = lx + dx * t + U.rand(-3, 3);
      var y = ly + dy * t + U.rand(-3, 3);
      var color = INKS[inkIndex % INKS.length];
      if (Math.random() < 0.14) color = nextInk();
      drop(x, y, U.rand(2.4, 8.5) * (Math.random() < 0.18 ? 1.7 : 1), color);
    }
    lx = px;
    ly = py;
  }

  function onDown(e) {
    if (!alive || e.button !== 0) return;
    if (!e.target || !e.target.closest) return;
    if (e.target.closest('.cz, .cz-panel, input, textarea, select')) return;
    var color = nextInk();
    var x = e.clientX;
    var y = e.clientY;
    for (var i = 0; i < 6; i += 1) {
      drop(x + U.rand(-18, 18), y + U.rand(-18, 18), U.rand(5, 15), color);
    }
    for (var k = 0; k < 10; k += 1) {
      var a = U.rand(0, Math.PI * 2);
      var d = U.rand(26, 72);
      drop(x + Math.cos(a) * d, y + Math.sin(a) * d, U.rand(1.4, 4.2), color);
    }
  }

  function onLeave() {
    has = false;
  }

  /* ------------------------------------------------------------ 动画（只画墨滴和笔头） */

  function tick(now) {
    if (!alive) return;
    var dt = Math.min(44, now - (lastT || now)) / 1000;
    lastT = now;
    lctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (var i = drips.length - 1; i >= 0; i -= 1) {
      var d = drips[i];
      d.vy += 46 * dt;
      d.y += d.vy * dt * 3.2;
      d.r *= 1 - 0.06 * dt;
      d.life -= 0.05 * dt;
      if (d.life <= 0 || d.r < 0.4) {
        drips.splice(i, 1);
        continue;
      }
      // 拉长的墨痕
      var tail = Math.min(26, d.vy * 2.4);
      var g = lctx.createLinearGradient(d.x, d.y - tail, d.x, d.y);
      g.addColorStop(0, hexA(d.color, 0));
      g.addColorStop(1, hexA(d.color, 0.75 * d.life));
      lctx.strokeStyle = g;
      lctx.lineWidth = d.r * 1.7;
      lctx.lineCap = 'round';
      lctx.beginPath();
      lctx.moveTo(d.x, d.y - tail);
      lctx.lineTo(d.x, d.y);
      lctx.stroke();
      lctx.beginPath();
      lctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      lctx.fillStyle = hexA(d.color, 0.85 * d.life);
      lctx.fill();
      lctx.beginPath();
      lctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.3, 0, Math.PI * 2);
      lctx.fillStyle = 'rgba(255,255,255,' + (0.35 * d.life).toFixed(2) + ')';
      lctx.fill();
    }

    // 笔头：一小滴要落不落的墨
    if (has) {
      var col = INKS[inkIndex % INKS.length];
      var wob = Math.sin(now / 260) * 1.4;
      lctx.beginPath();
      lctx.arc(px, py, 4.4, 0, Math.PI * 2);
      lctx.fillStyle = mix(col, '#ffffff', 0.15);
      lctx.fill();
      lctx.beginPath();
      lctx.arc(px - 1.4, py - 1.6, 1.3, 0, Math.PI * 2);
      lctx.fillStyle = 'rgba(255,255,255,.75)';
      lctx.fill();
      lctx.beginPath();
      lctx.moveTo(px - 2, py + 3);
      lctx.quadraticCurveTo(px + wob, py + 12, px + 1.4, py + 4);
      lctx.fillStyle = hexA(col, 0.7);
      lctx.fill();
    }

    raf = requestAnimationFrame(tick);
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-ij-css', CSS);
    U.hideCursor();
    layer = U.layer('inkjet');

    base = document.createElement('canvas');
    live = document.createElement('canvas');
    base.style.cssText = 'position:absolute;left:0;top:0;';
    live.style.cssText = 'position:absolute;left:0;top:0;';
    layer.appendChild(base);
    layer.appendChild(live);
    bctx = base.getContext('2d');
    lctx = live.getContext('2d');
    resize();

    var tag = document.createElement('div');
    tag.className = 'fxc-ij-tag';
    tag.appendChild(document.createTextNode('INK'));
    for (var i = 0; i < INKS.length; i += 1) {
      var chip = document.createElement('i');
      chip.className = 'fxc-ij-chip';
      chip.style.background = INKS[i];
      chip.style.color = INKS[i];
      tag.appendChild(chip);
    }
    layer.appendChild(tag);

    alive = true;
    has = false;
    blobs = 0;
    drips = [];
    inkIndex = 0;
    t0 = performance.now();
    lastT = 0;
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(tick);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', resize);
    drips = [];
    blobs = 0;
    U.showCursor();
    U.dropStyle('fxc-ij-css');
    bctx = null;
    lctx = null;
    base = null;
    live = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'inkjet', {
    name: '喷墨',
    note: '光标喷彩色墨点，页面越喷越花，还会往下淌',
    free: false,
    icon: '✒',
  }, { mount: mount, unmount: unmount });
})();
