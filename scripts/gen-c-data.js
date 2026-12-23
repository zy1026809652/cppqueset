#!/usr/bin/env node
/**
 * gen-c-data.js —— 用参考解生成/校验一组题的 10 组数据
 *
 * 用法：node scripts/gen-c-data.js scripts/c-solvers-1.js [更多 solver 文件]
 *
 * 每个 solver 文件导出 { solvers: [{ slug, gen, solve }] }，
 * 对应 content/levels/parts/<slug>.json（题面由内容作者写，testCases 留空）。
 *
 * 这个脚本负责三件事，且只做这三件：
 *   1) 用 gen(i) 造输入，solve() 算答案 —— 答案不靠人写，不靠猜；
 *   2) 保证 10 组 stdin 两两不同（空白归一后比较），前 2 组当样例；
 *   3) 把 10 组写回 JSON，seq 1..10，前 2 sample、后 8 hidden。
 *
 * 任何一题凑不满 10 组唯一输入，脚本直接失败并指出是哪一题，不静默凑数。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PARTS = path.join(ROOT, 'content', 'levels', 'parts');

const WANT = 10;
const SHOW = 2;
const TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {

    return 0;
}
`;

const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/\s+$/, '');

const files = process.argv.slice(2);
if (!files.length) {
  console.error('用法：node scripts/gen-c-data.js scripts/c-solvers-1.js [...]');
  process.exit(1);
}

let ok = 0;
const bad = [];

for (const rel of files) {
  const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
  const { solvers } = require(abs);
  if (!Array.isArray(solvers)) {
    bad.push(`${rel}: 没有导出 solvers 数组`);
    continue;
  }

  for (const sol of solvers) {
    const jsonPath = path.join(PARTS, `${sol.slug}.json`);
    if (!fs.existsSync(jsonPath)) {
      bad.push(`${sol.slug}: 找不到 ${path.relative(ROOT, jsonPath)}`);
      continue;
    }
    const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

    const seen = new Set();
    const cases = [];
    for (let i = 0; i < 200 && cases.length < WANT; i += 1) {
      let stdin;
      try {
        stdin = String(sol.gen(i));
      } catch (err) {
        bad.push(`${sol.slug}: gen(${i}) 抛错：${err.message}`);
        break;
      }
      const key = norm(stdin);
      if (!key || seen.has(key)) continue;

      let out;
      try {
        out = String(sol.solve(stdin));
      } catch (err) {
        bad.push(`${sol.slug}: solve 输入 ${JSON.stringify(key)} 抛错：${err.message}`);
        break;
      }
      if (!out.length) {
        bad.push(`${sol.slug}: solve 输出为空（输入 ${JSON.stringify(key)}）`);
        break;
      }

      seen.add(key);
      cases.push({ stdin, expectedStdout: out });
    }

    if (cases.length < WANT) {
      bad.push(`${sol.slug}: 只凑出 ${cases.length} 组唯一输入（要 ${WANT} 组），检查 gen 的取值范围`);
      continue;
    }

    json.starterCode = TEMPLATE;
    json.testCases = cases.map((c, i) => ({
      seq: i + 1,
      name: i < SHOW ? `样例 ${i + 1}` : `测试点 ${i + 1}`,
      stdin: c.stdin,
      expectedStdout: c.expectedStdout,
      visibility: i < SHOW ? 'sample' : 'hidden',
      compareMode: json.compareMode || 'trimmed',
    }));

    fs.writeFileSync(jsonPath, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
    ok += 1;
  }
}

console.log(`生成完成：${ok} 题`);
if (bad.length) {
  console.error(`失败 ${bad.length} 项：\n  ${bad.join('\n  ')}`);
  process.exit(1);
}
