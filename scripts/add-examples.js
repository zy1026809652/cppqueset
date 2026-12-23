#!/usr/bin/env node
/**
 * add-examples.js —— 给每道题补足 10 个样例
 *
 * 做法：
 *   1) 先用参考解法跑一遍现有测试点，全部对上才继续（防止解法本身有错）；
 *   2) 用 gen(i) 生成 8 组新输入，solve 算出标准答案；
 *   3) 作为 visibility='example' 追加到 testCases —— 只展示，不参与判题、不改变积分。
 *
 * 为什么不用 sample：sample 会被判题当测试点跑，10 个样例就会让每题分数翻倍、
 * 判题时间翻倍。example 是「给人看的样例」，判题仍用原来的 6 个测试点。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const { solvers: s1 } = require('./ref-solvers-1');
const { solvers: s2 } = require('./ref-solvers-2');
const SOLVERS = new Map([...s1, ...s2].map((x) => [x.slug, x]));

const WANT = 10;      // 每题展示的样例总数
const norm = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

let done = 0;
const problems = [];

for (const f of fs.readdirSync(LEVEL_DIR).filter((x) => x.endsWith('.json'))) {
  const file = path.join(LEVEL_DIR, f);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sol = SOLVERS.get(json.slug);
  if (!sol) { problems.push(`${json.slug}: 没有参考解法`); continue; }

  const base = (json.testCases || []).filter((tc) => tc.visibility !== 'example');
  const sampleCount = base.filter((tc) => tc.visibility === 'sample').length;

  // 1) 安全校验：解法必须与题库现有答案一致
  const mism = base.find((tc) => norm(sol.solve(tc.stdin)) !== norm(tc.expectedStdout));
  if (mism) { problems.push(`${json.slug}: 解法与测试点 #${mism.seq} 不符，跳过`); continue; }

  // 2) 生成新样例（去重：输入不能与已有任何测试点相同）
  const seen = new Set(base.map((tc) => norm(tc.stdin)));
  const extra = [];
  for (let i = 0; i < 40 && sampleCount + extra.length < WANT; i += 1) {
    let stdin;
    try { stdin = String(sol.gen(i)); } catch { break; }
    const key = norm(stdin);
    if (!key || seen.has(key)) continue;
    let out;
    try { out = String(sol.solve(stdin)); } catch { continue; }
    if (!out.length) continue;
    seen.add(key);
    extra.push({ stdin, expectedStdout: out });
  }

  if (!extra.length) { problems.push(`${json.slug}: 生成不出新样例`); continue; }

  // 3) 写回：原有测试点不动，example 追加在后
  const nextSeq = base.reduce((m, tc) => Math.max(m, tc.seq || 0), 0) + 1;
  const examples = extra.map((e, i) => ({
    seq: nextSeq + i,
    name: `样例${sampleCount + i + 1}`,
    stdin: e.stdin,
    expectedStdout: e.expectedStdout,
    visibility: 'example',
    compareMode: 'trimmed',
  }));

  json.testCases = [...base, ...examples];
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
  done += 1;
  const total = sampleCount + examples.length;
  if (total < WANT) problems.push(`${json.slug}: 只有 ${total} 个样例`);
}

console.log(`✓ 已更新 ${done} 道题（每题 ${WANT} 个样例：现有 sample + 新增 example）`);
if (problems.length) {
  console.log('需要看一下：');
  problems.forEach((p) => console.log('  - ' + p));
}
