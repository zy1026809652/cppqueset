'use strict';

const crypto = require('node:crypto');

const isProd = process.env.NODE_ENV === 'production';

function readInt(name, fallback, min, max) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  if (min !== undefined && n < min) return min;
  if (max !== undefined && n > max) return max;
  return n;
}

const databaseUrl = (process.env.DATABASE_URL || '').trim();
const sessionSecret = (process.env.SESSION_SECRET || '').trim();

if (isProd && !databaseUrl) {
  console.error('[配置错误] 生产环境缺少 DATABASE_URL。');
  console.error('  请到 Neon 控制台复制连接串（主机名需带 -pooler），填入服务器的环境变量。');
  process.exit(1);
}

if (isProd && !sessionSecret) {
  console.error('[配置错误] 生产环境缺少 SESSION_SECRET。');
  console.error('  请生成一个随机值填入服务器环境变量 SESSION_SECRET（生成方法见 README）。');
  process.exit(1);
}

if (isProd && databaseUrl && !databaseUrl.includes('-pooler')) {
  console.warn('[配置警告] DATABASE_URL 看起来不是 pooled 连接串（主机名里没有 -pooler）。');
  console.warn('  Neon 的 PgBouncer 能避免连接数打满，建议改用 pooled 地址。');
}

const judgeMode = (process.env.JUDGE_MODE || 'judge0').trim().toLowerCase();
if (!['judge0', 'piston', 'mock', 'local'].includes(judgeMode)) {
  console.error('[配置错误] JUDGE_MODE 只能是 judge0 / piston / mock / local。');
  process.exit(1);
}

/* local = 用本机 g++ 判题（沙箱跑），比 Judge0 公共实例快一两个数量级。
   没有 g++ 或没有 sudo 时会在 local.js 里自动退回 Judge0。 */
if (judgeMode === 'local') {
  console.log('[判题] 使用本机 g++ 判题（沙箱：netns + nobody + prlimit）');
}

if (judgeMode === 'piston') {
  console.warn('[配置警告] Piston 公共实例自 2026-02-15 起改为白名单制，/execute 已不可用。');
  console.warn('  只有在自建 Piston 实例时才可以选 piston，否则请用 judge0。');
}

module.exports = {
  isProd,
  port: readInt('PORT', 3000, 1, 65535),

  databaseUrl,
  sessionSecret: sessionSecret || crypto.randomBytes(48).toString('base64url'),
  hasDatabase: databaseUrl.length > 0,

  judgeMode,

  // Judge0 CE 公共实例是当前唯一可用的免费判题后端。
  // Piston 公共实例自 2026-02-15 起改为白名单制，/execute 返回「whitelist only」。
  judge0BaseUrl: (process.env.JUDGE0_BASE_URL || 'https://ce.judge0.com').replace(/\/+$/, ''),
  // 54 = C++ (GCC 9.2.0)，最接近 CSP 考场环境；105 = GCC 14.1.0
  judge0CppLanguageId: readInt('JUDGE0_CPP_LANGUAGE_ID', 54, 1, 999),
  judgeRequestTimeoutMs: readInt('JUDGE_REQUEST_TIMEOUT_MS', 25000, 5000, 60000),

  pistonBaseUrl: (process.env.PISTON_BASE_URL || 'https://emkc.org/api/v2/piston').replace(/\/+$/, ''),
  judgeConcurrency: readInt('JUDGE_CONCURRENCY', 2, 1, 8),
  judgeRps: readInt('JUDGE_RPS', 4, 1, 5),
  // 突发流量时判题队列最多堆多少个提交，超出的直接标失败并提示稍后重试。
  judgeMaxPending: readInt('JUDGE_MAX_PENDING', 200, 10, 2000),

  pgPoolMax: readInt('PG_POOL_MAX', 5, 1, 20),

  adminUsername: (process.env.BOOTSTRAP_ADMIN_USERNAME || '').trim(),
  adminPassword: (process.env.BOOTSTRAP_ADMIN_PASSWORD || '').trim(),

  // 会话只活到浏览器关闭（cookie 不再写 Max-Age）；12 小时是服务端的兜底上限
  sessionTtlMs: 12 * 60 * 60 * 1000,
  sessionCacheTtlMs: 10 * 60 * 1000,

  // 代码提交上限
  maxCodeChars: 20000,
  maxCodeBytes: 65536,

  // ---- AI 小精灵 ----
  // 不填 TUTOR_API_KEY 时不会调用任何外部服务，自动降级为「本地知识检索」：
  // 只从已有故事里找相关段落返回，物理上不可能给出答案。
  tutorApiKey: (process.env.TUTOR_API_KEY || '').trim(),
  tutorApiBase: (process.env.TUTOR_API_BASE || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, ''),
  tutorModel: (process.env.TUTOR_MODEL || 'glm-4-flash').trim(),
  tutorTimeoutMs: readInt('TUTOR_TIMEOUT_MS', 20000, 3000, 60000),
  // 每人每分钟最多问几次。免费额度有限，40 个学生同时问会打爆。
  tutorRpm: readInt('TUTOR_RPM', 12, 3, 60),
};
