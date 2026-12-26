/*!
 * liquid-glass-kit.js v1.0.0 — Pure Liquid Glass for Windows Chrome & Edge
 *
 * Physics-based live DOM optical refraction using Chromium Skia's native
 * `backdrop-filter: url(#svg-filter)`:
 *   - Convex squircle / convex circle / lip heightfields
 *   - Exact 1D Snell-Descartes raytrace displacement lookup table
 *   - Gradient-corrected superellipse / rounded-rect SDF
 *   - Mandatory sRGB color-interpolation-filters & userSpaceOnUse bounds
 *   - Auto Wide-Gamut / Display P3 safe grayscale dual-map mode
 *   - Energy-conserving 3-channel Cauchy RGB chromatic dispersion
 *   - 3x-calibrated iOS 26.1 directional Fresnel rim specular overlay
 *   - Quantized shared filter + PNG cache, ResizeObserver & IntersectionObserver
 *
 * Zero external dependencies. Drop into any HTML / React / Vue / Next.js app.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.LiquidGlassKit = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var EXCLUDE_SEL = '.pane-work, .CodeMirror, .cm-editor, #cqFocusPanel, [data-lg-ignore]';
  var VOID_TAGS = { INPUT: 1, IMG: 1, BR: 1, HR: 1, CANVAS: 1, SVG: 1, VIDEO: 1, AUDIO: 1, SELECT: 1, TEXTAREA: 1 };

  var PRESETS = {
    pill: {
      profile: 'squircle',
      ior: 1.54,
      bezel: 15,
      thickness: 1.12,
      strength: 0.96,
      magnify: 0.025,
      dispersion: 0.038,
      blur: 1.2,
      saturate: 1.58,
      brightnessDark: 1.04,
      brightnessLight: 1.05,
      rimShineDark: 0.50,
      rimShineLight: 0.62,
      rimWidth: 1.45,
      innerShadow: 0.14,
      mapBlur: 1.0,
      fallbackBlur: 12
    },
    clear: {
      profile: 'squircle',
      ior: 1.56,
      bezel: 17,
      thickness: 1.18,
      strength: 1.0,
      magnify: 0.03,
      dispersion: 0.042,
      blur: 0.8,
      saturate: 1.62,
      brightnessDark: 1.03,
      brightnessLight: 1.04,
      rimShineDark: 0.54,
      rimShineLight: 0.66,
      rimWidth: 1.5,
      innerShadow: 0.15,
      mapBlur: 0.9,
      fallbackBlur: 10
    },
    regular: {
      profile: 'squircle',
      ior: 1.48,
      bezel: 14,
      thickness: 1.0,
      strength: 0.9,
      magnify: 0,
      dispersion: 0.05,
      blur: 8,
      saturate: 1.48,
      brightnessDark: 0.96,
      brightnessLight: 1.05,
      rimShineDark: 0.36,
      rimShineLight: 0.46,
      rimWidth: 1.35,
      innerShadow: 0.11,
      mapBlur: 1.1,
      fallbackBlur: 14
    },
    dock: {
      profile: 'squircle',
      ior: 1.53,
      bezel: 20,
      thickness: 1.15,
      strength: 0.98,
      magnify: 0,
      dispersion: 0.036,
      blur: 5.5,
      saturate: 1.55,
      brightnessDark: 0.98,
      brightnessLight: 1.05,
      rimShineDark: 0.46,
      rimShineLight: 0.58,
      rimWidth: 1.45,
      innerShadow: 0.13,
      mapBlur: 1.1,
      fallbackBlur: 14
    },
    bar: {
      profile: 'lip',
      ior: 1.48,
      bezel: 13,
      thickness: 0.95,
      strength: 0.85,
      magnify: 0,
      dispersion: 0.045,
      blur: 8,
      saturate: 1.46,
      brightnessDark: 0.97,
      brightnessLight: 1.04,
      rimShineDark: 0.32,
      rimShineLight: 0.42,
      rimWidth: 1.25,
      innerShadow: 0.10,
      mapBlur: 1.0,
      fallbackBlur: 12
    },
    lens: {
      profile: 'convex',
      ior: 1.56,
      bezel: 24,
      thickness: 1.15,
      strength: 0.85,
      magnify: 0.09,
      dispersion: 0.032,
      blur: 0.3,
      saturate: 1.48,
      brightnessDark: 1.04,
      brightnessLight: 1.04,
      rimShineDark: 0.56,
      rimShineLight: 0.68,
      rimWidth: 1.6,
      innerShadow: 0.16,
      mapBlur: 1.0,
      fallbackBlur: 6
    },
    card: {
      profile: 'squircle',
      ior: 1.49,
      bezel: 16,
      thickness: 1.0,
      strength: 0.9,
      magnify: 0,
      dispersion: 0.05,
      blur: 10,
      saturate: 1.44,
      brightnessDark: 0.96,
      brightnessLight: 1.04,
      rimShineDark: 0.34,
      rimShineLight: 0.44,
      rimWidth: 1.35,
      innerShadow: 0.11,
      mapBlur: 1.2,
      fallbackBlur: 14
    }
  };

  /* --------------------------------------------------------- Environment */
  function hasDocument() {
    return typeof window !== 'undefined' && typeof document !== 'undefined';
  }

  function detectChromiumRefraction() {
    if (!hasDocument()) return false;
    try {
      var ua = navigator.userAgent || '';
      var isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
      var isFirefox = /Firefox|FxiOS/.test(ua);
      if (isSafari || isFirefox) return false;
      if (!window.CSS || !CSS.supports('backdrop-filter', 'url(#lgk)')) return false;
      if (!/Chrome|Chromium|Edg\//.test(ua)) {
        var brands = navigator.userAgentData && navigator.userAgentData.brands;
        if (!brands || !brands.some(function (b) { return /Chromium|Chrome|Edge/i.test(b.brand); })) {
          return false;
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function detectP3() {
    if (!hasDocument()) return false;
    try {
      return window.matchMedia('(color-gamut: p3)').matches;
    } catch (e) {
      return false;
    }
  }

  function detectReducedTransparency() {
    if (!hasDocument()) return false;
    try {
      return window.matchMedia('(prefers-reduced-transparency: reduce)').matches ||
        window.matchMedia('(forced-colors: active)').matches;
    } catch (e) {
      return false;
    }
  }

  function detectSquircle() {
    if (!hasDocument()) return false;
    try {
      return window.CSS && CSS.supports('corner-shape', 'superellipse(1.77)');
    } catch (e) {
      return false;
    }
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function q4(v) { return Math.max(4, Math.round(v / 4) * 4); }
  function q2(v) { return Math.max(0, Math.round(v / 2) * 2); }

  /* ------------------------------------------------------------- State */
  var state = {
    enabled: true,
    quality: 'high',       // 'off' | 'standard' | 'high'
    theme: 'auto',         // 'auto' | 'dark' | 'light'
    wideGamutSafe: detectP3(),
    supported: detectChromiumRefraction(),
    squircleOK: detectSquircle(),
    lightAngle: -0.785398, // top-left (-45 deg)
    svgDefs: null,
    filterCache: Object.create(null), // key -> { id, refCount, el, dispPx }
    rimCache: Object.create(null),    // key -> dataURL
    uid: 0,
    mounted: new Map(),    // el -> record
    ro: null,
    io: null,
    mo: null,
    pendingResize: new Set(),
    resizeRaf: 0
  };

  function resolveTheme(el, optTheme) {
    var t = optTheme || state.theme;
    if (t === 'dark' || t === 'light') return t;
    if (el) {
      var local = el.getAttribute('data-lg-theme');
      if (local === 'dark' || local === 'light') return local;
      var ancestor = el.closest('[data-theme]');
      if (ancestor) {
        var dt = ancestor.getAttribute('data-theme');
        if (dt === 'dark' || dt === 'light') return dt;
      }
    }
    if (hasDocument()) {
      var rootTheme = document.documentElement.getAttribute('data-theme');
      if (rootTheme === 'dark' || rootTheme === 'light') return rootTheme;
      try {
        return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      } catch (e) {}
    }
    return 'dark';
  }

  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return true;
    try {
      if (el.matches(EXCLUDE_SEL)) return true;
      if (el.closest(EXCLUDE_SEL)) return true;
    } catch (e) {}
    return false;
  }

  /* --------------------------------------------------- Optical Physics */
  // Heightfield h(t) for t in [0..1] where t=0 is outer rim, t=1 is inner flat surface.
  function heightAt(t, profile) {
    t = clamp(t, 0, 1);
    var u = 1 - t;
    if (profile === 'convex') {
      return Math.sqrt(Math.max(0, 1 - u * u));
    }
    if (profile === 'lip') {
      // Smooth convex outer lip dipping gently into a concave ring before flattening
      var c = Math.pow(Math.max(0, 1 - Math.pow(u, 4)), 0.25);
      var lip = 0.26 * Math.sin(t * Math.PI * 1.35) * (1 - t);
      return c - lip;
    }
    // Default: Apple iOS 26 convex squircle cross-section
    return Math.pow(Math.max(0, 1 - Math.pow(u, 4)), 0.25);
  }

  /**
   * Computes a 1D Snell-Descartes refraction displacement lookup table.
   * For t in [0..1] (0 = rim edge, 1 = end of bezel), returns normalized pull
   * vector magnitude in [0..1] and raw max deflection in pixels.
   */
  function computeSnellProfile(samples, opts) {
    var n = Math.max(32, samples || 128);
    var profile = opts.profile || 'squircle';
    var ior = clamp(opts.ior || 1.52, 1.05, 2.5);
    var bezel = Math.max(2, opts.bezel || 14);
    var thickness = Math.max(0.2, opts.thickness || 1.0);
    var bodyH = bezel * 0.55 * thickness;
    var bezelH = bezel * 0.92 * thickness;
    var eps = 1 / (n * 2);

    var raw = new Float32Array(n);
    var maxAbs = 0;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      var h0 = heightAt(Math.max(0, t - eps), profile);
      var h1 = heightAt(Math.min(1, t + eps), profile);
      var dt = Math.min(1, t + eps) - Math.max(0, t - eps);
      var slope = (h1 - h0) / Math.max(dt, 1e-5);
      // Surface normal angle relative to vertical axis
      var sinT1 = slope / Math.sqrt(1 + slope * slope);
      var sinT2 = clamp(sinT1 / ior, -0.999, 0.999);
      var t1 = Math.asin(clamp(sinT1, -0.999, 0.999));
      var t2 = Math.asin(sinT2);
      // Refracted ray lateral deflection at height (bodyH + bezelH * h)
      var h = heightAt(t, profile);
      var disp = (bodyH + bezelH * h) * Math.tan(t1 - t2);
      // Taper gently right at t->1 so bezel joins flat interior seamlessly
      var fade = t > 0.85 ? (1 - t) / 0.15 : 1;
      fade = fade * fade * (3 - 2 * fade);
      disp *= fade;
      raw[i] = disp;
      var ad = Math.abs(disp);
      if (ad > maxAbs) maxAbs = ad;
    }

    var lut = new Float32Array(n);
    var inv = maxAbs > 1e-6 ? (1 / maxAbs) : 0;
    for (var j = 0; j < n; j++) {
      lut[j] = clamp(raw[j] * inv, -1, 1);
    }
    return { lut: lut, maxDisp: maxAbs };
  }

  /* Gradient-corrected superellipse / rounded rectangle SDF.
     Returns negative distance inside, outward unit normal (nx, ny). */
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
        return {
          d: -Math.min(r, depth / Math.max(eased, 0.25)),
          nx: (gx / gl) * sx,
          ny: (gy / gl) * sy
        };
      }
      var len = Math.hypot(qx, qy) || 1;
      return {
        d: len - r,
        nx: (qx / len) * sx,
        ny: (qy / len) * sy
      };
    }
    if (qx > qy) {
      return { d: qx - r, nx: sx, ny: 0 };
    }
    return { d: qy - r, nx: 0, ny: sy };
  }

  /* --------------------------------------------------- Map Generators */
  function getMapScale(w, h) {
    var maxSide = Math.max(w, h);
    if (maxSide <= 280) return 1;
    if (maxSide <= 560) return 0.75;
    if (maxSide <= 1024) return 0.5;
    return Math.max(0.28, 384 / maxSide);
  }

  function buildDisplacementMaps(w, h, r, opts) {
    var ms = getMapScale(w, h);
    var mw = Math.max(16, Math.round(w * ms));
    var mh = Math.max(16, Math.round(h * ms));
    var mr = Math.min(r * ms, mw * 0.5, mh * 0.5);
    var bezel = clamp((opts.bezel || 14), 4, Math.min(w, h) * 0.45);
    var mBezel = Math.max(2, bezel * ms);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var magnify = opts.magnify || 0;

    var snell = computeSnellProfile(128, opts);
    var lut = snell.lut;
    var lutLast = lut.length - 1;
    // Physical max shift in CSS px (balanced for vivid yet distortion-free lensing)
    var maxShift = clamp(
      bezel * 1.15 * (opts.strength || 1) * (snell.maxDisp > 0 ? 1 : 0) + Math.min(w, h) * Math.abs(magnify) * 0.5,
      6,
      Math.min(72, Math.min(w, h) * 0.62)
    );

    var wide = Boolean(opts.wideGamutSafe);
    var hw = mw * 0.5;
    var hh = mh * 0.5;
    var c1 = document.createElement('canvas');
    c1.width = mw;
    c1.height = mh;
    var ctx1 = c1.getContext('2d');
    var img1 = ctx1.createImageData(mw, mh);
    var d1 = img1.data;

    var c2, ctx2, img2, d2;
    if (wide) {
      c2 = document.createElement('canvas');
      c2.width = mw;
      c2.height = mh;
      ctx2 = c2.getContext('2d');
      img2 = ctx2.createImageData(mw, mh);
      d2 = img2.data;
    }

    var bezelShare = maxShift > 1e-4 ? clamp((bezel * 1.15 * (opts.strength || 1)) / maxShift, 0, 1) : 1;
    var magShare = magnify;

    for (var py = 0; py < mh; py++) {
      var y = py + 0.5 - hh;
      for (var px = 0; px < mw; px++) {
        var x = px + 0.5 - hw;
        var f = roundedRectField(x, y, hw, hh, mr, exp);
        var inside = -f.d;
        var dx = 0;
        var dy = 0;

        if (inside >= -1.0) {
          // Subtle center dome magnification (optional, primarily for lenses & clear pills)
          if (magShare !== 0) {
            dx += (-x / Math.max(hw, 1)) * magShare * 0.55;
            dy += (-y / Math.max(hh, 1)) * magShare * 0.55;
          }
          // Snell bezel inward refraction
          if (inside < mBezel) {
            var t = clamp(inside / mBezel, 0, 1);
            var idx = t * lutLast;
            var i0 = idx | 0;
            var i1 = i0 < lutLast ? i0 + 1 : lutLast;
            var mag = (lut[i0] + (lut[i1] - lut[i0]) * (idx - i0)) * bezelShare;
            // Inward normal pulls backdrop pixel inward (magnifying convex rim lens)
            dx += -f.nx * mag;
            dy += -f.ny * mag;
          }
        }

        var vx = clamp(Math.round(128 + dx * 127), 0, 255);
        var vy = clamp(Math.round(128 + dy * 127), 0, 255);
        var p = (py * mw + px) * 4;

        if (wide) {
          // Neutral grayscale maps immune to Chrome Display P3 color-space conversion
          d1[p] = vx; d1[p + 1] = vx; d1[p + 2] = vx; d1[p + 3] = 255;
          d2[p] = vy; d2[p + 1] = vy; d2[p + 2] = vy; d2[p + 3] = 255;
        } else {
          // Fast single RG map for standard sRGB monitors
          d1[p] = vx; d1[p + 1] = vy; d1[p + 2] = 128; d1[p + 3] = 255;
        }
      }
    }

    ctx1.putImageData(img1, 0, 0);
    if (wide) {
      ctx2.putImageData(img2, 0, 0);
      return {
        wide: true,
        urlX: c1.toDataURL('image/png'),
        urlY: c2.toDataURL('image/png'),
        scale: maxShift * 2 // feDisplacementMap uses (val - 0.5) * scale => +/- maxShift px
      };
    }
    return {
      wide: false,
      url: c1.toDataURL('image/png'),
      scale: maxShift * 2
    };
  }

  /**
   * Generates a crisp anti-aliased directional Fresnel rim highlight +
   * opposing cool inner reflection + subtle inner wall-thickness shadow.
   * Skips interior pixels outside the perimeter band for O(perimeter) speed.
   */
  function buildRimSpecularURL(w, h, r, opts) {
    var dpr = Math.min((hasDocument() ? window.devicePixelRatio : 1) || 1, 2);
    // Cap rim canvas size to keep memory lean on full-width topbars
    var maxDim = 1800;
    var scale = Math.min(dpr, maxDim / Math.max(w, h, 1));
    var cw = Math.max(8, Math.round(w * scale));
    var ch = Math.max(8, Math.round(h * scale));
    var cr = Math.min(r * scale, cw * 0.5, ch * 0.5);
    var exp = (opts.useSquircle && r < Math.min(w, h) * 0.48) ? 3.4 : 2;
    var rimW = Math.max(1.0, (opts.rimWidth || 1.4) * scale);
    var shine = opts.rimShine != null ? opts.rimShine : 0.46;
    var innerSh = opts.innerShadow != null ? opts.innerShadow : 0.13;
    var edgeW = Math.max(0.65, 0.75 * scale);
    var dark = opts.theme === 'dark';

    var lx = Math.cos(state.lightAngle);
    var ly = Math.sin(state.lightAngle);

    var canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext('2d');
    var img = ctx.createImageData(cw, ch);
    var data = img.data;

    var hw = cw * 0.5;
    var hh = ch * 0.5;
    var band = rimW * 3.8 + 2;
    var sheenBand = rimW * 5.2;

    for (var py = 0; py < ch; py++) {
      var y = py + 0.5 - hh;
      var down = hh - Math.abs(y);
      // Horizontal interior skip when far from top/bottom edges
      var skipFrom = cw;
      var skipTo = cw;
      if (down > sheenBand) {
        var edgeClear = down < cr ? cr : band;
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
        if (depth < -0.6 || depth > sheenBand) continue;

        var cover = clamp((depth + 0.55) * 1.15, 0, 1);
        var ndotl = f.nx * lx + f.ny * ly;
        // Primary top-left highlight & secondary bottom-right internal reflection
        var primary = Math.max(0, ndotl);
        var secondary = Math.max(0, -ndotl);
        var dirFactor = 0.16 + 0.84 * Math.pow(primary, 1.35) + 0.48 * Math.pow(secondary, 2.0);
        // Slightly widen specular on the two lit corners (iOS 26.1 optical feel)
        var localW = rimW * (1 + 0.45 * Math.pow(Math.max(primary, secondary * 0.8), 1.4));

        // 1. Hairline specular rim
        var along = Math.max(0, depth) / localW;
        var rimAlpha = along < 1 ? shine * dirFactor * Math.pow(1 - along, 1.65) * cover : 0;

        // 2. Soft cool chromatic sheen on opposing side
        var isCool = secondary > primary;
        var hr = isCool ? 210 : 255;
        var hg = isCool ? 234 : 255;
        var hb = 255;

        // 3. Subtle 1px outer glass edge definition
        var hairline = depth >= -0.4 && depth <= edgeW
          ? (dark ? 0.18 : 0.14) * (0.45 + 0.55 * dirFactor) * cover
          : 0;

        // 4. Inner glass wall-thickness shadow (sits just inside the bright specular rim)
        var shCenter = localW * 1.55;
        var shDist = Math.abs(depth - shCenter) / Math.max(localW * 1.15, 1);
        var darkRim = shDist < 1 ? innerSh * (1 - shDist * shDist) * (dark ? 1.15 : 0.65) * cover : 0;

        // Composite white specular over dark wall-thickness shadow
        var aLight = clamp(Math.max(rimAlpha, hairline), 0, 1);
        var outA = aLight + darkRim * (1 - aLight);
        if (outA < 0.004) continue;

        var p = (py * cw + px) * 4;
        var invA = 1 / outA;
        data[p] = clamp(Math.round((hr * aLight + 10 * darkRim * (1 - aLight)) * invA), 0, 255);
        data[p + 1] = clamp(Math.round((hg * aLight + 16 * darkRim * (1 - aLight)) * invA), 0, 255);
        data[p + 2] = clamp(Math.round((hb * aLight + 28 * darkRim * (1 - aLight)) * invA), 0, 255);
        data[p + 3] = clamp(Math.round(outA * 255), 0, 255);
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  /* --------------------------------------------------- SVG Filter Cache */
  function ensureSvgDefs() {
    if (state.svgDefs && state.svgDefs.isConnected) return state.svgDefs;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('id', 'lgk-svg-defs');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    // MUST NOT use display:none — Chromium Skia breaks feImage lookup when display:none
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
    for (var i = 0; i < keys.length; i++) {
      n.setAttribute(keys[i], String(attrs[keys[i]]));
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  function acquireFilter(w, h, r, opts, highQuality) {
    var wide = Boolean(opts.wideGamutSafe);
    var disp = highQuality ? clamp(opts.dispersion || 0, 0, 0.25) : 0;
    var key = [
      w, h, r,
      opts.profile,
      Math.round((opts.ior || 1.52) * 100),
      Math.round((opts.bezel || 14) * 2),
      Math.round((opts.thickness || 1) * 100),
      Math.round((opts.strength || 1) * 100),
      Math.round((opts.magnify || 0) * 100),
      Math.round(disp * 1000),
      Math.round((opts.mapBlur || 1) * 10),
      opts.useSquircle ? 1 : 0,
      wide ? 'P3' : 'SRGB'
    ].join('|');

    var hit = state.filterCache[key];
    if (hit) {
      hit.refCount += 1;
      return { key: key, id: hit.id, scale: hit.scale };
    }

    var id = 'lgk-f-' + (++state.uid);
    var maps = buildDisplacementMaps(w, h, r, opts);
    var mapBlur = clamp(opts.mapBlur || 1.0, 0, 4);

    var filter = svgEl('filter', {
      id: id,
      x: '0',
      y: '0',
      width: w,
      height: h,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB'
    });

    function addDispPass(srcIn, scaleVal, outName) {
      if (maps.wide) {
        var dx = outName + '_x';
        svgEl('feDisplacementMap', {
          in: srcIn,
          in2: 'mapX',
          scale: scaleVal.toFixed(2),
          xChannelSelector: 'R',
          yChannelSelector: 'A',
          result: dx
        }, filter);
        svgEl('feDisplacementMap', {
          in: dx,
          in2: 'mapY',
          scale: scaleVal.toFixed(2),
          xChannelSelector: 'A',
          yChannelSelector: 'R',
          result: outName
        }, filter);
      } else {
        svgEl('feDisplacementMap', {
          in: srcIn,
          in2: 'map',
          scale: scaleVal.toFixed(2),
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result: outName
        }, filter);
      }
    }

    if (maps.wide) {
      svgEl('feImage', {
        href: maps.urlX,
        x: '0', y: '0', width: w, height: h,
        preserveAspectRatio: 'none',
        result: mapBlur > 0.05 ? 'rawX' : 'mapX'
      }, filter);
      svgEl('feImage', {
        href: maps.urlY,
        x: '0', y: '0', width: w, height: h,
        preserveAspectRatio: 'none',
        result: mapBlur > 0.05 ? 'rawY' : 'mapY'
      }, filter);
      if (mapBlur > 0.05) {
        svgEl('feGaussianBlur', { in: 'rawX', stdDeviation: mapBlur.toFixed(2), result: 'mapX' }, filter);
        svgEl('feGaussianBlur', { in: 'rawY', stdDeviation: mapBlur.toFixed(2), result: 'mapY' }, filter);
      }
    } else {
      svgEl('feImage', {
        href: maps.url,
        x: '0', y: '0', width: w, height: h,
        preserveAspectRatio: 'none',
        result: mapBlur > 0.05 ? 'rawMap' : 'map'
      }, filter);
      if (mapBlur > 0.05) {
        svgEl('feGaussianBlur', { in: 'rawMap', stdDeviation: mapBlur.toFixed(2), result: 'map' }, filter);
      }
    }

    if (disp > 0.004) {
      // Energy-conserving Cauchy RGB chromatic dispersion (R bends least or most; G nominal)
      var scales = [
        maps.scale * (1 + disp * 1.15),
        maps.scale,
        maps.scale * Math.max(0.2, 1 - disp * 1.15)
      ];
      var masks = [
        '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
        '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
        '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'
      ];
      var names = ['cr', 'cg', 'cb'];
      for (var c = 0; c < 3; c++) {
        var dn = 'd' + names[c];
        addDispPass('SourceGraphic', scales[c], dn);
        svgEl('feColorMatrix', {
          in: dn,
          type: 'matrix',
          values: masks[c],
          result: names[c]
        }, filter);
      }
      svgEl('feComposite', {
        in: 'cr', in2: 'cg',
        operator: 'arithmetic',
        k1: '0', k2: '1', k3: '1', k4: '0',
        result: 'rg'
      }, filter);
      svgEl('feComposite', {
        in: 'rg', in2: 'cb',
        operator: 'arithmetic',
        k1: '0', k2: '1', k3: '1', k4: '0'
      }, filter);
    } else {
      addDispPass('SourceGraphic', maps.scale, 'out');
    }

    ensureSvgDefs().appendChild(filter);
    state.filterCache[key] = { id: id, refCount: 1, el: filter, scale: maps.scale };
    return { key: key, id: id, scale: maps.scale };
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
      w, h, r, dprKey,
      opts.theme,
      Math.round((opts.rimShine || 0.46) * 100),
      Math.round((opts.rimWidth || 1.4) * 10),
      Math.round((opts.innerShadow || 0.13) * 100),
      opts.useSquircle ? 1 : 0,
      Math.round(state.lightAngle * 100)
    ].join('|');
    if (state.rimCache[key]) return state.rimCache[key];
    var url = buildRimSpecularURL(w, h, r, opts);
    state.rimCache[key] = url;
    // Bound cache size
    var keys = Object.keys(state.rimCache);
    if (keys.length > 64) delete state.rimCache[keys[0]];
    return url;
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
    num('data-lg-magnify', 'magnify', -0.5, 0.5);
    num('data-lg-dispersion', 'dispersion', 0, 0.25);
    num('data-lg-blur', 'blur', 0, 24);
    num('data-lg-saturate', 'saturate', 0.8, 2.4);
    num('data-lg-rim-shine', 'rimShine', 0, 1);
    num('data-lg-rim-width', 'rimWidth', 0.6, 4);
    var prof = el.getAttribute('data-lg-profile');
    if (prof === 'squircle' || prof === 'convex' || prof === 'lip') opts.profile = prof;
    var wg = el.getAttribute('data-lg-wide-gamut');
    if (wg === '1' || wg === 'true') opts.wideGamutSafe = true;
    if (wg === '0' || wg === 'false') opts.wideGamutSafe = false;
    return opts;
  }

  function ensureRimLayer(el, rec) {
    if (VOID_TAGS[el.tagName]) return null;
    if (rec.rimEl && rec.rimEl.parentNode === el) return rec.rimEl;
    var existing = el.querySelector(':scope > .lgk-rim');
    if (existing) {
      rec.rimEl = existing;
      return existing;
    }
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
    var rect = el.getBoundingClientRect();
    var rawW = rect.width;
    var rawH = rect.height;

    if (!active) {
      if (rec.filterKey) {
        releaseFilter(rec.filterKey);
        rec.filterKey = null;
      }
      el.style.backdropFilter = '';
      el.style.webkitBackdropFilter = '';
      el.classList.remove('lgk-refracting');
      el.classList.add('lgk-fallback');
      if (rec.rimEl) rec.rimEl.style.opacity = '0';
      return;
    }

    if (rawW < 12 || rawH < 12) return;

    var w = q4(rawW);
    var h = q4(rawH);
    var cs = getComputedStyle(el);
    var rawR = parseFloat(cs.borderTopLeftRadius) || 0;
    if (String(cs.borderTopLeftRadius).indexOf('%') !== -1) {
      rawR = (rawR / 100) * Math.min(w, h);
    }
    var r = q2(Math.min(rawR, w * 0.5, h * 0.5));
    var theme = resolveTheme(el, rec.opts.theme);
    var rimShine = rec.opts.rimShine != null
      ? rec.opts.rimShine
      : (theme === 'dark' ? rec.opts.rimShineDark : rec.opts.rimShineLight);
    var brightness = theme === 'dark' ? rec.opts.brightnessDark : rec.opts.brightnessLight;
    var highQuality = state.quality === 'high';
    var wideGamutSafe = rec.opts.wideGamutSafe != null ? rec.opts.wideGamutSafe : state.wideGamutSafe;

    var resolved = Object.assign({}, rec.opts, {
      theme: theme,
      rimShine: rimShine,
      useSquircle: state.squircleOK && r < Math.min(w, h) * 0.48,
      wideGamutSafe: wideGamutSafe
    });

    var sig = [
      w, h, r, theme, state.quality,
      resolved.profile, resolved.ior, resolved.bezel, resolved.strength,
      resolved.magnify, resolved.dispersion, resolved.blur, resolved.saturate,
      resolved.rimShine, resolved.rimWidth, resolved.wideGamutSafe ? 1 : 0,
      Math.round(state.lightAngle * 100)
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
      var fb = 'blur(' + (resolved.fallbackBlur || 12) + 'px) saturate(' + (resolved.saturate || 1.45) + ') brightness(' + (brightness || 1.02) + ')';
      el.style.backdropFilter = fb;
      el.style.webkitBackdropFilter = fb;
      el.classList.remove('lgk-refracting');
      el.classList.add('lgk-fallback');
      return;
    }

    // Acquire new filter before releasing old to avoid flash
    var oldKey = rec.filterKey;
    var fInfo = acquireFilter(w, h, r, resolved, highQuality);
    rec.filterKey = fInfo.key;
    if (oldKey && oldKey !== fInfo.key) releaseFilter(oldKey);

    var blurPx = resolved.blur != null ? resolved.blur : 2;
    var chain = 'url(#' + fInfo.id + ')';
    if (blurPx > 0.05) chain += ' blur(' + blurPx.toFixed(1) + 'px)';
    if (resolved.saturate && Math.abs(resolved.saturate - 1) > 0.01) {
      chain += ' saturate(' + resolved.saturate.toFixed(2) + ')';
    }
    if (brightness && Math.abs(brightness - 1) > 0.005) {
      chain += ' brightness(' + brightness.toFixed(2) + ')';
    }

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
  }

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
    if (!hasDocument() || !el || el.nodeType !== 1 || isExcluded(el)) return null;
    ensureObservers();

    var base = {};
    if (typeof userOpts === 'string') {
      var p = PRESETS[userOpts] ? userOpts : 'pill';
      base = Object.assign({ preset: p }, PRESETS[p]);
    } else if (userOpts && typeof userOpts === 'object') {
      var pname = userOpts.preset && PRESETS[userOpts.preset] ? userOpts.preset : (el.getAttribute('data-liquid-glass') || 'pill');
      base = Object.assign({ preset: pname }, PRESETS[pname] || PRESETS.pill, userOpts);
    } else {
      base = readAttrOptions(el);
    }

    var rec = state.mounted.get(el);
    if (rec) {
      rec.opts = base;
      rec.sig = '';
      renderRecord(rec, true);
      return rec;
    }

    rec = {
      el: el,
      opts: base,
      filterKey: null,
      rimEl: null,
      sig: '',
      visible: true,
      setPosition: false
    };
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
    if (rec.filterKey) releaseFilter(rec.filterKey);
    if (rec.rimEl && rec.rimEl.parentNode === el) el.removeChild(rec.rimEl);
    el.style.backdropFilter = '';
    el.style.webkitBackdropFilter = '';
    if (rec.setPosition) el.style.position = '';
    el.classList.remove('lgk-glass', 'lgk-refracting', 'lgk-fallback');
    state.mounted.delete(el);
  }

  function scan(root) {
    if (!hasDocument()) return 0;
    var scope = root && root.querySelectorAll ? root : document;
    var nodes = scope.querySelectorAll('[data-liquid-glass]');
    var n = 0;
    for (var i = 0; i < nodes.length; i++) {
      if (isExcluded(nodes[i])) continue;
      if (state.mounted.has(nodes[i])) continue;
      mount(nodes[i]);
      n += 1;
    }
    return n;
  }

  function refreshAll(force) {
    state.mounted.forEach(function (rec) {
      if (!rec.el.isConnected) {
        unmount(rec.el);
      } else {
        if (force) rec.sig = '';
        renderRecord(rec, Boolean(force));
      }
    });
  }

  function setEnabled(flag) {
    state.enabled = Boolean(flag);
    refreshAll(true);
  }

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

  function setWideGamutSafe(flag) {
    state.wideGamutSafe = Boolean(flag);
    refreshAll(true);
  }

  function setLightAngle(rad) {
    if (!isFinite(rad)) return;
    state.lightAngle = rad;
    refreshAll(true);
  }

  function destroyAll() {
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
      version: '1.0.0',
      supported: state.supported,
      enabled: state.enabled,
      quality: state.quality,
      wideGamutSafe: state.wideGamutSafe,
      squircleOK: state.squircleOK,
      mountedCount: state.mounted.size,
      cachedFilters: Object.keys(state.filterCache).length,
      cachedRims: Object.keys(state.rimCache).length
    };
  }

  function autoStart() {
    if (!hasDocument()) return;
    scan(document);
    if (!state.mo && typeof MutationObserver !== 'undefined' && document.body) {
      state.mo = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (node.nodeType !== 1) continue;
            if (node.hasAttribute && node.hasAttribute('data-liquid-glass')) {
              mount(node);
            } else if (node.querySelector && node.querySelector('[data-liquid-glass]')) {
              scan(node);
            }
          }
        }
      });
      state.mo.observe(document.body, { childList: true, subtree: true });
    }
    try {
      window.matchMedia('(prefers-reduced-transparency: reduce)').addEventListener('change', function () {
        refreshAll(true);
      });
    } catch (e) {}
  }

  if (hasDocument()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoStart, { once: true });
    } else {
      // Allow deferred scripts to inspect config before initial scan
      setTimeout(autoStart, 0);
    }
  }

  return {
    version: '1.0.0',
    PRESETS: PRESETS,
    mount: mount,
    unmount: unmount,
    update: update,
    scan: scan,
    refreshAll: refreshAll,
    setEnabled: setEnabled,
    setQuality: setQuality,
    setTheme: setTheme,
    setWideGamutSafe: setWideGamutSafe,
    setLightAngle: setLightAngle,
    destroyAll: destroyAll,
    getStats: getStats,
    computeSnellProfile: computeSnellProfile,
    buildDisplacementMaps: buildDisplacementMaps,
    buildRimSpecularURL: buildRimSpecularURL
  };
}));
