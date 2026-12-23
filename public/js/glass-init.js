/**
 * glass-init.js —— 用开源库 glasskit-js（MIT）的 WebGL 引擎做「真·液态玻璃」折射
 *
 * 上一版为什么铺白板：auto 模式在 Chromium 里选的是 svg 引擎，依赖
 * backdrop-filter: url(#滤镜)。这个写法在 Edge/Chrome 上语法通过但渲染不出来，
 * 结果整块面板被填成白色。这次改用它的 webgl 引擎：
 *
 *   · 背景由我们自己画（霓虹色斑 + 赛博网格），导出成一张 <img> 铺在页面最底层；
 *   · 库用着色器对这张图做位移采样：边缘一圈是凸透镜（放大 + 色散 + 高光），
 *     这正是 iOS 液态玻璃最认得出的特征；
 *   · 折射层用 mask 裁成「只留边缘一圈」，面板中央仍然走 CSS 的 40px 高斯模糊。
 *     面板后面真有内容滚过时照样被糊开，不会再出现白板。
 *
 * 每个元素一个 WebGL 上下文，所以只给面积最大的几处用；小卡片继续走 CSS 玻璃。
 */
(function () {
  'use strict';

  if (!window.LiquidGlass || typeof window.LiquidGlass.apply !== 'function') return;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  const SCENES = [
    { sel: '.topbar', depth: 16, radius: 0 },
    { sel: '.cz-panel', depth: 26, radius: 0 },
    { sel: '.level-page .pane-problem', depth: 26, radius: 26 },
    { sel: '.level-page .pane-work', depth: 26, radius: 26 },
    { sel: '.auth-card', depth: 26, radius: 28 },
    { sel: '.today-panel', depth: 24, radius: 24 },
  ];
  const MAX = 6;

  const live = new Map();      // el -> { h, scene }
  let bgImg = null;
  let timer = 0;
  let drawing = 0;

  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /** 把 body::before / ::after 那套背景画进离屏画布，再导出成 <img> 交给着色器 */
  function paintBackground() {
    const w = Math.max(320, Math.round(window.innerWidth / 2));
    const h = Math.max(320, Math.round(window.innerHeight / 2));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    const dark = isDark();

    const base = x.createLinearGradient(0, 0, w * .6, h);
    base.addColorStop(0, dark ? '#07080f' : '#eef3fc');
    base.addColorStop(.46, dark ? '#0a0c18' : '#f6f3ff');
    base.addColorStop(1, dark ? '#070910' : '#eff9f6');
    x.fillStyle = base;
    x.fillRect(0, 0, w, h);

    const blobs = [
      [12, 6, 40, '--neon-cyan', '--blob-cyan'],
      [90, 4, 36, '--neon-magenta', '--blob-magenta'],
      [84, 92, 42, '--neon-amber', '--blob-amber'],
      [4, 90, 38, '--neon-violet', '--blob-violet'],
    ];
    blobs.forEach(([px, py, pr, neonVar, alphaVar]) => {
      const cx = w * px / 100;
      const cy = h * py / 100;
      const r = Math.max(w, h) * pr / 100;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r * .68);
      g.addColorStop(0, cssVar(neonVar) || '#00e1f2');
      g.addColorStop(.34, cssVar(alphaVar) || 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });

    const sheen = x.createLinearGradient(0, 0, w * .5, h);
    sheen.addColorStop(0, dark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.30)');
    sheen.addColorStop(.42, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, dark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.16)');
    x.fillStyle = sheen;
    x.fillRect(0, 0, w, h);

    // 48px 赛博网格 + 交点微光（半分辨率下是 24px）
    const cell = 24;
    x.strokeStyle = cssVar('--grid') || (dark ? 'rgba(0,240,255,.06)' : 'rgba(0,90,120,.07)');
    x.lineWidth = 1;
    x.beginPath();
    for (let gx = 0; gx <= w; gx += cell) { x.moveTo(gx + .5, 0); x.lineTo(gx + .5, h); }
    for (let gy = 0; gy <= h; gy += cell) { x.moveTo(0, gy + .5); x.lineTo(w, gy + .5); }
    x.stroke();
    x.fillStyle = dark ? 'rgba(0,240,255,0.18)' : 'rgba(0,225,242,0.16)';
    for (let gx = 0; gx <= w; gx += cell) {
      for (let gy = 0; gy <= h; gy += cell) x.fillRect(gx - .5, gy - .5, 1.6, 1.6);
    }

    if (!bgImg) {
      bgImg = document.createElement('img');
      bgImg.id = 'lgBg';
      bgImg.alt = '';
      bgImg.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bgImg);
    }
    bgImg.src = c.toDataURL('image/jpeg', 0.92);
    document.documentElement.classList.add('lg-on');
  }

  function optionsFor(scene) {
    const dark = isDark();
    return {
      mode: 'webgl',
      background: bgImg,
      frost: 22,
      refraction: 42,
      depth: scene.depth,
      radius: scene.radius,
      dispersion: 0.45,
      lightAngle: -45,
      lightIntensity: dark ? 0.7 : 1,
      curvature: 2.4,
      convexity: 1,
      bevel: 1,
      tint: dark ? '18,22,38' : '255,255,255',
      tintOpacity: dark ? 0.16 : 0.10,
      sheen: 0.22,
      saturate: 1.6,
      brightness: dark ? 1.05 : 1.03,
      shadow: 'none',
    };
  }

  function attach(el, scene) {
    try {
      const prev = live.get(el);
      if (prev) {
        prev.h.update(optionsFor(scene));
        return;
      }
      const h = window.LiquidGlass.apply(el, optionsFor(scene));
      live.set(el, { h, scene });
      el.dataset.lg = '1';
      // 折射层只留边缘一圈：中央继续用 CSS 的 40px 高斯模糊，保证文字可读
      const gl = el.querySelector(':scope > canvas');
      if (gl) {
        gl.classList.add('lg-gl');
        gl.style.padding = (scene.depth + 4) + 'px';
      }
    } catch { /* 单个失败不影响其它 */ }
  }

  function prune() {
    for (const [el] of live) {
      if (!el.isConnected) {
        const h = live.get(el).h;
        try { h.destroy(); } catch { /* ignore */ }
        live.delete(el);
      }
    }
  }

  function applyAll() {
    if (!bgImg || !bgImg.complete || !bgImg.naturalWidth) return;
    if (document.documentElement.dataset.perf === 'lite' || document.documentElement.dataset.perf === 'static') return;
    prune();
    let n = live.size;
    for (const scene of SCENES) {
      for (const el of document.querySelectorAll(scene.sel)) {
        if (n >= MAX) return;
        if (live.has(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 80 || r.height < 28) continue;
        attach(el, scene);
        n += 1;
      }
    }
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(applyAll, delay == null ? 260 : delay);
  }

  /** 主题切换 / 窗口变化：重画背景，并让已有实例换纹理、换着色 */
  function repaint() {
    clearTimeout(drawing);
    drawing = setTimeout(() => {
      paintBackground();
      bgImg.onload = () => {
        for (const [, entry] of live) {
          try {
            entry.h.update(optionsFor(entry.scene));
            entry.h.refresh();
          } catch { /* ignore */ }
        }
        schedule(60);
      };
    }, 120);
  }

  new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('resize', repaint);

  // SPA 路由重绘 → 重新挂
  new MutationObserver(() => schedule()).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => schedule());

  window.__lg = { applyAll, live, get bg() { return bgImg; }, schedule };

  paintBackground();
  bgImg.onload = () => schedule(80);
})();
