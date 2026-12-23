'use strict';

/**
 * 【判题引擎部 · judge】Piston 客户端
 *
 * 现状：Piston 公共实例自 2026-02-15 起改为白名单制，/execute 返回
 * 「Public Piston API is now whitelist only」，公共通道实际关闭。
 * 因此生产走 judge0；本文件保持可 require、接口与 judge0.execute 一致，
 * 仅在老师自建 Piston 实例（PISTON_BASE_URL 指向内网）时才需要补实现。
 *
 * 契约（与 judge0.execute 对齐，verdict.js 只认一种形状）：
 *   execute({ code, stdin, runTimeLimitMs, memoryLimitMb }) -> 同 judge0.execute()
 *   probeVersion() -> string
 *   stats()
 */

const config = require('../config');

const DEFAULT_VERSION = '10.2.0';
let cachedVersion = null;
let circuitOpenUntil = 0;
let consecutiveFailures = 0;

async function probeVersion() {
  if (cachedVersion) return cachedVersion;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const resp = await fetch(`${config.pistonBaseUrl}/runtimes`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!resp.ok) return DEFAULT_VERSION;
    const list = await resp.json();
    const cpp = Array.isArray(list) ? list.find((r) => r.language === 'c++') : null;
    if (cpp && cpp.version) cachedVersion = cpp.version;
  } catch {
    // 探测失败不阻塞启动
  }
  return cachedVersion || DEFAULT_VERSION;
}

async function execute() {
  const err = new Error(
    'Piston 公共实例已改为白名单制，当前不可用。请把 JUDGE_MODE 改成 judge0，或配置自建 Piston 实例。',
  );
  err.code = 'JUDGE_UNAVAILABLE';
  consecutiveFailures += 1;
  circuitOpenUntil = Date.now() + 60_000;
  throw err;
}

function stats() {
  return {
    version: cachedVersion || DEFAULT_VERSION,
    circuitOpen: Date.now() < circuitOpenUntil,
    consecutiveFailures,
    baseUrl: config.pistonBaseUrl,
  };
}

module.exports = { probeVersion, execute, stats, DEFAULT_VERSION };
