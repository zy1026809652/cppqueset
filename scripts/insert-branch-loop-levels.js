/**
 * 再插入 3 关（多分支 + 单层循环），接在 08c-for-stairs 之后：
 *   08d-branch-season（多分支：季节判断）  orderIndex 12
 *   08e-loop-table   （单层循环：口诀行）  orderIndex 13
 *   08f-loop-countdown（单层循环：倒数）  orderIndex 14
 * 原 09-sort-rank 及之后的主关 orderIndex +3（≥12），unlockAfter 改指 for-countdown。
 * parts 无 orderIndex 字段（bootstrap 按主关号计算），无需处理。
 * 幂等：MARK 文件存在则跳过。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const IDX = path.join(ROOT, 'content/index.json');
const LV_DIR = path.join(ROOT, 'content/levels');
const MARK = path.join(LV_DIR, '.branch-loop-inserted');

const NEW = ['08d-branch-season.json', '08e-loop-table.json', '08f-loop-countdown.json'];

if (fs.existsSync(MARK)) { console.log('already inserted, skip'); process.exit(0); }

/* ---- 1. index.json 插入 ---- */
const idx = JSON.parse(fs.readFileSync(IDX, 'utf8'));
const at = idx.levels.indexOf('08c-for-stairs.json');
if (at < 0) throw new Error('index.json 里找不到 08c-for-stairs.json');
idx.levels.splice(at + 1, 0, ...NEW);
fs.writeFileSync(IDX, JSON.stringify(idx, null, 2) + '\n');

/* ---- 2. 主关 orderIndex ≥ 12 的 +3 ---- */
let bumped = 0;
for (const f of fs.readdirSync(LV_DIR)) {
  if (!f.endsWith('.json') || NEW.includes(f)) continue;
  const fp = path.join(LV_DIR, f);
  const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
  if (typeof j.orderIndex === 'number' && j.orderIndex >= 12) {
    j.orderIndex += 3;
    fs.writeFileSync(fp, JSON.stringify(j, null, 1) + '\n');
    bumped += 1;
  }
}

/* ---- 3. 09-sort-rank 解锁链改指倒数关 ---- */
const ninePath = path.join(LV_DIR, '09-sort-rank.json');
const nine = JSON.parse(fs.readFileSync(ninePath, 'utf8'));
if (nine.unlockAfterSlug === 'for-stairs') {
  nine.unlockAfterSlug = 'loop-countdown';
  fs.writeFileSync(ninePath, JSON.stringify(nine, null, 1) + '\n');
}

fs.writeFileSync(MARK, new Date().toISOString() + '\n');
console.log(`inserted 3 levels | orderIndex bumped: ${bumped} | 09 unlockAfter -> loop-countdown`);
