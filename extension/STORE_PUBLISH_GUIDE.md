# 一键商店安装发布指南（Microsoft Edge 外接程序 · 免费）

由于 Chrome / Edge 的安全机制，普通网页**不能静默自动安装**未上架的浏览器扩展。要让学生实现真正的「点开链接 → 点一次【获取】全自动安装并自动更新」，最省钱省心的方案是上架 **Microsoft Edge 外接程序商店（免费，支持“不公开/Unlisted”链接）**。

## 上传步骤（约 10 分钟）

1. 打开微软开发者中心：<https://partner.microsoft.com/dashboard/microsoftedge>（用微软账号免费注册）。
2. 点击 **创建新扩展**，直接上传本项目打包好的纯净商店包：
   - `deliverables/xiaotiejiang-guard-store.zip`
3. 按 `extension/CHROMEWEBSTORE.md` 里的现成文案粘贴填写：
   - 名称、简介、详细说明、单用途说明
   - 权限理由（已逐项写好）
   - 隐私政策网址：`http://129.204.5.3/privacy-extension.html`
4. 上传 1 张或以上截图（1280×800）。
5. 可见性选择 **隐藏（Unlisted / 仅限持有链接的用户）**，提交审核（一般 1–3 个工作日）。
6. 过审后把商店链接发给学生，学生点击一次「获取 → 添加扩展」即可全自动安装并自动后台更新！

## 审核期间的过渡方案（今天立即可用）

直接把老师后台「⬇ 守护扩展包」下载的 `xiaotiejiang-guard-installer.zip` 发给学生：
1. 解压后双击 `双击自动配置并打开扩展页.bat`
2. 脚本会自动把扩展永久复制到 `%LOCALAPPDATA%\SmallBlacksmithGuard\ext`，把路径复制到剪贴板，并自动打开浏览器扩展页
3. 打开右上角「开发人员模式」→ 点「加载解压缩的扩展」→ `Ctrl+V` 回车确认即可。

后续白名单增减**全部在云端实时同步**，无需重新安装或再打包扩展。
