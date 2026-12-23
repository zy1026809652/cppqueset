#!/usr/bin/env node
/**
 * check-content.js —— 内容体检：题目数据 + 知识库主题数
 *
 * 只读，不改任何文件。做四件事：
 *   1) 每关（含关内题）恰好 10 组数据，stdin 两两不同，答案非空；
 *   2) 前 2 组 sample、后 8 组 hidden；
 *   3) 初始代码必须是唯一的万能头空模板；
 *   4) 每个知识章节至少 7 个主题，slug 全局唯一。
 *
 * 任何一条不满足就以非 0 退出，方便部署前卡住。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const PARTS_DIR = path.join(LEVEL_DIR, 'parts');
const KB_DIR = path.join(ROOT, 'content', 'knowledge', 'modules');

const TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {

    return 0;
}
`;
const norm = (s) => String(s).replace(/\r\n/g, '\n').replace(/\s+$/, '');

const errs = [];
const warns = [];

function checkLevel(json, tag) {
  const tc = json.testCases || [];
  if (tc.length !== 10) errs.push(`${tag}: ${tc.length} 组数据（要 10 组）`);

  const seen = new Set();
  tc.forEach((t, i) => {
    const k = norm(t.stdin);
    // 纯空白输入/输出有合法场景（统计空格、零条边的邻接表），只提醒不拦。
    if (!k) warns.push(`${tag} #${i + 1}: 输入只有空白`);
    if (seen.has(k)) errs.push(`${tag} #${i + 1}: 输入与前面重复`);
    seen.add(k);
    if (t.expectedStdout === undefined || t.expectedStdout === null) {
      errs.push(`${tag} #${i + 1}: 缺少答案字段`);
    } else if (!String(t.expectedStdout).trim()) {
      warns.push(`${tag} #${i + 1}: 答案是空白（确认题目允许）`);
    }
    const want = i < 2 ? 'sample' : 'hidden';
    if (t.visibility !== want) errs.push(`${tag} #${i + 1}: visibility=${t.visibility}（应为 ${want}）`);
  });

  if (norm(json.starterCode) !== norm(TEMPLATE)) {
    errs.push(`${tag}: 初始代码不是万能头空模板`);
  }
}

// 主关
for (const f of fs.readdirSync(LEVEL_DIR).filter((x) => x.endsWith('.json'))) {
  const json = JSON.parse(fs.readFileSync(path.join(LEVEL_DIR, f), 'utf8'));
  checkLevel(json, `主关 ${json.slug}`);
}

// 关内题
const parents = new Set(
  fs
    .readdirSync(LEVEL_DIR)
    .filter((x) => x.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(LEVEL_DIR, f), 'utf8')).slug),
);
const partCount = { 2: 0, 3: 0 };

if (fs.existsSync(PARTS_DIR)) {
  for (const f of fs.readdirSync(PARTS_DIR).filter((x) => x.endsWith('.json'))) {
    const json = JSON.parse(fs.readFileSync(path.join(PARTS_DIR, f), 'utf8'));
    checkLevel(json, `关内题 ${json.slug}`);
    if (!parents.has(json.parentSlug)) errs.push(`${json.slug}: parentSlug ${json.parentSlug} 不存在`);
    // 旧文件不写 partNo，按第二题处理，与导入逻辑一致
    const pn = Number(json.partNo) || 2;
    if (![2, 3, 4].includes(pn)) errs.push(`${json.slug}: partNo=${json.partNo}（应为 2、3 或 4）`);
    partCount[pn] = (partCount[pn] || 0) + 1;
  }
}

// 知识库
const kbSlugs = new Set();
let moduleCount = 0;
for (const f of fs.readdirSync(KB_DIR).filter((x) => x.endsWith('.json'))) {
  const json = JSON.parse(fs.readFileSync(path.join(KB_DIR, f), 'utf8'));
  moduleCount += 1;
  const n = (json.points || []).length;
  if (n < 7) errs.push(`知识章节 ${json.slug}「${json.title}」只有 ${n} 个主题（至少要 7 个）`);
  for (const p of json.points || []) {
    if (kbSlugs.has(p.slug)) errs.push(`知识点 slug 重复：${p.slug}`);
    kbSlugs.add(p.slug);
    for (const k of ['slug', 'orderIndex', 'title', 'hook', 'storyMd', 'conceptMd', 'codeSample', 'pitfalls', 'estimatedMinutes']) {
      if (p[k] === undefined || p[k] === null || p[k] === '') errs.push(`${json.slug}/${p.slug}: 缺字段 ${k}`);
    }
    if (!Array.isArray(p.pitfalls) || p.pitfalls.length < 3) warns.push(`${json.slug}/${p.slug}: 坑不足 3 条`);
    if (String(p.storyMd || '').length < 500) warns.push(`${json.slug}/${p.slug}: 正文偏短（${String(p.storyMd).length} 字）`);
  }
}

console.log(`主关 ${parents.size} 关｜关内第二题 ${partCount[2] || 0} 道｜关内第三题 ${partCount[3] || 0} 道`);
console.log(`知识章节 ${moduleCount} 个｜知识点 ${kbSlugs.size} 个`);

if (warns.length) {
  console.log(`\n提醒 ${warns.length} 条：`);
  for (const w of warns.slice(0, 20)) console.log(`  · ${w}`);
  if (warns.length > 20) console.log(`  · ……还有 ${warns.length - 20} 条`);
}

if (errs.length) {
  console.error(`\n错误 ${errs.length} 条：`);
  for (const e of errs.slice(0, 40)) console.error(`  × ${e}`);
  if (errs.length > 40) console.error(`  × ……还有 ${errs.length - 40} 条`);
  process.exit(1);
}

console.log('\n全部通过。');
