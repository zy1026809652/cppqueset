'use strict';

/**
 * 【账号安全部 · auth】鉴权中间件
 *
 * 契约：requireAuth / requireTeacher 都是标准 express 中间件，
 * 失败时抛 AppError（401 / 403），交给统一错误处理器。
 */

const { unauthorized, forbidden } = require('./errors');

function requireAuth(req, res, next) {
  if (!req.user) return next(unauthorized('请先登录'));
  next();
}

function requireTeacher(req, res, next) {
  if (!req.user) return next(unauthorized('请先登录'));
  if (req.user.role !== 'teacher') return next(forbidden('只有老师可以操作这里'));
  next();
}

module.exports = { requireAuth, requireTeacher };
