#!/usr/bin/env node
/**
 * 一次性回填：把历史「已通过的测试点」折算成积分。
 * 幂等：point_events 的 (user_id, kind, ref) 唯一键保证重复执行不会多加。
 * 口径必须与运行时 points.js 一致：里程碑只数主关（part_no=1），归档学生不参与。
 * 用法：node --env-file=.env scripts/backfill-points.js
 */
const { query, close } = require('../src/db/pool');

(async () => {
  const ins = await query(
    `INSERT INTO point_events (user_id, kind, ref, points)
     SELECT DISTINCT s.user_id, 'test', s.level_id || ':' || sr.seq, 2
       FROM submission_results sr
       JOIN submissions s ON s.id = sr.submission_id
       JOIN users u ON u.id = s.user_id AND u.role = 'student' AND u.is_archived = FALSE
      WHERE sr.verdict = 'AC'
     ON CONFLICT (user_id, kind, ref) DO NOTHING`,
  );

  // 里程碑：每满 4 关 +30，按用户已通过关数一次性补齐（唯一键去重）
  const ms = await query(
    `INSERT INTO point_events (user_id, kind, ref, points)
     SELECT u.id, 'milestone', 'levels:' || m, 30
       FROM users u
       CROSS JOIN LATERAL generate_series(4, (
         SELECT COUNT(*)::int FROM user_progress up
          JOIN levels l ON l.id = up.level_id AND l.part_no = 1
          WHERE up.user_id = u.id AND up.status = 'passed'
       ), 4) AS m
      WHERE u.role = 'student' AND u.is_archived = FALSE
     ON CONFLICT (user_id, kind, ref) DO NOTHING`,
  );

  const upd = await query(
    `UPDATE users u
        SET points = 50 + COALESCE((
              SELECT SUM(pe.points) FROM point_events pe WHERE pe.user_id = u.id
            ), 0)
      WHERE u.role = 'student' AND u.is_archived = FALSE`,
  );

  const top = await query(
    `SELECT u.username, u.points FROM users u
      WHERE u.role = 'student' ORDER BY u.points DESC LIMIT 5`,
  );

  console.log(`回填完成：新增 ${ins.rowCount} 条测试点事件、${ms.rowCount} 条里程碑，重算 ${upd.rowCount} 名学生积分`);
  top.rows.forEach((r) => console.log(`  ${r.username}: ${r.points}`));
  await close();
})().catch((err) => {
  console.error('回填失败：', err);
  process.exit(1);
});
