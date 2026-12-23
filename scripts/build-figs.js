/**
 * 「栈」一课的梗图 v3 —— 全站原创角色版。
 *
 * 版权策略：不使用任何现有 IP 的形象（奶龙/蜡笔小新/迪迦奥特曼等均受版权保护）。
 * 龙墩墩、光仔、蛋娃是本站原创角色，只借「国民卡通的类型气质」：
 *   - 龙墩墩：呆萌黄胖龙（接替阿零的搞怪位）
 *   - 光仔：银红 Q 版小巨人（立规矩担当，胸圆灯）
 *   - 蛋娃：大头粗眉幼儿园娃（同桌位）
 * 类型致敬、设计原创 —— 梗照收，法律风险为零。
 * 全部角色由本脚本函数绘制，无外部素材依赖。
 */
const fs = require('fs');
const DIR = 'public/img/knowledge';

/* ================================================================ 原创角色绘制
 * 每个角色函数返回 SVG 片段，expr 参数切表情。 */

/** 龙墩墩：呆萌黄胖龙。expr: normal 呆 | shock 懵圆眼 | naughty 坏笑吐舌 */
function dragon(expr = 'normal') {
  const eyes = {
    normal: `<circle cx="118" cy="74" r="7" fill="#0f0d1e"/><circle cx="120.5" cy="71.5" r="2.4" fill="#fff"/>
             <circle cx="152" cy="74" r="7" fill="#0f0d1e"/><circle cx="154.5" cy="71.5" r="2.4" fill="#fff"/>`,
    shock:  `<circle cx="118" cy="74" r="11" fill="#fff" stroke="#0f0d1e" stroke-width="2"/>
             <circle cx="118" cy="76" r="3.6" fill="#0f0d1e"/>
             <circle cx="152" cy="74" r="11" fill="#fff" stroke="#0f0d1e" stroke-width="2"/>
             <circle cx="152" cy="76" r="3.6" fill="#0f0d1e"/>`,
    naughty:`<path d="M108 74 Q118 66 128 74" fill="none" stroke="#0f0d1e" stroke-width="3.5" stroke-linecap="round"/>
             <path d="M142 74 Q152 66 162 74" fill="none" stroke="#0f0d1e" stroke-width="3.5" stroke-linecap="round"/>`,
  }[expr] || '';
  const mouth = {
    normal: `<path d="M126 96 Q135 104 146 96" fill="none" stroke="#0f0d1e" stroke-width="3" stroke-linecap="round"/>`,
    shock:  `<ellipse cx="135" cy="100" rx="9" ry="12" fill="#0f0d1e"/>`,
    naughty:`<path d="M124 96 Q136 106 150 94" fill="none" stroke="#0f0d1e" stroke-width="3" stroke-linecap="round"/>
             <path d="M142 100 q6 10 12 4 q-2 8 -14 4 Z" fill="#ff9f9f"/>`,
  }[expr] || '';
  return `
  <path d="M52 150 Q20 148 26 118 L40 130 Q34 142 58 142 Z" fill="#ffd166"/>
  <path d="M24 122 L14 106 L34 112 Z" fill="#fff3d6"/>
  <ellipse cx="105" cy="132" rx="52" ry="46" fill="#ffd166"/>
  <ellipse cx="105" cy="146" rx="30" ry="26" fill="#fff3d6"/>
  <circle cx="128" cy="158" r="12" fill="#ffd166"/>
  <circle cx="82" cy="158" r="12" fill="#ffd166"/>
  <circle cx="66" cy="172" r="10" fill="#f4c66b"/>
  <circle cx="96" cy="176" r="10" fill="#f4c66b"/>
  <circle cx="135" cy="72" r="42" fill="#ffd166"/>
  <path d="M116 40 L110 22 L128 34 Z" fill="#fff3d6"/>
  <path d="M154 40 L162 22 L144 34 Z" fill="#fff3d6"/>
  <ellipse cx="101" cy="94" rx="9" ry="5" fill="#ff9f9f" opacity="0.75"/>
  <ellipse cx="169" cy="94" rx="9" ry="5" fill="#ff9f9f" opacity="0.75"/>
  ${eyes}
  ${mouth}`;
}

/** 光仔：银红 Q 版小巨人。expr: normal 立规矩（叉腰）| point 指点 */
function giant(expr = 'normal') {
  const arms = expr === 'point'
    ? `<path d="M96 148 Q66 140 48 122" fill="none" stroke="#e24b4a" stroke-width="14" stroke-linecap="round"/>
       <circle cx="44" cy="118" r="11" fill="#c9cdd6"/>`
    : `<path d="M88 152 Q64 158 52 148" fill="none" stroke="#e24b4a" stroke-width="14" stroke-linecap="round"/>
       <circle cx="48" cy="146" r="11" fill="#c9cdd6"/>`;
  return `
  ${arms}
  <path d="M120 152 Q148 158 162 148" fill="none" stroke="#e24b4a" stroke-width="14" stroke-linecap="round"/>
  <circle cx="166" cy="146" r="11" fill="#c9cdd6"/>
  <rect x="82" y="118" width="76" height="78" rx="26" fill="#e24b4a"/>
  <circle cx="120" cy="150" r="17" fill="#ffd166" stroke="#fff" stroke-width="3"/>
  <circle cx="120" cy="150" r="8" fill="#fff3d6"/>
  <circle cx="120" cy="86" r="44" fill="#c9cdd6"/>
  <path d="M78 76 Q80 44 120 42 Q160 44 162 76 L156 80 Q120 62 84 80 Z" fill="#e24b4a"/>
  <ellipse cx="104" cy="88" rx="13" ry="7" fill="#fff"/>
  <ellipse cx="138" cy="88" rx="13" ry="7" fill="#fff"/>
  ${expr === 'point'
    ? `<circle cx="104" cy="88" r="4" fill="#ffd166"/><circle cx="138" cy="88" r="4" fill="#ffd166"/>`
    : `<path d="M100 88 L110 88" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>
       <path d="M132 88 L142 88" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>`}
  <path d="M112 106 Q120 112 130 106" fill="none" stroke="#5f5e5a" stroke-width="2.5" stroke-linecap="round"/>`;
}

/** 蛋娃：大头粗眉幼儿园娃（大圆眼+方短眉，与蜡笔小新的设计保持明显差异）。expr: normal | gossip 嘚瑟 */
function egg(expr = 'normal') {
  const eyes = expr === 'gossip'
    ? `<path d="M96 88 Q104 82 112 88" fill="none" stroke="#0f0d1e" stroke-width="3.5" stroke-linecap="round"/>
       <path d="M128 88 Q136 82 144 88" fill="none" stroke="#0f0d1e" stroke-width="3.5" stroke-linecap="round"/>`
    : `<circle cx="104" cy="90" r="8" fill="#0f0d1e"/><circle cx="106.5" cy="87.5" r="2.6" fill="#fff"/>
       <circle cx="136" cy="90" r="8" fill="#0f0d1e"/><circle cx="138.5" cy="87.5" r="2.6" fill="#fff"/>`;
  const brows = `<rect x="92" y="72" width="20" height="7" rx="3.5" fill="#2c2c2a"/>
                 <rect x="128" y="72" width="20" height="7" rx="3.5" fill="#2c2c2a"/>`;
  return `
  <ellipse cx="120" cy="146" rx="46" ry="44" fill="#e24b4a"/>
  <rect x="106" y="140" width="28" height="44" rx="8" fill="#ffd166"/>
  <ellipse cx="120" cy="92" rx="48" ry="46" fill="#ffd9b3"/>
  <path d="M72 84 Q76 40 120 40 Q164 40 168 84 Q156 70 120 68 Q84 70 72 84 Z" fill="#2c2c2a"/>
  ${brows}
  ${eyes}
  <ellipse cx="88" cy="108" rx="10" ry="6" fill="#ff9f9f" opacity="0.8"/>
  <ellipse cx="152" cy="108" rx="10" ry="6" fill="#ff9f9f" opacity="0.8"/>
  <path d="M110 114 Q120 122 130 114" fill="none" stroke="#0f0d1e" stroke-width="3" stroke-linecap="round"/>`;
}

/* ---------- 场景元素（自绘道具） ---------- */

const SCENE = {
  plates: `
    <rect x="322" y="292" width="96" height="8" rx="3" fill="#444441"/>
    <ellipse cx="370" cy="284" rx="48" ry="8" fill="#3a3760"/>
    <ellipse cx="370" cy="272" rx="48" ry="8" fill="#3a3760"/>
    <ellipse cx="370" cy="260" rx="48" ry="8" fill="#3a3760"/>
    <ellipse cx="370" cy="248" rx="48" ry="9" fill="#ffd166" stroke="#ff2e97" stroke-width="2"/>
    <text x="370" y="244" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#0f0d1e">top</text>`,
  cookie: `
    <ellipse cx="370" cy="282" rx="70" ry="12" fill="#3a3760"/>
    <circle cx="370" cy="258" r="34" fill="#ba7517"/>
    <path d="M386 230 L416 204 L400 250 Z" fill="#0f0d1e"/>
    <path d="M386 230 Q398 224 402 244 Z" fill="#c98a4b"/>
    <circle cx="360" cy="250" r="4" fill="#854f0b"/>
    <circle cx="380" cy="262" r="3.5" fill="#854f0b"/>
    <circle cx="366" cy="268" r="3" fill="#854f0b"/>
    <text x="428" y="222" font-family="monospace" font-size="11" fill="#ff2e97">← 就这口</text>`,
  messages: `
    <rect x="452" y="236" width="176" height="34" rx="8" fill="#3a3760"/>
    <text x="464" y="258" font-family="sans-serif" font-size="12" fill="#a9a2d4">上次作业答案发我</text>
    <rect x="460" y="204" width="176" height="34" rx="8" fill="#5f5e5a"/>
    <text x="472" y="226" font-family="sans-serif" font-size="12" fill="#ecebff">在吗？？？在吗？？？</text>
    <rect x="468" y="172" width="176" height="34" rx="8" fill="#ffd166" stroke="#ff2e97" stroke-width="2"/>
    <text x="480" y="194" font-family="sans-serif" font-size="12" font-weight="700" fill="#0f0d1e">！！老师来了快收手机</text>`,
  brackets: `
    <rect x="316" y="240" width="52" height="52" rx="10" fill="#1d9e75"/>
    <text x="342" y="276" text-anchor="middle" font-family="monospace" font-size="24" font-weight="700" fill="#04342C">(</text>
    <rect x="378" y="240" width="52" height="52" rx="10" fill="#1d9e75"/>
    <text x="404" y="276" text-anchor="middle" font-family="monospace" font-size="24" font-weight="700" fill="#04342C">)</text>
    <path d="M370 266 L376 266" stroke="#00f0ff" stroke-width="2"/>
    <rect x="440" y="240" width="52" height="52" rx="10" fill="#e24b4a"/>
    <text x="466" y="276" text-anchor="middle" font-family="monospace" font-size="24" font-weight="700" fill="#501313">]</text>
    <text x="466" y="230" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#ff2e97">谁欠你了？</text>`,
};

/* ---------- 四张图 ---------- */

const FIGS = [
  {
    out: 'stack-fig1', scene: 'plates',
    left:  { draw: () => dragon('shock'), name: '龙墩墩', bubble: { lines: ['栈？听起来好玄乎'], y: 56 } },
    right: { draw: () => giant('normal'), name: '光仔', bubble: { lines: ['就一条规矩：', '最后进来的，最先出去'], y: 44 } },
    foot: [
      ['push：只能摞在最上面', '#00f0ff'],
      ['pop：只能从最上面拿', '#ff2e97'],
    ],
    cap: '一条规矩，就是栈的全部',
  },
  {
    out: 'stack-fig2', scene: 'cookie',
    left:  { draw: () => dragon('naughty'), name: '龙墩墩', bubble: { lines: ['就舔了一小口~'], y: 60 } },
    right: { draw: () => giant('point'), name: '光仔', bubble: { lines: ['你这哪是 peek，', '这是货真价实的 pop'], y: 40 } },
    foot: [
      ['peek：看一眼，东西还在', '#00f0ff'],
      ['pop：真拿走了，就没了', '#ff2e97'],
    ],
    cap: '看一眼和吃掉，是两个函数',
  },
  {
    out: 'stack-fig3', scene: 'messages',
    left:  { draw: () => dragon('shock'), name: '龙墩墩', bubble: { lines: ['最新那条永远压在最上面'], y: 56 } },
    right: null,
    foot: [
      ['消息栈：后到的压住先到的', '#00f0ff'],
      ['函数调用栈：一模一样', '#ff2e97'],
    ],
    cap: '你每天都在手动演示栈',
  },
  {
    out: 'stack-fig4', scene: 'brackets',
    left:  { draw: () => dragon('shock'), name: '龙墩墩', bubble: { lines: ['这块形状不对啊'], y: 60 } },
    right: { draw: () => egg('gossip'), name: '蛋娃', bubble: { lines: ['硬塞进去，整串崩掉'], y: 40 } },
    foot: [
      ['每个 ( 都在等它的 )', '#00f0ff'],
      ['对不上号，直接 WA', '#ff2e97'],
    ],
    cap: '括号匹配：一场配对游戏',
  },
];

/* ================================================================ 递归篇（recursion-figN） */
/* 六张图：套娃 → 无限镜像 → 剥洋葱 → 下楼梯 → 清单套清单 → 分披萨 */

Object.assign(SCENE, {
  dolls: `
    <ellipse cx="370" cy="290" rx="86" ry="14" fill="#2a2745"/>
    <path d="M318 288 Q318 196 370 196 Q422 196 422 288 Z" fill="#534AB7"/>
    <circle cx="370" cy="212" r="26" fill="#534AB7"/>
    <path d="M340 240 Q370 224 400 240 L400 288 L340 288 Z" fill="#7F77DD"/>
    <path d="M348 288 Q348 232 370 232 Q392 232 392 288 Z" fill="#f6f6f4"/>
    <circle cx="370" cy="248" r="14" fill="#f6f6f4"/>
    <circle cx="370" cy="248" r="7" fill="#ffd166" stroke="#ff2e97" stroke-width="2"/>
    <text x="370" y="182" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#ff2e97">打开一层 → 里面还是它</text>`,
  mirrors: `
    <rect x="292" y="160" width="14" height="130" rx="4" fill="#85b7eb"/>
    <rect x="434" y="160" width="14" height="130" rx="4" fill="#85b7eb"/>
    <text x="299" y="152" text-anchor="middle" font-family="monospace" font-size="11" fill="#00f0ff">镜</text>
    <text x="441" y="152" text-anchor="middle" font-family="monospace" font-size="11" fill="#00f0ff">镜</text>
    <circle cx="338" cy="230" r="26" fill="#ffd166" opacity="0.35"/>
    <circle cx="366" cy="230" r="20" fill="#ffd166" opacity="0.55"/>
    <circle cx="384" cy="230" r="15" fill="#ffd166" opacity="0.8"/>
    <circle cx="370" cy="230" r="34" fill="#ffd166"/>
    <circle cx="362" cy="226" r="4" fill="#0f0d1e"/><circle cx="378" cy="226" r="4" fill="#0f0d1e"/>
    <path d="M362 238 Q370 244 378 238" fill="none" stroke="#0f0d1e" stroke-width="2.5" stroke-linecap="round"/>
    <text x="370" y="312" text-anchor="middle" font-family="monospace" font-size="11" fill="#ff2e97">出口呢？？</text>`,
  onion: `
    <ellipse cx="370" cy="252" rx="72" ry="58" fill="#AFA9EC"/>
    <ellipse cx="370" cy="252" rx="54" ry="43" fill="#CECBF6"/>
    <ellipse cx="370" cy="252" rx="38" ry="30" fill="#EEEDFE"/>
    <ellipse cx="370" cy="252" rx="20" ry="15" fill="#ffd166" stroke="#ff2e97" stroke-width="2"/>
    <path d="M436 200 Q470 190 456 226 Q444 250 428 244 Z" fill="#AFA9EC"/>
    <text x="370" y="248" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#0f0d1e">芯</text>
    <text x="470" y="180" font-family="monospace" font-size="11" fill="#a9a2d4">剥开的层</text>`,
  stairs: `
    <rect x="322" y="284" width="40" height="14" fill="#3a3760"/>
    <rect x="356" y="270" width="40" height="14" fill="#444441"/>
    <rect x="390" y="256" width="40" height="14" fill="#3a3760"/>
    <rect x="424" y="242" width="40" height="14" fill="#444441"/>
    <rect x="458" y="228" width="40" height="14" fill="#3a3760"/>
    <circle cx="336" cy="272" r="11" fill="#ffd166"/>
    <text x="336" y="252" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#ffd166">n=1</text>
    <path d="M338 278 Q420 312 486 252" fill="none" stroke="#00f0ff" stroke-width="2" marker-end="url(#ar1)"/>
    <text x="424" y="316" text-anchor="middle" font-family="monospace" font-size="11" fill="#00f0ff">回来时背答案</text>`,
  lists: `
    <rect x="316" y="190" width="118" height="106" rx="6" fill="#ecebff"/>
    <text x="328" y="212" font-family="sans-serif" font-size="12" font-weight="700" fill="#0f0d1e">购物清单</text>
    <text x="328" y="234" font-family="sans-serif" font-size="12" fill="#2c2c2a">① 看下面那张纸</text>
    <text x="328" y="256" font-family="sans-serif" font-size="12" fill="#2c2c2a">② 没了，真的</text>
    <rect x="352" y="262" width="96" height="44" rx="6" fill="#ffd166" stroke="#ff2e97" stroke-width="2"/>
    <text x="362" y="282" font-family="sans-serif" font-size="11" font-weight="700" fill="#0f0d1e">购物清单</text>
    <text x="362" y="298" font-family="sans-serif" font-size="11" fill="#0f0d1e">① 买酱油</text>`,
  pizza: `
    <circle cx="370" cy="250" r="64" fill="#ba7517"/>
    <circle cx="370" cy="250" r="52" fill="#d9952e"/>
    <circle cx="352" cy="238" r="7" fill="#e24b4a"/>
    <circle cx="386" cy="230" r="6" fill="#e24b4a"/>
    <circle cx="378" cy="266" r="7" fill="#e24b4a"/>
    <path d="M370 250 L434 250 A64 64 0 0 0 370 186 Z" fill="#0f0d1e"/>
    <path d="M370 250 L434 250 A52 52 0 0 0 370 198 Z" fill="#0f0d1e"/>
    <path d="M370 186 L370 314 M306 250 L434 250" stroke="#0f0d1e" stroke-width="3"/>
    <path d="M420 208 Q470 190 460 148" fill="none" stroke="#00f0ff" stroke-width="2" marker-end="url(#ar1)"/>
    <text x="456" y="140" font-family="monospace" font-size="11" fill="#00f0ff">拿走一块</text>
    <text x="308" y="196" font-family="monospace" font-size="11" fill="#a9a2d4">剩 3/4 → 再切 → …</text>`,
});

const RECURSION_FIGS = [
  {
    out: 'recursion-fig1', scene: 'dolls',
    left:  { draw: () => dragon('shock'), name: '龙墩墩', bubble: { lines: ['套娃？！', '里面还有套娃！'], y: 48 } },
    right: { draw: () => giant('normal'), name: '光仔', bubble: { lines: ['这就是递归：', '函数里还在调用它自己'], y: 44 } },
    foot: [
      ['调用自己 = 打开下一层娃娃', '#00f0ff'],
      ['base case = 最小的那个，不再打开', '#ff2e97'],
    ],
    cap: '递归：自己里面还有自己',
  },
  {
    out: 'recursion-fig2', scene: 'mirrors',
    left:  { draw: () => dragon('shock'), name: '龙墩墩', bubble: { lines: ['停不下来了！！'], y: 48 } },
    right: { draw: () => giant('point'), name: '光仔', bubble: { lines: ['忘了写 base case，', '就会无限照镜子'], y: 40 } },
    foot: [
      ['没有出口的递归 = 无限镜像', '#00f0ff'],
      ['栈溢出：层数太多，程序当场去世', '#ff2e97'],
    ],
    cap: '每一层都必须有出口',
  },
  {
    out: 'recursion-fig3', scene: 'onion',
    left:  { draw: () => dragon('normal'), name: '龙墩墩', bubble: { lines: ['一层层剥，', '剥到芯才算完'], y: 48 } },
    right: null,
    foot: [
      ['递归 = 把大问题剥成小问题', '#00f0ff'],
      ['最里面那层（芯）= base case', '#ff2e97'],
    ],
    cap: '大问题 = 小问题 + 最小的那个',
  },
  {
    out: 'recursion-fig4', scene: 'stairs',
    left:  { draw: () => dragon('normal'), name: '龙墩墩', bubble: { lines: ['下到 1 楼才能回头，', '一路把答案背上去'], y: 44 } },
    right: null,
    foot: [
      ['下去时：把问题一层层拆开', '#00f0ff'],
      ['回来时：把答案一层层拼回', '#ff2e97'],
    ],
    cap: '递归是「下去再回来」的旅程',
  },
  {
    out: 'recursion-fig5', scene: 'lists',
    left:  { draw: () => dragon('naughty'), name: '龙墩墩', bubble: { lines: ['清单里还有清单！'], y: 48 } },
    right: { draw: () => egg('gossip'), name: '蛋娃', bubble: { lines: ['数据自己套自己 = 树，', '天生就该用递归走'], y: 40 } },
    foot: [
      ['自相似的结构（树/嵌套）', '#00f0ff'],
      ['用递归处理它们最自然', '#ff2e97'],
    ],
    cap: '结构长得像递归，就用递归',
  },
  {
    out: 'recursion-fig6', scene: 'pizza',
    left:  { draw: () => dragon('normal'), name: '龙墩墩', bubble: { lines: ['切一半给光仔，', '剩一半再切一半…'], y: 48 } },
    right: { draw: () => giant('normal'), name: '光仔', bubble: { lines: ['问题规模每次减半，', '这叫分而治之'], y: 40 } },
    foot: [
      ['每次处理一半，丢掉一半', '#00f0ff'],
      ['log₂ n 次就切到只剩一块', '#ff2e97'],
    ],
    cap: '分而治之，从递归开始',
  },
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function bubble(lines, x, y) {
  const size = 15;
  const bh = lines.length * 22 + 18;
  const bw = Math.max(...lines.map((l) => l.length)) * size * 1.02 + 26;
  const text = lines
    .map((l, i) => `<text x="${x + 13}" y="${y + 26 + i * 22}" font-family="sans-serif" font-size="${size}" font-weight="700" fill="#0f0d1e">${esc(l)}</text>`)
    .join('');
  return `<rect x="${x + 4}" y="${y + 4}" width="${bw.toFixed(0)}" height="${bh}" rx="12" fill="#07060f"/>
  <rect x="${x}" y="${y}" width="${bw.toFixed(0)}" height="${bh}" rx="12" fill="#ecebff"/>${text}`;
}

for (const f of [...FIGS, ...RECURSION_FIGS]) {
  const left = `<g transform="translate(38,104) scale(1.06)">${f.left.draw()}</g>
  <text x="108" y="330" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#ecebff">${esc(f.left.name)}</text>`;
  const bubbleL = bubble(f.left.bubble.lines, 204, f.left.bubble.y);
  const tailL = `<path d="M210 ${f.left.bubble.y + 40} l-22 28 l6 -30 Z" fill="#ecebff"/>`;

  let right = '';
  let bubbleR = '';
  if (f.right) {
    right = `<g transform="translate(496,104) scale(1.06)">${f.right.draw()}</g>
    <text x="566" y="330" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#ecebff">${esc(f.right.name)}</text>`;
    const bw = Math.max(...f.right.bubble.lines.map((l) => l.length)) * 15 * 1.02 + 26;
    bubbleR = bubble(f.right.bubble.lines, 574 - bw, f.right.bubble.y)
      + `<path d="M${578 - bw} ${f.right.bubble.y + 40} l26 26 l-8 -28 Z" fill="#ecebff"/>`;
  }

  const foot = f.foot
    .map(([t, c], i) => `<text x="340" y="${334 + i * 18}" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="${c}">${esc(t)}</text>`)
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 360" width="100%" role="img" aria-labelledby="${f.out}-t">
  <title id="${f.out}-t">${esc(f.cap)}</title>
  <rect width="680" height="360" fill="#0f0d1e"/>
  <rect y="296" width="680" height="64" fill="#14122a"/>
  <circle cx="56" cy="52" r="3" fill="#2a2745"/><circle cx="646" cy="44" r="3" fill="#2a2745"/>
  <circle cx="30" cy="180" r="2.5" fill="#2a2745"/><circle cx="656" cy="160" r="2.5" fill="#2a2745"/>
  ${SCENE[f.scene]}
  ${left}${bubbleL}${tailL}${right}${bubbleR}
  <text x="340" y="22" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#a9a2d4">${esc(f.cap)}</text>
  ${foot}
  <text x="668" y="352" text-anchor="end" font-family="sans-serif" font-size="9" fill="#2a2745">龙墩墩 / 光仔 / 蛋娃 —— 本站原创角色</text>
</svg>
`;
  fs.writeFileSync(`${DIR}/${f.out}.svg`, svg);
  console.log(`${f.out}.svg  ${(fs.statSync(`${DIR}/${f.out}.svg`).size / 1024).toFixed(1)} KB`);
}
