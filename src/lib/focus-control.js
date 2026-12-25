'use strict';

/**
 * focus-control.js —— 课堂专注控制（在线状态 + 批量锁）
 *
 * 口径与边界：
 *   1. 「在线」= 已登录有效会话的学生，且 60 秒内有心跳。
 *      心跳由学生端每 10 秒上报一次；退出登录后停止心跳（或主动 offline）。
 *   2. 锁只作用于「当前老师名下、未归档、未删除、且在线」的学生。
 *      离线学生一律跳过，团队/跨教师账号一律不可触碰。
 *   3. 锁状态持久化在 classroom_presence，学生刷新、关页重开、退出重登
 *      都无法自行解除（服务端仍持锁，重新登录立即再次锁住）。
 *   4. 「仅重启设备后恢复」在 Web 层的落地：设备重启必然导致心跳长时间
 *      中断，超过 rebootGraceMs（默认 5 分钟）后服务端自动释放该锁；
 *      而刷新/关标签秒开/重登的中断远小于宽限期，锁保持。
 *      教师端另保留主动解除按钮作为误锁安全阀，需二次确认。
 *   5. Web 平台不能禁止浏览器保留快捷键（Ctrl+T / Ctrl+N / 点击 + 号 /
 *      地址栏导航）或强制结束浏览器进程；学生端会拦截页面内一切可触发
 *      新标签页与离开本页的操作，并全屏聚焦保持 + 明确提示。
 */

const crypto = require('node:crypto');
const { query } = require('../db/pool');

const ONLINE_WINDOW_MS = 60 * 1000;
const DEFAULT_REBOOT_GRACE_MS = 5 * 60 * 1000;
const MAX_REASON_LEN = 120;
const MAX_BATCH = 200;

function rebootGraceMs() {
  const raw = process.env.FOCUS_REBOOT_GRACE_MS;
  if (raw === undefined || raw === '') return DEFAULT_REBOOT_GRACE_MS;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return DEFAULT_REBOOT_GRACE_MS;
  return Math.min(24 * 60 * 60 * 1000, Math.floor(n));
}

function parseId(raw) {
  if (!/^\d{1,18}$/.test(String(raw || ''))) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function cleanReason(raw) {
  return String(raw === null || raw === undefined ? '' : raw)
    .trim()
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, MAX_REASON_LEN) || '课堂专注管控';
}

function stateFromRow(row) {
  if (!row) {
    return { locked: false, lockVersion: '', lockReason: '', lockedAt: null, online: false, lastSeenAt: null };
  }
  const lastSeen = row.lastSeenAt ? new Date(row.lastSeenAt).getTime() : 0;
  const online = Boolean(lastSeen && Date.now() - lastSeen <= ONLINE_WINDOW_MS);
  return {
    locked: Boolean(row.focusLocked),
    lockVersion: String(row.lockVersion || ''),
    lockReason: String(row.lockReason || ''),
    lockedAt: row.lockedAt || null,
    online,
    lastSeenAt: row.lastSeenAt || null,
  };
}

/** 心跳长时间中断视为设备重启，释放旧锁（仅针对指定老师，避免影响其他班） */
async function autoReleaseStaleLocks(teacherId = null) {
  const grace = rebootGraceMs();
  if (grace <= 0) return 0;
  const cutoff = new Date(Date.now() - grace).toISOString();
  const { rowCount } = await query(
    `UPDATE classroom_presence
        SET focus_locked = FALSE,
            lock_version = '',
            lock_reason = '',
            locked_at = NULL,
            locked_by = NULL,
            updated_at = now()
      WHERE focus_locked = TRUE
        AND last_seen_at < $1::timestamptz
        AND ($2::bigint IS NULL OR teacher_id = $2)`,
    [cutoff, teacherId],
  );
  return rowCount || 0;
}

/** 学生端读取当前锁状态（只读，不刷新心跳） */
async function getFocusState(studentId) {
  await autoReleaseStaleLocks();
  const { rows } = await query(
    `SELECT focus_locked AS "focusLocked",
            lock_version AS "lockVersion",
            lock_reason AS "lockReason",
            locked_at AS "lockedAt",
            last_seen_at AS "lastSeenAt"
       FROM classroom_presence
      WHERE student_id = $1`,
    [studentId],
  );
  return { ...stateFromRow(rows[0]), serverTime: Date.now(), rebootGraceMs: rebootGraceMs() };
}

/** 学生端心跳：刷新在线时间并回传锁状态 */
async function heartbeat(user, session, bootId = '') {
  const studentId = Number(user.id);
  const teacherId = parseId(user.teacherId ?? user.teacher_id);
  const cleanBoot = String(bootId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const sid = String(session && session.id ? session.id : '').slice(0, 64);

  await autoReleaseStaleLocks();

  if (teacherId) {
    await query(
      `INSERT INTO classroom_presence (
         student_id, teacher_id, session_id, boot_id, last_seen_at, updated_at
       )
       VALUES ($1, $2, $3, $4, now(), now())
       ON CONFLICT (student_id) DO UPDATE SET
         teacher_id = EXCLUDED.teacher_id,
         session_id = EXCLUDED.session_id,
         boot_id = EXCLUDED.boot_id,
         last_seen_at = now(),
         updated_at = now()`,
      [studentId, teacherId, sid, cleanBoot],
    );
  }

  const state = await getFocusState(studentId);
  return { ok: true, ...state };
}

/** 学生主动退出登录时清除在线标记（锁记录保留，重登即刻恢复管控） */
async function markOffline(studentId, sessionId = '') {
  if (sessionId) {
    await query(
      `UPDATE classroom_presence
          SET last_seen_at = now() - interval '2 minutes',
              updated_at = now()
        WHERE student_id = $1 AND session_id = $2`,
      [studentId, sessionId],
    );
  } else {
    await query(
      `UPDATE classroom_presence
          SET last_seen_at = now() - interval '2 minutes',
              updated_at = now()
        WHERE student_id = $1`,
      [studentId],
    );
  }
  return { ok: true };
}

/** 教师端在线名册（按教师严格隔离） */
async function getRoster(teacherId) {
  await autoReleaseStaleLocks(teacherId);
  const { rows } = await query(
    `SELECT u.id,
            u.username,
            u.display_name AS "displayName",
            u.cohort,
            p.last_seen_at AS "lastSeenAt",
            p.focus_locked AS "focusLocked",
            p.lock_version AS "lockVersion",
            p.lock_reason AS "lockReason",
            p.locked_at AS "lockedAt"
       FROM users u
       LEFT JOIN classroom_presence p ON p.student_id = u.id
      WHERE u.teacher_id = $1
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND u.deleted_at IS NULL
      ORDER BY (p.last_seen_at >= now() - interval '60 seconds') DESC,
               u.display_name ASC,
               u.username ASC`,
    [teacherId],
  );

  const students = rows.map((r) => {
    const st = stateFromRow(r);
    return {
      id: String(r.id),
      username: r.username,
      displayName: r.displayName,
      cohort: r.cohort || null,
      online: st.online,
      locked: st.locked,
      lockVersion: st.lockVersion,
      lockReason: st.lockReason,
      lockedAt: st.lockedAt,
      lastSeenAt: st.lastSeenAt,
    };
  });

  return {
    students,
    onlineCount: students.filter((s) => s.online).length,
    offlineCount: students.filter((s) => !s.online).length,
    lockedCount: students.filter((s) => s.locked).length,
    generatedAt: new Date().toISOString(),
    rebootGraceMs: rebootGraceMs(),
  };
}

/** 批量启用管控：仅对当前教师名下在线学生生效 */
async function lockStudents(teacherId, actorId, rawIds, reason) {
  await autoReleaseStaleLocks(teacherId);
  const ids = Array.from(new Set((Array.isArray(rawIds) ? rawIds : []).map(parseId).filter(Boolean)))
    .slice(0, MAX_BATCH);
  if (!ids.length) return { ok: true, locked: [], skippedOffline: [], reason: cleanReason(reason) };

  const { rows } = await query(
    `SELECT u.id,
            p.last_seen_at AS "lastSeenAt",
            p.focus_locked AS "focusLocked"
       FROM users u
       LEFT JOIN classroom_presence p ON p.student_id = u.id
      WHERE u.id = ANY($1::bigint[])
        AND u.teacher_id = $2
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND u.deleted_at IS NULL`,
    [ids, teacherId],
  );

  const byId = new Map(rows.map((r) => [String(r.id), r]));
  const onlineIds = [];
  const skippedOffline = [];
  for (const id of ids) {
    const r = byId.get(String(id));
    if (!r) continue; // 不属于本老师 / 不存在：静默跳过，不泄露账号存在性
    if (stateFromRow(r).online) onlineIds.push(id);
    else skippedOffline.push(String(id));
  }
  if (!onlineIds.length) {
    return { ok: true, locked: [], skippedOffline, reason: cleanReason(reason) };
  }

  const version = crypto.randomBytes(6).toString('hex');
  const lockReason = cleanReason(reason);
  const upd = await query(
    `UPDATE classroom_presence
        SET focus_locked = TRUE,
            lock_version = $3,
            lock_reason = $4,
            locked_at = now(),
            locked_by = $5,
            updated_at = now()
      WHERE student_id = ANY($1::bigint[])
        AND teacher_id = $2
        AND last_seen_at >= now() - interval '60 seconds'
      RETURNING student_id AS "studentId", lock_version AS "lockVersion"`,
    [onlineIds, teacherId, version, lockReason, actorId],
  );

  return {
    ok: true,
    locked: upd.rows.map((r) => ({ id: String(r.studentId), lockVersion: r.lockVersion })),
    skippedOffline,
    reason: lockReason,
    lockVersion: version,
  };
}

/** 批量解除管控（教师安全阀） */
async function unlockStudents(teacherId, rawIds) {
  const ids = Array.from(new Set((Array.isArray(rawIds) ? rawIds : []).map(parseId).filter(Boolean)))
    .slice(0, MAX_BATCH);
  if (!ids.length) return { ok: true, unlocked: [] };

  const { rows } = await query(
    `UPDATE classroom_presence
        SET focus_locked = FALSE,
            lock_version = '',
            lock_reason = '',
            locked_at = NULL,
            locked_by = NULL,
            updated_at = now()
      WHERE student_id = ANY($1::bigint[])
        AND teacher_id = $2
        AND focus_locked = TRUE
        AND EXISTS (
          SELECT 1 FROM users u
           WHERE u.id = classroom_presence.student_id
             AND u.teacher_id = $2
             AND u.role = 'student'
             AND u.is_archived = FALSE
             AND u.deleted_at IS NULL
        )
      RETURNING student_id AS "studentId"`,
    [ids, teacherId],
  );
  return { ok: true, unlocked: rows.map((r) => String(r.studentId)) };
}

module.exports = {
  ONLINE_WINDOW_MS,
  DEFAULT_REBOOT_GRACE_MS,
  rebootGraceMs,
  autoReleaseStaleLocks,
  getFocusState,
  heartbeat,
  markOffline,
  getRoster,
  lockStudents,
  unlockStudents,
};
