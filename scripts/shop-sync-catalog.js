/**
 * 从 customize.js（目标状态）反推三类 id 清单，重写 custom-catalog.js 的三个数组。
 * customize.js 的 CURSORS/TRAILS/TUTORS 已是第一轮下架后的目标状态（35/35/34）。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const catFile = path.join(ROOT, 'src/lib/custom-catalog.js');
const custFile = path.join(ROOT, 'public/js/customize.js');

const lines = fs.readFileSync(custFile, 'utf8').split('\n');
const grabIds = (arrName) => {
  const start = lines.findIndex((l) => l.startsWith(`const ${arrName} = [`));
  if (start < 0) throw new Error(`customize.js 找不到 ${arrName}`);
  let end = start;
  while (end < lines.length && !lines[end].trimEnd().endsWith('];')) end += 1;
  const ids = [];
  for (let i = start; i <= end; i += 1) {
    const m = /id: '([^']+)'/.exec(lines[i]);
    if (m) ids.push(m[1]);
  }
  return ids;
};

const target = {
  cursor: grabIds('CURSORS'),
  trail: grabIds('TRAILS'),
  tutor: grabIds('TUTORS'),
};
console.log('target from customize.js:', JSON.stringify(Object.fromEntries(Object.entries(target).map(([k, v]) => [k, v.length]))));

let cat = fs.readFileSync(catFile, 'utf8');
for (const [catName, ids] of Object.entries(target)) {
  const out = [];
  for (let i = 0; i < ids.length; i += 5) {
    out.push('    ' + ids.slice(i, i + 5).map((s) => `'${s}'`).join(',') + (i + 5 < ids.length ? ',' : '],'));
  }
  const re = new RegExp(`(${catName}: \\[)([\\s\\S]*?)(\\],)`);
  if (!re.test(cat)) throw new Error(`catalog 块找不到：${catName}`);
  cat = cat.replace(re, `$1\n${out.join('\n')}`);
}
fs.writeFileSync(catFile, cat);
console.log('catalog rewritten to match customize.js');
