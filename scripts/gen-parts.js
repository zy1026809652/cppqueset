#!/usr/bin/env node
/**
 * gen-parts.js —— 生成「每关第二题」的内容文件
 *
 * 用法：node scripts/gen-parts.js
 * 产物：content/levels/parts/<slug>-b.json
 *
 * 设计：
 *   · 第二题的 slug 固定为「主关 slug + -b」，导入时靠 parentSlug 关联；
 *   · 期望输出由 data 文件里的 cases() 现算，避免手写数字出错；
 *   · 每题 4 个测试点，前 2 个当样例（与主关一致：sample + public）。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const OUT_DIR = path.join(LEVEL_DIR, 'parts');

const data1 = require('./parts-data-1');
const data2 = require('./parts-data-2');
const SPECS = [...data1, ...data2];

const ST = `#include <iostream>
using namespace std;

int main() {
    
    return 0;
}
`;

function statementOf(spec, cases) {
  const box = (s) => '```\n' + s + '\n```';
  const sample = cases.slice(0, 2)
    .map((c, i) => `**样例 ${i + 1}**\n\n输入\n${box(c.in)}\n\n输出\n${box(c.out)}`)
    .join('\n\n');
  return [
    '## 题目描述',
    '',
    spec.desc,
    '',
    '## 输入格式',
    '',
    spec.input,
    '',
    '## 输出格式',
    '',
    spec.output,
    '',
    '## 样例',
    '',
    sample,
    '',
    '> 这是本关的第二题。做完第一题再来，思路是接着的，但要求变了——看清输出。',
  ].join('\n');
}

function main() {
  // 主关清单：用来校验 parent 是否存在
  const mainSlugs = new Set(
    fs.readdirSync(LEVEL_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(LEVEL_DIR, f), 'utf8')).slug),
  );

  const errors = [];
  const seen = new Set();

  const built = SPECS.map((spec) => {
    if (!mainSlugs.has(spec.parent)) errors.push(`找不到主关：${spec.parent}`);
    if (seen.has(spec.parent)) errors.push(`重复为 ${spec.parent} 生成第二题`);
    seen.add(spec.parent);

    let cases = [];
    try {
      cases = spec.cases().map((c) => ({ in: String(c.in), out: String(c.out) }));
    } catch (err) {
      errors.push(`${spec.parent} 的 cases() 报错：${err.message}`);
      return null;
    }
    if (cases.length < 3) errors.push(`${spec.parent} 只有 ${cases.length} 个测试点，至少 3 个`);
    const bad = cases.find((c) => !c.in.length || !c.out.length);
    if (bad) errors.push(`${spec.parent} 有空输入或空输出`);

    return { spec, cases };
  }).filter(Boolean);

  // 覆盖率：52 个主关都应该有第二题
  const missing = [...mainSlugs].filter((s) => !seen.has(s));
  if (missing.length) errors.push('以下关卡还没有第二题：' + missing.join(', '));

  if (errors.length) {
    console.error('✗ 内容校验失败：');
    errors.forEach((e) => console.error('  - ' + e));
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  // 清掉旧产物，避免改了 slug 之后留下孤儿文件
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith('.json')) fs.unlinkSync(path.join(OUT_DIR, f));
  }

  let totalCases = 0;
  built.forEach(({ spec, cases }) => {
    const slug = spec.parent + '-b';
    const json = {
      slug,
      parentSlug: spec.parent,
      title: spec.title,
      statementMd: spec.statement || statementOf(spec, cases),
      inputFormatMd: spec.input,
      outputFormatMd: spec.output,
      starterCode: spec.starter || ST,
      testCases: cases.map((c, i) => ({
        seq: i + 1,
        name: `测试点${i + 1}`,
        stdin: c.in,
        expectedStdout: c.out,
        visibility: i < 2 ? 'sample' : 'public',
        compareMode: 'trimmed',
      })),
    };
    fs.writeFileSync(path.join(OUT_DIR, slug + '.json'), JSON.stringify(json, null, 2) + '\n');
    totalCases += cases.length;
  });

  console.log(`✓ 生成 ${built.length} 道第二题，共 ${totalCases} 个测试点`);
  console.log(`  目录：${path.relative(ROOT, OUT_DIR)}`);
}

main();
