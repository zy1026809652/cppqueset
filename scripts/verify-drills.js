#!/usr/bin/env node
/**
 * verify-drills.js —— 本地编译「知识配套题」的 C++ 参考解，逐组比对期望输出
 *
 * 配套题的 expectedStdout 由生成脚本用 JS 现算，referenceCode 是另写的 C++。
 * 两者只要有一处口径不同（空格、换行、精度、边界），学生就会「照着参考解也过不了」。
 * 所以每批新题写完必须跑这个脚本，全 PASS 才算完成。
 *
 * 用法：
 *   node scripts/verify-drills.js                 校验 content/drills 全部
 *   node scripts/verify-drills.js --only=branch   只校验 slug 含 branch 的
 *   node scripts/verify-drills.js --dir=.db1      用独立临时目录（子代理并行时用）
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'content', 'drills');
const GPP = process.env.GPP || 'C:/Program Files (x86)/Dev-Cpp/MinGW64/bin/g++.exe';
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || '';
const TMPNAME = (process.argv.find((a) => a.startsWith('--dir=')) || '').split('=')[1] || '.drillbuild';
const TMP = path.join(ROOT, TMPNAME);

const norm = (s) => String(s).replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

if (!fs.existsSync(GPP)) {
  console.error(`找不到 g++：${GPP}\n可用环境变量 GPP 指定路径。`);
  process.exit(2);
}

fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
let bad = 0;
let totalCases = 0;
const failures = [];

for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  if (ONLY && !j.slug.includes(ONLY)) continue;

  const src = path.join(TMP, 'a.cpp');
  const exe = path.join(TMP, 'a.exe');
  fs.writeFileSync(src, j.referenceCode, 'utf8');
  try {
    execFileSync(GPP, ['-std=c++11', '-O2', '-o', exe, src], { stdio: 'pipe' });
  } catch (e) {
    bad += 1;
    failures.push(`${f} 编译失败：\n${String(e.stderr || e.message).slice(0, 400)}`);
    continue;
  }

  let caseBad = 0;
  for (const [i, tc] of (j.testCases || []).entries()) {
    totalCases += 1;
    let got = '';
    try {
      got = execFileSync(exe, [], { input: tc.stdin, timeout: 5000, encoding: 'utf8' });
    } catch (e) {
      got = `__RUNTIME_ERROR__ ${e.message}`;
    }
    if (norm(got) !== norm(tc.expectedStdout)) {
      caseBad += 1;
      if (caseBad <= 2) {
        failures.push(
          `${j.slug} 第 ${i + 1} 组不符\n  输入: ${JSON.stringify(tc.stdin)}\n  期望: ${JSON.stringify(tc.expectedStdout)}\n  实际: ${JSON.stringify(got)}`,
        );
      }
    }
  }
  if (caseBad) {
    bad += 1;
    failures.push(`>>> ${j.slug}：${caseBad}/${j.testCases.length} 组不符`);
  } else {
    console.log(`PASS ${j.slug}  (${j.testCases.length} 组)`);
  }
}

console.log(`\n共校验 ${totalCases} 组数据，${bad} 道题有问题。`);
if (failures.length) {
  console.log('\n---- 明细 ----');
  failures.slice(0, 40).forEach((x) => console.log(x));
  process.exit(1);
}
console.log('全部 PASS');
