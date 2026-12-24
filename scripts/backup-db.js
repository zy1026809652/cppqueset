#!/usr/bin/env node
'use strict';

/**
 * 数据库冷备（需要服务器安装 pg_dump）。
 *
 *   node scripts/backup-db.js
 *   BACKUP_DIR=/var/backups/cpp-quest KEEP_DAYS=10 node scripts/backup-db.js
 *
 * 说明：
 *   - 用 pg_dump 的 custom 格式，恢复时用 pg_restore；
 *   - 备份文件默认放在项目 .backups/db/，按 7 天轮转；
 *   - 这是「额外一层」备份。代码提交另有写前恢复箱（.code-vault）。
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || path.join(__dirname, '../.backups/db'));
const KEEP_DAYS = Math.max(1, Number.parseInt(process.env.KEEP_DAYS || '7', 10) || 7);

function run(cmd, args, env) {
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: env ? { ...process.env, ...env } : process.env,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(r.stderr || `${cmd} 退出码 ${r.status}`);
  return r.stdout;
}

function parsePgUrl(rawUrl) {
  const u = new URL(rawUrl);
  const args = [];
  const env = {};
  if (u.hostname) args.push('--host', u.hostname);
  if (u.port) args.push('--port', u.port);
  if (u.username) args.push('--username', decodeURIComponent(u.username));
  if (u.password) env.PGPASSWORD = decodeURIComponent(u.password);
  const dbName = u.pathname ? decodeURIComponent(u.pathname.replace(/^\//, '')) : '';
  if (dbName) args.push('--dbname', dbName);
  const sslMode = u.searchParams.get('sslmode');
  if (sslMode) env.PGSSLMODE = sslMode;
  return { args, env };
}

async function main() {
  if (!DATABASE_URL) throw new Error('缺少 DATABASE_URL');
  await fs.mkdir(BACKUP_DIR, { recursive: true, mode: 0o700 });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(BACKUP_DIR, `cpp-quest-${stamp}.dump`);
  const pg = parsePgUrl(DATABASE_URL);
  run('pg_dump', ['--format=custom', '--no-owner', '--no-privileges', ...pg.args, '--file', file], pg.env);
  const st = await fs.stat(file);
  console.log(`[备份] ${file} ${(st.size / 1024).toFixed(1)}KB`);

  const cutoff = Date.now() - KEEP_DAYS * 86400_000;
  const files = (await fs.readdir(BACKUP_DIR)).filter((f) => f.endsWith('.dump'));
  let removed = 0;
  for (const f of files) {
    const p = path.join(BACKUP_DIR, f);
    try {
      if ((await fs.stat(p)).mtimeMs < cutoff) { await fs.unlink(p); removed += 1; }
    } catch { /* 已由其它进程清理 */ }
  }
  if (removed) console.log(`[轮转] 清掉 ${removed} 份超过 ${KEEP_DAYS} 天的旧备份`);
}

main().catch((err) => { console.error('[备份失败]', err.message); process.exitCode = 1; });
