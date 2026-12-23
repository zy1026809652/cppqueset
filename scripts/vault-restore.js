#!/usr/bin/env node
'use strict';

/**
 * 查看 / 导出学生代码恢复箱。
 *
 *   node scripts/vault-restore.js --stats
 *   node scripts/vault-restore.js --list
 *   node scripts/vault-restore.js --key ct-abc123 --out /tmp/recovered.cpp
 *   node scripts/vault-restore.js --unlinked --export ./recovered
 *
 * 只读恢复箱，不删任何文件；清理由服务端启动时按天数自动执行。
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const vault = require('../src/lib/code-vault');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] || fallback) : fallback;
}
function has(name) { return process.argv.includes(name); }

async function main() {
  const rows = await vault.list();
  if (has('--stats')) {
    const linked = rows.filter((r) => r.submissionId).length;
    console.log(JSON.stringify({
      dir: vault.VAULT_DIR,
      total: rows.length,
      linked,
      unlinked: rows.length - linked,
      oldest: rows[0]?.createdAt || null,
      newest: rows[rows.length - 1]?.createdAt || null,
    }, null, 2));
    return;
  }

  if (has('--list') || (!has('--key') && !has('--unlinked') && !has('--export'))) {
    for (const r of rows) {
      console.log([
        r.key,
        r.submissionId ? `linked:#${r.submissionId}` : 'UNLINKED',
        `user=${r.userId}`,
        r.levelSlug,
        `${Buffer.byteLength(r.code || '', 'utf8')}B`,
        r.createdAt,
      ].join('\t'));
    }
    return;
  }

  let picked = rows;
  const key = arg('--key');
  if (key) picked = picked.filter((r) => r.key === key);
  if (has('--unlinked')) picked = picked.filter((r) => !r.submissionId);
  if (!picked.length) { console.error('没有匹配的恢复记录'); process.exitCode = 2; return; }

  const out = arg('--out');
  if (out) {
    if (picked.length !== 1) { console.error('--out 只能配一个 key'); process.exitCode = 2; return; }
    await fs.writeFile(path.resolve(process.cwd(), out), picked[0].code || '', 'utf8');
    console.log(`已写出 ${out}（${picked[0].key}）`);
    return;
  }

  const dir = arg('--export');
  if (dir) {
    const target = path.resolve(process.cwd(), dir);
    await fs.mkdir(target, { recursive: true, mode: 0o700 });
    for (const r of picked) {
      const safe = String(r.key).replace(/[^A-Za-z0-9_-]/g, '') || 'unknown';
      const suffix = r.submissionId ? `sub-${r.submissionId}` : 'unlinked';
      await fs.writeFile(path.join(target, `${safe}-${suffix}.cpp`), r.code || '', { encoding: 'utf8', mode: 0o600 });
    }
    console.log(`已导出 ${picked.length} 份代码到 ${target}`);
    return;
  }

  for (const r of picked) {
    console.log(`===== ${r.key} ${r.levelSlug} user=${r.userId} =====`);
    console.log(r.code);
  }
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
