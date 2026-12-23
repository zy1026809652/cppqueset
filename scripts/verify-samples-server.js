/**
 * 在服务器上运行：node verify-samples-server.js _verify_pack.json
 * 用 g++ 实跑每道题的 referenceCode，逐个样例点比对输出。
 * 输出 _verify_result.json：{ total, mismatch: [{slug,seq,stdin,expected,actual}] }
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const pack = JSON.parse(fs.readFileSync(process.argv[2] || '_verify_pack.json', 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cqverify-'));
const trim = (s) => String(s == null ? '' : s).replace(/\r/g, '').trim();
const mismatch = [];
let compiled = 0;
let failedCompile = [];

for (const p of pack) {
  const cpp = path.join(tmp, 'a.cpp');
  const exe = path.join(tmp, 'a.out');
  fs.writeFileSync(cpp, p.ref || '');
  const c = spawnSync('g++', ['-std=c++17', '-O2', '-o', exe, cpp], { encoding: 'utf8', timeout: 30000 });
  if (c.status !== 0) {
    failedCompile.push({ slug: p.slug, err: (c.stderr || '').slice(0, 200) });
    continue;
  }
  compiled += 1;
  for (const t of p.cases) {
    const r = spawnSync(exe, [], {
      input: t.stdin == null ? '' : String(t.stdin),
      encoding: 'utf8',
      timeout: 5000,
      maxBuffer: 4 << 20,
    });
    const actual = trim(r.stdout);
    const expected = trim(t.expectedStdout);
    if (actual !== expected) {
      mismatch.push({ slug: p.slug, seq: t.seq, name: t.name, stdin: t.stdin, expected, actual, status: r.status });
    }
  }
}

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}

const result = { totalProblems: pack.length, compiled, failedCompile, mismatchCount: mismatch.length, mismatch };
fs.writeFileSync('_verify_result.json', JSON.stringify(result));
console.log('compiled:', compiled, '/', pack.length, '| compile failures:', failedCompile.length, '| mismatches:', mismatch.length);
if (failedCompile.length) console.log('FAILED:', JSON.stringify(failedCompile.slice(0, 10)));
if (mismatch.length) console.log('MISMATCH SAMPLE:', JSON.stringify(mismatch.slice(0, 12)));
