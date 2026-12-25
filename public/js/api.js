/**
 * api.js —— 唯一的网络出口
 *
 * 承担四件事：
 *   1. CSRF：非 GET 自动带 X-CSRF-Token（值来自 /api/auth/me 或登录响应）
 *   2. 超时：90 秒 AbortController。判题要跑多个测试点，慢网时确实要等这么久
 *   3. 慢网提示：pending 超过 3 秒就叫遮罩「正在连接服务器」，并自动重试 3 次
 *   4. 形状归一化：后端 GET /submissions/:id 返回的是扁平对象，
 *      约定里写的是 { submission, results, gccExplain }。两种都吃，
 *      这样判题部后续改字段名也不会把前端打崩。
 */

import { showVeil, hideVeil } from './ui.js?v=20261224g';

const DEFAULT_TIMEOUT = 90000;   // 判题 + 慢网最长等 90 秒
const SLOW_AFTER = 3000;         // 3 秒还没回来就告诉学生在等什么
const MAX_ATTEMPTS = 3;          // 首次 + 2 次重试 = 自动重试 3 次里的第 2、3 次

const state = {
  csrf: null,
  onUnauthorized: null,
};

export class ApiError extends Error {
  constructor(message, { status = 0, code = '', details = null, retryable = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryable = retryable;
  }
}

export function setCsrf(token) {
  state.csrf = token || null;
}

export function getCsrf() {
  return state.csrf;
}

/** 401 统一交给 app.js 处理（清登录态 + 跳登录页） */
export function setUnauthorizedHandler(fn) {
  state.onUnauthorized = typeof fn === 'function' ? fn : null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status) {
  // 429 绝不能自动重试：限流桶会越重试越满
  return status === 408 || status === 425 || status === 502 || status === 503 || status === 504;
}

async function once(method, path, o) {
  const ac = new AbortController();
  let timedOut = false;
  let slowVeil = false;

  const timer = setTimeout(() => {
    timedOut = true;
    ac.abort();
  }, o.timeoutMs);

  // 外部传进来的 signal（例如切换到别的关卡要取消上一次提交）联动
  const onOuterAbort = () => ac.abort();
  if (o.signal) {
    if (o.signal.aborted) ac.abort();
    else o.signal.addEventListener('abort', onOuterAbort, { once: true });
  }

  // 3 秒还没回来：多半是网络慢或判题在排队，直接把话说清楚，
  // 否则学生以为页面卡死，会疯狂点提交
  const slowTimer = o.slowNotice
    ? setTimeout(() => {
      slowVeil = true;
      showVeil('正在连接服务器，网络有点慢，请不要关闭页面');
    }, SLOW_AFTER)
    : null;

  const headers = { Accept: 'application/json' };
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && state.csrf) headers['X-CSRF-Token'] = state.csrf;

  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      body: o.body === undefined ? undefined : JSON.stringify(o.body),
      signal: ac.signal,
      cache: method === 'GET' ? 'no-store' : 'default',
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError('服务器 90 秒没有响应，网络可能不太稳定，请再试一次', {
        status: 0, code: 'TIMEOUT', retryable: true,
      });
    }
    if (o.signal && o.signal.aborted) {
      // 主动取消：不是错误，上层自己判断
      throw new ApiError('请求已取消', { status: 0, code: 'CANCELLED' });
    }
    throw new ApiError('网络连不上服务器，检查一下网线或 WiFi', {
      status: 0, code: 'NETWORK', retryable: true,
    });
  } finally {
    clearTimeout(timer);
    if (slowTimer) clearTimeout(slowTimer);
    if (o.signal) o.signal.removeEventListener('abort', onOuterAbort);
  }

  // 拿文本再自己 parse：错误响应有时是 HTML（代理层 502），直接 .json() 会抛得莫名其妙
  const raw = res.status === 204 ? '' : await res.text();
  let payload = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
  }

  if (res.ok) {
    if (slowVeil) hideVeil();
    return payload;
  }

  const info = (payload && (payload.error || payload)) || {};
  const err = new ApiError(
    info.message || `请求失败（HTTP ${res.status}）`,
    {
      status: res.status,
      code: info.code || `HTTP_${res.status}`,
      details: info.details || null,
      retryable: isRetryableStatus(res.status),
    },
  );
  // 提交失败时服务端会给恢复码：代码已经写进恢复箱，界面要把这个信息带出去
  if (info.recoveryKey) err.recoveryKey = info.recoveryKey;

  if (res.status === 401 && state.onUnauthorized) state.onUnauthorized(err);
  throw err;
}

/**
 * 带重试的请求。
 * 只对「网络层错误 / 网关 5xx」重试；4xx 是业务错误，重试一万次也不会变。
 * 间隔 0.6s → 1.2s，避免服务繁忙时把队列打满。
 */
export async function request(method, path, options = {}) {
  const o = {
    body: undefined,
    timeoutMs: DEFAULT_TIMEOUT,
    slowNotice: true,
    signal: undefined,
    ...options,
  };

  let lastErr = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await once(method, path, o);
    } catch (err) {
      lastErr = err;
      if (!(err instanceof ApiError) || !err.retryable || attempt === MAX_ATTEMPTS) break;
      await sleep(600 * attempt);
    }
  }
  hideVeil();
  throw lastErr;
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  del: (path, options) => request('DELETE', path, options),
};

/* ---------------------------------------------------------------- 形状归一化 */

/**
 * 判题结果可能有两种形状：
 *   A) 后端现状：{ id, status, verdict, passedTests, totalTests, compileOutput,
 *                  compileExplanation, errorMessage, results }
 *   B) 接口约定：{ submission: {...}, results, gccExplain }
 * 统一成一种，视图层只认这一种。
 */
export function normalizeSubmission(raw) {
  if (!raw) return null;
  const sub = raw.submission || raw;
  const results = Array.isArray(raw.results)
    ? raw.results
    : Array.isArray(sub.results) ? sub.results : [];
  const explain = raw.gccExplain || raw.compileExplanation || sub.compileExplanation || null;

  return {
    id: sub.id,
    status: sub.status || 'queued',
    verdict: sub.verdict || null,
    passedTests: Number(sub.passedTests || 0),
    totalTests: Number(sub.totalTests || results.length || 0),
    compileOutput: sub.compileOutput || '',
    errorMessage: sub.errorMessage || '',
    // 本次提交实际拿到的奖励（后端去重后可能为 0），结果页据此弹横幅
    pointsGained: Number(sub.pointsGained || 0),
    voucherGranted: sub.voucherGranted === true,
    explain: explain && Array.isArray(explain.tips) ? explain : null,
    results: results.map((r) => ({
      seq: Number(r.seq),
      visibility: r.visibility || 'public',
      verdict: r.verdict || 'IE',
      timeMs: r.timeMs ?? null,
      stdin: r.stdin ?? null,
      expectedStdout: r.expectedStdout ?? null,
      stdout: r.stdout ?? null,
      stderr: r.stderr ?? null,
    })),
  };
}

export function isFinished(sub) {
  return Boolean(sub) && (sub.status === 'judged' || sub.status === 'failed');
}
