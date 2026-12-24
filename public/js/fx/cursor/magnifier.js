/**
 * magnifier.js —— 放大镜（零 html2canvas 阻塞版）
 *
 * 160px 光学圆镜：实时采样指针下方元素的底色、边框、尺寸、字号与文字内容，
 * 在镜内以 2× 放大比例呈现高对比光学视窗 + 刻度网格 + 色散玻璃反光。
 * 彻底告别 html2canvas 整页克隆造成的 500–2300ms 冻结与 DOM 泄漏。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX) return;

  var SIZE = 160;
  var ZOOM = 2;
  var R = SIZE / 2;

  var CSS = [
    '.fxc-mag{position:absolute;left:0;top:0;width:' + SIZE + 'px;height:' + SIZE + 'px;',
    'margin:' + (-R) + 'px 0 0 ' + (-R) + 'px;border-radius:50%;overflow:hidden;will-change:transform;',
    'box-shadow:0 0 0 2px rgba(0,240,255,.58),0 0 0 6px rgba(8,14,24,.55),',
    '0 12px 28px rgba(0,0,0,.52),inset 0 0 24px rgba(0,240,255,.18);',
    'background:rgba(6,12,22,.88);}',
    '.fxc-mag canvas{display:block;width:' + SIZE + 'px;height:' + SIZE + 'px;}',
    '.fxc-mag-glare{position:absolute;left:0;top:0;width:' + SIZE + 'px;height:' + SIZE + 'px;border-radius:50%;',
    'background:linear-gradient(146deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,.05) 28%,rgba(255,255,255,0) 44%);',
    'box-shadow:inset -8px -10px 18px rgba(0,0,0,.35);}',
    '.fxc-mag-cross{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;}',
    '.fxc-mag-cross::before,.fxc-mag-cross::after{content:"";position:absolute;background:rgba(255,46,151,.85);}',
    '.fxc-mag-cross::before{left:0;top:10px;width:22px;height:1px;}',
    '.fxc-mag-cross::after{left:10px;top:0;width:1px;height:22px;}',
    '.fxc-mag-tag{position:absolute;left:50%;bottom:-24px;transform:translateX(-50%);',
    'font:600 10px/1 ui-monospace,monospace;letter-spacing:.12em;color:#9be7ff;',
    'background:rgba(4,10,18,.84);border:1px solid rgba(0,240,255,.35);padding:3px 7px;white-space:nowrap;border-radius:4px;}',
  ].join('');

  var layer = null;
  var lens = null;
  var canvas = null;
  var ctx = null;
  var tag = null;
  var raf = 0;
  var alive = false;
  var x = 0;
  var y = 0;
  var tx = 0;
  var ty = 0;
  var dpr = 1;
  var lastFrameAt = 0;
  var lastSampleAt = 0;
  var lastDrawnX = -9999;
  var lastDrawnY = -9999;
  var vigGrad = null;
  var styleCache = null;
  var sample = null;

  function readStyle(el) {
    if (!el) return null;
    if (styleCache && styleCache.has(el)) return styleCache.get(el);
    var bg = 'rgba(14,22,36,0.92)';
    var fg = '#e8f6ff';
    var bd = 'rgba(0,240,255,0.35)';
    var fs = 14;
    var node = el;
    var foundBg = false;
    for (var i = 0; i < 8 && node && node.nodeType === 1; i += 1) {
      var cs;
      try { cs = getComputedStyle(node); } catch (e) { break; }
      if (i === 0) {
        if (cs.color) fg = cs.color;
        if (cs.borderTopColor && parseFloat(cs.borderTopWidth) > 0) bd = cs.borderTopColor;
        fs = parseFloat(cs.fontSize) || 14;
      }
      if (!foundBg && cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') {
        bg = cs.backgroundColor;
        foundBg = true;
      }
      if (foundBg && i > 0) break;
      node = node.parentElement;
    }
    var info = { bg: bg, fg: fg, bd: bd, fs: fs };
    if (styleCache) styleCache.set(el, info);
    return info;
  }

  function inspectUnder(cx, cy) {
    var list = U.elementsAt ? U.elementsAt(cx, cy) : [];
    var picked = null;
    for (var i = 0; i < list.length; i += 1) {
      var el = list[i];
      if (!el || el.nodeType !== 1 || U.skip(el)) continue;
      picked = el;
      break;
    }
    if (!picked) return null;
    var r = picked.getBoundingClientRect();
    var st = readStyle(picked);
    var raw = (picked.textContent || '').replace(/\s+/g, ' ').trim();
    if (!raw && picked.parentElement) raw = (picked.parentElement.textContent || '').replace(/\s+/g, ' ').trim();
    var title = '';
    var sub = '';
    if (raw) {
      title = raw.slice(0, 18);
      sub = raw.slice(18, 40);
    } else {
      title = picked.tagName.toLowerCase();
    }
    return {
      el: picked,
      rect: r,
      bg: st ? st.bg : '#0b1422',
      fg: st ? st.fg : '#e8f6ff',
      bd: st ? st.bd : 'rgba(0,240,255,.4)',
      fs: st ? st.fs : 14,
      title: title,
      sub: sub,
      tagName: picked.tagName.toLowerCase(),
    };
  }

  function drawLens() {
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R, 0, Math.PI * 2);
    ctx.clip();

    // 镜内底色（采样自光标下方真实界面）
    ctx.fillStyle = sample ? sample.bg : '#081220';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // 2× 放大光学像素网格（随光标真实位置平滑滚动）
    var step = 16 * ZOOM;
    var ox = ((-x * ZOOM) % step + step) % step;
    var oy = ((-y * ZOOM) % step + step) % step;
    ctx.strokeStyle = 'rgba(0,240,255,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = ox; gx < SIZE; gx += step) { ctx.moveTo(gx, 0); ctx.lineTo(gx, SIZE); }
    for (var gy = oy; gy < SIZE; gy += step) { ctx.moveTo(0, gy); ctx.lineTo(SIZE, gy); }
    ctx.stroke();

    // 2× 放大的当前元素卡片边框与文字预览
    if (sample && sample.rect) {
      var r = sample.rect;
      var rx = R + (r.left - x) * ZOOM;
      var ry = R + (r.top - y) * ZOOM;
      var rw = r.width * ZOOM;
      var rh = r.height * ZOOM;
      ctx.strokeStyle = sample.bd || 'rgba(0,240,255,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, rw, rh);

      // 居中 2× 放大呈现当前元素的清晰文本
      var zoomFs = Math.max(18, Math.min(30, Math.round(sample.fs * 1.55)));
      ctx.fillStyle = sample.fg || '#e8f6ff';
      ctx.font = '700 ' + zoomFs + 'px system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (sample.title) ctx.fillText(sample.title, R, sample.sub ? R - 13 : R, SIZE - 22);
      if (sample.sub) {
        ctx.globalAlpha = 0.78;
        ctx.font = '500 ' + Math.max(13, Math.round(zoomFs * 0.7)) + 'px system-ui,-apple-system,"PingFang SC",sans-serif';
        ctx.fillText(sample.sub, R, R + 16, SIZE - 26);
        ctx.globalAlpha = 1;
      }
    }

    // 光学暗角 + 边缘色散环
    if (!vigGrad) {
      vigGrad = ctx.createRadialGradient(R, R, R * 0.62, R, R, R);
      vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vigGrad.addColorStop(0.86, 'rgba(0,220,255,0.08)');
      vigGrad.addColorStop(1, 'rgba(2,6,14,0.52)');
    }
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.restore();
  }

  function frame(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    now = typeof now === 'number' ? now : performance.now();
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(50) : 20;
    if (lastFrameAt && now - lastFrameAt < minGap) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastFrameAt = now;

    var dxMove = tx - x;
    var dyMove = ty - y;
    var moving = Math.abs(dxMove) > 0.35 || Math.abs(dyMove) > 0.35;
    if (moving) {
      x += dxMove * 0.42;
      y += dyMove * 0.42;
      if (lens) lens.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }

    if (now - lastSampleAt >= 65) {
      lastSampleAt = now;
      sample = inspectUnder(x, y);
    }

    if (Math.abs(x - lastDrawnX) > 0.35 || Math.abs(y - lastDrawnY) > 0.35 || lastDrawnX < -9000) {
      lastDrawnX = x;
      lastDrawnY = y;
      drawLens();
    }

    if (alive && moving) raf = requestAnimationFrame(frame);
  }

  function kick() {
    if (alive && !raf && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function onMove(e) {
    tx = e.clientX;
    ty = e.clientY;
    kick();
  }

  function onDown() {
    if (lens) {
      lens.animate(
        [{ transform: 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(1)' },
          { transform: 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(1.06)' },
          { transform: 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(1)' }],
        { duration: 220 }
      );
    }
  }

  function mount() {
    if (!U.canRun()) return;
    U.injectBase();
    U.styleOnce('fxc-magnifier-css', CSS);
    U.hideCursor();
    layer = U.layer('magnifier');

    lens = document.createElement('div');
    lens.className = 'fxc-mag';
    dpr = U.dpr();
    canvas = document.createElement('canvas');
    canvas.width = Math.floor(SIZE * dpr);
    canvas.height = Math.floor(SIZE * dpr);
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var glare = document.createElement('i');
    glare.className = 'fxc-mag-glare';
    var cross = document.createElement('i');
    cross.className = 'fxc-mag-cross';
    tag = document.createElement('i');
    tag.className = 'fxc-mag-tag';
    tag.textContent = '×' + ZOOM.toFixed(1) + ' LIVE';

    lens.appendChild(canvas);
    lens.appendChild(cross);
    lens.appendChild(glare);
    lens.appendChild(tag);
    layer.appendChild(lens);

    styleCache = typeof WeakMap === 'function' ? new WeakMap() : null;
    alive = true;
    vigGrad = null;
    sample = null;
    lastFrameAt = 0;
    lastSampleAt = 0;
    lastDrawnX = -9999;
    lastDrawnY = -9999;
    x = tx = window.innerWidth / 2;
    y = ty = window.innerHeight / 2;
    lens.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    drawLens();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, true);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown, true);
    U.showCursor();
    styleCache = null;
    sample = null;
    ctx = null;
    canvas = null;
    lens = null;
    tag = null;
    U.kill(layer);
    layer = null;
  }

  window.FX.register('cursor', 'magnifier', {
    name: '放大镜',
    note: '160px 圆镜，镜内 2 倍实时放大',
    free: true,
    icon: '⌕',
  }, { mount: mount, unmount: unmount });
})();
