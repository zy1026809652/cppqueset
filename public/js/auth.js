/**
 * auth.js —— 登录态的唯一来源
 *
 * 启动顺序很重要：GET /api/auth/me 一次拿到「我是谁 + CSRF 令牌」，
 * 未登录时它返回 200 + user:null（不是 401），所以启动时不需要猜。
 */

import { api, setCsrf } from './api.js?v=20261224g';

export const auth = {
  user: null,
};

export function currentUser() {
  return auth.user;
}

export function isLoggedIn() {
  return Boolean(auth.user);
}

/** 判题加分后重拉一次本人信息；只有真正拿到新数据才替换本地状态 */
export async function syncUser() {
  const payload = await api.get('/api/auth/me');
  return adopt(payload);
}

function adopt(payload) {
  setCsrf(payload ? payload.csrfToken : null);
  auth.user = payload ? payload.user || null : null;
  return auth.user;
}

/** 启动时调一次。失败（网络断了）不抛给调用方，由 app.js 决定怎么提示 */
export async function boot() {
  const payload = await api.get('/api/auth/me');
  return adopt(payload);
}

export async function login(username, password) {
  const payload = await api.post('/api/auth/login', {
    username: String(username || '').trim(),
    password: String(password || ''),
  }, { slowNotice: false });
  return adopt(payload);
}

export async function register({ role, cohort, inviteCode, username, password, displayName }) {
  const payload = await api.post('/api/auth/register', {
    role: role === 'teacher' ? 'teacher' : 'student',
    username: String(username || '').trim(),
    password: String(password || ''),
    displayName: String(displayName || '').trim(),
    cohort: String(cohort || '').trim(),
    inviteCode: String(inviteCode || '').trim(),
  }, { slowNotice: false });
  return adopt(payload);
}

export async function logout() {
  // 先告诉服务端本人下线，教师后台的在线人数立刻更新（失败不阻塞登出）
  try {
    await api.post('/api/focus/offline', undefined, { slowNotice: false });
  } catch { /* ignore */ }
  try {
    await api.post('/api/auth/logout', undefined, { slowNotice: false });
  } catch {
    // 网络断了也要把本地登录态清掉：宁可让学生重新登录，也不能假装还登着
  }
  adopt(null);
}

/** 仅清理本机登录态（收到 401 时调用，避免再发一次无效的 /logout 请求） */
export function clearLocalSession() {
  adopt(null);
}

/** 与服务端同一套规则，先在前端拦一遍，省一次 400 往返 */
export async function changePassword(oldPassword, newPassword) {
  // 后端成功后会作废旧会话并换一个新的，所以调用方要重新加载页面，
  // 否则手里的 csrfToken 已经失效，下一个写请求会 403。
  await api.post('/api/auth/password', {
    oldPassword: String(oldPassword || ''),
    newPassword: String(newPassword || ''),
  }, { slowNotice: false });
}

export const RULES = {
  username: {
    test: (v) => /^[A-Za-z0-9_-]{2,20}$/.test(v),
    hint: '2-20 位字母、数字、下划线或连字符',
  },
  password: {
    test: (v) => v.length >= 6 && v.length <= 200,
    hint: '至少 6 位',
  },
  displayName: {
    test: (v) => [...v].length >= 1 && [...v].length <= 16,
    hint: '1-16 个字符，同学看到的就是这个',
  },
  cohort: {
    test: (v) => [...String(v || '').trim()].length <= 32,
    hint: '最多 32 个字，可以不填',
  },
};
