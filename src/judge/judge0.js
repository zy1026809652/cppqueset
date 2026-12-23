'use strict';

/**
 * 【判题引擎部 · judge】Judge0 CE 客户端
 *
 * 为什么用 Judge0 而不是 Piston：
 *   Piston 公共实例自 2026-02-15 起改为白名单制，/execute 直接返回一段
 *   「Public Piston API is now whitelist only」的说明，等于公共通道关闭。
 *   Judge0 CE 的公共实例仍在服务，且响应更结构化（直接给 time / memory / status.id）。
 *
 * 实测数据（2026-11-20）：
 *   POST /submissions?base64_encoded=true           -> 201 + token
 *   GET  /submissions/:token?base64_encoded=true    -> 轮询 2 次（约 500ms）拿到结果
 *   { stdout, time: "0.003", memory: 864, status: { id: 3, description: "Accepted" } }
 *
 * 两条硬约束（踩过才知道）：
 *   1. **必须 base64**。传明文时若代码含中文注释或特殊字符，会返回
 *      "some attributes for this submission cannot be converted to UTF-8"。
 *   2. **不要依赖 wait=true**。该实例 /config_info 里 enable_wait_result=false，
 *      虽然实测能通，但随时可能被关。这里一律走「创建 + 轮询」。
 *
 * 状态码含义：3 AC / 4 WA / 5 TLE / 6 CE / 7-12 各类 RE / 13 Internal / 14 Exec Format
 */

const config = require('../config');

const DEFAULT_CPP_LANGUAGE_ID = 54; // C++ (GCC 9.2.0)，最接近 CSP 考场环境

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── 令牌桶：全局 4 req/s，留 25% 余量给同 IP 的其他使用者 ────────────────
let tokens = config.judgeRps;
let lastRefill = Date.now();

async function takeToken() {
  for (;;) {
    const now = Date.now();
    const elapsed = (now - lastRefill) / 1000;
    if (elapsed > 0) {
      tokens = Math.min(config.judgeRps, tokens + elapsed * config.judgeRps);
      lastRefill = now;
    }
    if (tokens >= 1) {
      tokens -= 1;
      return;
    }
    const waitMs = Math.ceil(((1 - tokens) / config.judgeRps) * 1000);
    await sleep(Math.max(25, waitMs));
  }
}

// ── 并发闸门：同时在飞的请求不超过 N 个 ────────────────────────────────
let inflight = 0;
const waiters = [];

function acquireSlot() {
  if (inflight < config.judgeConcurrency) {
    inflight += 1;
    return Promise.resolve();
  }
  return new Promise((resolve) => waiters.push(resolve));
}

function releaseSlot() {
  const next = waiters.shift();
  if (next) {
    next();
  } else {
    inflight -= 1;
  }
}

// ── 熔断 ────────────────────────────────────────────────────────────
let consecutiveFailures = 0;
let circuitOpenUntil = 0;

function circuitIsOpen() {
  return Date.now() < circuitOpenUntil;
}

function recordSuccess() {
  consecutiveFailures = 0;
}

function recordFailure() {
  consecutiveFailures += 1;
  if (consecutiveFailures >= 3) {
    circuitOpenUntil = Date.now() + 60_000;
    console.error('[judge0] 连续失败 3 次，熔断 60 秒');
  }
}

function stats() {
  return {
    backend: 'judge0',
    baseUrl: config.judge0BaseUrl,
    languageId: config.judge0CppLanguageId,
    circuitOpen: circuitIsOpen(),
    consecutiveFailures,
    inflight,
    queued: waiters.length,
  };
}

const b64 = (s) => Buffer.from(String(s ?? ''), 'utf8').toString('base64');
const unb64 = (s) => (s == null ? null : Buffer.from(String(s), 'base64').toString('utf8'));

async function request(path, options = {}, attempt = 0) {
  if (circuitIsOpen()) {
    const err = new Error('判题服务暂时不可用（熔断中），请稍后再试');
    err.code = 'JUDGE_UNAVAILABLE';
    throw err;
  }

  await acquireSlot();
  try {
    await takeToken();

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), config.judgeRequestTimeoutMs);

    let resp;
    try {
      resp = await fetch(`${config.judge0BaseUrl}${path}`, {
        ...options,
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      });
    } finally {
      clearTimeout(timer);
    }

    if (resp.status === 429 || resp.status === 503 || resp.status >= 500) {
      const retryAfter = Number.parseInt(resp.headers.get('retry-after') || '0', 10);
      if (attempt < 3) {
        const backoff = retryAfter * 1000 || 1000 * 2 ** attempt + Math.floor(Math.random() * 300);
        console.warn(`[judge0] ${resp.status}，${backoff}ms 后重试 ${attempt + 1}/3`);
        await sleep(backoff);
        return request(path, options, attempt + 1);
      }
      recordFailure();
      const err = new Error(
        resp.status === 429
          ? '判题服务限流了，稍等几秒再交一次'
          : '判题服务暂时不可用',
      );
      err.code = resp.status === 429 ? 'JUDGE_RATE_LIMITED' : 'JUDGE_UNAVAILABLE';
      throw err;
    }

    if (!resp.ok) {
      const text = await resp.text();
      recordFailure();
      const err = new Error(`判题服务返回 ${resp.status}：${text.slice(0, 200)}`);
      err.code = 'JUDGE_BAD_RESPONSE';
      throw err;
    }

    recordSuccess();
    return resp.json();
  } catch (err) {
    if (err.name === 'AbortError') {
      if (attempt < 3) {
        await sleep(800 * 2 ** attempt);
        return request(path, options, attempt + 1);
      }
      recordFailure();
      const e = new Error('判题服务响应超时');
      e.code = 'JUDGE_TIMEOUT';
      throw e;
    }
    if (err.code && err.code.startsWith('JUDGE_')) throw err;
    // 网络层错误也重试
    if (attempt < 3) {
      await sleep(600 * 2 ** attempt);
      return request(path, options, attempt + 1);
    }
    recordFailure();
    const e = new Error(`连不上判题服务：${err.message}`);
    e.code = 'JUDGE_UNREACHABLE';
    throw e;
  } finally {
    releaseSlot();
  }
}

async function createSubmission({ code, stdin, cpuTimeLimitSec, wallTimeLimitSec, memoryLimitKb }) {
  const body = {
    source_code: b64(code),
    language_id: config.judge0CppLanguageId,
    stdin: b64(stdin ?? ''),
    cpu_time_limit: cpuTimeLimitSec,
    wall_time_limit: wallTimeLimitSec,
    memory_limit: memoryLimitKb,
    stack_limit: 64000,
    number_of_runs: 1,
  };
  const json = await request('/submissions?base64_encoded=true', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!json.token) {
    const err = new Error('判题服务没有返回提交编号');
    err.code = 'JUDGE_BAD_RESPONSE';
    throw err;
  }
  return json.token;
}

async function fetchSubmission(token) {
  return request(`/submissions/${token}?base64_encoded=true&fields=*`);
}

async function waitForResult(token, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let delay = 150;

  for (;;) {
    const json = await fetchSubmission(token);
    const id = json.status && json.status.id;
    // 1 排队中 / 2 处理中，其余都是终态
    if (id && id > 2) return json;

    if (Date.now() > deadline) {
      const err = new Error('等待判题结果超时');
      err.code = 'JUDGE_TIMEOUT';
      throw err;
    }
    await sleep(delay);
    delay = Math.min(1000, Math.round(delay * 1.6));
  }
}

/**
 * 对外统一出口。返回格式与 piston.js 保持一致，
 * 这样 lib/verdict.js 只需要认一种形状。
 */
async function execute({ code, stdin, runTimeLimitMs, memoryLimitMb }) {
  const cpuSec = Math.max(1, Math.ceil(runTimeLimitMs / 1000));
  const wallSec = cpuSec + 3;

  const token = await createSubmission({
    code,
    stdin,
    cpuTimeLimitSec: cpuSec,
    wallTimeLimitSec: wallSec,
    memoryLimitKb: Math.max(2048, memoryLimitMb * 1024),
  });

  const raw = await waitForResult(
    token,
    config.judgeRequestTimeoutMs + (wallSec + 8) * 1000,
  );

  const statusId = raw.status ? raw.status.id : 13;
  const statusText = raw.status ? raw.status.description : 'Unknown';

  const stdout = unb64(raw.stdout) || '';
  const stderr = unb64(raw.stderr) || '';
  const compileOutput = unb64(raw.compile_output) || '';

  return {
    backend: 'judge0',
    token,
    statusId,
    statusText,
    compile: {
      ok: statusId !== 6,
      output: compileOutput,
    },
    run: {
      stdout,
      stderr,
      exitCode: raw.exit_code == null ? null : raw.exit_code,
      timeSec: raw.time == null ? null : Number(raw.time),
      memoryKb: raw.memory == null ? null : Number(raw.memory),
      timedOut: statusId === 5,
      memoryExceeded: false,
    },
    message: raw.message || null,
  };
}

async function probe() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const resp = await fetch(`${config.judge0BaseUrl}/about`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!resp.ok) {
      return { ok: false, message: `判题服务返回 ${resp.status}` };
    }
    const info = await resp.json().catch(() => ({}));
    return {
      ok: true,
      message: `判题服务可达（${info.version || 'Judge0 CE'}）`,
      version: info.version || null,
    };
  } catch (err) {
    return {
      ok: false,
      message: '判题服务连不上',
      hint: '检查 JUDGE0_BASE_URL，或稍后再试。长期不可用可切换到自建实例。',
      reason: err.name === 'AbortError' ? 'timeout' : String(err.message || err),
    };
  }
}

module.exports = {
  execute,
  probe,
  stats,
  createSubmission,
  waitForResult,
  DEFAULT_CPP_LANGUAGE_ID,
};
