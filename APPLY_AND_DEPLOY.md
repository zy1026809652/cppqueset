# cppqueset 全量更新与自动部署指南（2026-12-23）

## 本包包含内容
1. 高流量保护与防丢代码修复 + 8 项离线自动化测试（`npm run test:high-traffic`）
2. P0 全站对比度修复（21 套皮肤 + 默认深色 `--ink-3` 全部 ≥ 4.5:1；状态色/占位符深浅主题适配；消除低透明度二次衰减）
3. P1 字体与双入口层叠统一（`Noto Sans SC Variable` 优先于 `PingFang SC` 修复苹果端粗体；`/admin.html` 与 `#/admin` 层叠顺序与 `?v=20261223a` 同步；清理 `--num`、旧楷体、`Orbitron` 裸字体栈）
4. P2 教室可读性与缩放升级（`< 12px` 字号抬升至 `≥ 12px` 底线，固定 `px` 字号接入 `var(--font-scale)`）
5. `public/js/rescue-data.js` 补充 `#include <bits/stdc++.h>` 统一说明
6. `.github/workflows/deploy.yml`：每次 push 到 `main` 自动跑质量门禁并 SSH 部署上线（健康检查失败自动回滚；未配置 Secret 时自动优雅跳过不报红）

## 应用与全自动部署步骤
1. 把本 `.zip` 直接解压覆盖到你的 `cpp-quest` 项目根目录（或执行 `git apply cppqueset-all-in-one-20261223.patch`）。
2. 在 GitHub 仓库 **Settings → Secrets and variables → Actions → New repository secret** 一次性添加 4 个 Secret：
   - `DEPLOY_HOST`：`129.204.5.3`
   - `DEPLOY_USER`：`ubuntu`
   - `DEPLOY_DIR`：`/home/ubuntu/apps/cpp-quest`
   - `DEPLOY_SSH_KEY`：`~/.ssh/cppquest_deploy` 私钥全文
3. 本机 2 分钟自动同步推上 `main` 后，GitHub Actions 会自动通过质量门禁并完成上线。以后每次我给你发更新包，你只要解压覆盖本地目录即可全自动发布。

## 部署流水线工作方式（2026-12-23 晚优化）
- 触发：push 到 `main`（仅改动 `docs/`、`deliverables/`、`*.md`、`.workbuddy/` 时不触发部署）。
- 质量门禁：`npm ci` → `sample-qa` → 语法检查 → `audit:hig` → `test:high-traffic`。
- 传输：**rsync 增量同步**（`--checksum`，只传有变化的文件）同步 `src/ public/ content/ scripts/ package.json package-lock.json`，不再整包 scp 上传（服务器出口仅约 1Mbps，整包要 10~20 分钟）。
- 依赖：仅当 `package-lock.json` 变化时才在服务器执行 `npm ci --omit=dev`（对比 `.deploy-lock.sha256`）。
- 发布与回滚：同步前先在服务器打回滚快照 `/tmp/cpp-quest-prev.tar`；`pm2 restart cpp-quest` 后轮询 `/api/health` 最多约 90 秒（内容更新后冷启动导入需 15~40 秒），仍失败才回滚并再次等待恢复。
- 队列：并发组 `production-deploy` 串行执行；若排队期间 `main` 已有更新提交，旧提交的部署会自动跳过。
- 本机自动同步脚本 `scripts/auto-sync-github.ps1` 已加 SSH 超时（15 秒连接 / 10 秒心跳）、失败重试、并会在下次运行时补推上次中断遗留的本地提交。
