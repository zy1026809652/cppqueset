'use strict';

/**
 * 【平台基建部 · platform】学生代码恢复箱
 *
 * 背景（用户原话）：
 *   「万一突然很多人使用网站，超出网站带宽极限，你要构建好冗余备份，学生代码不能丢」
 *
 * 设计：
 *   1. 提交请求一到达，先把代码写进本地磁盘（0600），再写数据库；
 *   2. 数据库写入失败时，代码仍在恢复箱里，接口返回 recoveryKey；
 *   3. 数据库写成功后，把 submissionId 回写进恢复箱，便于后续对账；
 *   4. 恢复箱只存最近 14 天，避免无限膨胀。
 *
 * 这不是替代数据库，而是「写前日志」。只存代码与最小元数据，不存隐藏测试点。
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const VAULT_DIR = path.resolve(
  process.env.CODE_VAULT_DIR || path.join(__dirname, '../../.code-vault'),
);
const RETAIN_DAYS = 14;

async function ensureDir() {
  await fs.mkdir(VAULT_DIR, { recursive: true, mode: 0o700 });
}

function newKey() {
  return `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}`;
}

function keyFor(clientToken, userId) {
  // clientToken 本身就是学生端幂等令牌：重试不会生成第二份文件
  // 纳入 userId 防止不同用户恰好使用相同 clientToken 时互相覆盖；兼容单参数调用
  const tok = String(clientToken).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 36);
  if (userId !== undefined && userId !== null && userId !== '') {
    const uid = String(userId).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
    if (uid) return `ct-u${uid}-${tok}`;
  }
  return `ct-${tok}`;
}

async function syncDir() {
  try {
    const dir = await fs.open(VAULT_DIR, 'r');
    try { await dir.sync(); } finally { await dir.close(); }
  } catch {
    // Windows / 某些文件系统不支持目录 fsync；文件本身已 fsync，可接受
  }
}

async function atomicWrite(filePath, obj) {
  const safeTmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const payload = `${JSON.stringify(obj, null, 2)}\n`;
  await fs.writeFile(safeTmp, payload, { mode: 0o600, flag: 'wx' });
  const fh = await fs.open(safeTmp, 'r+');
  try { await fh.sync(); } finally { await fh.close(); }
  await fs.rename(safeTmp, filePath);
  await syncDir();
}

async function save({ key, userId, levelSlug, code, clientToken = null }) {
  await ensureDir();
  const finalKey = String(key || newKey()).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) || newKey();
  const filePath = path.join(VAULT_DIR, `${finalKey}.json`);
  const prev = await read(finalKey).catch(() => null);
  const obj = {
    format: 'cpp-quest-code-vault/1',
    key: finalKey,
    userId: Number(userId) || null,
    levelSlug: String(levelSlug || ''),
    code: String(code || ''),
    clientToken: clientToken || null,
    createdAt: prev?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    submissionId: prev?.submissionId || null,
    linkedAt: prev?.linkedAt || null,
  };
  await atomicWrite(filePath, obj);
  return finalKey;
}

async function read(key) {
  const safe = String(key || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
  if (!safe) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(VAULT_DIR, `${safe}.json`), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function markLinked(key, submissionId) {
  const safe = String(key || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
  if (!safe) return false;
  const obj = await read(safe);
  if (!obj) return false;
  obj.submissionId = Number(submissionId) || null;
  obj.linkedAt = new Date().toISOString();
  await atomicWrite(path.join(VAULT_DIR, `${safe}.json`), obj);
  return true;
}

async function list() {
  await ensureDir();
  const files = (await fs.readdir(VAULT_DIR)).filter((f) => f.endsWith('.json')).sort();
  const rows = [];
  for (const f of files) {
    try {
      rows.push(JSON.parse(await fs.readFile(path.join(VAULT_DIR, f), 'utf8')));
    } catch {
      // 半截文件直接跳过，不让它挡住其余恢复
    }
  }
  return rows;
}

async function cleanup(maxAgeDays = RETAIN_DAYS) {
  await ensureDir();
  const cutoff = Date.now() - Math.max(1, Number(maxAgeDays) || RETAIN_DAYS) * 86400_000;
  const files = (await fs.readdir(VAULT_DIR)).filter((f) => f.endsWith('.json'));
  let removed = 0;
  for (const f of files) {
    const p = path.join(VAULT_DIR, f);
    try {
      const st = await fs.stat(p);
      if (st.mtimeMs < cutoff) { await fs.unlink(p); removed += 1; }
    } catch {
      // 文件可能已被别的进程清理
    }
  }
  return removed;
}

module.exports = { VAULT_DIR, RETAIN_DAYS, newKey, keyFor, save, read, markLinked, list, cleanup };
