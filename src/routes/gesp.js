'use strict';

/**
 * 考级刷题（GESP）
 *
 *   GET /gesp   八级题库目录：按 1~8 级归组，组内按场次排
 *
 * 题目本身复用 /levels/:slug（题面、样例、评测、提交都走原来那套），
 * 这里只负责「目录」——前端拿它画考级地图。
 */

const express = require('express');
const { requireAuth } = require('../middleware/auth');
const levels = require('../db/queries/levels');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const GRADE_CN = ['', '一级', '二级', '三级', '四级', '五级', '六级', '七级', '八级'];

router.get('/gesp', requireAuth, wrap(async (req, res) => {
  const rawSubj = String(req.query.subject || 'cpp').toLowerCase();
  const subject = ['cpp', 'python', 'scratch', 'all'].includes(rawSubj) ? rawSubj : 'cpp';
  const rows = await levels.listForUser(req.user.id, 'gesp', subject);

  const grades = [];
  for (let g = 1; g <= 8; g++) {
    const list = rows.filter((r) => Number(r.grade) === g);
    grades.push({
      grade: g,
      title: GRADE_CN[g],
      total: list.length,
      passed: list.filter((r) => r.progressStatus === 'passed').length,
      problems: list.map((r) => ({
        slug: r.slug,
        title: r.title,
        topic: r.topic,
        subject: r.subject || 'cpp',
        problemType: r.problemType || 'oj',
        allowedLanguages: Array.isArray(r.allowedLanguages) && r.allowedLanguages.length ? r.allowedLanguages : ['cpp', 'python'],
        difficulty: r.difficulty,
        examSession: r.examSession,
        unlocked: r.unlocked,
        progressStatus: r.progressStatus,
        bestVerdict: r.bestVerdict,
      })),
    });
  }

  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    subject,
    grades,
    total: rows.length,
    passed: rows.filter((r) => r.progressStatus === 'passed').length,
    // 计划收录的场次：前端用它显示「已收录 / 计划」，缺的场次不再假装有题
    sessions: [
      '2023-06', '2023-09', '2023-12', '2024-03', '2024-06', '2024-09', '2024-12',
      '2025-03', '2025-06', '2025-09', '2025-12', '2026-03', '2026-06', '2026-09',
    ],
  });
}));

module.exports = router;
