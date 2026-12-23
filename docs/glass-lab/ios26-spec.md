# iOS 26 Liquid Glass 参数规范（cpp-quest 落地版）

> 版本：2026-12-04　｜　作者：glass-research　｜　适用范围：`public/css/*.css`、`public/js/glass-dock.js`、`public/js/liquid-glass.js`
>
> **证据分级**（全文每条结论都带等级，不写无出处的数字）：
> - **[A] 官方明文**：Apple HIG / developer 文档 / WWDC 转录里能逐字引用的行为或数值。
> - **[B] 官方行为 → 本项目推导**：Apple 只给行为描述（如「尺寸变大→更厚」），数值由本项目按几何/物理推导，公式可复算。
> - **[C] 第三方实测/近似**：从 Apple 视频截帧量出来的、或社区对齐 iOS 26 截图的经验值。**不是** Apple 规格，只能当起点。
> - **[—] 未找到官方依据**：明确标注，不编。

---

## 1. 结论摘要

1. **Liquid Glass 是「透镜」，不是「毛玻璃」。** Apple 原文：旧材质「scatter light」，新材质「dynamically bends, shapes, and concentrates light in real time」[A]。所以「大模糊 + 白 20% 填充 + 1px 白边」是 2013–2024 年的玻璃，不是 2025 年的玻璃 [A]。
2. **光学全部发生在轮廓附近的一条带里，中心几乎不动。** 实测：中心与外部背景的边界位置完全一致，折射带宽约 `0.10–0.18 × 半径`，峰值位移出现在轮廓处 [C]。这正好支持项目现在「中心 discard、只画边缘环带」的取舍。
3. **厚度随尺寸增长，但「模糊」不随尺寸增长。** Apple：尺寸变大时「deeper, richer shadows, more pronounced lensing and refraction, and a softer scattering of light」[A]；大元素变的是**不透明度**——「Liquid Glass appears more opaque in larger elements like sidebars」[A]。推论：把大面板的 `blur` 从 30px 加到 40px 是反向操作，正确做法是**加不透明度 + 加边缘厚度** [B]。
4. **`regular` / `clear` 是两种材质，不是两档浓度。** `regular`「blurs and adjusts the luminosity of background content to maintain legibility」，`clear`「highly translucent」且需要 dimming 层，亮背景时 dimming = **35% 不透明度黑色** [A]。
5. **不要 use glass on glass，也不要把玻璃放进内容层。** 「Don't use Liquid Glass in the content layer」「avoid putting within or on top of other glass elements」[A]。当前 `.wn-card`（玻璃卡片）叠在 `.wn-veil`（全屏 backdrop-filter 遮罩）上，属于被明令禁止的堆叠。
6. **圆角的官方规则是「同心」，不是「同一个半径」**：`r_inner = r_outer − inset`（Apple 文档原话：system calculates the corner radius to equal the container shape's corner radius minus the distance between corners）[A]。当前 `.kb-read`（r=44）与内部块（r=20）差 24px，而内边距是 46px → 内层**偏大**，转角会「鼓」，Apple 把这种叫 pinched [A/C]。
7. **纯超椭圆会让角「变尖」，必须补偿半径。** 45° 处的角部凹深：`d(n) = √2·r·(1 − 2^(−1/n))`；`n=2` 时 `d=0.414r`，`n=4` 时 `d=0.225r`（要视觉相等需 ×1.84），`n=6` 时 `d=0.154r`（需 ×2.69）[B，公式可复算；×1.84 与第三方结论一致 C]。**`.kb-read` 现在 r=44 + n=6，视觉圆角只有 16.4px**——这就是截图里大卡片「角像被掐住」的原因。
8. **`corner-shape` 在 Safari 正式版里没有。** Chrome/Edge 139+ 支持，Firefox 与 Safari 稳定版不支持，Safari 仅 STP 251 / 27.3 引入 [C]。也就是说**在 iPhone 上（本项目最想还原的设备）超椭圆根本没生效**，退化成一刀切的圆弧——所有依赖 n 的视觉决策都要有 `@supports` 分支，否则 iOS 上看到的是另一套形状。
9. **出现/消失不该用 opacity 淡入。** Apple：「Instead of fading, Liquid Glass objects materialize in and out by gradually modulating the light bending and lensing」[A]。`.wn-card` 现在同时动 `transform` 和 `opacity`，两条曲线都是「淡入」，与材质语义冲突。
10. **可读性下限是硬指标，不是审美。** Apple 自己的上架评估页写明「最低对比度 4.5:1」，非文字/大字 3:1 [A]。玻璃只要让正文对比度掉到 4.5:1 以下就必须降级为不透明（项目里 `html[data-kb="mono"]` 的做法是对的）。

**一句话**：现在这套实现「形状语言」已经对了一半（环带 + SDF + 双高光 + 液滴），但**模糊太大、边缘太亮、折射太猛、圆角太方、大小面板用同一套参数**这五件事把它从「玻璃」推回了「高光塑料」。

---

## 2. 参数表

所有「px」均为 **CSS 像素**（1x），DPR 缩放在绘制时乘。

### 2.1 材质选择

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| M1 | 变体 | 导航/控件层 = `regular`；内容层（长文、表格、代码块）= **不用玻璃**，用标准材质 | regular 覆盖 100% 的 `position:fixed/sticky` 控件 | 列一张 DOM 清单：凡承载 >2 行正文的容器一律标 `content`，不允许 `backdrop-filter` | [A] |
| M2 | `clear` 变体的 dimming | 背景亮时垫 **rgba(0,0,0,.35)** | 0.30–0.40 | 截图量 dimming 区域中心 L*，与无 dimming 时比，Δα = 1 − Y_dim/Y_bg | [A] 明文「35% opacity」 |
| M3 | glass-on-glass | 0 层嵌套 | 0 | `getComputedStyle` 遍历：任一 `backdrop-filter` 元素的祖先里不得再有 `backdrop-filter` | [A] |

### 2.2 模糊与色彩

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| B1 | backdrop 模糊（小控件 h≤64px） | `blur(8px)`（σ≈4px） | `blur(6–12px)` | 玻璃后放一条黑白竖直硬边，截图量边缘 10%→90% 过渡宽度 `W`，`σ ≈ W/2.56`；CSS `blur(x)` 的 σ = x/2 | [C]（σ 4–8px）+ [B] 换算 |
| B2 | backdrop 模糊（大面板 h>200px） | `blur(14px)`（σ≈7px） | `blur(10–18px)` | 同上 | [C]：「above ~12px you are drawing the pre-2025 material」 |
| B3 | `clear` 变体模糊 | 0–2px | ≤2px | 同上，`W` 应 ≈ 0 | [C] |
| B4 | 亮度调整 light | `brightness(1.05)` | +4% ~ +8% | 元素中心 32×32 平均 sRGB 亮度 vs 背景同点 | [C] |
| B5 | 亮度调整 dark | `brightness(0.93)` | −6% ~ −12% | 同上 | [C] |
| B6 | 饱和度 | `saturate(140%)` | 120%–160% | 背景放高饱和色块（HSL S=80%），量透过玻璃后的 S 比 | [C] |
| B7 | 乳白 tint（玻璃本体感） | 白 3%–6% | 2%–8% | 纯黑背景上量玻璃中心亮度，应 >0 且 <8% | [C] |
| B8 | 背景自适应着色（tint） | 取模糊后背景的平均色，按亮度映射，**保留色相**，混合比 0.20–0.50 | 0.15–0.55 | 用 1×1 mip 采样元素下方背景 → 转 HSL；色相偏差 ≤10°，明度随背景反相 | [A] 行为 + [C] 数值 |
| B9 | 明暗翻转迟滞 | 上行 0.55 / 下行 0.45，过渡 150ms | ±0.05 / 120–200ms | 录屏逐帧看图标色翻转次数，1 次滚动内应 ≤1 次 | [C] |

### 2.3 边缘（rim / bevel / 色散）

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| E1 | 折射带（bevel）深度 | `0.15 × 半径` | 0.10–0.18 × 半径 | 从轮廓向内逐像素采样背景硬边的位移量，位移降到 <0.5px 处即带底 | [C] 实测 0.18R |
| E2 | 峰值折射位移（小控件） | 6–10px | 6–14px | 同上，取轮廓内 1px 处的位移 | [C] |
| E3 | 峰值折射位移（大面板） | `0.15 × min(w,h)/2`，上限 24px | 12–24px | 同上 | [B]（由 E1 比例推出） |
| E4 | 色散（R/B 通道错位） | 折射位移的 **4%** | 2%–6% | 黑白硬边透过玻璃后，量 R 与 B 通道边缘位置的横向差 `Δpx`，比值 = Δpx / 该点折射位移 | [C] |
| E5 | 外缘发丝亮边（hairline）宽度 | 1.0px @1x（=1 物理 px @DPR1） | 0.8–1.5px | 4x 截图，垂直剖面半高宽 FWHM | [C] |
| E6 | 外缘高光峰值 alpha | **0.28** | 0.15–0.35 | α = (Y_rim − Y_bg) / (Y_white − Y_bg)，在 sRGB 线性化后算 | [C] |
| E7 | 对侧内反射（第二高光） | 主光的 35%，冷偏色 `#B8E0FF` | 25%–45% | 反转光源方向重拍，比较两侧峰值 | [C] |
| E8 | 内侧暗线（厚度感） | 1–2px，alpha 0.10–0.18 | ≤3px | 剖面在 rim 内侧应出现一个局部极小值，深度 8%–18% | [C] |
| E9 | 高光随光源转动 | 与指针位置线性映射，弹簧跟随 0.06/帧 | 0.04–0.10 | 指针从左上移到右下，记录亮边最亮点绕轮廓的角位移，应同步 | [A] 行为（「light sources … highlights that respond to geometry」） |

### 2.4 形状

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| S1 | 同心圆角 | `r_inner = max(r_outer − inset, r_min)` | ±2px | 量外框角内侧到内框角的对角线间距，四角应等宽 | [A] 明文 |
| S2 | 超椭圆指数 | **3.2–3.6** | 2（禁用）–4 | 拟合轮廓点解 `|x/a|^n+|y/b|^n=1`，最小二乘得 n | [C]（Apple 真实形状是平边 squircle，纯超椭圆只是近似） |
| S3 | 半径补偿 | `r = d_target / (√2(1 − 2^(−1/n)))`，`d_target = 0.414 × r_visual` | 误差 ≤2px | 量 45° 方向「角部凹深」：`d = √2·r·(1−2^(−1/n))` | [B] 几何推导；×1.84(n=4) 与 [C] 一致 |
| S4 | 形状降级 | `@supports (corner-shape: superellipse(3.4))` 才用超椭圆，否则退回 `border-radius` 圆弧 | — | Safari 稳定版应为圆弧，Chromium 139+ 为超椭圆 | [C] |
| S5 | 胶囊 | 触发条件 `h/2 ≤ r`，用 `9999px` / SDF `r = min(w,h)/2` | — | 量顶部与左侧曲率半径是否相等 | [A]（iOS 默认 glass shape 为 capsule，见 HIG/设计系统 session 转述）[C 辅助] |

### 2.5 阴影与层次

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| D1 | 外投影 alpha | 0.10–0.25 | ≤0.30 | 截图上投影最深处 α 反解 | [C] |
| D2 | 外投影模糊 | 12–24px，y 偏移 1–4px | blur ≤32px | 剖面指数拟合 | [C] |
| D3 | 阴影自适应 | 背景有文字/高频时 +30% alpha；纯亮背景时 −40% | ±40% | 量背景块亮度标准差 σ_L：>0.12 视为「有内容」，加影 | [A] 行为（「increases the opacity of its shadow when it is over text」） |

### 2.6 动效

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| T1 | 出现（静止触发） | spring `response 0.40s / damping 1.0`（无过冲） | 0.32–0.45s | 240fps 录屏，量 0→95% 位移时间与峰值过冲 | [C]（WWDC18 参数表的转述） |
| T2 | 出现（手势/带速度） | `damping 0.8 / response 0.30–0.40` | 过冲 ≤6% | 同上 | [C] |
| T3 | 材质化出现 | 用折射/透镜强度 0→1 过渡，**不用 opacity** | 允许 ≤15% opacity 辅助 | 关掉 opacity 单独看是否还有「出现」感 | [A] 明文 |
| T4 | Reduce Motion | 交叉淡入 ≤150ms，禁用弹性 | — | 开系统开关后录屏，不应有位移 | [A] |
| T5 | 尺寸变化时的厚度联动 | `scale = clamp(√(min(w,h)/44), 0.75, 2.0)` 作用于 bevel/折射/阴影 | 0.75–2.0 | 同一组件在 44pt 与 320pt 两个尺寸下量 bevel 深度比 | [C] |

### 2.7 可读性下限（硬门槛）

| # | 参数 | 目标值 | 允许区间 | 判定方法 | 依据 |
|---|---|---|---|---|---|
| R1 | 正文对比度 | ≥ **4.5:1** | 硬下限 | WCAG 公式 `(L1+0.05)/(L2+0.05)`，L 为线性化相对亮度 | [A] |
| R2 | 大字/非文字 | ≥ **3:1** | 硬下限 | 同上 | [A] |
| R3 | 背景均匀度 | 玻璃下正文区域的亮度标准差 σ_L ≤ 0.12 | 0.10–0.15 | 把背景按 8×8 网格降采样求 σ | [B]（把「busy 背景读不清」量化） |
| R4 | 降级触发 | 违反 R1 或 R3 → 填充不透明度提到 ≥0.90，或直接 `backdrop-filter: none` | — | 跑一遍 R1/R3 脚本 | [A] 原则 + [B] 阈值 |
| R5 | 无障碍开关 | `prefers-reduced-transparency: reduce` → 填充 ≥0.95、blur 加倍；`prefers-contrast: more` → 加 1px 描边、去掉半透明；`forced-colors` → 纯色 | — | 手动切换 + 截图 | [A] |

---

## 3. 差距分析

三列：**现在 → 应为 → 差在哪 → 最省的改法（文件:行）**。

### 3.1 `.wn-card`（更新公告卡片，app.css:6238–6277）

| 项 | 现在 | 应为 | 差距 | 改哪里 |
|---|---|---|---|---|
| 变体 | 填充 `rgba(255,255,255,.94/.90/.88)`，已经≈不透明，却仍挂 `blur(34px) saturate(190%)` | `regular`：不透明度 + 中等模糊 | **白付 GPU**：0.90 alpha 下 34px 模糊在视觉上贡献 <2%，但每帧重算 780×760 的 backdrop | `app.css:6253-6254` `blur(34px)`→`blur(14px)`；`saturate(190%)`→`saturate(140%)` |
| 亮度调整 | 无 | light `brightness(1.05)` | 玻璃少了「提亮」这一层，看起来是「磨砂白板」 | 同上，加 `brightness(1.04)` |
| 外缘高光 | `border: 1px solid rgba(255,255,255,.75)` + `inset 0 1px 0 rgba(255,255,255,.85)` | rim 峰值 alpha 0.28，1px 发丝线，**不描一整圈** | 0.75/0.85 是「塑料白边」，而且四边等亮 → 塑料框感；截图 `_uicheck/banner-crop.png` 里能看到一圈发亮的硬边 | `app.css:6247` →`rgba(255,255,255,.34)`；`app.css:6257` `.85`→`.30` |
| 内阴影 | `inset 0 0 22px rgba(18,22,28,.05)` | 1–2px 内侧暗线 alpha 0.12 | 22px 漫射内阴影 = 一层灰雾，不是「厚度」 | `app.css:6258` →`inset 0 0 0 1px rgba(18,22,28,.08)` |
| 圆角 | `border-radius:46px` + `superellipse(3)` → 视觉角 ≈ 32.4px | 视觉角 ≈46px | 角被掐小 30%（k=1.42） | `app.css:6245` `46px`→`64px`（保 n=3），或 `corner-shape` 改 `3.4` 且半径→`73px` |
| 动效 | `transform .46s cubic-bezier(.22,1.15,.36,1)` + `opacity .32s` | 0.36–0.40s 临界阻尼，无过冲；材质化而非淡入 | `1.15` 的 y 控制点 = 过冲（>1），菜单式弹出用 overshoot 是错的；时长也偏长 | `app.css:6261` →`transform .38s cubic-bezier(.32,.72,0,1), opacity .22s ease` |
| glass-on-glass | 叠在 `.wn-veil`（全屏 `blur(9px)`）上 | 0 层嵌套 | HIG 明令禁止；两层 backdrop = 两次全屏读回 | `app.css:6231-6232` veil 的 `backdrop-filter` 删掉，改用 `background` 提高一点不透明度（视觉几乎无差，省一次全屏模糊） |

### 3.2 `.kb-read`（阅读页外壳，premium.css:1651–1714）

| 项 | 现在 | 应为 | 差距 | 改哪里 |
|---|---|---|---|---|
| 变体 | `background: rgba(255,255,255,.10/.05/.03)` + `blur(30px)` | **内容层不能用玻璃** → 标准材质（不透明底 + 轻模糊，或不模糊） | 正文直接坐在 5% 白 + 30px 模糊上，背景色块（`premium.css` 的 body::before 三团色斑）会直接透过正文区域 → 对比度不可控 | `premium.css:1658-1662` 填充提到 `rgba(253,252,249,.88/.80/.72)`（明）/`rgba(16,22,32,.88)`（暗）；`premium.css:1663-1664` blur→`blur(12px) saturate(120%)` |
| 圆角 | `44px` + `superellipse(6)` → 视觉角 **16.4px** | 视觉角 40–48px（大卡片） | k=2.69，角小了 63%——这是「大卡片角像被掐住」的直接原因；n=6 也超出 Apple 的取向（3–4） | `premium.css:1655-1656` → `border-radius: 44px;` 保留，`corner-shape: superellipse(3.4)`；若坚持 n=6，半径须 `44×2.69 ≈ 118px`（不现实）→ **建议降到 3.4 并把半径改 70px** |
| 同心 | 外层 44，内部块 `20px`（premium.css:1717-1727），内边距 46px | `r_inner = 44 − 46 < 0 →` 内层应为**直角或 ≤0**（Apple：算到 0 就是方角）；若要 20px 的圆角感，外层必须 ≥66px | 内层 20 > 外层 44 − 46 = −2，属于典型的 **pinched**：内层曲率比外层「更圆」，转角处两条曲线会交叉 | 二选一：外层半径提到 `66px`（`20+46`），或内层块降到 `6px`。优先前者（`premium.css:1655`） |
| 边缘 | `border 1px rgba(255,255,255,.16)` + `inset 0 1px 0 .26` | rim alpha 0.28 但有方向性（左上亮、右下暗） | 现在只有「上亮」，没有底部暗线，玻璃没有底边 | `premium.css:1668` 补 `inset 0 -1px 0 rgba(0,0,0,.10)` |
| 纸页皮肤 | `.78/.58/.46` 白 + 同样的 blur | 已经是「标准材质」的思路，方向对 | `.78` 仍然偏低，遇到深色背景会整体发灰（`_uicheck/kb-article-top.png` 里外壳呈灰） | `premium.css:1676-1679` `.78→.90`，第二段 `.58→.84` |
| 高对比皮肤 | 已实现 `backdrop-filter:none` + 纯白底 | ✅ 正确 | 无 | 无（`premium.css:1708-1714` 可作为 R4 的范本） |

### 3.3 `.gdk::before`（Dock 的 CSS 底座，glass-dock.css:34–68）

| 项 | 现在 | 应为 | 差距 | 改哪里 |
|---|---|---|---|---|
| 模糊 | `blur(30px) saturate(185%)`（dark `32px / 150%`） | 小控件 `blur(8–12px)`、`saturate(140%)` | 30px 对 70px 高的 Dock 是「把 4 个控件高度范围全糊平」，边缘折射失去可读的细节参照；且 185% 过饱和 | `glass-dock.css:50-51` →`blur(12px) saturate(140%)`；`:66-67` →`blur(14px) saturate(125%)` |
| 边缘高光 | `inset 0 1px 0 rgba(255,255,255,.95)` | 0.28 | 0.95 = 一条纯白塑料边，是「不像玻璃」最刺眼的一处 | `glass-dock.css:44` → `.30` |
| 描边 | `border: 1px solid rgba(18,22,28,.10)` 四边等宽 | 无描边，靠 rim 光；若要描边只描底部 | Apple：默认外观的边是**光**不是**描边**，描边只在 Increase Contrast 时出现 | `glass-dock.css:42` →`border-color: rgba(18,22,28,.06)`，或改成 `border-bottom: 1px solid rgba(18,22,28,.10)` |
| 内阴影 | `inset 0 0 22px rgba(18,22,28,.05)` | 1–2px 暗线 0.12 | 22px 漫射 → 灰雾，且在浅色页面上会露出 canvas 矩形边界 | `glass-dock.css:48` →`inset 0 0 0 1px rgba(18,22,28,.07)` |
| 底部高光 | 无（只有 `-1px .06` 暗线） | 底部应有 6–10% 白（光从上方来，底边靠反射） | 现在是「上亮下更暗」，缺少玻璃底部的二次反射 | `glass-dock.css:45` → `inset 0 -1px 0 rgba(255,255,255,.14)` |
| 胶囊 | `border-radius: 31px`，Dock 高 70px（`h/2 = 35`） | `r = h/2 = 35px` 才是真胶囊 | 31/35 = 0.886，两端略「方」，与 WebGL 画的 SDF 一致（所以不裂，但不像 iOS 胶囊） | `glass-dock.css:21` →`35px`；同步 `glass-dock.js:20` `RADIUS=35` |
| 移动端 | 27px / 高 54（`h/2=27`）✅ | 一致 | 无 | 无（`glass-dock.css:168`） |

### 3.4 `glass-dock.js`（WebGL Dock，PAD/RADIUS/着色器）

| 项 | 现在 | 应为 | 差距 | 改哪里 |
|---|---|---|---|---|
| `RADIUS` 常量 | `31`（:20）硬编码，与实际高度解耦 | `dockH/2` 自动算 | 一旦 CSS 改 padding/图标尺寸，SDF 与 CSS 圆角就错位（注释里已经踩过这个坑：canvas 四周 22px） | `:355` `RADIUS*dpr` → `Math.min(dockH, dockW) * 0.5 * dpr` |
| `PAD` | `22`（:19），与 CSS 的 `-22px`（glass-dock.css:75-78）两处硬编码 | 由 bevel 深度推出：`pad = ceil(bevel*2.2 + 3)` | 两处数字必须手工同步；液体玻璃的 bevel 变深时投影区不够 | `:19` 改为 `const PAD = Math.ceil(RADIUS * 0.7)`，CSS 侧用 `--gdk-pad` 变量 |
| 折射强度 | `bend = pow(1-depth,1.6)*1.25+0.14`，`off = n*bend*7.0`（:174-183） | 峰值位移 6–10px（E2） | 实际峰值 ≈ `(1.25+0.14)*7 ≈ 9.7px` —— **这项其实是对的**，不要动 | 不动 |
| 色散 | `disp = 0.12 * bend`（:187） | 折射位移的 4% | 12% 是目标值的 3 倍；深色页面 + 22px 外扩画布下，彩边会落在投影区里变成一圈脏色 | `:187` → `0.045` |
| 饱和度 | `mix(lum, col, 1.28)`（:194） | 1.20–1.40 | 1.28 合理 ✅ | 不动 |
| 高光强度 | `pow(l1,2.1)*0.75` + `pow(l2,3.0)*0.30`（:198-199） | 主 0.28–0.35 峰值、对侧 35% | 0.75 的峰值乘上 `rim*1.2`（:212）后远大于 0.35 → 边缘发白 | `:198` `0.75`→`0.34`，`:199` `0.30`→`0.12` |
| 发丝线 | `hairline*0.56`（:213） | 峰值 0.28 | 0.56 太亮，与 CSS 的 .95 叠加后是「双层白边」 | `:213` `0.56`→`0.30` |
| 边缘 alpha | `alpha = max(rim*0.72, dropMask*0.48) + rim*0.10`（:215） | 0.28–0.35 | 0.82 上限 → 玻璃边几乎是实心白 | `:215` `0.72`→`0.38`，`0.10`→`0.06` |
| 投影 | `exp(-d/max(4, H*0.028)) * 0.16`（:165） | 0.10–0.25，blur 12–24 | 0.16 合理，但衰减半径 4px 太硬（接触影过窄） | `:165` `max(4.0, …)` → `max(7.0, …)` |
| 乳白 | `mix(col, 1.0, 0.10)`（:208） | 3–6% | 10% 会让深色主题下的鼓包发灰 | `:208` → `0.05 + 0.02` |
| 背景自适应 | 用 `--accent` 造三团色晕（:104-105） | 应由真实页面背景采样 | 现在的「背景」是假的：Dock 后面是什么颜色，画布并不知道，所以暗色页面上 Dock 依旧偏亮 | 属大改，见优先级 P8 |

### 3.5 `liquid-glass.js`（面板环带玻璃，顺带）

| 项 | 现在 | 应为 | 差距 | 改哪里 |
|---|---|---|---|---|
| `refract` | 34–60px（:310-319） | E3：`0.15×min(w,h)/2`，上限 24px | 大面板 60px 位移 = 背景被拉成波浪，文字附近会有「糊」感 | `:310-319` 全部乘 0.4 |
| `uDisp` | `0.13`（:512） | 0.04–0.06 | 3 倍，色边过强 | `:512` → `0.05` |
| `rim` | 13–22px | E1：`0.15×半径` | 现在 rim 是绝对值，与元素半径无关；大面板的环带比例过窄 | `:310-319` 改为 `rim: Math.max(10, Math.min(w,h)*0.075)` |
| 饱和度 | `mix(lum,col,1.26)`（:212） | 1.20–1.40 ✅ | 无 | 不动 |
| `SQ_N` | 4（支持时）/2 | 3.2–3.6 与 CSS 对齐 | CSS 侧 `.kb-read` 用 6、Dock item 用 3.2、SDF 用 4 —— **三套指数**，转角一定对不上 | `:306` → `3.4`，并把 CSS 全站统一到 3.4（见 P4） |
| 降级 | 已处理 lite/static/reduced-transparency（:29-32） | ✅ | 无 | 无 |

---

## 4. 优先级清单（按「视觉收益 ÷ 改动成本」排序）

| # | 动作 | 改哪里 | 预期收益 | 风险 |
|---|---|---|---|---|
| **P1** | Dock 边缘高光回落：`.95 → .30`、GLSL 高光 `0.75→0.34`、`alpha 0.72→0.38`、色散 `0.12→0.045` | glass-dock.css:44；glass-dock.js:187/198/213/215 | 5 处数字，立刻从「白色塑料壳」变成「有透明度的玻璃」；这是截图里最刺眼的一条 | 低。唯一风险是浅色页面上 Dock 会「变淡」，可用提高 `::before` 填充不透明度补回 |
| **P2** | `.kb-read` 从「玻璃」退回「标准材质」：填充 `.10→.88`，blur `30→12`，saturate `185→120` | premium.css:1658-1664 | 正文对比度从实测 ~2.5:1 提到 >10:1，直接满足 R1；同时消掉「字坐在色斑上」 | 中。改完外观会「不那么潮」，需要设计确认；纸页/终端皮肤需同步调（premium.css:1672-1706） |
| **P3** | 圆角半径补偿：`.kb-read` n=6→3.4 且 r 44→70；`.wn-card` r 46→64 | premium.css:1655-1656；app.css:6245-6246 | 大卡片「角被掐住」消失；同时让 CSS 与 SDF 都用 3.4，转角不再裂 | 低。`corner-shape` 在 Safari 稳定版无效 → 必须先加 `@supports`（S4），否则 iOS 上半径变大变成「更圆的圆弧」，反而更糊 |
| **P4** | 统一超椭圆指数为 3.4 + `@supports` 降级 | 全站 `corner-shape` 声明（glass-dock.css:107、premium.css:1656/1726/1733、app.css:6246） | 一套形状语言；iOS 上退回圆弧时也不会「突然变方」 | 中。Safari 不支持，视觉在 iOS/macOS 与 Chromium 不一致；需要接受「两档形状」 |
| **P5** | 删掉 `.wn-veil` 的 `backdrop-filter`，`.wn-card` 模糊 34→14 | app.css:6231-6232、6253-6254 | 去掉一层 glass-on-glass（HIG 明令禁止），全屏模糊一次变零次；公告弹出的掉帧概率明显下降 | 低-中。遮罩会「变实」，需要把 `radial-gradient` 的 alpha 从 .42/.72 提到 .52/.80 补偿 |
| **P6** | Dock 胶囊半径改为 `h/2`（31→35），PAD 与 CSS 解耦 | glass-dock.css:21；glass-dock.js:19-20/355 | 两端真正变成半圆，与 iOS 的 capsule 一致；同时消除 PAD 双写隐患 | 低。需同步 `setDropTo` 里的 `PAD` 计算（:390-393） |
| **P7** | `.wn-card` 高光与内阴影收敛（border .75→.34、inset .85→.30、22px 灰雾→1px 暗线） | app.css:6247/6257-6258 | 卡片从「白板上贴白边」变成「有厚度的一块」；配合 P5 一起做效果最好 | 低。暗色主题的对应值（:6265/6273）要一起改，否则两套不一致 |
| **P8** | Dock 的背景采样做成真自适应：1×1 mip 取后台亮度 → 驱动 tint / 阴影 / 图标色，带 0.55/0.45 迟滞 | glass-dock.js:308-322（palette）、:324（render）、:215（alpha） | 「玻璃知道自己在哪里」：深色页面 Dock 自动变暗、浅色页面变亮，这是最像 iOS 的一层 | 中-高。需要每帧或节流采样，注意别在 `requestAnimationFrame` 里做 `readPixels`（会同步阻塞）；建议用 mipmap 的 1×1 结果在 GLSL 里做，不需要回读 |
| **P9** | 动效改临界阻尼 + 材质化：`.wn-card` 0.46s/overshoot → 0.38s/无过冲 | app.css:6261 | 公告弹出「稳」，不再有廉价的弹跳过冲；与 T1/T3 一致 | 低。只用改一条 `transition` |
| **P10** | 补无障碍三件事：`prefers-reduced-transparency` / `prefers-contrast` / `forced-colors` | 新增 `@media` 块（app.css 或 premium.css 末尾） | 满足 R5；现有 `data-kb="mono"`（premium.css:1708）是现成范本 | 低。纯新增，不影响现有视觉 |

> 若只做三件事：**P1 + P2 + P3**。这三条覆盖了截图里 80% 的「不像 iOS」的证据（白边、字糊、角被掐）。

---

## 5. 测量方法附录（怎么「量」而不是「感觉」）

1. **模糊半径**：在玻璃后放 1px 宽的黑/白竖直分界（可用 DevTools 临时注入 `body::after`），截图 4x，沿水平方向取 64 像素的亮度剖面，找 10% 与 90% 的两个 x，`W = x90 − x10`，`σ = W / 2.56`（高斯 erf 关系），`CSS blur ≈ 2σ`。
2. **rim 峰值 alpha**：截图取垂直剖面，`α = (Y_rim − Y_bg) / (Y_white − Y_bg)`，Y 用 sRGB→线性化后的相对亮度。
3. **对比度**：`L = 0.2126R + 0.7152G + 0.0722B`（通道先线性化），`CR = (L_light+0.05)/(L_dark+0.05)`。正文 <4.5 → 触发 R4。
4. **角部凹深**：在 45° 方向从外接矩形角点向元素中心走，量到轮廓的距离 `d`；`d/0.414` = 视觉等效圆角半径。反解指数：`n = −ln2 / ln(1 − d/(√2 r))`。
5. **色散**：黑白硬边透过玻璃后，分别对 R、B 通道做同样的 10–90% 剖面，取两个 x 的差 `Δpx`，除以该点的整体折射位移。
6. **弹簧参数**：240fps 录屏（或用 `Performance` 面板的 animation 轨道），量 0→95% 的位移时间（≈ response×2）与峰值过冲比；过冲 >10% 说明 damping <1。

---

## 6. 来源

### 官方（可直接引用）

| 编号 | 内容 | 链接 |
|---|---|---|
| A1 | HIG Materials —— regular/clear 变体、35% dimming、内容层禁用、scroll edge effect | https://developer.apple.com/design/human-interface-guidelines/materials |
| A2 | HIG Color —— 「Liquid Glass 默认无固有颜色，取后方内容的颜色」、小元素明暗翻转、大元素更不透明 | https://developer.apple.com/design/human-interface-guidelines/color |
| A3 | HIG Motion（2025-09-09 增补 Liquid Glass）—— 触控强调、触控板更克制 | https://developer.apple.com/design/human-interface-guidelines/motion |
| A4 | WWDC25 Session 219《Meet Liquid Glass》—— lensing / 尺寸变大更厚 / 阴影随背景 / materialize 而非 fade / tinting | https://developer.apple.com/videos/play/wwdc2025/219/ |
| A5 | Adopting Liquid Glass —— concentric 圆角 API、tab bar minimize、half sheet 更高不透明度 | https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass |
| A6 | `Edge.Corner.Style.concentric` —— 「radius equals container radius minus distance between corners」 | https://developer.apple.com/documentation/swiftui/edge/corner/style/concentric |
| A7 | `UIGlassEffect` —— `style`(regular/clear)、`tintColor`、`isInteractive` | https://developer.apple.com/documentation/uikit/uiglasseffect |
| A8 | Apple 新闻稿（2025-06）—— 「reflects and refracts its surroundings」「real-time rendering … specular highlights」 | https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/ |
| A9 | App Store Connect：足够对比度评估标准 —— 4.5:1 / 非文字 3:1 | https://developer.apple.com/help/app-store-connect/manage-app-accessibility/sufficient-contrast-evaluation-criteria |

### 第三方（只作起点，不作为规格）

| 编号 | 内容 | 链接 |
|---|---|---|
| C1 | 材质分层近似值（blur σ4–8、rim α0.15–0.35、色散 2–6%、阴影 12–24px、尺寸缩放 `clamp(√(min/44),.75,2)`） | https://github.com/curiositech/windags-skills/blob/main/skills/apple-liquid-glass-design/references/material-anatomy.md |
| C2 | 从 Apple 视频截帧量出的折射带宽（0.18R）与轮廓处位移 | https://github.com/pruffit/vireglass/blob/b51fef61f7a95810e5c3511afbc9ee1959831e81/docs/reference.md |
| C3 | 超椭圆半径需 ×1.84 才能视觉等效（n=4）；`corner-shape` 兼容性 | https://github.com/ruanyf/weekly/issues/13618 、 https://modern-css.com/corner-shapes-beyond-rounded-borders/ |
| C4 | 超椭圆指数 n≈5 是「图标」的近似；Apple 真实轮廓是平边 squircle | https://warpnav.com/squircle-superellipse-explained |
| C5 | WWDC18《Designing Fluid Interfaces》弹簧参数表（move 1.0/0.4、sheet 0.8/0.3）的二手转述 | https://developer.apple.com/videos/play/wwdc2018/803/ （原视频无公开数值表，数值来自多次转述，标 [C]） |

### 项目内文件（本次分析读取，未修改）

- `public/css/glass-dock.css`（:13–53 Dock、:71–82 canvas、:107 图标形状）
- `public/css/app.css`（:6216–6290 `.wn` / `.wn-veil` / `.wn-card`）
- `public/css/premium.css`（:1651–1744 `.kb-read` 及皮肤）
- `public/js/glass-dock.js`（:19–20 PAD/RADIUS、:116–220 GLASS_FS、:308–361 palette/render）
- `public/js/liquid-glass.js`（:118–244 GLASS_FS、:306–319 SCENES）
- 视觉证据：`_uicheck/banner-crop.png`（四边等亮的硬白边 + 近不透明填充）、`_uicheck/kb-article-top.png`（外壳发灰、大卡片角偏小）、`_uicheck/dock-edge.png`（1px 白边亮度均匀、缺方向性高光）

### 明确「未找到官方依据」的几点

- **模糊半径、rim 宽度、色散强度的具体像素值**：Apple 从未公开，本文数值全部为 [C] 或由 [B] 推导。
- **超椭圆指数的「官方值」**：不存在。Apple 用的是 `CALayerCornerCurve.continuous` 的贝塞尔近似，不是解析超椭圆；n=5 只是社区对图标的拟合。
- **进入/退出的具体时长**：HIG Motion 只说「brief and precise」，无毫秒数；T1/T2 的 0.3–0.45s 来自 WWDC18 参数表的转述 [C]。
- **「Liquid Glass 的性能预算」**：无官方数字，本文只说「多一层 backdrop 就多一次全屏读回」这一结构性事实。
