/**
 * 创意评分 <90 的 27 件重新生成：用「多世界多学科」v2 创意替换。
 *   cursor 12 → 鮟鱇提灯/曼德博准星/岩浆钻头/朱砂符/永恒之枪/枯山水耙/微量滴管/梦蝶/分号刑罚/差分机齿轮/脉冲星/洋流箭
 *   trail  6 → 分形枝/极光帘/细胞分裂/结晶/浪裏像素/经络行气
 *   tutor  9 → 水母/石像神/青玉元婴/骷髅/枯山石/星图/黑曜岩/黄铜仪表/符文石
 * 删除旧条目（customize.js 三数组 + catalog），插入新条目；幂等（新 id 已存在则跳过）。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const CUST = path.join(ROOT, 'public/js/customize.js');
const CAT = path.join(ROOT, 'src/lib/custom-catalog.js');

const DROP = {
  cursor: ['ux-blade', 'ux-whitehole', 'ux-undo', 'ux-bugnet', 'ux-load97', 'ux-hello', 'ux-zendot', 'ux-bsod', 'ux-fireman', 'ux-brickhand', 'ux-compiling', 'ux-breath'],
  trail: ['ux-ripple2', 'ux-bsodshard', 'ux-dreamwin', 'ux-dust', 'ux-horizon', 'ux-compile100'],
  tutor: ['ux-t-crt', 'ux-t-terminal', 'ux-t-nightowl', 'ux-t-lowbatt', 'ux-t-zen', 'ux-t-bsod', 'ux-t-halfborn', 'ux-t-quantum', 'ux-t-begcoin'],
};

const svg = (s) => `url("data:image/svg+xml,${s.replace(/\n\s*/g, '').replace(/'/g, '%27').replace(/"/g, "'")}")`;

const CUR = [
  ['ux-angler', '鮟鱇提灯', '深海里只有你的灯亮着', `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><circle cx='8' cy='8' r='4' fill='rgba(230,255,255,.9)' stroke='#00f0ff' stroke-width='1.2'/><circle cx='8' cy='8' r='7' fill='none' stroke='rgba(0,240,255,.35)' stroke-width='1'/><path d='M12 12q8 2 14 12q-8 2 -14 -4z' fill='rgba(20,30,60,.55)' stroke='rgba(0,240,255,.55)' stroke-width='1'/><path d='M14 13l2 9M18 14l2 8M22 16l1 6' stroke='#7b5cff' stroke-width='1' opacity='.7'/></svg>`, '8 8'],
  ['ux-mandelbite', '曼德博准星', '你点的永远是无限深', `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 26 26'><circle cx='13' cy='13' r='12' fill='#05060c' stroke='#7b5cff' stroke-width='1'/><circle cx='13' cy='13' r='9' fill='none' stroke='#00f0ff' stroke-width='1.2' opacity='.7'/><circle cx='13' cy='13' r='6' fill='none' stroke='#7b5cff' stroke-width='1.4'/><circle cx='13' cy='13' r='3.2' fill='#e8f0ff' opacity='.9'/><circle cx='13' cy='13' r='1.4' fill='#05060c'/></svg>`, '13 13'],
  ['ux-magmadrill', '岩浆钻头', '点哪挖哪，0.1 秒直达地心', `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='34' viewBox='0 0 22 34'><path d='M11 3 17 12 15 26 11 31 7 26 5 12Z' fill='#1a1030' stroke='#05060c' stroke-width='1.2'/><path d='M8 10q3 2 6 0M7 16q4 2 8 0M8 22q3 2 6 0' stroke='#ff8a3d' stroke-width='1.2'/><path d='M8 10q3 2 6 0M7 16q4 2 8 0M8 22q3 2 6 0' stroke='#ffd166' stroke-width='.5'/><circle cx='11' cy='29' r='2.2' fill='#fff2cc'/><circle cx='11' cy='29' r='4' fill='rgba(255,209,102,.45)'/></svg>`, '11 32'],
  ['ux-talisman', '朱砂符', '点了就像贴符镇妖', `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='40' viewBox='0 0 22 40'><rect x='3' y='3' width='16' height='34' rx='1' fill='rgba(244,226,184,.82)' stroke='#a03018' stroke-width='1'/><path d='M7 8v6M7 17v4M11 8v3M11 14v7M15 8v9M7 25v8M11 24v9M15 23v10' stroke='#c62a1e' stroke-width='1.3' opacity='.85'/><rect x='8' y='30' width='6' height='5' fill='#c62a1e'/><path d='M3 3h3v3zM19 37h-3v-3z' fill='#05060c' opacity='.6'/></svg>`, '3 3'],
  ['ux-gungnir', '永恒之枪', '掷出必中，你指哪就一定点中', `<svg xmlns='http://www.w3.org/2000/svg' width='12' height='40' viewBox='0 0 12 40'><path d='M6 2 9 12 6 15 3 12Z' fill='#eaf6ff' stroke='#05060c' stroke-width='.8'/><rect x='5' y='15' width='2' height='22' fill='#cfe8ff'/><path d='M6 21h-4M6 25h4M6 29h-3' stroke='#ffd166' stroke-width='.8'/><path d='M6 15v-6' stroke='#00f0ff' stroke-width='.8' opacity='.7'/></svg>`, '6 2'],
  ['ux-zenrake', '枯山水耙', '慢一点，纹路才好看', `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='24' viewBox='0 0 30 24'><rect x='14' y='2' width='2.5' height='12' rx='1' fill='#c89a5a' stroke='#05060c' stroke-width='.8'/><rect x='4' y='14' width='22' height='3' rx='1' fill='#e0b877' stroke='#05060c' stroke-width='.8'/><g fill='#f0e2c8'><rect x='4.5' y='17' width='1.6' height='5'/><rect x='7.6' y='17' width='1.6' height='5'/><rect x='10.7' y='17' width='1.6' height='5'/><rect x='13.8' y='17' width='1.6' height='5'/><rect x='16.9' y='17' width='1.6' height='5'/><rect x='20' y='17' width='1.6' height='5'/><rect x='23.1' y='17' width='1.6' height='5'/><rect x='26.2' y='17' width='1.6' height='5'/></g></svg>`, '15 18'],
  ['ux-pipette', '微量滴管', '点下去，反应就开始', `<svg xmlns='http://www.w3.org/2000/svg' width='18' height='34' viewBox='0 0 18 34'><path d='M5 3h8L11 26 9 30 7 26Z' fill='rgba(200,240,255,.35)' stroke='#00f0ff' stroke-width='1.1'/><rect x='8' y='8' width='2' height='14' fill='#05ffa1' opacity='.75'/><circle cx='9' cy='30' r='2.6' fill='#ffd166' stroke='rgba(255,209,102,.5)' stroke-width='1.6'/><circle cx='8.2' cy='29.2' r='.7' fill='#fff'/></svg>`, '9 32'],
  ['ux-butterfly', '梦蝶', '不知是我梦蝶，还是蝶梦我', `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30' viewBox='0 0 30 30'><path d='M15 12C6 2 2 10 7 17c2 4 6 2 8-2z' fill='rgba(0,240,255,.25)' stroke='#cfe8ff' stroke-width='1'/><path d='M15 12c9-10 13-2 8 5-2 4-6 2-8-2z' fill='rgba(123,92,255,.2)' stroke='#cfe8ff' stroke-width='1'/><rect x='14.5' y='10' width='1.6' height='9' fill='#0b0b16'/><path d='M15 10C14 7 13 5 12 4M15 10c1-3 2-5 3-6' stroke='#cfe8ff' stroke-width='.7'/><circle cx='12' cy='4' r='1' fill='#ffd166'/><circle cx='18' cy='4' r='1' fill='#ffd166'/></svg>`, '15 4'],
  ['ux-semipunish', '分号刑罚', '因为漏了一个分号，光标被罚下地狱', `<svg xmlns='http://www.w3.org/2000/svg' width='14' height='34' viewBox='0 0 14 34'><circle cx='7' cy='6' r='3.4' fill='#ffd166' stroke='#05060c' stroke-width='.8'/><path d='M8 15c0 7-3 11-4 16-1 2 2 3 3 1 2-5 3-11 3-17z' fill='#ff8a3d' stroke='#05060c' stroke-width='.8'/><circle cx='5' cy='31' r='1' fill='#ff8a3d' opacity='.6'/><circle cx='9' cy='33' r='1' fill='#ff8a3d' opacity='.5'/></svg>`, '7 4'],
  ['ux-babbage', '差分机齿轮', '世界上第一个程序员用的是齿轮', `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30' viewBox='0 0 30 30'><circle cx='15' cy='15' r='9' fill='#c9963f' stroke='#5a3a12' stroke-width='1'/><g fill='#c9963f' stroke='#5a3a12' stroke-width='.8'><rect x='13.5' y='3' width='3' height='4'/><rect x='13.5' y='23' width='3' height='4'/><rect x='3' y='13.5' width='4' height='3'/><rect x='23' y='13.5' width='4' height='3'/><rect x='6' y='6' width='4' height='4' transform='rotate(45 8 8)'/><rect x='20' y='20' width='4' height='4' transform='rotate(45 22 22)'/><rect x='20' y='6' width='4' height='4' transform='rotate(-45 22 8)'/><rect x='6' y='20' width='4' height='4' transform='rotate(-45 8 22)'/></g><circle cx='15' cy='15' r='5' fill='#0a0a14' stroke='#ffd166' stroke-width='1'/><circle cx='15' cy='15' r='5' fill='none' stroke='rgba(255,209,102,.35)' stroke-width='3'/></svg>`, '15 15'],
  ['ux-pulsar', '脉冲星', '你点不点，它都准时给你计时', `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 26 26'><circle cx='13' cy='13' r='1.8' fill='#e8f0ff'/><circle cx='13' cy='13' r='4' fill='rgba(0,240,255,.25)'/><path d='M13 2v6M13 18v6' stroke='#00f0ff' stroke-width='1.4' opacity='.85'/><circle cx='13' cy='13' r='9' fill='none' stroke='#7b5cff' stroke-width='1' stroke-dasharray='1 3' opacity='.6'/></svg>`, '13 13'],
  ['ux-gyre', '洋流箭', '深海里没有上下，只有流向', `<svg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'><path d='M3 3C14 6 26 14 30 30' fill='none' stroke='#00f0ff' stroke-width='1.6'/><path d='M3 3C16 9 24 18 27 30' fill='none' stroke='#007a8a' stroke-width='1.4' opacity='.7'/><path d='M3 3C18 12 22 20 24 30' fill='none' stroke='#7b5cff' stroke-width='1.2' opacity='.5'/><path d='M3 3 10 4M3 3 4 10' stroke='#00f0ff' stroke-width='1.6' stroke-linecap='round'/></svg>`, '3 3'],
];

const TRAIL = [
  ['ux-fractree', '分形枝', '你在页面里播种数学', { color: '#05ffa1', size: 12, shape: 'text', char: 'Y', anim: 'cz-g-rise', dur: 1100 }],
  ['ux-aurora2', '极光垂帘', 'Bifröst 就搭在你鼠标后面', { color: '#05ffa1', size: 12, shape: 'line', anim: 'cz-g-rise', dur: 1400 }],
  ['ux-cellsplit', '细胞分裂', '你的尾迹是活的', { color: 'rgba(255,46,151,.7)', size: 13, shape: 'circle', anim: 'cz-g-fade', dur: 900 }],
  ['ux-crystal', '结晶生长', '停下才长得快', { color: '#e8f0ff', size: 10, shape: 'text', char: '✶', anim: 'cz-g-spin', dur: 1200 }],
  ['ux-edowave', '浪裏像素', '北斋要是写代码，大概就这么画光标', { color: '#00f0ff', size: 11, shape: 'text', char: '〜', anim: 'cz-g-drift', dur: 820 }],
  ['ux-qimeridian', '经络行气', '你在页面里打通了一条经络', { color: '#ffd166', size: 11, shape: 'line', anim: 'cz-g-drift', dur: 1000 }],
];

const TUT = [
  ['ux-t-jelly', '水母零号', '深海毒液口的半透明伞盖', { '--t-fab-bg': 'radial-gradient(circle at 50% 34%, rgba(160,250,255,.35), rgba(0,240,255,.14) 55%, rgba(11,16,30,.85) 100%)', '--t-fab-line': '#7af7ff', '--t-eye-bg': '#a8f0ff', '--t-eye-w': '7px', '--t-eye-h': '7px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 8px rgba(168,240,255,.95), 0 0 20px rgba(0,240,255,.45)', '--t-mark-display': 'block', '--t-mark-w': '16px', '--t-mark-h': '1px', '--t-mark-top': '6px', '--t-mark-bg': 'rgba(168,240,255,.55)', '--t-mouth-display': 'block', '--t-mouth-w': '6px', '--t-mouth-bg': '#ff2e97', '--t-mouth-radius': '3px', '--t-ear-display': 'block', '--t-ear-w': '2px', '--t-ear-h': '12px', '--t-ear-top': '28px', '--t-ear-bg': 'rgba(122,247,255,.55)', '--t-ear-l': '10px', '--t-ear-r': '10px', '--t-ear-rot-l': '12deg', '--t-ear-rot-r': '-12deg' }],
  ['ux-t-marble', '石像零号', '神没走，只是在省电', { '--t-fab-bg': 'linear-gradient(160deg, #e8e6df, #b9bdc6 55%, #8e94a3)', '--t-fab-line': '#6f7480', '--t-eye-bg': '#00f0ff', '--t-eye-w': '6px', '--t-eye-h': '9px', '--t-eye-radius': '50% 50% 45% 45%', '--t-eye-shadow': 'inset 0 0 0 2px rgba(111,116,128,.9), 0 0 8px rgba(0,240,255,.75)', '--t-mark-display': 'block', '--t-mark-w': '20px', '--t-mark-h': '2px', '--t-mark-top': '4px', '--t-mark-bg': 'linear-gradient(52deg, transparent 46%, #ffd166 46%, #ffd166 55%, transparent 58%)', '--t-mouth-display': 'block', '--t-mouth-w': '9px', '--t-mouth-bg': '#6f7480', '--t-mouth-radius': '0', '--t-ear-display': 'none' }],
  ['ux-t-jade', '青玉元婴', '别急，为师先渡个劫', { '--t-fab-bg': 'radial-gradient(circle at 40% 30%, rgba(5,255,161,.28), rgba(20,60,70,.9) 70%), linear-gradient(120deg, #0f3a3a, #0b1a24)', '--t-fab-line': '#ffd166', '--t-eye-bg': '#ffd166', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 8px rgba(255,209,102,.9), 0 0 18px rgba(255,209,102,.35)', '--t-mark-display': 'block', '--t-mark-w': '5px', '--t-mark-h': '5px', '--t-mark-top': '4px', '--t-mark-bg': '#ff2e97', '--t-mark-radius': '50%', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': 'rgba(255,209,102,.85)', '--t-mouth-radius': '1px', '--t-ear-display': 'block', '--t-ear-w': '4px', '--t-ear-h': '8px', '--t-ear-top': '-4px', '--t-ear-bg': 'rgba(255,209,102,.75)', '--t-ear-clip': 'polygon(50% 0,100% 100%,0 100%)' }],
  ['ux-t-skull', '骷髅零号', '编译失败的人，最后都长这样', { '--t-fab-bg': 'repeating-linear-gradient(90deg, #f2ede2 0 4px, #ded7c8 4px 8px)', '--t-fab-line': '#0b0b16', '--t-eye-bg': '#0b0b16', '--t-eye-w': '9px', '--t-eye-h': '10px', '--t-eye-radius': '45% 45% 50% 50%', '--t-eye-shadow': 'inset 0 0 0 3px #0b0b16, 0 3px 0 rgba(0,240,255,.55)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '16px', '--t-mouth-h': '4px', '--t-mouth-bg': 'repeating-linear-gradient(90deg, #0b0b16 0 2px, transparent 2px 4px)', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-zenstone', '枯山石零号', '一块被砂纹环绕的石头', { '--t-fab-bg': 'radial-gradient(circle at 50% 52%, rgba(90,100,110,.55) 0 26%, transparent 30%), repeating-radial-gradient(circle at 50% 52%, rgba(255,255,255,.18) 0 1px, transparent 1px 3px), #d9d5c9', '--t-fab-line': '#9aa0a6', '--t-eye-bg': '#f4f6f8', '--t-eye-w': '6px', '--t-eye-h': '6px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 6px rgba(255,255,255,.9), inset 0 -1px 0 rgba(90,100,110,.6)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-h': '1px', '--t-mouth-bg': 'rgba(90,100,110,.6)', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-starchart', '星图零号', '你已经在第 7 个星系了', { '--t-fab-bg': 'radial-gradient(1px 1px at 18% 22%, #fff, transparent), radial-gradient(1px 1px at 72% 30%, #cfe8ff, transparent), radial-gradient(1.5px 1.5px at 44% 78%, #fff, transparent), radial-gradient(1px 1px at 84% 66%, #00f0ff, transparent), linear-gradient(160deg, #071128, #120a2a)', '--t-fab-line': '#7b5cff', '--t-eye-bg': '#cfe8ff', '--t-eye-w': '7px', '--t-eye-h': '7px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 6px #fff, 0 0 14px rgba(0,240,255,.7)', '--t-mark-display': 'block', '--t-mark-w': '22px', '--t-mark-h': '2px', '--t-mark-top': '4px', '--t-mark-bg': 'linear-gradient(90deg, transparent 0 8%, #cfe8ff 8% 10%, transparent 10% 44%, #cfe8ff 44% 46%, transparent 46% 80%, #cfe8ff 80% 82%, transparent 82%)', '--t-mouth-display': 'none', '--t-ear-display': 'none' }],
  ['ux-t-obsidian', '岩浆核零号', '外面看着冷，里面一直滚着', { '--t-fab-bg': 'linear-gradient(52deg, transparent 44%, #ff8a3d 45.6%, #ff2e97 46.6%, transparent 48%), radial-gradient(circle at 70% 22%, rgba(255,138,61,.35), transparent 45%), #0d0b14', '--t-fab-line': '#ff8a3d', '--t-eye-bg': '#fff3d6', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-eye-radius': '2px', '--t-eye-shadow': '0 0 8px rgba(255,243,214,.9), 0 0 18px rgba(255,138,61,.6)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '10px', '--t-mouth-bg': '#ff8a3d', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-brassgauge', '黄铜仪表零号', '压力过高时整张脸会抖一下', { '--t-fab-bg': 'linear-gradient(160deg, #c9963f, #8a5f22 60%, #5a3a12)', '--t-fab-line': '#4a2f0e', '--t-eye-bg': '#0b0b16', '--t-eye-w': '7px', '--t-eye-h': '7px', '--t-eye-radius': '1px', '--t-eye-shadow': 'inset 0 0 0 1px #c9963f, inset 0 -3px 0 rgba(0,240,255,.85)', '--t-mark-display': 'block', '--t-mark-w': '24px', '--t-mark-h': '2px', '--t-mark-top': '3px', '--t-mark-bg': 'repeating-linear-gradient(90deg, #4a2f0e 0 1px, transparent 1px 4px)', '--t-mouth-display': 'block', '--t-mouth-w': '14px', '--t-mouth-bg': '#4a2f0e', '--t-mouth-radius': '1px', '--t-ear-display': 'block', '--t-ear-w': '4px', '--t-ear-h': '4px', '--t-ear-top': '4px', '--t-ear-bg': '#ffd166', '--t-ear-radius': '50%', '--t-ear-l': '2px', '--t-ear-r': '2px' }],
  ['ux-t-rune', '符文石零号', '靠近时额头那行符文会亮一下', { '--t-fab-bg': 'repeating-linear-gradient(0deg, rgba(0,0,0,.10) 0 2px, transparent 2px 5px), linear-gradient(150deg, #4a5460, #2a3038 60%, #1a1f26)', '--t-fab-line': '#a8f0ff', '--t-eye-bg': '#a8f0ff', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-eye-radius': '1px', '--t-eye-shadow': '0 0 7px rgba(168,240,255,.9), 0 0 16px rgba(0,240,255,.45)', '--t-mark-display': 'block', '--t-mark-w': '18px', '--t-mark-h': '4px', '--t-mark-top': '4px', '--t-mark-bg': 'repeating-linear-gradient(115deg, #a8f0ff 0 1px, transparent 1px 4px)', '--t-mouth-display': 'block', '--t-mouth-w': '10px', '--t-mouth-h': '1px', '--t-mouth-bg': 'rgba(168,240,255,.7)', '--t-ear-display': 'none' }],
];

let cust = fs.readFileSync(CUST, 'utf8');
let removed = 0;

/* 删条目：跨行安全 */
const arrNames = { cursor: 'CURSORS', trail: 'TRAILS', tutor: 'TUTORS' };
for (const [cat, ids] of Object.entries(DROP)) {
  const lines = cust.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`const ${arrNames[cat]} = [`));
  let end = start;
  while (end < lines.length && !lines[end].trimEnd().endsWith('];')) end += 1;
  for (let i = end; i >= start; i -= 1) {
    const hit = ids.find((id) => lines[i].includes(`id: '${id}'`));
    if (!hit) continue;
    const closed = /[,}]\s*$/.test(lines[i]);
    lines.splice(i, 1);
    let j = i;
    while (!closed && j < lines.length) {
      const t = lines[j].trimEnd();
      lines.splice(j, 1);
      if (t.endsWith('},') || t.endsWith('}')) break;
    }
    removed += 1;
  }
  cust = lines.join('\n');
}

/* 插入新条目 */
const insert = (src, arr, line) => {
  const lines = src.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`const ${arr} = [`));
  let end = start;
  while (end < lines.length && !lines[end].trimEnd().endsWith('];')) end += 1;
  lines.splice(end, 0, line);
  return lines.join('\n');
};
let added = 0;
for (const [id, name, note, v, hot] of CUR) {
  if (cust.includes(`id: '${id}'`)) continue;
  cust = insert(cust, 'CURSORS', `  { id: '${id}', name: '${name}', note: '${note}', v: '${svg(v)} ${hot}, auto' },`);
  added += 1;
}
for (const [id, name, note, p] of TRAIL) {
  if (cust.includes(`id: '${id}'`)) continue;
  cust = insert(cust, 'TRAILS', `  { id: '${id}', name: '${name}', note: '${note}', p: ${JSON.stringify(p)} },`);
  added += 1;
}
for (const [id, name, note, vars] of TUT) {
  if (cust.includes(`id: '${id}'`)) continue;
  cust = insert(cust, 'TUTORS', `  { id: '${id}', name: '${name}', note: '${note}', vars: ${JSON.stringify(vars)} },`);
  added += 1;
}
fs.writeFileSync(CUST, cust);

/* catalog：删旧加新 */
let cat = fs.readFileSync(CAT, 'utf8');
const rebuild = (name, dropIds, addIds) => {
  const re = new RegExp(`(${name}: \\[)([\\s\\S]*?)(\\],)`);
  const m = re.exec(cat);
  const existing = m[2].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean);
  const all = [...existing.filter((id) => !dropIds.includes(id)), ...addIds.filter((id) => !existing.includes(id))];
  const lines = [];
  for (let i = 0; i < all.length; i += 5) {
    lines.push('    ' + all.slice(i, i + 5).map((s) => `'${s}'`).join(',') + (i + 5 < all.length ? ',' : '],'));
  }
  cat = cat.replace(re, `$1\n${lines.join('\n')}`);
  return all.length;
};
const n1 = rebuild('cursor', DROP.cursor, CUR.map((x) => x[0]));
const n2 = rebuild('trail', DROP.trail, TRAIL.map((x) => x[0]));
const n3 = rebuild('tutor', DROP.tutor, TUT.map((x) => x[0]));
fs.writeFileSync(CAT, cat);

console.log(`removed ${removed} | added ${added} | catalog: cursor ${n1} / trail ${n2} / tutor ${n3}`);
