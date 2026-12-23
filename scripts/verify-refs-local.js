#!/usr/bin/env node
/**
 * verify-refs-local.js —— 本地编译 + 跑数据，检查参考答案是否真的 AC
 *
 * 用 Dev-Cpp 自带的 MinGW g++（4.9.2，-std=c++11）编译，再拿该题 10 组
 * testCases 逐组比对。比走线上判题快两个数量级，适合每次改完参考解就跑一遍。
 *
 * 用法：node scripts/verify-refs-local.js [--only=io-ab] [--keep]
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const LEVEL_DIR = path.join(ROOT, 'content', 'levels');
const PARTS_DIR = path.join(LEVEL_DIR, 'parts');
const REFS = path.join(LEVEL_DIR, 'refs');
const TMP = path.join(ROOT, '.refbuild');

const GPP = process.env.GPP || 'C:/Program Files (x86)/Dev-Cpp/MinGW64/bin/g++.exe';
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || '';
const KEEP = process.argv.includes('--keep');

const norm = (s) => String(s).replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();

// slug -> 题目 JSON
const bySlug = new Map();
for (const dir of [LEVEL_DIR, PARTS_DIR]) {
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    bySlug.set(j.slug, j);
  }
}

fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });

let files = fs.readdirSync(REFS).filter((f) => f.endsWith('.cpp')).sort();
if (ONLY) files = files.filter((f) => f.startsWith(ONLY));

const fails = [];
let ok = 0;

for (const file of files) {
  const slug = file.replace(/\.cpp$/, '');
  const item = bySlug.get(slug);
  if (!item) {
    fails.push({ slug, reason: '找不到对应关卡 JSON' });
    continue;
  }
  const exe = path.join(TMP, `${slug}.exe`);
  const src = path.join(REFS, file);

  try {
    execFileSync(GPP, ['-std=c++11', '-O2', '-pipe', '-o', exe, src], {
      stdio: ['ignore', 'ignore', 'pipe'],
      timeout: 30000,
    });
  } catch (err) {
    const msg = err.stderr ? err.stderr.toString() : err.message;
    fails.push({ slug, reason: `编译失败：${msg.split('\n').slice(0, 3).join(' | ')}` });
    continue;
  }

  const cases = item.testCases || [];
  let bad = null;
  for (const tc of cases) {
    let out = '';
    try {
      out = execFileSync(exe, [], {
        input: tc.stdin,
        timeout: 8000,
        maxBuffer: 32 * 1024 * 1024,
      }).toString();
    } catch (err) {
      bad = `测试点 ${tc.seq} 运行失败：${err.message.slice(0, 120)}`;
      break;
    }
    const want = tc.expectedStdout;
    let same;
    if (tc.compareMode === 'float') {
      const a = norm(out).split(/\s+/).map(Number);
      const b = norm(want).split(/\s+/).map(Number);
      same = a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
    } else if (tc.compareMode === 'exact') {
      same = out.replace(/\r\n/g, '\n') === String(want);
    } else {
      same = norm(out) === norm(want);
    }
    if (!same) {
      bad = `测试点 ${tc.seq} 不一致\n    输入 ${JSON.stringify(tc.stdin).slice(0, 80)}\n    期望 ${JSON.stringify(want).slice(0, 120)}\n    实得 ${JSON.stringify(out).slice(0, 120)}`;
      break;
    }
  }

  if (bad) fails.push({ slug, reason: bad });
  else ok += 1;
}

if (!KEEP) fs.rmSync(TMP, { recursive: true, force: true });

console.log(`通过 ${ok}/${files.length}`);
if (fails.length) {
  console.log('');
  for (const f of fails) console.log(`× ${f.slug}\n  ${f.reason.replace(/\n/g, '\n  ')}`);
  process.exit(1);
}
