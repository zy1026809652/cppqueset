/**
 * 商城瘦身：把「鼠标样式 / 鼠标遗留渐消 / 零号外表」三类中
 * 定价低于 20 分的付费款式各下架一半（免费前 6 套与特殊款不动）。
 *
 * 价格算法与 src/db/queries/points.js 的 priceOf 保持一致：
 *   15 + sha1(`${category}:${presetId}`) 前两字节 % 11  →  15~25
 *
 * 用法：
 *   node scripts/shop-cull.js --dry   只打印清单
 *   node scripts/shop-cull.js         实际写入 custom-catalog.js 与 customize.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_FILE = path.join(ROOT, 'src/lib/custom-catalog.js');
const CUSTOMIZE_FILE = path.join(ROOT, 'public/js/customize.js');
const DRY = process.argv.includes('--dry');

/* 价格算法与 src/db/queries/points.js 的 priceOf 保持一致：
   15 + sha1(`${category}:${presetId}`) 前两字节 % 11  →  15~25；
   gargantua 是 200 分明码标价（FIXED_PRICES），必须照抄，否则会被误判成低价款 */
const priceOf = (category, presetId) => {
  if (category === 'cursor' && presetId === 'gargantua') return 200;
  const h = crypto.createHash('sha1').update(`${category}:${presetId}`).digest();
  return 15 + (h.readUInt16BE(0) % 11);
};

/* ---- 1. 从后端目录取三类 id（保持目录顺序）---- */
const catSrc = fs.readFileSync(CATALOG_FILE, 'utf8');
const grab = (cat) => {
  const m = new RegExp(`${cat}: \\[([\\s\\S]*?)\\]`).exec(catSrc);
  return m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '').replace(/'/g, '')).filter(Boolean);
};
const cats = { cursor: grab('cursor'), trail: grab('trail'), tutor: grab('tutor') };

/* ---- 2. 找出付费价 <20 的款式，各删一半（删靠后的，保前半）---- */
const FREE = 6;
const plan = {};
for (const [cat, ids] of Object.entries(cats)) {
  const paid = ids
    .map((id, idx) => ({ id, idx, price: priceOf(cat, id), free: idx < FREE || (cat === 'cursor' && id === 'vacuum') }))
    .filter((x) => !x.free && x.price < 20);
  const dropCount = Math.floor(paid.length / 2);
  plan[cat] = {
    total: ids.length,
    cheap: paid.length,
    keep: paid.slice(0, paid.length - dropCount).map((x) => x.id),
    drop: paid.slice(paid.length - dropCount).map((x) => ({ id: x.id, price: x.price })),
  };
}

for (const [cat, p] of Object.entries(plan)) {
  console.log(`\n[${cat}] 共 ${p.total} 套，付费低价(<20) ${p.cheap} 套 → 下架 ${p.drop.length} 套`);
  console.log('  下架:', p.drop.map((x) => `${x.id}(${x.price}分)`).join(', ') || '(无)');
  console.log('  保留:', p.keep.join(', ') || '(无)');
}

if (DRY) { console.log('\n--dry：未写入文件'); process.exit(0); }

/* ---- 3. 重写 custom-catalog.js 的三类数组 ---- */
let out = catSrc;
for (const [cat, p] of Object.entries(plan)) {
  const keepIds = cats[cat].filter((id) => !p.drop.some((x) => x.id === id));
  const lines = [];
  for (let i = 0; i < keepIds.length; i += 5) {
    lines.push('    ' + keepIds.slice(i, i + 5).map((s) => `'${s}'`).join(',') + (i + 5 < keepIds.length ? ',' : '],'));
  }
  const re = new RegExp(`(${cat}: \\[)([\\s\\S]*?)(\\],)`);
  out = out.replace(re, `$1\n${lines.join('\n')}`);
}
fs.writeFileSync(CATALOG_FILE, out);

/* ---- 4. customize.js：按数组块删掉对应条目行 ---- */
let cust = fs.readFileSync(CUSTOMIZE_FILE, 'utf8');
const custLines = cust.split('\n');
const blockRange = (name) => {
  const start = custLines.findIndex((l) => l.startsWith(`const ${name} = [`));
  let end = start;
  while (end < custLines.length && !custLines[end].includes('];')) end += 1;
  return [start, end];
};
let removed = 0;
for (const [name, [cat, p]] of [['CURSORS', ['cursor', plan.cursor]], ['TRAILS', ['trail', plan.trail]], ['TUTORS', ['tutor', plan.tutor]]].entries()) {
  const [start, end] = blockRange(name);
  for (let i = end; i >= start; i -= 1) {
    const hit = p.drop.find((x) => custLines[i].includes(`id: '${x.id}'`));
    if (hit) { custLines.splice(i, 1); removed += 1; }
  }
}
fs.writeFileSync(CUSTOMIZE_FILE, custLines.join('\n'));
console.log(`\ncustomize.js removed lines: ${removed}`);
console.log('catalog/customize 已更新。语法检查：node --check 两个文件。');
