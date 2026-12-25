'use strict';

/**
 * focus.js —— 课堂专注控制路由
 *
 * 学生端：心跳 / 锁状态查询 / 下线标记（仅登录学生本人）
 * 教师端：在线名册 / 批量启用 / 批量解除（requireTeacher + 按 teacher_id 隔离）
 */

const express = require('express');
const { requireAuth, requireTeacher } = require('../middleware/auth');
const { badRequest } = require('../middleware/errors');
const focus = require('../lib/focus-control');

const router = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 心跳节流：同一学生 2 秒内重复上报直接回状态，不反复写库
const lastBeat = new Map();
const BEAT_MIN_MS = 2000;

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
  const now = Date.now();
  const prev = lastBeat.get(String(req.user.id)) || 0;
  if (now - prev >= BEAT_MIN_MS) {
    lastBeat.set(String(req.user.id), now);
    if (lastBeat.size > 2000) {
      for (const [k, t] of lastBeat) if (now - t > 10 * 60 * 1000) lastBeat.delete(k);
    }
    const data = await focus.heartbeat(req.user, req.session, (req.body || {}).bootId);
    res.set('Cache-Control', 'no-store');
    return res.json(data);
  }
  const state = await focus.getFocusState(req.user.id);
  res.set('Cache-Control', 'no-store');
  return res.json({ ok: true, ...state, throttled: true });
}));

router.post('/focus/offline', requireAuth, wrap(async (req, res) => {
  if (req.user.role !== 'student') return res.json({ ok: true });
  lastBeat.delete(String(req.user.id));
  await focus.markOffline(req.user.id, req.session && req.session.id);
  res.json({ ok: true });
}));

router.get('/admin/focus/roster', requireTeacher, wrap(async (req, res) => {
  const roster = await focus.getRoster(req.user.id);
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, ...roster });
}));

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
