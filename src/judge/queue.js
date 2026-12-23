'use strict';

/**
 * 【判题引擎部 · judge】判题队列与限速
 *
 * 契约（不得改名）：
 *   enqueue(submissionId)        异步入队，立即返回
 *   enqueueRetry(submissionId)   复用原码重新评测
 *   stats() -> { running, queued, rps }
 *   startWatchdog()              看门狗：把心跳超时的 running 强制标失败
 *
 * 三层限速（缺一层就可能被 Judge0 公共实例限流）：
 *   1. 全局令牌桶 4 req/s —— 在 judge0.js 里（请求级）
 *   2. 并发闸门 2 个 fetch 同时在飞 —— 也在 judge0.js 里
 *   3. 提交级并发（本文件）—— 同时跑几个 submission，默认 2
 *
 * 第 3 层不能省：一个提交有 N 个测试点，如果同时跑 10 个提交，
 * 每个提交都要连续发 N 次请求，令牌桶会被排队塞满，
 * 学生会看到「队列中」转很久。控住提交级并发，先交的人先判完。
 *
 * 单实例 + 10 人规模，用进程内队列即可，不需要 Redis，也不需要分布式锁。
 * 代价：进程重启时队列全丢 —— 所以启动时必须跑 recover.js，
 * 把 queued/running 标成 failed，学生点「重新评测」即可。
 */

const config = require('../config');
const runner = require('./runner');
const submissions = require('../db/queries/submissions');

const pending = []; // 等待评测的 submission id
const active = new Set(); // 本进程正在跑的 id（看门狗要跳过它们）
let running = 0;
let watchdogTimer = null;
let dbWarned = false;

function isKnown(id) {
  return active.has(id) || pending.includes(id);
}

function pump() {
  while (running < config.judgeConcurrency && pending.length > 0) {
    const id = pending.shift();
    running += 1;
    active.add(id);

    // 用 Promise.resolve().then 包一层：任何同步异常也走 catch，
    // 绝不能让一个坏任务把 pump 抛死、后面的提交永远卡在队列里。
    Promise.resolve()
      .then(() => runner.run(id))
      .catch((err) => {
        console.error(`[队列] 提交 ${id} 评测失败（已兜底，不影响队列）：`, err && err.message ? err.message : err);
      })
      .finally(() => {
        running -= 1;
        active.delete(id);
        pump();
      });
  }
}

function push(rawId) {
  // node-postgres 把 BIGINT 读成字符串（"1" 而不是 1），因为 JS 的 Number 装不下 64 位。
  // 直接 Number.isInteger("1") 会得到 false，提交就会静默地不进队列——
  // 现象是学生交了题永远停在「排队中」，而且一条日志都没有。
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return false;
  if (isKnown(id)) return false;
  // 突发流量保护：队列不能无限堆，超出后让本次提交失败并提示稍后重新评测。
  // 学生代码已经在 submissions 表和本地恢复箱里，不会丢。
  if (pending.length >= config.judgeMaxPending) {
    console.warn(`[队列] 排队已满（${pending.length}/${config.judgeMaxPending}），拒绝提交 #${id}`);
    return false;
  }
  pending.push(id);
  pump();
  return true;
}

function enqueue(submissionId) {
  const added = push(submissionId);
  if (added) console.log(`[队列] 入队 #${submissionId}（排队 ${pending.length}，运行 ${running}）`);
  return added;
}

function enqueueRetry(submissionId) {
  // 复用原 submission 的源码：runner 只按 id 读库，不接收代码，天然复用
  const added = push(submissionId);
  if (added) console.log(`[队列] 重新评测 #${submissionId}（排队 ${pending.length}，运行 ${running}）`);
  return added;
}

function stats() {
  return {
    running,
    queued: pending.length,
    rps: config.judgeRps,
    concurrency: config.judgeConcurrency,
  };
}

async function sweep() {
  try {
    /* 1) 先把「排队中但没人捡」的捞回来重新入队。
       进程重启会丢内存队列，这些行会永远停在 queued，
       学生端表现就是「评测小队出发了」一直转圈。 */
    try {
      const stuck = await submissions.findStuckQueued(12, active);
      if (stuck.length) {
        console.warn(`[看门狗] ${stuck.length} 个提交排队超时，重新入队：#${stuck.join(' #')}`);
        stuck.forEach((id) => push(id));
      }
    } catch (err) {
      console.error('[看门狗] 重排失败（下个周期再试）：', err.message);
    }

    /* 2) 再处理「跑着但心跳停了」的 */
    const swept = await submissions.failStale(90, [...active]);
    if (swept > 0) {
      console.warn(`[看门狗] ${swept} 个提交心跳超过 90 秒，已标记为失败（可重新评测）`);
    }
  } catch (err) {
    if (err.code === 'NO_DATABASE') {
      if (!dbWarned) {
        console.warn('[看门狗] 未配置数据库，跳过心跳巡检');
        dbWarned = true;
      }
      return;
    }
    // 巡逻失败不影响服务，下个周期再试
    console.error('[看门狗] 巡检失败：', err.message);
  }
}

function startWatchdog() {
  if (watchdogTimer) return;
  watchdogTimer = setInterval(() => {
    sweep();
  }, 20_000);
  // unref：不因为看门狗让进程无法退出
  watchdogTimer.unref();
  console.log('[看门狗] 已启动，每 20 秒检查一次心跳');
}

module.exports = { enqueue, enqueueRetry, stats, startWatchdog };
