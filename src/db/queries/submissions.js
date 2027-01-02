'use strict';

/**
 * 【判题引擎部 · judge】submissions 查询
 *
 * 契约：
 *   create({ userId, levelId, sourceCode, codeBytes, clientToken, totalTests }) -> Row
 *   findById(id) -> Row | null
 *   findByIdForUser(id, userId) -> Row | null
 *   findLatestByClientToken(userId, clientToken) -> Row | null
 *   markRunning(id)
 *   heartbeat(id)
 *   finish(id, { verdict, passedTests, totalTests, compileOutput, errorMessage })
 *   results(id) -> Row[]
 *   addResult({ submissionId, seq, testCaseId, visibility, verdict, timeMs, stdout, stderr })
 *   failOrphaned() -> number
 *
 * 本部门额外需要的（判题流水线自己用）：
 *   findForJudge(id)                      取源码 + 关卡时限（唯一会读 source_code 的地方）
 *   testsForLevel(levelId)                测试点，sample→public→hidden
 *   findLevelBySlugForUser(userId, slug)  提交前的解锁校验
 *   countTests(levelId)                   启用中的测试点数量
 *   resetForRetry(id, userId)             重测前清空旧结果
 *   markFailed(id, message)               基础设施失败兜底
 *   failStale(seconds, excludeIds)        看门狗
 *
 * 两条铁律：
 *   - 绝不 SELECT *：会把 source_code 一起拉出来，10 份 60KB 代码就是 600KB 内存
 *   - 全部参数化：任何一个字符串拼接都可能是注入
 */

const { query, tx } = require('../pool');
const globalUnlock = require('../../lib/global-unlock');

// 对外可见的提交字段（不含 source_code）
const SUMMARY = `
  id,
  user_id       AS "userId",
  level_id      AS "levelId",
  client_token  AS "clientToken",
  code_bytes    AS "codeBytes",
  language,
  status,
  verdict,
  passed_tests  AS "passedTests",
  total_tests   AS "totalTests",
  compile_output AS "compileOutput",
  error_message AS "errorMessage",
  created_at    AS "createdAt",
  started_at    AS "startedAt",
  finished_at   AS "finishedAt",
  heartbeat_at  AS "heartbeatAt",
  points_gained   AS "pointsGained",
  voucher_granted AS "voucherGranted"
`;

// 超时/中断后用户能看到的中文原因，统一放这里，避免各处文案不一致
const ORPHAN_MESSAGE = '评测服务重启导致本次评测中断，代码已保留';
const STALE_MESSAGE = '评测超时没有心跳了，本次评测已中止，可以点「重新评测」';

module.exports = {
  async create({ userId, levelId, sourceCode, codeBytes, clientToken, totalTests, language = 'cpp' }) {
    const safeLang = language === 'python' ? 'python' : 'cpp';
    const { rows } = await query(
      `INSERT INTO submissions
         (user_id, level_id, source_code, code_bytes, client_token, status, total_tests, language)
       VALUES ($1, $2, $3, $4, $5, 'queued', $6, $7)
       RETURNING ${SUMMARY}`,
      [userId, levelId, sourceCode, codeBytes, clientToken || null, totalTests || 0, safeLang],
    );
    return rows[0];
  },

  async findById(id) {
    const { rows } = await query(
      `SELECT ${SUMMARY} FROM submissions WHERE id = $1`,
      [id],
    );
    return rows[0] || null;
  },

  /**
   * 列出当前用户在指定关卡的所有提交记录（含源码与最大测试点耗时），
   * 严格按 user_id = $1 隔离，绝不越权返回他人代码。
   */
  async listForUserLevel(userId, levelId, limit = 50) {
    const lim = Math.min(100, Math.max(1, Number(limit) || 50));
    const { rows } = await query(
      `SELECT s.id,
              s.status,
              s.verdict,
              s.passed_tests   AS "passedTests",
              s.total_tests    AS "totalTests",
              s.code_bytes     AS "codeBytes",
              s.language,
              s.compile_output AS "compileOutput",
              s.error_message  AS "errorMessage",
              s.source_code    AS "sourceCode",
              s.created_at     AS "createdAt",
              s.finished_at    AS "finishedAt",
              (
                SELECT MAX(sr.time_ms)
                FROM submission_results sr
                WHERE sr.submission_id = s.id
              ) AS "maxTimeMs"
       FROM submissions s
       WHERE s.user_id = $1 AND s.level_id = $2
       ORDER BY s.id DESC
       LIMIT $3`,
      [userId, levelId, lim],
    );
    return rows;
  },

  async findByIdForUser(id, userId) {
    const { rows } = await query(
      `SELECT ${SUMMARY} FROM submissions WHERE id = $1 AND user_id = $2`,
      [id, userId],
    );
    return rows[0] || null;
  },

  async findLatestByClientToken(userId, clientToken) {
    const { rows } = await query(
      `SELECT ${SUMMARY} FROM submissions
       WHERE user_id = $1 AND client_token = $2
       ORDER BY id DESC
       LIMIT 1`,
      [userId, clientToken],
    );
    return rows[0] || null;
  },

  // 评测入口。这里必须读 source_code，但只读一条，而且限定列。
  async findForJudge(id) {
    const { rows } = await query(
      `SELECT s.id,
              s.user_id             AS "userId",
              s.level_id            AS "levelId",
              s.status,
              s.language,
              s.source_code         AS "sourceCode",
              l.slug                AS "levelSlug",
              l.subject,
              l.exec_time_limit_ms  AS "execTimeLimitMs",
              l.memory_limit_mb     AS "memoryLimitMb"
       FROM submissions s
       JOIN levels l ON l.id = s.level_id
       WHERE s.id = $1`,
      [id],
    );
    return rows[0] || null;
  },

  // sample 先跑：学生最需要先看到示例对不对；hidden 最后跑，尽量短路省请求
  async testsForLevel(levelId) {
    const { rows } = await query(
      `SELECT id,
              seq,
              name,
              stdin,
              expected_stdout AS "expectedStdout",
              visibility,
              compare_mode    AS "compareMode"
       FROM test_cases
       WHERE level_id = $1 AND is_enabled = TRUE AND visibility <> 'example'
       ORDER BY CASE visibility
                  WHEN 'sample' THEN 0
                  WHEN 'public' THEN 1
                  ELSE 2
                END,
                seq`,
      [levelId],
    );
    return rows;
  },

  async countTests(levelId) {
    const { rows } = await query(
      `SELECT COUNT(*)::int AS count
       FROM test_cases
       WHERE level_id = $1 AND is_enabled = TRUE AND visibility <> 'example'`,
      [levelId],
    );
    return rows[0] ? rows[0].count : 0;
  },

  /**
   * 解锁判断一条 SQL 搞定，不在 JS 里循环查库：
   *   unlocked = 没有前置关
   *           OR 前置关已 passed
   *           OR 老师手动解锁了本关
   */
  async findLevelBySlugForUser(userId, slug) {
    const { rows } = await query(
      `SELECT l.id,
              l.slug,
              l.title,
              l.subject,
              l.allowed_languages                         AS "allowedLanguages",
              l.is_published                              AS "isPublished",
              l.exec_time_limit_ms                        AS "execTimeLimitMs",
              l.memory_limit_mb                           AS "memoryLimitMb",
              (
                l.unlock_after_level_id IS NULL
                OR EXISTS (
                  SELECT 1 FROM user_progress p
                  WHERE p.user_id = $1
                    AND p.level_id = l.unlock_after_level_id
                    AND p.status = 'passed'
                )
                OR EXISTS (
                  SELECT 1 FROM user_progress p2
                  WHERE p2.user_id = $1
                    AND p2.level_id = l.id
                    AND p2.teacher_unlocked = TRUE
                )
                -- 全站限时解锁期间，任何已发布关卡都能提交
                OR ${globalUnlock.SQL}
              ) AS unlocked
       FROM levels l
       WHERE l.slug = $2`,
      [userId, slug],
    );
    return rows[0] || null;
  },

  async markRunning(id) {
    await query(
      `UPDATE submissions
       SET status = 'running',
           started_at = now(),
           finished_at = NULL,
           heartbeat_at = now(),
           verdict = NULL,
           passed_tests = 0,
           compile_output = NULL,
           error_message = NULL
       WHERE id = $1 AND status IN ('queued', 'running')`,
      [id],
    );
  },

  async heartbeat(id) {
    await query(
      `UPDATE submissions
       SET heartbeat_at = now()
       WHERE id = $1 AND status = 'running'`,
      [id],
    );
  },

  /**
   * status 由 verdict 推导：IE 是「判题服务/基础设施出问题」，学生需要「重新评测」按钮，
   * 所以落 failed；其余（含 CE/WA/TLE）都是「代码问题」，落 judged。
   * WHERE status IN ('queued','running')：防止看门狗已标记 failed 后又被覆盖成 judged。
   */
  async finish(id, { verdict, passedTests, totalTests, compileOutput, errorMessage }) {
    const { rowCount } = await query(
      `UPDATE submissions
       SET status = CASE WHEN $2 = 'IE' THEN 'failed' ELSE 'judged' END,
           verdict = $2,
           passed_tests = $3,
           total_tests = COALESCE($4, total_tests),
           compile_output = $5,
           error_message = $6,
           finished_at = now(),
           heartbeat_at = now()
       WHERE id = $1 AND status IN ('queued', 'running')`,
      [
        id,
        verdict,
        passedTests || 0,
        totalTests == null ? null : totalTests,
        compileOutput || null,
        errorMessage || null,
      ],
    );
    return rowCount;
  },

  /** 记下这次提交实际发了多少分 / 有没有发券：结果页用它弹横幅 */
  async recordRewards(id, pointsGained, voucherGranted) {
    await query(
      `UPDATE submissions
          SET points_gained = $2,
              voucher_granted = $3
        WHERE id = $1`,
      [id, Math.max(0, Number(pointsGained) || 0), Boolean(voucherGranted)],
    );
  },

  async results(id, { includeHidden = false } = {}) {
    const showHidden = includeHidden === true;
    const { rows } = await query(
      `SELECT sr.seq,
              sr.test_case_id AS "testCaseId",
              sr.visibility,
              sr.verdict,
              sr.time_ms      AS "timeMs",
              CASE WHEN $2::boolean OR sr.visibility <> 'hidden' THEN sr.stdout_excerpt ELSE NULL END AS "stdout",
              CASE WHEN $2::boolean OR sr.visibility <> 'hidden' THEN sr.stderr_excerpt ELSE NULL END AS "stderr",
              -- 学生端严格屏蔽 hidden 点数据；教师端允许查看全部隐藏测试点输入输出与实际运行结果。
              CASE WHEN $2::boolean OR sr.visibility <> 'hidden' THEN tc.stdin ELSE NULL END AS "stdin",
              CASE WHEN $2::boolean OR sr.visibility <> 'hidden' THEN tc.expected_stdout ELSE NULL END AS "expectedStdout"
         FROM submission_results sr
    LEFT JOIN test_cases tc ON tc.id = sr.test_case_id
        WHERE sr.submission_id = $1
        ORDER BY sr.seq`,
      [id, showHidden],
    );
    return rows;
  },

  async addResult({ submissionId, seq, testCaseId, visibility, verdict, timeMs, stdout, stderr }) {
    await query(
      `INSERT INTO submission_results
         (submission_id, seq, test_case_id, visibility, verdict, time_ms, stdout_excerpt, stderr_excerpt)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (submission_id, seq) DO UPDATE
       SET verdict        = EXCLUDED.verdict,
           time_ms        = EXCLUDED.time_ms,
           stdout_excerpt = EXCLUDED.stdout_excerpt,
           stderr_excerpt = EXCLUDED.stderr_excerpt`,
      [submissionId, seq, testCaseId, visibility, verdict, timeMs, stdout, stderr],
    );
  },

  // 重启后的孤儿：不改 verdict 以外的东西，代码必须保留
  async failOrphaned() {
    const { rowCount } = await query(
      `UPDATE submissions
       SET status = 'failed',
           verdict = 'IE',
           error_message = $1,
           finished_at = now()
       WHERE status IN ('queued', 'running')`,
      [ORPHAN_MESSAGE],
    );
    return rowCount || 0;
  },

  /**
   * 看门狗：只处理「正在跑但心跳停了」的。
   * excludeIds 是本进程真实在跑的 id —— 进程内队列自己知道谁活着，
   * 不能因为一次长编译没来得及刷心跳就把它误杀。
   */
  async failStale(seconds, excludeIds = []) {
    const { rowCount } = await query(
      `UPDATE submissions
       SET status = 'failed',
           verdict = 'IE',
           error_message = $3,
           finished_at = now()
       WHERE status = 'running'
         AND COALESCE(heartbeat_at, started_at, created_at) < now() - make_interval(secs => $1::int)
         AND NOT (id = ANY($2::bigint[]))`,
      [seconds, excludeIds, STALE_MESSAGE],
    );
    return rowCount || 0;
  },

  /**
   * 找出「排队中但一直没人捡」的提交。
   *
   * 进程重启会让内存队列清空，而 INSERT 已经写进库了 —— 这些行永远停在 queued，
   * 前端就一直转圈（学生说的「评测卡着不动」多半是这种）。
   * 看门狗拿到这批 id 直接重新入队，几秒内就能判完，不用等学生刷新。
   *
   * excludeIds：本进程队列里已经有的，别重复入队。
   */
  async findStuckQueued(seconds, excludeIds = []) {
    const { rows } = await query(
      `SELECT id FROM submissions
        WHERE status = 'queued'
          AND created_at < now() - make_interval(secs => $1::int)
          AND NOT (id = ANY($2::bigint[]))
        ORDER BY id
        LIMIT 20`,
      [seconds, excludeIds],
    );
    return rows.map((r) => Number(r.id));
  },

  async markFailed(id, message) {
    const { rowCount } = await query(
      `UPDATE submissions
       SET status = 'failed',
           verdict = 'IE',
           error_message = $2,
           finished_at = now()
       WHERE id = $1 AND status IN ('queued', 'running')`,
      [id, message],
    );
    return rowCount;
  },

  /**
   * 重测：清掉上一轮的逐点结果，把提交退回 queued。
   * 放在一个事务里，避免「结果删了但状态没退」导致前端看到已判但没明细。
   */
  async resetForRetry(id, userId) {
    return tx(async (client) => {
      const { rows } = await client.query(
        `UPDATE submissions
         SET status = 'queued',
             verdict = NULL,
             passed_tests = 0,
             compile_output = NULL,
             error_message = NULL,
             started_at = NULL,
             finished_at = NULL,
             heartbeat_at = NULL
         WHERE id = $1 AND user_id = $2 AND status = 'failed'
         RETURNING id, level_id AS "levelId", total_tests AS "totalTests"`,
        [id, userId],
      );
      if (rows.length === 0) return null;
      await client.query('DELETE FROM submission_results WHERE submission_id = $1', [id]);
      return rows[0];
    });
  },

  /** 教师后台：单条提交的完整源码 + 学生/题号/报错/逐点结果（只给老师用） */
  async findCodeForAdmin(id, teacherId) {
    const { rows } = await query(
      `SELECT s.id, s.source_code AS "sourceCode", s.created_at AS "createdAt",
              s.verdict, s.status,
              s.passed_tests AS "passedTests", s.total_tests AS "totalTests",
              s.compile_output AS "compileOutput", s.error_message AS "errorMessage",
              u.id AS "userId", u.username, u.display_name AS "displayName", u.cohort,
              l.order_index AS "levelNo", l.title AS "levelTitle", l.slug AS "levelSlug"
         FROM submissions s
         JOIN users u ON u.id = s.user_id
         JOIN levels l ON l.id = s.level_id
        WHERE s.id = $1 AND u.teacher_id = $2`,
      [id, teacherId],
    );
    const sub = rows[0];
    if (!sub) return null;
    if (sub.compileOutput) {
      sub.compileOutput = String(sub.compileOutput).replace(/\/tmp\/cq-judge\/[a-f0-9]+\//gi, '');
    }
    const { rows: resRows } = await query(
      `SELECT seq, visibility, verdict, time_ms AS "timeMs"
         FROM submission_results
        WHERE submission_id = $1
        ORDER BY seq ASC`,
      [id],
    );
    return { ...sub, results: resRows };
  },
};

module.exports.ORPHAN_MESSAGE = ORPHAN_MESSAGE;
