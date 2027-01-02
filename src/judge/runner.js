'use strict';

/**
 * 【判题引擎部 · judge】单次提交的完整评测
 *
 * 契约：run(submissionId) -> Promise<void>
 *
 * 流程：
 *   1. 读提交 + 关卡时限 + 测试点（sample → public → hidden，各自按 seq）
 *   2. status = 'running'，写 started_at / heartbeat_at
 *   3. 逐点 execute → judgeOne → 落 submission_results → 刷 heartbeat
 *      遇第一个非 AC 立即 break（短路，省 Judge0 请求）
 *   4. 汇总：status='judged'（IE 落 failed），填 verdict / passed_tests / total_tests
 *   5. 若 AC，UPSERT user_progress（单向不回退）
 *
 * 两个必须守住的边界：
 *   - hidden 测试点的 stdout/stderr 一律存 NULL。前端隐藏不算数，
 *     抓包就能看到答案 —— 必须在服务端裁剪。
 *   - 任何异常都不许让队列卡死：本函数永不 throw，失败一律标 failed/IE 并写中文原因。
 */

const config = require('../config');
const judge0 = require('./judge0');
const local = require('./local');
const mock = require('./mock');
const piston = require('./piston');
const { judgeOne } = require('../lib/verdict');
const { explain } = require('../lib/gcc-zh');
const { explain: explainPy } = require('../lib/py-zh');
const queries = require('../db/queries/submissions');
const points = require('../db/queries/points');
const { invalidateUserCache } = require('../middleware/session');
const pool = require('../db/pool');

// 单个测试点的输出留 2000 字足够学生定位问题，再长就是刷屏
const MAX_EXCERPT_CHARS = 2000;

// 判定优劣顺序：越小越好。best_verdict 只允许变好，不允许被更差的覆盖。
const VERDICT_RANK = ['AC', 'WA', 'TLE', 'MLE', 'RE', 'CE', 'OLE', 'IE'];

function pickExecutor() {
  if (config.judgeMode === 'mock') return mock;
  if (config.judgeMode === 'piston') return piston;
  if (config.judgeMode === 'local') return local;
  return judge0;
}

/* 本机判题失败（没有 g++、沙箱起不来）时兜底到 Judge0：
   宁可慢一点，也不能让学生看到「评测失败」。 */
async function runWithFallback(exec, args) {
  try {
    return await exec.execute(args);
  } catch (err) {
    if (exec === local && err && err.code === 'JUDGE_UNAVAILABLE') {
      console.warn('[评测] 本机判题不可用，改用 Judge0：', err.message);
      return judge0.execute(args);
    }
    throw err;
  }
}

function clip(text) {
  const s = String(text ?? '');
  if (s.length <= MAX_EXCERPT_CHARS) return s;
  return `${s.slice(0, MAX_EXCERPT_CHARS)}\n…（输出过长已截断）`;
}

// 基础设施错误 → 学生看得懂的中文。绝不把 fetch 的英文栈丢给学生。
function friendlyJudgeError(err) {
  const code = err && err.code;
  if (code === 'JUDGE_RATE_LIMITED') return '判题服务被限流了，等半分钟再点「重新评测」';
  if (code === 'JUDGE_TIMEOUT') return '判题服务响应太慢，本次评测已中断，稍后点「重新评测」';
  if (code === 'JUDGE_UNAVAILABLE' || code === 'JUDGE_UNREACHABLE') {
    return '暂时连不上判题服务，代码已保存，稍后点「重新评测」';
  }
  return `评测过程中出现意外：${(err && err.message) || '未知错误'}`;
}

async function safeFail(submissionId, message) {
  try {
    await queries.markFailed(submissionId, message);
  } catch (err) {
    console.error(`[评测] 提交 ${submissionId} 标记失败也失败了：`, err.message);
  }
}

/**
 * user_progress 内联写入（不依赖教师后台部，两个部门可以并行开发）。
 *
 * 单向不回退：
 *   - 已经 passed 的关卡，新的 WA 不能把它改回 attempted
 *   - best_verdict 只在「更优」时覆盖（AC 最优，IE 最差）
 *   - best_submission_id 跟着 best_verdict 走，不能出现「最好的判定配了最差的那次提交」
 *   - first_passed_at 只在第一次通过时写，之后不动
 */
async function recordProgress(userId, levelId, submissionId, verdict) {
  // 通过时间在 JS 里算好再传。之前想用 CASE WHEN $3 = 'passed' 在 SQL 里判断，
  // 结果 $3 同时被 status 列（varchar）和比较表达式（text）使用，
  // Postgres 只允许一个参数一种类型，直接报 inconsistent types deduced。
  const passedAt = verdict === 'AC' ? new Date() : null;

  await pool.query(
    `INSERT INTO user_progress
       (user_id, level_id, status, attempts, best_verdict, best_submission_id,
        first_passed_at, last_attempt_at, updated_at)
     VALUES ($1, $2, $3, 1, $4, $5, $6::timestamptz, now(), now())
     ON CONFLICT (user_id, level_id) DO UPDATE SET
       attempts = user_progress.attempts + 1,
       status = CASE
                  WHEN user_progress.status = 'passed' THEN 'passed'
                  ELSE EXCLUDED.status
                END,
       best_verdict = CASE
                  WHEN user_progress.best_verdict IS NULL THEN EXCLUDED.best_verdict
                  WHEN array_position($7::text[], EXCLUDED.best_verdict::text)
                       < array_position($7::text[], user_progress.best_verdict::text)
                    THEN EXCLUDED.best_verdict
                  ELSE user_progress.best_verdict
                END,
       best_submission_id = CASE
                  WHEN user_progress.best_verdict IS NULL THEN EXCLUDED.best_submission_id
                  WHEN array_position($7::text[], EXCLUDED.best_verdict::text)
                       < array_position($7::text[], user_progress.best_verdict::text)
                    THEN EXCLUDED.best_submission_id
                  ELSE user_progress.best_submission_id
                END,
       first_passed_at = COALESCE(user_progress.first_passed_at, EXCLUDED.first_passed_at),
       last_attempt_at = now(),
       updated_at = now()`,
    [
      userId,
      levelId,
      verdict === 'AC' ? 'passed' : 'attempted',
      verdict,
      submissionId,
      passedAt,
      VERDICT_RANK,
    ],
  );
}

async function run(submissionId) {
  let sub = null;

  try {
    sub = await queries.findForJudge(submissionId);
  } catch (err) {
    console.error(`[评测] 读不到提交 #${submissionId}：`, err.message);
    return; // 连库都读不到，没有可标记的对象
  }

  if (!sub) {
    console.warn(`[评测] 提交 #${submissionId} 不存在，跳过`);
    return;
  }

  // 已经判完 / 已被判失败的不要重复跑（重测会把状态先退回 queued）
  if (sub.status !== 'queued' && sub.status !== 'running') {
    console.log(`[评测] 提交 #${submissionId} 状态是 ${sub.status}，跳过`);
    return;
  }

  let tests = [];
  try {
    tests = await queries.testsForLevel(sub.levelId);
  } catch (err) {
    console.error(`[评测] 读测试点失败 #${submissionId}：`, err.message);
    await safeFail(submissionId, '读取测试点失败，请稍后点「重新评测」');
    return;
  }

  if (tests.length === 0) {
    await safeFail(submissionId, '这一关还没有配置测试点，请联系老师');
    return;
  }

  try {
    await queries.markRunning(submissionId);
  } catch (err) {
    console.error(`[评测] 标记 running 失败 #${submissionId}：`, err.message);
    return;
  }

  const exec = pickExecutor();
  const language = sub.language === 'python' ? 'python' : 'cpp';
  const explainFn = language === 'python' ? explainPy : explain;
  const runTimeLimitMs = sub.execTimeLimitMs || 2000;
  const memoryLimitMb = sub.memoryLimitMb || 128;

  let passed = 0;
  const passedSeqs = [];
  let finalVerdict = 'AC';
  let compileOutput = null;
  let errorMessage = null;

  try {
    for (const testCase of tests) {
      // 每个测试点开始前刷一次心跳：编译 + 运行可能要好几百毫秒，看门狗要能看见活着
      await queries.heartbeat(submissionId);

      let result;
      try {
        result = await runWithFallback(exec, {
          code: sub.sourceCode,
          stdin: testCase.stdin,
          runTimeLimitMs,
          memoryLimitMb,
          language,
          compileTimeoutMs: 10000,
          runTimeoutMs: runTimeLimitMs + 500,
        });
      } catch (err) {
        // 判题后端挂了/限流了：本轮到此为止，但已跑完的结果要保留
        console.error(`[评测] 提交 #${submissionId} 调用判题服务失败：`, err.code || err.message);
        finalVerdict = 'IE';
        errorMessage = friendlyJudgeError(err);
        break;
      }

      const judged = judgeOne({
        testCase,
        result,
        compareMode: testCase.compareMode,
      });

      if (!compileOutput && result.compile && result.compile.output) {
        compileOutput = result.compile.output;
      }

      // 保留裁剪后的输出供教师端排错；学生端在 SQL 查询层与路由层严格裁剪 hidden 点数据
      try {
        await queries.addResult({
          submissionId,
          seq: testCase.seq,
          testCaseId: testCase.id,
          visibility: testCase.visibility,
          verdict: judged.verdict,
          timeMs: judged.timeMs,
          stdout: clip(judged.stdout),
          stderr: clip(judged.stderr),
        });
      } catch (err) {
        // 明细写不进去就别继续烧请求了
        throw new Error(`保存测试点结果失败：${err.message}`);
      }

      await queries.heartbeat(submissionId);

      if (judged.verdict === 'AC') {
        passed += 1;
        passedSeqs.push(testCase.seq);
        continue;
      }

      // 第一个非 AC：短路
      finalVerdict = judged.verdict;
      if (judged.verdict === 'CE') {
        errorMessage = explainFn(result.compile ? result.compile.output : '').summary || null;
      } else if (language === 'python' && judged.verdict === 'RE' && judged.stderr) {
        errorMessage = explainPy(judged.stderr).summary || judged.message || null;
      } else {
        errorMessage = judged.message || null;
      }
      break;
    }
  } catch (err) {
    console.error(`[评测] 提交 #${submissionId} 评测过程异常：`, err.message);
    finalVerdict = 'IE';
    errorMessage = `评测过程中出现意外：${err.message}`;
  }

  try {
    await queries.finish(submissionId, {
      verdict: finalVerdict,
      passedTests: passed,
      totalTests: tests.length,
      compileOutput,
      errorMessage,
    });
  } catch (err) {
    console.error(`[评测] 提交 #${submissionId} 保存最终结果失败：`, err.message);
    await safeFail(submissionId, '保存评测结果失败，请稍后点「重新评测」');
    return;
  }

  console.log(
    `[评测] 提交 #${submissionId} → ${finalVerdict}（${passed}/${tests.length}）`,
  );

  // IE 是基础设施问题，不算学生的一次尝试；其余（含 CE/WA）都要计入
  if (finalVerdict !== 'IE') {
    try {
      await recordProgress(sub.userId, sub.levelId, submissionId, finalVerdict);
    } catch (err) {
      // 进度写失败不影响本次评测结论，学生刷新页面时也能从 submissions 推导
      console.error(`[评测] 提交 #${submissionId} 更新进度失败：`, err.message);
    }
  }

  // 积分放在进度写入之后：里程碑要读到「本次通过」后的快照才不会漏发。
  // Neon 刚从挂起唤醒时首连常失败，这里复用 pool 的瞬态重试；
  // 事件与余额在 points.js 内部同一事务里，重试也不会重复加。
  let gained = 0;
  let voucher = false;
  if (passedSeqs.length) {
    try {
      // 每个测试点第一次通过 +20 分（点在 points.js 里配，唯一键负责去重）
      gained = await pool.withRetry(() => points.awardTests(sub.userId, sub.levelId, passedSeqs));
      await pool.withRetry(() => points.awardMilestones(sub.userId));
      invalidateUserCache(sub.userId);            // 顶栏积分要立刻变，不能等缓存过期
    } catch (err) {
      console.error(`[评测] 提交 #${submissionId} 计分失败：`, err.message);
    }
  }

  /* 满分通过 = 过了一关 → 发一张兑换券（同一关只发一次，靠唯一索引兜底）。
     IE 不算过关，CE/WA 自然也不会走到这里。 */
  if (finalVerdict === 'AC' && passedSeqs.length) {
    try {
      voucher = await pool.withRetry(() => points.grantVoucher(sub.userId, sub.levelId, '通关奖励'));
    } catch (err) {
      console.error(`[评测] 提交 #${submissionId} 发兑换券失败：`, err.message);
    }
  }

  if (gained > 0 || voucher) {
    try {
      await pool.withRetry(() => queries.recordRewards(submissionId, gained, voucher));
    } catch (err) {
      console.error(`[评测] 提交 #${submissionId} 记录奖励失败：`, err.message);
    }
  }
}

module.exports = { run, VERDICT_RANK };
