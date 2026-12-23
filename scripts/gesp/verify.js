#!/usr/bin/env node
/**
 * scripts/gesp/verify.js —— 批量验证 GESP 新关卡的参考解
 *
 * 只验新增部分（slug 以 g1-…g8- 开头，或以 -e 结尾），
 * 每题 g++ 编译一次，跑 10 组数据逐字比对。
 *
 * 用法：node scripts/gesp/verify.js [--all]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const LEVELS = path.join(ROOT, 'content', 'levels');
const PARTS = path.join(LEVELS, 'parts');
const TMP = path.join(ROOT, '.gespbuild');
const GPP = process.env.GPP || 'C:/Program Files (x86)/Dev-Cpp/MinGW64/bin/g++.exe';
const ALL = process.argv.includes('--all');

const norm = (s) => String(s).replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

const isNew = (slug) => /^g[1-8]-/.test(slug) || /-e$/.test(slug);

const files = [];
for (const f of fs.readdirSync(LEVELS).filter((x) => x.endsWith('.json'))) files.push(path.join(LEVELS, f));
for (const f of fs.readdirSync(PARTS).filter((x) => x.endsWith('.json'))) files.push(path.join(PARTS, f));

const todo = files
  .map((p) => ({ p, j: JSON.parse(fs.readFileSync(p, 'utf8')) }))
  .filter(({ j }) => j.slug && (ALL || isNew(j.slug)));

console.log(`待验证 ${todo.length} 题`);
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

let ok = 0;
const bad = [];

for (const { j } of todo) {
  const src = path.join(TMP, 'a.cpp');
  const exe = path.join(TMP, 'a.exe');
  fs.writeFileSync(src, j.referenceCode, 'utf8');
  try {
    execFileSync(GPP, ['-std=c++11', '-O2', '-o', exe, src], { stdio: 'pipe' });
  } catch (e) {
    bad.push(`${j.slug} 编译失败: ${String(e.stderr || e.message).slice(0, 200)}`);
    continue;
  }
  let caseBad = 0;
  for (const [i, tc] of (j.testCases || []).entries()) {
    let got = '';
    try {
      got = execFileSync(exe, [], { input: tc.stdin, timeout: 5000, encoding: 'utf8' });
    } catch (e) {
      got = `__RE__ ${e.message}`;
    }
    if (norm(got) !== norm(tc.expectedStdout)) {
      caseBad += 1;
      if (caseBad === 1) {
        bad.push(`${j.slug} 第 ${i + 1} 组\n  输入 ${JSON.stringify(tc.stdin)}\n  期望 ${JSON.stringify(tc.expectedStdout)}\n  实际 ${JSON.stringify(got)}`);
      }
    }
  }
  if (caseBad) bad.push(`>>> ${j.slug}: ${caseBad}/${j.testCases.length} 组不符`);
  else ok += 1;
}

console.log(`通过 ${ok} / ${todo.length}`);
if (bad.length) {
  console.log('\n---- 问题 ----');
  bad.slice(0, 30).forEach((x) => console.log(x));
  process.exit(1);
}
console.log('全部 PASS');
