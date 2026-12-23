/**
 * scripts/gesp/audit-scope.js —— 课程合规审计（不超纲 / 难度接近）
 *
 * 检查两件事：
 *   1. 一关 5 题，每道题的 scopeLevel（解法所需最低 GESP 级别）≤ 这一关的级别
 *   2. 同一关 5 题的 difficulty 极差 ≤ 1
 *
 * 用法：node scripts/gesp/audit-scope.js [--strict]
 *   --strict 时，只要有 1 条违规就以退出码 1 结束（可挂 CI）
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const LEVELS = path.join(ROOT, 'content', 'levels');
const PARTS = path.join(ROOT, 'content', 'levels', 'parts');
const SCOPE = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'gesp-scope.json'), 'utf8'));

const read = (dir, f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));

/* 主关 */
const mains = [];
for (const f of fs.readdirSync(LEVELS)) {
  if (!f.endsWith('.json')) continue;
  const j = read(LEVELS, f);
  if (j.slug && j.orderIndex && !j.parentLevelId) mains.push(j);
}
mains.sort((a, b) => a.orderIndex - b.orderIndex);

/* 分题按 parent 归组 */
const partsOf = new Map();
for (const f of fs.readdirSync(PARTS)) {
  if (!f.endsWith('.json')) continue;
  const p = read(PARTS, f);
  if (!p.parentSlug) continue;
  if (!partsOf.has(p.parentSlug)) partsOf.set(p.parentSlug, []);
  partsOf.get(p.parentSlug).push(p);
}
for (const arr of partsOf.values()) arr.sort((a, b) => (a.partNo || 0) - (b.partNo || 0));

const problems = [];
for (const m of mains) {
  const list = [{ ...m, _kind: 'main' }, ...(partsOf.get(m.slug) || []).map((p) => ({ ...p, _kind: 'part' }))];
  problems.push({ level: m, list });
}

/* 审计 */
const over = [];      // 超纲
const uneven = [];    // 同关难度差 > 1
const missing = [];   // 不足 5 题
let totalProblems = 0;
let authoredSkipped = 0;

for (const { level, list } of problems) {
  const grade = (SCOPE[level.slug] && SCOPE[level.slug].grade) || level.grade || 1;
  if (list.length !== 5) missing.push({ slug: level.slug, n: list.length });

  const diffs = [];
  for (const p of list) {
    totalProblems += 1;
    diffs.push(Number(p.difficulty) || 1);
    if (p.scopeLevel == null) { authoredSkipped += 1; continue; }
    if (p.scopeLevel > grade) {
      over.push({ level: level.slug, grade, problem: p.slug, scope: p.scopeLevel, type: p.typeId });
    }
  }
  const spread = Math.max(...diffs) - Math.min(...diffs);
  if (spread > 1) uneven.push({ level: level.slug, grade, diffs, spread });
}

const byGrade = {};
for (const { level } of problems) {
  const g = (SCOPE[level.slug] && SCOPE[level.slug].grade) || 1;
  byGrade[g] = (byGrade[g] || 0) + 1;
}

console.log('课程关卡', mains.length, '题目', totalProblems, '（手写题未标级别', authoredSkipped, '道，只参与难度检查）');
console.log('按级别:', JSON.stringify(byGrade));
console.log('超纲:', over.length);
over.slice(0, 12).forEach((x) => console.log('  ✗', x.level, `(G${x.grade})`, '←', x.problem, `scope G${x.scope}`, x.type));
console.log('同关难度极差 > 1:', uneven.length);
uneven.slice(0, 12).forEach((x) => console.log('  ~', x.level, `(G${x.grade})`, 'diffs', x.diffs.join('/'), 'spread', x.spread));
console.log('不足 5 题:', missing.length);
missing.slice(0, 8).forEach((x) => console.log('  -', x.slug, x.n, '题'));

if (process.argv.includes('--strict') && (over.length || uneven.length || missing.length)) process.exit(1);
