'use strict';

/**
 * 【教师后台部 · ops】进度路由
 *
 *   GET /progress  -> { passed, total, sections: [{ section, passed, total }] }
 *
 * 设计意图：进度页展示「模块掌握度」而不是「刷了几关」。
 * 学生看到「数据结构 1/3」比看到「通关 4 关」更有方向感。
 */

const express = require('express');

const { requireAuth } = require('../middleware/auth');
const progress = require('../db/queries/progress');

const router = express.Router();

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/progress', requireAuth, wrap(async (req, res) => {
  const rawSubj = String(req.query.subject || 'cpp').toLowerCase();
  const subject = ['cpp', 'python', 'scratch', 'all'].includes(rawSubj) ? rawSubj : 'cpp';
  const data = await progress.overviewForUser(req.user.id, subject);
  res.set('Cache-Control', 'no-store');
  res.status(200).json(data);
}));

router.get('/progress/wrongbook', requireAuth, wrap(async (req, res) => {
  const rawSubj = String(req.query.subject || 'cpp').toLowerCase();
  const subject = ['cpp', 'python', 'scratch', 'all'].includes(rawSubj) ? rawSubj : 'cpp';
  const data = await progress.wrongbookForUser(req.user.id, subject);
  res.set('Cache-Control', 'no-store');
  res.status(200).json(data);
}));

module.exports = router;
