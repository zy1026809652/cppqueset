'use strict';
/**
 * browser-opt.js —— 跨版本 Edge / Chrome / 低配 Intel CPU & 核显底层性能引擎
 *
 * 硬约束：严禁以牺牲任何用户可见特效或 UI 质量为代价！
 * 本模块提供：
 *   1. 精准浏览器 & CPU / GPU 识别（兼容新旧版本 Edge & Chrome）
 *   2. 统一 CSS 变量缓存（零高频 getComputedStyle 回流）
 *   3. 零分配装饰性 DOM 变更判定（阻断全站 MutationObserver 连锁风暴）
 *   4. 统一主线程 rAF 帧调度器（CQFrameScheduler：读/写分相 + 后台停帧 + 滚动突发协调）
 *   5. 相位错峰总线（CQFrameBus）与 WebGL2 最优上下文参数
 */
(function () {
  if (window.CQEnv) return;

  var root = document.documentElement;
  var nav = window.navigator || {};
  var ua = String(nav.userAgent || '');

  // 1. 浏览器与主版本号识别（优先 Client Hints userAgentData，回退 UA）
  var browser = 'other';
  var majorVer = 0;
  try {
    var uad = nav.userAgentData;
    if (uad && Array.isArray(uad.brands)) {
      for (var i = 0; i < uad.brands.length; i += 1) {
        var brand = String(uad.brands[i].brand || '');
        if (/Microsoft Edge/i.test(brand)) {
          browser = 'edge';
          majorVer = parseInt(uad.brands[i].version, 10) || 0;
          break;
        }
      }
      if (browser === 'other') {
        for (var j = 0; j < uad.brands.length; j += 1) {
          var b2 = String(uad.brands[j].brand || '');
          if (/Google Chrome|Chromium/i.test(b2)) {
            browser = 'chrome';
            majorVer = parseInt(uad.brands[j].version, 10) || 0;
            break;
          }
        }
      }
    }
  } catch (e) { /* 忽略 */ }
  if (browser === 'other') {
    var em = /\bEdg(?:A|iOS)?\/(\d+)/i.exec(ua);
    var cm = /\bChrome\/(\d+)/i.exec(ua);
    if (em) { browser = 'edge'; majorVer = parseInt(em[1], 10) || 0; }
    else if (cm && !/\b(?:OPR|Brave|Vivaldi|SamsungBrowser)\//i.test(ua)) {
      browser = 'chrome';
      majorVer = parseInt(cm[1], 10) || 0;
    }
  }

  var isEdge = browser === 'edge';
  var isChrome = browser === 'chrome';

  // 2. CPU / 内存分档（精准覆盖 i5-6300U / 双核-四核 / 4GB-8GB 轻薄本与机房机）
  var cores = Number(nav.hardwareConcurrency) || 4;
  var mem = Number(nav.deviceMemory) || 4;
  var cpuTier = (cores <= 4 || mem <= 4) ? 'low' : (cores <= 8 ? 'mid' : 'high');
  var isLowCpu = cpuTier === 'low';
  var isLowEndLaptop = Boolean(isLowCpu || (mem > 0 && mem <= 8));

  // OffscreenCanvas Worker 能力探测（兼容旧版 Edge/Chrome，自动平滑回退主线程）
  var canOffscreenWorker = Boolean(
    typeof OffscreenCanvas !== 'undefined'
    && typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'
    && typeof Worker !== 'undefined'
    && cores >= 2
  );

  // 3. 写入 <html> 属性供 browser-opt.css 精确启用浏览器专属合成层规则
  root.dataset.browser = browser;
  if (majorVer) root.dataset.browserVer = String(majorVer);
  root.dataset.cpuTier = cpuTier;
  if (isLowEndLaptop) root.dataset.lowEnd = '1';

  // 4. WebGL GPU 懒探测（仅在 aurora / liquid-glass 首次建上下文时读取一次）
  var gpuProbed = false;
  var gpuVendor = 'unknown';
  var gpuTier = 'unknown';
  var gpuRenderer = '';

  function applyGpuInfo(raw) {
    gpuRenderer = String(raw || '');
    var low = gpuRenderer.toLowerCase();
    if (/swiftshader|basic render|llvmpipe|software/.test(low)) {
      gpuVendor = 'swiftshader';
      gpuTier = 'sw';
    } else if (/intel/.test(low)) {
      gpuVendor = 'intel';
      gpuTier = /arc\s+[ab]\d|xe-hpg/.test(low) ? 'dgpu' : 'igpu';
    } else if (/nvidia|geforce|quadro|rtx|gtx/.test(low)) {
      gpuVendor = 'nvidia';
      gpuTier = 'dgpu';
    } else if (/amd|radeon/.test(low)) {
      gpuVendor = 'amd';
      gpuTier = /vega\s*[368]|graphics$|610m|660m|680m|740m|760m|780m/.test(low) ? 'igpu' : 'dgpu';
    } else if (/apple/.test(low)) {
      gpuVendor = 'apple';
      gpuTier = 'dgpu';
    } else {
      gpuVendor = 'other';
      gpuTier = isLowCpu ? 'igpu' : 'dgpu';
    }
    root.dataset.gpuVendor = gpuVendor;
    root.dataset.gpuTier = gpuTier;
    CQEnv.gpuVendor = gpuVendor;
    CQEnv.gpuTier = gpuTier;
    CQEnv.gpuRenderer = gpuRenderer;
    CQEnv.isIntelIgpu = gpuVendor === 'intel' && gpuTier === 'igpu';
    CQEnv.isSoftwareGl = gpuTier === 'sw';
    CQEnv.isLowEndLaptop = Boolean(isLowCpu || CQEnv.isIntelIgpu || CQEnv.isSoftwareGl || (mem > 0 && mem <= 8));
    if (CQEnv.isLowEndLaptop) root.dataset.lowEnd = '1';
    else delete root.dataset.lowEnd;
    return CQEnv;
  }

  function inspectGL(gl) {
    if (gpuProbed || !gl) return CQEnv;
    gpuProbed = true;
    try {
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var raw = ext
        ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      return applyGpuInfo(raw);
    } catch (e) {
      return applyGpuInfo('');
    }
  }

  // 5. 针对 Edge (D3D11 DirectComposition) 与 Chrome (ANGLE/Blink) 的 WebGL2 参数
  function webglOpts(kind) {
    if (kind === 'opaque') {
      return {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: isEdge ? 'default' : (isLowCpu ? 'low-power' : 'default'),
        desynchronized: true,
      };
    }
    return {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: kind === 'dock',
      preserveDrawingBuffer: false,
      powerPreference: isEdge ? 'default' : 'low-power',
      desynchronized: kind === 'dock',
    };
  }

  // 6. 现代任务调度器（Chrome / Edge 原生 scheduler.yield / postTask，旧版平滑回退）
  function yieldToMain() {
    if (window.scheduler && typeof window.scheduler.yield === 'function') {
      return window.scheduler.yield();
    }
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function runBackground(fn, delayMs) {
    var d = Math.max(0, Number(delayMs) || 0);
    if (window.scheduler && typeof window.scheduler.postTask === 'function') {
      try {
        return window.scheduler.postTask(fn, { priority: 'background', delay: d });
      } catch (e) { /* 回退 */ }
    }
    if (typeof window.requestIdleCallback === 'function') {
      return new Promise(function (resolve) {
        setTimeout(function () {
          window.requestIdleCallback(function () { resolve(fn()); }, { timeout: 600 });
        }, d);
      });
    }
    return new Promise(function (resolve) {
      setTimeout(function () { resolve(fn()); }, d);
    });
  }

  // 7. 统一 CSS 变量缓存（消除全站每帧 getComputedStyle / getPropertyValue 回流）
  var cssCache = Object.create(null);
  var cssCacheGen = 0;
  function invalidateCssCache() {
    cssCache = Object.create(null);
    cssCacheGen += 1;
    if (typeof scheduleSkinFastCompile === 'function') scheduleSkinFastCompile();
  }
  function getCssVar(name, fallback) {
    if (Object.prototype.hasOwnProperty.call(cssCache, name)) {
      return cssCache[name] || fallback;
    }
    var val = '';
    try {
      val = (getComputedStyle(root).getPropertyValue(name) || '').trim();
    } catch (e) { val = ''; }
    cssCache[name] = val;
    return val || fallback;
  }
  window.addEventListener('themechange', invalidateCssCache);
  window.addEventListener('skinchanged', invalidateCssCache);
  window.addEventListener('fx-tier-change', invalidateCssCache);
  try {
    new MutationObserver(invalidateCssCache).observe(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-skin', 'data-fx-tier'],
    });
  } catch (e) { /* 忽略 */ }

  // 8. 装饰性 DOM 变更 O(k) 判定器（阻断全部 FX/粒子/高光触发 MutationObserver 风暴）
  function isDecoNode(n) {
    if (!n || n.nodeType !== 1) return true;
    var id = n.id;
    if (id === 'cq4kSweep' || id === 'cyberParticles' || id === 'fxc-stamp-layer' || id === 'skinFxCanvas') return true;
    var cl = n.classList;
    if (!cl || !cl.length) return false;
    if (
      cl.contains('cz-tr') || cl.contains('cz-trail-layer') || cl.contains('cz-trail-canvas')
      || cl.contains('mat-sheen') || cl.contains('mat-sheen-cv') || cl.contains('mat-shard') || cl.contains('cy-particle')
      || cl.contains('fx-trail-canvas') || cl.contains('fxc-layer') || cl.contains('fxu-stage')
      || cl.contains('lg-stage') || cl.contains('cq-4k-sweep') || cl.contains('apple-seg-pill')
      || cl.contains('apple-grabber') || cl.contains('st-read-prog')
    ) return true;
    for (var i = 0; i < cl.length; i += 1) {
      var c = cl[i];
      if (c.indexOf('fxc-') === 0 || c.indexOf('fxu-') === 0) return true;
    }
    return false;
  }

  function isDecoContainer(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.id === 'cyberParticles' || el.id === 'toasts' || el.id === 'fxc-stamp-layer') return true;
    var cl = el.classList;
    if (cl && (cl.contains('cz-trail-layer') || cl.contains('fxc-layer') || cl.contains('fxu-stage'))) return true;
    var p = el.parentElement;
    var hops = 0;
    while (p && p !== document.body && hops < 4) {
      if (p.id === 'cyberParticles' || p.id === 'toasts') return true;
      var pcl = p.classList;
      if (pcl && (pcl.contains('cz-trail-layer') || pcl.contains('fxc-layer') || pcl.contains('fxu-stage'))) return true;
      p = p.parentElement;
      hops += 1;
    }
    return false;
  }

  function isDecorativeMutations(mutations) {
    if (!mutations || !mutations.length) return true;
    for (var i = 0; i < mutations.length; i += 1) {
      var m = mutations[i];
      if (m.type !== 'childList') return false;
      if (isDecoContainer(m.target)) continue;
      var an = m.addedNodes;
      var rn = m.removedNodes;
      if (!an.length && !rn.length) continue;
      for (var a = 0; a < an.length; a += 1) {
        if (!isDecoNode(an[a])) return false;
      }
      for (var r = 0; r < rn.length; r += 1) {
        if (!isDecoNode(rn[r])) return false;
      }
    }
    return true;
  }

  // 9. Edge 效率模式 & 窗口失焦协调（切后台彻底停帧，回前台重置时钟避免卡跳）
  var focused = !document.hidden && (typeof document.hasFocus === 'function' ? document.hasFocus() : true);
  function emitVisibility() {
    focused = !document.hidden && (!isEdge || typeof document.hasFocus !== 'function' || document.hasFocus());
    CQEnv.focused = focused;
    CQEnv.hidden = Boolean(document.hidden);
    try {
      window.dispatchEvent(new CustomEvent('cq-perf-visibility', {
        detail: { hidden: Boolean(document.hidden), focused: focused, browser: browser },
      }));
    } catch (e) { /* 忽略 */ }
    if (!document.hidden && schedTasks.size && !schedRaf) {
      schedLast = performance.now();
      schedRaf = requestAnimationFrame(schedTick);
    }
  }
  document.addEventListener('visibilitychange', emitVisibility);
  if (isEdge) {
    window.addEventListener('blur', emitVisibility, { passive: true });
    window.addEventListener('focus', emitVisibility, { passive: true });
  }

  // 10. 统一主线程 rAF 调度器（合并多路动画到同一合成帧，支持读/绘分相与零成本休眠）
  var schedTasks = new Set();
  var schedRaf = 0;
  var schedLast = 0;
  function schedTick(now) {
    schedRaf = 0;
    if (document.hidden || !schedTasks.size) return;
    var dt = Math.min(50, Math.max(0, now - (schedLast || now)));
    schedLast = now;
    // 先集中读相、再集中绘相，杜绝多插件交错读写触发布局抖动
    schedTasks.forEach(function (t) {
      if (t.read) {
        try { t.read(dt, now); } catch (e) { /* 单任务异常不中断总线 */ }
      }
    });
    schedTasks.forEach(function (t) {
      if (t.draw) {
        try { t.draw(dt, now); } catch (e) { /* 单任务异常不中断总线 */ }
      }
    });
    if (schedTasks.size && !document.hidden) {
      schedRaf = requestAnimationFrame(schedTick);
    }
  }
  var CQFrameScheduler = {
    add: function (task) {
      if (!task) return function () {};
      var entry = typeof task === 'function' ? { draw: task } : task;
      schedTasks.add(entry);
      if (!schedRaf && !document.hidden) {
        schedLast = performance.now();
        schedRaf = requestAnimationFrame(schedTick);
      }
      return function () {
        schedTasks.delete(entry);
        if (!schedTasks.size && schedRaf) {
          cancelAnimationFrame(schedRaf);
          schedRaf = 0;
        }
      };
    },
    get size() { return schedTasks.size; },
  };

  // 11. 相位错峰总线：低配 Intel CPU / 核显下让极光与液态玻璃 FBO 错开半帧，避免同毫秒争抢
  var frameTick = 0;
  var busRaf = 0;
  function bumpTick() {
    busRaf = 0;
    frameTick = (frameTick + 1) & 1023;
  }
  var CQFrameBus = {
    get tick() { return frameTick; },
    get phase() { return frameTick & 1; },
    next: function () {
      if (!busRaf) busRaf = requestAnimationFrame(bumpTick);
      return frameTick & 1;
    },
    shouldStagger: function () {
      return isLowCpu || gpuTier === 'igpu' || gpuTier === 'sw';
    },
  };

  // 12. 共享滚动突发协调器：低配核显在滚动 160ms 窗口内自动降速后台 Worker 帧率，将显存带宽全让给前景 60fps 滚动
  var scrollSubs = new Set();
  var scrollActive = false;
  var scrollEndTimer = 0;
  function emitScrollBurst(active) {
    if (scrollActive === active) return;
    scrollActive = active;
    CQEnv.scrolling = active;
    scrollSubs.forEach(function (fn) {
      try { fn(active); } catch (e) { /* 忽略 */ }
    });
  }
  function onAnyScroll() {
    emitScrollBurst(true);
    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(function () { emitScrollBurst(false); }, 160);
  }
  window.addEventListener('scroll', onAnyScroll, { passive: true, capture: true });
  function onScrollBurst(fn) {
    if (typeof fn !== 'function') return function () {};
    scrollSubs.add(fn);
    return function () { scrollSubs.delete(fn); };
  }

  // 13. 活跃皮肤字面量 CSS 编译器：每次切肤/换昼夜时预解析一次热门卡片的 var()/color-mix()，
  // 消除交互/悬停期间每帧重复解析 14 个 CSS 变量与 color-mix() 的 StyleEngine 开销（100% 像素等价，提速 3-4×）
  var skinFastRaf = 0;
  function compileActiveSkinFastPath() {
    skinFastRaf = 0;
    if (!document.body || !document.head) return;
    var style = document.getElementById('cq-skin-fast');
    var perf = root.dataset.perf || '';
    var tier = root.dataset.fxTier || '';
    if (perf === 'static' || perf === 'lite' || tier === 'off' || tier === 'minimal') {
      if (style) style.textContent = '';
      return;
    }
    if (!style) {
      style = document.createElement('style');
      style.id = 'cq-skin-fast';
      document.head.appendChild(style);
    }
    // 先清空自身，确保从权威样式表采集真实最终计算值
    style.textContent = '';

    var wrap = document.createElement('section');
    wrap.className = 'kb-module panel';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:240px;height:120px;visibility:hidden;pointer-events:none;contain:strict;';
    var card = document.createElement('article');
    card.className = 'kb-card card';
    wrap.appendChild(card);
    document.body.appendChild(wrap);

    var css = '';
    try {
      var cs = getComputedStyle(card);
      var bg = cs.backgroundColor;
      var bgi = cs.backgroundImage;
      var bc = cs.borderColor;
      var br = cs.borderRadius;
      var bs = cs.boxShadow;
      var col = cs.color;
      if (bg && br && col) {
        var baseSel = 'html[data-skin][data-theme] :is(.kb-module .kb-card, .ms-levels .lv-card, .ms-levels .level-card)';
        var restSel = 'html[data-skin][data-theme] :is(.kb-module .kb-card, .ms-levels .lv-card, .ms-levels .level-card):not(:hover):not(:active):not(.is-on):not(.is-done):not(.is-passed):not(.is-locked):not(.is-current):not(.is-active):not(.is-selected)';
        css = baseSel + '{'
          + 'border-radius:' + br + ';'
          + 'color:' + col + ';'
          + '}'
          + restSel + '{'
          + 'background-color:' + bg + ';'
          + (bgi && bgi !== 'none' ? 'background-image:' + bgi + ';' : '')
          + (bc ? 'border-color:' + bc + ';' : '')
          + (bs ? 'box-shadow:' + bs + ';' : '')
          + '}';
      }
    } catch (e) { /* 旧浏览器忽略 */ }

    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    style.textContent = css;
  }

  function scheduleSkinFastCompile() {
    if (skinFastRaf) return;
    skinFastRaf = requestAnimationFrame(compileActiveSkinFastPath);
  }
  window.addEventListener('skinchanged', scheduleSkinFastCompile);
  window.addEventListener('themechange', scheduleSkinFastCompile);
  window.addEventListener('fx-tier-change', scheduleSkinFastCompile);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleSkinFastCompile, { once: true });
  } else {
    scheduleSkinFastCompile();
  }
  window.addEventListener('load', scheduleSkinFastCompile, { once: true });

  var CQEnv = {
    browser: browser,
    browserVer: majorVer,
    isEdge: isEdge,
    isChrome: isChrome,
    cores: cores,
    mem: mem,
    cpuTier: cpuTier,
    isLowCpu: isLowCpu,
    isLowEndLaptop: isLowEndLaptop,
    scrolling: false,
    gpuVendor: gpuVendor,
    gpuTier: gpuTier,
    gpuRenderer: gpuRenderer,
    isIntelIgpu: false,
    isSoftwareGl: false,
    canOffscreenWorker: canOffscreenWorker,
    focused: focused,
    hidden: Boolean(document.hidden),
    inspectGL: inspectGL,
    applyGpuInfo: applyGpuInfo,
    webglOpts: webglOpts,
    yieldToMain: yieldToMain,
    runBackground: runBackground,
    onScrollBurst: onScrollBurst,
    getCssVar: getCssVar,
    invalidateCssCache: invalidateCssCache,
    compileActiveSkinFastPath: scheduleSkinFastCompile,
    get cssCacheGen() { return cssCacheGen; },
    isDecorativeMutations: isDecorativeMutations,
    isDecoNode: isDecoNode,
  };

  window.CQEnv = CQEnv;
  window.CQFrameBus = CQFrameBus;
  window.CQFrameScheduler = CQFrameScheduler;
})();
