'use strict';

/**
 * 【账号安全部 · auth】邀请码查询
 *
 * 契约：
 *   findUsable(code) -> Row | null        未撤销、未过期、未用满
 *   incrementUsed(code) -> Row            used_count + 1
 *   recordRedemption(code, userId)
 *   listAll() -> Row[]
 *   create({ code, cohort, note, maxUses, expiresAt })
 *   revoke(code)
 *
 * 后三个参数 client 是可选的（不传就用自己的连接）：
 * 注册要在同一个事务里「锁邀请码 → 建用户 → 记账」，否则两个学生同时
 * 用一个 max_uses=1 的码会都注册成功。
 */

const { query } = require('../pool');

module.exports = {
  async findUsable(code, client = null, { forUpdate = false } = {}) {
    const runner = client || { query };
    const { rows } = await runner.query(
      `SELECT code, cohort, note, max_uses, used_count, expires_at, revoked_at, created_at
       FROM invite_codes
       WHERE code = $1
         AND revoked_at IS NULL
         AND (expires_at IS NULL OR expires_at > now())
         AND used_count < max_uses
       ${forUpdate ? 'FOR UPDATE' : ''}`,
      [code],
    );
    return rows[0] || null;
  },

  async incrementUsed(code, client = null) {
    const runner = client || { query };
    const { rows } = await runner.query(
      `UPDATE invite_codes SET used_count = used_count + 1
       WHERE code = $1 AND used_count < max_uses
       RETURNING code, used_count, max_uses`,
      [code],
    );
    return rows[0] || null;
  },

  async recordRedemption(code, userId, client = null) {
    const runner = client || { query };
    await runner.query(
      'INSERT INTO invite_redemptions (invite_code, user_id) VALUES ($1, $2)',
      [code, userId],
    );
  },

  async listAll() {
    const { rows } = await query(
      `SELECT code, cohort, note, max_uses, used_count, expires_at, revoked_at, created_at
       FROM invite_codes
       ORDER BY created_at DESC`,
    );
    return rows;
  },

  async create({ code, cohort = null, note = null, maxUses = 30, expiresAt = null }, client = null) {
    const runner = client || { query };
    const { rows } = await runner.query(
      `INSERT INTO invite_codes (code, cohort, note, max_uses, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING code, cohort, note, max_uses, used_count, expires_at, revoked_at, created_at`,
      [code, cohort, note, maxUses, expiresAt],
    );
    return rows[0];
  },

  async revoke(code) {
    const { rows } = await query(
      `UPDATE invite_codes SET revoked_at = now()
       WHERE code = $1 AND revoked_at IS NULL
       RETURNING code, revoked_at`,
      [code],
    );
    return rows[0] || null;
  },
};
