# 突发高流量保护：学生代码不丢的四层防线

用户要求：**「万一突然很多人使用网站，超出网站带宽极限，你要构建好冗余备份，学生代码不能丢。」**

本站按「写前日志 + 本地待发 + 数据库冷备 + 判题恢复」四层来做。任何一层单独故障，都不该让学生的代码消失。

---

## 1. 浏览器本地草稿（已有）

编辑器每敲一段就写本地草稿（`levels.js` 的 saver），刷新、误关页面都能恢复。这一层防的是「还没点提交」。

## 2. 浏览器待发箱（新增：`public/js/code-outbox.js`）

学生点了提交，但网络断了 / 429 / 5xx / 带宽打满：

- 用 `clientToken` 作键，把 `levelSlug + 代码` 放进 IndexedDB（不支持则 localStorage）；
- 下次登录或刷新，应用启动后自动补交；
- 补交仍用同一个 `clientToken`，服务端幂等，不会重复计分；
- `400/404/422` 这类「内容或关卡本身不可补交」才从待发队列清掉；`401/403`（登录过期或权限变化）、`429`、`5xx` 与断网全部保留在本地，等重新登录或网络恢复后继续补交，绝不丢代码。

## 3. 服务端代码恢复箱（新增：`src/lib/code-vault.js`）

提交请求一到服务器，**先写本地磁盘，再写数据库**：

- 路径：`.code-vault/<key>.json`，可由 `CODE_VAULT_DIR` 覆盖；
- 文件权限 `0600`，写入后 `fsync`，再原子改名；
- 数据库写成功 → 回写 `submissionId`，方便对账；
- 数据库写失败 → 接口返回 `SUBMISSION_BACKUP` 和恢复码，界面明确告诉学生「代码已经保存」；
- 服务端启动时自动清理 14 天前的文件。

查看和导出：

```bash
node scripts/vault-restore.js --stats
node scripts/vault-restore.js --list
node scripts/vault-restore.js --unlinked --export ./recovered
node scripts/vault-restore.js --key ct-abc123 --out ./recovered.cpp
```

## 4. 数据库冷备（新增：`scripts/backup-db.js`）

代码恢复箱防的是「刚提交的代码」，数据库冷备防的是「整库误删 / 迁移事故」。

```bash
# 服务器 crontab 示例：每天 03:10 备份一次
10 3 * * * cd /home/ubuntu/apps/cpp-quest && node scripts/backup-db.js >> /var/log/cq-backup.log 2>&1
```

需要服务器安装 `pg_dump`。备份默认是 `custom` 格式，恢复用 `pg_restore`：

```bash
pg_restore --clean --dbname "$DATABASE_URL" .backups/db/cpp-quest-xxx.dump
```

默认保留 7 天，用 `KEEP_DAYS=15` 可拉长。备份目录用 `BACKUP_DIR` 指定到另一块盘或挂载的备份空间更稳。

## 5. 判题中断后的恢复（已有）

提交记录先 `status='queued'` 落库，再入队；进程重启时 `recover.js` 会把孤儿任务标成可重试，学生点「重新评测」即可，不需要重写代码。

---

## 运维检查清单

- [ ] 确认 `.code-vault/` 不在公开静态目录里（它在项目根，`public/` 之外，不会被 `express.static` 暴露）。
- [ ] 把 `.code-vault/` 与 `.backups/` 加入服务器备份范围。
- [ ] 每周跑一次 `node scripts/vault-restore.js --stats`，看有没有长期未关联（UNLINKED）的记录。
- [ ] 备份文件不要和数据库放同一块盘；条件允许时同步到对象存储。
- [ ] 带宽打满时优先保 `/api/submissions` 与 `/api/health`，静态资源交给 CDN 或反向代理缓存。
