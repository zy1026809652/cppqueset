#!/usr/bin/env node
/**
 * link-drills.js —— 把「知识配套题」按模块关联到该模块的每一篇文章
 *
 * 规则：模块 M 的 4 道题 → M 的 7 篇文章全部关联这 4 道。
 * 这样每篇文章恰好 4 道题，且全部同模块，天然对口，
 * 不再靠「知识点族 + 章节距离」去猜相关性。
 *
 * 用法：
 *   node scripts/link-drills.js           只打印报告
 *   node scripts/link-drills.js --write   备份后写回
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DRILLS = path.join(ROOT, 'content', 'drills');
const MODULES = path.join(ROOT, 'content', 'knowledge', 'modules');
const WRITE = process.argv.includes('--write');

/* drill slug 第二段 → 模块 slug */
const PREFIX_TO_MODULE = {
  branch: 'branch',
  loop: 'loop',
  container: 'container',
  fn: 'function-recursion',
  algo: 'basic-algorithm',
  ds: 'data-structure',
  graphdp: 'graph-dp',
  fnd: 'foundation',
  stl: 'stl',
  sortd: 'sort-deep',
  diff: 'diff-twoptr',
  nt: 'number-theory',
  gd: 'graph-deep',
  dpd: 'dp-deep',
  dpa: 'dp-advanced',
  gs: 'graph-sort-extra',
  tc: 'tree-char',
  main: 'first-program',
};

const byModule = new Map();
for (const f of fs.readdirSync(DRILLS).filter((x) => x.endsWith('.json')).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(DRILLS, f), 'utf8'));
  const seg = String(j.slug).split('-');
  const key = seg[1];
  const mod = PREFIX_TO_MODULE[key];
  if (!mod) {
    console.warn(`跳过（未知前缀）：${j.slug}`);
    continue;
  }
  if (!byModule.has(mod)) byModule.set(mod, []);
  byModule.get(mod).push(j.slug);
}

let modules = 0;
let points = 0;
let changed = 0;
const report = [];
const backups = [];

for (const f of fs.readdirSync(MODULES).filter((x) => x.endsWith('.json')).sort()) {
  const file = path.join(MODULES, f);
  const raw = fs.readFileSync(file, 'utf8');
  const j = JSON.parse(raw);
  const drills = byModule.get(j.slug);
  if (!drills || !drills.length) {
    console.warn(`模块 ${j.slug} 没有配套题，保留原关联`);
    continue;
  }
  modules += 1;
  let dirty = false;
  for (const p of j.points || []) {
    points += 1;
    const before = (p.relatedLevelSlugs || []).join(',');
    p.relatedLevelSlugs = drills.slice();
    if (before !== p.relatedLevelSlugs.join(',')) {
      changed += 1;
      dirty = true;
    }
  }
  report.push(`${j.slug.padEnd(20)} ${String((j.points || []).length).padStart(2)} 篇 ← ${drills.length} 题  ${drills.join(' ')}`);
  if (dirty && WRITE) {
    backups.push({ file, raw });
    fs.writeFileSync(file, JSON.stringify(j, null, 2) + '\n', 'utf8');
  }
}

console.log(report.join('\n'));
console.log(`\n模块 ${modules} 个，文章 ${points} 篇，关联变动 ${changed} 篇。`);

if (WRITE && backups.length) {
  const dir = path.join(ROOT, 'backup', 'drill-links-' + new Date().toISOString().slice(0, 10));
  fs.mkdirSync(dir, { recursive: true });
  for (const b of backups) fs.writeFileSync(path.join(dir, path.basename(b.file)), b.raw, 'utf8');
  console.log(`已备份 ${backups.length} 个原文件到 ${dir}`);
}
if (!WRITE) console.log('（未写入，加 --write 生效）');
