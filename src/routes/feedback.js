'use strict';

/**
 * 【社区部】需求箱路由
 *
 *   POST   /feedback        提需求（任何已登录账号）
 *   GET    /feedback/mine   我提过的（最近 20 条）
 *   GET    /feedback        老师：未处理列表 + 统计
 *   PATCH  /feedback/:id    老师：标记已处理 / 写一句回复
 *
 * 设计意图：学生的需求以前散在群里和课间口头说，过两天就忘。
 * 收进一个箱子，老师在后台实时看到，处理完标掉——谁提的、
 * 什么时候提的、有没有回应，全都留痕。
 */

const express = require('express');

const { query } = require('../db/pool');
const { requireAuth, requireTeacher } = require('../middleware/auth');
const { invalidateUserCache } = require('../middleware/session');
const points = require('../db/queries/points');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const CATEGORIES = new Set(['level', 'feature', 'bug', 'other']);
const MAX_PER_DAY = 10;
const MAX_LEN = 1000;

router.post('/feedback', requireAuth, wrap(async (req, res) => {
  const body = req.body || {};
  const content = String(body.content || '').trim();
  const category = CATEGORIES.has(body.category) ? body.category : 'other';

  if (content.length < 4) {
    return res.status(400).json({ error: { code: 'TOO_SHORT', message: '再多写几个字吧，至少 4 个字' } });
  }
  if (content.length > MAX_LEN) {
    return res.status(400).json({ error: { code: 'TOO_LONG', message: `最多 ${MAX_LEN} 个字` } });
  }

  const { rows: today } = await query(
    `SELECT count(*)::int AS n FROM feedback
      WHERE user_id = $1 AND created_at > now() - interval '1 day'`,
    [req.user.id],
  );
  if (today[0].n >= MAX_PER_DAY) {
    return res.status(429).json({ error: { code: 'DAILY_LIMIT', message: '今天提得有点多，明天再来吧' } });
  }

  const { rows } = await query(
    `INSERT INTO feedback (user_id, content, category)
     VALUES ($1, $2, $3)
     RETURNING id, content, category, status, created_at`,
    [req.user.id, content, category],
  );
  res.status(201).json({ item: rows[0] });
}));

router.get('/feedback/mine', requireAuth, wrap(async (req, res) => {
  const [{ rows }, { rows: today }] = await Promise.all([
    query(
      `SELECT id, content, category, status, admin_reply, created_at
         FROM feedback WHERE user_id = $1
        ORDER BY created_at DESC LIMIT 20`,
      [req.user.id],
    ),
    query(
      `SELECT count(*)::int AS n FROM feedback
        WHERE user_id = $1 AND created_at > now() - interval '1 day'`,
      [req.user.id],
    ),
  ]);
  res.set('Cache-Control', 'no-store');
  res.json({ items: rows, todayCount: (today[0] && today[0].n) || 0, dailyLimit: MAX_PER_DAY });
}));

router.get('/feedback', requireTeacher, wrap(async (req, res) => {
  const status = req.query.status === 'done' ? 'done' : 'open';
  const { rows } = await query(
    `SELECT f.id, f.content, f.category, f.status, f.admin_reply, f.created_at,
            u.display_name, u.username, u.cohort
       FROM feedback f JOIN users u ON u.id = f.user_id
      WHERE f.status = $1 AND u.teacher_id = $2
      ORDER BY f.created_at DESC
      LIMIT 200`,
    [status, req.user.id],
  );
  const { rows: stat } = await query(
    `SELECT count(*) FILTER (WHERE f.status = 'open')::int AS open_total,
            count(*) FILTER (WHERE f.status = 'open'
                               AND f.created_at > now() - interval '1 day')::int AS open_today
       FROM feedback f JOIN users u ON u.id = f.user_id
      WHERE u.teacher_id = $1`,
    [req.user.id],
  );
  res.set('Cache-Control', 'no-store');
  res.json({ items: rows, stats: stat[0] });
}));

router.patch('/feedback/:id', requireTeacher, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: { code: 'BAD_ID', message: '编号不对' } });
  }
  const body = req.body || {};
  const status = body.status === 'open' ? 'open' : 'done';
  const reply = typeof body.adminReply === 'string' ? body.adminReply.trim().slice(0, 500) : null;

  const { rows } = await query(
    `UPDATE feedback f
        SET status = $2, admin_reply = COALESCE($3, f.admin_reply), updated_at = now()
       FROM users u
      WHERE f.id = $1 AND u.id = f.user_id AND u.teacher_id = $4
      RETURNING f.id, f.status, f.user_id AS "userId", f.content`,
    [id, status, reply, req.user.id],
  );
  if (!rows[0]) return res.status(404).json({ error: { code: 'NOT_FOUND', message: '没有这条需求' } });

  // 只要被老师回复了，就自动奖励 +80 积分（同一条需求唯一键去重，仅对学生生效）
  let pointsAwarded = 0;
  if (reply && reply.length > 0) {
    pointsAwarded = await points.awardFeedbackReply(rows[0].userId, rows[0].id);
    if (pointsAwarded > 0) {
      invalidateUserCache(rows[0].userId);
    }
  }

  // 闭环：老师答复并结单时同步往学生留言箱写一条提醒，学生下次打开站就能收到通知
  if (status === 'done' && reply) {
    const bonusLine = pointsAwarded > 0 ? `\n\n🎁 感谢你的宝贵建议，已自动奖励 +${pointsAwarded} 积分！` : '';
    const msgContent = `你反馈的问题：「${String(rows[0].content || '').slice(0, 80)}」\n\n老师回复：${reply}${bonusLine}`.slice(0, 2000);
    await query(
      `INSERT INTO teacher_messages (teacher_id, student_id, title, content, kind)
       VALUES ($1, $2, '你的需求箱收到老师回复', $3, 'message')`,
      [req.user.id, rows[0].userId, msgContent],
    );
  }
  res.json({ item: { id: rows[0].id, status: rows[0].status }, pointsAwarded });
}));

module.exports = router;
