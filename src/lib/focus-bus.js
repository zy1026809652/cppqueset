'use strict';

/**
 * focus-bus.js —— 课堂管控 SSE 实时事件总线（零外部依赖，进程内轻量分发）
 *
 * 为学生端与教师端分别维护 EventSource 长连接集合，支持：
 *   - 单用户多标签页同步推送（每人上限 MAX_PER_USER 条，超出关闭最旧连接防泄漏）
 *   - 25 秒注释心跳保活（穿透 Nginx/Caddy 空闲超时）
 *   - 断开连接自动回收
 */

const MAX_PER_USER = 6;
const PING_MS = 25000;

const studentStreams = new Map(); // studentId(str) -> Set<res>
const teacherStreams = new Map(); // teacherId(str) -> Set<res>

function writeEvent(res, event, data) {
  if (!res || res.writableEnded || res.destroyed) return false;
  try {
    const payload = typeof data === 'string' ? data : JSON.stringify(data == null ? {} : data);
    res.write(`event: ${event}\ndata: ${payload}\n\n`);
    if (typeof res.flush === 'function') res.flush();
    return true;
  } catch {
    return false;
  }
}

function attach(map, key, res) {
  const k = String(key);
  let set = map.get(k);
  if (!set) {
    set = new Set();
    map.set(k, set);
  }
  while (set.size >= MAX_PER_USER) {
    const oldest = set.values().next().value;
    set.delete(oldest);
    try { oldest.end(); } catch { /* ignore */ }
  }
  set.add(res);

  const ping = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(ping);
      return;
    }
    try {
      res.write(': ping\n\n');
      if (typeof res.flush === 'function') res.flush();
    } catch {
      clearInterval(ping);
    }
  }, PING_MS);
  if (typeof ping.unref === 'function') ping.unref();

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearInterval(ping);
    const cur = map.get(k);
    if (cur) {
      cur.delete(res);
      if (cur.size === 0) map.delete(k);
    }
  };
  res.on('close', cleanup);
  res.on('error', cleanup);
  return cleanup;
}

function attachStudent(studentId, res) {
  return attach(studentStreams, studentId, res);
}

function attachTeacher(teacherId, res) {
  return attach(teacherStreams, teacherId, res);
}

function pushToOne(map, key, event, data) {
  const set = map.get(String(key));
  if (!set || set.size === 0) return 0;
  let sent = 0;
  for (const res of Array.from(set)) {
    if (writeEvent(res, event, data)) sent += 1;
    else set.delete(res);
  }
  if (set.size === 0) map.delete(String(key));
  return sent;
}

function pushToStudents(studentIds, event, data) {
  let total = 0;
  if (!Array.isArray(studentIds)) return 0;
  for (const id of studentIds) {
    total += pushToOne(studentStreams, id, event, data);
  }
  return total;
}

function pushToStudent(studentId, event, data) {
  return pushToOne(studentStreams, studentId, event, data);
}

function pushToTeacher(teacherId, event, data) {
  if (teacherId == null) return 0;
  return pushToOne(teacherStreams, teacherId, event, data);
}

function stats() {
  let students = 0;
  let teachers = 0;
  for (const s of studentStreams.values()) students += s.size;
  for (const s of teacherStreams.values()) teachers += s.size;
  return { studentUsers: studentStreams.size, studentStreams: students, teacherUsers: teacherStreams.size, teacherStreams: teachers };
}

module.exports = {
  attachStudent,
  attachTeacher,
  pushToStudent,
  pushToStudents,
  pushToTeacher,
  writeEvent,
  stats,
};
