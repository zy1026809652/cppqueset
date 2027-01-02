'use strict';

/**
 * 【教师后台部 · ops】关卡路由
 *
 *   GET  /levels                    列表（含 unlocked / progressStatus / bestVerdict / hintMax）
 *   GET  /levels/:slug              题面 + 样例 + 已开的提示 + 拓展资源
 *   POST /levels/:slug/hints/:n     开第 n 级提示，记 hint_usage，不扣分
 *
 * 关键约定：
 *   - 未解锁的关卡：题面照给（可以预习），但样例给空数组、提示与提交一律拒
 *   - hidden 测试点永远不下发（查询层就只取 visibility='sample'）
 *   - hints 只下发学生已经开过的那几级，否则 F12 就能白看答案
 */

const express = require('express');

const { requireAuth } = require('../middleware/auth');
const { badRequest, forbidden, notFound, tooMany } = require('../middleware/errors');
const levels = require('../db/queries/levels');
const submissionsQueries = require('../db/queries/submissions');
const focusControl = require('../lib/focus-control');

const STUDENT_MINIMAL_TEMPLATE = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    return 0;\n}\n';

const router = express.Router();

// Express 4 不会自动捕获 async 异常，漏一个就是未处理的 Promise 拒绝
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

/* ------------------------------------------------------------
 * 知识库反向索引：关卡 slug → 关联的知识篇。
 * relatedLevelSlugs 只存在于 content/knowledge/modules/*.json，
 * 数据库表没这个字段 —— 启动后第一次访问时扫描一次并缓存。
 * ---------------------------------------------------------- */
let kbIndexCache = null;
function kbIndex() {
  if (kbIndexCache) return kbIndexCache;
  const map = {};
  const pathMod = require('node:path');
  const fs = require('node:fs');
  const dirs = [
    pathMod.resolve(__dirname, '../../content/knowledge/modules'),
    pathMod.resolve(__dirname, '../../content/python/knowledge/modules'),
  ];
  for (const dir of dirs) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
        const m = JSON.parse(fs.readFileSync(pathMod.join(dir, f), 'utf8'));
        for (const p of m.points || []) {
          for (const ls of (Array.isArray(p.relatedLevelSlugs) ? p.relatedLevelSlugs : [])) {
            if (!Array.isArray(map[ls])) map[ls] = [];
            map[ls].push({ module: m.slug, slug: p.slug, title: p.title, subject: m.subject || 'cpp' });
            if (map[ls].length >= 4) break;   // 每关最多带 4 篇，别把侧栏撑爆
          }
        }
      }
    } catch {
      /* content 目录不在或读取失败时跳过 */
    }
  }
  kbIndexCache = map;
  return map;
}

router.get('/levels', requireAuth, wrap(async (req, res) => {
  const rawSubj = String(req.query.subject || 'cpp').toLowerCase();
  const subject = ['cpp', 'python', 'scratch', 'all'].includes(rawSubj) ? rawSubj : 'cpp';
  const rows = await levels.listForUser(req.user.id, 'main', subject);
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ levels: rows });
}));

router.get('/levels/:slug', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));

  const row = await levels.detailForUser(req.user.id, slug);
  if (!row) return next(notFound('找不到这一关，可能老师已经把它下线了'));

  const locked = !row.unlocked;

  // 未解锁时样例不给：样例就是「这一关要干什么」的一半答案
  // 隐藏测试点严格仅教师端可见，学生账号绝不下发
  const isTeacher = req.user.role === 'teacher';
  const [samples, allTests, hints, resources, parts] = await Promise.all([
    locked ? [] : levels.samplesForLevel(row.id),
    isTeacher ? submissionsQueries.testsForLevel(row.id) : [],
    levels.hintsForLevel(row.id, row.hintOpened),
    levels.resourcesForLevel(row.id),
    levels.partsForLevel(row.id, req.user.id),
  ]);
  const hiddenTestCases = isTeacher
    ? (allTests || []).filter((t) => t && t.visibility !== 'sample').sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0))
    : [];

  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    level: {
      slug: row.slug,
      orderIndex: row.orderIndex,
      title: row.title,
      section: row.section,
      topic: row.topic,
      difficulty: row.difficulty,
      partNo: row.partNo,
      parentLevelId: row.parentLevelId,
      isDrill: row.isDrill === true,
      statementMd: row.statementMd,
      inputFormatMd: row.inputFormatMd,
      outputFormatMd: row.outputFormatMd,
      // C++ 非教师账号统一给最小模板；Python 题直接返回题目自有 Python 模板（不含答案）
      starterCode: row.subject === 'python'
        ? (row.starterCode || '# 在这里写你的 Python 代码\n')
        : (req.user.role === 'teacher' ? (row.starterCode || STUDENT_MINIMAL_TEMPLATE) : STUDENT_MINIMAL_TEMPLATE),
      // 参考答案与解析只给老师：学生拿到就能直接抄，这里必须按角色裁掉
      referenceCode: req.user.role === 'teacher' ? (row.referenceCode || null) : null,
      solutionMd: req.user.role === 'teacher' ? (row.solutionMd || null) : null,
      sourceName: row.sourceName || null,
      sourceUrl: row.sourceUrl || null,
      track: row.track || 'main',
      subject: row.subject || 'cpp',
      problemType: row.problemType || 'oj',
      allowedLanguages: Array.isArray(row.allowedLanguages) && row.allowedLanguages.length ? row.allowedLanguages : ['cpp', 'python'],
      grade: row.grade || null,
      examSession: row.examSession || null,
      displayTimeLimitMs: row.displayTimeLimitMs,
      memoryLimitMb: row.memoryLimitMb,
      testCount: row.testCount,
      // 地图按 GESP 一级→八级排列：关卡页也带上级别，学生一眼知道这关属于哪一级考纲
      grade: row.grade || null,
    },
    samples,
    hiddenTestCases,
    hints,
    resources,
    // 知识库反向入口：与这一关相关联的知识篇（relatedLevelSlugs 在 content JSON 里维护）
    // 第二题通常没有单独配故事，就沿用同关第一题的那几篇，别让进阶题变成求助死角
    relatedPoints: kbIndex()[slug] || (parts[0] && kbIndex()[parts[0].slug]) || [],
    // 关内两题：第一题是地图上的主关，第二题是同知识点的进阶版
    parts,
    hintMax: row.hintMax,
    hintOpened: row.hintOpened,
    locked,
  });
}));

// 找回上次通过的代码：学生自己看自己的最佳提交，不涉及他人数据
router.get('/levels/:slug/best-code', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));

  const row = await levels.detailForUser(req.user.id, slug);
  if (!row) return next(notFound('找不到这一关，可能老师已经把它下线了'));

  const best = await levels.bestCodeForUser(req.user.id, row.id);
  res.set('Cache-Control', 'no-store');
  if (!best) return res.status(404).json({ error: { code: 'NO_PASS', message: '这一关还没有通过的记录' } });
  return res.status(200).json({
    id: best.id,
    sourceCode: best.sourceCode,
    createdAt: best.createdAt,
  });
}));

/**
 * 在线自测：用自定义输入跑一次代码，不落库、不计分、不推进度、不解锁。
 * 每个 OJ 关卡页都能用；同一学生 60 秒最多 30 次、同时只允许 1 次在跑。
 */
const configForJudge = require('../config');
const localJudge = require('../judge/local');
const judge0 = require('../judge/judge0');
const { explain } = require('../lib/gcc-zh');
const { explain: explainPy } = require('../lib/py-zh');
const { judgeOne } = require('../lib/verdict');

const SELF_TEST_MAX_PER_MIN = 30;
const SELF_TEST_STDIN_MAX = 64 * 1024;
const selfTestHits = new Map();
const selfTestBusy = new Set();

function selfTestAllow(userId) {
  const now = Date.now();
  if (selfTestHits.size > 5000) selfTestHits.clear();
  const list = (selfTestHits.get(userId) || []).filter((t) => now - t < 60_000);
  if (list.length >= SELF_TEST_MAX_PER_MIN) {
    selfTestHits.set(userId, list);
    return false;
  }
  list.push(now);
  selfTestHits.set(userId, list);
  return true;
}

async function executeJudgeCase(args, stdinFallback = '') {
  const mode = configForJudge.judgeMode;
  if (mode === 'mock') {
    return {
      statusId: 3,
      compile: { ok: true, output: '' },
      run: { stdout: stdinFallback, stderr: '', exitCode: 0, timeSec: 0, timedOut: false, memoryExceeded: false },
    };
  }
  if (mode === 'local') {
    return localJudge.execute(args);
  }
  return judge0.execute(args);
}

function validateSampleCode(code) {
  if (code.trim() === '') return '代码不能为空，先写几行再试';
  if (code.length > configForJudge.maxCodeChars) {
    return `代码太长了（最多 ${configForJudge.maxCodeChars} 个字符）`;
  }
  if (Buffer.byteLength(code, 'utf8') > configForJudge.maxCodeBytes) {
    return `代码太大了（最多 ${Math.floor(configForJudge.maxCodeBytes / 1024)} KB）`;
  }
  return '';
}

function clipStr(s, n) {
  const v = String(s ?? '');
  return v.length > n ? `${v.slice(0, n)}\n…（过长已截断）` : v;
}

router.post('/levels/:slug/self-test', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));

  const focusBlock = await focusControl.checkActionBlocked(req.user);
  if (focusBlock && focusBlock.blocked) {
    return res.status(423).json({ error: { code: focusBlock.code, message: focusBlock.message } });
  }

  const body = req.body || {};
  const code = typeof body.code === 'string' ? body.code : '';
  const stdin = typeof body.stdin === 'string' ? body.stdin : '';
  const codeErr = validateSampleCode(code);
  if (codeErr) return next(badRequest(codeErr));
  if (stdin.length > SELF_TEST_STDIN_MAX) {
    return next(badRequest('自测输入太长了（最多 64 KB）'));
  }

  const row = await levels.detailForUser(req.user.id, slug);
  if (!row) return next(notFound('找不到这一关，可能老师已经把它下线了'));
  if (!row.unlocked) return next(forbidden('这一关还没解锁，先通过上一关吧'));

  const allowedLangs = Array.isArray(row.allowedLanguages) && row.allowedLanguages.length
    ? row.allowedLanguages
    : ['cpp', 'python'];
  const rawLang = body.language === undefined || body.language === null || body.language === ''
    ? (row.subject === 'python' ? 'python' : 'cpp')
    : String(body.language).toLowerCase();
  if (rawLang !== 'cpp' && rawLang !== 'python') return next(badRequest('当前仅支持 cpp 或 python 自测'));
  if (!allowedLangs.includes(rawLang)) return next(badRequest(`本题不支持使用 ${rawLang} 语言自测`));
  const language = rawLang;
  const explainFn = language === 'python' ? explainPy : explain;

  if (!selfTestAllow(req.user.id)) return next(tooMany('自测点得太快了，歇几秒再试'));
  if (selfTestBusy.has(req.user.id)) return next(tooMany('上一次自测还在运行，等它跑完再点'));

  selfTestBusy.add(req.user.id);
  try {
    const args = {
      code,
      stdin,
      language,
      runTimeLimitMs: Math.min(Number(row.execTimeLimitMs) || 2000, 3000),
      memoryLimitMb: Number(row.memoryLimitMb) || 128,
    };
    const out = await executeJudgeCase(args, stdin);

    const compile = out.compile || { ok: true, output: '' };
    const run = out.run || {};
    const compileOk = compile.ok !== false;

    let judged = judgeOne({ result: out });
    if (judged.verdict === 'IE'
      && Number(out.statusId) === 3
      && compileOk
      && !run.timedOut
      && !run.memoryExceeded
      && (run.exitCode == null || run.exitCode === 0)) {
      judged = { ...judged, verdict: 'OK', message: null };
    }

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      verdict: judged.verdict,
      compile: {
        ok: compileOk,
        output: clipStr(compile.output || '', 4000),
        explanation: compileOk ? null : explainFn(compile.output || ''),
      },
      run: {
        stdout: clipStr(run.stdout || '', 8000),
        stderr: clipStr(run.stderr || '', 2000),
        exitCode: run.exitCode ?? null,
        timeMs: Math.round((Number(run.timeSec) || 0) * 1000),
        timedOut: !!run.timedOut,
        memoryExceeded: !!run.memoryExceeded,
      },
      message: judged.message || out.message || null,
    });
  } catch (err) {
    if (err && ['JUDGE_UNAVAILABLE', 'JUDGE_UNREACHABLE', 'JUDGE_TIMEOUT', 'JUDGE_RATE_LIMITED'].includes(err.code)) {
      return next(tooMany('判题服务正忙，过几秒再点自测'));
    }
    throw err;
  } finally {
    selfTestBusy.delete(req.user.id);
  }
}));

/**
 * 一键跑样例对拍：只跑本关前 3 组官方可见样例（不碰 hidden 点、不写入 submissions）。
 * 编译产物在本机 judge 内按源码 SHA256 自动缓存，3 组串联实测 < 1 秒。
 */
router.post('/levels/:slug/sample-check', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));

  const focusBlock = await focusControl.checkActionBlocked(req.user);
  if (focusBlock && focusBlock.blocked) {
    return res.status(423).json({ error: { code: focusBlock.code, message: focusBlock.message } });
  }

  const body = req.body || {};
  const code = typeof body.code === 'string' ? body.code : '';
  const codeErr = validateSampleCode(code);
  if (codeErr) return next(badRequest(codeErr));

  const row = await levels.detailForUser(req.user.id, slug);
  if (!row) return next(notFound('找不到这一关，可能老师已经把它下线了'));
  if (!row.unlocked) return next(forbidden('这一关还没解锁，先通过上一关吧'));

  const allowedLangs = Array.isArray(row.allowedLanguages) && row.allowedLanguages.length
    ? row.allowedLanguages
    : ['cpp', 'python'];
  const rawLang = body.language === undefined || body.language === null || body.language === ''
    ? (row.subject === 'python' ? 'python' : 'cpp')
    : String(body.language).toLowerCase();
  if (rawLang !== 'cpp' && rawLang !== 'python') return next(badRequest('当前仅支持 cpp 或 python 跑样例'));
  if (!allowedLangs.includes(rawLang)) return next(badRequest(`本题不支持使用 ${rawLang} 语言跑样例`));
  const language = rawLang;
  const explainFn = language === 'python' ? explainPy : explain;

  const samples = (await levels.samplesForLevel(row.id)).slice(0, 3);
  if (!samples.length) return next(notFound('这一关暂时没有配可自测的官方样例'));

  if (!selfTestAllow(req.user.id)) return next(tooMany('点得太快了，歇几秒再跑样例'));
  if (selfTestBusy.has(req.user.id)) return next(tooMany('上一次运行还没结束，稍等一下'));

  selfTestBusy.add(req.user.id);
  try {
    const runTimeLimitMs = Math.min(Number(row.execTimeLimitMs) || 2000, 3000);
    const memoryLimitMb = Number(row.memoryLimitMb) || 128;
    const results = [];
    let compileInfo = { ok: true, output: '', explanation: null };
    let passedCount = 0;
    let firstBad = '';

    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const stdin = String(s.stdin ?? '');
      const expected = String(s.expectedStdout ?? '');
      const out = await executeJudgeCase({
        code,
        stdin,
        language,
        runTimeLimitMs,
        memoryLimitMb,
      }, expected);

      const compile = out.compile || { ok: true, output: '' };
      if (compile.ok === false || Number(out.statusId) === 6) {
        compileInfo = {
          ok: false,
          output: clipStr(compile.output || '', 4000),
          explanation: explainFn(compile.output || ''),
        };
        res.set('Cache-Control', 'no-store');
        return res.status(200).json({
          verdict: 'CE',
          passedCount: 0,
          totalCount: samples.length,
          compile: compileInfo,
          results: [],
        });
      }

      const judged = judgeOne({
        testCase: { expected_stdout: expected },
        result: out,
        compareMode: s.compareMode || 'trimmed',
      });
      const ok = judged.verdict === 'AC';
      if (ok) passedCount += 1;
      else if (!firstBad) firstBad = judged.verdict;

      results.push({
        seq: Number(s.seq) || (i + 1),
        name: s.name || `样例 ${i + 1}`,
        stdin: clipStr(stdin, 2000),
        expectedStdout: clipStr(expected, 2000),
        stdout: clipStr(judged.stdout || '', 2000),
        stderr: clipStr(judged.stderr || '', 800),
        ok,
        verdict: judged.verdict,
        timeMs: judged.timeMs ?? 0,
        message: judged.message || null,
      });
    }

    res.set('Cache-Control', 'no-store');
    return res.status(200).json({
      verdict: passedCount === samples.length ? 'AC' : (firstBad || 'WA'),
      passedCount,
      totalCount: samples.length,
      compile: compileInfo,
      results,
    });
  } catch (err) {
    if (err && ['JUDGE_UNAVAILABLE', 'JUDGE_UNREACHABLE', 'JUDGE_TIMEOUT', 'JUDGE_RATE_LIMITED'].includes(err.code)) {
      return next(tooMany('判题服务正忙，过几秒再跑样例'));
    }
    throw err;
  } finally {
    selfTestBusy.delete(req.user.id);
  }
}));

router.post('/levels/:slug/hints/:n', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));

  const n = Number.parseInt(req.params.n, 10);
  if (!Number.isInteger(n) || n < 1 || n > 3) {
    return next(badRequest('提示只有 1、2、3 三级'));
  }

  const row = await levels.detailForUser(req.user.id, slug);
  if (!row) return next(notFound('找不到这一关，可能老师已经把它下线了'));
  if (!row.unlocked) return next(forbidden('这一关还没解锁，先通过上一关吧'));

  // 端点级限流：每 60 秒最多 20 次，防止有人写脚本刷 hint_usage。
  // 单实例部署，内存计数就够了，不需要 Redis。
  if (hintBucket(req.user.id).count > 20) {
    return next(tooMany('点得太快了，歇一下再看提示'));
  }

  const hint = await levels.hintContent(row.id, n);
  if (!hint) {
    return next(notFound(row.hintMax > 0 ? `这一关只有 ${row.hintMax} 级提示` : '这一关还没有配置提示'));
  }

  // 连点两次同一个按钮不该报错：recordHint 是幂等的，取 GREATEST
  await levels.recordHint(req.user.id, row.id, n);

  res.set('Cache-Control', 'no-store');
  res.status(200).json({ contentMd: hint.contentMd, hintMax: row.hintMax });
}));

// 极简滑动窗口：key = 用户 id，值为 60 秒内的次数
const hintHits = new Map();
function hintBucket(userId) {
  const now = Date.now();
  // 超过 5000 个 id 就整表清掉：这是一间教室，不是全互联网
  if (hintHits.size > 5000) hintHits.clear();
  const entry = hintHits.get(userId);
  if (!entry || now - entry.since > 60_000) {
    const fresh = { since: now, count: 1 };
    hintHits.set(userId, fresh);
    return fresh;
  }
  entry.count += 1;
  return entry;
}

/**
 * 金线回廊：已过关的学生可以回看「第一次通过时写的代码」。
 * 只返回本人的提交，不下发别人；未通过时返回 attempts=0，前端不渲染。
 */
router.get('/levels/:slug/history', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));
  const data = await levels.historyFor(req.user.id, slug);
  res.set('Cache-Control', 'no-store');
  res.status(200).json(data);
}));


/**
 * 本关个人提交记录：包含 AC / WA / TLE / MLE / RE / CE / OLE / PE / IE / SE 等
 * 全部 ACM/OI 评测结果与本人源代码，严格按 req.user.id 隔离。
 */
router.get('/levels/:slug/submissions', requireAuth, wrap(async (req, res, next) => {
  const slug = String(req.params.slug || '');
  if (!SLUG_RE.test(slug)) return next(notFound('找不到这一关'));

  const row = await levels.detailForUser(req.user.id, slug);
  if (!row) return next(notFound('找不到这一关，可能老师已经把它下线了'));

  const limit = Math.min(100, Math.max(1, Number(req.query && req.query.limit) || 50));
  const list = await submissionsQueries.listForUserLevel(req.user.id, row.id, limit);
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({
    levelSlug: slug,
    total: list.length,
    submissions: list,
  });
}));

module.exports = router;
