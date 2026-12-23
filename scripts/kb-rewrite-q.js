#!/usr/bin/env node
/**
 * kb-rewrite-q.js —— 只改例题的「题面」，其余字段一个字都不动
 *
 * 用法：node scripts/kb-rewrite-q.js patch.json
 *
 * 补丁格式：
 *   {
 *     "points": {
 *       "<point slug>": {
 *         "examples": [
 *           { "tag": "模板", "q": "新的题面（Markdown）" },
 *           ... 可以只写其中几条，按 tag 对齐；没写到的保持原样
 *         ]
 *       }
 *     }
 *   }
 *
 * 为什么要单独一个脚本：题面重写要碰 504 条例题，如果让子代理自己读写 JSON，
 * 很容易顺手把讲解 a、storyMd 或者字段顺序改坏。这里统一「只替换 q」，
 * 并且在写入前把题面规则检查一遍，不合格整份拒绝，绝不写半成品。
 *
 * 题面规则（与 docs/kb-question-brief.md 一致）：
 *   · 第一行必须是 **题型｜一句话题目**（题型 ∈ 模板/边界/找错/变形）
 *   · 必须写清 **输入** 与 **输出**（没有输入就写「没有输入」）
 *   · 模板 / 变形：必须给 **样例输入** + **样例输出**
 *   · 边界 / 找错：禁止给样例输出（会泄题），必须以 **问** 明确要学生做什么
 *   · 必须有 **问**：这一题到底要学生回答什么
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'content', 'knowledge', 'modules');
const TAGS = ['模板', '边界', '找错', '变形'];
/** 历史数据里有「模板题」这种带后缀的写法，统一去掉再比 */
const normTag = (t) => String(t || '').replace(/题$/, '');

function fail(msg) {
  console.error('✗ ' + msg);
  process.exit(1);
}

function checkQuestion(q, tag, where) {
  const errs = [];
  if (typeof q !== 'string' || !q.trim()) return ['题面是空的'];
  const text = q.trim();
  const head = text.split('\n')[0].trim();
  if (!/^\*\*[^*]{2,60}\*\*$/.test(head)) errs.push('第一行必须是 **题型｜一句话题目**，现在是：' + head.slice(0, 30));
  else if (!TAGS.some((t) => head.includes(t))) errs.push('第一行要带题型（模板/边界/找错/变形）');
  if (!/\*\*输入\*\*/.test(text) && !/没有输入|无输入|不需要输入/.test(text)) errs.push('没有写 **输入**（没有输入也要明说）');
  if (!/\*\*输出\*\*/.test(text) && !/没有输出|不需要输出/.test(text)) errs.push('没有写 **输出**');
  if (!/\*\*问\*\*/.test(text) && !/^\s*问[:：]/m.test(text)) errs.push('没有写 **问**（这一题要学生做什么）');
  const hasSampleIn = /\*\*样例输入\*\*/.test(text);
  const hasSampleOut = /\*\*样例输出\*\*/.test(text);
  if (tag === '模板' || tag === '变形') {
    if (!hasSampleIn) errs.push('模板/变形题必须给 **样例输入**');
    if (!hasSampleOut) errs.push('模板/变形题必须给 **样例输出**');
  } else {
    if (hasSampleOut) errs.push('边界/找错题不能给样例输出（会把答案漏出来）');
    // 题目问的是「这段程序」，代码必须在题面里，学生看不到代码就没法做题
    if (!/```cpp[\s\S]*?```/.test(text)) errs.push('边界/找错题必须把那段代码放进题面的 ```cpp 块里');
  }
  if (text.length > 1400) errs.push('题面太长（' + text.length + ' 字），超过 1400');
  return errs.map((e) => where + '：' + e);
}

const arg = process.argv[2];
if (!arg) fail('用法：node scripts/kb-rewrite-q.js patch.json');
const patch = JSON.parse(fs.readFileSync(arg, 'utf8'));
const points = patch.points || patch;
if (!points || typeof points !== 'object' || Array.isArray(points)) fail('补丁里没有 points 对象');

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));
const docs = new Map();
const where = new Map();
for (const f of files) {
  const doc = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  docs.set(f, doc);
  for (const p of doc.points || []) where.set(p.slug, f);
}

const problems = [];
let willWrite = 0;
for (const [slug, body] of Object.entries(points)) {
  const f = where.get(slug);
  if (!f) { problems.push(`找不到知识点 ${slug}`); continue; }
  const doc = docs.get(f);
  const point = doc.points.find((p) => p.slug === slug);
  const list = Array.isArray(body.examples) ? body.examples : [];
  if (!list.length) { problems.push(`${slug}：没有 examples`); continue; }
  for (const item of list) {
    const tag = normTag(item.tag);
    if (!TAGS.includes(tag)) { problems.push(`${slug}：tag 必须是 ${TAGS.join('/')}，现在是 ${item.tag}`); continue; }
    const target = point.examples.find((e) => normTag(e.tag) === tag);
    if (!target) { problems.push(`${slug}：没有 tag 为「${tag}」的例题`); continue; }
    problems.push(...checkQuestion(item.q, tag, `${slug}/${tag}`));
    willWrite += 1;
  }
}

if (problems.length) {
  console.error(`✗ 共 ${problems.length} 处不合格，整份拒绝：`);
  problems.slice(0, 40).forEach((p) => console.error('  - ' + p));
  process.exit(1);
}

let changed = 0;
for (const [slug, body] of Object.entries(points)) {
  const f = where.get(slug);
  const doc = docs.get(f);
  const point = doc.points.find((p) => p.slug === slug);
  for (const item of body.examples) {
    const target = point.examples.find((e) => normTag(e.tag) === normTag(item.tag));
    if (target.q !== item.q) { target.q = item.q; changed += 1; }
  }
  fs.writeFileSync(path.join(DIR, f), JSON.stringify(doc, null, 2) + '\n', 'utf8');
}

console.log(`✓ 已重写 ${willWrite} 道题面（其中 ${changed} 条内容有变化），讲解 a 与其它字段未动`);
