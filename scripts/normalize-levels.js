#!/usr/bin/env node
/**
 * normalize-levels.js —— 统一所有题目的「初始代码」与「10 组数据」
 *
 * 两道硬规矩（2026-11-28 起）：
 *   1) 初始代码只留最简万能头，不预写任何提示性代码；
 *   2) 每题严格 10 组数据，stdin 两两不同：前 2 组当样例展示，后 8 组隐藏判题。
 *
 * 幂等：可以反复跑。已有 10 组且合规的题只会被重排 seq。
 * 不足 10 组的题不做猜测补全，直接列入报告，由内容脚本负责补。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const PARTS_DIR = path.join(LEVEL_DIR, 'parts');

const WANT = 10;
const SHOW = 2;

// 唯一的初始模板。学生打开编辑器只看到这一份，题目怎么解全靠题面。
const TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {

    return 0;
}
`;

const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/\s+$/, '');

function files() {
  const out = [];
  for (const f of fs.readdirSync(LEVEL_DIR).filter((x) => x.endsWith('.json'))) {
    out.push(path.join(LEVEL_DIR, f));
  }
  if (fs.existsSync(PARTS_DIR)) {
    for (const f of fs.readdirSync(PARTS_DIR).filter((x) => x.endsWith('.json'))) {
      out.push(path.join(PARTS_DIR, f));
    }
  }
  return out;
}

const report = { done: [], short: [], dupDropped: [] };
let changed = 0;

for (const file of files()) {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const before = JSON.stringify(json);

  json.starterCode = TEMPLATE;

  const seen = new Set();
  const cases = [];
  for (const tc of json.testCases || []) {
    const key = norm(tc.stdin);
    if (seen.has(key)) {
      report.dupDropped.push(`${json.slug} #${tc.seq}`);
      continue;
    }
    seen.add(key);
    cases.push(tc);
  }

  if (cases.length < WANT) {
    report.short.push(`${json.slug}: ${cases.length}/${WANT}`);
  }

  json.testCases = cases.slice(0, WANT).map((tc, i) => ({
    ...tc,
    seq: i + 1,
    name: i < SHOW ? `样例 ${i + 1}` : `测试点 ${i + 1}`,
    visibility: i < SHOW ? 'sample' : 'hidden',
  }));

  if (json.testCases.length === WANT) report.done.push(json.slug);

  const after = JSON.stringify(json, null, 2);
  if (after !== before) {
    fs.writeFileSync(file, `${after}\n`, 'utf8');
    changed += 1;
  }
}

console.log(`处理文件 ${files().length} 个，改写 ${changed} 个`);
console.log(`满 10 组：${report.done.length} 题`);
if (report.dupDropped.length) {
  console.log(`删除重复输入 ${report.dupDropped.length} 条：${report.dupDropped.join(', ')}`);
}
if (report.short.length) {
  console.log(`不足 10 组（需补内容）：\n  ${report.short.join('\n  ')}`);
}
