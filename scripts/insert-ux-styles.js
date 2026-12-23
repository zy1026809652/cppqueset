/**
 * 落地「无双限定」创意批次：cursor 20 / trail 20 / tutor 20，共 60 个。
 * 来源：ui-dept + idea-dept 创意合并精选（多学科多世界）。
 * id 统一 ux- 前缀：priceOf 返 188–388，rarityOf 返「无双限定」。
 * 写入 customize.js 三个数组 + custom-catalog.js 三类目录；幂等（已存在则跳过）。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const CUST = path.join(ROOT, 'public/js/customize.js');
const CAT = path.join(ROOT, 'src/lib/custom-catalog.js');

/* ---------- cursor：静态 SVG data-uri ---------- */
const svg = (s) => `url("data:image/svg+xml,${s.replace(/\n\s*/g, '').replace(/'/g, '%27').replace(/"/g, "'")}")`;
const CUR = [
  ['ux-anvil', '铁匠小锤', '品牌之锤 · 银色锤头木柄', `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><g stroke='#05060c' stroke-width='1.4'><rect x='11' y='11' width='4' height='18' transform='rotate(-45 13 20)' fill='#b06a2c'/><rect x='2' y='1' width='15' height='7' rx='2' fill='#dfe9ff' stroke-width='1.2'/></g><path d='M3 2h13' stroke='#00f0ff' stroke-width='1.2'/><path d='M4 7h11' stroke='#7b5cff' stroke-width='1'/><circle cx='4' cy='4' r='1' fill='#fff' opacity='.8'/></svg>`, '2 2'],
  ['ux-lens', '液态镜头', '中心全透的青玻璃圆片', `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><circle cx='14' cy='14' r='11' fill='rgba(180,240,255,.12)' stroke='#00f0ff' stroke-width='1.5'/><circle cx='14' cy='14' r='7' fill='none' stroke='rgba(255,255,255,.35)' stroke-width='.75'/><path d='M6 8 A9 9 0 0 1 15 4' fill='none' stroke='#ff2e97' stroke-width='1.5' opacity='.85'/><circle cx='14' cy='14' r='11' fill='none' stroke='#05060c' stroke-width='.6' opacity='.5'/></svg>`, '14 14'],
  ['ux-brk', '括号准星', '｛ ｝ 围出的瞄准镜，中心一点', `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'><path d='M13 6H9v24h4M23 6h4v24h-4' fill='none' stroke='#00f0ff' stroke-width='2.5' stroke-linejoin='round'/><path d='M6 6h3M6 6v3M30 6h-3M30 6v3M6 30h3M6 30v-3M30 30h-3M30 30v-3' stroke='#ff2e97' stroke-width='1.5'/><rect x='17' y='17' width='2' height='2' fill='#ffd166'/></svg>`, '18 18'],
  ['ux-semi-bolt', '分号闪电', '少了分号就劈你', `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='34' viewBox='0 0 24 34'><circle cx='12' cy='4' r='4' fill='#ffd166' stroke='#05060c' stroke-width='.8'/><path d='M13 11 6 21l5-.5-3 10.5' fill='none' stroke='#ff2e97' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/><path d='M13 11 6 21l5-.5-3 10.5' fill='none' stroke='#fff' stroke-width='1' stroke-linecap='round' stroke-linejoin='round'/></svg>`, '12 4'],
  ['ux-blade', '光标之剑', '输入框里每个字都是劈出来的', `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='40' viewBox='0 0 16 40'><path d='M8 3l3 7v18H5V10z' fill='#dfe8ff' stroke='#05060c' stroke-width='.8'/><path d='M8 4v24' stroke='#fff' stroke-width='.6' opacity='.8'/><rect x='2' y='27' width='12' height='3' fill='#ffd166' stroke='#05060c' stroke-width='.7'/><rect x='6.5' y='30' width='3' height='7' fill='#7b5cff' stroke='#05060c' stroke-width='.7'/><rect x='5' y='36' width='6' height='3' rx='1' fill='#ffd166' stroke='#05060c' stroke-width='.7'/></svg>`, '8 3'],
  ['ux-prism', '分光棱镜', '每次点击都在替屏幕分光', `<svg xmlns='http://www.w3.org/2000/svg' width='34' height='30' viewBox='0 0 34 30'><polygon points='6,24 18,4 30,24' fill='rgba(255,255,255,.10)' stroke='#cfe8ff' stroke-width='1.2'/><path d='M30 22h4M30 19l3-2M30 16l3-4' stroke='#ff2e97' stroke-width='1.6' opacity='.8'/><path d='M30 24h4M30 21l3-3' stroke='#00f0ff' stroke-width='1.6' opacity='.8'/><path d='M30 26l3-1' stroke='#ffd166' stroke-width='1.6' opacity='.8'/></svg>`, '10 24'],
  ['ux-whitehole', '白洞喷流', '它不吸，它喷', `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 26 26'><circle cx='13' cy='13' r='2.5' fill='#fff'/><circle cx='13' cy='13' r='5' fill='none' stroke='#00f0ff' stroke-width='1' opacity='.6'/><g stroke='#00f0ff' stroke-width='1.5' stroke-linecap='round'><path d='M13 2v2M13 22v2M2 13h2M22 13h2'/></g><g stroke='#ffd166' stroke-width='1.5' stroke-linecap='round'><path d='M5.2 5.2l1.4 1.4M19.4 19.4l1.4 1.4M20.8 5.2l-1.4 1.4M6.6 19.4l-1.4 1.4'/></g></svg>`, '13 13'],
  ['ux-undo', '撤销旋涡', '手一抖就像刚 Ctrl+Z', `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30' viewBox='0 0 30 30'><path d='M15 4a11 11 0 1 1-8 3.4' fill='none' stroke='#7b5cff' stroke-width='2.4' stroke-linecap='round'/><path d='M7 2v6h6' fill='none' stroke='#ff2e97' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/><circle cx='15' cy='15' r='3' fill='none' stroke='#00f0ff' stroke-width='1.2'/></svg>`, '15 15'],
  ['ux-bugnet', '抓虫网', 'debug 就是抓 bug', `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='34' viewBox='0 0 30 34'><ellipse cx='11' cy='11' rx='8' ry='7' fill='rgba(150,230,255,.10)' stroke='#cfe8ff' stroke-width='1.6'/><path d='M6 6l10 10M16 6 6 16' stroke='rgba(255,255,255,.5)' stroke-width='1'/><rect x='16' y='15' width='3' height='17' transform='rotate(28 17 23)' fill='#ffd166' stroke='#05060c' stroke-width='.8'/><rect x='8' y='12' width='2' height='2' fill='#05ffa1'/><rect x='12' y='12' width='2' height='2' fill='#05ffa1'/></svg>`, '7 6'],
  ['ux-load97', '卡在97%', '它替你努力到差一点', `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><path d='M4 3v20l5-5 4 9 4-2-4-9h8z' fill='#00f0ff' stroke='#0a0a14' stroke-width='1.6'/><rect x='16' y='6' width='13' height='3' rx='1' fill='rgba(255,46,151,.25)'/><rect x='16' y='6' width='12' height='3' rx='1' fill='#ff2e97'/></svg>`, '4 3'],
  ['ux-semihell', '分号地狱', '一辈子都在补第 10 个分号', `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='32' viewBox='0 0 24 32'><path d='M5 3v18l4-4 3 8 3-1.2-3-8h6z' fill='#ffd166' stroke='#0a0a14' stroke-width='1.5'/><path d='M6 29q2-2 4 0t4 0' fill='none' stroke='#ff2e97' stroke-width='1.5' stroke-linecap='round'/><text x='15' y='13' font-size='9' fill='#ffd166' font-family='monospace'>;</text></svg>`, '5 3'],
  ['ux-hello', '你好世界', '终端里那个闪烁的方块', `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'><rect x='1' y='1' width='18' height='18' fill='rgba(0,240,255,.20)' stroke='#0a0a14' stroke-width='1.5'/><rect x='3' y='15' width='14' height='2' fill='#00f0ff'/></svg>`, '1 1'],
  ['ux-stack', '栈溢出', '你以为稳了，下一步就溢出', `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><g stroke='#0a0a14' stroke-width='1'><rect x='8' y='26' width='14' height='3.4' fill='#00f0ff'/><rect x='8' y='22' width='14' height='3.4' fill='#1ac0e8'/><rect x='8' y='18' width='14' height='3.4' fill='#3a9ff0'/><rect x='8' y='14' width='14' height='3.4' fill='#5a7cf5'/><rect x='9' y='9.6' width='14' height='3.4' fill='#7b5cff' transform='rotate(7 16 11)'/><rect x='10' y='5.2' width='14' height='3.4' fill='#9a6cff' transform='rotate(-6 17 7)'/></g></svg>`, '15 29'],
  ['ux-zendot', '一像素禅', '只剩一个点 + 一圈呼吸', `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><circle cx='12' cy='12' r='1' fill='#fff' stroke='#00f0ff' stroke-width='1'/><circle cx='12' cy='12' r='9' fill='none' stroke='#00f0ff' stroke-width='1' stroke-dasharray='2 3' opacity='.4'/></svg>`, '12 12'],
  ['ux-quantum', '量子光标', '同时存在于两个位置', `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><path d='M4 3v20l5-5 4 9 4-2-4-9h8z' fill='#7b5cff' opacity='.35' transform='translate(3 -3)'/><path d='M4 3v20l5-5 4 9 4-2-4-9h8z' fill='#00f0ff' stroke='#0a0a14' stroke-width='1.6'/></svg>`, '4 3'],
  ['ux-bsod', '蓝屏光标', '点哪都崩溃，但很可爱', `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='18' viewBox='0 0 26 18'><rect x='.5' y='.5' width='25' height='17' rx='1.5' fill='#0a1a64' stroke='#e8f0ff' stroke-width='1'/><rect x='6' y='5' width='2' height='2' fill='#e8f0ff'/><rect x='10' y='5' width='2' height='2' fill='#e8f0ff'/><rect x='6' y='9' width='2' height='2' fill='#e8f0ff'/><text x='13' y='13' font-size='7' fill='#e8f0ff' font-family='monospace'>0x7B</text></svg>`, '2 2'],
  ['ux-fireman', '灭火器光标', '站点老着火，你也是运维', `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='32' viewBox='0 0 30 32'><rect x='8' y='10' width='11' height='17' rx='2' fill='#ff2e97' stroke='#0a0a14' stroke-width='1.5'/><rect x='12' y='4' width='3' height='7' fill='#ffd166' stroke='#0a0a14' stroke-width='1'/><path d='M15 4h6v2l-4 1' fill='none' stroke='#0a0a14' stroke-width='2' stroke-linecap='round'/><rect x='11' y='13' width='5' height='2' fill='#ffd166'/></svg>`, '13 4'],
  ['ux-brickhand', '搬砖手', '搬的不是砖，是你敲的字符', `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><g stroke='#0a0a14' stroke-width='1.4'><rect x='10' y='4' width='4' height='8' fill='rgba(0,240,255,.12)'/><rect x='15' y='4' width='4' height='8' fill='rgba(0,240,255,.12)'/><rect x='20' y='6' width='4' height='8' fill='rgba(0,240,255,.12)'/><path d='M8 12h14v9a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z' fill='rgba(0,240,255,.12)'/></g><rect x='12' y='8' width='8' height='6' rx='1' fill='#ffd166' stroke='#0a0a14' stroke-width='.8'/><text x='14.5' y='13' font-size='5' fill='#0a0a14' font-family='monospace'>;</text></svg>`, '18 4'],
  ['ux-compiling', '编译中', '别急，你的代码还在编译', `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 26 26'><circle cx='13' cy='13' r='9' fill='none' stroke='#00f0ff' stroke-width='3' stroke-dasharray='42 15' stroke-linecap='round' transform='rotate(-90 13 13)'/><circle cx='13' cy='13' r='5' fill='none' stroke='#ff2e97' stroke-width='2' stroke-dasharray='16 14' stroke-linecap='round'/><rect x='12' y='12' width='2' height='2' fill='#ffd166'/></svg>`, '13 13'],
  ['ux-breath', '光标会喘', '你一停下它就开始喘', `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><circle cx='12' cy='12' r='3' fill='#05ffa1' stroke='#0a0a14' stroke-width='.8'/><circle cx='12' cy='12' r='7' fill='none' stroke='#05ffa1' stroke-width='1' stroke-dasharray='2 3' opacity='.35'/></svg>`, '12 12'],
];

/* ---------- trail：粒子参数（现有引擎：circle/square/ring/line/text + 6 种动画） ---------- */
const TRAIL = [
  ['ux-mercury', '水银滴落', '焊锡般的银珠，加速下坠', { color: '#cfe8ff', size: 11, shape: 'circle', anim: 'cz-g-fall', dur: 900 }],
  ['ux-coderain', '代码雨', '手划过的地方落下源码', { color: '#05ffa1', size: 13, shape: 'text', char: '}', anim: 'cz-g-fall', dur: 760 }],
  ['ux-semirail', '分号雨', '你写的每行都在还债', { color: '#ffd166', size: 13, shape: 'text', char: ';', anim: 'cz-g-fall', dur: 820 }],
  ['ux-rgbsplit', '色散重影', '三个错位的自己', { color: '#00f0ff', size: 9, shape: 'ring', anim: 'cz-g-fade', dur: 420 }],
  ['ux-bubblewrap', '气泡纸', '走过的地方、啵地炸开', { color: 'rgba(0,240,255,.75)', size: 16, shape: 'ring', anim: 'cz-g-fade', dur: 820 }],
  ['ux-fieldlines', '磁场铁屑', '沿运动方向排成磁力线', { color: '#7b5cff', size: 10, shape: 'line', anim: 'cz-g-fade', dur: 620 } ],
  ['ux-ripple2', '玻璃涟漪', '指尖压出的同心波纹', { color: '#00f0ff', size: 8, shape: 'ring', anim: 'cz-g-fade', dur: 1100 }],
  ['ux-pixmoss', '像素苔藓', '你摸过的地方会长东西', { color: '#05ffa1', size: 7, shape: 'square', anim: 'cz-g-fade', dur: 1400 }],
  ['ux-kintsugi', '金缮裂纹', '碎了，但被金补上', { color: '#ffd166', size: 9, shape: 'line', anim: 'cz-g-drift', dur: 760 }],
  ['ux-timeslice', '时间切片', '残影被横向切成几片', { color: '#ff2e97', size: 8, shape: 'line', anim: 'cz-g-flash', dur: 380 }],
  ['ux-crt', '磷光拖影', '老电视的余晖', { color: '#ff6bcb', size: 8, shape: 'circle', anim: 'cz-g-drift', dur: 520 }],
  ['ux-revstar', '倒流星带', '粒子从前方扑向你', { color: '#00f0ff', size: 10, shape: 'text', char: '★', anim: 'cz-g-rise', dur: 440 }],
  ['ux-entropy', '代码熵增', '越动越乱，回不去了', { color: '#ff2e97', size: 12, shape: 'text', char: '^', anim: 'cz-g-spin', dur: 720 }],
  ['ux-stackcrash', '栈崩塌', '码到 8 层就塌', { color: '#7b5cff', size: 9, shape: 'square', anim: 'cz-g-fall', dur: 560 }],
  ['ux-bsodshard', '蓝屏碎片', '你走的一路都是崩溃现场', { color: '#4a5fc0', size: 12, shape: 'square', anim: 'cz-g-fall', dur: 700 }],
  ['ux-dreamwin', '梦境窗口', '停下才浮出一个小窗口', { color: 'rgba(123,92,255,.8)', size: 12, shape: 'square', anim: 'cz-g-rise', dur: 1200 }],
  ['ux-dust', '引力尘', '绕你公转后才被甩出去', { color: '#7b5cff', size: 5, shape: 'circle', anim: 'cz-g-spin', dur: 900 }],
  ['ux-horizon', '夕阳地平线', '一条沉进像素太阳的地平线', { color: '#ff2e97', size: 9, shape: 'line', anim: 'cz-g-fade', dur: 1100 }],
  ['ux-heartbeat', '心律尾迹', '你停它就拉成直线', { color: '#05ffa1', size: 10, shape: 'text', char: '⌁', anim: 'cz-g-flash', dur: 460 }],
  ['ux-compile100', '编译到100%', '每走 100px 掉一个百分比', { color: '#05ffa1', size: 11, shape: 'text', char: '%', anim: 'cz-g-rise', dur: 700 }],
];

/* ---------- tutor：--t-* 变量白名单 ---------- */
const TUT = [
  ['ux-t-liquid', '玻璃零号', '它本身就是一块液态玻璃', { '--t-fab-bg': 'linear-gradient(135deg, rgba(0,240,255,.16), rgba(123,92,255,.06) 45%, rgba(255,255,255,.10))', '--t-fab-line': '#cfe8ff', '--t-eye-bg': '#00f0ff', '--t-eye-w': '7px', '--t-eye-h': '10px', '--t-eye-radius': '3px', '--t-eye-shadow': '0 0 8px rgba(0,240,255,.9), 0 0 18px rgba(0,240,255,.35)', '--t-mark-display': 'block', '--t-mark-w': '14px', '--t-mark-h': '2px', '--t-mark-top': '5px', '--t-mark-bg': 'linear-gradient(90deg, transparent, #fff, transparent)', '--t-mark-radius': '1px', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#7b5cff', '--t-mouth-radius': '2px', '--t-ear-display': 'none' }],
  ['ux-t-forge', '熔炉零号', '脸里烧着琥珀岩浆', { '--t-fab-bg': 'linear-gradient(0deg, #ff8a3d 0%, #b04a1a 28%, #1a1030 62%, #0b0814 100%)', '--t-fab-line': '#ffd166', '--t-eye-bg': '#00f0ff', '--t-eye-w': '7px', '--t-eye-h': '7px', '--t-eye-radius': '0', '--t-eye-shadow': '0 0 6px rgba(0,240,255,.85)', '--t-mark-display': 'block', '--t-mark-w': '16px', '--t-mark-h': '3px', '--t-mark-top': '4px', '--t-mark-bg': 'linear-gradient(90deg, transparent, #ffd166 30%, #fff 50%, #ffd166 70%, transparent)', '--t-mark-radius': '1px', '--t-mouth-display': 'block', '--t-mouth-w': '12px', '--t-mouth-top': '29px', '--t-mouth-bg': '#ffd166', '--t-mouth-radius': '0', '--t-ear-display': 'none' }],
  ['ux-t-crt', '雪花屏零号', '一台没信号的老电视', { '--t-fab-bg': 'repeating-linear-gradient(0deg, #05060c 0 2px, #12162a 2px 3px)', '--t-fab-line': '#9fb0c8', '--t-eye-bg': '#e8fbff', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-eye-radius': '1px', '--t-eye-shadow': '0 0 6px rgba(232,251,255,.9)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '14px', '--t-mouth-top': '27px', '--t-mouth-bg': 'rgba(255,255,255,.8)', '--t-mouth-radius': '0', '--t-ear-display': 'block', '--t-ear-w': '3px', '--t-ear-h': '9px', '--t-ear-top': '-5px', '--t-ear-bg': '#9fb0c8', '--t-ear-l': '1px', '--t-ear-r': '1px' }],
  ['ux-t-terminal', '终端零号', '一行黑底绿字的终端', { '--t-fab-bg': '#04070a', '--t-fab-line': '#05ffa1', '--t-eye-bg': '#05ffa1', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-eye-radius': '0', '--t-eye-shadow': '0 0 7px rgba(5,255,161,.8)', '--t-mark-display': 'block', '--t-mark-w': '6px', '--t-mark-h': '6px', '--t-mark-top': '4px', '--t-mark-bg': '#05ffa1', '--t-mark-radius': '1px', '--t-mouth-display': 'block', '--t-mouth-w': '7px', '--t-mouth-top': '28px', '--t-mouth-bg': '#05ffa1', '--t-mouth-radius': '0', '--t-ear-display': 'none' }],
  ['ux-t-glitch', '故障零号', '下一秒就要崩，其实稳得很', { '--t-fab-bg': 'linear-gradient(180deg, #0b0814, #1a1030)', '--t-fab-line': '#ff2e97', '--t-eye-bg': '#ff2e97', '--t-eye-w': '7px', '--t-eye-h': '9px', '--t-eye-radius': '0', '--t-eye-shadow': '-3px 0 0 rgba(0,240,255,.85), 3px 0 0 rgba(255,209,102,.5)', '--t-mark-display': 'block', '--t-mark-w': '18px', '--t-mark-h': '2px', '--t-mark-top': '4px', '--t-mark-bg': '#00f0ff', '--t-mark-radius': '0', '--t-mouth-display': 'block', '--t-mouth-w': '11px', '--t-mouth-bg': '#cfe8ff', '--t-mouth-radius': '0', '--t-ear-display': 'none' }],
  ['ux-t-holo', '全息零号', '投在半空的一层光', { '--t-fab-bg': 'linear-gradient(160deg, rgba(122,247,255,.20), rgba(255,107,203,.14) 60%, rgba(123,92,255,.10))', '--t-fab-line': '#7af7ff', '--t-eye-bg': '#7af7ff', '--t-eye-w': '8px', '--t-eye-h': '9px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 10px rgba(122,247,255,.9), 0 0 22px rgba(255,107,203,.45)', '--t-mark-display': 'block', '--t-mark-w': '20px', '--t-mark-h': '1px', '--t-mark-top': '3px', '--t-mark-bg': 'rgba(207,232,255,.75)', '--t-mark-radius': '0', '--t-mouth-display': 'block', '--t-mouth-w': '9px', '--t-mouth-bg': '#ff6bcb', '--t-mouth-radius': '3px 3px 1px 1px', '--t-ear-display': 'block', '--t-ear-w': '10px', '--t-ear-h': '10px', '--t-ear-top': '-6px', '--t-ear-bg': 'rgba(122,247,255,.25)', '--t-ear-clip': 'polygon(50% 0,100% 100%,0 100%)' }],
  ['ux-t-tea', '奶茶零号', '额头浮着三颗珍珠', { '--t-fab-bg': 'radial-gradient(circle at 26% 22%, #3a2400 2.5px, transparent 3px), radial-gradient(circle at 52% 16%, #3a2400 2px, transparent 2.6px), radial-gradient(circle at 76% 24%, #3a2400 2.5px, transparent 3px), linear-gradient(180deg, #e8c9a3, #b98a5f 60%, #8a5a3a)', '--t-fab-line': '#ffd166', '--t-eye-bg': '#3a2400', '--t-eye-w': '7px', '--t-eye-h': '9px', '--t-eye-radius': '3px', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '6px', '--t-mouth-top': '24px', '--t-mouth-bg': '#ffd166', '--t-mouth-radius': '3px', '--t-ear-display': 'none' }],
  ['ux-t-nightowl', '熬夜零号', '期末周限定，两只青黑眼圈', { '--t-fab-bg': 'linear-gradient(180deg, #1a1f33, #0b0814)', '--t-fab-line': '#6f8cff', '--t-eye-bg': '#cfe8ff', '--t-eye-w': '9px', '--t-eye-h': '3px', '--t-eye-radius': '1px', '--t-eye-shadow': '0 4px 0 rgba(0,240,255,.25), 0 0 6px rgba(207,232,255,.55)', '--t-mark-display': 'block', '--t-mark-w': '22px', '--t-mark-h': '4px', '--t-mark-top': '22px', '--t-mark-bg': 'radial-gradient(circle at 20% 50%, rgba(0,240,255,.35), transparent 60%), radial-gradient(circle at 80% 50%, rgba(0,240,255,.35), transparent 60%)', '--t-mark-radius': '50%', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-top': '29px', '--t-mouth-bg': '#6f8cff', '--t-mouth-radius': '0 0 4px 4px', '--t-ear-display': 'none' }],
  ['ux-t-gold', '金缮零号', '碎过，但被金补好了', { '--t-fab-bg': 'linear-gradient(160deg, #141a2e, #0b0814 70%), linear-gradient(52deg, transparent 46%, #ffd166 46.6%, #ffd166 47.4%, #00f0ff 47.8%, transparent 48.4%)', '--t-fab-line': '#ffd166', '--t-eye-bg': '#ffd166', '--t-eye-w': '6px', '--t-eye-h': '7px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 8px rgba(255,209,102,.9), 0 0 16px rgba(255,209,102,.4)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-top': '28px', '--t-mouth-bg': '#cfe8ff', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-lowbatt', '低电量零号', '先充电再问我题', { '--t-fab-bg': 'repeating-linear-gradient(45deg, #ffd166 0 5px, #1a1200 5px 10px)', '--t-fab-line': '#ff2e97', '--t-eye-bg': '#ff2e97', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-eye-radius': '2px', '--t-eye-shadow': '0 0 8px rgba(255,46,151,.9)', '--t-mark-display': 'block', '--t-mark-w': '20px', '--t-mark-h': '7px', '--t-mark-top': '3px', '--t-mark-bg': 'linear-gradient(90deg, #05ffa1 0 12%, rgba(255,255,255,.35) 12%)', '--t-mark-radius': '1px', '--t-mouth-display': 'block', '--t-mouth-w': '16px', '--t-mouth-top': '26px', '--t-mouth-bg': 'linear-gradient(90deg, #05ffa1 0 12%, rgba(255,209,102,.28) 12%)', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-zen', '打坐零号', '闭眼入定，头顶一圈呼吸光环', { '--t-fab-bg': '#0f0d1a', '--t-fab-line': '#ffd166', '--t-eye-bg': '#ffd166', '--t-eye-w': '10px', '--t-eye-h': '2px', '--t-eye-radius': '2px', '--t-mark-display': 'block', '--t-mark-w': '22px', '--t-mark-h': '22px', '--t-mark-top': '-8px', '--t-mark-bg': 'radial-gradient(circle, transparent 62%, rgba(255,209,102,.45) 66%, transparent 72%)', '--t-mark-radius': '50%', '--t-mouth-display': 'block', '--t-mouth-w': '6px', '--t-mouth-bg': '#ffd166', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-996', '零号996', '它比你更早下班无望', { '--t-fab-bg': '#14121f', '--t-fab-line': '#3a3552', '--t-eye-bg': '#ff2e97', '--t-eye-w': '6px', '--t-eye-h': '6px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 0 3px rgba(123,92,255,.25)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#3a3552', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-bsod', '蓝屏零号', '每天都在死给你看', { '--t-fab-bg': '#0a1a64', '--t-fab-line': '#7b9cff', '--t-eye-bg': '#e8f0ff', '--t-eye-w': '8px', '--t-eye-h': '8px', '--t-eye-radius': '0', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '10px', '--t-mouth-bg': '#e8f0ff', '--t-mouth-radius': '0', '--t-ear-display': 'none' }],
  ['ux-t-semimage', '分号法师', '所有 bug 都起源于少一个分号', { '--t-fab-bg': 'linear-gradient(160deg, #2a1a4a, #12081f)', '--t-fab-line': '#7b5cff', '--t-eye-bg': '#ffd166', '--t-eye-w': '7px', '--t-eye-h': '9px', '--t-eye-radius': '2px', '--t-eye-shadow': '0 0 8px rgba(255,209,102,.8)', '--t-mark-display': 'block', '--t-mark-w': '18px', '--t-mark-h': '20px', '--t-mark-top': '-10px', '--t-mark-bg': 'linear-gradient(160deg, #7b5cff, #ff2e97)', '--t-mark-radius': '50% 50% 4px 4px', '--t-mouth-display': 'block', '--t-mouth-w': '6px', '--t-mouth-bg': '#ffd166', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-halfborn', '半成品', '一只眼还没通电', { '--t-fab-bg': '#0d0b16', '--t-fab-line': '#3a3552', '--t-eye-bg': '#3a3552', '--t-eye-w': '8px', '--t-eye-h': '8px', '--t-eye-radius': '50%', '--t-eye-shadow': '10px 0 0 -1px rgba(0,240,255,.9), 10px 0 10px 0 rgba(0,240,255,.6)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '6px', '--t-mouth-bg': '#00f0ff', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-fire', '头顶着火', '服务器真的着火了', { '--t-fab-bg': 'linear-gradient(180deg, #2a0a12, #12050a)', '--t-fab-line': '#ff2e97', '--t-eye-bg': '#ff2e97', '--t-eye-w': '9px', '--t-eye-h': '5px', '--t-eye-radius': '0', '--t-eye-shadow': '0 0 12px rgba(255,46,151,.6)', '--t-mark-display': 'block', '--t-mark-w': '16px', '--t-mark-h': '10px', '--t-mark-top': '-9px', '--t-mark-bg': 'radial-gradient(circle at 50% 100%, #ffd166 0 30%, #ff2e97 60%, transparent 72%)', '--t-mark-radius': '50% 50% 40% 40%', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#ffd166', '--t-mouth-radius': '0 0 4px 4px', '--t-ear-display': 'none' }],
  ['ux-t-hole', '零号黑洞', '把你写的 bug 全吸走了', { '--t-fab-bg': 'radial-gradient(circle at 50% 45%, #05040a 0 30%, #1a1030 62%, #0b0814 100%)', '--t-fab-line': '#7b5cff', '--t-eye-bg': '#00f0ff', '--t-eye-w': '6px', '--t-eye-h': '6px', '--t-eye-radius': '50%', '--t-eye-shadow': '10px 0 0 -1px #ffd166, 0 0 18px rgba(123,92,255,.5)', '--t-mark-display': 'block', '--t-mark-w': '26px', '--t-mark-h': '26px', '--t-mark-top': '50%', '--t-mark-bg': 'conic-gradient(from 0deg, #ff2e97, #ffd166, #7b5cff, #ff2e97)', '--t-mark-radius': '50%', '--t-mouth-display': 'none', '--t-ear-display': 'none' }],
  ['ux-t-quantum', '量子零号', '观测即坍缩', { '--t-fab-bg': 'linear-gradient(160deg, #0a1420, #12081f)', '--t-fab-line': '#00f0ff', '--t-eye-bg': '#00f0ff', '--t-eye-w': '8px', '--t-eye-h': '8px', '--t-eye-radius': '50%', '--t-eye-shadow': '3px -3px 0 -1px rgba(255,46,151,.55), 0 0 10px rgba(0,240,255,.6)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '7px', '--t-mouth-bg': '#ff2e97', '--t-mouth-radius': '1px', '--t-ear-display': 'none' }],
  ['ux-t-caffeine', '咖啡因过载', '你卡住时它比你还焦虑', { '--t-fab-bg': '#151226', '--t-fab-line': '#7b5cff', '--t-eye-bg': '#00f0ff', '--t-eye-w': '12px', '--t-eye-h': '12px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 10px rgba(0,240,255,.8), inset 0 0 0 2px rgba(255,46,151,.5)', '--t-mark-display': 'none', '--t-mouth-display': 'block', '--t-mouth-w': '10px', '--t-mouth-bg': 'linear-gradient(0deg, #00f0ff 40%, transparent 40%, transparent 60%, #00f0ff 60%)', '--t-mouth-radius': '0', '--t-ear-display': 'none' }],
  ['ux-t-begcoin', '讨分零号', '它也在商城打工', { '--t-fab-bg': 'linear-gradient(180deg, #1a1428, #0b0814)', '--t-fab-line': '#ffd166', '--t-eye-bg': '#ffd166', '--t-eye-w': '7px', '--t-eye-h': '7px', '--t-eye-radius': '50%', '--t-eye-shadow': '0 0 0 2px rgba(255,209,102,.2), 0 2px 0 rgba(255,255,255,.6) inset', '--t-mark-display': 'block', '--t-mark-w': '14px', '--t-mark-h': '6px', '--t-mark-top': '24px', '--t-mark-bg': 'linear-gradient(180deg, #ffd166, #b98a2f)', '--t-mark-radius': '0 0 50% 50%', '--t-mouth-display': 'block', '--t-mouth-w': '4px', '--t-mouth-bg': '#7b5cff', '--t-mouth-radius': '0 0 2px 2px', '--t-ear-display': 'none' }],
];

/* ---------- 写入 ---------- */
const cust = fs.readFileSync(CUST, 'utf8');
let out = cust;
let added = { cursor: 0, trail: 0, tutor: 0 };

const insertBefore = (src, arrName, line) => {
  const lines = src.split('\n');
  const start = lines.findIndex((l) => l.startsWith(`const ${arrName} = [`));
  let end = start;
  while (end < lines.length && !lines[end].trimEnd().endsWith('];')) end += 1;
  lines.splice(end, 0, line);
  return lines.join('\n');
};

for (const [id, name, note, v, hot] of CUR) {
  if (out.includes(`id: '${id}'`)) continue;
  out = insertBefore(out, 'CURSORS', `  { id: '${id}', name: '${name}', note: '${note}', v: '${svg(v)} ${hot}, auto' },`);
  added.cursor += 1;
}
for (const [id, name, note, p] of TRAIL) {
  if (out.includes(`id: '${id}'`)) continue;
  const P = { color: p.color, size: p.size, shape: p.shape, anim: p.anim, dur: p.dur };
  if (p.char) P.char = p.char;
  out = insertBefore(out, 'TRAILS', `  { id: '${id}', name: '${name}', note: '${note}', p: ${JSON.stringify(P)} },`);
  added.trail += 1;
}
for (const [id, name, note, vars] of TUT) {
  if (out.includes(`id: '${id}'`)) continue;
  out = insertBefore(out, 'TUTORS', `  { id: '${id}', name: '${name}', note: '${note}', vars: ${JSON.stringify(vars)} },`);
  added.tutor += 1;
}
fs.writeFileSync(CUST, out);

/* catalog 加 id（cursor/trail/tutor 三数组尾部） */
let cat = fs.readFileSync(CAT, 'utf8');
const catAdd = (name, ids) => {
  const re = new RegExp(`(${name}: \\[)([\\s\\S]*?)(\\],)`);
  const m = re.exec(cat);
  if (!m) throw new Error('catalog 块找不到: ' + name);
  const existing = m[2].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean);
  const add = ids.filter((id) => !existing.includes(id));
  const all = [...existing, ...add];
  const lines = [];
  for (let i = 0; i < all.length; i += 5) {
    lines.push('    ' + all.slice(i, i + 5).map((s) => `'${s}'`).join(',') + (i + 5 < all.length ? ',' : '],'));
  }
  cat = cat.replace(re, `$1\n${lines.join('\n')}`);
  return add.length;
};
const n1 = catAdd('cursor', CUR.map((x) => x[0]));
const n2 = catAdd('trail', TRAIL.map((x) => x[0]));
const n3 = catAdd('tutor', TUT.map((x) => x[0]));
fs.writeFileSync(CAT, cat);

console.log('customize.js 新增:', JSON.stringify(added));
console.log('catalog 新增:', { cursor: n1, trail: n2, tutor: n3 });
