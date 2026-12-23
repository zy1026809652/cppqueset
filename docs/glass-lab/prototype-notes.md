# 玻璃实验室 · 原型对照结论

> 原型：`prototype.html`（单文件，双击可开）、截图 `prototype-desktop.png` / `prototype-mobile.png`。
> 本文件由项目负责人补齐：原型与截图由子代理产出，但它在写结论前撞上 429 频率限制，
> 所以下面的判断是基于原型页面、两张实测截图和 `ios26-spec.md` 的参数表复核后写的。

## 页面结构

| 组 | 对照内容 | 背景 |
|---|---|---|
| A | 现状 vs 加厚：模糊半径 / 饱和度 / rim 宽度三档 | 中文正文 + 代码行 |
| B | 超椭圆指数 2 / 4 / 6，同一半径 44px | 中文正文 + 代码行 |
| C | 单层 linear-gradient 高光 vs 顶边高光 + 内阴影 + 底部反光三层 | 中文正文 + 代码行 |
| D | 从背景取主色 tint vs 固定中性色 | 彩色背景 |
| E | 纯色底对照 | 纯色 |

每块玻璃右下角有 60 帧 rAF 计时（平均 / 最差帧间隔），超过 18ms 变黄、25ms 变红。
**读数口径**：这是帧间隔，不是 GPU 合成耗时；显示器垂直同步会把好机器封顶在 16.7ms，
所以「几组数字一样」只能说明都没有超预算，不能说明没有成本。

## 逐组结论

**A · 模糊与边缘**。三档并列时，最糊的那一版（约 30px 模糊 + 整圈高亮）把背景文字抹成一团，
反而看不出「玻璃」；**8–14px 模糊 + 1px 上沿发丝线**的那版，字还在、边缘也有厚度。
结论：通透感来自边缘，不来自把背景糊掉。这与规范里「>16px 就退回 2024 年磨砂玻璃」一致。

**B · 曲率**。同一个 44px 半径下，n=2 是标准圆角，n=6 明显更「方」，角部凹得不够。
这不是 bug，是超椭圆的几何性质：45° 角部凹深 `d = √2·r·(1 − 2^(−1/n))`，
n=4 要 ×1.84、n=6 要 ×2.69 的半径才能和圆角看起来一样圆。
**所以指数不能单独统一，必须和半径补偿成对出现**——`glasskit.js` 里的 `radiusComp()` 就是干这个的。

**C · 高光叠法**。单层渐变只像「一块半透明塑料」；三层（上沿 1px 发丝线 + 内侧底部阴影 + 下沿反光）
才有厚度和光源方向。但三层里最容易过火的是内阴影，峰值 alpha 必须压在 0.10 左右，
否则整块发灰。规范给出的边缘高光峰值 0.28 是上限，不是目标值。

**D · 自适应着色**。彩色背景上，固定中性色的玻璃会发灰、和背景脱节；
用 Canvas 读背景主色 → 提饱和 → 做 tint，玻璃才像「浸在背景里」。
代价是每帧取色不能全屏做，只取元素后面一小块并缓存；`glasskit` 目前用 `--gk-tint` 由皮肤静态指定，
动态取色留作下一版。

**E · 纯色底对照**。纯色底上所有方案看着都差不多，说明**必须把玻璃压在有文字的背景上验收**，
否则可读性问题和边缘问题都会被藏起来。这一条已经写进本项目的截图验收流程。

## 可以立刻抄进项目的 3 段

1. **材质 token（CSS）**
```css
:root { --blur-sm: 8px; --blur-md: 14px; }
.gk-glass {
  background: color-mix(in srgb, var(--gk-tint) calc(var(--gk-fill) * 100%), transparent);
  -webkit-backdrop-filter: blur(var(--gk-blur)) saturate(1.4);
  backdrop-filter: blur(var(--gk-blur)) saturate(1.4);
}
```

2. **只亮上沿的发丝线（CSS）**
```css
.gk::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit;
  padding: 1px; pointer-events: none;
  background: linear-gradient(180deg, rgba(255,255,255,.28), transparent 42%, rgba(255,255,255,.08));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
}
```

3. **超椭圆半径补偿（JS）**
```js
const comp = (n) => 0.2929 / (1 - 2 ** (-1 / n));   // n=4 → 1.84，n=6 → 2.69
el.style.setProperty('--gk-radius-comp', comp(order).toFixed(3));
// border-radius: calc(var(--gk-radius) * var(--gk-radius-comp));
```

## 还没验证的

- Safari 稳定版不支持 `corner-shape`，原型里的 B 组在 Safari 会退化成圆角矩形；
  项目里已经用 `@supports not (corner-shape: ...)` 做了回退，但没在真机上截图。
- 折射滤镜（`feImage` + `feDisplacementMap`）在 Firefox 上的表现没测；
  `glasskit` 已经用 `CSS.supports('backdrop-filter', 'url(#a)')` 做了能力检测。
- 60 帧计时是帧间隔，不是逐块玻璃的合成耗时；要精确归因得用 Chrome 的 Performance 录制。
