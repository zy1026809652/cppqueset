/* ============================================================================
 * aurora.js —— 极光色幕与全域环境光引擎
 *
 * 特点：
 *   · 背景即「可被玻璃折射的光场」：按当前皮肤与主题自适应增益（亮底不抢字，暗底更通透）；
 *   · 针对三大主皮肤注入专属光场模式（u_mode）：
 *       1) sk-desktop    ：macOS 棱镜光瀑 + 顶角柔光天窗
 *       2) sk-dunhuang   ：敦煌洞窟暖金天光束 + 石青/朱砂壁画辉光
 *       3) sk-aurora-veil：北境极光竖向褶皱光幕 + 星辉微光
 *       0) 其他全部皮肤  ：跟随 --sk-a1/2/3 三色流动环境光，保证每个皮肤都有适度背景光
 *   · 约 24fps 低功耗渲染；弱机 / 无 WebGL2 / 减少透明度 → 平滑退回 CSS 多层渐变漂移。
 * ========================================================================== */
(function () {
  'use strict';
  if (window.__cqAurora) return;
  window.__cqAurora = true;

  const root = document.documentElement;
  let cachedReduced = false;
  try {
    const rmMql = matchMedia('(prefers-reduced-motion: reduce)');
    cachedReduced = rmMql.matches;
    if (rmMql.addEventListener) rmMql.addEventListener('change', (e) => { cachedReduced = e.matches; });
  } catch { cachedReduced = false; }
  const reduceMotion = () => cachedReduced;

  let cachedCfg = null;
  function readCfg() {
    if (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function') {
      return window.CQFxTier.getConfig();
    }
    const perf = root.dataset.perf;
    const off = perf === 'lite' || perf === 'static';
    return { allowWebGL: !off, fps: perf === 'full' ? 30 : 24, glassScale: perf === 'full' ? 1.2 : 1.0, dprCap: 1.5 };
  }
  function getCfg() {
    return cachedCfg || (cachedCfg = readCfg());
  }

  function inAdminMode() {
    const b = document.body;
    return Boolean(b && (b.classList.contains('admin') || b.classList.contains('admin-mode')));
  }

  function weak() {
    return !getCfg().allowWebGL || inAdminMode();
  }

  function skinMode() {
    const sk = root.dataset.skin || '';
    if (sk === 'sk-desktop') return 1.0;
    if (sk === 'sk-dunhuang') return 2.0;
    if (sk === 'sk-aurora-veil') return 3.0;
    return 0.0;
  }

  /* ---------- 颜色：CSS 变量 → [r,g,b]（0..1） ---------- */
  let probe = null;
  function parseColor(value) {
    const v = String(value || '').trim();
    if (!v) return null;
    try {
      if (!probe) probe = document.createElement('canvas').getContext('2d');
      probe.fillStyle = '#000';
      probe.fillStyle = v;
      const s = probe.fillStyle;
      if (s[0] === '#') {
        const h = s.slice(1);
        const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
        if (full.length === 8 && full.slice(6) === '00') return null;
        return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
      }
      const m = /^rgba?\(([^)]+)\)$/.exec(s);
      if (!m) return null;
      const p = m[1].split(',').map((x) => parseFloat(x));
      return p.length >= 3 ? p.slice(0, 3).map((x) => x / 255) : null;
    } catch {
      return null;
    }
  }

  function palette() {
    const cs = getComputedStyle(root);
    const varOf = (names) => {
      for (const n of names) {
        const c = parseColor(cs.getPropertyValue(n).trim());
        if (c) return c;
      }
      return [0.42, 0.62, 0.96];
    };
    return {
      bg: varOf(['--bg']),
      c1: varOf(['--sk-a1', '--cyan', '--accent']),
      c2: varOf(['--sk-a2', '--magenta']),
      c3: varOf(['--sk-a3', '--amber']),
      ink: varOf(['--ink']),
    };
  }

  /* 底色亮 → 增益适中（保证文字 4.5:1 以上可读性）；底色暗 → 更高流光通透度 */
  function gainFor(bg) {
    const lum = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
    return lum > 0.45 ? 0.44 : 0.78;
  }

  function useCss(host) {
    host.classList.add('is-css');
    if (host.firstChild) host.removeChild(host.firstChild);
  }

  const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_t;
uniform vec3 u_bg, u_c1, u_c2, u_c3;
uniform float u_gain;
uniform float u_mode;
uniform float u_uhd;
out vec4 o;

const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);

float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0., a = .5;
  for (int k = 0; k < 4; k++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
  return v;
}
float fbm8(vec2 p){
  float v = 0., a = 0.5;
  for (int k = 0; k < 5; k++) {
    v += a * noise(p);
    p = ROT * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 evalAurora(vec2 suv, float t, bool isUhd){
  vec2 uv = suv;
  uv.x *= u_res.x / max(u_res.y, 1.0);

  vec2 q;
  float n1, n2, n3;
  if (isUhd) {
    q = vec2(fbm8(uv * 1.45 + vec2(0., t)), fbm8(uv * 1.45 + vec2(5.2, 1.3) - t * 0.8));
    vec2 r = vec2(fbm8(uv * 1.85 + 2.4 * q + vec2(1.7, 9.2) + t * 0.35), fbm8(uv * 1.75 + 2.1 * q + vec2(8.3, 2.8) - t * 0.3));
    n1 = fbm8(uv * 2.1 + 2.5 * r + vec2(t * 0.65, -t * 0.45));
    n2 = fbm8(uv * 1.35 + 1.4 * q + vec2(3.1, -2.7) + vec2(-t, t));
    n3 = fbm8(uv * 1.15 + 3.8 * r - vec2(t * 0.5, 0.));
  } else {
    q = vec2(fbm(uv * 1.45 + vec2(0., t)), fbm(uv * 1.45 + vec2(5.2, 1.3) - t * 0.8));
    n1 = fbm(uv * 2.0 + 2.2 * q + vec2(t * 0.65, -t * 0.45));
    n2 = fbm(uv * 1.25 + vec2(3.1, -2.7) + vec2(-t, t));
    n3 = fbm(uv * 1.05 + 4.0 * q - vec2(t * 0.5, 0.));
  }

  float curtain = smoothstep(0.10, 0.96, 1.0 - suv.y);
  vec3 col = u_bg;
  col = mix(col, u_c1, smoothstep(0.32, 0.94, n1) * u_gain);
  col = mix(col, u_c2, smoothstep(0.46, 0.94, n2) * u_gain * 0.90 * (0.48 + 0.52 * curtain));
  col = mix(col, u_c3, smoothstep(0.52, 0.96, n3) * u_gain * 0.78);

  // 顶角柔光天窗：让全局背景拥有温柔的环境光感
  float cornerGlow = smoothstep(0.95, 0.0, length((suv - vec2(0.14, 0.92)) * vec2(1.0, 1.25)));
  float cornerGlow2 = smoothstep(0.92, 0.0, length((suv - vec2(0.88, 0.84)) * vec2(1.0, 1.2)));
  col += u_c1 * cornerGlow * (u_gain * 0.24);
  col += u_c2 * cornerGlow2 * (u_gain * 0.18);

  if (u_mode > 0.5 && u_mode < 1.5) {
    float ray = 0.5 + 0.5 * sin((uv.x * 0.75 + uv.y * 0.45) * 4.2 + t * 1.8 + n1 * 2.2);
    col += mix(u_c1, u_c3, 0.4) * pow(ray, 3.0) * (u_gain * 0.24) * (0.35 + 0.65 * suv.y);
  } else if (u_mode > 1.5 && u_mode < 2.5) {
    float beamX = (suv.x - 0.52) - (1.0 - suv.y) * 0.34;
    float rays = 0.5 + 0.5 * sin(beamX * 22.0 + sin(t * 1.5) + q.x * 3.0);
    float cone = smoothstep(0.68, 0.0, abs(beamX)) * smoothstep(0.05, 0.98, suv.y);
    col += u_c1 * pow(rays, 2.2) * cone * (u_gain * 0.52);
    col += u_c2 * smoothstep(0.75, 0.0, length(suv - vec2(0.84, 0.22))) * (u_gain * 0.22);
  } else if (u_mode > 2.5) {
    float wave = sin(uv.x * 3.4 + t * 2.4 + n1 * 3.8) * 0.5 + 0.5;
    float wave2 = sin(uv.x * 6.2 - t * 1.9 + n2 * 4.4) * 0.5 + 0.5;
    float ribbon = pow(wave, 2.6) * smoothstep(0.18, 0.88, suv.y) * smoothstep(1.02, 0.42, suv.y);
    float ribbon2 = pow(wave2, 3.2) * smoothstep(0.28, 0.95, suv.y);
    col += u_c1 * ribbon * (u_gain * 0.56);
    col += mix(u_c2, u_c3, 0.5) * ribbon2 * (u_gain * 0.44);
  }

  if (isUhd) {
    // 4K 专属：薄膜干涉虹彩珠光 + 柔和体积天光
    float phase = (n1 * 3.4 + n2 * 2.2 + uv.x * 0.9 - t * 1.25);
    vec3 irid = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
    float sheenMask = smoothstep(0.42, 0.92, n1 * 0.65 + n3 * 0.35);
    col += irid * sheenMask * (u_gain * 0.14);
    float caustic = pow(max(0.0, sin((uv.x * 4.8 + uv.y * 2.6) + n1 * 5.0 + t * 2.1)), 6.0);
    col += mix(u_c1, u_c3, 0.5) * caustic * (u_gain * 0.18);
  }

  col *= 1.0 - 0.06 * smoothstep(0.92, 1.0, suv.y);
  return col;
}

void main(){
  float t = u_t * 0.042;
  bool isUhd = u_uhd > 0.5;
  vec2 base = gl_FragCoord.xy / max(u_res.xy, vec2(1.0));
  vec3 col = evalAurora(base, t, isUhd);
  if (isUhd) {
    // 3840p 原生超分硬件下采样抗锯齿 + 轻度 ACES 高光柔化 + 电影级去色带微抖动
    col = mix(col, (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.28);
    float dither = (hash(gl_FragCoord.xy + fract(u_t)) - 0.5) * 0.006;
    col += dither;
  }
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  function boot() {
    let host = document.getElementById('aurora');
    if (!host) {
      host = document.createElement('div');
      host.id = 'aurora';
      host.setAttribute('aria-hidden', 'true');
      document.body.appendChild(host);
    }

    if (weak()) {
      useCss(host);
      if (!window.__cqAuroraWakeBound) {
        window.__cqAuroraWakeBound = true;
        window.addEventListener('fx-tier-change', function onWake() {
          if (!weak()) {
            window.removeEventListener('fx-tier-change', onWake);
            window.__cqAuroraWakeBound = false;
            boot();
          }
        });
      }
      return;
    }
    let gl = null;
    try {
      const canvas = document.createElement('canvas');
      gl = canvas.getContext('webgl2', window.CQEnv ? window.CQEnv.webglOpts('opaque') : { antialias: false, alpha: false, powerPreference: 'low-power' });
      if (!gl) return useCss(host);
      if (window.CQEnv && typeof window.CQEnv.inspectGL === 'function') window.CQEnv.inspectGL(gl);
      host.classList.remove('is-css');
      host.textContent = '';
      host.appendChild(canvas);
      window.__cqAuroraCanvas = canvas;
    } catch {
      return useCss(host);
    }

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return useCss(host);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return useCss(host);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U('u_res'), uT = U('u_t'), uBg = U('u_bg'), uC1 = U('u_c1'), uC2 = U('u_c2'),
      uC3 = U('u_c3'), uGain = U('u_gain'), uMode = U('u_mode'), uUhd = U('u_uhd');

    let pal = palette();
    let gain = gainFor(pal.bg);
    let mode = skinMode();
    const push = () => {
      const cfg = getCfg();
      gl.uniform3fv(uBg, pal.bg);
      gl.uniform3fv(uC1, pal.c1);
      gl.uniform3fv(uC2, pal.c2);
      gl.uniform3fv(uC3, pal.c3);
      gl.uniform1f(uGain, gain);
      gl.uniform1f(uMode, mode);
      if (uUhd) gl.uniform1f(uUhd, cfg.superRes4K ? 1.0 : 0.0);
    };

    const SIZE_BASE = 460;
    function resize() {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      const cfg = getCfg();
      let cw, ch;
      if (cfg.superRes4K) {
        const natDpr = Math.min(window.devicePixelRatio || 1, 2);
        const maxDim = Math.min(1280, Math.max(640, Math.round(Math.max(w, h) * natDpr)));
        if (w >= h) {
          cw = maxDim;
          ch = Math.max(240, Math.round((cw * h) / w));
        } else {
          ch = maxDim;
          cw = Math.max(240, Math.round((ch * w) / h));
        }
      } else {
        const maxSz = Math.round(SIZE_BASE * Math.min(1.25, Math.max(0.65, (cfg.dprCap || 1.5) / 1.4)));
        cw = Math.min(maxSz, Math.max(220, Math.round(w / 3.0)));
        ch = Math.max(150, Math.round((cw * h) / w));
      }
      const canvas = gl.canvas;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
        gl.uniform2f(uRes, cw, ch);
      }
    }
    resize();
    push();

    let raf = 0;
    let hidden = false;
    let last = 0;
    const t0 = performance.now();
    const frame = (now) => {
      raf = 0;
      if (hidden || weak()) return;
      const fps = Math.min(30, Math.max(10, getCfg().fps || 24));
      const gap = Math.round(1000 / fps);
      if (gap && now - last < gap) { raf = requestAnimationFrame(frame); return; }
      if (window.CQFrameBus && window.CQFrameBus.shouldStagger() && window.CQFrameBus.next() === 1) {
        raf = requestAnimationFrame(frame);
        return;
      }
      last = now;
      gl.uniform1f(uT, reduceMotion() ? 40 : (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && !hidden && !weak()) raf = requestAnimationFrame(frame); };

    const perfChange = () => {
      if (!getCfg().allowWebGL) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        useCss(host);
        return true;
      }
      if (inAdminMode()) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        gl.canvas.style.display = 'none';
        return true;
      }
      if (gl.canvas.style.display === 'none') gl.canvas.style.display = '';
      return false;
    };
    const refresh = () => {
      cachedCfg = readCfg();
      if (perfChange()) return;
      resize();
      pal = palette();
      const gs = Math.max(0.7, Math.min(1.38, 0.72 + 0.36 * (getCfg().glassScale || 1)));
      gain = gainFor(pal.bg) * gs;
      mode = skinMode();
      push();
      if (reduceMotion()) {
        gl.uniform1f(uT, 40);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        kick();
      }
    };
    const mo = new MutationObserver(refresh);
    mo.observe(root, { attributes: true, attributeFilter: ['data-skin', 'data-theme', 'data-perf', 'data-fx-tier'] });
    new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('skinchanged', refresh);
    window.addEventListener('themechange', refresh);
    window.addEventListener('fx-tier-change', refresh);

    document.addEventListener('visibilitychange', () => {
      hidden = document.hidden;
      if (hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else kick();
    });
    let rz = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rz);
      rz = setTimeout(() => { resize(); kick(); }, 160);
    });

    if (reduceMotion()) {
      gl.uniform1f(uT, 40);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      kick();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
