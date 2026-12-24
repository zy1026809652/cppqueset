/**
 * custom.js —— 自定义预设的积分解锁
 *
 * 学生：外观每类前 6 个免费，第 7 个起每件 15–25 分（稳定随机价）；
 *       特殊奖励（签名 100 / 合照 300 / 零食 500）每人每项一次，线下兑现。
 *       分数来自通过测试点。
 * 老师：不受限制，全部解锁、不扣分（也允许看余额，但界面隐藏价格）。
 * 限时全解锁：users.custom_unlock_until 未到期时，该学生等同于老师（不扣分）。
 */
const express = require('express');

const { requireAuth } = require('../middleware/auth');
const { badRequest, notFound } = require('../middleware/errors');
const points = require('../db/queries/points');
const { invalidateUserCache } = require('../middleware/session');
const catalog = require('../lib/custom-catalog');
const fxCatalog = require('../lib/fx-catalog');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** 特殊奖励：价格写死，是否已兑换与核销状态由 point_events 决定 */
function specialsFor(unlocked, meta = {}) {
  const owned = (unlocked && unlocked.special) || [];
  return catalog.SPECIALS.map((x) => {
    const m = meta[x.id] || null;
    return {
      id: x.id,
      name: x.name,
      price: x.price,
      icon: x.icon,
      note: x.note,
      owned: owned.includes(x.id),
      boughtAt: m && m.boughtAt ? m.boughtAt : null,
      redeemedAt: m && m.redeemedAt ? m.redeemedAt : null,
    };
  });
}

/** 免费预设清单：下发给前端统一判定免费，避免数组下标错位 */
function freeTable() {
  const out = {};
  for (const [cat, ids] of Object.entries(catalog.all())) {
    if (cat === 'special') continue;
    out[cat] = ids.filter((id) => catalog.isFree(cat, id));
  }
  return out;
}

/** 付费外观的价目表：前端据此在每张卡上显示准确价格，而不是写死一个数 */
function priceTable() {
  const out = {};
  for (const [cat, ids] of Object.entries(catalog.all())) {
    if (cat === 'special') continue;   // 奖励不是外观，价格单独下发
    ids.forEach((id, i) => {
      if (i >= catalog.FREE_COUNT && !catalog.isFree(cat, id)) {
        out[`${cat}:${id}`] = points.priceOf(cat, id);
      }
    });
  }
  // 特效（两个批次共 60 个）：100–188 稳定随机价
  for (const [cat, ids] of Object.entries(fxCatalog)) {
    for (const id of ids) out[`${cat}:${id}`] = points.priceOf(cat, id);
  }
  return out;
}

/** 稀有度：只看基准价（打折不降级）；ux- 前缀的脑洞款式统一「无双限定」 */
function rarityOf(basePrice, presetId) {
  if (presetId && String(presetId).startsWith('ux-')) return 'wushuang';
  if (basePrice < 100) return null;
  if (basePrice <= 130) return 'epic';
  if (basePrice <= 170) return 'limited';
  return 'collector';
}

function rarityTable() {
  const out = {};
  for (const [k, v] of Object.entries(priceTable())) {
    /* key 形如 'cursor:ux-blackhole'，取冒号后的 id 判断限定批次 */
    const id = k.slice(k.indexOf(':') + 1);
    const r = rarityOf(v, id);
    if (r) out[k] = r;
  }
  return out;
}

/** 给某用户的价目表打个人折扣（四舍五入到整数分） */
function discounted(prices, discount) {
  if (!discount || discount.rate === 1) return prices;
  const out = {};
  for (const [k, v] of Object.entries(prices)) out[k] = Math.max(1, Math.round(v * discount.rate));
  return out;
}

router.get('/custom/state', requireAuth, wrap(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.user.role === 'teacher') {
    return res.status(200).json({
      role: 'teacher', points: null, allUnlocked: true,
      unlocked: catalog.all(), freeCount: catalog.FREE_COUNT, freeIds: freeTable(), cost: points.COST,
      prices: priceTable(), priceMin: points.PRICE_MIN, priceMax: points.PRICE_MAX,
      rarities: rarityTable(),
      pendingListing: catalog.PENDING_LISTING,
      specials: catalog.SPECIALS.map((x) => ({ ...x, owned: false, boughtAt: null, redeemedAt: null })),
    });
  }
  const [balance, unlocked, specialMetaMap, grantUntil, discount, vouchers] = await Promise.all([
    points.balanceOf(req.user.id),
    points.unlocked(req.user.id),
    points.specialMeta(req.user.id),
    points.fullUnlockUntil(req.user.id),
    points.discountOf(req.user.id),
    points.voucherCount(req.user.id),
  ]);
  return res.status(200).json({
    role: 'student', points: balance,
    allUnlocked: Boolean(grantUntil),
    reason: grantUntil ? 'grant' : null,
    unlockUntil: grantUntil ? grantUntil.toISOString() : null,
    unlocked, vouchers, freeCount: catalog.FREE_COUNT, freeIds: freeTable(), cost: points.COST,
    prices: discounted(priceTable(), discount),
    basePrices: priceTable(),
    priceMin: points.PRICE_MIN, priceMax: points.PRICE_MAX,
    rarities: rarityTable(),
    pendingListing: catalog.PENDING_LISTING,
    discount,
    specials: specialsFor(unlocked, specialMetaMap),
  });
}));

/** 积分与里程碑：前端用它弹「每满 4 关 +30 分」的半屏通知 */
router.get('/points/state', requireAuth, wrap(async (req, res) => {
  if (req.user.role === 'teacher') {
    return res.status(200).json({ role: 'teacher', points: null, milestones: [] });
  }
  const [balance, milestones] = await Promise.all([
    points.balanceOf(req.user.id),
    points.milestoneEvents(req.user.id),
  ]);
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({
    role: 'student',
    points: balance,
    step: points.MILESTONE_STEP,
    bonus: points.MILESTONE_BONUS,
    milestones,
  });
}));

router.post('/custom/buy', requireAuth, wrap(async (req, res) => {
  const body = req.body || {};
  const category = String(body.category || '');
  const presetId = String(body.presetId || '');

  const ids = catalog.list(category);
  const isFx = (fxCatalog[category] || []).includes(presetId);
  if (!ids) throw badRequest('分类不正确');
  if (!ids.includes(presetId) && !isFx) throw notFound('找不到这个预设');
  if (req.user.role !== 'teacher' && catalog.isPendingListing(category, presetId)) {
    throw badRequest('该样式正在整理升级中，暂未上架');
  }
  if (!isFx && catalog.isFree(category, presetId)) throw badRequest('这个预设本来就是免费的');

  if (req.user.role === 'teacher') {
    return res.status(200).json({
      ok: true, teacher: true, points: null, unlocked: catalog.all(),
      specials: catalog.SPECIALS.map((x) => ({ ...x, owned: false })),
    });
  }

  // 限时全解锁期间直接放行：不扣分、不写购买事件，到期自动失效
  const grantUntil = await points.fullUnlockUntil(req.user.id);
  if (grantUntil) {
    return res.status(200).json({
      ok: true, granted: true, points: null, unlocked: catalog.all(),
      specials: catalog.SPECIALS.map((x) => ({ ...x, owned: false })),
      unlockUntil: grantUntil.toISOString(),
    });
  }

  const out = await points.buy(req.user.id, category, presetId);
  if (!out.ok) {
    if (out.reason === 'POINTS') {
      return res.status(409).json({
        error: {
          code: 'POINTS',
          message: `这件要 ${out.price} 分，你还差 ${Math.max(0, out.price - (out.balance || 0))} 分，先去通过几个测试点吧`,
          price: out.price,
        },
      });
    }
    if (out.reason === 'OWNED') throw badRequest('这个预设已经解锁了');
    throw notFound('找不到这个账号');
  }

  const [unlocked, specialMetaMap, vouchers] = await Promise.all([
    points.unlocked(req.user.id),
    points.specialMeta(req.user.id),
    points.voucherCount(req.user.id),
  ]);
  invalidateUserCache(req.user.id);
  return res.status(200).json({
    ok: true,
    points: out.points,
    vouchers,
    unlocked,
    specials: specialsFor(unlocked, specialMetaMap),
  });
}));

/**
 * POST /custom/redeem —— 用一张兑换券换任意一个外观
 * 券不找零、不折现：换的那件原价多少与券无关。
 */
router.post('/custom/redeem', requireAuth, wrap(async (req, res) => {
  const body = req.body || {};
  const category = String(body.category || '');
  const presetId = String(body.presetId || '');

  if (req.user.role === 'teacher') throw badRequest('老师账号不需要兑换券');
  // 特殊奖励是线下兑现的东西（签名、合照），不能拿券抵
  if (category === 'special') throw badRequest('特殊奖励不支持用券，需要老师现场兑现');

  const ids = catalog.list(category);
  const isFx = (fxCatalog[category] || []).includes(presetId);
  if (!ids) throw badRequest('分类不正确');
  if (!ids.includes(presetId) && !isFx) throw notFound('找不到这个预设');
  if (catalog.isPendingListing(category, presetId)) {
    throw badRequest('该样式正在整理升级中，暂未上架');
  }
  if (!isFx && catalog.isFree(category, presetId)) throw badRequest('这个预设本来就是免费的，不用花券');

  const out = await points.redeemWithVoucher(req.user.id, category, presetId);
  if (!out.ok) {
    if (out.reason === 'NOVOUCHER') {
      return res.status(409).json({
        error: { code: 'NOVOUCHER', message: '手上的兑换券用完了，通过一关就能再拿一张' },
      });
    }
    if (out.reason === 'OWNED') throw badRequest('这个预设已经解锁了');
    throw notFound('找不到这个账号');
  }

  const unlocked = await points.unlocked(req.user.id);
  invalidateUserCache(req.user.id);
  return res.status(200).json({
    ok: true,
    points: out.points,
    vouchers: out.vouchers,
    unlocked,
    specials: specialsFor(unlocked),
  });
}));

module.exports = router;
