/**
 * 生成《关卡题目全集》Markdown：58 关 × 4 题，每题完整题面 + 10 样例点 + 三级提示。
 * 用法：node scripts/gen-questions-doc.js
 * 产出：docs/关卡题目全集.md
 */
const fs = require('fs');
const path = require('path');

const CONTENT = path.resolve(__dirname, '../content');
const OUT = path.resolve(__dirname, '../docs/关卡题目全集.md');
const index = JSON.parse(fs.readFileSync(path.join(CONTENT, 'index.json'), 'utf8'));

const parts = {};
for (const f of fs.readdirSync(path.join(CONTENT, 'levels', 'parts')).filter((x) => x.endsWith('.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(CONTENT, 'levels', 'parts', f), 'utf8'));
  (parts[j.parentSlug] || (parts[j.parentSlug] = [])).push(j);
}
for (const k of Object.keys(parts)) parts[k].sort((a, b) => (a.partNo || 2) - (b.partNo || 2));

const cell = (s) => String(s == null ? '' : s)
  .replace(/\|/g, '\\|')
  .replace(/\r/g, '')
  .replace(/\n/g, ' ⏎ ')
  .replace(/\s+/g, ' ')
  .trim();
const codeCell = (s) => String(s == null ? '' : s)
  .replace(/\|/g, '\\|')
  .replace(/\r/g, '')
  .replace(/\n/g, '<br>')
  .trim();

const out = [];
out.push('# cpp-quest 关卡题目全集');
out.push('');
out.push('> 共 58 关，每关 4 道题（共 232 道）。每道题含 10 个样例点、由浅入深三级提示，难度均为「很低」。');
out.push('> 所有题目只依赖本关已讲解的知识点，不含后续关卡内容。');
out.push('');
out.push('---');
out.push('');

let qno = 0;
for (const file of index.levels) {
  const lv = JSON.parse(fs.readFileSync(path.join(CONTENT, 'levels', file), 'utf8'));
  const qs = [lv, ...(parts[lv.slug] || [])];
  out.push(`## 第 ${String(lv.orderIndex).padStart(2, '0')} 关 · ${lv.title}`);
  out.push('');
  out.push(`- 知识点：**${lv.topic || lv.section || '基础'}**`);
  out.push(`- 关卡结构：${lv.section || '基础'}`);
  out.push(`- 题量：4 道（难度均为很低）`);
  out.push('');

  qs.forEach((q, qi) => {
    qno += 1;
    const cn = ['一', '二', '三', '四'][qi] || String(qi + 1);
    out.push(`### 第${cn}题 · ${q.title}`);
    out.push('');
    out.push('**题面**');
    out.push('');
    out.push(String(q.statementMd || '').trim());
    out.push('');
    out.push(`**输入格式**：${String(q.inputFormatMd || '（见题面）').replace(/\s+/g, ' ').trim()}`);
    out.push('');
    out.push(`**输出格式**：${String(q.outputFormatMd || '（见题面）').replace(/\s+/g, ' ').trim()}`);
    out.push('');
    out.push('**样例点（10 个）**');
    out.push('');
    out.push('| # | 说明 | 输入 | 输出 |');
    out.push('|---|---|---|---|');
    (q.testCases || []).forEach((t, i) => {
      out.push(`| ${i + 1} | ${cell(t.name)} | ${codeCell(t.stdin)} | ${codeCell(t.expectedStdout)} |`);
    });
    out.push('');
    out.push('**三级提示（由浅入深）**');
    out.push('');
    (q.hints || []).forEach((h) => {
      out.push(`**第 ${h.level} 级提示**：`);
      out.push('');
      out.push(String(h.contentMd || '').trim());
      out.push('');
    });
    out.push('---');
    out.push('');
  });
}

fs.writeFileSync(OUT, out.join('\n'));
console.log('written:', OUT);
console.log('levels:', index.levels.length, '| questions:', qno, '| bytes:', fs.statSync(OUT).size);
