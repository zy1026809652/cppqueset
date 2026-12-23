# AGENTS.md — C++ 闯关练习站 · AI 开发者上手约定

> 任何第一次接触本项目的 AI / 开发者，请先读本文件，再读 `docs/交接文档-未完成事项-2026-12-18.md` 与 `docs/github-sync.md`。
> 本文件是"项目记忆"：改代码前先遵守这里的硬约定，避免把已经修好的问题重新改坏。

## 1. 项目定位与技术栈

- 面向中学生/青少年的 C++ 闯关学习网站：地图闯关、OJ 判题、知识库、GESP 考级刷题、GESP 救急、积分商城、教师后台。
- 后端：Node.js + Express（CommonJS，`src/`），PostgreSQL（Neon），判题走 Judge0 CE 或本地判题器。
- 前端：原生 ES Module（无打包器，`public/js/*.js`），CSS token 体系（`public/css/`），无框架。
- 题库：JSON 文件（`content/levels/` 主关、`content/levels/parts/` 分关），启动时由 `src/db/bootstrap.js` 灌入数据库。
- 仓库：`git@github.com:zy1026809652/cppqueset.git`（SHA-256 对象格式，`main` 分支）。
- 线上服务器：`129.204.5.3:/home/ubuntu/apps/cpp-quest`，守护进程 `pm2 restart cpp-quest`。**自动同步只到 GitHub，不会自动部署到服务器。**

## 2. 目录地图

| 路径 | 作用 |
|---|---|
| `src/server.js`、`src/app.js`、`src/config.js` | 启动入口、中间件、环境变量 |
| `src/routes/` | API 路由：`levels.js`（关卡/在线自测）、`submissions.js`（提交/恢复箱）、`auth.js`、`admin.js` 等 |
| `src/db/` | 连接池、bootstrap 灌库、`queries/` 数据访问 |
| `src/judge/` | 判题队列、Judge0/本地判题、`verdict.js` 判题状态树 |
| `src/lib/` | `code-vault.js`（学生代码写前恢复箱）、`gcc-zh.js` 等 |
| `public/index.html`、`public/js/app.js` | 学生端入口与路由（`#/map`、`#/level/...`、`#/gesp`、`#/rescue`、`#/admin` 等） |
| `public/admin.html`、`public/js/admin.js`、`public/js/admin-v6.js` | 教师后台：独立页 `/admin.html` 与内嵌 `#/admin` 共用 `admin.html` 模板 |
| `public/js/levels.js`、`submit.js`、`code-outbox.js` | 关卡页、在线自测、提交与浏览器待发箱 |
| `public/js/rescue.js`、`rescue-data.js` | GESP 2–6 级「GESP 救急」工具/函数/容器速查版块 |
| `public/css/` | 样式；`polish-20261216.css`、`rescue.css`、`admin-dock-home.css` 为近期补丁层 |
| `content/levels/`、`content/levels/parts/` | 580 道题的题面、测试点、参考代码 |
| `scripts/` | `sample-qa.js`、`verify-samples-server.js`、`backup-db.js`、`vault-restore.js`、`auto-sync-github.ps1` |
| `docs/` | 各专题说明与交接文档 |
| `README.md` | **给老师看的非技术使用手册**，不是开发文档 |

## 3. 必跑命令（改完就能自查）

```bash
cd cpp-quest
node scripts/sample-qa.js                 # 580 题样例 QA，必须「不通过 0」
node --check src/server.js                # 后端语法；src/ 与 scripts/ 下所有 .js 同理
cp public/js/levels.js ../_uicheck/check.mjs && node --check ../_uicheck/check.mjs
# 前端 ES module 全量检查：参照 .github/workflows/ci.yml
```

`.github/workflows/ci.yml` 在每次 push 后自动跑：禁提交 `.env`、样例 QA、前后端语法检查。**不要把 QA 从 0 不通过的状态推上去。**

## 4. 硬约定（违反即为回归）

1. **全站永久静音**：`public/js/sound.js` 中 `SOUND_DISABLED = true`。禁止新增音量按钮、音效开关、提示音、乐音、WebAudio 发声；顶栏 `#btn-sound`/`#btn-vol`、Dock 音效项、桌面/移动外壳音效菜单均已删除。
2. **GESP 1–8 级排序**：地图与 `content/index.json` 按 GESP grade 排列，每关 JSON 有 `grade` 字段，数据库 `levels.grade` 同步；调整顺序须同步 `unlockAfterSlug` 与 `src/db/bootstrap.js`。
3. **样例洛谷标准**（`docs/sample-quality-standard.md`）：每题测试点 **10–20 组**、`seq` 从 1 连续；可见样例 3–5 组（`name` 为「样例 N：具体说明」）、隐藏 ≥5 组；`statementMd` 恰好五个二级标题（题目描述/输入格式/输出格式/数据范围/样例说明）；样例说明逐组解释「为什么得到这个输出」；禁止旧 `**例子**` 块。改 `expectedStdout` 必须按 `referenceCode` 逻辑复算或实跑验证，不得凭空编造。
4. **教师后台双入口 + 跨皮肤可读性**：`/admin.html` 与 `#/admin` 共用模板，`loadAdminAssets()`（在 `public/js/app.js`）注入 CSS/JS，新增资源两处都要引用；任何文字改动都要覆盖 21 套皮肤 × 浅/深主题，正文对比度 ≥4.5:1。后台底部 Dock 与首页在 `public/css/admin-dock-home.css` 和 `public/js/admin.js`。
5. **学生代码绝不丢**：提交先写 `src/lib/code-vault.js` 恢复箱再写库，失败返回 `503 SUBMISSION_BACKUP` + `recoveryKey`；前端 `public/js/code-outbox.js` 用 IndexedDB 暂存并自动补交。不要绕过这两层，也不要在 401/403/429/5xx 时清空本地待发箱。
6. **UI token 统一**：字体只有 `--font-ui` / `--font-mono` / `--font-display`（`public/css/typography.css`）；圆角曲线统一 `--curve-k: 1.77`（GlassKit 用 `--gk-k`），不要新增裸字体栈或硬编码 `superellipse(3.x)`。
7. **敏感信息禁区**：`.env`、数据库密码、SSH 私钥、`.code-vault/`、`.backups/` 一律不提交（见 `.gitignore`）。不要登录线上后台做重复自动化测试（曾触发 429）。

## 5. 常见改动该动哪里

- **加/改题目**：改 `content/levels/*.json` 或 `content/levels/parts/*.json` → 跑 `sample-qa.js` → 如需改题库索引同步 `content/index.json` → 部署后 bootstrap 灌库。
- **改关卡页/在线自测**：`public/js/levels.js` + `public/css/polish-20261216.css` + 后端 `src/routes/levels.js`（`POST /levels/:slug/self-test`）。
- **改提交/判题**：`public/js/submit.js`、`src/routes/submissions.js`、`src/judge/queue.js`、`src/lib/code-vault.js`。
- **改教师后台**：`public/admin.html`、`public/js/admin.js`、`public/js/admin-v6.css`、`public/css/admin-dock-home.css`；注意 `app.js` 的 `loadAdminAssets()` 与脚本版本号。
- **加学生端页面**：在 `public/js/app.js` 的 `resolveRoute()`、`TITLES`、`render()` 加分支，并在 `public/index.html` 导航或 `glass-dock.js` 更多菜单加入口（参考 `rescue.js` 的接法）。

## 6. 已知缺口与接手优先级

详见 `docs/交接文档-未完成事项-2026-12-18.md`。核心结论：**代码基本写完，缺口主要在真实浏览器验证、服务器端到端测试和上线**，尤其是：

- 21 皮肤 × 深浅主题的后台对比度真机扫描（目前是静态估算）
- 高流量保护链路（恢复箱 / 待发箱 / 队列上限）端到端测试与数据库冷备 cron
- 在线自测、GESP 救急、教师后台 Dock 的浏览器冒烟
- 有 g++ 的服务器上实跑 `scripts/verify-samples-server.js` 校验参考代码

## 7. 同步与协作

- 本机每 2 分钟由 Windows 计划任务 `CppQuest-GitHub-AutoSync` 执行 `scripts/auto-sync-github.ps1`，自动 commit + push 到 GitHub（日志 `.git/auto-sync.log`）。
- 若别的 AI 在另一台机器改同一仓库，先 `git pull --rebase origin main`，避免与本机自动同步互相覆盖；更推荐在独立分支开发后提 PR。
- 改完代码后不要擅自 `pm2 restart` 线上服务器，发布需由项目负责人确认。
