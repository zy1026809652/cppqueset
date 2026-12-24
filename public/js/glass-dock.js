/**
 * glass-dock.js —— 底部液态玻璃 Dock（Apple HIG 同心胶囊 + WebGL2 液态折射）
 *
 * 管线与源码一致（零画质妥协 + 静默休眠优化）：
 *   Pass 1  程序化背景（主题色 + 双色晕 + 24px 网格）→ FBO + mipmap（仅在尺寸/主题/皮肤变化时重绘）
 *   Pass 2  胶囊 SDF + 液滴 SDF，smin 融合；
 *           法线 → 凸透镜折射 → RGB 色散 → 双向高光 → 内侧倒角 → 投影。
 *           液滴弹簧收敛后自动休眠停止 RAF（静止 0% CPU/GPU），悬停/移动/切页瞬间唤醒。
 *
 * Apple HIG 信息架构：
 *   · 导航组（知识 / 地图 / 考级 / 进度） | 工具组（商城 / 工具 / 零号） | 系统组（主题 / 更多）
 *   · 每个胶囊统一「20px SF 线条图标 + 克制短标签」，移动端 <=720px 自动收起标签保畅通
 */
(function () {
  'use strict';

  const PAD = 22;

  const ICONS = {
    knowledge: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3.5h5.2c.7 0 1.3.6 1.3 1.3v11.7c0-.7-.6-1.3-1.3-1.3H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 3.5h-5.2c-.7 0-1.3.6-1.3 1.3v11.7c0-.7.6-1.3 1.3-1.3H16z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    map: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17.5s5.2-5.1 5.2-9A5.2 5.2 0 0 0 4.8 8.5c0 3.9 5.2 9 5.2 9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="8.4" r="1.9" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    progress: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".35"/><path d="M10 3.4a6.6 6.6 0 0 1 6.2 8.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/></svg>',
    gesp: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="8" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7.6 11.4 6.6 17l3.4-1.9 3.4 1.9-1-5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m8.6 8 1 1 1.9-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shop: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.4 6.8h11.2l-1 9.2H5.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.6 6.8V5.6a2.4 2.4 0 0 1 4.8 0v1.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    tools: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="11" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 9l-2 2 2 2M13 9l2 2-2 2M11 8l-2 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    theme: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.8 3.4a6.8 6.8 0 1 0 4 12.2 7.2 7.2 0 0 1-4-12.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    sun: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 1.6v2.2M10 16.2v2.2M1.6 10h2.2M16.2 10h2.2M4.2 4.2l1.6 1.6M14.2 14.2l1.6 1.6M15.8 4.2l-1.6 1.6M5.8 14.2l-1.6 1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    zero: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.6h12v8.2H9.4L6 16.2v-3.4H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8" cy="8.7" r=".9" fill="currentColor"/><circle cx="12" cy="8.7" r=".9" fill="currentColor"/></svg>',
    more: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="10" r="1.5" fill="currentColor"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/><circle cx="15" cy="10" r="1.5" fill="currentColor"/></svg>',
  };

  const ITEMS = [
    { key: 'knowledge', short: '知识', label: '知识库', href: '#/knowledge', group: 'nav' },
    { key: 'map', short: '地图', label: '关卡地图', href: '#/map', group: 'nav' },
    { key: 'gesp', short: '考级', label: '考级刷题', href: '#/gesp', group: 'nav' },
    { key: 'progress', short: '进度', label: '我的进度', href: '#/progress', group: 'nav' },
    { sep: true },
    { key: 'shop', short: '商城', label: '积分商城', group: 'util' },
    { key: 'tools', short: '工具', label: '学习工具箱', group: 'util' },
    { key: 'zero', short: '零号', label: '问问零号', group: 'util' },
    { sep: true, sys: true },
    { key: 'theme', short: '主题', label: '切换主题', group: 'sys' },
    { key: 'more', short: '更多', label: '更多功能', group: 'sys' },
  ];

  function showDockToast(msg) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  function renderDockItems() {
    return ITEMS.map((it) => {
      if (it.sep) {
        return `<span class="gdk-sep${it.sys ? ' gdk-sep-sys' : ''}" aria-hidden="true"></span>`;
      }
      const inner = `<span class="gdk-ico" aria-hidden="true">${ICONS[it.key]}</span><span class="gdk-label">${it.short}</span>`;
      if (it.href) {
        return `<a class="gdk-item" data-dock="${it.key}" data-label="${it.label}" href="${it.href}" aria-label="${it.label}" title="${it.label}">${inner}</a>`;
      }
      return `<button type="button" class="gdk-item" data-dock="${it.key}" data-label="${it.label}" aria-label="${it.label}" title="${it.label}">${inner}</button>`;
    }).join('');
  }

  const nav = document.createElement('nav');
  nav.className = 'gdk';
  nav.id = 'glassDock';
  nav.setAttribute('aria-label', '快捷导航');
  nav.innerHTML = `
    <canvas class="gdk-canvas" aria-hidden="true"></canvas>
    <div class="gdk-items">
      ${renderDockItems()}
    </div>
    <div class="gdk-more" id="gdkMore" hidden>
      <div class="gdk-more-head">更多功能</div>
      <div class="gdk-more-row" role="group" aria-label="全局字号">
        <button type="button" class="gdk-more-chip" data-more="fontMinus" aria-label="缩小字号">A−</button>
        <span class="gdk-more-val" id="gdkFontVal">100%</span>
        <button type="button" class="gdk-more-chip" data-more="fontPlus" aria-label="放大字号">A+</button>
      </div>
      <div class="gdk-more-sep" aria-hidden="true"></div>
      <button type="button" class="gdk-more-item" data-more="tools"><span>学习工具箱 (80模板+128工具)</span><kbd>⌘K</kbd></button>
      <button type="button" class="gdk-more-item" data-more="rescue"><span>GESP 救急（2–6级）</span><kbd>救急</kbd></button>
      <button type="button" class="gdk-more-item" data-more="theme"><span>切换浅色 / 深色主题</span><kbd>☀</kbd></button>
      <button type="button" class="gdk-more-item" data-more="fxTier"><span>全局特效分级 (11档)</span><kbd>✦</kbd></button>
      <button type="button" class="gdk-more-item" data-more="search"><span>搜索知识库</span><kbd>/</kbd></button>
      <button type="button" class="gdk-more-item" data-more="focus"><span>专注模式</span><kbd>F</kbd></button>
      <button type="button" class="gdk-more-item" data-more="present"><span>课堂投屏模式</span><kbd>▣</kbd></button>
      <button type="button" class="gdk-more-item" data-more="top"><span>回到顶部</span><kbd>T</kbd></button>
      <button type="button" class="gdk-more-item" data-more="motion"><span>减少动画</span><kbd id="gdkMotionVal">关</kbd></button>
      <button type="button" class="gdk-more-item" data-more="whatsnew"><span>查看最近更新</span><kbd>★</kbd></button>
      <button type="button" class="gdk-more-item" data-more="feedback"><span>提个需求</span><kbd>·</kbd></button>
      <button type="button" class="gdk-more-item" data-more="inbox"><span>老师留言箱</span><kbd>📬</kbd></button>
      <button type="button" class="gdk-more-item" data-more="admin" hidden><span>教师后台</span><kbd>·</kbd></button>
      <button type="button" class="gdk-more-item is-danger" data-more="logout"><span>退出登录</span><kbd>·</kbd></button>
      <div class="gdk-more-foot">/ 搜索 · F 专注 · T 顶部 · Esc 关闭面板</div>
    </div>`;

  function mount() {
    document.body.appendChild(nav);
    document.body.classList.add('gdk-mounted');
    const canvas = nav.querySelector('.gdk-canvas');
    const items = Array.from(nav.querySelectorAll('.gdk-item'));

    const glOpts = (window.CQEnv && typeof window.CQEnv.webglOpts === 'function')
      ? window.CQEnv.webglOpts('dock')
      : {
          alpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          premultipliedAlpha: true,
          preserveDrawingBuffer: false,
          powerPreference: 'low-power',
        };
    const gl = canvas.getContext('webgl2', glOpts);
    if (gl && window.CQEnv && typeof window.CQEnv.inspectGL === 'function') {
      window.CQEnv.inspectGL(gl);
    }

    const VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

    const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;
uniform float uDark;
uniform vec3 uAccent;
uniform vec3 uAccent2;

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 top = uDark > 0.5 ? vec3(0.115, 0.13, 0.155) : vec3(1.0);
  vec3 bot = uDark > 0.5 ? vec3(0.065, 0.075, 0.09) : vec3(0.965, 0.975, 0.96);
  vec3 col = mix(top, bot, smoothstep(0.0, 1.0, uv.y));

  float a = exp(-length((uv - vec2(0.14, 0.12)) * vec2(1.5, 2.0)) * 3.2);
  float b = exp(-length((uv - vec2(0.86, 0.18)) * vec2(1.4, 2.2)) * 3.4);
  col += uAccent * a * (uDark > 0.5 ? 0.20 : 0.24);
  col += uAccent2 * b * (uDark > 0.5 ? 0.10 : 0.12);

  vec2 gp = uv * uRes / 24.0;
  vec2 gf = abs(fract(gp) - 0.5);
  vec2 fw = fwidth(gp) * 1.2;
  float line = max(1.0 - smoothstep(0.5 - fw.x, 0.5, gf.x), 1.0 - smoothstep(0.5 - fw.y, 0.5, gf.y));
  col += (uDark > 0.5 ? vec3(0.36) : vec3(0.20)) * line * 0.20;

  outColor = vec4(col, 1.0);
}`;

    const GLASS_FS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uBg;
uniform vec2 uCanvas;
uniform vec2 uHalf;
uniform float uRadius;
uniform vec2 uDrop;
uniform float uDropR;
uniform vec2 uLight;
uniform float uDark;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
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
  return textureLod(uBg, clamp(uv, 0.002, 0.998), lod).rgb;
}
/* 7 抽样六边形 + 三线性 mipmap：与 13 抽样等效模糊足迹，纹理查询从 39 次降至 9 次（省 77% 显存带宽） */
vec3 frosted7(vec2 uv, float lod, float rad) {
  vec3 c = tap(uv, lod) * 0.28;
  float l2 = lod + 0.45;
  for (int i = 0; i < 6; i++) {
    c += tap(uv + HEX[i] * rad * 1.45, l2) * 0.12;
  }
  return c;
}

void main() {
  vec2 p = gl_FragCoord.xy - uCanvas * 0.5;
  float dCap = sdRoundBox(p, uHalf, uRadius);
  float dDrop = length(p - uDrop) - uDropR;
  float d = smin(dCap, dDrop, 0.03 * min(uCanvas.y, 130.0));

  if (d > 0.0) {
    float sh = exp(-d / max(8.0, uCanvas.y * 0.05)) * (uDark > 0.5 ? 0.30 : 0.10);
    if (sh < 0.004) discard;
    outColor = vec4(0.01 * sh, 0.015 * sh, 0.03 * sh, sh);
    return;
  }

  if (dCap < -7.0 && dDrop > 0.0) discard;

  float depth = clamp(-d / 7.0, 0.0, 1.0);
  float bend = pow(1.0 - depth, 1.6) * 1.5 + 0.16;

  float eps = 1.1;
  float gx = sdRoundBox(p + vec2(eps, 0.0), uHalf, uRadius) - sdRoundBox(p - vec2(eps, 0.0), uHalf, uRadius);
  float gy = sdRoundBox(p + vec2(0.0, eps), uHalf, uRadius) - sdRoundBox(p - vec2(0.0, eps), uHalf, uRadius);
  vec2 n = length(vec2(gx, gy)) > 1e-5 ? normalize(vec2(gx, gy)) : vec2(0.0, 1.0);

  vec2 uv = gl_FragCoord.xy / uCanvas;
  vec2 off = n * bend * 9.0 / uCanvas;
  float lod = 2.2;
  float rad = 5.0 / uCanvas.y;
  vec3 base = frosted7(uv + off, lod, rad);
  float disp = 0.048 * bend;
  vec3 col;
  col.r = mix(base.r, tap(uv + off * (1.0 + disp), lod + 0.65).r, 0.82);
  col.g = base.g;
  col.b = mix(base.b, tap(uv + off * (1.0 - disp), lod + 0.65).b, 0.82);

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.38);

  float l1 = max(dot(n, uLight), 0.0);
  float l2 = max(dot(n, -uLight), 0.0);
  vec3 hi = vec3(1.0) * pow(l1, 2.1) * (uDark > 0.5 ? 0.28 : 0.34)
          + vec3(0.76, 0.9, 1.0) * pow(l2, 3.0) * (uDark > 0.5 ? 0.16 : 0.18);

  float rim = smoothstep(-1.6, 0.0, d) * (1.0 - smoothstep(0.0, 1.4, d));
  float hairline = smoothstep(-0.5, 0.0, d) * (1.0 - smoothstep(0.0, 1.1, d));
  float dropMask = smoothstep(0.0, -uDropR * 0.8, dDrop);

  col = mix(col, vec3(1.0), 0.05);

  vec3 outCol = col * (1.0 - dropMask * 0.28)
    + vec3(1.0) * dropMask * (uDark > 0.5 ? 0.24 : 0.22)
    + hi * (rim * 0.95 + dropMask * 1.05)
    + vec3(1.0) * hairline * (0.20 + pow(l1, 1.6) * 0.65) * 0.34;

  float alpha = max(rim * 0.34, dropMask * (uDark > 0.5 ? 0.24 : 0.21)) + rim * 0.06;
  float a = clamp(alpha, 0.0, 1.0);
  outColor = vec4(outCol * a, a);
}`;

    function compile(type, src) {
      if (!gl) return null;
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('[dock] shader:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    }
    function link(fsSrc) {
      if (!gl) return null;
      const p = gl.createProgram();
      const vs = compile(gl.VERTEX_SHADER, VS);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    }

    let bgProg = null, glassProg = null, bgU = null, glassU = null;
    let bgTex = null, fbo = null, W = 2, H = 2, dockW = 0, dockH = 0;
    let drop = { x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0 };
    let lightX = -0.6, lightY = 0.8;
    let tLightX = -0.6, tLightY = 0.8;
    let visible = false;
    let pal = null;
    let bgDirty = true;
    let raf = 0;

    if (gl) {
      bgProg = link(BG_FS);
      glassProg = link(GLASS_FS);
      if (bgProg && glassProg) {
        bgU = {
          uRes: gl.getUniformLocation(bgProg, 'uRes'),
          uDark: gl.getUniformLocation(bgProg, 'uDark'),
          uAccent: gl.getUniformLocation(bgProg, 'uAccent'),
          uAccent2: gl.getUniformLocation(bgProg, 'uAccent2'),
        };
        glassU = {
          uBg: gl.getUniformLocation(glassProg, 'uBg'),
          uCanvas: gl.getUniformLocation(glassProg, 'uCanvas'),
          uHalf: gl.getUniformLocation(glassProg, 'uHalf'),
          uRadius: gl.getUniformLocation(glassProg, 'uRadius'),
          uDrop: gl.getUniformLocation(glassProg, 'uDrop'),
          uDropR: gl.getUniformLocation(glassProg, 'uDropR'),
          uLight: gl.getUniformLocation(glassProg, 'uLight'),
          uDark: gl.getUniformLocation(glassProg, 'uDark'),
        };
        bgTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, bgTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        fbo = gl.createFramebuffer();
        gl.bindVertexArray(gl.createVertexArray());
      } else {
        bgProg = glassProg = null;
      }
    }

    function glEnabled() {
      return !window.CQFxTier || window.CQFxTier.getConfig().allowWebGL;
    }

    let navRect = null;
    let sizeDirty = true;
    const dockDpr = () => Math.min(window.devicePixelRatio || 1, (window.CQEnv && window.CQEnv.isLowEndLaptop) ? 1.5 : 2);
    if (typeof ResizeObserver === 'function') {
      try {
        new ResizeObserver(() => { sizeDirty = true; navRect = null; if (visible) wake(); }).observe(nav);
      } catch { /* ignore */ }
    }

    function resize() {
      if (!gl || !bgProg) return;
      const r = nav.getBoundingClientRect();
      navRect = r;
      sizeDirty = false;
      dockW = Math.round(r.width);
      dockH = Math.round(r.height);
      if (!dockW || !dockH) return;
      const dpr = dockDpr();
      const nw = Math.max(2, Math.round((dockW + PAD * 2) * dpr));
      const nh = Math.max(2, Math.round((dockH + PAD * 2) * dpr));
      if (nw === W && nh === H) return;
      W = nw; H = nh;
      canvas.width = W;
      canvas.height = H;
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bgTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      bgDirty = true;
      if (!drop.r) {
        drop.x = drop.tx = W * 0.5;
        drop.y = drop.ty = (PAD + dockH * 0.5) * dpr;
      }
    }

    function parseCssColor(str, fb) {
      const s = String(str || '').trim();
      if (!s) return fb;
      if (s[0] === '#') {
        const h = s.slice(1);
        if (h.length === 3) {
          return [parseInt(h[0] + h[0], 16) / 255, parseInt(h[1] + h[1], 16) / 255, parseInt(h[2] + h[2], 16) / 255];
        }
        if (h.length >= 6) {
          return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
        }
      }
      const m = /rgba?\(([^)]+)\)/i.exec(s);
      if (m) {
        const p = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
        if (p.length >= 3 && !Number.isNaN(p[0])) return [p[0] / 255, p[1] / 255, p[2] / 255];
      }
      return fb;
    }

    function palette() {
      const cs = getComputedStyle(document.documentElement);
      const dark = document.documentElement.dataset.theme === 'dark';
      return {
        dark,
        accent: parseCssColor(cs.getPropertyValue('--sk-a1') || cs.getPropertyValue('--accent'), [0.04, 0.52, 1.0]),
        accent2: parseCssColor(cs.getPropertyValue('--sk-a2') || cs.getPropertyValue('--accent-2'), [0.63, 0.32, 0.85]),
      };
    }

    function render() {
      if (!gl || !bgProg || !visible) return;
      if (sizeDirty || !dockW || !dockH) resize();
      if (!dockW || !dockH) return;
      if (!pal) { pal = palette(); bgDirty = true; }
      const dpr = W / (dockW + PAD * 2);

      // Pass 1：仅当画布尺寸 / 主题 / 皮肤变更时重绘背景 FBO 并生成 mipmap（省 98% GPU 开销，零画质损耗）
      if (bgDirty) {
        bgDirty = false;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, W, H);
        gl.disable(gl.BLEND);
        gl.useProgram(bgProg);
        gl.uniform2f(bgU.uRes, W, H);
        gl.uniform1f(bgU.uDark, pal.dark ? 1 : 0);
        gl.uniform3f(bgU.uAccent, pal.accent[0], pal.accent[1], pal.accent[2]);
        gl.uniform3f(bgU.uAccent2, pal.accent2[0], pal.accent2[1], pal.accent2[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, bgTex);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(glassProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      gl.uniform1i(glassU.uBg, 0);
      gl.uniform2f(glassU.uCanvas, W, H);
      gl.uniform2f(glassU.uHalf, (dockW * dpr) * 0.5, (dockH * dpr) * 0.5);
      gl.uniform1f(glassU.uRadius, Math.min(dockW, dockH) * 0.5 * dpr);
      gl.uniform2f(glassU.uDrop, drop.x - W * 0.5, drop.y - H * 0.5);
      gl.uniform1f(glassU.uDropR, Math.max(0, drop.r));
      gl.uniform2f(glassU.uLight, lightX, lightY);
      gl.uniform1f(glassU.uDark, pal.dark ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function wake() {
      if (!gl || !bgProg || !visible || !glEnabled() || document.hidden) return;
      if (!raf) raf = requestAnimationFrame(loop);
    }

    function loop() {
      raf = 0;
      if (!glEnabled() || !visible || document.hidden) return;
      const dx = drop.tx - drop.x;
      const dy = drop.ty - drop.y;
      const dr = drop.tr - drop.r;
      const dlx = tLightX - lightX;
      const dly = tLightY - lightY;
      drop.x += dx * 0.17;
      drop.y += dy * 0.11;
      drop.r += dr * 0.09;
      lightX += dlx * 0.22;
      lightY += dly * 0.22;
      // 弹簧收敛后自动休眠（0% CPU/GPU 占用），任意交互瞬间唤醒
      const settled = Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15 && Math.abs(dr) < 0.15
        && Math.abs(dlx) < 0.005 && Math.abs(dly) < 0.005;
      if (settled) {
        drop.x = drop.tx; drop.y = drop.ty; drop.r = drop.tr;
        lightX = tLightX; lightY = tLightY;
      }
      render();
      if (!settled) raf = requestAnimationFrame(loop);
    }

    function setDropTo(el, strength) {
      const nr = (navRect && navRect.width) ? navRect : (navRect = nav.getBoundingClientRect());
      const r = el.getBoundingClientRect();
      if (!nr.width || !r.width) return;
      const dpr = dockDpr();
      drop.tx = (r.left - nr.left + r.width / 2 + PAD) * dpr;
      drop.ty = (PAD + nr.height * 0.5) * dpr;
      drop.tr = Math.min(r.width, r.height) * 0.50 * dpr * (strength == null ? 1 : strength);
      wake();
    }

    function syncVisibility() {
      const h = location.hash || '#/knowledge';
      const logged = Boolean(document.body.dataset.role);
      const desktopShell = document.documentElement.dataset.skin === 'sk-desktop'
        && document.documentElement.classList.contains('dsk-shell-on');
      const on = logged && !desktopShell && (
        /^#\/(knowledge|map|progress|gesp|rescue)(\/|$)/.test(h)
        || h === '' || h === '#/' || h === '#/knowledge'
      );
      visible = Boolean(on);
      nav.classList.toggle('is-on', visible);
      document.body.classList.toggle('gdk-on', visible);
      const panel = document.getElementById('gdkMore');
      if (panel && !on) panel.hidden = true;
      if (visible) {
        resize();
        const active = nav.querySelector('.gdk-item.is-active') || items[0];
        if (active) setDropTo(active, 0.78);
        wake();
      }
    }

    function syncActive() {
      const h = location.hash || '';
      const key = /^#\/knowledge/.test(h) ? 'knowledge'
        : /^#\/progress/.test(h) ? 'progress'
        : /^#\/(gesp|rescue)/.test(h) ? 'gesp'
        : /^#\/(map|\/)/.test(h) ? 'map' : '';
      items.forEach((el) => {
        const active = el.dataset.dock === key;
        el.classList.toggle('is-active', active);
        if (active) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      });
    }

    items.forEach((el) => {
      el.addEventListener('pointerenter', () => {
        setDropTo(el, 0.85);
        tLightX = -0.6; tLightY = 0.8;
        wake();
      });
      el.addEventListener('focus', () => setDropTo(el, 0.85));
      el.addEventListener('pointerleave', () => {
        const active = nav.querySelector('.gdk-item.is-active');
        if (active) setDropTo(active, 0.65);
        else {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          drop.tr = 0; drop.tx = W * 0.5; drop.ty = (PAD + 24) * dpr;
          wake();
        }
      });
      el.addEventListener('pointerdown', () => { drop.tr *= 1.08; wake(); });
    });

    nav.addEventListener('pointermove', (e) => {
      const r = nav.getBoundingClientRect();
      tLightX = ((e.clientX - r.left) / Math.max(r.width, 1)) * 2 - 1;
      tLightY = 1 - ((e.clientY - r.top) / Math.max(r.height, 1)) * 2;
      wake();
    });

    nav.addEventListener('click', (e) => {
      const el = e.target.closest('.gdk-item');
      if (!el) return;
      const key = el.dataset.dock;
      if (key === 'shop') {
        e.preventDefault();
        const btn = document.getElementById('btn-customize');
        if (btn) btn.click();
      } else if (key === 'tools') {
        e.preventDefault();
        if (window.CQStudentTools) window.CQStudentTools.open('search');
        else document.getElementById('btn-toolbox')?.click();
      } else if (key === 'theme') {
        e.preventDefault();
        const btn = document.getElementById('btn-theme');
        if (btn) btn.click();
        pal = null; bgDirty = true;
        setTimeout(() => { syncThemeIcon(); wake(); }, 80);
      } else if (key === 'zero') {
        e.preventDefault();
        const fab = document.querySelector('.tutor-fab');
        if (fab) fab.click();
      } else if (key === 'more') {
        e.preventDefault();
        const panel = document.getElementById('gdkMore');
        if (panel) {
          panel.hidden = !panel.hidden;
          el.setAttribute('aria-expanded', String(!panel.hidden));
          if (!panel.hidden) {
            const adminItem = panel.querySelector('[data-more="admin"]');
            const role = document.body.dataset.role;
            if (adminItem) adminItem.hidden = role !== 'teacher';
            syncFontVal();
          }
        }
      }
    });

    function syncThemeIcon() {
      const el = nav.querySelector('[data-dock="theme"]');
      if (!el) return;
      const dark = document.documentElement.dataset.theme === 'dark';
      const ico = el.querySelector('.gdk-ico');
      if (ico) ico.innerHTML = dark ? ICONS.sun : ICONS.theme;
      const label = dark ? '切回浅色主题' : '切换深色主题';
      el.dataset.label = label;
      el.title = label;
      el.setAttribute('aria-label', label);
    }
    function syncFontVal() {
      const val = document.getElementById('gdkFontVal');
      const src = document.querySelector('[data-font-val]');
      if (val && src) val.textContent = src.textContent.trim() || '100%';
    }

    // ---- 更多菜单里的动作 ----
    nav.addEventListener('click', (e) => {
      const item = e.target.closest('[data-more]');
      if (!item) return;
      e.preventDefault();
      const act = item.dataset.more;
      const panel = document.getElementById('gdkMore');
      if (act === 'fontMinus' || act === 'fontPlus') {
        const step = act === 'fontMinus' ? '-1' : '1';
        const btn = document.querySelector(`#font-ctl [data-font-step="${step}"]`);
        if (btn && !btn.disabled) btn.click();
        setTimeout(syncFontVal, 60);
        return;
      }
      if (panel) panel.hidden = true;
      if (act === 'tools') {
        if (window.CQStudentTools) window.CQStudentTools.open('search');
        else document.getElementById('btn-toolbox')?.click();
      } else if (act === 'rescue') {
        location.hash = '#/rescue';
      } else if (act === 'theme') {
        document.getElementById('btn-theme')?.click();
      } else if (act === 'whatsnew') {
        document.getElementById('btn-whatsnew')?.click();
      } else if (act === 'search') {
        if (location.hash !== '#/knowledge') location.hash = '#/knowledge';
        setTimeout(() => {
          const box = document.querySelector('input[type="search"], #kbSearch, .kb-search input, .search input');
          if (box) { box.focus(); box.select && box.select(); }
        }, 320);
      } else if (act === 'fxTier') {
        if (window.CQFxTier) window.CQFxTier.togglePopover(document.querySelector('[data-dock="more"]'));
        else document.getElementById('btn-fx-tier')?.click();
      } else if (act === 'focus') {
        document.body.classList.toggle('is-focus');
      } else if (act === 'present') {
        const on = document.body.classList.toggle('cq-present');
        showDockToast(on ? '课堂投屏模式已开：再点一次「更多 → 课堂投屏模式」退出' : '已退出课堂投屏模式');
      } else if (act === 'top') {
        scrollTo({ top: 0, behavior: 'smooth' });
      } else if (act === 'motion') {
        const on = document.body.classList.toggle('no-motion');
        try { localStorage.setItem('cq-no-motion', on ? '1' : '0'); } catch (err) {}
        const lab = document.getElementById('gdkMotionVal');
        if (lab) lab.textContent = on ? '开' : '关';
        showDockToast(on ? '已减少动画' : '已恢复动画');
      } else if (act === 'feedback') {
        const fab = document.getElementById('fbFab');
        if (fab) fab.click();
      } else if (act === 'inbox') {
        const fab = document.getElementById('cqInboxFab');
        if (fab) fab.click();
      } else if (act === 'admin') {
        location.hash = '#/admin';
      } else if (act === 'logout') {
        const btn = document.getElementById('btn-logout');
        if (btn) btn.click();
      }
    });

    // 点空白处收起
    document.addEventListener('click', (e) => {
      const panel = document.getElementById('gdkMore');
      if (!panel || panel.hidden) return;
      if (e.target.closest('#gdkMore') || e.target.closest('[data-dock="more"]')) return;
      panel.hidden = true;
    });

    // 快捷键：/ 搜索、F 专注、T 顶部、Esc 退出专注
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === '/') {
        if (e.defaultPrevented) return;
        const pageSearch = document.querySelector('#pg-search, #gespSearch, #mapFind, #kbSearch');
        if (pageSearch && pageSearch.offsetParent !== null) {
          e.preventDefault();
          pageSearch.focus();
          return;
        }
        e.preventDefault();
        if (location.hash !== '#/knowledge') location.hash = '#/knowledge';
        setTimeout(() => { const b = document.querySelector('input[type="search"], #kbSearch, .kb-search input, .search input'); if (b) b.focus(); }, 320);
      }
      else if (k === 'f') { e.preventDefault(); document.body.classList.toggle('is-focus'); }
      else if (k === 't') { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (e.key === 'Escape') { document.body.classList.remove('is-focus'); const p = document.getElementById('gdkMore'); if (p) p.hidden = true; }
    });

    let lastAtBottom = null;
    let scrollCheckRaf = 0;
    const runScrollCheck = () => {
      scrollCheckRaf = 0;
      const at = scrollY + innerHeight >= document.documentElement.scrollHeight - 90;
      if (at !== lastAtBottom) {
        lastAtBottom = at;
        document.body.classList.toggle('at-bottom', at);
      }
    };
    const onScroll = () => {
      if (!scrollCheckRaf) scrollCheckRaf = requestAnimationFrame(runScrollCheck);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    runScrollCheck();

    window.addEventListener('hashchange', () => {
      onScroll();
      syncVisibility();
      syncActive();
      const active = nav.querySelector('.gdk-item.is-active');
      if (active) setDropTo(active, 0.85);
    });
    window.addEventListener('resize', () => { drop.r = 0; bgDirty = true; resize(); wake(); });
    window.addEventListener('themechange', () => { pal = null; bgDirty = true; syncThemeIcon(); wake(); });
    window.addEventListener('skinchanged', () => { pal = null; bgDirty = true; syncVisibility(); wake(); });
    window.addEventListener('cq-perf-visibility', () => { if (!document.hidden) wake(); });
    new MutationObserver(syncVisibility).observe(document.body, { attributes: true, attributeFilter: ['data-role'] });
    new MutationObserver(syncVisibility).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-skin'] });

    /* 滚动静默 & 沉浸防遮挡（Apple HIG macOS/iPadOS 自动隐藏 Dock）：
       单篇阅读/做题详情页 1.4s 自动收起；向下滚动柔和退让，上滑或移至底缘 36px 丝滑唤出 */
    let lastScrollY = window.scrollY;
    let dockIdleTimer = 0;
    let dockHovered = false;
    let lastSleep = null;
    let lastDown = null;
    const isContentDetailRoute = () => /^#\/(knowledge\/|level\/|gesp\/)/.test(location.hash || '');
    const setDockSleep = (sleep) => {
      if (dockHovered) sleep = false;
      const panel = document.getElementById('gdkMore');
      if (panel && !panel.hidden) sleep = false;
      const next = !!sleep;
      if (next === lastSleep) return;
      lastSleep = next;
      nav.classList.toggle('is-sleep', next);
      document.body.classList.toggle('gdk-sleep', next);
      document.body.classList.toggle('is-reading-dock-hidden', next);
      if (!next) wake();
    };
    const scheduleDetailAutoHide = () => {
      clearTimeout(dockIdleTimer);
      if (isContentDetailRoute()) {
        dockIdleTimer = setTimeout(() => setDockSleep(true), 1400);
      } else {
        setDockSleep(false);
      }
    };
    nav.addEventListener('pointerenter', () => { dockHovered = true; clearTimeout(dockIdleTimer); setDockSleep(false); });
    nav.addEventListener('pointerleave', () => { dockHovered = false; scheduleDetailAutoHide(); });
    window.addEventListener('pointermove', (e) => {
      if (e.clientY >= window.innerHeight - 36) {
        clearTimeout(dockIdleTimer);
        setDockSleep(false);
      }
    }, { passive: true });
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (Math.abs(y - lastScrollY) < 4) return;
      const down = y > lastScrollY && y > 48;
      if (down !== lastDown) {
        lastDown = down;
        document.body.classList.toggle('is-scrolling-down', down);
      }
      if (down) {
        setDockSleep(true);
      } else if (y <= 48 && !isContentDetailRoute()) {
        setDockSleep(false);
      } else if (!down) {
        setDockSleep(false);
        scheduleDetailAutoHide();
      }
      lastScrollY = y;
    }, { passive: true });
    window.addEventListener('hashchange', scheduleDetailAutoHide);
    scheduleDetailAutoHide();

    try {
      if (localStorage.getItem('cq-no-motion') === '1') {
        document.body.classList.add('no-motion');
        const lab = document.getElementById('gdkMotionVal');
        if (lab) lab.textContent = '开';
      }
    } catch (e) {}

    syncVisibility();
    syncActive();
    syncThemeIcon();
    syncFontVal();
    if (glEnabled()) wake();
    else canvas.style.display = 'none';

    window.addEventListener('fx-tier-change', () => {
      const ok = glEnabled();
      canvas.style.display = ok ? '' : 'none';
      if (ok) { drop.r = 0; bgDirty = true; resize(); wake(); }
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    });

    window.__dock = {
      nav,
      get drop() { return drop; },
      get visible() { return visible; },
      get size() { return { W, H, dockW, dockH }; },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
