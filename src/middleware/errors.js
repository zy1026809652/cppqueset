'use strict';

const config = require('../config');

class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const badRequest = (message, details) => new AppError(400, 'BAD_REQUEST', message, details);
const unauthorized = (message = '请先登录') => new AppError(401, 'UNAUTHORIZED', message);
const forbidden = (message = '没有权限') => new AppError(403, 'FORBIDDEN', message);
const notFound = (message = '找不到这个资源') => new AppError(404, 'NOT_FOUND', message);
const conflict = (message, details) => new AppError(409, 'CONFLICT', message, details);
const tooMany = (message = '操作太频繁，请稍后再试') => new AppError(429, 'TOO_MANY_REQUESTS', message);
const unavailable = (message = '服务暂时不可用', details) => new AppError(503, 'UNAVAILABLE', message, details);

// 数据库不可用时的统一出口：给出老师看得懂的中文诊断
function dbUnavailable(err) {
  const detail = {
    hint: '数据库连不上。常见原因：Neon 项目被暂停、DATABASE_URL 填错、或免费额度用尽。',
    next: '打开 Neon 控制台确认项目状态，然后到状态页点一次「重新检查」。',
  };
  if (err && err.code) detail.pgCode = err.code;
  return new AppError(503, 'DB_UNAVAILABLE', '数据库暂时连不上', detail);
}

function notFoundHandler(req, res) {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
    return;
  }
  res.status(404).type('text/plain; charset=utf-8').send('页面不存在');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL';

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  if (res.headersSent) return;

  const body = {
    error: {
      code,
      message: status >= 500 && !err.status ? '服务器出了点问题，请稍后再试' : err.message,
    },
  };
  if (err.details) body.error.details = err.details;

  res.status(status).json(body);
}

module.exports = {
  AppError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  tooMany,
  unavailable,
  dbUnavailable,
  notFoundHandler,
  errorHandler,
  config,
};
