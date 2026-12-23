/**
 * glass-dock.js —— 底部液态玻璃 Dock（按 iOS Liquid Glass 源码还原）
 *
 * 管线与源码一致：
 *   Pass 1  程序化背景（主题色 + 三团色晕 + 24px 网格）→ FBO + mipmap
 *   Pass 2  胶囊 SDF + 液滴 SDF，smin 融合；
 *           法线 → 凸透镜折射 → RGB 色散 → 双向高光 → 内侧倒角 → 投影。
 *
 * 与源码的唯一差异（网页里必须做的取舍）：
 *   · 源码把整块 canvas 画成不透明玻璃；Dock 的中心必须让 CSS 的
 *     backdrop-filter 透出真实页面，所以中心 alpha=0，只画边缘与液滴。
 *   · canvas 四周外扩 22px，液滴才能「鼓出」胶囊底边，投影也有地方画。
 *
 * 交互：悬停放大 / 图标高亮 / 按下回弹 / 活动态圆点 / 液滴弹簧跟随。
 */
(function () {
  'use strict';

  const PAD = 22;
  /* 动态真胶囊半径：由 dockH / 2 实时计算，避免与 CSS 999px 错位 */

  const ICONS = {
    knowledge: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3.5h5.2c.7 0 1.3.6 1.3 1.3v11.7c0-.7-.6-1.3-1.3-1.3H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 3.5h-5.2c-.7 0-1.3.6-1.3 1.3v11.7c0-.7.6-1.3 1.3-1.3H16z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    map: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17.5s5.2-5.1 5.2-9A5.2 5.2 0 0 0 4.8 8.5c0 3.9 5.2 9 5.2 9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="10" cy="8.4" r="1.9" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    progress: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".35"/><path d="M10 3.4a6.6 6.6 0 0 1 6.2 8.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/></svg>',
    gesp: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="8" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7.6 11.4 6.6 17l3.4-1.9 3.4 1.9-1-5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m8.6 8 1 1 1.9-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shop: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.4 6.8h11.2l-1 9.2H5.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.6 6.8V5.6a2.4 2.4 0 0 1 4.8 0v1.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    tools: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="11" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M7 9l-2 2 2 2M13 9l2 2-2 2M11 8l-2 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    theme: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.8 3.4a6.8 6.8 0 1 0 4 12.2 7.2 7.2 0 0 1-4-12.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    /* 深色主题下主题按钮换成「太阳」：图标本身要说明按下后会发生什么 */
    sun: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 1.6v2.2M10 16.2v2.2M1.6 10h2.2M16.2 10h2.2M4.2 4.2l1.6 1.6M14.2 14.2l1.6 1.6M15.8 4.2l-1.6 1.6M5.8 14.2l-1.6 1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    zero: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.6h12v8.2H9.4L6 16.2v-3.4H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8" cy="8.7" r=".9" fill="currentColor"/><circle cx="12" cy="8.7" r=".9" fill="currentColor"/></svg>',
    more: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="10" r="1.5" fill="currentColor"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/><circle cx="15" cy="10" r="1.5" fill="currentColor"/></svg>',
  };

  const ITEMS = [
    { key: 'knowledge', label: '知识库', short: '知识', group: 'nav', href: '#/knowledge' },
    { key: 'map', label: '关卡地图', short: '地图', group: 'nav', href: '#/map' },
    { key: 'gesp', label: '考级刷题', short: '考级', group: 'nav', href: '#/gesp' },
    { key: 'progress', label: '我的进度', short: '进度', group: 'nav', href: '#/progress' },
    { key: 'shop', label: '积分商城', short: '商城', group: 'tool' },
    { key: 'tools', label: '学习工具箱', short: '工具', group: 'tool' },
    { key: 'zero', label: '问问零号', short: '零号', group: 'tool' },
    { key: 'theme', label: '切换主题', short: '', group: 'sys', iconOnly: true },
    { key: 'more', label: '更多功能', short: '', group: 'sys', iconOnly: true },
  ];

  function renderDockItem(it) {
    const cls = `gdk-item${it.iconOnly ? ' is-icon-only' : ' has-label'}${it.group === 'nav' ? ' is-nav' : ''}`;
    const labelHtml = it.short ? `<span class="gdk-label" aria-hidden="true">${it.short}</span>` : '';
    const inner = `<span class="gdk-ico" aria-hidden="true">${ICONS[it.key]}</span>${labelHtml}`;
    const tipAttr = it.iconOnly ? ` data-tip="${it.label}"` : '';
    return it.href
      ? `<a class="${cls}" data-dock="${it.key}" data-label="${it.label}"${tipAttr} href="${it.href}" aria-label="${it.label}">${inner}</a>`
      : `<button type="button" class="${cls}" data-dock="${it.key}" data-label="${it.label}"${tipAttr} aria-label="${it.label}">${inner}</button>`;
  }

  const navItemsHtml = ITEMS.filter((it) => it.group === 'nav').map(renderDockItem).join('');
  const toolItemsHtml = ITEMS.filter((it) => it.group === 'tool').map(renderDockItem).join('');
  const sysItemsHtml = ITEMS.filter((it) => it.group === 'sys').map(renderDockItem).join('');

  const nav = document.createElement('nav');
  nav.className = 'gdk';
  nav.id = 'glassDock';
  nav.setAttribute('aria-label', '快捷导航');
  nav.innerHTML = `
    <canvas class="gdk-canvas" aria-hidden="true"></canvas>
    <div class="gdk-items">
      ${navItemsHtml}
      <span class="gdk-sep" aria-hidden="true"></span>
      ${toolItemsHtml}
      <span class="gdk-sep gdk-sep-sys" aria-hidden="true"></span>
      ${sysItemsHtml}
    </div>
    <div class="gdk-more" id="gdkMore" hidden role="menu" aria-label="更多功能">
      <div class="gdk-more-head">显示与阅读</div>
      <div class="gdk-more-row" role="group" aria-label="字号调节">
        <button type="button" class="gdk-more-chip" data-more="fontMinus" aria-label="缩小字号">A−</button>
        <span class="gdk-more-val" id="gdkFontVal">100%</span>
        <button type="button" class="gdk-more-chip" data-more="fontPlus" aria-label="放大字号">A+</button>
      </div>
      <button type="button" class="gdk-more-item is-mobile-only" data-more="theme" role="menuitem"><span>切换浅色 / 深色主题</span><kbd>☀</kbd></button>
      <button type="button" class="gdk-more-item" data-more="fxTier" role="menuitem"><span>全局特效分级（11 档）</span><kbd>✦</kbd></button>
      <button type="button" class="gdk-more-item" data-more="motion" role="menuitem"><span>减少动画</span><kbd id="gdkMotionVal">关</kbd></button>
      <div class="gdk-more-sep" aria-hidden="true"></div>
      <div class="gdk-more-head">快捷直达</div>
      <button type="button" class="gdk-more-item is-mobile-only" data-more="tools" role="menuitem"><span>学习工具箱</span><kbd>⌘K</kbd></button>
      <button type="button" class="gdk-more-item" data-more="search" role="menuitem"><span>搜索知识库</span><kbd>/</kbd></button>
      <button type="button" class="gdk-more-item" data-more="rescue" role="menuitem"><span>GESP 救急（2–6 级）</span><kbd>急救</kbd></button>
      <button type="button" class="gdk-more-item" data-more="focus" role="menuitem"><span>专注模式</span><kbd>F</kbd></button>
      <button type="button" class="gdk-more-item" data-more="present" role="menuitem"><span>课堂投屏模式</span><kbd>▣</kbd></button>
      <button type="button" class="gdk-more-item" data-more="top" role="menuitem"><span>回到顶部</span><kbd>T</kbd></button>
      <div class="gdk-more-sep" aria-hidden="true"></div>
      <div class="gdk-more-head">消息与账号</div>
      <button type="button" class="gdk-more-item" data-more="inbox" role="menuitem"><span>老师留言箱</span><kbd>信箱</kbd></button>
      <button type="button" class="gdk-more-item" data-more="feedback" role="menuitem"><span>提个需求</span><kbd>反馈</kbd></button>
      <button type="button" class="gdk-more-item" data-more="whatsnew" role="menuitem"><span>查看最近更新</span><kbd>★</kbd></button>
      <button type="button" class="gdk-more-item" data-more="admin" role="menuitem" hidden><span>教师后台</span><kbd>后台</kbd></button>
      <button type="button" class="gdk-more-item is-danger" data-more="logout" role="menuitem"><span>退出登录</span><kbd>Esc</kbd></button>
      <div class="gdk-more-foot">/ 搜索 · F 专注 · T 顶部 · Esc 关闭</div>
    </div>`;

  function mount() {
    document.body.appendChild(nav);
    document.body.classList.add('gdk-mounted');
    const canvas = nav.querySelector('.gdk-canvas');
    const items = Array.from(nav.querySelectorAll('.gdk-item'));

    const gl = canvas.getContext('webgl2', window.CQEnv ? window.CQEnv.webglOpts('dock') : {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });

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
vec3 frosted7(vec2 uv, float lod, float rad) {
  vec3 c = tap(uv, lod) * 0.28;
  float l2 = lod + 0.35;
  for (int i = 0; i < 6; i++) {
    c += tap(uv + HEX[i] * rad, l2) * 0.12;
  }
  return c;
}
vec2 roundBoxNormal(vec2 p, vec2 b, float r) {
  vec2 sp = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 q = abs(p) - b + r;
  if (q.x > 0.0 && q.y > 0.0) {
    float l = length(q);
    return l > 1e-5 ? (q / l) * sp : vec2(0.0, 1.0);
  }
  return q.x >= q.y ? vec2(sp.x, 0.0) : vec2(0.0, sp.y);
}

void main() {
  // 中心是画布中心，uHalf 只是胶囊的半尺寸
  vec2 p = gl_FragCoord.xy - uCanvas * 0.5;
  float dCap = sdRoundBox(p, uHalf, uRadius);
  float dDrop = length(p - uDrop) - uDropR;
  float d = smin(dCap, dDrop, 0.03 * min(uCanvas.y, 130.0));

  // 投影：只画在胶囊外侧（canvas 外扩的 22px 里）
  if (d > 0.0) {
    /* 接触阴影调柔：衰减半径放大一倍、强度减半——悬浮感像离底一指宽的薄玻璃，
       而不是压在桌面上的一坨铁。 */
    float sh = exp(-d / max(8.0, uCanvas.y * 0.05)) * (uDark > 0.5 ? 0.30 : 0.10);
    if (sh < 0.004) discard;
    outColor = vec4(0.01 * sh, 0.015 * sh, 0.03 * sh, sh);
    return;
  }

  // 中心透明只裁「胶囊的深内部」；液滴内部必须保留，否则整个鼓包被裁空
  if (dCap < -7.0 && dDrop > 0.0) discard;

  /* 液滴悬浮感：投影/亮度保持柔和；
     但折射与色散按用户要求做夸张——厚玻璃透镜级弯曲 + 明显的 RGB 分离 */
  float depth = clamp(-d / 7.0, 0.0, 1.0);
  float bend = pow(1.0 - depth, 1.6) * 1.5 + 0.16;

  vec2 n = roundBoxNormal(p, uHalf, uRadius);

  vec2 uv = gl_FragCoord.xy / uCanvas;
  vec2 off = n * bend * 9.0 / uCanvas;
  float lod = 2.2;
  float rad = 5.0 / uCanvas.y;
  vec3 base = frosted7(uv + off, lod, rad);
  float disp = 0.048 * bend;      // 色散：位移的 4.8%（ios26-spec 2–6% 区间）
  vec3 col;
  col.r = tap(uv + off * (1.0 + disp), lod + 0.65).r;
  col.g = base.g;
  col.b = tap(uv + off * (1.0 - disp), lod + 0.65).b;

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.38);

  float l1 = max(dot(n, uLight), 0.0);
  float l2 = max(dot(n, -uLight), 0.0);
  vec3 hi = vec3(1.0) * pow(l1, 2.1) * (uDark > 0.5 ? 0.28 : 0.34)
          + vec3(0.76, 0.9, 1.0) * pow(l2, 3.0) * (uDark > 0.5 ? 0.16 : 0.18);

  float rim = smoothstep(-1.6, 0.0, d) * (1.0 - smoothstep(0.0, 1.4, d));
  /* 发丝线：玻璃最外缘那道 1px 亮边，峰值压到 ~0.32 避免塑料白框 */
  float hairline = smoothstep(-0.5, 0.0, d) * (1.0 - smoothstep(0.0, 1.1, d));
  float dropMask = smoothstep(0.0, -uDropR * 0.8, dDrop);

  col = mix(col, vec3(1.0), 0.05);

  vec3 outCol = col * (1.0 - dropMask * 0.28)
    + vec3(1.0) * dropMask * (uDark > 0.5 ? 0.24 : 0.22)
    + hi * (rim * 0.95 + dropMask * 1.05)
    + vec3(1.0) * hairline * (0.20 + pow(l1, 1.6) * 0.65) * 0.34;

  float alpha = max(rim * 0.34, dropMask * (uDark > 0.5 ? 0.24 : 0.21)) + rim * 0.06;
  /* 预乘输出：canvas 用 premultipliedAlpha，alpha=0 的像素才不会
     被合成器当成「一点点白」铺成一块可见的矩形。 */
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
    let navRect = null;
    let bgDirty = true;
    let lightDirty = false;
    let drop = { x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0 };
    let lightX = -0.6, lightY = 0.8;
    let visible = false;
    let pal = null;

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

    function resize() {
      if (!gl || !bgProg) return;
      const r = nav.getBoundingClientRect();
      navRect = r;
      dockW = Math.round(r.width);
      dockH = Math.round(r.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.max(2, Math.round((dockW + PAD * 2) * dpr));
      const nh = Math.max(2, Math.round((dockH + PAD * 2) * dpr));
      if (nw === W && nh === H) return;
      W = nw; H = nh;
      bgDirty = true;
      canvas.width = W;
      canvas.height = H;
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bgTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!drop.r) {
        drop.x = drop.tx = W * 0.5;
        drop.y = drop.ty = (PAD + 26) * dpr;
      }
    }

    let colorProbe = null;
    function palette() {
      const cs = getComputedStyle(document.documentElement);
      const toRgb = (str, fb) => {
        const s = String(str || '').trim();
        if (!s) return fb;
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
            const p = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
            if (p.length >= 3) return [p[0] / 255, p[1] / 255, p[2] / 255];
          }
        } catch { /* ignore */ }
        return fb;
      };
      const dark = document.documentElement.dataset.theme === 'dark';
      return {
        dark,
        accent: toRgb(cs.getPropertyValue('--sk-a1') || cs.getPropertyValue('--accent'), [0.04, 0.52, 1.0]),
        accent2: toRgb(cs.getPropertyValue('--sk-a2') || cs.getPropertyValue('--accent-2'), [0.63, 0.32, 0.85]),
      };
    }

    function render() {
      if (!gl || !bgProg || !visible) return;
      if (!dockW || !dockH) resize();
      if (!dockW || !dockH) return;
      if (!pal) { pal = palette(); bgDirty = true; }
      const dpr = W / (dockW + PAD * 2);

      if (bgDirty) {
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
        bgDirty = false;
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

    let raf = 0;
    function kick() {
      if (raf || !visible) return;
      if (window.CQFxTier && !window.CQFxTier.getConfig().allowWebGL) return;
      raf = requestAnimationFrame(loop);
    }
    function loop() {
      raf = 0;
      if (!visible || (window.CQFxTier && !window.CQFxTier.getConfig().allowWebGL)) return;
      drop.x += (drop.tx - drop.x) * 0.17;
      drop.y += (drop.ty - drop.y) * 0.11;
      drop.r += (drop.tr - drop.r) * 0.09;
      const settled = Math.abs(drop.tx - drop.x) < 0.08
        && Math.abs(drop.ty - drop.y) < 0.08
        && Math.abs(drop.tr - drop.r) < 0.08
        && !lightDirty;
      lightDirty = false;
      if (settled) {
        drop.x = drop.tx;
        drop.y = drop.ty;
        drop.r = drop.tr;
        render();
        return;
      }
      render();
      raf = requestAnimationFrame(loop);
    }

    function syncVisibility() {
      const h = location.hash || '#/knowledge';
      const logged = Boolean(document.body.dataset.role);
      const on = logged && (/^#\/(knowledge|map|progress|gesp|rescue)(\/|$)/.test(h) || h === '' || h === '#/' || h === '#/knowledge');
      visible = Boolean(on);
      nav.classList.toggle('is-on', visible);
      document.body.classList.toggle('gdk-on', visible);
      /* 路由切换时把「更多」面板一并收起，别让菜单孤零零悬在新页面上 */
      const panel = document.getElementById('gdkMore');
      if (panel && !on) panel.hidden = true;
      if (visible) {
        resize();
        const active = nav.querySelector('.gdk-item.is-active') || items[0];
        if (active) setDropTo(active, 0.8);
        kick();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    function setDropTo(el, strength) {
      const nr = navRect || nav.getBoundingClientRect();
      navRect = nr;
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      drop.tx = (r.left - nr.left + r.width / 2 + PAD) * dpr;
      /* 液滴要在 Dock 的垂直中线上。之前贴在 PAD+4（胶囊底边），
         一半光晕溢出到页面里，看起来像一团悬浮在 Dock 下面的灰雾。 */
      drop.ty = (PAD + nr.height * 0.5) * dpr;
      drop.tr = Math.min(r.width, r.height) * 0.52 * dpr * (strength == null ? 1 : strength);
      kick();
    }

    function syncActive() {
      const h = location.hash || '';
      const key = /^#\/knowledge/.test(h) ? 'knowledge'
        : /^#\/progress/.test(h) ? 'progress'
        : /^#\/(gesp|rescue)/.test(h) ? 'gesp'
        : /^#\/(map|\/|$)/.test(h) || h === '' ? 'map' : '';
      items.forEach((el) => {
        const on = el.dataset.dock === key;
        el.classList.toggle('is-active', on);
        if (on) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      });
    }

    items.forEach((el) => {
      el.addEventListener('pointerenter', () => {
        navRect = nav.getBoundingClientRect();
        setDropTo(el, 0.85);
        lightX = -0.6; lightY = 0.8; lightDirty = true; kick();
      });
      el.addEventListener('focus', () => setDropTo(el, 0.85));
      el.addEventListener('pointerleave', () => {
        const active = nav.querySelector('.gdk-item.is-active');
        if (active) setDropTo(active, 0.65);
        else { const dpr = Math.min(window.devicePixelRatio || 1, 2); drop.tr = 0; drop.tx = W * 0.5; drop.ty = (PAD + 22) * dpr; kick(); }
      });
      el.addEventListener('pointerdown', () => { drop.tr *= 1.10; kick(); });
    });

    nav.addEventListener('pointermove', (e) => {
      const r = navRect || nav.getBoundingClientRect();
      navRect = r;
      lightX = ((e.clientX - r.left) / Math.max(r.width, 1)) * 2 - 1;
      lightY = 1 - ((e.clientY - r.top) / Math.max(r.height, 1)) * 2;
      lightDirty = true;
      kick();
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
        pal = null;
        /* 主题按钮的图标要跟着变：浅色显示月亮（去深色），深色显示太阳（回浅色） */
        setTimeout(syncThemeIcon, 80);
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
            /* 教师后台只对老师显示；学生看不到这一项，避免点了 403 */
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
      else el.innerHTML = dark ? ICONS.sun : ICONS.theme;
      const label = dark ? '切回浅色主题' : '切换深色主题';
      el.dataset.label = label;
      if (el.classList.contains('is-icon-only')) el.dataset.tip = label;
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
      /* 字号调节不关面板：老师要连点几下试大小，关了就得反复展开 */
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
        /* #106 课堂投屏：隐藏右栏 / Dock / 悬浮球，放大正文，只留题目与代码 */
        const on = document.body.classList.toggle('cq-present');
        toast(on ? '课堂投屏模式已开：再点一次「更多 → 课堂投屏模式」退出' : '已退出课堂投屏模式', 'ok');
      } else if (act === 'top') {
        scrollTo({ top: 0, behavior: 'smooth' });
      } else if (act === 'motion') {
        const on = document.body.classList.toggle('no-motion');
        try { localStorage.setItem('cq-no-motion', on ? '1' : '0'); } catch (e) {}
        const lab = document.getElementById('gdkMotionVal');
        if (lab) lab.textContent = on ? '开' : '关';
        toast(on ? '已减少动画' : '已恢复动画', 'ok');
      } else if (act === 'feedback') {
        const fab = document.getElementById('fbFab');
        if (fab) fab.click();
      } else if (act === 'inbox') {
        const fab = document.getElementById('cqInboxFab');
        if (fab) fab.click();
      } else if (act === 'admin') {
        /* 教师后台早就是主站内路由了，不再新开 /admin.html 旧标签页 */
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

    /* 滚到底时 Dock 自动变淡 + 滚动静默：合并为单个 rAF 节流监听 */
    let lastScrollY = window.scrollY;
    let scrollRaf = 0;
    const onScroll = () => {
      const y = window.scrollY;
      const at = y + innerHeight >= document.documentElement.scrollHeight - 90;
      document.body.classList.toggle('at-bottom', at);
      if (Math.abs(y - lastScrollY) >= 4) {
        const sleep = y > lastScrollY && y > 72;
        nav.classList.toggle('is-sleep', sleep);
        document.body.classList.toggle('gdk-sleep', sleep);
        lastScrollY = y;
      }
    };
    const scheduleScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; onScroll(); });
    };
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', scheduleScroll, { passive: true });
    onScroll();

    window.addEventListener('hashchange', () => {
      onScroll();
      syncVisibility();
      syncActive();
      const active = nav.querySelector('.gdk-item.is-active');
      if (active) setDropTo(active, 0.9);
    });
    window.addEventListener('resize', () => { drop.r = 0; resize(); kick(); });
    window.addEventListener('themechange', () => { pal = null; bgDirty = true; syncThemeIcon(); kick(); });
    // 换皮肤后画布里的三团色晕也要失效，否则和图标颜色对不上
    window.addEventListener('skinchanged', () => { pal = null; bgDirty = true; kick(); });
    new MutationObserver(syncVisibility).observe(document.body, { attributes: true, attributeFilter: ['data-role'] });

    try {
      if (localStorage.getItem('cq-no-motion') === '1') {
        document.body.classList.add('no-motion');
        const lab = document.getElementById('gdkMotionVal');
        if (lab) lab.textContent = '开';
      }
    } catch (e) {}

    syncVisibility();
    syncActive();
    /* 音效/主题图标按当前真实状态摆好（静音斜线、深色太阳） */
    syncThemeIcon();
    syncFontVal();
    const glEnabled = () => !window.CQFxTier || window.CQFxTier.getConfig().allowWebGL;
    if (glEnabled()) kick();
    else canvas.style.display = 'none';

    window.addEventListener('fx-tier-change', () => {
      const ok = glEnabled();
      canvas.style.display = ok ? '' : 'none';
      if (ok) { drop.r = 0; resize(); bgDirty = true; kick(); }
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
