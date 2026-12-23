/**
 * 下架三类（cursor/trail/tutor）中所有「付费价 < 20」的款式。
 * 保留：每类前 6 套免费款 + cursor 的 vacuum（免费特例）+ gargantua（200 分明码价）。
 * 跨行条目（cursor 的自定义 SVG 光标第二行 v: 'url(...)'）要连着删到闭合。
 * 幂等：再次运行会得到「无待删」。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const CAT = path.join(ROOT, 'src/lib/custom-catalog.js');
const CST = path.join(ROOT, 'public/js/customize.js');
const DRY = process.argv.includes('--dry');

const priceOf = (cat, id) => {
  if (cat === 'cursor' && id === 'gargantua') return 200;
  const h = crypto.createHash('sha1').update(`${cat}:${id}`).digest();
  return 15 + (h.readUInt16BE(0) % 11);
};

const catSrc = fs.readFileSync(CAT, 'utf8');
const grab = (cat) => {
  const m = new RegExp(`${cat}: \\[([\\s\\S]*?)\\]`).exec(catSrc);
  return m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '').replace(/'/g, '')).filter(Boolean);
};
const cats = { cursor: grab('cursor'), trail: grab('trail'), tutor: grab('tutor') };

const plan = {};
for (const [cat, ids] of Object.entries(cats)) {
  const keep = ids.filter((id, i) => {
    const free = i < 6 || (cat === 'cursor' && id === 'vacuum');
    return free || priceOf(cat, id) >= 20;
  });
  plan[cat] = { keep, drop: ids.filter((x) => !keep.includes(x)) };
  console.log(`[${cat}] ${ids.length} → 保留 ${keep.length}，下架 ${plan[cat].drop.length}：${plan[cat].drop.join(', ') || '(无)'}`);
}
if (DRY) { console.log('--dry only'); process.exit(0); }

/* 1. catalog 数组重写为保留集 */
let cat = catSrc;
for (const [name, p] of Object.entries(plan)) {
  const lines = [];
  for (let i = 0; i < p.keep.length; i += 5) {
    lines.push('    ' + p.keep.slice(i, i + 5).map((s) => `'${s}'`).join(',') + (i + 5 < p.keep.length ? ',' : '],'));
  }
  const re = new RegExp(`(${name}: \\[)([\\s\\S]*?)(\\],)`);
  cat = cat.replace(re, `$1\n${lines.join('\n')}`);
}
fs.writeFileSync(CAT, cat);

/* 2. customize.js 删条目（跨行安全） */
const crescent = fs.readFileSync(CST, 'utf8').split('\n');
let removed = 0;
for (const [arr, catName] of [['CURSORS', 'cursor'], ['TRAILS', 'trail'], ['TUTORS', 'tutor']]) {
  const start = crescent.findIndex((l) => l.startsWith(`const ${arr} = [`));
  let end = start;
  while (end < crescent.length && !crescent[end].trimEnd().endsWith('];')) end += 1;
  const drops = plan[catName].drop;
  for (let i = end; i >= start; i -= 1) {
    const hit = drops.find((id) => crescent[i].includes(`id: '${id}'`));
    if (!hit) continue;
    /* 先判断被删行是否自闭合（单行条目以 , 或 } 结尾）；
       跨行条目（首行不以 , / } 结尾）要继续删到闭合行，否则会留下孤儿续行。 */
    const closed = /[,}]\s*$/.test(crescent[i]);
    crescent.splice(i, 1);
    let j = i;
    while (!closed && j < crescent.length) {
      const t = crescent[j].trimEnd();
      crescent.splice(j, 1);
      if (t.endsWith('},') || t.endsWith('}')) break;
    }
    removed += 1;
  }
}
fs.writeFileSync(CST, crescent.join('\n'));
console.log(`customize.js 删除条目行: ${removed}`);
