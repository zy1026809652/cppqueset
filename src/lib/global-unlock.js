/**
 * global-unlock.js —— 全站限时解锁关卡
 *
 * 场景：开学前/集训周，老师希望所有学生先把所有关都摸一遍，不用一关关打。
 * 做法：app_meta 里存一个截止时间，解锁判断多 OR 一个条件；到点自动失效，
 * 不需要任何人记得回来关掉，也不会污染 user_progress（不像逐人写 teacher_unlocked）。
 *
 * 只影响「能不能进 / 能不能提交 / 样例给不给」，不影响已通过的记录与积分。
 */
'use strict';

const { query } = require('../db/pool');

const KEY = 'levels_unlock_until';

// 固定 SQL 片段，直接拼进各处的解锁表达式。
// 常量、无外部输入，不存在注入面；uncorrelated 子查询，规划器只算一次。
const SQL = `(
  SELECT NULLIF(BTRIM(m.value), '')::timestamptz
    FROM app_meta m
   WHERE m.key = '${KEY}'
) > now()`;

/** 当前截止时间（ISO 字符串），没设置过返回 null */
async function until() {
  const { rows } = await query('SELECT value FROM app_meta WHERE key = $1', [KEY]);
  if (!rows.length) return null;
  const t = new Date(rows[0].value);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

/** 是否正在生效 —— 给后台页面用，不参与判题 */
async function active() {
  const iso = await until();
  return Boolean(iso && new Date(iso).getTime() > Date.now());
}

async function setUntil(date) {
  await query(
    `INSERT INTO app_meta (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [KEY, date.toISOString()],
  );
  return date.toISOString();
}

/** 开 N 天；days 为 0 表示立刻结束 */
async function setDays(days) {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0) return clear();
  return setUntil(new Date(Date.now() + n * 24 * 60 * 60 * 1000));
}

async function clear() {
  await query('DELETE FROM app_meta WHERE key = $1', [KEY]);
  return null;
}

module.exports = { KEY, SQL, until, active, setUntil, setDays, clear };
