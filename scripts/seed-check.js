#!/usr/bin/env node
'use strict';

/**
 * 关卡内容校验脚本
 *
 *   node scripts/seed-check.js
 *
 * 在灌库之前把 content/ 下的 52 个主关文件整体检查一遍：
 *   - index.json 结构与 levels/*.json 是否存在、是否一一对应
 *   - 每个关卡的必填字段、类型、取值范围
 *   - 测试点数量与可见性分布（2 sample + 8 hidden，共 10 组）
 *   - hints 恰好 3 级，level 为 1 / 2 / 3
 *   - resources 2-3 条，kind 合法
 *   - slug 格式、orderIndex 连续无重复、解锁链首尾相接
 *
 * 全部通过时退出码 0，任何一条不满足退出码 1。
 * 报错信息统一说明「哪个文件、哪个字段、期望什么」。
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const LEVELS_DIR = path.join(CONTENT_DIR, 'levels');
const INDEX_PATH = path.join(CONTENT_DIR, 'index.json');

const EXPECTED_LEVEL_COUNT = 52;
// 每题严格 10 组：前 2 组当样例展示并参与判题，后 8 组隐藏判题；不再使用 example。
const EXPECTED_TEST_COUNT = 10;
const EXPECTED_VISIBILITY = { sample: 2, public: 0, hidden: 8, example: 0 };
const ALLOWED_VISIBILITY = ['sample', 'public', 'hidden', 'example'];
const ALLOWED_RESOURCE_KINDS = ['luogu', 'oiwiki', 'video', 'article'];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const useColor = !process.env.NO_COLOR;
const paint = (code) => (s) => (useColor ? `\u001b[${code}m${s}\u001b[0m` : s);
const green = paint('32');
const red = paint('31');
const dim = paint('2');

const errors = [];

/** 记录一条错误：文件 + 字段 + 期望 */
function fail(file, field, message) {
  errors.push({ file, field, message });
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isPositiveInt(v) {
  return Number.isInteger(v) && v > 0;
}

function readJsonFile(filePath, label) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    fail(label, '(文件)', `读取失败：${err.message}`);
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    // 尽量说清是第几行附近出的问题
    fail(label, '(整个文件)', `不是合法的 JSON：${err.message}`);
    return null;
  }
}

function checkRequiredFields(lv, file) {
  const requiredStrings = [
    ['slug', '字符串'],
    ['title', '字符串'],
    ['section', '字符串'],
    ['topic', '字符串'],
    ['statementMd', '字符串'],
    ['inputFormatMd', '字符串'],
    ['outputFormatMd', '字符串'],
    ['starterCode', '字符串'],
  ];
  for (const [field, type] of requiredStrings) {
    if (!isNonEmptyString(lv[field])) {
      fail(file, field, `必填字段缺失或不是非空${type}，期望有一段实际内容`);
    }
  }

  if (!Number.isInteger(lv.orderIndex)) {
    fail(file, 'orderIndex', `必填字段缺失或类型错误，期望整数（第几关），实际是 ${JSON.stringify(lv.orderIndex)}`);
  }
  if (!Number.isInteger(lv.difficulty) || lv.difficulty < 1 || lv.difficulty > 5) {
    fail(file, 'difficulty', `期望 1 到 5 的整数，实际是 ${JSON.stringify(lv.difficulty)}`);
  }
  if (!isPositiveInt(lv.displayTimeLimitMs)) {
    fail(file, 'displayTimeLimitMs', `期望正整数（毫秒），实际是 ${JSON.stringify(lv.displayTimeLimitMs)}`);
  }
  if (!isPositiveInt(lv.execTimeLimitMs)) {
    fail(file, 'execTimeLimitMs', `期望正整数（毫秒），实际是 ${JSON.stringify(lv.execTimeLimitMs)}`);
  }
  if (!isPositiveInt(lv.memoryLimitMb)) {
    fail(file, 'memoryLimitMb', `期望正整数（MB），实际是 ${JSON.stringify(lv.memoryLimitMb)}`);
  }

  // unlockAfterSlug 必须存在这个键，值可以是 null
  if (!('unlockAfterSlug' in lv)) {
    fail(file, 'unlockAfterSlug', '缺少该字段；第 1 关请写 null，其余写上一关的 slug');
  } else if (lv.unlockAfterSlug !== null && !isNonEmptyString(lv.unlockAfterSlug)) {
    fail(file, 'unlockAfterSlug', `期望 null 或上一关的 slug 字符串，实际是 ${JSON.stringify(lv.unlockAfterSlug)}`);
  }

  if (isNonEmptyString(lv.statementMd) && lv.statementMd.trim().length < 30) {
    fail(file, 'statementMd', '题面太短，期望至少有故事引入和题目要求（≥30 字）');
  }

  if (isNonEmptyString(lv.slug) && !SLUG_RE.test(lv.slug)) {
    fail(file, 'slug', `格式不合法：${lv.slug}；期望只含小写字母、数字和中划线，且不以中划线开头或结尾（如 loop-sum）`);
  }

  if (!isNonEmptyString(lv.starterCode)) {
    return;
  }
  // 2026-11-28 起统一用万能头；老题若仍写 iostream 也放行，两种都能编译。
  if (!lv.starterCode.includes('#include <bits/stdc++.h>') && !lv.starterCode.includes('#include <iostream>')) {
    fail(file, 'starterCode', '缺少头文件（应为 `#include <bits/stdc++.h>`），学生一上来就编译不过');
  }
  if (!/int\s+main\s*\(/.test(lv.starterCode)) {
    fail(file, 'starterCode', '缺少 `int main()` 函数，期望提供一个可编译的空壳');
  }
}

function checkHints(lv, file) {
  if (!Array.isArray(lv.hints)) {
    fail(file, 'hints', '期望长度为 3 的数组（方向 → 骨架 → 关键代码），实际不是数组');
    return;
  }
  if (lv.hints.length !== 3) {
    fail(file, 'hints', `期望恰好 3 级提示，实际有 ${lv.hints.length} 级`);
  }
  const seen = [];
  for (const [i, hint] of lv.hints.entries()) {
    const where = `hints[${i}]`;
    if (!hint || typeof hint !== 'object') {
      fail(file, where, '期望是对象 { level, contentMd }');
      continue;
    }
    if (![1, 2, 3].includes(hint.level)) {
      fail(file, `${where}.level`, `期望 1、2 或 3，实际是 ${JSON.stringify(hint.level)}`);
    } else {
      seen.push(hint.level);
    }
    if (!isNonEmptyString(hint.contentMd)) {
      fail(file, `${where}.contentMd`, '期望非空字符串，提示内容不能为空');
    }
  }
  for (const level of [1, 2, 3]) {
    if (!seen.includes(level)) {
      fail(file, 'hints', `缺少 level=${level} 的提示；三级提示必须依次为 1（方向）、2（骨架）、3（关键代码）`);
    }
  }
  if (new Set(seen).size !== seen.length) {
    fail(file, 'hints', '提示级别有重复，期望 level 依次为 1、2、3 各一条');
  }
}

function checkResources(lv, file) {
  if (!Array.isArray(lv.resources)) {
    fail(file, 'resources', '期望长度为 2 到 3 的数组，实际不是数组');
    return;
  }
  if (lv.resources.length < 2 || lv.resources.length > 3) {
    fail(file, 'resources', `期望 2 到 3 条拓展资源，实际有 ${lv.resources.length} 条`);
  }
  for (const [i, res] of lv.resources.entries()) {
    const where = `resources[${i}]`;
    if (!res || typeof res !== 'object') {
      fail(file, where, '期望是对象 { seq, kind, title, url }');
      continue;
    }
    if (!Number.isInteger(res.seq) || res.seq < 1) {
      fail(file, `${where}.seq`, `期望从 1 开始的正整数，实际是 ${JSON.stringify(res.seq)}`);
    }
    if (!ALLOWED_RESOURCE_KINDS.includes(res.kind)) {
      fail(file, `${where}.kind`, `期望 ${ALLOWED_RESOURCE_KINDS.join(' / ')} 之一，实际是 ${JSON.stringify(res.kind)}`);
    }
    if (!isNonEmptyString(res.title)) {
      fail(file, `${where}.title`, '期望非空字符串，资源标题不能为空');
    }
    if (!isNonEmptyString(res.url) || !/^https?:\/\//.test(res.url)) {
      fail(file, `${where}.url`, `期望以 http:// 或 https:// 开头的链接，实际是 ${JSON.stringify(res.url)}`);
    }
  }
}

function checkTestCases(lv, file) {
  if (!Array.isArray(lv.testCases)) {
    fail(file, 'testCases', '期望长度为 6 的数组，实际不是数组');
    return;
  }
  if (lv.testCases.length !== EXPECTED_TEST_COUNT) {
    fail(file, 'testCases', `期望恰好 ${EXPECTED_TEST_COUNT} 个测试点，实际有 ${lv.testCases.length} 个`);
  }

  const counts = { sample: 0, public: 0, hidden: 0, example: 0 };
  const seqs = [];

  for (const [i, tc] of lv.testCases.entries()) {
    const where = `testCases[${i}]`;
    if (!tc || typeof tc !== 'object') {
      fail(file, where, '期望是对象 { seq, name, visibility, stdin, expectedStdout }');
      continue;
    }
    if (!Number.isInteger(tc.seq) || tc.seq < 1) {
      fail(file, `${where}.seq`, `期望从 1 开始的正整数，实际是 ${JSON.stringify(tc.seq)}`);
    } else {
      seqs.push(tc.seq);
    }
    if (!isNonEmptyString(tc.name)) {
      fail(file, `${where}.name`, '期望非空字符串，测试点名称不能为空');
    }
    if (!ALLOWED_VISIBILITY.includes(tc.visibility)) {
      fail(file, `${where}.visibility`, `期望 ${ALLOWED_VISIBILITY.join(' / ')} 之一，实际是 ${JSON.stringify(tc.visibility)}`);
    } else {
      counts[tc.visibility] += 1;
    }
    if (typeof tc.stdin !== 'string') {
      fail(file, `${where}.stdin`, `期望字符串（测试输入），实际是 ${typeof tc.stdin}`);
    }
    if (typeof tc.expectedStdout !== 'string') {
      fail(file, `${where}.expectedStdout`, '期望字符串（测试输出）');
    } else if (tc.expectedStdout === '') {
      if (tc.emptyOutputExpected !== true) {
        fail(file, `${where}.expectedStdout`, '期望输出为空但没有写 emptyOutputExpected: true（文档要求双向校验）');
      }
    } else if (tc.emptyOutputExpected === true) {
      fail(file, `${where}.emptyOutputExpected`, '标了 emptyOutputExpected 但期望输出不是空的');
    }
  }

  for (const [visibility, expected] of Object.entries(EXPECTED_VISIBILITY)) {
    if (counts[visibility] !== expected) {
      fail(
        file,
        'testCases.visibility',
        `${visibility} 测试点期望 ${expected} 个，实际 ${counts[visibility]} 个（要求 2 sample + 8 hidden，共 10 组）`,
      );
    }
  }

  const sorted = [...seqs].sort((a, b) => a - b);
  const expectedSeqs = Array.from({ length: sorted.length }, (_, i) => i + 1);
  if (sorted.join(',') !== expectedSeqs.join(',')) {
    fail(file, 'testCases.seq', `序号期望从 1 开始连续不重复，实际是 [${seqs.join(', ')}]`);
  }
}

function main() {
  console.log(dim('正在校验 content/ 下的关卡内容…'));
  console.log('');

  // ---------- 1. index.json ----------
  if (!fs.existsSync(INDEX_PATH)) {
    console.error(red('校验失败'));
    console.error(`  content/index.json：文件不存在，期望列出全部关卡文件名`);
    process.exit(1);
  }
  const index = readJsonFile(INDEX_PATH, 'content/index.json');
  if (!index) {
    reportAndExit();
  }
  if (index.version !== 1) {
    fail('content/index.json', 'version', `期望 1，实际是 ${JSON.stringify(index.version)}`);
  }
  if (!Array.isArray(index.levels)) {
    fail('content/index.json', 'levels', '期望是文件名数组');
    reportAndExit();
  }
  if (index.levels.length !== EXPECTED_LEVEL_COUNT) {
    fail('content/index.json', 'levels', `期望 ${EXPECTED_LEVEL_COUNT} 个文件名，实际有 ${index.levels.length} 个`);
  }

  // ---------- 2. 文件存在性 / 一一对应 ----------
  const seenFileNames = new Set();
  for (const fileName of index.levels) {
    if (!isNonEmptyString(fileName)) {
      fail('content/index.json', 'levels', `数组里出现了非法项 ${JSON.stringify(fileName)}，期望文件名`);
      continue;
    }
    if (seenFileNames.has(fileName)) {
      fail('content/index.json', 'levels', `文件名重复：${fileName}`);
    }
    seenFileNames.add(fileName);
    const filePath = path.join(LEVELS_DIR, fileName);
    if (!fs.existsSync(filePath)) {
      fail('content/index.json', 'levels', `列了 ${fileName}，但 content/levels/ 下找不到这个文件`);
    }
  }

  if (fs.existsSync(LEVELS_DIR)) {
    for (const name of fs.readdirSync(LEVELS_DIR)) {
      if (!name.endsWith('.json')) continue;
      if (!seenFileNames.has(name)) {
        fail(`content/levels/${name}`, '(文件)', '这个关卡文件没有登记到 content/index.json 的 levels 数组里，灌库时会被忽略');
      }
    }
  }

  // ---------- 3. 逐关校验 ----------
  const levels = [];
  for (const fileName of index.levels) {
    if (!isNonEmptyString(fileName)) continue;
    const filePath = path.join(LEVELS_DIR, fileName);
    if (!fs.existsSync(filePath)) continue;

    const lv = readJsonFile(filePath, `content/levels/${fileName}`);
    if (!lv) continue;
    if (typeof lv !== 'object' || Array.isArray(lv)) {
      fail(`content/levels/${fileName}`, '(整个文件)', '期望是一个 JSON 对象，实际是数组或其他类型');
      continue;
    }

    const before = errors.length;
    checkRequiredFields(lv, `content/levels/${fileName}`);
    checkHints(lv, `content/levels/${fileName}`);
    checkResources(lv, `content/levels/${fileName}`);
    checkTestCases(lv, `content/levels/${fileName}`);

    levels.push({ fileName, lv });
    const ok = errors.length === before;
    const label = `${String(lv.orderIndex ?? '?').padStart(2, ' ')}  ${(lv.slug || fileName).padEnd(20, ' ')}`;
    if (ok) {
      const sample = lv.testCases.filter((t) => t.visibility === 'sample').length;
      const pub = lv.testCases.filter((t) => t.visibility === 'public').length;
      const hid = lv.testCases.filter((t) => t.visibility === 'hidden').length;
      console.log(`  ${green('✓')} ${label} ${dim(`测试点 ${sample}/${pub}/${hid}`)}`);
    } else {
      console.log(`  ${red('✗')} ${label} ${red(`发现 ${errors.length - before} 处问题`)}`);
    }
  }

  // ---------- 4. slug 唯一 + orderIndex 连续 + 解锁链 ----------
  const slugs = new Map();
  for (const { fileName, lv } of levels) {
    if (!isNonEmptyString(lv.slug)) continue;
    if (slugs.has(lv.slug)) {
      fail(`content/levels/${fileName}`, 'slug', `与 content/levels/${slugs.get(lv.slug)} 重复（${lv.slug}），slug 必须全局唯一`);
    } else {
      slugs.set(lv.slug, fileName);
    }
  }

  const ordered = levels
    .filter(({ lv }) => Number.isInteger(lv.orderIndex))
    .sort((a, b) => a.lv.orderIndex - b.lv.orderIndex);

  if (ordered.length !== levels.length) {
    fail('content/index.json', 'levels', '有关卡的 orderIndex 不是整数，无法排序，请先修正上面的错误');
  }

  if (levels.length === EXPECTED_LEVEL_COUNT) {
    const indexes = ordered.map(({ lv }) => lv.orderIndex);
    const expected = Array.from({ length: EXPECTED_LEVEL_COUNT }, (_, i) => i + 1);
    if (indexes.join(',') !== expected.join(',')) {
      fail(
        'content/index.json',
        'orderIndex',
        `期望从 1 到 ${EXPECTED_LEVEL_COUNT} 连续且不重复，实际是 [${indexes.join(', ')}]`,
      );
    }
  }

  for (const [i, { fileName, lv }] of ordered.entries()) {
    const prev = ordered[i - 1];
    if (i === 0) {
      if (lv.unlockAfterSlug !== null) {
        fail(
          `content/levels/${fileName}`,
          'unlockAfterSlug',
          `第一关（orderIndex=${lv.orderIndex}）期望写 null，实际是 ${JSON.stringify(lv.unlockAfterSlug)}`,
        );
      }
      continue;
    }
    const expectedPrev = prev.lv.slug;
    if (lv.unlockAfterSlug !== expectedPrev) {
      fail(
        `content/levels/${fileName}`,
        'unlockAfterSlug',
        `解锁链断了：orderIndex=${lv.orderIndex} 期望指向上一关 "${expectedPrev}"，实际是 ${JSON.stringify(lv.unlockAfterSlug)}`,
      );
    }
  }

  // 解锁目标必须真实存在（防止指到一个不存在的 slug）
  const slugSet = new Set(levels.map(({ lv }) => lv.slug));
  for (const { fileName, lv } of levels) {
    if (typeof lv.unlockAfterSlug === 'string' && !slugSet.has(lv.unlockAfterSlug)) {
      fail(`content/levels/${fileName}`, 'unlockAfterSlug', `指向的关卡 "${lv.unlockAfterSlug}" 不存在`);
    }
  }

  reportAndExit(levels.length);
}

function reportAndExit(passedCount = 0) {
  console.log('');
  if (errors.length === 0) {
    console.log(green(`✓ ${passedCount || EXPECTED_LEVEL_COUNT} 关全部通过校验`));
    process.exit(0);
  }

  console.log(red(`✗ 校验失败，共 ${errors.length} 处问题：`));
  console.log('');
  for (const err of errors) {
    console.log(`  ${red('•')} ${err.file}  →  ${err.field}`);
    console.log(`      ${err.message}`);
  }
  console.log('');
  console.log(red('请修正以上问题后重新运行 node scripts/seed-check.js'));
  process.exit(1);
}

main();
