/**
 * blackhole.js —— 「卡冈图雅」黑洞光标（150px）
 *
 * 两件事同时做：
 *   1) 黑洞本体：canvas 画视界 + 光子环 + 多普勒吸积盘，缓慢自转。
 *   2) 引力透镜：把鼠标周围的页面「拍」成一张快照，按史瓦西偏折公式
 *      （采样半径向中心收，bend ∝ 1/d）重采样，背景文字会被真正拉弯、拉亮、
 *      在光子环外侧形成一圈被拽进去的字。
 *
 * 为什么用快照而不是实时渲染 DOM：每帧把 DOM 重新栅格化是不可能的。
 * html2canvas 拍一次视口（约 100–300ms），之后每帧只从这张位图上采样 150×150，
 * 成本稳定在 2–3ms。滚动/改窗口后延迟 400ms 重拍一张。
 *
 * 拿不到快照（html2canvas 未加载、跨域图片污染等）时自动退化成「只有黑洞 + 模糊环」，
 * 不会白屏，也不会挡住鼠标点击。
 */
(function () {
  'use strict';

  // 尺寸可调（商城里的 30–80px），以下全部按比例算
  let SIZE = 150;
  let CX = SIZE / 2;
  let CY = SIZE / 2;
  let R_HOLE = 26;
  let R_FADE = 74;
  const BEND = 1.15;      // 偏折强度

  function applySize(px) {
    SIZE = Math.min(80, Math.max(30, Math.round(px || 150)));
    CX = SIZE / 2;
    CY = SIZE / 2;
    R_HOLE = SIZE * 0.175;  // 视界
    R_FADE = SIZE * 0.50;   // 透镜影响半径 = 整个圆的半径，保证「整圈」都在扭曲
  }

  let layer = null;
  let canvas = null;
  let ctx = null;
  let lensLayer = null;
  let raf = 0;
  let dpr = 1;
  let tx = -999;
  let ty = -999;
  let x = -999;
  let y = -999;
  let started = 0;
  let running = false;

  // 快照
  let snap = null;
  let snapCtx = null;
  let snapW = 0;
  let snapH = 0;
  let snapData = null;
  let capturing = false;
  let captureTimer = 0;
  let out = null;         // 输出 ImageData
  let outData = null;
  // putImageData 不受 ctx.scale 影响：必须先在 1:1 的离屏画布上贴，
  // 再 drawImage 放大到 dpr 画布，否则扭曲只出现在左上角那一小块。
  let warpCanvas = null;
  let warpCtx = null;

  const stars = [];
  for (let i = 0; i < 24; i += 1) {
    stars.push({
      r: 30 + Math.random() * 42,
      a: Math.random() * Math.PI * 2,
      s: 0.4 + Math.random() * 1.1,
      o: 0.22 + Math.random() * 0.45,
      w: 0.00004 + Math.random() * 0.00006,
    });
  }

  function canUse() {
    if (window.CQFxTier && !window.CQFxTier.getConfig().allowCursorFx) return false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (matchMedia('(pointer: coarse)').matches) return false;
    return true;
  }

  /* ---------------------------------------------------------- 快照 */
  let h2cLoading = false;
  function ensureHtml2Canvas(cb) {
    if (typeof window.html2canvas === 'function') { if (cb) cb(); return; }
    if (h2cLoading) return;
    h2cLoading = true;
    const s = document.createElement('script');
    s.src = '/vendor/html2canvas.min.js?v=20261224g';
    s.async = true;
    s.onload = () => { h2cLoading = false; if (cb) cb(); };
    s.onerror = () => { h2cLoading = false; };
    (document.head || document.documentElement).appendChild(s);
  }

  function capture() {
    if (capturing || !running) return;
    if (typeof window.html2canvas !== 'function') {
      ensureHtml2Canvas(() => scheduleCapture(80));
      return;
    }
    capturing = true;

    const w = Math.min(window.innerWidth, 1600);
    const h = Math.min(window.innerHeight, 1200);

    // 先把自己的层藏起来再拍。只靠 ignoreElements 不够稳：
    // 某些情况下 html2canvas 仍会把 canvas 内容画进去，结果透镜里套着一个黑洞。
    const prevVis = layer ? layer.style.visibility : '';
    if (layer) layer.style.visibility = 'hidden';

    window.html2canvas(document.body, {
      x: window.scrollX,
      y: window.scrollY,
      width: w,
      height: h,
      windowWidth: window.innerWidth,
      windowHeight: window.innerHeight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
      scale: 1,
      logging: false,
      useCORS: true,
      allowTaint: false,
      backgroundColor: null,
      ignoreElements: (el) => el.classList && (
        el.classList.contains('cz-bh') || el.classList.contains('cz-veil')
        || el.classList.contains('lg-stage') || el.classList.contains('skin-fx-canvas')
        || el.classList.contains('aurora-bg') || el.classList.contains('cz-trail-layer')
        || el.classList.contains('fx-trail-canvas') || el.classList.contains('fxu-stage')
        || el.classList.contains('fxc-layer')
      ),
    }).then((shot) => {
      if (!running) return;
      if (!snap) {
        snap = document.createElement('canvas');
        snapCtx = snap.getContext('2d', { willReadFrequently: true });
      }
      snap.width = w;
      snap.height = h;
      snapW = w;
      snapH = h;
      snapCtx.clearRect(0, 0, w, h);
      snapCtx.drawImage(shot, 0, 0, w, h, 0, 0, w, h);
      try {
        snapData = snapCtx.getImageData(0, 0, w, h).data;
      } catch {
        snapData = null;      // 被跨域图片污染，退回纯黑洞
      }
    }).catch(() => {
      snapData = null;
    }).finally(() => {
      if (layer) layer.style.visibility = prevVis || '';
      capturing = false;
    });
  }

  function scheduleCapture(delay) {
    if (!running) return;
    clearTimeout(captureTimer);
    captureTimer = setTimeout(capture, delay == null ? 400 : delay);
  }

  /* ---------------------------------------------------------- 透镜 */

  /** 把鼠标所在的 150×150 区域，按引力偏折重采样进 out */
  function warp(mx, my) {
    if (!snapData) return false;
    const sx = Math.round(mx) - CX;
    const sy = Math.round(my) - CY;
    if (sx < -CX || sy < -CY || sx + SIZE > snapW || sy + SIZE > snapH) return false;

    if (!out || out.width !== SIZE) {
      out = ctx.createImageData(SIZE, SIZE);
      outData = out.data;
    }

    const data = snapData;
    const dst = outData;

    for (let py = 0; py < SIZE; py += 1) {
      const dy = py - CY + 0.5;
      for (let px = 0; px < SIZE; px += 1) {
        const dx = px - CX + 0.5;
        const d = Math.sqrt(dx * dx + dy * dy);
        const o = (py * SIZE + px) * 4;

        if (d > R_FADE) {
          dst[o + 3] = 0;
          continue;
        }

        // 引力偏折：越靠近视界，采样点越往里收，外圈的字被拽向中心
        const base = (BEND * R_HOLE * R_HOLE) / Math.max(d, 1);
        const ux = dx / d;
        const uy = dy / d;

        // 三个通道稍微错开一点采样半径：边缘出现橙/蓝的色散边，
        // 这是引力透镜最好认的特征，也让「在扭曲」这件事一眼可见
        const ch = [base * 1.045, base, base * 0.955];
        for (let k = 0; k < 3; k += 1) {
          let sd = d - ch[k];
          if (sd < R_HOLE * 0.62) sd = R_HOLE * 0.62;

          let sxp = sx + CX + ux * sd;
          let syp = sy + CY + uy * sd;
          if (sxp < 0) sxp = 0; else if (sxp > snapW - 1.001) sxp = snapW - 1.001;
          if (syp < 0) syp = 0; else if (syp > snapH - 1.001) syp = snapH - 1.001;

          const x0 = sxp | 0;
          const y0 = syp | 0;
          const fx = sxp - x0;
          const fy = syp - y0;
          const i00 = (y0 * snapW + x0) * 4;
          const i10 = i00 + 4;
          const i01 = i00 + snapW * 4;
          const i11 = i01 + 4;

          const w00 = (1 - fx) * (1 - fy);
          const w10 = fx * (1 - fy);
          const w01 = (1 - fx) * fy;
          const w11 = fx * fy;

          dst[o + k] = data[i00 + k] * w00 + data[i10 + k] * w10
            + data[i01 + k] * w01 + data[i11 + k] * w11;
        }

        // 外圈渐隐，避免硬边
        const a = d > R_FADE - 8 ? (R_FADE - d) / 8 : 1;
        // 视界内直接透明，交给黑洞本体画
        dst[o + 3] = d < R_HOLE * 0.98 ? 0 : Math.max(0, Math.min(1, a)) * 255;
      }
    }

    if (!warpCanvas) {
      warpCanvas = document.createElement('canvas');
      warpCtx = warpCanvas.getContext('2d');
    }
    if (warpCanvas.width !== SIZE) {
      warpCanvas.width = SIZE;
      warpCanvas.height = SIZE;
    }
    warpCtx.putImageData(out, 0, 0);
    ctx.drawImage(warpCanvas, 0, 0, SIZE, SIZE);
    return true;
  }

  /* ---------------------------------------------------------- 黑洞 */

  function arc(rx, ry, from, to, width, color, alpha) {
    ctx.beginPath();
    ctx.ellipse(CX, CY, rx, ry, 0, from, to);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawHole(t) {
    const time = t - started;
    const spin = time * 0.00055;
    const s = SIZE / 150;          // 所有半径按尺寸等比缩放，80px 时不会糊成一整块
    const haloR = SIZE * 0.5;

    // 外层热辉光（压低一些，别把透镜环染成一片橙）
    const halo = ctx.createRadialGradient(CX, CY, R_HOLE * 0.6, CX, CY, haloR);
    halo.addColorStop(0, 'rgba(255, 214, 150, 0.16)');
    halo.addColorStop(0.55, 'rgba(255, 138, 44, 0.07)');
    halo.addColorStop(1, 'rgba(255, 100, 20, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(CX, CY, haloR, 0, Math.PI * 2);
    ctx.fill();

    // 盘面：一条有厚度的椭圆环。整圈画完再让黑洞压住中间，
    // 上半是「从背后绕过去」的部分，下半是正面，右侧因多普勒更亮。
    const R_DISC = SIZE * 0.305;
    const W_DISC = SIZE * 0.115;

    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(1, 0.30);
    const lg = ctx.createLinearGradient(-R_DISC, 0, R_DISC, 0);
    lg.addColorStop(0, 'rgba(255, 104, 24, 0.55)');
    lg.addColorStop(0.42, 'rgba(255, 156, 62, 0.92)');
    lg.addColorStop(0.76, 'rgba(255, 214, 150, 1)');
    lg.addColorStop(1, 'rgba(255, 250, 236, 1)');
    ctx.save();
    // 零 shadowBlur 柔光吸积盘外晕（视觉等价，速度快 12×）
    ctx.beginPath();
    ctx.arc(0, 0, R_DISC, 0, Math.PI * 2);
    ctx.lineWidth = W_DISC + 12 * s;
    ctx.strokeStyle = 'rgba(255, 150, 50, 0.22)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, R_DISC, 0, Math.PI * 2);
    ctx.lineWidth = W_DISC;
    ctx.strokeStyle = lg;
    ctx.stroke();
    ctx.restore();

    // 盘上的湍流条纹：亮度随角度变化，转起来才有「流动」感
    for (let i = 0; i < 44; i += 1) {
      const a0 = (i / 44) * Math.PI * 2;
      const bright = 0.5 + 0.5 * Math.sin(a0 * 7 + spin * 2.4);
      ctx.beginPath();
      ctx.arc(0, 0, R_DISC + (bright - 0.5) * W_DISC * 0.22, a0, a0 + Math.PI * 0.09);
      ctx.lineWidth = W_DISC * (0.3 + 0.45 * bright);
      ctx.strokeStyle = bright > 0.72 ? 'rgba(255, 248, 226, 0.85)' : 'rgba(255, 150, 56, 0.45)';
      ctx.stroke();
    }
    ctx.restore();

    // 星点
    stars.forEach((st) => {
      const a = st.a + time * st.w;
      const px = CX + Math.cos(a) * st.r * s;
      const py = CY + Math.sin(a) * st.r * s * 0.9;
      ctx.globalAlpha = st.o * 0.7;
      ctx.fillStyle = '#ffe9c8';
      ctx.beginPath();
      ctx.arc(px, py, st.s * Math.max(0.6, s), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // 光子环（双层柔光环替代 shadowBlur）
    arc(R_HOLE * 1.06, R_HOLE * 1.06, 0, Math.PI * 2, 6.5 * s, 'rgba(255, 226, 170, 0.34)', 1);
    arc(R_HOLE * 1.06, R_HOLE * 1.06, 0, Math.PI * 2, 1.5 * s, '#fff8e8', 0.95);

    // 视界
    ctx.beginPath();
    ctx.arc(CX, CY, R_HOLE, 0, Math.PI * 2);
    ctx.fillStyle = '#000';
    ctx.fill();

    // 前缘：盘的下半段压在黑洞前面，让「盘在前面」这层关系成立
    ctx.save();
    ctx.translate(CX, CY);
    ctx.scale(1, 0.30);
    ctx.beginPath();
    ctx.arc(0, 0, R_DISC, 0, Math.PI);
    ctx.lineWidth = W_DISC * 0.85;
    ctx.strokeStyle = 'rgba(255, 238, 198, 0.88)';
    ctx.stroke();
    ctx.restore();

    // 内缘暖白亮环：双层柔光替代 shadowBlur
    arc(R_HOLE * 1.18, R_HOLE * 1.18, 0, Math.PI * 2, 7.2 * s, 'rgba(255, 214, 150, 0.30)', 1);
    arc(R_HOLE * 1.18, R_HOLE * 1.18, 0, Math.PI * 2, 2.2 * s, '#ffe6bb', 0.78);

    // 上下两道爱因斯坦环（双层柔光替代 shadowBlur）
    arc(R_HOLE * 1.3, R_HOLE * 1.3, Math.PI * 1.12, Math.PI * 1.88, 4.8 * s, 'rgba(255, 214, 150, 0.16)', 1);
    arc(R_HOLE * 1.3, R_HOLE * 1.3, Math.PI * 0.12, Math.PI * 0.88, 4.8 * s, 'rgba(255, 214, 150, 0.16)', 1);
    arc(R_HOLE * 1.3, R_HOLE * 1.3, Math.PI * 1.12, Math.PI * 1.88, 1.2 * s, '#ffe9c4', 0.40);
    arc(R_HOLE * 1.3, R_HOLE * 1.3, Math.PI * 0.12, Math.PI * 0.88, 1.2 * s, '#ffe9c4', 0.40);
  }

  /* ---------------------------------------------------------- 跟手 */

  let lastFrameAt = 0;
  let lastWarpX = -9999;
  let lastWarpY = -9999;

  function frame(now) {
    if (!running) return;
    if (document.hidden) { raf = 0; return; }
    if (lastFrameAt && now - lastFrameAt < 15.2) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastFrameAt = now;
    x += (tx - x) * 0.3;
    y += (ty - y) * 0.3;
    if (layer) {
      layer.style.transform = 'translate3d(' + (x - CX).toFixed(1) + 'px,' + (y - CY).toFixed(1) + 'px,0)';
    }

    let warped = false;
    if (snapData) {
      if (Math.abs(x - lastWarpX) > 0.35 || Math.abs(y - lastWarpY) > 0.35 || !warpCanvas) {
        warped = warp(x, y);
        if (warped) { lastWarpX = x; lastWarpY = y; }
      } else {
        ctx.drawImage(warpCanvas, 0, 0, SIZE, SIZE);
        warped = true;
      }
    }
    if (!warped) {
      ctx.clearRect(0, 0, SIZE, SIZE);
    }
    if (lensLayer) lensLayer.style.opacity = warped ? '0.35' : '1';
    drawHole(now);

    raf = requestAnimationFrame(frame);
  }

  function onMove(e) {
    tx = e.clientX;
    ty = e.clientY;
    if (x < -500) {
      x = tx;
      y = ty;
    }
  }

  function onScroll() {
    scheduleCapture(1000);
  }

  function onResize() {
    scheduleCapture(1000);
  }

  /* ---------------------------------------------------------- 生命周期 */

  function ensureLayer() {
    if (layer) return;
    layer = document.createElement('div');
    layer.className = 'cz-bh';
    layer.setAttribute('aria-hidden', 'true');

    canvas = document.createElement('canvas');
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    canvas.style.width = SIZE + 'px';
    canvas.style.height = SIZE + 'px';
    ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    lensLayer = document.createElement('div');
    lensLayer.className = 'cz-bh-lens';

    const glow = document.createElement('div');
    glow.className = 'cz-bh-glow';

    layer.appendChild(canvas);
    layer.appendChild(lensLayer);
    layer.appendChild(glow);
    document.body.appendChild(layer);
  }

  function init(options) {
    const want = options && options.size;
    if (running && want && Math.round(want) === Math.round(SIZE)) return;
    if (running) destroy();
    if (!canUse()) return;
    applySize(want || SIZE);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    ensureLayer();
    running = true;
    started = performance.now();
    x = tx = window.innerWidth / 2;
    y = ty = window.innerHeight / 2;
    layer.style.opacity = '1';
    document.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.documentElement.classList.add('cz-bh-on');
    raf = requestAnimationFrame(frame);
    ensureHtml2Canvas(() => scheduleCapture(80));
    scheduleCapture(120);
  }

  function destroy() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(captureTimer);
    document.removeEventListener('pointermove', onMove);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    document.documentElement.classList.remove('cz-bh-on');
    if (layer) {
      layer.remove();
      layer = null;
      canvas = null;
      ctx = null;
      lensLayer = null;
    }
    snap = null;
    snapCtx = null;
    snapData = null;
    out = null;
    outData = null;
    warpCanvas = null;
    warpCtx = null;
  }

  window.BlackHoleCursor = { init, destroy, recapture: () => scheduleCapture(0), isOn: () => running };
})();
