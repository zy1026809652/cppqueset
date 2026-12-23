#!/usr/bin/env node
/**
 * validate-kb-questions.js —— 题面清晰度体检
 *
 * 规则与 scripts/kb-rewrite-q.js 完全一致（那边是写之前拦，这边是全库扫）：
 *   · 第一行 **题型｜一句话题目**
 *   · 写清 **输入** / **输出**（没有输入要明说）
 *   · 模板 / 变形 必须有 **样例输入** + **样例输出**
 *   · 边界 / 找错 禁止 **样例输出**（泄题），必须有 **问**
 *   · 必须有 **问**
 *
 * 用法：node scripts/validate-kb-questions.js [moduleSlug] [--md]
 * 退出码 1 表示还有不合格的题面。
 */
const fs = require('fs');
const path = require('path');

const { loadAll } = require('./kb-sources');
const TAGS = ['模板', '边界', '找错', '变形'];
/** 历史数据里有「模板题」这种带后缀的写法，统一去掉再比 */
const normTag = (t) => String(t || '').replace(/题$/, '');
const only = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '';

function check(q, tag) {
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
    if (hasOut) errs.push('边界/找错题不应给样例输出');
    if (!/```cpp[\s\S]*?```/.test(text)) errs.push('题面里没有 ```cpp 代码块');
  }
  if (text.length > 1400) errs.push('题面超过 1400 字');
  return errs;
}

const lines = [];
let total = 0, bad = 0;
for (const src of loadAll().filter((x) => !only || x.file.includes(only))) {
  for (const p of src.points) {
    for (const e of p.examples || []) {
      total += 1;
      const errs = check(e.q, normTag(e.tag));
      if (errs.length) {
        bad += 1;
        lines.push(`${src.file.replace('.json', '')}/${p.slug}/${normTag(e.tag)}：${errs.join('；')}`);
      }
    }
  }
}

const summary = `共 ${total} 道例题，题面合格 ${total - bad}，不合格 ${bad}`;
if (process.argv.includes('--md')) {
  const out = ['# 知识库题面清晰度体检', '', summary, '', ...lines.map((l) => '- ' + l)].join('\n');
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'kb-question-audit.md'), out + '\n', 'utf8');
  console.log('已写入 docs/kb-question-audit.md');
} else {
  console.log(lines.slice(0, 60).join('\n'));
}
console.log(summary);
process.exit(bad ? 1 : 0);
