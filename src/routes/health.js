'use strict';

/**
 * 健康检查有两个档位：
 *
 *   GET /api/health          —— 不查数据库，只回答「进程活着吗」。
 *   GET /api/health?deep=1   —— 查数据库 + 探测判题服务，给后台状态灯用。
 *
 * 两个档位都必须返回 200。返回非 200 会被反代或监控判定为不健康而反复重启，
 * 形成「重启 → 数据库仍未就绪 → 再重启」的死循环。数据库没就绪时用 ready:false
 * 表达，让老师看到中文诊断，而不是让进程退出。
 */

const { execFileSync } = require('node:child_process');
const express = require('express');
const config = require('../config');
const pool = require('../db/pool');
const judge0 = require('../judge/judge0');
const { getContentError } = require('../db/bootstrap');

const router = express.Router();

const startedAt = Date.now();

router.get('/health', async (req, res) => {
  const base = {
    ok: true,
    ready: true,
    uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    judgeMode: config.judgeMode,
    contentReady: !getContentError(),
  };

  if (req.query.deep !== '1') {
    // 保活档：绝不碰数据库
    res.status(200).json(base);
    return;
  }

  const contentError = getContentError();
  const checks = {
    content: contentError
      ? {
          ok: false,
          message: '关卡内容加载失败，线上可能还是旧题库',
          hint: '请让技术同事检查 content/ 下的 JSON 与启动日志，修好后重新部署。',
          detail: contentError.slice(0, 300),
        }
      : { ok: true, message: '关卡内容正常' },
    database: { ok: false, message: '未配置数据库' },
    judge: { ok: false, mode: config.judgeMode, message: '未检查' },
  };

  if (config.hasDatabase) {
    try {
      await pool.query('SELECT 1 AS ok');
      checks.database = { ok: true, message: '连接正常' };
    } catch (err) {
      checks.database = {
        ok: false,
        message: '连不上数据库',
        hint: 'Neon 项目可能被暂停，或 DATABASE_URL 有误。到 Neon 控制台确认项目状态。',
        pgCode: err.code || null,
      };
    }
  } else {
    checks.database = {
      ok: false,
      message: '还没有配置数据库',
      hint: '需要先注册 Neon 并把连接串填进环境变量 DATABASE_URL。',
    };
  }

  if (config.judgeMode === 'mock') {
    checks.judge = { ok: true, mode: 'mock', message: '本地模拟判题，不调用外部服务' };
  } else if (config.judgeMode === 'local') {
    const gpp = process.env.LOCAL_JUDGE_GPP || 'g++';
    try {
      const out = execFileSync(gpp, ['--version'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 3000,
      });
      const version = String(out || '').split(/\r?\n/)[0].trim().slice(0, 120);
      checks.judge = { ok: true, mode: 'local', message: '本机 g++ 判题可用', version };
    } catch (err) {
      checks.judge = {
        ok: false,
        mode: 'local',
        message: '本机 g++ 不可用',
        hint: `请确认服务器已安装 ${gpp} 且在 PATH 中，或检查 LOCAL_JUDGE_GPP 配置。`,
        reason: String(err.message || err).slice(0, 160),
      };
    }
  } else if (config.judgeMode === 'judge0') {
    // 必须探真正干活的端点。之前探 Piston 的 /runtimes 能通、/execute 却被白名单拦，
    // 于是健康检查报了「可达」，实际一交题就废——这种假绿灯比红灯更害人。
    const probe = await judge0.probe();
    checks.judge = { mode: 'judge0', ...probe };
  } else {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const resp = await fetch(`${config.pistonBaseUrl}/runtimes`, { signal: ctrl.signal });
      clearTimeout(timer);
      checks.judge = resp.ok
        ? { ok: true, mode: 'piston', message: '判题服务可达' }
        : {
            ok: false,
            mode: 'piston',
            message: `判题服务返回 ${resp.status}`,
            hint: '可能是限流或服务临时故障。学生可以继续看题和保存代码，稍后重试评测。',
          };
    } catch (err) {
      checks.judge = {
        ok: false,
        mode: 'piston',
        message: '判题服务连不上',
        hint: '检查 PISTON_BASE_URL，或稍后再试。若是长期不可用，可切换到自建判题实例。',
        reason: err.name === 'AbortError' ? 'timeout' : String(err.message || err),
      };
    }
  }

  const allOk = checks.database.ok && checks.judge.ok && checks.content.ok;
  res.status(200).json({
    ...base,
    ready: allOk,
    checks,
    summary: allOk ? '一切正常' : '有项目不健康，看 checks 里的 hint',
  });
});

module.exports = router;
