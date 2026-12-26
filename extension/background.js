'use strict';

/**
 * 小铁匠课堂守护 · Manifest V3 Service Worker
 *
 * 原则：
 *   - 零全局可变状态：全部状态持久化在 chrome.storage.local，适配 SW 随时休眠/重启
 *   - 定时器统一使用 chrome.alarms（包括 10 分钟临时放行的单调到期闹钟，防改系统时间绕过）
 *   - 仅拦截 main_frame，确保文叔叔 OSS 上传与洛谷 CDN/图片/验证码子资源正常加载
 *   - 严格区分教师端（服务端会话校验通过）与学生端，学生无法伪造教师免拦截模式
 */

const CFG_KEY = 'cq_guard_cfg';
const SYNC_ALARM = 'sync-whitelist';
const BYPASS_ALARM = 'bypass-expire';
const DEFAULT_ORIGIN = 'http://129.204.5.3';
const DEFAULT_DOMAINS = ['129.204.5.3', 'luogu.com.cn', 'luogu.com', 'wenshushu.cn'];
const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+)$/;

function defaultConfig() {
  return {
    serverOrigin: DEFAULT_ORIGIN,
    teacherId: null,
    role: 'student',
    enabled: true,
    mode: 'always',
    activeControl: false,
    domains: [...DEFAULT_DOMAINS],
    version: 1,
    updatedAt: null,
    lastSyncAt: null,
    bypassUntil: 0,
    blockedCount: 0,
    lastBlockedUrl: '',
  };
}

function sanitizeDomain(raw) {
  let s = String(raw || '').trim().toLowerCase();
  if (!s || /[\s\r\n\t<>'"`\\]/.test(s)) return '';
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  s = s.split(/[/?#]/)[0];
  if (s.includes('@')) s = s.split('@').pop();
  if (/^\[\S+\]/.test(s)) return '';
  s = s.replace(/:\d{1,5}$/, '');
  s = s.replace(/^(?:\*\.)+/, '').replace(/\.+$/, '');
  if (!s || s.length > 253) return '';
  if (s === 'localhost') return 'localhost';
  if (IPV4_RE.test(s)) {
    return s.split('.').every((p) => Number(p) >= 0 && Number(p) <= 255 && String(Number(p)) === p) ? s : '';
  }
  if (/^\d+(?:\.\d+)+$/.test(s)) return '';
  if (DOMAIN_RE.test(s)) return s;
  return '';
}

function normalizeDomains(list, serverOrigin) {
  const out = [];
  const seen = new Set();
  const push = (d) => {
    const clean = sanitizeDomain(d);
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  push('129.204.5.3');
  if (serverOrigin) {
    try { push(new URL(serverOrigin).hostname); } catch { /* ignore */ }
  }
  if (Array.isArray(list)) {
    for (const item of list) push(item);
  }
  return out;
}

async function readConfig() {
  const data = await chrome.storage.local.get(CFG_KEY);
  const raw = (data && data[CFG_KEY] && typeof data[CFG_KEY] === 'object') ? data[CFG_KEY] : {};
  const merged = { ...defaultConfig(), ...raw };
  merged.domains = normalizeDomains(merged.domains, merged.serverOrigin);
  return merged;
}

async function writeConfig(cfg) {
  await chrome.storage.local.set({ [CFG_KEY]: cfg });
  return cfg;
}

function isBypassActive(cfg) {
  return Boolean(cfg && cfg.bypassUntil && Date.now() < Number(cfg.bypassUntil));
}

function isGuardEffective(cfg) {
  if (!cfg) return true;
  if (cfg.role === 'teacher') return false;
  if (isBypassActive(cfg)) return false;
  if (!cfg.enabled) return false;
  if (cfg.mode === 'class_only' && !cfg.activeControl) return false;
  return true;
}

function isInternalAllowedUrl(rawUrl) {
  if (!rawUrl) return true;
  const lower = String(rawUrl).toLowerCase();
  return (
    lower.startsWith('chrome://')
    || lower.startsWith('edge://')
    || lower.startsWith('chrome-extension://')
    || lower.startsWith('extension://')
    || lower.startsWith('about:')
    || lower.startsWith('devtools://')
    || lower.startsWith('data:')
    || lower.startsWith('blob:')
  );
}

function isHttpUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function isUrlAllowed(rawUrl, cfg) {
  if (!rawUrl) return true;
  const s = String(rawUrl);
  if (s.toLowerCase().startsWith('view-source:')) {
    return isUrlAllowed(s.slice('view-source:'.length), cfg);
  }
  if (isInternalAllowedUrl(s)) return true;
  if (!isHttpUrl(s)) return true;
  try {
    const host = new URL(s).hostname.toLowerCase();
    const allow = normalizeDomains(cfg.domains, cfg.serverOrigin);
    for (const d of allow) {
      if (host === d || host.endsWith('.' + d)) return true;
    }
    return false;
  } catch {
    return true;
  }
}

function buildBlockedUrl(targetUrl) {
  const base = chrome.runtime.getURL('blocked.html');
  if (!targetUrl || !isHttpUrl(targetUrl)) return base;
  return `${base}?url=${encodeURIComponent(targetUrl.slice(0, 500))}`;
}

async function updateBadge(cfg) {
  try {
    if (cfg.role === 'teacher') {
      await chrome.action.setBadgeText({ text: '师' });
      await chrome.action.setBadgeBackgroundColor({ color: '#007aff' });
    } else if (isBypassActive(cfg)) {
      await chrome.action.setBadgeText({ text: '放' });
      await chrome.action.setBadgeBackgroundColor({ color: '#f59e0b' });
    } else if (isGuardEffective(cfg)) {
      await chrome.action.setBadgeText({ text: '护' });
      await chrome.action.setBadgeBackgroundColor({ color: '#16a34a' });
    } else {
      await chrome.action.setBadgeText({ text: '停' });
      await chrome.action.setBadgeBackgroundColor({ color: '#64748b' });
    }
  } catch { /* ignore */ }
}

async function rebuildRules(cfg) {
  try {
    const existing = await chrome.declarativeNetRequest.getDynamicRules();
    const removeRuleIds = existing.map((r) => r.id);

    if (!isGuardEffective(cfg)) {
      if (removeRuleIds.length) {
        await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules: [] });
      }
      await updateBadge(cfg);
      return;
    }

    const allow = normalizeDomains(cfg.domains, cfg.serverOrigin);
    const domainList = allow.filter((d) => !IPV4_RE.test(d));
    const ipList = allow.filter((d) => IPV4_RE.test(d));

    const addRules = [
      {
        id: 1,
        priority: 1,
        action: { type: 'redirect', redirect: { extensionPath: '/blocked.html' } },
        condition: { urlFilter: '|http://', resourceTypes: ['main_frame'] },
      },
      {
        id: 2,
        priority: 1,
        action: { type: 'redirect', redirect: { extensionPath: '/blocked.html' } },
        condition: { urlFilter: '|https://', resourceTypes: ['main_frame'] },
      },
    ];

    if (domainList.length) {
      addRules.push({
        id: 100,
        priority: 2,
        action: { type: 'allow' },
        condition: { requestDomains: domainList, resourceTypes: ['main_frame'] },
      });
    }

    ipList.forEach((ip, idx) => {
      const escapedIp = ip.replace(/\./g, '\\.');
      addRules.push({
        id: 200 + idx,
        priority: 2,
        action: { type: 'allow' },
        condition: {
          regexFilter: `^https?://${escapedIp}(?::[0-9]{1,5})?(?:/|$|\\?|#)`,
          resourceTypes: ['main_frame'],
        },
      });
    });

    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
    await updateBadge(cfg);
  } catch (err) {
    console.warn('[cq-guard] rebuildRules failed:', err && err.message ? err.message : err);
  }
}

async function sweepOpenTabs(cfg) {
  if (!isGuardEffective(cfg)) return;
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      const url = tab.pendingUrl || tab.url || '';
      if (!url || !isHttpUrl(url)) continue;
      if (!isUrlAllowed(url, cfg)) {
        cfg.blockedCount = (Number(cfg.blockedCount) || 0) + 1;
        cfg.lastBlockedUrl = url.slice(0, 500);
        await chrome.tabs.update(tab.id, { url: buildBlockedUrl(url) });
      }
    }
    await writeConfig(cfg);
  } catch (err) {
    console.warn('[cq-guard] sweepOpenTabs failed:', err && err.message ? err.message : err);
  }
}

async function checkTeacherSession(serverOrigin) {
  const origin = String(serverOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  try {
    const res = await fetch(`${origin}/api/admin/focus/whitelist`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.ok && data.isTeacher) return data;
    return null;
  } catch {
    return null;
  }
}

async function syncFromServer() {
  const cfg = await readConfig();
  if (cfg.bypassUntil && Date.now() >= Number(cfg.bypassUntil)) {
    cfg.bypassUntil = 0;
  }

  // 先验证是否为已登录的教师账号（服务端 Cookie 校验，学生无法伪造）
  const teacherData = await checkTeacherSession(cfg.serverOrigin);
  if (teacherData) {
    cfg.role = 'teacher';
    cfg.teacherId = teacherData.teacherId || cfg.teacherId;
    cfg.enabled = Boolean(teacherData.enabled);
    cfg.mode = teacherData.mode === 'class_only' ? 'class_only' : 'always';
    cfg.domains = normalizeDomains(teacherData.domains, cfg.serverOrigin);
    cfg.version = Number(teacherData.version || cfg.version || 1);
    cfg.updatedAt = teacherData.updatedAt || cfg.updatedAt;
    cfg.lastSyncAt = Date.now();
    await writeConfig(cfg);
    await rebuildRules(cfg);
    return { cfg, teacherData };
  }

  cfg.role = 'student';
  const origin = String(cfg.serverOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  const qs = cfg.teacherId ? `?teacherId=${encodeURIComponent(String(cfg.teacherId))}` : '';
  try {
    const res = await fetch(`${origin}/api/focus/whitelist${qs}`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok) {
        if (data.teacherId) cfg.teacherId = String(data.teacherId);
        cfg.enabled = Boolean(data.enabled);
        cfg.mode = data.mode === 'class_only' ? 'class_only' : 'always';
        cfg.domains = normalizeDomains(data.domains, cfg.serverOrigin);
        cfg.version = Number(data.version || cfg.version || 1);
        cfg.updatedAt = data.updatedAt || cfg.updatedAt;
        cfg.lastSyncAt = Date.now();
      }
    }
  } catch {
    // 断网保留上次本地缓存白名单继续守护
  }
  await writeConfig(cfg);
  await rebuildRules(cfg);
  await sweepOpenTabs(cfg);
  return { cfg, teacherData: null };
}

async function verifyPasscodeAndBypass(rawCode) {
  const code = String(rawCode || '').trim();
  if (!/^\d{5}$/.test(code)) {
    return { ok: false, message: '请输入 5 位纯数字权限码' };
  }
  const cfg = await readConfig();
  const origin = String(cfg.serverOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
  try {
    const res = await fetch(`${origin}/api/focus/passcode/verify`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, teacherId: cfg.teacherId }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.ok) {
      return {
        ok: false,
        message: (data && data.error && data.error.message) || '权限码错误或已过期，请向老师获取今日 5 位码',
      };
    }
    const bypassUntil = Number(data.bypassUntil || (Date.now() + 10 * 60 * 1000));
    cfg.bypassUntil = bypassUntil;
    if (data.teacherId) cfg.teacherId = String(data.teacherId);
    await writeConfig(cfg);
    // 单调 10 分钟闹钟：即使修改电脑系统时间也会准时恢复拦截
    await chrome.alarms.create(BYPASS_ALARM, { delayInMinutes: 10 });
    await rebuildRules(cfg);
    return { ok: true, bypassUntil, durationSec: Number(data.durationSec || 600) };
  } catch {
    return { ok: false, message: '无法连接服务器校验权限码，请检查网络后重试' };
  }
}

async function endBypassEarly() {
  const cfg = await readConfig();
  cfg.bypassUntil = 0;
  await chrome.alarms.clear(BYPASS_ALARM);
  await writeConfig(cfg);
  await rebuildRules(cfg);
  await sweepOpenTabs(cfg);
  return { ok: true, guardActive: isGuardEffective(cfg) };
}

async function ensureAlarms() {
  const existing = await chrome.alarms.get(SYNC_ALARM);
  if (!existing) {
    await chrome.alarms.create(SYNC_ALARM, { periodInMinutes: 1 });
  }
}

function buildPublicStatus(cfg, teacherData = null) {
  const manifest = chrome.runtime.getManifest();
  const bypassActive = isBypassActive(cfg);
  return {
    ok: true,
    version: manifest.version,
    role: cfg.role,
    enabled: Boolean(cfg.enabled),
    mode: cfg.mode,
    activeControl: Boolean(cfg.activeControl),
    guardActive: isGuardEffective(cfg),
    domains: normalizeDomains(cfg.domains, cfg.serverOrigin),
    whitelistVersion: Number(cfg.version || 1),
    serverOrigin: cfg.serverOrigin,
    lastSyncAt: cfg.lastSyncAt,
    updatedAt: cfg.updatedAt,
    bypassUntil: bypassActive ? Number(cfg.bypassUntil) : 0,
    bypassActive,
    blockedCount: Number(cfg.blockedCount || 0),
    lastBlockedUrl: cfg.lastBlockedUrl || '',
    teacher: teacherData
      ? {
          passcode: teacherData.passcode || '',
          passcodeDate: teacherData.passcodeDate || '',
          csrfToken: teacherData.csrfToken || '',
        }
      : null,
  };
}

/* ------------------------------------------------------------ 生命周期与事件监听 */

chrome.runtime.onInstalled.addListener(async () => {
  const cfg = await readConfig();
  await writeConfig(cfg);
  await ensureAlarms();
  await rebuildRules(cfg);
  await syncFromServer();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureAlarms();
  const cfg = await readConfig();
  if (cfg.bypassUntil && Date.now() >= Number(cfg.bypassUntil)) {
    cfg.bypassUntil = 0;
    await writeConfig(cfg);
  }
  await rebuildRules(cfg);
  await syncFromServer();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm) return;
  if (alarm.name === SYNC_ALARM) {
    await syncFromServer();
  } else if (alarm.name === BYPASS_ALARM) {
    await endBypassEarly();
  }
});

async function guardTabNavigation(tabId, rawUrl) {
  if (!tabId || !rawUrl || !isHttpUrl(rawUrl)) return;
  const cfg = await readConfig();
  if (cfg.bypassUntil && Date.now() >= Number(cfg.bypassUntil)) {
    cfg.bypassUntil = 0;
    await writeConfig(cfg);
    await rebuildRules(cfg);
  }
  if (!isGuardEffective(cfg)) return;
  if (isUrlAllowed(rawUrl, cfg)) return;
  cfg.blockedCount = (Number(cfg.blockedCount) || 0) + 1;
  cfg.lastBlockedUrl = rawUrl.slice(0, 500);
  await writeConfig(cfg);
  try {
    await chrome.tabs.update(tabId, { url: buildBlockedUrl(rawUrl) });
  } catch { /* tab may have closed */ }
}

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    await guardTabNavigation(tabId, changeInfo.url);
  } else if (changeInfo.status === 'loading' && tab && tab.url) {
    await guardTabNavigation(tabId, tab.url);
  }
});

chrome.tabs.onCreated.addListener(async (tab) => {
  const url = tab && (tab.pendingUrl || tab.url);
  if (tab && tab.id && url) {
    await guardTabNavigation(tab.id, url);
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      const type = msg && msg.type;
      if (type === 'GET_STATUS') {
        if (msg.checkRole) {
          const { cfg, teacherData } = await syncFromServer();
          sendResponse(buildPublicStatus(cfg, teacherData));
          return;
        }
        const cfg = await readConfig();
        if (cfg.bypassUntil && Date.now() >= Number(cfg.bypassUntil)) {
          cfg.bypassUntil = 0;
          await writeConfig(cfg);
          await rebuildRules(cfg);
        }
        sendResponse(buildPublicStatus(cfg));
        return;
      }

      if (type === 'SYNC_NOW') {
        const { cfg, teacherData } = await syncFromServer();
        sendResponse(buildPublicStatus(cfg, teacherData));
        return;
      }

      if (type === 'VERIFY_PASSCODE') {
        const result = await verifyPasscodeAndBypass(msg.code);
        const cfg = await readConfig();
        sendResponse({ ...result, status: buildPublicStatus(cfg) });
        return;
      }

      if (type === 'END_BYPASS') {
        await endBypassEarly();
        const cfg = await readConfig();
        sendResponse(buildPublicStatus(cfg));
        return;
      }

      if (type === 'TEACHER_ROTATE_CODE') {
        const cfg = await readConfig();
        const origin = String(cfg.serverOrigin || DEFAULT_ORIGIN).replace(/\/+$/, '');
        const res = await fetch(`${origin}/api/admin/focus/whitelist/rotate-code`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': String(msg.csrfToken || ''),
          },
          body: '{}',
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data || !data.ok) {
          sendResponse({ ok: false, message: (data && data.error && data.error.message) || '刷新权限码失败，请确认已登录教师账号' });
          return;
        }
        sendResponse({ ok: true, status: buildPublicStatus(cfg, { ...data, csrfToken: msg.csrfToken || '' }) });
        return;
      }

      if (type === 'SYNC_WHITELIST_PUSH') {
        const cfg = await readConfig();
        if (msg.serverOrigin && isHttpUrl(msg.serverOrigin)) {
          cfg.serverOrigin = new URL(msg.serverOrigin).origin;
        }
        if (typeof msg.activeControl === 'boolean') {
          cfg.activeControl = msg.activeControl;
        }
        if (msg.bypassRevoked) {
          cfg.bypassUntil = 0;
          await chrome.alarms.clear(BYPASS_ALARM);
        }
        const wl = msg.config;
        if (wl && typeof wl === 'object') {
          if (wl.teacherId) cfg.teacherId = String(wl.teacherId);
          if (typeof wl.enabled === 'boolean') cfg.enabled = wl.enabled;
          if (wl.mode === 'class_only' || wl.mode === 'always') cfg.mode = wl.mode;
          if (Array.isArray(wl.domains)) cfg.domains = normalizeDomains(wl.domains, cfg.serverOrigin);
          if (typeof wl.version === 'number') cfg.version = wl.version;
          if (wl.updatedAt) cfg.updatedAt = wl.updatedAt;
          cfg.lastSyncAt = Date.now();
        }
        if (msg.userRole === 'teacher') cfg.role = 'teacher';
        else if (msg.userRole === 'student') cfg.role = 'student';
        await writeConfig(cfg);
        await rebuildRules(cfg);
        await sweepOpenTabs(cfg);
        sendResponse(buildPublicStatus(cfg));
        return;
      }

      sendResponse({ ok: false, message: '未知消息类型' });
    } catch (err) {
      sendResponse({ ok: false, message: err && err.message ? err.message : '内部错误' });
    }
  })();
  return true;
});
