'use strict';

/**
 * 【平台基建部 · platform】进程入口
 *
 * 启动顺序（顺序不能调）：
 *   1. 建表 + 灌关卡（幂等）
 *   2. 回收上次进程重启遗留的孤儿判题任务
 *   3. 起看门狗
 *   4. 监听端口
 *
 * 与计划的一处偏差（有意为之）：
 *   计划写的是「bootstrap 三次失败就 exit(1)」。实际改成「记录错误但继续启动」，
 *   因为反代或监控一旦发现健康检查失败就会反复重启，形成
 *   「重启 → 数据库还没就绪 → 再重启」的死循环。
 *   继续启动 + /api/health 返回 ready:false，老师能看到中文诊断，
 *   数据库恢复后下一个请求会自动连上。
 */

const config = require('./config');
const createApp = require('./app');
const { bootstrap } = require('./db/bootstrap');
const { recoverOrphans } = require('./judge/recover');
const { startWatchdog } = require('./judge/queue');
const codeVault = require('./lib/code-vault');
const pool = require('./db/pool');

async function main() {
  console.log('─'.repeat(60));
  console.log(`[启动] 环境 ${config.isProd ? 'production' : 'development'}　判题模式 ${config.judgeMode}`);

  let dbReady = false;

  if (!config.hasDatabase) {
    console.warn('[启动] 没有 DATABASE_URL —— 只启动健康检查，业务接口会提示先配置数据库。');
  } else {
    try {
      await bootstrap();
      dbReady = true;
    } catch (err) {
      console.error('[启动] 数据库初始化失败：', err.code || err.message);
      console.error('[启动] 服务仍会启动。打开 /api/health?deep=1 查看中文诊断。');
    }
  }

  // 代码恢复箱按天数自清理，失败不能挡住服务启动
  codeVault.cleanup().catch((err) => {
    console.error('[启动] 代码恢复箱清理失败（不影响启动）：', err.message);
  });

  if (dbReady) {
    try {
      const recovered = await recoverOrphans();
      if (recovered > 0) {
        console.warn(`[启动] 回收了 ${recovered} 个被中断的判题任务（学生可以点「重新评测」）`);
      }
      startWatchdog();
    } catch (err) {
      console.error('[启动] 孤儿任务回收失败（不影响启动）：', err.message);
    }
  }

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[启动] 已监听 http://localhost:${config.port}`);
    console.log(`[启动] 健康检查 /api/health　深度检查 /api/health?deep=1`);
    console.log('─'.repeat(60));
  });

  server.keepAliveTimeout = 65_000;

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[退出] 收到 ${signal}，正在关闭…`);

    const force = setTimeout(() => {
      console.error('[退出] 5 秒内没关干净，强制退出');
      process.exit(1);
    }, 5000);
    force.unref();

    server.close(async () => {
      try {
        await pool.close();
      } catch (err) {
        console.error('[退出] 关闭连接池出错：', err.message);
      }
      clearTimeout(force);
      console.log('[退出] 已关闭');
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    console.error('[未捕获的 Promise 拒绝]', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[未捕获的异常]', err);
    // 不立即退出：Node 进程如果带病运行还能服务，比直接 502 好
  });
}

main().catch((err) => {
  console.error('[致命] 启动失败：', err);
  process.exit(1);
});
