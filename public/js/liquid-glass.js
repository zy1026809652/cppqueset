/**
 * liquid-glass.js —— 自研 WebGL2 液态玻璃（iOS 26/27 风格）
 *
 * 按「Two-Pass FBO + SDF 折射 + 13-tap 高斯」方法实现，替换原来的
 * glasskit-js（每元素一个 WebGL 上下文，最多 6 个，且要把真实背景换成一张图）。
 *
 * 管线：
 *   Pass 1  BG_FS   ：程序化背景（渐变 + 三团色斑 + 64px 网格 + 柔光带）
 *                     → 渲染进 FBO → generateMipmap
 *   Pass 2  GLASS_FS：对每个玻璃面板的「边缘环带」做
 *                     · SDF 圆角矩形 + 解析法线
 *                     · 凸透镜折射（边缘 bend 最强，向内衰减）
 *                     · mipmap + 13-tap 高斯（边缘更清晰，内部更糊）
 *                     · RGB 色散（仅高曲率边缘）
 *                     · 双向高光（主光 + 对侧内反射）+ 极淡接触阴影
 *
 * 关键取舍：面板中心保持透明（discard），中央仍由 CSS 的 40px 高斯模糊
 * 负责可读性；WebGL 只画 14–22px 的「玻璃厚度」。这样文字永远不会被
 * 折射层糊住，也不会再出现「整块面板铺白板」。
 *
 * 降级：WebGL2 不可用 / lite / static / 减少透明度偏好 → 直接退出，
 * 页面保留纯 CSS 玻璃，不报错、不白屏。
 */
(function () {
  'use strict';

  const root = document.documentElement;
  let cachedReduced = false;
  try {
    const rmMql = matchMedia('(prefers-reduced-motion: reduce)');
    cachedReduced = rmMql.matches;
    if (rmMql.addEventListener) rmMql.addEventListener('change', (e) => { cachedReduced = e.matches; });
  } catch { cachedReduced = false; }
  let cachedCfg = null;
  let cachedSkin = root.dataset.skin || '';
  const readCfg = () => (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function'
    ? window.CQFxTier.getConfig()
    : {
        allowWebGL: !(root.dataset.perf === 'lite' || root.dataset.perf === 'static'),
        dprCap: root.dataset.perf === 'full' ? 2 : 1.5,
        glassScale: root.dataset.perf === 'full' ? 1.2 : 1.0,
      });
  const getCfg = () => cachedCfg || (cachedCfg = readCfg());
  let rectsDirty = true;
  let rectsDynamicUntil = 0;
  let lastBgAt = 0;
  let bgDirty = true;
  let lastPointerAt = 0;
  let clearedEmpty = false;
  try {
    if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  } catch { /* 老浏览器没有这个媒体查询 */ }

  /* ------------------------------------------------------------ 画布 */
  const canvas = document.createElement('canvas');
  canvas.className = 'lg-stage';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', window.CQEnv ? window.CQEnv.webglOpts('glass') : {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
  });
  if (!gl) return;
  if (window.CQEnv && typeof window.CQEnv.inspectGL === 'function') window.CQEnv.inspectGL(gl);
  let activeProg = null;
  let blendOn = null;
  let boundTex = null;

  let DPR_CAP = getCfg().dprCap || 1.5;
  let MAX_PANELS = Math.max(4, Math.min(18, Math.round(10 * (getCfg().glassScale || 1))));

  /* ------------------------------------------------------------ 着色器 */
  const VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  /* Pass 1：程序化背景。参数与 premium.css 的 body::before 对齐，
     并适度放大色斑/网格对比，让边缘折射有细节可抓。 */
  const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uScreen;
uniform float uDark;
uniform vec3 uAccent;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uTime;

float softBlob(vec2 uv, vec2 c, vec2 r) {
  vec2 d = (uv - c) / r;
  return smoothstep(1.0, 0.0, length(d));
}

void main() {
  // CSS 坐标：y 向下，和 body::before 的 at x% y% 一致
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float t = uTime;

  vec3 col = mix(uC1, uC2, smoothstep(0.0, 0.5, uv.y));
  col = mix(col, uC3, smoothstep(0.45, 1.0, uv.y));

  // 三团色斑：极慢漂移，幅度 < 1%，肉眼几乎静止
  vec2 d1 = vec2(sin(t * 0.11) * 0.008, cos(t * 0.09) * 0.006);
  vec2 d2 = vec2(cos(t * 0.07) * 0.007, sin(t * 0.12) * 0.005);
  col += uAccent * softBlob(uv, vec2(0.10, -0.02) + d1, vec2(0.58, 0.46)) * (uDark > 0.5 ? 0.72 : 0.66);
  col += vec3(0.73, 0.70, 0.88) * softBlob(uv, vec2(0.92, 0.04) + d2, vec2(0.46, 0.40)) * (uDark > 0.5 ? 0.26 : 0.44);
  col += vec3(0.91, 0.78, 0.55) * softBlob(uv, vec2(0.78, 1.00) - d1, vec2(0.54, 0.44)) * (uDark > 0.5 ? 0.18 : 0.36);

  // 64px 网格：只作为折射的「高频骨架」，比页面上的网格略强一点点
  vec2 gp = uv * uScreen / 64.0;
  vec2 gf = abs(fract(gp) - 0.5);
  vec2 fw = fwidth(gp) * 1.1;
  float gx = 1.0 - smoothstep(0.5 - fw.x, 0.5, gf.x);
  float gy = 1.0 - smoothstep(0.5 - fw.y, 0.5, gf.y);
  col += vec3(uDark > 0.5 ? 0.62 : 0.26) * max(gx, gy) * 0.8;

  // 45° 细斜线：折射时会被拉成波纹，是「玻璃后面真有东西」的关键证据
  float sp = (uv.x + uv.y) * uScreen.y / 26.0;
  float sl = abs(fract(sp) - 0.5);
  float sfw = max(fwidth(sp) * 1.4, 0.001);
  float streak = 1.0 - smoothstep(0.5 - sfw, 0.5, sl);
  col += vec3(0.55, 0.74, 0.78) * streak * (uDark > 0.5 ? 0.085 : 0.055);

  // 斜向柔光带：让边缘折射有一条可弯的亮带
  float band = sin((uv.x * 0.72 + uv.y) * 6.28318 + 1.15) * 0.5 + 0.5;
  col += vec3(1.0) * band * band * (uDark > 0.5 ? 0.018 : 0.032);

  outColor = vec4(col, 1.0);
}`;

  /* Pass 2：Instanced 玻璃边缘环带（一次 drawArraysInstanced 绘制所有可见面板） */
  const GLASS_VS = `#version 300 es
layout(location = 0) in vec4 aRect;
layout(location = 1) in vec4 aParams;
uniform vec2 uCanvas;
uniform float uDpr;
flat out vec4 vRect;
flat out vec4 vParams;
void main() {
  float pad = ceil(aParams.y * 2.2 + 3.0 * uDpr);
  vec2 corner = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vec2 px = (aRect.xy - pad) + corner * (aRect.zw + pad * 2.0);
  vec2 ndc = (px / uCanvas) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  vRect = aRect;
  vParams = aParams;
}`;

  const GLASS_FS = `#version 300 es
precision highp float;
flat in vec4 vRect;
flat in vec4 vParams;
out vec4 outColor;
uniform sampler2D uBg;
uniform vec2 uCanvas;
uniform float uN;
uniform float uDisp;
uniform vec2 uLight;
uniform float uDark;
uniform float uLive;

/* 解析法线 + 超椭圆快速代数路径：n=4 用 sqrt(sqrt())、n=2 用 length()，消除每像素 15 次 pow() */
vec3 sdAndNormalSquircle(vec2 p, vec2 b, float r, float n) {
  vec2 sp = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 q = abs(p) - b + r;
  if (r < 0.5) {
    float d = max(q.x, q.y);
    return vec3(d, q.x >= q.y ? sp.x : 0.0, q.x >= q.y ? 0.0 : sp.y);
  }
  if (q.x <= 0.0 || q.y <= 0.0) {
    float d = max(q.x, q.y) - r;
    return vec3(d, q.x >= q.y ? sp.x : 0.0, q.x >= q.y ? 0.0 : sp.y);
  }
  float ax = q.x / r;
  float ay = q.y / r;
  float t;
  vec2 grad;
  if (abs(n - 4.0) < 0.05) {
    float ax2 = ax * ax, ay2 = ay * ay;
    float s = ax2 * ax2 + ay2 * ay2;
    t = sqrt(sqrt(s));
    grad = vec2(ax2 * ax, ay2 * ay);
  } else if (abs(n - 2.0) < 0.05) {
    t = sqrt(ax * ax + ay * ay);
    grad = vec2(ax, ay);
  } else {
    t = pow(pow(ax, n) + pow(ay, n), 1.0 / n);
    grad = vec2(pow(ax, n - 1.0), pow(ay, n - 1.0));
  }
  vec2 nv = grad * sp;
  float nl = length(nv);
  nv = nl > 1e-5 ? nv / nl : vec2(0.0, 1.0);
  return vec3((t - 1.0) * r, nv);
}

/* 平滑最小值：把「亮边」和「内侧折射带」融成一条连续的厚度 */
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

const vec2 HEX[6] = vec2[6](
  vec2(1.0, 0.0),
  vec2(0.5, 0.8660254),
  vec2(-0.5, 0.8660254),
  vec2(-1.0, 0.0),
  vec2(-0.5, -0.8660254),
  vec2(0.5, -0.8660254)
);

vec3 tap(vec2 uv, float lod) {
  return textureLod(uBg, clamp(uv, 0.0015, 0.9985), lod).rgb;
}

/* 7 抽样六边形 + 硬件三线性 mipmap：与 13 抽样高斯等足迹，纹理查询减少近半 */
vec3 frosted7(vec2 uv, float lod, float rad) {
  vec3 c = tap(uv, lod) * 0.28;
  float l2 = lod + 0.35;
  for (int i = 0; i < 6; i++) {
    c += tap(uv + HEX[i] * rad, l2) * 0.12;
  }
  return c;
}

void main() {
  float radius = vParams.x;
  float rim = vParams.y;
  float refractAmt = vParams.z;
  float blurAmt = vParams.w;
  vec2 frag = gl_FragCoord.xy;
  vec2 halfSize = vRect.zw * 0.5;
  vec2 p = frag - (vRect.xy + halfSize);
  vec3 dn = sdAndNormalSquircle(p, halfSize, radius, uN);
  float d = dn.x;

  // 环带以内：完全不画，中央交给 CSS 高斯模糊与 DOM 文本
  if (d < -rim) discard;
  // 阴影范围以外：不画
  if (d > rim * 2.2) discard;

  vec2 n = dn.yz;

  float depth = clamp(-d / rim, 0.0, 1.0);   // 0 = 最外缘，1 = 环带内侧
  float b0 = 1.0 - depth;
  float bend = b0 * sqrt(b0);                // fast-ALU 等效 pow(b0, 1.5–1.65)

  vec2 uv = frag / uCanvas;
  vec2 off = n * bend * refractAmt;

  // mipmap 负责大范围模糊，7 抽样六边形消除 mip 块状感；R/B 色散复用高阶 mip 单次采样（总计 9 次 vs 39 次！）
  float lod = clamp(blurAmt / 6.0, 0.0, 4.5);
  float localLod = mix(lod * 0.34, lod, smoothstep(0.0, 0.16, depth));
  float rad = blurAmt * 0.85 * mix(0.22, 1.0, smoothstep(0.0, 0.22, depth)) / min(uCanvas.x, uCanvas.y);

  vec3 base = frosted7(uv + off / uCanvas, localLod, rad);

  // 色散：R/B 通道沿法线错开，只在高曲率边缘明显
  float disp = uDisp * bend;
  float dLod = localLod + 0.65;
  vec3 col;
  col.r = tap(uv + off * (1.0 + disp) / uCanvas, dLod).r;
  col.g = base.g;
  col.b = tap(uv + off * (1.0 - disp) / uCanvas, dLod).b;

  // 玻璃会把后面的颜色「提」一点：饱和度 + 极轻的乳白
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.26);
  col *= uDark > 0.5 ? 1.07 : 1.04;
  col = mix(col, vec3(uDark > 0.5 ? 0.12 : 0.98), uDark > 0.5 ? 0.03 : 0.05);

  // 双高光：左上主光 + 右下内反射（方向随鼠标缓慢偏移，fast-ALU 幂近似）
  float l1 = max(dot(n, uLight), 0.0);
  float l2 = max(dot(n, -uLight), 0.0);
  vec3 hi = vec3(1.0) * (l1 * l1) * (uDark > 0.5 ? 0.46 : 0.66);
  hi += vec3(0.72, 0.88, 1.0) * (l2 * l2 * l2) * (uDark > 0.5 ? 0.20 : 0.26);

  // 内侧暗线：玻璃在边框里侧压一道很淡的影，边缘才有「厚度」
  float inner = smoothstep(-rim * 0.62, -rim * 0.34, d) * (1.0 - smoothstep(-rim * 0.14, -rim * 0.02, d));
  col *= 1.0 - inner * (uDark > 0.5 ? 0.18 : 0.10);

  // 外侧 1px 亮边 + 内侧渐隐；亮边随光照方向变化，避免「四周一样亮」的塑料框
  float edge = smoothstep(-1.4, 0.0, d) * (1.0 - smoothstep(0.0, 1.6, d));
  float facing = 0.32 + 0.68 * max(dot(n, uLight), 0.0);
  float r0 = clamp(1.0 + d / rim, 0.0, 1.0);
  float rimA = r0 * sqrt(r0);
  float band = smin(rimA, edge, 0.32);

  col = col + hi * band + vec3(1.0) * edge * facing * (uDark > 0.5 ? 0.30 : 0.46);

  float alpha = band * (uDark > 0.5 ? 0.34 : 0.30) + edge * facing * 0.14;   // 边缘高光峰值 0.28 上下

  // 面板外侧极淡接触阴影，强化「玻璃有厚度」
  if (d > 0.0) {
    float sh = exp(-d / max(rim * 0.85, 1.0)) * (uDark > 0.5 ? 0.14 : 0.075);
    col = vec3(0.015, 0.022, 0.04);
    alpha = sh;
  }

  outColor = vec4(col, clamp(alpha, 0.0, 1.0) * uLive);
}`;

  /* ------------------------------------------------------------ GL 工具 */
  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('shader: ' + log);
    }
    return sh;
  }
  function link(vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error('link: ' + gl.getProgramInfoLog(p));
    }
    return p;
  }
  function uniforms(prog, names) {
    const map = {};
    names.forEach((n) => { map[n] = gl.getUniformLocation(prog, n); });
    return map;
  }

  let bgProg, glassProg, bgU, glassU, bgTex, fbo;
  try {
    bgProg = link(VS, BG_FS);
    glassProg = link(GLASS_VS, GLASS_FS);
    bgU = uniforms(bgProg, ['uScreen', 'uDark', 'uAccent', 'uC1', 'uC2', 'uC3', 'uTime']);
    glassU = uniforms(glassProg, [
      'uBg', 'uCanvas', 'uDpr', 'uN', 'uDisp', 'uLight', 'uDark', 'uLive',
    ]);
    bgTex = gl.createTexture();
    fbo = gl.createFramebuffer();
  } catch (err) {
    console.warn('[liquid-glass] 初始化失败，保留 CSS 玻璃：', err && err.message);
    return;
  }

  gl.bindTexture(gl.TEXTURE_2D, bgTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Pass 1 空 VAO；Pass 2 Instanced VAO（最多 32 个面板，每实例 8 floats = 32 bytes）
  const INST_MAX = 32;
  const INST_STRIDE = 8;
  const instData = new Float32Array(INST_MAX * INST_STRIDE);
  const bgVao = gl.createVertexArray();
  const glassVao = gl.createVertexArray();
  const instBuf = gl.createBuffer();
  gl.bindVertexArray(glassVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, instData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, INST_STRIDE * 4, 0);
  gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, INST_STRIDE * 4, 16);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(bgVao);

  /* ------------------------------------------------------------ 面板场景 */
  /* CSS 的 corner-shape 与这里的 SDF 必须同阶：支持超椭圆时两边都用 4 阶，
     不支持时 CSS 退回圆弧、这里同步退回 n=2，玻璃边缘才不会在转角错位。 */
  const SQUIRCLE_OK = (() => {
    try { return CSS.supports('corner-shape', 'superellipse(3.4)'); } catch { return false; }
  })();
  const SQ_N = SQUIRCLE_OK ? 3.4 : 2;

  /* rim / refract / blur 都是 CSS 像素，绘制时再乘 dpr */
  /* 数值按 docs/glass-lab/ios26-spec.md 收敛：
     模糊 小控件 8 / 大面板 14（>16 就退回 2024 年的磨砂玻璃），
     折射位移按半径比例动态算出（上限 18px），避免把背景搅成浆。
     注意：.pane-work 绝不接管，保证 CodeMirror 零合成层干扰。 */
  const SCENES = [
    { sel: '.cz-panel', radius: 26, rim: 14, refract: 14, blur: 14 },
    { sel: '.dsk-sheet.is-on', radius: 26, rim: 14, refract: 14, blur: 14 },
    { sel: '.wn-card', radius: 26, rim: 14, refract: 14, blur: 14 },
    { sel: '.modal-card', radius: 22, rim: 12, refract: 12, blur: 14 },
    { sel: '.dsk-window', radius: 22, rim: 13, refract: 13, blur: 14 },
    { sel: '.auth-card', radius: 22, rim: 12, refract: 12, blur: 14 },
    { sel: '.login-card', radius: 22, rim: 12, refract: 12, blur: 14 },
    { sel: '.kb-read', radius: 24, rim: 12, refract: 11, blur: 13 },
    { sel: '.pane-problem', radius: 22, rim: 12, refract: 11, blur: 13 },
    { sel: '.kb-module', radius: 22, rim: 11, refract: 11, blur: 12 },
    { sel: '.progress-card', radius: 20, rim: 10, refract: 10, blur: 12 },
    { sel: '.ms-levels', radius: 20, rim: 10, refract: 10, blur: 12 },
    { sel: '.tutor-panel', radius: 20, rim: 11, refract: 11, blur: 14 },
    { sel: '.fb-panel', radius: 20, rim: 11, refract: 11, blur: 14 },
    { sel: '.today-panel', radius: 20, rim: 10, refract: 10, blur: 12 },
    { sel: '.ad-kpi', radius: 18, rim: 10, refract: 10, blur: 12 },
    { sel: '.ad-insight-card', radius: 18, rim: 10, refract: 10, blur: 12 },
    { sel: '.site-foot', radius: 18, rim: 9, refract: 9, blur: 12 },
    { sel: '.veil-box', radius: 20, rim: 11, refract: 11, blur: 14 },
  ];

  let W = 1, H = 1, dpr = 1;
  let bgW = 2, bgH = 2;
  let live = [];        // [{ el, scene, rect }]
  let scanTimer = 0;
  let liveT = 0;        // 全局淡入
  let lightX = -0.5, lightY = 0.72;
  let targetLX = -0.5, targetLY = 0.72;
  let palette = null;
  let stopped = false;
  let raf = 0;
  let last = 0;
  let bgScale = getCfg().glassScale > 1 ? 0.55 : 0.42;
  let tierPaused = !getCfg().allowWebGL;
  let frameGap = 0;

  let colorProbe = null;
  function readColor(str, fallback) {
    if (!str) return fallback;
    const s = String(str).trim();
    try {
      if (!colorProbe) colorProbe = document.createElement('canvas').getContext('2d');
      colorProbe.fillStyle = '#000';
      colorProbe.fillStyle = s;
      const norm = colorProbe.fillStyle;
      if (norm && norm[0] === '#') {
        const h = norm.slice(1);
        const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
        return [parseInt(full.slice(0, 2), 16) / 255, parseInt(full.slice(2, 4), 16) / 255, parseInt(full.slice(4, 6), 16) / 255];
      }
      const m = /rgba?\(([^)]+)\)/i.exec(norm || '');
      if (m) {
        const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
        if (p.length >= 3) return [p[0] / 255, p[1] / 255, p[2] / 255];
      }
    } catch { /* ignore */ }
    return fallback;
  }

  function readPalette() {
    const cs = getComputedStyle(root);
    const dark = root.dataset.theme === 'dark';
    const bg = readColor(cs.getPropertyValue('--bg'), dark ? [0.06, 0.08, 0.11] : [0.92, 0.94, 0.97]);
    const bg2 = readColor(cs.getPropertyValue('--bg-2'), bg);
    const accent = readColor(cs.getPropertyValue('--sk-a1') || cs.getPropertyValue('--accent') || cs.getPropertyValue('--cyan'), [0.04, 0.52, 1.0]);
    const a2 = readColor(cs.getPropertyValue('--sk-a2') || cs.getPropertyValue('--accent-2') || cs.getPropertyValue('--magenta'), accent);
    const a3 = readColor(cs.getPropertyValue('--sk-a3') || cs.getPropertyValue('--accent-3') || cs.getPropertyValue('--amber'), a2);
    return {
      dark,
      accent,
      a2,
      a3,
      c1: bg,
      c2: bg2,
      c3: [
        bg[0] * 0.85 + a3[0] * 0.15,
        bg[1] * 0.85 + a3[1] * 0.15,
        bg[2] * 0.85 + a3[2] * 0.15,
      ],
    };
  }

  function resize() {
    const nw = Math.max(1, window.innerWidth);
    const nh = Math.max(1, window.innerHeight);
    const maxTex = Math.min(3840, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 3840);
    const cfg = getCfg();
    const lowCap = (window.CQEnv && window.CQEnv.isLowEndLaptop && !cfg.superRes4K && !cfg.ultimateFx && (cfg.glassScale || 1) < 1) ? 1.0 : Math.min(DPR_CAP, 2);
    const sd = Math.min(window.devicePixelRatio || 1, lowCap);
    const targetW = Math.min(maxTex, Math.max(1, Math.floor(nw * sd)));
    const targetH = Math.min(maxTex, Math.max(1, Math.floor(nh * sd)));
    const nextBgW = Math.max(2, Math.floor(targetW * bgScale));
    const nextBgH = Math.max(2, Math.floor(targetH * bgScale));
    // 尺寸与 FBO 未变时直接返回：彻底消除 checkFramebufferStatus 同步 GPU 管线阻塞
    if (targetW === W && targetH === H && nextBgW === bgW && nextBgH === bgH && canvas.width === W && canvas.height === H) {
      return;
    }
    W = targetW;
    H = targetH;
    dpr = W / nw;
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = nw + 'px';
    canvas.style.height = nh + 'px';

    bgW = nextBgW;
    bgH = nextBgH;
    gl.bindTexture(gl.TEXTURE_2D, bgTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, bgW, bgH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bgTex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    bgDirty = true;
    rectsDirty = true;
    if (!ok) throw new Error('FBO 不完整');
  }

  function visible(el) {
    if (!el || !el.isConnected) return false;
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    return true;
  }

  function topOverlay() {
    const selectors = ['.veil:not([hidden])', '.wn:not([hidden])', '.dsk-sheet.is-on', '.modal:not([hidden])', '.cz.is-open'];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && visible(el)) return el;
    }
    return null;
  }

  function scan() {
    const seen = new Set();
    const out = [];
    const overlay = topOverlay();
    for (const scene of SCENES) {
      let list;
      try { list = document.querySelectorAll(scene.sel); } catch { continue; }
      for (const el of list) {
        if (seen.has(el) || !visible(el)) continue;
        // 遮挡保护：模态窗/商城抽屉打开时，绝不把底层面板的玻璃边缘画穿到上层
        if (overlay && !overlay.contains(el) && el !== overlay) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 90 || r.height < 26) continue;
        const cssR = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        if (cssR < 2) continue;
        const area = r.width * r.height;
        const sticky = scene.sel === '.cz-panel' || scene.sel === '.modal-card' || scene.sel === '.dsk-sheet.is-on' || scene.sel === '.wn-card';
        out.push({ el, scene, area, sticky, cssR });
        seen.add(el);
      }
    }
    out.sort((a, b) => (b.sticky - a.sticky) || (b.area - a.area));
    const picked = out.slice(0, MAX_PANELS);

    // 回收不再入选的元素上的标记
    const sx = window.scrollX || 0;
    const sy = window.scrollY || 0;
    for (const p of live) {
      if (!picked.some((x) => x.el === p.el)) p.el.classList.remove('lg-live');
    }
    live = picked.map((x) => {
      const r = x.el.getBoundingClientRect();
      const pos = getComputedStyle(x.el).position;
      const fixed = pos === 'fixed' || pos === 'sticky' || Boolean(x.el.closest('.cz-panel, .modal-card, .dsk-sheet, .wn-card, .tutor-panel, .fb-panel, .veil-box, .topbar'));
      return {
        el: x.el,
        scene: x.scene,
        rect: null,
        cssR: x.cssR,
        fixed,
        docLeft: fixed ? r.left : r.left + sx,
        docTop: fixed ? r.top : r.top + sy,
        wCss: r.width,
        hCss: r.height,
      };
    });
    for (const p of live) p.el.classList.add('lg-live');
    rectsDirty = false;
    clearedEmpty = false;
    kick();
  }

  function scheduleScan(delay) {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      scan();
    }, delay == null ? 180 : delay);
  }

  let cachedScrollX = window.scrollX || 0;
  let cachedScrollY = window.scrollY || 0;
  let cachedVH = window.innerHeight || 720;

  function refreshScrollCache() {
    cachedScrollX = window.scrollX || 0;
    cachedScrollY = window.scrollY || 0;
    cachedVH = window.innerHeight || 720;
  }

  function refreshDocRect(p, sx, sy) {
    const r = p.el.getBoundingClientRect();
    p.docLeft = p.fixed ? r.left : r.left + sx;
    p.docTop = p.fixed ? r.top : r.top + sy;
    p.wCss = r.width;
    p.hCss = r.height;
  }

  function rectOf(p, sx, sy, vh) {
    if (p.wCss < 2 || p.hCss < 2) return null;
    const left = p.fixed ? p.docLeft : p.docLeft - sx;
    const top = p.fixed ? p.docTop : p.docTop - sy;
    const bottom = top + p.hCss;
    if (bottom < -2 || top > vh + 2) return null;
    return {
      x: left * dpr,
      y: (vh - bottom) * dpr,
      w: p.wCss * dpr,
      h: p.hCss * dpr,
    };
  }

  /* ------------------------------------------------------------ 渲染 */
  const t0 = performance.now();

  function drawBg(now) {
    const isUltimate = Boolean(getCfg().ultimateFx);
    if (!bgDirty && !isUltimate) return;
    const lowBus = window.CQFrameBus && window.CQFrameBus.shouldStagger();
    const minBgGap = lowBus ? 66 : 50;
    if (!bgDirty && now - lastBgAt < minBgGap) return;
    if (!bgDirty && lowBus && window.CQFrameBus.next() === 0) return;
    lastBgAt = now;
    bgDirty = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, bgW, bgH);
    gl.bindVertexArray(bgVao);
    if (blendOn !== false) { gl.disable(gl.BLEND); blendOn = false; }
    if (activeProg !== bgProg) { gl.useProgram(bgProg); activeProg = bgProg; }

    const time = cachedReduced ? 0 : (now - t0) / 1000;

    gl.uniform2f(bgU.uScreen, window.innerWidth, window.innerHeight);
    gl.uniform1f(bgU.uDark, palette.dark ? 1 : 0);
    gl.uniform3f(bgU.uAccent, palette.accent[0], palette.accent[1], palette.accent[2]);
    gl.uniform3f(bgU.uC1, palette.c1[0], palette.c1[1], palette.c1[2]);
    gl.uniform3f(bgU.uC2, palette.c2[0], palette.c2[1], palette.c2[2]);
    gl.uniform3f(bgU.uC3, palette.c3[0], palette.c3[1], palette.c3[2]);
    gl.uniform1f(bgU.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (boundTex !== bgTex) { gl.bindTexture(gl.TEXTURE_2D, bgTex); boundTex = bgTex; }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function packInstances(now) {
    const cfg = getCfg();
    const skNow = cachedSkin;
    const isHeroSkin = skNow === 'sk-desktop' || skNow === 'sk-dunhuang' || skNow === 'sk-aurora-veil';
    const is4k = Boolean(cfg.superRes4K);
    const isUltimate = Boolean(cfg.ultimateFx);
    const refractBoost = (isHeroSkin ? 1.18 : 1.0) * (is4k ? 1.24 : (isUltimate ? 1.16 : 1.0));
    const measureRects = rectsDirty || now < rectsDynamicUntil;
    if (measureRects) refreshScrollCache();
    // 绝不在高频渲染帧内直接读取 window.scrollX/scrollY（会触发 Blink ForcedStyleAndLayout！）
    const sx = cachedScrollX;
    const sy = cachedScrollY;
    const vh = cachedVH;
    let count = 0;
    for (let i = 0; i < live.length && count < INST_MAX; i += 1) {
      const p = live[i];
      if (measureRects) refreshDocRect(p, sx, sy);
      // 滚动期用文档坐标纯减法求视口位置：零 getBoundingClientRect、零强制同步布局！
      const r = rectOf(p, sx, sy, vh);
      p.rect = r;
      if (!r) continue;
      const cssR = p.cssR;
      if (!Number.isFinite(cssR) || cssR < 2) continue;
      const minCss = Math.min(r.w, r.h) / dpr;
      const dynRim = Math.max(9, Math.min(20, minCss * 0.065));
      const dynRefract = Math.max(7, Math.min(20, dynRim * 0.95 * refractBoost));
      const o = count * INST_STRIDE;
      instData[o] = r.x;
      instData[o + 1] = r.y;
      instData[o + 2] = r.w;
      instData[o + 3] = r.h;
      instData[o + 4] = Math.min(cssR * dpr, Math.min(r.w, r.h) * 0.5);
      instData[o + 5] = dynRim * dpr;
      instData[o + 6] = dynRefract * dpr;
      instData[o + 7] = p.scene.blur;
      count += 1;
    }
    rectsDirty = false;
    return count;
  }

  function drawGlass(now, count) {
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!count) { clearedEmpty = true; return; }
    clearedEmpty = false;

    if (blendOn !== true) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      blendOn = true;
    }
    if (activeProg !== glassProg) {
      gl.useProgram(glassProg);
      activeProg = glassProg;
      gl.uniform1i(glassU.uBg, 0);
    }
    if (boundTex !== bgTex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      boundTex = bgTex;
    }
    const cfg = getCfg();
    const isUltimate = Boolean(cfg.ultimateFx);
    const is4k = Boolean(cfg.superRes4K);
    const orbit = isUltimate ? now * (is4k ? 0.00072 : 0.00055) : 0;
    const lx = Math.max(-1, Math.min(1, lightX + (isUltimate ? Math.sin(orbit) * (is4k ? 0.24 : 0.18) : 0)));
    const ly = Math.max(-1, Math.min(1, lightY + (isUltimate ? Math.cos(orbit * 0.85) * (is4k ? 0.18 : 0.14) : 0)));
    const skNow = cachedSkin;
    const isHeroSkin = skNow === 'sk-desktop' || skNow === 'sk-dunhuang' || skNow === 'sk-aurora-veil';
    const dispVal = is4k
      ? (isHeroSkin ? 0.086 : 0.070)
      : (isUltimate ? (isHeroSkin ? 0.068 : 0.056) : (isHeroSkin ? 0.058 : 0.045));

    gl.uniform2f(glassU.uCanvas, W, H);
    gl.uniform1f(glassU.uDpr, dpr);
    gl.uniform1f(glassU.uN, SQ_N);
    gl.uniform1f(glassU.uDisp, dispVal);   // 色散 = 位移的 4.5%–5.8%（规范区间 2–6%）
    gl.uniform2f(glassU.uLight, lx, ly);
    gl.uniform1f(glassU.uDark, palette.dark ? 1 : 0);
    gl.uniform1f(glassU.uLive, liveT);

    gl.bindVertexArray(glassVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, instData.subarray(0, count * INST_STRIDE));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  function kick() {
    if (!raf && !stopped && !tierPaused && !document.hidden) {
      raf = requestAnimationFrame(loop);
    }
  }

  function loop(now) {
    raf = 0;
    if (stopped || tierPaused || document.hidden) { last = now; return; }
    const cfg = getCfg();
    const isUltimate = Boolean(cfg.ultimateFx);
    const fxCnt = (window.FX && typeof window.FX.activeCount === 'function') ? window.FX.activeCount() : 0;
    const pointerMoving = Math.abs(targetLX - lightX) >= 0.002 || Math.abs(targetLY - lightY) >= 0.002;
    const active = scrollWakeOnly || liveT < 1 || rectsDirty || bgDirty || now < rectsDynamicUntil || pointerMoving || (now - lastPointerAt < 400);
    let gap = scrollWakeOnly ? Math.max(16, Math.round(frameGap * 0.5)) : (active ? Math.max(16, frameGap) : Math.max(50, frameGap));
    if (!scrollWakeOnly && fxCnt >= 3) gap = Math.max(gap, 58);
    else if (!scrollWakeOnly && fxCnt >= 2) gap = Math.max(gap, 42);
    if (now - last < gap) {
      raf = requestAnimationFrame(loop);
      return;
    }
    last = now;
    scrollWakeOnly = false;

    if (!live.length) {
      if (!clearedEmpty) {
        gl.viewport(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        clearedEmpty = true;
      }
      if (isUltimate) raf = requestAnimationFrame(loop);
      return;
    }

    if (!palette) { palette = readPalette(); bgDirty = true; }

    // 淡入，避免首帧硬闪
    if (liveT < 1) liveT = Math.min(1, liveT + 0.08);

    // 高光方向跟随鼠标（弹簧平滑）
    lightX += (targetLX - lightX) * 0.09;
    lightY += (targetLY - lightY) * 0.09;
    if (Math.abs(targetLX - lightX) < 0.002) lightX = targetLX;
    if (Math.abs(targetLY - lightY) < 0.002) lightY = targetLY;

    try {
      const count = packInstances(now);
      if (count > 0) drawBg(now);
      drawGlass(now, count);
    } catch (err) {
      stop(err);
      return;
    }

    // Tier <= 8 且画面完全静止时彻底休眠（0% CPU / 0% GPU），任意交互立即 kick() 唤醒
    const stillIdle = !isUltimate
      && liveT >= 1
      && !rectsDirty
      && !bgDirty
      && now >= rectsDynamicUntil
      && lightX === targetLX
      && lightY === targetLY;
    if (!stillIdle) raf = requestAnimationFrame(loop);
  }

  function stop(err) {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    canvas.remove();
    root.classList.remove('lg-ready');
    root.classList.add('lg-off');
    if (err) console.warn('[liquid-glass] 已停用，保留 CSS 玻璃：', err && err.message);
  }

  /* ------------------------------------------------------------ 事件 */
  function onResize() {
    clearTimeout(onResize.timer);
    onResize.timer = setTimeout(() => {
      try {
        resize();
        scan();
        liveT = 0;
      } catch (err) { stop(err); }
    }, 120);
  }

  function onPointer(e) {
    if (e.pointerType === 'touch') return;
    lastPointerAt = performance.now();
    targetLX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    targetLY = 1 - (e.clientY / Math.max(window.innerHeight, 1)) * 2;
    targetLX = Math.max(-1, Math.min(1, targetLX));
    targetLY = Math.max(-1, Math.min(1, targetLY));
    kick();
  }

  let scrollWakeOnly = false;
  const onScrollKick = () => { refreshScrollCache(); scrollWakeOnly = true; kick(); };
  const markDynamic = () => { rectsDynamicUntil = performance.now() + 420; kick(); };
  const onTransitionStart = (e) => {
    const prop = e && e.propertyName;
    if (prop !== 'transform' && prop !== 'width' && prop !== 'height' && prop !== 'top' && prop !== 'left' && prop !== 'right' && prop !== 'bottom') return;
    const t = e && e.target;
    if (!t || t.nodeType !== 1) return;
    // 特效插件临时变形/位移卡片时不触发全页玻璃重排检测
    if (window.FX && typeof window.FX.activeCount === 'function' && window.FX.activeCount() >= 1) {
      if (t.matches('.cz-panel, .modal-card, .wn-card') || t.closest('.cz-panel, .modal-card, .wn-card')) markDynamic();
      return;
    }
    if (t.matches('[data-glass], .cz-panel, .modal-card, .wn-card, .view, .panel, .kb-module') || t.closest('.cz-panel, .modal-card, .wn-card')) {
      markDynamic();
    }
  };
  window.addEventListener('scroll', onScrollKick, { passive: true, capture: true });
  document.addEventListener('pointerdown', (e) => {
    const t = e && e.target;
    if (t && t.closest && t.closest('.topbar, .cz-panel, .modal-card, .wn-card, .gdk')) markDynamic();
  }, { passive: true });
  document.addEventListener('transitionstart', onTransitionStart, { passive: true });

  // 主题 / 皮肤：只换 uniform，不重建纹理
  const themeObserver = new MutationObserver(() => {
    cachedSkin = root.dataset.skin || '';
    palette = readPalette();
    bgDirty = true;
    liveT = 0;
    kick();
  });
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-skin'] });

  window.addEventListener('themechange', () => { palette = readPalette(); bgDirty = true; liveT = 0; kick(); scheduleScan(60); });
  window.addEventListener('skinchanged', () => { cachedSkin = root.dataset.skin || ''; palette = readPalette(); bgDirty = true; liveT = 0; kick(); scheduleScan(60); });
  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; if (!document.hidden) kick(); });

  function isDecorativeMutation(mutations) {
    if (window.CQEnv && window.CQEnv.isDecorativeMutations(mutations)) return true;
    for (let i = 0; i < mutations.length; i += 1) {
      const m = mutations[i];
      const t = m.target;
      if (t && t.nodeType === 1 && (
        t.matches('.cz-trail-layer, .fxc-layer, .fxu-stage, .tutor, .tutor-fab, #cyberParticles, #toasts')
        || t.closest('.cz-trail-layer, .fxc-layer, .fxu-stage, .tutor, #cyberParticles')
        || (typeof t.className === 'string' && /(?:^|\s)(?:ux-|fxc-|fxu-)/.test(t.className))
      )) {
        continue;
      }
      const list = [];
      for (let j = 0; j < m.addedNodes.length; j += 1) list.push(m.addedNodes[j]);
      for (let j = 0; j < m.removedNodes.length; j += 1) list.push(m.removedNodes[j]);
      if (!list.length) return false;
      let onlyDeco = true;
      for (let j = 0; j < list.length; j += 1) {
        const n = list[j];
        if (!n) continue;
        if (n.nodeType === 3) {
          // 文本变更（如 ux-windvane-lv / ux-cipher）不应引发整页玻璃几何重扫
          continue;
        }
        if (n.nodeType !== 1) { onlyDeco = false; break; }
        const cn = typeof n.className === 'string' ? n.className : '';
        if (!n.matches('.cz-tr, .cz-trail-canvas, .mat-sheen, .mat-shard, .cy-particle, #cq4kSweep, .fx-trail-canvas, .fxc-layer, .fxu-stage, .apple-seg-pill')
          && !/(?:^|\s)(?:ux-|fxc-|fxu-)/.test(cn)) {
          onlyDeco = false;
          break;
        }
      }
      if (!onlyDeco) return false;
    }
    return true;
  }

  // SPA 路由与面板开合
  new MutationObserver((mutations) => {
    if (isDecorativeMutation(mutations)) return;
    rectsDirty = true;
    scheduleScan();
  }).observe(document.body, { childList: true, subtree: true });
  let lastInAdmin = Boolean(document.body && (document.body.classList.contains('admin') || document.body.classList.contains('admin-mode')));
  new MutationObserver(() => {
    const curAdmin = Boolean(document.body && (document.body.classList.contains('admin') || document.body.classList.contains('admin-mode')));
    if (curAdmin === lastInAdmin) return;
    lastInAdmin = curAdmin;
    syncTier();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('hashchange', () => { rectsDirty = true; scheduleScan(60); });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
  });

  /* ------------------------------------------------------------ 启动 */
  function syncTier() {
    if (stopped) return;
    cachedCfg = readCfg();
    cachedSkin = root.dataset.skin || '';
    const cfg = getCfg();
    const inAdmin = Boolean(document.body && (document.body.classList.contains('admin') || document.body.classList.contains('admin-mode')));
    const lgkActive = Boolean(
      root.classList.contains('lgk-active') ||
      (window.LiquidGlassKit && typeof window.LiquidGlassKit.getStats === 'function' && window.LiquidGlassKit.getStats().supported && cfg.allowGlassRefract)
    );
    tierPaused = !cfg.allowWebGL || inAdmin || lgkActive;
    DPR_CAP = cfg.dprCap || 1.5;
    frameGap = (cfg.fps || 30) >= 100 ? 0 : Math.round(1000 / Math.max(12, Math.min(60, cfg.fps || 30)));
    MAX_PANELS = cfg.superRes4K ? 32 : Math.max(4, Math.min(20, Math.round(10 * (cfg.glassScale || 1))));
    bgScale = cfg.superRes4K ? 0.5 : (cfg.glassScale > 1 ? 0.5 : 0.42);

    if (tierPaused) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      canvas.style.display = 'none';
      root.classList.remove('lg-ready');
      return;
    }
    if (!canvas.isConnected) document.body.appendChild(canvas);
    canvas.style.display = '';
    root.classList.add('lg-ready');
    resize();
    if (!palette) palette = readPalette();
    scan();
    kick();
  }

  window.addEventListener('fx-tier-change', syncTier);
  window.addEventListener('lgk-state-change', syncTier);

  function boot() {
    try {
      syncTier();
      // 首屏面板多是异步渲染的，补两次扫描
      setTimeout(() => { if (!tierPaused) scan(); }, 400);
      setTimeout(() => { if (!tierPaused) scan(); }, 1200);
    } catch (err) {
      stop(err);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  // 供调试：window.__lq.live / palette / stop()
  window.__lq = {
    get live() { return live; },
    get palette() { return palette; },
    scan,
    stop,
  };
})();
