'use strict';

/**
 * 【账号安全部 · auth】users 查询
 *
 * 契约：
 *   findByUsernameLc(usernameLc) -> Row | null
 *   findById(id) -> Row | null
 *   create({ username, usernameLc, passwordHash, displayName, cohort }) -> Row
 *   touchLogin(id)
 *   setPassword(id, passwordHash)
 *   listStudents({ includeArchived }) -> Row[]
 *   archiveMany(ids)
 *
 * 除 findByUsernameLc 外一律不返回 password_hash：
 * 哈希值只在登录校验那一步需要，多带出去一次就多一次泄漏机会。
 */

const { query } = require('../pool');

const PUBLIC_COLUMNS =
  'id, username, username_lc, display_name, cohort, role, teacher_id, is_active, is_archived, must_change_password, created_at, last_login_at, points';

module.exports = {
  async findByUsernameLc(usernameLc) {
    const { rows } = await query(
      `SELECT ${PUBLIC_COLUMNS}, password_hash FROM users WHERE username_lc = $1`,
      [usernameLc],
    );
    return rows[0] || null;
  },

  /**
   * 登录标识：学号或昵称。昵称不唯一，所以返回候选数组，
   * 由路由决定「唯一命中才放行、重名要求用学号」。
   * 学号命中排在前面（有人昵称恰好等于别人的学号时，学号优先）。
   */
  async findByLogin(identifierLc) {
    const { rows } = await query(
      `SELECT ${PUBLIC_COLUMNS}, password_hash
         FROM users
        WHERE username_lc = $1 OR lower(display_name) = $1
        ORDER BY (username_lc = $1) DESC, id ASC
        LIMIT 5`,
      [identifierLc],
    );
    return rows;
  },

  async findById(id) {
    const { rows } = await query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
    return rows[0] || null;
  },

  async create({ username, usernameLc, passwordHash, displayName, cohort = null, teacherId = null, role = 'student' }, client = null) {
    const runner = client || { query };
    const safeRole = role === 'teacher' ? 'teacher' : 'student';
    const { rows } = await runner.query(
      `INSERT INTO users (username, username_lc, password_hash, display_name, cohort, role, teacher_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${PUBLIC_COLUMNS}`,
      [username, usernameLc, passwordHash, displayName, cohort, safeRole, teacherId],
    );
    return rows[0];
  },

  async touchLogin(id) {
    await query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
  },

  async setPassword(id, passwordHash) {
    await query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, passwordHash]);
  },

  async listStudents({ includeArchived = false } = {}) {
    const { rows } = await query(
      `SELECT ${PUBLIC_COLUMNS} FROM users
       WHERE role = 'student' AND ($1::boolean OR is_archived = FALSE)
       ORDER BY cohort NULLS LAST, display_name, id`,
      [includeArchived],
    );
    return rows;
  },

  async archiveMany(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return 0;
    // 归档同时停用：is_active = FALSE 会让现有会话在缓存过期后立即失效
    const { rowCount } = await query(
      `UPDATE users SET is_archived = TRUE, is_active = FALSE
       WHERE id = ANY($1::bigint[]) RETURNING id`,
      [ids],
    );
    return rowCount;
  },

  /** 删除前给老师看清楚会一起清掉多少东西 */
  async impactOf(id) {
    const { rows } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM submissions    WHERE user_id = $1) AS submissions,
         (SELECT COUNT(*)::int FROM user_progress  WHERE user_id = $1) AS progress,
         (SELECT COUNT(*)::int FROM knowledge_reads WHERE user_id = $1) AS reads`,
      [id],
    );
    return rows[0];
  },

  /** 改名/改学号：学号是登录名，同时更新小写副本。唯一索引负责挡重名。 */
  async rename(id, username, usernameLc) {
    const { rows } = await query(
      `UPDATE users SET username = $2, username_lc = $3
        WHERE id = $1 AND role = 'student'
        RETURNING id, username, display_name AS "displayName"`,
      [id, username, usernameLc],
    );
    return rows[0] || null;
  },

  /**
   * 永久删除学生账号。submissions / user_progress / hint_usage /
   * sessions / knowledge_reads / report_comments 都是 ON DELETE CASCADE，
   * 删 users 一行即整体清空；返回被清掉的记录数供老师确认。
   */
  async deleteStudent(id) {
    const { rows } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM submissions    WHERE user_id = $1) AS submissions,
         (SELECT COUNT(*)::int FROM user_progress  WHERE user_id = $1) AS progress,
         (SELECT COUNT(*)::int FROM knowledge_reads WHERE user_id = $1) AS reads`,
      [id],
    );
    const { rowCount } = await query(
      `DELETE FROM users WHERE id = $1 AND role = 'student'`,
      [id],
    );
    return { deleted: rowCount, removed: rows[0] };
  },
};
