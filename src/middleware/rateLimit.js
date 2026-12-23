'use strict';

/**
 * 【账号安全部 · auth】进程内限流
 *
 * 契约：rateLimit({ name, max, windowMs, keyFn }) -> express 中间件
 *   name    桶的名字，不同用途互不干扰
 *   max     窗口内允许次数
 *   keyFn   (req) => string，默认按 IP
 *
 * 为什么不用 Redis：10 人规模 + 单实例，内存计数完全够，
 * 且免费层多引一个外部服务就多一个会挂的地方。
 *
 * 必须配 app.set('trust proxy', 1)，否则 req.ip 永远是同一个内网地址，
 * 一限流就是全班遭殃。
 *
 * 另导出 peek / recordFailure / reset 三个原子操作：
 * 「按用户名只计失败次数」这种策略没法用普通中间件表达（成功要清零，
 * 失败才计数），只能由路由在校验密码的结果上自己记。
 */

const { tooMany } = require('./errors');

const buckets = new Map();

function bucketKey(name, key) {
  return `${name}:${key}`;
}

function nowBucket(name, key, windowMs) {
  const k = bucketKey(name, key);
  const now = Date.now();
  let b = buckets.get(k);
  if (!b || now >= b.resetAt) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(k, b);
  }
  return { b, now };
}

function retryAfterOf(b, now) {
  return Math.max(1, Math.ceil((b.resetAt - now) / 1000));
}

/** 自增并判断是否超限（中间件内部用） */
function consume(name, key, { max = 30, windowMs = 60_000 } = {}) {
  const { b, now } = nowBucket(name, key, windowMs);
  b.count += 1;
  return { allowed: b.count <= max, count: b.count, retryAfter: retryAfterOf(b, now) };
}

/** 只读当前计数，不自增（进入登录流程前先看一眼是否已锁） */
function peek(name, key) {
  const b = buckets.get(bucketKey(name, key));
  if (!b) return { count: 0, retryAfter: 0 };
  const now = Date.now();
  if (now >= b.resetAt) {
    buckets.delete(bucketKey(name, key));
    return { count: 0, retryAfter: 0 };
  }
  return { count: b.count, retryAfter: retryAfterOf(b, now) };
}

/** 记一次失败，返回累计失败次数（用于「同一用户名 5 次失败即锁」） */
function recordFailure(name, key, { windowMs = 60_000 } = {}) {
  const { b, now } = nowBucket(name, key, windowMs);
  b.count += 1;
  return { count: b.count, retryAfter: retryAfterOf(b, now) };
}

/** 成功一次就清零，避免半年前的失败记录继续拖累 */
function reset(name, key) {
  buckets.delete(bucketKey(name, key));
}

function rateLimit({ name = 'default', max = 30, windowMs = 60_000, keyFn, skip } = {}) {
  return function limiter(req, res, next) {
    if (skip && skip(req)) return next();
    const raw = keyFn ? keyFn(req) : req.ip;
    const key = raw === undefined || raw === null || raw === '' ? 'unknown' : String(raw);
    const result = consume(name, key, { max, windowMs });

    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfter));
      return next(tooMany(`操作太频繁，请等 ${result.retryAfter} 秒后再试`));
    }
    return next();
  };
}

// 定期清理过期桶，避免内存无限增长
const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, b] of buckets) {
    if (now >= b.resetAt) buckets.delete(key);
  }
}, 5 * 60_000);
if (sweeper.unref) sweeper.unref();

function resetBuckets() {
  buckets.clear();
}

module.exports = { rateLimit, peek, recordFailure, reset, resetBuckets };
