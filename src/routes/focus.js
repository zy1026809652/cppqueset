'use strict';

/**
 * focus.js —— 极域风格课堂管控路由
 *
 * 学生端：SSE 实时流 / 心跳 / 违纪上报 / 状态查询 / 下线标记
 * 教师端：SSE 实时流 / 在线态势名册 / 4 类强制跳转目录 / 批量管控 / 一键解除
 */

const express = require('express');
const { requireAuth, requireTeacher } = require('../middleware/auth');
const { badRequest } = require('../middleware/errors');
const focus = require('../lib/focus-control');
const bus = require('../lib/focus-bus');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 心跳节流：同一学生 1.5 秒内重复且未变更页面时直接回状态，避免写库压力
const lastBeat = new Map();
const BEAT_MIN_MS = 1500;
const lastViolation = new Map();
const VIOLATION_MIN_MS = 800;

function initSse(req, res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
  if (req.socket && typeof req.socket.setTimeout === 'function') req.socket.setTimeout(0);
}

/* ------------------------------------------------------------ 学生端 */

router.get('/focus/stream', requireAuth, wrap(async (req, res) => {
  initSse(req, res);
  if (req.user.role !== 'student') {
    bus.writeEvent(res, 'state', { ok: true, teacher: true, locked: false });
    return res.end();
  }
  bus.attachStudent(req.user.id, res);
  const state = await focus.getFocusState(req.user.id);
  bus.writeEvent(res, 'state', state);
}));

router.get('/focus/status', requireAuth, wrap(async (req, res) => {
  if (req.user.role !== 'student') {
    return res.json({ ok: true, teacher: true, locked: false, online: false });
  }
  const state = await focus.getFocusState(req.user.id);
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, ...state });
}));

router.post('/focus/heartbeat', requireAuth, wrap(async (req, res) => {
  if (req.user.role !== 'student') {
    return res.json({ ok: true, teacher: true, locked: false });
  }
  const body = req.body || {};
  const now = Date.now();
  const key = String(req.user.id);
  const prev = lastBeat.get(key) || { at: 0, hash: '', tabHidden: null };
  const hashChanged = typeof body.currentHash === 'string' && body.currentHash !== prev.hash;
  const tabChanged = typeof body.tabHidden === 'boolean' && body.tabHidden !== prev.tabHidden;
  if (hashChanged || tabChanged || body.force === true || now - prev.at >= BEAT_MIN_MS) {
    lastBeat.set(key, {
      at: now,
      hash: typeof body.currentHash === 'string' ? body.currentHash : prev.hash,
      tabHidden: typeof body.tabHidden === 'boolean' ? body.tabHidden : prev.tabHidden,
    });
    if (lastBeat.size > 2000) {
      for (const [k, v] of lastBeat) if (now - v.at > 10 * 60 * 1000) lastBeat.delete(k);
    }
    const data = await focus.heartbeat(req.user, req.session, body);
    res.set('Cache-Control', 'no-store');
    return res.json(data);
  }
  const state = await focus.getFocusState(req.user.id);
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, ...state, throttled: true });
}));

router.post('/focus/violation', requireAuth, wrap(async (req, res) => {
  if (req.user.role !== 'student') return res.json({ ok: true, teacher: true });
  const body = req.body || {};
  const now = Date.now();
  const key = String(req.user.id);
  if (body.durationOnly !== true) {
    const prevAt = lastViolation.get(key) || 0;
    if (now - prevAt < VIOLATION_MIN_MS) {
      const state = await focus.getFocusState(req.user.id);
      return res.json({ ok: true, ...state, throttled: true });
    }
    lastViolation.set(key, now);
    if (lastViolation.size > 2000) {
      for (const [k, t] of lastViolation) if (now - t > 10 * 60 * 1000) lastViolation.delete(k);
    }
  }
  const data = await focus.recordViolation(req.user, body);
  res.set('Cache-Control', 'no-store');
  return res.json(data);
}));

router.post('/focus/offline', requireAuth, wrap(async (req, res) => {
  if (req.user.role !== 'student') return res.json({ ok: true });
  lastBeat.delete(String(req.user.id));
  await focus.markOffline(req.user.id, req.session && req.session.id);
  res.json({ ok: true });
}));

/* ------------------------------------------------------------ 教师端 */

router.get('/admin/focus/stream', requireTeacher, wrap(async (req, res) => {
  initSse(req, res);
  bus.attachTeacher(req.user.id, res);
  bus.writeEvent(res, 'ready', { ok: true, at: Date.now() });
}));

router.get('/admin/focus/roster', requireTeacher, wrap(async (req, res) => {
  const roster = await focus.getRoster(req.user.id);
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, ...roster });
}));

router.get('/admin/focus/targets', requireTeacher, wrap(async (req, res) => {
  const targets = await focus.getJumpTargets();
  res.set('Cache-Control', 'private, max-age=30');
  res.json({ ok: true, ...targets });
}));

/** 一键下载 Windows Edge/Chrome Kiosk 无标签栏上课专窗启动器（发给学生双击即可） */
router.get('/admin/focus/kiosk-launcher', requireTeacher, wrap(async (req, res) => {
  const proto = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const rawHost = String(req.get('host') || '129.204.5.3').replace(/[^a-zA-Z0-9.:-]/g, '');
  const targetUrl = `${proto}://${rawHost}/?kiosk=1`;
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    'title 小铁匠少儿编程 · 专注上课专窗',
    `set "TARGET=${targetUrl}"`,
    'set "PROFILE=%LOCALAPPDATA%\\SmallBlacksmithKiosk"',
    '',
    'set "EDGE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not exist "%EDGE%" set "EDGE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'set "CHROME=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not exist "%CHROME%" set "CHROME=%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"',
    '',
    'if exist "%EDGE%" (',
    '  start "" "%EDGE%" --kiosk "%TARGET%" --edge-kiosk-type=fullscreen --no-first-run --disable-session-crashed-bubble --user-data-dir="%PROFILE%"',
    '  exit /b 0',
    ')',
    'if exist "%CHROME%" (',
    '  start "" "%CHROME%" --kiosk "%TARGET%" --no-first-run --disable-session-crashed-bubble --user-data-dir="%PROFILE%"',
    '  exit /b 0',
    ')',
    '',
    'echo 未找到 Microsoft Edge 或 Google Chrome，请先安装其中任意一个浏览器。',
    'pause',
    '',
  ];
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', 'attachment; filename="xiaotiejiang-kiosk.bat"; filename*=UTF-8\'\'%E5%B0%8F%E9%93%81%E5%8C%A0%E4%B8%8A%E8%AF%BE%E4%B8%93%E7%AA%97.bat');
  res.setHeader('Cache-Control', 'no-store');
  res.send(lines.join('\r\n'));
}));

router.post('/admin/focus/apply', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const hasScope = Boolean(
    body.selectAllOnline
    || (typeof body.cohort === 'string' && body.cohort.trim())
    || (Array.isArray(body.studentIds) && body.studentIds.length),
  );
  if (!hasScope) throw badRequest('请先选择管控对象（全部在线 / 班级 / 勾选学生）');
  if (!body.patch && !body.navigate) throw badRequest('请指定要下发的管控指令或跳转目标');
  const result = await focus.applyControls(req.user.id, req.user.id, {
    selectAllOnline: Boolean(body.selectAllOnline),
    cohort: body.cohort,
    studentIds: body.studentIds,
    patch: body.patch,
    navigate: body.navigate,
    durationMin: body.durationMin,
  });
  res.json(result);
}));

router.post('/admin/focus/release', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const hasScope = Boolean(
    body.unlockAll
    || (typeof body.cohort === 'string' && body.cohort.trim())
    || (Array.isArray(body.studentIds) && body.studentIds.length),
  );
  if (!hasScope) throw badRequest('请先选择要解除管控的学生');
  const result = await focus.releaseControls(req.user.id, {
    unlockAll: Boolean(body.unlockAll),
    cohort: body.cohort,
    studentIds: body.studentIds,
    unfreezeOnly: Boolean(body.unfreezeOnly),
    clearViolations: Boolean(body.clearViolations),
  });
  res.json(result);
}));

/* 兼容旧接口 */
router.post('/admin/focus/lock', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const ids = body.selectAllOnline
    ? (await focus.getRoster(req.user.id)).students.filter((s) => s.online).map((s) => s.id)
    : body.studentIds;
  if (!Array.isArray(ids) || !ids.length) {
    throw badRequest('请先勾选要管控的在线学生');
  }
  const result = await focus.lockStudents(req.user.id, req.user.id, ids, body.reason);
  if (!result.locked.length && !result.skippedOffline.length) {
    throw badRequest('所选学生不在你的班级名单里，请刷新后重试');
  }
  res.json(result);
}));

router.post('/admin/focus/unlock', requireTeacher, wrap(async (req, res) => {
  const body = req.body || {};
  const ids = body.unlockAll
    ? (await focus.getRoster(req.user.id)).students.filter((s) => s.locked).map((s) => s.id)
    : body.studentIds;
  if (!Array.isArray(ids) || !ids.length) {
    throw badRequest('请先勾选要解除管控的学生');
  }
  const result = await focus.unlockStudents(req.user.id, ids);
  res.json(result);
}));

module.exports = router;
