'use strict';

const { Pool } = require('pg');
const config = require('../config');

let pool = null;

// 惰性创建：没有 DATABASE_URL 时不建池，服务仍可启动（只提供健康检查与配置指引）
function getPool() {
  if (!config.hasDatabase) {
    const err = new Error('还没有配置数据库');
    err.code = 'NO_DATABASE';
    throw err;
  }
  if (pool) return pool;

  pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.pgPoolMax,
    idleTimeoutMillis: 30000,
    // Neon 从挂起状态恢复可能要 10 秒以上，超时给足
    connectionTimeoutMillis: 30000,
    query_timeout: 8000,
    keepAlive: true,
  });

  // 必须有：Neon 会掐断长时间空闲的连接，未捕获的 error 事件会让进程直接崩溃
  pool.on('error', (err) => {
    console.error('[pg] 空闲连接出错（已兜底，不影响服务）:', err.code || err.message);
  });

  return pool;
}

const TRANSIENT_CODES = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', '57P03', '08006', '08001']);

function isTransient(err) {
  if (!err) return false;
  if (TRANSIENT_CODES.has(err.code)) return true;
  return /timeout|connection|terminat/i.test(String(err.message || ''));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function query(text, params) {
  return getPool().query(text, params);
}

// 单次查询 + 瞬时错误重试。Neon 从挂起唤醒时第一次连接常常失败，这次重试很关键。
async function withRetry(fn, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransient(err) || i === attempts - 1) throw err;
      const backoff = 500 * 2 ** i + Math.floor(Math.random() * 250);
      console.warn(`[pg] 连接不稳定（${err.code || err.message}），${backoff}ms 后重试 ${i + 1}/${attempts - 1}`);
      await sleep(backoff);
    }
  }
  throw lastErr;
}

async function tx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // rollback 失败就不要掩盖原始错误
    }
    throw err;
  } finally {
    client.release();
  }
}

async function close() {
  if (!pool) return;
  await pool.end();
  pool = null;
}

module.exports = { getPool, query, withRetry, tx, close, isTransient, sleep };
