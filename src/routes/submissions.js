'use strict';

/**
 * 【判题引擎部 · judge】提交与结果路由
 *
 *   POST /submissions             { levelSlug, code, clientToken } -> 202
 *   GET  /submissions/:id         轮询结果（本人或 teacher 可见）
 *   POST /submissions/:id/retry   仅 failed/IE 可重试，复用原码
 *
 * 关键：
 *   - 必须先 INSERT status='queued' 再入队，这是进程中断后的恢复锚点：
 *     进程没了，库里还留着这条 queued，重启时 recover.js 才能把它标成 failed，
 *     学生看到「重新评测」按钮。反过来先入队再插库，进程一挂就彻底没记录。
 *   - HTTP 层绝不等判题结果。判题要发 5~20 次外部请求，等下去必然超时。
 *   - hidden 测试点的 stdout/stderr 在服务端裁剪为 null，不能靠前端隐藏。
 */

const express = require('express');

const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const { badRequest, conflict, forbidden, notFound, tooMany } = require('../middleware/errors');
const queries = require('../db/queries/submissions');
const codeVault = require('../lib/code-vault');
const focusControl = require('../lib/focus-control');
const { explain } = require('../lib/gcc-zh');
const { explain: explainPy } = require('../lib/py-zh');
const { enqueue, enqueueRetry } = require('../judge/queue');

const router = express.Router();

// Express 4 不会自动捕获 async 异常，漏一个就是未处理的 Promise 拒绝
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
// cuid/uuid/nanoid 都能过。限长是为了贴合 VARCHAR(36)
const CLIENT_TOKEN_RE = /^[A-Za-z0-9_-]{8,36}$/;

function parseId(raw) {
  if (!/^\d{1,18}$/.test(String(raw || ''))) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// 突发流量保护：每个学生 60 秒最多提交 20 次，防止脚本刷接口把带宽和判题队列打满。
// 被挡下的提交仍会被前端待发箱留在本地（429 可重试），代码不会丢。
const SUBMIT_MAX_PER_MIN = 20;
const submitHits = new Map();
function submitAllow(userId) {
  const now = Date.now();
  if (submitHits.size > 5000) submitHits.clear();
  const list = (submitHits.get(userId) || []).filter((t) => now - t < 60_000);
  if (list.length >= SUBMIT_MAX_PER_MIN) {
    submitHits.set(userId, list);
    return false;
  }
  list.push(now);
  submitHits.set(userId, list);
  return true;
}

function canView(user, submission) {
  return submission.userId === user.id || user.role === 'teacher';
}

function toResponse(sub, results, isTeacher = false) {
  // 二次裁剪：学生端严格不回传 hidden 点的输入/期望/实际输出；教师端允许查看全部隐藏测试点
  const visibleResults = results.map((r) => {
    const mask = !isTeacher && r.visibility === 'hidden';
    return {
      seq: r.seq,
      visibility: r.visibility,
      verdict: r.verdict,
      timeMs: r.timeMs,
      stdout: mask ? null : r.stdout,
      stderr: mask ? null : r.stderr,
      stdin: mask ? null : r.stdin,
      expectedStdout: mask ? null : r.expectedStdout,
    };
  });

  const lang = sub.language === 'python' ? 'python' : 'cpp';
  const explainFn = lang === 'python' ? explainPy : explain;
  return {
    id: sub.id,
    language: lang,
    status: sub.status,
    verdict: sub.verdict,
    passedTests: sub.passedTests,
    totalTests: sub.totalTests,
    pointsGained: sub.pointsGained || 0,
    voucherGranted: sub.voucherGranted === true,
    compileOutput: sub.compileOutput,
    compileExplanation: sub.compileOutput ? explainFn(sub.compileOutput) : null,
    errorMessage: sub.errorMessage,
    createdAt: sub.createdAt,
    startedAt: sub.startedAt,
    finishedAt: sub.finishedAt,
    results: visibleResults,
  };
}

router.post('/submissions', requireAuth, wrap(async (req, res, next) => {
  const body = req.body || {};
  const { levelSlug, code } = body;
  const hasExplicitLang = body.language !== undefined && body.language !== null && body.language !== '';
  const requestedLang = hasExplicitLang ? String(body.language).toLowerCase() : null;
  if (hasExplicitLang && requestedLang !== 'cpp' && requestedLang !== 'python') {
    throw badRequest('当前仅支持 C++（cpp）或 Python（python）在线评测');
  }
  let language = requestedLang || 'cpp';
  let clientToken = body.clientToken;

  if (typeof levelSlug !== 'string' || !SLUG_RE.test(levelSlug)) {
    throw badRequest('关卡标识不正确，请刷新页面后重试');
  }
  if (typeof code !== 'string' || code.trim() === '') {
    throw badRequest('代码不能为空');
  }
  if (code.length > config.maxCodeChars) {
    throw badRequest(`代码太长了（最多 ${config.maxCodeChars} 个字符），检查是不是粘贴了多余内容`);
  }
  const codeBytes = Buffer.byteLength(code, 'utf8');
  if (codeBytes > config.maxCodeBytes) {
    throw badRequest(`代码太大了（最多 ${Math.floor(config.maxCodeBytes / 1024)} KB），检查是不是粘贴了多余内容`);
  }

  if (clientToken === '' || clientToken === null) clientToken = undefined;
  if (clientToken !== undefined) {
    if (typeof clientToken !== 'string' || !CLIENT_TOKEN_RE.test(clientToken)) {
      throw badRequest('提交标识格式不正确');
    }
  }

  // 课堂管控硬拦截：冻结/黑屏/断键盘/未回全屏时拒绝提交，防 F12 删遮罩绕过
  const focusBlock = await focusControl.checkActionBlocked(req.user);
  if (focusBlock && focusBlock.blocked) {
    return res.status(423).json({ error: { code: focusBlock.code, message: focusBlock.message } });
  }

  // 兜底写入恢复箱并返回 503 SUBMISSION_BACKUP：无论数据库在哪个阶段故障，学生代码都不丢
  const vaultKey = clientToken ? codeVault.keyFor(clientToken, req.user.id) : codeVault.newKey();
  let vaultOk = false;
  const ensureVaultSaved = async () => {
    if (vaultOk) return true;
    try {
      await codeVault.save({
        key: vaultKey,
        userId: req.user.id,
        levelSlug,
        code,
        clientToken,
      });
      vaultOk = true;
    } catch (vaultErr) {
      console.error(`[提交] 代码恢复箱写入失败 ${vaultKey}：`, vaultErr.message);
    }
    return vaultOk;
  };
  const respondBackup = () => res.status(503).json({
    error: {
      code: 'SUBMISSION_BACKUP',
      message: '服务器这会儿太忙，提交没成功，但你的代码已经安全保存（恢复码见下）。' +
        '先别关页面，过几秒点「重新提交」；本地草稿也在。',
      recoveryKey: vaultKey,
    },
  });

  let level;
  let totalTests;
  try {
    // 幂等：学生双击 / 网络重试时，同一个 clientToken 只认一次，不重复扣判题额度
    if (clientToken) {
      const existing = await queries.findLatestByClientToken(req.user.id, clientToken);
      if (existing) {
        return res.status(202).json({
          submissionId: existing.id,
          status: existing.status,
          verdict: existing.verdict,
          deduplicated: true,
        });
      }
    }

    level = await queries.findLevelBySlugForUser(req.user.id, levelSlug);
    if (!level || !level.isPublished) throw notFound('找不到这一关');
    if (!level.unlocked) throw forbidden('这一关还没解锁，先通过上一关吧');

    const allowedLangs = Array.isArray(level.allowedLanguages) && level.allowedLanguages.length
      ? level.allowedLanguages
      : ['cpp', 'python'];
    language = requestedLang || (level.subject === 'python' ? 'python' : 'cpp');
    if (!allowedLangs.includes(language)) {
      throw badRequest(`本题不支持使用 ${language} 语言提交`);
    }

    totalTests = await queries.countTests(level.id);
    if (totalTests === 0) throw badRequest('这一关还没有配置测试点，请联系老师');
  } catch (err) {
    // 4xx 业务错误直接抛出；数据库/系统故障（无 status 或 5xx）立即落恢复箱保底
    if (err && err.status && err.status < 500) throw err;
    if (await ensureVaultSaved()) return respondBackup();
    throw err;
  }

  if (!submitAllow(req.user.id)) {
    return next(tooMany('提交太密了，歇几秒再交；代码已留在本机待发箱，不会丢'));
  }

  /* 写前日志：先落本地恢复箱，再写数据库。
     这一层专门对付「数据库暂时连不上 / 连接池打满 / 网络抖动」，
     哪怕接口最后返回失败，代码也已经安全躺在磁盘上。 */
  await ensureVaultSaved();

  let created;
  try {
    created = await queries.create({
      userId: req.user.id,
      levelId: level.id,
      sourceCode: code,
      codeBytes,
      clientToken,
      totalTests,
      language,
    });
  } catch (err) {
    // 并发双击时唯一索引会撞（23505）：把已存在的那条返回去，别报错吓学生
    if (err.code === '23505' && clientToken) {
      const existing = await queries.findLatestByClientToken(req.user.id, clientToken);
      if (existing) {
        codeVault.markLinked(vaultKey, existing.id).catch(() => {});
        return res.status(202).json({
          submissionId: existing.id,
          status: existing.status,
          verdict: existing.verdict,
          deduplicated: true,
        });
      }
    }
    // 数据库没写成，但恢复箱里有代码：明确告诉学生「代码没丢」，并给恢复码。
    if (vaultOk) return respondBackup();
    throw err;
  }

  // 成功落库后回写关联 id：恢复箱和数据库就能对账，不会变成孤儿文件。
  codeVault.markLinked(vaultKey, created.id).catch((err) => {
    console.error(`[提交] 恢复箱关联失败 ${vaultKey} → #${created.id}：`, err.message);
  });

  // 先落库再入队：入队失败（进程正好挂了 / 排队已满）也只是这条记录留在库里或标失败，
  // 代码已经落库并写进恢复箱，学生点「重新评测」即可，不用重写。
  try {
    const queued = enqueue(created.id);
    if (!queued) {
      console.warn(`[提交] 队列已满或重复，提交 #${created.id} 转失败等待重测`);
      await queries.markFailed(created.id, '现在提交的人太多，排队满了。代码已经保存，过一会儿点「重新评测」即可，不用重写。');
      return res.status(202).json({ submissionId: created.id, status: 'failed', queueFull: true });
    }
  } catch (err) {
    console.error(`[提交] 入队失败 #${created.id}：`, err.message);
    // 不入队就永远不会有人处理它，直接标失败，让「重新评测」可用
    await queries.markFailed(created.id, '排队失败，请点「重新评测」再试一次');
    return res.status(202).json({ submissionId: created.id, status: 'failed' });
  }

  return res.status(202).json({ submissionId: created.id, status: created.status });
}));

router.get('/submissions/:id', requireAuth, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这次提交');

  const sub = await queries.findById(id);
  if (!sub || !canView(req.user, sub)) {
    // 别人的提交一律 404，避免用 id 探测「这个提交存不存在」
    throw notFound('找不到这次提交');
  }

  const isTeacher = Boolean(req.user && req.user.role === 'teacher');
  const results = sub.status === 'queued' ? [] : await queries.results(id, { includeHidden: isTeacher });
  res.status(200).json(toResponse(sub, results, isTeacher));
}));

router.post('/submissions/:id/retry', requireAuth, wrap(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) throw notFound('找不到这次提交');

  const sub = await queries.findById(id);
  if (!sub || !canView(req.user, sub)) throw notFound('找不到这次提交');

  const focusBlock = await focusControl.checkActionBlocked(req.user);
  if (focusBlock && focusBlock.blocked) {
    return res.status(423).json({ error: { code: focusBlock.code, message: focusBlock.message } });
  }

  if (sub.status !== 'failed' || sub.verdict !== 'IE') {
    throw conflict('这次提交不是「评测失败」，不能重新评测');
  }

  // 用 sub.userId 而不是 req.user.id：老师帮学生重测时，记录仍属于学生
  const reset = await queries.resetForRetry(id, sub.userId);
  if (!reset) {
    // 并发重测：另一次请求已经把它退回 queued 了
    throw conflict('这次提交已经在重新评测了，请稍等');
  }

  let enqueued = false;
  try {
    enqueued = enqueueRetry(id);
  } catch (err) {
    console.error(`[提交] 重测入队失败 #${id}：`, err.message);
    await queries.markFailed(id, '排队失败，请点「重新评测」再试一次');
    throw err;
  }
  if (!enqueued) {
    console.warn(`[提交] 重测队列已满或重复，提交 #${id} 回退为失败等待重试`);
    await queries.markFailed(id, '当前判题队列已满，请稍后重试');
    return res.status(503).json({
      error: {
        code: 'QUEUE_FULL',
        message: '当前判题队列已满，请稍后再试',
      },
    });
  }

  return res.status(202).json({ submissionId: id, status: 'queued' });
}));

module.exports = router;
