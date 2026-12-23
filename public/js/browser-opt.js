'use strict';
/**
 * browser-opt.js —— 自动识别 Edge / Chrome / 低配 Intel CPU & GPU，提供针对性运行配置
 *
 * 硬约束：严禁以牺牲任何视觉特效为代价！
 * 本模块只优化底层上下文参数、合成层策略、任务调度与相位错峰，不关闭任何特效。
 */
(function () {
  if (window.CQEnv) return;

  var root = document.documentElement;
  var nav = window.navigator || {};
  var ua = String(nav.userAgent || '');

  // 1. 浏览器识别（优先 Client Hints userAgentData，回退 UA）
  var browser = 'other';
  try {
    var uad = nav.userAgentData;
    if (uad && Array.isArray(uad.brands)) {
      for (var i = 0; i < uad.brands.length; i += 1) {
        var brand = String(uad.brands[i].brand || '');
        if (/Microsoft Edge/i.test(brand)) { browser = 'edge'; break; }
      }
      if (browser === 'other') {
        for (var j = 0; j < uad.brands.length; j += 1) {
          var b2 = String(uad.brands[j].brand || '');
          if (/Google Chrome/i.test(b2)) { browser = 'chrome'; break; }
        }
      }
    }
  } catch (e) { /* 忽略 */ }
  if (browser === 'other') {
    if (/\bEdg(?:A|iOS)?\//i.test(ua)) browser = 'edge';
    else if (/\bChrome\//i.test(ua) && !/\b(?:OPR|Brave|Vivaldi|SamsungBrowser)\//i.test(ua)) browser = 'chrome';
  }

  var isEdge = browser === 'edge';
  var isChrome = browser === 'chrome';

  // 2. CPU / 内存分档（精准覆盖 i5-6300U / 双核-四核 / 4GB-8GB 轻薄本与机房机）
  var cores = Number(nav.hardwareConcurrency) || 4;
  var mem = Number(nav.deviceMemory) || 4;
  var cpuTier = (cores <= 4 || mem <= 4) ? 'low' : (cores <= 8 ? 'mid' : 'high');
  var isLowCpu = cpuTier === 'low';
  var isLowEndLaptop = Boolean(isLowCpu || (mem > 0 && mem <= 8));

  var canOffscreenWorker = Boolean(
    typeof OffscreenCanvas !== 'undefined'
    && typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'
    && typeof Worker !== 'undefined'
    && cores >= 2
  );

  // 3. 写入 <html> 属性供 browser-opt.css 精确启用浏览器专属合成层规则
  root.dataset.browser = browser;
  root.dataset.cpuTier = cpuTier;
  if (isLowEndLaptop) root.dataset.lowEnd = '1';

  // 4. WebGL GPU 懒探测（仅在 aurora / liquid-glass 首次建上下文时读取一次）
  var gpuProbed = false;
  var gpuVendor = 'unknown';
  var gpuTier = 'unknown';
  var gpuRenderer = '';

  function inspectGL(gl) {
    if (gpuProbed || !gl) return CQEnv;
    gpuProbed = true;
    try {
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var raw = ext
        ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      gpuRenderer = raw;
      var low = raw.toLowerCase();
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
    } catch (e) {
      gpuVendor = 'unknown';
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
    };
  }

  // 6. 现代任务调度器（Chrome / Edge 原生 scheduler.yield / postTask）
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

  // 7. Edge 效率模式 & 窗口失焦协调（切后台彻底停帧，回前台重置时钟避免卡跳）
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
  }
  document.addEventListener('visibilitychange', emitVisibility);
  if (isEdge) {
    window.addEventListener('blur', emitVisibility, { passive: true });
    window.addEventListener('focus', emitVisibility, { passive: true });
  }

  // 8. 相位错峰总线：低配 Intel CPU / 核显下让极光与液态玻璃 FBO 错开半帧，避免同毫秒争抢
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

  // 9. 共享滚动突发协调器：低配核显在滚动 160ms 窗口内自动降速后台 Worker 帧率，将显存带宽全让给前景 60fps 滚动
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

  var CQEnv = {
    browser: browser,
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
    webglOpts: webglOpts,
    yieldToMain: yieldToMain,
    runBackground: runBackground,
    onScrollBurst: onScrollBurst,
  };

  window.CQEnv = CQEnv;
  window.CQFrameBus = CQFrameBus;
})();
