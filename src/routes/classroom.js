'use strict';

/**
 * classroom.js —— 班级实时分班、作业（含多题关卡 / 知识库选择题 / 章节阅读计时 / PDF 数据）、
 *                 代码提交状态筛选、7 天账号回收站、师生留言箱
 */

const express = require('express');
const { requireAuth, requireTeacher } = require('../middleware/auth');
const { badRequest, notFound } = require('../middleware/errors');
const { query, tx } = require('../db/pool');
const points = require('../db/queries/points');
const sessions = require('../db/queries/sessions');
const { clearUserSessions, invalidateUserCache } = require('../middleware/session');
const kbQuizzes = require('../lib/kb-quizzes');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const MAX_COHORT_LEN = 32;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const VALID_MSG_KINDS = new Set(['message', 'homework', 'grade', 'praise']);
const VALID_GRADE_STATUS = new Set(['graded', 'revision']);
const VALID_VERDICTS = new Set(['AC', 'WA', 'TLE', 'CE', 'RE', 'MLE', 'OLE']);

function parseId(raw) {
  if (!/^\d{1,18}$/.test(String(raw || ''))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function cleanStr(val, maxLen) {
  return String(val === null || val === undefined ? '' : val).trim().slice(0, maxLen);
}

/** 根据 slug 列表从 levels 表解析主关编号（第几关）与关内题号（第几题） */
async function resolveLevelItemsMap(allSlugs) {
  const unique = Array.from(new Set((allSlugs || []).filter((s) => SLUG_RE.test(String(s || '')))));
  const map = new Map();
  if (!unique.length) return map;

  const { rows } = await query(
    `SELECT l.slug,
            l.title,
            l.part_no AS "partNo",
            l.order_index AS "orderIndex",
            p.order_index AS "parentOrderIndex",
            p.title AS "parentTitle"
       FROM levels l
       LEFT JOIN levels p ON p.id = l.parent_level_id
      WHERE l.slug = ANY($1::varchar[])`,
    [unique],
  );
  for (const r of rows) {
    const partNo = Number(r.partNo || 1);
    const levelNo = r.parentOrderIndex
      ? Number(r.parentOrderIndex)
      : (partNo > 1 ? Math.max(1, Number(r.orderIndex || 1) - 1000 * (partNo - 1)) : Number(r.orderIndex || 1));
    map.set(r.slug, {
      slug: r.slug,
      levelNo,
      partNo,
      title: r.title,
      parentTitle: r.parentTitle || r.title,
    });
  }
  return map;
}

function decorateAssignment(row, lvMap, { includeQuizAnswer = true } = {}) {
  const slugs = Array.isArray(row.levelSlugs) ? row.levelSlugs : [];
  const levelItems = slugs.map((s) => lvMap.get(s) || { slug: s, levelNo: 0, partNo: 1, title: s });
  const quizIds = Array.isArray(row.quizIds) ? row.quizIds : [];
  const quizzes = kbQuizzes.getByIds(quizIds, { includeAnswer: includeQuizAnswer });
  const readingTasks = Array.isArray(row.readingTasks) ? row.readingTasks : [];
  return {
    ...row,
    levelSlugs: slugs,
    levelItems,
    quizIds,
    quizzes,
    readingTasks,
  };
}

async function ensureOwnAssignment(req, id) {
  const { rows } = await query(
    `SELECT id, teacher_id AS "teacherId", cohort, title, description,
            level_slugs AS "levelSlugs", quiz_ids AS "quizIds", reading_tasks AS "readingTasks",
            due_at AS "dueAt", status, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM assignments
      WHERE id = $1 AND teacher_id = $2`,
    [id, req.user.id],
  );
  if (!rows.length) throw notFound('找不到这份作业');
  return rows[0];
}

// ------------------------------------------------------------
// 0. 教师教学素材目录（关卡 1..58 及第 1..4 题 + 知识库 18 章 131 点 × 5 选择题）
// ------------------------------------------------------------

router.get('/admin/classroom/catalog', requireTeacher, wrap(async (req, res) => {
  const rawSubj = String(req.query.subject || 'cpp').toLowerCase();
  const subject = ['cpp', 'python', 'scratch'].includes(rawSubj) ? rawSubj : 'cpp';
  const { rows } = await query(
    `SELECT id, slug, order_index AS "orderIndex", part_no AS "partNo",
            parent_level_id AS "parentLevelId", title, section
       FROM levels
      WHERE track = 'main' AND is_published = TRUE AND subject = $1
      ORDER BY COALESCE(parent_level_id, id) ASC, part_no ASC, order_index ASC`,
    [subject],
  );

  const groupMap = new Map();
  for (const r of rows) {
    const key = r.parentLevelId ? Number(r.parentLevelId) : Number(r.id);
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        id: key,
        orderIndex: Number(r.partNo) === 1 ? Number(r.orderIndex) : Math.max(1, Number(r.orderIndex) - 1000 * (Number(r.partNo) - 1)),
        slug: r.slug,
        title: r.title,
        section: r.section,
        parts: [],
      });
    }
    const g = groupMap.get(key);
    if (Number(r.partNo) === 1) {
      g.orderIndex = Number(r.orderIndex);
      g.slug = r.slug;
      g.title = r.title;
      g.section = r.section;
    }
    g.parts.push({
      id: r.id,
      slug: r.slug,
      partNo: Number(r.partNo || 1),
      title: r.title,
    });
  }

  const levelGroups = Array.from(groupMap.values())
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((g, idx) => ({
      ...g,
      levelNo: idx + 1,
      parts: g.parts.sort((a, b) => a.partNo - b.partNo),
    }));

  res.json({
    levelGroups,
    knowledgeModules: kbQuizzes.getCatalog(),
  });
}));

// ------------------------------------------------------------
// 1. 实时批量分班 & 7 天账号回收站（输入老师本人账号名确认）
// ------------------------------------------------------------

router.post('/admin/students/batch-cohort', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const rawIds = Array.isArray(body.studentIds) ? body.studentIds : [];
  const ids = Array.from(new Set(rawIds.map(parseId).filter(Boolean))).slice(0, 200);
  if (!ids.length) throw badRequest('请先勾选至少一位学生');

  const cohort = cleanStr(body.cohort, MAX_COHORT_LEN);
  if (cohort) {
    const hit = await query(
      'SELECT 1 FROM classes WHERE name = $1 AND teacher_id = $2',
      [cohort, req.user.id],
    );
    if (!hit.rows.length) {
      if (body.autoCreate) {
        const dup = await query('SELECT 1 FROM classes WHERE name = $1', [cohort]);
        if (dup.rows.length) throw badRequest('这个班级名已被其他老师占用');
        await query('INSERT INTO classes (name, teacher_id) VALUES ($1, $2)', [cohort, req.user.id]);
      } else {
        throw badRequest('这个班级不存在，或者不属于你，请刷新后重试');
      }
    }
  }

  const { rows } = await query(
    `UPDATE users
        SET cohort = $1
      WHERE id = ANY($2::bigint[])
        AND role = 'student'
        AND teacher_id = $3
      RETURNING id`,
    [cohort || null, ids, req.user.id],
  );

  for (const r of rows) {
    invalidateUserCache(r.id);
  }

  res.json({ ok: true, updated: rows.length, cohort: cohort || null });
}));

router.post('/admin/users/batch-delete', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const rawIds = Array.isArray(body.studentIds) ? body.studentIds : [];
  const ids = Array.from(new Set(rawIds.map(parseId).filter(Boolean)))
    .filter((id) => id !== Number(req.user.id))
    .slice(0, 200);
  if (!ids.length) throw badRequest('请先勾选要删除的学生账号');

  const confirmTeacher = cleanStr(body.confirmTeacher, 64).toLowerCase();
  const teacherUsername = cleanStr(req.user.username, 64).toLowerCase();
  if (!confirmTeacher || confirmTeacher !== teacherUsername) {
    throw badRequest(`请输入您自己的老师账号名（${req.user.username}）以确认批量删除`);
  }

  const { rows } = await query(
    `UPDATE users
        SET deleted_at = now(),
            deleted_by = $2,
            is_archived = TRUE,
            is_active = FALSE
      WHERE id = ANY($1::bigint[])
        AND role = 'student'
        AND teacher_id = $2
        AND deleted_at IS NULL
      RETURNING id`,
    [ids, req.user.id],
  );

  for (const r of rows) {
    await sessions.removeAllForUser(r.id);
    clearUserSessions(r.id);
  }

  res.json({ ok: true, deletedCount: rows.length, undoDays: 7 });
}));

router.get('/admin/users/trash', requireTeacher, wrap(async (req, res) => {
  // 自动清理超过 7 天的已删除账号
  await query(
    `DELETE FROM users
      WHERE role = 'student'
        AND teacher_id = $1
        AND deleted_at IS NOT NULL
        AND deleted_at < now() - interval '7 days'`,
    [req.user.id],
  );

  const { rows } = await query(
    `SELECT id, username, display_name AS "displayName", cohort,
            deleted_at AS "deletedAt",
            (deleted_at + interval '7 days') AS "expiresAt"
       FROM users
      WHERE role = 'student'
        AND teacher_id = $1
        AND deleted_at IS NOT NULL
      ORDER BY deleted_at DESC`,
    [req.user.id],
  );

  res.set('Cache-Control', 'no-store');
  res.json({ items: rows });
}));

router.post('/admin/users/restore', requireTeacher, wrap(async (req, res) => {
  const rawIds = Array.isArray((req.body || {}).studentIds) ? req.body.studentIds : [];
  const ids = Array.from(new Set(rawIds.map(parseId).filter(Boolean))).slice(0, 200);
  if (!ids.length) throw badRequest('请选择要恢复的学生账号');

  const { rows } = await query(
    `UPDATE users
        SET deleted_at = NULL,
            deleted_by = NULL,
            is_archived = FALSE,
            is_active = TRUE
      WHERE id = ANY($1::bigint[])
        AND role = 'student'
        AND teacher_id = $2
        AND deleted_at IS NOT NULL
      RETURNING id`,
    [ids, req.user.id],
  );

  res.json({ ok: true, restoredCount: rows.length });
}));

router.post('/admin/users/purge', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const rawIds = Array.isArray(body.studentIds) ? body.studentIds : [];
  const ids = Array.from(new Set(rawIds.map(parseId).filter(Boolean))).slice(0, 200);
  if (!ids.length) throw badRequest('请选择要彻底清除的账号');

  const confirmTeacher = cleanStr(body.confirmTeacher, 64).toLowerCase();
  const teacherUsername = cleanStr(req.user.username, 64).toLowerCase();
  if (!confirmTeacher || confirmTeacher !== teacherUsername) {
    throw badRequest(`请输入您自己的老师账号名（${req.user.username}）以确认彻底清除`);
  }

  const { rowCount } = await query(
    `DELETE FROM users
      WHERE id = ANY($1::bigint[])
        AND role = 'student'
        AND teacher_id = $2
        AND deleted_at IS NOT NULL`,
    [ids, req.user.id],
  );

  res.json({ ok: true, purgedCount: rowCount || 0 });
}));

// ------------------------------------------------------------
// 2. 班级作业发布、管理、代码状态筛选与批改（老师端）
// ------------------------------------------------------------

router.get('/admin/assignments', requireTeacher, wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT a.id,
            a.cohort,
            a.title,
            a.description,
            a.level_slugs AS "levelSlugs",
            a.quiz_ids AS "quizIds",
            a.reading_tasks AS "readingTasks",
            a.due_at AS "dueAt",
            a.status,
            a.created_at AS "createdAt",
            a.updated_at AS "updatedAt",
            (SELECT COUNT(*)::int
               FROM users u
              WHERE u.teacher_id = a.teacher_id
                AND u.role = 'student'
                AND u.is_archived = FALSE
                AND (a.cohort IS NULL OR BTRIM(u.cohort) = BTRIM(a.cohort))) AS "targetCount",
            (SELECT COUNT(*)::int
               FROM assignment_submissions s
              WHERE s.assignment_id = a.id) AS "submittedCount",
            (SELECT COUNT(*)::int
               FROM assignment_submissions s
              WHERE s.assignment_id = a.id AND s.status = 'submitted') AS "pendingGradeCount",
            (SELECT COUNT(*)::int
               FROM assignment_submissions s
              WHERE s.assignment_id = a.id AND s.status = 'graded') AS "gradedCount",
            (SELECT COUNT(*)::int
               FROM assignment_submissions s
              WHERE s.assignment_id = a.id AND s.status = 'revision') AS "revisionCount"
       FROM assignments a
      WHERE a.teacher_id = $1
      ORDER BY (a.status = 'open') DESC, a.created_at DESC
      LIMIT 100`,
    [req.user.id],
  );

  const allSlugs = [];
  for (const r of rows) {
    if (Array.isArray(r.levelSlugs)) allSlugs.push(...r.levelSlugs);
  }
  const lvMap = await resolveLevelItemsMap(allSlugs);
  const assignments = rows.map((r) => decorateAssignment(r, lvMap, { includeQuizAnswer: true }));
  const totalPendingGrade = assignments.reduce((sum, r) => sum + (Number(r.pendingGradeCount) || 0), 0);

  res.set('Cache-Control', 'no-store');
  res.json({ assignments, totalPendingGrade });
}));

router.post('/admin/assignments', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const title = cleanStr(body.title, 160);
  if (title.length < 2) throw badRequest('作业标题至少需要 2 个字');

  const description = cleanStr(body.description, 4000);
  const cohort = cleanStr(body.cohort, MAX_COHORT_LEN);

  if (cohort) {
    const cls = await query(
      'SELECT 1 FROM classes WHERE BTRIM(name) = BTRIM($1) AND teacher_id = $2',
      [cohort, req.user.id],
    );
    if (!cls.rows.length) throw badRequest('指定的班级不存在或不属于你');
  }

  let dueAt = null;
  if (body.dueAt) {
    const parsed = new Date(body.dueAt);
    if (Number.isNaN(parsed.getTime())) throw badRequest('截止时间格式不对');
    dueAt = parsed.toISOString();
  }

  const levelSlugs = Array.isArray(body.levelSlugs)
    ? Array.from(new Set(
        body.levelSlugs
          .map((s) => cleanStr(s, 48))
          .filter((s) => SLUG_RE.test(s)),
      )).slice(0, 30)
    : [];

  const quizIds = Array.isArray(body.quizIds)
    ? Array.from(new Set(
        body.quizIds
          .map((id) => cleanStr(id, 80))
          .filter((id) => Boolean(kbQuizzes.getById(id))),
      )).slice(0, 40)
    : [];

  const readingTasks = Array.isArray(body.readingTasks)
    ? body.readingTasks
        .map((t) => {
          const targetKey = cleanStr(t && t.targetKey, 96);
          const moduleSlug = cleanStr(t && t.moduleSlug, 64);
          const moduleTitle = cleanStr(t && t.moduleTitle, 80);
          const pointSlug = cleanStr(t && t.pointSlug, 64);
          const pointTitle = cleanStr(t && t.pointTitle, 80);
          const targetMinutes = Math.min(180, Math.max(1, Math.round(Number(t && t.targetMinutes) || 5)));
          if (!targetKey || !moduleSlug || !moduleTitle) return null;
          return { targetKey, moduleSlug, moduleTitle, pointSlug: pointSlug || null, pointTitle: pointTitle || null, targetMinutes };
        })
        .filter(Boolean)
        .slice(0, 10)
    : [];

  const notifyStudents = body.notifyStudents !== false;

  const result = await tx(async (client) => {
    const ins = await client.query(
      `INSERT INTO assignments (teacher_id, cohort, title, description, level_slugs, quiz_ids, reading_tasks, due_at)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8)
       RETURNING id, cohort, title, description, level_slugs AS "levelSlugs",
                 quiz_ids AS "quizIds", reading_tasks AS "readingTasks",
                 due_at AS "dueAt", status, created_at AS "createdAt"`,
      [
        req.user.id,
        cohort || null,
        title,
        description,
        JSON.stringify(levelSlugs),
        JSON.stringify(quizIds),
        JSON.stringify(readingTasks),
        dueAt,
      ],
    );
    const assignment = ins.rows[0];

    let notifiedCount = 0;
    if (notifyStudents) {
      const targetStu = await client.query(
        `SELECT id
           FROM users
          WHERE teacher_id = $1
            AND role = 'student'
            AND is_archived = FALSE
            AND ($2::varchar IS NULL OR BTRIM(cohort) = BTRIM($2))`,
        [req.user.id, cohort || null],
      );
      const stuIds = targetStu.rows.map((r) => r.id);
      if (stuIds.length) {
        const scopeLabel = cohort ? `【${cohort}】` : '【全班】';
        const extras = [];
        if (levelSlugs.length) extras.push(`编程关内题 ${levelSlugs.length} 道`);
        if (quizIds.length) extras.push(`知识选择题 ${quizIds.length} 道`);
        if (readingTasks.length) extras.push(`知识阅读任务 ${readingTasks.length} 项`);
        const dueLabel = dueAt
          ? `\n截止时间：${new Date(dueAt).toLocaleString('zh-CN', { hour12: false })}`
          : '';
        const msgContent = `${scopeLabel}新作业已发布：${title}${extras.length ? `\n包含：${extras.join(' · ')}` : ''}${description ? '\n\n' + description : ''}${dueLabel}\n\n请到「班级作业」标签页一键跳转完成！`;
        const msgIns = await client.query(
          `INSERT INTO teacher_messages (teacher_id, student_id, title, content, kind, ref_id)
           SELECT $1, sid, $2, $3, 'homework', $4
             FROM unnest($5::bigint[]) AS sid`,
          [req.user.id, `新作业：${title}`.slice(0, 120), msgContent.slice(0, 2000), assignment.id, stuIds],
        );
        notifiedCount = msgIns.rowCount || stuIds.length;
      }
    }
    return { assignment, notifiedCount };
  });

  res.status(201).json(result);
}));

router.patch('/admin/assignments/:id', requireTeacher, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这份作业');
  const existing = await ensureOwnAssignment(req, id);

  const body = req.body || {};
  const nextStatus = body.status === 'closed' ? 'closed' : (body.status === 'open' ? 'open' : existing.status);
  const nextTitle = body.title !== undefined ? cleanStr(body.title, 160) : existing.title;
  if (nextTitle.length < 2) throw badRequest('作业标题至少需要 2 个字');
  const nextDesc = body.description !== undefined ? cleanStr(body.description, 4000) : existing.description;

  let nextDue = existing.dueAt;
  if (body.dueAt === null || body.dueAt === '') {
    nextDue = null;
  } else if (body.dueAt !== undefined) {
    const parsed = new Date(body.dueAt);
    if (Number.isNaN(parsed.getTime())) throw badRequest('截止时间格式不对');
    nextDue = parsed.toISOString();
  }

  const { rows } = await query(
    `UPDATE assignments
        SET status = $1, title = $2, description = $3, due_at = $4, updated_at = now()
      WHERE id = $5 AND teacher_id = $6
      RETURNING id, cohort, title, description, level_slugs AS "levelSlugs",
                quiz_ids AS "quizIds", reading_tasks AS "readingTasks",
                due_at AS "dueAt", status, created_at AS "createdAt", updated_at AS "updatedAt"`,
    [nextStatus, nextTitle, nextDesc, nextDue, id, req.user.id],
  );
  res.json({ assignment: rows[0] });
}));

router.delete('/admin/assignments/:id', requireTeacher, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这份作业');
  const { rowCount } = await query(
    'DELETE FROM assignments WHERE id = $1 AND teacher_id = $2',
    [id, req.user.id],
  );
  if (!rowCount) throw notFound('找不到这份作业');
  res.json({ ok: true });
}));

router.get('/admin/assignments/:id/submissions', requireTeacher, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这份作业');
  const rawHw = await ensureOwnAssignment(req, id);
  const slugs = Array.isArray(rawHw.levelSlugs) ? rawHw.levelSlugs : [];
  const lvMap = await resolveLevelItemsMap(slugs);
  const assignment = decorateAssignment(rawHw, lvMap, { includeQuizAnswer: true });

  const { rows } = await query(
    `SELECT u.id AS "studentId",
            u.username,
            u.display_name AS "displayName",
            u.cohort,
            s.id AS "submissionId",
            COALESCE(s.status, 'missing') AS status,
            COALESCE(s.content, '') AS content,
            COALESCE(s.code, '') AS code,
            s.quiz_answers AS "quizAnswers",
            s.quiz_score AS "quizScore",
            s.quiz_total AS "quizTotal",
            s.grade,
            s.score,
            COALESCE(s.teacher_comment, '') AS "teacherComment",
            COALESCE(s.bonus_points, 0) AS "bonusPoints",
            s.submitted_at AS "submittedAt",
            s.graded_at AS "gradedAt"
       FROM users u
       LEFT JOIN assignment_submissions s
         ON s.assignment_id = $1 AND s.student_id = u.id
      WHERE u.teacher_id = $2
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND ($3::varchar IS NULL OR BTRIM(u.cohort) = BTRIM($3) OR s.id IS NOT NULL)
      ORDER BY
        CASE COALESCE(s.status, 'missing')
          WHEN 'submitted' THEN 1
          WHEN 'revision'  THEN 2
          WHEN 'graded'    THEN 3
          ELSE 4
        END,
        s.submitted_at DESC NULLS LAST,
        u.username ASC`,
    [id, req.user.id, assignment.cohort || null],
  );

  // 拉取阅读计时记录与关联题目代码提交统计
  const stuIds = rows.map((r) => r.studentId);
  const readingByStu = new Map();
  const codeStatsByStu = new Map();
  const passedSlugsByStu = new Map();

  if (stuIds.length) {
    const readRes = await query(
      `SELECT student_id AS "studentId", target_key AS "targetKey",
              seconds_spent AS "secondsSpent", target_seconds AS "targetSeconds",
              completed_at AS "completedAt"
         FROM assignment_reading_logs
        WHERE assignment_id = $1 AND student_id = ANY($2::bigint[])`,
      [id, stuIds],
    );
    for (const r of readRes.rows) {
      const k = Number(r.studentId);
      if (!readingByStu.has(k)) readingByStu.set(k, []);
      readingByStu.get(k).push(r);
    }

    const statsRes = await query(
      `SELECT sb.user_id AS "studentId",
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE sb.verdict = 'AC')::int AS ac,
              COUNT(*) FILTER (WHERE sb.verdict = 'WA')::int AS wa,
              COUNT(*) FILTER (WHERE sb.verdict = 'TLE')::int AS tle,
              COUNT(*) FILTER (WHERE sb.verdict = 'CE')::int AS ce,
              COUNT(*) FILTER (WHERE sb.verdict NOT IN ('AC','WA','TLE','CE') AND sb.verdict IS NOT NULL)::int AS other
         FROM submissions sb
         JOIN levels l ON l.id = sb.level_id
        WHERE sb.user_id = ANY($1::bigint[])
          AND ($2::varchar[] IS NULL OR l.slug = ANY($2::varchar[]))
        GROUP BY sb.user_id`,
      [stuIds, slugs.length ? slugs : null],
    );
    for (const st of statsRes.rows) {
      codeStatsByStu.set(Number(st.studentId), {
        total: st.total,
        AC: st.ac,
        WA: st.wa,
        TLE: st.tle,
        CE: st.ce,
        OTHER: st.other,
      });
    }

    if (slugs.length) {
      const passedRes = await query(
        `SELECT up.user_id AS "studentId", l.slug
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id
          WHERE up.user_id = ANY($1::bigint[])
            AND up.status = 'passed'
            AND l.slug = ANY($2::varchar[])`,
        [stuIds, slugs],
      );
      for (const pr of passedRes.rows) {
        const k = Number(pr.studentId);
        if (!passedSlugsByStu.has(k)) passedSlugsByStu.set(k, []);
        passedSlugsByStu.get(k).push(pr.slug);
      }
    }
  }

  const enrichedRows = rows.map((r) => ({
    ...r,
    readingLogs: readingByStu.get(Number(r.studentId)) || [],
    codeStats: codeStatsByStu.get(Number(r.studentId)) || { total: 0, AC: 0, WA: 0, TLE: 0, CE: 0, OTHER: 0 },
    passedSlugs: passedSlugsByStu.get(Number(r.studentId)) || [],
  }));

  res.set('Cache-Control', 'no-store');
  res.json({ assignment, rows: enrichedRows });
}));

/** 作业批改台：查看学生代码提交记录 + 按 AC / WA / TLE / CE 筛选 */
router.get('/admin/assignments/:id/code-submissions', requireTeacher, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这份作业');
  const hw = await ensureOwnAssignment(req, id);

  const studentId = parseId(req.query.studentId);
  const rawVerdict = String(req.query.verdict || 'ALL').toUpperCase();
  const verdict = VALID_VERDICTS.has(rawVerdict) ? rawVerdict : 'ALL';
  const levelSlug = SLUG_RE.test(String(req.query.levelSlug || '')) ? String(req.query.levelSlug) : '';
  const scopeAll = req.query.scope === 'all';
  const limit = Math.min(150, Math.max(10, Number(req.query.limit) || 60));

  const slugs = (!scopeAll && Array.isArray(hw.levelSlugs) && hw.levelSlugs.length) ? hw.levelSlugs : null;

  const baseParams = [req.user.id, hw.cohort || null, studentId || null, slugs, levelSlug || null];
  const baseWhere = `
    u.teacher_id = $1
    AND u.role = 'student'
    AND u.is_archived = FALSE
    AND ($2::varchar IS NULL OR BTRIM(u.cohort) = BTRIM($2))
    AND ($3::bigint IS NULL OR sb.user_id = $3)
    AND ($4::varchar[] IS NULL OR l.slug = ANY($4::varchar[]))
    AND ($5::varchar IS NULL OR l.slug = $5)
  `;

  const countsRes = await query(
    `SELECT COUNT(*)::int AS all_cnt,
            COUNT(*) FILTER (WHERE sb.verdict = 'AC')::int AS ac,
            COUNT(*) FILTER (WHERE sb.verdict = 'WA')::int AS wa,
            COUNT(*) FILTER (WHERE sb.verdict = 'TLE')::int AS tle,
            COUNT(*) FILTER (WHERE sb.verdict = 'CE')::int AS ce,
            COUNT(*) FILTER (WHERE sb.verdict = 'RE')::int AS re
       FROM submissions sb
       JOIN users u ON u.id = sb.user_id
       JOIN levels l ON l.id = sb.level_id
      WHERE ${baseWhere}`,
    baseParams,
  );

  const listParams = [...baseParams, verdict === 'ALL' ? null : verdict, limit];
  const { rows } = await query(
    `SELECT sb.id,
            sb.user_id AS "studentId",
            u.username,
            u.display_name AS "displayName",
            l.slug AS "levelSlug",
            l.title AS "levelTitle",
            l.part_no AS "partNo",
            l.order_index AS "orderIndex",
            sb.verdict,
            sb.status,
            sb.passed_tests AS "passedTests",
            sb.total_tests AS "totalTests",
            sb.source_code AS "sourceCode",
            sb.created_at AS "createdAt"
       FROM submissions sb
       JOIN users u ON u.id = sb.user_id
       JOIN levels l ON l.id = sb.level_id
      WHERE ${baseWhere}
        AND ($6::varchar IS NULL OR sb.verdict = $6)
      ORDER BY sb.created_at DESC
      LIMIT $7`,
    listParams,
  );

  const c = countsRes.rows[0] || {};
  res.set('Cache-Control', 'no-store');
  res.json({
    items: rows,
    counts: {
      ALL: c.all_cnt || 0,
      AC: c.ac || 0,
      WA: c.wa || 0,
      TLE: c.tle || 0,
      CE: c.ce || 0,
      RE: c.re || 0,
    },
  });
}));

router.post('/admin/assignments/:id/grade', requireTeacher, wrap(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  if (!assignmentId) throw notFound('找不到这份作业');
  const assignment = await ensureOwnAssignment(req, assignmentId);

  const body = req.body || {};
  const studentId = parseId(body.studentId);
  if (!studentId) throw badRequest('请指定要批改的学生');

  const stuRes = await query(
    "SELECT id, username, display_name AS \"displayName\" FROM users WHERE id = $1 AND teacher_id = $2 AND role = 'student'",
    [studentId, req.user.id],
  );
  if (!stuRes.rows.length) throw notFound('找不到这位学生');
  const student = stuRes.rows[0];

  const status = VALID_GRADE_STATUS.has(body.status) ? body.status : 'graded';
  const grade = cleanStr(body.grade, 16) || (status === 'revision' ? '需订正' : '已阅');
  const teacherComment = cleanStr(body.teacherComment, 2000);

  let score = null;
  if (body.score !== null && body.score !== undefined && body.score !== '') {
    const n = Number(body.score);
    if (!Number.isFinite(n) || n < 0 || n > 100) throw badRequest('分数应在 0 到 100 之间');
    score = Math.round(n);
  }

  let bonusPoints = 0;
  if (body.bonusPoints !== null && body.bonusPoints !== undefined && body.bonusPoints !== '') {
    const bp = Number(body.bonusPoints);
    if (!Number.isInteger(bp) || bp < 0 || bp > 500) throw badRequest('奖励积分应在 0 到 500 之间');
    bonusPoints = bp;
  }

  const prevRes = await query(
    'SELECT bonus_points AS "bonusPoints" FROM assignment_submissions WHERE assignment_id = $1 AND student_id = $2',
    [assignmentId, studentId],
  );
  const prevBonus = prevRes.rows.length ? (Number(prevRes.rows[0].bonusPoints) || 0) : 0;
  const totalBonus = Math.max(prevBonus, bonusPoints);

  const { rows: subRows } = await query(
    `INSERT INTO assignment_submissions (
       assignment_id, student_id, content, code, status, grade, score,
       teacher_comment, bonus_points, graded_by, submitted_at, graded_at
     )
     VALUES ($1, $2, '', '', $3, $4, $5, $6, $7, $8, now(), now())
     ON CONFLICT (assignment_id, student_id) DO UPDATE SET
       status = EXCLUDED.status,
       grade = EXCLUDED.grade,
       score = EXCLUDED.score,
       teacher_comment = EXCLUDED.teacher_comment,
       bonus_points = GREATEST(assignment_submissions.bonus_points, EXCLUDED.bonus_points),
       graded_by = EXCLUDED.graded_by,
       graded_at = now()
     RETURNING id, assignment_id AS "assignmentId", student_id AS "studentId",
               status, grade, score, teacher_comment AS "teacherComment",
               bonus_points AS "bonusPoints", submitted_at AS "submittedAt", graded_at AS "gradedAt"`,
    [assignmentId, studentId, status, grade, score, teacherComment, totalBonus, req.user.id],
  );

  const deltaBonus = totalBonus - prevBonus;
  if (deltaBonus > 0) {
    await points.adjust(studentId, deltaBonus, `作业批改奖励：${assignment.title}`.slice(0, 90));
  }

  if (body.notifyStudent !== false) {
    const statusText = status === 'revision' ? '请按老师意见订正后重新提交' : '老师已批改完成';
    const parts = [
      `作业《${assignment.title}》${statusText}`,
      `评定等级：${grade}${score !== null ? `（${score} 分）` : ''}`,
    ];
    if (deltaBonus > 0) parts.push(`额外奖励积分：+${deltaBonus} 分`);
    if (teacherComment) parts.push(`老师评语：\n${teacherComment}`);
    await query(
      `INSERT INTO teacher_messages (teacher_id, student_id, title, content, kind, ref_id)
       VALUES ($1, $2, $3, $4, 'grade', $5)`,
      [
        req.user.id,
        studentId,
        `${status === 'revision' ? '需订正' : '作业已批改'}：${assignment.title}`.slice(0, 120),
        parts.join('\n').slice(0, 2000),
        assignmentId,
      ],
    );
  }

  res.json({ ok: true, submission: subRows[0], student, bonusAwarded: deltaBonus });
}));

/** 老师一键批量批改所有「作业关内编程题全部 AC」且尚未批改完的学生 */
router.post('/admin/assignments/:id/batch-grade-passed', requireTeacher, wrap(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  if (!assignmentId) throw notFound('找不到这份作业');
  const assignment = await ensureOwnAssignment(req, assignmentId);
  const slugs = Array.isArray(assignment.levelSlugs) ? assignment.levelSlugs.filter((s) => SLUG_RE.test(String(s || ''))) : [];
  if (!slugs.length) throw badRequest('这份作业没有绑定关内编程题，无法按 AC 状态自动批改');

  const body = req.body || {};
  const grade = cleanStr(body.grade, 16) || 'A+';
  let score = 100;
  if (body.score !== null && body.score !== undefined && body.score !== '') {
    const n = Number(body.score);
    if (!Number.isFinite(n) || n < 0 || n > 100) throw badRequest('分数应在 0 到 100 之间');
    score = Math.round(n);
  }
  let bonusPoints = 0;
  if (body.bonusPoints !== null && body.bonusPoints !== undefined && body.bonusPoints !== '') {
    const bp = Number(body.bonusPoints);
    if (!Number.isInteger(bp) || bp < 0 || bp > 500) throw badRequest('奖励积分应在 0 到 500 之间');
    bonusPoints = bp;
  }
  const teacherComment = cleanStr(body.teacherComment, 2000) || '编程作业全部题目已 AC，继续保持！';
  const notifyStudent = body.notifyStudent !== false;

  const { rows: targets } = await query(
    `SELECT u.id AS "studentId",
            COALESCE(s.bonus_points, 0) AS "prevBonus"
       FROM users u
       LEFT JOIN assignment_submissions s ON s.assignment_id = $1 AND s.student_id = u.id
      WHERE u.teacher_id = $2
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND u.deleted_at IS NULL
        AND ($3::varchar IS NULL OR BTRIM(u.cohort) = BTRIM($3))
        AND COALESCE(s.status, 'missing') <> 'graded'
        AND (
          SELECT COUNT(DISTINCT l.slug)::int
            FROM user_progress up
            JOIN levels l ON l.id = up.level_id
           WHERE up.user_id = u.id AND up.status = 'passed' AND l.slug = ANY($4::varchar[])
        ) = $5`,
    [assignmentId, req.user.id, assignment.cohort || null, slugs, slugs.length],
  );

  if (!targets.length) {
    return res.json({ ok: true, gradedCount: 0, totalBonusAwarded: 0 });
  }

  let totalBonusAwarded = 0;
  for (const t of targets) {
    const totalBonus = Math.max(Number(t.prevBonus) || 0, bonusPoints);
    const deltaBonus = totalBonus - (Number(t.prevBonus) || 0);
    await query(
      `INSERT INTO assignment_submissions (
         assignment_id, student_id, content, code, status, grade, score,
         teacher_comment, bonus_points, graded_by, submitted_at, graded_at
       )
       VALUES ($1, $2, '', '', 'graded', $3, $4, $5, $6, $7, now(), now())
       ON CONFLICT (assignment_id, student_id) DO UPDATE SET
         status = 'graded',
         grade = EXCLUDED.grade,
         score = EXCLUDED.score,
         teacher_comment = EXCLUDED.teacher_comment,
         bonus_points = GREATEST(assignment_submissions.bonus_points, EXCLUDED.bonus_points),
         graded_by = EXCLUDED.graded_by,
         graded_at = now()`,
      [assignmentId, t.studentId, grade, score, teacherComment, totalBonus, req.user.id],
    );
    if (deltaBonus > 0) {
      await points.adjust(t.studentId, deltaBonus, `作业全AC奖励：${assignment.title}`.slice(0, 80));
      totalBonusAwarded += deltaBonus;
    }
    if (notifyStudent) {
      const parts = [
        `作业《${assignment.title}》老师已批改完成`,
        `评定等级：${grade}${score !== null ? `（${score} 分）` : ''}`,
      ];
      if (deltaBonus > 0) parts.push(`额外奖励积分：+${deltaBonus} 分`);
      if (teacherComment) parts.push(`老师评语：\n${teacherComment}`);
      await query(
        `INSERT INTO teacher_messages (teacher_id, student_id, title, content, kind, ref_id)
         VALUES ($1, $2, $3, $4, 'grade', $5)`,
        [req.user.id, t.studentId, `作业已批改：${assignment.title}`.slice(0, 120), parts.join('\n').slice(0, 2000), assignmentId],
      );
    }
  }

  res.json({ ok: true, gradedCount: targets.length, totalBonusAwarded });
}));

/** 一键向本份作业尚未提交 / 需订正的在读学生发送催交提醒 */
router.post('/admin/assignments/:id/remind-missing', requireTeacher, wrap(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  if (!assignmentId) throw notFound('找不到这份作业');
  const assignment = await ensureOwnAssignment(req, assignmentId);

  const { rows: targets } = await query(
    `SELECT u.id
       FROM users u
       LEFT JOIN assignment_submissions s
         ON s.assignment_id = $1 AND s.student_id = u.id
      WHERE u.teacher_id = $2
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND u.deleted_at IS NULL
        AND ($3::varchar IS NULL OR BTRIM(u.cohort) = BTRIM($3))
        AND (s.id IS NULL OR s.status = 'revision')`,
    [assignmentId, req.user.id, assignment.cohort || null],
  );

  const ids = targets.map((r) => r.id);
  if (!ids.length) {
    return res.json({ ok: true, remindedCount: 0 });
  }

  const dueTxt = assignment.dueAt
    ? `\n截止时间：${new Date(assignment.dueAt).toLocaleString('zh-CN', { hour12: false })}`
    : '';
  const title = `作业催交提醒：${assignment.title}`.slice(0, 120);
  const content = `请尽快打开「老师留言箱 → 班级作业」完成《${assignment.title}》。${dueTxt}\n\n如有不会的地方欢迎在留言箱直接回复老师！`.slice(0, 2000);

  await query(
    `INSERT INTO teacher_messages (teacher_id, student_id, title, content, kind, ref_id)
     SELECT $1, sid, $2, $3, 'homework', $4
       FROM unnest($5::bigint[]) AS sid`,
    [req.user.id, title, content, assignmentId, ids],
  );

  res.json({ ok: true, remindedCount: ids.length });
}));

// ------------------------------------------------------------
// 3. 教师 -> 学生留言（老师端）
// ------------------------------------------------------------

router.get('/admin/messages', requireTeacher, wrap(async (req, res) => {
  const studentId = parseId(req.query.studentId);
  const cohort = cleanStr(req.query.cohort, MAX_COHORT_LEN);
  const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 80));

  const params = [req.user.id];
  const where = ['m.teacher_id = $1'];
  if (studentId) {
    params.push(studentId);
    where.push(`m.student_id = $${params.length}`);
  }
  if (cohort) {
    params.push(cohort);
    where.push(`BTRIM(u.cohort) = BTRIM($${params.length})`);
  }
  params.push(limit);

  const { rows } = await query(
    `SELECT m.id,
            m.student_id AS "studentId",
            u.username,
            u.display_name AS "displayName",
            u.cohort,
            m.title,
            m.content,
            m.kind,
            m.ref_id AS "refId",
            m.level_slug AS "levelSlug",
            lv.title AS "levelTitle",
            m.is_read AS "isRead",
            m.student_reply AS "studentReply",
            m.created_at AS "createdAt",
            m.read_at AS "readAt",
            m.replied_at AS "repliedAt"
       FROM teacher_messages m
       JOIN users u ON u.id = m.student_id
       LEFT JOIN levels lv ON lv.slug = m.level_slug
      WHERE ${where.join(' AND ')}
      ORDER BY m.created_at DESC
      LIMIT $${params.length}`,
    params,
  );

  const { rows: stats } = await query(
    `SELECT COUNT(*) FILTER (WHERE is_read = FALSE)::int AS "unreadByStudentCount",
            COUNT(*) FILTER (WHERE student_reply IS NOT NULL AND student_reply <> '')::int AS "repliedCount"
       FROM teacher_messages
      WHERE teacher_id = $1`,
    [req.user.id],
  );

  res.set('Cache-Control', 'no-store');
  res.json({
    messages: rows,
    unreadByStudentCount: stats[0] ? stats[0].unreadByStudentCount : 0,
    repliedCount: stats[0] ? stats[0].repliedCount : 0,
  });
}));

router.post('/admin/messages', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const content = cleanStr(body.content, 2000);
  if (!content) throw badRequest('留言内容不能为空');

  const kind = VALID_MSG_KINDS.has(body.kind) ? body.kind : 'message';
  const defaultTitle = kind === 'praise' ? '老师表扬' : (kind === 'homework' ? '作业提醒' : '老师留言');
  const title = cleanStr(body.title, 120) || defaultTitle;
  const rawSlug = cleanStr(body.levelSlug, 48);
  const levelSlug = rawSlug && SLUG_RE.test(rawSlug) ? rawSlug : null;

  let targetIds = [];
  const singleId = parseId(body.studentId);
  if (singleId) {
    const r = await query(
      "SELECT id FROM users WHERE id = $1 AND teacher_id = $2 AND role = 'student' AND is_archived = FALSE",
      [singleId, req.user.id],
    );
    targetIds = r.rows.map((x) => x.id);
  } else if (Array.isArray(body.studentIds) && body.studentIds.length) {
    const ids = Array.from(new Set(body.studentIds.map(parseId).filter(Boolean))).slice(0, 200);
    if (ids.length) {
      const r = await query(
        "SELECT id FROM users WHERE id = ANY($1::bigint[]) AND teacher_id = $2 AND role = 'student' AND is_archived = FALSE",
        [ids, req.user.id],
      );
      targetIds = r.rows.map((x) => x.id);
    }
  } else if (body.cohort === '__ALL__') {
    const r = await query(
      "SELECT id FROM users WHERE teacher_id = $1 AND role = 'student' AND is_archived = FALSE",
      [req.user.id],
    );
    targetIds = r.rows.map((x) => x.id);
  } else if (cleanStr(body.cohort, MAX_COHORT_LEN)) {
    const cohort = cleanStr(body.cohort, MAX_COHORT_LEN);
    const r = await query(
      "SELECT id FROM users WHERE teacher_id = $1 AND BTRIM(cohort) = BTRIM($2) AND role = 'student' AND is_archived = FALSE",
      [req.user.id, cohort],
    );
    targetIds = r.rows.map((x) => x.id);
  } else {
    throw badRequest('请选择要留言的学生或班级');
  }

  if (!targetIds.length) throw badRequest('目标范围里没有找到可接收留言的学生');

  const ins = await query(
    `INSERT INTO teacher_messages (teacher_id, student_id, title, content, kind, level_slug)
     SELECT $1, sid, $2, $3, $4, $6
       FROM unnest($5::bigint[]) AS sid`,
    [req.user.id, title, content, kind, targetIds, levelSlug],
  );

  res.status(201).json({ ok: true, sentCount: ins.rowCount || targetIds.length });
}));

router.delete('/admin/messages/:id', requireTeacher, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这条留言');
  const { rowCount } = await query(
    'DELETE FROM teacher_messages WHERE id = $1 AND teacher_id = $2',
    [id, req.user.id],
  );
  if (!rowCount) throw notFound('找不到这条留言');
  res.json({ ok: true });
}));

// ------------------------------------------------------------
// 4. 学生端：留言箱 + 班级作业（关卡直跳 + 选择题作答 + 知识库阅读计时）
// ------------------------------------------------------------

router.get('/classroom/inbox', requireAuth, wrap(async (req, res) => {
  const meRes = await query(
    'SELECT id, role, cohort, teacher_id AS "teacherId" FROM users WHERE id = $1',
    [req.user.id],
  );
  if (!meRes.rows.length) throw notFound('用户不存在');
  const me = meRes.rows[0];

  // 老师用学生视图测试时，把本人发布的开放作业也下发预览，方便核对效果
  const isTeacherUser = me.role === 'teacher';

  const [msgRes, hwRes, readRes, progRes] = await Promise.all([
    query(
      `SELECT m.id,
              m.title,
              m.content,
              m.kind,
              m.ref_id AS "refId",
              m.level_slug AS "levelSlug",
              lv.title AS "levelTitle",
              m.is_read AS "isRead",
              m.student_reply AS "studentReply",
              m.created_at AS "createdAt",
              m.read_at AS "readAt",
              m.replied_at AS "repliedAt",
              COALESCE(t.display_name, '老师') AS "teacherName"
         FROM teacher_messages m
         LEFT JOIN users t ON t.id = m.teacher_id
         LEFT JOIN levels lv ON lv.slug = m.level_slug
        WHERE m.student_id = $1
        ORDER BY m.is_read ASC, m.created_at DESC
        LIMIT 60`,
      [req.user.id],
    ),
    isTeacherUser
      ? query(
          `SELECT a.id, a.cohort, a.title, a.description,
                  a.level_slugs AS "levelSlugs", a.quiz_ids AS "quizIds", a.reading_tasks AS "readingTasks",
                  a.due_at AS "dueAt", a.status, a.created_at AS "createdAt",
                  COALESCE(t.display_name, '老师') AS "teacherName",
                  NULL::bigint AS "submissionId", NULL::varchar AS "submissionStatus",
                  '' AS "submissionContent", '' AS "submissionCode",
                  '{}'::jsonb AS "quizAnswers", NULL::smallint AS "quizScore", NULL::smallint AS "quizTotal",
                  NULL::varchar AS grade, NULL::smallint AS score, '' AS "teacherComment",
                  0 AS "bonusPoints", NULL::timestamptz AS "submittedAt", NULL::timestamptz AS "gradedAt"
             FROM assignments a
             LEFT JOIN users t ON t.id = a.teacher_id
            WHERE a.teacher_id = $1
            ORDER BY a.created_at DESC
            LIMIT 40`,
          [req.user.id],
        )
      : query(
          `SELECT a.id,
                  a.cohort,
                  a.title,
                  a.description,
                  a.level_slugs AS "levelSlugs",
                  a.quiz_ids AS "quizIds",
                  a.reading_tasks AS "readingTasks",
                  a.due_at AS "dueAt",
                  a.status,
                  a.created_at AS "createdAt",
                  COALESCE(t.display_name, '老师') AS "teacherName",
                  s.id AS "submissionId",
                  s.status AS "submissionStatus",
                  COALESCE(s.content, '') AS "submissionContent",
                  COALESCE(s.code, '') AS "submissionCode",
                  COALESCE(s.quiz_answers, '{}'::jsonb) AS "quizAnswers",
                  s.quiz_score AS "quizScore",
                  s.quiz_total AS "quizTotal",
                  s.grade,
                  s.score,
                  COALESCE(s.teacher_comment, '') AS "teacherComment",
                  COALESCE(s.bonus_points, 0) AS "bonusPoints",
                  s.submitted_at AS "submittedAt",
                  s.graded_at AS "gradedAt"
             FROM assignments a
             LEFT JOIN users t ON t.id = a.teacher_id
             LEFT JOIN assignment_submissions s
               ON s.assignment_id = a.id AND s.student_id = $1
            WHERE (
              a.teacher_id = $2
              OR ($2::bigint IS NULL AND a.cohort IS NOT NULL AND BTRIM(a.cohort) = BTRIM($3))
              OR s.id IS NOT NULL
            )
              AND (a.cohort IS NULL OR BTRIM(a.cohort) = BTRIM($3) OR s.id IS NOT NULL)
            ORDER BY (a.status = 'open' AND s.id IS NULL) DESC,
                     (s.status = 'revision') DESC,
                     a.created_at DESC
            LIMIT 40`,
          [req.user.id, me.teacherId, me.cohort || null],
        ),
    query(
      `SELECT assignment_id AS "assignmentId", target_key AS "targetKey",
              seconds_spent AS "secondsSpent", target_seconds AS "targetSeconds",
              completed_at AS "completedAt"
         FROM assignment_reading_logs
        WHERE student_id = $1`,
      [req.user.id],
    ),
    query(
      `SELECT l.slug, up.status
         FROM user_progress up
         JOIN levels l ON l.id = up.level_id
        WHERE up.user_id = $1 AND up.status = 'passed'`,
      [req.user.id],
    ),
  ]);

  const passedSet = new Set(progRes.rows.map((r) => r.slug));
  const readByHw = new Map();
  for (const rl of readRes.rows) {
    const k = Number(rl.assignmentId);
    if (!readByHw.has(k)) readByHw.set(k, []);
    readByHw.get(k).push(rl);
  }

  const allSlugs = [];
  for (const r of hwRes.rows) {
    if (Array.isArray(r.levelSlugs)) allSlugs.push(...r.levelSlugs);
  }
  const lvMap = await resolveLevelItemsMap(allSlugs);

  const assignments = hwRes.rows.map((r) => {
    const showAns = isTeacherUser || Boolean(r.submissionId);
    const dec = decorateAssignment(r, lvMap, { includeQuizAnswer: showAns });
    dec.levelItems = dec.levelItems.map((it) => ({ ...it, passed: passedSet.has(it.slug) }));
    dec.readingLogs = readByHw.get(Number(r.id)) || [];
    return dec;
  });

  const unreadCount = msgRes.rows.filter((m) => !m.isRead).length;
  const pendingHomeworkCount = isTeacherUser
    ? assignments.filter((a) => a.status === 'open').length
    : assignments.filter((a) => a.status === 'open' && (!a.submissionId || a.submissionStatus === 'revision')).length;

  res.set('Cache-Control', 'no-store');
  res.json({
    cohort: isTeacherUser ? '教师预览' : (me.cohort || null),
    unreadCount,
    pendingHomeworkCount,
    messages: msgRes.rows,
    assignments,
  });
}));

router.post('/classroom/messages/read-all', requireAuth, wrap(async (req, res) => {
  await query(
    `UPDATE teacher_messages
        SET is_read = TRUE, read_at = COALESCE(read_at, now())
      WHERE student_id = $1 AND is_read = FALSE`,
    [req.user.id],
  );
  res.json({ ok: true });
}));

router.post('/classroom/messages/:id/read', requireAuth, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这条留言');
  await query(
    `UPDATE teacher_messages
        SET is_read = TRUE, read_at = COALESCE(read_at, now())
      WHERE id = $1 AND student_id = $2`,
    [id, req.user.id],
  );
  res.json({ ok: true });
}));

router.post('/classroom/messages/:id/reply', requireAuth, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这条留言');
  const reply = cleanStr((req.body || {}).reply, 500);
  if (!reply) throw badRequest('回复内容不能为空');

  const { rows } = await query(
    `UPDATE teacher_messages
        SET student_reply = $1,
            replied_at = now(),
            is_read = TRUE,
            read_at = COALESCE(read_at, now())
      WHERE id = $2 AND student_id = $3
      RETURNING id, student_reply AS "studentReply", replied_at AS "repliedAt"`,
    [reply, id, req.user.id],
  );
  if (!rows.length) throw notFound('找不到这条留言');
  res.json({ ok: true, item: rows[0] });
}));

router.post('/classroom/assignments/:id/submit', requireAuth, wrap(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  if (!assignmentId) throw notFound('找不到这份作业');

  const meRes = await query(
    'SELECT id, cohort, teacher_id AS "teacherId" FROM users WHERE id = $1',
    [req.user.id],
  );
  if (!meRes.rows.length) throw notFound('用户不存在');
  const me = meRes.rows[0];

  const hwRes = await query(
    'SELECT id, teacher_id AS "teacherId", cohort, status, quiz_ids AS "quizIds" FROM assignments WHERE id = $1',
    [assignmentId],
  );
  if (!hwRes.rows.length) throw notFound('找不到这份作业');
  const hw = hwRes.rows[0];

  if (!me.teacherId || Number(hw.teacherId) !== Number(me.teacherId)) {
    throw notFound('找不到这份作业');
  }
  if (hw.cohort && String(hw.cohort).trim() !== String(me.cohort || '').trim()) {
    throw badRequest('这份作业不属于你当前所在的班级');
  }
  if (hw.status !== 'open') {
    throw badRequest('这份作业已经截止提交了');
  }

  const body = req.body || {};
  const content = cleanStr(body.content, 8000);
  const code = String(body.code === null || body.code === undefined ? '' : body.code).slice(0, 32000);

  const quizIds = Array.isArray(hw.quizIds) ? hw.quizIds : [];
  const rawAns = body.quizAnswers && typeof body.quizAnswers === 'object' ? body.quizAnswers : {};
  const cleanAns = {};
  let quizTotal = quizIds.length;
  let quizScore = 0;

  for (const qid of quizIds) {
    const q = kbQuizzes.getById(qid);
    if (!q) continue;
    const picked = rawAns[qid];
    if (Number.isInteger(picked) && picked >= 0 && picked <= 3) {
      cleanAns[qid] = picked;
      if (picked === q.answer) quizScore += 1;
    }
  }

  if (!content && !code.trim() && Object.keys(cleanAns).length === 0) {
    throw badRequest('请完成选择题、填写作业说明或粘贴代码后再提交');
  }

  const { rows } = await query(
    `INSERT INTO assignment_submissions (
       assignment_id, student_id, content, code, quiz_answers, quiz_score, quiz_total, status, submitted_at
     )
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, 'submitted', now())
     ON CONFLICT (assignment_id, student_id) DO UPDATE SET
       content = EXCLUDED.content,
       code = EXCLUDED.code,
       quiz_answers = EXCLUDED.quiz_answers,
       quiz_score = EXCLUDED.quiz_score,
       quiz_total = EXCLUDED.quiz_total,
       status = 'submitted',
       submitted_at = now()
     RETURNING id, assignment_id AS "assignmentId", status,
               quiz_answers AS "quizAnswers", quiz_score AS "quizScore", quiz_total AS "quizTotal",
               submitted_at AS "submittedAt"`,
    [
      assignmentId,
      req.user.id,
      content,
      code,
      JSON.stringify(cleanAns),
      quizTotal > 0 ? quizScore : null,
      quizTotal > 0 ? quizTotal : null,
    ],
  );

  res.json({
    ok: true,
    submission: rows[0],
    quizzes: quizTotal > 0 ? kbQuizzes.getByIds(quizIds, { includeAnswer: true }) : [],
  });
}));

router.post('/classroom/assignments/:id/reading-ping', requireAuth, wrap(async (req, res) => {
  const assignmentId = parseId(req.params.id);
  if (!assignmentId) throw notFound('找不到这份作业');

  const body = req.body || {};
  const targetKey = cleanStr(body.targetKey, 96);
  const deltaSec = Math.min(45, Math.max(1, Math.round(Number(body.deltaSec) || 15)));
  if (!targetKey) throw badRequest('缺少阅读目标标识');

  const meRes = await query(
    'SELECT id, cohort, teacher_id AS "teacherId" FROM users WHERE id = $1',
    [req.user.id],
  );
  if (!meRes.rows.length) throw notFound('用户不存在');
  const me = meRes.rows[0];

  const hwRes = await query(
    'SELECT id, teacher_id AS "teacherId", cohort, reading_tasks AS "readingTasks" FROM assignments WHERE id = $1',
    [assignmentId],
  );
  if (!hwRes.rows.length) throw notFound('找不到这份作业');
  const hw = hwRes.rows[0];
  if (!me.teacherId || Number(hw.teacherId) !== Number(me.teacherId)) {
    throw notFound('找不到这份作业');
  }
  if (hw.cohort && String(hw.cohort).trim() !== String(me.cohort || '').trim()) {
    throw badRequest('这份作业不属于你当前所在的班级');
  }
  const tasks = Array.isArray(hw.readingTasks) ? hw.readingTasks : [];
  const task = tasks.find((t) => t.targetKey === targetKey);
  if (!task) throw notFound('这份作业里没有这项阅读任务');

  const targetSeconds = Math.max(60, Number(task.targetMinutes || 5) * 60);

  const prev = await query(
    `SELECT seconds_spent AS "secondsSpent", EXTRACT(EPOCH FROM (now() - updated_at)) AS "elapsedSec"
       FROM assignment_reading_logs
      WHERE assignment_id = $1 AND student_id = $2 AND target_key = $3`,
    [assignmentId, req.user.id, targetKey],
  );

  let effectiveDelta = deltaSec;
  if (prev.rows.length) {
    const elapsed = Number(prev.rows[0].elapsedSec || 0);
    effectiveDelta = Math.max(0, Math.min(deltaSec, Math.ceil(elapsed) + 5));
  }

  const { rows } = await query(
    `INSERT INTO assignment_reading_logs (assignment_id, student_id, target_key, seconds_spent, target_seconds, completed_at, updated_at)
     VALUES (
       $1, $2, $3, $4::int, $5::int,
       CASE WHEN $4::int >= $5::int THEN now() ELSE NULL END,
       now()
     )
     ON CONFLICT (assignment_id, student_id, target_key) DO UPDATE SET
       seconds_spent = assignment_reading_logs.seconds_spent + $4::int,
       target_seconds = $5::int,
       completed_at = COALESCE(
         assignment_reading_logs.completed_at,
         CASE WHEN assignment_reading_logs.seconds_spent + $4::int >= $5::int THEN now() ELSE NULL END
       ),
       updated_at = now()
     RETURNING target_key AS "targetKey", seconds_spent AS "secondsSpent",
               target_seconds AS "targetSeconds", completed_at AS "completedAt"`,
    [assignmentId, req.user.id, targetKey, effectiveDelta, targetSeconds],
  );

  res.json({ ok: true, log: rows[0] });
}));

module.exports = router;
