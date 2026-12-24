'use strict';

/**
 * 【教师后台部 · ops】管理路由
 *
 * 全部要求零命令行 —— 老师只会点按钮，任何一步让他「打开终端敲命令」都是产品缺陷。
 *
 *   GET  /admin/overview                       三张报表：学生进度 / 关卡难度 / 提示分布
 *   GET  /admin/status                         队列状态（给状态灯用）
 *   POST /admin/users/bulk-create              批量建号（按人数 / 粘贴名单）
 *   POST /admin/users/:id/reset-password       重置密码，返回新密码让老师念给学生
 *   POST /admin/users/:id/unlock-level         手动解锁某一关
 *   POST /admin/users/:id/archive              归档单个学生
 *   POST /admin/archive-semester               整届归档
 *   GET  /admin/export.csv                     导出成绩（UTF-8 BOM，Excel 直接打开不乱码）
 *
 * 为什么 BOM 必须加：Excel 打开不带 BOM 的 UTF-8 CSV 会用 GBK 解码，
 * 「张三」变成「å¼ ä¸‰」，老师会认为是系统坏了。
 */

const express = require('express');
const crypto = require('node:crypto');
const config = require('../config');

const { requireTeacher } = require('../middleware/auth');
const { badRequest, forbidden, notFound, conflict } = require('../middleware/errors');
const { query } = require('../db/pool');
const users = require('../db/queries/users');
const sessions = require('../db/queries/sessions');
const { clearUserSessions, invalidateUserCache } = require('../middleware/session');
const { reset } = require('../middleware/rateLimit');
const progress = require('../db/queries/progress');
const submissions = require('../db/queries/submissions');
const points = require('../db/queries/points');
const queue = require('../judge/queue');
const { hashPassword, generatePassword } = require('../lib/password');
const globalUnlock = require('../lib/global-unlock');
const catalog = require('../lib/custom-catalog');

const router = express.Router();

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 只保护 /admin 前缀：这个 router 挂在 /api 上，
// 如果用 router.use() 兜底会把学生接口也一起拦掉。
router.use('/admin', requireTeacher);

const USERNAME_RE = /^[A-Za-z0-9_-]{2,20}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const MIN_PASSWORD_LEN = 6;
const MAX_PASSWORD_LEN = 200;
const MAX_BULK = 200;
const MAX_COHORT_LEN = 32;
// 「掉队」的产品口径：7 天没有任何登录 / 提交动作
const AT_RISK_MS = 7 * 24 * 60 * 60 * 1000;

function parseId(raw) {
  if (!/^\d{1,18}$/.test(String(raw || ''))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * 多老师隔离的唯一入口：只允许操作「自己名下」的学生。
 * 学生不存在、是老师账号、或属于别的老师 —— 一律 404，
 * 不告诉对方「这个号存在但你不能看」，避免靠编号探别人的学生。
 */
async function findOwnStudent(req, id) {
  const user = await users.findById(id);
  if (!user || user.role !== 'student'
    || Number(user.teacher_id) !== Number(req.user.id)) {
    throw notFound('找不到这个学生');
  }
  return user;
}

/** 班级归属校验：返回班级行，不属于当前老师就 404 */
async function findOwnClass(req, id) {
  const { rows } = await query(
    'SELECT id, name, teacher_id FROM classes WHERE id = $1',
    [id],
  );
  const row = rows[0];
  if (!row || Number(row.teacher_id) !== Number(req.user.id)) {
    throw notFound('找不到这个班级');
  }
  return row;
}

function text(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function intIn(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  if (n < min || n > max) return null;
  return n;
}

/**
 * CSV 单元格。两条规矩：
 *   1. 含逗号 / 引号 / 换行就整体加引号，内部引号翻倍
 *   2. 以 = + - @ 开头的值前面垫一个 '，否则 Excel 会把它当公式执行
 *      （学生昵称完全可能是 "=1+1"，这是经典的 CSV 注入）
 */
function csvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(guarded)) return `"${guarded.replace(/"/g, '""')}"`;
  return guarded;
}

function csvLine(cells) {
  return cells.map(csvCell).join(',');
}

// 服务器跑在 UTC，老师看的是北京时间；固定 +8 比依赖 ICU 时区数据稳
function fmtTime(value) {
  if (!value) return '';
  const t = new Date(value);
  if (Number.isNaN(t.getTime())) return '';
  const u = new Date(t.getTime() + 8 * 60 * 60 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${u.getUTCFullYear()}-${p(u.getUTCMonth() + 1)}-${p(u.getUTCDate())} ${p(u.getUTCHours())}:${p(u.getUTCMinutes())}`;
}

// ---------- 特殊奖励兑现 ----------
// 学生用积分换了签名/合照/零食，得有人在课间真的给。这里给老师一张清单：
// 谁换了什么、什么时候换的、兑现了没有。

router.get('/admin/special-redemptions', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT e.id, e.ref, e.points, e.created_at AS "createdAt", e.redeemed_at AS "redeemedAt",
            u.id AS "userId", u.display_name AS "displayName", u.username, u.cohort
       FROM point_events e
       JOIN users u ON u.id = e.user_id
      WHERE e.kind = 'buy' AND e.ref LIKE 'special:%'
        AND u.teacher_id = $1 AND u.deleted_at IS NULL
      ORDER BY (e.redeemed_at IS NULL) DESC, e.created_at DESC
      LIMIT 200`,
    [req.user.id],
  );
  const items = rows.map((r) => {
    const id = String(r.ref).split(':')[1];
    const item = catalog.specialById(id);
    return {
      id: String(r.id),
      userId: String(r.userId),
      displayName: r.displayName,
      username: r.username,
      cohort: r.cohort,
      itemId: id,
      itemName: item ? item.name : id,
      price: r.points < 0 ? -r.points : r.points,
      createdAt: r.createdAt,
      redeemedAt: r.redeemedAt,
    };
  });
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({ items, pending: items.filter((x) => !x.redeemedAt).length });
}));

router.post('/admin/special-redemptions/:id/redeem', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw badRequest('记录编号不对');
  const { rows } = await query(
    `UPDATE point_events e
        SET redeemed_at = now(), redeemed_by = $2
       FROM users u
      WHERE e.id = $1 AND u.id = e.user_id AND u.teacher_id = $2
        AND e.kind = 'buy' AND e.ref LIKE 'special:%' AND e.redeemed_at IS NULL
      RETURNING e.id`,
    [id, req.user.id],
  );
  if (!rows.length) throw notFound('这条记录不存在，不属于您的班级，或已经兑现过了');
  return res.status(200).json({ ok: true, id: String(id) });
}));

// ---------- 全站限时解锁 ----------
// 集训周/开学前，老师要让所有人先把所有关摸一遍。存一个截止时间，
// 到点自动失效；不逐人写 teacher_unlocked，免得一周后还要一条条清。

router.get('/admin/unlock-all', wrap(async (req, res) => {
  const iso = await globalUnlock.until(req.user.id);
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({ until: iso, active: Boolean(iso && new Date(iso) > new Date()) });
}));

router.post('/admin/unlock-all', wrap(async (req, res) => {
  const body = req.body || {};
  if (body.off) {
    await globalUnlock.clear(req.user.id);
    return res.status(200).json({ ok: true, until: null, active: false });
  }
  const days = Math.min(60, Math.max(1, Math.round(Number(body.days) || 7)));
  const iso = await globalUnlock.setDays(days, req.user.id);
  return res.status(200).json({ ok: true, until: iso, active: true, days });
}));

// ---------- 报表 ----------

router.get('/admin/overview', wrap(async (req, res) => {
  const [students, levels, hints, todayRows] = await Promise.all([
    progress.classReport(req.user.id),
    progress.levelDifficultyReport(req.user.id),
    progress.hintReport(req.user.id),
    // 今天的卡点：只统计当前老师名下的学生。
    // 服务器跑 UTC，「今天」按北京时间算，否则早上 8 点前的提交会算到昨天。
    query(
      `SELECT COALESCE(s.verdict, 'other') AS verdict, COUNT(*)::int AS n
         FROM submissions s
         JOIN users u ON u.id = s.user_id
        WHERE u.role = 'student' AND u.teacher_id = $1
          AND s.created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai')
                               AT TIME ZONE 'Asia/Shanghai')
        GROUP BY COALESCE(s.verdict, 'other')`,
      [req.user.id],
    ),
  ]);

  const now = Date.now();
  const studentRows = students.map((s) => ({
    ...s,
    atRisk: s.lastActiveAt ? now - new Date(s.lastActiveAt).getTime() > AT_RISK_MS : false,
  }));

  // 今日提交：统计全部评测结果（含 RE / MLE / OLE / IE），同时保留三色条键位
  const today = { CE: 0, WA: 0, TLE: 0, AC: 0, RE: 0, MLE: 0, OLE: 0, IE: 0, other: 0, total: 0 };
  for (const row of todayRows.rows) {
    const v = String(row.verdict || 'other');
    const n = Number(row.n) || 0;
    if (Object.prototype.hasOwnProperty.call(today, v)) today[v] += n;
    else today.other += n;
    today.total += n;
  }

  // 「先看看谁没来」：未归档学生按最近活跃时间从旧到新取前 3。
  // 只回昵称和天数，不把学号 / 分数送到前端卡片上（投屏时会被全班看到）。
  const dayMs = 24 * 60 * 60 * 1000;
  const attention = studentRows
    .filter((s) => s.lastActiveAt)
    .slice()
    .sort((a, b) => new Date(a.lastActiveAt).getTime() - new Date(b.lastActiveAt).getTime())
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      displayName: s.displayName,
      days: Math.max(0, Math.floor((now - new Date(s.lastActiveAt).getTime()) / dayMs)),
    }));

  res.set('Cache-Control', 'no-store');
  res.status(200).json({
    students: studentRows,
    levels,
    hints,
    today,
    attention,
    generatedAt: new Date().toISOString(),
  });
}));

// 状态页第三盏灯（队列）。健康检查接口归平台基建部，不改它，这里只补缺的那一项。
/* ============================================================
   学习报告 · AI 评语
   300 字左右，主语是学生名字，覆盖代码运行 + 学习情况 + 下一步建议。
   评语基于统计快照生成并缓存（report_comments.stats_hash）：
   数据没变就复用，学生新交了代码才重新生成。
   没配模型 key 时降级为本地模板拼装（也带真实数字）。
   ============================================================ */
const REPORT_VERDICT_ZH = {
  AC: "通过", WA: "答案不对", TLE: "超时", MLE: "内存超限",
  RE: "运行出错", CE: "没编译过", OLE: "输出超限", IE: "评测失败", other: "未判完",
};

const REPORT_COMMENT_SYSTEM = `你是这所编程课的任课老师，正在给一名学生写学习评语，这段评语家长也会看到。

【硬要求】
1. 300 字左右（250 到 340 之间），一到两个自然段。
2. 主语始终用学生的名字，不用「该生」「这位同学」，也尽量少用「他」。
3. 内容必须覆盖三块，按顺序自然衔接，不要分点罗列：
   代码运行情况：提交了多少次、通过多少次、最常见的是哪一类错误、这一类错误通常说明什么；
   学习情况：过了几关共几关、哪个模块走得快哪个还没开张、解锁提示的情况说明独立思考还是需要帮扶；
   一个具体的下一步建议：具体到某个模块或某类错误，不许写「继续努力」「再接再厉」这种空话。
4. 引用真实数字，比如「52 关里过了 3 关」「17 次提交里 2 次通过」。
5. 语气温和、真实、具体。同一关交了三四次才过，这是值得肯定的过程，不是缺点。
6. 不用 markdown 标题、列表、加粗，就是两个自然段。`;

function reportVerdictLine(counts) {
  const parts = Object.entries(counts)
    .filter(([k]) => k !== "AC")
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${REPORT_VERDICT_ZH[k] || k} ${v} 次`);
  return parts.length ? parts.join("、") : "没有留下明显错误";
}

function reportDigest(data, counts) {
  const { student, totals, sections } = data;
  const rate = totals.submitCount > 0 ? Math.round((100 * totals.acCount) / totals.submitCount) : 0;
  const secs = sections.map((s) => `${s.section} 过 ${s.passed}/${s.total}`).join("，");
  return [
    `学生：${student.displayName}（学号 ${student.username}${student.cohort ? "，" + student.cohort : ""}）`,
    `进度：全部 ${totals.totalLevels} 关，已过 ${totals.passedCount} 关。`,
    `提交：共 ${totals.submitCount} 次，通过 ${totals.acCount} 次（AC 率 ${rate}%）。`,
    `错误分布：${reportVerdictLine(counts)}。`,
    `提示：${totals.hintLevelsUsed} 个关卡解锁过提示，累计用到第 ${totals.hintLevelSum} 级。`,
    `模块进度：${secs}。`,
    `注册：${String(student.createdAt).slice(0, 10)}；最近登录：${student.lastLoginAt ? String(student.lastLoginAt).slice(0, 10) : "未记录"}。`,
  ].join("\n");
}

/** 没配模型 key 时的本地模板——同样 300 字上下、主语名字、引用真实数字 */
function reportLocalComment(data, counts) {
  const { student, totals, sections } = data;
  const name = student.displayName;
  const rate = totals.submitCount > 0 ? Math.round((100 * totals.acCount) / totals.submitCount) : 0;
  const topErr = Object.entries(counts).filter(([k]) => k !== "AC").sort((a, b) => b[1] - a[1])[0];
  const topErrText = topErr ? `${REPORT_VERDICT_ZH[topErr[0]] || topErr[0]}出现了 ${topErr[1]} 次` : "没有留下明显错误";
  const errHint = topErr && topErr[0] === "CE" ? "多半是语法还没熟练，写完先自己读一遍报错"
    : topErr && topErr[0] === "WA" ? "程序能跑但结果不对，多半是边界和输出格式，交之前先拿样例走一遍"
    : topErr && (topErr[0] === "TLE" || topErr[0] === "RE") ? "程序常常跑不完或中途出错，循环条件和数组范围要再多看一眼"
    : "整体运行稳定";
  const notStarted = sections.find((s) => s.passed === 0);
  const hintWord = totals.hintLevelsUsed === 0
    ? `${name}到目前为止没有解锁过任何提示，每一关都是自己啃下来的，这份独立思考很珍贵`
    : `${name}在 ${totals.hintLevelsUsed} 个关卡里用了解提示，多数时候还能自己走到答案`;
  return [
    `${name}这段时间在闯关站里一共提交了 ${totals.submitCount} 次代码，${totals.totalLevels} 关里过了 ${totals.passedCount} 关，通过率 ${rate}%。${errHint ? "从运行记录看，" + topErrText + "，" + errHint + "。" : ""}`,
    `${hintWord}。${notStarted ? "「" + notStarted.section + "」这个模块还没有开张，是下一步最值得去的地方。" : "各模块都有进展，节奏是健康的。"}接下来建议${notStarted ? "从「" + notStarted.section + "」的第一关走起" : "把做过的关里的错题重新写一遍"}，写完拿样例在纸上验一遍再交，通过率会明显不一样。`,
  ].join("");
}

async function reportAskModel(digest) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${config.tutorApiBase}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.tutorApiKey}` },
      body: JSON.stringify({
        model: config.tutorModel,
        messages: [
          { role: "system", content: REPORT_COMMENT_SYSTEM },
          { role: "user", content: "这是学生的学习数据，请写评语：\n\n" + digest },
        ],
        temperature: 0.6,
        max_tokens: 800,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`模型返回 ${res.status}`);
    const out = await res.json();
    return String(out && out.choices && out.choices[0] && out.choices[0].message
      ? out.choices[0].message.content : "").trim();
  } finally {
    clearTimeout(timer);
  }
}

async function reportGenerateComment(data, counts) {
  if (!config.tutorApiKey) return { content: reportLocalComment(data, counts), source: "local" };
  const digest = reportDigest(data, counts);
  let text = "";
  for (let i = 0; i < 2; i += 1) {
    try {
      text = await reportAskModel(digest);
      if (text.length >= 150) break;   // 太短就再要一次
    } catch (e) {
      if (i === 1) return { content: reportLocalComment(data, counts), source: "local" };
    }
  }
  if (!text) return { content: reportLocalComment(data, counts), source: "local" };
  return { content: text, source: "ai" };
}

// 评语：先查缓存（统计指纹相同就复用），force 或指纹变了才重新生成
router.post('/admin/users/:id/report-comment', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: { code: 'BAD_ID', message: '学生编号不对' } });
  }
  await findOwnStudent(req, id);
  const force = Boolean(req.body && req.body.force);
  const data = await progress.studentReport(id);
  if (!data) return res.status(404).json({ error: { code: 'NOT_FOUND', message: '没有这个学生' } });

  const { rows: vRows } = await query(
    `SELECT COALESCE(verdict, 'other') AS v, COUNT(*)::int AS c
       FROM submissions WHERE user_id = $1 GROUP BY verdict`,
    [id],
  );
  const counts = {};
  vRows.forEach((r) => { counts[r.v] = r.c; });
  const hash = crypto.createHash('sha1')
    .update(JSON.stringify({ t: data.totals, s: data.sections, v: counts }))
    .digest('hex');

  if (!force) {
    const { rows } = await query(
      `SELECT content, source, created_at AS "createdAt" FROM report_comments
        WHERE user_id = $1 AND stats_hash = $2`,
      [id, hash],
    );
    if (rows[0]) return res.json({ ...rows[0], cached: true });
  }

  const { content, source } = await reportGenerateComment(data, counts);
  await query(
    `INSERT INTO report_comments (user_id, content, stats_hash, source)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE
        SET content = $2, stats_hash = $3, source = $4, created_at = now()`,
    [id, content, hash, source],
  );
  res.set('Cache-Control', 'no-store');
  return res.json({ content, source, cached: false, createdAt: new Date().toISOString() });
}));


router.get('/admin/users/:id/report', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: { code: 'BAD_ID', message: '学生编号不对' } });
  }
  await findOwnStudent(req, id);
  const data = await progress.studentReport(id);
  if (!data) return res.status(404).json({ error: { code: 'NOT_FOUND', message: '没有这个学生' } });
  res.set('Cache-Control', 'no-store');
  res.status(200).json(data);
}));

router.get('/admin/status', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ queue: queue.stats(), now: new Date().toISOString() });
});

// ---------- 批量建号 ----------

/**
 * 从 "学号 昵称" 的粘贴文本里抠出账号。
 * 空格 / 制表符 / 中英文逗号 / 顿号都能当分隔符 —— 老师从 Excel 复制出来的东西
 * 这些字符都可能有，不能只认一种。
 */
function parseRoster(raw) {
  const lines = String(raw || '').split(/\r?\n/);
  const entries = [];
  const skipped = [];
  const seen = new Set();

  lines.forEach((line, i) => {
    const lineNo = i + 1;
    const trimmed = line.trim();
    if (!trimmed) return;

    const tokens = trimmed.split(/[\s,，、\t]+/).filter(Boolean);
    const username = tokens[0];
    const displayName = tokens.slice(1).join(' ') || tokens[0];

    if (!USERNAME_RE.test(username)) {
      skipped.push({
        line: lineNo,
        username,
        reason: '学号只能用字母、数字、下划线或连字符，长度 2-20 位',
      });
      return;
    }
    if ([...displayName].length > 16) {
      skipped.push({ line: lineNo, username, reason: '昵称超过 16 个字，请先缩短' });
      return;
    }
    const key = username.toLowerCase();
    if (seen.has(key)) {
      skipped.push({ line: lineNo, username, reason: '名单里重复了同一个学号' });
      return;
    }
    seen.add(key);
    entries.push({ username, displayName, line: lineNo });
  });

  return { entries, skipped };
}

router.post('/admin/users/bulk-create', wrap(async (req, res) => {
  const body = req.body || {};
  const mode = body.mode === 'list' ? 'list' : body.mode === 'count' ? 'count' : null;
  if (!mode) throw badRequest('请先选择建号方式：按人数，或者粘贴名单');

  const cohort = text(body.cohort, 32) || null;
  if (cohort) {
    const hit = await query(
      'SELECT 1 FROM classes WHERE name = $1 AND teacher_id = $2',
      [cohort, req.user.id],
    );
    if (!hit.rows.length) throw badRequest('这个班级还没建，或者不属于你，请先在自己的「班级管理」里新建');
  }
  const skipped = [];
  let entries = [];

  if (mode === 'count') {
    const count = intIn(body.count, 1, MAX_BULK, null);
    if (count === null) throw badRequest(`一次最多建 ${MAX_BULK} 个账号，人数请填 1 到 ${MAX_BULK}`);

    const prefix = text(body.prefix, 10) || (cohort ? cohort.replace(/[^A-Za-z0-9]/g, '') : '') || 'stu';
    if (!/^[A-Za-z0-9_-]{1,10}$/.test(prefix)) {
      throw badRequest('账号前缀只能用英文字母、数字、下划线或连字符');
    }

    // 接着已有的最大编号往后排：老师补建 5 个人时得到 31-35，而不是撞上 01-05
    const { rows: existing } = await query(
      'SELECT username_lc FROM users WHERE username_lc LIKE $1',
      [`${prefix.toLowerCase()}%`],
    );
    const re = new RegExp(`^${prefix.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`);
    let next = 1;
    for (const row of existing) {
      const m = re.exec(row.username_lc);
      if (m) next = Math.max(next, Number.parseInt(m[1], 10) + 1);
    }

    for (let i = 0; i < count; i += 1) {
      const username = `${prefix}${String(next + i).padStart(2, '0')}`;
      entries.push({ username, displayName: username, line: null });
    }
  } else {
    const parsed = parseRoster(body.list);
    entries = parsed.entries;
    skipped.push(...parsed.skipped);
    if (entries.length === 0) {
      throw badRequest('名单里没有可用的账号。每行写「学号 昵称」，例如：20260101 张三');
    }
    if (entries.length > MAX_BULK) {
      throw badRequest(`一次最多建 ${MAX_BULK} 个账号，当前名单有 ${entries.length} 行`);
    }
  }

  // 统一初始密码：全班同一个密码，必须强制改，否则谁都能登别人的号
  const uniform = text(body.initialPassword, MAX_PASSWORD_LEN);
  if (uniform && uniform.length < MIN_PASSWORD_LEN) {
    throw badRequest(`初始密码至少 ${MIN_PASSWORD_LEN} 位`);
  }
  const mustChange = uniform.length > 0;

  // 逐个算哈希：scrypt 每次要 16MB 内存，Promise.all 40 个会直接把 Render 512MB 打爆
  const prepared = [];
  for (const entry of entries) {
    const password = uniform || generatePassword(8);
    // eslint-disable-next-line no-await-in-loop
    const passwordHash = await hashPassword(password);
    prepared.push({ ...entry, password, passwordHash });
  }

  const created = [];
  for (const p of prepared) {
    // eslint-disable-next-line no-await-in-loop
    const { rows } = await query(
      `INSERT INTO users (username, username_lc, password_hash, display_name, cohort, role, must_change_password, teacher_id)
       VALUES ($1, $2, $3, $4, $5, 'student', $6, $7)
       ON CONFLICT (username_lc) DO NOTHING
       RETURNING id`,
      [p.username, p.username.toLowerCase(), p.passwordHash, p.displayName, cohort, mustChange, req.user.id],
    );
    if (rows.length === 0) {
      skipped.push({
        line: p.line,
        username: p.username,
        reason: '这个学号已经存在（可能是上个学期建的），没有覆盖',
      });
      continue;
    }
    created.push({
      id: rows[0].id,
      username: p.username,
      displayName: p.displayName,
      password: p.password,
    });
  }

  res.status(201).json({
    created,
    skipped,
    cohort,
    mustChangePassword: mustChange,
  });
}));

// ---------- 单个学生的操作 ----------

router.post('/admin/users/:id/reset-password', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');

  const user = await findOwnStudent(req, id);

  const body = req.body || {};
  const supplied = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
  if (supplied && supplied.length < MIN_PASSWORD_LEN) {
    throw badRequest(`新密码至少 ${MIN_PASSWORD_LEN} 位`);
  }
  if (supplied.length > MAX_PASSWORD_LEN) throw badRequest('新密码太长了');

  // 不指定就生成一个好念的随机密码（去掉 0/O/1/l/I）
  const password = supplied || generatePassword(8);
  const hash = await hashPassword(password);

  // 老师亲自设的密码不强制再改：他当场就要念给学生用
  await query(
    'UPDATE users SET password_hash = $2, must_change_password = FALSE WHERE id = $1',
    [id, hash],
  );

  // 重置密码必须同时做三件事，否则老师以为「已经处理好了」，其实没有：
  //   1) 删库里的会话 —— 不然学生把密码告诉同桌后，同桌那个会话还能用满 7 天
  //   2) 清进程内会话缓存 —— 命中缓存时根本不查库，光删库是无效的
  //   3) 清登录失败计数 —— 他连错 5 次被锁 15 分钟的话，改了密码照样进不去
  await sessions.removeAllForUser(id);
  clearUserSessions(id);
  // 登录允许用学号或昵称，失败桶按「用户输入的字符串」记；两个 key 都要清
  reset('login-user-fail', String(user.username || '').toLowerCase());
  reset('login-user-fail', String(user.display_name || '').toLowerCase());

  res.status(200).json({ password, username: user.username, displayName: user.display_name });
}));

router.post('/admin/users/:id/unlock-level', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');

  const user = await findOwnStudent(req, id);

  const body = req.body || {};
  const slug = String(body.levelSlug || '');
  if (!SLUG_RE.test(slug)) throw badRequest('请选择要解锁的关卡');

  const { rows } = await query(
    'SELECT id, title FROM levels WHERE slug = $1 AND is_published = TRUE',
    [slug],
  );
  if (rows.length === 0) throw notFound('找不到这一关');

  // 只抬起 teacher_unlocked，不动 status：老师开锁不等于替他过关
  await query(
    `INSERT INTO user_progress (user_id, level_id, status, teacher_unlocked, updated_at)
     VALUES ($1, $2, 'attempted', TRUE, now())
     ON CONFLICT (user_id, level_id) DO UPDATE
       SET teacher_unlocked = TRUE, updated_at = now()`,
    [id, rows[0].id],
  );

  res.status(204).end();
}));

router.post('/admin/users/:id/archive', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');

  const user = await findOwnStudent(req, id);

  await users.archiveMany([id]);
  await sessions.removeAllForUser(id);
  clearUserSessions(id);
  invalidateUserCache(id);
  res.status(204).end();
}));

/* ---------------------------- 班级管理 ---------------------------- */

router.get('/admin/classes', wrap(async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.created_at AS "createdAt",
            (SELECT COUNT(*)::int FROM users u
              WHERE u.cohort = c.name AND u.role = 'student'
                AND u.teacher_id = $1 AND u.is_archived = FALSE AND u.deleted_at IS NULL) AS students
       FROM classes c
      WHERE c.teacher_id = $1
      ORDER BY c.name ASC`,
     [req.user.id],
  );
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ classes: rows });
}));

/**
 * 限时全解锁自定义：老师临时奖励某个学生，不扣积分。
 * body.days = 0 表示立即收回；上限 365 天，避免误填成十年。
 */
router.post('/admin/users/:id/custom-unlock', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw badRequest('只对学生开放');

  const days = Number((req.body || {}).days);
  if (!Number.isFinite(days) || days < 0 || days > 365) throw badRequest('天数要在 0 到 365 之间');

  const until = await points.setFullUnlock(id, days);
  res.status(200).json({
    ok: true,
    username: user.username,
    unlockUntil: until ? new Date(until).toISOString() : null,
  });
}));

/** 积分纠错：老师改错分/误奖励时，用这个入口留痕，别去改数据库 */
router.get('/admin/users/:id/points', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw badRequest('只对学生开放');
  const [balance, events] = await Promise.all([
    points.balanceOf(id),
    points.eventsOf(id),
  ]);
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ username: user.username, points: balance, events });
}));

router.post('/admin/users/:id/points/adjust', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw badRequest('只对学生开放');

  const body = req.body || {};
  const delta = Number(body.delta);
  const reason = String(body.reason || '').trim();
  if (!Number.isSafeInteger(delta) || delta === 0) throw badRequest('请填写非零整数分（负数表示扣分）');
  if (Math.abs(delta) > 10000) throw badRequest('一次最多调整 10000 分');
  if (reason.length < 2) throw badRequest('请写清楚调整原因，方便以后核对');

  const out = await points.adjust(id, delta, reason);
  if (!out) throw notFound('这个学生已经不在了');
  invalidateUserCache(id);
  res.status(200).json({ ok: true, username: user.username, points: out.points, reason: out.reason });
}));

router.post('/admin/users/:id/cohort', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw badRequest('只有学生需要分班');

  const name = String((req.body || {}).cohort || '').trim();
  if (name.length > MAX_COHORT_LEN) throw badRequest('班级名太长');
  if (name) {
    const hit = await query(
      'SELECT 1 FROM classes WHERE name = $1 AND teacher_id = $2',
      [name, req.user.id],
    );
    if (!hit.rows.length) throw badRequest('这个班级不存在，或者不属于你，请刷新后重试');
  }

  await query('UPDATE users SET cohort = $1 WHERE id = $2', [name || null, id]);
  invalidateUserCache(id);
  res.status(200).json({ ok: true, cohort: name || null });
}));

router.post('/admin/classes', wrap(async (req, res) => {
  const name = String((req.body || {}).name || '').trim().slice(0, MAX_COHORT_LEN);
  if (!name) throw badRequest('班级名不能为空');
  const dup = await query('SELECT 1 FROM classes WHERE name = $1', [name]);
  if (dup.rows.length) throw conflict('这个班级名已被占用，建议加上您的姓氏或学期前缀（如：张老师-2026春季班）');
  const { rows } = await query(
    `INSERT INTO classes (name, teacher_id) VALUES ($1, $2)
     RETURNING id, name, created_at AS "createdAt"`,
    [name, req.user.id],
  );
  res.status(201).json({ ...rows[0], students: 0 });
}));

router.post('/admin/classes/:id/delete', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个班级');
  const found = await findOwnClass(req, id);
  const name = found.name;

  // 只把「活跃（未归档且未进回收站）」的学生计入拦截口径，与 GET /admin/classes 保持一致
  const count = await query(
    `SELECT COUNT(*)::int AS n FROM users
      WHERE cohort = $1 AND role = 'student' AND teacher_id = $2
        AND is_archived = FALSE AND deleted_at IS NULL`,
    [name, req.user.id],
  );
  const n = count.rows[0].n;
  const detach = String((req.body || {}).detach || '') === '1';
  if (n > 0 && !detach) throw conflict('这个班还有 ' + n + ' 名学生，删除后他们会变成未分班');

  // 无论是否活跃，统一解除对该班级的引用（含归档/回收站记录），避免删班后出现悬空班名
  await query(
    "UPDATE users SET cohort = NULL WHERE cohort = $1 AND role = 'student' AND teacher_id = $2",
    [name, req.user.id],
  );
  await query('DELETE FROM classes WHERE id = $1', [id]);
  res.status(200).json({ deleted: true, detached: n });
}));

/** 删除前的影响面：老师必须在确认框里看到会清掉多少条记录 */
router.get('/admin/users/:id/impact', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw badRequest('只能删除学生账号');
  res.status(200).json({ username: user.username, impact: await users.impactOf(id) });
}));

/** 学号填错时改名，不必删号重建（删号会级联清空成绩） */
router.post('/admin/users/:id/rename', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw badRequest('只能改学生账号');

  const next = String((req.body || {}).username || '').trim();
  if (!USERNAME_RE.test(next)) throw badRequest('学号需为 2-20 位字母、数字、下划线或连字符');
  const lc = next.toLowerCase();
  if (lc !== user.username_lc) {
    const dup = await users.findByUsernameLc(lc);
    if (dup) throw conflict('这个学号已经被别人用了');
  }

  let updated;
  try {
    updated = await users.rename(id, next, lc);
  } catch (err) {
    if (err && err.code === '23505') throw conflict('这个学号已经被别人用了');
    throw err;
  }
  if (!updated) throw notFound('这个学生已经不在了');

  // req.user 里缓存的是旧学号，改完必须踢下线，否则 10 分钟内身份还是旧的
  await sessions.removeAllForUser(id);
  clearUserSessions(id);
  reset('login-user-fail', String(user.username || '').toLowerCase());
  reset('login-user-fail', lc);

  res.status(200).json({ ok: true, username: updated.username, displayName: updated.displayName });
}));

router.post('/admin/users/:id/delete', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');

  const user = await findOwnStudent(req, id);
  if (user.role !== 'student') throw forbidden('只能删除学生账号，老师账号不能删');
  if (req.user && req.user.id === id) throw forbidden('不能删除自己');

  // 确认方式：老师输入自己的账号名，进入 7 天回收站保留期
  const confirm = String((req.body || {}).confirm || '').trim().toLowerCase();
  const teacherName = String((req.user && req.user.username) || '').trim().toLowerCase();
  if (!confirm || confirm !== teacherName) {
    throw badRequest(`请填写您自己的老师账号名（${req.user.username}）以确认删除`);
  }

  const impact = await users.impactOf(id);
  const { rowCount } = await query(
    `UPDATE users
        SET deleted_at = now(),
            deleted_by = $2,
            is_archived = TRUE,
            is_active = FALSE
      WHERE id = $1 AND role = 'student' AND teacher_id = $2`,
    [id, req.user.id],
  );
  if (!rowCount) throw notFound('这个学生已经不在了');

  await sessions.removeAllForUser(id);
  clearUserSessions(id);

  res.status(200).json({
    deleted: true,
    softDeleted: true,
    undoDays: 7,
    username: user.username,
    removed: impact || { submissions: 0, progress: 0, reads: 0 },
  });
}));

/**
 * 实时学情脉搏：老师 3 秒看清全班（最近 48 小时连错卡关学生 + 今日通关喜报 + 今日活力口径）。
 * 严格隔离到当前老师名下未归档学生。
 */
router.get('/admin/classroom/pulse', wrap(async (req, res) => {
  const [{ rows: stuckRows }, { rows: winRows }, { rows: statRows }] = await Promise.all([
    query(
      `WITH recent_sub AS (
         SELECT s.id, s.user_id, s.level_id, s.verdict, s.created_at
           FROM submissions s
           JOIN users u ON u.id = s.user_id
          WHERE u.teacher_id = $1 AND u.role = 'student'
            AND u.is_archived = FALSE AND u.deleted_at IS NULL
            AND s.status = 'judged'
            AND s.created_at >= now() - interval '48 hours'
       ),
       agg AS (
         SELECT rs.user_id, rs.level_id,
                COUNT(*) FILTER (WHERE rs.verdict <> 'AC')::int AS "failCount",
                MAX(rs.created_at) AS "lastAt",
                (ARRAY_AGG(rs.verdict ORDER BY rs.created_at DESC))[1] AS "lastVerdict",
                (ARRAY_AGG(rs.id ORDER BY rs.created_at DESC))[1] AS "lastSubId"
           FROM recent_sub rs
          GROUP BY rs.user_id, rs.level_id
         HAVING COUNT(*) FILTER (WHERE rs.verdict <> 'AC') >= 2
       )
       SELECT a.user_id AS "studentId",
              u.username, u.display_name AS "displayName", u.cohort,
              l.slug AS "levelSlug", l.order_index AS "levelNo", l.part_no AS "partNo", l.title AS "levelTitle",
              a."failCount", a."lastVerdict", a."lastSubId", a."lastAt",
              COALESCE(hu.max_hint_level, 0) AS "hintLevel"
         FROM agg a
         JOIN users u ON u.id = a.user_id
         JOIN levels l ON l.id = a.level_id
         LEFT JOIN user_progress up ON up.user_id = a.user_id AND up.level_id = a.level_id
         LEFT JOIN hint_usage hu ON hu.user_id = a.user_id AND hu.level_id = a.level_id
        WHERE COALESCE(up.status, 'attempted') <> 'passed'
        ORDER BY a."failCount" DESC, a."lastAt" DESC
        LIMIT 12`,
      [req.user.id],
    ),
    query(
      `SELECT up.user_id AS "studentId",
              u.username, u.display_name AS "displayName", u.cohort,
              l.slug AS "levelSlug", l.order_index AS "levelNo", l.part_no AS "partNo", l.title AS "levelTitle",
              up.attempts, up.first_passed_at AS "passedAt"
         FROM user_progress up
         JOIN users u ON u.id = up.user_id
         JOIN levels l ON l.id = up.level_id
        WHERE u.teacher_id = $1 AND u.role = 'student'
          AND u.is_archived = FALSE AND u.deleted_at IS NULL
          AND up.status = 'passed'
          AND up.first_passed_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai')
        ORDER BY up.first_passed_at DESC
        LIMIT 10`,
      [req.user.id],
    ),
    query(
      `SELECT COUNT(DISTINCT s.user_id)::int AS "activeStudents",
              COUNT(*)::int AS "totalSubmits",
              COUNT(*) FILTER (WHERE s.verdict = 'AC')::int AS "acCount",
              COUNT(*) FILTER (WHERE s.verdict IS NOT NULL AND s.verdict <> 'AC')::int AS "failCount"
         FROM submissions s
         JOIN users u ON u.id = s.user_id
        WHERE u.teacher_id = $1 AND u.role = 'student'
          AND u.is_archived = FALSE AND u.deleted_at IS NULL
          AND s.created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai')`,
      [req.user.id],
    ),
  ]);

  const st = statRows[0] || { activeStudents: 0, totalSubmits: 0, acCount: 0, failCount: 0 };
  const passRate = st.totalSubmits > 0 ? Math.round((st.acCount / st.totalSubmits) * 100) : null;
  res.set('Cache-Control', 'no-store');
  res.json({
    stuckNow: stuckRows,
    recentWins: winRows,
    todayStats: { ...st, passRate },
    generatedAt: new Date().toISOString(),
  });
}));

/**
 * 学生 360° 教学画像（抽屉用）：当前卡关列表 + 最近 6 次提交 + 作业情况。
 */
router.get('/admin/users/:id/summary', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这个学生');
  await findOwnStudent(req, id);

  const [{ rows: stuckLevels }, { rows: recentSubmissions }, { rows: hwStats }] = await Promise.all([
    query(
      `SELECT l.slug, l.order_index AS "orderIndex", l.part_no AS "partNo", l.title,
              up.attempts, up.best_verdict AS "bestVerdict", up.last_attempt_at AS "lastAttemptAt",
              COALESCE(hu.max_hint_level, 0) AS "hintLevel"
         FROM user_progress up
         JOIN levels l ON l.id = up.level_id
         LEFT JOIN hint_usage hu ON hu.user_id = $1 AND hu.level_id = l.id
        WHERE up.user_id = $1 AND up.status = 'attempted' AND up.attempts >= 1
        ORDER BY up.attempts DESC, up.last_attempt_at DESC NULLS LAST
        LIMIT 8`,
      [id],
    ),
    query(
      `SELECT s.id, s.verdict, s.status,
              s.passed_tests AS "passedTests", s.total_tests AS "totalTests",
              s.created_at AS "createdAt",
              l.slug AS "levelSlug", l.order_index AS "levelNo", l.title AS "levelTitle"
         FROM submissions s
         JOIN levels l ON l.id = s.level_id
        WHERE s.user_id = $1
        ORDER BY s.created_at DESC
        LIMIT 6`,
      [id],
    ),
    query(
      `SELECT COUNT(a.id)::int AS total,
              COUNT(sub.id) FILTER (WHERE sub.status = 'graded')::int AS graded,
              COUNT(sub.id) FILTER (WHERE sub.status = 'submitted')::int AS submitted,
              COUNT(sub.id) FILTER (WHERE sub.status = 'revision')::int AS revision
         FROM assignments a
         JOIN users u ON u.id = $1
         LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
        WHERE a.teacher_id = u.teacher_id
          AND (a.cohort IS NULL OR BTRIM(a.cohort) = BTRIM(COALESCE(u.cohort, '')))`,
      [id],
    ),
  ]);

  res.set('Cache-Control', 'no-store');
  res.json({
    stuckLevels,
    recentSubmissions,
    hwStats: hwStats[0] || { total: 0, graded: 0, submitted: 0, revision: 0 },
  });
}));

/**
 * 提交实时流：老师端每 5 秒拉一次增量。
 * 带题号、时间、判定、报错首行摘要和 300 字预览；完整源码走 /:id/code，点开才加载。
 */
router.get('/admin/submissions', wrap(async (req, res) => {
  const since = Number.parseInt(req.query.since, 10) || 0;
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 40, 1), 100);

  const { rows } = await query(
    `SELECT s.id, s.created_at AS "createdAt", s.status, s.verdict,
            s.passed_tests AS "passedTests", s.total_tests AS "totalTests",
            u.id AS "userId", u.username, u.display_name AS "displayName", u.cohort,
            l.order_index AS "levelNo", l.title AS "levelTitle", l.slug AS "levelSlug",
            left(s.source_code, 300) AS preview,
            length(s.source_code) AS "codeLength",
            left(regexp_replace(COALESCE(s.compile_output, ''), '/tmp/cq-judge/[a-f0-9]+/', '', 'gi'), 160) AS "compileSummary",
            COALESCE(hu.max_hint_level, 0) AS "hintLevel"
       FROM submissions s
       JOIN users u ON u.id = s.user_id
       JOIN levels l ON l.id = s.level_id
       LEFT JOIN hint_usage hu ON hu.user_id = s.user_id AND hu.level_id = s.level_id
      WHERE s.id > $1 AND u.role = 'student' AND u.teacher_id = $3
      ORDER BY s.id DESC
      LIMIT $2`,
    [since, limit, req.user.id],
  );

  res.set('Cache-Control', 'no-store');
  res.status(200).json({ submissions: rows, serverTime: new Date().toISOString() });
}));

router.get('/admin/submissions/:id/code', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这次提交');
  const row = await submissions.findCodeForAdmin(id, req.user.id);
  if (!row) throw notFound('找不到这次提交');
  res.set('Cache-Control', 'no-store');
  res.status(200).json(row);
}));

router.post('/admin/archive-semester', wrap(async (req, res) => {
  const body = req.body || {};
  const cohort = text(body.cohort, 32);

  // 必须指定班级，不允许「归档全部」。
  // 之前 cohort 为空会走全量分支：后台下拉框没选中就点确认，
  // 一个学校的学生会被一次全部归档，而当时没有任何界面能把他们找回来。
  if (!cohort) {
    throw badRequest('请先选择要归档的班级。为防止误操作，这里不允许「归档全部」。');
  }

  const { rows } = await query(
    `UPDATE users SET is_archived = TRUE, is_active = FALSE
      WHERE role = 'student' AND is_archived = FALSE AND cohort = $1 AND teacher_id = $2
      RETURNING id`,
    [cohort, req.user.id],
  );

  for (const r of rows) {
    await sessions.removeAllForUser(r.id);
    clearUserSessions(r.id);
    invalidateUserCache(r.id);
  }
  res.status(200).json({ archived: rows.length, cohort });
}));

// 归档的反操作。有它才敢让老师点「归档」——否则误点一次，数据还在库里但没有任何出口。
router.post('/admin/unarchive-semester', wrap(async (req, res) => {
  const body = req.body || {};
  const cohort = text(body.cohort, 32);
  if (!cohort) throw badRequest('请指定要恢复的班级');

  const { rows } = await query(
    `UPDATE users SET is_archived = FALSE, is_active = TRUE
      WHERE role = 'student' AND is_archived = TRUE AND cohort = $1 AND teacher_id = $2
        AND deleted_at IS NULL
      RETURNING id`,
    [cohort, req.user.id],
  );

  res.status(200).json({ restored: rows.length, cohort });
}));

// ---------- 导出 ----------

/**
 * 纯函数：把三份数据拼成 CSV（带 BOM）。
 * 单独抽出来是为了能离线自检前 3 个字节是不是 EF BB BF —— 没有数据库也能验证。
 */
function buildStudentCsv({ students, levels, matrix }) {
  const byUser = new Map();
  for (const cell of matrix || []) {
    const key = String(cell.userId);
    if (!byUser.has(key)) byUser.set(key, new Map());
    byUser.get(key).set(cell.slug, cell.status);
  }

  const header = [
    '学号',
    '昵称',
    '班级',
    '已过关数',
    '总关卡数',
    '完成率',
    '最后活跃',
    '是否掉队',
    '考级通过',
    '考级刷到',
    ...levels.map((l) => `第${l.orderIndex}关 ${l.title}`),
  ];

  const lines = [csvLine(header)];
  for (const s of students) {
    const own = byUser.get(String(s.id)) || new Map();
    const total = s.totalLevels || 0;
    const rate = total === 0 ? '' : `${Math.round((s.passedCount / total) * 100)}%`;
    const lastActive = s.lastActiveAt ? new Date(s.lastActiveAt).getTime() : 0;
    const atRisk = lastActive > 0 && Date.now() - lastActive > AT_RISK_MS;
    // 考级：没刷过留空，刷过给「通过数/总数」和「最高刷到几级」
    const gespPassed = s.gespAttempted > 0 ? `${s.gespPassed}/${s.gespTotal || 0}` : '';
    const gespGrade = s.gespAttempted > 0 && s.gespMaxGrade ? `${s.gespMaxGrade}级` : '';

    lines.push(csvLine([
      s.username,
      s.displayName,
      s.cohort || '',
      s.passedCount,
      total,
      rate,
      fmtTime(s.lastActiveAt),
      atRisk ? '是' : '',
      gespPassed,
      gespGrade,
      ...levels.map((l) => {
        const status = own.get(l.slug);
        if (status === 'passed') return '已通过';
        if (status === 'attempted') return '尝试中';
        return '未开始';
      }),
    ]));
  }

  // BOM 在最前面：没有它，Excel 用 GBK 解码，中文全变乱码
  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}

router.get('/admin/export.csv', wrap(async (req, res) => {
  const [students, levels] = await Promise.all([
    progress.classReport(req.user.id),
    progress.levelDifficultyReport(req.user.id),
  ]);

  const { rows: matrix } = await query(
    `SELECT up.user_id AS "userId", l.slug, up.status
       FROM user_progress up
       JOIN users u ON u.id = up.user_id
       JOIN levels l ON l.id = up.level_id
      WHERE l.is_published = TRUE AND u.teacher_id = $1`,
    [req.user.id],
  );

  const stamp = fmtTime(new Date()).slice(0, 10).replace(/-/g, '');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="students-${stamp}.csv"`);
  res.set('Cache-Control', 'no-store');
  res.status(200).send(buildStudentCsv({ students, levels, matrix }));
}));

module.exports = router;
module.exports.buildStudentCsv = buildStudentCsv;
module.exports.csvCell = csvCell;
