# GitHub 自动同步说明

- 仓库：`git@github.com:zy1026809652/cppqueset.git`（通过 SSH 别名 `github.com-cppquest` 与专用密钥 `~/.ssh/cppquest_github` 连接）
- 本地目录：`C:/Users/10268/WorkBuddy/2026-11-20-18-42-32/cpp-quest`
- 分支：`main`
- 对象格式：`sha256`（GitHub 上该仓库为 SHA-256，本地仓库必须同为 `git init --object-format=sha256`，否则 push 会报 `the receiving end does not support this repository's hash algorithm`）

## 自动同步如何工作

Windows 计划任务 `CppQuest-GitHub-AutoSync` 每 2 分钟调用 `scripts/auto-sync-github.ps1`：

1. 检查是否有 `origin` 远端、是否有其他 git 进程占用 `index.lock`、是否有脚本自身锁。
2. 有改动时执行 `git add -A` → `git commit -m "auto: sync <时间> (<N> files)"` → `git push origin main`。
3. 推送失败自动重试 3 次；仍失败则保留本地提交，下次触发时自动续推。
4. 运行日志记录在 `.git/auto-sync.log`（不进版本库，最多保留 200 行）。

因此改完功能或修完 bug 后，最多 2 分钟 GitHub 就会更新到最新版本，无需手动操作。

## 质量门禁

`.github/workflows/ci.yml` 在每次 push 后自动执行：

- 密钥泄露检查（禁止提交 `.env`）
- `node scripts/sample-qa.js`（580 题样例 QA，要求 0 不通过）
- 后端 `src/`、`scripts/` 全部 `.js` 语法检查
- 前端 `public/js/*.js` 按 ES module 语法检查

## 不会同步到 GitHub 的内容

见 `.gitignore`：`.env`、`.env.local`、私钥、`node_modules/`、`.code-vault/`（学生代码恢复箱）、`.backups/`、`.cache/`、`.gen4/`、`.tmp-stl/`、`.gespbuild/`、`.db4/`、`.workbuddy/`、`_uicheck/`、`backup/`、本地调试截图与临时 dump。

## 手动操作与排查

```powershell
# 立即同步一次（与计划任务走同一脚本）
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\10268\WorkBuddy\2026-11-20-18-42-32\cpp-quest\scripts\auto-sync-github.ps1"

# 查看同步日志
Get-Content "C:\Users\10268\WorkBuddy\2026-11-20-18-42-32\cpp-quest\.git\auto-sync.log" -Tail 30

# 查看计划任务状态
Get-ScheduledTask -TaskName "CppQuest-GitHub-AutoSync"
```

若日志出现 `push failed`：多为网络抖动或远端有他人提交，先确认网络，必要时执行 `git -C <目录> pull --rebase origin main` 后再手动同步一次。

注意：自动同步只负责把本地代码备份到 GitHub，不会自动部署到线上服务器；线上发布仍按 `docs/high-traffic-protection.md` 与既有部署流程执行。
