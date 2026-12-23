/**
 * custom-catalog.js —— 积分商城目录（服务端校验用）
 * 外观四类顺序与 public/js/customize.js 保持一致；每类前 6 个免费，
 * 其余按 15–25 的稳定随机价解锁。
 *
 * special 是「老师签名 / 合照 / 零食」这类线下奖励：不参与免费规则，
 * 价格写死，且每人每项只能兑换一次（唯一键在 point_events）。
 */
const CATALOG = {
  skin: [
    'neon',
    'matrix',
    'blood',
    'ocean',
    'violet',
    'amber',
    'ice',
    'sunset',
    'mono',
    'candy',
    'toxic',
    'crimson',
    'cobalt',
    'mint',
    'peach',
    'lavender',
    'sand',
    'navy',
    'rust',
    'neonpink',
    'aurora',
    'magma',
    'glacier',
    'forest',
    'volcano',
    'cyberlime',
    'rose',
    'bronze',
    'steel',
    'abyss',
    'tangerine',
    'acid',
    'sky',
    'plum',
    'emberglow',
    'teal',
    'coral',
    'olive',
    'ink',
    'prism',
    'sk-abyss-palace',
    'sk-dunhuang',
    'sk-aurora-veil',
    'sk-core-magma',
    'sk-bamboo-zen',
    'sk-orbital',
    'sk-steamworks',
    'sk-neo-tokyo',
    'sk-wasteland',
    'sk-glacier-facet',
    'sk-caravan',
    'sk-engraving',
    'sk-construct',
    'sk-stained-glass',
    'sk-slide',
    'sk-star-chart',
    'sk-dougong',
    'sk-letterpress',
    'sk-su-embroidery',
    'sk-quantum-lab',
    'sk-desktop',
  ],
  cursor: [
    'default',
    'crosshair',
    'cell',
    'text',
    'grab',
    'zoom',
    'ring',
    'thin',
    'notallowed',
    'pcross',
    'pcaret',
    'alias',
    'colresize',
    'rowresize',
    'nwse',
    'verticaltext',
    'nodrop',
    'zoomout',
    'ewresize',
    'parrow',
    'pboxgreen',
    'ptriyellow',
    'pstar2',
    'gargantua',
    'vacuum',
    'wisadel',
  ],
  trail: [
    'off',
    'pixel',
    'neon',
    'star',
    'ripple',
    'digital',
    'line',
    'snow',
    'comet',
    'bubble',
    'spark',
    'note',
    'hex',
    'ring2',
    'smoke',
    'orb',
    'rain',
    'firefly',
    'rune',
    'plus',
    'whitedot',
    'magsquare',
    'spiral',
    'bolt',
    'heart',
    'moon',
    'aura',
    'pixelbit',
    'wave',
    'prismdot',
  ],
  tutor: [
    'cat',
    'shiba',
    'fox',
    'panda',
    'rabbit',
    'penguin',
    'frog',
    'shark',
    'magical',
    'detective',
    'alien',
    'ghost',
    'idol',
    'wolf',
    'bear',
    'lion',
    'monkey',
    'koala',
    'pig',
    'sheep',
    'hamster',
    'pirate',
    'princess',
    'angel',
    'demon',
    'archer',
    'traveler',
  ],
};

const SPECIALS = [
  { id: 'signature', name: '老师签名', price: 100, icon: '✍️', note: '一张有签名的卡片，写上你的名字' },
  { id: 'photo', name: '和老师合照', price: 300, icon: '📷', note: '课间拍一张，留住这个学期' },
  { id: 'snack', name: '请老师吃零食', price: 500, icon: '🍪', note: '你请客，老师负责开心' },
  { id: 'qinshihuang', name: '和秦始皇拍照', price: 900, icon: '👑', note: '穿越两千年，和始皇帝合一张影——他站左边，你站右边，谁也不许动' },
];

CATALOG.special = SPECIALS.map((x) => x.id);

const FREE_COUNT = 6;

// 必须自己持有这个键：CATALOG['__proto__'] 会拿到 Object.prototype，
// 调用方再 .includes() 就是 500。任何登录学生都能用这个稳定打崩接口。
function own(category) {
  return Object.prototype.hasOwnProperty.call(CATALOG, category) ? CATALOG[category] : null;
}

function list(category) {
  return own(category);
}

function isFree(category, presetId) {
  // 特殊奖励一律不免费：它们不是外观预设，没有「前 6 个免费」这回事
  if (category === 'special') return false;
  // 洞窟飞天、桌面 Desktop、极光帷幕三大旗舰液态玻璃皮肤默认免费开放
  if (category === 'skin' && (presetId === 'sk-dunhuang' || presetId === 'sk-desktop' || presetId === 'sk-aurora-veil')) {
    return true;
  }
  // 吸尘器是免费整蛊外观：放在表尾，但任何人都能直接用
  if (category === 'cursor' && presetId === 'vacuum') return true;
  const ids = own(category);
  if (!ids) return false;
  const idx = ids.indexOf(presetId);
  return idx >= 0 && idx < FREE_COUNT;
}

function specialById(presetId) {
  return SPECIALS.find((x) => x.id === presetId) || null;
}

function all() {
  return Object.fromEntries(Object.entries(CATALOG).map(([k, v]) => [k, [...v]]));
}

const fxCatalog = require('./fx-catalog');

// 四个外观板块各自随机下线 25 个样式（学生端隐藏、教师端可见并标记「待上架」）；
// 全局皮肤前 3 个（洞窟飞天 / 桌面 Desktop / 极光帷幕）与各板块默认预设强制保留。
const PROTECTED_IDS = {
  skin: new Set(['sk-dunhuang', 'sk-desktop', 'sk-aurora-veil']),
  cursor: new Set(['default', 'vacuum']),
  trail: new Set(['off', 'pixel']),
  tutor: new Set(['cat']),
};

function seededRandomList(items, count, seedStart) {
  const arr = [...items];
  let s = seedStart >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr.slice(0, count);
}

const PENDING_LISTING = (() => {
  const out = {};
  const cats = ['skin', 'cursor', 'trail', 'tutor'];
  cats.forEach((cat, idx) => {
    const prot = PROTECTED_IDS[cat] || new Set();
    const pool = Array.from(new Set([...(CATALOG[cat] || []), ...(fxCatalog[cat] || [])]))
      .filter((id) => !prot.has(id));
    out[cat] = seededRandomList(pool, 25, 20261218 + idx * 7919);
  });
  return out;
})();

const PENDING_SET = Object.fromEntries(
  Object.entries(PENDING_LISTING).map(([k, v]) => [k, new Set(v)]),
);

function isPendingListing(category, presetId) {
  const set = Object.prototype.hasOwnProperty.call(PENDING_SET, category) ? PENDING_SET[category] : null;
  return Boolean(set && set.has(presetId));
}

module.exports = {
  CATALOG, FREE_COUNT, SPECIALS, PENDING_LISTING,
  list, isFree, isPendingListing, specialById, all,
};
