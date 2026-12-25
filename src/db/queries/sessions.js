'use strict';

/**
 * 【账号安全部 · auth】sessions 查询
 *
 * 契约：
 *   insert({ id, userId, csrfToken, expiresAt, ip, userAgent })
 *   findValid(id) -> { session, user } | null
 *   touch(id)
 *   remove(id)
 *   removeExpired()
 *   removeAllForUser(userId)
 *
 * findValid 一次 JOIN 把用户带出来：会话校验每个请求最多只查一次库，
 * 再拆成两条语句就是白白多一次 Neon 唤醒。
 */

const { query } = require('../pool');

module.exports = {
  async insert({ id, userId, csrfToken, expiresAt, ip = null, userAgent = null }) {
    await query(
      `INSERT INTO sessions (id, user_id, csrf_token, expires_at, ip, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, userId, csrfToken, expiresAt, ip, userAgent],
    );
  },

  async findValid(id) {
    const { rows } = await query(
      `SELECT s.id, s.user_id, s.csrf_token, s.created_at, s.last_seen_at, s.expires_at,
              u.username, u.display_name, u.role, u.cohort, u.teacher_id, u.is_active, u.is_archived,
              u.must_change_password, u.points
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1
         AND s.expires_at > now()
         AND u.is_active = TRUE
         AND u.is_archived = FALSE`,
      [id],
    );
    if (!rows.length) return null;

    const row = rows[0];
    return {
      session: {
        id: row.id,
        user_id: row.user_id,
        csrf_token: row.csrf_token,
        created_at: row.created_at,
        last_seen_at: row.last_seen_at,
        expires_at: row.expires_at,
      },
      user: {
        id: row.user_id,
        username: row.username,
        display_name: row.display_name,
        role: row.role,
        cohort: row.cohort,
        teacher_id: row.teacher_id,
        is_active: row.is_active,
        is_archived: row.is_archived,
        // 这两个字段必须带出来：publicUser 靠它们决定「是否强制改密」和「顶栏积分」，
        // 漏了就会永远显示默认的 1000 分。
        must_change_password: row.must_change_password,
        points: row.points,
      },
    };
  },

  async touch(id) {
    await query('UPDATE sessions SET last_seen_at = now() WHERE id = $1', [id]);
  },

  async remove(id) {
    await query('DELETE FROM sessions WHERE id = $1', [id]);
  },

  async removeExpired() {
    const { rowCount } = await query('DELETE FROM sessions WHERE expires_at <= now()');
    return rowCount;
  },

  async removeAllForUser(userId) {
    const { rowCount } = await query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    return rowCount;
  },
};
