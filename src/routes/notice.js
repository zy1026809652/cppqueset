'use strict';

/**
 * notice.js —— 「本次更新」横幅
 *
 * 规则：每个学生**接下来三次**打开站点都会看到更新横幅，第四次起不再弹。
 * 为什么存在服务器而不是 localStorage：
 *   学生在机房、家里、手机上登的是同一个号，localStorage 各算各的，
 *   会出现「换了台电脑又弹一次」或者「清个缓存就再也不弹」。
 *
 * notice_seen 只增不减，上限 3；ack 用 GREATEST/LEAST 保证并发也不会超。
 */
const express = require('express');
const { query } = require('../db/pool');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const SHOW_TIMES = 3;
const NOTICE_VERSION = '2026-12-04';

router.get('/notice', wrap(async (req, res) => {
  if (!req.user) return res.status(200).json({ show: false });
  const { rows } = await query('SELECT notice_seen FROM users WHERE id = $1', [req.user.id]);
  const seen = rows.length ? Number(rows[0].notice_seen) || 0 : SHOW_TIMES;
  const left = Math.max(0, SHOW_TIMES - seen);
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({
    show: left > 0,
    left,
    version: NOTICE_VERSION,
    seen,
  });
}));

/** 横幅真的显示过之后再 ack：避免「拉接口就算一次」把还没看到的次数吃掉 */
router.post('/notice/ack', wrap(async (req, res) => {
  if (!req.user) return res.status(200).json({ ok: true, left: 0 });
  const { rows } = await query(
    `UPDATE users
        SET notice_seen = LEAST($2, notice_seen + 1)
      WHERE id = $1
      RETURNING notice_seen`,
    [req.user.id, SHOW_TIMES],
  );
  const seen = rows.length ? Number(rows[0].notice_seen) : SHOW_TIMES;
  return res.status(200).json({ ok: true, left: Math.max(0, SHOW_TIMES - seen) });
}));

module.exports = router;
