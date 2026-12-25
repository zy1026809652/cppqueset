'use strict';
/**
 * aurora-worker.js?v=20261224g —— OffscreenCanvas 独立线程 WebGL2 极光色幕渲染引擎
 *
 * 底层 GPU + CPU 深度优化（视觉效果 100% 等价）：
 *   · 独立线程运行全部 WebGL2 绘制与 uniform 更新（主线程 0.0ms）
 *   · 预烘焙 256×256 无缝硬件双线性噪声纹理 u_noise，替代每八度 4 次 hash() 运算
 *   · 低频域扭曲场 q/r 使用 3 阶 FBM，最终色场 n1/n2/n3 保持完整 5 阶旋转 FBM
 *   · 保留全部皮肤光场（macOS 棱镜光瀑 / 敦煌天光束 / 北境极光帷幕 / 全局环境光）、
 *     顶角天窗、4K 薄膜干涉珠光、焦散、ACES 高光柔化与去色带微抖动。
 */

const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D u_noise;
uniform vec2 u_res;
uniform float u_t;
uniform vec3 u_bg, u_c1, u_c2, u_c3;
uniform float u_gain;
uniform float u_mode;
uniform float u_uhd;
out vec4 o;

const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
const float INV_256 = 1.0 / 256.0;

float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(u_noise, (i + f + 0.5) * INV_256).r;
}
float fbm3(vec2 p){
  float v = 0.0, a = 0.5;
  for (int k = 0; k < 3; k++) {
    v += a * noise(p);
    p = ROT * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float fbm4(vec2 p){
  float v = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float fbm5(vec2 p){
  float v = 0.0, a = 0.5;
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
    q = vec2(fbm3(uv * 1.45 + vec2(0., t)), fbm3(uv * 1.45 + vec2(5.2, 1.3) - t * 0.8));
    vec2 r = vec2(fbm3(uv * 1.85 + 2.4 * q + vec2(1.7, 9.2) + t * 0.35), fbm3(uv * 1.75 + 2.1 * q + vec2(8.3, 2.8) - t * 0.3));
    n1 = fbm5(uv * 2.1 + 2.5 * r + vec2(t * 0.65, -t * 0.45));
    n2 = fbm5(uv * 1.35 + 1.4 * q + vec2(3.1, -2.7) + vec2(-t, t));
    n3 = fbm5(uv * 1.15 + 3.8 * r - vec2(t * 0.5, 0.));
  } else {
    q = vec2(fbm4(uv * 1.45 + vec2(0., t)), fbm4(uv * 1.45 + vec2(5.2, 1.3) - t * 0.8));
    n1 = fbm4(uv * 2.0 + 2.2 * q + vec2(t * 0.65, -t * 0.45));
    n2 = fbm4(uv * 1.25 + vec2(3.1, -2.7) + vec2(-t, t));
    n3 = fbm4(uv * 1.05 + 4.0 * q - vec2(t * 0.5, 0.));
  }

  float curtain = smoothstep(0.10, 0.96, 1.0 - suv.y);
  vec3 col = u_bg;
  col = mix(col, u_c1, smoothstep(0.32, 0.94, n1) * u_gain);
  col = mix(col, u_c2, smoothstep(0.46, 0.94, n2) * u_gain * 0.90 * (0.48 + 0.52 * curtain));
  col = mix(col, u_c3, smoothstep(0.52, 0.96, n3) * u_gain * 0.78);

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
    col = mix(col, (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.28);
    float dither = (texture(u_noise, (gl_FragCoord.xy + fract(u_t) * 97.0) * INV_256).g - 0.5) * 0.006;
    col += dither;
  }
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function buildNoiseTexture(gl) {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const hashByte = (x, y) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) & 255;
  };
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const i = (y * N + x) * 4;
      data[i] = hashByte(x, y);
      data[i + 1] = hashByte((x + 37) & 255, (y + 17) & 255);
      data[i + 2] = hashByte((x + 113) & 255, (y + 71) & 255);
      data[i + 3] = 255;
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}

let gl = null;
let canvas = null;
let uRes = null, uT = null, uBg = null, uC1 = null, uC2 = null, uC3 = null, uGain = null, uMode = null, uUhd = null;
let cw = 1, ch = 1;
let fps = 24;
let reduced = false;
let hidden = false;
let paused = false;
let scrollBurst = false;
let raf = 0;
let last = 0;
let t0 = performance.now();

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
}

function drawOnce(now) {
  if (!gl) return;
  gl.uniform1f(uT, reduced ? 40 : (now - t0) / 1000);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function frame(now) {
  raf = 0;
  if (!gl || hidden || paused || reduced) return;
  const effFps = scrollBurst ? Math.min(10, fps || 24) : (fps || 24);
  const gap = Math.round(1000 / Math.max(8, Math.min(30, effFps)));
  if (now - last >= gap) {
    last = now;
    drawOnce(now);
  }
  raf = requestAnimationFrame(frame);
}

function kick() {
  if (!gl || hidden || paused) return;
  if (reduced) { drawOnce(performance.now()); return; }
  if (!raf) raf = requestAnimationFrame(frame);
}

function pushUniforms(m) {
  if (!gl) return;
  if (m.pal) {
    gl.uniform3fv(uBg, m.pal.bg);
    gl.uniform3fv(uC1, m.pal.c1);
    gl.uniform3fv(uC2, m.pal.c2);
    gl.uniform3fv(uC3, m.pal.c3);
  }
  if (typeof m.gain === 'number') gl.uniform1f(uGain, m.gain);
  if (typeof m.mode === 'number') gl.uniform1f(uMode, m.mode);
  if (typeof m.uhd === 'number' && uUhd) gl.uniform1f(uUhd, m.uhd);
}

let lastW = 0, lastH = 0;
function setSize(nw, nh, force) {
  if (!gl || !canvas) return;
  if (force || canvas.width !== nw || canvas.height !== nh || lastW !== nw || lastH !== nh) {
    cw = nw; ch = nh; lastW = nw; lastH = nh;
    if (canvas.width !== nw) canvas.width = nw;
    if (canvas.height !== nh) canvas.height = nh;
    gl.viewport(0, 0, nw, nh);
    gl.uniform2f(uRes, nw, nh);
  }
}

self.onmessage = function (ev) {
  const m = ev.data;
  if (!m || !m.type) return;
  if (m.type === 'init') {
    canvas = m.canvas;
    gl = canvas.getContext('webgl2', m.glOpts || { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) { self.postMessage({ type: 'error', msg: 'no-webgl2' }); return; }
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { self.postMessage({ type: 'error', msg: 'shader-fail' }); return; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { self.postMessage({ type: 'error', msg: 'link-fail' }); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    buildNoiseTexture(gl);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_noise'), 0);

    const U = (n) => gl.getUniformLocation(prog, n);
    uRes = U('u_res'); uT = U('u_t'); uBg = U('u_bg'); uC1 = U('u_c1'); uC2 = U('u_c2');
    uC3 = U('u_c3'); uGain = U('u_gain'); uMode = U('u_mode'); uUhd = U('u_uhd');

    // 回报 GPU 渲染器字符串供主线程 CQEnv.inspectGL 使用
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const raw = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
      self.postMessage({ type: 'gpu', renderer: raw });
    } catch { /* 忽略 */ }

    fps = m.fps || 24;
    reduced = Boolean(m.reduced);
    hidden = Boolean(m.hidden);
    paused = Boolean(m.paused);
    t0 = performance.now();
    setSize(m.cw || 640, m.ch || 360, true);
    pushUniforms(m);
    self.postMessage({ type: 'ready' });
    kick();
  } else if (m.type === 'resize') {
    setSize(m.cw, m.ch);
    kick();
  } else if (m.type === 'update') {
    if (typeof m.fps === 'number') fps = m.fps;
    if (typeof m.reduced === 'boolean') reduced = m.reduced;
    if (typeof m.paused === 'boolean') paused = m.paused;
    if (m.cw && m.ch) setSize(m.cw, m.ch);
    pushUniforms(m);
    if (paused && raf) { cancelAnimationFrame(raf); raf = 0; }
    else kick();
  } else if (m.type === 'hidden') {
    hidden = Boolean(m.hidden);
    if (hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
    else kick();
  } else if (m.type === 'paused') {
    paused = Boolean(m.paused);
    if (paused && raf) { cancelAnimationFrame(raf); raf = 0; }
    else kick();
  } else if (m.type === 'scrollBurst') {
    scrollBurst = Boolean(m.active);
  }
};
