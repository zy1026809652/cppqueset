# Chrome / Edge Web Store Listing — 小铁匠课堂守护 · 网站白名单

> Last Updated: 2026-12-26

## Store Listing

**Extension Name** [REQUIRED]
小铁匠课堂守护 · 网站白名单

**Short Description** [REQUIRED]
分教师端与学生端的课堂网站白名单工具：默认仅放行指定学习网站，支持云端更新与每日 5 位权限码临时放行 10 分钟。

**Detailed Description** [REQUIRED]
小铁匠课堂守护是一款面向编程课堂的专注学习浏览器扩展，帮助老师在跨网络环境下维护清爽的学习浏览环境。

核心功能
默认仅允许访问老师指定的学习网站（初始包含小铁匠编程学习平台、洛谷与文叔叔文件传输）。
老师在教师后台可随时增减白名单域名，学生端无需重新安装即可自动同步最新规则。
内置教师端与学生端双模式：登录教师账号时自动进入免拦截管理视图，查看并一键复制或刷新当日 5 位随机权限码。
学生如需临时查阅其他资料，可向老师申请今日 5 位权限码，验证通过后临时放行 10 分钟，到期自动恢复白名单保护。

使用方法
安装后即可自动启用默认学习网站白名单。
点击浏览器工具栏扩展图标，可查看当前白名单、同步状态或输入 5 位权限码。
老师可在教师后台课堂管控中心统一调整白名单与管理每日权限码。

隐私与安全说明
本扩展不读取、不上传学生浏览历史、网页正文、密码或聊天内容，仅根据老师设定的域名白名单拦截非白名单页面的跳转。

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Enforces a teacher-managed website allowlist for classroom focus with a daily 5-digit temporary bypass code.

**Primary Language** [REQUIRED]
Chinese (Simplified)

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Toolbar Icon 48 | 48×48 PNG | ✅ Ready | `icons/icon-48.png` |
| Toolbar Icon 16 | 16×16 PNG | ✅ Ready | `icons/icon-16.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Capture from `ext_blocked.png` | |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Capture from `ext_popup_student.png` | |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Capture from `ext_popup_teacher.png` | |

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `declarativeNetRequest` | permissions | Redirects main-frame navigations outside the teacher's allowlist to the extension's blocked notice page while allowing allowlisted learning websites. |
| `tabs` | permissions | Checks active/newly created tab URLs to enforce allowlist redirects for existing open tabs and redirects back to the allowed learning platform. |
| `storage` | permissions | Stores the latest synced allowlist domains, temporary 10-minute bypass expiration timestamp, and local blocked counter across browser restarts. |
| `alarms` | permissions | Periodically syncs allowlist updates from the teacher server every minute and reliably ends the 10-minute temporary bypass on schedule. |
| `<all_urls>` | host_permissions | Required so the allowlist enforcement can redirect non-allowlisted http/https top-level navigations to the blocked notice page and sweep open tabs when rules tighten. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | — | No |
| Health info | No | No | — | No |
| Financial info | No | No | — | No |
| Authentication info | No | No | Uses existing site session cookie only when contacting the classroom server | No |
| Personal communications | No | No | — | No |
| Location | No | No | — | No |
| Web history | No | No | Blocked URLs stay strictly in local extension storage | No |
| User activity | No | No | — | No |
| Website content | No | No | — | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
`http://129.204.5.3/privacy-extension.html`

## Distribution

**Visibility**: Unlisted (recommended for classroom distribution)
**Regions**: All regions

## Developer Info

**Publisher Name**: 小铁匠少儿编程
**Contact Email**: (Fill in before submission)
**Homepage URL**: `http://129.204.5.3/`

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-26 | Initial release: teacher/student modes, default allowlist (`129.204.5.3`, `luogu.com.cn`, `luogu.com`, `wenshushu.cn`), cloud sync, daily 5-digit permission code for 10-minute unrestricted bypass. | Draft |
