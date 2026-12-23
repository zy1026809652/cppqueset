'use strict';

/**
 * 【账号安全部 · auth】CSRF 防护
 *
 * 契约：csrfProtection(req, res, next)
 *
 * 三道叠加（缺一道都会被绕）：
 *   1. SameSite=Lax —— 挡住绝大多数跨站表单提交
 *   2. 强制 JSON Content-Type —— 挡住所 <form> 提交，简单请求无法伪造
 *   3. header / cookie / session 三方令牌比对
 *
 * 注意：只拦写操作。GET/HEAD/OPTIONS 放行。
 * 注意：/api/auth/login 与 /register 不走这里（app.js 挂载顺序已保证）。
 */

const crypto = require('node:crypto');

const { forbidden, unauthorized } = require('./errors');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const HEADER_NAME = 'x-csrf-token';
const COOKIE_NAME = 'cs_crf';

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  // 长度不同直接判否：timingSafeEqual 长度不等会抛
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  // 第二道：跨站 <form> 只能发 urlencoded / multipart / text-plain。
  // 跨站要发 application/json 必须先过预检，而预检过不了 SameSite=Lax + 同源限制。
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (contentType && !contentType.includes('application/json')) {
    return next(forbidden('写操作必须以 application/json 提交'));
  }

  if (!req.session) return next(unauthorized('登录状态已失效，请重新登录'));

  const expected = req.csrfToken || req.session.csrfToken;
  const headerToken = req.get(HEADER_NAME);
  const cookieToken = req.cookies ? req.cookies[COOKIE_NAME] : null;

  if (!safeEqual(headerToken, expected) || !safeEqual(cookieToken, expected)) {
    return next(forbidden('安全校验失败，请刷新页面后重试'));
  }

  return next();
}

module.exports = { csrfProtection };
