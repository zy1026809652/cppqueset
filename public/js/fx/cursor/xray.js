/**
 * xray.js —— X 光（零 DOM 回流纯 Canvas 2D 盒模型透视）
 *
 * 指针扫过任意元素，直接在一张隔离的 Canvas 覆盖层上画出 DevTools 配色盒模型：
 *   margin / border / padding / content 四层、斜线底纹、尺寸标尺、选择器标签与十字准线。
 * 彻底消除每帧修改 16 个 DOM 节点 left/top/width/height 导致的 823 次 RecalcStyle 与节点泄漏。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var layer = null;
  var canvas = null;
  var ctx = null;
  var alive = false;
  var curEl = null;
  var curMetrics = null;
  var raf = 0;
  var need = false;
  var lastFrameAt = 0;
  var mx = -999;
  var my = -999;

  function resize() {
    if (!canvas || !ctx) return;
    var d = U.dpr();
    canvas.width = Math.max(1, Math.round(window.innerWidth * d));
    canvas.height = Math.max(1, Math.round(window.innerHeight * d));
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    scheduleDraw();
  }

  function elName(el) {
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    var cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean);
    if (cls.length) s += '.' + cls.slice(0, 2).join('.');
    return s;
  }

  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }

  function accept(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    if (r.width * r.height > window.innerWidth * window.innerHeight * 0.94) return false;
    return true;
  }

  function readMetrics(el) {
    var r = el.getBoundingClientRect();
    var cs = getComputedStyle(el);
    return {
      r: r,
      name: elName(el),
      mt: num(cs.marginTop), mr: num(cs.marginRight), mb: num(cs.marginBottom), ml: num(cs.marginLeft),
      pt: num(cs.paddingTop), pr: num(cs.paddingRight), pb: num(cs.paddingBottom), pl: num(cs.paddingLeft),
      bt: num(cs.borderTopWidth), br: num(cs.borderRightWidth), bb: num(cs.borderBottomWidth), bl: num(cs.borderLeftWidth),
    };
  }

  function drawPill(x, y, text, isTag) {
    ctx.font = (isTag ? '700 ' : '600 ') + '10px ui-monospace,Menlo,monospace';
    var tw = ctx.measureText(text).width + 10;
    var th = 16;
    var px = U.clamp(Math.round(x), 4, window.innerWidth - tw - 4);
    var py = U.clamp(Math.round(y), 4, window.innerHeight - th - 4);
    ctx.fillStyle = isTag ? '#9be7ff' : 'rgba(6,12,22,0.88)';
    ctx.fillRect(px, py, tw, th);
    ctx.strokeStyle = isTag ? '#ffffff' : 'rgba(120,200,255,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, tw - 1, th - 1);
    ctx.fillStyle = isTag ? '#0b1220' : '#eaf6ff';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, px + 5, py + th * 0.5 + 0.5);
  }

  function drawLegend(w) {
    var items = [
      ['margin', 'rgba(246,178,107,0.85)'],
      ['border', 'rgba(255,229,100,0.9)'],
      ['padding', 'rgba(162,221,144,0.9)'],
      ['content', 'rgba(111,168,220,0.9)'],
    ];
    var bw = 248, bh = 24;
    var bx = w - bw - 14, by = 14;
    ctx.fillStyle = 'rgba(6,12,22,0.82)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(120,200,255,0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.font = '600 10px ui-monospace,monospace';
    ctx.textBaseline = 'middle';
    var cx = bx + 10;
    for (var i = 0; i < items.length; i += 1) {
      ctx.fillStyle = items[i][1];
      ctx.fillRect(cx, by + 8, 8, 8);
      ctx.fillStyle = '#dff3ff';
      ctx.fillText(items[i][0], cx + 12, by + 12.5);
      cx += 58;
    }
  }

  function render(now) {
    raf = 0;
    need = false;
    if (!alive || !ctx) return;
    if (lastFrameAt && now - lastFrameAt < U.frameIntervalMs(60)) {
      need = true;
      raf = requestAnimationFrame(render);
      return;
    }
    lastFrameAt = now;

    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // 十字准线
    if (mx >= 0 && my >= 0) {
      ctx.fillStyle = 'rgba(0,240,255,0.14)';
      ctx.fillRect(Math.round(mx), 0, 1, h);
      ctx.fillRect(0, Math.round(my), w, 1);
    }

    drawLegend(w);

    if (!curEl || !curEl.isConnected || !curMetrics) return;
    var m = curMetrics;
    var r = m.r;

    // 1. margin
    if (m.mt || m.mr || m.mb || m.ml) {
      ctx.fillStyle = 'rgba(246,178,107,0.28)';
      ctx.fillRect(r.left - m.ml, r.top - m.mt, r.width + m.ml + m.mr, r.height + m.mt + m.mb);
    }
    // 2. border
    ctx.fillStyle = 'rgba(255,229,100,0.24)';
    ctx.fillRect(r.left, r.top, r.width, r.height);
    ctx.strokeStyle = 'rgba(255,229,100,0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.left + 0.5, r.top + 0.5, Math.max(0, r.width - 1), Math.max(0, r.height - 1));
    // 3. padding
    var px = r.left + m.bl;
    var py = r.top + m.bt;
    var pw = Math.max(0, r.width - m.bl - m.br);
    var ph = Math.max(0, r.height - m.bt - m.bb);
    ctx.fillStyle = 'rgba(162,221,144,0.28)';
    ctx.fillRect(px, py, pw, ph);
    // 4. content
    var cx = px + m.pl;
    var cy = py + m.pt;
    var cw = Math.max(0, pw - m.pl - m.pr);
    var ch = Math.max(0, ph - m.pt - m.pb);
    ctx.fillStyle = 'rgba(111,168,220,0.34)';
    ctx.fillRect(cx, cy, cw, ch);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(160,210,255,0.85)';
    ctx.strokeRect(cx + 0.5, cy + 0.5, Math.max(0, cw - 1), Math.max(0, ch - 1));
    ctx.restore();

    // 宽高标尺
    var ry = r.top - m.mt - 10;
    if (ry > 20) {
      ctx.fillStyle = 'rgba(0,240,255,0.75)';
      ctx.fillRect(r.left, ry, r.width, 1);
      ctx.fillRect(r.left, ry - 4, 1, 9);
      ctx.fillRect(r.right - 1, ry - 4, 1, 9);
    }
    var rx = r.right + 10;
    if (rx < w - 12) {
      ctx.fillStyle = 'rgba(0,240,255,0.75)';
      ctx.fillRect(rx, r.top, 1, r.height);
      ctx.fillRect(rx - 4, r.top, 9, 1);
      ctx.fillRect(rx - 4, r.bottom - 1, 9, 1);
    }

    // 标签
    drawPill(r.left - m.ml, r.top - m.mt - 22, m.name, true);
    drawPill(cx + 3, cy + 3, Math.round(cw) + ' × ' + Math.round(ch), false);
    drawPill(r.right + 6, r.bottom + 4, Math.round(r.width) + ' × ' + Math.round(r.height) + ' @' + Math.round(r.left) + ',' + Math.round(r.top), false);
  }

  function scheduleDraw() {
    if (!alive || need) return;
    need = true;
    raf = requestAnimationFrame(render);
  }

  var lastPickAt = 0;
  function onMove(e) {
    mx = e.clientX;
    my = e.clientY;
    var now = performance.now();
    if (now - lastPickAt >= 45) {
      lastPickAt = now;
      var el = U.pick(mx, my, accept);
      if (el !== curEl) {
        curEl = el;
        curMetrics = el ? readMetrics(el) : null;
      }
    }
    scheduleDraw();
  }

  function onScroll() {
    if (curEl && curEl.isConnected) curMetrics = readMetrics(curEl);
    scheduleDraw();
  }

  function onLeave() {
    curEl = null;
    curMetrics = null;
    mx = -999;
    my = -999;
    scheduleDraw();
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    layer = U.layer('xray');
    canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    layer.appendChild(canvas);
    ctx = canvas.getContext('2d', { alpha: true }) || canvas.getContext('2d');
    alive = true;
    resize();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('blur', onLeave);
    window.addEventListener('resize', resize, { passive: true });
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    need = false;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('scroll', onScroll, true);
    window.removeEventListener('blur', onLeave);
    window.removeEventListener('resize', resize);
    curEl = null;
    curMetrics = null;
    ctx = null;
    canvas = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'xray', {
    name: 'X 光',
    note: '照出元素的盒模型和尺寸',
    free: true,
    icon: '▣',
  }, { mount: mount, unmount: unmount });
})();
