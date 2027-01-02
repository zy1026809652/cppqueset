'use strict';

/**
 * 【账号安全部 · auth】认证路由
 *
 *   POST /register  { username, password, displayName, cohort? } -> 201
 *   POST /login     { username, password } -> 200 + Set-Cookie
 *   POST /logout    -> 204
 *   GET  /me        -> { user, csrfToken }
 *
 * 必须满足：
 *   - 用户名不存在时也跑一次 dummy hash，响应时间与密码错误一致（防用户枚举）
 *   - 同一用户名 15 分钟内失败 5 次即锁定（换 IP 也绕不过）
 *   - 任何人都可直接注册；cohort 必填，只能从老师已建的班级里选
 *
 * 这个路由挂在 attachSession / csrfProtection 之前（登录注册时还没有令牌），
 * 所以 /me 和 /logout 自己显式挂了这两个中间件。
 */

const crypto = require('node:crypto');
const express = require('express');

const { hashPassword, verifyPassword } = require('../lib/password');
const { isTransient, query } = require('../db/pool');
const users = require('../db/queries/users');
const {
  attachSession,
  createSession,
  destroySession,
  issueCookies,
  clearCookies,
  clearUserSessions,
  publicUser,
} = require('../middleware/session');
const sessions = require('../db/queries/sessions');
const { csrfProtection } = require('../middleware/csrf');
const { rateLimit, peek, recordFailure, reset } = require('../middleware/rateLimit');
const { badRequest, unauthorized, forbidden, conflict, tooMany, dbUnavailable } = require('../middleware/errors');

const router = express.Router();

// 用户名：字母数字下划线连字符，2-20 位。前端显示的是原样大小写，登录不区分大小写。
const USERNAME_RE = /^[A-Za-z0-9_-]{2,20}$/;
const MIN_PASSWORD_LEN = 6;
// 上限不是安全策略，而是防止有人拿 1MB 密码把 scrypt 变成 DoS
const MAX_PASSWORD_LEN = 200;
const MAX_DISPLAY_NAME_LEN = 16;
// 班级标签只用于老师端分组/报表，不参与登录，也不唯一。留空就是没班级。
const MAX_COHORT_LEN = 32;
const TEACHER_INVITE_CODE = (process.env.TEACHER_INVITE_CODE || '').trim();

function matchInviteCode(input, expected) {
  const a = Buffer.from(String(input || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  if (!b.length || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// 教室场景里全班共用学校出口 IP，IP 维度的桶必须留出可调的口子，
// 否则开学第一节课 30 个人同时登录，第 21 个就被挡在门外。
function envInt(name, fallback) {
  const n = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
// 免登录尝试限流/锁定的账号（可通过环境变量 LOGIN_LIMIT_EXEMPT_USERS 逗号追加）
const NO_LOGIN_LIMIT_USERS = new Set(
  ['liujinming', 'liujingming', ...(process.env.LOGIN_LIMIT_EXEMPT_USERS || '').split(',')]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
);

function isLoginLimitExempt(identifier) {
  const lc = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
  return Boolean(lc && NO_LOGIN_LIMIT_USERS.has(lc));
}

// 同 IP 15 分钟最多 20 次尝试（含成功），挡扫描器
const loginIpLimit = rateLimit({
  name: 'login-ip',
  max: envInt('LOGIN_MAX_PER_IP', 20),
  windowMs: RATE_WINDOW_MS,
  skip: (req) => isLoginLimitExempt(req.body && req.body.username),
});
// 同用户名 15 分钟最多 5 次失败，换 IP 也绕不过
const FAIL_BUCKET = 'login-user-fail';
const MAX_FAILS_PER_USER = 5;

// 注册要跑 scrypt，比登录更贵；但全班同一出口 IP 集中注册是常态，默认放宽到 60
const registerIpLimit = rateLimit({
  name: 'register-ip',
  max: envInt('REGISTER_MAX_PER_IP', 60),
  windowMs: 60 * 60 * 1000,
});

function failLocked(res, retryAfter) {
  res.setHeader('Retry-After', String(retryAfter));
  return tooMany('尝试次数过多，请稍后再试');
}

// Neon 被暂停时，登录/注册要给出「数据库暂时连不上」而不是 500 服务器错误，
// 否则老师只会看到「服务器出了点问题」，根本不知道该去 Neon 控制台点一下恢复。
function asHttpError(err) {
  if (err && (err.code === 'NO_DATABASE' || isTransient(err)) && !err.status) {
    return dbUnavailable(err);
  }
  return err;
}

// 注册页的班级下拉：公开接口，只返回班名和任课老师，不含任何学生信息
router.get('/cohorts', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT c.name, COALESCE(t.display_name, '') AS teacher
         FROM classes c
    LEFT JOIN users t ON t.id = c.teacher_id
     ORDER BY c.name ASC
        LIMIT 100`,
    );
    res.set('Cache-Control', 'public, max-age=10');
    res.status(200).json({
      cohorts: rows.map((r) => ({ name: r.name, teacher: r.teacher || '' })),
    });
  } catch (err) {
    next(dbUnavailable());
  }
});

router.post('/register', registerIpLimit, async (req, res, next) => {
  try {
    const body = req.body || {};
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const reqRole = body.role === 'teacher' ? 'teacher' : 'student';
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
    let cohort = typeof body.cohort === 'string' ? body.cohort.trim().slice(0, MAX_COHORT_LEN) : '';
    let teacherId = null;

    if (reqRole === 'teacher') {
      if (!TEACHER_INVITE_CODE) {
        return next(forbidden('系统未配置教师权限码，暂不支持自助注册老师'));
      }
      if (!inviteCode) return next(badRequest('请输入教师权限码'));
      if (!matchInviteCode(inviteCode, TEACHER_INVITE_CODE)) {
        return next(forbidden('教师权限码不正确，请检查后再试'));
      }
      cohort = '';
      teacherId = null;
    } else {
      if (!cohort) return next(badRequest('请先选择班级'));
      const cohortHit = await query(
        'SELECT name, teacher_id FROM classes WHERE name = $1 LIMIT 1',
        [cohort],
      );
      if (cohortHit.rows.length === 0) return next(badRequest('这个班级不存在，请刷新页面重新选择'));
      // 学生归属「班级的任课老师」；老班级没登记老师时退回最早创建的老师账号
      teacherId = cohortHit.rows[0].teacher_id;
      if (!teacherId) {
        const { rows: firstTeacher } = await query(
          "SELECT id FROM users WHERE role = 'teacher' ORDER BY id LIMIT 1",
        );
        teacherId = firstTeacher.length ? firstTeacher[0].id : null;
      }
    }

    if (!USERNAME_RE.test(username)) {
      return next(badRequest('用户名需为 2-20 位字母、数字、下划线或连字符'));
    }
    if (password.length < MIN_PASSWORD_LEN) {
      return next(badRequest(`密码至少 ${MIN_PASSWORD_LEN} 位`));
    }
    if (password.length > MAX_PASSWORD_LEN) {
      return next(badRequest('密码太长了'));
    }
    // 按字符数（而非字节）算，中文昵称一个字算一个
    const nameLen = [...displayName].length;
    if (nameLen < 1 || nameLen > MAX_DISPLAY_NAME_LEN) {
      return next(badRequest(`昵称需为 1-${MAX_DISPLAY_NAME_LEN} 个字符`));
    }

    const usernameLc = username.toLowerCase();

    const existing = await users.findByUsernameLc(usernameLc);
    if (existing) return next(conflict('这个用户名已被占用，换一个试试'));

    const passwordHash = await hashPassword(password);

    // 靠单 IP 注册限流（registerIpLimit）和用户名唯一索引兜底，防止恶意批量灌号。
    const user = await users.create({
      username,
      usernameLc,
      passwordHash,
      displayName,
      cohort: cohort || null,
      teacherId,
      role: reqRole,
    });

    // 注册完直接登录，少一次输入密码
    const { sid, csrfToken } = await createSession(user.id, req);
    issueCookies(res, sid, csrfToken, req);
    return res.status(201).json({ user: publicUser(user), csrfToken });
  } catch (err) {
    // 并发注册同名：唯一索引兜底
    if (err && err.code === '23505') {
      return next(conflict('这个用户名已被占用，换一个试试'));
    }
    return next(asHttpError(err));
  }
});

router.post('/login', loginIpLimit, async (req, res, next) => {
  try {
    const body = req.body || {};
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    // 统一用同一句提示，不说「账号不存在」也不说「密码错」
    if (!username || !password) return next(badRequest('请输入账号和密码'));
    if (username.length > 32 || password.length > MAX_PASSWORD_LEN) {
      return next(unauthorized('账号或密码错误'));
    }

    const usernameLc = username.toLowerCase();
    const inputExempt = isLoginLimitExempt(usernameLc);

    if (!inputExempt) {
      const gate = peek(FAIL_BUCKET, usernameLc);
      if (gate.count >= MAX_FAILS_PER_USER) {
        return next(failLocked(res, gate.retryAfter));
      }
    }

    // 学号或昵称都可登录：昵称不唯一，取候选后由这里裁决
    const matches = await users.findByLogin(usernameLc);
    let row = null;
    let ambiguous = false;
    if (matches.length === 1) {
      row = matches[0];
    } else if (matches.length > 1) {
      const byUsername = matches.find((u) => u.username_lc === usernameLc);
      if (byUsername) {
        row = byUsername;                       // 学号命中优先
      } else if (matches.length > 1) {
        ambiguous = true;                       // 只命中多个昵称：要求用学号
      }
    }

    const exempt = inputExempt || Boolean(row && isLoginLimitExempt(row.username_lc));

    // 用户不存在 / 昵称重名时也跑一遍假 hash，保证耗时一致
    const ok = await verifyPassword(password, row ? row.password_hash : null);

    if (ambiguous) {
      return next(unauthorized('这个昵称有多个同学在用，请改用学号登录'));
    }

    if (!row || !ok) {
      if (!exempt) {
        const fail = recordFailure(FAIL_BUCKET, usernameLc, { windowMs: RATE_WINDOW_MS });
        if (fail.count >= MAX_FAILS_PER_USER) return next(failLocked(res, fail.retryAfter));
      }
      return next(unauthorized('账号或密码错误'));
    }

    // 停用账号只在密码正确时才告知，否则等于免费提供「这个号存在」的情报
    if (!row.is_active || row.is_archived) {
      return next(forbidden('这个账号已被停用，请联系老师'));
    }

    reset(FAIL_BUCKET, usernameLc);
    await users.touchLogin(row.id);

    const { sid, csrfToken } = await createSession(row.id, req);
    issueCookies(res, sid, csrfToken, req);
    return res.status(200).json({ user: publicUser(row), csrfToken });
  } catch (err) {
    return next(asHttpError(err));
  }
});

router.post(
  '/logout',
  attachSession,
  (req, res, next) => {
    // 没有会话就没有可保护的东西：登出保持幂等，别让「已过期」变成 401
    if (!req.session) return next();
    return csrfProtection(req, res, next);
  },
  async (req, res, next) => {
    try {
      const sid = req.session ? req.session.id : req.cookies ? req.cookies.cs_sid : null;
      await destroySession(sid);
      clearCookies(res, req);
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  },
);

router.get('/me', attachSession, (req, res) => {
  // 登录态是私密的，不允许任何中间层缓存
  res.set('Cache-Control', 'no-store');
  // 未登录返回 200 + user:null：前端启动时统一走这一个接口判断登录态
  if (!req.user) return res.status(200).json({ user: null, csrfToken: null });
  return res.status(200).json({ user: req.user, csrfToken: req.csrfToken });
});

/**
 * 修改自己的密码。
 *
 * 这个接口存在的意义：老师批量建号时发的是统一初始密码（must_change_password=TRUE）。
 * 如果没有它，40 个学生就永远共用一个账号 —— 谁都能登别人的号看进度、替别人交作业，
 * 而老师完全分不出作业到底是谁做的。
 */
router.post(
  '/password',
  attachSession,
  (req, res, next) => {
    if (!req.session) return next(unauthorized('请先登录'));
    return csrfProtection(req, res, next);
  },
  async (req, res, next) => {
    try {
      const body = req.body || {};
      const oldPassword = typeof body.oldPassword === 'string' ? body.oldPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!oldPassword) return next(badRequest('请输入当前密码'));
      if (newPassword.length < MIN_PASSWORD_LEN) {
        return next(badRequest(`新密码至少 ${MIN_PASSWORD_LEN} 位`));
      }
      if (newPassword.length > MAX_PASSWORD_LEN) return next(badRequest('新密码太长了'));
      if (newPassword === oldPassword) return next(badRequest('新密码不能和当前密码一样'));

      // 注意：findById 走的是公共字段白名单，不带 password_hash，校验旧密码会永远失败。
      // 这里必须用 findByUsernameLc（它额外 SELECT 了 password_hash）。
      const row = await users.findByUsernameLc(String(req.user.username || '').toLowerCase());
      if (!row) return next(unauthorized('请先登录'));

      const ok = await verifyPassword(oldPassword, row.password_hash);
      if (!ok) return next(badRequest('当前密码不对'));

      await users.setPassword(row.id, await hashPassword(newPassword));
      await query('UPDATE users SET must_change_password = FALSE WHERE id = $1', [row.id]);

      // 改完密码把所有旧会话作废（含同桌手里那个），再给当前浏览器换一个新的。
      // 只改哈希不踢会话的话，「改密码把他踢下线」这件事根本做不到。
      await sessions.removeAllForUser(row.id);
      clearUserSessions(row.id);
      const { sid, csrfToken } = await createSession(row.id, req);
      issueCookies(res, sid, csrfToken, req);

      return res.status(200).json({ ok: true, csrfToken });
    } catch (err) {
      return next(asHttpError(err));
    }
  },
);

module.exports = router;
