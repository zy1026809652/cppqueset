/* ============================================================================
 * aurora.js —— 极光色幕与全域环境光引擎
 *
 * 深度底层优化（视觉效果 100% 等价）：
 *   · Chrome / Edge (≥2 核) 自动移入 OffscreenCanvas Web Worker（aurora-worker.js?v=20261224g），
 *     彻底消除主线程 WebGL2 draw/uniform 开销；
 *   · 预烘焙 256×256 无缝硬件双线性噪声纹理 u_noise，替代每八度 4 次 hash() 运算；
 *   · 低频域扭曲场 q/r 用 3 阶 FBM，主色场 n1/n2/n3 保持完整 5 阶旋转 FBM；
 *   · 支持主线程回退与 CSS 弱机兜底。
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
  function getCfg() { return cachedCfg || (cachedCfg = readCfg()); }
  function inAdminMode() {
    const b = document.body;
    return Boolean(b && (b.classList.contains('admin') || b.classList.contains('admin-mode')));
  }
  function weak() { return !getCfg().allowWebGL || inAdminMode(); }
  function skinMode() {
    const sk = root.dataset.skin || '';
    if (sk === 'sk-desktop') return 1.0;
    if (sk === 'sk-dunhuang') return 2.0;
    if (sk === 'sk-aurora-veil') return 3.0;
    return 0.0;
  }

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
    } catch { return null; }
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

  function gainFor(bg) {
    const lum = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
    const gs = Math.max(0.7, Math.min(1.38, 0.72 + 0.36 * (getCfg().glassScale || 1)));
    return (lum > 0.45 ? 0.44 : 0.78) * gs;
  }

  function computeSize(maxTexCap) {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const cfg = getCfg();
    const SIZE_BASE = 460;
    let cw, ch;
    if (cfg.superRes4K) {
      const natDpr = Math.min(window.devicePixelRatio || 1, 2);
      const maxDim = Math.min(1280, maxTexCap || 1280, Math.max(640, Math.round(Math.max(w, h) * natDpr)));
      if (w >= h) { cw = maxDim; ch = Math.max(240, Math.round((cw * h) / w)); }
      else { ch = maxDim; cw = Math.max(240, Math.round((ch * w) / h)); }
    } else {
      const maxSz = Math.round(SIZE_BASE * Math.min(1.25, Math.max(0.65, (cfg.dprCap || 1.5) / 1.4)));
      cw = Math.min(maxSz, Math.max(220, Math.round(w / 3.0)));
      ch = Math.max(150, Math.round((cw * h) / w));
    }
    return { cw, ch };
  }

  function useCss(host) {
    host.classList.add('is-css');
    if (host.firstChild) host.removeChild(host.firstChild);
  }

  function tryBootWorker(host) {
    if (!window.CQEnv || !window.CQEnv.canOffscreenWorker) return false;
    try {
      const canvas = document.createElement('canvas');
      host.classList.remove('is-css');
      host.textContent = '';
      host.appendChild(canvas);
      const sz = computeSize(1280);
      canvas.width = sz.cw;
      canvas.height = sz.ch;
      const offscreen = canvas.transferControlToOffscreen();
      const wk = new Worker('/js/aurora-worker.js?v=20261224g');
      window.__cqAuroraCanvas = canvas;
      window.__cqAuroraWorker = true;

      wk.onmessage = (ev) => {
        const m = ev.data;
        if (!m) return;
        if (m.type === 'gpu' && m.renderer && window.CQEnv && window.CQEnv.gpuVendor === 'unknown') {
          const low = m.renderer.toLowerCase();
          let v = 'other', t = window.CQEnv.isLowCpu ? 'igpu' : 'dgpu';
          if (/swiftshader|basic render|llvmpipe|software/.test(low)) { v = 'swiftshader'; t = 'sw'; }
          else if (/intel/.test(low)) { v = 'intel'; t = /arc\s+[ab]\d|xe-hpg/.test(low) ? 'dgpu' : 'igpu'; }
          else if (/nvidia|geforce|quadro|rtx|gtx/.test(low)) { v = 'nvidia'; t = 'dgpu'; }
          else if (/amd|radeon/.test(low)) { v = 'amd'; t = /vega\s*[368]|610m|660m|680m|740m|760m|780m/.test(low) ? 'igpu' : 'dgpu'; }
          else if (/apple/.test(low)) { v = 'apple'; t = 'dgpu'; }
          window.CQEnv.gpuVendor = v;
          window.CQEnv.gpuTier = t;
          window.CQEnv.gpuRenderer = m.renderer;
          window.CQEnv.isIntelIgpu = v === 'intel' && t === 'igpu';
          window.CQEnv.isSoftwareGl = t === 'sw';
          root.dataset.gpuVendor = v;
          root.dataset.gpuTier = t;
        } else if (m.type === 'error') {
          window.__cqAuroraWorker = false;
          try { wk.terminate(); } catch { /* 忽略 */ }
          bootFallback(host);
        }
      };

      const sendState = () => {
        cachedCfg = readCfg();
        if (!getCfg().allowWebGL) {
          canvas.style.display = 'none';
          wk.postMessage({ type: 'paused', paused: true });
          return;
        }
        if (inAdminMode()) {
          canvas.style.display = 'none';
          wk.postMessage({ type: 'paused', paused: true });
          return;
        }
        canvas.style.display = '';
        const p = palette();
        const s = computeSize(1280);
        wk.postMessage({
          type: 'update',
          cw: s.cw,
          ch: s.ch,
          pal: p,
          gain: gainFor(p.bg),
          mode: skinMode(),
          uhd: getCfg().superRes4K ? 1.0 : 0.0,
          fps: Math.min(30, Math.max(10, getCfg().fps || 24)),
          reduced: reduceMotion(),
          paused: false,
        });
      };

      const p0 = palette();
      wk.postMessage({
        type: 'init',
        canvas: offscreen,
        cw: sz.cw,
        ch: sz.ch,
        glOpts: window.CQEnv.webglOpts('opaque'),
        pal: p0,
        gain: gainFor(p0.bg),
        mode: skinMode(),
        uhd: getCfg().superRes4K ? 1.0 : 0.0,
        fps: Math.min(30, Math.max(10, getCfg().fps || 24)),
        reduced: reduceMotion(),
        hidden: Boolean(document.hidden),
        paused: weak(),
      }, [offscreen]);

      new MutationObserver(sendState).observe(root, { attributes: true, attributeFilter: ['data-skin', 'data-theme', 'data-perf', 'data-fx-tier'] });
      let lastAdminWk = inAdminMode();
      new MutationObserver(() => {
        const cur = inAdminMode();
        if (cur === lastAdminWk) return;
        lastAdminWk = cur;
        sendState();
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      window.addEventListener('skinchanged', sendState);
      window.addEventListener('themechange', sendState);
      window.addEventListener('fx-tier-change', sendState);
      document.addEventListener('visibilitychange', () => {
        wk.postMessage({ type: 'hidden', hidden: Boolean(document.hidden) });
      });
      if (typeof window.CQEnv.onScrollBurst === 'function') {
        window.CQEnv.onScrollBurst((active) => {
          if (window.CQEnv.isLowEndLaptop && !getCfg().superRes4K) {
            wk.postMessage({ type: 'scrollBurst', active: Boolean(active) });
          }
        });
      }
      let rz = 0;
      window.addEventListener('resize', () => {
        clearTimeout(rz);
        rz = setTimeout(() => {
          const s = computeSize(1280);
          wk.postMessage({ type: 'resize', cw: s.cw, ch: s.ch });
        }, 160);
      });
      return true;
    } catch {
      window.__cqAuroraWorker = false;
      return false;
    }
  }

  /* ------------------------------------------------------------ 主线程回退（同款 u_noise 纹理优化） */
  const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_noise;
uniform vec2 u_res;
uniform float u_t;
uniform vec3 u_bg, u_c1, u_c2, u_c3;
uniform float u_gain, u_mode, u_uhd;
out vec4 o;
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
const float INV_256 = 1.0 / 256.0;
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return texture(u_noise,(i+f+0.5)*INV_256).r; }
float fbm3(vec2 p){ float v=0.0,a=0.5; for(int k=0;k<3;k++){ v+=a*noise(p); p=ROT*p*2.02+vec2(1.7,9.2); a*=0.5; } return v; }
float fbm4(vec2 p){ float v=0.0,a=0.5; for(int k=0;k<4;k++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
float fbm5(vec2 p){ float v=0.0,a=0.5; for(int k=0;k<5;k++){ v+=a*noise(p); p=ROT*p*2.02+vec2(1.7,9.2); a*=0.5; } return v; }
vec3 evalAurora(vec2 suv, float t, bool isUhd){
  vec2 uv=suv; uv.x*=u_res.x/max(u_res.y,1.0);
  vec2 q; float n1,n2,n3;
  if(isUhd){
    q=vec2(fbm3(uv*1.45+vec2(0.,t)),fbm3(uv*1.45+vec2(5.2,1.3)-t*0.8));
    vec2 r=vec2(fbm3(uv*1.85+2.4*q+vec2(1.7,9.2)+t*0.35),fbm3(uv*1.75+2.1*q+vec2(8.3,2.8)-t*0.3));
    n1=fbm5(uv*2.1+2.5*r+vec2(t*0.65,-t*0.45)); n2=fbm5(uv*1.35+1.4*q+vec2(3.1,-2.7)+vec2(-t,t)); n3=fbm5(uv*1.15+3.8*r-vec2(t*0.5,0.));
  }else{
    q=vec2(fbm4(uv*1.45+vec2(0.,t)),fbm4(uv*1.45+vec2(5.2,1.3)-t*0.8));
    n1=fbm4(uv*2.0+2.2*q+vec2(t*0.65,-t*0.45)); n2=fbm4(uv*1.25+vec2(3.1,-2.7)+vec2(-t,t)); n3=fbm4(uv*1.05+4.0*q-vec2(t*0.5,0.));
  }
  float curtain=smoothstep(0.10,0.96,1.0-suv.y);
  vec3 col=u_bg;
  col=mix(col,u_c1,smoothstep(0.32,0.94,n1)*u_gain);
  col=mix(col,u_c2,smoothstep(0.46,0.94,n2)*u_gain*0.90*(0.48+0.52*curtain));
  col=mix(col,u_c3,smoothstep(0.52,0.96,n3)*u_gain*0.78);
  col+=u_c1*smoothstep(0.95,0.0,length((suv-vec2(0.14,0.92))*vec2(1.0,1.25)))*(u_gain*0.24);
  col+=u_c2*smoothstep(0.92,0.0,length((suv-vec2(0.88,0.84))*vec2(1.0,1.2)))*(u_gain*0.18);
  if(u_mode>0.5&&u_mode<1.5){ float ray=0.5+0.5*sin((uv.x*0.75+uv.y*0.45)*4.2+t*1.8+n1*2.2); col+=mix(u_c1,u_c3,0.4)*pow(ray,3.0)*(u_gain*0.24)*(0.35+0.65*suv.y); }
  else if(u_mode>1.5&&u_mode<2.5){ float bx=(suv.x-0.52)-(1.0-suv.y)*0.34; float rays=0.5+0.5*sin(bx*22.0+sin(t*1.5)+q.x*3.0); float cone=smoothstep(0.68,0.0,abs(bx))*smoothstep(0.05,0.98,suv.y); col+=u_c1*pow(rays,2.2)*cone*(u_gain*0.52); col+=u_c2*smoothstep(0.75,0.0,length(suv-vec2(0.84,0.22)))*(u_gain*0.22); }
  else if(u_mode>2.5){ float w1=sin(uv.x*3.4+t*2.4+n1*3.8)*0.5+0.5; float w2=sin(uv.x*6.2-t*1.9+n2*4.4)*0.5+0.5; col+=u_c1*pow(w1,2.6)*smoothstep(0.18,0.88,suv.y)*smoothstep(1.02,0.42,suv.y)*(u_gain*0.56); col+=mix(u_c2,u_c3,0.5)*pow(w2,3.2)*smoothstep(0.28,0.95,suv.y)*(u_gain*0.44); }
  if(isUhd){
    float phase=(n1*3.4+n2*2.2+uv.x*0.9-t*1.25);
    col+=(0.5+0.5*cos(phase+vec3(0.0,2.094,4.188)))*smoothstep(0.42,0.92,n1*0.65+n3*0.35)*(u_gain*0.14);
    col+=mix(u_c1,u_c3,0.5)*pow(max(0.0,sin((uv.x*4.8+uv.y*2.6)+n1*5.0+t*2.1)),6.0)*(u_gain*0.18);
  }
  return col*(1.0-0.06*smoothstep(0.92,1.0,suv.y));
}
void main(){
  bool isUhd=u_uhd>0.5;
  vec3 col=evalAurora(gl_FragCoord.xy/max(u_res.xy,vec2(1.0)),u_t*0.042,isUhd);
  if(isUhd){
    col=mix(col,(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14),0.28);
    col+=(texture(u_noise,(gl_FragCoord.xy+fract(u_t)*97.0)*INV_256).g-0.5)*0.006;
  }
  o=vec4(clamp(col,0.0,1.0),1.0);
}`;

  function buildNoiseTex(gl) {
    const N = 256, data = new Uint8Array(N * N * 4);
    const hb = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) & 255; };
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
      const i = (y * N + x) * 4;
      data[i] = hb(x, y); data[i + 1] = hb((x + 37) & 255, (y + 17) & 255); data[i + 2] = 0; data[i + 3] = 255;
    }
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }

  function bootFallback(host) {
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
    } catch { return useCss(host); }

    const compile = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null; };
    const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return useCss(host);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return useCss(host);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); buildNoiseTex(gl); gl.uniform1i(gl.getUniformLocation(prog, 'u_noise'), 0);

    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U('u_res'), uT = U('u_t'), uBg = U('u_bg'), uC1 = U('u_c1'), uC2 = U('u_c2'), uC3 = U('u_c3'), uGain = U('u_gain'), uMode = U('u_mode'), uUhd = U('u_uhd');
    let pal = palette(), gain = gainFor(pal.bg), mode = skinMode();
    const push = () => {
      gl.uniform3fv(uBg, pal.bg); gl.uniform3fv(uC1, pal.c1); gl.uniform3fv(uC2, pal.c2); gl.uniform3fv(uC3, pal.c3);
      gl.uniform1f(uGain, gain); gl.uniform1f(uMode, mode);
      if (uUhd) gl.uniform1f(uUhd, getCfg().superRes4K ? 1.0 : 0.0);
    };
    const resize = () => {
      const s = computeSize(1280);
      if (gl.canvas.width !== s.cw || gl.canvas.height !== s.ch) {
        gl.canvas.width = s.cw; gl.canvas.height = s.ch;
        gl.viewport(0, 0, s.cw, s.ch); gl.uniform2f(uRes, s.cw, s.ch);
      }
    };
    resize(); push();
    let raf = 0, hidden = false, last = 0; const t0 = performance.now();
    const frame = (now) => {
      raf = 0;
      if (hidden || weak()) return;
      const fxCnt = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 0;
      const maxFps = fxCnt >= 3 ? 14 : (fxCnt >= 2 ? 18 : 30);
      const gap = Math.round(1000 / Math.min(maxFps, Math.max(10, getCfg().fps || 24)));
      if (now - last < gap) { raf = requestAnimationFrame(frame); return; }
      if (window.CQFrameBus && window.CQFrameBus.shouldStagger() && window.CQFrameBus.next() === 1) { raf = requestAnimationFrame(frame); return; }
      last = now;
      gl.uniform1f(uT, reduceMotion() ? 40 : (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf && !hidden && !weak()) raf = requestAnimationFrame(frame); };
    const refresh = () => {
      cachedCfg = readCfg();
      if (!getCfg().allowWebGL) { if (raf) cancelAnimationFrame(raf); raf = 0; useCss(host); return; }
      if (inAdminMode()) { if (raf) cancelAnimationFrame(raf); raf = 0; gl.canvas.style.display = 'none'; return; }
      if (gl.canvas.style.display === 'none') gl.canvas.style.display = '';
      resize(); pal = palette(); gain = gainFor(pal.bg); mode = skinMode(); push();
      if (reduceMotion()) { gl.uniform1f(uT, 40); gl.drawArrays(gl.TRIANGLES, 0, 3); } else kick();
    };
    new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ['data-skin', 'data-theme', 'data-perf', 'data-fx-tier'] });
    let lastAdminFb = inAdminMode();
    new MutationObserver(() => {
      const cur = inAdminMode();
      if (cur === lastAdminFb) return;
      lastAdminFb = cur;
      refresh();
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('skinchanged', refresh); window.addEventListener('themechange', refresh); window.addEventListener('fx-tier-change', refresh);
    document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (hidden && raf) { cancelAnimationFrame(raf); raf = 0; } else kick(); });
    let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { resize(); kick(); }, 160); });
    if (reduceMotion()) { gl.uniform1f(uT, 40); gl.drawArrays(gl.TRIANGLES, 0, 3); } else kick();
  }

  function boot() {
    let host = document.getElementById('aurora');
    if (!host) { host = document.createElement('div'); host.id = 'aurora'; host.setAttribute('aria-hidden', 'true'); document.body.appendChild(host); }
    if (weak()) {
      useCss(host);
      if (!window.__cqAuroraWakeBound) {
        window.__cqAuroraWakeBound = true;
        window.addEventListener('fx-tier-change', function onWake() {
          if (!weak()) { window.removeEventListener('fx-tier-change', onWake); window.__cqAuroraWakeBound = false; boot(); }
        });
      }
      return;
    }
    if (!tryBootWorker(host)) bootFallback(host);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
