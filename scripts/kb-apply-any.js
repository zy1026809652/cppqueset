#!/usr/bin/env node
/**
 * kb-apply-any.js —— 给任意一篇文章补「四道例题 + 考场笔记」
 *
 * 和 kb-apply.js 的区别：kb-apply.js 只认 content/knowledge/modules，
 * 这里 modules 和 angles（换个讲法）都能写 —— angles 里那 7 篇以前被漏掉了。
 *
 * 用法：node scripts/kb-apply-any.js patch.json
 * 补丁：{ "points": { "<slug>": { "examples": [...4 条], "notes": [...≥15 条] } } }
 *
 * 写入前会检查：
 *   · 正好 4 条例题，tag ∈ 模板/边界/找错/变形
 *   · 题面符合 docs/kb-question-brief.md 的结构（标题 / 输入 / 输出 / 问 / 样例）
 *   · 讲解 a 里有代码块和文字
 *   · 笔记 ≥15 条、单条 8~140 字、不重复
 * 任何一条不合格，整份补丁拒绝，绝不写半成品。
 */
const fs = require('fs');
const path = require('path');
const { loadAll, save, indexBySlug } = require('./kb-sources');

const TAGS = ['模板', '边界', '找错', '变形'];
const normTag = (t) => String(t || '').replace(/题$/, '');
const MIN_NOTES = 15;

function fail(msg) {
  console.error('✗ ' + msg);
  process.exit(1);
}

function checkQuestion(q, tag) {
  const errs = [];
  const text = String(q || '').trim();
  if (!text) return ['题面是空的'];
  const head = text.split('\n')[0].trim();
  if (!/^\*\*[^*]{2,60}\*\*$/.test(head)) errs.push('首行不是 **题型｜题目**');
  else if (!TAGS.some((t) => head.includes(t))) errs.push('首行没带题型');
  if (!/\*\*输入\*\*/.test(text) && !/没有输入|无输入|不需要输入/.test(text)) errs.push('缺 **输入**');
  if (!/\*\*输出\*\*/.test(text) && !/没有输出|不需要输出/.test(text)) errs.push('缺 **输出**');
  if (!/\*\*问\*\*/.test(text) && !/^\s*问[:：]/m.test(text)) errs.push('缺 **问**');
  const hasIn = /\*\*样例输入\*\*/.test(text);
  const hasOut = /\*\*样例输出\*\*/.test(text);
  if (tag === '模板' || tag === '变形') {
    if (!hasIn) errs.push('缺 **样例输入**');
    if (!hasOut) errs.push('缺 **样例输出**');
  } else {
    if (hasOut) errs.push('边界/找错题不能给样例输出');
    if (!/```cpp[\s\S]*?```/.test(text)) errs.push('题面里没有 ```cpp 代码块');
  }
  if (text.length > 1400) errs.push('题面超过 1400 字');
  return errs;
}

const arg = process.argv[2];
if (!arg) fail('用法：node scripts/kb-apply-any.js patch.json');
const patch = JSON.parse(fs.readFileSync(arg, 'utf8'));
const points = patch.points || patch;
if (!points || typeof points !== 'object' || Array.isArray(points)) fail('补丁里没有 points 对象');

const sources = loadAll();
const index = indexBySlug(sources);
const problems = [];
const seenTags = new Map();

for (const [slug, body] of Object.entries(points)) {
  const hit = index.get(slug);
  if (!hit) { problems.push(`找不到知识点 ${slug}`); continue; }
  const where = `${hit.src.kind}:${hit.src.file}/${slug}`;

  const ex = Array.isArray(body.examples) ? body.examples : [];
  if (ex.length !== 4) problems.push(`${where}：必须正好 4 条例题，现在是 ${ex.length}`);
  const tags = new Set();
  for (const e of ex) {
    const tag = normTag(e.tag);
    if (!TAGS.includes(tag)) { problems.push(`${where}：tag 必须是 ${TAGS.join('/')}，现在是 ${e.tag}`); continue; }
    if (tags.has(tag)) problems.push(`${where}：题型「${tag}」重复了，四道题要各占一种`);
    tags.add(tag);
    checkQuestion(e.q, tag).forEach((m) => problems.push(`${where}/${tag}：${m}`));
    const a = String(e.a || '');
    if (a.length < 120) problems.push(`${where}/${tag}：讲解太短（${a.length} 字）`);
    if (!/```cpp[\s\S]*?```/.test(a)) problems.push(where + '/' + tag + '：讲解里没有 cpp 代码块');
  }
  seenTags.set(slug, tags);

  const notes = Array.isArray(body.notes) ? body.notes : [];
  if (notes.length < MIN_NOTES) problems.push(`${where}：笔记至少 ${MIN_NOTES} 条，现在是 ${notes.length}`);
  const uniq = new Set();
  notes.forEach((n, i) => {
    const t = String(n || '').trim();
    if (t.length < 8 || t.length > 140) problems.push(`${where}：第 ${i + 1} 条笔记长度 ${t.length}，要在 8~140 字`);
    if (uniq.has(t)) problems.push(`${where}：第 ${i + 1} 条笔记和前面重复`);
    uniq.add(t);
  });
}

if (problems.length) {
  console.error(`✗ 共 ${problems.length} 处不合格，整份拒绝：`);
  problems.slice(0, 40).forEach((p) => console.error('  - ' + p));
  process.exit(1);
}

let nPoints = 0;
for (const [slug, body] of Object.entries(points)) {
  const { src, point } = index.get(slug);
  point.examples = body.examples.map((e) => ({ tag: normTag(e.tag), q: e.q, a: e.a }));
  point.notes = body.notes.map((n) => String(n).trim());
  nPoints += 1;
  save(src);
}

console.log(`✓ 已为 ${nPoints} 篇文章写入四道例题 + 笔记`);
