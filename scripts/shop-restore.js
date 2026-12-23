/**
 * 一次性恢复 + 删条目（shop-cull.js 不幂等，这个脚本基于字面目标清单，可重复执行）：
 *   1. custom-catalog.js 恢复到目标状态：
 *      原始 44/40/40 - 第一轮下架（cursor 9 / trail 5 / tutor 6）= 35/35/34
 *   2. customize.js 三个数组删除第一轮下架的 20 个条目行
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

/* ---- 目标状态：原始目录 - 第一轮下架清单 ---- */
const CATALOG_TARGET = {
  cursor: ['default','crosshair','cell','text','grab','zoom','pixel','dot','ring','thin',
    'progress','notallowed','copy','move','help','pbox','pcaret','pstar','pdiamond','alias',
    'colresize','rowresize','nwse','verticaltext','nodrop','grabbing','zoomout','context','ewresize','nsresize',
    'parrow','pcrossred','pboxgreen','ptriyellow','pstar2','gargantua','vacuum','wisadel','poop'],
  trail: ['off','pixel','neon','star','ripple','digital','line','ember','snow','comet',
    'bubble','spark','leaf','note','cross','hex','ring2','arrow','smoke','glitch',
    'orb','rain','firefly','rune','plus','whitedot','magsquare','spiral','bolt','heart',
    'moon','aura','pixelbit','wave','prismdot'],
  tutor: ['cat','shiba','fox','panda','rabbit','penguin','frog','owl','shark','dino',
    'mecha','ninja','magical','samurai','detective','wizard','alien','ghost','robot','idol',
    'wolf','bear','tiger','lion','monkey','koala','pig','sheep','hamster','pirate',
    'princess','angel','demon','archer','traveler'],
};
const DROP = {
  cursor: ['allscroll','grabbing','context','nsresize','pcrossred','pcircleblue','phex','pgear','poop'],
  trail: ['petal','cyanring','star2','glitch2','smokegray'],
  tutor: ['tiger','unicorn','knight','vampire','swordsman','alchemist'],
};

/* ---- 1. custom-catalog.js：三类数组重写为目标清单 ---- */
const catFile = path.join(ROOT, 'src/lib/custom-catalog.js');
let cat = fs.readFileSync(catFile, 'utf8');
for (const [catName, ids] of Object.entries(CATALOG_TARGET)) {
  const lines = [];
  for (let i = 0; i < ids.length; i += 5) {
    lines.push('    ' + ids.slice(i, i + 5).map((s) => `'${s}'`).join(',') + (i + 5 < ids.length ? ',' : '],'));
  }
  const re = new RegExp(`(${catName}: \\[)([\\s\\S]*?)(\\],)`);
  if (!re.test(cat)) throw new Error(`catalog 块找不到：${catName}`);
  cat = cat.replace(re, `$1\n${lines.join('\n')}`);
}
fs.writeFileSync(catFile, cat);

/* ---- 2. customize.js：三个数组块里删掉下架条目 ---- */
const custFile = path.join(ROOT, 'public/js/customize.js');
const lines = fs.readFileSync(custFile, 'utf8').split('\n');
let removed = 0;
for (const [arrName, catName] of [['CURSORS', 'cursor'], ['TRAILS', 'trail'], ['TUTORS', 'tutor']]) {
  const start = lines.findIndex((l) => l.startsWith(`const ${arrName} = [`));
  if (start < 0) throw new Error(`customize.js 找不到数组 ${arrName}`);
  let end = start;
  while (end < lines.length && !lines[end].trimEnd().endsWith('];')) end += 1;
  if (end >= lines.length) throw new Error(`customize.js 数组 ${arrName} 没有闭合 ];`);
  for (let i = end; i >= start; i -= 1) {
    const hit = DROP[catName].find((id) => lines[i].includes(`id: '${id}'`));
    if (!hit) continue;
    /* 条目可能是跨行对象（如 cursor 的自定义 SVG 光标有 v: 'url(...)' 续行）。
       只删 id 行会把续行留下成孤儿，整个数组语法崩掉、页面卡在启动占位。
       所以删 id 行后，要继续删到行尾闭合（}, 或 }）为止。 */
    let j = i;
    lines.splice(j, 1);
    while (j < end + 2) {
      const t = (lines[j] || '').trimEnd();
      const closed = t.endsWith('},') || t.endsWith('}');
      lines.splice(j, 1);
      if (closed) break;
      j += 1;
    }
    removed += 1;
  }
}
fs.writeFileSync(custFile, lines.join('\n'));

console.log('catalog restored:', JSON.stringify(Object.fromEntries(Object.entries(CATALOG_TARGET).map(([k, v]) => [k, v.length]))));
console.log('customize.js removed lines:', removed);
