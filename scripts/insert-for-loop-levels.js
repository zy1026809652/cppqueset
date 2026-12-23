/**
 * 把 3 个 for 循环巩固关卡接入主线：
 *   1. index.json 的 levels 数组在 08-recursion-fib.json 后插入 08a/08b/08c
 *   2. 所有 orderIndex ≥ 9 的主关 +3；关内第二题（parts，orderIndex ≥ 1009）+3000
 *   3. 09-sort-rank.json 的 unlockAfterSlug 从 recursion-fib 改为 for-stairs
 *
 * 幂等性：如果三个文件已接入（idempotent 标记存在则跳过）。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const IDX = path.join(ROOT, 'content/index.json');
const LV_DIR = path.join(ROOT, 'content/levels');
const PART_DIR = path.join(LV_DIR, 'parts');
const MARK = path.join(LV_DIR, '.for-loop-inserted');

const NEW = ['08a-for-greet.json', '08b-for-sumk.json', '08c-for-stairs.json'];

if (fs.existsSync(MARK)) {
  console.log('already inserted, skip');
  process.exit(0);
}

/* ---- 1. index.json 插入文件名 ---- */
const idx = JSON.parse(fs.readFileSync(IDX, 'utf8'));
const at = idx.levels.indexOf('08-recursion-fib.json');
if (at < 0) throw new Error('index.json 里找不到 08-recursion-fib.json');
idx.levels.splice(at + 1, 0, ...NEW);
fs.writeFileSync(IDX, JSON.stringify(idx, null, 2) + '\n');

/* ---- 2. 主关 orderIndex 重排 ---- */
let bumped = 0;
for (const f of fs.readdirSync(LV_DIR)) {
  if (!f.endsWith('.json')) continue;
  const fp = path.join(LV_DIR, f);
  const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
  if (typeof j.orderIndex === 'number' && j.orderIndex >= 9 && !NEW.includes(f)) {
    j.orderIndex += 3;
    fs.writeFileSync(fp, JSON.stringify(j, null, 1) + '\n');
    bumped += 1;
  }
}

/* ---- 3. 关内第二题（parts）同步 +3000 ---- */
let partBumped = 0;
for (const f of fs.readdirSync(PART_DIR)) {
  if (!f.endsWith('.json')) continue;
  const fp = path.join(PART_DIR, f);
  const j = JSON.parse(fs.readFileSync(fp, 'utf8'));
  if (typeof j.orderIndex === 'number' && j.orderIndex >= 1009) {
    j.orderIndex += 3000;
    fs.writeFileSync(fp, JSON.stringify(j, null, 1) + '\n');
    partBumped += 1;
  }
}

/* ---- 4. 原 09 的解锁链改指向 for-stairs ---- */
const ninePath = path.join(LV_DIR, '09-sort-rank.json');
const nine = JSON.parse(fs.readFileSync(ninePath, 'utf8'));
if (nine.unlockAfterSlug === 'recursion-fib') {
  nine.unlockAfterSlug = 'for-stairs';
  fs.writeFileSync(ninePath, JSON.stringify(nine, null, 1) + '\n');
}

fs.writeFileSync(MARK, new Date().toISOString() + '\n');
console.log(`inserted 3 levels | main orderIndex bumped: ${bumped} | parts bumped: ${partBumped}`);
console.log('09-sort-rank unlockAfter ->', 'for-stairs');
