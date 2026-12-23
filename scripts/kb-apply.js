#!/usr/bin/env node
/**
 * kb-apply.js —— 把「例题 + 笔记」补丁写入知识库源文件
 *
 * 用法：
 *   node scripts/kb-apply.js patch.json
 *
 * 补丁格式（只写 point slug，模块自动定位）：
 *   {
 *     "points": {
 *       "why-main": {
 *         "examples": [{ "tag": "输出", "q": "题干", "a": "讲解 + ```cpp 代码```" }, ... 共 4 条],
 *         "notes": ["规则 1", ... 至少 15 条]
 *       }
 *     }
 *   }
 *
 * 为什么要这个脚本：126 篇要补同样的结构，如果每个子代理自己写读写逻辑，
 * 很容易把 storyMd 里的转义或字段顺序弄坏。这里统一做校验 + 回写，
 * 任何一条不合格就整份拒绝，绝不写半成品。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'content', 'knowledge', 'modules');

const MIN_EXAMPLES = 4;
const MIN_NOTES = 15;

function fail(msg) {
  console.error('✗ ' + msg);
  process.exit(1);
}

const arg = process.argv[2];
if (!arg) fail('用法：node scripts/kb-apply.js patch.json');

const patch = JSON.parse(fs.readFileSync(arg, 'utf8'));
const points = patch.points || patch;
if (!points || typeof points !== 'object' || Array.isArray(points)) fail('补丁里没有 points 对象');

const slugs = Object.keys(points);
if (!slugs.length) fail('补丁是空的');

// 建立 slug → 文件 的索引
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));
const docCache = new Map();
const where = new Map();
for (const f of files) {
  const full = path.join(DIR, f);
  const doc = JSON.parse(fs.readFileSync(full, 'utf8'));
  docCache.set(full, doc);
  for (const p of doc.points || []) where.set(p.slug, { file: full, doc, point: p });
}

const problems = [];
const written = new Map();

for (const slug of slugs) {
  const hit = where.get(slug);
  if (!hit) { problems.push(`${slug}: 找不到这个知识点`); continue; }

  const { examples, notes } = points[slug] || {};
  if (!Array.isArray(examples) || examples.length !== MIN_EXAMPLES) {
    problems.push(`${slug}: examples 必须正好 ${MIN_EXAMPLES} 条（现在是 ${Array.isArray(examples) ? examples.length : '非数组'}）`);
    continue;
  }
  const badEx = examples.findIndex((e) => !e || typeof e.q !== 'string' || typeof e.a !== 'string'
    || e.q.trim().length < 12 || e.a.trim().length < 60);
  if (badEx >= 0) { problems.push(`${slug}: 第 ${badEx + 1} 条例题的 q/a 太短或类型不对`); continue; }

  if (!Array.isArray(notes) || notes.length < MIN_NOTES) {
    problems.push(`${slug}: notes 至少 ${MIN_NOTES} 条（现在是 ${Array.isArray(notes) ? notes.length : '非数组'}）`);
    continue;
  }
  const badNote = notes.findIndex((n) => typeof n !== 'string' || n.trim().length < 8 || n.trim().length > 140);
  if (badNote >= 0) { problems.push(`${slug}: 第 ${badNote + 1} 条笔记长度不合适（要求 8–140 字）`); continue; }
  const norm = notes.map((n) => n.trim());
  if (new Set(norm).size !== norm.length) { problems.push(`${slug}: 笔记有重复条目`); continue; }

  hit.point.examples = examples.map((e) => ({
    tag: String(e.tag || '').trim(),
    q: String(e.q).trim(),
    a: String(e.a).trim(),
  }));
  hit.point.notes = norm;
  written.set(hit.file, hit.doc);
}

if (problems.length) {
  console.error(`✗ 有 ${problems.length} 个知识点不合格，整份补丁已拒绝：`);
  problems.forEach((p) => console.error('  - ' + p));
  process.exit(1);
}

for (const [file, doc] of written) {
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n', 'utf8');
}

console.log(`✓ 写入 ${written.size} 个模块，共 ${slugs.length} 篇：${slugs.join(', ')}`);
