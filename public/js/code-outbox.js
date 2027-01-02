/**
 * code-outbox.js —— 学生代码本地待发箱
 *
 * 用户要求：「学生代码不能丢」。
 *
 * 断网、429、5xx、带宽打满时，提交请求可能根本到不了服务器。
 * 这里把「已经点了提交」的代码先放进 IndexedDB（不支持时退 localStorage），
 * 下次登录或刷新后自动补交，clientToken 保持一致，服务端幂等不会重复计分。
 */

import { api } from './api.js?v=20261224g';
import { toast } from './ui.js?v=20261224g';

const DB_NAME = 'cq-code-outbox';
const STORE = 'pending';
const LS_KEY = 'cq:submission-outbox';

let dbPromise = null;
let flushing = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'clientToken' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  }).catch((err) => {
    dbPromise = null;
    throw err;
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

function lsRead() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

function lsWrite(rows) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(rows)); } catch { /* 配额满了不阻断 */ }
}

export async function enqueue({ clientToken, levelSlug, code, language = null }) {
  if (!clientToken || !levelSlug || typeof code !== 'string' || !code.trim()) return;
  const row = {
    clientToken: String(clientToken),
    levelSlug: String(levelSlug),
    code,
    language: (language === 'python' || language === 'cpp') ? language : null,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  };
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(row);
    await txDone(tx);
  } catch {
    const rows = lsRead().filter((x) => x.clientToken !== row.clientToken);
    rows.push(row);
    lsWrite(rows);
  }
}

export async function listPending() {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    const rows = await new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    await txDone(tx);
    return rows.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  } catch {
    return lsRead().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }
}

export async function remove(clientToken) {
  const token = String(clientToken || '');
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(token);
    await txDone(tx);
  } catch {
    lsWrite(lsRead().filter((x) => x.clientToken !== token));
  }
}

/** 供「待补交」入口显示用 */
export async function pendingCount() {
  return (await listPending()).length;
}

/**
 * 自动补交。失败原因分两类：
 *   - 400/404/422：内容或关卡本身不可补交，删掉，别反复卡在队列里；
 *   - 401/403/429/5xx/断网：保留原样，等重新登录或网络恢复再补，代码始终在本地。
 */
export function flushPending() {
  if (flushing) return flushing;
  flushing = (async () => {
    const rows = await listPending();
    let ok = 0;
    for (const row of rows) {
      try {
        const payload = {
          levelSlug: row.levelSlug,
          code: row.code,
          clientToken: row.clientToken,
        };
        if (row.language === 'python' || row.language === 'cpp') payload.language = row.language;
        await api.post('/api/submissions', payload, { slowNotice: false });
        await remove(row.clientToken);
        ok += 1;
      } catch (err) {
        const status = Number(err && err.status);
        // 只有「内容本身不可补交」才删除；401/403（会话或权限变化）、429、5xx、断网都保留，
        // 等学生重新登录或网络恢复后继续补交，绝不能因为登录过期就丢掉本地代码。
        if ([400, 404, 422].includes(status)) {
          await remove(row.clientToken);
        }
      }
    }
    if (ok > 0) toast(`已自动补交 ${ok} 次没发出去的提交`, 'ok');
    return ok;
  })().finally(() => { flushing = null; });
  return flushing;
}
