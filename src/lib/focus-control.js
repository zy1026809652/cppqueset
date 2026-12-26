'use strict';

/**
 * focus-control.js —— 极域风格 · 浏览器课堂管控中心（服务端核心）
 *
 * 设计要点：
 *   1. 在线口径：已登录有效会话的学生，且 60 秒内有心跳（heartbeat 或 SSE）。
 *   2. 严格隔离：所有查询与下发严格限定 teacher_id = 当前教师，跳过离线/已归档/已删除学生。
 *   3. 独立多维管控（controls_json）：
 *        fullscreen      强制全屏 + 防切屏闭环
 *        blockKeyboard   独立切断键盘（画面保持可读）
 *        blockMouse      独立切断鼠标（画面保持可读）
 *        blackout        一键黑屏肃静（同时断键鼠 + 居中广播语）
 *        blockPaste      禁止粘贴代码（防直接抄答案）
 *        pinRoute        锁死目标路由（配合强制跳转）
 *        pinLabel        锁死目标可读名称
 *        autoFreezeAfter 切屏违纪达 N 次自动冻结（0=不自动冻结）
 *        frozen          已被冻结，必须由老师手动「放行」
 *        broadcast       广播语 / 提示语（<=120 字）
 *   4. 双保险：刷新/重登自动续锁；可调课时长自动过期（默认 45 分钟，可选 15/45/90/手动），
 *      外加教师端「一键全部解除」安全阀。
 *   5. 实时通道：所有管控变更、违纪上报与页面变化通过 focus-bus SSE 毫秒级推送。
 */

const crypto = require('node:crypto');
const { query } = require('../db/pool');
const bus = require('./focus-bus');

const ONLINE_WINDOW_MS = 60 * 1000;
const CONTROL_DISCONNECT_MS = 18 * 1000;
const MULTI_TAB_WINDOW_MS = 12 * 1000;
const DEFAULT_DURATION_MIN = 45;
const MAX_DURATION_MIN = 240;
const MAX_REASON_LEN = 120;
const MAX_LABEL_LEN = 120;
const MAX_BATCH = 250;
const MAX_VIOLATION_SEC = 3600;
const ROUTE_RE = /^#\/(?:level\/[a-z0-9_-]{1,80}|knowledge(?:\/[a-z0-9_-]{1,80}|#kb-mod-\d{1,3})?|gesp|rescue|map|progress)$/i;
const VIOLATION_KINDS = new Map([
  ['exit_fullscreen', '退出全屏'],
  ['tab_hidden', '切走标签页'],
  ['window_blur', '切换窗口'],
  ['missing_fullscreen', '未保持全屏'],
  ['dom_tamper', '篡改管控遮罩'],
  ['devtools_open', '打开开发者工具'],
  ['multi_tab', '多开标签/窗口'],
  ['paste_attempt', '尝试绕过粘贴限制'],
]);

let lastExpireSweepMs = 0;
let targetsCache = null;
let targetsCacheAt = 0;

function parseId(raw) {
  if (!/^\d{1,18}$/.test(String(raw || ''))) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function cleanText(raw, maxLen = MAX_REASON_LEN, fallback = '') {
  const s = String(raw === null || raw === undefined ? '' : raw)
    .trim()
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, maxLen);
  return s || fallback;
}

function sanitizeRoute(raw) {
  const s = String(raw || '').trim().slice(0, 160);
  if (!s) return '';
  if (!ROUTE_RE.test(s)) return '';
  return s;
}

function emptyControls() {
  return {
    fullscreen: false,
    blockKeyboard: false,
    blockMouse: false,
    blackout: false,
    blockPaste: false,
    pinRoute: '',
    pinLabel: '',
    autoFreezeAfter: 0,
    frozen: false,
    broadcast: '',
  };
}

function normalizeControls(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const afRaw = Number(src.autoFreezeAfter);
  const autoFreezeAfter = Number.isFinite(afRaw)
    ? Math.max(0, Math.min(20, Math.floor(afRaw)))
    : 0;
  const pinRoute = sanitizeRoute(src.pinRoute);
  return {
    fullscreen: Boolean(src.fullscreen),
    blockKeyboard: Boolean(src.blockKeyboard),
    blockMouse: Boolean(src.blockMouse),
    blackout: Boolean(src.blackout),
    blockPaste: Boolean(src.blockPaste),
    pinRoute,
    pinLabel: pinRoute ? cleanText(src.pinLabel, MAX_LABEL_LEN, '') : '',
    autoFreezeAfter,
    frozen: Boolean(src.frozen),
    broadcast: cleanText(src.broadcast, MAX_REASON_LEN, ''),
  };
}

function hasActiveControls(c) {
  if (!c || typeof c !== 'object') return false;
  return Boolean(
    c.fullscreen
    || c.blockKeyboard
    || c.blockMouse
    || c.blackout
    || c.blockPaste
    || c.pinRoute
    || c.frozen,
  );
}

function isOnlineRow(row, nowMs = Date.now()) {
  if (!row || !row.lastSeenAt) return false;
  const ts = new Date(row.lastSeenAt).getTime();
  return Boolean(ts && nowMs - ts <= ONLINE_WINDOW_MS);
}

function stateFromRow(row) {
  if (!row) {
    return {
      locked: false,
      lockVersion: '',
      lockReason: '',
      lockedAt: null,
      expiresAt: null,
      online: false,
      lastSeenAt: null,
      controls: emptyControls(),
      navSeq: 0,
      navTarget: '',
      navLabel: '',
      currentHash: '',
      currentLabel: '',
      isFullscreen: false,
      tabHidden: false,
      tabHiddenSince: null,
      isKiosk: false,
      violationCount: 0,
      violationSec: 0,
      lastViolationAt: null,
      lastViolationReason: '',
      serverTime: Date.now(),
    };
  }
  const controls = normalizeControls(row.controlsJson);
  const legacyLocked = Boolean(row.focusLocked);
  // 兼容旧版单锁记录（controls_json 为空但 focus_locked=true）
  if (legacyLocked && !hasActiveControls(controls)) {
    controls.blackout = true;
    controls.fullscreen = true;
    controls.broadcast = cleanText(row.lockReason, MAX_REASON_LEN, '课堂专注管控');
  }
  const active = hasActiveControls(controls);
  return {
    locked: active,
    lockVersion: String(row.lockVersion || ''),
    lockReason: String(controls.broadcast || row.lockReason || ''),
    lockedAt: row.lockedAt || null,
    expiresAt: row.expiresAt || null,
    online: isOnlineRow(row),
    lastSeenAt: row.lastSeenAt || null,
    controls,
    navSeq: Number(row.navSeq || 0),
    navTarget: sanitizeRoute(row.navTarget),
    navLabel: cleanText(row.navLabel, MAX_LABEL_LEN, ''),
    currentHash: sanitizeRoute(row.currentHash) || cleanText(row.currentHash, 160, ''),
    currentLabel: cleanText(row.currentLabel, MAX_LABEL_LEN, ''),
    isFullscreen: Boolean(row.isFullscreen),
    tabHidden: Boolean(row.tabHidden),
    tabHiddenSince: row.tabHiddenSince || null,
    isKiosk: Boolean(row.isKiosk),
    violationCount: Math.max(0, Number(row.violationCount || 0)),
    violationSec: Math.max(0, Number(row.violationSec || 0)),
    lastViolationAt: row.lastViolationAt || null,
    lastViolationReason: cleanText(row.lastViolationReason, 80, ''),
    serverTime: Date.now(),
  };
}

const SELECT_STATE_COLS = `
  focus_locked AS "focusLocked",
  lock_version AS "lockVersion",
  lock_reason AS "lockReason",
  locked_at AS "lockedAt",
  expires_at AS "expiresAt",
  last_seen_at AS "lastSeenAt",
  controls_json AS "controlsJson",
  nav_seq AS "navSeq",
  nav_target AS "navTarget",
  nav_label AS "navLabel",
  current_hash AS "currentHash",
  current_label AS "currentLabel",
  is_fullscreen AS "isFullscreen",
  tab_hidden AS "tabHidden",
  tab_hidden_since AS "tabHiddenSince",
  is_kiosk AS "isKiosk",
  violation_count AS "violationCount",
  violation_sec AS "violationSec",
  last_violation_at AS "lastViolationAt",
  last_violation_reason AS "lastViolationReason"
`;

/** 自动释放已到达课时长上限（expires_at <= now()）的管控，并实时通知学生与老师 */
async function autoReleaseExpiredControls(teacherId = null, force = false) {
  const now = Date.now();
  if (!force && teacherId == null && now - lastExpireSweepMs < 2000) return 0;
  if (teacherId == null) lastExpireSweepMs = now;

  const { rows } = await query(
    `UPDATE classroom_presence
        SET focus_locked = FALSE,
            lock_version = '',
            lock_reason = '',
            locked_at = NULL,
            locked_by = NULL,
            expires_at = NULL,
            controls_json = '{}'::jsonb,
            updated_at = now()
      WHERE expires_at IS NOT NULL
        AND expires_at <= now()
        AND ($1::bigint IS NULL OR teacher_id = $1)
      RETURNING student_id AS "studentId", teacher_id AS "teacherId", ${SELECT_STATE_COLS}`,
    [teacherId],
  );
  if (!rows.length) return 0;

  const teachers = new Set();
  for (const r of rows) {
    teachers.add(String(r.teacherId));
    bus.pushToStudent(r.studentId, 'state', stateFromRow(r));
  }
  for (const tid of teachers) {
    bus.pushToTeacher(tid, 'roster_refresh', { reason: 'expired', count: rows.length });
  }
  return rows.length;
}

/** 学生端读取当前管控状态（只读，不刷新心跳） */
async function getFocusState(studentId) {
  await autoReleaseExpiredControls(null);
  const { rows } = await query(
    `SELECT ${SELECT_STATE_COLS}
       FROM classroom_presence
      WHERE student_id = $1`,
    [studentId],
  );
  return stateFromRow(rows[0]);
}

/** 学生端心跳：刷新在线时间、当前页与全屏状态，回传最新管控状态 */
async function heartbeat(user, session, payload = {}) {
  const studentId = Number(user.id);
  const teacherId = parseId(user.teacherId ?? user.teacher_id);
  const p = payload && typeof payload === 'object' ? payload : {};
  const cleanBoot = String(p.bootId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const sid = String(session && session.id ? session.id : '').slice(0, 64);
  const hasPage = typeof p.currentHash === 'string';
  const curHash = hasPage ? (sanitizeRoute(p.currentHash) || cleanText(p.currentHash, 160, '')) : null;
  const curLabel = typeof p.currentLabel === 'string' ? cleanText(p.currentLabel, MAX_LABEL_LEN, '') : null;
  const isFs = typeof p.isFullscreen === 'boolean' ? p.isFullscreen : null;
  const tabHidden = typeof p.tabHidden === 'boolean' ? p.tabHidden : null;
  const isKiosk = typeof p.isKiosk === 'boolean' ? p.isKiosk : null;

  await autoReleaseExpiredControls(teacherId || null);

  let notifyTeacher = false;
  let prevState = null;
  let multiTabDetected = false;

  if (teacherId) {
    const prev = await query(
      `SELECT last_seen_at AS "lastSeenAt",
              boot_id AS "bootId",
              current_hash AS "currentHash",
              is_fullscreen AS "isFullscreen",
              tab_hidden AS "tabHidden",
              is_kiosk AS "isKiosk",
              focus_locked AS "focusLocked",
              controls_json AS "controlsJson"
         FROM classroom_presence
        WHERE student_id = $1`,
      [studentId],
    );
    prevState = prev.rows[0] || null;
    const wasOnline = isOnlineRow(prevState);
    const prevTs = prevState && prevState.lastSeenAt ? new Date(prevState.lastSeenAt).getTime() : 0;
    const prevBoot = String((prevState && prevState.bootId) || '');
    const prevActive = prevState && (Boolean(prevState.focusLocked) || hasActiveControls(normalizeControls(prevState.controlsJson)));
    if (
      prevActive
      && cleanBoot
      && prevBoot
      && cleanBoot !== prevBoot
      && prevTs
      && Date.now() - prevTs <= MULTI_TAB_WINDOW_MS
    ) {
      multiTabDetected = true;
    }

    await query(
      `INSERT INTO classroom_presence (
         student_id, teacher_id, session_id, boot_id, last_seen_at,
         current_hash, current_label, is_fullscreen, tab_hidden, tab_hidden_since, is_kiosk, updated_at
       )
       VALUES (
         $1, $2, $3, $4, now(),
         COALESCE($5, ''), COALESCE($6, ''), COALESCE($7, FALSE), COALESCE($8, FALSE),
         CASE WHEN $8 IS TRUE THEN now() ELSE NULL END,
         COALESCE($9, FALSE), now()
       )
       ON CONFLICT (student_id) DO UPDATE SET
         teacher_id = EXCLUDED.teacher_id,
         session_id = EXCLUDED.session_id,
         boot_id = EXCLUDED.boot_id,
         last_seen_at = now(),
         current_hash = COALESCE($5, classroom_presence.current_hash),
         current_label = COALESCE($6, classroom_presence.current_label),
         is_fullscreen = COALESCE($7, classroom_presence.is_fullscreen),
         tab_hidden = COALESCE($8, classroom_presence.tab_hidden),
         tab_hidden_since = CASE
           WHEN $8 IS TRUE THEN COALESCE(classroom_presence.tab_hidden_since, now())
           WHEN $8 IS FALSE THEN NULL
           ELSE classroom_presence.tab_hidden_since
         END,
         is_kiosk = COALESCE($9, classroom_presence.is_kiosk),
         updated_at = now()`,
      [studentId, teacherId, sid, cleanBoot, curHash, curLabel, isFs, tabHidden, isKiosk],
    );

    if (
      !wasOnline
      || (curHash !== null && curHash !== String(prevState?.currentHash || ''))
      || (isFs !== null && isFs !== Boolean(prevState?.isFullscreen))
      || (tabHidden !== null && tabHidden !== Boolean(prevState?.tabHidden))
      || (isKiosk !== null && isKiosk !== Boolean(prevState?.isKiosk))
    ) {
      notifyTeacher = true;
    }
  }

  const state = await getFocusState(studentId);
  if (multiTabDetected && teacherId) {
    await recordViolation(user, {
      kind: 'multi_tab',
      awaySec: 0,
      currentHash: state.currentHash,
      currentLabel: state.currentLabel,
    }).catch(() => {});
  }
  if (notifyTeacher && teacherId) {
    bus.pushToTeacher(teacherId, 'student_update', {
      studentId: String(studentId),
      online: true,
      currentHash: state.currentHash,
      currentLabel: state.currentLabel,
      isFullscreen: state.isFullscreen,
      tabHidden: state.tabHidden,
      tabHiddenSince: state.tabHiddenSince,
      isKiosk: state.isKiosk,
      multiTabAlert: multiTabDetected,
      at: Date.now(),
    });
  }
  return { ok: true, ...state, multiTabAlert: multiTabDetected };
}

/** 学生主动退出登录：标记离线（管控状态保留，重登立即恢复） */
async function markOffline(studentId, sessionId = '') {
  const res = sessionId
    ? await query(
      `UPDATE classroom_presence
          SET last_seen_at = now() - interval '2 minutes',
              is_fullscreen = FALSE,
              tab_hidden = FALSE,
              tab_hidden_since = NULL,
              updated_at = now()
        WHERE student_id = $1 AND session_id = $2
        RETURNING teacher_id AS "teacherId"`,
      [studentId, sessionId],
    )
    : await query(
      `UPDATE classroom_presence
          SET last_seen_at = now() - interval '2 minutes',
              is_fullscreen = FALSE,
              tab_hidden = FALSE,
              tab_hidden_since = NULL,
              updated_at = now()
        WHERE student_id = $1
        RETURNING teacher_id AS "teacherId"`,
      [studentId],
    );
  if (res.rows[0]) {
    bus.pushToTeacher(res.rows[0].teacherId, 'student_update', {
      studentId: String(studentId),
      online: false,
      isFullscreen: false,
      at: Date.now(),
    });
  }
  return { ok: true };
}

/** 上报切屏 / 退出全屏违纪事件，达到 autoFreezeAfter 时自动冻结 */
async function recordViolation(user, payload = {}) {
  const studentId = Number(user.id);
  const teacherId = parseId(user.teacherId ?? user.teacher_id);
  if (!teacherId) return { ok: true, ignored: true };

  await autoReleaseExpiredControls(teacherId, true);

  const p = payload && typeof payload === 'object' ? payload : {};
  const kind = VIOLATION_KINDS.has(p.kind) ? p.kind : 'tab_hidden';
  const label = VIOLATION_KINDS.get(kind);
  const awaySecRaw = Number(p.awaySec);
  const awaySec = Number.isFinite(awaySecRaw)
    ? Math.max(0, Math.min(MAX_VIOLATION_SEC, Math.round(awaySecRaw)))
    : 0;
  const countInc = p.durationOnly === true ? 0 : 1;
  const curHash = typeof p.currentHash === 'string' ? (sanitizeRoute(p.currentHash) || cleanText(p.currentHash, 160, '')) : null;
  const curLabel = typeof p.currentLabel === 'string' ? cleanText(p.currentLabel, MAX_LABEL_LEN, '') : null;

  const { rows } = await query(
    `SELECT ${SELECT_STATE_COLS}
       FROM classroom_presence
      WHERE student_id = $1 AND teacher_id = $2`,
    [studentId, teacherId],
  );
  if (!rows[0]) return { ok: true, ignored: true };

  const cur = stateFromRow(rows[0]);
  const isSecurityKind = kind === 'dom_tamper' || kind === 'devtools_open' || kind === 'multi_tab' || kind === 'paste_attempt';
  if (!isSecurityKind && !cur.controls.fullscreen && !cur.controls.blackout && !cur.controls.frozen) {
    return { ok: true, ...cur, ignored: true };
  }
  if (isSecurityKind && !cur.locked) {
    return { ok: true, ...cur, ignored: true };
  }

  const nextCount = cur.violationCount + countInc;
  const nextSec = cur.violationSec + awaySec;
  const nextControls = { ...cur.controls };
  let newlyFrozen = false;
  if (
    !nextControls.frozen
    && (nextControls.fullscreen || kind === 'dom_tamper')
    && nextControls.autoFreezeAfter > 0
    && nextCount >= nextControls.autoFreezeAfter
  ) {
    nextControls.frozen = true;
    newlyFrozen = true;
  }

  const nextVersion = newlyFrozen ? crypto.randomBytes(6).toString('hex') : cur.lockVersion;
  const upd = await query(
    `UPDATE classroom_presence
        SET violation_count = $3,
            violation_sec = $4,
            last_violation_at = CASE WHEN $5 > 0 THEN now() ELSE last_violation_at END,
            last_violation_reason = CASE WHEN $5 > 0 THEN $6 ELSE last_violation_reason END,
            controls_json = $7::jsonb,
            focus_locked = TRUE,
            lock_version = $8,
            current_hash = COALESCE($9, current_hash),
            current_label = COALESCE($10, current_label),
            is_fullscreen = CASE WHEN $11 THEN FALSE ELSE is_fullscreen END,
            last_seen_at = now(),
            updated_at = now()
      WHERE student_id = $1 AND teacher_id = $2
      RETURNING ${SELECT_STATE_COLS}`,
    [
      studentId,
      teacherId,
      nextCount,
      nextSec,
      countInc,
      label,
      JSON.stringify(nextControls),
      nextVersion,
      curHash,
      curLabel,
      kind === 'exit_fullscreen' || kind === 'missing_fullscreen' || kind === 'tab_hidden' || kind === 'window_blur',
    ],
  );

  const nextState = stateFromRow(upd.rows[0]);
  bus.pushToStudent(studentId, 'state', nextState);
  bus.pushToTeacher(teacherId, 'violation', {
    studentId: String(studentId),
    displayName: user.displayName || user.username,
    username: user.username,
    kind,
    reason: label,
    awaySec,
    durationOnly: p.durationOnly === true,
    violationCount: nextState.violationCount,
    violationSec: nextState.violationSec,
    frozen: nextState.controls.frozen,
    newlyFrozen,
    currentHash: nextState.currentHash,
    currentLabel: nextState.currentLabel,
    at: Date.now(),
  });
  return { ok: true, ...nextState };
}

/** 教师端在线态势名册（违纪/冻结置顶 → 在线管控 → 在线 → 离线） */
async function getRoster(teacherId) {
  await autoReleaseExpiredControls(teacherId, true);
  const { rows } = await query(
    `SELECT u.id,
            u.username,
            u.display_name AS "displayName",
            u.cohort,
            p.last_seen_at AS "lastSeenAt",
            p.focus_locked AS "focusLocked",
            p.lock_version AS "lockVersion",
            p.lock_reason AS "lockReason",
            p.locked_at AS "lockedAt",
            p.expires_at AS "expiresAt",
            p.controls_json AS "controlsJson",
            p.nav_seq AS "navSeq",
            p.nav_target AS "navTarget",
            p.nav_label AS "navLabel",
            p.current_hash AS "currentHash",
            p.current_label AS "currentLabel",
            p.is_fullscreen AS "isFullscreen",
            p.tab_hidden AS "tabHidden",
            p.tab_hidden_since AS "tabHiddenSince",
            p.is_kiosk AS "isKiosk",
            p.violation_count AS "violationCount",
            p.violation_sec AS "violationSec",
            p.last_violation_at AS "lastViolationAt",
            p.last_violation_reason AS "lastViolationReason"
       FROM users u
       LEFT JOIN classroom_presence p ON p.student_id = u.id
      WHERE u.teacher_id = $1
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND u.deleted_at IS NULL`,
    [teacherId],
  );

  const cohortsSet = new Set();
  const nowMs = Date.now();
  const students = rows.map((r) => {
    const st = stateFromRow(r);
    if (r.cohort) cohortsSet.add(String(r.cohort));
    const lastTs = r.lastSeenAt ? new Date(r.lastSeenAt).getTime() : 0;
    const gapMs = lastTs ? Math.max(0, nowMs - lastTs) : 0;
    const controlDisconnected = Boolean(st.locked && lastTs && gapMs > CONTROL_DISCONNECT_MS);
    return {
      id: String(r.id),
      username: r.username,
      displayName: r.displayName,
      cohort: r.cohort || '',
      online: st.online,
      locked: st.locked,
      controlDisconnected,
      disconnectSec: controlDisconnected ? Math.round(gapMs / 1000) : 0,
      lockVersion: st.lockVersion,
      lockReason: st.lockReason,
      lockedAt: st.lockedAt,
      expiresAt: st.expiresAt,
      lastSeenAt: st.lastSeenAt,
      controls: st.controls,
      currentHash: st.currentHash,
      currentLabel: st.currentLabel,
      isFullscreen: st.isFullscreen,
      tabHidden: st.tabHidden,
      tabHiddenSince: st.tabHiddenSince,
      isKiosk: st.isKiosk,
      violationCount: st.violationCount,
      violationSec: st.violationSec,
      lastViolationAt: st.lastViolationAt,
      lastViolationReason: st.lastViolationReason,
    };
  });

  students.sort((a, b) => {
    const score = (s) => {
      if (s.online && s.tabHidden) return 750;
      if (s.controlDisconnected) return 700;
      if (s.online && s.controls.frozen) return 600;
      if (s.online && s.violationCount > 0) return 500;
      if (s.online && s.locked) return 400;
      if (s.online) return 300;
      if (s.controls.frozen || s.locked) return 200;
      return 100;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    if (b.violationCount !== a.violationCount) return b.violationCount - a.violationCount;
    return String(a.displayName || '').localeCompare(String(b.displayName || ''), 'zh-CN');
  });

  return {
    students,
    cohorts: Array.from(cohortsSet).sort((a, b) => a.localeCompare(b, 'zh-CN')),
    onlineCount: students.filter((s) => s.online).length,
    offlineCount: students.filter((s) => !s.online).length,
    lockedCount: students.filter((s) => s.locked).length,
    awayNowCount: students.filter((s) => s.online && s.tabHidden).length,
    violationCount: students.filter((s) => s.online && s.violationCount > 0).length,
    frozenCount: students.filter((s) => s.controls.frozen).length,
    disconnectedCount: students.filter((s) => s.controlDisconnected).length,
    generatedAt: new Date().toISOString(),
    serverTime: Date.now(),
    defaultDurationMin: DEFAULT_DURATION_MIN,
  };
}

/** 4 类强制跳转目录（缓存 60s） */
async function getJumpTargets() {
  if (targetsCache && Date.now() - targetsCacheAt < 60 * 1000) return targetsCache;

  const [levelsRes, gespRes, modsRes, ptsRes] = await Promise.all([
    query(
      `SELECT slug, order_index AS "orderIndex", title, section
         FROM levels
        WHERE track = 'main' AND is_published = TRUE AND part_no = 1
        ORDER BY order_index ASC`,
    ),
    query(
      `SELECT slug, title, grade, exam_session AS "examSession"
         FROM levels
        WHERE track = 'gesp' AND is_published = TRUE
        ORDER BY grade ASC, order_index ASC`,
    ),
    query(
      `SELECT id, slug, title, order_index AS "orderIndex"
         FROM knowledge_modules
        ORDER BY order_index ASC`,
    ),
    query(
      `SELECT p.slug, p.title, p.kind, m.order_index AS "moduleOrder", m.title AS "moduleTitle"
         FROM knowledge_points p
         JOIN knowledge_modules m ON m.id = p.module_id
        ORDER BY m.order_index ASC, p.order_index ASC`,
    ),
  ]);

  targetsCache = {
    levels: levelsRes.rows.map((r) => ({
      hash: `#/level/${r.slug}`,
      label: `#${String(r.orderIndex).padStart(2, '0')} ${r.title}`,
      group: r.section || '主线关卡',
    })),
    gesp: gespRes.rows.map((r) => ({
      hash: `#/level/${r.slug}`,
      label: `${r.grade}级 ${r.examSession || ''} · ${r.title}`.replace(/\s+/g, ' ').trim(),
      group: `GESP ${r.grade}级`,
    })),
    knowledge: [
      { hash: '#/knowledge', label: '知识库总览页', group: '模块目录' },
      ...modsRes.rows.map((m) => ({
        hash: `#/knowledge#kb-mod-${m.orderIndex}`,
        label: `第 ${String(m.orderIndex).padStart(2, '0')} 章 · ${m.title}`,
        group: '模块目录',
      })),
      ...ptsRes.rows.map((p) => ({
        hash: `#/knowledge/${p.slug}`,
        label: `${String(p.moduleOrder).padStart(2, '0')} · ${p.title}`,
        group: p.moduleTitle || '知识文章',
      })),
    ],
    rescue: [
      { hash: '#/rescue', label: 'GESP 救急 · 工具/函数/容器速查', group: '速查' },
      { hash: '#/map', label: '闯关地图总览', group: '常用页面' },
      { hash: '#/gesp', label: '考级刷题总览', group: '常用页面' },
      { hash: '#/progress', label: '我的进度', group: '常用页面' },
    ],
  };
  targetsCacheAt = Date.now();
  return targetsCache;
}

/** 根据作用域解析目标学生（严格限定当前教师名下在线学生） */
async function resolveOnlineTargets(teacherId, { studentIds, cohort, selectAllOnline }) {
  const params = [teacherId];
  let filterSql = '';
  if (selectAllOnline) {
    filterSql = '';
  } else if (typeof cohort === 'string' && cohort.trim()) {
    params.push(cohort.trim().slice(0, 64));
    filterSql = ` AND u.cohort = $${params.length}`;
  } else {
    const ids = Array.from(new Set((Array.isArray(studentIds) ? studentIds : []).map(parseId).filter(Boolean)))
      .slice(0, MAX_BATCH);
    if (!ids.length) return { onlineRows: [], skippedOffline: [] };
    params.push(ids);
    filterSql = ` AND u.id = ANY($${params.length}::bigint[])`;
  }

  const { rows } = await query(
    `SELECT u.id,
            p.last_seen_at AS "lastSeenAt",
            p.focus_locked AS "focusLocked",
            p.lock_version AS "lockVersion",
            p.lock_reason AS "lockReason",
            p.locked_at AS "lockedAt",
            p.expires_at AS "expiresAt",
            p.controls_json AS "controlsJson",
            p.nav_seq AS "navSeq",
            p.nav_target AS "navTarget",
            p.nav_label AS "navLabel",
            p.current_hash AS "currentHash",
            p.current_label AS "currentLabel",
            p.is_fullscreen AS "isFullscreen",
            p.tab_hidden AS "tabHidden",
            p.tab_hidden_since AS "tabHiddenSince",
            p.is_kiosk AS "isKiosk",
            p.violation_count AS "violationCount",
            p.violation_sec AS "violationSec",
            p.last_violation_at AS "lastViolationAt",
            p.last_violation_reason AS "lastViolationReason"
       FROM users u
       LEFT JOIN classroom_presence p ON p.student_id = u.id
      WHERE u.teacher_id = $1
        AND u.role = 'student'
        AND u.is_archived = FALSE
        AND u.deleted_at IS NULL${filterSql}`,
    params,
  );

  const onlineRows = [];
  const skippedOffline = [];
  const nowMs = Date.now();
  for (const r of rows) {
    if (isOnlineRow(r, nowMs)) onlineRows.push(r);
    else skippedOffline.push(String(r.id));
  }
  return { onlineRows, skippedOffline };
}

/** 批量应用多维管控 / 强制跳转（仅对本教师名下在线学生生效） */
async function applyControls(teacherId, actorId, opts = {}) {
  await autoReleaseExpiredControls(teacherId, true);

  const patch = opts.patch && typeof opts.patch === 'object' ? opts.patch : null;
  let nav = null;
  if (opts.navigate && typeof opts.navigate === 'object') {
    const target = sanitizeRoute(opts.navigate.hash);
    if (!target) {
      const err = new Error('跳转目标地址不合法');
      err.status = 400;
      throw err;
    }
    nav = {
      hash: target,
      label: cleanText(opts.navigate.label, MAX_LABEL_LEN, target),
      pin: Boolean(opts.navigate.pin),
    };
  }

  const { onlineRows, skippedOffline } = await resolveOnlineTargets(teacherId, opts);
  if (!onlineRows.length) {
    return { ok: true, applied: [], skippedOffline };
  }

  const hasDuration = opts.durationMin !== undefined && opts.durationMin !== null && opts.durationMin !== '';
  const durationNum = hasDuration ? Number(opts.durationMin) : NaN;
  const version = crypto.randomBytes(6).toString('hex');
  const applied = [];

  for (const row of onlineRows) {
    const cur = stateFromRow(row);
    const next = { ...cur.controls };

    if (patch) {
      if (typeof patch.fullscreen === 'boolean') next.fullscreen = patch.fullscreen;
      if (typeof patch.blockKeyboard === 'boolean') next.blockKeyboard = patch.blockKeyboard;
      if (typeof patch.blockMouse === 'boolean') next.blockMouse = patch.blockMouse;
      if (typeof patch.blackout === 'boolean') next.blackout = patch.blackout;
      if (typeof patch.blockPaste === 'boolean') next.blockPaste = patch.blockPaste;
      if (typeof patch.frozen === 'boolean') next.frozen = patch.frozen;
      if (patch.autoFreezeAfter !== undefined) {
        const n = Number(patch.autoFreezeAfter);
        next.autoFreezeAfter = Number.isFinite(n) ? Math.max(0, Math.min(20, Math.floor(n))) : 0;
      }
      if (patch.broadcast !== undefined) {
        next.broadcast = cleanText(patch.broadcast, MAX_REASON_LEN, '');
      }
      if (patch.pinRoute !== undefined) {
        const r = sanitizeRoute(patch.pinRoute);
        next.pinRoute = r;
        next.pinLabel = r ? cleanText(patch.pinLabel, MAX_LABEL_LEN, r) : '';
      }
    }

    if (nav && nav.pin) {
      next.pinRoute = nav.hash;
      next.pinLabel = nav.label;
    }

    const active = hasActiveControls(next);
    let expiresAtSql;
    const params = [
      Number(row.id),
      teacherId,
      JSON.stringify(next),
      active,
      active ? version : '',
      next.broadcast || (active ? '课堂管控生效中' : ''),
      active ? actorId : null,
    ];

    if (!active) {
      expiresAtSql = 'NULL';
    } else if (hasDuration && Number.isFinite(durationNum)) {
      if (durationNum <= 0) {
        expiresAtSql = 'NULL';
      } else {
        const mins = Math.max(1, Math.min(MAX_DURATION_MIN, Math.floor(durationNum)));
        params.push(mins);
        expiresAtSql = `now() + ($${params.length}::int * interval '1 minute')`;
      }
    } else if (row.expiresAt && new Date(row.expiresAt).getTime() > Date.now()) {
      expiresAtSql = 'classroom_presence.expires_at';
    } else {
      params.push(DEFAULT_DURATION_MIN);
      expiresAtSql = `now() + ($${params.length}::int * interval '1 minute')`;
    }

    let navSql = '';
    if (nav) {
      params.push(nav.hash, nav.label);
      navSql = `, nav_seq = classroom_presence.nav_seq + 1, nav_target = $${params.length - 1}, nav_label = $${params.length}`;
    }

    const upd = await query(
      `UPDATE classroom_presence
          SET controls_json = $3::jsonb,
              focus_locked = $4,
              lock_version = $5,
              lock_reason = $6,
              locked_at = CASE WHEN $4 THEN COALESCE(locked_at, now()) ELSE NULL END,
              locked_by = $7,
              expires_at = ${expiresAtSql}${navSql},
              updated_at = now()
        WHERE student_id = $1 AND teacher_id = $2
        RETURNING ${SELECT_STATE_COLS}`,
      params,
    );

    if (upd.rows[0]) {
      const nextState = stateFromRow(upd.rows[0]);
      applied.push({ id: String(row.id), locked: nextState.locked, navSeq: nextState.navSeq });
      bus.pushToStudent(row.id, 'state', nextState);
    }
  }

  bus.pushToTeacher(teacherId, 'roster_refresh', { reason: 'apply', count: applied.length });
  return { ok: true, applied, skippedOffline, lockVersion: version };
}

/** 批量解除管控 / 单人放行 / 清零违纪（unlockAll 为安全阀，不限于在线学生） */
async function releaseControls(teacherId, opts = {}) {
  const params = [teacherId];
  let scopeSql = '';
  if (opts.unlockAll) {
    scopeSql = '';
  } else if (typeof opts.cohort === 'string' && opts.cohort.trim()) {
    params.push(opts.cohort.trim().slice(0, 64));
    scopeSql = ` AND u.cohort = $${params.length}`;
  } else {
    const ids = Array.from(new Set((Array.isArray(opts.studentIds) ? opts.studentIds : []).map(parseId).filter(Boolean)))
      .slice(0, MAX_BATCH);
    if (!ids.length) return { ok: true, unlocked: [] };
    params.push(ids);
    scopeSql = ` AND u.id = ANY($${params.length}::bigint[])`;
  }

  const unfreezeOnly = Boolean(opts.unfreezeOnly);
  const clearViolations = Boolean(opts.clearViolations || opts.unlockAll);

  let rows;
  if (unfreezeOnly) {
    const res = await query(
      `UPDATE classroom_presence p
          SET controls_json = jsonb_set(COALESCE(p.controls_json, '{}'::jsonb), '{frozen}', 'false'::jsonb, TRUE),
              ${clearViolations ? `violation_count = 0, violation_sec = 0, last_violation_at = NULL, last_violation_reason = '',` : ''}
              updated_at = now()
         FROM users u
        WHERE p.student_id = u.id
          AND u.teacher_id = $1
          AND p.teacher_id = $1
          AND u.role = 'student'
          AND u.is_archived = FALSE
          AND u.deleted_at IS NULL${scopeSql}
        RETURNING p.student_id AS "studentId", p.focus_locked AS "focusLocked", p.lock_version AS "lockVersion",
                  p.lock_reason AS "lockReason", p.locked_at AS "lockedAt", p.expires_at AS "expiresAt",
                  p.last_seen_at AS "lastSeenAt", p.controls_json AS "controlsJson", p.nav_seq AS "navSeq",
                  p.nav_target AS "navTarget", p.nav_label AS "navLabel", p.current_hash AS "currentHash",
                  p.current_label AS "currentLabel", p.is_fullscreen AS "isFullscreen", p.tab_hidden AS "tabHidden",
                  p.violation_count AS "violationCount", p.violation_sec AS "violationSec",
                  p.last_violation_at AS "lastViolationAt", p.last_violation_reason AS "lastViolationReason"`,
      params,
    );
    rows = res.rows;
  } else {
    const res = await query(
      `UPDATE classroom_presence p
          SET focus_locked = FALSE,
              lock_version = '',
              lock_reason = '',
              locked_at = NULL,
              locked_by = NULL,
              expires_at = NULL,
              controls_json = '{}'::jsonb,
              ${clearViolations ? `violation_count = 0, violation_sec = 0, last_violation_at = NULL, last_violation_reason = '',` : ''}
              updated_at = now()
         FROM users u
        WHERE p.student_id = u.id
          AND u.teacher_id = $1
          AND p.teacher_id = $1
          AND u.role = 'student'
          AND u.is_archived = FALSE
          AND u.deleted_at IS NULL${scopeSql}
        RETURNING p.student_id AS "studentId", p.focus_locked AS "focusLocked", p.lock_version AS "lockVersion",
                  p.lock_reason AS "lockReason", p.locked_at AS "lockedAt", p.expires_at AS "expiresAt",
                  p.last_seen_at AS "lastSeenAt", p.controls_json AS "controlsJson", p.nav_seq AS "navSeq",
                  p.nav_target AS "navTarget", p.nav_label AS "navLabel", p.current_hash AS "currentHash",
                  p.current_label AS "currentLabel", p.is_fullscreen AS "isFullscreen", p.tab_hidden AS "tabHidden",
                  p.violation_count AS "violationCount", p.violation_sec AS "violationSec",
                  p.last_violation_at AS "lastViolationAt", p.last_violation_reason AS "lastViolationReason"`,
      params,
    );
    rows = res.rows;
  }

  for (const r of rows) {
    bus.pushToStudent(r.studentId, 'state', stateFromRow(r));
  }
  bus.pushToTeacher(teacherId, 'roster_refresh', { reason: unfreezeOnly ? 'unfreeze' : 'release', count: rows.length });
  return { ok: true, unlocked: rows.map((r) => String(r.studentId)) };
}

/** 旧接口兼容包装 */
async function lockStudents(teacherId, actorId, rawIds, reason) {
  const res = await applyControls(teacherId, actorId, {
    studentIds: rawIds,
    patch: {
      blackout: true,
      fullscreen: true,
      broadcast: cleanText(reason, MAX_REASON_LEN, '课堂专注管控'),
    },
  });
  return {
    ok: true,
    locked: res.applied.map((a) => ({ id: a.id, lockVersion: res.lockVersion })),
    skippedOffline: res.skippedOffline,
    reason: cleanText(reason, MAX_REASON_LEN, '课堂专注管控'),
    lockVersion: res.lockVersion,
  };
}

async function unlockStudents(teacherId, rawIds) {
  return releaseControls(teacherId, { studentIds: rawIds, clearViolations: false });
}

/** 后端提交/自测硬拦截：防止学生 F12 删遮罩后继续运行或交代码。DB 异常 fail-open 不阻断容灾测试 */
async function checkActionBlocked(user) {
  if (!user || user.role !== 'student') return null;
  try {
    const { rows } = await query(
      `SELECT ${SELECT_STATE_COLS}
         FROM classroom_presence
        WHERE student_id = $1`,
      [Number(user.id)],
    );
    if (!rows[0]) return null;
    const row = rows[0];
    if (row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now()) return null;
    const st = stateFromRow(row);
    if (!st.locked) return null;
    const c = st.controls;
    if (c.frozen) {
      return { blocked: true, code: 'FOCUS_LOCKED', message: '你的账号因切屏违纪已被老师冻结，暂时无法提交或运行代码，请举手联系老师放行' };
    }
    if (c.blackout) {
      return { blocked: true, code: 'FOCUS_LOCKED', message: '老师已开启黑屏肃静，讲题期间暂时无法提交或运行代码' };
    }
    if (c.blockKeyboard) {
      return { blocked: true, code: 'FOCUS_LOCKED', message: '老师已暂时锁定键盘输入，暂时无法提交或运行代码' };
    }
    if (c.fullscreen && !st.isFullscreen) {
      return { blocked: true, code: 'FOCUS_LOCKED', message: '老师已开启强制全屏，请先回到全屏模式后再提交或运行代码' };
    }
    return null;
  } catch {
    return null;
  }
}

module.exports = {
  ONLINE_WINDOW_MS,
  CONTROL_DISCONNECT_MS,
  DEFAULT_DURATION_MIN,
  ROUTE_RE,
  sanitizeRoute,
  emptyControls,
  normalizeControls,
  hasActiveControls,
  autoReleaseExpiredControls,
  checkActionBlocked,
  getFocusState,
  heartbeat,
  markOffline,
  recordViolation,
  getRoster,
  getJumpTargets,
  applyControls,
  releaseControls,
  lockStudents,
  unlockStudents,
};
