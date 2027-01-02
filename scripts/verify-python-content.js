#!/usr/bin/env node
'use strict';

/**
 * Python 内容全量校验与标程实跑脚本（阶段 1）
 *
 * 检查项：
 *   1. bootstrap.loadContent() 无错（C++ + Python 全部 slug / orderIndex 零冲突）
 *   2. 12 道 Python 主线关 + 4 道 Python GESP 专项均符合洛谷级结构（10 测试点、3 sample、7 hidden、5 大章节、3 级提示）
 *   3. 每道题的 referenceCode 在本地 Python 上实跑全部 10 组测试点（共 160 组），严格比对 expectedStdout
 *   4. 4 个 Python 知识模块（8 篇）字段完整，且每个 relatedLevelSlugs 都真实存在于 Python 关卡中
 */

const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const { loadContent } = require('../src/db/bootstrap');

function detectPython() {
  const candidates = [process.env.PYTHON, 'python', 'python3'].filter(Boolean);
  for (const bin of candidates) {
    try {
      const out = execFileSync(bin, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      if (/Python\s+3\./i.test(out)) return { bin, version: out.trim() };
    } catch { /* try next */ }
  }
  throw new Error('未找到可用的 Python 3（已尝试 PYTHON 环境变量 / python / python3）');
}

function norm(s) {
  return String(s ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n+$/g, '');
}

const REQUIRED_SECTIONS = ['题目描述', '输入格式', '输出格式', '数据范围', '样例说明'];

function verifyProblem(p, pyBin, allSlugs, allOrders) {
  assert.ok(p.slug, '缺少 slug');
  assert.ok(!allSlugs.has(p.slug), `全库 slug 冲突: ${p.slug}`);
  allSlugs.add(p.slug);
  assert.ok(!allOrders.has(p.orderIndex), `全库 orderIndex 冲突: ${p.orderIndex} (${p.slug})`);
  allOrders.add(p.orderIndex);

  const st = String(p.statementMd || '');
  for (const sec of REQUIRED_SECTIONS) {
    assert.ok(new RegExp(`##\\s*${sec}`).test(st), `${p.slug} 缺少「## ${sec}」章节`);
  }
  assert.ok(p.inputFormatMd && p.inputFormatMd.trim().length >= 4, `${p.slug} 缺少 inputFormatMd`);
  assert.ok(p.outputFormatMd && p.outputFormatMd.trim().length >= 4, `${p.slug} 缺少 outputFormatMd`);
  assert.ok(p.referenceCode && p.referenceCode.trim().length >= 10, `${p.slug} 缺少 referenceCode`);

  const hints = Array.isArray(p.hints) ? p.hints : [];
  assert.strictEqual(hints.length, 3, `${p.slug} 需要 3 级提示`);

  const tcs = Array.isArray(p.testCases) ? p.testCases : [];
  assert.strictEqual(tcs.length, 10, `${p.slug} 需要严格 10 组测试点，实际 ${tcs.length}`);
  const samples = tcs.filter((t) => t.visibility === 'sample');
  const hidden = tcs.filter((t) => t.visibility !== 'sample');
  assert.strictEqual(samples.length, 3, `${p.slug} 需要 3 组 sample，实际 ${samples.length}`);
  assert.strictEqual(hidden.length, 7, `${p.slug} 需要 7 组 hidden，实际 ${hidden.length}`);

  const explainPart = st.split(/##\s*样例说明/)[1] || '';
  samples.forEach((t, i) => {
    assert.strictEqual(Number(t.seq), i + 1, `${p.slug} 样例 seq 必须从 1 连续`);
    assert.ok(/^样例\s*\d+：/.test(String(t.name || '')), `${p.slug} 样例命名不规范: ${t.name}`);
    assert.ok(new RegExp(`样例\\s*${i + 1}(?!\\d)`).test(explainPart), `${p.slug} 样例说明缺少样例 ${i + 1}`);
  });

  for (let i = 0; i < tcs.length; i += 1) {
    const tc = tcs[i];
    assert.strictEqual(Number(tc.seq), i + 1, `${p.slug} 测试点 seq 不连续`);
    const res = spawnSync(pyBin, ['-c', p.referenceCode], {
      input: tc.stdin,
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.strictEqual(res.status, 0, `${p.slug} 测试点 #${tc.seq} 标程退出码异常: ${res.stderr}`);
    const got = norm(res.stdout);
    const exp = norm(tc.expectedStdout);
    assert.strictEqual(got, exp, `${p.slug} 测试点 #${tc.seq} 输出不匹配\n期望: ${JSON.stringify(exp)}\n实际: ${JSON.stringify(got)}`);
  }
}

function main() {
  const py = detectPython();
  const content = loadContent();
  assert.ok(content, 'bootstrap.loadContent() 返回空');

  const pyLevels = content.pythonLevels || [];
  const pyGesp = content.pythonGesp || [];
  const pyMods = content.pythonKnowledge || [];

  assert.strictEqual(pyLevels.length, 12, `期望 12 道 Python 主线关，实际 ${pyLevels.length}`);
  assert.strictEqual(pyGesp.length, 4, `期望 4 道 Python GESP 专项，实际 ${pyGesp.length}`);
  assert.strictEqual(pyMods.length, 4, `期望 4 个 Python 知识模块，实际 ${pyMods.length}`);

  const allSlugs = new Set();
  const allOrders = new Set();

  // 记录 C++ 主线与 GESP，检查全库零冲突
  for (const lv of content.levels || []) {
    assert.ok(!allSlugs.has(lv.slug), `C++ slug 重复: ${lv.slug}`);
    allSlugs.add(lv.slug);
    assert.ok(!allOrders.has(lv.orderIndex), `C++ orderIndex 重复: ${lv.orderIndex}`);
    allOrders.add(lv.orderIndex);
  }
  for (const g of content.gesp || []) {
    assert.ok(!allSlugs.has(g.slug), `GESP C++ slug 重复: ${g.slug}`);
    allSlugs.add(g.slug);
    assert.ok(!allOrders.has(g.orderIndex), `GESP C++ orderIndex 重复: ${g.orderIndex}`);
    allOrders.add(g.orderIndex);
  }

  // 逐题结构 + 本地 Python 实跑校验
  const pySlugSet = new Set();
  for (const p of [...pyLevels, ...pyGesp]) {
    verifyProblem(p, py.bin, allSlugs, allOrders);
    pySlugSet.add(p.slug);
  }

  // 校验 Python 知识模块与讲义
  const kpSlugs = new Set();
  const modOrders = new Set();
  for (const m of content.knowledge || []) {
    modOrders.add(m.orderIndex);
    for (const pt of m.points || []) kpSlugs.add(pt.slug);
  }
  let pyPointCount = 0;
  for (const m of pyMods) {
    assert.strictEqual(m.subject, 'python', `模块 ${m.slug} subject 必须为 python`);
    assert.ok(!modOrders.has(m.orderIndex), `知识模块 orderIndex 冲突: ${m.orderIndex}`);
    modOrders.add(m.orderIndex);
    for (const pt of m.points || []) {
      assert.strictEqual(pt.subject, 'python', `讲义 ${pt.slug} subject 必须为 python`);
      assert.ok(!kpSlugs.has(pt.slug), `讲义 slug 冲突: ${pt.slug}`);
      kpSlugs.add(pt.slug);
      assert.ok(pt.title && pt.hook && pt.storyMd && pt.conceptMd && pt.codeSample, `讲义 ${pt.slug} 缺少核心字段`);
      assert.ok(Array.isArray(pt.examples) && pt.examples.length >= 4, `讲义 ${pt.slug} 至少需要 4 道例题`);
      assert.ok(Array.isArray(pt.notes) && pt.notes.length >= 5, `讲义 ${pt.slug} 至少需要 5 条速记`);
      assert.ok(Array.isArray(pt.pitfalls) && pt.pitfalls.length >= 3, `讲义 ${pt.slug} 至少需要 3 条踩坑`);
      for (const ls of pt.relatedLevelSlugs || []) {
        assert.ok(pySlugSet.has(ls), `讲义 ${pt.slug} 关联的 Python 关卡不存在: ${ls}`);
      }
      pyPointCount += 1;
    }
  }
  assert.strictEqual(pyPointCount, 8, `期望 8 篇 Python 讲义，实际 ${pyPointCount}`);

  console.log(
    `PYTHON CONTENT VERIFIED (${py.version}): ${pyLevels.length} levels + ${pyGesp.length} GESP = ` +
    `${pyLevels.length + pyGesp.length} problems, ${(pyLevels.length + pyGesp.length) * 10}/160 cases PASSED, ` +
    `${pyMods.length} modules / ${pyPointCount} lectures PASSED, 0 slug/orderIndex conflicts.`,
  );
}

main();
