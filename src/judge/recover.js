'use strict';

/**
 * 【判题引擎部 · judge】启动时的孤儿任务回收
 *
 * 为什么必须有：进程一旦重启（部署更新、服务器重启、崩溃），正在判题的任务会随之消失。
 * 数据库里的 status 永远停在 queued/running，前端就会一直转圈 ——
 * 学生以为「系统卡了」，其实是进程没了。
 *
 * 契约：recoverOrphans() -> Promise<number>  返回被回收的条数
 *
 * 做法：把所有 status IN ('queued','running') 的记录改成
 *       status='failed', verdict='IE',
 *       error_message='评测服务重启导致本次评测中断，代码已保留'
 * 前端看到 failed/IE 会渲染「重新评测」按钮，学生一点就重跑，不丢代码。
 */

const { failOrphaned } = require('../db/queries/submissions');

async function recoverOrphans() {
  return failOrphaned();
}

module.exports = { recoverOrphans };
