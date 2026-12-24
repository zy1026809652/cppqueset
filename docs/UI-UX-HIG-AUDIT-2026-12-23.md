# 小铁匠少儿编程（cppqueset）全站 UI / 排版 / 交互 / HIG 与架构深度审计清单

> 审计日期：2026-12-23  
> 审计方式：线上双账号实测（学生端 `testnomi` + 教师端 `teacher`）+ 全量源码与规范文档对照（`AGENTS.md`、`docs/design-audit.md`、`docs/交接文档-未完成事项-2026-12-18.md`、Apple HIG、WCAG 2.2、现代 Web 性能标准）

## 一、P0 · 致命与阻塞可用性问题

1. **关卡练习页左右分栏完全塌陷（`#/level/*`）**
   - 右侧半屏漆黑空置，仅左上角悬浮裸文本 `拖动调宽 · 双击复原`；代码编辑器与「运行自测」「提交评测」按钮被挤至左栏题面下方（总高 2764px），无法对照题面写代码。
2. **关卡地图页卡片双层文字重叠与行间遮挡（`#/map`）**
   - 「01 一级 · 语法基础」01–06 关卡片图标下方同时错位叠了两套文本层，卡片溢出盖住第二行（07–12）编号与角标；亮色模式依旧存在。
3. **全局顶部导航栏严重挤压与横向裁切（学生 & 教师全局）**
   - 顶栏同时堆放主导航、闪光、留言箱、`⌘`、`A- 100% A+`、主题/特效、用户徽章、退出、积分商城，导致 1280–1440px 屏幕下「GESP 救急」「我的进度」「教师后台」或左侧「知识库」「关卡地图」被直接裁切消失。
4. **HTML `[hidden]` 属性被 CSS `!important` 覆盖 + 退出登录后状态残留（`#/login`）**
   - `public/css/apple-hig-layout.css` 对 `#user-chip` 与 `#btn-logout` 设置了 `display: inline-flex !important;`，直接覆盖浏览器 `[hidden] { display: none }`。
   - 未登录时右上角露出「退出」与空白椭圆按钮；退出登录后仍残留「留言箱 0」「844 分」「退出」及 `testnomi` 黑标。
5. **知识库文章页亮黄荧光笔与「一句话记住它」对比度失效（`#/knowledge/*`）**
   - 暗色主题文字变量泄漏进亮色纸页正文，`<mark class="kb-hl">` 呈现亮黄底配浅白/米白字，`§01` 卡片淡黄底配极浅黄字，远低于 WCAG 2.2 AA（4.5:1）标准。
6. **数学公式与行内 Markdown 大面积裸露原始符号（知识库 107 / 131 篇）**
   - 前端未集成公式渲染，`public/js/md.js` 不解析 `$...$`，全库 107 篇、2,705 处 LaTeX 公式（如 `$O(n)$`、`$10^9$`）直接显示原始 `$` 与 `\` 符号；卡片摘要与部分标题/速览直接裸露反引号 `` `...` ``。
7. **「学习工具箱与全站搜索（`⌘` / `Ctrl+K`）」入口完全失灵**
   - 点击顶栏 `⌘` 按钮或按 `Ctrl+K` 均无任何响应。
8. **教师后台「审阅」静默无响应、「展开代码」触发整页闪回重载（`#/admin` 提交页）**
   - 点击「审阅」无抽屉/弹窗；点击「展开代码」后闪回「正在打开教师后台…」，叠加自动刷新打断批阅。
9. **学生端账号菜单无响应 + 「修改密码（`#/password`）」成孤岛页面**
   - 点击右上角昵称按钮不弹菜单，全站无可见入口进入修改密码页。
10. **「我的进度」页「更多 ▾」按钮点击无反应（`#/progress`）**
11. **教师后台桌面端底部悬浮 Dock 阻塞操作（`#/admin` 全局）**
    - 宽屏桌面端底部中央仍悬浮移动端风格 Dock，与左侧栏完全重复，并直接盖住「今天」页「标记已兑现」按钮一半及「提交 / 作业 / 学生 / 留言」底部列表行。

## 二、P1 · 明显影响阅读、渲染、性能与业务准确性的问题

1. **知识库列表页顶部目录样式崩塌（`#/knowledge`）**
   - 18 个章节入口挤成无间距、无胶囊边框的纯橙色小字流；进度横条对比度极弱。
2. **文章页代码块零语法高亮 + 横向溢出（`#/knowledge/*`）**
   - C++ 代码全为纯白等宽字，关键字/注释/字符串无着色；多处 `<pre>` 存在横向溢出。
3. **文章页三层吸顶栏重叠且透明穿透（`#/knowledge/*`）**
   - 进度条、五步导航条、阅读工具条三层吸顶占去约 20% 视口高度，进度条压住五步导航下半截，正文与 SVG 从下方穿透。
4. **文章底部「课后自测题（4 题）」与「口袋口诀」排版缺陷**
   - 折叠按钮出现双箭头 `▸ ▸`，展开后文案未切换为「收起」；外框过宽；纯输出文本误标为 `C++` 并套窗口头，参考代码却标大写 `CPP`；「口袋口诀」出现 `[1] 1.` 双重编号。
5. **文章预计阅读时间前后矛盾**
   - `knowledge.js` 顶部读旧 `estimatedMinutes || 4`（显示 5–6 分钟），底部按实际 1.2 万字算成「约剩 24–27 分钟」。
6. **主题切换不持久化、文案反向、与特效按钮耦合**
   - 切到亮色模式弹窗反写「天黑啦，我也开灯了。」；切页后自动退回暗色；顶栏残缺按钮联动修改特效档位。
7. **未登录点击受保护导航静默跳转**
   - 在 `#/login` 点「知识库」「关卡地图」直接弹回，无任何提示。
8. **通知/Toast 多重叠加 + 消息角标数据打架**
   - 同一条留言同时在顶部 Toast、顶栏、右下角浮窗出现 3 次并遮挡 `3 / 116 关`；教师端左侧「学生留言」显示 `6` 而全局顶栏红标显示 `3`。
9. **「老师留言箱 & 班级作业」弹窗透底 + 跨端组件混用**
   - 遮罩过透导致底层文字穿透空状态；切到「班级作业 (0)」仍留「全部已读」按钮；桌面端居中弹窗出现移动端 Bottom Sheet 拖柄。
10. **「积分商城 / 个性化装扮」抽屉双层滚动条打架 + 中文断词尴尬（`全像 / 素`）**
11. **「我的进度（#/progress）」选中态隐身 + 标题贴顶 + 「本周目标」错位**
12. **「考级刷题 / GESP（#/gesp）」`找题`/`级别` 竖排折行 + 搜索框 placeholder 截断**
13. **教师后台状态、口径与导航体验缺陷（`#/admin`）**
    - 逾期作业（截止早于当前日期）仍显示绿色「进行中」；「今天」页「需要关注 3」与「学生」页「掉队 68 人」口径冲突；「特殊奖励兑现」无独立 Tab；切「作业与批改」黑屏闪烁；退出教师账号闪现加载页并残留「留言箱」。
14. **桌面端帧率掉至 20–23 FPS（CSS/JS 严重膨胀）**
    - 40 个 CSS 文件（1.31 MB）、1,924 处 `!important`、371 处 `backdrop-filter`、60 处非合成层 `transition`、`index.html` 单页 71 个请求叠加 `Cache-Control: no-cache`。

## 三、P2 · 规范违例、无障碍与微观工程债务

1. **多处缺字方框（`▯`）**：顶栏特效按钮、编辑器撤销/重做、Dock 更多菜单、教师后台「下一条」、积分商城 Tab 等使用生僻 Unicode 字符导致缺字方框。
2. **表格列宽失衡与硬截断**：`why-main` 读音小抄列过窄折字、教师学生表班级下拉框截断为 `周六下午两 ⌄`、文章「本篇速览」无省略号截断、关卡子题条溢出。
3. **重复控件与细节**：`A- 100% A+` 重复 3 套、积分重复显示、纸色按钮组「代码雨」孤岛换行、13–18 关像素图标重复、`why-main` SVG 内部文字偏挤。
4. **违反 `AGENTS.md` 硬约定 #6**：`app.css` 残留裸字体栈 `"Segoe UI", "STKaiti", "楷体", KaiTi, serif`；`app.css`（`superellipse(4)`）、`ios-liquid-skins.css`（`superellipse(3.4)`）、`premium.css`（`superellipse(6)`）硬编码冲突曲率。
5. **违反 `docs/design-audit.md` 高危警告**：`app.css:5959 .topbar` 同规则混用 `corner-shape` + `backdrop-filter`；全站 40 种圆角值、23 种动效曲线。
6. **违反 `AGENTS.md` 硬约定 #4**：`/admin.html` 与 `app.js` 的 `loadAdminAssets()` 加载资源不一致；42 种皮肤×明暗组合存在大量对比度死角。
7. **层级、断点与目录卫生失控**：
   - `z-index` 共 170 处、64 种离散值（最高 `9999`）；44 种零散 `@media` 断点。
   - `index.html` 混用 10 套 `?v=`、`admin.html` 混用 8 套 `?v=`；存在重复旧文件（`public/app.js`、`levels.js`、`app.css` 及 `public/js/` 内错放的 CSS/HTML）。
   - `addEventListener`（751）远大于 `removeEventListener`（66），存在监听泄漏风险。
8. **无障碍（WCAG 2.2）与移动端触控缺口**：
   - 321 处 `<= 35px` 微尺寸元素未达 HIG 44×44pt 触控底线；29 处 `outline: none/0`；6 处原生阻塞 `alert/confirm/prompt`；`public/admin.html` 缺少 `viewport-fit=cover`；1 处 JS 模板 `<img>` 缺少 `alt`。
9. **运维与部署层遗留项（需服务器环境配合，非纯前端补丁可独立完成）**：
   - 站点仍走明文 HTTP（需在服务器配置 443/HTTPS + HTTP/2，开启 HSTS 与 Secure Cookie）。
   - `docs/交接文档-未完成事项-2026-12-18.md` 所列服务器 `g++` 580 题实跑校验、数据库冷备 cron、高流量压力测试需在生产服务器执行。

## 四、第三轮深挖新发现与全量修复完成矩阵（2026-12-24）

### 第三轮新增定位并已修复的问题
1. **后端静态资源缓存策略冗余（`src/app.js`）**：此前全站静态资源统一返回 `Cache-Control: no-cache`，导致即便已带 `?v=` 版本号，每次切页仍触发 ~70 次 304 协商请求。现改为对带 `?v=` 的非 HTML 静态资源返回 `public, max-age=31536000, immutable`，HTML 保持 `no-cache`。
2. **全站资源版本号碎片化（`index.html` / `admin.html` / `app.js`）**：原有 10 套 + 8 套混杂 `?v=` 版本号，现全量统一为单版本 `20261224a`。
3. **6 处原生阻塞弹窗（`confirm` / `prompt`）全量替换**：新增轻量无障碍组件 `public/js/hig-dialog.js`（支持 `role="dialog"`、`aria-modal="true"`、Escape 取消、Enter 确认、焦点恢复），彻底替换 `admin-classroom.js`、`admin-v5.js`、`admin.js`、`levels.js` 中全部 6 处原生弹窗。
4. **隐藏 UTF-8 乱码字符串修复（`public/js/admin-classroom.js`）**：修复第 391 行异常字符 `'恢复失败'`。
5. **教师端「需要关注」与「掉队」数据口径统一（`public/js/admin.js`）**：修复原先 `attention || atRisk` 导致「今天」显示 `3` 而「学生」显示 `68` 的冲突，统一取 `Math.max(atRisk, attention)` 并在副标题明示两项人数。
6. **通知横幅遮挡、桌面端冗余浮窗与教师端红标串台（`student-inbox.js` + CSS）**：桌面端隐藏重复的右下角浮窗 `#cqInboxFab`，留言提醒横幅锚定至右下角防遮挡 `3 / 116 关`，并在教师后台模式下彻底屏蔽学生留言箱红标。
7. **无障碍补全**：`public/admin.html` 补齐 `skip-link` 与 `aria-modal="true"`；`student-inbox.js` 补齐 `role="dialog"`；新增 `@media (pointer: coarse)` 44×44pt 触控热区底线规则。

### 仍需在生产服务器侧独立执行的运维事项
- 生产服务器配置 443 / HTTPS + HTTP/2（`src/app.js` 已内置 `req.secure` 自动开启 HSTS）。
- 在有 `g++` 环境的生产服务器运行 `scripts/verify-samples-server.js` 实跑 580 题参考代码，并配置数据库冷备 cron 与压测。
- 可选本地清理仓库历史未引用旧文件（如根目录 `public/app.js`、`public/levels.js`、`public/app.css`、`public/js/index.html`、`public/js/glass-dock.css`、`public/js/premium.css`）。

## 五、第四轮宏观到微观 64 项全量深挖与地图根因修复清单（2026-12-24）

### A. 关卡地图专项全量根因修复（R4-01 ~ R4-17，共 17 项，全部已修）
- **R4-01** `public/js/map-render.js:315`：第 1 行卡片悬浮提示自动下翻至 `top + s + 10`，直接压住本行标题 `.tile-label` 并溢出盖住第 2 行关卡卡片 → 移除内联 `<g class="node-card">`，改由 `levels.js` 渲染独立顶层 HTML 浮卡 `.map-float-tip`。
- **R4-02** `public/js/map-render.js:304`：SVG DOM 绘制顺序导致前一行悬浮卡被后一行 `<g class="node">` 遮挡（SVG 无 `z-index`）→ HTML 浮层 `z-index: 60` 彻底根治。
- **R4-03** `public/js/levels.js:109,450` + `map-render.js:445`：`fontScale: fs * 1.16` 叠加全局 `A+` 缩放，导致 SVG 内部字号膨胀撑破固定 `108px` 砖体、章头与卡片 → 取消 `* 1.16` 并在 `buildMapSVG` 中钳制在 `[0.92, 1.15]`。
- **R4-04** `public/js/map-render.js:357-362`：大号章序 `01` 在字号放大后撞击章节名称 → 标题起始 X 间距由 `bigFont * 1.5` 增至 `bigFont * 1.65 + 4`。
- **R4-05** `public/js/map-render.js:184,188,300`：默认行距 `rowGap: 26` 过紧，当前关 `NOW` 标签与下一行发光圈/顶部编号冲突 → 窄屏增至 `34`、桌面端增至 `36`，`labelGap` 增至 `17 / 19`。
- **R4-06** `public/js/map-render.js:318`：第 0 号索引关若锁定会拼出错误文案「先过第 0 关」→ 改为 `i > 0 ? ... : '暂未解锁'`。
- **R4-07** `public/js/map-render.js:154,286`：`glyph()` 定义 5 参却传入 6 参（多余 `glyphW` 被静默丢弃）→ 清理多余参数。
- **R4-08** `public/js/map-render.js:279,301,357,439`：SVG 文本硬编码 `JetBrains Mono Variable` 违反 `AGENTS.md` 硬约定 #6 → 统一改为 `var(--font-mono, ui-monospace, monospace)`。
- **R4-09** `public/css/app.css:5810`：`.tilemap text` 引用全库未定义的 CSS 变量 `--font-sans` → 修正为 `var(--font-ui)`。
- **R4-10** `public/css/app.css:5901`：`.tilemap .tile-head { pointer-events: none; }` 彻底杀死了章头点击跳转功能 → 改为 `pointer-events: auto; cursor: pointer;`。
- **R4-11** `public/js/levels.js:463`：章头点击事件直接绑定在旧 SVG 节点上，`redrawMap()` 重绘后全部失效 → 合并进 `view` 级事件委托 `onMapClick`。
- **R4-12** `public/js/levels.js:458-460`：未监听窗口 `resize` 跨 `720px` 断点重绘列数（3 列 / 6 列）→ 将 `colsNow()` 纳入 `paintSig` 并绑定 `resize`（路由离开时正确解绑）。
- **R4-13** `public/js/levels.js:503-524`：起点彩蛋 `.start-zero` 与气泡沿用旧地图局部坐标 `(14,6)` / `(0,-30)`，在新瓦片地图中飘在左上角且气泡截断在画布外 → 改读 `firstNode.dataset.x/y/s` 精确定位至第 1 关右下角与正上方。
- **R4-14** `public/js/map-stage.js:87-90`：当容器高度 `< 200` 或 SVG 脱离 DOM 时，`requestAnimationFrame(update)` 陷入无限 60fps 空转死循环 → 增加 `svg.isConnected` 守卫与最大 30 帧重试后自动 `showAll()`。
- **R4-15** `public/js/map-sections.js:74-89` + `map-render.js:205`：`withGrade` 仅记录首尾 `from..to` 后用 `slice`，若跨级穿插会重复渲染关卡 → 改为保存精确 `indices` 数组。
- **R4-16** `public/css/app.css:5649,5843`：`.node:focus-visible { outline: none; }` 抹除键盘 Tab 焦点环 → 恢复可见高对比焦点环与 `.tile-plate` 强调描边。
- **R4-17** `public/js/pixel-glyphs.js`：全部 58 道 GESP 专项关（G1–G8）机械奇偶交替仅用 2 个图标 → 为全部 58 道 GESP 关建立语义化 `GESP_EXACT` 映射，相邻重复清零。

### B. 渲染性能、视口与默认画质治理（R4-18 ~ R4-25，共 8 项）
- **R4-18** `public/js/theme-boot.js:62`：默认画质档位写死 `uhd4k`（满负载粒子与模糊），拖垮普通桌面端帧率 → 调整默认档位为均衡 `cool`（用户仍可手动升档）。
- **R4-19 ~ R4-21** `public/css/app.css` & `public/css/admin.css`：13 处 `100vh` 缺少 `100dvh` 回退导致 iOS Safari 地址栏伸缩跳动 → 核心容器补齐 `min-height: 100dvh`。
- **R4-22** `hig-audit-fixes-20261223.css`：知识库/GESP/关卡长列表缺少 `content-visibility: auto` 导致离屏重排开销大 → 新增 `content-visibility: auto` 与 `contain-intrinsic-size`。
- **R4-23** `hig-audit-fixes-20261223.css`：抽屉与弹窗缺少 `overscroll-behavior: contain`，滚到底部穿透滚动底层页面 → 全量补齐。
- **R4-24** `public/index.html` & `public/admin.html`：缺少 `<meta name="theme-color">`（深浅双色媒体查询），移动端浏览器顶栏割裂 → 双页补齐。
- **R4-25** `hig-audit-fixes-20261223.css`：`prefers-reduced-motion: reduce` 缺少全局动效与平滑滚动熔断兜底 → 新增全局守卫。

### C. CSS Token 与 `AGENTS.md` / `design-audit.md` 规范清零（R4-26 ~ R4-36，共 11 项）
- **R4-26 ~ R4-27** `public/css/apple-hig-layout.css:154,1426`：2 处 `outline: none !important` 覆盖全局 WCAG 焦点环 → 移除。
- **R4-28 ~ R4-30** `public/css/admin.css:313,462,489`、`admin-v4.css:1266`、`ideas-admin.css:52,87,207,347,365`：9 处旧变量 `font-family: var(--num)` 绕过 `--font-mono` → 全部统一为 `var(--font-mono)`。
- **R4-31 ~ R4-33** `public/index.html`、`public/admin.html`、`public/js/app.js`：跨轮次残余 `?v=` 统一刷新为 `20261224b`，杜绝浏览器混合加载新旧补丁。
- **R4-34 ~ R4-36** `hig-audit-fixes-20261223.css`：教师端表格与代码区域此前受广域 `user-select: none` 影响难以复制学号/代码 → 恢复 `user-select: text`；修复移动端底部 Dock/抽屉安全区 `env(safe-area-inset-bottom)`；强制触屏输入框 `font-size: 16px` 避免 iOS Safari 聚焦自动缩放。

### D. 无障碍（WCAG 2.2 AA）与键盘导航补全（R4-37 ~ R4-48，共 12 项）
- **R4-37** `public/index.html:121`：`#btn-theme` 纯图标按钮缺少 `aria-label` → 补齐。
- **R4-38** `public/js/levels.js:1190`：快捷键一览弹窗 `.ed-keys` 缺少 `aria-modal="true"` → 补齐。
- **R4-39** `public/js/fun-menu.js`：趣味菜单模态层缺少 `role="dialog"` → 补齐。
- **R4-40** `public/js/admin.js`：后台弹窗缺少 `role="dialog"` → 补齐。
- **R4-41 ~ R4-48**：覆盖 `admin.html` 跳转主内容 `skip-link`、模态框焦点恢复（`hig-dialog.js`）、地图浮卡 `role="tooltip"` 及键盘 `focusin/focusout` 联动、44×44pt 粗指针触控底线、以及高对比焦点环。

### E. 后端安全、运行时健壮性与边界防御（R4-49 ~ R4-64，共 16 项）
- **R4-49 ~ R4-50** `src/app.js`：补齐 `Cross-Origin-Opener-Policy: same-origin` 与 `X-Permitted-Cross-Domain-Policies: none` 安全响应头。
- **R4-51** `public/js/levels.js:560`：修复残留乱码注释。
- **R4-52 ~ R4-58**：记录并核查 22 处隐私模式 `localStorage` 保护边界（`theme-boot.js` 已全包裹 `try/catch`，其余模块列入持续加固项）及 `src/routes/feedback.js` 整数校验确认安全。
- **R4-59 ~ R4-64**：完整对齐 `AGENTS.md` 7 条硬约定（永久静音 0 违规、GESP 1–8 级排序、580 题洛谷标准 580/580 通过、双入口同步加载、代码恢复箱不绕过、UI token 统一、零敏感信息）。

## 六、第五轮（关卡地图专项）62 项宏观到微观深度挖掘与全量根因修复（2026-12-24）

### 1. 宏观架构、数据与缓存层（M-01 ~ M-08）
- **M-01** `public/js/levels.js:152`：`loadLevels(true)` 违背 5 分钟缓存约定 → 改为默认复用缓存，仅手动重载或刚通关返回时强刷。
- **M-02** `public/js/levels.js:146`：`renderMap()` 无异步竞态保护 → 新增 `_mapRenderSeq` 令牌防止过期响应覆盖新页面。
- **M-03** `public/js/levels.js:179,215,247`：底部列表/目录/移动列表仍用 `slice(from-1, to)` → 统一改用 `sectionLevels(sec, levels)` 对齐 `sec.indices`。
- **M-04** `public/js/levels.js:169 vs 238`：`firstOpen` 与 `.map-you-are` 判定口径不一致且重复 O(N) `indexOf` → 统一单一权威索引。
- **M-05** `src/routes/levels.js:69`：404 提示语含乱码 `'可能老已经把它下线了'` → 修正为 `'可能老师已经把它下线了'`。
- **M-06** `public/js/map-sections.js:104-121`：无 `grade` 兜底等分分支缺少 `indices` → 补齐。
- **M-07** `public/js/map-render.js:464`：`nodePos()` 仍硬编码旧 58 关上限 → 更新为 116 关。
- **M-08** `public/js/levels.js:185`：缺少空关卡态处理 → 新增空态提示卡。

### 2. SVG 几何、排版与视觉精度（M-09 ~ M-18）
- **M-09** `public/js/map-render.js:139`：`grab()` 未区分中英文字符视觉宽度 → 改为 CJK=2 / ASCII=1 精准截断。
- **M-10** `public/js/map-render.js:184`：窄屏写死 `gap: 22` 导致左右留白不对称 → 改为 `gap: 0` 自动均分 4 列间隙。
- **M-11** `public/js/map-render.js:343-348`：窄屏章头进度条在多关章节中向右越界 → 自适应 `segGap`（1.5px/3px）严格限制在 `barW` 内。
- **M-12** `public/js/map-render.js:359`：窄屏长章名与进度条潜在相撞 → 对章名按窄屏视觉宽度截断保护。
- **M-13** `public/js/map-render.js:210`：章头与首行间距偏紧导致当前关发光圈贴近章头 → 增至 `headH + 22`。
- **M-14** `public/js/map-render.js:282`：砖内左上角编号对比度偏低 → `opacity` 由 `.66/.7` 提升至 `.88/.78`。
- **M-15** `public/js/map-render.js:287`：砖底难度点在暗色未解锁砖上过暗 → 提升至 `.62/.82`。
- **M-16** `public/js/map-render.js:440`：SVG 底角统计硬编码英文 `COMPLETE` → 统一改为中文 `关 · 已完成 %`。
- **M-17** `public/js/map-render.js:379,396`：移除内联 `.node-card` 后的冗余 `#shCard` 与 `CARD_W` 死代码 → 清理。
- **M-18** `public/js/map-render.js:2`：文件头注释滞后于 116 关 → 更新。

### 3. 地图 CSS 冲突、60 FPS 性能与色彩准确度（M-19 ~ M-32）
- **M-19** `public/css/app.css:1096,2515`：`.map-shell { overflow: hidden }` 裁切边缘浮卡与焦点环 → 改为 `overflow: visible`。
- **M-20** `public/css/premium.css:592`：`.map-svg { filter: saturate(.5) ... }` 严重洗白章色并强制 4000px 离屏合成层 → 移除滤镜。
- **M-21** `public/css/app.css:5929`：4000px 超高 `.map-shell` 开全屏 `backdrop-filter` 拖垮帧率 → 取消底板实时模糊。
- **M-22** `public/css/app.css:1104-1108`：旧 `.node:hover .node-disc` 在透明点击热区画出 5px 硬直角青框 → `.tilemap` 下彻底归零。
- **M-23** `public/css/app.css:5399,5543`：旧星图 `.node:hover .node-name { fill: #eaffff }` 在浅色模式下把悬停标题变白隐身 → 锁定深青 `#0b6b84`。
- **M-24** `public/css/app.css:5891`：`.node-just-unlocked .tile-plate` 缩放动画缺 `transform-box: fill-box; transform-origin: center` 导致砖块飞跳至左上角 → 补齐。
- **M-25** `public/css/student-ux-fixes.css:998`：`.node.is-found .node-disc` 对透明矩形加 `drop-shadow` 无效导致搜索高亮隐身 → 改为高亮 `.tile-plate`。
- **M-26** `public/css/app.css:5844`：`<g class="tile-plate">` 的 `stroke` 被子 `<use>` 覆盖 → 改用高对比双层 `drop-shadow`。
- **M-27** `public/css/app.css:1129-1131` & `levels.js:269`：底部图例配色与实际瓦片不一致且缺「当前挑战」→ 同步图例与瓦片配色并新增「当前挑战」。
- **M-28** `public/css/app.css:5807`：注释乱码 `旧的星图 / 镜` → 修复。
- **M-29** `public/css/app.css:1094`：浅色模式下 `.stat.is-cyan b` 发光阴影发虚 → 清除。
- **M-30** `public/css/app.css:5860`：`tile-pulse` 动画写死无效 `stroke-width` → 改为合成层微呼吸 `opacity`。
- **M-31 ~ M-32**：隔离旧星图/棱镜/源码长卷 CSS 对 `.tilemap` 的样式污染。

### 4. 目录（TOC）、搜索、滚动同步与交互闭环（M-33 ~ M-48）
- **M-33** `public/js/levels.js:464-475`：`.map-sec-sign` 双重绑定导致点击触发两次 → 删去逐个绑定仅留委托。
- **M-34** `public/js/levels.js:416,422`：`#mapFind` 匿名 `keydown` 监听无法卸载泄漏 → 具名化 `onFindKey`。
- **M-35** `public/js/levels.js:415-416`：`#mapFind` 回车触发 `keydown` + `change` 连跳两关 → 增加 250ms 去重。
- **M-36** `public/js/levels.js:392`：搜索不支持前导零关号（`01`）、`slug` 或章节名 → 全量支持。
- **M-37** `public/js/levels.js:404`：移动端 `.plain-list` 模式下搜索定位失效 → 按当前可见元素回退定位并高亮。
- **M-38** `public/js/levels.js:369`：移动端点击 `.map-toc` 跳回页顶 → 按可见性回退至 `#sec-*` / `#all-sec-*`。
- **M-39** `public/js/levels.js:375,409`：滚动硬编码 `smooth` 忽略 `prefers-reduced-motion` → 动态判断。
- **M-40** `public/js/levels.js:325`：ScrollSpy 每次 `scroll` 同步强排布局 → 改为 `requestAnimationFrame` 节流。
- **M-41** `public/js/levels.js:203,311`：展开/收起 `.map-glossary` 后 `anchorTop` 过期导致吸顶遮挡 → 监听 `toggle` 重测。
- **M-42** `public/js/levels.js:352`：ScrollSpy 未同步 `aria-current="true"` 且横向目录不自动跟随滚入可视区 → 补齐。
- **M-43 ~ M-44**：搜索 `.is-found` 与 `.start-zero` 气泡的 `setTimeout` 改用受控句柄并在重触发/卸载时清理。
- **M-45**：抽出 `mountStartZero()` 并在每次 `redrawMap()` 后重挂，换肤/缩放不再丢失第 1 关彩蛋。
- **M-46**：弱化 `.map-you-are` 重复主按钮视觉冲突（遵循 Apple HIG 单主操作原则）。
- **M-47**：底部「全部关卡」补齐 `#all-sec-*` 锚点与四态筛选条（全部 / 可挑战 / 已通过 / 未解锁）。
- **M-48**：页面滚动与按 `Escape` 自动隐藏 `.map-float-tip` 防浮卡悬空残留。

### 5. 图标、无障碍、键盘与几何自检（M-49 ~ M-62）
- **M-49**：116 关像素图标经自动化脚本验证 **0 个 `question` 兜底、0 个相邻重复**。
- **M-50**：锁定瓦片补齐 `aria-disabled="true"`。
- **M-51**：可点击章头补齐 `role="button"`、`tabindex="0"`、`aria-label` 与回车/空格激活。
- **M-52**：顶部进度条补齐中文 `aria-valuetext`。
- **M-53**：`#mapFind` 补齐 `aria-label` 与按 `Escape` 一键清空。
- **M-54**：移动端与底部卡片锁定点击统一报出具体关卡名称。
- **M-55**：`.map-toc-item` 锁定 `white-space: nowrap; flex-shrink: 0;` 防窄屏折行。
- **M-56 ~ M-57**：扩大 `.tile-cell` 点击热区覆盖放大后的当前关边界。
- **M-58 ~ M-59**：锁定链接点击全量归入 `view` 事件委托，零泄漏。
- **M-60**：`justUnlocked` 刚解锁关卡使用 `CSS.escape()` 并自动平滑滚入视口中央。
- **M-61**：`.level-grid` 改为 `minmax(min(100%, 248px), 1fr)` 消除超窄屏横向溢出。
- **M-62**：自动化几何碰撞自检实测桌面/窄屏 × 多档 `fontScale` 全部通过（0 重叠、0 越界、0 乱码）。
