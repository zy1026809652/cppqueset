#!/usr/bin/env node
/**
 * kb-verify-samples.js —— 用服务器上的 g++ 逐题核对「样例输入 / 样例输出」
 *
 * 题面里的样例是学生唯一能自测的东西，写错比不写更糟。
 * 本脚本把每道模板/变形题的讲解代码抽出来，喂题面写的样例输入，
 * 在服务器上真编译真运行，逐字符比对输出。
 *
 * 用法：
 *   node scripts/kb-verify-samples.js            # 全部模块
 *   node scripts/kb-verify-samples.js 12-diff    # 只查某个模块
 *   node scripts/kb-verify-samples.js --jobs     # 只导出 jobs.json（不连服务器）
 *
 * 依赖：能 scp/ssh 到 129.204.5.3（密钥 ~/.ssh/cppquest_deploy），服务器上有 g++。
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const os = require('os');

const { loadAll } = require('./kb-sources');
const SSH_KEY = path.join(os.homedir(), '.ssh', 'cppquest_deploy');
const HOST = 'ubuntu@129.204.5.3';
const REMOTE = '/tmp/kbverify-' + Date.now().toString(36);   // 每次用独立目录：并行跑会互相覆盖 w.cpp

const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith('--')) || '';
const jobsOnly = args.includes('--jobs');

function extractSamples(q) {
  const text = String(q || '').replace(/\r\n/g, '\n');
  const grab = (label) => {
    const re = new RegExp('\\*\\*' + label + '\\*\\*\\s*\\n+```[a-zA-Z]*\\n([\\s\\S]*?)\\n```');
    const m = re.exec(text);
    return m ? m[1] : null;
  };
  return { input: grab('样例输入'), output: grab('样例输出') };
}

/** 讲解里的 ```cpp 代码块，从后往前排（最后一段通常是完整程序） */
function solutionCodes(a) {
  const blocks = String(a || '').match(/```cpp\n[\s\S]*?\n```/g) || [];
  return blocks
    .map((b) => b.replace(/^```cpp\n/, '').replace(/\n```$/, ''))
    .reverse();
}

/** 「（本题没有输入）」这类占位文字不该真的喂给程序 */
const NO_INPUT = /没有输入|不读[^\n]{0,6}输入|无输入|无需输入|不需要输入|^无$|^空$/;
function normalizeStdin(raw) {
  if (raw == null) return '';
  const t = String(raw).replace(/\r/g, '');
  if (!t.trim() || NO_INPUT.test(t.trim())) return '';
  return t.endsWith('\n') ? t : t + '\n';
}

const jobs = [];
for (const src of loadAll().filter((x) => !only || x.file.includes(only))) {
  const doc = src;
  for (const p of src.points) {
    for (const e of p.examples || []) {
      if (e.tag !== '模板' && e.tag !== '变形') continue;
      const s = extractSamples(e.q);
      if (s.output == null) continue;          // 没有样例输出的题不用验
      const codes = solutionCodes(e.a);
      if (!codes.length) continue;
      jobs.push({
        id: `${doc.slug}__${p.slug}__${e.tag}`.replace(/[^\w\u4e00-\u9fa5-]/g, '_'),
        where: `${src.file.replace('.json', '')}/${p.slug}/${e.tag}`,
        codes,
        stdin: normalizeStdin(s.input),
        expected: s.output,
      });
    }
  }
}

const jobsFile = path.join(os.tmpdir(), 'kb-jobs.json');
fs.writeFileSync(jobsFile, JSON.stringify(jobs), 'utf8');
console.log(`待核对 ${jobs.length} 道题（${jobsFile}）`);
if (jobsOnly) process.exit(0);

const runner = `
const fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = '${REMOTE}';
const jobs = JSON.parse(fs.readFileSync(path.join(dir, 'jobs.json'), 'utf8'));
const norm = (s) => String(s).replace(/\\r/g, '').split('\\n').map((l) => l.replace(/\\s+$/, '')).join('\\n').replace(/\\n+$/, '');
const out = [];
for (const j of jobs) {
  const base = path.join(dir, 'w');
  const res = { id: j.id, where: j.where, ok: false };
  let lastErr = '';
  const codes = j.codes || (j.code ? [j.code] : []);
  for (let k = 0; k < codes.length; k++) {
    fs.writeFileSync(base + '.cpp', codes[k]);
    try {
      cp.execFileSync('g++', ['-std=c++11', '-O0', '-o', base + '.out', base + '.cpp'], { stdio: 'pipe', timeout: 30000 });
    } catch (err) {
      lastErr = String(err.stderr || err.message || err);
      continue;                      // 这段编不过，试前一段
    }
    const r = cp.spawnSync(base + '.out', { input: j.stdin, timeout: 5000, maxBuffer: 1 << 20 });
    const got = norm(r.stdout || '');
    const want = norm(j.expected || '');
    res.ok = got === want;
    res.usedBlock = codes.length - k;      // 用的是讲解里的第几段（从 1 数）
    if (!res.ok) { res.got = got.slice(0, 300); res.want = want.slice(0, 300); res.code = r.status; }
    lastErr = '';
    break;
  }
  if (lastErr) res.error = lastErr.slice(0, 300);
  out.push(res);
}
fs.writeFileSync(path.join(dir, 'result.json'), JSON.stringify(out));
console.log('checked', out.length, 'failed', out.filter((x) => !x.ok).length);
`;

const runnerFile = path.join(os.tmpdir(), 'kb-runner.js');
fs.writeFileSync(runnerFile, runner, 'utf8');

const ssh = (cmd) => execFileSync('ssh', ['-i', SSH_KEY, '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', HOST, cmd], { stdio: 'pipe' }).toString();
const scp = (src, dst) => execFileSync('scp', ['-i', SSH_KEY, '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', src, `${HOST}:${dst}`], { stdio: 'pipe' });

ssh(`rm -rf ${REMOTE} && mkdir -p ${REMOTE}`);
scp(jobsFile, `${REMOTE}/jobs.json`);
scp(runnerFile, `${REMOTE}/runner.js`);
console.log(ssh(`node ${REMOTE}/runner.js`).trim());

const resultFile = path.join(os.tmpdir(), 'kb-result.json');
execFileSync('scp', ['-i', SSH_KEY, '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', `${HOST}:${REMOTE}/result.json`, resultFile], { stdio: 'pipe' });
const results = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
const failed = results.filter((r) => !r.ok);
const noProgram = failed.filter((r) => r.error);
const mismatch = failed.filter((r) => !r.error);
console.log(`\n合格 ${results.length - failed.length} / ${results.length}（输出对不上 ${mismatch.length}，讲解里没有可运行程序 ${noProgram.length}）`);
mismatch.slice(0, 40).forEach((r) => {
  console.log('\n✗ ' + r.where + (r.usedBlock ? `（用的是讲解第 ${r.usedBlock} 段代码）` : ''));
  console.log('  期望：' + JSON.stringify(r.want));
  console.log('  实际：' + JSON.stringify(r.got));
});
noProgram.slice(0, 40).forEach((r) => {
  console.log('\n? ' + r.where + '：讲解里的代码都编译不过');
  console.log('  ' + r.error.replace(/\n/g, ' | ').slice(0, 160));
});
if (failed.length) {
  const lines = ['# 样例核对不通过清单', '', `共 ${failed.length} 道（输出对不上 ${mismatch.length}，没有可运行程序 ${noProgram.length}）`, ''];
  mismatch.forEach((r) => lines.push(`- **${r.where}**（讲解第 ${r.usedBlock} 段）\n  - 期望：${JSON.stringify(r.want || '')}\n  - 实际：${JSON.stringify(r.got || '')}`));
  noProgram.forEach((r) => lines.push(`- **${r.where}**：讲解里的代码都编译不过\n  - ${r.error.replace(/\n/g, ' | ').slice(0, 200)}`));
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'kb-sample-mismatch.md'), lines.join('\n') + '\n', 'utf8');
  console.log('\n清单已写入 docs/kb-sample-mismatch.md');
}
process.exit(failed.length ? 1 : 0);
