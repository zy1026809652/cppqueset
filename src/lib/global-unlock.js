/**
 * global-unlock.js —— 限时解锁关卡（按教师隔离，兼容旧版全局键）
 *
 * 场景：开学前/集训周，老师希望自己名下学生先把所有关都摸一遍。
 * 做法：app_meta 里按 teacherId 存截止时间 `levels_unlock_until:t:<id>`；
 * 零表结构改动，零跨老师串扰。
 */
'use strict';

const { query } = require('../db/pool');

const KEY = 'levels_unlock_until';

function keyFor(teacherId) {
  const tid = Number(teacherId);
  return Number.isSafeInteger(tid) && tid > 0 ? `${KEY}:t:${tid}` : KEY;
}

// 兼容无外部参数的 SQL（仅查全局旧键；新按老师查询请用 forTeacherSql）
const SQL = `(
  SELECT NULLIF(BTRIM(m.value), '')::timestamptz
    FROM app_meta m
   WHERE m.key = '${KEY}'
) > now()`;

function forTeacherSql(userIdParam = '$1') {
  return `(
  EXISTS (
    SELECT 1
      FROM users gu
      JOIN app_meta gm ON gm.key = ('${KEY}:t:' || gu.teacher_id::text)
     WHERE gu.id = ${userIdParam}
       AND gu.teacher_id IS NOT NULL
       AND NULLIF(BTRIM(gm.value), '')::timestamptz > now()
  )
  OR ${SQL}
)`;
}

/** 当前截止时间（ISO 字符串），没设置过返回 null */
async function until(teacherId) {
  const k = keyFor(teacherId);
  const { rows } = await query('SELECT value FROM app_meta WHERE key = $1', [k]);
  if (!rows.length) return null;
  const t = new Date(rows[0].value);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

/** 是否正在生效 */
async function active(teacherId) {
  const iso = await until(teacherId);
  return Boolean(iso && new Date(iso).getTime() > Date.now());
}

async function setUntil(date, teacherId) {
  const k = keyFor(teacherId);
  await query(
    `INSERT INTO app_meta (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [k, date.toISOString()],
  );
  return date.toISOString();
}

/** 开 N 天；days 为 0 表示立刻结束 */
async function setDays(days, teacherId) {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0) return clear(teacherId);
  return setUntil(new Date(Date.now() + n * 24 * 60 * 60 * 1000), teacherId);
}

async function clear(teacherId) {
  await query('DELETE FROM app_meta WHERE key = $1', [keyFor(teacherId)]);
  return null;
}

module.exports = { KEY, keyFor, SQL, forTeacherSql, until, active, setUntil, setDays, clear };
