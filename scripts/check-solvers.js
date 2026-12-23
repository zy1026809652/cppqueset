#!/usr/bin/env node
/** 用现成测试点校验参考解法：全部对上才允许用它生成新样例 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const { solvers: s1 } = require('./ref-solvers-1');
const { solvers: s2 } = require('./ref-solvers-2');
const { solvers: s3 } = require('./parts-extra');
const SOLVERS = new Map([...s1, ...s2, ...s3].map((x) => [x.slug, x]));

const norm = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

let ok = 0;
const fails = [];
const missing = [];

// 主关 + 关内第二题都要校验：以前只扫 LEVEL_DIR，
// parts/ 是子目录被 readdirSync 的 .json 过滤静默跳过，625 个测试点无人守护。
const DIRS = [LEVEL_DIR, path.join(LEVEL_DIR, 'parts')];
for (const dir of DIRS) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const json = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const sol = SOLVERS.get(json.slug);
    if (!sol) { missing.push(json.slug); continue; }
    const bad = [];
    for (const tc of json.testCases || []) {
      let got;
      try { got = norm(sol.solve(tc.stdin)); } catch (e) { got = 'THROW:' + e.message; }
      const want = norm(tc.expectedStdout);
      if (got !== want) bad.push({ seq: tc.seq, want: want.slice(0, 60), got: got.slice(0, 60) });
    }
    if (bad.length) fails.push({ slug: json.slug, bad: bad.slice(0, 2), total: (json.testCases || []).length });
    else ok += 1;
  }
}

console.log(`通过 ${ok} 题 / 失败 ${fails.length} / 缺解法 ${missing.length}`);
fails.forEach((f) => {
  console.log(`✗ ${f.slug}（${f.total} 个测试点，前 ${f.bad.length} 处不符）`);
  f.bad.forEach((b) => console.log(`   #${b.seq} 期望「${b.want}」实得「${b.got}」`));
});
if (missing.length) console.log('缺解法：' + missing.join(', '));
process.exit(fails.length || missing.length ? 1 : 0);
