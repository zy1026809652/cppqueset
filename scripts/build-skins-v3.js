/**
 * build-skins-v3.js —— 把 skins-v3.json 落成可运行的皮肤系统
 *
 * 每套皮肤同时改造 6 个维度（不是换色）：
 *   1. 色板（bg/panel/line/ink 共 9 个 token）
 *   2. 代码区独立 token（--code-bg / --code-ink）
 *   3. 背景纹理（从 texture 抽 background 值 + mask 分区，覆盖 body::before 氛围层）
 *   4. 氛围（--fx-grid / --fx-scan / --fx-vignette）
 *   5. 形态（--r-* 圆角 + --curve-order 超椭圆指数）
 *   6. 阴影体系（--sh / --sh-sm）
 *   7. 动态氛围（纹理层缓慢漂移，reduced-motion 自动关）
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = JSON.parse(fs.readFileSync(path.resolve(ROOT, '..', 'skins-v3.json'), 'utf8'));

/** 从 "background: A, B; mask: C;" 里抽出 background 值与 mask 值 */
function parseTexture(tex) {
  const src = String(tex || '').replace(/\/\*[\s\S]*?\*\//g, '');
  let bg = '';
  let mask = '';
  const parts = src.split(';');
  for (const raw of parts) {
    const seg = raw.trim();
    if (!seg) continue;
    if (/^background\s*:/i.test(seg)) bg = seg.replace(/^background\s*:/i, '').trim();
    else if (/^mask\s*:/i.test(seg)) mask = seg.replace(/^mask\s*:/i, '').trim();
  }
  /* 没写 mask 的给一个安全分区：正文阅读列挖空 */
  if (!mask) mask = 'linear-gradient(90deg,#000 0 6vw, transparent 16vw 84vw, #000 94vw)';
  return { bg, mask };
}

/** 从 "--r-sm 6px / --r-md 12 / --r-lg 22px" 里抽圆角 */
function parseRadius(str) {
  const out = {};
  const s = String(str || '');
  for (const k of ['sm', 'md', 'lg', 'xl']) {
    const m = new RegExp('--r-' + k + '\\s+(\\d+(?:\\.\\d+)?)').exec(s);
    if (m) out[k] = m[1];
  }
  return out;
}

/** 从 "--sh: X; --sh-sm: Y" 里抽阴影 */
function parseShadow(str) {
  const out = {};
  const s = String(str || '');
  const m1 = /--sh\s*:\s*([^;]+)/.exec(s);
  const m2 = /--sh-sm\s*:\s*([^;]+)/.exec(s);
  if (m1) out.sh = m1[1].trim();
  if (m2) out.sm = m2[1].trim();
  return out;
}

function parseCorner(str) {
  const m = /superellipse\(\s*([\d.]+)\s*\)/.exec(String(str || ''));
  return m ? m[1] : null;
}

function parseFx(fx) {
  const out = { grid: null, scan: null, vig: null };
  if (!fx) return out;
  const num = (v) => {
    const m = /([\d.]+)/.exec(String(v || ''));
    return m ? m[1] : null;
  };
  out.grid = num(fx.grid);
  out.scan = num(fx.scan);
  out.vig = num(fx.vignette);
  return out;
}

/** #rrggbb → rgba(r,g,b,a) */
function hexA(hex, a) {
  const h = String(hex || '#000000').replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(n.slice(0, 2), 16) || 0;
  const g = parseInt(n.slice(2, 4), 16) || 0;
  const b = parseInt(n.slice(4, 6), 16) || 0;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}
/* ============================================================
 * 设计族：同一族的皮肤共享一套「组件形态语言」，
 * 让皮肤不止换色——按钮形状、卡片装饰、标题排版、分割线、
 * 顶栏、进度条、滚动条、选中色、焦点环、hover 全部跟着世界走。
 * ============================================================ */
const FAMILIES = {
  /* A 柔光流体：深海 / 极光 / 花窗 / 量子 / 星图 / 赛博霓虹 */
  a: (id, p) => `
/* 族 A · 柔光流体：按钮成胶囊、玻璃内发光、标题疏排 */
html[data-skin="${id}"][data-theme] .btn,
html[data-skin="${id}"][data-theme] button.btn,
html[data-skin="${id}"][data-theme] .btn-primary {
  border-radius: 999px;
  border-width: 1px;
  border-color: ${hexA(p.a1, .42)};
  box-shadow: inset 0 1px 0 ${hexA(p.a1, .28)}, 0 8px 22px -10px ${hexA(p.a1, .55)};
}
html[data-skin="${id}"][data-theme] .kb-card,
html[data-skin="${id}"][data-theme] .lv-card,
html[data-skin="${id}"][data-theme] .card {
  border-radius: var(--r-lg);
  corner-shape: superellipse(4.6);
  box-shadow: inset 0 0 30px ${hexA(p.a1, .10)}, 0 16px 40px -22px #000;
}
html[data-skin="${id}"][data-theme] h1,
html[data-skin="${id}"][data-theme] h2,
html[data-skin="${id}"][data-theme] .kb-title { letter-spacing: .04em; font-weight: 650; }
html[data-skin="${id}"][data-theme] .topbar { border-bottom: 1px solid ${hexA(p.a1, .18)}; }
html[data-skin="${id}"][data-theme] .kb-card:hover,
html[data-skin="${id}"][data-theme] .card:hover {
  transform: translateY(-5px);
  box-shadow: inset 0 0 40px ${hexA(p.a1, .16)}, 0 24px 54px -26px #000;
}
html[data-skin="${id}"][data-theme] .bar > i,
html[data-skin="${id}"][data-theme] .progress > i { border-radius: 999px; }
html[data-skin="${id}"][data-theme] ::selection { background: ${hexA(p.a1, .34)}; color: ${p.ink}; }
html[data-skin="${id}"][data-theme] :focus-visible { outline: 2px solid ${hexA(p.a1, .75)}; outline-offset: 2px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar { width: 10px; height: 10px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar-thumb {
  background: ${hexA(p.a1, .32)}; border-radius: 999px; border: 3px solid transparent; background-clip: padding-box;
}
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar-track { background: transparent; }`,

  /* B 硬边工业：地心 / 蒸汽 / 废土 / 结构主义 / 铅字 / 营造 / 太空站 */
  b: (id, p) => `
/* 族 B · 硬边工业：零圆角、硬位移阴影、粗描边、左色条 */
html[data-skin="${id}"][data-theme] .btn,
html[data-skin="${id}"][data-theme] button.btn,
html[data-skin="${id}"][data-theme] .btn-primary {
  border-radius: 0;
  border-width: 2px;
  border-color: ${p.ink};
  box-shadow: 4px 4px 0 0 ${p.ink};
}
html[data-skin="${id}"][data-theme] .btn:active { box-shadow: 1px 1px 0 0 ${p.ink}; transform: translate(3px, 3px); }
html[data-skin="${id}"][data-theme] .kb-card,
html[data-skin="${id}"][data-theme] .lv-card,
html[data-skin="${id}"][data-theme] .card {
  border-radius: 0;
  border-width: 2px;
  border-left: 6px solid ${p.a1};
  box-shadow: 6px 6px 0 0 ${hexA(p.ink, .85)};
}
html[data-skin="${id}"][data-theme] h1,
html[data-skin="${id}"][data-theme] h2 {
  letter-spacing: -.015em;
  font-weight: 800;
  border-bottom: 3px solid ${p.a1};
  padding-bottom: .18em;
}
html[data-skin="${id}"][data-theme] .topbar { border-bottom: 3px solid ${p.a1}; }
html[data-skin="${id}"][data-theme] .kb-card:hover,
html[data-skin="${id}"][data-theme] .card:hover {
  transform: translate(-3px, -3px);
  box-shadow: 9px 9px 0 0 ${hexA(p.ink, .9)};
}
html[data-skin="${id}"][data-theme] .bar,
html[data-skin="${id}"][data-theme] .progress {
  border-radius: 0; border: 2px solid ${p.ink}; height: 14px;
}
html[data-skin="${id}"][data-theme] .bar > i,
html[data-skin="${id}"][data-theme] .progress > i { border-radius: 0; background: ${p.a1}; }
html[data-skin="${id}"][data-theme] ::selection { background: ${p.a1}; color: #fff; }
html[data-skin="${id}"][data-theme] :focus-visible { outline: 3px solid ${p.a1}; outline-offset: 2px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar { width: 12px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar-thumb { background: ${p.ink}; border-radius: 0; }`,

  /* C 古典纸感：敦煌 / 禅意 / 商队 / 文艺复兴 / 苏绣 */
  c: (id, p) => `
/* 族 C · 古典纸感：双线裱框、标题疏排带装饰线、卡片留白与印色 */
html[data-skin="${id}"][data-theme] .btn,
html[data-skin="${id}"][data-theme] button.btn {
  border-radius: 2px;
  border-width: 1px;
  box-shadow: inset 0 0 0 3px ${p.bg}, inset 0 0 0 4px ${hexA(p.line, .9)};
  padding-inline: 1.1em;
}
html[data-skin="${id}"][data-theme] .kb-card,
html[data-skin="${id}"][data-theme] .lv-card,
html[data-skin="${id}"][data-theme] .card,
html[data-skin="${id}"][data-theme] .panel {
  border-radius: 3px;
  box-shadow: inset 0 0 0 3px ${p.bg}, inset 0 0 0 4px ${hexA(p.line, .85)}, 0 2px 6px ${hexA(p.ink, .10)};
}
html[data-skin="${id}"][data-theme] h1,
html[data-skin="${id}"][data-theme] h2 { letter-spacing: .16em; font-weight: 600; }
html[data-skin="${id}"][data-theme] h2::after {
  content: ""; display: block; width: 42px; height: 2px; margin-top: .42em;
  background: ${p.a1}; opacity: .85;
}
html[data-skin="${id}"][data-theme] .kb-card::after {
  content: ""; position: absolute; right: 8px; top: 8px; width: 12px; height: 12px;
  background: ${hexA(p.a1, .75)}; border-radius: 2px; opacity: .55;
}
html[data-skin="${id}"][data-theme] .kb-card { position: relative; }
html[data-skin="${id}"][data-theme] .topbar { border-bottom: 1px solid ${hexA(p.line, .8)}; box-shadow: 0 1px 0 ${hexA(p.line, .35)}; }
html[data-skin="${id}"][data-theme] .kb-card:hover,
html[data-skin="${id}"][data-theme] .card:hover { transform: translateY(-3px); }
html[data-skin="${id}"][data-theme] ::selection { background: ${hexA(p.a1, .30)}; color: ${p.ink}; }
html[data-skin="${id}"][data-theme] :focus-visible { outline: 1px dashed ${p.a1}; outline-offset: 3px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar { width: 9px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar-thumb { background: ${hexA(p.line, .85)}; border-radius: 0; }`,

  /* D 精密仪器：冰川 / 显微镜 / 天文台 */
  d: (id, p) => `
/* 族 D · 精密仪器：发丝线、刻度、等宽数字、无阴影靠描边 */
html[data-skin="${id}"][data-theme] .btn,
html[data-skin="${id}"][data-theme] button.btn {
  border-radius: 3px; border-width: 1px;
  box-shadow: inset 0 0 0 1px ${hexA(p.a1, .18)};
  font-family: var(--font-mono);
  letter-spacing: .02em;
}
html[data-skin="${id}"][data-theme] .kb-card,
html[data-skin="${id}"][data-theme] .lv-card,
html[data-skin="${id}"][data-theme] .card,
html[data-skin="${id}"][data-theme] .panel {
  border-radius: 4px;
  border-width: 1px;
  box-shadow: inset 0 0 0 1px ${hexA(p.a1, .10)};
}
html[data-skin="${id}"][data-theme] h1,
html[data-skin="${id}"][data-theme] h2 {
  font-family: var(--font-mono);
  letter-spacing: .02em;
  font-weight: 600;
}
html[data-skin="${id}"][data-theme] .topbar {
  border-bottom: 1px solid ${hexA(p.a1, .30)};
  box-shadow: inset 0 -1px 0 ${hexA(p.bg, .9)};
}
html[data-skin="${id}"][data-theme] .kb-card:hover,
html[data-skin="${id}"][data-theme] .card:hover { border-color: ${hexA(p.a1, .65)}; }
html[data-skin="${id}"][data-theme] .bar,
html[data-skin="${id}"][data-theme] .progress { height: 8px; border-radius: 1px; border: 1px solid ${hexA(p.line, .9)}; }
html[data-skin="${id}"][data-theme] .bar > i,
html[data-skin="${id}"][data-theme] .progress > i {
  background-image: repeating-linear-gradient(90deg, ${p.a1} 0 2px, transparent 2px 5px);
  background-color: ${hexA(p.a1, .22)};
  border-radius: 0;
}
html[data-skin="${id}"][data-theme] ::selection { background: ${hexA(p.a1, .32)}; color: ${p.ink}; }
html[data-skin="${id}"][data-theme] :focus-visible { outline: 1px solid ${p.a1}; outline-offset: 2px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar { width: 8px; }
html[data-skin="${id}"][data-theme] ::-webkit-scrollbar-thumb { background: ${hexA(p.line, .9)}; border-radius: 1px; }`,
};

/** 按世界名映射到设计族 */
function familyOf(world) {
  const w = String(world || '');
  if (/深海|极光|花窗|量子|星图|天文|霓虹|赛博/.test(w)) return 'a';
  if (/熔岩|蒸汽|废土|结构|铅字|营造|太空/.test(w)) return 'b';
  if (/敦煌|禅|商队|文艺复兴|苏绣|洞窟|竹林/.test(w)) return 'c';
  if (/冰川|显微|玻片/.test(w)) return 'd';
  return 'a';
}

/* ============================================================
 * 氛围元素：每套皮肤按「世界关键词」真的画出对应的东西——
 * 深海要有上浮气泡与水波光斑、熔岩要有火星与底部热光、
 * 极光要有飘带与星点、花窗要有彩色光斑……
 * 全部画在 body::after 这一层（fixed，全页极淡），靠 background-position
 * 动画驱动，不新增 DOM、不触发布局，阅读区也不受影响。
 * ============================================================ */
const AMBIENT = {
  深海龙宫: {
    layers: [
      'repeating-radial-gradient(circle at 30% 20%, rgba(62,242,208,.055) 0 6px, transparent 6px 26px)',
      'radial-gradient(circle, rgba(190,245,255,.13) 0 1.5px, transparent 2.2px)',
      'radial-gradient(120% 70% at 50% 108%, rgba(40,180,200,.10), transparent 62%)',
    ],
    sizes: ['320px 240px', '28px 52px', 'auto'],
    pos: ['0 0', '0 0', '50% 100%'],
    move: ['90px -60px', '0 -520px', '50% 100%'],
    dur: '46s',
  },
  敦煌洞窟: {
    layers: [
      'repeating-conic-gradient(from 45deg at 0% 0%, rgba(232,176,75,.055) 0 4deg, transparent 4deg 16deg)',
      'radial-gradient(circle, rgba(255,214,140,.13) 0 1.4px, transparent 2.1px)',
      'radial-gradient(90% 60% at 50% -10%, rgba(198,90,60,.10), transparent 65%)',
    ],
    sizes: ['260px 260px', '34px 46px', 'auto'],
    pos: ['0 0', '0 0', '50% 0'],
    move: ['0 0', '12px -420px', '50% 0'],
    dur: '52s',
  },
  北境极光: {
    layers: [
      'linear-gradient(114deg, transparent 40%, rgba(77,255,195,.10) 46%, rgba(155,107,255,.09) 52%, transparent 58%)',
      'linear-gradient(96deg, transparent 62%, rgba(126,227,255,.075) 68%, transparent 74%)',
      'radial-gradient(circle, rgba(230,255,250,.16) 0 1.2px, transparent 1.9px)',
    ],
    sizes: ['140% 60%', '160% 50%', '60px 60px'],
    pos: ['0 -10%', '0 6%', '0 0'],
    move: ['-6% -12%', '5% 10%', '0 -300px'],
    dur: '58s',
  },
  地心熔岩: {
    layers: [
      'radial-gradient(80% 42% at 50% 104%, rgba(255,107,31,.22), transparent 66%)',
      'radial-gradient(circle, rgba(255,207,92,.16) 0 1.4px, transparent 2.4px)',
      'linear-gradient(78deg, transparent 48%, rgba(255,90,20,.09) 50%, transparent 53%)',
    ],
    sizes: ['auto', '26px 44px', '220px 100%'],
    pos: ['50% 100%', '0 0', '0 0'],
    move: ['50% 96%', '8px -380px', '160px 0'],
    dur: '30s',
  },
  竹林禅意: {
    layers: [
      'repeating-linear-gradient(72deg, rgba(60,110,80,.055) 0 2px, transparent 2px 34px)',
      'radial-gradient(circle, rgba(210,235,215,.10) 0 1.6px, transparent 2.4px)',
      'radial-gradient(120% 80% at 50% -20%, rgba(255,255,255,.16), transparent 60%)',
    ],
    sizes: ['auto', '46px 70px', 'auto'],
    pos: ['0 0', '0 0', '50% 0'],
    move: ['-18px 30px', '10px -300px', '50% 0'],
    dur: '64s',
  },
  太空站: {
    layers: [
      'radial-gradient(circle, rgba(200,230,255,.15) 0 1.1px, transparent 1.8px)',
      'repeating-linear-gradient(0deg, rgba(120,180,220,.045) 0 1px, transparent 1px 64px)',
      'radial-gradient(100% 60% at 50% 0%, rgba(80,140,220,.10), transparent 62%)',
    ],
    sizes: ['52px 52px', 'auto', 'auto'],
    pos: ['0 0', '0 0', '50% 0'],
    move: ['0 -220px', '0 24px', '50% 0'],
    dur: '72s',
  },
  蒸汽工坊: {
    layers: [
      'repeating-conic-gradient(from 12deg at 96% 6%, rgba(201,150,63,.075) 0 3deg, transparent 3deg 14deg)',
      'radial-gradient(circle, rgba(255,240,220,.11) 0 2.2px, transparent 3.4px)',
      'radial-gradient(70% 50% at 50% 106%, rgba(180,140,90,.12), transparent 64%)',
    ],
    sizes: ['220px 220px', '40px 62px', 'auto'],
    pos: ['0 0', '0 0', '50% 100%'],
    move: ['0 0', '-14px -360px', '50% 100%'],
    dur: '40s',
  },
  赛博东京: {
    layers: [
      'repeating-linear-gradient(90deg, rgba(255,46,151,.075) 0 2px, transparent 2px 84px)',
      'linear-gradient(76deg, transparent 46%, rgba(0,240,255,.08) 47.2%, transparent 48.4%)',
      'radial-gradient(80% 50% at 84% 10%, rgba(123,92,255,.14), transparent 62%)',
    ],
    sizes: ['auto', 'auto', 'auto'],
    pos: ['0 0', '0 -30%', '84% 10%'],
    move: ['54px 0', '90px 120%', '84% 10%'],
    dur: '24s',
  },
  废土: {
    layers: [
      'radial-gradient(circle, rgba(215,190,150,.13) 0 1.3px, transparent 2.1px)',
      'linear-gradient(100deg, transparent 44%, rgba(255,180,120,.07) 46%, transparent 49%)',
      'radial-gradient(100% 60% at 50% 108%, rgba(150,100,60,.14), transparent 62%)',
    ],
    sizes: ['30px 38px', 'auto', 'auto'],
    pos: ['0 0', '0 0', '50% 100%'],
    move: ['120px 6px', '-40px 10%', '50% 100%'],
    dur: '26s',
  },
  冰川: {
    layers: [
      'repeating-linear-gradient(52deg, rgba(220,245,255,.075) 0 1px, transparent 1px 44px)',
      'repeating-linear-gradient(-38deg, rgba(170,230,255,.055) 0 1px, transparent 1px 62px)',
      'radial-gradient(90% 60% at 50% -10%, rgba(210,245,255,.14), transparent 66%)',
    ],
    sizes: ['auto', 'auto', 'auto'],
    pos: ['0 0', '0 0', '50% 0'],
    move: ['30px -40px', '-24px 40px', '50% 0'],
    dur: '60s',
  },
  沙漠商队: {
    layers: [
      'repeating-radial-gradient(ellipse at 50% 100%, rgba(230,190,130,.075) 0 3px, transparent 3px 22px)',
      'radial-gradient(circle, rgba(255,235,190,.11) 0 1.2px, transparent 1.9px)',
      'radial-gradient(100% 50% at 50% 106%, rgba(210,160,90,.14), transparent 62%)',
    ],
    sizes: ['340px 180px', '36px 42px', 'auto'],
    pos: ['0 0', '0 0', '50% 100%'],
    move: ['120px 0', '80px 0', '50% 100%'],
    dur: '34s',
  },
  文艺复兴版画: {
    layers: [
      'repeating-linear-gradient(45deg, rgba(40,32,24,.055) 0 1px, transparent 1px 5px)',
      'repeating-linear-gradient(-45deg, rgba(40,32,24,.035) 0 1px, transparent 1px 7px)',
      'radial-gradient(120% 90% at 50% 50%, transparent 58%, rgba(60,45,30,.14) 100%)',
    ],
    sizes: ['auto', 'auto', 'auto'],
    pos: ['0 0', '0 0', '50% 50%'],
    move: ['6px 6px', '-5px 5px', '50% 50%'],
    dur: '48s',
  },
  结构主义海报: {
    layers: [
      'repeating-linear-gradient(45deg, rgba(211,32,17,.10) 0 8px, transparent 8px 20px)',
      'linear-gradient(200deg, rgba(211,32,17,.14) 0 20%, transparent 20.4%)',
      'linear-gradient(0deg, rgba(17,17,17,.055), transparent 16%)',
    ],
    sizes: ['auto', 'auto', 'auto'],
    pos: ['0 0', '0 0', '0 100%'],
    move: ['80px 0', '0 0', '0 100%'],
    dur: '22s',
  },
  教堂花窗: {
    layers: [
      'radial-gradient(circle at 22% 18%, rgba(255,70,90,.13), transparent 26%)',
      'radial-gradient(circle at 72% 26%, rgba(80,140,255,.13), transparent 24%)',
      'radial-gradient(circle at 44% 72%, rgba(255,210,90,.12), transparent 26%)',
      'radial-gradient(circle at 86% 78%, rgba(120,255,180,.10), transparent 22%)',
    ],
    sizes: ['auto', 'auto', 'auto', 'auto'],
    pos: ['22% 18%', '72% 26%', '44% 72%', '86% 78%'],
    move: ['24% 20%', '70% 28%', '46% 70%', '84% 76%'],
    dur: '54s',
  },
  显微镜玻片: {
    layers: [
      'repeating-linear-gradient(90deg, rgba(19,138,87,.09) 0 1px, transparent 1px 24px)',
      'repeating-linear-gradient(0deg, rgba(19,138,87,.055) 0 1px, transparent 1px 24px)',
      'radial-gradient(circle at 50% 50%, transparent 34%, rgba(10,20,16,.16) 62%, transparent 74%)',
    ],
    sizes: ['auto', 'auto', 'auto'],
    pos: ['0 0', '0 0', '50% 50%'],
    move: ['20px 0', '0 20px', '50% 50%'],
    dur: '36s',
  },
  天文台星图: {
    layers: [
      'radial-gradient(circle, rgba(220,235,255,.17) 0 1.2px, transparent 1.9px)',
      'repeating-linear-gradient(0deg, rgba(180,200,255,.055) 0 1px, transparent 1px 56px)',
      'repeating-linear-gradient(90deg, rgba(180,200,255,.045) 0 1px, transparent 1px 56px)',
      'radial-gradient(80% 60% at 50% 0%, rgba(60,80,180,.16), transparent 66%)',
    ],
    sizes: ['44px 44px', 'auto', 'auto', 'auto'],
    pos: ['0 0', '0 0', '0 0', '50% 0'],
    move: ['0 -260px', '14px 0', '0 14px', '50% 0'],
    dur: '80s',
  },
  中式营造: {
    layers: [
      'repeating-linear-gradient(90deg, rgba(150,110,70,.075) 0 3px, transparent 3px 18px)',
      'repeating-linear-gradient(0deg, rgba(120,85,50,.055) 0 2px, transparent 2px 26px)',
      'radial-gradient(120% 70% at 50% 104%, rgba(120,80,45,.13), transparent 62%)',
    ],
    sizes: ['auto', 'auto', 'auto'],
    pos: ['0 0', '0 0', '50% 100%'],
    move: ['0 0', '0 40px', '50% 100%'],
    dur: '66s',
  },
  印刷铅字: {
    layers: [
      'radial-gradient(circle, rgba(20,20,20,.16) 0 1.6px, transparent 2.4px)',
      'repeating-linear-gradient(0deg, rgba(20,20,20,.045) 0 1px, transparent 1px 6px)',
      'linear-gradient(180deg, rgba(255,255,255,.10), transparent 22%)',
    ],
    sizes: ['4px 4px', 'auto', 'auto'],
    pos: ['0 0', '0 0', '0 0'],
    move: ['2px 2px', '0 6px', '0 0'],
    dur: '18s',
  },
  苏绣: {
    layers: [
      'linear-gradient(118deg, transparent 40%, rgba(255,255,255,.14) 46%, rgba(200,255,235,.09) 50%, transparent 56%)',
      'radial-gradient(circle, rgba(255,235,245,.14) 0 1.1px, transparent 1.8px)',
      'repeating-linear-gradient(0deg, rgba(255,200,220,.05) 0 1px, transparent 1px 8px)',
    ],
    sizes: ['160% 100%', '44px 44px', 'auto'],
    pos: ['0 0', '0 0', '0 0'],
    move: ['120% 0', '0 -180px', '0 8px'],
    dur: '28s',
  },
  量子实验室: {
    layers: [
      'radial-gradient(circle at 30% 40%, rgba(123,92,255,.14), transparent 18%)',
      'radial-gradient(circle at 70% 62%, rgba(0,240,255,.12), transparent 16%)',
      'radial-gradient(circle, rgba(200,230,255,.13) 0 1.2px, transparent 2px)',
      'radial-gradient(100% 70% at 50% 50%, transparent 40%, rgba(60,40,140,.14) 100%)',
    ],
    sizes: ['auto', 'auto', '32px 32px', 'auto'],
    pos: ['30% 40%', '70% 62%', '0 0', '50% 50%'],
    move: ['34% 36%', '66% 66%', '40px -60px', '50% 50%'],
    dur: '12s',
  },
};

/** 生成一套皮肤的氛围层 CSS（找不到对应世界时给一层通用星尘） */
function ambientOf(id, world, mode) {
  const cfg = AMBIENT[world] || {
    layers: ['radial-gradient(circle, rgba(255,255,255,.10) 0 1.2px, transparent 2px)'],
    sizes: ['48px 48px'],
    pos: ['0 0'],
    move: ['0 -200px'],
    dur: '60s',
  };
  const kf = 'sk-amb-' + id.replace(/^sk-/, '');
  const opacity = mode === 'dark' ? '.95' : '.80';
  return `
/* 氛围元素：${world} —— 关键词必须看得见 */
html[data-skin="${id}"][data-theme] body::after{
  content: "";
  position: fixed; inset: 0;
  z-index: var(--z-behind);
  pointer-events: none;
  opacity: ${opacity};
  background-image: ${cfg.layers.join(',\n    ')};
  background-size: ${cfg.sizes.join(', ')};
  background-position: ${cfg.pos.join(', ')};
  background-repeat: repeat;
  animation: ${kf} ${cfg.dur} linear infinite;
}
@keyframes ${kf}{
  from { background-position: ${cfg.pos.join(', ')}; }
  to { background-position: ${cfg.move.join(', ')}; }
}`;
}

const blocks = [];
const listItems = [];

for (const s of DATA) {
  const p = s.palette;
  const { bg, mask } = parseTexture(s.texture);
  const r = parseRadius(s.shape && s.shape.radius);
  const sh = parseShadow(s.shape && s.shape.shadow);
  const corner = parseCorner(s.shape && s.shape.corner);
  const fx = parseFx(s.fx);
  const id = 'sk-' + s.id;
  const codeInk = s.mode === 'dark' ? p.ink : '#e8eef6';

  const vars = [
    `--bg: ${p.bg}`,
    `--bg-2: ${p.bg2}`,
    `--panel: ${p.panel}`,
    `--panel-2: ${p.panel2}`,
    `--line: ${p.line}`,
    `--ink: ${p.ink}`,
    `--ink-2: ${p.ink2}`,
    `--ink-3: ${p.ink3}`,
    `--code-bg: ${p.codeBg}`,
    `--code-ink: ${codeInk}`,
  ];
  if (r.sm) vars.push(`--r-sm: ${r.sm}px`);
  if (r.md) vars.push(`--r-md: ${r.md}px`);
  if (r.lg) vars.push(`--r-lg: ${r.lg}px`);
  if (r.xl) vars.push(`--r-xl: ${r.xl}px`);
  if (corner) vars.push(`--curve-order: ${corner}`);
  if (sh.sh) vars.push(`--sh: ${sh.sh}`);
  if (sh.sm) vars.push(`--sh-sm: ${sh.sm}`);
  if (fx.grid !== null) vars.push(`--fx-grid: ${fx.grid}`);
  if (fx.scan !== null) vars.push(`--fx-scan: ${fx.scan}`);
  if (fx.vig !== null) vars.push(`--fx-vignette: ${fx.vig}`);
  /* 玻璃配方跟皮肤走：深色皮肤不能继续用白色玻璃，否则面板与底色脱节 */
  if (s.mode === 'dark') {
    /* 玻璃必须带皮肤色，否则深色皮肤下卡片是灰白玻璃，与场景脱节 */
    vars.push('--glass-bg: linear-gradient(180deg, ' + hexA(p.panel2, .66) + ', ' + hexA(p.panel, .52) + ')');
    vars.push('--glass-bg-2: ' + hexA(p.panel2, .74));
    vars.push('--glass-border: ' + hexA(p.a1, .20));
    vars.push('--glass-shadow: 0 14px 40px rgba(0,0,0,.52), 0 3px 10px rgba(0,0,0,.34)');
    vars.push('--glass-hi: inset 0 1.5px .5px ' + hexA(p.a1, .22) + ', inset 1px 0 0 rgba(255,255,255,.05), inset -1px 0 0 rgba(0,0,0,.20), inset 0 -.5px 0 rgba(0,0,0,.30)');
  }

  /* 纹理层：覆盖 cyber.css 的氛围层（[data-theme] 提权重，后定义胜） */
  const texRule = bg
    ? `
html[data-skin="${id}"][data-theme] body::before{
  background-image: ${bg};
  background-size: auto;
  background-repeat: repeat;
  -webkit-mask-image: ${mask};
  mask-image: ${mask};
  animation: skin-drift-${s.mode === 'dark' ? 'd' : 'l'} 96s ease-in-out infinite alternate;
}`
    : '';

  blocks.push(`/* ${s.name} · ${s.world} · ${s.mode} —— ${s.diff || ''} */
html[data-skin="${id}"][data-theme]{
  ${vars.join(';\n  ')};
}${s.mode === 'dark' ? `
/* 顶层容器自身是不透明的白，会盖住 ::before 的皮肤玻璃——交还给伪元素 */
html[data-skin="${id}"][data-theme] .topbar,
html[data-skin="${id}"][data-theme] .gdk { background: transparent; }
html[data-skin="${id}"][data-theme] .topbar .icon-btn,
html[data-skin="${id}"][data-theme] .topbar .tool-btn {
  background: ${hexA(p.panel2, .55)};
  border-color: ${hexA(p.line, .70)};
  color: ${p.ink2};
}
html[data-skin="${id}"][data-theme] .topbar .brand { color: ${p.ink}; }` : ''}${FAMILIES[familyOf(s.world)](id, p)}${ambientOf(id, s.world, s.mode)}${texRule}`);

  listItems.push({ id, s });
}

const head = `@charset "utf-8";
/* ============================================================================
 * skins-v3.css —— 20 套「全方位」皮肤（生成文件，改数据请改 skins-v3.json 后重跑
 * scripts/build-skins-v3.js）
 *
 * 每套皮肤同时改：色板 / 代码区 / 背景纹理（带 mask 分区，正文列挖空）/
 * 氛围强度 / 圆角与超椭圆指数 / 阴影体系 / 纹理层的缓慢漂移动效。
 *
 * 关键：本文件必须在 cyber.css 之后引入 —— 纹理规则用 [data-theme] 提权重，
 * 靠「后定义胜出」覆盖原来的网格扫描线层，否则新纹理不会生效。
 * ============================================================================ */

/* 纹理层的漂移：极慢，肉眼几乎察觉不到，但页面"活着" */
@keyframes skin-drift-d {
  from { background-position: 0% 0%; }
  to { background-position: 7% 4%; }
}
@keyframes skin-drift-l {
  from { background-position: 0% 0%; }
  to { background-position: -6% 3%; }
}
@media (prefers-reduced-motion: reduce) {
  html[data-skin][data-theme] body::before { animation: none !important; }
}
/* 性能档位：lite / static 下关掉纹理动效，只留静帧 */
html[data-perf="lite"][data-skin][data-theme] body::before,
html[data-perf="static"][data-skin][data-theme] body::before { animation: none !important; }

/* 玻璃部件统一跟皮肤走：顶栏 / 卡片 / 面板 / Dock 原本是硬编码白玻璃，
   深色皮肤下会与底色脱节——这里改用皮肤 token，浅色皮肤不受影响（值仍是白）。 */
html[data-skin][data-theme] .topbar::before,
html[data-skin][data-theme] .gdk::before {
  background: var(--glass-bg);
  border-color: var(--glass-border);
  box-shadow: var(--glass-shadow), var(--glass-hi);
}
html[data-skin][data-theme] .kb-card,
html[data-skin][data-theme] .gb-card,
html[data-skin][data-theme] .lv-card,
html[data-skin][data-theme] .card,
html[data-skin][data-theme] .map-node,
html[data-skin][data-theme] .toast,
html[data-skin][data-theme] .gdk-more,
html[data-skin][data-theme] .panel-head {
  background: var(--panel-2, var(--panel));
  border-color: var(--line);
  color: var(--ink);
}
html[data-skin][data-theme] .kb-card:hover,
html[data-skin][data-theme] .lv-card:hover,
html[data-skin][data-theme] .card:hover {
  border-color: var(--accent);
}

/* 代码区：浅色皮肤也必须深底浅字，可读性优先 */
html[data-skin] .cm-s-cppquest .CodeMirror-line,
html[data-skin] .CodeMirror,
html[data-skin] .ce-pane,
html[data-skin] pre,
html[data-skin] code {
  color: var(--code-ink, inherit);
}
`;

fs.writeFileSync(path.join(ROOT, 'public/css/skins-v3.css'), head + '\n' + blocks.join('\n\n') + '\n');
console.log('skins-v3.css written:', blocks.length, 'skins');

/* ---------- SKINS 列表：加 20 条 { id, name, note, c:[a1,a2,a3], mode } ---------- */
const czPath = path.join(ROOT, 'public/js/customize.js');
let cz = fs.readFileSync(czPath, 'utf8');

const exist = new Set();
const czIds = cz.match(/id:\s*'(sk-[^']+)'/g) || [];
for (const m of czIds) exist.add(m.replace(/id:\s*'|'/g, ''));

const newItems = listItems
  .filter((x) => !exist.has(x.id))
  .map((x) => {
    const p = x.s.palette;
    return `  { id: '${x.id}', name: '${x.s.name}', note: '${(x.s.world + ' · ' + x.s.field).replace(/'/g, '')}', c: ['${p.a1}', '${p.a2}', '${p.a3}'] },`;
  });

if (newItems.length) {
  /* 插到 SKINS 数组末尾（最后一个 ]; 之前） */
  const start = cz.indexOf('const SKINS = [');
  const close = cz.indexOf('];', start);
  cz = cz.slice(0, close) + newItems.join('\n') + '\n' + cz.slice(close);
  fs.writeFileSync(czPath, cz);
}
console.log('SKINS added:', newItems.length);

/* ---------- custom-catalog：登记 20 个 sk- id ---------- */
const catPath = path.join(ROOT, 'src/lib/custom-catalog.js');
let cat = fs.readFileSync(catPath, 'utf8');
const m = /skin:\s*\[([\s\S]*?)\]/.exec(cat);
if (m) {
  const ids = m[1].split(',').map((v) => v.trim().replace(/^'|'$/g, '')).filter(Boolean);
  for (const x of listItems) if (!ids.includes(x.id)) ids.push(x.id);
  const body = ids.map((v) => `    '${v}'`).join(',\n');
  cat = cat.slice(0, m.index) + `skin: [\n${body},\n  ]` + cat.slice(m.index + m[0].length);
  fs.writeFileSync(catPath, cat);
}
console.log('catalog skin entries:', listItems.length);
