/**
 * magnifier.js —— 放大镜
 *
 * 160px 圆镜，镜内是鼠标周围内容的 2 倍实时放大。
 * 做法与 blackhole.js 一致：html2canvas 定期把 body 拍成一张视口位图，
 * 每帧只从这张位图里按 2 倍采样，成本稳定，不会每帧重排 DOM。
 * 拍不到（无 html2canvas / 图片污染）时退化成玻璃圆盘 + 十字刻度，不会白屏。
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
    'margin:' + (-R) + 'px 0 0 ' + (-R) + 'px;border-radius:50%;overflow:hidden;',
    'box-shadow:0 0 0 2px rgba(0,240,255,.55),0 0 0 6px rgba(8,14,24,.55),',
    '0 12px 30px rgba(0,0,0,.55),inset 0 0 26px rgba(0,240,255,.18);',
    'background:radial-gradient(circle at 32% 26%,rgba(255,255,255,.10),rgba(4,10,18,.92) 62%);}',
    '.fxc-mag canvas{display:block;width:' + SIZE + 'px;height:' + SIZE + 'px;}',
    '.fxc-mag-glare{position:absolute;left:0;top:0;width:' + SIZE + 'px;height:' + SIZE + 'px;border-radius:50%;',
    'background:linear-gradient(146deg,rgba(255,255,255,.20) 0%,rgba(255,255,255,.05) 26%,rgba(255,255,255,0) 42%);',
    'box-shadow:inset -8px -10px 18px rgba(0,0,0,.35);}',
    '.fxc-mag-cross{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;}',
    '.fxc-mag-cross::before,.fxc-mag-cross::after{content:"";position:absolute;background:rgba(255,46,151,.85);',
    'box-shadow:0 0 6px rgba(255,46,151,.8);}',
    '.fxc-mag-cross::before{left:0;top:10px;width:22px;height:1px;}',
    '.fxc-mag-cross::after{left:10px;top:0;width:1px;height:22px;}',
    '.fxc-mag-tag{position:absolute;left:50%;bottom:-24px;transform:translateX(-50%);',
    'font:600 10px/1 ui-monospace,monospace;letter-spacing:.14em;color:#9be7ff;',
    'background:rgba(4,10,18,.8);border:1px solid rgba(0,240,255,.35);padding:3px 7px;white-space:nowrap;}',
    '.fxc-mag-ring{position:absolute;left:0;top:0;width:' + SIZE + 'px;height:' + SIZE + 'px;',
    'margin:' + (-R) + 'px 0 0 ' + (-R) + 'px;border-radius:50%;border:1px dashed rgba(0,240,255,.22);}',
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

  var snap = null;
  var snapW = 0;
  var snapH = 0;
  var capX = 0;
  var capY = 0;
  var capturing = false;
  var captureTimer = 0;
  var refreshTimer = 0;
  var hasSnap = false;
  var snapTries = 0;

  function capture() {
    if (!alive || capturing) return;
    if (typeof window.html2canvas !== 'function') {
      /* 供应商脚本可能比我们晚到：重试若干次，别一上来就判死刑 */
      if (snapTries < 24) {
        snapTries += 1;
        scheduleCapture(500);
      }
      return;
    }
    capturing = true;
    var w = Math.min(window.innerWidth, 1600);
    var h = Math.min(window.innerHeight, 1200);
    var sx = window.scrollX;
    var sy = window.scrollY;

    if (lens) lens.style.visibility = 'hidden';

    window.html2canvas(document.body, {
      x: sx,
      y: sy,
      width: w,
      height: h,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      scrollX: sx,
      scrollY: sy,
      scale: 0.75,
      logging: false,
      useCORS: true,
      allowTaint: false,
      backgroundColor: null,
      ignoreElements: function (el) {
        if (!el || !el.classList) return false;
        return el.classList.contains('fxc-layer') || el.id === 'fxc-stamp-layer'
          || el.classList.contains('lg-stage') || el.classList.contains('skin-fx-canvas')
          || el.classList.contains('aurora-bg') || el.classList.contains('cz-trail-layer')
          || el.classList.contains('fx-trail-canvas') || el.classList.contains('fxu-stage');
      },
    }).then(function (shot) {
      if (!alive) return;
      if (!snap) {
        snap = document.createElement('canvas');
      }
      snap.width = shot.width || w;
      snap.height = shot.height || h;
      var c = snap.getContext('2d');
      c.clearRect(0, 0, snap.width, snap.height);
      c.drawImage(shot, 0, 0);
      snapW = w;
      snapH = h;
      capX = sx;
      capY = sy;
      hasSnap = true;
      lastDrawnX = -9999;
      if (tag) tag.textContent = '×' + ZOOM.toFixed(1) + ' LIVE';
    }).catch(function () {
      hasSnap = false;
    }).finally(function () {
      if (lens) lens.style.visibility = '';
      capturing = false;
    });
  }

  function scheduleCapture(delay) {
    if (!alive) return;
    clearTimeout(captureTimer);
    captureTimer = setTimeout(capture, delay == null ? 420 : delay);
  }

  function drawPlaceholder() {
    ctx.save();
    ctx.clearRect(0, 0, SIZE, SIZE);
    var g = ctx.createRadialGradient(R * 0.7, R * 0.6, 4, R, R, R);
    g.addColorStop(0, 'rgba(155,231,255,.16)');
    g.addColorStop(1, 'rgba(4,10,18,.92)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(R, R, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,240,255,.20)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(R, R, (R * i) / 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, R); ctx.lineTo(SIZE, R);
    ctx.moveTo(R, 0); ctx.lineTo(R, SIZE);
    ctx.stroke();

    ctx.fillStyle = 'rgba(155,231,255,.55)';
    ctx.font = '600 9px ui-monospace,monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SIGNAL ...', R, R + 30);
    ctx.restore();
  }

  var lastFrameAt = 0;
  var lastDrawnX = -9999;
  var lastDrawnY = -9999;
  var vigGrad = null;
  var phDrawn = false;

  function frame(now) {
    raf = 0;
    if (!alive || document.hidden) return;
    now = typeof now === 'number' ? now : performance.now();
    if (lastFrameAt && now - lastFrameAt < 15.2) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastFrameAt = now;

    var dxMove = tx - x;
    var dyMove = ty - y;
    var moving = Math.abs(dxMove) > 0.25 || Math.abs(dyMove) > 0.25;
    if (moving) {
      x += dxMove * 0.36;
      y += dyMove * 0.36;
      if (lens) lens.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }

    if (hasSnap && snap) {
      if (Math.abs(x - lastDrawnX) > 0.25 || Math.abs(y - lastDrawnY) > 0.25) {
        lastDrawnX = x;
        lastDrawnY = y;
        var docX = x + window.scrollX - capX;
        var docY = y + window.scrollY - capY;
        var sw = SIZE / ZOOM;
        var sh = SIZE / ZOOM;
        var sx0 = docX - sw / 2;
        var sy0 = docY - sh / 2;
        var scaleX = snap.width / Math.max(1, snapW);
        var scaleY = snap.height / Math.max(1, snapH);

        ctx.clearRect(0, 0, SIZE, SIZE);
        ctx.fillStyle = '#050a12';
        ctx.fillRect(0, 0, SIZE, SIZE);

        var dx = 0, dy = 0, dw = SIZE, dh = SIZE;
        var ux = sx0, uy = sy0, uw = sw, uh = sh;
        if (ux < 0) { dx = -ux * ZOOM; dw += ux * ZOOM; uw += ux; ux = 0; }
        if (uy < 0) { dy = -uy * ZOOM; dh += uy * ZOOM; uh += uy; uy = 0; }
        if (ux + uw > snapW) { uw = snapW - ux; dw = uw * ZOOM; }
        if (uy + uh > snapH) { uh = snapH - uy; dh = uh * ZOOM; }

        if (uw > 0 && uh > 0) {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(snap, ux * scaleX, uy * scaleY, uw * scaleX, uh * scaleY, dx, dy, dw, dh);
        }
        if (!vigGrad) {
          vigGrad = ctx.createRadialGradient(R, R, R * 0.66, R, R, R);
          vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
          vigGrad.addColorStop(1, 'rgba(2,6,12,.55)');
        }
        ctx.fillStyle = vigGrad;
        ctx.beginPath();
        ctx.arc(R, R, R, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (!phDrawn) {
      phDrawn = true;
      drawPlaceholder();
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

  function onScroll() {
    scheduleCapture(1400);
  }

  function onResize() {
    scheduleCapture(1400);
  }

  function onDown() {
    /* 点击时镜片闪一下，只是提示"这层是玻璃"，不拦默认行为 */
    if (lens) lens.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }],
      { duration: 260 });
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

    alive = true;
    phDrawn = false;
    vigGrad = null;
    lastDrawnX = -9999;
    lastDrawnY = -9999;
    x = tx = window.innerWidth / 2;
    y = ty = window.innerHeight / 2;
    if (lens) lens.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, true);
    drawPlaceholder();
    phDrawn = true;
    // 空闲时仅拍一次视口快照（杜绝每 2.4 秒 html2canvas 全页冻结 700ms 与节点泄漏）
    scheduleCapture(650);
  }

  function unmount() {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(captureTimer);
    clearInterval(refreshTimer);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown, true);
    U.showCursor();
    snap = null;
    hasSnap = false;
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
