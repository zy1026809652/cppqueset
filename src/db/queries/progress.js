'use strict';

/**
 * 【教师后台部 · ops】progress 查询
 *
 * 契约：
 *   overviewForUser(userId) -> { passed, total, sections: [{ section, passed, total }] }
 *   classReport() -> Row[]           老师看：每个学生的关卡进度 + 是否掉队
 *   levelDifficultyReport() -> Row[] 老师看：每关通过率、平均尝试次数、平均提示等级
 *   hintReport() -> Row[]            老师看：每关的提示开启分布
 *
 * 「掉队」的口径写死在 atRisk 里（7 天没有任何动作），
 * 不在这里做，因为它是产品口径而不是数据口径 —— 见 routes/admin.js。
 */

const { query } = require('../pool');

function normSubject(raw) {
  const s = String(raw || 'cpp').toLowerCase();
  if (s === 'python' || s === 'scratch' || s === 'all') return s;
  return 'cpp';
}

module.exports = {
  async overviewForUser(userId, subject = 'cpp') {
    const subj = normSubject(subject);
    const isAll = subj === 'all';
    const lvClause = isAll ? '' : 'AND l.subject = $2';
    const lvParams = isAll ? [userId] : [userId, subj];
    // 按 section 聚合，一条 SQL 出全部模块。空模块（0/0）也要出现，
    // 否则学生看不到「后面还有数据结构」。
    const { rows } = await query(
      `SELECT l.section,
              COUNT(*)::int                                                AS total,
              COUNT(*) FILTER (WHERE up.status = 'passed')::int             AS passed
         FROM levels l
         LEFT JOIN user_progress up ON up.level_id = l.id AND up.user_id = $1
        WHERE l.is_published = TRUE AND l.part_no = 1 AND l.is_drill = FALSE AND l.track = 'main'
          ${lvClause}
        GROUP BY l.section
        ORDER BY MIN(l.order_index)`,
      lvParams,
    );

    const sections = rows.map((r) => ({ section: r.section, passed: r.passed, total: r.total }));
    // 总数直接从这一条结果里加出来，不再多打一次库
    const total = sections.reduce((s, x) => s + x.total, 0);
    const passed = sections.reduce((s, x) => s + x.passed, 0);
    // 「一次过」：成就墙的数据——一次提交就通过的关卡数。
    // 交三次才过也是真过程，但一次过值得单独发一枚徽章。
    const [{ rows: oneShot }, { rows: gespRows }, { rows: weekRows }, { rows: dayRows }, { rows: todaySubRows }, { rows: todayPtsRows }, { rows: act14Rows }] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS n
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id AND l.part_no = 1 AND l.track = 'main' ${lvClause}
          WHERE up.user_id = $1 AND up.status = 'passed' AND up.attempts = 1`,
        lvParams,
      ),
      query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE up.status = 'passed')::int AS passed
           FROM levels l
           LEFT JOIN user_progress up ON up.level_id = l.id AND up.user_id = $1
          WHERE l.is_published = TRUE AND l.track = 'gesp' ${lvClause}`,
        lvParams,
      ),
      // 每周可达成目标（#49）：本周新通过的关卡数，按上海时区周一 00:00 起算
      query(
        `SELECT COUNT(*)::int AS n
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id AND l.part_no = 1 AND l.track = 'main' ${lvClause}
          WHERE up.user_id = $1 AND up.status = 'passed'
            AND up.first_passed_at >= date_trunc('week', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai'`,
        lvParams,
      ),
      // 连续学习天数（#50）：只算本人提交 / 通过 / 尝试的日期，不公开比较
      query(
        `SELECT to_char((created_at AT TIME ZONE 'Asia/Shanghai'), 'YYYY-MM-DD') AS d
           FROM submissions
          WHERE user_id = $1 AND created_at >= now() - interval '400 days'
          UNION
         SELECT to_char((COALESCE(last_attempt_at, first_passed_at) AT TIME ZONE 'Asia/Shanghai'), 'YYYY-MM-DD') AS d
           FROM user_progress
          WHERE user_id = $1 AND COALESCE(last_attempt_at, first_passed_at) >= now() - interval '400 days'`,
        [userId],
      ),
      // 今日刷题统计（提交次数 / 新通过关数，上海时区）
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM submissions
             WHERE user_id = $1
               AND created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai')) AS "todaySubmitted",
           (SELECT COUNT(*)::int FROM user_progress
             WHERE user_id = $1 AND status = 'passed'
               AND first_passed_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai')) AS "todayPassed"`,
        [userId],
      ),
      query(
        `SELECT COALESCE(SUM(points), 0)::int AS pts
           FROM point_events
          WHERE user_id = $1 AND points > 0
            AND created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai')`,
        [userId],
      ),
      // 近 14 天刷题热度
      query(
        `SELECT to_char((created_at AT TIME ZONE 'Asia/Shanghai'), 'YYYY-MM-DD') AS d,
                COUNT(*)::int AS submits,
                COUNT(*) FILTER (WHERE verdict = 'AC')::int AS acs
           FROM submissions
          WHERE user_id = $1 AND created_at >= now() - interval '15 days'
          GROUP BY 1`,
        [userId],
      ),
    ]);
    const gesp = {
      passed: (gespRows[0] && gespRows[0].passed) || 0,
      total: (gespRows[0] && gespRows[0].total) || 0,
    };
    const weekPassed = (weekRows[0] && weekRows[0].n) || 0;
    const todaySubmitted = (todaySubRows[0] && todaySubRows[0].todaySubmitted) || 0;
    const todayPassed = (todaySubRows[0] && todaySubRows[0].todayPassed) || 0;
    const todayPoints = (todayPtsRows[0] && todayPtsRows[0].pts) || 0;

    const days = new Set(dayRows.map((r) => r.d));
    const shDate = (ts) => new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10);
    const today = shDate(Date.now());
    const yesterday = shDate(Date.now() - 86400000);
    let streakDays = 0;
    let cursor = days.has(today) ? Date.now() : (days.has(yesterday) ? Date.now() - 86400000 : 0);
    while (cursor && days.has(shDate(cursor))) {
      streakDays += 1;
      cursor -= 86400000;
    }

    const actMap = new Map(act14Rows.map((r) => [r.d, { submits: r.submits, acs: r.acs }]));
    const recentActivity14d = [];
    for (let i = 13; i >= 0; i -= 1) {
      const dateStr = shDate(Date.now() - i * 86400000);
      const hit = actMap.get(dateStr) || { submits: 0, acs: 0 };
      recentActivity14d.push({ date: dateStr, submits: hit.submits, acs: hit.acs });
    }
    return {
      passed,
      total,
      sections,
      oneShot: oneShot[0].n,
      gesp,
      weekPassed,
      streakDays,
      todaySubmitted,
      todayPassed,
      todayPoints,
      recentActivity14d,
    };
  },

  /**
   * 学生名单。last_active 取「登录 / 提交 / 建号」三者最晚值，
   * 因为有的学生只看题不提交，有的提交后不再登录，单看一个都会误判。
   */
  async classReport(teacherId, subject = 'cpp') {
    if (!teacherId) return [];
    const subj = normSubject(subject);
    const isAll = subj === 'all';
    const lvClause = isAll ? '' : 'AND l.subject = $2';
    const selfClause = isAll ? '' : 'AND subject = $2';
    const params = isAll ? [teacherId] : [teacherId, subj];
    const { rows } = await query(
      `WITH        -- 主线口径：p 只统计闯关地图（track='main'）；
       -- 考级（track='gesp'）另走下面的 g CTE，两边别混——否则「已过关 X/264」会让学生和家长看不懂。
       p AS (
         SELECT up.user_id,
                COUNT(*) FILTER (WHERE up.status = 'passed')::int AS passed,
                COALESCE(SUM(up.attempts), 0)::int                AS attempts,
                MAX(up.last_attempt_at)                           AS last_attempt
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id AND l.track = 'main' ${lvClause}
          GROUP BY up.user_id
       ),
       s AS (
         SELECT user_id, MAX(created_at) AS last_submit
           FROM submissions
          GROUP BY user_id
       ),
       -- 考级刷题（GESP）：一次 JOIN 聚合出每个学生的做题量，
       -- 别在 Node 里逐学生查询，151 个学生会打 151 发 SQL。
       g AS (
         SELECT up.user_id,
                COUNT(*)::int AS attempted,
                COUNT(*) FILTER (WHERE up.status = 'passed')::int AS passed,
                MAX(l.grade) FILTER (WHERE up.status <> 'not_started')::int AS max_grade
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id AND l.track = 'gesp' AND l.is_published = TRUE ${lvClause}
          GROUP BY up.user_id
       )
       SELECT u.id,
              u.username,
              u.display_name AS "displayName",
              u.cohort,
              u.created_at   AS "createdAt",
              u.last_login_at AS "lastLoginAt",
              COALESCE(p.passed, 0)   AS "passedCount",
              COALESCE(p.attempts, 0) AS "attemptCount",
              (SELECT COUNT(*)::int FROM levels WHERE is_published = TRUE AND part_no = 1 AND is_drill = FALSE AND track = 'main' ${selfClause}) AS "totalLevels",
              COALESCE(g.attempted, 0) AS "gespAttempted",
              COALESCE(g.passed, 0)    AS "gespPassed",
              g.max_grade              AS "gespMaxGrade",
              (SELECT COUNT(*)::int FROM levels WHERE track = 'gesp' AND is_published = TRUE ${selfClause}) AS "gespTotal",
              GREATEST(
                COALESCE(u.last_login_at, u.created_at),
                COALESCE(p.last_attempt, u.created_at),
                COALESCE(s.last_submit, u.created_at)
              ) AS "lastActiveAt"
         FROM users u
         LEFT JOIN p ON p.user_id = u.id
         LEFT JOIN s ON s.user_id = u.id
         LEFT JOIN g ON g.user_id = u.id
        WHERE u.role = 'student' AND u.is_archived = FALSE
          AND u.teacher_id = $1
        ORDER BY u.created_at DESC, u.username`,   // 新注册的排前面：老师一眼能找到刚建的号
      params,
    );
    return rows;
  },

  /**
   * 单个学生的学习报告（老师导出给家长 / 学生本人看）。
   * 关卡明细用 LATERAL 取最近一次判题，一次查询带出状态、次数、提示级、最近成绩。
   */
  async studentReport(userId, subject = 'cpp') {
    const subj = normSubject(subject);
    const isAll = subj === 'all';
    const lvClause = isAll ? '' : 'AND l.subject = $2';
    const selfClause = isAll ? '' : 'AND subject = $2';
    const lvParams = isAll ? [userId] : [userId, subj];
    const { rows: stu } = await query(
      `SELECT id, username, display_name AS "displayName", cohort,
              created_at AS "createdAt", last_login_at AS "lastLoginAt"
         FROM users
        WHERE id = $1 AND role = 'student' AND is_archived = FALSE`,
      [userId],
    );
    if (!stu[0]) return null;

    const { rows: totals } = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM levels WHERE is_published = TRUE AND part_no = 1 AND is_drill = FALSE AND track = 'main' ${selfClause}) AS "totalLevels",
         (SELECT COUNT(*)::int FROM user_progress up JOIN levels l ON l.id = up.level_id
            WHERE up.user_id = $1 AND up.status = 'passed' AND l.track = 'main' ${lvClause}) AS "passedCount",
         (SELECT COALESCE(SUM(attempts), 0)::int FROM user_progress WHERE user_id = $1) AS "attemptCount",
         (SELECT COUNT(*)::int FROM submissions WHERE user_id = $1)                   AS "submitCount",
         (SELECT COUNT(*)::int FROM submissions WHERE user_id = $1
            AND verdict = 'AC')                                                       AS "acCount",
         (SELECT COUNT(*)::int FROM hint_usage WHERE user_id = $1)                    AS "hintLevelsUsed",
         (SELECT COALESCE(SUM(max_hint_level), 0)::int FROM hint_usage WHERE user_id = $1) AS "hintLevelSum"`,
      lvParams,
    );

    const { rows: sections } = await query(
      `SELECT l.section,
              COUNT(*)::int AS total,
              -- user_progress 是复合主键没有 id 列；LEFT JOIN 后空行 status 为 NULL，不会计入
              COUNT(*) FILTER (WHERE up.status = 'passed')::int AS passed
         FROM levels l
         LEFT JOIN user_progress up ON up.level_id = l.id AND up.user_id = $1
        WHERE l.is_published = TRUE AND l.part_no = 1 AND l.is_drill = FALSE AND l.track = 'main' ${lvClause}
        GROUP BY l.section
        ORDER BY MIN(l.order_index)`,
      lvParams,
    );

    const { rows: levels } = await query(
      `SELECT l.slug, l.title, l.order_index AS "orderIndex", l.section,
              COALESCE(up.status, 'not_started') AS status,
              COALESCE(up.attempts, 0) AS attempts,
              last_sub.verdict AS "lastVerdict",
              last_sub.created_at AS "lastSubmitAt",
              COALESCE(hu.max_hint_level, 0) AS "hintLevel"
         FROM levels l
         LEFT JOIN user_progress up ON up.level_id = l.id AND up.user_id = $1
         LEFT JOIN LATERAL (
           SELECT verdict, created_at
             FROM submissions
            WHERE user_id = $1 AND level_id = l.id AND status = 'judged'
            ORDER BY created_at DESC
            LIMIT 1
         ) last_sub ON TRUE
         LEFT JOIN hint_usage hu ON hu.level_id = l.id AND hu.user_id = $1
        WHERE l.is_published = TRUE AND l.track = 'main' ${lvClause}
        ORDER BY l.order_index`,
      lvParams,
    );

    // 考级刷题（GESP）：按级别汇总，学习报告里单独一块。
    // attempted 用 COUNT(up.user_id)——LEFT JOIN 空行不算「做过」。
    const { rows: gesp } = await query(
      `SELECT l.grade,
              COUNT(*)::int AS total,
              COUNT(up.user_id)::int AS attempted,
              COUNT(*) FILTER (WHERE up.status = 'passed')::int AS passed
         FROM levels l
         LEFT JOIN user_progress up ON up.level_id = l.id AND up.user_id = $1
        WHERE l.track = 'gesp' AND l.is_published = TRUE ${lvClause}
        GROUP BY l.grade
        ORDER BY l.grade`,
      lvParams,
    );

    return { student: stu[0], totals: totals[0], sections, levels, gesp };
  },

  /**
   * 通过率 = 通过人数 / 提交过的人数，而不是 / 全班人数。
   * 用全班做分母的话，越靠后的关卡通过率永远趋近 0，
   * 老师就分不出「这关太难」和「还没人做到这里」。
   */
  async levelDifficultyReport(teacherId, subject = 'cpp') {
    if (!teacherId) return [];
    const subj = normSubject(subject);
    const isAll = subj === 'all';
    const lvClause = isAll ? '' : 'AND l.subject = $2';
    const params = isAll ? [teacherId] : [teacherId, subj];
    const { rows } = await query(
      `SELECT l.slug,
              l.title,
              l.order_index AS "orderIndex",
              l.part_no     AS "partNo",
              l.section,
              l.difficulty,
              COUNT(up.user_id)::int                                        AS attempted,
              COUNT(*) FILTER (WHERE up.status = 'passed')::int             AS passed,
              CASE
                WHEN COUNT(up.user_id) = 0 THEN NULL
                ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE up.status = 'passed')
                           / COUNT(up.user_id))::int
              END                                                           AS "passRate",
              COALESCE(ROUND(AVG(up.attempts)::numeric, 1), 0)::float8      AS "avgAttempts",
              -- 没开过提示的学生按 0 级算，否则平均值只统计「开过提示的人」，会虚高
              COALESCE(ROUND(AVG(COALESCE(hu.max_hint_level, 0))::numeric, 1), 0)::float8 AS "avgHintLevel"
         FROM levels l
         LEFT JOIN user_progress up ON up.level_id = l.id
              AND up.user_id IN (SELECT u.id FROM users u
                                  WHERE u.teacher_id = $1 AND u.role = 'student')
         LEFT JOIN hint_usage hu    ON hu.level_id = l.id AND hu.user_id = up.user_id
        WHERE l.is_published = TRUE AND l.track = 'main' AND l.is_drill = FALSE ${lvClause}
        GROUP BY l.id
        ORDER BY l.order_index`,
      params,
    );
    return rows;
  },

  /**
   * 提示开启分布。分母是「碰过这一关的学生」（有 user_progress 行），
   * 否则全班 40 人里有 35 人还没做到第 10 关，那 35 个「0 级」会把图彻底压平。
   */
  async hintReport(teacherId, subject = 'cpp') {
    if (!teacherId) return [];
    const subj = normSubject(subject);
    const isAll = subj === 'all';
    const lvClause = isAll ? '' : 'AND l.subject = $2';
    const params = isAll ? [teacherId] : [teacherId, subj];
    const { rows } = await query(
      `SELECT l.slug,
              l.title,
              l.order_index AS "orderIndex",
              COUNT(up.user_id)::int AS attempted,
              COUNT(*) FILTER (WHERE up.user_id IS NOT NULL
                                 AND COALESCE(hu.max_hint_level, 0) = 0)::int AS "h0",
              COUNT(*) FILTER (WHERE up.user_id IS NOT NULL
                                 AND hu.max_hint_level = 1)::int             AS "h1",
              COUNT(*) FILTER (WHERE up.user_id IS NOT NULL
                                 AND hu.max_hint_level = 2)::int             AS "h2",
              COUNT(*) FILTER (WHERE up.user_id IS NOT NULL
                                 AND hu.max_hint_level >= 3)::int            AS "h3"
         FROM levels l
         LEFT JOIN user_progress up ON up.level_id = l.id
              AND up.user_id IN (SELECT u.id FROM users u
                                  WHERE u.teacher_id = $1 AND u.role = 'student')
         LEFT JOIN hint_usage hu    ON hu.level_id = l.id AND hu.user_id = up.user_id
        WHERE l.is_published = TRUE AND l.track = 'main' ${lvClause}
        GROUP BY l.id
        ORDER BY l.order_index`,
      params,
    );
    return rows;
  },

  /** 学生「错题复盘本」：未攻克（attempted 且 attempts>=1） + 曾卡壳复习（passed 且 attempts>=3） */
  async wrongbookForUser(userId, subject = 'cpp') {
    const subj = normSubject(subject);
    const isAll = subj === 'all';
    const lvClause = isAll ? '' : 'AND l.subject = $2';
    const params = isAll ? [userId] : [userId, subj];
    const [{ rows: unresolved }, { rows: reviewed }] = await Promise.all([
      query(
        `SELECT l.slug, l.title, l.order_index AS "orderIndex", l.part_no AS "partNo",
                l.section, l.topic, l.track, l.grade, l.subject,
                up.attempts, up.best_verdict AS "bestVerdict",
                up.last_attempt_at AS "lastAttemptAt",
                last_sub.verdict AS "lastVerdict", last_sub.created_at AS "lastSubmitAt",
                COALESCE(hu.max_hint_level, 0) AS "hintOpened"
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id
           LEFT JOIN LATERAL (
             SELECT verdict, created_at FROM submissions
              WHERE user_id = $1 AND level_id = l.id AND status = 'judged'
              ORDER BY created_at DESC LIMIT 1
           ) last_sub ON TRUE
           LEFT JOIN hint_usage hu ON hu.user_id = $1 AND hu.level_id = l.id
          WHERE up.user_id = $1 AND l.is_published = TRUE ${lvClause}
            AND up.status = 'attempted' AND up.attempts >= 1
          ORDER BY up.last_attempt_at DESC NULLS LAST
          LIMIT 30`,
        params,
      ),
      query(
        `SELECT l.slug, l.title, l.order_index AS "orderIndex", l.part_no AS "partNo",
                l.section, l.topic, l.track, l.grade, l.subject,
                up.attempts, up.best_verdict AS "bestVerdict",
                up.first_passed_at AS "firstPassedAt",
                COALESCE(hu.max_hint_level, 0) AS "hintOpened"
           FROM user_progress up
           JOIN levels l ON l.id = up.level_id
           LEFT JOIN hint_usage hu ON hu.user_id = $1 AND hu.level_id = l.id
          WHERE up.user_id = $1 AND l.is_published = TRUE ${lvClause}
            AND up.status = 'passed' AND up.attempts >= 3
          ORDER BY up.attempts DESC, up.first_passed_at DESC NULLS LAST
          LIMIT 20`,
        params,
      ),
    ]);
    return { unresolved, reviewed };
  },

  /**
   * 教师端「全班高频翻车雷达」Top 8（零迁移，直接基于 submissions + user_progress 聚合）
   * 统计本教师名下未归档学生最近 30 天内非 AC 提交最集中的关卡与典型报错类型。
   */
  async classWrongRadar(teacherId) {
    if (!teacherId) return [];
    const { rows } = await query(
      `WITH stu AS (
         SELECT id FROM users
          WHERE role = 'student' AND is_archived = FALSE AND teacher_id = $1
       ),
       sub_agg AS (
         SELECT s.level_id,
                COUNT(*) FILTER (WHERE s.verdict IS NOT NULL AND s.verdict <> 'AC')::int AS fail_submits,
                COUNT(DISTINCT s.user_id) FILTER (WHERE s.verdict IS NOT NULL AND s.verdict <> 'AC')::int AS fail_students,
                COUNT(*) FILTER (WHERE s.verdict = 'WA')::int  AS wa_cnt,
                COUNT(*) FILTER (WHERE s.verdict = 'TLE')::int AS tle_cnt,
                COUNT(*) FILTER (WHERE s.verdict = 'RE')::int  AS re_cnt,
                COUNT(*) FILTER (WHERE s.verdict = 'CE')::int  AS ce_cnt,
                MAX(s.created_at) AS last_fail_at
           FROM submissions s
           JOIN stu ON stu.id = s.user_id
          WHERE s.status = 'judged'
            AND s.created_at >= now() - INTERVAL '30 days'
          GROUP BY s.level_id
       ),
       stuck_agg AS (
         SELECT up.level_id,
                COUNT(*) FILTER (WHERE up.status = 'attempted' AND up.attempts >= 1)::int AS stuck_now,
                COUNT(*)::int AS attempted_total
           FROM user_progress up
           JOIN stu ON stu.id = up.user_id
          GROUP BY up.level_id
       )
       SELECT l.slug,
              l.title,
              l.section,
              l.track,
              l.grade,
              l.order_index AS "orderIndex",
              COALESCE(sa.fail_submits, 0)    AS "failSubmits",
              COALESCE(sa.fail_students, 0)   AS "failStudents",
              COALESCE(sk.stuck_now, 0)       AS "stuckNow",
              COALESCE(sk.attempted_total, 0) AS "attemptedStudents",
              COALESCE(sa.wa_cnt, 0)          AS "waCount",
              COALESCE(sa.tle_cnt, 0)         AS "tleCount",
              COALESCE(sa.re_cnt, 0)          AS "reCount",
              COALESCE(sa.ce_cnt, 0)          AS "ceCount",
              sa.last_fail_at                 AS "lastFailAt"
         FROM levels l
         JOIN sub_agg sa ON sa.level_id = l.id
         LEFT JOIN stuck_agg sk ON sk.level_id = l.id
        WHERE l.is_published = TRUE AND sa.fail_submits >= 2
        ORDER BY sk.stuck_now DESC NULLS LAST, sa.fail_students DESC, sa.fail_submits DESC
        LIMIT 8`,
      [teacherId],
    );
    return rows.map((r) => {
      const pairs = [
        ['WA', r.waCount],
        ['CE', r.ceCount],
        ['TLE', r.tleCount],
        ['RE', r.reCount],
      ].sort((a, b) => b[1] - a[1]);
      return {
        ...r,
        topVerdict: pairs[0][1] > 0 ? pairs[0][0] : 'WA',
      };
    });
  },
};
