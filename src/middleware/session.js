'use strict';

/**
 * 【账号安全部 · auth】会话中间件
 *
 * 契约（不得改名）：
 *   attachSession(req, res, next)   解析 cookie → req.user | null, req.session, req.csrfToken
 *   createSession(userId, req) -> { sid, csrfToken }
 *   destroySession(sid)
 *
 * 实现要点：
 *   - cookie 名 cs_sid，HttpOnly + SameSite=Lax，会话级（关浏览器即失效，防共用电脑
 *   - session 存 sessions 表，但加进程内 LRU 缓存（TTL 10 分钟），
 *     稳态下 99% 请求不碰 Neon —— 否则 Neon 会被一直叫醒，免费额度撑不住
 *   - last_seen_at 写入做节流（5 分钟一次），否则缓存省下的读全被写抵消
 */

const crypto = require('node:crypto');
const cookie = require('cookie');

const config = require('../config');
const sessions = require('../db/queries/sessions');
const users = require('../db/queries/users');
const { dbUnavailable } = require('./errors');

const COOKIE_SID = 'cs_sid';
const COOKIE_CSRF = 'cs_crf';

// 缓存条目上限：一个班 10~50 人，1000 条足够，同时防止内存被异常流量撑爆
const CACHE_MAX = 1000;
// last_seen_at 最短写入间隔
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;
// 每次请求 2% 概率顺手清理过期会话，避免专门跑定时任务
const SWEEP_PROBABILITY = 0.02;

/** sid -> { user, session, cachedAt, touchedAt } */
const cache = new Map();

function cacheGet(sid) {
  const entry = cache.get(sid);
  if (!entry) return null;

  if (Date.now() - entry.cachedAt > config.sessionCacheTtlMs) {
    cache.delete(sid);
    return null;
  }
  if (entry.session.expiresAt.getTime() <= Date.now()) {
    cache.delete(sid);
    return null;
  }

  // Map 的插入顺序即 LRU 顺序：命中后挪到队尾
  cache.delete(sid);
  cache.set(sid, entry);
  return entry;
}

function cacheSet(sid, entry) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(sid, entry);
}

/**
 * 积分变动后要让缓存失效：缓存里存的是整份 user（含 points），
 * 10 分钟 TTL 内不清的话，学生交完题、买完皮肤，顶栏还显示旧分数。
 * 缓存按 sid 存，所以只能遍历一遍——一个班几十人，成本可以忽略。
 */
function invalidateUserCache(userId) {
  const id = Number(userId);
  for (const [sid, entry] of cache) {
    if (entry.user && Number(entry.user.id) === id) cache.delete(sid);
  }
}

function cacheDelete(sid) {
  cache.delete(sid);
}

/** 只把前端该知道的字段带出去，password_hash 永远不进 req.user */
function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name === undefined ? row.displayName : row.display_name,
    role: row.role,
    cohort: row.cohort || null,
    teacherId: row.teacher_id === undefined ? (row.teacherId || null) : row.teacher_id,
    // 老师批量建号时发统一初始密码，这个标记为 true。
    // 前端看到它就必须先把人拦到改密页，否则 40 个学生共用一个密码。
    mustChangePassword: Boolean(row.must_change_password),
    points: row.points === undefined || row.points === null ? 50 : row.points,
  };
}

function applyToRequest(req, entry) {
  req.user = entry.user;
  req.session = entry.session;
  req.csrfToken = entry.session.csrfToken;
}

// 登录/注册成功后由路由调用：把两个 cookie 一次性发下去。
// 第 4 个参数 req 用来判断协议（http 还是 https），决定要不要打 Secure 标记。
function issueCookies(res, sid, csrfToken, req) {
  res.append(
    'Set-Cookie',
    cookie.serialize(COOKIE_SID, sid, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure(req),
    }),
  );
  res.append(
    'Set-Cookie',
    // cs_crf 必须能被 JS 读到：前端要把它放进 X-CSRF-Token 做双提交
    cookie.serialize(COOKIE_CSRF, csrfToken, {
      path: '/',
      httpOnly: false,
      sameSite: 'lax',
      secure: isSecure(req),
    }),
  );
}

/**
 * Cookie 的 Secure 标志必须跟着请求协议走，不能跟着 NODE_ENV 走。
 *
 * 之前写的是 secure: config.isProd，结果在生产模式下用 http:// 访问时，
 * 浏览器直接丢弃带 Secure 的 Cookie —— 登录接口返回 200、前端也能显示用户名，
 * 但下一个请求就没有身份了，页面报「登录过期」。
 *
 * app.js 里设了 trust proxy，Caddy 会传 X-Forwarded-Proto，
 * 所以 req.secure 能真实反映用户是走 http 还是 https。
 * 好处是：现在 IP+HTTP 能用，以后域名上了 HTTPS 会自动变安全，不用再改代码。
 */
function isSecure(req) {
  return Boolean(req && req.secure);
}

function clearCookies(res, req) {
  const base = { path: '/', sameSite: 'lax', secure: isSecure(req), maxAge: 0 };
  res.append('Set-Cookie', cookie.serialize(COOKIE_SID, '', { ...base, httpOnly: true }));
  res.append('Set-Cookie', cookie.serialize(COOKIE_CSRF, '', { ...base, httpOnly: false }));
}

function sweep() {
  // 缓存里的过期条目顺手扫掉；库里的过期会话概率性删除
  const now = Date.now();
  for (const [sid, entry] of cache) {
    if (now - entry.cachedAt > config.sessionCacheTtlMs || entry.session.expiresAt.getTime() <= now) {
      cache.delete(sid);
    }
  }
  if (!config.hasDatabase) return;
  sessions
    .removeExpired()
    .then((n) => {
      if (n > 0) console.log(`[会话] 清理了 ${n} 条过期会话`);
    })
    .catch(() => {
      // 清理失败不影响当前请求
    });
}

// 每个请求都写 last_seen_at 会把 Neon 的写额度吃光，5 分钟一次足够判断活跃度
function touchThrottled(sid, entry) {
  const now = Date.now();
  if (now - entry.touchedAt < TOUCH_INTERVAL_MS) return;
  entry.touchedAt = now;
  if (!config.hasDatabase) return;
  sessions.touch(sid).catch(() => {});
}

async function attachSession(req, res, next) {
  req.user = null;
  req.session = null;
  req.csrfToken = null;

  const rawSid = req.cookies ? req.cookies[COOKIE_SID] : null;
  // 长度校验先做掉：畸形 cookie 直接当匿名，省一次数据库往返
  if (typeof rawSid !== 'string' || rawSid.length < 20 || rawSid.length > 64) {
    if (Math.random() < SWEEP_PROBABILITY) sweep();
    return next();
  }
  const sid = rawSid;

  const cached = cacheGet(sid);
  if (cached) {
    applyToRequest(req, cached);
    touchThrottled(sid, cached);
    if (Math.random() < SWEEP_PROBABILITY) sweep();
    return next();
  }

  try {
    const found = await sessions.findValid(sid);
    if (!found) {
      // 会话已过期/被删/用户被停用：顺手清掉 cookie，免得上限每次请求都打库
      cacheDelete(sid);
      clearCookies(res, req);
      if (Math.random() < SWEEP_PROBABILITY) sweep();
      return next();
    }

    const entry = {
      user: publicUser(found.user),
      session: {
        id: found.session.id,
        userId: found.session.user_id,
        csrfToken: found.session.csrf_token,
        createdAt: found.session.created_at,
        lastSeenAt: found.session.last_seen_at,
        expiresAt: found.session.expires_at,
      },
      cachedAt: Date.now(),
      touchedAt: Date.now(),
    };
    cacheSet(sid, entry);
    applyToRequest(req, entry);
    if (Math.random() < SWEEP_PROBABILITY) sweep();
    return next();
  } catch (err) {
    return next(dbUnavailable(err));
  }
}

async function createSession(userId, req) {
  const sid = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + config.sessionTtlMs);

  const ip = req && req.ip ? String(req.ip).slice(0, 64) : null;
  const uaHeader = req && req.headers ? req.headers['user-agent'] : null;
  const userAgent = uaHeader ? String(uaHeader).slice(0, 400) : null;

  await sessions.insert({ id: sid, userId, csrfToken, expiresAt, ip, userAgent });

  // 登录后第一个请求就能命中缓存，少一次 Neon 唤醒
  const row = await users.findById(userId).catch(() => null);
  if (row) {
    const now = Date.now();
    cacheSet(sid, {
      user: publicUser(row),
      session: {
        id: sid,
        userId: row.id,
        csrfToken,
        createdAt: new Date(now),
        lastSeenAt: new Date(now),
        expiresAt,
      },
      cachedAt: now,
      touchedAt: now,
    });
  }

  return { sid, csrfToken };
}

async function destroySession(sid) {
  if (!sid) return;
  cacheDelete(sid);
  try {
    await sessions.remove(sid);
  } catch (err) {
    // 本地缓存和 cookie 已经清掉，这里失败只影响「别处还有没有效」，不阻塞登出
    console.warn('[会话] 删除会话记录失败:', err.code || err.message);
  }
}

/**
 * 踢掉某个用户的全部会话（进程内缓存部分）。
 *
 * 光删库里的 sessions 不够：命中缓存时根本不查库，TTL 还有 10 分钟。
 * 老师重置密码后如果只删库，学生会拿着旧 cookie 继续做到第二天。
 */
function clearUserSessions(userId) {
  const target = Number(userId);
  let removed = 0;
  for (const [sid, entry] of cache) {
    if (entry && entry.session && Number(entry.session.userId) === target) {
      cache.delete(sid);
      removed += 1;
    }
  }
  return removed;
}

module.exports = {
  invalidateUserCache,
  attachSession,
  createSession,
  destroySession,
  clearUserSessions,
  // 以下为额外工具（路由层复用，不改变上面的契约）
  issueCookies,
  clearCookies,
  publicUser,
};
