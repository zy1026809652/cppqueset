# 曲线 / 玻璃 / 动效 统一性体检
生成：2026-12-04T09:46:37.338Z

## 圆角取值（共 40 种）
   33x  999px
   29x  var(--r-xs)
   29x  var(--r-md)
   23x  0
   18x  var(--r-sm)
   18x  50%
   18x  var(--r-lg)
    9x  inherit
    8x  3px
    7x  var(--radius)
    5x  2px
    5x  var(--r-xl)
    4x  var(--r-2xl)
    3x  22px
    3x  99px
    2x  1px
    2x  18px 18px 0 0
    2x  var(--radius-card)

## 背景模糊取值（共 6 种）
   45x  var(--blur-md
    7x  var(--blur-sm
    2x  .7px
    2x  var(--glass-blur
    2x  var(--gk-blur
    1x  1px

## corner-shape 用法（33 处）
  app.css:5300  superellipse(var(--curve-order))
  app.css:6039  superellipse(var(--curve-order))
  app.css:6074  superellipse(var(--curve-order))
  app.css:6229  superellipse(var(--curve-order))
  app.css:6282  superellipse(var(--curve-order))
  app.css:6391  superellipse(var(--curve-order))
  glass-dock.css:107  superellipse(var(--curve-order))
  glasskit.css:31  superellipse(var(--gk-order))
  premium.css:211  inherit
  premium.css:1156  superellipse(var(--curve-order))
  premium.css:1243  superellipse(var(--curve-order))
  premium.css:1299  superellipse(var(--curve-order))
  premium.css:1362  round
  premium.css:1404  superellipse(var(--curve-order))
  premium.css:1444  superellipse(var(--curve-order))
  premium.css:1489  superellipse(var(--curve-order))
  premium.css:1588  superellipse(var(--curve-order))
  premium.css:1733  superellipse(var(--curve-order-editorial))
  premium.css:1740  superellipse(var(--curve-order-editorial))
  premium.css:1788  superellipse(var(--curve-order-editorial))
  premium.css:1850  superellipse(var(--curve-order-editorial))
  premium.css:1874  superellipse(var(--curve-order-editorial))
  premium.css:1905  superellipse(var(--curve-order-editorial))
  squircle.css:50  var(--sq-panel)
  squircle.css:72  var(--sq-card)
  squircle.css:100  var(--sq-ctl)
  squircle.css:106  round
  squircle.css:120  var(--sq-sm)
  squircle.css:142  inherit
  squircle.css:180  round
  squircle.css:205  round
  squircle.css:225  var(--sq-ctl)
  squircle.css:241  var(--sq-card)

## 危险：corner-shape + backdrop-filter 同规则（1 处）
  app.css:5959  .topbar

## 动效曲线（共 23 种）
   37x  ease
   35x  ease-out
   28x  ease-in-out
   19x  linear
    7x  steps(2)
    5x  steps(3)
    5x  steps(1)
    2x  steps(4)
    2x  steps(6)
    2x  steps(8)
    2x  cubic-bezier(.22, 1.2, .36, 1)
    2x  cubic-bezier(.34, 1.56, .64, 1)
