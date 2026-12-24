/**
 * kite.js —— ux-kite 风筝零号
 *
 * 交互：光标就是它的风筝。零号从右下角牵一条极淡的贝塞尔线到光标，
 * 线随光标速度垂下去；光标停 900ms → 风筝失速，0.35s 落地趴一下，线收回；
 * 再动 → 重新起飞窜高 1.2 倍。线长超 500px 自动收短；速度 >1200px/s 线绷直并发颤。
 * 光标落在编辑器上时改画虚线，不干扰读代码。
 *
 * 挂载：线画在 FXU.stage 的全屏 canvas 上（z-index 44，低于零号 50），
 * 纸鸢是一枚自绘 SVG 贴在 canvas 层。不碰导航、不拦输入。
 */
(function () {
  'use strict';
  var U = window.FXCursorUtil;
  if (!U || !window.FX || !window.FXU) return;

  var STYLE_ID = 'fxc-kite-css';

  var CSS = [
    '.ux-kite-wrap{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:44;}',
    '.ux-kite-cv{position:absolute;left:0;top:0;pointer-events:none;}',
    '.ux-kite-sprite{position:absolute;left:0;top:0;width:34px;height:40px;pointer-events:none;',
    '  transition:opacity .25s;will-change:transform;filter:drop-shadow(0 3px 5px rgba(0,0,0,.3));}',
    '.ux-kite-sprite.is-hidden{opacity:0;}'
  ].join('\n');

  var S = null;
  var cv = null;
  var cvp = null;
  var sprite = null;
  var alive = false;
  var W = 0;
  var H = 0;
  var mx = -999;
  var my = -999;
  var lx = -999;
  var ly = -999;
  var lastMove = 0;
  var lastT = 0;
  var speed = 0;
  var raf = 0;
  var running = false;
  var stalling = false;
  var stallAt = 0;
  var surge = 1;
  var lastDraw = 0;
  var anchorCache = null;
  var anchorAt = 0;
  var edCache = false;
  var edAt = 0;
  var palCache = null;

  function kiteSvg(c) {
    return '<svg viewBox="0 0 34 40" width="34" height="40" aria-hidden="true">' +
      '<path d="M17 2l14 15-14 21L3 17z" fill="' + window.FXU.hexA(c.amber, 0.9) + '" stroke="' + c.ink3 + '" stroke-width="1.2"/>' +
      '<path d="M17 2v36M3 17h28" stroke="' + c.magenta + '" stroke-width="1" opacity=".7"/>' +
      '<path d="M17 38c-3 3 3 5 0 8" stroke="' + c.ink3 + '" stroke-width="1" fill="none"/></svg>';
  }

  function anchor(now) {
    if (anchorCache && now - anchorAt < 600) return anchorCache;
    anchorAt = now;
    var fab = document.querySelector('.tutor .tutor-fab');
    if (fab && fab.isConnected) {
      var r = fab.getBoundingClientRect();
      if (r.width > 2) {
        anchorCache = { x: r.left + r.width / 2, y: r.top + 6 };
        return anchorCache;
      }
    }
    anchorCache = { x: window.innerWidth - 44, y: window.innerHeight - 66 };
    return anchorCache;
  }

  function sizeCanvas() {
    if (!cv) return;
    var dpr = U.dpr ? U.dpr() : Math.min(1.35, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    cvp.setTransform(dpr, 0, 0, dpr, 0, 0);
    anchorAt = 0;
  }

  function ensure() {
    if (S) return;
    U.styleOnce(STYLE_ID, CSS);
    S = window.FXU.stage({ cls: 'ux-kite-stage' });
    palCache = S.palette();
    S.onTheme(function () { if (S) palCache = S.palette(); });
    var c = window.FXU.el('canvas', 'ux-kite-cv');
    S.add(c);
    cv = c;
    cvp = c.getContext('2d');
    sprite = window.FXU.el('div', 'ux-kite-sprite is-hidden');
    sprite.innerHTML = kiteSvg(palCache);
    S.add(sprite);
    sizeCanvas();
    S.on(window, 'resize', sizeCanvas);
  }

  function start() {
    if (running || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (cvp) cvp.clearRect(0, 0, W, H);
    if (sprite) sprite.classList.add('is-hidden');
  }

  function overEditor(now) {
    if (now - edAt < 160) return edCache;
    edAt = now;
    try {
      var list = U.elementsAt ? U.elementsAt(mx, my) : null;
      var el = list && list.length ? list[0] : document.elementFromPoint(mx, my);
      edCache = !!(el && el.closest && el.closest('.cm-editor,.cm-scroller,textarea,input,.CodeMirror'));
    } catch (err) { edCache = false; }
    return edCache;
  }

  function loop(now) {
    raf = 0;
    if (!alive || !running || document.hidden) return;
    var minGap = U.frameIntervalMs ? U.frameIntervalMs(45) : 22;
    if (lastDraw && now - lastDraw < minGap) {
      raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    var idle = now - lastMove;

    if (idle > 900 && !stalling) {
      stalling = true;
      stallAt = now;
    }

    var a = anchor(now);
    var tx = mx;
    var ty = my;

    /* 线长收短：>500px 就只画到 500px 处的点 */
    var dx = tx - a.x;
    var dy = ty - a.y;
    var dist = Math.sqrt(dx * dx + dy * dy) || 1;
    if (dist > 500) {
      tx = a.x + dx / dist * 500;
      ty = a.y + dy / dist * 500;
    }

    var op = 1;
    if (stalling) {
      var k = Math.min(1, (now - stallAt) / 350);
      ty = ty + k * 46 * surge;             // 失速往下掉
      op = 1 - k * 0.9;
      if (k >= 1) {
        stalling = false;
        running = false;
        if (cvp) cvp.clearRect(0, 0, W, H);
        if (sprite) sprite.classList.add('is-hidden');
        return;
      }
    }

    cvp.clearRect(0, 0, W, H);
    if (!stalling && idle > 2400) { running = false; if (sprite) sprite.classList.add('is-hidden'); return; }

    var c = palCache || S.palette();
    var sag = stalling ? 10 : Math.max(6, 66 - Math.min(60, speed / 22));
    var cx = (a.x + tx) / 2;
    var cy = (a.y + ty) / 2 + sag * surge;
    var taut = speed > 1200;
    if (taut) { cx = (a.x + tx) / 2 + (Math.random() - 0.5) * 3; cy = (a.y + ty) / 2 + (Math.random() - 0.5) * 3; }

    cvp.save();
    cvp.globalAlpha = 0.12 * op;
    cvp.strokeStyle = c.dark ? c.cyan : c.ink3;
    cvp.lineWidth = taut ? 1.4 : 1;
    if (overEditor(now)) cvp.setLineDash([4, 5]);
    cvp.beginPath();
    cvp.moveTo(a.x, a.y);
    cvp.quadraticCurveTo(cx, cy, tx, ty);
    cvp.stroke();
    cvp.restore();

    if (sprite) {
      sprite.classList.remove('is-hidden');
      sprite.style.opacity = Math.max(0, op).toFixed(2);
      sprite.style.transform = 'translate3d(' + (tx - 17).toFixed(1) + 'px,' + (ty - 20).toFixed(1) + 'px,0)' +
        ' rotate(' + (Math.sin(now / 260) * 6 + (taut ? (Math.random() - 0.5) * 8 : 0)).toFixed(1) + 'deg)';
    }

    raf = requestAnimationFrame(loop);
  }

  function onMove(e) {
    if (!alive) return;
    ensure();
    var now = performance.now();
    var dt = Math.max(8, now - (lastT || now - 16));
    var ox = lx;
    var oy = ly;
    lx = e.clientX;
    ly = e.clientY;
    lastT = now;
    if (ox > -900) {
      var d = Math.sqrt((lx - ox) * (lx - ox) + (ly - oy) * (ly - oy));
      speed = speed * 0.55 + (d / dt * 1000) * 0.45;
    }
    mx = lx;
    my = ly;
    if (stalling) surge = 1.2; else surge = 1;
    lastMove = now;
    start();
  }

  function onScroll() {
    if (cvp) cvp.clearRect(0, 0, W, H);
  }

  function mount() {
    if (!U.canRun()) return;
    if (!window.FXU) return;
    alive = true;
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function unmount() {
    alive = false;
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', onScroll);
    stop();
    running = false;
    if (S) { S.destroy(); S = null; }
    cv = cvp = sprite = null;
    mx = my = lx = ly = -999;
    speed = 0;
    lastT = 0;
    stalling = false;
    U.dropStyle(STYLE_ID);
  }

  window.FX.register('tutor', 'ux-kite', {
    name: '风筝零号',
    note: '光标是它的风筝，你一停手风筝就失速掉下来',
    icon: '⧉'
  }, { mount: mount, unmount: unmount });
})();
