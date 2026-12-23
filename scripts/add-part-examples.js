#!/usr/bin/env node
/** 给 52 道第二题补足 10 个样例（同样先用现有 4 个测试点校验解法） */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'content', 'levels', 'parts');
const { solvers } = require('./parts-extra');
const MAP = new Map(solvers.map((x) => [x.slug, x]));

const WANT = 10;
const norm = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

let ok = 0;
const bad = [];

for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json'))) {
  const file = path.join(DIR, f);
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const sol = MAP.get(json.slug);
  if (!sol) { bad.push(`${json.slug}: 缺解法`); continue; }

  const base = (json.testCases || []).filter((tc) => tc.visibility !== 'example');
  const sampleCount = base.filter((tc) => tc.visibility === 'sample').length;

  const mism = base.find((tc) => norm(sol.solve(tc.stdin)) !== norm(tc.expectedStdout));
  if (mism) {
    bad.push(`${json.slug}: #${mism.seq} 期望「${norm(mism.expectedStdout)}」实得「${norm(sol.solve(mism.stdin))}」`);
    continue;
  }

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

  const nextSeq = base.reduce((m, tc) => Math.max(m, tc.seq || 0), 0) + 1;
  json.testCases = [...base, ...extra.map((e, i) => ({
    seq: nextSeq + i,
    name: `样例${sampleCount + i + 1}`,
    stdin: e.stdin,
    expectedStdout: e.expectedStdout,
    visibility: 'example',
    compareMode: 'trimmed',
  }))];
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
  ok += 1;
}

console.log(`✓ 第二题补样例：${ok} 道`);
if (bad.length) { console.log('需要看一下：'); bad.forEach((b) => console.log('  - ' + b)); process.exit(1); }
