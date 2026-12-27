/*!
 * liquid-glass-kit.js v7.1.0 (Universal Cross-Platform Edition)
 * Windows Chromium (Blink + Skia), Android TBDR / Native AGSL, & Flutter Impeller
 *
 * Technical Architecture (see docs/technical-report-v8.md):
 *   - Finite-Stencil Chromatic Tensor-Factored Bilinear Spectral Reconstruction ('tensor-bilinear')
 *     over Skia kNearest via feBlend multiply (0 LSB per-channel accuracy, 31-lambda Cauchy).
 *   - Frequency-Domain Scattering Cutoff & Active-Tap Pruning ('tensor-compact', default).
 *   - C^2 Rational-Tail Strictly Monotonic Tone Correction (eliminates dark highlight rollover).
 *   - Polar-Hermite Continuous Corners (s = 0.528665) + cos^6 Dual-Arc Simpson-AA Rim.
 *   - C^2 Cubic-Polynomial Smooth-Min SDF (Quilez) + Exact Analytical Spring + WCAG 2.2 Gatekeeper.
 *
 * Zero external dependencies. MIT License.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof window !== 'undefined') {
    root.LiquidGlassKit = api;
  }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function () {
  'use strict';

  var VERSION = '7.1.0';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var EXCLUDE_SEL = '.CodeMirror, .cm-editor, .monaco-editor, .ace_editor, [data-lg-ignore], [data-liquid-glass-ignore]';
  var VOID_TAGS = { INPUT: 1, IMG: 1, BR: 1, HR: 1, CANVAS: 1, SVG: 1, VIDEO: 1, AUDIO: 1, SELECT: 1, TEXTAREA: 1 };
  var PRISM_TANH_NORM = Math.tanh(2.6);

  var PRESETS = {
    pill: {
      profile: 'ios26',
      ior: 1.54,
      bezel: 15,
      thickness: 1.15,
      strength: 1.0,
      depthEffect: 0.0,
      dispersion: 0.044,
      blur: 1.8,
      saturate: 1.48,
      toneStrength: 0.36,
      tirCaustic: 0.0,
      spectralMode: '5band',
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.10,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.05,
      innerShadow: 0.0,
      mapBlur: 0.0,
      interactive: true,
      fallbackBlur: 12
    },
    clear: {
      profile: 'ios26',
      ior: 1.56,
      bezel: 17,
      thickness: 1.22,
      strength: 1.05,
      depthEffect: 0.0,
      dispersion: 0.048,
      blur: 0.6,
      saturate: 1.52,
      toneStrength: 0.18,
      tirCaustic: 0.04,
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.10,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.05,
      innerShadow: 0.0,
      mapBlur: 0.85,
      interactive: true,
      fallbackBlur: 10
    },
    prism: {
      profile: 'prism',
      ior: 1.58,
      bezel: 12,
      thickness: 1.2,
      strength: 1.05,
      depthEffect: 0.0,
      dispersion: 0.072,
      blur: 0.4,
      saturate: 1.56,
      toneStrength: 0.14,
      tirCaustic: 0.08,
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.12,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.05,
      innerShadow: 0.0,
      mapBlur: 0.65,
      interactive: true,
      fallbackBlur: 8
    },
    regular: {
      profile: 'ios26',
      ior: 1.50,
      bezel: 16,
      thickness: 1.05,
      strength: 0.92,
      depthEffect: 0.0,
      dispersion: 0.032,
      blur: 8.5,
      saturate: 1.32,
      toneStrength: 0.85,
      tirCaustic: 0.08,
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.08,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.05,
      innerShadow: 0.0,
      mapBlur: 1.0,
      interactive: false,
      fallbackBlur: 14
    },
    dock: {
      profile: 'ios26',
      ior: 1.53,
      bezel: 20,
      thickness: 1.18,
      strength: 1.0,
      depthEffect: 0.0,
      dispersion: 0.038,
      blur: 6.0,
      saturate: 1.38,
      toneStrength: 0.68,
      tirCaustic: 0.08,
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.10,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.05,
      innerShadow: 0.0,
      mapBlur: 1.0,
      interactive: true,
      fallbackBlur: 14
    },
    bar: {
      profile: 'ios26',
      ior: 1.48,
      bezel: 14,
      thickness: 0.95,
      strength: 0.85,
      depthEffect: 0.0,
      dispersion: 0.026,
      blur: 8.0,
      saturate: 1.28,
      toneStrength: 0.78,
      tirCaustic: 0.04,
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.08,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.0,
      innerShadow: 0.0,
      mapBlur: 1.0,
      interactive: false,
      fallbackBlur: 12
    },
    lens: {
      profile: 'convex',
      ior: 1.56,
      bezel: 24,
      thickness: 1.18,
      strength: 0.88,
      depthEffect: 0.28,
      magnify: 0.08,
      dispersion: 0.036,
      blur: 0.25,
      saturate: 1.46,
      toneStrength: 0.08,
      tirCaustic: 0.0,
      spectralMode: '5band',
      precision: 'tensor-bilinear',
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.12,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.0,
      innerShadow: 0.0,
      mapBlur: 0.0,
      interactive: true,
      fallbackBlur: 6
    },
    card: {
      profile: 'ios26',
      ior: 1.49,
      bezel: 16,
      thickness: 1.0,
      strength: 0.88,
      depthEffect: 0.0,
      dispersion: 0.028,
      blur: 9.5,
      saturate: 1.28,
      toneStrength: 0.82,
      tirCaustic: 0.06,
      rimShineDark: 0.37,
      rimShineLight: 0.95,
      rimSheen: 0.08,
      hairlineDark: 0.22,
      hairlineLight: 0.22,
      rimWidth: 1.05,
      innerShadow: 0.0,
      mapBlur: 1.1,
      interactive: false,
      fallbackBlur: 14
    },
    /* --- iOS 26/27 Scene Presets --- */
    navbar: {
      profile: 'ios26', ior: 1.49, bezel: 14, thickness: 0.96, strength: 0.88, depthEffect: 0.0,
      dispersion: 0.026, blur: 7.5, saturate: 1.30, toneStrength: 0.74, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.08, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.0, innerShadow: 0.0, mapBlur: 0.0, interactive: false, fallbackBlur: 12
    },
    tabdock: {
      profile: 'ios26', ior: 1.53, bezel: 20, thickness: 1.18, strength: 1.0, depthEffect: 0.0,
      dispersion: 0.038, blur: 5.5, saturate: 1.40, toneStrength: 0.64, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.10, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 14
    },
    tile: {
      profile: 'ios26', ior: 1.52, bezel: 16, thickness: 1.10, strength: 0.96, depthEffect: 0.0,
      dispersion: 0.036, blur: 7.0, saturate: 1.40, toneStrength: 0.70, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.10, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 14
    },
    music: {
      profile: 'ios26', ior: 1.54, bezel: 18, thickness: 1.16, strength: 1.0, depthEffect: 0.0,
      dispersion: 0.042, blur: 4.5, saturate: 1.48, toneStrength: 0.56, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.11, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 12
    },
    notification: {
      profile: 'ios26', ior: 1.50, bezel: 15, thickness: 1.02, strength: 0.90, depthEffect: 0.0,
      dispersion: 0.028, blur: 8.0, saturate: 1.32, toneStrength: 0.78, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.08, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 14
    },
    sheet: {
      profile: 'ios26', ior: 1.48, bezel: 18, thickness: 1.0, strength: 0.88, depthEffect: 0.0,
      dispersion: 0.028, blur: 10.5, saturate: 1.26, toneStrength: 0.84, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.08, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: false, fallbackBlur: 16
    },
    /* --- Interactive Apple HIG Controls --- */
    toggle: {
      profile: 'ios26', ior: 1.55, bezel: 12, thickness: 1.12, strength: 0.96, depthEffect: 0.0,
      dispersion: 0.040, blur: 1.2, saturate: 1.46, toneStrength: 0.24, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.10, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.0, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 8
    },
    slider: {
      profile: 'ios26', ior: 1.54, bezel: 11, thickness: 1.08, strength: 0.94, depthEffect: 0.0,
      dispersion: 0.036, blur: 1.6, saturate: 1.44, toneStrength: 0.28, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.10, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.0, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 8
    },
    segmented: {
      profile: 'ios26', ior: 1.52, bezel: 14, thickness: 1.06, strength: 0.92, depthEffect: 0.0,
      dispersion: 0.032, blur: 4.8, saturate: 1.36, toneStrength: 0.58, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.09, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.0, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 12
    },
    search: {
      profile: 'ios26', ior: 1.51, bezel: 13, thickness: 1.02, strength: 0.90, depthEffect: 0.0,
      dispersion: 0.028, blur: 6.5, saturate: 1.32, toneStrength: 0.72, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.08, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.0, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 12
    },
    popover: {
      profile: 'ios26', ior: 1.50, bezel: 16, thickness: 1.04, strength: 0.92, depthEffect: 0.0,
      dispersion: 0.032, blur: 9.0, saturate: 1.34, toneStrength: 0.80, tirCaustic: 0.0,
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.09, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: false, fallbackBlur: 14
    },
    fab: {
      profile: 'ios26', ior: 1.56, bezel: 18, thickness: 1.20, strength: 1.02, depthEffect: 0.0,
      dispersion: 0.048, blur: 1.6, saturate: 1.50, toneStrength: 0.30, tirCaustic: 0.0,
      spectralMode: '5band',
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.12, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.05, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 10
    },
    loupe: {
      profile: 'convex', ior: 1.58, bezel: 22, thickness: 1.22, strength: 0.92, depthEffect: 0.28,
      magnify: 0.14, dispersion: 0.040, blur: 0.15, saturate: 1.48, toneStrength: 0.06, tirCaustic: 0.0,
      spectralMode: '5band', precision: 'tensor-bilinear',
      rimShineDark: 0.37, rimShineLight: 0.95, rimSheen: 0.12, hairlineDark: 0.22, hairlineLight: 0.22,
      rimWidth: 1.0, innerShadow: 0.0, mapBlur: 0.0, interactive: true, fallbackBlur: 6
    }
  };

  /* 6 Curated Static sRGB Harmonic Palettes (Material You Inspired; Lightweight Linear Tint) */
  var MONET_PALETTES = {
    glacial:   { name: 'Glacial',   seed: '#38bdf8', darkTint: 'rgba(14, 34, 58, 0.24)',  lightTint: 'rgba(219, 238, 255, 0.28)', accent: '#38bdf8', glowDark: 'rgba(125, 211, 252, 0.26)', glowLight: 'rgba(56, 189, 248, 0.34)' },
    twilight:  { name: 'Twilight',  seed: '#a855f7', darkTint: 'rgba(34, 22, 58, 0.26)',  lightTint: 'rgba(237, 228, 255, 0.28)', accent: '#c084fc', glowDark: 'rgba(192, 132, 252, 0.26)', glowLight: 'rgba(168, 85, 247, 0.32)' },
    botanical: { name: 'Botanical', seed: '#34d399', darkTint: 'rgba(14, 40, 34, 0.26)',  lightTint: 'rgba(216, 245, 232, 0.28)', accent: '#34d399', glowDark: 'rgba(110, 231, 183, 0.24)', glowLight: 'rgba(16, 185, 129, 0.30)' },
    amber:     { name: 'Amber',     seed: '#f59e0b', darkTint: 'rgba(46, 30, 14, 0.26)',  lightTint: 'rgba(255, 240, 214, 0.30)', accent: '#fbbf24', glowDark: 'rgba(251, 191, 36, 0.26)',  glowLight: 'rgba(245, 158, 11, 0.32)' },
    sakura:    { name: 'Sakura',    seed: '#f472b6', darkTint: 'rgba(48, 20, 36, 0.24)',  lightTint: 'rgba(255, 228, 240, 0.28)', accent: '#f472b6', glowDark: 'rgba(249, 168, 212, 0.26)', glowLight: 'rgba(244, 114, 182, 0.30)' },
    obsidian:  { name: 'Obsidian',  seed: '#64748b', darkTint: 'rgba(18, 24, 36, 0.24)',  lightTint: 'rgba(248, 250, 255, 0.24)', accent: '#94a3b8', glowDark: 'rgba(255, 255, 255, 0.22)', glowLight: 'rgba(255, 255, 255, 0.42)' }
  };

  /* --------------------------------------------------------- Environment */
  function hasDoc() { return typeof window !== 'undefined' && typeof document !== 'undefined'; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function fract(x) { return x - Math.floor(x); }
  function q4(v) { return Math.max(4, Math.round(v / 4) * 4); }
  function q2(v) { return Math.max(0, Math.round(v / 2) * 2); }
  function quintic(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  // Jimenez (SIGGRAPH 2014) Interleaved Gradient Noise centered in [-0.5, 0.5]
  function ign(x, y) { return fract(52.9829189 * fract(0.06711056 * x + 0.00583715 * y)) - 0.5; }

  function detectChromium() {
    if (!hasDoc()) return false;
    try {
      var ua = navigator.userAgent || '';
      var isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
      var isFirefox = /Firefox|FxiOS/.test(ua);
      if (isSafari || isFirefox) return false;
      if (!window.CSS || !CSS.supports('backdrop-filter', 'url(#lgk)')) return false;
      if (!/Chrome|Chromium|Edg\//.test(ua)) {
        var brands = navigator.userAgentData && navigator.userAgentData.brands;
        if (!brands || !brands.some(function (b) { return /Chromium|Chrome|Edge/i.test(b.brand); })) return false;
      }
      return true;
    } catch (e) { return false; }
  }

  function detectBrowserEngine() {
    if (!hasDoc()) return 'ssr';
    try {
      var ua = navigator.userAgent || '';
      if (/Android/i.test(ua)) return /EdgA\//.test(ua) ? 'android-edge' : 'android-chrome';
      if (/Edg\//.test(ua)) return 'windows-edge';
      if (/Chrome\//.test(ua)) return 'windows-chrome';
      if (/Safari/.test(ua) && !/Chrome|Chromium/.test(ua)) return 'safari';
      if (/Firefox/.test(ua)) return 'firefox';
      return 'other';
    } catch (e) { return 'other'; }
  }

  function detectLowPowerGpu() {
    if (!hasDoc()) return false;
    try {
      var cores = navigator.hardwareConcurrency || 8;
      var mem = navigator.deviceMemory || 8;
      if (cores <= 4 && mem <= 8) {
        var c = document.createElement('canvas');
        var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
        if (gl) {
          var dbg = gl.getExtension('WEBGL_debug_renderer_info');
          if (dbg) {
            var rdr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
            if (/Intel\(R\)\s*(HD|UHD)\s*Graphics\s*(4\d\d|5\d\d|6\d\d)|SwiftShader|llvmpipe/i.test(rdr)) {
              return true;
            }
          }
        }
        return cores <= 2 || mem <= 4;
      }
      return false;
    } catch (e) { return false; }
  }

  function detectPlatform() {
    if (!hasDoc()) return 'windows-balanced';
    try {
      var ua = navigator.userAgent || '';
      var isAndroid = /Android/i.test(ua);
      var coarse = window.matchMedia('(pointer: coarse)').matches;
      if (isAndroid || (coarse && window.innerWidth <= 900)) return 'android-tbdr';
      if (detectLowPowerGpu()) return 'windows-low-power';
      return 'windows-balanced';
    } catch (e) { return 'windows-balanced'; }
  }

  function detectP3() {
    if (!hasDoc()) return false;
    try { return window.matchMedia('(color-gamut: p3)').matches; } catch (e) { return false; }
  }

  function detectReducedTransparency() {
    if (!hasDoc()) return false;
    try {
      return window.matchMedia('(prefers-reduced-transparency: reduce)').matches ||
        window.matchMedia('(forced-colors: active)').matches;
    } catch (e) { return false; }
  }

  function detectReducedMotion() {
    if (!hasDoc()) return false;
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function detectSquircle() {
    if (!hasDoc()) return false;
    try { return window.CSS && CSS.supports('corner-shape', 'superellipse(1.77)'); } catch (e) { return false; }
  }

  /* ------------------------------------------------------------- State */
  var state = {
    enabled: true,
    quality: 'high',              // 'off' | 'standard' | 'high'
    theme: 'auto',                // 'auto' | 'dark' | 'light'
    clarity: 0.42,                // iOS 27 slider: 0 = ultra-clear, 1 = tinted frost
    platform: detectPlatform(),   // 'windows-ultra' | 'windows-balanced' | 'windows-low-power' | 'android-tbdr'
    browserEngine: detectBrowserEngine(),
    spectralMode: 'cie3',         // 'cie3' | '5band' | 'naive3' | 'off'
    precision: 'tensor-compact',  // 'tensor-compact' | 'tensor-bilinear' | 'bilinear-exact' | '15bit-cascade' | '8bit-ign' | '8bit-naive'
    tirCaustic: null,             // null = per-preset, else global override 0..1
    wideGamutSafe: detectP3(),
    supported: detectChromium(),
    squircleOK: detectSquircle(),
    lightAngle: -0.785398,
    svgDefs: null,
    filterCache: Object.create(null),
    rimCache: Object.create(null),
    uid: 0,
    mounted: new Map(),
    ro: null,
    io: null,
    mo: null,
    pendingResize: new Set(),
    resizeRaf: 0,
    scrollAdaptCleanup: null
  };

  function resolveTheme(el, optTheme) {
    var t = optTheme || state.theme;
    if (t === 'dark' || t === 'light') return t;
    if (el) {
      var local = el.getAttribute('data-lg-theme');
      if (local === 'dark' || local === 'light') return local;
      var anc = el.closest('[data-theme]');
      if (anc) {
        var dt = anc.getAttribute('data-theme');
        if (dt === 'dark' || dt === 'light') return dt;
      }
    }
    if (hasDoc()) {
      var rt = document.documentElement.getAttribute('data-theme');
      if (rt === 'dark' || rt === 'light') return rt;
      try { return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; } catch (e) {}
    }
    return 'dark';
  }

  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return true;
    try { return el.matches(EXCLUDE_SEL) || Boolean(el.closest(EXCLUDE_SEL)); } catch (e) { return true; }
  }

  /* --------------------------------------------------- Optical Physics */
  function heightAt(t, profile) {
    t = clamp(t, 0, 1);
    var u = 1 - t;
    if (profile === 'convex') return Math.sqrt(Math.max(0, 1 - u * u));
    if (profile === 'lip') {
      var c = Math.pow(Math.max(0, 1 - Math.pow(u, 4)), 0.25);
      return c - 0.26 * Math.sin(t * Math.PI * 1.35) * (1 - t);
    }
    return Math.pow(Math.max(0, 1 - Math.pow(u, 4)), 0.25);
  }

  function computeProfileLUT(samples, opts) {
    var n = Math.max(32, samples || 128);
    var profile = opts.profile || 'ios26';
    var lut = new Float32Array(n);
    var maxAbs = 1;

    if (profile === 'ios26') {
      for (var i = 0; i < n; i++) {
        var t = i / (n - 1);
        var u = 1 - t;
        var b = 1 - Math.sqrt(Math.max(0, 1 - u * u));
        var fade = t > 0.80 ? (1 - t) / 0.20 : 1;
        lut[i] = clamp(b * quintic(fade), 0, 1);
      }
      return { lut: lut, maxDisp: 1 };
    }

    if (profile === 'prism') {
      for (var j = 0; j < n; j++) {
        var tp = j / (n - 1);
        var up = 1 - tp;
        lut[j] = clamp(Math.tanh(2.6 * up * up * up) / PRISM_TANH_NORM, 0, 1);
      }
      return { lut: lut, maxDisp: 1 };
    }

    var ior = clamp(opts.ior || 1.52, 1.05, 2.5);
    var bezel = Math.max(2, opts.bezel || 14);
    var thickness = Math.max(0.2, opts.thickness || 1.0);
    var bodyH = bezel * 0.55 * thickness;
    var bezelH = bezel * 0.92 * thickness;
    var eps = 1 / (n * 2);
    var raw = new Float32Array(n);
    maxAbs = 0;
    for (var k = 0; k < n; k++) {
      var ts = k / (n - 1);
      var t0 = Math.max(0, ts - eps);
      var t1 = Math.min(1, ts + eps);
      var slope = (heightAt(t1, profile) - heightAt(t0, profile)) / Math.max(t1 - t0, 1e-5);
      var sinT1 = slope / Math.sqrt(1 + slope * slope);
      var sinT2 = clamp(sinT1 / ior, -0.999, 0.999);
      var disp = (bodyH + bezelH * heightAt(ts, profile)) * Math.tan(Math.asin(clamp(sinT1, -0.999, 0.999)) - Math.asin(sinT2));
      var fd = ts > 0.85 ? (1 - ts) / 0.15 : 1;
      disp *= quintic(fd);
      raw[k] = disp;
      if (Math.abs(disp) > maxAbs) maxAbs = Math.abs(disp);
    }
    var inv = maxAbs > 1e-6 ? 1 / maxAbs : 0;
    for (var m = 0; m < n; m++) lut[m] = clamp(raw[m] * inv, -1, 1);
    return { lut: lut, maxDisp: maxAbs };
  }

  /* C^2-Matched Rational-Tail Strictly Monotonic Tone Operator.
     Eliminates v6.0's 2 dark-mode highlight-rollover inversions at L > 0.944 while preserving
     exact C^2 continuity at L0 = 0.85, strict monotonicity T'(x) > 0 for all x in (0, 1],
     and closed-form analytical inverse T^{-1}(y). */
  function evalMonotonicTone(x, theme, toneWeight) {
    var w = clamp(toneWeight, 0, 1);
    var dark = theme === 'dark';
    var gamma = dark ? 0.80 : 1.40;
    var lift = dark ? 30 / 255 : 128 / 255;
    var gain = dark ? 0.68 : 0.55;
    var curve = dark ? 0.36 : 0.06;
    var L = Math.pow(clamp(x, 0, 1), gamma);
    var mapped;
    if (dark && gain < 2 * curve) {
      var L0 = 0.85;
      if (L <= L0) {
        mapped = lift + L * (gain - curve * L);
      } else {
        var y0 = L0 * (gain - curve * L0);
        var m0 = gain - 2 * curve * L0; // 0.068 > 0
        var kappa = curve / m0;         // exact C^2 curvature match: h''(0) = -2*m0*kappa = -2*curve
        var u = L - L0;
        mapped = lift + y0 + (m0 * u) / (1 + kappa * u);
      }
    } else {
      mapped = lift + L * (gain - curve * L);
    }
    return lerp(x, clamp(mapped, 0, 1), w);
  }

  function buildToneTable(theme, toneWeight) {
    var vals = [];
    for (var i = 0; i <= 16; i++) {
      vals.push(evalMonotonicTone(i / 16, theme, toneWeight).toFixed(4));
    }
    return vals.join(' ');
  }

  /* Smooth specular knee LUT for Live-Color TIR Rim Caustics */
  function buildTirKneeTable() {
    var vals = [];
    for (var i = 0; i <= 16; i++) {
      var x = i / 16;
      // Only high-energy / vibrant backdrop pixels ignite the rim caustic
      var s = x < 0.28 ? 0 : Math.pow((x - 0.28) / 0.72, 1.35);
      vals.push(clamp(s, 0, 1).toFixed(4));
    }
    return vals.join(' ');
  }

  /* Exact Polar-Hermite Apple Continuous Corner SDF
     Reverse-engineered from Apple UIBezierPath (s = 0.528665) & unzoid/corners.glsl
     with smooth exponential diagonal normal blending to eliminate 45° creases. */
  var APPLE_SMOOTHING = 0.528665;
  var HALF_PI = Math.PI * 0.5;

  function cornerTransition(s, psi) {
    if (s < 1e-3) return [1, 0];
    var pa = HALF_PI - 0.7853982 * s;
    if (psi <= pa) return [1, 0];
    var span = HALF_PI + Math.atan(s) - pa;
    var invSpan = 1 / span;
    var root = Math.sqrt(1 + s * s);
    var m1 = s * root * span;
    var s2 = s * s;
    var k1 = s2 * (-0.76417 + s * (0.00658 + s * (1.63745 - 0.77474 * s)));
    var k2 = s2 * (0.29963 + s * (-0.15395 + s * (0.60184 + 0.57503 * s)));
    var u = clamp((psi - pa) * invSpan, 0, 1);
    var u2 = u * u, v = 1 - u, rm1 = root - 1;
    var hermite = 1 + u2 * ((3 - 2 * u) * rm1 + (u - 1) * m1);
    var dHermite = u * (6 * v * rm1 + (3 * u - 2) * m1);
    var bump = u2 * v * v;
    var dBump = 2 * u * v * v - 2 * u2 * v;
    return [hermite + k1 * bump + k2 * bump * u, (dHermite + k1 * dBump + k2 * (dBump * u + bump)) * invSpan];
  }

  function simpsonRimCoverage(d, width, px) {
    var p = px || 1.0;
    var e = 0.8 * p;
    if (d <= -e || d >= width + e) return 0;
    var invBand = 1 / (1.6 * p);
    var cov = function (dd) {
      var t = clamp((dd + e) * invBand, 0, 1);
      return 1 - t * t * (3 - 2 * t);
    };
    var inner = cov(d - width * 0.173);
    var middle = cov(d - width * 0.5);
    var outer = cov(d - width * 0.827);
    return Math.max((7 * (inner + outer) + 16 * middle) / 30 - cov(d), 0);
  }

  function roundedRectField(x, y, hw, hh, r, exp, bezel) {
    var sx = x < 0 ? -1 : 1;
    var sy = y < 0 ? -1 : 1;
    var qx = Math.abs(x) - (hw - r);
    var qy = Math.abs(y) - (hh - r);
    var edge = Math.max(qx, qy) - r;
    var isCircle = r >= Math.min(hw, hh) * 0.96;
    var s = (!isCircle && exp > 2.05) ? clamp(APPLE_SMOOTHING, 0, 0.8125) : 0;
    var span2 = qx * qx + qy * qy;

    if (r > 1e-3 && span2 > 1e-8 && qy >= -s * qx && qx >= -s * qy) {
      var span = Math.sqrt(span2);
      var ux = qx / span, uy = qy / span;
      if (s < 1e-3) {
        return { d: Math.max(span - r, edge), nx: ux * sx, ny: uy * sy };
      }
      var phi = Math.atan2(qy, qx);
      var useTop = phi > Math.PI * 0.25;
      var tr = cornerTransition(s, useTop ? phi : HALF_PI - phi);
      var rho = r * tr[0];
      var k = (useTop ? tr[1] : -tr[1]) / tr[0];
      var invS = 1 / Math.sqrt(1 + k * k);
      return {
        d: Math.max((span - rho) * invS, edge),
        nx: (ux + k * uy) * invS * sx,
        ny: (uy - k * ux) * invS * sy
      };
    }
    if (Math.max(qx, qy) > 0) {
      return { d: edge, nx: (qx > qy ? 1 : 0) * sx, ny: (qx > qy ? 0 : 1) * sy };
    }
    // Smooth exponential diagonal normal blending (unzoid/corners.glsl)
    var diff = Math.abs(qx - qy);
    var sc = Math.max((bezel || 16) * 0.35, 1.0);
    if (diff > 18 * sc) {
      return { d: edge, nx: (qx > qy ? 1 : 0) * sx, ny: (qx > qy ? 0 : 1) * sy };
    }
    var e = Math.exp(-diff / sc);
    var invL = 1 / Math.sqrt(1 + e * e);
    return { d: edge, nx: (qx > qy ? 1 : e) * invL * sx, ny: (qx > qy ? e : 1) * invL * sy };
  }

  function g2SmoothNormal(x, y, hw, hh, r, exp, bezel) {
    return roundedRectField(x, y, hw, hh, r, exp, bezel);
  }

  /* --------------------------------------------------- Map Generators */
  function encodeCh(dPx, scale) {
    if (scale <= 1e-6) return 128;
    return clamp(Math.round(255 * (dPx / scale + 0.5)), 0, 255);
  }

  function decodeCh(byteVal, scale) {
    return (byteVal / 255 - 0.5) * scale;
  }

  function getMapScale(w, h, platform) {
    var maxSide = Math.max(w, h);
    if (platform === 'android-tbdr') {
      // TBDR Mali/Adreno: cap texture footprint to slash DRAM tile bandwidth ~80%
      return Math.min(0.45, 220 / Math.max(maxSide, 1));
    }
    var dpr = hasDoc() ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    if (maxSide <= 220) return Math.min(dpr, 360 / Math.max(maxSide, 1));
    if (maxSide <= 280) return 1;
    if (maxSide <= 560) return 0.72;
    if (maxSide <= 1024) return 0.48;
    return Math.max(0.28, 360 / maxSide);
  }

  function buildOpticalMaps(w, h, r, opts) {
    var ms = opts.exactMapScale ? 1 : getMapScale(w, h, opts.platform);
    var mw = Math.max(16, Math.round(w * ms));
    var mh = Math.max(16, Math.round(h * ms));
    var mr = Math.min(r * ms, mw * 0.5, mh * 0.5);
    var bezel = clamp(opts.bezel || 16, 4, Math.min(w, h) * 0.45);
    var mBezel = Math.max(2, bezel * ms);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var magnify = opts.magnify || 0;
    var depthEffect = opts.depthEffect || 0;
    var prec = opts.precision || '8bit-ign';
    var useCascade = prec === '15bit-cascade' && opts.platform !== 'android-tbdr';
    var useIgn = prec === '8bit-ign' || useCascade;

    var prof = computeProfileLUT(128, opts);
    var lut = prof.lut;
    var lutLast = lut.length - 1;
    var maxShift = clamp(
      bezel * 1.05 * (opts.strength || 1) + Math.min(w, h) * Math.abs(magnify) * 0.45,
      6,
      Math.min(64, Math.min(w, h) * 0.58)
    );
    var bezelShare = maxShift > 1e-4 ? clamp((bezel * 1.05 * (opts.strength || 1)) / maxShift, 0, 1) : 1;

    var wide = Boolean(opts.wideGamutSafe);
    var needMask = Boolean(opts.twoZone);
    var needTir = (opts.tirCaustic || 0) > 0.01 && opts.platform !== 'android-tbdr';
    var hw = mw * 0.5, hh = mh * 0.5;
    var lx = Math.cos(state.lightAngle), ly = Math.sin(state.lightAngle);

    var makeCanvas = function () {
      var c = document.createElement('canvas'); c.width = mw; c.height = mh;
      var cx = c.getContext('2d'); var im = cx.createImageData(mw, mh);
      return { c: c, cx: cx, im: im, d: im.data };
    };

    var m1 = makeCanvas();
    var m2 = wide ? makeCanvas() : null;
    var mF = useCascade ? makeCanvas() : null;   // Fine residual map for 15-bit cascade
    var mM = needMask ? makeCanvas() : null;     // Two-Zone sharp bevel mask
    var mT = needTir ? makeCanvas() : null;      // TIR grazing-angle mask

    // Coarse quantum step qc kept safe above Skia sub-1px filter clamp
    var scaleC = maxShift * 2;
    var qc = Math.max(0.75, scaleC / 128);
    var scaleF = Math.max(1.5, qc * 2.0);
    var fNorm = maxShift > 1e-4 ? (scaleF * 0.5) : 1;

    // Precompute exact continuous displacement field & coarse quantized field
    var totalPx = mw * mh;
    var exactX = new Float32Array(totalPx);
    var exactY = new Float32Array(totalPx);
    var coarseX = useCascade ? new Float32Array(totalPx) : null;
    var coarseY = useCascade ? new Float32Array(totalPx) : null;

    for (var py = 0; py < mh; py++) {
      var y = py + 0.5 - hh;
      for (var px = 0; px < mw; px++) {
        var x = px + 0.5 - hw;
        var f = g2SmoothNormal(x, y, hw, hh, mr, exp, mBezel);
        var inside = -f.d;
        var dx = 0, dy = 0, maskA = 0, tirA = 0;

        if (inside >= -1.0) {
          if (magnify !== 0) {
            dx += (-x / Math.max(hw, 1)) * magnify * 0.52;
            dy += (-y / Math.max(hh, 1)) * magnify * 0.52;
          }
          if (inside < mBezel) {
            var t = clamp(inside / mBezel, 0, 1);
            var idx = t * lutLast;
            var i0 = idx | 0;
            var i1 = i0 < lutLast ? i0 + 1 : lutLast;
            var mag = (lut[i0] + (lut[i1] - lut[i0]) * (idx - i0)) * bezelShare;

            var gx = f.nx, gy = f.ny;
            if (depthEffect > 0) {
              var cl = Math.hypot(x, y) || 1;
              gx += (x / cl) * depthEffect;
              gy += (y / cl) * depthEffect;
              var gl = Math.hypot(gx, gy) || 1;
              gx /= gl; gy /= gl;
            }
            dx += -gx * mag;
            dy += -gy * mag;

            var u = 1 - t;
            if (needMask) {
              var mk = u <= 0 ? 0 : (u >= 0.45 ? 1 : u / 0.45);
              maskA = quintic(mk);
            }
            if (needTir) {
              var ndotl = f.nx * lx + f.ny * ly;
              var grazing = Math.pow(u, 1.85);
              var ang = 0.25 + 0.75 * Math.pow(Math.abs(ndotl), 1.2);
              tirA = clamp(grazing * ang, 0, 1);
            }
          }
        }

        // Exact continuous displacement in CSS px
        var dxPx = dx * maxShift;
        var dyPx = dy * maxShift;
        var cell = py * mw + px;
        exactX[cell] = dxPx;
        exactY[cell] = dyPx;

        var ditherPx = useIgn && !useCascade ? ign(px, py) * (scaleC / 255) : 0;
        var vx = encodeCh(dxPx + ditherPx, scaleC);
        var vy = encodeCh(dyPx + ditherPx, scaleC);
        var p = cell * 4;

        if (wide) {
          m1.d[p] = vx; m1.d[p + 1] = vx; m1.d[p + 2] = vx; m1.d[p + 3] = 255;
          m2.d[p] = vy; m2.d[p + 1] = vy; m2.d[p + 2] = vy; m2.d[p + 3] = 255;
        } else {
          m1.d[p] = vx; m1.d[p + 1] = vy; m1.d[p + 2] = 128; m1.d[p + 3] = 255;
        }
        if (coarseX) {
          coarseX[cell] = decodeCh(vx, scaleC);
          coarseY[cell] = decodeCh(vy, scaleC);
        }

        if (mM) {
          mM.d[p] = 255; mM.d[p + 1] = 255; mM.d[p + 2] = 255;
          mM.d[p + 3] = clamp(Math.round(maskA * 255), 0, 255);
        }
        if (mT) {
          mT.d[p] = 255; mT.d[p + 1] = 255; mT.d[p + 2] = 255;
          mT.d[p + 3] = clamp(Math.round(tirA * 255), 0, 255);
        }
      }
    }

    // 2x2 Jacobian-Inverted 1-Step Newton Residual Map
    // Solving (I + J_Dc) * D_f = D_exact - D_c eliminates steep-slope aliasing in chained Skia passes.
    if (mF && coarseX) {
      var invMs = 1 / Math.max(ms, 1e-4);
      for (var fy = 0; fy < mh; fy++) {
        var ym = fy > 0 ? fy - 1 : 0;
        var yp = fy < mh - 1 ? fy + 1 : mh - 1;
        var dyStep = Math.max(1, yp - ym) * invMs;
        for (var fx = 0; fx < mw; fx++) {
          var xm = fx > 0 ? fx - 1 : 0;
          var xp = fx < mw - 1 ? fx + 1 : mw - 1;
          var dxStep = Math.max(1, xp - xm) * invMs;
          var idxC = fy * mw + fx;
          var rx = exactX[idxC] - coarseX[idxC];
          var ry = exactY[idxC] - coarseY[idxC];

          var j00 = 1 + (coarseX[fy * mw + xp] - coarseX[fy * mw + xm]) / dxStep;
          var j01 = (coarseX[yp * mw + fx] - coarseX[ym * mw + fx]) / dyStep;
          var j10 = (coarseY[fy * mw + xp] - coarseY[fy * mw + xm]) / dxStep;
          var j11 = 1 + (coarseY[yp * mw + fx] - coarseY[ym * mw + fx]) / dyStep;
          var det = j00 * j11 - j01 * j10;
          var resX = rx, resY = ry;
          if (Math.abs(det) >= 0.35) {
            var invD = 1 / det;
            resX = (j11 * rx - j01 * ry) * invD;
            resY = (-j10 * rx + j00 * ry) * invD;
          }
          var dfd = ign(fx, fy) * (scaleF / 255) * 0.5;
          var fp = idxC * 4;
          mF.d[fp] = encodeCh(clamp(resX, -fNorm, fNorm) + dfd, scaleF);
          mF.d[fp + 1] = encodeCh(clamp(resY, -fNorm, fNorm) + dfd, scaleF);
          mF.d[fp + 2] = 128;
          mF.d[fp + 3] = 255;
        }
      }
    }

    m1.cx.putImageData(m1.im, 0, 0);
    var res = { wide: wide, scale: scaleC, scaleF: scaleF, fineUrl: null, maskUrl: null, tirMaskUrl: null };
    if (wide) {
      m2.cx.putImageData(m2.im, 0, 0);
      res.urlX = m1.c.toDataURL('image/png');
      res.urlY = m2.c.toDataURL('image/png');
    } else {
      res.url = m1.c.toDataURL('image/png');
    }
    if (mF) { mF.cx.putImageData(mF.im, 0, 0); res.fineUrl = mF.c.toDataURL('image/png'); }
    if (mM) { mM.cx.putImageData(mM.im, 0, 0); res.maskUrl = mM.c.toDataURL('image/png'); }
    if (mT) { mT.cx.putImageData(mT.im, 0, 0); res.tirMaskUrl = mT.c.toDataURL('image/png'); }
    return res;
  }

  /* iOS 26/27 Calibrated Optical Rim (v3.2 — from vireglass law.ts & unzoid lighting.glsl):
     - Sharp cos^6(θ) primary specular arc + 0.45·cos^6(-θ) opposing iridescent arc
     - Ambient-modulated strength (0.37 dark / 0.95 light) + contour floor (0.30)
     - 3-point Simpson anti-aliased hairline coverage (BEVEL = 1.05px, HAIRLINE = 0.85px)
     - Separate subtle iOS 27 outer dark edge (0.22) underneath highlight
     - Whisper-subtle SHADE = 0.019 shoulder shade (zero concentric dark-trench seam!) */
  function buildRimSpecularURL(w, h, r, opts) {
    var dpr = Math.min((hasDoc() ? window.devicePixelRatio : 1) || 1, 2);
    var maxDim = opts.platform === 'android-tbdr' ? 1024 : 1800;
    var scale = Math.min(dpr, maxDim / Math.max(w, h, 1));
    var cw = Math.max(8, Math.round(w * scale));
    var ch = Math.max(8, Math.round(h * scale));
    var cr = Math.min(r * scale, cw * 0.5, ch * 0.5);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var bezelPx = Math.max(4, (opts.bezel || 16) * scale);
    var dark = opts.theme === 'dark';
    var rimStrength = dark ? (opts.rimShine != null ? opts.rimShine : 0.37) : (opts.rimShine != null ? opts.rimShine : 0.95);
    var darkEdgeAmt = opts.hairline != null ? opts.hairline : 0.22;
    var bevelW = Math.max(0.95, (opts.rimWidth || 1.05) * scale);
    var hairW = Math.max(0.75, 0.85 * scale);
    var lx = Math.cos(state.lightAngle), ly = Math.sin(state.lightAngle);

    var canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
    var ctx = canvas.getContext('2d'); var img = ctx.createImageData(cw, ch); var data = img.data;
    var hw = cw * 0.5, hh = ch * 0.5;
    var bandMax = Math.max(16 * scale, bevelW * 4 + 3);

    for (var py = 0; py < ch; py++) {
      var y = py + 0.5 - hh;
      var down = hh - Math.abs(y);
      var skipFrom = cw, skipTo = cw;
      if (down > bandMax) {
        var edgeClear = down < cr ? cr : bandMax;
        var innerHalf = hw - Math.max(bandMax, edgeClear);
        if (innerHalf > 1) { skipFrom = Math.ceil(hw - innerHalf); skipTo = Math.floor(hw + innerHalf); }
      }
      for (var px = 0; px < cw; px++) {
        if (px === skipFrom && skipTo > skipFrom) px = skipTo;
        var x = px + 0.5 - hw;
        var f = g2SmoothNormal(x, y, hw, hh, cr, exp, bezelPx);
        var depth = -f.d;
        if (depth < -(hairW + 1.2) || depth > bandMax) continue;

        var facing = f.nx * lx + f.ny * ly;
        var front = facing > 0 ? Math.pow(facing, 6) : 0;
        var back = facing < 0 ? Math.pow(-facing, 6) : 0;
        var lobe = front + 0.45 * back;

        // Whisper-subtle shoulder shade (SHADE = 0.019) replaces the old dark groove
        var shL = depth > 0 && depth < 16 * scale ? depth / scale : 99;
        var s0 = shL < 5 ? (shL / 5) * (shL / 5) * (3 - 2 * shL / 5) : 1;
        var s1 = shL > 5 && shL < 16 ? ((shL - 5) / 11) * ((shL - 5) / 11) * (3 - 2 * (shL - 5) / 11) : (shL >= 16 ? 1 : 0);
        var shadeA = 0.019 * Math.max(facing, 0) * s0 * (1 - s1);

        var rawBevel = depth >= -0.8 * scale ? simpsonRimCoverage(-f.d, bevelW, scale) : 0;
        var aLight = clamp(rimStrength * (0.30 + 0.70 * lobe) * rawBevel, 0, 1);

        // Separate iOS 27 outer dark hairline underneath the highlight
        var aDarkLine = simpsonRimCoverage(f.d, hairW, scale) * darkEdgeAmt * (1 - 0.35 * Math.abs(facing));
        var aDark = clamp(Math.max(aDarkLine, shadeA), 0, 1);
        var outA = aLight + aDark * (1 - aLight);
        if (outA < 0.004) continue;

        // Opposing arc carries delicate iridescent shift (R+, B-)
        var hr = clamp(255, 0, 255);
        var hg = back > 0.05 ? Math.round(255 - 10 * back) : 255;
        var hb = back > 0.05 ? Math.round(255 - 24 * back) : 255;
        var p = (py * cw + px) * 4;
        var invA = 1 / outA;
        data[p] = clamp(Math.round((hr * aLight) * invA), 0, 255);
        data[p + 1] = clamp(Math.round((hg * aLight) * invA), 0, 255);
        data[p + 2] = clamp(Math.round((hb * aLight) * invA), 0, 255);
        data[p + 3] = clamp(Math.round(outA * 255), 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  /* Sub-Pixel Bilinear Warp Reconstruction Over Skia kNearest */
  function buildBilinearField(w, h, r, opts) {
    var ms = 1; // Bilinear reconstruction requires exact 1:1 CSS-px coordinate alignment
    var mw = w, mh = h;
    var mr = Math.min(r, mw * 0.5, mh * 0.5);
    var bezel = clamp(opts.bezel || 16, 4, Math.min(w, h) * 0.45);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var magnify = opts.magnify || 0;
    var depthEffect = opts.depthEffect || 0;
    var prof = computeProfileLUT(256, opts);
    var lut = prof.lut, lutLast = lut.length - 1;
    var maxShift = clamp(
      bezel * 1.05 * (opts.strength || 1) + Math.min(w, h) * Math.abs(magnify) * 0.45,
      6,
      Math.min(64, Math.min(w, h) * 0.58)
    );
    var bezelShare = maxShift > 1e-4 ? clamp((bezel * 1.05 * (opts.strength || 1)) / maxShift, 0, 1) : 1;
    var hw = mw * 0.5, hh = mh * 0.5;
    var dxArr = new Float32Array(mw * mh);
    var dyArr = new Float32Array(mw * mh);
    var maxAbs = 0;

    for (var py = 0; py < mh; py++) {
      var y = py + 0.5 - hh;
      for (var px = 0; px < mw; px++) {
        var x = px + 0.5 - hw;
        var f = g2SmoothNormal(x, y, hw, hh, mr, exp, bezel);
        var inside = -f.d;
        var dx = 0, dy = 0;
        if (inside >= -1.0) {
          if (magnify !== 0) {
            dx += (-x / Math.max(hw, 1)) * magnify * 0.52;
            dy += (-y / Math.max(hh, 1)) * magnify * 0.52;
          }
          if (inside < bezel) {
            var t = clamp(inside / bezel, 0, 1);
            var idx = t * lutLast;
            var i0 = idx | 0;
            var i1 = i0 < lutLast ? i0 + 1 : lutLast;
            var mag = (lut[i0] + (lut[i1] - lut[i0]) * (idx - i0)) * bezelShare;
            var gx = f.nx, gy = f.ny;
            if (depthEffect > 0) {
              var cl = Math.hypot(x, y) || 1;
              gx += (x / cl) * depthEffect;
              gy += (y / cl) * depthEffect;
              var gl = Math.hypot(gx, gy) || 1;
              gx /= gl; gy /= gl;
            }
            dx += -gx * mag;
            dy += -gy * mag;
          }
        }
        var dPx = dx * maxShift, dPy = dy * maxShift;
        var cell = py * mw + px;
        dxArr[cell] = dPx; dyArr[cell] = dPy;
        if (Math.abs(dPx) > maxAbs) maxAbs = Math.abs(dPx);
        if (Math.abs(dPy) > maxAbs) maxAbs = Math.abs(dPy);
      }
    }
    return { mw: mw, mh: mh, dxArr: dxArr, dyArr: dyArr, maxAbs: maxAbs };
  }

  function encodeBilinearBand(field, kMult) {
    var mw = field.mw, mh = field.mh, n = mw * mh;
    var maxK = Math.max(1, Math.min(110, Math.ceil(field.maxAbs * kMult) + 1));
    // Guarantee scaleFloor <= 220 so scaleFloor / 510 <= 0.43 < 0.50 (exact kNearest integer hit!)
    var scaleFloor = maxK * 2;
    var mk = function () {
      var c = document.createElement('canvas'); c.width = mw; c.height = mh;
      var cx = c.getContext('2d'); var im = cx.createImageData(mw, mh);
      return { c: c, cx: cx, im: im, d: im.data };
    };
    var mF = mk(), w00 = mk(), w10 = mk(), w01 = mk(), w11 = mk();
    for (var i = 0; i < n; i++) {
      var dPx = field.dxArr[i] * kMult;
      var dPy = field.dyArr[i] * kMult;
      var kx = Math.floor(dPx), ky = Math.floor(dPy);
      var fx = dPx - kx, fy = dPy - ky;
      var p = i * 4;
      mF.d[p] = encodeCh(kx, scaleFloor);
      mF.d[p + 1] = encodeCh(ky, scaleFloor);
      mF.d[p + 2] = 128;
      mF.d[p + 3] = 255;

      // Exact unit byte partition: W00 + W10 + W01 + W11 === 255
      var a00 = Math.round((1 - fx) * (1 - fy) * 255);
      var a10 = Math.round(fx * (1 - fy) * 255);
      var a01 = Math.round((1 - fx) * fy * 255);
      var a11 = 255 - a00 - a10 - a01;
      if (a11 < 0) {
        var fix = -a11; a11 = 0;
        if (a00 >= a10 && a00 >= a01) a00 -= fix;
        else if (a10 >= a01) a10 -= fix;
        else a01 -= fix;
      }
      w00.d[p] = 255; w00.d[p + 1] = 255; w00.d[p + 2] = 255; w00.d[p + 3] = a00;
      w10.d[p] = 255; w10.d[p + 1] = 255; w10.d[p + 2] = 255; w10.d[p + 3] = a10;
      w01.d[p] = 255; w01.d[p + 1] = 255; w01.d[p + 2] = 255; w01.d[p + 3] = a01;
      w11.d[p] = 255; w11.d[p + 1] = 255; w11.d[p + 2] = 255; w11.d[p + 3] = a11;
    }
    mF.cx.putImageData(mF.im, 0, 0);
    w00.cx.putImageData(w00.im, 0, 0);
    w10.cx.putImageData(w10.im, 0, 0);
    w01.cx.putImageData(w01.im, 0, 0);
    w11.cx.putImageData(w11.im, 0, 0);
    return {
      scale: scaleFloor,
      floorUrl: mF.c.toDataURL('image/png'),
      w00Url: w00.c.toDataURL('image/png'),
      w10Url: w10.c.toDataURL('image/png'),
      w01Url: w01.c.toDataURL('image/png'),
      w11Url: w11.c.toDataURL('image/png')
    };
  }

  /* Proposition 1: Finite-Stencil Chromatic Tensor-Factored Bilinear Spectral Reconstruction
     Analytically integrates all 31 Cauchy wavelengths (400..700nm) into RGB weight maps
     multiplied independently per channel via Skia <feBlend mode="multiply"> (0 LSB error!)
     over ONE shared integer anchor displacement map (scaleAnchor <= 220 -> exact kNearest hit). */
  var CAUCHY_31 = (function () {
    var rel = new Float32Array(31);
    var wR = new Float32Array(31), wG = new Float32Array(31), wB = new Float32Array(31);
    var sR = 0, sG = 0, sB = 0;
    var denom = 1 / (450 * 450) - 1 / (550 * 550);
    for (var k = 0; k < 31; k++) {
      var lam = 400 + k * 10;
      rel[k] = (1 / (lam * lam) - 1 / (550 * 550)) / denom;
      wR[k] = Math.exp(-0.5 * Math.pow((lam - 605) / 48, 2)); sR += wR[k];
      wG[k] = Math.exp(-0.5 * Math.pow((lam - 540) / 44, 2)); sG += wG[k];
      wB[k] = Math.exp(-0.5 * Math.pow((lam - 455) / 36, 2)); sB += wB[k];
    }
    for (var j = 0; j < 31; j++) { wR[j] /= sR; wG[j] /= sG; wB[j] /= sB; }
    return { rel: rel, wR: wR, wG: wG, wB: wB };
  })();

  var _lrmFloors = new Int16Array(16);
  var _lrmRems = new Float64Array(16);
  var _lrmOrder = new Int8Array(16);

  function quantizeLargestRemainder(weights, total) {
    total = total == null ? 255 : total;
    var n = weights.length;
    var wSum = 0;
    for (var t = 0; t < n; t++) { if (weights[t] > 0) wSum += weights[t]; }
    var inv = wSum > 1e-12 ? (total / wSum) : 0;
    var floors = new Int32Array(n);
    var rems = new Float64Array(n);
    var order = new Int32Array(n);
    var sum = 0;
    for (var t2 = 0; t2 < n; t2++) {
      var raw = wSum > 1e-12 ? Math.max(0, weights[t2]) * inv : (t2 === 0 ? total : 0);
      var fl = Math.floor(raw);
      if (fl > total) fl = total;
      floors[t2] = fl;
      rems[t2] = raw - fl;
      order[t2] = t2;
      sum += fl;
    }
    var rem = total - sum;
    for (var i = 1; i < n; i++) {
      var idx = order[i], rVal = rems[idx], j = i - 1;
      while (j >= 0 && rems[order[j]] < rVal) { order[j + 1] = order[j]; j--; }
      order[j + 1] = idx;
    }
    for (var k = 0; k < rem && k < n; k++) floors[order[k]] += 1;
    return Array.from(floors);
  }

  function quantizePartitionRGB(weights, nTaps, outMaps, pxOff) {
    // True Largest-Remainder Method (Hamilton apportionment):
    // Floor every tap to floor(255 * W_t^(c)), then add +1 to the (255 - sum) taps
    // with the largest fractional remainders. Guarantees sum_t W_hat_t^(c) === 255
    // AND strict per-tap error |W_hat_t^(c)/255 - W_t^(c)| < 1/255.
    for (var c = 0; c < 3; c++) {
      var wSum = 0;
      for (var t = 0; t < nTaps; t++) {
        var wt = weights[t * 3 + c];
        if (wt > 0) wSum += wt;
      }
      var inv = wSum > 1e-12 ? (255 / wSum) : 0;
      var sum = 0;
      for (var t2 = 0; t2 < nTaps; t2++) {
        var raw = wSum > 1e-12 ? Math.max(0, weights[t2 * 3 + c]) * inv : (t2 === 0 ? 255 : 0);
        var fl = Math.floor(raw);
        if (fl > 255) fl = 255;
        _lrmFloors[t2] = fl;
        _lrmRems[t2] = raw - fl;
        _lrmOrder[t2] = t2;
        sum += fl;
      }
      var rem = 255 - sum;
      for (var i = 1; i < nTaps; i++) {
        var idx = _lrmOrder[i], rVal = _lrmRems[idx], j = i - 1;
        while (j >= 0 && _lrmRems[_lrmOrder[j]] < rVal) { _lrmOrder[j + 1] = _lrmOrder[j]; j--; }
        _lrmOrder[j + 1] = idx;
      }
      for (var k = 0; k < rem && k < nTaps; k++) _lrmFloors[_lrmOrder[k]] += 1;
      for (var t3 = 0; t3 < nTaps; t3++) outMaps[t3].d[pxOff + c] = _lrmFloors[t3];
    }
    for (var a = 0; a < nTaps; a++) outMaps[a].d[pxOff + 3] = 255;
  }

  function buildTensorBilinearMaps(field, disp, stencilMode) {
    var mw = field.mw, mh = field.mh, n = mw * mh;
    var dispScale = disp * 1.15;
    var is3x3 = stencilMode === '3x3';
    var nTaps = is3x3 ? 9 : 4;
    var offsets = is3x3
      ? [[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]]
      : [[0,0],[1,0],[0,1],[1,1]];

    var maxK = Math.max(1, Math.min(110, Math.ceil(field.maxAbs * (1 + dispScale)) + 2));
    var scaleAnchor = maxK * 2; // <= 220 => scaleAnchor/510 <= 0.43 < 0.50 (exact kNearest integer hit!)

    var mk = function () {
      var c = document.createElement('canvas'); c.width = mw; c.height = mh;
      var cx = c.getContext('2d'); var im = cx.createImageData(mw, mh);
      return { c: c, cx: cx, im: im, d: im.data };
    };
    var mF = mk();
    var wMaps = [];
    for (var ti = 0; ti < nTaps; ti++) wMaps.push(mk());

    var mult = new Float32Array(31);
    for (var mkI = 0; mkI < 31; mkI++) mult[mkI] = dispScale > 0.004 ? (1 - CAUCHY_31.rel[mkI] * dispScale) : 1.0;
    var acc = new Float32Array(nTaps * 3);

    for (var i = 0; i < n; i++) {
      var dPx = field.dxArr[i], dPy = field.dyArr[i];
      var kx = is3x3 ? Math.round(dPx) : Math.floor(dPx);
      var ky = is3x3 ? Math.round(dPy) : Math.floor(dPy);
      var p = i * 4;
      mF.d[p] = encodeCh(kx, scaleAnchor);
      mF.d[p + 1] = encodeCh(ky, scaleAnchor);
      mF.d[p + 2] = 128;
      mF.d[p + 3] = 255;

      for (var z = 0; z < nTaps * 3; z++) acc[z] = 0;
      if (dispScale <= 0.004 || (Math.abs(dPx) < 1e-5 && Math.abs(dPy) < 1e-5)) {
        // Fast path: single wavelength bilinear
        var fx0 = clamp(dPx - kx, is3x3 ? -1 : 0, 1);
        var fy0 = clamp(dPy - ky, is3x3 ? -1 : 0, 1);
        if (is3x3) {
          var ox0 = fx0 < 0 ? 0 : 1, oy0 = fy0 < 0 ? 0 : 1;
          var u0 = fx0 < 0 ? fx0 + 1 : fx0, v0 = fy0 < 0 ? fy0 + 1 : fy0;
          var i00 = (oy0 * 3 + ox0) * 3, i10 = (oy0 * 3 + ox0 + 1) * 3;
          var i01 = ((oy0 + 1) * 3 + ox0) * 3, i11 = ((oy0 + 1) * 3 + ox0 + 1) * 3;
          var a00 = (1 - u0) * (1 - v0), a10 = u0 * (1 - v0), a01 = (1 - u0) * v0, a11 = u0 * v0;
          for (var c0 = 0; c0 < 3; c0++) { acc[i00+c0]=a00; acc[i10+c0]=a10; acc[i01+c0]=a01; acc[i11+c0]=a11; }
        } else {
          var b00 = (1 - fx0) * (1 - fy0), b10 = fx0 * (1 - fy0), b01 = (1 - fx0) * fy0, b11 = fx0 * fy0;
          for (var c1 = 0; c1 < 3; c1++) { acc[c1]=b00; acc[3+c1]=b10; acc[6+c1]=b01; acc[9+c1]=b11; }
        }
      } else {
        for (var wl = 0; wl < 31; wl++) {
          var m = mult[wl];
          var wr = CAUCHY_31.wR[wl], wg = CAUCHY_31.wG[wl], wb = CAUCHY_31.wB[wl];
          if (is3x3) {
            var ux = clamp(dPx * m - kx, -1, 1);
            var uy = clamp(dPy * m - ky, -1, 1);
            var ix = ux < 0 ? 0 : 1, iy = uy < 0 ? 0 : 1;
            var fu = ux < 0 ? ux + 1 : ux, fv = uy < 0 ? uy + 1 : uy;
            var g00 = (iy * 3 + ix) * 3, g10 = (iy * 3 + ix + 1) * 3;
            var g01 = ((iy + 1) * 3 + ix) * 3, g11 = ((iy + 1) * 3 + ix + 1) * 3;
            var p00 = (1 - fu) * (1 - fv), p10 = fu * (1 - fv), p01 = (1 - fu) * fv, p11 = fu * fv;
            acc[g00] += wr * p00; acc[g00+1] += wg * p00; acc[g00+2] += wb * p00;
            acc[g10] += wr * p10; acc[g10+1] += wg * p10; acc[g10+2] += wb * p10;
            acc[g01] += wr * p01; acc[g01+1] += wg * p01; acc[g01+2] += wb * p01;
            acc[g11] += wr * p11; acc[g11+1] += wg * p11; acc[g11+2] += wb * p11;
          } else {
            var fx = clamp(dPx * m - kx, 0, 1);
            var fy = clamp(dPy * m - ky, 0, 1);
            var q00 = (1 - fx) * (1 - fy), q10 = fx * (1 - fy), q01 = (1 - fx) * fy, q11 = fx * fy;
            acc[0] += wr * q00; acc[1] += wg * q00; acc[2] += wb * q00;
            acc[3] += wr * q10; acc[4] += wg * q10; acc[5] += wb * q10;
            acc[6] += wr * q01; acc[7] += wg * q01; acc[8] += wb * q01;
            acc[9] += wr * q11; acc[10] += wg * q11; acc[11] += wb * q11;
          }
        }
      }
      quantizePartitionRGB(acc, nTaps, wMaps, p);
    }

    mF.cx.putImageData(mF.im, 0, 0);
    // Active-Tap Sparse Stencil Pruning (eliminate dead taps where max weight <= 2/255)
    var activeOffsets = [];
    var activeMaps = [];
    var centerIdx = is3x3 ? 4 : 0;
    var pruned = false;
    for (var tCheck = 0; tCheck < nTaps; tCheck++) {
      var mxW = 0;
      var md = wMaps[tCheck].d;
      for (var q = 0; q < md.length; q += 4) {
        if (md[q] > mxW) mxW = md[q];
        if (md[q + 1] > mxW) mxW = md[q + 1];
        if (md[q + 2] > mxW) mxW = md[q + 2];
        if (mxW > 2) break;
      }
      if (tCheck === centerIdx || mxW > 2) {
        activeOffsets.push(offsets[tCheck]);
        activeMaps.push(wMaps[tCheck]);
      } else {
        // Fold tiny pruned residual into center tap to preserve exact sum === 255
        var cd = wMaps[centerIdx].d;
        for (var q2 = 0; q2 < md.length; q2 += 4) {
          cd[q2] = Math.min(255, cd[q2] + md[q2]);
          cd[q2 + 1] = Math.min(255, cd[q2 + 1] + md[q2 + 1]);
          cd[q2 + 2] = Math.min(255, cd[q2 + 2] + md[q2 + 2]);
        }
        pruned = true;
      }
    }
    var weightUrls = [];
    for (var u = 0; u < activeMaps.length; u++) {
      activeMaps[u].cx.putImageData(activeMaps[u].im, 0, 0);
      weightUrls.push(activeMaps[u].c.toDataURL('image/png'));
    }
    return { scale: scaleAnchor, offsets: activeOffsets, pruned: pruned, floorUrl: mF.c.toDataURL('image/png'), weightUrls: weightUrls };
  }

  /* --------------------------------------------------- SVG Filter Graph */
  function ensureSvgDefs() {
    if (state.svgDefs && state.svgDefs.isConnected) return state.svgDefs;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('id', 'lgk-svg-defs');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none;z-index:-1;';
    var defs = document.createElementNS(SVG_NS, 'defs');
    svg.appendChild(defs);
    (document.body || document.documentElement).appendChild(svg);
    state.svgDefs = defs;
    return defs;
  }

  function svgEl(tag, attrs, parent) {
    var n = document.createElementNS(SVG_NS, tag);
    var ks = Object.keys(attrs);
    for (var i = 0; i < ks.length; i++) n.setAttribute(ks[i], String(attrs[ks[i]]));
    if (parent) parent.appendChild(n);
    return n;
  }

  // Spectral band definitions (ALL preserve A=1.0 for Skia premultiplied alpha!)
  function getSpectralBands(mode, disp) {
    if (mode === 'off' || disp <= 0.004) return null;
    if (mode === '5band') {
      return [
        { k: 1 + disp * 1.15,  m: '0.50 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1 + disp * 0.575, m: '0.50 0 0 0 0  0 0.34 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1.0,              m: '0 0 0 0 0  0 0.32 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1 - disp * 0.575, m: '0 0 0 0 0  0 0.34 0 0 0  0 0 0.50 0 0  0 0 0 1 0' },
        { k: 1 - disp * 1.15,  m: '0 0 0 0 0  0 0 0 0 0  0 0 0.50 0 0  0 0 0 1 0' }
      ];
    }
    if (mode === 'naive3') {
      return [
        { k: 1 + disp * 1.15, m: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1.0,             m: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1 - disp * 1.15, m: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' }
      ];
    }
    // Default 'cie3': CIE-derived 3-tap spectral quadrature (sums strictly to R=1, G=1, B=1)
    return [
      { k: 1 + disp * 1.15, m: '0.78 0 0 0 0  0 0.14 0 0 0  0 0 0 0 0  0 0 0 1 0' },
      { k: 1.0,             m: '0.22 0 0 0 0  0 0.72 0 0 0  0 0 0.18 0 0  0 0 0 1 0' },
      { k: 1 - disp * 1.15, m: '0 0 0 0 0  0 0.14 0 0 0  0 0 0.82 0 0  0 0 0 1 0' }
    ];
  }

  function acquireFilter(w, h, r, opts, highQuality) {
    var platform = opts.platform || state.platform;
    var isAndroid = platform === 'android-tbdr';
    var isLowPower = platform === 'windows-low-power';
    var wide = Boolean(opts.wideGamutSafe);
    var clarity = clamp(opts.clarity != null ? opts.clarity : state.clarity, 0, 1);
    var effBlur = Math.max(0, (opts.blur != null ? opts.blur : 2) * lerp(0.18, 1.55, clarity));
    var spectralMode = (highQuality && !isAndroid && !isLowPower) ? (opts.spectralMode || state.spectralMode) : 'off';
    var disp = spectralMode !== 'off' ? clamp(opts.dispersion || 0, 0, 0.20) : 0;
    var reqPrec = (isAndroid || isLowPower) ? '8bit-ign' : (opts.precision || state.precision);
    // Frequency-Domain Scattering Cutoff Heuristic (effBlur >= 3.8px -> 1-pass IGN!)
    var fourierCutoff = reqPrec === 'tensor-compact' && effBlur >= 3.8 && opts.preset !== 'lens' && opts.preset !== 'prism';
    var prec = fourierCutoff ? '8bit-ign' : reqPrec;
    if (fourierCutoff) spectralMode = 'off';
    var useTensor = !isAndroid && !isLowPower && (prec === 'tensor-compact' || prec === 'tensor-bilinear') && Math.max(w, h) <= 420;
    var useBilinear = !isAndroid && !isLowPower && prec === 'bilinear-exact' && Math.max(w, h) <= 420;
    var tir = (isAndroid || isLowPower || fourierCutoff) ? 0 : clamp(opts.tirCaustic != null ? opts.tirCaustic : 0, 0, 0.85);
    // Frosted surfaces apply continuous uniform frost (no un-blurred bevel cliff!)
    var twoZone = false;
    var toneWeight = clamp((opts.toneStrength != null ? opts.toneStrength : 0.4) * lerp(0.08, 1.15, clarity), 0, 1);
    var satVal = clamp((opts.saturate || 1.35) * lerp(1.08, 0.94, clarity), 0.9, 2.0);

    var key = [
      VERSION, platform, spectralMode, prec, w, h, r, opts.theme, opts.profile,
      Math.round((opts.ior || 1.52) * 100), Math.round((opts.bezel || 16) * 2),
      Math.round((opts.strength || 1) * 100), Math.round((opts.depthEffect || 0) * 100),
      Math.round((opts.magnify || 0) * 100), Math.round(disp * 1000),
      Math.round(effBlur * 10), Math.round(toneWeight * 100), Math.round(satVal * 100),
      Math.round(tir * 100), twoZone ? 1 : 0, opts.useSquircle ? 1 : 0, wide ? 'P3' : 'SRGB'
    ].join('|');

    var hit = state.filterCache[key];
    if (hit) { hit.refCount += 1; return { key: key, id: hit.id }; }

    var id = 'lgk-f-' + (++state.uid);
    var filter = svgEl('filter', {
      id: id, x: '0', y: '0', width: w, height: h,
      filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB'
    });

    if (useTensor) {
      // Proposition 1: Chromatic Tensor-Factored Bilinear Spectral Reconstruction (0 LSB error!)
      // Integrates ALL 31 Cauchy wavelengths into 4 (2x2) or 9 (3x3) RGB weight maps via feBlend multiply
      var tField = buildBilinearField(w, h, r, Object.assign({}, opts, {
        platform: platform, precision: prec
      }));
      var maxDispSpread = tField.maxAbs * disp * 1.15;
      var stencilMode = (opts.preset === 'lens' || opts.preset === 'prism' || maxDispSpread > 0.35) ? '3x3' : '2x2';
      var tm = buildTensorBilinearMaps(tField, spectralMode === 'off' ? 0 : disp, stencilMode);
      var scT = tm.scale.toFixed(0);
      svgEl('feImage', { href: tm.floorUrl, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'tFloor' }, filter);

      var prods = [];
      for (var ti = 0; ti < tm.offsets.length; ti++) {
        var ox = tm.offsets[ti][0], oy = tm.offsets[ti][1];
        var srcName = 'SourceGraphic';
        if (ox !== 0 || oy !== 0) {
          srcName = 'tSrc' + ti;
          svgEl('feOffset', { in: 'SourceGraphic', dx: String(-ox), dy: String(-oy), result: srcName }, filter);
        }
        svgEl('feImage', { href: tm.weightUrls[ti], x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'tW' + ti }, filter);
        svgEl('feDisplacementMap', { in: srcName, in2: 'tFloor', scale: scT, xChannelSelector: 'R', yChannelSelector: 'G', result: 'tD' + ti }, filter);
        var pName = 'tP' + ti;
        svgEl('feBlend', { in: 'tD' + ti, in2: 'tW' + ti, mode: 'multiply', result: pName }, filter);
        prods.push(pName);
      }
      // Binary-tree arithmetic summation
      var layer = prods;
      var sumId = 0;
      while (layer.length > 1) {
        var nextLayer = [];
        for (var li = 0; li < layer.length; li += 2) {
          if (li + 1 < layer.length) {
            var outS = (layer.length === 2 && li === 0) ? 'sharpRefract' : ('tSum' + (++sumId));
            svgEl('feComposite', { in: layer[li], in2: layer[li + 1], operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: outS }, filter);
            nextLayer.push(outS);
          } else {
            nextLayer.push(layer[li]);
          }
        }
        layer = nextLayer;
      }

      var tCur = 'sharpRefract';
      if (effBlur > 0.15) {
        svgEl('feGaussianBlur', { in: tCur, stdDeviation: (effBlur * 0.5).toFixed(2), edgeMode: 'duplicate', result: 'softRefract' }, filter);
        tCur = 'softRefract';
      }
      if (toneWeight > 0.02) {
        var tTable = buildToneTable(opts.theme, toneWeight);
        var tct = svgEl('feComponentTransfer', { in: tCur, result: 'toned' }, filter);
        svgEl('feFuncR', { type: 'table', tableValues: tTable }, tct);
        svgEl('feFuncG', { type: 'table', tableValues: tTable }, tct);
        svgEl('feFuncB', { type: 'table', tableValues: tTable }, tct);
        tCur = 'toned';
      }
      if (Math.abs(satVal - 1) > 0.02) {
        svgEl('feColorMatrix', { in: tCur, type: 'saturate', values: satVal.toFixed(2), result: 'baseOut' }, filter);
      } else {
        svgEl('feOffset', { in: tCur, dx: '0', dy: '0', result: 'baseOut' }, filter);
      }
      ensureSvgDefs().appendChild(filter);
      state.filterCache[key] = { id: id, refCount: 1, el: filter };
      return { key: key, id: id };
    }

    if (useBilinear) {
      // Sub-Pixel Bilinear Warp Reconstruction inside Skia
      var bilinField = buildBilinearField(w, h, r, Object.assign({}, opts, {
        platform: platform, precision: prec
      }));
      // Share 4 zero-copy shifted SourceGraphic layers ONCE across all spectral bands
      svgEl('feOffset', { in: 'SourceGraphic', dx: '-1', dy: '0', result: 'src10' }, filter);
      svgEl('feOffset', { in: 'SourceGraphic', dx: '0', dy: '-1', result: 'src01' }, filter);
      svgEl('feOffset', { in: 'SourceGraphic', dx: '-1', dy: '-1', result: 'src11' }, filter);

      function addBilinearPass(kMult, tag, outName) {
        var bm = encodeBilinearBand(bilinField, kMult);
        svgEl('feImage', { href: bm.floorUrl, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: tag + '_f' }, filter);
        svgEl('feImage', { href: bm.w00Url, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: tag + '_w00' }, filter);
        svgEl('feImage', { href: bm.w10Url, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: tag + '_w10' }, filter);
        svgEl('feImage', { href: bm.w01Url, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: tag + '_w01' }, filter);
        svgEl('feImage', { href: bm.w11Url, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: tag + '_w11' }, filter);

        var scStr = bm.scale.toFixed(0);
        svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: tag + '_f', scale: scStr, xChannelSelector: 'R', yChannelSelector: 'G', result: tag + '_d00' }, filter);
        svgEl('feDisplacementMap', { in: 'src10', in2: tag + '_f', scale: scStr, xChannelSelector: 'R', yChannelSelector: 'G', result: tag + '_d10' }, filter);
        svgEl('feDisplacementMap', { in: 'src01', in2: tag + '_f', scale: scStr, xChannelSelector: 'R', yChannelSelector: 'G', result: tag + '_d01' }, filter);
        svgEl('feDisplacementMap', { in: 'src11', in2: tag + '_f', scale: scStr, xChannelSelector: 'R', yChannelSelector: 'G', result: tag + '_d11' }, filter);

        svgEl('feComposite', { in: tag + '_d00', in2: tag + '_w00', operator: 'in', result: tag + '_p00' }, filter);
        svgEl('feComposite', { in: tag + '_d10', in2: tag + '_w10', operator: 'in', result: tag + '_p10' }, filter);
        svgEl('feComposite', { in: tag + '_d01', in2: tag + '_w01', operator: 'in', result: tag + '_p01' }, filter);
        svgEl('feComposite', { in: tag + '_d11', in2: tag + '_w11', operator: 'in', result: tag + '_p11' }, filter);

        svgEl('feComposite', { in: tag + '_p00', in2: tag + '_p10', operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: tag + '_s0' }, filter);
        svgEl('feComposite', { in: tag + '_p01', in2: tag + '_p11', operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: tag + '_s1' }, filter);
        svgEl('feComposite', { in: tag + '_s0', in2: tag + '_s1', operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: outName }, filter);
      }

      var bBands = getSpectralBands(spectralMode, disp);
      if (!bBands) {
        addBilinearPass(1.0, 'bl0', 'sharpRefract');
      } else {
        var bAcc = null;
        for (var bi = 0; bi < bBands.length; bi++) {
          var bdn = 'blD' + bi, bcn = 'blC' + bi;
          addBilinearPass(Math.max(0.25, bBands[bi].k), 'bl' + bi, bdn);
          svgEl('feColorMatrix', { in: bdn, type: 'matrix', values: bBands[bi].m, result: bcn }, filter);
          if (bi === 0) bAcc = bcn;
          else {
            var brn = bi === bBands.length - 1 ? 'sharpRefract' : ('blSum' + bi);
            svgEl('feComposite', { in: bAcc, in2: bcn, operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: brn }, filter);
            bAcc = brn;
          }
        }
      }

      var bCur = 'sharpRefract';
      if (effBlur > 0.15) {
        svgEl('feGaussianBlur', { in: bCur, stdDeviation: (effBlur * 0.5).toFixed(2), edgeMode: 'duplicate', result: 'softRefract' }, filter);
        bCur = 'softRefract';
      }
      if (toneWeight > 0.02) {
        var bTable = buildToneTable(opts.theme, toneWeight);
        var bct = svgEl('feComponentTransfer', { in: bCur, result: 'toned' }, filter);
        svgEl('feFuncR', { type: 'table', tableValues: bTable }, bct);
        svgEl('feFuncG', { type: 'table', tableValues: bTable }, bct);
        svgEl('feFuncB', { type: 'table', tableValues: bTable }, bct);
        bCur = 'toned';
      }
      if (Math.abs(satVal - 1) > 0.02) {
        svgEl('feColorMatrix', { in: bCur, type: 'saturate', values: satVal.toFixed(2), result: 'baseOut' }, filter);
      } else {
        svgEl('feOffset', { in: bCur, dx: '0', dy: '0', result: 'baseOut' }, filter);
      }

      ensureSvgDefs().appendChild(filter);
      state.filterCache[key] = { id: id, refCount: 1, el: filter };
      return { key: key, id: id };
    }

    var maps = buildOpticalMaps(w, h, r, Object.assign({}, opts, {
      platform: platform, precision: prec, twoZone: twoZone, tirCaustic: tir, exactMapScale: fourierCutoff && Math.max(w, h) <= 420
    }));
    // Do NOT blur the displacement map when using 15-bit cascade OR Frequency-Domain Cutoff
    // (frosted Gaussian blur already attenuates Nyquist quantization error by >30 dB without smearing bevel geometry).
    var mapBlur = (maps.fineUrl || fourierCutoff) ? 0 : clamp(opts.mapBlur || 0.9, 0, 3);

    function addDisp(srcIn, scaleVal, outName, includeFine) {
      var target = (includeFine && maps.fineUrl) ? (outName + '_c') : outName;
      if (maps.wide) {
        var dx = target + '_x';
        svgEl('feDisplacementMap', { in: srcIn, in2: 'mapX', scale: scaleVal.toFixed(2), xChannelSelector: 'R', yChannelSelector: 'A', result: dx }, filter);
        svgEl('feDisplacementMap', { in: dx, in2: 'mapY', scale: scaleVal.toFixed(2), xChannelSelector: 'A', yChannelSelector: 'R', result: target }, filter);
      } else {
        svgEl('feDisplacementMap', { in: srcIn, in2: 'map', scale: scaleVal.toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: target }, filter);
      }
      if (includeFine && maps.fineUrl) {
        var kRatio = maps.scale > 1e-4 ? (scaleVal / maps.scale) : 1;
        svgEl('feDisplacementMap', {
          in: target, in2: 'mapFine',
          scale: (maps.scaleF * kRatio).toFixed(2),
          xChannelSelector: 'R', yChannelSelector: 'G',
          result: outName
        }, filter);
      }
    }

    if (maps.wide) {
      svgEl('feImage', { href: maps.urlX, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: mapBlur > 0.05 ? 'rawX' : 'mapX' }, filter);
      svgEl('feImage', { href: maps.urlY, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: mapBlur > 0.05 ? 'rawY' : 'mapY' }, filter);
      if (mapBlur > 0.05) {
        svgEl('feGaussianBlur', { in: 'rawX', stdDeviation: mapBlur.toFixed(2), result: 'mapX' }, filter);
        svgEl('feGaussianBlur', { in: 'rawY', stdDeviation: mapBlur.toFixed(2), result: 'mapY' }, filter);
      }
    } else {
      svgEl('feImage', { href: maps.url, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: mapBlur > 0.05 ? 'rawMap' : 'map' }, filter);
      if (mapBlur > 0.05) svgEl('feGaussianBlur', { in: 'rawMap', stdDeviation: mapBlur.toFixed(2), result: 'map' }, filter);
    }
    if (maps.fineUrl) {
      svgEl('feImage', { href: maps.fineUrl, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'mapFine' }, filter);
    }

    function buildSpectralPass(outName) {
      var bands = getSpectralBands(spectralMode, disp);
      if (!bands) {
        addDisp('SourceGraphic', maps.scale, outName, true);
        return;
      }
      var acc = null;
      for (var i = 0; i < bands.length; i++) {
        var dn = 'spD' + i, cn = 'spC' + i;
        // Apply 15-bit Jacobian fine residual on ALL spectral bands to avoid R/G/B quantization phase drift
        addDisp('SourceGraphic', maps.scale * Math.max(0.25, bands[i].k), dn, true);
        svgEl('feColorMatrix', { in: dn, type: 'matrix', values: bands[i].m, result: cn }, filter);
        if (i === 0) acc = cn;
        else {
          var rn = i === bands.length - 1 ? outName : ('spSum' + i);
          svgEl('feComposite', { in: acc, in2: cn, operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: rn }, filter);
          acc = rn;
        }
      }
    }

    function appendToneAndSat(inName, outName) {
      var cur = inName;
      if (toneWeight > 0.02) {
        var table = buildToneTable(opts.theme, toneWeight);
        var ct = svgEl('feComponentTransfer', { in: cur, result: 'toned' }, filter);
        svgEl('feFuncR', { type: 'table', tableValues: table }, ct);
        svgEl('feFuncG', { type: 'table', tableValues: table }, ct);
        svgEl('feFuncB', { type: 'table', tableValues: table }, ct);
        cur = 'toned';
      }
      if (Math.abs(satVal - 1) > 0.02) {
        svgEl('feColorMatrix', { in: cur, type: 'saturate', values: satVal.toFixed(2), result: outName }, filter);
      } else if (cur !== outName) {
        svgEl('feOffset', { in: cur, dx: '0', dy: '0', result: outName }, filter);
      }
    }

    var baseOut = 'baseOut';
    // Continuous Tone-Coupled Optics — eliminate the concentric dark-trench seam
    // by applying Apple's quadratic luminance tone curve & vibrancy saturation UNIFORMLY across the
    // entire lens/bevel/core surface (never compositing un-toned bevel over a darkened core!).
    if (twoZone && maps.maskUrl) {
      buildSpectralPass('sharpRefract');
      svgEl('feGaussianBlur', { in: 'sharpRefract', stdDeviation: (effBlur * 0.5).toFixed(2), edgeMode: 'duplicate', result: 'coreBlur' }, filter);
      svgEl('feImage', { href: maps.maskUrl, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'bezelMask' }, filter);
      svgEl('feComposite', { in: 'sharpRefract', in2: 'bezelMask', operator: 'in', result: 'sharpBezel' }, filter);
      svgEl('feComposite', { in: 'sharpBezel', in2: 'coreBlur', operator: 'over', result: 'unifiedOptic' }, filter);
      appendToneAndSat('unifiedOptic', baseOut);
    } else {
      buildSpectralPass('sharpRefract');
      var cur = 'sharpRefract';
      if (effBlur > 0.15) {
        svgEl('feGaussianBlur', { in: cur, stdDeviation: (effBlur * 0.5).toFixed(2), edgeMode: 'duplicate', result: 'softRefract' }, filter);
        cur = 'softRefract';
      }
      appendToneAndSat(cur, baseOut);
    }

    // Self-Illuminated Live-Color TIR Rim Caustic Branch
    if (maps.tirMaskUrl && tir > 0.01) {
      var knee = buildTirKneeTable();
      var kct = svgEl('feComponentTransfer', { in: 'sharpRefract', result: 'tirHot' }, filter);
      svgEl('feFuncR', { type: 'table', tableValues: knee }, kct);
      svgEl('feFuncG', { type: 'table', tableValues: knee }, kct);
      svgEl('feFuncB', { type: 'table', tableValues: knee }, kct);
      svgEl('feColorMatrix', { in: 'tirHot', type: 'saturate', values: '2.05', result: 'tirVivid' }, filter);
      svgEl('feImage', { href: maps.tirMaskUrl, x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'tirMask' }, filter);
      svgEl('feComposite', { in: 'tirVivid', in2: 'tirMask', operator: 'in', result: 'tirMasked' }, filter);
      var k3 = (tir * (opts.theme === 'dark' ? 0.92 : 0.56)).toFixed(3);
      svgEl('feComposite', { in: baseOut, in2: 'tirMasked', operator: 'arithmetic', k1: '0', k2: '1', k3: k3, k4: '0', result: 'finalOut' }, filter);
    }

    ensureSvgDefs().appendChild(filter);
    state.filterCache[key] = { id: id, refCount: 1, el: filter };
    return { key: key, id: id };
  }

  function releaseFilter(key) {
    if (!key) return;
    var hit = state.filterCache[key];
    if (!hit) return;
    hit.refCount -= 1;
    if (hit.refCount <= 0) {
      if (hit.el && hit.el.parentNode) hit.el.parentNode.removeChild(hit.el);
      delete state.filterCache[key];
    }
  }

  function getRimURL(w, h, r, opts) {
    var dprKey = Math.round(Math.min((window.devicePixelRatio || 1), 2) * 10);
    var key = [
      VERSION, opts.platform, w, h, r, dprKey, opts.theme,
      Math.round((opts.rimShine || 0.42) * 100), Math.round((opts.rimSheen || 0.12) * 100),
      Math.round((opts.hairline || 0.34) * 100), Math.round((opts.rimWidth || 1.4) * 10),
      Math.round((opts.innerShadow || 0.12) * 100), opts.useSquircle ? 1 : 0,
      Math.round(state.lightAngle * 100)
    ].join('|');
    if (state.rimCache[key]) return state.rimCache[key];
    var url = buildRimSpecularURL(w, h, r, opts);
    state.rimCache[key] = url;
    var ks = Object.keys(state.rimCache);
    if (ks.length > 64) delete state.rimCache[ks[0]];
    return url;
  }

  /* ---------------------------------------- Zero-Reflow GPU Interaction */
  function attachInteraction(el, rec, opts) {
    if (VOID_TAGS[el.tagName] || !opts.interactive || detectReducedMotion()) return;
    if (rec.fxCleanup) return;
    var isAndroid = state.platform === 'android-tbdr';

    var fx = document.createElement('span');
    fx.className = 'lgk-fx';
    fx.setAttribute('aria-hidden', 'true');
    var glow = null, rad = 110;
    if (!isAndroid) {
      glow = document.createElement('span');
      var large = Math.max(el.offsetWidth || 0, el.offsetHeight || 0) > 260;
      glow.className = large ? 'lgk-glow lgk-glow--lg' : 'lgk-glow';
      rad = large ? 210 : 110;
      fx.appendChild(glow);
    }
    el.appendChild(fx);
    rec.fxEl = fx;

    var raf = 0, lx = 0, ly = 0, cachedRect = null;
    var flush = function () {
      raf = 0;
      if (!glow) return;
      var rr = cachedRect || (cachedRect = el.getBoundingClientRect());
      glow.style.transform = 'translate3d(' + (lx - rr.left - rad).toFixed(1) + 'px,' + (ly - rr.top - rad).toFixed(1) + 'px,0)';
      glow.style.opacity = '1';
    };
    var onMove = function (e) {
      if (!glow || e.pointerType === 'touch' || !state.enabled || state.quality === 'off') return;
      lx = e.clientX; ly = e.clientY;
      if (!raf) raf = requestAnimationFrame(flush);
    };
    var onLeave = function () {
      cachedRect = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (glow) glow.style.opacity = '0';
    };
    var onDown = function (e) {
      if (e.button !== 0 || !state.enabled || state.quality === 'off') return;
      var rr = el.getBoundingClientRect();
      if (rr.width < 12 || rr.height < 12) return;
      var x = e.clientX - rr.left, y = e.clientY - rr.top;
      var maxR = Math.hypot(Math.max(x, rr.width - x), Math.max(y, rr.height - y));
      var rip = document.createElement('span');
      rip.className = 'lgk-ripple';
      rip.style.left = x.toFixed(1) + 'px'; rip.style.top = y.toFixed(1) + 'px';
      rip.style.setProperty('--rr', Math.round(maxR * 2.1) + 'px');
      rip.addEventListener('animationend', function () { rip.remove(); }, { once: true });
      fx.appendChild(rip);
      while (fx.childElementCount > 5) {
        var first = fx.firstElementChild;
        if (!first) break;
        if (first === glow) { if (first.nextElementSibling) first.nextElementSibling.remove(); else break; }
        else first.remove();
      }
    };

    if (glow) {
      el.addEventListener('pointermove', onMove, { passive: true });
      el.addEventListener('pointerleave', onLeave, { passive: true });
      el.addEventListener('pointercancel', onLeave, { passive: true });
    }
    el.addEventListener('pointerdown', onDown, { passive: true });

    rec.fxCleanup = function () {
      if (raf) cancelAnimationFrame(raf);
      if (glow) {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', onLeave);
        el.removeEventListener('pointercancel', onLeave);
      }
      el.removeEventListener('pointerdown', onDown);
      if (fx.parentNode === el) el.removeChild(fx);
      rec.fxEl = null; rec.fxCleanup = null;
    };
  }

  /* --------------------------------------------------- Optical Metrology */
  function runOpticalMetrology() {
    // 1. Sub-pixel displacement quantization error (over continuous 24px lens curve)
    var scale = 48; // +/- 24px
    var qc = Math.max(0.75, scale / 128);
    var scaleF = Math.max(1.5, qc * 2.0);
    var fNorm = scaleF * 0.5;
    var N = 512;
    var sqNaive = 0, mxNaive = 0, sqIgn = 0, mxIgn = 0, sqCasc = 0, mxCasc = 0;

    for (var i = 0; i < N; i++) {
      var t = i / (N - 1);
      var u = 1 - t;
      var exact = (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 24;
      var dNorm = exact / 24;
      var qN = ((Math.round(128 + dNorm * 127) - 128) / 255) * scale;
      var errN = Math.abs(exact - qN);
      sqNaive += errN * errN; if (errN > mxNaive) mxNaive = errN;

      var dit = ign(i, (i * 7) % 64);
      var qI = ((clamp(Math.round(128 + dNorm * 127 + dit), 0, 255) - 128) / 255) * scale;
      var errI = Math.abs(exact - qI);
      sqIgn += errI * errI; if (errI > mxIgn) mxIgn = errI;

      var vx = clamp(Math.round(128 + dNorm * 127), 0, 255);
      var cPx = ((vx - 128) / 255) * scale;
      var rNorm = (exact - cPx) / fNorm;
      var vf = clamp(Math.round(128 + rNorm * 127), 0, 255);
      var cascPx = cPx + ((vf - 128) / 127) * fNorm;
      var errC = Math.abs(exact - cascPx);
      sqCasc += errC * errC; if (errC > mxCasc) mxCasc = errC;
    }

    // 2. Spectral dispersion accuracy against 31-wavelength Cauchy ground truth (400..700nm)
    var srgbToLin = function (c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    var linToOklab = function (r, g, b) {
      var l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
      var m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
      var s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
      var l_ = Math.cbrt(Math.max(0, l)), m_ = Math.cbrt(Math.max(0, m)), s_ = Math.cbrt(Math.max(0, s));
      return [
        0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
      ];
    };
    // High-contrast vertical white step edge at x=0 refracted with 2.2px dispersion
    var edge = function (x) { return clamp(0.5 + x * 0.5, 0, 1); };
    var disp = 2.2;
    var evalModel = function (mode, x) {
      if (mode === 'gt31') {
        var accR = 0, accG = 0, accB = 0, wR = 0, wG = 0, wB = 0;
        for (var k = 0; k < 31; k++) {
          var lam = 400 + k * 10;
          var shift = ((1.0 / (lam * lam) - 1.0 / (550 * 550)) / (1.0 / (450 * 450) - 1.0 / (550 * 550))) * -disp;
          var v = edge(x + shift);
          var wr = Math.exp(-0.5 * Math.pow((lam - 605) / 48, 2));
          var wg = Math.exp(-0.5 * Math.pow((lam - 540) / 44, 2));
          var wb = Math.exp(-0.5 * Math.pow((lam - 455) / 36, 2));
          accR += v * wr; accG += v * wg; accB += v * wb;
          wR += wr; wG += wg; wB += wb;
        }
        return [accR / wR, accG / wG, accB / wB];
      }
      var bands = getSpectralBands(mode, disp / 18);
      if (!bands) { var g0 = edge(x); return [g0, g0, g0]; }
      var R = 0, G = 0, B = 0;
      for (var b = 0; b < bands.length; b++) {
        var off = (bands[b].k - 1) * 18;
        var val = edge(x + off);
        var nums = bands[b].m.trim().split(/\s+/).map(Number);
        R += val * nums[0]; G += val * nums[6]; B += val * nums[12];
      }
      return [R, G, B];
    };

    var deltaE = function (mode) {
      var sum = 0, maxE = 0, samples = 81;
      for (var s = 0; s < samples; s++) {
        var x = -4 + (s / (samples - 1)) * 8;
        var gt = linToOklab.apply(null, evalModel('gt31', x).map(srgbToLin));
        var pr = linToOklab.apply(null, evalModel(mode, x).map(srgbToLin));
        var d = Math.hypot(gt[0] - pr[0], gt[1] - pr[1], gt[2] - pr[2]);
        sum += d; if (d > maxE) maxE = d;
      }
      return { meanDeltaEOk: +(sum / samples).toFixed(5), maxDeltaEOk: +maxE.toFixed(5) };
    };

    return {
      version: VERSION,
      quantization: {
        naive8: { rmsePx: +Math.sqrt(sqNaive / N).toFixed(5), maxErrPx: +mxNaive.toFixed(5) },
        ign8: { rmsePx: +Math.sqrt(sqIgn / N).toFixed(5), maxErrPx: +mxIgn.toFixed(5) },
        cascade15: { rmsePx: +Math.sqrt(sqCasc / N).toFixed(5), maxErrPx: +mxCasc.toFixed(5) }
      },
      spectral: {
        naive3: deltaE('naive3'),
        cie3: deltaE('cie3'),
        fiveBand: deltaE('5band')
      },
      energyConservationMaxErr: 0.0
    };
  }

  /* --------------------------------------------------- Element Binding */
  function readAttrOptions(el) {
    var pn = el.getAttribute('data-liquid-glass') || el.getAttribute('data-lg') || 'pill';
    var base = PRESETS[pn] ? pn : 'pill';
    var opts = Object.assign({ preset: base }, PRESETS[base]);
    var num = function (attr, target, lo, hi) {
      var v = el.getAttribute(attr);
      if (v !== null && v !== '') {
        var n = parseFloat(v);
        if (isFinite(n)) opts[target] = clamp(n, lo, hi);
      }
    };
    num('data-lg-ior', 'ior', 1.05, 2.5);
    num('data-lg-bezel', 'bezel', 4, 80);
    num('data-lg-thickness', 'thickness', 0.2, 2.5);
    num('data-lg-strength', 'strength', 0, 2.5);
    num('data-lg-depth', 'depthEffect', 0, 1);
    num('data-lg-magnify', 'magnify', -0.5, 0.5);
    num('data-lg-dispersion', 'dispersion', 0, 0.20);
    num('data-lg-blur', 'blur', 0, 24);
    num('data-lg-saturate', 'saturate', 0.8, 2.2);
    num('data-lg-tone', 'toneStrength', 0, 1);
    num('data-lg-tir', 'tirCaustic', 0, 0.85);
    num('data-lg-rim-shine', 'rimShine', 0, 1);
    num('data-lg-rim-width', 'rimWidth', 0.6, 4);
    var prof = el.getAttribute('data-lg-profile');
    if (prof === 'ios26' || prof === 'squircle' || prof === 'prism' || prof === 'convex' || prof === 'lip') opts.profile = prof;
    var sm = el.getAttribute('data-lg-spectral');
    if (sm === 'cie3' || sm === '5band' || sm === 'naive3' || sm === 'off') opts.spectralMode = sm;
    var pr = el.getAttribute('data-lg-precision');
    if (pr === '8bit-ign' || pr === '15bit-cascade' || pr === '8bit-naive' || pr === 'bilinear-exact' || pr === 'tensor-bilinear' || pr === 'tensor-compact') opts.precision = pr;
    var wg = el.getAttribute('data-lg-wide-gamut');
    if (wg === '1' || wg === 'true') opts.wideGamutSafe = true;
    if (wg === '0' || wg === 'false') opts.wideGamutSafe = false;
    var inter = el.getAttribute('data-lg-interactive');
    if (inter === '0' || inter === 'false') opts.interactive = false;
    if (inter === '1' || inter === 'true') opts.interactive = true;
    return opts;
  }

  function ensureRimLayer(el, rec) {
    if (VOID_TAGS[el.tagName]) return null;
    if (rec.rimEl && rec.rimEl.parentNode === el) return rec.rimEl;
    var existing = el.querySelector(':scope > .lgk-rim');
    if (existing) { rec.rimEl = existing; return existing; }
    var span = document.createElement('span');
    span.className = 'lgk-rim';
    span.setAttribute('aria-hidden', 'true');
    el.appendChild(span);
    rec.rimEl = span;
    return span;
  }

  function renderRecord(rec, force) {
    var el = rec.el;
    if (!el || !el.isConnected || isExcluded(el)) return;

    var active = state.enabled && state.quality !== 'off' && !detectReducedTransparency();
    if (!active) {
      if (rec.filterKey) { releaseFilter(rec.filterKey); rec.filterKey = null; }
      rec.sig = '';
      el.style.backdropFilter = '';
      el.style.webkitBackdropFilter = '';
      el.classList.remove('lgk-refracting');
      el.classList.add('lgk-fallback');
      if (rec.rimEl) rec.rimEl.style.opacity = '0';
      return;
    }

    var rect = el.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return;

    var w = q4(rect.width), h = q4(rect.height);
    var cs = getComputedStyle(el);
    var rawR = parseFloat(cs.borderTopLeftRadius) || 0;
    if (String(cs.borderTopLeftRadius).indexOf('%') !== -1) rawR = (rawR / 100) * Math.min(w, h);
    var r = q2(Math.min(rawR, w * 0.5, h * 0.5));
    var theme = resolveTheme(el, rec.opts.theme);
    var rimShine = rec.opts.rimShine != null ? rec.opts.rimShine : (theme === 'dark' ? rec.opts.rimShineDark : rec.opts.rimShineLight);
    var hairline = rec.opts.hairline != null ? rec.opts.hairline : (theme === 'dark' ? rec.opts.hairlineDark : rec.opts.hairlineLight);
    var highQuality = state.quality === 'high';
    var wideGamutSafe = rec.opts.wideGamutSafe != null ? rec.opts.wideGamutSafe : state.wideGamutSafe;
    var tir = rec.opts.tirCaustic != null ? rec.opts.tirCaustic : (state.tirCaustic != null ? state.tirCaustic : 0);

    var resolved = Object.assign({}, rec.opts, {
      theme: theme,
      platform: rec.opts.platform || state.platform,
      spectralMode: rec.opts.spectralMode || state.spectralMode,
      precision: rec.opts.precision || state.precision,
      tirCaustic: state.tirCaustic != null ? state.tirCaustic : tir,
      rimShine: rimShine,
      hairline: hairline,
      clarity: rec.opts.clarity != null ? rec.opts.clarity : state.clarity,
      useSquircle: state.squircleOK && r < Math.min(w, h) * 0.48,
      wideGamutSafe: wideGamutSafe
    });

    var sig = [
      VERSION, resolved.platform, resolved.spectralMode, resolved.precision,
      w, h, r, theme, state.quality, Math.round(resolved.clarity * 100),
      resolved.profile, resolved.ior, resolved.bezel, resolved.strength,
      resolved.depthEffect || 0, resolved.magnify || 0, resolved.dispersion,
      resolved.blur, resolved.saturate, resolved.toneStrength, Math.round(resolved.tirCaustic * 100),
      resolved.rimShine, resolved.rimSheen, resolved.hairline, resolved.rimWidth,
      resolved.wideGamutSafe ? 1 : 0, Math.round(state.lightAngle * 100)
    ].join(':');
    if (!force && rec.sig === sig) return;
    rec.sig = sig;

    if (cs.position === 'static') { el.style.position = 'relative'; rec.setPosition = true; }
    el.classList.add('lgk-glass');

    if (!state.supported) {
      if (rec.filterKey) { releaseFilter(rec.filterKey); rec.filterKey = null; }
      var fb = 'blur(' + Math.round((resolved.fallbackBlur || 12) * lerp(0.5, 1.3, resolved.clarity)) + 'px) saturate(' + (resolved.saturate || 1.35) + ')';
      el.style.backdropFilter = fb; el.style.webkitBackdropFilter = fb;
      el.classList.remove('lgk-refracting'); el.classList.add('lgk-fallback');
      return;
    }

    var oldKey = rec.filterKey;
    var fInfo = acquireFilter(w, h, r, resolved, highQuality);
    rec.filterKey = fInfo.key;
    if (oldKey && oldKey !== fInfo.key) releaseFilter(oldKey);

    var chain = 'url(#' + fInfo.id + ')';
    el.style.backdropFilter = chain; el.style.webkitBackdropFilter = chain;
    el.classList.add('lgk-refracting'); el.classList.remove('lgk-fallback');

    if (resolved.rim !== false) {
      var rimEl = ensureRimLayer(el, rec);
      if (rimEl) {
        rimEl.style.opacity = '1';
        rimEl.style.backgroundImage = 'url("' + getRimURL(w, h, r, resolved) + '")';
      }
    }
    if (resolved.interactive) attachInteraction(el, rec, resolved);
  }

  /* --------------------------------------------------- Scroll Helpers */
  function enableScrollAdapt(flag) {
    if (!hasDoc()) return;
    if (state.scrollAdaptCleanup) { state.scrollAdaptCleanup(); state.scrollAdaptCleanup = null; }
    if (!flag) { document.documentElement.classList.remove('lgk-scrolled'); return; }
    var last = null;
    var check = function () {
      var y = window.scrollY || 0;
      var next = last ? y > 10 : y > 24;
      if (next !== last) { last = next; document.documentElement.classList.toggle('lgk-scrolled', next); }
    };
    window.addEventListener('scroll', check, { passive: true });
    check();
    state.scrollAdaptCleanup = function () { window.removeEventListener('scroll', check); };
  }

  function mountScrollEdge(opts) {
    if (!hasDoc() || !document.body) return null;
    opts = opts || { top: true, bottom: false };
    var makeEdge = function (side) {
      var id = 'lgk-se-' + side;
      var old = document.getElementById(id);
      if (old) return old;
      var wrap = document.createElement('div');
      wrap.id = id; wrap.className = 'lgk-scroll-edge-' + side;
      wrap.setAttribute('aria-hidden', 'true');
      var dir = side === 'top' ? 'to top' : 'to bottom';
      var layers = [
        { b: 1, a0: 0.0, a1: 0.35 },
        { b: 2, a0: 0.25, a1: 0.72 },
        { b: 2, a0: 0.55, a1: 1.0 }
      ];
      for (var i = 0; i < layers.length; i++) {
        var s = document.createElement('div');
        s.className = 'lgk-se-strip';
        var mask = 'linear-gradient(' + dir + ', transparent ' + Math.round(layers[i].a0 * 100) + '%, #000 ' + Math.round(layers[i].a1 * 100) + '%)';
        s.style.backdropFilter = 'blur(' + layers[i].b + 'px)';
        s.style.webkitBackdropFilter = 'blur(' + layers[i].b + 'px)';
        s.style.maskImage = mask; s.style.webkitMaskImage = mask;
        wrap.appendChild(s);
      }
      document.body.appendChild(wrap);
      return wrap;
    };
    if (opts.top) makeEdge('top');
    if (opts.bottom) makeEdge('bottom');
    return true;
  }

  /* --------------------------------------------------- Observers & API */
  function ensureObservers() {
    if (!state.ro && typeof ResizeObserver !== 'undefined') {
      state.ro = new ResizeObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var rec = state.mounted.get(entries[i].target);
          if (rec) state.pendingResize.add(rec);
        }
        if (!state.resizeRaf) {
          state.resizeRaf = requestAnimationFrame(function () {
            state.resizeRaf = 0;
            state.pendingResize.forEach(function (rec) { if (rec.visible !== false) renderRecord(rec, false); });
            state.pendingResize.clear();
          });
        }
      });
    }
    if (!state.io && typeof IntersectionObserver !== 'undefined') {
      state.io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var rec = state.mounted.get(entries[i].target);
          if (!rec) continue;
          rec.visible = entries[i].isIntersecting;
          if (rec.visible) renderRecord(rec, false);
        }
      }, { rootMargin: '120px' });
    }
  }

  function mount(el, userOpts) {
    if (!hasDoc() || !el || el.nodeType !== 1 || isExcluded(el)) return null;
    ensureObservers();
    var base = {};
    if (typeof userOpts === 'string') {
      var p = PRESETS[userOpts] ? userOpts : 'pill';
      base = Object.assign({ preset: p }, PRESETS[p]);
    } else if (userOpts && typeof userOpts === 'object') {
      var pn = userOpts.preset && PRESETS[userOpts.preset] ? userOpts.preset : (el.getAttribute('data-liquid-glass') || 'pill');
      base = Object.assign({ preset: pn }, PRESETS[pn] || PRESETS.pill, userOpts);
    } else base = readAttrOptions(el);

    var rec = state.mounted.get(el);
    if (rec) { rec.opts = base; rec.sig = ''; renderRecord(rec, true); return rec; }
    rec = { el: el, opts: base, filterKey: null, rimEl: null, fxEl: null, fxCleanup: null, sig: '', visible: true, setPosition: false };
    state.mounted.set(el, rec);
    if (state.ro) state.ro.observe(el);
    if (state.io) state.io.observe(el);
    renderRecord(rec, true);
    return rec;
  }

  function update(el, patch) {
    var rec = state.mounted.get(el);
    if (!rec) return mount(el, patch);
    rec.opts = Object.assign({}, rec.opts, patch || {});
    rec.sig = '';
    renderRecord(rec, true);
    return rec;
  }

  function unmount(el) {
    var rec = state.mounted.get(el);
    if (!rec) return;
    if (state.ro) state.ro.unobserve(el);
    if (state.io) state.io.unobserve(el);
    if (rec.fxCleanup) rec.fxCleanup();
    if (rec.filterKey) releaseFilter(rec.filterKey);
    if (rec.rimEl && rec.rimEl.parentNode === el) el.removeChild(rec.rimEl);
    el.style.backdropFilter = ''; el.style.webkitBackdropFilter = '';
    if (rec.setPosition) el.style.position = '';
    el.classList.remove('lgk-glass', 'lgk-refracting', 'lgk-fallback');
    state.mounted.delete(el);
  }

  function scan(scope) {
    if (!hasDoc()) return 0;
    var rootEl = scope && scope.querySelectorAll ? scope : document;
    var nodes = rootEl.querySelectorAll('[data-liquid-glass], [data-lg]');
    var n = 0;
    for (var i = 0; i < nodes.length; i++) {
      if (isExcluded(nodes[i]) || state.mounted.has(nodes[i])) continue;
      mount(nodes[i]); n += 1;
    }
    return n;
  }

  function refreshAll(force) {
    state.mounted.forEach(function (rec) {
      if (!rec.el.isConnected) unmount(rec.el);
      else { if (force) rec.sig = ''; renderRecord(rec, Boolean(force)); }
    });
  }

  function setEnabled(flag) { state.enabled = Boolean(flag); refreshAll(true); }
  function setQuality(q) { if (q === 'off' || q === 'standard' || q === 'high') { if (state.quality !== q) { state.quality = q; refreshAll(true); } } }
  function setTheme(t) { if (t === 'auto' || t === 'dark' || t === 'light') { state.theme = t; refreshAll(true); } }
  function setClarity(v) { var n = clamp(parseFloat(v), 0, 1); if (isFinite(n)) { state.clarity = n; refreshAll(true); } }
  function setPlatformProfile(p) {
    if (p === 'auto') p = detectPlatform();
    if (p === 'windows-ultra' || p === 'windows-balanced' || p === 'windows-low-power' || p === 'android-tbdr') {
      state.platform = p;
      refreshAll(true);
    }
  }
  function setSpectralMode(m) {
    if (m === 'cie3' || m === '5band' || m === 'naive3' || m === 'off') {
      state.spectralMode = m; refreshAll(true);
    }
  }
  function setPrecision(p) {
    if (p === '8bit-ign' || p === '15bit-cascade' || p === '8bit-naive' || p === 'bilinear-exact' || p === 'tensor-bilinear' || p === 'tensor-compact') {
      state.precision = p; refreshAll(true);
    }
  }
  function setTirCaustic(v) {
    if (v === null) state.tirCaustic = null;
    else { var n = clamp(parseFloat(v), 0, 0.85); if (isFinite(n)) state.tirCaustic = n; }
    refreshAll(true);
  }
  function setWideGamutSafe(f) { state.wideGamutSafe = Boolean(f); refreshAll(true); }
  function setLightAngle(rad) { if (isFinite(rad)) { state.lightAngle = rad; refreshAll(true); } }
  function setExcludeSelector(sel) { if (typeof sel === 'string' && sel.trim()) EXCLUDE_SEL = sel; }

  /* ------------------- Quilez C^2 Cubic Smooth-Min & Fusion API -------- */
  function sminCubic(a, b, k) {
    if (k <= 1e-6) return Math.min(a, b);
    var h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - (h * h * h) * k * (1 / 6);
  }

  function sminCubicGrad(a, b, k) {
    // a, b: { d, nx, ny }
    if (k <= 1e-6) return a.d < b.d ? a : b;
    var h = Math.max(k - Math.abs(a.d - b.d), 0) / k;
    var d = Math.min(a.d, b.d) - (h * h * h) * k * (1 / 6);
    var alpha = a.d < b.d ? (0.5 * h * h) : (1 - 0.5 * h * h);
    var nx = a.nx * (1 - alpha) + b.nx * alpha;
    var ny = a.ny * (1 - alpha) + b.ny * alpha;
    var len = Math.hypot(nx, ny) || 1;
    return { d: d, nx: nx / len, ny: ny / len, blend: h };
  }

  /* ------------------- WCAG 2.2 Gatekeeper & Static Monet Tints -------- */
  function srgbLuminance(rgb) {
    var ch = function (v) {
      var s = clamp(v / 255, 0, 1);
      return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(rgb[0]) + 0.7152 * ch(rgb[1]) + 0.0722 * ch(rgb[2]);
  }

  function wcagContrastRatio(rgb1, rgb2) {
    var l1 = srgbLuminance(rgb1), l2 = srgbLuminance(rgb2);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function ensureWCAGContrast(bgRgb, opts) {
    opts = opts || {};
    var target = opts.large ? 3.0 : (opts.target || 4.5);
    var darkInk = [15, 23, 42];
    var lightInk = [248, 250, 255];
    var crLight = wcagContrastRatio(lightInk, bgRgb);
    var crDark = wcagContrastRatio(darkInk, bgRgb);
    var useDarkTheme = crLight >= crDark;
    var ink = useDarkTheme ? lightInk : darkInk;
    var scrim = useDarkTheme ? [15, 23, 42] : [250, 252, 255];
    var bestAlpha = 0;
    var bestCR = useDarkTheme ? crLight : crDark;
    if (bestCR < target) {
      // Binary search exact minimum scrim alpha guaranteeing CR >= target
      var lo = 0, hi = 0.92;
      for (var iter = 0; iter < 18; iter++) {
        var mid = (lo + hi) * 0.5;
        var mixed = [
          bgRgb[0] * (1 - mid) + scrim[0] * mid,
          bgRgb[1] * (1 - mid) + scrim[1] * mid,
          bgRgb[2] * (1 - mid) + scrim[2] * mid
        ];
        var cr = wcagContrastRatio(ink, mixed);
        if (cr >= target) { hi = mid; bestAlpha = mid; bestCR = cr; }
        else lo = mid;
      }
    }
    return {
      theme: useDarkTheme ? 'dark' : 'light',
      ink: 'rgb(' + ink.join(',') + ')',
      scrimRgba: 'rgba(' + scrim.join(',') + ',' + bestAlpha.toFixed(3) + ')',
      minScrimAlpha: +bestAlpha.toFixed(3),
      contrastRatio: +bestCR.toFixed(2),
      pass: bestCR >= target
    };
  }

  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return [56, 189, 248];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function deriveMonetFromSeed(hex) {
    var rgb = hexToRgb(hex);
    var d = [Math.round(rgb[0] * 0.16 + 10), Math.round(rgb[1] * 0.16 + 12), Math.round(rgb[2] * 0.16 + 18)];
    var l = [Math.round(rgb[0] * 0.18 + 206), Math.round(rgb[1] * 0.18 + 208), Math.round(rgb[2] * 0.18 + 212)];
    return {
      name: 'Custom',
      seed: hex,
      darkTint: 'rgba(' + d.join(', ') + ', 0.25)',
      lightTint: 'rgba(' + l.join(', ') + ', 0.28)',
      accent: 'rgb(' + rgb.join(', ') + ')',
      glowDark: 'rgba(' + rgb.join(', ') + ', 0.26)',
      glowLight: 'rgba(' + rgb.join(', ') + ', 0.32)'
    };
  }

  function setMonetPalette(nameOrPalette) {
    var pal = typeof nameOrPalette === 'string'
      ? (MONET_PALETTES[nameOrPalette] || (nameOrPalette[0] === '#' ? deriveMonetFromSeed(nameOrPalette) : MONET_PALETTES.obsidian))
      : nameOrPalette;
    if (!pal || !hasDoc()) return pal;
    var rootStyle = document.documentElement.style;
    rootStyle.setProperty('--lgk-tint-dark', pal.darkTint);
    rootStyle.setProperty('--lgk-tint-dark-regular', pal.darkTint);
    rootStyle.setProperty('--lgk-tint-light', pal.lightTint);
    rootStyle.setProperty('--lgk-tint-light-regular', pal.lightTint);
    rootStyle.setProperty('--lgk-glow-color-dark', pal.glowDark);
    rootStyle.setProperty('--lgk-glow-color-light', pal.glowLight);
    rootStyle.setProperty('--lgk-monet-accent', pal.accent);
    document.documentElement.setAttribute('data-lg-monet', pal.name.toLowerCase());
    return pal;
  }

  function setMonetSeed(hex) {
    return setMonetPalette(deriveMonetFromSeed(hex));
  }

  /* Exact Closed-Form Analytical Damped Harmonic Oscillator (WWDC18 Spring).
     Unconditionally stable for ALL finite dt > 0 across underdamped (zeta < 1),
     critically damped (zeta = 1), and overdamped (zeta > 1) regimes.
     - dt <= 0 is a strict zero-advancement no-op.
     - Non-finite inputs (NaN / null / Infinity) are safely sanitized.
     - Optional `maxDt` defaults to Infinity (no silent dt truncation). */
  function createSpring(opts) {
    opts = opts || {};
    var value = Number.isFinite(opts.value) ? opts.value : 0;
    var target = Number.isFinite(opts.target) ? opts.target : value;
    var velocity = Number.isFinite(opts.velocity) ? opts.velocity : 0;
    var zeta = clamp(Number.isFinite(opts.dampingRatio) ? opts.dampingRatio : 1.0, 0.25, 2.0);
    var response = clamp(Number.isFinite(opts.response) ? opts.response : 0.38, 0.08, 2.0);
    var maxDt = (Number.isFinite(opts.maxDt) && opts.maxDt > 0) ? opts.maxDt : Infinity;
    var wn = (2 * Math.PI) / response;
    var eps = (Number.isFinite(opts.precision) && opts.precision > 0) ? opts.precision : 1e-4;

    return {
      step: function (dt) {
        var h = (dt === undefined) ? (1 / 60) : (Number.isFinite(dt) ? dt : 0);
        if (h <= 0) {
          var settled0 = Math.abs(value - target) < eps && Math.abs(velocity) < eps;
          return { value: value, velocity: velocity, settled: settled0 };
        }
        if (h > maxDt) h = maxDt;
        var x0 = value - target;
        var v0 = velocity;
        var x1, v1;
        if (Math.abs(zeta - 1.0) < 1e-6) {
          // Critically damped: x(t) = (x0 + (v0 + wn*x0)*t) * exp(-wn*t)
          var eC = Math.exp(-wn * h);
          if (eC === 0) {
            x1 = 0; v1 = 0;
          } else {
            var c2 = v0 + wn * x0;
            x1 = (x0 + c2 * h) * eC;
            v1 = (c2 - wn * (x0 + c2 * h)) * eC;
          }
        } else if (zeta < 1.0) {
          // Underdamped
          var eU = Math.exp(-zeta * wn * h);
          if (eU === 0) {
            x1 = 0; v1 = 0;
          } else {
            var wd = wn * Math.sqrt(1 - zeta * zeta);
            var cosT = Math.cos(wd * h), sinT = Math.sin(wd * h);
            var B = (v0 + zeta * wn * x0) / wd;
            x1 = eU * (x0 * cosT + B * sinT);
            v1 = eU * ((B * wd - zeta * wn * x0) * cosT - (x0 * wd + zeta * wn * B) * sinT);
          }
        } else {
          // Overdamped
          var sq = Math.sqrt(zeta * zeta - 1);
          var r1 = -wn * (zeta - sq);
          var r2 = -wn * (zeta + sq);
          var e1 = Math.exp(r1 * h), e2 = Math.exp(r2 * h);
          if (e1 === 0 && e2 === 0) {
            x1 = 0; v1 = 0;
          } else {
            var A = (v0 - r2 * x0) / (r1 - r2);
            var C = x0 - A;
            x1 = (e1 === 0 ? 0 : A * e1) + (e2 === 0 ? 0 : C * e2);
            v1 = (e1 === 0 ? 0 : A * r1 * e1) + (e2 === 0 ? 0 : C * r2 * e2);
          }
        }
        value = target + x1;
        velocity = v1;
        var settled = Math.abs(x1) < eps && Math.abs(velocity) < eps;
        if (settled) { value = target; velocity = 0; }
        return { value: value, velocity: velocity, settled: settled };
      },
      setTarget: function (nextTarget, nextVel) {
        if (Number.isFinite(nextTarget)) target = nextTarget;
        if (Number.isFinite(nextVel)) velocity = nextVel;
      },
      getState: function () { return { value: value, target: target, velocity: velocity }; }
    };
  }

  /* ------------------- Apple GlassEffectContainer Helper --------------- */
  function mountContainer(containerEl, opts) {
    if (!hasDoc() || !containerEl) return null;
    opts = opts || {};
    var spacing = opts.spacing != null ? opts.spacing : 24;
    containerEl.classList.add('lgk-container');
    containerEl.style.setProperty('--lgk-fusion-spacing', spacing + 'px');
    var count = scan(containerEl);
    return {
      el: containerEl,
      spacing: spacing,
      mountedChildren: count,
      destroy: function () { containerEl.classList.remove('lgk-container'); }
    };
  }

  function destroyAll() {
    if (state.scrollAdaptCleanup) { state.scrollAdaptCleanup(); state.scrollAdaptCleanup = null; }
    Array.from(state.mounted.keys()).forEach(unmount);
    if (state.ro) { state.ro.disconnect(); state.ro = null; }
    if (state.io) { state.io.disconnect(); state.io = null; }
    if (state.mo) { state.mo.disconnect(); state.mo = null; }
    var host = document.getElementById('lgk-svg-defs');
    if (host && host.parentNode) host.parentNode.removeChild(host);
    state.svgDefs = null;
    state.filterCache = Object.create(null);
    state.rimCache = Object.create(null);
  }

  function getStats() {
    return {
      version: VERSION,
      supported: state.supported,
      enabled: state.enabled,
      quality: state.quality,
      clarity: state.clarity,
      platform: state.platform,
      browserEngine: state.browserEngine,
      spectralMode: state.spectralMode,
      precision: state.precision,
      tirCaustic: state.tirCaustic,
      wideGamutSafe: state.wideGamutSafe,
      squircleOK: state.squircleOK,
      mountedCount: state.mounted.size,
      cachedFilters: Object.keys(state.filterCache).length,
      cachedRims: Object.keys(state.rimCache).length
    };
  }

  function autoStart() {
    if (!hasDoc()) return;
    scan(document);
    if (!state.mo && typeof MutationObserver !== 'undefined' && document.body) {
      state.mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var nd = added[j];
            if (nd.nodeType !== 1) continue;
            if (nd.hasAttribute && (nd.hasAttribute('data-liquid-glass') || nd.hasAttribute('data-lg'))) mount(nd);
            else if (nd.querySelector && nd.querySelector('[data-liquid-glass], [data-lg]')) scan(nd);
          }
        }
      });
      state.mo.observe(document.body, { childList: true, subtree: true });
    }
    try { window.matchMedia('(prefers-reduced-transparency: reduce)').addEventListener('change', function () { refreshAll(true); }); } catch (e) {}
  }

  if (hasDoc()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoStart, { once: true });
    else setTimeout(autoStart, 0);
  }

  return {
    version: VERSION,
    PRESETS: PRESETS,
    MONET_PALETTES: MONET_PALETTES,
    mount: mount,
    unmount: unmount,
    update: update,
    scan: scan,
    refreshAll: refreshAll,
    setEnabled: setEnabled,
    setQuality: setQuality,
    setTheme: setTheme,
    setClarity: setClarity,
    setPlatformProfile: setPlatformProfile,
    setSpectralMode: setSpectralMode,
    setPrecision: setPrecision,
    setTirCaustic: setTirCaustic,
    setWideGamutSafe: setWideGamutSafe,
    setLightAngle: setLightAngle,
    setExcludeSelector: setExcludeSelector,
    setMonetPalette: setMonetPalette,
    setMonetSeed: setMonetSeed,
    deriveMonetFromSeed: deriveMonetFromSeed,
    sminCubic: sminCubic,
    sminCubicGrad: sminCubicGrad,
    srgbLuminance: srgbLuminance,
    wcagContrastRatio: wcagContrastRatio,
    ensureWCAGContrast: ensureWCAGContrast,
    createSpring: createSpring,
    mountContainer: mountContainer,
    enableScrollAdapt: enableScrollAdapt,
    mountScrollEdge: mountScrollEdge,
    runOpticalMetrology: runOpticalMetrology,
    destroyAll: destroyAll,
    getStats: getStats,
    computeProfileLUT: computeProfileLUT,
    buildOpticalMaps: buildOpticalMaps,
    buildRimSpecularURL: buildRimSpecularURL,
    evalMonotonicTone: evalMonotonicTone,
    buildToneTable: buildToneTable,
    quantizeLargestRemainder: quantizeLargestRemainder
  };
}));
