'use strict';

/**
 * 【趣味知识库】知识点的读取接口
 *
 * 学习路径是「先读知识故事，再去做题」，所以知识库是一条独立主线，
 * 不是关卡的附属说明。知识点与关卡是多对多，一篇故事可以带学生去好几关。
 *
 * 三个接口：
 *   GET  /api/knowledge          模块列表（含每个知识点是否已读）
 *   GET  /api/knowledge/:slug    单篇故事 + 严谨定义 + 关联关卡
 *   POST /api/knowledge/:slug/read   标记已读（静默，失败不影响阅读）
 */

const express = require('express');
const globalUnlock = require('../lib/global-unlock');
const kbQuizzes = require('../lib/kb-quizzes');

const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { notFound, badRequest } = require('../middleware/errors');

const router = express.Router();

// 列表：按模块分组。用一条 SQL 取全部，避免 N+1 查询把 Neon 叫醒多次。
router.get('/knowledge', requireAuth, async (req, res, next) => {
  try {
    const rawSubj = String(req.query.subject || 'cpp').toLowerCase();
    const subject = ['cpp', 'python', 'scratch', 'all'].includes(rawSubj) ? rawSubj : 'cpp';
    const isAll = subject === 'all';
    const params = isAll ? [req.user.id] : [req.user.id, subject];
    const whereClause = isAll ? '' : 'WHERE m.subject = $2 AND p.subject = $2';
    const { rows } = await query(
      `SELECT m.slug   AS module_slug,
              m.title  AS module_title,
              m.summary AS module_summary,
              m.subject AS module_subject,
              m.order_index AS module_order,
              p.slug, p.title, p.kind, p.hook, p.estimated_minutes, p.order_index,
              p.subject, p.concept_key,
              (kr.user_id IS NOT NULL) AS is_read
         FROM knowledge_modules m
         JOIN knowledge_points p ON p.module_id = m.id
    LEFT JOIN knowledge_reads kr
           ON kr.knowledge_id = p.id AND kr.user_id = $1
        ${whereClause}
     ORDER BY m.order_index ASC, p.order_index ASC`,
      params,
    );

    const modules = [];
    const bySlug = new Map();

    for (const row of rows) {
      let mod = bySlug.get(row.module_slug);
      if (!mod) {
        mod = {
          slug: row.module_slug,
          title: row.module_title,
          summary: row.module_summary,
          subject: row.module_subject || 'cpp',
          orderIndex: row.module_order,
          points: [],
        };
        bySlug.set(row.module_slug, mod);
        modules.push(mod);
      }
      mod.points.push({
        slug: row.slug,
        title: row.title,
        subject: row.subject || 'cpp',
        conceptKey: row.concept_key || null,
        // concept = 概念主篇 / angle = 换种讲法 / solving = 某一关的解题思路
        kind: row.kind,
        hook: row.hook,
        estimatedMinutes: row.estimated_minutes,
        read: row.is_read === true,
      });
    }

    const total = modules.reduce((n, m) => n + m.points.length, 0);
    const read = modules.reduce((n, m) => n + m.points.filter((p) => p.read).length, 0);

    res.json({ subject, modules, stats: { total, read } });
  } catch (err) {
    next(err);
  }
});

router.get('/knowledge/:slug', requireAuth, async (req, res, next) => {
  try {
    const { slug } = req.params;

    const found = await query(
      `SELECT p.id, p.slug, p.title, p.kind, p.hook, p.story_md, p.concept_md,
              p.code_sample, p.pitfalls, p.estimated_minutes, p.examples, p.notes,
              p.subject, p.concept_key,
              m.slug AS module_slug, m.title AS module_title, m.subject AS module_subject,
              (kr.user_id IS NOT NULL) AS is_read
         FROM knowledge_points p
         JOIN knowledge_modules m ON m.id = p.module_id
    LEFT JOIN knowledge_reads kr
           ON kr.knowledge_id = p.id AND kr.user_id = $2
        WHERE p.slug = $1`,
      [slug, req.user.id],
    );

    if (found.rows.length === 0) return next(notFound('这个知识点不存在'));

    const p = found.rows[0];

    // 关联关卡：带上解锁状态与通关状态，故事页底部才能标出「✓ 已通过」
    const levels = await query(
      `SELECT l.slug, l.title, l.order_index,
              ( l.unlock_after_level_id IS NULL
                OR EXISTS (
                     SELECT 1 FROM user_progress up
                      WHERE up.user_id = $1
                        AND up.level_id = l.unlock_after_level_id
                        AND up.status = 'passed'
                   )
                OR COALESCE((
                     SELECT up2.teacher_unlocked FROM user_progress up2
                      WHERE up2.user_id = $1 AND up2.level_id = l.id
                   ), FALSE)
                OR ${globalUnlock.forTeacherSql('$1')}
              ) AS unlocked,
              EXISTS (
                SELECT 1 FROM user_progress up3
                 WHERE up3.user_id = $1 AND up3.level_id = l.id AND up3.status = 'passed'
              ) AS passed
         FROM knowledge_point_levels kl
         JOIN levels l ON l.id = kl.level_id
        WHERE kl.knowledge_id = $2 AND l.is_published = TRUE
     ORDER BY l.order_index ASC`,
      [req.user.id, p.id],
    );

    // 同模块的篇目顺序（上一篇/下一篇导航用），带上各自的已读状态
    const siblings = await query(
      `SELECT p2.slug, p2.title, p2.order_index AS "orderIndex",
              (kr2.user_id IS NOT NULL) AS is_read
         FROM knowledge_points p2
    LEFT JOIN knowledge_reads kr2
           ON kr2.knowledge_id = p2.id AND kr2.user_id = $2
        WHERE p2.module_id = (SELECT module_id FROM knowledge_points WHERE slug = $1)
        ORDER BY p2.order_index ASC`,
      [slug, req.user.id],
    );

    const ptSubject = p.subject || 'cpp';
    // 跨模块无缝续读：查同赛道全库按模块顺序相邻的上一篇/下一篇
    const allPts = await query(
      `SELECT p2.slug, p2.title, m2.title AS "moduleTitle"
         FROM knowledge_points p2
         JOIN knowledge_modules m2 ON m2.id = p2.module_id
        WHERE m2.subject = $1 AND p2.subject = $1
        ORDER BY m2.order_index ASC, p2.order_index ASC`,
      [ptSubject],
    );
    const curGlobalIdx = allPts.rows.findIndex((r) => r.slug === slug);
    const crossNav = {
      prev: curGlobalIdx > 0 ? allPts.rows[curGlobalIdx - 1] : null,
      next: curGlobalIdx >= 0 && curGlobalIdx < allPts.rows.length - 1 ? allPts.rows[curGlobalIdx + 1] : null,
    };

    // 跨语言同概念对照篇（例如 Python 的变量盒 <-> C++ 的变量盒）
    let counterpart = null;
    if (p.concept_key) {
      const cp = await query(
        `SELECT slug, title, subject
           FROM knowledge_points
          WHERE concept_key = $1 AND subject <> $2
          ORDER BY order_index ASC
          LIMIT 1`,
        [p.concept_key, ptSubject],
      );
      if (cp.rows[0]) counterpart = cp.rows[0];
    }

    res.set('Cache-Control', 'no-store');
    res.json({
      point: {
        slug: p.slug,
        title: p.title,
        subject: ptSubject,
        conceptKey: p.concept_key || null,
        kind: p.kind,
        hook: p.hook,
        storyMd: p.story_md,
        conceptMd: p.concept_md,
        codeSample: p.code_sample,
        pitfalls: p.pitfalls || [],
        examples: Array.isArray(p.examples) ? p.examples : [],
        notes: Array.isArray(p.notes) ? p.notes : [],
        estimatedMinutes: p.estimated_minutes,
        read: p.is_read === true,
      },
      module: { slug: p.module_slug, title: p.module_title, subject: p.module_subject || ptSubject },
      counterpart,
      relatedLevels: levels.rows,
      siblings: siblings.rows,
      crossNav,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/knowledge/:slug/read', requireAuth, async (req, res, next) => {
  try {
    const { slug } = req.params;
    if (!/^[a-z0-9-]{2,64}$/.test(slug)) return next(badRequest('知识点标识不合法'));

    // 用 INSERT ... SELECT 一步完成，知识点不存在时自然不会插入
    await query(
      `INSERT INTO knowledge_reads (user_id, knowledge_id)
       SELECT $1, id FROM knowledge_points WHERE slug = $2
       ON CONFLICT (user_id, knowledge_id) DO NOTHING`,
      [req.user.id, slug],
    );

    // 读完即解锁：这篇知识关联的关卡全部走 teacher_unlocked 旁路。
    // 顺序解锁链不破坏（teacher_unlocked 本来就是老师手动解锁的同款机制），
    // 但「读了知识还不能做题」会把学生挡在门外——老师要求知识库无关卡限制。
    await query(
      `UPDATE user_progress up
          SET teacher_unlocked = TRUE, updated_at = now()
         FROM knowledge_point_levels kl
         JOIN knowledge_points p ON p.id = kl.knowledge_id
        WHERE p.slug = $2 AND kl.level_id = up.level_id AND up.user_id = $1`,
      [req.user.id, slug],
    );
    await query(
      `INSERT INTO user_progress (user_id, level_id, status, teacher_unlocked)
       SELECT $1, kl.level_id, 'attempted', TRUE
         FROM knowledge_point_levels kl
         JOIN knowledge_points p ON p.id = kl.knowledge_id
         JOIN levels l ON l.id = kl.level_id AND l.is_published = TRUE
        WHERE p.slug = $2
          AND NOT EXISTS (
            SELECT 1 FROM user_progress up
             WHERE up.user_id = $1 AND up.level_id = kl.level_id
          )
        ON CONFLICT (user_id, level_id) DO NOTHING`,
      [req.user.id, slug],
    );

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// 随堂防走神小测（从 content/knowledge/quizzes.json 取本篇最多 3 道概念自检题）
router.get('/knowledge/:slug/quizzes', requireAuth, (req, res, next) => {
  try {
    const { slug } = req.params;
    if (!/^[a-z0-9-]{2,64}$/.test(slug)) return next(badRequest('知识点标识不合法'));
    const catalog = kbQuizzes.getCatalog();
    let list = [];
    for (const mod of catalog) {
      for (const pt of mod.points || []) {
        if ((pt.pointSlug || pt.slug) === slug) {
          list = Array.isArray(pt.quizzes) ? pt.quizzes : [];
          break;
        }
      }
      if (list.length) break;
    }
    res.set('Cache-Control', 'no-store');
    res.json({
      slug,
      quizzes: list.slice(0, 3).map((q) => ({
        id: q.id,
        question: q.question,
        options: Array.isArray(q.options) ? q.options : [],
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/knowledge/:slug/quizzes/check', requireAuth, (req, res, next) => {
  try {
    const { slug } = req.params;
    if (!/^[a-z0-9-]{2,64}$/.test(slug)) return next(badRequest('知识点标识不合法'));
    const body = req.body || {};
    const quizId = String(body.quizId || '').trim();
    const choice = Number(body.choice);
    if (!quizId || !Number.isInteger(choice) || choice < 0 || choice > 10) {
      return next(badRequest('请选择一个有效选项'));
    }
    const q = kbQuizzes.getById(quizId);
    if (!q || q.pointSlug !== slug) return next(notFound('这道随堂题不存在'));
    const answer = Number(q.answer);
    res.json({
      ok: true,
      id: q.id,
      correct: choice === answer,
      answer,
      explanation: q.explanation || '',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
