#!/usr/bin/env node
/**
 * verify-refs.js —— 把 refs/*.cpp 真刀真枪提交一遍，确认老师看到的答案确实能 AC
 *
 * 用法：
 *   BASE=http://127.0.0.1:3001 USER=teacher PASS=xxx node scripts/verify-refs.js [--limit=10] [--only=io-ab]
 *
 * 为什么不在本地编译：作品环境没有 g++，判题服务就是唯一可信的编译环境。
 * 脚本会并发 2 条提交（与站内判题并发一致），每题等到 judged 才下一个。
 * 结果写到 /tmp/ref-verify.json，失败项带 verdict 与编译输出。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const REFS = path.join(ROOT, 'content', 'levels', 'refs');
const BASE = (process.env.BASE || 'http://127.0.0.1:3001').replace(/\/+$/, '');
const USER = process.env.USER || 'teacher';
const PASS = process.env.PASS || '';
const CONC = Number(process.env.CONC || 2);
const LIMIT = Number((process.argv.find((a) => a.startsWith('--limit=')) || '').split('=')[1] || 0);
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || '';

if (!PASS) {
  console.error('缺少 PASS 环境变量');
  process.exit(1);
}

let cookie = '';
let csrf = '';

async function api(pathname, opts = {}) {
  const res = await fetch(BASE + pathname, {
    ...opts,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(opts.body ? { 'content-type': 'application/json' } : {}),
      ...(csrf ? { 'x-csrf-token': csrf } : {}),
      ...(opts.headers || {}),
    },
  });
  const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  if (setCookie.length) cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* 非 JSON */ }
  return { status: res.status, json, text };
}

async function login() {
  const r = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: USER, password: PASS }),
  });
  if (r.status !== 200) throw new Error(`登录失败 ${r.status} ${r.text.slice(0, 120)}`);
  const me = await api('/api/auth/me');
  csrf = me.json.csrfToken;
  if (!csrf) throw new Error('没拿到 csrfToken');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function judgeOne(slug, code, token) {
  const sub = await api('/api/submissions', {
    method: 'POST',
    body: JSON.stringify({ levelSlug: slug, code, clientToken: token }),
  });
  if (sub.status < 200 || sub.status >= 300 || !sub.json || !sub.json.submissionId) {
    return { slug, verdict: 'SUBMIT_FAIL', detail: `${sub.status} ${sub.text.slice(0, 160)}` };
  }
  const id = sub.json.submissionId;
  for (let i = 0; i < 60; i += 1) {
    await sleep(2000);
    const r = await api(`/api/submissions/${id}`);
    if (r.status !== 200) continue;
    const j = r.json;
    if (j.status === 'judged' || j.status === 'failed') {
      return {
        slug,
        id,
        verdict: j.verdict || j.status,
        passed: j.passedTests,
        total: j.totalTests,
        detail: j.verdict === 'AC' ? '' : String(j.compileOutput || j.errorMessage || '').slice(0, 400),
      };
    }
  }
  return { slug, id, verdict: 'TIMEOUT' };
}

(async () => {
  await login();
  let files = fs.readdirSync(REFS).filter((f) => f.endsWith('.cpp'));
  if (ONLY) files = files.filter((f) => f.startsWith(ONLY));
  if (LIMIT) files = files.slice(0, LIMIT);

  console.log(`待验证 ${files.length} 题，并发 ${CONC}`);

  const results = [];
  let idx = 0;
  let done = 0;

  async function worker() {
    while (idx < files.length) {
      const file = files[idx];
      idx += 1;
      const slug = file.replace(/\.cpp$/, '');
      const code = fs.readFileSync(path.join(REFS, file), 'utf8');
      const token = `refchk${Date.now().toString(36)}${idx}`.slice(0, 36);
      let r;
      try {
        r = await judgeOne(slug, code, token);
      } catch (err) {
        r = { slug, verdict: 'ERROR', detail: err.message };
      }
      results.push(r);
      done += 1;
      const flag = r.verdict === 'AC' ? 'AC' : `!!${r.verdict}`;
      console.log(`[${done}/${files.length}] ${flag.padEnd(10)} ${slug}${r.total ? ` ${r.passed}/${r.total}` : ''}`);
      if (r.verdict !== 'AC' && r.detail) console.log(`    ${r.detail.replace(/\n/g, '\n    ').slice(0, 300)}`);
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONC, files.length) }, worker));

  const fail = results.filter((r) => r.verdict !== 'AC');
  fs.writeFileSync('/tmp/ref-verify.json', JSON.stringify(results, null, 2));
  console.log(`\n完成：${results.length - fail.length} AC，${fail.length} 未过`);
  if (fail.length) {
    console.log(fail.map((r) => `  ${r.slug}: ${r.verdict}${r.total ? ` ${r.passed}/${r.total}` : ''}`).join('\n'));
    process.exit(1);
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
