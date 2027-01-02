'use strict';

/**
 * 【教师后台部 · ops】levels 查询
 *
 * 契约：
 *   listForUser(userId) -> Row[]
 *     每行含：slug, orderIndex, title, section, topic, difficulty,
 *             testCount, unlocked, progressStatus, bestVerdict, hintMax, hintOpened
 *   detailForUser(userId, slug) -> Row | null
 *   samplesForLevel(levelId) -> Row[]      只取 visibility='sample'
 *   hintsForLevel(levelId, upToLevel) -> Row[]   只返回已解锁的那几级
 *   hintContent(levelId, level) -> Row | null
 *   maxHintLevel(levelId) -> number
 *   resourcesForLevel(levelId) -> Row[]
 *   recordHint(userId, levelId, level)
 *
 * 解锁判断（一条 SQL 搞定，不要在 JS 里循环查库）：
 *   unlocked = l.unlock_after_level_id IS NULL
 *           OR prev.status = 'passed'
 *           OR up.teacher_unlocked
 *
 * 为什么不把 hints 一次性全给前端：
 *   提示全下发的话，学生按一下 F12 就能看到三级答案，老师后台的
 *   「提示开启分布」也就全是 0，报表直接废掉。所以只下发已经开过的那几级。
 */

const { query } = require('../pool');

// 解锁表达式在列表与详情里必须完全一致，写成一处避免两边漂移。
// 最外层必须包 COALESCE：学生还没做过前置关时 prev.status 是 NULL，
// 而 false OR NULL OR false 在 SQL 里等于 NULL 而不是 FALSE，
// 直接下发会让前端拿到 null，严格判断就出错。
//
// 老师账号不受顺序解锁限制：老师要能随便点开任何一关试做、验题，
// 否则自己出的题还得先一关关打过去才能看。role 子查询跟 $1 无关外层，
// 是 uncorrelated 子查询，规划器只会求值一次，不影响列表性能。
const globalUnlock = require('../../lib/global-unlock');

const UNLOCKED_EXPR = `COALESCE((
  (SELECT u.role FROM users u WHERE u.id = $1) = 'teacher'
  OR l.is_drill
  OR l.unlock_after_level_id IS NULL
  OR prev.status = 'passed'
  OR up.teacher_unlocked
  -- 全站限时解锁：老师在后台开了一周，所有学生都能直接进
  OR ${globalUnlock.SQL}
), FALSE)`;

/**
 * 金线回廊：这个学生在这一关的全部提交（只查自己）。
 * 只取 judged 的记录；倒序拿最近 40 条，够算「几次过、第一次 AC 写了什么」。
 */
async function historyFor(userId, slug) {
  const { rows } = await query(
    `SELECT s.id,
            s.verdict,
            s.passed_tests   AS "passedTests",
            s.total_tests    AS "totalTests",
            s.created_at     AS "createdAt",
            s.source_code    AS "sourceCode"
       FROM submissions s
       JOIN levels l ON l.id = s.level_id
      WHERE s.user_id = $1 AND l.slug = $2 AND s.status = 'judged'
      ORDER BY s.created_at DESC
      LIMIT 40`,
    [userId, slug],
  );
  if (!rows.length) {
    return { attempts: 0, ac: 0, firstAcAt: null, firstAcCode: null, bestPassed: 0, recent: [] };
  }
  const acs = rows.filter((r) => r.verdict === 'AC');
  const firstAc = acs.length ? acs[acs.length - 1] : null;
  const recent = rows.slice(0, 10).map((r) => ({
    id: r.id,
    verdict: r.verdict,
    passedTests: Number(r.passedTests) || 0,
    totalTests: Number(r.totalTests) || 0,
    createdAt: r.createdAt,
    codeLen: String(r.sourceCode || '').length,
    sourceCode: r.sourceCode || '',
  }));
  return {
    attempts: rows.length,
    ac: acs.length,
    firstAcAt: firstAc ? firstAc.createdAt : null,
    firstAcCode: firstAc ? firstAc.sourceCode : null,
    bestPassed: rows.reduce((m, r) => Math.max(m, r.passedTests || 0), 0),
    lastVerdict: rows[0].verdict,
    recent,
  };
}

module.exports = {
  historyFor,
  async listForUser(userId, track = 'main', subject = null) {
    const hasSubject = subject === 'cpp' || subject === 'python' || subject === 'scratch';
    const params = hasSubject ? [userId, track, subject] : [userId, track];
    const subjectClause = hasSubject
      ? (subject === 'python'
        ? "AND (l.subject = $3 OR 'python' = ANY(l.allowed_languages))"
        : 'AND l.subject = $3')
      : '';
    const { rows } = await query(
      `SELECT l.slug,
              l.order_index       AS "orderIndex",
              l.title,
              l.section,
              l.topic,
              l.difficulty,
              l.track,
              l.subject,
              l.problem_type      AS "problemType",
              l.allowed_languages AS "allowedLanguages",
              l.grade,
              l.exam_session      AS "examSession",
              l.source_name       AS "sourceName",
              (SELECT COUNT(*)::int
                 FROM test_cases t
                WHERE t.level_id = l.id AND t.is_enabled = TRUE AND t.visibility <> 'example')          AS "testCount",
              ${UNLOCKED_EXPR}                                            AS unlocked,
              COALESCE(up.status, 'not_started')                          AS "progressStatus",
              up.best_verdict                                             AS "bestVerdict",
              COALESCE((SELECT MAX(h.hint_level) FROM level_hints h
                         WHERE h.level_id = l.id), 0)                     AS "hintMax",
              COALESCE(hu.max_hint_level, 0)                              AS "hintOpened"
         FROM levels l
         LEFT JOIN user_progress up   ON up.level_id = l.id   AND up.user_id = $1
         LEFT JOIN user_progress prev ON prev.level_id = l.unlock_after_level_id AND prev.user_id = $1
         LEFT JOIN hint_usage hu      ON hu.level_id = l.id   AND hu.user_id = $1
        WHERE l.is_published = TRUE AND l.part_no = 1 AND l.is_drill = FALSE
          AND l.track = $2                                                   -- main=闯关地图，gesp=考级题库
          ${subjectClause}
        ORDER BY l.order_index`,
      params,
    );
    return rows;
  },

  async detailForUser(userId, slug) {
    const { rows } = await query(
      `SELECT l.id,
              l.slug,
              l.order_index            AS "orderIndex",
              l.title,
              l.section,
              l.topic,
              l.difficulty,
              l.part_no                AS "partNo",
              l.is_drill               AS "isDrill",
              l.parent_level_id        AS "parentLevelId",
              l.statement_md           AS "statementMd",
              l.input_format_md        AS "inputFormatMd",
              l.output_format_md       AS "outputFormatMd",
              l.starter_code           AS "starterCode",
              l.reference_code         AS "referenceCode",
              l.solution_md            AS "solutionMd",
              l.source_name            AS "sourceName",
              l.source_url             AS "sourceUrl",
              l.track,
              l.subject,
              l.problem_type           AS "problemType",
              l.allowed_languages      AS "allowedLanguages",
              l.grade,
              l.exam_session           AS "examSession",
              l.display_time_limit_ms  AS "displayTimeLimitMs",
              l.memory_limit_mb        AS "memoryLimitMb",
              -- 详情页顶部要显示「N 个测试点」，之前只有列表接口带这个字段，
              -- 结果详情页永远显示 0 点、进度条分母是「—」
              (SELECT COUNT(*)::int FROM test_cases t
                WHERE t.level_id = l.id AND t.is_enabled = TRUE AND t.visibility <> 'example')          AS "testCount",
              COALESCE((SELECT MAX(h.hint_level) FROM level_hints h
                         WHERE h.level_id = l.id), 0)                     AS "hintMax",
              COALESCE(hu.max_hint_level, 0)                              AS "hintOpened",
              ${UNLOCKED_EXPR}                                            AS unlocked
         FROM levels l
         LEFT JOIN user_progress up   ON up.level_id = l.id AND up.user_id = $1
         LEFT JOIN user_progress prev ON prev.level_id = l.unlock_after_level_id AND prev.user_id = $1
         LEFT JOIN hint_usage hu      ON hu.level_id = l.id AND hu.user_id = $1
        WHERE l.slug = $2 AND l.is_published = TRUE`,
      [userId, slug],
    );
    return rows[0] || null;
  },


  /**
   * 关内多题：给定关内任意一题，返回同一关的全部题目（主关 + 第二/三/四题）。
   * 地图只挂主关；学生进关后靠这个接口渲染两个标签。
   */
  async partsForLevel(levelId, userId) {
    const { rows } = await query(
      `SELECT l.id, l.slug, l.order_index AS "orderIndex", l.title,
              l.part_no AS "partNo",
              l.difficulty,
              COALESCE(up.status, 'not_started') AS "progressStatus",
              up.best_verdict AS "bestVerdict",
              ${UNLOCKED_EXPR} AS unlocked,
              (SELECT COUNT(*)::int FROM test_cases t
                WHERE t.level_id = l.id AND t.is_enabled = TRUE AND t.visibility <> 'example') AS "testCount"
         FROM levels l
         LEFT JOIN user_progress up   ON up.level_id = l.id AND up.user_id = $1
         LEFT JOIN user_progress prev ON prev.level_id = l.unlock_after_level_id AND prev.user_id = $1
        WHERE l.is_published = TRUE
          AND (
            l.id = $2
            -- 自己是主关时，父关为 NULL，退化成「自己」；自己是关内题时，取主关
            OR l.id = (SELECT parent_level_id FROM levels WHERE id = $2)
            -- 同一关下的所有题：从主关进来时列出全部子题，从任意关内题进来时也要列全
            OR l.parent_level_id = COALESCE(
                 (SELECT parent_level_id FROM levels WHERE id = $2), $2)
          )
        ORDER BY l.part_no ASC`,
      [userId, levelId],
    );
    return rows;
  },

  // 只取样例：hidden 测试点绝不能出现在任何响应里
  async samplesForLevel(levelId) {
    const { rows } = await query(
      `SELECT seq, name, stdin, expected_stdout AS "expectedStdout", compare_mode AS "compareMode"
         FROM test_cases
        WHERE level_id = $1 AND visibility IN ('sample', 'example') AND is_enabled = TRUE
        ORDER BY CASE visibility WHEN 'sample' THEN 0 ELSE 1 END, seq`,
      [levelId],
    );
    return rows;
  },

  async hintsForLevel(levelId, upToLevel = 0) {
    const { rows } = await query(
      `SELECT hint_level AS level, content_md AS "contentMd"
         FROM level_hints
        WHERE level_id = $1 AND hint_level <= $2
        ORDER BY hint_level`,
      [levelId, upToLevel],
    );
    return rows;
  },

  // 取某一级提示：既要判断「有没有」这一级，也要把内容返回给刚点开的学生
  async hintContent(levelId, level) {
    const { rows } = await query(
      `SELECT hint_level AS level, content_md AS "contentMd"
         FROM level_hints
        WHERE level_id = $1 AND hint_level = $2`,
      [levelId, level],
    );
    return rows[0] || null;
  },

  async maxHintLevel(levelId) {
    const { rows } = await query(
      'SELECT COALESCE(MAX(hint_level), 0)::int AS max FROM level_hints WHERE level_id = $1',
      [levelId],
    );
    return rows[0] ? rows[0].max : 0;
  },

  async resourcesForLevel(levelId) {
    const { rows } = await query(
      `SELECT seq, kind, title, url, note
         FROM level_resources
        WHERE level_id = $1
        ORDER BY seq`,
      [levelId],
    );
    return rows;
  },

  /**
   * 记一次提示开启。GREATEST 保证回退：学生先看了 3 级再翻回 1 级看，
   * 分布报表里仍然记 3，不会被自己改小。
   */
  async recordHint(userId, levelId, level) {
    const { rows } = await query(
      `INSERT INTO hint_usage (user_id, level_id, max_hint_level)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, level_id) DO UPDATE
         SET max_hint_level = GREATEST(hint_usage.max_hint_level, EXCLUDED.max_hint_level)
       RETURNING max_hint_level AS "maxHintLevel"`,
      [userId, levelId, level],
    );
    return rows[0] ? rows[0].maxHintLevel : level;
  },

  /** 上次「通过」的那份代码（best_submission_id 由判题通过时写入） */
  async bestCodeForUser(userId, levelId) {
    const { rows } = await query(
      `SELECT s.id, s.source_code AS "sourceCode", s.created_at AS "createdAt"
         FROM user_progress up
         JOIN submissions s ON s.id = up.best_submission_id
        WHERE up.user_id = $1 AND up.level_id = $2 AND up.status = 'passed'`,
      [userId, levelId],
    );
    return rows[0] || null;
  },
};
