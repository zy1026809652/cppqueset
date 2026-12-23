/**
 * scripts/gesp/apply-exam-solutions.js —— 把补写的参考答案/解析写回考级题库
 *
 * 用法：node scripts/gesp/apply-exam-solutions.js [--write]
 *
 * 校验：
 *   - 78 道缺答案的题必须全部有解，且 session/grade/part/title 与 _missing.json 完全一致
 *   - 解析里必须包含参考程序代码块
 * 写入前自动备份到 backup/gesp-before-solutions-<日期>/
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const DIR = path.join(ROOT, 'content', 'gesp');
const DRAFTS = path.join(DIR, '_drafts');
const WRITE = process.argv.includes('--write');

const missing = JSON.parse(fs.readFileSync(path.join(DRAFTS, '_missing.json'), 'utf8'));
const key = (x) => `${x.session}|${x.grade}|${x.part}`;

const solFiles = fs.readdirSync(DRAFTS).filter((f) => /^_sol_[a-z]\.json$/.test(f)).sort();
const sols = new Map();
for (const f of solFiles) {
  const arr = JSON.parse(fs.readFileSync(path.join(DRAFTS, f), 'utf8'));
  for (const s of arr) {
    const k = key(s);
    if (sols.has(k)) throw new Error(`重复答案: ${k}（${f}）`);
    sols.set(k, s);
  }
}

const problems = [];
for (const m of missing) {
  const s = sols.get(key(m));
  if (!s) { problems.push(`缺答案: ${key(m)} ${m.title}`); continue; }
  if (String(s.title || '').trim() !== String(m.title).trim()) {
    problems.push(`标题不一致: ${key(m)} 期望「${m.title}」实际「${s.title}」`);
  }
  const code = String(s.referenceCode || '');
  const md = String(s.solutionMd || '');
  if (!/#include/.test(code)) problems.push(`参考答案不像 C++: ${key(m)}`);
  if (!/```cpp/.test(md)) problems.push(`解析缺少代码块: ${key(m)}`);
  if (/\b(vector|map|set|priority_queue|queue|stack)\s*</.test(code)) {
    problems.push(`用了 STL 容器（用户要求最基础语法）: ${key(m)}`);
  }
}

if (problems.length) {
  console.error(`校验未通过（${problems.length} 条）：`);
  problems.slice(0, 40).forEach((x) => console.error('  ✗', x));
  process.exit(1);
}

console.log(`答案齐备：${missing.length} 道，STL 容器检查通过`);

if (!WRITE) {
  console.log('（未写入，加 --write 生效）');
  process.exit(0);
}

/* 备份 */
const stamp = new Date().toISOString().slice(0, 10);
const backup = path.join(ROOT, 'backup', `gesp-before-solutions-${stamp}`);
if (!fs.existsSync(backup)) {
  fs.mkdirSync(backup, { recursive: true });
  for (const f of fs.readdirSync(DIR).filter((x) => /^\d{4}-\d{2}\.json$/.test(x))) {
    fs.copyFileSync(path.join(DIR, f), path.join(backup, f));
  }
  console.log('已备份到', backup);
}

/* 写回 */
let written = 0;
for (const f of fs.readdirSync(DIR).filter((x) => /^\d{4}-\d{2}\.json$/.test(x))) {
  const file = path.join(DIR, f);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  let dirty = false;
  for (const paper of j.papers || []) {
    for (const p of paper.problems || []) {
      const s = sols.get(`${j.session}|${paper.grade}|${p.part}`);
      if (!s) continue;
      p.referenceCode = s.referenceCode;
      p.solutionMd = s.solutionMd;
      /* 提示里「官方未公开参考程序」这句已过时：现在有答案与解析了，去掉它 */
      for (const h of p.hints || []) {
        h.contentMd = String(h.contentMd || '')
          .replace(/本题官方未公开参考程序，卡住时可以点题面里的「官方解析」链接。/g, '卡住时先回到题面，把输入、要算什么、输出什么各写一句话，再动手。')
          .replace(/\n{3,}/g, '\n\n');
      }
      dirty = true;
      written += 1;
    }
  }
  if (dirty) fs.writeFileSync(file, JSON.stringify(j, null, 2) + '\n', 'utf8');
}
console.log(`已写入 ${written} 道题的参考答案与解析`);
