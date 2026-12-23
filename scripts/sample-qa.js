#!/usr/bin/env node
/**
 * 样例质量审计（洛谷水准标准，2026-12-18）
 *
 * 用法：
 *   node scripts/sample-qa.js                 # 全量
 *   node scripts/sample-qa.js <slug|文件路径>  # 指定若干题（slug = 去扩展名的文件名）
 *   node scripts/sample-qa.js --json          # 输出 JSON
 *
 * 只做静态检查；参考程序实跑由 scripts/verify-samples-server.js 在带 g++ 的机器上完成。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIRS = [path.join(ROOT, 'content/levels'), path.join(ROOT, 'content/levels/parts')];
const SECTIONS = ['题目描述', '输入格式', '输出格式', '数据范围', '样例说明'];

function loadAll() {
  const map = new Map();
  for (const dir of DIRS) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const full = path.join(dir, f);
      let o;
      try { o = JSON.parse(fs.readFileSync(full, 'utf8')); } catch (e) {
        map.set(f.replace(/\.json$/, ''), { __file: full, __parseError: e.message });
        continue;
      }
      map.set(o.slug || f.replace(/\.json$/, ''), { ...o, __file: full });
    }
  }
  return map;
}

function auditOne(o) {
  const errs = [];
  const warns = [];
  if (o.__parseError) return { slug: o.__file, errs: ['JSON 解析失败: ' + o.__parseError], warns };
  const st = String(o.statementMd || '');
  const tc = Array.isArray(o.testCases) ? o.testCases : [];
  const samples = tc.filter((t) => t && t.visibility === 'sample');
  const hidden = tc.filter((t) => t && t.visibility !== 'sample');

  // 1) 样例 / 隐藏数量（2026-12-20 起允许 10~20 组，seq 必须连续）
  if (tc.length < 10) errs.push(`测试点总数至少 10 组，实际 ${tc.length}`);
  if (tc.length > 20) errs.push(`测试点总数超过 20 组，实际 ${tc.length}`);
  if (tc.some((t, i) => Number(t && t.seq) !== i + 1)) errs.push('测试点 seq 必须从 1 连续编号');
  if (samples.length < 3) errs.push(`可见样例不足 3 组（实际 ${samples.length}）`);
  if (samples.length > 5) errs.push(`可见样例超过 5 组（实际 ${samples.length}，应只保留 3–5 组）`);
  if (hidden.length < 5) errs.push(`隐藏测试点不足 5 组（实际 ${hidden.length}）`);

  // 2) 样例编号 / 命名
  samples.forEach((t, i) => {
    if (Number(t.seq) !== i + 1) errs.push(`样例 #${i + 1} 的 seq 不是 ${i + 1}（实际 ${t.seq}）`);
    const name = String(t.name || '');
    if (!/^样例\s*\d+：/.test(name)) errs.push(`样例 ${i + 1} 的 name 不符合「样例 N：说明」格式：${JSON.stringify(name.slice(0, 24))}`);
    if (name.length > 48) errs.push(`样例 ${i + 1} 的 name 超过 48 字符（${name.length}）`);
    if (t.stdin == null || String(t.stdin).length === 0) errs.push(`样例 ${i + 1} 缺少 stdin`);
    if (t.expectedStdout == null || String(t.expectedStdout).length === 0) errs.push(`样例 ${i + 1} 缺少 expectedStdout`);
  });

  // 3) 样本去重、非空
  const seen = new Map();
  samples.forEach((t, i) => {
    const key = String(t.stdin ?? '').replace(/\r/g, '').trim();
    if (seen.has(key)) errs.push(`样例 ${i + 1} 与样例 ${seen.get(key)} 输入重复`);
    else seen.set(key, i + 1);
  });

  // 4) 题面结构
  for (const s of SECTIONS) {
    const re = new RegExp(`##\\s*${s}`);
    if (!re.test(st)) errs.push(`题面缺少「## ${s}」章节`);
  }
  if (/\*\*例子\*\*/.test(st)) errs.push('题面仍在用旧的「**例子**」块，应删除（样例由页面样例区渲染）');
  if (/```/.test(st) && /样例\s*\d/.test(st.split('## 样例说明')[0] || '')) {
    // 允许在题目描述里出现行内代码，但样例区重复代码块视为旧格式
    warns.push('题面「样例说明」之前仍出现代码块，确认不是重复的样例输入输出');
  }
  const explainPart = (st.split(/##\s*样例说明/)[1] || '');
  samples.forEach((t, i) => {
    if (!new RegExp(`样例\\s*${i + 1}(?!\\d)`).test(explainPart)) errs.push(`样例说明没有解释样例 ${i + 1}`);
  });
  if (explainPart.replace(/\s+/g, '').length < 20 * samples.length) {
    warns.push('样例说明偏短，建议逐组写清「为什么得到这个输出」');
  }

  // 5) 输入输出格式
  if (!o.inputFormatMd || String(o.inputFormatMd).trim().length < 4) errs.push('缺少 inputFormatMd');
  if (!o.outputFormatMd || String(o.outputFormatMd).trim().length < 4) errs.push('缺少 outputFormatMd');
  if (!/≤|<=|不超过|以内|范围/.test(st + String(o.inputFormatMd))) warns.push('题面/输入格式未写明数据范围约束');

  // 6) 参考程序
  if (!o.referenceCode || String(o.referenceCode).length < 20) errs.push('缺少 referenceCode');

  return { slug: o.slug, title: o.title, samples: samples.length, hidden: hidden.length, errs, warns };
}

function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const targets = args.filter((a) => !a.startsWith('--'));
  const all = loadAll();
  let items = [];
  if (targets.length) {
    for (const t of targets) {
      const key = t.replace(/\.json$/, '').replace(/\\/g, '/').split('/').pop();
      const hit = all.get(key) || [...all.values()].find((x) => x.__file && x.__file.endsWith(t));
      if (!hit) { items.push({ slug: key, errs: ['找不到题目文件'], warns: [] }); continue; }
      items.push(auditOne(hit));
    }
  } else {
    items = [...all.values()].map(auditOne);
  }
  const bad = items.filter((x) => x.errs.length);
  if (asJson) {
    console.log(JSON.stringify({ total: items.length, failed: bad.length, items }, null, 2));
  } else {
    console.log(`审计 ${items.length} 题：通过 ${items.length - bad.length}，不通过 ${bad.length}`);
    for (const x of bad.slice(0, 60)) {
      console.log(`\n✗ ${x.slug}（样例 ${x.samples}/隐藏 ${x.hidden}）${x.title ? '· ' + x.title : ''}`);
      x.errs.slice(0, 8).forEach((e) => console.log('   - ' + e));
      x.warns.slice(0, 3).forEach((e) => console.log('   ~ ' + e));
    }
    if (bad.length > 60) console.log(`\n……还有 ${bad.length - 60} 题不通过`);
  }
  process.exitCode = bad.length ? 1 : 0;
}

main();
