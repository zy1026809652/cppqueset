/**
 * points.js —— 积分账本
 *
 * 规则：
 *   · 初始 1000 分（users.points 默认值）
 *   · 每个「关卡 + 测试点」第一次通过 +20；重复提交同一测试点不再加
 *     —— point_events 的 (user_id, kind, ref) 唯一键负责去重
 *   · 自定义解锁 15–25 分（每件外观一个稳定的随机价），靠唯一键防止重复扣费
 *   · users.points 是余额缓存，任何变动都同时写一条事件，便于核对
 */
const crypto = require('node:crypto');
const { query, tx } = require('../pool');
const catalog = require('../../lib/custom-catalog');
const fxCatalog = require('../../lib/fx-catalog');

// 每件外观的价格：15–25 的整数。
// 用 (分类:预设) 的哈希定值，而不是每次点击现摇：同一件商品学生看到的价格
// 必须一直是同一个数，否则「点进去变贵」比贵本身更让人不敢买。
const PRICE_MIN = 15;
const PRICE_MAX = 25;
/* 特效（第二波 20×3）的定价区间：100–188 稳定随机 */
const FX_PRICE_MIN = 100;
const FX_PRICE_MAX = 188;
/* 「无双限定」脑洞款式（ux- 前缀）：188–388 稳定随机，品质统一无双限定 */
const UX_PRICE_MIN = 188;
const UX_PRICE_MAX = 388;
const COST = PRICE_MIN;

// 明码标价的个别外观：卡冈图雅黑洞光标是 200 分，不参与 15–25 的随机价
const FIXED_PRICES = { 'cursor:gargantua': 200 };

function priceOf(category, presetId) {
  // 特殊奖励是明码标价，不参与随机价
  if (category === 'special') {
    const item = catalog.specialById(presetId);
    return item ? item.price : PRICE_MIN;
  }
  const fixed = FIXED_PRICES[`${category}:${presetId}`];
  if (fixed) return fixed;
  /* 无双限定（创意脑洞批次）：188–388 稳定随机，前缀 ux- 是唯一标识 */
  /* 跨世界皮肤（创意皮肤部门）：38–88 稳定随机价 */
  if (String(presetId).startsWith('sk-')) {
    const h = crypto.createHash('sha1').update(`sk:${category}:${presetId}`).digest();
    return 38 + (h.readUInt16BE(0) % 51);
  }
  if (String(presetId).startsWith('ux-')) {
    const h = crypto.createHash('sha1').update(`ux:${category}:${presetId}`).digest();
    return UX_PRICE_MIN + (h.readUInt16BE(0) % (UX_PRICE_MAX - UX_PRICE_MIN + 1));
  }
  /* 特效不在 custom-catalog 里：按 fx 目录给 100–188 的稳定价 */
  if ((fxCatalog[category] || []).includes(presetId)) {
    const h = crypto.createHash('sha1').update(`fx:${category}:${presetId}`).digest();
    return FX_PRICE_MIN + (h.readUInt16BE(0) % (FX_PRICE_MAX - FX_PRICE_MIN + 1));
  }
  const h = crypto.createHash('sha1').update(`${category}:${presetId}`).digest();
  return PRICE_MIN + (h.readUInt16BE(0) % (PRICE_MAX - PRICE_MIN + 1));
}

/** 给若干测试点加分（已加过的自动跳过），返回本次新增分数。
 *  事件与余额必须在同一事务里：否则事件写进去了、余额没加上，
 *  下一次重交又会被唯一键跳过，这笔分就永远补不回来。 */
async function awardTests(userId, levelId, seqs) {
  const list = Array.from(new Set((seqs || []).filter((n) => Number.isInteger(n) && n > 0)));
  if (!list.length) return 0;

  return tx(async (client) => {
    const ins = await client.query(
      `INSERT INTO point_events (user_id, kind, ref, points)
       SELECT $1, 'test', $2 || ':' || s, 20
         FROM unnest($3::int[]) AS s
       ON CONFLICT (user_id, kind, ref) DO NOTHING
       RETURNING points`,
      [userId, String(levelId), list],
    );
    const gained = ins.rows.reduce((sum, r) => sum + r.points, 0);
    if (gained > 0) {
      await client.query('UPDATE users SET points = points + $1 WHERE id = $2', [gained, userId]);
    }
    return gained;
  });
}

async function balanceOf(userId) {
  const { rows } = await query('SELECT points FROM users WHERE id = $1', [userId]);
  return rows.length ? rows[0].points : null;
}

/** 发一张兑换券（同一关只发一次）。返回是否是新发的。 */
async function grantVoucher(userId, levelId, note) {
  return tx(async (client) => {
    const ins = await client.query(
      `INSERT INTO user_vouchers (user_id, level_id, note)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, level_id) WHERE level_id IS NOT NULL DO NOTHING
       RETURNING id`,
      [userId, levelId, note || null],
    );
    return ins.rows.length > 0;
  });
}

/** 手上还有几张没用的券 */
async function voucherCount(userId) {
  const { rows } = await query(
    'SELECT COUNT(*)::int AS n FROM user_vouchers WHERE user_id = $1 AND used_at IS NULL',
    [userId],
  );
  return rows.length ? rows[0].n : 0;
}

/**
 * 用一张兑换券换任意一个外观（特效/皮肤/光标/拖尾/零号）。
 * reason: NOVOUCHER / OWNED / BADITEM / NOUSER
 */
async function redeemWithVoucher(userId, category, presetId) {
  return tx(async (client) => {
    const u = await client.query('SELECT points FROM users WHERE id = $1', [userId]);
    if (!u.rows.length) return { ok: false, reason: 'NOUSER' };

    const owned = await client.query(
      "SELECT 1 FROM point_events WHERE user_id = $1 AND kind = 'buy' AND ref = $2",
      [userId, category + ':' + presetId],
    );
    if (owned.rows.length) return { ok: false, reason: 'OWNED' };

    // SKIP LOCKED：两个标签页同时点兑换，各拿各的券，不会卡住也不会超发
    const v = await client.query(
      `SELECT id FROM user_vouchers
        WHERE user_id = $1 AND used_at IS NULL
        ORDER BY id
        LIMIT 1
        FOR UPDATE SKIP LOCKED`,
      [userId],
    );
    if (!v.rows.length) return { ok: false, reason: 'NOVOUCHER' };

    const ref = category + ':' + presetId;
    await client.query(
      `INSERT INTO point_events (user_id, kind, ref, points)
       VALUES ($1, 'buy', $2, 0)
       ON CONFLICT (user_id, kind, ref) DO NOTHING`,
      [userId, ref],
    );
    await client.query(
      'UPDATE user_vouchers SET used_at = now(), used_ref = $2 WHERE id = $1',
      [v.rows[0].id, ref],
    );
    const left = await client.query(
      'SELECT COUNT(*)::int AS n FROM user_vouchers WHERE user_id = $1 AND used_at IS NULL',
      [userId],
    );
    return { ok: true, points: u.rows[0].points, vouchers: left.rows[0].n, ref };
  });
}

/** 已解锁的预设：{ skin: ['prism', ...], cursor: [...], ..., special: ['signature'] } */
async function unlocked(userId) {
  const { rows } = await query(
    "SELECT ref FROM point_events WHERE user_id = $1 AND kind = 'buy'",
    [userId],
  );
  const out = { skin: [], cursor: [], trail: [], tutor: [], special: [] };
  rows.forEach((r) => {
    const [cat, id] = String(r.ref).split(':');
    if (out[cat]) out[cat].push(id);
  });
  return out;
}

/**
 * 购买一个预设。返回 {ok, points?, reason?}
 * reason: OWNED（已拥有） / POINTS（余额不足） / NOUSER
 */
async function buy(userId, category, presetId) {
  return tx(async (client) => {
    const u = await client.query(
      'SELECT points, discount_rate, discount_until FROM users WHERE id = $1 FOR UPDATE',
      [userId],
    );
    if (!u.rows.length) return { ok: false, reason: 'NOUSER' };

    // 先看是否已拥有，再谈余额：否则重复点击会被误报成「积分不够」
    const owned = await client.query(
      "SELECT 1 FROM point_events WHERE user_id = $1 AND kind = 'buy' AND ref = $2",
      [userId, category + ':' + presetId],
    );
    if (owned.rows.length) return { ok: false, reason: 'OWNED' };

    let price = priceOf(category, presetId);

    // 个人限时折扣（如「刘紫安全场 5 折」）：按用户行上的折扣率与到期时间计算
    const du = u.rows[0].discount_until;
    const discountActive = du && new Date(du).getTime() > Date.now();
    const rate = discountActive
      ? Math.max(0.1, Math.min(1, Number(u.rows[0].discount_rate) || 1))
      : 1;
    if (rate !== 1) price = Math.max(1, Math.round(price * rate));

    if (u.rows[0].points < price) {
      return { ok: false, reason: 'POINTS', price, balance: u.rows[0].points };
    }

    const ins = await client.query(
      `INSERT INTO point_events (user_id, kind, ref, points)
       VALUES ($1, 'buy', $2, $3)
       ON CONFLICT (user_id, kind, ref) DO NOTHING
       RETURNING id`,
      [userId, category + ':' + presetId, -price],
    );
    if (!ins.rows.length) return { ok: false, reason: 'OWNED' };

    const upd = await client.query(
      'UPDATE users SET points = points - $1 WHERE id = $2 RETURNING points',
      [price, userId],
    );
    return { ok: true, points: upd.rows[0].points, price, discountRate: rate };
  });
}

/** 用户的个人限时折扣（如全场 5 折）；未设置或已过期返回 null */
async function discountOf(userId) {
  const { rows } = await query(
    'SELECT discount_rate, discount_until FROM users WHERE id = $1',
    [userId],
  );
  if (!rows.length) return null;
  const rate = Number(rows[0].discount_rate);
  const until = rows[0].discount_until;
  if (!until || new Date(until).getTime() <= Date.now()) return null;
  if (!Number.isFinite(rate) || rate >= 1) return null;
  return { rate: Math.max(0.1, Math.min(1, rate)), until: new Date(until).toISOString() };
}

/** 限时全解锁的到期时间；没开通或已过期返回 null */
async function fullUnlockUntil(userId) {
  const { rows } = await query('SELECT custom_unlock_until FROM users WHERE id = $1', [userId]);
  if (!rows.length || !rows[0].custom_unlock_until) return null;
  const until = new Date(rows[0].custom_unlock_until);
  return until.getTime() > Date.now() ? until : null;
}

/** 设置限时全解锁：days>0 从现在起算，days<=0 立即收回 */
async function setFullUnlock(userId, days) {
  const n = Number(days);
  const sql = n > 0
    ? "UPDATE users SET custom_unlock_until = now() + ($2 || ' days')::interval WHERE id = $1 AND role = 'student' RETURNING custom_unlock_until"
    : "UPDATE users SET custom_unlock_until = NULL WHERE id = $1 AND role = 'student' RETURNING custom_unlock_until";
  const params = n > 0 ? [userId, String(Math.min(Math.max(Math.round(n), 1), 365))] : [userId];
  const { rows } = await query(sql, params);
  return rows.length ? rows[0].custom_unlock_until : undefined;
}

/* ------------------------------------------------------------ 里程碑
   每通过 4 关，额外奖励 30 分。
   ref = "levels:4" / "levels:8" …，唯一键保证只发一次；
   一次跨过多档（比如 7→12 关）会把中间没领的都补上。
   已通过关数从 user_progress 读，不依赖前端上报。 */

const MILESTONE_STEP = 4;
const MILESTONE_BONUS = 30;

async function awardMilestones(userId) {
  return tx(async (client) => {
    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS n
         FROM user_progress up
         JOIN levels l ON l.id = up.level_id
        WHERE up.user_id = $1 AND up.status = 'passed' AND l.part_no = 1`,
      [userId],
    );
    const passed = rows[0] ? rows[0].n : 0;
    const marks = [];
    for (let m = MILESTONE_STEP; m <= passed; m += MILESTONE_STEP) marks.push(m);
    if (!marks.length) return { gained: 0, passed, reached: [] };

    const ins = await client.query(
      `INSERT INTO point_events (user_id, kind, ref, points)
       SELECT $1, 'milestone', 'levels:' || m, $2 FROM unnest($3::int[]) AS m
       ON CONFLICT (user_id, kind, ref) DO NOTHING
       RETURNING ref`,
      [userId, MILESTONE_BONUS, marks],
    );
    const gained = ins.rowCount * MILESTONE_BONUS;
    if (gained > 0) {
      await client.query('UPDATE users SET points = points + $1 WHERE id = $2', [gained, userId]);
    }
    return { gained, passed, reached: ins.rows.map((r) => r.ref) };
  });
}

function formatEventReason(kind, ref) {
  const r = String(ref || '');
  if (kind === 'adjust') {
    const idx = r.indexOf('|');
    return idx >= 0 && r.slice(idx + 1).trim() ? r.slice(idx + 1).trim() : '教师调整积分';
  }
  if (kind === 'test') {
    const [lvId, seq] = r.split(':');
    return `过关测试点 · 关卡#${lvId || '?'} 第${seq || '?'}点`;
  }
  if (kind === 'milestone') {
    const cnt = r.split(':')[1] || '?';
    return `里程碑达成 · 累计通过 ${cnt} 关`;
  }
  if (kind === 'buy') {
    return `积分兑换 · ${r.replace(':', ' ')}`;
  }
  if (kind === 'feedback') return '提需求获老师回复奖励';
  return r || kind || '积分变动';
}

const FEEDBACK_REPLY_BONUS = 80;

/** 提需求获老师回复后自动奖励 +80 积分（同一条需求靠 point_events 唯一键严格去重，仅对学生生效） */
async function awardFeedbackReply(userId, feedbackId) {
  const uid = Number(userId);
  const fid = Number(feedbackId);
  if (!Number.isInteger(uid) || uid <= 0 || !Number.isInteger(fid) || fid <= 0) return 0;

  return tx(async (client) => {
    const uRes = await client.query('SELECT role FROM users WHERE id = $1', [uid]);
    if (!uRes.rows[0] || uRes.rows[0].role !== 'student') return 0;

    const ins = await client.query(
      `INSERT INTO point_events (user_id, kind, ref, points)
       VALUES ($1, 'feedback', $2, $3)
       ON CONFLICT (user_id, kind, ref) DO NOTHING
       RETURNING points`,
      [uid, `feedback:${fid}`, FEEDBACK_REPLY_BONUS],
    );
    if (!ins.rows.length) return 0;

    await client.query(
      'UPDATE users SET points = points + $1 WHERE id = $2 AND role = $3',
      [FEEDBACK_REPLY_BONUS, uid, 'student'],
    );
    return FEEDBACK_REPLY_BONUS;
  });
}

/** 老师手工纠错：加减分同样写事件 + 改余额，一笔事务完成，可事后查账。 */
async function adjust(userId, delta, reason) {
  const n = Number(delta);
  if (!Number.isSafeInteger(n) || n === 0) throw new Error('积分数必须是非零整数');
  if (Math.abs(n) > 10000) throw new Error('一次最多调整 10000 分');
  const cleanReason = String(reason || '').replace(/[\r\n|]+/g, ' ').trim().slice(0, 80);
  return tx(async (client) => {
    const ref = `adjust:${Date.now()}:${crypto.randomBytes(4).toString('hex')}${cleanReason ? `|${cleanReason}` : ''}`;
    await client.query(
      'INSERT INTO point_events (user_id, kind, ref, points) VALUES ($1,$2,$3,$4)',
      [userId, 'adjust', ref, n],
    );
    const { rows } = await client.query(
      'UPDATE users SET points = points + $1 WHERE id = $2 AND role = $3 RETURNING points',
      [n, userId, 'student'],
    );
    return rows.length ? { points: rows[0].points, ref, reason: cleanReason || '教师调整积分' } : null;
  });
}

/** 老师查某个学生的积分流水（最近 50 条） */
async function eventsOf(userId) {
  const { rows } = await query(
    `SELECT kind, ref, points, created_at AS "createdAt" FROM point_events
      WHERE user_id = $1 ORDER BY id DESC LIMIT 50`,
    [userId],
  );
  return rows.map((r) => ({
    kind: r.kind,
    ref: r.ref,
    points: r.points,
    delta: r.points,
    reason: formatEventReason(r.kind, r.ref),
    createdAt: r.createdAt,
  }));
}

/** 已获得的里程碑（新到旧），供前端弹「半屏通知」 */
async function milestoneEvents(userId) {
  const { rows } = await query(
    `SELECT ref, points, created_at AS "createdAt" FROM point_events
      WHERE user_id = $1 AND kind = 'milestone' ORDER BY id DESC LIMIT 12`,
    [userId],
  );
  return rows.map((r) => ({
    ref: r.ref,
    levels: Number(String(r.ref).split(':')[1]) || 0,
    points: r.points,
    createdAt: r.createdAt,
  }));
}

/** 特殊奖励兑换记录：{ [presetId]: { boughtAt, redeemedAt } } */
async function specialMeta(userId) {
  const { rows } = await query(
    `SELECT ref, created_at AS "boughtAt", redeemed_at AS "redeemedAt"
       FROM point_events
      WHERE user_id = $1 AND kind = 'buy' AND ref LIKE 'special:%'`,
    [userId],
  );
  const map = {};
  rows.forEach((r) => {
    const id = String(r.ref).slice('special:'.length);
    if (id) map[id] = { boughtAt: r.boughtAt, redeemedAt: r.redeemedAt };
  });
  return map;
}

module.exports = {
  COST, PRICE_MIN, PRICE_MAX, FX_PRICE_MIN, FX_PRICE_MAX,
  priceOf, discountOf, MILESTONE_STEP, MILESTONE_BONUS, FEEDBACK_REPLY_BONUS,
  awardTests, awardMilestones, awardFeedbackReply, milestoneEvents,
  grantVoucher, voucherCount, redeemWithVoucher,
  balanceOf, unlocked, specialMeta, buy, fullUnlockUntil, setFullUnlock,
  adjust, eventsOf,
};


