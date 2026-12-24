/**
 * customize.js —— 「积分商城」面板（外观 + 特殊奖励）
 *
 * 四类全局外观，每类 10 套预设：
 *   1. 全局皮肤     html[data-skin]   —— 换整站霓虹主色与底色
 *   2. 鼠标样式     html[data-cursor] —— 换光标（含像素风 data-URI 光标）
 *   3. 遗留渐消     html[data-trail]  —— 鼠标移动时的残影/粒子
 *   4. 零号外表     html[data-tutor]  —— AI 小精灵的脸
 *
 * 设计原则：
 *   · 选择即写 localStorage 并立刻改 <html data-*>，无需保存按钮
 *   · 面板里带实时预览区；每类有「恢复本类默认」，底部有「全部恢复默认」
 *   · 动效尊重 prefers-reduced-motion；触屏不生成拖尾
 */

import { esc, toast, banner } from './ui.js';
import { api } from './api.js';

const KEY = 'cq:custom';

/* 一次性迁移（2026-12-10）：将「洞窟飞天」深色版设为新默认皮肤（其它皮肤仍可自由切换）。 */
try {
  if (!localStorage.getItem('cq:mig-dunhuang-dark-20261210')) {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    // 强制清理已下线的吸尘器光标，无论是否已选中
    if (raw && raw.cursor === 'vacuum') {
      raw.cursor = DEFAULTS.cursor;
      try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch { /* ignore */ }
    }
    raw.skin = 'sk-dunhuang';
    localStorage.setItem(KEY, JSON.stringify(raw));
    localStorage.setItem('cq:mig-dunhuang-dark-20261210', '1');
  }
} catch { /* 隐私模式：退化成 DEFAULTS 兜底 */ }

const DEFAULTS = { skin: 'sk-dunhuang', cursor: 'default', trail: 'pixel', tutor: 'cat' };
/* 光标尺寸：30–80px。系统关键字光标由浏览器画，改不了大小；
   自绘的 SVG 光标与黑洞可以把 SVG 的 width/height 重写一遍再喂给 cursor。 */
const CURSOR_SIZE = { min: 30, max: 80, def: 32 };

const SKINS = [
  { id: 'sk-dunhuang', name: '洞窟飞天', note: '敦煌壁画 · 液态琉璃与矿物金彩（默认）', c: ['#e8b04b', '#2f8f7a', '#c65a3c'] },
  { id: 'sk-desktop', name: '桌面 Desktop', note: 'macOS 风格 · 全像素液态玻璃与动效', c: ['#0a84ff', '#30d158', '#ff9f0a'] },
  { id: 'sk-aurora-veil', name: '极光帷幕', note: '北境极光 · 大气光学棱镜', c: ['#4dffc3', '#9b6bff', '#7ee3ff'] },
  { id: 'neon', name: '霓虹青紫', note: '默认赛博', c: ['#0b6b73', '#a11d3f', '#8a5a0b'] },
  { id: 'matrix', name: '矩阵绿', note: '黑客终端', c: ['#00ff66', '#b6ff3b', '#e8ff00'] },
  { id: 'blood', name: '血月红', note: '高压警戒', c: ['#ff3b3b', '#ff0066', '#ffb000'] },
  { id: 'ocean', name: '深海蓝', note: '冷静专注', c: ['#39a0ff', '#00e0d0', '#ffe28a'] },
  { id: 'violet', name: '紫罗兰', note: '迷幻霓虹', c: ['#b06bff', '#ff5cf0', '#ffd6ff'] },
  { id: 'amber', name: '琥珀终端', note: '老式显示器', c: ['#ffb000', '#ff6a00', '#ffe066'] },
  { id: 'ice', name: '冰霜白', note: '高亮冷色', c: ['#a8f0ff', '#7cc6ff', '#ffffff'] },
  { id: 'sunset', name: '落日橙', note: '暖色黄昏', c: ['#ff7a45', '#ff2e63', '#ffd166'] },
  { id: 'mono', name: '灰阶', note: '克制无彩', c: ['#d8d8d8', '#9a9a9a', '#f0f0f0'] },
  { id: 'candy', name: '糖果粉', note: '轻快明亮', c: ['#ff6bcb', '#7af7ff', '#ffe066'] },
  { id: 'toxic', name: '荧光毒绿', note: '刺眼高能', c: ['#ccff00', '#7cff00', '#f2ff66'] },
  { id: 'crimson', name: '猩红', note: '危险警报', c: ['#ff1744', '#ff5252', '#ffab40'] },
  { id: 'cobalt', name: '钴蓝', note: '冷峻科技', c: ['#2b6cff', '#7aa2ff', '#ffe08a'] },
  { id: 'mint', name: '薄荷', note: '清爽透气', c: ['#4dffd2', '#7affea', '#e8ffd6'] },
  { id: 'peach', name: '蜜桃', note: '柔和暖调', c: ['#ff9e7a', '#ff6f91', '#ffe0c2'] },
  { id: 'lavender', name: '薰衣草', note: '安静柔和', c: ['#c9a7ff', '#e0b3ff', '#f3e6ff'] },
  { id: 'sand', name: '沙金', note: '复古纸感', c: ['#e8c07a', '#d99a5b', '#fff1c9'] },
  { id: 'navy', name: '军蓝', note: '沉稳命令', c: ['#6f8cff', '#9db4ff', '#ffe28a'] },
  { id: 'rust', name: '铁锈', note: '废土机械', c: ['#c96a3a', '#e08a5f', '#f2c98a'] },
  { id: 'neonpink', name: '霓虹粉', note: '夜店高光', c: ['#ff3df0', '#ff7af7', '#ffe066'] },
  { id: 'aurora', name: '极光', note: '青紫流动', c: ['#00ffc8', '#7b5cff', '#e8ff00'] },
  { id: 'magma', name: '熔岩', note: '橙红爆裂', c: ['#ff4d00', '#ff0066', '#ffd166'] },
  { id: 'glacier', name: '冰川', note: '冰蓝通透', c: ['#9be7ff', '#4aa8ff', '#ffffff'] },
  { id: 'forest', name: '森林', note: '深浅绿意', c: ['#3ddc84', '#9be564', '#e8ffb0'] },
  { id: 'volcano', name: '火山', note: '暗红岩浆', c: ['#ff6b35', '#d90429', '#ffd23f'] },
  { id: 'cyberlime', name: '青柠', note: '荧光酸绿', c: ['#b6ff00', '#00ffa3', '#f0ff66'] },
  { id: 'rose', name: '玫瑰', note: '柔粉花瓣', c: ['#ff5c8a', '#c9184a', '#ffd6e0'] },
  { id: 'bronze', name: '青铜', note: '金属古铜', c: ['#cd7f32', '#8c5a2b', '#f2d09a'] },
  { id: 'steel', name: '钢铁', note: '冷灰机械', c: ['#a9b4c2', '#5c6b7a', '#e8eef5'] },
  { id: 'abyss', name: '深渊', note: '蓝紫深邃', c: ['#2e6bff', '#7b2fff', '#9be7ff'] },
  { id: 'tangerine', name: '蜜橘', note: '暖橙甜调', c: ['#ffb26b', '#ff7a59', '#ffe6c7'] },
  { id: 'acid', name: '酸橙', note: '高饱和绿', c: ['#a8ff3e', '#5cff9d', '#eaffb0'] },
  { id: 'sky', name: '天空', note: '清透蓝白', c: ['#6ec6ff', '#b3e5ff', '#ffffff'] },
  { id: 'plum', name: '梅子', note: '紫粉夜调', c: ['#b14aed', '#ff5cae', '#f3d6ff'] },
  { id: 'emberglow', name: '余烬', note: '暗火微光', c: ['#ff8c42', '#ff3d00', '#ffd9a0'] },
  { id: 'teal', name: '青碧', note: '湖蓝青绿', c: ['#00d1b2', '#00a3a3', '#b6fff2'] },
  { id: 'coral', name: '珊瑚', note: '粉橙海岸', c: ['#ff7f6b', '#ff4d6d', '#ffe0d6'] },
  { id: 'olive', name: '橄榄', note: '军绿土调', c: ['#b5c94a', '#7a8b2e', '#eef7c0'] },
  { id: 'ink', name: '墨黑', note: '冷白灰阶', c: ['#cfd8e3', '#8a97a8', '#ffffff'] },
  { id: 'prism', name: '棱镜', note: '三色虹光', c: ['#ff3df0', '#00f0ff', '#ffe066'] },
  { id: 'sk-abyss-palace', name: '龙宫回响', note: '深海龙宫 · 水下折光', c: ['#3ef2d0', '#ff8a5c', '#b8a6ff'] },
  { id: 'sk-core-magma', name: '熔核心跳', note: '地心熔岩 · 热力脉冲', c: ['#ff6b1f', '#ffcf5c', '#ff3d00'] },
  { id: 'sk-bamboo-zen', name: '竹影禅心', note: '竹林禅意 · 东方留白', c: ['#3f6b3a', '#a8321f', '#b08a3e'] },
  { id: 'sk-orbital', name: '环轨舱段', note: '太空舱段 · 航天仪表', c: ['#7fd6ff', '#ffb44d', '#ff6b6b'] },
  { id: 'sk-steamworks', name: '黄铜齿轮', note: '蒸汽工坊 · 黄铜机械', c: ['#a8641f', '#2f6f6a', '#8c1d18'] },
  { id: 'sk-neo-tokyo', name: '霓虹町屋', note: '赛博东京 · 霓虹町屋', c: ['#ff3ea5', '#22e6ff', '#ffe066'] },
  { id: 'sk-wasteland', name: '沙暴残响', note: '废土残响 · 金属修复', c: ['#9c4a12', '#4f6b34', '#6d6250'] },
  { id: 'sk-glacier-facet', name: '冰裂隙', note: '冰川裂隙 · 晶体折光', c: ['#0b6c92', '#1f8a8a', '#23536b'] },
  { id: 'sk-caravan', name: '沙丘驼铃', note: '沙漠商队 · 驼铃织纹', c: ['#a34a1e', '#1f6b5e', '#b8862b'] },
  { id: 'sk-engraving', name: '铜版排线', note: '文艺复兴 · 铜版排线', c: ['#7a2e1e', '#2b3a52', '#8a6b32'] },
  { id: 'sk-construct', name: '红黑构成', note: '结构海报 · 红黑构成', c: ['#d32011', '#111111', '#0d4fd6'] },
  { id: 'sk-stained-glass', name: '花窗落光', note: '教堂花窗 · 彩绘落光', c: ['#ffcc33', '#e23b5a', '#3fa9d8'] },
  { id: 'sk-slide', name: '载玻片', note: '显微玻片 · 光学切片', c: ['#0d7a44', '#6b2fbf', '#0f5f7a'] },
  { id: 'sk-star-chart', name: '星盘夜话', note: '天文星图 · 航海星盘', c: ['#e8c98a', '#7aa2ff', '#d9e6ff'] },
  { id: 'sk-dougong', name: '斗拱层叠', note: '中式营造 · 榫卯斗拱', c: ['#9c3b1c', '#2e6b52', '#b58a3c'] },
  { id: 'sk-letterpress', name: '铅字压痕', note: '凸版铅字 · 活字压痕', c: ['#b8342a', '#1f3f6b', '#7a6a1f'] },
  { id: 'sk-su-embroidery', name: '绣线微光', note: '传统苏绣 · 丝线微光', c: ['#a32e52', '#2f6f5e', '#a8853a'] },
  { id: 'sk-quantum-lab', name: '概率云', note: '量子物理 · 波函数晕', c: ['#5fe3ff', '#b06bff', '#6bffb0'] },
];

const CURSORS = [
  { id: 'default', name: '系统默认', note: '原生箭头' },
  { id: 'crosshair', name: '准星', note: '十字瞄准', v: 'crosshair' },
  { id: 'cell', name: '格子', note: '单元格', v: 'cell' },
  { id: 'text', name: '文本', note: 'I 形光标', v: 'text' },
  { id: 'grab', name: '抓手', note: '可拖拽', v: 'grab' },
  { id: 'zoom', name: '放大镜', note: '查看细节', v: 'zoom-in' },
  { id: 'ring', name: '空心环', note: '圆圈准星', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Ccircle cx=\'11\' cy=\'11\' r=\'7\' fill=\'none\' stroke=\'%23ffd166\' stroke-width=\'2\'/%3E%3C/svg%3E") 11 11, auto' },
  { id: 'thin', name: '细十字', note: '精密定位', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'18\' height=\'18\'%3E%3Cpath d=\'M9 1 L9 17 M1 9 L17 9\' stroke=\'%23ecebff\' stroke-width=\'1\'/%3E%3C/svg%3E") 9 9, auto' },
  { id: 'notallowed', name: '禁止', note: '不可操作', v: 'not-allowed' },
  { id: 'pcross', name: '像素十字', note: '青色准星', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M11 3 L11 19 M3 11 L19 11\' stroke=\'%2300f0ff\' stroke-width=\'2\'/%3E%3Crect x=\'9\' y=\'9\' width=\'4\' height=\'4\' fill=\'%23ff2e97\'/%3E%3C/svg%3E") 11 11, auto' },
  { id: 'pcaret', name: '像素三角', note: '实心箭头', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M4 4 L18 11 L4 18 Z\' fill=\'%23ff6bcb\' stroke=\'%23000\' stroke-width=\'1\'/%3E%3C/svg%3E") 4 4, auto' },
  { id: 'alias', name: '别名', note: '系统', v: 'alias' },
  { id: 'colresize', name: '列宽', note: '系统', v: 'col-resize' },
  { id: 'rowresize', name: '行高', note: '系统', v: 'row-resize' },
  { id: 'nwse', name: '斜向缩放', note: '系统', v: 'nwse-resize' },
  { id: 'verticaltext', name: '竖排文本', note: '系统', v: 'vertical-text' },
  { id: 'nodrop', name: '不可放置', note: '系统', v: 'no-drop' },
  { id: 'zoomout', name: '缩小', note: '系统', v: 'zoom-out' },
  { id: 'ewresize', name: '左右缩放', note: '系统', v: 'ew-resize' },
  { id: 'parrow', name: '白箭头', note: '像素白', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M2 2 L2 16 L7 12 L10 19 L13 17 L10 11 L17 11 Z\' fill=\'%23ffffff\' stroke=\'%23000\' stroke-width=\'1.5\'/%3E%3C/svg%3E") 2 2, auto' },
  { id: 'pboxgreen', name: '绿方框', note: '绿色方框', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Crect x=\'4\' y=\'4\' width=\'14\' height=\'14\' fill=\'none\' stroke=\'%2305ffa1\' stroke-width=\'2\'/%3E%3C/svg%3E") 11 11, auto' },
  { id: 'ptriyellow', name: '黄三角', note: '黄色三角', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M4 4 L18 11 L4 18 Z\' fill=\'%23ffe066\' stroke=\'%23000\' stroke-width=\'1\'/%3E%3C/svg%3E") 4 4, auto' },
  { id: 'pstar2', name: '粉星', note: '粉色星形', v: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M11 2 L13 9 L20 11 L13 13 L11 20 L9 13 L2 11 L9 9 Z\' fill=\'%23ff6bcb\' stroke=\'%23000\' stroke-width=\'1\'/%3E%3C/svg%3E") 11 11, auto' },
  { id: 'gargantua', name: '卡冈图雅', note: '30–80px 可调黑洞，文字经过会被引力拉弯' },
  { id: 'wisadel', name: '维什戴尔', note: 'Q 版小狙击手，戴着帽子陪你去闯关',
    v: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2744%27%20height%3D%2752%27%20viewBox%3D%270%200%2044%2052%27%3E%3Cellipse%20cx%3D%2722%27%20cy%3D%2716%27%20rx%3D%2717%27%20ry%3D%279%27%20fill%3D%27%2316161d%27%2F%3E%3Cpath%20d%3D%27M6%2013%20L2%202%20L12%208%20Z%27%20fill%3D%27%2326262e%27%2F%3E%3Cpath%20d%3D%27M38%2013%20L42%202%20L32%208%20Z%27%20fill%3D%27%2326262e%27%2F%3E%3Ccircle%20cx%3D%274%27%20cy%3D%273%27%20r%3D%272.6%27%20fill%3D%27%23ff5f66%27%2F%3E%3Ccircle%20cx%3D%2740%27%20cy%3D%273%27%20r%3D%272.6%27%20fill%3D%27%23ff5f66%27%2F%3E%3Cellipse%20cx%3D%2722%27%20cy%3D%2727%27%20rx%3D%2714%27%20ry%3D%2713%27%20fill%3D%27%23ffe4d6%27%2F%3E%3Cpath%20d%3D%27M8%2022%20Q10%2012%2022%2011%20Q34%2012%2036%2022%20Q28%2015%2022%2015%20Q16%2015%208%2022%27%20fill%3D%27%2317171c%27%2F%3E%3Cpath%20d%3D%27M8%2022%20Q6%2016%209%2012%20Q13%2014%2012%2021%20Z%27%20fill%3D%27%23e9e9f2%27%2F%3E%3Cpath%20d%3D%27M36%2022%20Q38%2016%2035%2012%20Q31%2014%2032%2021%20Z%27%20fill%3D%27%23e9e9f2%27%2F%3E%3Cellipse%20cx%3D%2715%27%20cy%3D%2727%27%20rx%3D%273.4%27%20ry%3D%274%27%20fill%3D%27%23c22e3c%27%2F%3E%3Cellipse%20cx%3D%2729%27%20cy%3D%2727%27%20rx%3D%273.4%27%20ry%3D%274%27%20fill%3D%27%23c22e3c%27%2F%3E%3Ccircle%20cx%3D%2716%27%20cy%3D%2725.5%27%20r%3D%271.1%27%20fill%3D%27%23fff%27%2F%3E%3Ccircle%20cx%3D%2730%27%20cy%3D%2725.5%27%20r%3D%271.1%27%20fill%3D%27%23fff%27%2F%3E%3Cellipse%20cx%3D%2710.5%27%20cy%3D%2731%27%20rx%3D%272.6%27%20ry%3D%271.6%27%20fill%3D%27%23ffb3a6%27%20opacity%3D%27.7%27%2F%3E%3Cellipse%20cx%3D%2733.5%27%20cy%3D%2731%27%20rx%3D%272.6%27%20ry%3D%271.6%27%20fill%3D%27%23ffb3a6%27%20opacity%3D%27.7%27%2F%3E%3Cpath%20d%3D%27M19.5%2034%20Q22%2036.5%2024.5%2034%27%20stroke%3D%27%23a05a4a%27%20stroke-width%3D%271.4%27%20fill%3D%27none%27%20stroke-linecap%3D%27round%27%2F%3E%3C%2Fsvg%3E") 20 30, auto' }
];

const TRAILS = [
  { id: 'off', name: '关闭', note: '不生成残影' },
  { id: 'pixel', name: '像素方糖', note: '青色小方块' },
  { id: 'neon', name: '霓虹光点', note: '发光圆点' },
  { id: 'star', name: '星屑', note: '✦ 符号' },
  { id: 'ripple', name: '涟漪', note: '扩散圆环' },
  { id: 'digital', name: '数字雨', note: '0 / 1 字符' },
  { id: 'line', name: '拖影线', note: '短线残影' },
  { id: 'snow', name: '雪点', note: '白色缓落' },
  { id: 'comet', name: '彗尾', note: '长条渐隐' },
  { id: 'bubble', name: '气泡', note: '空心圆上浮' },
  { id: 'spark', name: '电火花', note: '短十字闪' },
  { id: 'note', name: '音符', note: '♪ 上飘' },
  { id: 'hex', name: '六边形', note: '蜂巢网格' },
  { id: 'ring2', name: '双环', note: '同心圆扩散' },
  { id: 'smoke', name: '烟雾', note: '灰色放大' },
  { id: 'orb', name: '光球', note: '青色上浮', p: { color: 'var(--cyan)', size: 10, shape: 'circle', anim: 'cz-g-rise', dur: 700 } },
  { id: 'rain', name: '细雨', note: '蓝色下落', p: { color: 'var(--cyan)', size: 8, shape: 'line', anim: 'cz-g-fall', dur: 620 } },
  { id: 'firefly', name: '萤火', note: '琥珀漂移', p: { color: 'var(--amber)', size: 7, shape: 'circle', anim: 'cz-g-drift', dur: 820 } },
  { id: 'rune', name: '符文', note: '紫色 §', p: { color: 'var(--magenta)', size: 14, shape: 'text', char: '§', anim: 'cz-g-rise', dur: 760 } },
  { id: 'plus', name: '加号', note: '绿色 +', p: { color: 'var(--ok)', size: 15, shape: 'text', char: '+', anim: 'cz-g-flash', dur: 520 } },
  { id: 'whitedot', name: '白点', note: '白色淡出', p: { color: '#e8f6ff', size: 6, shape: 'circle', anim: 'cz-g-fade', dur: 620 } },
  { id: 'magsquare', name: '品红方块', note: '方形淡出', p: { color: 'var(--magenta)', size: 8, shape: 'square', anim: 'cz-g-fade', dur: 640 } },
  { id: 'spiral', name: '螺旋', note: '@ 旋转', p: { color: 'var(--cyan)', size: 15, shape: 'text', char: '@', anim: 'cz-g-spin', dur: 820 } },
  { id: 'bolt', name: '闪电', note: '黄色 ↯', p: { color: 'var(--amber)', size: 16, shape: 'text', char: '↯', anim: 'cz-g-flash', dur: 460 } },
  { id: 'heart', name: '心形', note: '红色 ♥', p: { color: 'var(--magenta)', size: 14, shape: 'text', char: '♥', anim: 'cz-g-rise', dur: 820 } },
  { id: 'moon', name: '月牙', note: '蓝色 ☾', p: { color: 'var(--cyan)', size: 15, shape: 'text', char: '☾', anim: 'cz-g-drift', dur: 900 } },
  { id: 'aura', name: '光环', note: '紫色上浮环', p: { color: 'var(--magenta)', size: 18, shape: 'ring', anim: 'cz-g-rise', dur: 820 } },
  { id: 'pixelbit', name: '像素粒', note: '绿色下落', p: { color: 'var(--ok)', size: 5, shape: 'square', anim: 'cz-g-fall', dur: 680 } },
  { id: 'wave', name: '波浪', note: '青色 ~', p: { color: 'var(--cyan)', size: 16, shape: 'text', char: '~', anim: 'cz-g-drift', dur: 760 } },
  { id: 'prismdot', name: '棱镜', note: '粉色旋转', p: { color: '#ff6bcb', size: 9, shape: 'square', anim: 'cz-g-spin', dur: 700 } }
];

const TUTORS = [
  { id: 'cat', name: '猫咪', note: '橘猫·尖耳' },
  { id: 'shiba', name: '柴犬', note: '垂耳·圆脸' },
  { id: 'fox', name: '狐狸', note: '橙毛·白嘴' },
  { id: 'panda', name: '熊猫', note: '黑眼圈' },
  { id: 'rabbit', name: '兔子', note: '长耳·门牙' },
  { id: 'penguin', name: '企鹅', note: '白肚子·橙喙' },
  { id: 'frog', name: '青蛙', note: '头顶大眼' },
  { id: 'shark', name: '鲨鱼', note: '背鳍·利齿' },
  { id: 'magical', name: '魔法少女', note: '蝴蝶结·大眼' },
  { id: 'detective', name: '侦探', note: '礼帽·单镜' },
  { id: 'alien', name: '外星人', note: '触角·杏眼' },
  { id: 'ghost', name: '幽灵', note: '半透明·飘' },
  { id: 'idol', name: '全息偶像', note: '渐变·星标' },
  { id: 'wolf', name: '狼', note: '灰毛尖耳', vars: { '--t-fab-bg': '#8a93a3', '--t-fab-line': '#3a4250', '--t-eye-bg': '#ffe066', '--t-eye-w': '7px', '--t-eye-h': '9px', '--t-ear-display': 'block', '--t-ear-w': '12px', '--t-ear-h': '15px', '--t-ear-top': '-10px', '--t-ear-bg': '#6f7a8a', '--t-ear-clip': 'polygon(50% 0,100% 100%,0 100%)', '--t-nose-display': 'block', '--t-nose-bg': '#1a1a1a', '--t-mouth-display': 'block', '--t-mouth-w': '10px', '--t-mouth-bg': '#3a4250' } },
  { id: 'bear', name: '熊', note: '棕毛圆耳', vars: { '--t-fab-bg': '#a9744f', '--t-fab-line': '#5a3a22', '--t-eye-bg': '#1a1a1a', '--t-eye-w': '6px', '--t-eye-h': '7px', '--t-ear-display': 'block', '--t-ear-w': '13px', '--t-ear-h': '13px', '--t-ear-top': '-5px', '--t-ear-bg': '#8a5a3a', '--t-ear-radius': '50%', '--t-nose-display': 'block', '--t-nose-bg': '#3a2400', '--t-nose-w': '8px', '--t-nose-radius': '50%', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#5a3a22' } },
  { id: 'lion', name: '狮子', note: '金色鬃毛', vars: { '--t-fab-bg': '#e8b04a', '--t-fab-line': '#7a4a10', '--t-eye-bg': '#3a2400', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-mark-display': 'block', '--t-mark-w': '38px', '--t-mark-h': '34px', '--t-mark-top': '0px', '--t-mark-bg': '#b5651d', '--t-mark-radius': '50%', '--t-nose-display': 'block', '--t-nose-bg': '#5a2a10', '--t-nose-w': '7px', '--t-mouth-display': 'block', '--t-mouth-w': '9px', '--t-mouth-bg': '#5a2a10' } },
  { id: 'monkey', name: '猴子', note: '大耳棕脸', vars: { '--t-fab-bg': '#c98a5b', '--t-fab-line': '#5a3a22', '--t-eye-bg': '#2a1a0a', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-ear-display': 'block', '--t-ear-w': '11px', '--t-ear-h': '14px', '--t-ear-top': '6px', '--t-ear-bg': '#a9744f', '--t-ear-radius': '50%', '--t-ear-l': '-2px', '--t-ear-r': '-2px', '--t-nose-display': 'block', '--t-nose-bg': '#5a3a22', '--t-nose-w': '6px', '--t-mouth-display': 'block', '--t-mouth-w': '10px', '--t-mouth-bg': '#5a3a22' } },
  { id: 'koala', name: '考拉', note: '大鼻灰耳', vars: { '--t-fab-bg': '#a9b4c2', '--t-fab-line': '#5c6b7a', '--t-eye-bg': '#1a1a1a', '--t-eye-w': '5px', '--t-eye-h': '6px', '--t-ear-display': 'block', '--t-ear-w': '15px', '--t-ear-h': '15px', '--t-ear-top': '-6px', '--t-ear-bg': '#8a97a8', '--t-ear-radius': '50%', '--t-nose-display': 'block', '--t-nose-bg': '#2a2a2a', '--t-nose-w': '12px', '--t-nose-h': '8px', '--t-nose-radius': '50%', '--t-mouth-display': 'block', '--t-mouth-w': '7px', '--t-mouth-bg': '#3a4250' } },
  { id: 'pig', name: '小猪', note: '粉脸圆鼻', vars: { '--t-fab-bg': '#ffb6c8', '--t-fab-line': '#b35a74', '--t-eye-bg': '#5a2a3a', '--t-eye-w': '6px', '--t-eye-h': '6px', '--t-ear-display': 'block', '--t-ear-w': '10px', '--t-ear-h': '9px', '--t-ear-top': '-4px', '--t-ear-bg': '#ff9fb6', '--t-ear-clip': 'polygon(50% 0,100% 100%,0 100%)', '--t-nose-display': 'block', '--t-nose-bg': '#ff8fa3', '--t-nose-w': '12px', '--t-nose-h': '8px', '--t-nose-radius': '50%', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#b35a74' } },
  { id: 'sheep', name: '小羊', note: '奶白卷毛', vars: { '--t-fab-bg': '#f6f1e7', '--t-fab-line': '#b8ab98', '--t-eye-bg': '#2a2a2a', '--t-eye-w': '6px', '--t-eye-h': '8px', '--t-ear-display': 'block', '--t-ear-w': '12px', '--t-ear-h': '8px', '--t-ear-top': '2px', '--t-ear-bg': '#e8dcc8', '--t-ear-radius': '50%', '--t-ear-rot-l': '-25deg', '--t-ear-rot-r': '25deg', '--t-mark-display': 'block', '--t-mark-w': '32px', '--t-mark-h': '12px', '--t-mark-top': '-2px', '--t-mark-bg': '#ffffff', '--t-mark-radius': '50%', '--t-nose-display': 'block', '--t-nose-bg': '#b8ab98', '--t-nose-w': '6px', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#b8ab98' } },
  { id: 'hamster', name: '仓鼠', note: '鼓腮小耳', vars: { '--t-fab-bg': '#e8c9a0', '--t-fab-line': '#8a6a44', '--t-eye-bg': '#2a1a0a', '--t-eye-w': '5px', '--t-eye-h': '6px', '--t-ear-display': 'block', '--t-ear-w': '9px', '--t-ear-h': '9px', '--t-ear-top': '-3px', '--t-ear-bg': '#d9b483', '--t-ear-radius': '50%', '--t-mark-display': 'block', '--t-mark-w': '30px', '--t-mark-h': '14px', '--t-mark-top': '20px', '--t-mark-bg': '#f6e3c5', '--t-mark-radius': '50%', '--t-nose-display': 'block', '--t-nose-bg': '#ff8fa3', '--t-nose-w': '5px', '--t-mouth-display': 'block', '--t-mouth-w': '6px', '--t-mouth-bg': '#8a6a44' } },
  { id: 'pirate', name: '海盗', note: '头巾·独眼', vars: { '--t-fab-bg': '#d9b483', '--t-fab-line': '#5a3a22', '--t-eye-bg': '#1a1a1a', '--t-eye-w': '6px', '--t-eye-h': '7px', '--t-mark-display': 'block', '--t-mark-w': '36px', '--t-mark-h': '10px', '--t-mark-top': '2px', '--t-mark-bg': '#c9184a', '--t-mouth-display': 'block', '--t-mouth-w': '14px', '--t-mouth-h': '4px', '--t-mouth-bg': '#5a3a22', '--t-mouth-top': '27px' } },
  { id: 'princess', name: '公主', note: '皇冠大眼', vars: { '--t-fab-bg': '#ffe0d6', '--t-fab-line': '#d98a8a', '--t-eye-bg': '#7b2fff', '--t-eye-w': '8px', '--t-eye-h': '11px', '--t-eye-radius': '50%', '--t-mark-display': 'block', '--t-mark-w': '18px', '--t-mark-h': '9px', '--t-mark-top': '-4px', '--t-mark-bg': '#ffd166', '--t-mark-clip': 'polygon(0 100%,15% 0,50% 60%,85% 0,100% 100%)', '--t-mouth-display': 'block', '--t-mouth-w': '7px', '--t-mouth-bg': '#d98a8a' } },
  { id: 'angel', name: '天使', note: '光环羽翼', vars: { '--t-fab-bg': '#ffffff', '--t-fab-line': '#c9d8ff', '--t-eye-bg': '#4aa8ff', '--t-eye-w': '7px', '--t-eye-h': '9px', '--t-mark-display': 'block', '--t-mark-w': '24px', '--t-mark-h': '6px', '--t-mark-top': '-8px', '--t-mark-bg': '#ffe066', '--t-mark-radius': '50%', '--t-eye-shadow': '0 0 8px rgba(74,168,255,.5)', '--t-mouth-display': 'block', '--t-mouth-w': '7px', '--t-mouth-bg': '#9db4d9' } },
  { id: 'demon', name: '恶魔', note: '尖角黄眼', vars: { '--t-fab-bg': '#5a1f2a', '--t-fab-line': '#2a0a10', '--t-eye-bg': '#ffd166', '--t-eye-w': '7px', '--t-eye-h': '9px', '--t-eye-shadow': '0 0 8px rgba(255,209,102,.6)', '--t-ear-display': 'block', '--t-ear-w': '10px', '--t-ear-h': '14px', '--t-ear-top': '-11px', '--t-ear-bg': '#2a0a10', '--t-ear-clip': 'polygon(50% 0,100% 100%,0 100%)', '--t-mouth-display': 'block', '--t-mouth-w': '12px', '--t-mouth-bg': '#c9184a' } },
  { id: 'archer', name: '弓手', note: '绿兜帽', vars: { '--t-fab-bg': '#2f5a3a', '--t-fab-line': '#12301a', '--t-eye-bg': '#ffe066', '--t-eye-w': '6px', '--t-eye-h': '7px', '--t-mark-display': 'block', '--t-mark-w': '36px', '--t-mark-h': '16px', '--t-mark-top': '-2px', '--t-mark-bg': '#1f4028', '--t-mark-radius': '50% 50% 0 0', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#9be564' } },
  { id: 'traveler', name: '时空旅人', note: '兜帽蓝光', vars: { '--t-fab-bg': '#10303a', '--t-fab-line': '#00f0ff', '--t-eye-bg': '#9be7ff', '--t-eye-w': '8px', '--t-eye-h': '6px', '--t-eye-shadow': '0 0 10px rgba(155,231,255,.8)', '--t-mark-display': 'block', '--t-mark-w': '38px', '--t-mark-h': '20px', '--t-mark-top': '-2px', '--t-mark-bg': '#0a2028', '--t-mark-radius': '50% 50% 0 0', '--t-mouth-display': 'block', '--t-mouth-w': '8px', '--t-mouth-bg': '#00f0ff' } }
];

const GROUPS = {
  skin: { list: SKINS, attr: 'skin', title: '全局皮肤', hint: '整站外观，选好立即生效。默认「洞窟飞天」，全部皮肤可随时换回。' },
  cursor: { list: CURSORS, attr: 'cursor', title: '鼠标样式', hint: '整个学生端的光标都会变。自绘光标可以调大小（30–80px）；系统自带的几个由浏览器画，改不了尺寸。' },
  trail: { list: TRAILS, attr: 'trail', title: '鼠标遗留渐消', hint: '移动鼠标时留下并逐渐消失的残影。触屏与「减少动态效果」下自动关闭。' },
  tutor: { list: TUTORS, attr: 'tutor', title: '零号外表', hint: '右下角 AI 小精灵的脸：含多种动物、角色与脑洞特效造型。' },
  // 特殊奖励不是外观：没有预览、没有「应用」，兑换后用积分换一次线下兑现
  special: { list: [], attr: null, title: '特殊奖励', hint: '用积分换一次线下兑现（纪念合影除外）。兑换后课间找老师即可核销。' },
};

/* 面板里的小色块：每套预设两枚主色 */
const SWATCH = {
  skin: {
    neon: ['#00f0ff', '#ff2e97'], matrix: ['#00ff66', '#0a2f12'], blood: ['#ff3b3b', '#2a0308'],
    ocean: ['#39a0ff', '#00e0d0'], violet: ['#b06bff', '#ff5cf0'], amber: ['#ffb000', '#3a2400'],
    ice: ['#a8f0ff', '#4a90b8'], sunset: ['#ff7a45', '#ff2e63'], mono: ['#d8d8d8', '#4a4a4a'],
    candy: ['#ff6bcb', '#7af7ff'], toxic: ['#ccff00', '#1a2400'], crimson: ['#ff1744', '#2a0208'],
    cobalt: ['#2b6cff', '#041030'], mint: ['#4dffd2', '#03281f'], peach: ['#ff9e7a', '#2a1208'],
    lavender: ['#c9a7ff', '#1a1030'], sand: ['#e8c07a', '#2a2010'], navy: ['#6f8cff', '#0a1230'],
    rust: ['#c96a3a', '#2a1004'], neonpink: ['#ff3df0', '#2a0430'],
  },
  cursor: {
    default: ['#8f8fc0', '#3a3550'], crosshair: ['#00f0ff', '#0a3a40'], cell: ['#58e0c0', '#123a32'],
    text: ['#ffd166', '#3a2c10'], grab: ['#ff2e97', '#3a0a24'], zoom: ['#7b5cff', '#1a1030'],
    pixel: ['#00f0ff', '#0a2a30'], dot: ['#05ffa1', '#04241a'], ring: ['#ffd166', '#332a10'],
    thin: ['#ecebff', '#3a3550'], progress: ['#8f8fc0', '#2a2a3a'], notallowed: ['#ff2e97', '#2a0a18'],
    copy: ['#05ffa1', '#04241a'], move: ['#ffd166', '#2a2208'], help: ['#00f0ff', '#0a2a30'],
    pcross: ['#00f0ff', '#123a40'], pbox: ['#a8f0ff', '#103040'], pcaret: ['#ff6bcb', '#2a0a20'],
    pstar: ['#ffe066', '#2a2408'], pdiamond: ['#b06bff', '#1a1030'],
  },
  trail: {
    off: ['#5a6a8c', '#22252f'], pixel: ['#00f0ff', '#0a2a30'], neon: ['#00f0ff', '#7affff'],
    star: ['#ffd166', '#fff3c4'], ripple: ['#00f0ff', '#123a40'], digital: ['#05ffa1', '#063024'],
    line: ['#ff2e97', '#3a0a24'], ember: ['#ff7a45', '#3a1404'], snow: ['#e8f6ff', '#7f9ab0'],
    comet: ['#00f0ff', '#7b5cff'], bubble: ['#a8f0ff', '#0a2a30'], spark: ['#ffe066', '#2a2408'],
    leaf: ['#4dff8a', '#06301a'], note: ['#c9a7ff', '#1a1030'], cross: ['#ff2e97', '#2a0a18'],
    hex: ['#00f0ff', '#0a2a30'], ring2: ['#05ffa1', '#04241a'], arrow: ['#ffd166', '#2a2208'],
    smoke: ['#9a9a9a', '#2a2a2a'], glitch: ['#ff2e97', '#00f0ff'],
  },
  tutor: {
    cat: ['#ffb347', '#3a2400'], shiba: ['#f6e3c5', '#c98a5b'], fox: ['#ff8c42', '#fff3e0'],
    panda: ['#f4f4f4', '#1a1a1a'], rabbit: ['#ffffff', '#e0447a'], penguin: ['#1b2733', '#ffb000'],
    frog: ['#6fce5a', '#1f4a1a'], owl: ['#8a5a3a', '#ffe066'], shark: ['#7f9db3', '#e8f6ff'],
    dino: ['#5ecf6a', '#123a1a'], mecha: ['#9aa4b2', '#ff3b3b'], ninja: ['#2a3550', '#e8e8f0'],
    magical: ['#ffd6e7', '#d6336c'], samurai: ['#3a2a2a', '#ff3b3b'], detective: ['#e8d5b7', '#2a1a0a'],
    wizard: ['#cdb4f6', '#4a2a7a'], alien: ['#8ef0a0', '#101010'], ghost: ['#e8f6ff', '#2a3550'],
    robot: ['#c9ced6', '#00f0ff'], idol: ['#7af7ff', '#ff6bcb'],
  },
};

/* 光标卡片用符号预览，避免一排灰块分不清 */
const CURSOR_GLYPH = {
  default: '↖', crosshair: '✛', cell: '⊞', text: 'I', grab: '✥', zoom: '⌕',
  pixel: '▰', dot: '•', ring: '○', thin: '+', progress: '◌', notallowed: '⊘',
  copy: '⧉', move: '✥', help: '?', pcross: '＋', pbox: '□', pcaret: '▶',
  pstar: '★', pdiamond: '◇', alias: '⇢', allscroll: '✥', colresize: '↔',
  rowresize: '↕', nwse: '⤡', verticaltext: '‖', nodrop: '⊘', grabbing: '✥',
  zoomout: '⌕', context: '☰', ewresize: '↔', nsresize: '↕', parrow: '➤',
  pcrossred: '＋', pboxgreen: '□', pcircleblue: '○', ptriyellow: '▶',
  pstar2: '★', phex: '⬡', pgear: '⚙', gargantua: '◉', wisadel: '🎀', poop: '💩',
};

let state = { ...DEFAULTS };
const PENDING_FX = [];
let preview = null;   // { cat, id }：试穿，不写 localStorage、不扣分
let trialTimer = 0;
let trialEndsAt = 0;
function stopTrial() {
  if (trialTimer) { clearInterval(trialTimer); trialTimer = 0; }
  trialEndsAt = 0;
}
/** #53 商城购买前试穿：10 秒体验，到点 / 关商城 / 切页签都自动还原，不扣分不写本机 */
function startTrial(cat, id) {
  stopTrial();
  preview = { cat, id };
  trialEndsAt = Date.now() + 10000;
  const tick = () => {
    if (!preview || preview.cat !== cat || preview.id !== id) { stopTrial(); return; }
    const left = Math.max(0, Math.ceil((trialEndsAt - Date.now()) / 1000));
    if (left <= 0) {
      stopTrial();
      preview = null;
      apply();
      const bar = panel && panel.querySelector('.cz-buy');
      if (bar) bar.hidden = true;
      if (panel && panel.classList.contains('is-open')) render();
      toast('试穿结束，已恢复你原来的外观', 'info');
      return;
    }
    const label = panel && panel.querySelector('[data-trial-left]');
    if (label) label.textContent = `试穿中 · 还剩 ${left} 秒`;
  };
  tick();
  trialTimer = setInterval(tick, 250);
}
/* 积分解锁状态：老师 allUnlocked=true，学生按 unlocked 列表判断 */
let shop = {
  loaded: false,
  role: 'student',
  points: null,
  allUnlocked: false,
  reason: null,          // 'teacher' | 'grant'（限时奖励）
  unlockUntil: null,     // 限时全解锁的到期时间
  unlocked: { skin: [], cursor: [], trail: [], tutor: [] },
  freeIds: null,
  freeCount: 6,
  cost: 15,        // 兜底价；真实价格看 prices 表，每件 15–25
  prices: {},
  basePrices: {},
  rarities: {},    // 'cat:id' -> 'epic' | 'limited' | 'collector'
  discount: null,  // { rate, until }：个人限时折扣
  vouchers: 0,     // 通关兑换券：可以在商城里直接换任意特效
  specials: [],    // 特殊奖励：[{ id, name, price, icon, note, owned }]
};

/** 某件外观要多少分：后端按 (分类:预设) 定好的稳定随机价 */
function priceOf(cat, id) {
  if (cat === 'special') {
    const item = shop.specials.find((x) => x.id === id);
    return item ? item.price : 0;
  }
  return shop.prices[cat + ':' + id] || shop.cost;
}
let panel = null;
let tab = 'skin';
let trailLayer = null;
let lastSpawn = 0;

/* ------------------------------------------------------------ 存取与应用 */

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    // 强制清理已下线的吸尘器光标，无论是否已选中
    if (raw && raw.cursor === 'vacuum') {
      raw.cursor = DEFAULTS.cursor;
      try { localStorage.setItem(KEY, JSON.stringify(raw)); } catch { /* ignore */ }
    }
    // 特效是异步注册的：读配置时可能还没注册，先留着，等 fxregistered 再补
    const pending = [];
    const pick = (v, list, def, cat) => {
      if (list.some((x) => x.id === v)) return v;
      if (v && /^[a-z][a-z0-9-]{2,}$/.test(v)) { pending.push(cat + ':' + v); return v; }
      return def;
    };
    const size = Number(raw.cursorSize);
    state = {
      skin: pick(raw.skin, SKINS, DEFAULTS.skin, 'skin'),
      cursor: pick(raw.cursor, CURSORS, DEFAULTS.cursor, 'cursor'),
      trail: pick(raw.trail, TRAILS, DEFAULTS.trail, 'trail'),
      tutor: pick(raw.tutor, TUTORS, DEFAULTS.tutor, 'tutor'),
      cursorSize: Number.isFinite(size)
        ? Math.min(CURSOR_SIZE.max, Math.max(CURSOR_SIZE.min, Math.round(size)))
        : CURSOR_SIZE.def,
    };
    PENDING_FX.length = 0;
    pending.forEach((k) => PENDING_FX.push(k));
  } catch {
    state = { ...DEFAULTS };
  }
}

async function loadShop() {
  try {
    const st = await api.get('/api/custom/state');
    shop = {
      loaded: true,
      role: st.role || 'student',
      points: st.points,
      allUnlocked: Boolean(st.allUnlocked),
      reason: st.allUnlocked ? (st.role === 'teacher' ? 'teacher' : 'grant') : null,
      unlockUntil: st.unlockUntil || null,
      unlocked: st.unlocked || { skin: [], cursor: [], trail: [], tutor: [] },
      freeIds: st.freeIds || null,
      freeCount: Number(st.freeCount) || 6,
      cost: Number(st.cost) || 15,
      prices: st.prices || {},
      basePrices: st.basePrices || {},
      rarities: st.rarities || {},
      pendingListing: st.pendingListing || { skin: [], cursor: [], trail: [], tutor: [] },
      discount: st.discount || null,
      specials: Array.isArray(st.specials) ? st.specials : [],
      vouchers: Number(st.vouchers) || 0,
    };
  } catch {
    // 以前这里降级成「全部解锁」，学生断网或拦一次请求就能白嫖所有付费外观。
    // 现在只保留免费外观可用，其它一律回到默认。
    shop.loaded = false;
    shop.allUnlocked = false;
    shop.reason = null;
    shop.unlockUntil = null;
    shop.unlocked = { skin: [], cursor: [], trail: [], tutor: [] };
  }
  reconcileOwned();
}

function isPendingItem(cat, id) {
  const arr = shop.pendingListing && shop.pendingListing[cat];
  return Array.isArray(arr) && arr.includes(id);
}

/** 服务器说拥有的才算拥有：清除本地残留的过期授权 / 白嫖外观 */
function reconcileOwned() {
  let changed = false;
  for (const [cat, group] of Object.entries(GROUPS)) {
    const idx = group.list.findIndex((x) => x.id === state[cat]);
    const item = idx >= 0 ? group.list[idx] : null;
    if (PENDING_FX.includes(cat + ':' + state[cat])) continue;
    if (shop.role !== 'teacher' && isPendingItem(cat, state[cat])) {
      state[cat] = DEFAULTS[cat];
      changed = true;
      continue;
    }
    if (idx < 0 || !(item && item.free) && !isOwned(cat, state[cat], idx)) {
      state[cat] = DEFAULTS[cat];
      changed = true;
    }
  }
  if (changed) {
    persist();
    ensureSkinTextureLayer();
    apply();
  }
}

/** 限时全解锁还剩多久：不足一天按「不到 1 天」显示 */
function grantLeft() {
  if (!shop.unlockUntil) return '';
  const ms = new Date(shop.unlockUntil).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const days = Math.ceil(ms / 86400000);
  return ' · 剩 ' + days + ' 天';
}

function isOwned(cat, id, index) {
  if (shop.allUnlocked) return true;
  if (cat === 'skin' && (id === DEFAULTS.skin || id === 'sk-desktop' || id === 'sk-aurora-veil')) return true;
  if (shop.freeIds && Array.isArray(shop.freeIds[cat])) {
    if (shop.freeIds[cat].includes(id)) return true;
  } else if (index < shop.freeCount) {
    return true;
  }
  return (shop.unlocked[cat] || []).includes(id);
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 隐私模式 */ }
}

const SKIN_VARS = ['--cyan', '--magenta', '--amber',
  '--cyan-soft', '--magenta-soft', '--amber-soft',
  '--cyan-glow', '--magenta-glow', '--amber-glow'];

const TUTOR_VARS = [
  '--t-fab-bg', '--t-fab-line',
  '--t-eye-bg', '--t-eye-w', '--t-eye-h', '--t-eye-top', '--t-eye-l', '--t-eye-r',
  '--t-eye-radius', '--t-eye-shadow',
  '--t-ear-display', '--t-ear-w', '--t-ear-h', '--t-ear-top', '--t-ear-bg',
  '--t-ear-radius', '--t-ear-clip', '--t-ear-rot-l', '--t-ear-rot-r',
  '--t-ear-l', '--t-ear-r',
  '--t-nose-display', '--t-nose-bg', '--t-nose-w', '--t-nose-h', '--t-nose-radius', '--t-nose-clip', '--t-nose-top',
  '--t-mouth-display', '--t-mouth-w', '--t-mouth-h', '--t-mouth-bg', '--t-mouth-radius', '--t-mouth-top',
  '--t-mark-display', '--t-mark-w', '--t-mark-h', '--t-mark-top', '--t-mark-bg', '--t-mark-clip', '--t-mark-radius',
  '--t-mark-rot', '--t-blink', '--t-anim', '--t-anim-dur',
];

function hexRgba(hex, alpha) {
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

/* ---- 皮肤配色 ------------------------------------------------------------
 * 皮肤给的是「霓虹原色」。直接当文字色用，浅色底上会糊成一片，
 * 所以先按当前主题把亮度夹进可读区间，再输出一组派生令牌：
 * premium.css 里所有强调色都读 --accent*，皮肤因此能覆盖全站，
 * 而不只是换几个边框。
 */
function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
  const H = (((h % 360) + 360) % 360) / 360;
  const S = Math.max(0, Math.min(100, s)) / 100;
  const L = Math.max(0, Math.min(100, l)) / 100;
  const f = (n) => {
    const k = (n + H * 12) % 12;
    const a = S * Math.min(L, 1 - L);
    const v = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * v).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** 相对亮度与对比度：皮肤色最终要拿来当文字色，必须先过这一关 */
function relLum(hex) {
  const lin = (v) => {
    const x = parseInt(v, 16) / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(hex.slice(1, 3)) + 0.7152 * lin(hex.slice(3, 5)) + 0.0722 * lin(hex.slice(5, 7));
}
function contrast(a, b) {
  const l1 = relLum(a);
  const l2 = relLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** 按钮文字用黑还是白：取对比更高的那个 */
function pickInk(hex) {
  return contrast(hex, '#ffffff') >= contrast(hex, '#12161c') ? '#ffffff' : '#12161c';
}

/**
 * 把皮肤原色调到「当前主题可读」：
 * 浅色主题在近白底上要够深，深色主题在深灰面板上要够亮。
 * 只按亮度夹会翻车——荧光绿 L=34 时对白底只有 2.7:1，
 * 所以这里直接按对比度迭代，直到 ≥4.6。
 */
function tuneAccent(hex, theme) {
  const { h, s, l } = hexToHsl(hex);
  const S = s < 8 ? s : Math.max(s, 30);
  const bg = theme === 'light' ? '#ffffff' : '#2a2e35';
  let L = theme === 'light' ? Math.min(l, 34) : Math.max(l, 64);
  let out = hslToHex(h, S, L);
  const step = theme === 'light' ? -2 : 2;
  for (let i = 0; i < 40 && contrast(out, bg) < 4.6; i += 1) {
    L += step;
    if (L < 6 || L > 94) break;
    out = hslToHex(h, S, L);
  }
  return out;
}

function ensureSkinTextureLayer() {
  if (document.querySelector('.cz-skin-tex')) return;
  const el = document.createElement('div');
  el.className = 'cz-skin-tex';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
}

const DARK_ONLY_SKINS = new Set([
  'sk-abyss-palace', 'sk-core-magma', 'sk-orbital', 'sk-neo-tokyo',
  'sk-stained-glass', 'sk-star-chart', 'sk-quantum-lab',
  'matrix', 'blood', 'violet', 'magma', 'volcano', 'abyss', 'plum', 'emberglow'
]);
const LIGHT_ONLY_SKINS = new Set([
  'sk-bamboo-zen', 'sk-steamworks', 'sk-wasteland', 'sk-glacier-facet',
  'sk-caravan', 'sk-engraving', 'sk-construct', 'sk-slide',
  'sk-dougong', 'sk-letterpress', 'sk-su-embroidery'
]);

function applySkinVars(id) {
  const root = document.documentElement;
  SKIN_VARS.forEach((k) => root.style.removeProperty(k));
  const skin = SKINS.find((x) => x.id === (id || state.skin));
  if (!skin || !skin.c) return;

  const rawTheme = root.dataset.theme === 'light' ? 'light' : 'dark';
  const theme = DARK_ONLY_SKINS.has(skin.id) ? 'dark'
    : (LIGHT_ONLY_SKINS.has(skin.id) ? 'light' : rawTheme);
  const [c0, m0, a0] = skin.c;
  const c = tuneAccent(c0, theme);
  const m = tuneAccent(m0, theme);
  const a = tuneAccent(a0, theme);
  const set = (k, v) => root.style.setProperty(k, v);

  /* 统一强调色令牌：premium.css / 组件样式都读这一组 */
  set('--accent', c);
  set('--accent-2', m);
  set('--accent-3', a);
  set('--accent-vivid', c0);
  set('--accent-2-vivid', m0);
  set('--accent-soft', hexRgba(c0, 0.12));
  set('--accent-wash', hexRgba(c0, 0.07));
  set('--accent-line', hexRgba(c0, 0.32));
  set('--accent-glow', hexRgba(c0, 0.38));
  /* 强调色上的文字：亮底配深字、暗底配白字，避免荧光色按钮上白字糊掉 */
  set('--accent-ink', pickInk(c));

  /* 旧令牌：全站还有两百多处读 --cyan / --magenta / --amber，
     一并换掉，皮肤才不会只影响商城面板本身 */
  set('--cyan', c);
  set('--magenta', m);
  set('--amber', a);
  set('--cyan-soft', hexRgba(c0, 0.12));
  set('--magenta-soft', hexRgba(m0, 0.12));
  set('--amber-soft', hexRgba(a0, 0.12));
  set('--cyan-glow', hexRgba(c0, 0.55));
  set('--magenta-glow', hexRgba(m0, 0.5));
  set('--amber-glow', hexRgba(a0, 0.4));
}

function applyTutorVars(id) {
  const root = document.documentElement;
  TUTOR_VARS.forEach((k) => root.style.removeProperty(k));
  const t = TUTORS.find((x) => x.id === (id || state.tutor));
  if (!t || !t.vars) return;
  Object.entries(t.vars).forEach(([k, v]) => root.style.setProperty(k, v));
}

/** 把 SVG 光标的 width/height 改写成目标尺寸，热点按同比例放大 */
function scaleCursorValue(value, size) {
  const m = /^url\("([^"]+)"\)\s*(\d+)\s+(\d+),\s*([\w-]+)$/.exec(value);
  if (!m) return value;            // 系统关键字（default/text/grab…）原样返回
  const [, uri, hx, hy, fallback] = m;
  if (uri.indexOf('data:image/svg+xml,') !== 0) return value;

  let svg;
  try {
    svg = decodeURIComponent(uri.slice('data:image/svg+xml,'.length));
  } catch {
    return value;
  }

  const sizeMatch = /width=['"](\d+(?:\.\d+)?)['"]\s+height=['"](\d+(?:\.\d+)?)['"]/.exec(svg);
  if (!sizeMatch) return value;

  /* 只改 <svg 开标签里的根 width/height，并按宽高比缩放：
     12×40 的竖长光标不会被拉成正方形，内部 <rect width=..> 也不会被误改。
     基准取最长边——size=44 时方形光标 44×44、竖长光标 44 高、宽度按比例。 */
  const orW = Number(sizeMatch[1]);
  const orH = Number(sizeMatch[2]);
  const k = size / Math.max(orW, orH);
  const headEnd = svg.indexOf('>');
  const head = svg.slice(0, headEnd + 1);
  const rest = svg.slice(headEnd + 1);
  const newHead = head
    .replace(/width=['"](\d+(?:\.\d+)?)['"]/, `width='${Math.max(1, Math.round(orW * k))}'`)
    .replace(/height=['"](\d+(?:\.\d+)?)['"]/, `height='${Math.max(1, Math.round(orH * k))}'`);
  const scaled = newHead + rest;

  const nx = Math.max(0, Math.round(Number(hx) * k));
  const ny = Math.max(0, Math.round(Number(hy) * k));
  return `url("data:image/svg+xml,${encodeURIComponent(scaled)}") ${nx} ${ny}, ${fallback}`;
}

/* ------------------------------------------------------------ 特效总闸

   登录页和「本次更新」横幅上，任何会移动/扭曲/覆盖元素的特效都必须停：
   光标透镜会吃掉输入框的字、拖尾会盖住公告、Dock 的悬停放大也会让人点歪。
   用「计数式」暂停：几个地方各报一个原因，全部撤销才恢复，
   避免其中一个先结束就把特效提前放出来。 */
const fxPauseReasons = new Set();

function fxTierCfg() {
  return (window.CQFxTier && typeof window.CQFxTier.getConfig === 'function')
    ? window.CQFxTier.getConfig()
    : { allowCursorFx: true, allowTrailFx: true, allowCssTrail: true, trailInterval: 28, trailCount: 2, trailMax: 140, shopBoost: 1 };
}

export function setFxPaused(reason, paused) {
  if (!reason) return;
  if (paused) fxPauseReasons.add(reason);
  else fxPauseReasons.delete(reason);
  const off = fxPauseReasons.size > 0;
  const cfg = fxTierCfg();
  const root = document.documentElement;
  root.dataset.fx = off ? 'off' : 'on';

  if (off) {
    if (window.BlackHoleCursor) window.BlackHoleCursor.destroy();
    if (trailLayer) trailLayer.replaceChildren();
    root.dataset.trail = 'off';
    applyCursorRule('none');
  } else {
    root.dataset.trail = cfg.allowCssTrail || cfg.allowTrailFx ? effective('trail') : 'off';
    applyCursorRule(effective('cursor'));
  }
}

function applyCursorRule(id) {
  let style = document.getElementById('cz-cursor-css');
  if (!style) {
    style = document.createElement('style');
    style.id = 'cz-cursor-css';
    document.head.appendChild(style);
  }
  const nextId = id || state.cursor;
  if (nextId === 'vacuum') {
    style.textContent = '';
    if (window.BlackHoleCursor) window.BlackHoleCursor.destroy();
    if (window.VacuumCursor && window.VacuumCursor.destroy) window.VacuumCursor.destroy();
    return;
  }
  const c = CURSORS.find((x) => x.id === nextId);
  const cfg = fxTierCfg();

  // 黑洞不是 CSS cursor：藏掉系统光标，交给 canvas 层去画
  const size = state.cursorSize || CURSOR_SIZE.def;

  if (c && c.id === 'gargantua') {
    style.textContent = '';
    if (fxPauseReasons.size === 0 && cfg.allowCursorFx && window.BlackHoleCursor) {
      window.BlackHoleCursor.init({ size });
    } else if (window.BlackHoleCursor) {
      window.BlackHoleCursor.destroy();
    }
    return;
  }
  if (window.BlackHoleCursor) window.BlackHoleCursor.destroy();
  const LEGACY_CURSOR_V = {
    pixel: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M2 2 L2 16 L7 12 L10 19 L13 17 L10 11 L17 11 Z\' fill=\'%2300f0ff\' stroke=\'%23000\' stroke-width=\'1.5\'/%3E%3C/svg%3E") 2 2, auto',
    dot: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'16\' height=\'16\'%3E%3Crect x=\'5\' y=\'5\' width=\'6\' height=\'6\' fill=\'%2300f0ff\'/%3E%3C/svg%3E") 8 8, auto',
    progress: 'progress', copy: 'copy', move: 'move', help: 'help',
    pbox: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Crect x=\'4\' y=\'4\' width=\'14\' height=\'14\' fill=\'none\' stroke=\'%23a8f0ff\' stroke-width=\'2\'/%3E%3C/svg%3E") 11 11, auto',
    pstar: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M11 2 L13 9 L20 11 L13 13 L11 20 L9 13 L2 11 L9 9 Z\' fill=\'%23ffe066\' stroke=\'%23000\' stroke-width=\'1\'/%3E%3C/svg%3E") 11 11, auto',
    pdiamond: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'22\' height=\'22\'%3E%3Cpath d=\'M11 2 L19 11 L11 20 L3 11 Z\' fill=\'none\' stroke=\'%23b06bff\' stroke-width=\'2\'/%3E%3C/svg%3E") 11 11, auto',
  };
  const rawV = (c && c.v) || LEGACY_CURSOR_V[nextId] || '';
  const value = rawV ? scaleCursorValue(rawV, size) : '';
  const sel = 'html[data-cursor="' + nextId + '"]';
  style.textContent = value
    ? sel + ',' + sel + ' body,' + sel + ' a,' + sel + ' button,' + sel + ' [role="button"],' + sel + ' .btn,' + sel + ' .kb-card,' + sel + ' .level-card,' + sel + ' summary,' + sel + ' label{cursor:' + value + ' !important}'
      + sel + ' input,' + sel + ' textarea,' + sel + ' [contenteditable]{cursor:text !important}'
    : '';
}

function effective(cat) {
  return preview && preview.cat === cat ? preview.id : state[cat];
}

function apply() {
  const root = document.documentElement;
  const next = {
    skin: effective('skin'),
    cursor: effective('cursor'),
    trail: effective('trail'),
    tutor: effective('tutor'),
  };
  const moved = Object.keys(next).some((k) => root.dataset[k] !== next[k]);
  const prevTutor = root.dataset.tutor;
  const prevCursor = root.dataset.cursor;
  root.dataset.skin = next.skin;
  root.dataset.cursor = next.cursor;
  root.dataset.trail = next.trail;
  root.dataset.tutor = next.tutor;
  applySkinVars(next.skin);
  applyTutorVars(next.tutor);
  applyCursorRule(next.cursor);

  /* 外观真的变了才广播。
     apply() 在启动阶段会被调用好几次（初始化、特效脚本注入 fxregistered、
     商城状态回填 loadShop），每广播一次，地图 SVG 就整块重建一次，
     学生看到的就是刷新时图标一直在闪。 */
  if (!moved) return;

  /* 应用反馈：换零号时让悬浮球弹一下；换脑洞光标时自动放大到看得清的尺寸 */
  if (next.tutor !== prevTutor) {
    const fab = document.querySelector('.tutor-fab');
    if (fab) { fab.classList.remove('cz-tutor-pop'); void fab.offsetWidth; fab.classList.add('cz-tutor-pop'); }
  }
  if (next.cursor !== prevCursor && String(next.cursor).startsWith('ux-') && (state.cursorSize || 0) < 40) {
    state.cursorSize = 44;
    applyCursorRule(next.cursor);
    persist();
    if (panel) {
      const r = panel.querySelector('[data-cz-size-range]');
      const v = panel.querySelector('[data-cz-size-val]');
      if (r) r.value = '44';
      if (v) v.textContent = '44';
    }
  }

  // 画布型组件（地图 SVG）读不到 CSS 变量变化，得显式通知
  try {
    window.dispatchEvent(new CustomEvent('skinchanged', { detail: root.dataset.skin }));
  } catch { /* 忽略 */ }
}

/* ------------------------------------------------------------ 拖尾（零 DOM 分配 Canvas 2D 环形缓冲引擎，视觉 100% 还原全 30 款预设） */

const DIGITS = ['0', '1'];
const TRAIL_MAP = new Map(TRAILS.map((t) => [t.id, t]));
const TRAIL_CAP = 420;
const trX = new Float32Array(TRAIL_CAP);
const trY = new Float32Array(TRAIL_CAP);
const trBirth = new Float32Array(TRAIL_CAP);
const trDur = new Float32Array(TRAIL_CAP);
const trSize = new Float32Array(TRAIL_CAP);
const trAlive = new Uint8Array(TRAIL_CAP);
const trKind = new Array(TRAIL_CAP);
const trChar = new Array(TRAIL_CAP);
const trColor = new Array(TRAIL_CAP);
const trAnim = new Array(TRAIL_CAP);
const trShape = new Array(TRAIL_CAP);
let trHead = 0;
let trActive = 0;
let trCanvas = null;
let trCtx = null;
let trW = 1;
let trH = 1;
let trDpr = 1;
let trRaf = 0;
let trLastDraw = 0;
let trVisible = false;
let trDirtyBox = null; // { x0, y0, x1, y1 } 上帧脏区，用于局部 clearRect
let trThemeCols = null;

function readTrailThemeColors() {
  const get = (window.CQEnv && typeof window.CQEnv.getCssVar === 'function')
    ? window.CQEnv.getCssVar
    : (n, fb) => {
        try { return (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim() || fb; }
        catch { return fb; }
      };
  trThemeCols = {
    cyan: get('--cyan', '#00f0ff'),
    magenta: get('--magenta', '#ff2e97'),
    amber: get('--amber', '#ffd166'),
    ok: get('--ok', '#05ffa1'),
    lavender: get('--lavender', '#c9a7ff'),
  };
  return trThemeCols;
}

function resolveTrailColor(spec) {
  const cols = trThemeCols || readTrailThemeColors();
  if (!spec) return cols.cyan;
  if (spec === 'var(--cyan)') return cols.cyan;
  if (spec === 'var(--magenta)') return cols.magenta;
  if (spec === 'var(--amber)') return cols.amber;
  if (spec === 'var(--ok)') return cols.ok;
  return spec;
}

function resizeTrailCanvas() {
  if (!trCanvas || !trCtx) return;
  trW = Math.max(1, window.innerWidth || 1280);
  trH = Math.max(1, window.innerHeight || 720);
  const cap = (window.CQEnv && window.CQEnv.isLowEndLaptop) ? 1.0 : 1.25;
  trDpr = Math.min(window.devicePixelRatio || 1, cap);
  trCanvas.width = Math.round(trW * trDpr);
  trCanvas.height = Math.round(trH * trDpr);
  trCtx.setTransform(trDpr, 0, 0, trDpr, 0, 0);
  trDirtyBox = null;
}

function clearAllBuiltInTrails() {
  trAlive.fill(0);
  trActive = 0;
  if (trRaf) { cancelAnimationFrame(trRaf); trRaf = 0; }
  if (trCtx) trCtx.clearRect(0, 0, trW, trH);
  if (trCanvas && trVisible) { trCanvas.style.display = 'none'; trVisible = false; }
  trDirtyBox = null;
}

const BUILTIN_SPEC = {
  pixel:   { shape: 'square', size: 6,  dur: 620, anim: 'cz-fade',   col: 'cyan',     glow: 1 },
  neon:    { shape: 'neon',   size: 10, dur: 620, anim: 'cz-fade',   col: 'cyan',     glow: 2 },
  star:    { shape: 'text',   size: 18, dur: 620, anim: 'cz-fade',   col: 'amber',    char: '✦', glow: 1 },
  ripple:  { shape: 'ring',   size: 18, dur: 700, anim: 'cz-ripple', col: 'cyan',     glow: 0 },
  digital: { shape: 'text',   size: 15, dur: 620, anim: 'cz-fade',   col: 'ok',       char: '01', glow: 1 },
  line:    { shape: 'line',   size: 16, dur: 500, anim: 'cz-fade',   col: 'magenta',  glow: 0 },
  ember:   { shape: 'circle', size: 6,  dur: 800, anim: 'cz-ember',  col: 'amber',    glow: 1 },
  snow:    { shape: 'circle', size: 5,  dur: 900, anim: 'cz-snow',   col: '#e8f6ff',  glow: 0 },
  comet:   { shape: 'comet',  size: 26, dur: 900, anim: 'cz-fade',   col: 'cyan',     glow: 0 },
  bubble:  { shape: 'ring',   size: 14, dur: 800, anim: 'cz-bubble', col: 'cyan',     glow: 0 },
  spark:   { shape: 'spark',  size: 12, dur: 450, anim: 'cz-spark',  col: 'amber',    glow: 0 },
  leaf:    { shape: 'square', size: 8,  dur: 900, anim: 'cz-leaf',   col: '#4dff8a',  glow: 0 },
  note:    { shape: 'text',   size: 17, dur: 900, anim: 'cz-float',  col: 'lavender', char: '♪', glow: 0 },
  cross:   { shape: 'text',   size: 18, dur: 550, anim: 'cz-fade',   col: 'magenta',  char: '+', glow: 0 },
  hex:     { shape: 'hex',    size: 12, dur: 600, anim: 'cz-fade',   col: 'cyan',     glow: 0 },
  ring2:   { shape: 'ring2',  size: 16, dur: 750, anim: 'cz-ring2',  col: 'ok',       glow: 0 },
  arrow:   { shape: 'text',   size: 17, dur: 600, anim: 'cz-arrow',  col: 'amber',    char: '→', glow: 0 },
  smoke:   { shape: 'smoke',  size: 12, dur: 900, anim: 'cz-smoke',  col: '#9a9a9a',  glow: 0 },
  glitch:  { shape: 'glitch', size: 10, dur: 400, anim: 'cz-glitch', col: 'cyan',     glow: 0 },
};

function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }

function renderTrailsFrame(now) {
  trRaf = 0;
  if (!trCtx || document.hidden) return;
  if (trActive > 0 && trLastDraw && now - trLastDraw < 15.2) {
    trRaf = requestAnimationFrame(renderTrailsFrame);
    return;
  }
  trLastDraw = now;
  if (trDirtyBox) {
    const pad = 28;
    const cx = Math.max(0, Math.floor(trDirtyBox.x0 - pad));
    const cy = Math.max(0, Math.floor(trDirtyBox.y0 - pad));
    const cw = Math.min(trW - cx, Math.ceil(trDirtyBox.x1 - trDirtyBox.x0 + pad * 2));
    const ch = Math.min(trH - cy, Math.ceil(trDirtyBox.y1 - trDirtyBox.y0 + pad * 2));
    if (cw > 0 && ch > 0) trCtx.clearRect(cx, cy, cw, ch);
  } else {
    trCtx.clearRect(0, 0, trW, trH);
  }
  if (trActive <= 0) { trDirtyBox = null; return; }

  const ctx = trCtx;
  const cols = trThemeCols || readTrailThemeColors();
  let minX = trW, minY = trH, maxX = 0, maxY = 0;
  let aliveCount = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < TRAIL_CAP; i += 1) {
    if (!trAlive[i]) continue;
    const rawP = (now - trBirth[i]) / trDur[i];
    if (rawP >= 1 || rawP < 0) {
      trAlive[i] = 0;
      continue;
    }
    aliveCount += 1;
    const anim = trAnim[i];
    const p = anim === 'cz-snow' ? rawP : easeOutQuad(rawP);
    const sz = trSize[i];
    let x = trX[i];
    let y = trY[i];
    let sc = 1;
    let rot = 0;
    let alpha = 1 - p;

    if (anim === 'cz-fade') { sc = 1 - 0.6 * p; }
    else if (anim === 'cz-ripple') { sc = 0.35 + 1.35 * p; alpha = 0.9 * (1 - p); }
    else if (anim === 'cz-ember') { y -= sz * 0.3 * p; sc = 1 - 0.5 * p; }
    else if (anim === 'cz-snow') { y += sz * 1.4 * p; sc = 1 - 0.4 * p; }
    else if (anim === 'cz-bubble') { y -= sz * 1.1 * p; sc = 0.5 + 0.65 * p; alpha = 0.9 * (1 - p); }
    else if (anim === 'cz-spark') { sc = 1.3 - 0.9 * p; rot = 0.7854 * p; }
    else if (anim === 'cz-leaf') { y += sz * 0.9 * p; sc = 1 - 0.4 * p; rot = 2.443 * p; }
    else if (anim === 'cz-float') { y -= sz * 0.9 * p; sc = 1 + 0.2 * p; }
    else if (anim === 'cz-ring2') { sc = 0.6 + 0.9 * p; }
    else if (anim === 'cz-arrow') { x += 14 * p; sc = 1 - 0.3 * p; }
    else if (anim === 'cz-smoke') { sc = 0.6 + 1.6 * p; alpha = 0.45 * (1 - p); }
    else if (anim === 'cz-glitch') { if (rawP < 0.5) { x += 2 * (rawP * 2); y -= 2 * (rawP * 2); } }
    else if (anim === 'cz-g-fade') { sc = 1 - 0.5 * p; }
    else if (anim === 'cz-g-rise') { y -= sz * 1.2 * p; sc = 1 + 0.1 * p; }
    else if (anim === 'cz-g-fall') { y += sz * 1.1 * p; sc = 1 - 0.2 * p; }
    else if (anim === 'cz-g-scale') { sc = 0.4 + 1.5 * p; alpha = 0.9 * (1 - p); }
    else if (anim === 'cz-g-spin') { sc = 1 - 0.4 * p; rot = 3.49 * p; }
    else if (anim === 'cz-g-drift') { x += sz * 0.3 * p; y -= sz * 0.9 * p; }
    else if (anim === 'cz-g-flash') { sc = 1.3 - p; }

    if (alpha <= 0.01) continue;
    const rad = Math.max(4, sz * sc * 0.95);
    if (x - rad < minX) minX = x - rad;
    if (y - rad < minY) minY = y - rad;
    if (x + rad > maxX) maxX = x + rad;
    if (y + rad > maxY) maxY = y + rad;

    const shape = trShape[i];
    const col = trColor[i];
    ctx.globalAlpha = alpha;

    if (shape === 'neon') {
      const r = sz * 0.5 * sc;
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha * 0.22;
      ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha * 0.45;
      ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'smoke') {
      const r = sz * 0.5 * sc;
      ctx.fillStyle = col;
      ctx.globalAlpha = alpha * 0.38;
      ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha * 0.72;
      ctx.beginPath(); ctx.arc(x, y, r * 0.88, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'circle') {
      const r = sz * 0.5 * sc;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'ring' || shape === 'ring2') {
      const r = sz * 0.5 * sc;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      if (shape === 'ring2') {
        ctx.globalAlpha = alpha * 0.45;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, r + 6 * p, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (shape === 'square' || shape === 'line') {
      const w = sz * sc;
      const h = (shape === 'line' ? Math.max(2, sz / 3) : sz) * sc;
      ctx.fillStyle = col;
      if (rot) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      } else {
        ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
      }
    } else if (shape === 'comet') {
      const w = sz * sc;
      const h = 4 * sc;
      const g = ctx.createLinearGradient(x - w * 0.5, y, x + w * 0.5, y);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, col);
      ctx.fillStyle = g;
      ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h);
    } else if (shape === 'spark') {
      const arm = sz * 0.5 * sc;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(-arm, 0); ctx.lineTo(arm, 0);
      ctx.moveTo(0, -arm); ctx.lineTo(0, arm);
      ctx.stroke();
      ctx.restore();
    } else if (shape === 'hex') {
      const r = sz * 0.5 * sc;
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = k * 1.04719755;
        const hx = x + Math.cos(a) * r;
        const hy = y + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'glitch') {
      const s = sz * sc;
      ctx.fillStyle = cols.magenta;
      ctx.fillRect(x - s * 0.5 + 3, y - s * 0.5, s, s);
      ctx.fillStyle = cols.amber;
      ctx.fillRect(x - s * 0.5 - 3, y - s * 0.5, s, s);
      ctx.fillStyle = col;
      ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s);
    } else if (shape === 'text') {
      const fsz = Math.max(10, Math.round(sz * sc));
      ctx.font = '600 ' + fsz + 'px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillStyle = col;
      if (rot) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        ctx.fillText(trChar[i], 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(trChar[i], x, y);
      }
    }
  }
  ctx.globalAlpha = 1;
  trActive = aliveCount;
  if (aliveCount > 0) {
    trDirtyBox = { x0: minX, y0: minY, x1: maxX, y1: maxY };
    trRaf = requestAnimationFrame(renderTrailsFrame);
  } else {
    trDirtyBox = null;
    if (trCanvas && trVisible) { trCanvas.style.display = 'none'; trVisible = false; }
  }
}

function spawnTrail(x, y, style, cfg) {
  if (!trCtx) return;
  const c = cfg || fxTierCfg();
  const maxNodes = Math.min(TRAIL_CAP, Math.max(0, Number(c.trailMax != null ? c.trailMax : 140)));
  if (maxNodes <= 0) return;
  const t = TRAIL_MAP.get(style);
  const b = BUILTIN_SPEC[style];
  if (!t && !b) return;
  const cols = trThemeCols || readTrailThemeColors();
  const now = performance.now();

  let shape, size, dur, anim, color, ch = '';
  if (t && t.p) {
    const q = t.p;
    shape = q.shape || 'circle';
    size = q.size || 10;
    dur = q.dur || 700;
    anim = q.anim || 'cz-g-fade';
    color = resolveTrailColor(q.color);
    ch = q.char || '';
  } else if (b) {
    shape = b.shape;
    size = b.size;
    dur = b.dur;
    anim = b.anim;
    color = cols[b.col] || b.col;
    ch = b.char || '';
  } else {
    return;
  }

  const count = Math.max(0, Math.min(4, Number(c.trailCount != null ? c.trailCount : 2)));
  for (let i = 0; i < count; i += 1) {
    if (trActive >= maxNodes) break;
    const idx = trHead;
    trHead = (trHead + 1) % TRAIL_CAP;
    if (!trAlive[idx]) trActive += 1;
    trAlive[idx] = 1;
    trX[idx] = i === 0 ? x : x + Math.random() * 10 - 5;
    trY[idx] = i === 0 ? y : y + Math.random() * 10 - 5;
    trBirth[idx] = now;
    trDur[idx] = dur;
    trSize[idx] = size;
    trKind[idx] = style;
    trShape[idx] = shape;
    trAnim[idx] = anim;
    trColor[idx] = color;
    trChar[idx] = ch === '01' ? DIGITS[Math.random() > 0.5 ? 1 : 0] : ch;
  }
  if (trCanvas && !trVisible) { trCanvas.style.display = 'block'; trVisible = true; }
  if (!trRaf && !document.hidden) trRaf = requestAnimationFrame(renderTrailsFrame);
}

function bindTrail() {
  if (trailLayer) return;
  trailLayer = document.createElement('div');
  trailLayer.className = 'cz-trail-layer';
  trailLayer.setAttribute('aria-hidden', 'true');
  trCanvas = document.createElement('canvas');
  trCanvas.className = 'cz-trail-canvas';
  trCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;contain:strict;';
  trailLayer.appendChild(trCanvas);
  document.body.appendChild(trailLayer);
  trCtx = trCanvas.getContext('2d', { alpha: true }) || trCanvas.getContext('2d');
  resizeTrailCanvas();
  readTrailThemeColors();
  window.addEventListener('resize', resizeTrailCanvas, { passive: true });
  window.addEventListener('themechange', readTrailThemeColors);
  window.addEventListener('skinchanged', readTrailThemeColors);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && trRaf) { cancelAnimationFrame(trRaf); trRaf = 0; }
    else if (!document.hidden && trActive > 0 && !trRaf) trRaf = requestAnimationFrame(renderTrailsFrame);
  });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('pointermove', (e) => {
    if (fxPauseReasons.size > 0) return;
    if (reduce.matches) return;
    if (e.pointerType === 'touch') return;
    const cfg = fxTierCfg();
    if (!cfg.allowCssTrail) return;
    const style = document.documentElement.dataset.trail;
    if (!style || style === 'off') return;
    // Canvas 拖尾插件激活或非内置预设时，不重复生成残影
    if (window.FX && window.FX.mounted && window.FX.mounted.trail) return;
    if (window.FX && typeof window.FX.isBuiltin === 'function' && !window.FX.isBuiltin('trail', style)) return;
    const now = performance.now();
    const baseGap = Number(cfg.trailInterval || 28);
    const gap = style.startsWith('ux-') ? Math.max(12, Math.round(baseGap * 0.85)) : baseGap;
    if (now - lastSpawn < gap) return;
    lastSpawn = now;
    spawnTrail(e.clientX, e.clientY, style, cfg);
  }, { passive: true });

  window.addEventListener('fx-tier-change', () => {
    const cfg = fxTierCfg();
    if (!cfg.allowCssTrail) clearAllBuiltInTrails();
    if (fxPauseReasons.size === 0) {
      document.documentElement.dataset.trail = (cfg.allowCssTrail || cfg.allowTrailFx) ? effective('trail') : 'off';
      applyCursorRule(effective('cursor'));
    }
  });
}

/* ------------------------------------------------------------ 面板 UI */

function buildPanel() {
  const el = document.createElement('div');
  el.className = 'cz';
  el.innerHTML = `
    <div class="cz-veil" data-cz-close></div>
    <aside class="cz-panel" role="dialog" aria-modal="true" aria-label="积分商城">
      <header class="cz-head">
        <div>
          <b>积分商城</b>
          <span class="cz-sub">已拥有即点即用，未解锁可购买或用券兑换</span>
        </div>
        <span class="cz-balance" data-cz-balance></span>
        <span class="cz-discount" data-cz-discount hidden></span>
        <button type="button" class="cz-close" data-cz-close aria-label="关闭">×</button>
      </header>
      <nav class="cz-tabs" aria-label="商城分类">
        <button type="button" data-cz-tab="skin" class="active">全局皮肤</button>
        <button type="button" data-cz-tab="cursor">鼠标样式</button>
        <button type="button" data-cz-tab="trail">遗留渐消</button>
        <button type="button" data-cz-tab="tutor">零号外表</button>
        <button type="button" data-cz-tab="special" class="cz-tab-special">✦ 特殊奖励</button>
      </nav>
      <div class="cz-body">
        <p class="cz-hint" data-cz-hint></p>
        <p class="cz-env-note" data-cz-env-note hidden style="margin:0 0 10px;padding:7px 10px;border-radius:10px;font-size:12px;background:color-mix(in srgb,var(--amber,#f59e0b) 14%,transparent);border:1px solid color-mix(in srgb,var(--amber,#f59e0b) 35%,transparent)"></p>
        <div class="cz-preview" style="margin-bottom:10px">
          <div class="cz-preview-head"><span>实时预览</span><em class="mono" data-cz-current></em></div>
          <div class="cz-stage" data-cz-stage></div>
        </div>
        <div class="cz-filter-bar" data-cz-filter-bar style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
          <input type="search" data-cz-search placeholder="搜名称 / 特色…" autocomplete="off" style="flex:1;min-width:130px;padding:5px 10px;font-size:12.5px">
          <button type="button" class="btn btn-ghost btn-sm is-on" data-cz-flt="all">全部</button>
          <button type="button" class="btn btn-ghost btn-sm" data-cz-flt="owned">已拥有</button>
          <button type="button" class="btn btn-ghost btn-sm" data-cz-flt="free">免费</button>
        </div>
        <div class="cz-size" data-cz-size hidden>
          <label for="czSizeRange">光标大小</label>
          <input type="range" id="czSizeRange" min="30" max="80" step="1" value="32" data-cz-size-range>
          <b class="cz-size-val" data-cz-size-val>32</b>
          <span class="cz-size-unit">px</span>
          <small data-cz-size-note style="margin-left:6px;opacity:.75;font-size:11.5px"></small>
        </div>
        <div class="cz-grid" data-cz-grid></div>
      </div>
      <footer class="cz-foot">
        <button type="button" class="btn btn-primary btn-sm" data-cz-apply hidden>应用</button>
        <button type="button" class="btn btn-ghost btn-sm" data-cz-reset-cat>恢复本类默认</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-cz-reset-all>全部恢复默认</button>
      </footer>
    </aside>`;
  document.body.appendChild(el);
  panel = el;

  let czSearchQ = '';
  let czFilter = 'all';
  el.addEventListener('input', (e) => {
    if (e.target && e.target.matches('[data-cz-search]')) {
      czSearchQ = (e.target.value || '').trim().toLowerCase();
      panel._czSearchQ = czSearchQ;
      render();
    }
  });
  el.addEventListener('click', (e) => {
    const flt = e.target.closest('[data-cz-flt]');
    if (flt) {
      czFilter = flt.dataset.czFlt || 'all';
      panel._czFilter = czFilter;
      el.querySelectorAll('[data-cz-flt]').forEach((b) => b.classList.toggle('is-on', b === flt));
      render();
      return;
    }
    if (e.target.closest('[data-cz-reload-sp]')) { loadShop().then(render); return; }
    if (e.target.closest('[data-cz-close]')) return close();
    const tabBtn = e.target.closest('[data-cz-tab]');
    if (tabBtn) return switchTab(tabBtn.dataset.czTab);
    const card = e.target.closest('[data-cz-pick]');
    if (card) return pick(card.dataset.czPick);
    const sp = e.target.closest('[data-cz-special]');
    if (sp) {
      const item = shop.specials.find((x) => x.id === sp.dataset.czSpecial);
      if (!item) return undefined;
      const owned = (shop.unlocked.special || []).includes(item.id) || item.owned;
      if (owned) {
        if (item.id === 'qinshihuang') { showEmperorPhoto(); return undefined; }
        return toast('这一项已经兑换过了，课间找老师兑现就行', 'info');
      }
      if (shop.allUnlocked) return toast('老师不用兑换，直接给同学兑现吧', 'info');
      if (shop.points !== null && shop.points < item.price) {
        return toast('还差 ' + (item.price - shop.points) + ' 分，再去过几个测试点', 'warn');
      }
      return openBuy('special', item);
    }
    if (e.target.closest('[data-buy-ok]')) return doBuy(e.target.closest('[data-buy-ok]'));
    if (e.target.closest('[data-redeem-ok]')) return doRedeem(e.target.closest('[data-redeem-ok]'));
    if (e.target.closest('[data-buy-cancel]')) {
      const bar = panel.querySelector('.cz-buy');
      if (bar) bar.hidden = true;
      stopTrial();
      preview = null;
      apply();
      render();
      return undefined;
    }
    if (e.target.closest('[data-cz-apply]')) {
      if (preview && preview.cat === tab) {
        const idx = GROUPS[tab].list.findIndex((x) => x.id === preview.id);
        const item = GROUPS[tab].list[idx];
        if (item) openBuy(tab, item);
      } else {
        toast('当前选择已经在使用中', 'info');
      }
      return undefined;
    }
    if (e.target.closest('[data-cz-reset-cat]')) return resetCat();
    if (e.target.closest('[data-cz-reset-all]')) return resetAll();
  });

  const sizeRange = el.querySelector('[data-cz-size-range]');
  if (sizeRange) {
    sizeRange.addEventListener('input', () => {
      state.cursorSize = Number(sizeRange.value);
      const val = el.querySelector('[data-cz-size-val]');
      if (val) val.textContent = sizeRange.value;
      apply();
    });
    sizeRange.addEventListener('change', () => persist());
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel && panel.classList.contains('is-open')) close();
  });
}

function stageFor(kind) {
  if (kind === 'skin') {
    return `<div class="cz-demo">
      <b>示例面板</b>
      <p>这一段的颜色跟着全局皮肤走。</p>
      <span class="cz-demo-btn">主按钮</span>
      <span class="cz-demo-tag">标签</span>
    </div>`;
  }
  if (kind === 'cursor') {
    return '<div class="cz-stage-hint">把鼠标移到这块区域里，就能看到当前光标</div>';
  }
  if (kind === 'trail') {
    return '<div class="cz-stage-hint">在这块区域里快速移动鼠标，看残影效果</div>';
  }
  return `<div class="cz-tutor-demo">
    <button type="button" class="tutor-fab" tabindex="-1" aria-hidden="true">
      <span class="tutor-face">
        <i class="tf tf-ear tf-ear-l"></i><i class="tf tf-ear tf-ear-r"></i>
        <i class="tutor-eye tf-eye-l"></i><i class="tutor-eye tf-eye-r"></i>
        <i class="tf tf-nose"></i><i class="tf tf-mouth"></i><i class="tf tf-mark"></i>
      </span>
    </button>
  </div>`;
}

function renderBalance() {
  const bal = panel && panel.querySelector('[data-cz-balance]');
  if (bal) {
    if (!shop.loaded) bal.textContent = '积分 …';
    else if (shop.allUnlocked && shop.reason === 'grant') bal.textContent = '限时全解锁' + grantLeft();
    else if (shop.allUnlocked) bal.textContent = '老师 · 全部解锁';
    else bal.textContent = '积分 ' + (shop.points === null ? '—' : shop.points)
      + (shop.vouchers > 0 ? ' · 兑换券 ' + shop.vouchers + ' 张' : '');
  }

  // 个人限时折扣：全场 X 折，到 X 月 X 日失效
  const tag = panel && panel.querySelector('[data-cz-discount]');
  if (!tag) return;
  const d = shop.discount;
  if (d && d.rate < 1) {
    const zhe = Math.round(d.rate * 10 * 10) / 10;
    const end = new Date(d.until);
    tag.hidden = false;
    tag.textContent = '全场 ' + zhe + ' 折 · 至 ' + (end.getMonth() + 1) + ' 月 ' + end.getDate() + ' 日';
  } else {
    tag.hidden = true;
  }
}

/* 特殊奖励：卡片比外观大一号，只做「兑换」一件事 */

/* 特殊奖励图标：线性单色，跟随文字色，和全站的 1.5px 描边一致 */
const SPECIAL_ICONS = {
  signature: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M14.5 4.5l4 4L8 19H4v-4z"/><path d="M12.5 6.5l4 4"/></svg>',
  photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7l1.6-3h4.8L16 7"/><circle cx="12" cy="13.5" r="3.6"/></svg>',
  snack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9h12l-1.4 10.2a1.6 1.6 0 0 1-1.6 1.4H9a1.6 1.6 0 0 1-1.6-1.4z"/><path d="M5.5 9a6.5 6.5 0 0 1 13 0"/><path d="M9.5 13.5h5"/><circle cx="11" cy="17" r=".6" fill="currentColor"/><circle cx="13.6" cy="15.6" r=".6" fill="currentColor"/></svg>',
};

function renderSpecialCards() {
  const grid = panel.querySelector('[data-cz-grid]');
  if (!grid) return;
  grid.classList.add('cz-grid--special');
  if (!shop.specials.length) {
    grid.innerHTML = '<p class="cz-empty">奖励列表还没读到。<button type="button" class="btn btn-ghost btn-sm" data-cz-reload-sp style="margin-left:8px">重新加载</button></p>';
    return;
  }
  const owned = (shop.unlocked && shop.unlocked.special) || [];
  grid.innerHTML = shop.specials.map((x) => {
    const free = shop.allUnlocked;
    const isOwned = !free && (x.owned || owned.includes(x.id));
    const affordable = shop.points === null || shop.points >= x.price;
    const fmtDate = (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`;
    };
    let label;
    if (free) label = x.price + ' 分 · 已解锁';
    else if (isOwned) {
      if (x.id === 'qinshihuang') label = '已拥有 · 点击重看合影';
      else if (x.redeemedAt) label = `✓ 已核销（${fmtDate(x.redeemedAt)}）`;
      else label = `已兑换${x.boughtAt ? '（' + fmtDate(x.boughtAt) + '）' : ''} · 课间找老师`;
    } else if (affordable) label = x.price + ' 分';
    else label = x.price + ' 分 · 还差 ' + (x.price - shop.points);
    return `<button type="button" class="cz-special${isOwned ? ' is-owned' : ''}${!isOwned && !free && !affordable ? ' is-poor' : ''}"
        data-cz-card="1" data-cz-special="${x.id}">
      <span class="cz-special-icon" aria-hidden="true">${SPECIAL_ICONS[x.id] || ''}</span>
      <b>${x.name}</b>
      <em>${x.note}</em>
      <span class="cz-special-price">${label}</span>
    </button>`;
  }).join('');
}

function render() {
  if (!panel) return;
  const g = GROUPS[tab];
  if (!g || !Array.isArray(g.list)) return;   // 防御：数据异常时不要留下上一页的卡片
  panel.querySelectorAll('[data-cz-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.czTab === tab);
  });
  const hint = panel.querySelector('[data-cz-hint]');
  if (hint) hint.textContent = g.hint;

  const envNote = panel.querySelector('[data-cz-env-note]');
  if (envNote) {
    const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const tier = document.documentElement.dataset.fxTier || '';
    const lowFx = ['off', 'minimal', 'smooth', 'cozy'].includes(tier);
    let msg = '';
    if (isCoarse && (tab === 'trail' || tab === 'cursor')) msg = '📱 当前是触屏设备，鼠标光标与拖尾特效仅在电脑端显示哦。';
    else if (lowFx && tab !== 'skin' && tab !== 'special') msg = '⚡ 当前特效档位偏低（1–4档），部分高阶特效会被自动暂停，调到「中等」及以上即可看见完整效果。';
    else if (shop.vouchers > 0 && tab !== 'special') msg = `🎟 你有 ${shop.vouchers} 张兑换券：每过 1 关得 1 张，可 0 分直换任意外观（不找零，建议优先换高价特效，特殊奖励不可用）。`;
    envNote.hidden = !msg;
    envNote.textContent = msg;
  }

  const sizeBox = panel.querySelector('[data-cz-size]');
  if (sizeBox) {
    const showSize = tab === 'cursor';
    sizeBox.hidden = !showSize;
    if (showSize) {
      const range = sizeBox.querySelector('[data-cz-size-range]');
      const val = sizeBox.querySelector('[data-cz-size-val]');
      const note = sizeBox.querySelector('[data-cz-size-note]');
      const curItem = CURSORS.find((c) => c.id === state.cursor);
      const resizable = Boolean(!curItem || curItem.v || curItem.id === 'gargantua' || String(state.cursor).startsWith('ux-') || curItem.fx);
      const size = state.cursorSize || CURSOR_SIZE.def;
      if (range) { range.value = size; range.disabled = !resizable; }
      if (val) val.textContent = size;
      if (note) note.textContent = resizable ? '' : '（当前系统光标不支持调大小）';
    }
  }

  const isSpecial = tab === 'special';
  const previewBox = panel.querySelector('.cz-preview');
  const filterBar = panel.querySelector('[data-cz-filter-bar]');
  const footBox = panel.querySelector('.cz-foot');
  if (previewBox) previewBox.hidden = isSpecial;
  if (filterBar) filterBar.hidden = isSpecial;
  if (footBox) footBox.hidden = isSpecial;

  if (isSpecial) {
    renderBalance();
    renderSpecialCards();
    return;
  }

  const q = panel._czSearchQ || '';
  const flt = panel._czFilter || 'all';
  const grid = panel.querySelector('[data-cz-grid]');
  if (grid) grid.classList.remove('cz-grid--special');
  if (grid) {
    const rows = g.list.map((item, idx) => ({ item, idx })).filter(({ item, idx }) => {
      if (shop.role !== 'teacher' && isPendingItem(tab, item.id)) return false;
      const owned = item.free || isOwned(tab, item.id, idx);
      const isFreeItem = item.free || (shop.freeIds && Array.isArray(shop.freeIds[tab]) ? shop.freeIds[tab].includes(item.id) : idx < shop.freeCount);
      if (flt === 'owned' && !owned) return false;
      if (flt === 'free' && !isFreeItem) return false;
      if (q && !`${item.name} ${item.note} ${item.id}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (!rows.length) {
      grid.innerHTML = '<p class="cz-empty">没有符合筛选条件的外观，换个关键词或点「全部」看看。</p>';
    } else {
    grid.innerHTML = rows.map(({ item, idx }) => {
      const active = state[tab] === item.id;
      const previewing = Boolean(preview && preview.cat === tab && preview.id === item.id);
      const owned = item.free || isOwned(tab, item.id, idx);
      // 色卡来源优先级：皮肤调色板 → 拖尾粒子色 → 零号脸部配色 → 静态表
      const pair = item.c ? [item.c[0], item.c[1]]
        : (tab === 'trail' && item.p) ? [item.p.color, '#151520']
          : (tab === 'tutor' && item.vars)
            ? [item.vars['--t-fab-bg'] || '#5a6a8c', item.vars['--t-eye-bg'] || '#22252f']
            : ((SWATCH[tab] && SWATCH[tab][item.id]) || ['#5a6a8c', '#22252f']);
      const swatch = tab === 'cursor'
        ? `<span class="cz-swatch cz-swatch--cursor" aria-hidden="true">${esc(item.icon || item.glyph || CURSOR_GLYPH[item.id] || '↖')}</span>`
        : `<span class="cz-swatch" style="background:linear-gradient(135deg, ${pair[0]}, ${pair[1]})" aria-hidden="true"></span>`;
      const isPending = shop.role === 'teacher' && isPendingItem(tab, item.id);
      return `<button type="button" class="cz-card${active ? ' is-on' : ''}${previewing ? ' is-preview' : ''}${owned ? '' : ' is-locked'}${isPending ? ' is-pending-listing' : ''}" data-cz-pick="${item.id}">
        ${swatch}
        <b>${item.name}${(() => {
          const rare = rarityOf(tab, item.id);
          const rareHtml = rare && RARITY[rare]
            ? `<span class="cz-rarity r-${rare}">${RARITY[rare].label}</span>`
            : '';
          const pendHtml = isPending ? '<span class="cz-pending-tag">待上架</span>' : '';
          return rareHtml + pendHtml;
        })()}</b>
        <em>${item.note}</em>
        ${(() => {
          const rareTag = '';
          const priceTag = previewing
            ? '<span class="cz-price">预览中</span>'
            : owned
              ? `<span class="cz-check" aria-hidden="true">${active ? '✓' : ''}</span>`
              : (item.free
                  ? '<span class="cz-price cz-price-free">免费</span>'
                  : `<span class="cz-price">${priceOf(tab, item.id)} 分</span>`
                    + (shop.vouchers > 0 ? '<span class="cz-vch" title="可以用兑换券直接换">券</span>' : ''));
          return rareTag + priceTag;
        })()}
      </button>`;
    }).join('');
    }
  }

  const stage = panel.querySelector('[data-cz-stage]');
  if (stage) {
    stage.className = 'cz-stage cz-stage--' + tab;
    stage.innerHTML = stageFor(tab);
  }
  renderBalance();
  const cur = panel.querySelector('[data-cz-current]');
  if (cur) {
    const item = g.list.find((x) => x.id === state[tab]);
    cur.textContent = '当前：' + (item ? item.name : '默认');
  }
}


/* ------------------------------------------------------------ 解锁 */
function openBuy(cat, item) {
  if (!panel) return;
  let bar = panel.querySelector('.cz-buy');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'cz-buy';
    bar.hidden = true;
    const foot = panel.querySelector('.cz-foot');
    foot.parentNode.insertBefore(bar, foot);
  }
  bar.dataset.cat = cat;
  bar.dataset.id = item.id;
  const price = priceOf(cat, item.id);
  const isReward = cat === 'special';
  const now = shop.points === null ? '—' : shop.points;
  const rare = rarityOf(cat, item.id);
  const rareTxt = rare && RARITY[rare] ? ' · ' + RARITY[rare].label : '';
  bar.innerHTML = (isReward
    ? '<span>兑换「' + item.name + '」需要 <b>' + price + '</b> 积分（当前 ' + now
      + (item.id === 'qinshihuang' ? '），兑换后立即生成专属纪念合影！</span>' : '），兑换后课间找老师兑现。</span>')
    : '<span>「' + item.name + '」' + rareTxt + ' 应用需 <b>' + price + '</b> 积分（当前 ' + now + '）· 确认后立即生效</span>'
      + (preview && preview.cat === cat && preview.id === item.id ? '<span class="cz-trial" data-trial-left>试穿中 · 还剩 10 秒</span>' : ''))
    + '<button type="button" class="btn btn-primary btn-sm" data-buy-ok>'
    + (isReward ? '兑换 · ' + price + ' 分' : '应用 · ' + price + ' 分') + '</button>'
    + (!isReward && shop.vouchers > 0
      ? '<button type="button" class="btn btn-amber btn-sm" data-redeem-ok>'
        + '用兑换券换 · 剩 ' + shop.vouchers + ' 张</button>'
      : '')
    + '<button type="button" class="btn btn-ghost btn-sm" data-buy-cancel>'
    + (isReward ? '再想想' : '退出预览') + '</button>';
  bar.hidden = false;
}

async function doBuy(btn) {
  const bar = panel.querySelector('.cz-buy');
  if (!bar) return;
  btn.disabled = true;
  try {
    const out = await api.post('/api/custom/buy', { category: bar.dataset.cat, presetId: bar.dataset.id });
    if (out.points !== null && out.points !== undefined) shop.points = out.points;
    if (out.unlocked) shop.unlocked = out.unlocked;
    // 限时全解锁只是体验：不写购买事件，所以到期后由 reconcileOwned() 自动收回，
    // 不能再把它记进 shop.unlocked，否则「到期自动失效」就是假的。
    const cat = bar.dataset.cat;

    // 特殊奖励不是外观：不改 state、不 apply，只把「已兑换」刷出来
    if (cat === 'special') {
      const boughtId = bar.dataset.id;
      if (Array.isArray(out.specials)) shop.specials = out.specials;
      stopTrial();
      preview = null;
      bar.hidden = true;
      render();
      if (boughtId === 'qinshihuang') {
        toast('兑换成功，正在冲印专属纪念合影！', 'ok');
        setTimeout(showEmperorPhoto, 260);
      } else {
        toast('兑换成功，课间找老师兑现吧', 'ok');
      }
      return;
    }

    stopTrial();
    preview = null;
    state[cat] = bar.dataset.id;
    persist();
    apply();
    bar.hidden = true;
    render();
    toast(out.granted ? '限时体验已应用，到期后会自动恢复默认' : '已解锁并应用', 'ok');
  } catch (err) {
    toast(err.message || '解锁失败', 'warn');
  } finally {
    btn.disabled = false;
  }
}

/**
 * 「和秦始皇拍照」兑换成功后的彩蛋：当场冲印一张合影。
 * 左：像素秦始皇（冕旒 / 长袍 / 玉带）；右：学生席位（首字头像 + 名字）；
 * 背景是兵马俑军阵剪影；底部落印 + 日期。纯 DOM + SVG，可随时移除。
 */
function showEmperorPhoto() {
  if (document.getElementById('emp-photo')) return;

  const nameOf = () => {
    const cands = ['.topbar .user-name', '.brand-user', '.hdr-name', '.user-chip b', '#userName'];
    for (const sel of cands) {
      const el = document.querySelector(sel);
      const t = el && (el.textContent || '').trim();
      if (t && t.length <= 12) return t;
    }
    const saved = localStorage.getItem('cq:display-name') || localStorage.getItem('cq:name');
    return (saved || '同学').slice(0, 12);
  };
  const name = nameOf();
  const initial = name.slice(0, 1);
  const today = new Date();
  const dateStr = today.getFullYear() + ' 年 ' + (today.getMonth() + 1) + ' 月 ' + today.getDate() + ' 日';

  const st = document.createElement('style');
  st.id = 'emp-photo-css';
  st.textContent = [
    '.emp-wrap{position:fixed;inset:0;z-index:96;display:grid;place-items:center;padding:20px;',
    'background:radial-gradient(circle at 50% 40%,rgba(20,14,8,.62),rgba(6,5,10,.86));',
    'backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:emp-in .26s ease-out both;}',
    '@keyframes emp-in{from{opacity:0}to{opacity:1}}',
    '.emp-card{position:relative;width:min(560px,94vw);border-radius:6px;padding:16px 16px 12px;',
    'background:linear-gradient(170deg,#f3e6c8,#e8d7b0 62%,#dcc79a);',
    'box-shadow:0 26px 70px -20px rgba(0,0,0,.75),inset 0 0 0 1px rgba(120,90,50,.35),inset 0 0 40px rgba(120,90,50,.18);',
    'animation:emp-pop .42s cubic-bezier(.34,1.4,.64,1) both;}',
    '@keyframes emp-pop{0%{transform:scale(.86) rotate(-2deg);opacity:0}60%{transform:scale(1.02) rotate(.6deg)}100%{transform:scale(1) rotate(0);opacity:1}}',
    '.emp-flash{position:absolute;inset:0;border-radius:6px;background:#fff;pointer-events:none;',
    'animation:emp-flash .5s ease-out both;}',
    '@keyframes emp-flash{0%{opacity:.92}55%{opacity:.12}100%{opacity:0}}',
    '.emp-shot{position:relative;overflow:hidden;border-radius:3px;aspect-ratio:16/10;',
    'background:linear-gradient(180deg,#3a2c1c,#241a10 62%,#171008);',
    'box-shadow:inset 0 0 0 2px rgba(60,42,22,.9),inset 0 0 30px rgba(0,0,0,.7);}',
    '.emp-army{position:absolute;left:0;right:0;bottom:0;height:42%;opacity:.28;',
    'background-image:repeating-linear-gradient(90deg,rgba(210,180,130,.5) 0 2px,transparent 2px 14px);',
    'mask-image:linear-gradient(180deg,transparent,#000 60%);-webkit-mask-image:linear-gradient(180deg,transparent,#000 60%);}',
    '.emp-row{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:space-between;padding:0 6% 6%;}',
    '.emp-figure{display:flex;flex-direction:column;align-items:center;gap:6px;}',
    '.emp-figure svg{display:block;filter:drop-shadow(0 6px 12px rgba(0,0,0,.6));}',
    '.emp-slot{width:112px;height:148px;display:grid;place-items:center;border-radius:4px;',
    'background:radial-gradient(circle at 50% 34%,rgba(255,240,210,.22),transparent 66%);',
    'border:1px dashed rgba(240,220,180,.45);}',
    '.emp-avatar{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;',
    'font:700 30px/1 var(--font-pixel,system-ui);color:#2a1c10;',
    'background:linear-gradient(160deg,#ffe6a8,#e0b463);box-shadow:0 0 0 2px rgba(60,42,22,.7),0 8px 22px rgba(0,0,0,.45);}',
    '.emp-cap{font:600 12px/1.4 var(--font-ui,system-ui);color:#f2e2c2;text-shadow:0 1px 2px rgba(0,0,0,.7);max-width:120px;text-align:center;}',
    '.emp-seal{position:absolute;right:14px;bottom:14px;width:54px;height:54px;border-radius:4px;',
    'border:2px solid #b3261b;color:#b3261b;display:grid;place-items:center;transform:rotate(-7deg);',
    'font:700 11px/1.1 var(--font-pixel,system-ui);letter-spacing:.08em;text-align:center;opacity:.9;',
    'box-shadow:0 0 0 1px rgba(179,38,27,.35) inset;}',
    '.emp-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:11px;}',
    '.emp-meta{font:600 12px/1.5 var(--font-ui,system-ui);color:#5a4025;letter-spacing:.02em;}',
    '.emp-meta b{color:#2a1c10;font-weight:800;}',
    '.emp-close{border:1px solid rgba(90,64,37,.55);background:transparent;color:#4a3420;',
    'border-radius:3px;padding:6px 12px;font:700 12px/1 var(--font-ui,system-ui);cursor:pointer;}',
    '.emp-close:hover{background:rgba(90,64,37,.12);}',
    '.emp-note{margin-top:6px;font:500 11px/1.5 var(--font-ui,system-ui);color:#8a6b45;text-align:center;}',
  ].join('');

  /* 像素秦始皇：冕板 + 十二旒 + 面 + 三缕须 + 玄衣 + 玉带 */
  const qin = [
    '<svg viewBox="0 0 64 84" width="128" height="168" aria-hidden="true">',
    /* 冕板 */
    '<rect x="6" y="4" width="52" height="7" fill="#171008"/>',
    '<rect x="6" y="11" width="52" height="3" fill="#b3261b"/>',
    /* 十二旒 */
    '<g fill="#e8c98a">',
    '<rect x="9" y="14" width="2" height="12"/><rect x="15" y="14" width="2" height="15"/>',
    '<rect x="21" y="14" width="2" height="12"/><rect x="27" y="14" width="2" height="16"/>',
    '<rect x="35" y="14" width="2" height="16"/><rect x="41" y="14" width="2" height="12"/>',
    '<rect x="47" y="14" width="2" height="15"/><rect x="53" y="14" width="2" height="12"/>',
    '</g>',
    /* 脸 */
    '<rect x="20" y="18" width="24" height="24" fill="#e0b06a"/>',
    '<rect x="20" y="18" width="24" height="4" fill="#c9974f"/>',
    /* 眉 + 眼 */
    '<rect x="23" y="25" width="7" height="2" fill="#171008"/>',
    '<rect x="34" y="25" width="7" height="2" fill="#171008"/>',
    '<rect x="25" y="29" width="4" height="3" fill="#171008"/>',
    '<rect x="35" y="29" width="4" height="3" fill="#171008"/>',
    /* 须（三缕） */
    '<rect x="22" y="35" width="20" height="3" fill="#171008"/>',
    '<rect x="24" y="38" width="3" height="8" fill="#171008"/>',
    '<rect x="31" y="38" width="2" height="12" fill="#171008"/>',
    '<rect x="37" y="38" width="3" height="8" fill="#171008"/>',
    /* 玄衣 + 红襟 */
    '<rect x="14" y="42" width="36" height="34" fill="#1b1b24"/>',
    '<rect x="29" y="42" width="6" height="34" fill="#b3261b"/>',
    '<rect x="14" y="42" width="36" height="4" fill="#2a2a38"/>',
    /* 玉带 */
    '<rect x="14" y="58" width="36" height="4" fill="#e8c98a"/>',
    '<rect x="29" y="57" width="6" height="6" fill="#7bd6c0"/>',
    /* 广袖 */
    '<rect x="6" y="46" width="8" height="26" fill="#25252f"/>',
    '<rect x="50" y="46" width="8" height="26" fill="#25252f"/>',
    /* 下摆 */
    '<rect x="12" y="76" width="40" height="5" fill="#141420"/>',
    '</svg>',
  ].join('');

  const wrap = document.createElement('div');
  wrap.className = 'emp-wrap';
  wrap.id = 'emp-photo';
  wrap.innerHTML = [
    '<div class="emp-card" role="dialog" aria-label="和秦始皇的合影">',
    '<div class="emp-shot">',
    '<div class="emp-army"></div>',
    '<div class="emp-row">',
    '<div class="emp-figure">', qin, '<span class="emp-cap">始皇帝 · 嬴政</span></div>',
    '<div class="emp-figure">',
    '<div class="emp-slot"><div class="emp-avatar">', initial, '</div></div>',
    '<span class="emp-cap">', name, '</span></div>',
    '</div>',
    '<div class="emp-seal">咸陽<br>宮印</div>',
    '<div class="emp-flash"></div>',
    '</div>',
    '<div class="emp-foot">',
    '<span class="emp-meta">咸阳宫 · 公元前 221 年 · <b>', dateStr, '</b> 冲印</span>',
    '<button type="button" class="emp-close">收进相册</button>',
    '</div>',
    '<div class="emp-note">代价：900 积分。这张照片不接受退货，也不接受史官质疑。</div>',
    '</div>',
  ].join('');

  document.head.appendChild(st);
  document.body.appendChild(wrap);
  document.body.dataset.empPhoto = '1';

  const close = () => {
    wrap.remove();
    st.remove();
    delete document.body.dataset.empPhoto;
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  wrap.querySelector('.emp-close').addEventListener('click', close);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', onKey);
}
/* 调试 / 测试用：控制台可直接 __showEmperorPhoto() 预览这张合影 */
window.__showEmperorPhoto = showEmperorPhoto;

/** 用兑换券换一件：低价物品防呆二次确认 */
let redeemArmKey = '';
let redeemArmTimer = 0;
async function doRedeem(btn) {
  const bar = panel.querySelector('.cz-buy');
  if (!bar) return;
  const key = `${bar.dataset.cat}:${bar.dataset.id}`;
  const price = priceOf(bar.dataset.cat, bar.dataset.id);
  if (price < 100 && redeemArmKey !== key) {
    redeemArmKey = key;
    clearTimeout(redeemArmTimer);
    redeemArmTimer = setTimeout(() => { redeemArmKey = ''; }, 3500);
    toast(`这件只需 ${price} 分，兑换券可换 188+ 分特效；再点一次确认用券`, 'warn');
    return;
  }
  clearTimeout(redeemArmTimer);
  redeemArmKey = '';
  btn.disabled = true;
  try {
    const out = await api.post('/api/custom/redeem', {
      category: bar.dataset.cat,
      presetId: bar.dataset.id,
    });
    if (out.unlocked) shop.unlocked = out.unlocked;
    if (out.points !== null && out.points !== undefined) shop.points = out.points;
    shop.vouchers = Number(out.vouchers) || 0;
    const cat = bar.dataset.cat;
    const id = bar.dataset.id;

    stopTrial();
    preview = null;
    state[cat] = id;
    persist();
    apply();
    bar.hidden = true;
    render();
    window.dispatchEvent(new Event('cq:points-changed'));
    banner({
      icon: '券',
      title: '兑换成功，已经给你换上了',
      sub: shop.vouchers > 0 ? `还剩 ${shop.vouchers} 张券` : '券用完了，再过一关还能拿',
    });
  } catch (err) {
    toast(err.message || '兑换失败', 'warn');
  } finally {
    btn.disabled = false;
  }
}

/** 把 fx-bridge 注册的特效并进商城列表：三类特效各自独立开发，不改这份文件 */
/** 稀有度：只看基准价（服务端下发 rarities），打折不降级 */
const RARITY = {
  epic: { label: '史诗' },
  limited: { label: '限定' },
  collector: { label: '典藏' },
  wushuang: { label: '无双限定' },
};
function rarityOf(cat, id) {
  return (shop.rarities && shop.rarities[cat + ':' + id]) || null;
}

function mergeFxPresets() {
  const fx = window.FX;
  if (!fx || !fx.meta) return;
  Object.entries(GROUPS).forEach(([cat, group]) => {
    const extra = (fx.meta[cat] || []).filter((x) => !group.list.some((y) => y.id === x.id));
    if (!extra.length) return;
    group.list = group.list.concat(extra.map((x) => ({ ...x, fx: true, free: false })));
  });
}

function switchTab(next) {
  stopTrial();
  preview = null;
  apply();
  tab = next;
  const bar = panel && panel.querySelector('.cz-buy');
  if (bar) bar.hidden = true;
  render();
}

function pick(id) {
  const g = GROUPS[tab];
  const idx = g.list.findIndex((x) => x.id === id);
  const item0 = g.list[idx];
  if (!item0) return;
  if (item0.free) {
    state[tab] = id;
    persist();
    apply();
    render();
    toast('已应用：' + item0.name, 'ok');
    return;
  }
  if (!isOwned(tab, id, idx)) {
    if (!shop.loaded) {
      toast('装扮服务暂时连不上，先用免费外观，别点付费项', 'warn');
      return;
    }
    // #53 购买前先试穿 10 秒：不扣分、不写本机；到点 / 关商城 / 切页签自动还原
    if (!(preview && preview.cat === tab && preview.id === id)) {
      startTrial(tab, id);
      apply();
      render();
      toast('试穿 10 秒，不扣分；关掉商城会自动还原', 'info');
    }
    openBuy(tab, item0);
    return;
  }
  stopTrial();
  preview = null;
  state[tab] = id;
  persist();
  apply();
  render();
  const item = g.list.find((x) => x.id === id);
  toast(g.title + '：' + (item ? item.name : id), 'ok');
}

function resetCat() {
  stopTrial();
  preview = null;
  state[tab] = DEFAULTS[tab];
  persist();
  apply();
  render();
  toast(GROUPS[tab].title + '已恢复默认', 'info');
}

let resetAllArm = 0;
function resetAll() {
  if (!resetAllArm) {
    resetAllArm = setTimeout(() => { resetAllArm = 0; }, 3200);
    toast('再点一次「全部恢复默认」确认重置全部装扮', 'info');
    return;
  }
  clearTimeout(resetAllArm);
  resetAllArm = 0;
  stopTrial();
  preview = null;
  state = { ...DEFAULTS, cursorSize: CURSOR_SIZE.def };
  persist();
  apply();
  render();
  toast('全部外观已恢复默认', 'ok');
}

async function open() {
  if (!panel) buildPanel();
  stopTrial();
  if (preview) { preview = null; apply(); }
  if (window.FX && typeof window.FX.loadAll === 'function') window.FX.loadAll();
  await loadShop();
  mergeFxPresets();
  render();
  panel.classList.add('is-open');
  document.body.classList.add('cz-open');
  panel.querySelector('.cz-close').focus();
}

function close() {
  if (!panel) return;
  const bar = panel.querySelector('.cz-buy');
  if (bar) bar.hidden = true;
  // 关掉商城：未购买的试穿一律还原，避免“关了就凭空消失”或残留半套外观
  stopTrial();
  if (preview) { preview = null; apply(); render(); }
  panel.classList.remove('is-open');
  document.body.classList.remove('cz-open');
  const btn = document.getElementById('btn-customize');
  if (btn) btn.focus();
}

/* ------------------------------------------------------------ 入口 */

export function initCustomize() {
  mergeFxPresets();
  read();
  apply();
  // 皮肤亮度跟主题绑定：切主题要重算一遍
  window.addEventListener('themechange', () => apply());
  // 监听属性变更（如外部或测试脚本切换 data-skin / data-theme）同步重算强调色与对比色
  try {
    let syncing = false;
    new MutationObserver(() => {
      if (syncing) return;
      /* 试穿中的 data-skin 只是临时预览：不能写回 state，否则关商城 / 到点也回不去原外观 */
      if (preview) return;
      const ds = document.documentElement.dataset.skin;
      if (ds && ds !== state.skin && SKINS.some((x) => x.id === ds)) {
        state.skin = ds;
      }
      syncing = true;
      try { applySkinVars(ds || state.skin); } finally { syncing = false; }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-skin', 'data-theme'] });
  } catch {}
  // 特效脚本是异步注入的，可能晚于本文件初始化：去抖合并，避免 130+ 脚本逐个触发重绘
  let fxRegTimer = 0;
  window.addEventListener('fxregistered', () => {
    clearTimeout(fxRegTimer);
    fxRegTimer = setTimeout(() => {
      mergeFxPresets();
      if (panel && panel.classList.contains('is-open')) render();
      apply();
    }, 60);
  });
  bindTrail();
  // 只有本地确实存了非默认外观时才回服务器核对一次：
  // 省掉大多数学生的首屏请求，同时让「限时授权到期」在打开面板前就收回。
  if (Object.keys(DEFAULTS).some((k) => state[k] !== DEFAULTS[k])) loadShop();

  const btn = document.getElementById('btn-customize');
  if (btn) {
    btn.addEventListener('click', () => {
      if (panel && panel.classList.contains('is-open')) close();
      else open();
    });
  }
}
