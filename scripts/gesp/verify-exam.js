/**
 * scripts/gesp/verify-exam.js —— 校验「考级题」补写的参考答案
 *
 * 用法：node scripts/gesp/verify-exam.js content/gesp/_sol_a.json [--only=2023-06|5]
 *   对 _missing.json 里每道题，用它的参考答案编译，跑官方样例逐字比对。
 *   输出 PASS / FAIL 列表与统计；有 FAIL 时退出码 1。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const GPP = process.env.GPP || 'C:/Program Files (x86)/Dev-Cpp/MinGW64/bin/g++.exe';
const missing = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'gesp', '_drafts', '_missing.json'), 'utf8'));

const file = process.argv[2];
if (!file) { console.error('用法: node scripts/gesp/verify-exam.js <solutions.json>'); process.exit(2); }
const sols = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));

const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7) : null;

const key = (x) => `${x.session}|${x.grade}|${x.part}`;
const solMap = new Map(sols.map((s) => [key(s), s]));

const norm = (s) => String(s || '')
  .replace(/\r\n/g, '\n')
  .split('\n')
  .map((l) => l.replace(/[ \t]+$/g, ''))
  .join('\n')
  .replace(/\n+$/g, '');

const WORK = path.join(ROOT, '.cache', 'verify-exam');
fs.mkdirSync(WORK, { recursive: true });

let pass = 0;
const fails = [];
const missed = [];

for (const m of missing) {
  if (only && String(m.grade) !== only && m.session !== only) continue;
  const s = solMap.get(key(m));
  if (!s || !s.referenceCode || !s.referenceCode.trim()) { missed.push(m); continue; }

  const tag = `${m.session}_g${m.grade}_p${m.part}`.replace(/[^A-Za-z0-9_]/g, '');
  const src = path.join(WORK, tag + '.cpp');
  const exe = path.join(WORK, tag + '.exe');
  fs.writeFileSync(src, s.referenceCode);

  const comp = cp.spawnSync(GPP, ['-std=c++11', '-O2', '-o', exe, src], { timeout: 60000 });
  if (comp.status !== 0) {
    fails.push({ ...m, why: 'compile: ' + String(comp.stderr || '').slice(0, 160) });
    continue;
  }

  let ok = true;
  let why = '';
  for (const [i, tc] of (m.samples || []).entries()) {
    const run = cp.spawnSync(exe, [], { input: tc.stdin, timeout: 5000, maxBuffer: 8 * 1024 * 1024 });
    const out = run.stdout ? run.stdout.toString() : '';
    if (run.status !== 0) { ok = false; why = `样例${i + 1} 运行失败 exit=${run.status}`; break; }
    if (norm(out) !== norm(tc.expectedStdout)) {
      ok = false;
      why = `样例${i + 1} 输出不符\n      期望: ${JSON.stringify(norm(tc.expectedStdout).slice(0, 60))}\n      实际: ${JSON.stringify(norm(out).slice(0, 60))}`;
      break;
    }
  }
  if (ok) pass += 1; else fails.push({ ...m, why });
}

console.log(`通过 ${pass} / ${pass + fails.length}（缺答案 ${missed.length}）`);
fails.slice(0, 40).forEach((f) => console.log(`  ✗ ${f.session} G${f.grade} P${f.part} 「${f.title}」: ${f.why}`));
if (missed.length) {
  console.log('尚未提交答案:', missed.map((m) => `${m.session} G${m.grade} P${m.part} ${m.title}`).slice(0, 30).join(' / '));
}
if (fails.length) process.exit(1);
