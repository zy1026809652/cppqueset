/*!
 * liquid-glass-kit.js v2.0.0 — iOS 26 / iOS 27 Pure Liquid Glass for Windows Chrome & Edge
 *
 * Innovations built on 12 graphics papers + reverse-engineered iOS 26/27 optics:
 *   1. Two-Zone Spatially-Varying SVG Optical Graph: diffused readability core +
 *      razor-sharp refracting bevel composited via anti-aliased bevelMask PNG.
 *   2. Apple Quadratic Luminance Tone Curve via 17-point <feComponentTransfer>
 *      modulated by the global iOS 27 Clarity slider (0 = Ultra-Clear, 1 = Tinted).
 *   3. 5-Band Energy-Conserving Spectral Dispersion (R/Y/G/C/B, exact unit sums &
 *      exact alpha=1 preservation via arithmetic composite).
 *   4. 3D-Vaulted SDF profiles: 'ios26' (circleMap + 1.5*r normal smoothing + depthEffect),
 *      'squircle' (Snell-Descartes), 'prism' (compact tanh rim), 'convex', 'lip'.
 *   5. 4-Component iOS 27 Rim Specular overlay (shine + caustic sheen + darkened outer
 *      hairline + inner wall-thickness shadow) painted crisp ABOVE the blur.
 *   6. Zero-Reflow GPU Pointer Light-Pool & Click Ripple (.lgk-fx child layer,
 *      transform: translate3d + opacity only, never invalidates backdrop-filter).
 *   7. Scroll-aware adaptive state (html.lgk-scrolled) & ScrollEdgeEffect helper.
 *   8. Display P3 / HDR wide-gamut safe grayscale dual-map mode + strict sRGB filters.
 *
 * Zero external dependencies. MIT License.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LiquidGlassKit = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '2.0.0';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var EXCLUDE_SEL = '.pane-work, .CodeMirror, .cm-editor, #cqFocusPanel, [data-lg-ignore]';
  var VOID_TAGS = { INPUT: 1, IMG: 1, BR: 1, HR: 1, CANVAS: 1, SVG: 1, VIDEO: 1, AUDIO: 1, SELECT: 1, TEXTAREA: 1 };
  var PRISM_TANH_NORM = Math.tanh(2.6);

  var PRESETS = {
    pill: {
      profile: 'ios26',
      ior: 1.54,
      bezel: 15,
      thickness: 1.15,
      strength: 1.0,
      depthEffect: 0.14,
      dispersion: 0.042,
      blur: 1.8,
      saturate: 1.48,
      toneStrength: 0.36,
      rimShineDark: 0.44,
      rimShineLight: 0.56,
      rimSheen: 0.14,
      hairlineDark: 0.36,
      hairlineLight: 0.28,
      rimWidth: 1.45,
      innerShadow: 0.13,
      mapBlur: 0.9,
      interactive: true,
      fallbackBlur: 12
    },
    clear: {
      profile: 'ios26',
      ior: 1.56,
      bezel: 17,
      thickness: 1.22,
      strength: 1.05,
      depthEffect: 0.16,
      dispersion: 0.046,
      blur: 0.6,
      saturate: 1.52,
      toneStrength: 0.18,
      rimShineDark: 0.50,
      rimShineLight: 0.62,
      rimSheen: 0.16,
      hairlineDark: 0.34,
      hairlineLight: 0.26,
      rimWidth: 1.5,
      innerShadow: 0.15,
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
      depthEffect: 0.08,
      dispersion: 0.072,
      blur: 0.4,
      saturate: 1.56,
      toneStrength: 0.14,
      rimShineDark: 0.54,
      rimShineLight: 0.66,
      rimSheen: 0.18,
      hairlineDark: 0.38,
      hairlineLight: 0.30,
      rimWidth: 1.4,
      innerShadow: 0.15,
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
      depthEffect: 0.08,
      dispersion: 0.032,
      blur: 8.5,
      saturate: 1.32,
      toneStrength: 0.85,
      rimShineDark: 0.34,
      rimShineLight: 0.44,
      rimSheen: 0.11,
      hairlineDark: 0.40,
      hairlineLight: 0.32,
      rimWidth: 1.35,
      innerShadow: 0.11,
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
      depthEffect: 0.12,
      dispersion: 0.038,
      blur: 6.0,
      saturate: 1.38,
      toneStrength: 0.68,
      rimShineDark: 0.42,
      rimShineLight: 0.54,
      rimSheen: 0.13,
      hairlineDark: 0.42,
      hairlineLight: 0.30,
      rimWidth: 1.45,
      innerShadow: 0.13,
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
      depthEffect: 0.04,
      dispersion: 0.026,
      blur: 8.0,
      saturate: 1.28,
      toneStrength: 0.78,
      rimShineDark: 0.30,
      rimShineLight: 0.40,
      rimSheen: 0.10,
      hairlineDark: 0.40,
      hairlineLight: 0.30,
      rimWidth: 1.25,
      innerShadow: 0.10,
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
      dispersion: 0.034,
      blur: 0.25,
      saturate: 1.46,
      toneStrength: 0.08,
      rimShineDark: 0.56,
      rimShineLight: 0.68,
      rimSheen: 0.20,
      hairlineDark: 0.32,
      hairlineLight: 0.28,
      rimWidth: 1.6,
      innerShadow: 0.16,
      mapBlur: 0.95,
      interactive: true,
      fallbackBlur: 6
    },
    card: {
      profile: 'ios26',
      ior: 1.49,
      bezel: 16,
      thickness: 1.0,
      strength: 0.88,
      depthEffect: 0.04,
      dispersion: 0.028,
      blur: 9.5,
      saturate: 1.28,
      toneStrength: 0.82,
      rimShineDark: 0.32,
      rimShineLight: 0.42,
      rimSheen: 0.10,
      hairlineDark: 0.42,
      hairlineLight: 0.32,
      rimWidth: 1.35,
      innerShadow: 0.11,
      mapBlur: 1.1,
      interactive: false,
      fallbackBlur: 14
    }
  };

  /* --------------------------------------------------------- Environment */
  function hasDoc() { return typeof window !== 'undefined' && typeof document !== 'undefined'; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function q4(v) { return Math.max(4, Math.round(v / 4) * 4); }
  function q2(v) { return Math.max(0, Math.round(v / 2) * 2); }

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
    quality: 'high',       // 'off' | 'standard' | 'high'
    theme: 'auto',         // 'auto' | 'dark' | 'light'
    clarity: 0.42,         // iOS 27 global slider: 0 = ultra-clear, 0.42 = balanced, 1 = tinted frost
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
  // Apple/Kyant0 circleMap, Snell squircle, compactPrismBend, convex, lip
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
      // Reverse-engineered Apple / Kyant0 circleMap: 1 - sqrt(1 - u^2)
      for (var i = 0; i < n; i++) {
        var t = i / (n - 1);
        var u = 1 - t;
        var b = 1 - Math.sqrt(Math.max(0, 1 - u * u));
        // Gentle C1 taper near inner bezel edge so transition to flat core has zero seam
        var fade = t > 0.82 ? (1 - t) / 0.18 : 1;
        fade = fade * fade * (3 - 2 * fade);
        lut[i] = clamp(b * fade, 0, 1);
      }
      return { lut: lut, maxDisp: 1 };
    }

    if (profile === 'prism') {
      // bilibili-margin compactPrismBend: concentrates bending in tight outer ~4-8px lip
      for (var j = 0; j < n; j++) {
        var tp = j / (n - 1);
        var up = 1 - tp;
        lut[j] = clamp(Math.tanh(2.6 * up * up * up) / PRISM_TANH_NORM, 0, 1);
      }
      return { lut: lut, maxDisp: 1 };
    }

    // Physical 1D Snell-Descartes raytrace over convex squircle / convex / lip heightfield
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
      var a1 = Math.asin(clamp(sinT1, -0.999, 0.999));
      var a2 = Math.asin(sinT2);
      var disp = (bodyH + bezelH * heightAt(ts, profile)) * Math.tan(a1 - a2);
      var fd = ts > 0.85 ? (1 - ts) / 0.15 : 1;
      fd = fd * fd * (3 - 2 * fd);
      disp *= fd;
      raw[k] = disp;
      if (Math.abs(disp) > maxAbs) maxAbs = Math.abs(disp);
    }
    var inv = maxAbs > 1e-6 ? 1 / maxAbs : 0;
    for (var m = 0; m < n; m++) lut[m] = clamp(raw[m] * inv, -1, 1);
    return { lut: lut, maxDisp: maxAbs };
  }

  /* Apple / unzoid quadratic luminance tone curve -> 17-point SVG tableValues */
  function buildToneTable(theme, toneWeight) {
    var w = clamp(toneWeight, 0, 1);
    var dark = theme === 'dark';
    var gamma = dark ? 0.80 : 1.40;
    var lift = dark ? 30 / 255 : 128 / 255;
    var gain = dark ? 0.68 : 0.55;
    var curve = dark ? 0.36 : 0.06;
    var vals = [];
    for (var i = 0; i <= 16; i++) {
      var x = i / 16;
      var L = Math.pow(x, gamma);
      var mapped = clamp(lift + L * (gain - curve * L), 0, 1);
      vals.push(lerp(x, mapped, w).toFixed(4));
    }
    return vals.join(' ');
  }

  /* Gradient-corrected superellipse / rounded-rect SDF */
  function roundedRectField(x, y, hw, hh, r, exp) {
    var qx = Math.abs(x) - hw + r;
    var qy = Math.abs(y) - hh + r;
    var sx = x < 0 ? -1 : 1;
    var sy = y < 0 ? -1 : 1;

    if (qx > 0 && qy > 0 && r > 0.5) {
      if (exp && exp > 2.05) {
        var most = qx > qy ? qx : qy;
        var ax = qx / most;
        var ay = qy / most;
        var level = most * Math.pow(Math.pow(ax, exp) + Math.pow(ay, exp), 1 / exp);
        var gx = Math.pow(ax, exp - 1);
        var gy = Math.pow(ay, exp - 1);
        var gl = Math.hypot(gx, gy) || 1;
        var slope = gl / Math.pow(level / most, exp - 1);
        var depth = r - level;
        var eased = depth > 0 ? slope + ((1 - slope) * depth) / r : slope;
        return { d: -Math.min(r, depth / Math.max(eased, 0.25)), nx: (gx / gl) * sx, ny: (gy / gl) * sy };
      }
      var len = Math.hypot(qx, qy) || 1;
      return { d: len - r, nx: (qx / len) * sx, ny: (qy / len) * sy };
    }
    if (qx > qy) return { d: qx - r, nx: sx, ny: 0 };
    return { d: qy - r, nx: 0, ny: sy };
  }

  /* --------------------------------------------------- Map Generators */
  function getMapScale(w, h) {
    var maxSide = Math.max(w, h);
    if (maxSide <= 280) return 1;
    if (maxSide <= 560) return 0.72;
    if (maxSide <= 1024) return 0.48;
    return Math.max(0.26, 360 / maxSide);
  }

  function buildOpticalMaps(w, h, r, opts) {
    var ms = getMapScale(w, h);
    var mw = Math.max(16, Math.round(w * ms));
    var mh = Math.max(16, Math.round(h * ms));
    var mr = Math.min(r * ms, mw * 0.5, mh * 0.5);
    var bezel = clamp(opts.bezel || 16, 4, Math.min(w, h) * 0.45);
    var mBezel = Math.max(2, bezel * ms);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var smoothR = Math.min(mr * 1.5, Math.min(mw, mh) * 0.5);
    var magnify = opts.magnify || 0;
    var depthEffect = opts.depthEffect || 0;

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
    var hw = mw * 0.5;
    var hh = mh * 0.5;

    var c1 = document.createElement('canvas'); c1.width = mw; c1.height = mh;
    var ctx1 = c1.getContext('2d'); var img1 = ctx1.createImageData(mw, mh); var d1 = img1.data;

    var c2, ctx2, img2, d2;
    if (wide) {
      c2 = document.createElement('canvas'); c2.width = mw; c2.height = mh;
      ctx2 = c2.getContext('2d'); img2 = ctx2.createImageData(mw, mh); d2 = img2.data;
    }

    var cM, ctxM, imgM, dM;
    if (needMask) {
      cM = document.createElement('canvas'); cM.width = mw; cM.height = mh;
      ctxM = cM.getContext('2d'); imgM = ctxM.createImageData(mw, mh); dM = imgM.data;
    }

    for (var py = 0; py < mh; py++) {
      var y = py + 0.5 - hh;
      for (var px = 0; px < mw; px++) {
        var x = px + 0.5 - hw;
        var f = roundedRectField(x, y, hw, hh, mr, exp);
        var inside = -f.d;
        var dx = 0;
        var dy = 0;
        var maskA = 0;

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

            // Kyant0 1.5*r smoothed corner normal + subtle radial 3D dome vector
            var fn = smoothR > mr ? roundedRectField(x, y, hw, hh, smoothR, exp) : f;
            var gx = fn.nx;
            var gy = fn.ny;
            if (depthEffect > 0) {
              var cl = Math.hypot(x, y) || 1;
              gx += (x / cl) * depthEffect;
              gy += (y / cl) * depthEffect;
              var gl = Math.hypot(gx, gy) || 1;
              gx /= gl; gy /= gl;
            }
            dx += -gx * mag;
            dy += -gy * mag;

            // Two-Zone crisp outer bevel mask (1.0 along rim, smooth fade across inner 35% of bezel)
            if (needMask) {
              var u = 1 - t;
              var m = u <= 0.0 ? 0 : (u >= 0.45 ? 1 : u / 0.45);
              maskA = m * m * (3 - 2 * m);
            }
          }
        }

        var vx = clamp(Math.round(128 + dx * 127), 0, 255);
        var vy = clamp(Math.round(128 + dy * 127), 0, 255);
        var p = (py * mw + px) * 4;

        if (wide) {
          d1[p] = vx; d1[p + 1] = vx; d1[p + 2] = vx; d1[p + 3] = 255;
          d2[p] = vy; d2[p + 1] = vy; d2[p + 2] = vy; d2[p + 3] = 255;
        } else {
          d1[p] = vx; d1[p + 1] = vy; d1[p + 2] = 128; d1[p + 3] = 255;
        }
        if (needMask) {
          dM[p] = 255; dM[p + 1] = 255; dM[p + 2] = 255;
          dM[p + 3] = clamp(Math.round(maskA * 255), 0, 255);
        }
      }
    }

    ctx1.putImageData(img1, 0, 0);
    var res = { wide: wide, scale: maxShift * 2, maskUrl: null };
    if (wide) {
      ctx2.putImageData(img2, 0, 0);
      res.urlX = c1.toDataURL('image/png');
      res.urlY = c2.toDataURL('image/png');
    } else {
      res.url = c1.toDataURL('image/png');
    }
    if (needMask) {
      ctxM.putImageData(imgM, 0, 0);
      res.maskUrl = cM.toDataURL('image/png');
    }
    return res;
  }

  /**
   * 4-Component iOS 27 Optical Rim Overlay (O(perimeter)):
   *   1. Directional Fresnel rim specular (shine) with 1.5*r smoothed corner normals
   *   2. Inner sub-surface caustic bevel sheen (sheen)
   *   3. iOS 27 darkened outer hairline (hairline + hairlineCap) for figure-ground pop
   *   4. Inner wall-thickness meniscus shadow (innerShadow)
   */
  function buildRimSpecularURL(w, h, r, opts) {
    var dpr = Math.min((hasDoc() ? window.devicePixelRatio : 1) || 1, 2);
    var maxDim = 1800;
    var scale = Math.min(dpr, maxDim / Math.max(w, h, 1));
    var cw = Math.max(8, Math.round(w * scale));
    var ch = Math.max(8, Math.round(h * scale));
    var cr = Math.min(r * scale, cw * 0.5, ch * 0.5);
    var smoothR = Math.min(cr * 1.5, Math.min(cw, ch) * 0.5);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var rimW = Math.max(1.0, (opts.rimWidth || 1.4) * scale);
    var shine = opts.rimShine != null ? opts.rimShine : 0.42;
    var sheenAmt = opts.rimSheen != null ? opts.rimSheen : 0.12;
    var hairlineAmt = opts.hairline != null ? opts.hairline : 0.34;
    var innerSh = opts.innerShadow != null ? opts.innerShadow : 0.12;
    var dark = opts.theme === 'dark';

    var lx = Math.cos(state.lightAngle);
    var ly = Math.sin(state.lightAngle);

    var canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    var ctx = canvas.getContext('2d');
    var img = ctx.createImageData(cw, ch);
    var data = img.data;

    var hw = cw * 0.5;
    var hh = ch * 0.5;
    var sheenBand = rimW * 6.2 + 2;

    for (var py = 0; py < ch; py++) {
      var y = py + 0.5 - hh;
      var down = hh - Math.abs(y);
      var skipFrom = cw, skipTo = cw;
      if (down > sheenBand) {
        var edgeClear = down < cr ? cr : sheenBand;
        var innerHalf = hw - Math.max(sheenBand, edgeClear);
        if (innerHalf > 1) {
          skipFrom = Math.ceil(hw - innerHalf);
          skipTo = Math.floor(hw + innerHalf);
        }
      }

      for (var px = 0; px < cw; px++) {
        if (px === skipFrom && skipTo > skipFrom) px = skipTo;
        var x = px + 0.5 - hw;
        var f = roundedRectField(x, y, hw, hh, cr, exp);
        var depth = -f.d;
        if (depth < -0.75 || depth > sheenBand) continue;

        var cover = clamp((depth + 0.65) * 1.15, 0, 1);
        var fn = smoothR > cr ? roundedRectField(x, y, hw, hh, smoothR, exp) : f;
        var ndotl = fn.nx * lx + fn.ny * ly;
        var primary = Math.max(0, ndotl);
        var secondary = Math.max(0, -ndotl);
        var dir = 0.12 + 0.88 * Math.pow(primary, 1.35) + 0.50 * Math.pow(secondary, 2.0);
        var localW = rimW * (1 + 0.42 * Math.pow(Math.max(primary, secondary * 0.85), 1.35));

        // Layer 1: Directional Fresnel specular rim
        var along = Math.max(0, depth) / localW;
        var rimA = along < 1 ? shine * dir * Math.pow(1 - along, 1.6) * cover : 0;

        // Layer 2: Soft sub-surface caustic bevel sheen
        var shn = depth >= 0 && depth < sheenBand * 0.72
          ? sheenAmt * (0.28 + 0.72 * Math.max(primary, secondary * 0.9)) * Math.pow(1 - depth / (sheenBand * 0.72), 2.1) * cover
          : 0;

        // Layer 3: iOS 27 darkened outer hairline (crisp figure-ground separation)
        var hair = depth >= -0.45 && depth <= 0.95 * scale
          ? hairlineAmt * (dark ? 0.48 : 0.34) * (1 - 0.35 * primary) * cover
          : 0;

        // Layer 4: Inner wall-thickness meniscus shadow
        var shCenter = localW * 1.65;
        var shDist = Math.abs(depth - shCenter) / Math.max(localW * 1.2, 1);
        var darkRim = shDist < 1 ? innerSh * (1 - shDist * shDist) * (dark ? 1.15 : 0.62) * cover : 0;

        // Composite specular+sheen (cool on bounce side) over dark hairline+meniscus
        var aLight = clamp(rimA + shn * (1 - rimA), 0, 1);
        var aDark = clamp(Math.max(hair, darkRim), 0, 1);
        var outA = aLight + aDark * (1 - aLight);
        if (outA < 0.004) continue;

        var isCool = secondary > primary;
        var hr = isCool ? 206 : 255;
        var hg = isCool ? 232 : 255;
        var hb = 255;
        var dr = dark ? 4 : 18;
        var dg = dark ? 8 : 24;
        var db = dark ? 16 : 38;

        var p = (py * cw + px) * 4;
        var invA = 1 / outA;
        data[p] = clamp(Math.round((hr * aLight + dr * aDark * (1 - aLight)) * invA), 0, 255);
        data[p + 1] = clamp(Math.round((hg * aLight + dg * aDark * (1 - aLight)) * invA), 0, 255);
        data[p + 2] = clamp(Math.round((hb * aLight + db * aDark * (1 - aLight)) * invA), 0, 255);
        data[p + 3] = clamp(Math.round(outA * 255), 0, 255);
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  /* --------------------------------------------------- SVG Filter Graph */
  function ensureSvgDefs() {
    if (state.svgDefs && state.svgDefs.isConnected) return state.svgDefs;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('id', 'lgk-svg-defs');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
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
    var keys = Object.keys(attrs);
    for (var i = 0; i < keys.length; i++) n.setAttribute(keys[i], String(attrs[keys[i]]));
    if (parent) parent.appendChild(n);
    return n;
  }

  function acquireFilter(w, h, r, opts, highQuality) {
    var wide = Boolean(opts.wideGamutSafe);
    var disp = highQuality ? clamp(opts.dispersion || 0, 0, 0.20) : 0;
    // Global iOS 27 Clarity slider modulates both diffusion sigma & tone curve weight
    var clarity = clamp(opts.clarity != null ? opts.clarity : state.clarity, 0, 1);
    var effBlur = Math.max(0, (opts.blur != null ? opts.blur : 2) * lerp(0.18, 1.55, clarity));
    var twoZone = effBlur > 1.2 && opts.twoZone !== false;
    var toneWeight = clamp((opts.toneStrength != null ? opts.toneStrength : 0.4) * lerp(0.08, 1.15, clarity), 0, 1);
    var satVal = clamp((opts.saturate || 1.35) * lerp(1.08, 0.94, clarity), 0.9, 2.0);

    var key = [
      VERSION, w, h, r, opts.theme, opts.profile,
      Math.round((opts.ior || 1.52) * 100),
      Math.round((opts.bezel || 16) * 2),
      Math.round((opts.strength || 1) * 100),
      Math.round((opts.depthEffect || 0) * 100),
      Math.round((opts.magnify || 0) * 100),
      Math.round(disp * 1000),
      Math.round(effBlur * 10),
      Math.round(toneWeight * 100),
      Math.round(satVal * 100),
      twoZone ? 1 : 0,
      opts.useSquircle ? 1 : 0,
      wide ? 'P3' : 'SRGB'
    ].join('|');

    var hit = state.filterCache[key];
    if (hit) {
      hit.refCount += 1;
      return { key: key, id: hit.id };
    }

    var id = 'lgk-f-' + (++state.uid);
    var maps = buildOpticalMaps(w, h, r, Object.assign({}, opts, { twoZone: twoZone }));
    var mapBlur = clamp(opts.mapBlur || 0.9, 0, 3);

    var filter = svgEl('filter', {
      id: id,
      x: '0', y: '0', width: w, height: h,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB'
    });

    function addDisp(srcIn, scaleVal, outName) {
      if (maps.wide) {
        var dx = outName + '_x';
        svgEl('feDisplacementMap', { in: srcIn, in2: 'mapX', scale: scaleVal.toFixed(2), xChannelSelector: 'R', yChannelSelector: 'A', result: dx }, filter);
        svgEl('feDisplacementMap', { in: dx, in2: 'mapY', scale: scaleVal.toFixed(2), xChannelSelector: 'A', yChannelSelector: 'R', result: outName }, filter);
      } else {
        svgEl('feDisplacementMap', { in: srcIn, in2: 'map', scale: scaleVal.toFixed(2), xChannelSelector: 'R', yChannelSelector: 'G', result: outName }, filter);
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
      if (mapBlur > 0.05) {
        svgEl('feGaussianBlur', { in: 'rawMap', stdDeviation: mapBlur.toFixed(2), result: 'map' }, filter);
      }
    }

    // Sharp refractive pass (used directly on Zone 2 bezel, and input to Zone 1 core)
    function buildSpectralPass(outName) {
      if (disp <= 0.004) {
        addDisp('SourceGraphic', maps.scale, outName);
        return;
      }
      // Energy-conserving 5-Band Spectral Dispersion (R, Y, G, C, B)
      // CRITICAL Skia premultiplied-alpha rule: EVERY band MUST preserve A=1 (last col=0, row4 col4=1)
      // so Skia never clamps R or B to 0 against alpha=0!
      // Sums strictly to R=1.00, G=1.00, B=1.00 (and A clamps cleanly to 1.00).
      var bands = [
        { k: 1 + disp * 1.15,  m: '0.50 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1 + disp * 0.575, m: '0.50 0 0 0 0  0 0.34 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1.0,              m: '0 0 0 0 0  0 0.32 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { k: 1 - disp * 0.575, m: '0 0 0 0 0  0 0.34 0 0 0  0 0 0.50 0 0  0 0 0 1 0' },
        { k: 1 - disp * 1.15,  m: '0 0 0 0 0  0 0 0 0 0  0 0 0.50 0 0  0 0 0 1 0' }
      ];
      var acc = null;
      for (var i = 0; i < bands.length; i++) {
        var dn = 'spD' + i;
        var cn = 'spC' + i;
        addDisp('SourceGraphic', maps.scale * Math.max(0.25, bands[i].k), dn);
        svgEl('feColorMatrix', { in: dn, type: 'matrix', values: bands[i].m, result: cn }, filter);
        if (i === 0) {
          acc = cn;
        } else {
          var rName = i === bands.length - 1 ? outName : ('spSum' + i);
          svgEl('feComposite', { in: acc, in2: cn, operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0', result: rName }, filter);
          acc = rName;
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

    if (twoZone && maps.maskUrl) {
      // Zone 2: Sharp refractive + 5-band spectral bezel
      buildSpectralPass('sharpRefract');
      // Zone 1: Diffused core + Apple quadratic tone curve + vibrancy
      svgEl('feGaussianBlur', {
        in: 'sharpRefract',
        stdDeviation: (effBlur * 0.5).toFixed(2),
        edgeMode: 'duplicate',
        result: 'coreBlur'
      }, filter);
      appendToneAndSat('coreBlur', 'coreFinal');
      // Composite razor-sharp refractive bezel strictly onto outer rim OVER diffused core!
      svgEl('feImage', {
        href: maps.maskUrl,
        x: '0', y: '0', width: w, height: h,
        preserveAspectRatio: 'none',
        result: 'bezelMask'
      }, filter);
      svgEl('feComposite', { in: 'sharpRefract', in2: 'bezelMask', operator: 'in', result: 'sharpBezel' }, filter);
      svgEl('feComposite', { in: 'sharpBezel', in2: 'coreFinal', operator: 'over', result: 'finalOut' }, filter);
    } else {
      // Ultra-clear single zone (pill / clear / prism / lens)
      buildSpectralPass('sharpRefract');
      var cur = 'sharpRefract';
      if (effBlur > 0.15) {
        svgEl('feGaussianBlur', { in: cur, stdDeviation: (effBlur * 0.5).toFixed(2), edgeMode: 'duplicate', result: 'softRefract' }, filter);
        cur = 'softRefract';
      }
      appendToneAndSat(cur, 'finalOut');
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
      VERSION, w, h, r, dprKey, opts.theme,
      Math.round((opts.rimShine || 0.42) * 100),
      Math.round((opts.rimSheen || 0.12) * 100),
      Math.round((opts.hairline || 0.34) * 100),
      Math.round((opts.rimWidth || 1.4) * 10),
      Math.round((opts.innerShadow || 0.12) * 100),
      opts.useSquircle ? 1 : 0,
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

    var fx = document.createElement('span');
    fx.className = 'lgk-fx';
    fx.setAttribute('aria-hidden', 'true');
    var glow = document.createElement('span');
    var large = Math.max(el.offsetWidth || 0, el.offsetHeight || 0) > 260;
    glow.className = large ? 'lgk-glow lgk-glow--lg' : 'lgk-glow';
    var rad = large ? 210 : 110;
    fx.appendChild(glow);
    el.appendChild(fx);
    rec.fxEl = fx;

    var raf = 0, lx = 0, ly = 0, cachedRect = null;
    var flush = function () {
      raf = 0;
      var rr = cachedRect || (cachedRect = el.getBoundingClientRect());
      glow.style.transform = 'translate3d(' + (lx - rr.left - rad).toFixed(1) + 'px,' + (ly - rr.top - rad).toFixed(1) + 'px,0)';
      glow.style.opacity = '1';
    };
    var onMove = function (e) {
      if (e.pointerType === 'touch' || !state.enabled || state.quality === 'off') return;
      lx = e.clientX; ly = e.clientY;
      if (!raf) raf = requestAnimationFrame(flush);
    };
    var onLeave = function () {
      cachedRect = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      glow.style.opacity = '0';
    };
    var onDown = function (e) {
      if (e.button !== 0 || !state.enabled || state.quality === 'off') return;
      var rr = el.getBoundingClientRect();
      if (rr.width < 12 || rr.height < 12) return;
      var x = e.clientX - rr.left;
      var y = e.clientY - rr.top;
      var maxR = Math.hypot(Math.max(x, rr.width - x), Math.max(y, rr.height - y));
      var rip = document.createElement('span');
      rip.className = 'lgk-ripple';
      rip.style.left = x.toFixed(1) + 'px';
      rip.style.top = y.toFixed(1) + 'px';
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

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave, { passive: true });
    el.addEventListener('pointercancel', onLeave, { passive: true });
    el.addEventListener('pointerdown', onDown, { passive: true });

    rec.fxCleanup = function () {
      if (raf) cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointercancel', onLeave);
      el.removeEventListener('pointerdown', onDown);
      if (fx.parentNode === el) el.removeChild(fx);
      rec.fxEl = null;
      rec.fxCleanup = null;
    };
  }

  /* --------------------------------------------------- Element Binding */
  function readAttrOptions(el) {
    var presetName = el.getAttribute('data-liquid-glass') || 'pill';
    var base = PRESETS[presetName] ? presetName : 'pill';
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
    num('data-lg-rim-shine', 'rimShine', 0, 1);
    num('data-lg-rim-width', 'rimWidth', 0.6, 4);
    var prof = el.getAttribute('data-lg-profile');
    if (prof === 'ios26' || prof === 'squircle' || prof === 'prism' || prof === 'convex' || prof === 'lip') opts.profile = prof;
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
    // ALWAYS clean up filter refs first when disabled, even if element is currently hidden (rawW < 12)!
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

    var w = q4(rect.width);
    var h = q4(rect.height);
    var cs = getComputedStyle(el);
    var rawR = parseFloat(cs.borderTopLeftRadius) || 0;
    if (String(cs.borderTopLeftRadius).indexOf('%') !== -1) rawR = (rawR / 100) * Math.min(w, h);
    var r = q2(Math.min(rawR, w * 0.5, h * 0.5));
    var theme = resolveTheme(el, rec.opts.theme);
    var rimShine = rec.opts.rimShine != null ? rec.opts.rimShine : (theme === 'dark' ? rec.opts.rimShineDark : rec.opts.rimShineLight);
    var hairline = rec.opts.hairline != null ? rec.opts.hairline : (theme === 'dark' ? rec.opts.hairlineDark : rec.opts.hairlineLight);
    var highQuality = state.quality === 'high';
    var wideGamutSafe = rec.opts.wideGamutSafe != null ? rec.opts.wideGamutSafe : state.wideGamutSafe;

    var resolved = Object.assign({}, rec.opts, {
      theme: theme,
      rimShine: rimShine,
      hairline: hairline,
      clarity: rec.opts.clarity != null ? rec.opts.clarity : state.clarity,
      useSquircle: state.squircleOK && r < Math.min(w, h) * 0.48,
      wideGamutSafe: wideGamutSafe
    });

    var sig = [
      VERSION, w, h, r, theme, state.quality,
      Math.round(resolved.clarity * 100),
      resolved.profile, resolved.ior, resolved.bezel, resolved.strength,
      resolved.depthEffect || 0, resolved.magnify || 0, resolved.dispersion,
      resolved.blur, resolved.saturate, resolved.toneStrength,
      resolved.rimShine, resolved.rimSheen, resolved.hairline, resolved.rimWidth,
      resolved.wideGamutSafe ? 1 : 0, Math.round(state.lightAngle * 100)
    ].join(':');
    if (!force && rec.sig === sig) return;
    rec.sig = sig;

    if (cs.position === 'static') {
      el.style.position = 'relative';
      rec.setPosition = true;
    }
    el.classList.add('lgk-glass');

    if (!state.supported) {
      if (rec.filterKey) { releaseFilter(rec.filterKey); rec.filterKey = null; }
      var fb = 'blur(' + Math.round((resolved.fallbackBlur || 12) * lerp(0.5, 1.3, resolved.clarity)) + 'px) saturate(' + (resolved.saturate || 1.35) + ')';
      el.style.backdropFilter = fb;
      el.style.webkitBackdropFilter = fb;
      el.classList.remove('lgk-refracting');
      el.classList.add('lgk-fallback');
      return;
    }

    var oldKey = rec.filterKey;
    var fInfo = acquireFilter(w, h, r, resolved, highQuality);
    rec.filterKey = fInfo.key;
    if (oldKey && oldKey !== fInfo.key) releaseFilter(oldKey);

    var chain = 'url(#' + fInfo.id + ')';
    el.style.backdropFilter = chain;
    el.style.webkitBackdropFilter = chain;
    el.classList.add('lgk-refracting');
    el.classList.remove('lgk-fallback');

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
      if (next !== last) {
        last = next;
        document.documentElement.classList.toggle('lgk-scrolled', next);
      }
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
      wrap.id = id;
      wrap.className = 'lgk-scroll-edge-' + side;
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
        s.style.maskImage = mask;
        s.style.webkitMaskImage = mask;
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
            state.pendingResize.forEach(function (rec) {
              if (rec.visible !== false) renderRecord(rec, false);
            });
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
    } else {
      base = readAttrOptions(el);
    }

    var rec = state.mounted.get(el);
    if (rec) {
      rec.opts = base; rec.sig = '';
      renderRecord(rec, true);
      return rec;
    }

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
    el.style.backdropFilter = '';
    el.style.webkitBackdropFilter = '';
    if (rec.setPosition) el.style.position = '';
    el.classList.remove('lgk-glass', 'lgk-refracting', 'lgk-fallback');
    state.mounted.delete(el);
  }

  function scan(scope) {
    if (!hasDoc()) return 0;
    var rootEl = scope && scope.querySelectorAll ? scope : document;
    var nodes = rootEl.querySelectorAll('[data-liquid-glass]');
    var n = 0;
    for (var i = 0; i < nodes.length; i++) {
      if (isExcluded(nodes[i]) || state.mounted.has(nodes[i])) continue;
      mount(nodes[i]);
      n += 1;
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
  function setQuality(q) {
    if (q !== 'off' && q !== 'standard' && q !== 'high') return;
    if (state.quality === q) return;
    state.quality = q;
    refreshAll(true);
  }
  function setTheme(theme) {
    if (theme !== 'auto' && theme !== 'dark' && theme !== 'light') return;
    state.theme = theme;
    refreshAll(true);
  }
  function setClarity(val) {
    var n = clamp(parseFloat(val), 0, 1);
    if (!isFinite(n)) return;
    state.clarity = n;
    refreshAll(true);
  }
  function setWideGamutSafe(flag) { state.wideGamutSafe = Boolean(flag); refreshAll(true); }
  function setLightAngle(rad) { if (isFinite(rad)) { state.lightAngle = rad; refreshAll(true); } }

  function destroyAll() {
    if (state.scrollAdaptCleanup) { state.scrollAdaptCleanup(); state.scrollAdaptCleanup = null; }
    var els = Array.from(state.mounted.keys());
    for (var i = 0; i < els.length; i++) unmount(els[i]);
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
            if (nd.hasAttribute && nd.hasAttribute('data-liquid-glass')) mount(nd);
            else if (nd.querySelector && nd.querySelector('[data-liquid-glass]')) scan(nd);
          }
        }
      });
      state.mo.observe(document.body, { childList: true, subtree: true });
    }
    try {
      window.matchMedia('(prefers-reduced-transparency: reduce)').addEventListener('change', function () { refreshAll(true); });
    } catch (e) {}
  }

  if (hasDoc()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoStart, { once: true });
    else setTimeout(autoStart, 0);
  }

  return {
    version: VERSION,
    PRESETS: PRESETS,
    mount: mount,
    unmount: unmount,
    update: update,
    scan: scan,
    refreshAll: refreshAll,
    setEnabled: setEnabled,
    setQuality: setQuality,
    setTheme: setTheme,
    setClarity: setClarity,
    setWideGamutSafe: setWideGamutSafe,
    setLightAngle: setLightAngle,
    enableScrollAdapt: enableScrollAdapt,
    mountScrollEdge: mountScrollEdge,
    destroyAll: destroyAll,
    getStats: getStats,
    computeProfileLUT: computeProfileLUT,
    buildOpticalMaps: buildOpticalMaps,
    buildRimSpecularURL: buildRimSpecularURL
  };
}));
