/** 补丁：点光源样式入文件 + map-top 玻璃化整块替换 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const F = path.join(ROOT, 'public/css/app.css');
const lines = fs.readFileSync(F, 'utf8').split('\n');
const log = [];

/* ---- 1. .light-spots 样式：插在「.prose {」定义行之前 ---- */
if (!lines.join('').includes('.light-spots')) {
  const at = lines.findIndex((l) => l.startsWith('.prose {'));
  if (at < 0) throw new Error('.prose 锚点找不到');
  const block = `/* ---- iOS 玻璃的环境光：几个呼吸光斑，让玻璃「有东西可折射」 ----
   fixed 在内容层之下，backdrop-filter 采样时会把光斑一起糊进玻璃——
   这就是玻璃高光忽明忽暗的来源。 */
.light-spots {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(240px 170px at 12% 20%, rgba(0, 240, 255, .12), transparent 70%),
    radial-gradient(280px 210px at 78% 12%, rgba(255, 46, 151, .09), transparent 70%),
    radial-gradient(320px 250px at 64% 80%, rgba(255, 209, 102, .08), transparent 70%),
    radial-gradient(200px 150px at 28% 88%, rgba(123, 92, 255, .10), transparent 70%);
  animation: spots-breathe 9s ease-in-out infinite alternate;
}
@keyframes spots-breathe {
  from { opacity: .55; }
  to   { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .light-spots { animation: none; opacity: .7; }
}

/* 题面排版 */`;
  lines.splice(at, 1, block);
  fs.writeFileSync(F, lines.join('\n'));
  log.push('OK light-spots inserted before .prose');
} else log.push('SKIP light-spots already present');

/* ---- 2. map-top 第二个定义（视觉层）整块替换为玻璃 + 曲线 ---- */
{
  const css2 = fs.readFileSync(F, 'utf8').split('\n');
  const hits = [];
  css2.forEach((l, i) => { if (l.startsWith('.map-top {')) hits.push(i); });
  if (hits.length < 2) throw new Error('map-top 定义数不对：' + hits.length);
  const start = hits[1];
  let end = start;
  while (end < css2.length && !css2[end].trimEnd().endsWith('}')) end += 1;
  const neo = `.map-top {
  position: relative;
  margin-bottom: 18px;
  padding: 14px 16px 15px;
  border: 1px solid rgba(116, 246, 255, .24);
  /* 贝塞尔曲线光弧：细亮线 + 宽柔光横贯横幅；玻璃底大幅变透，backdrop 采样页面光斑 */
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 120' preserveAspectRatio='none'%3E%3Cpath d='M0 96 C 180 26, 340 112, 520 52 S 730 14, 800 58' fill='none' stroke='rgba(116,246,255,.30)' stroke-width='1.6'/%3E%3Cpath d='M0 96 C 180 26, 340 112, 520 52 S 730 14, 800 58' fill='none' stroke='rgba(255,46,151,.16)' stroke-width='7'/%3E%3C/svg%3E") center / cover no-repeat,
    linear-gradient(105deg, rgba(24, 31, 66, .55), rgba(13, 17, 39, .38) 54%, rgba(56, 20, 62, .30)),
    repeating-linear-gradient(90deg, transparent 0 58px, rgba(116, 246, 255, .05) 59px 60px);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  box-shadow:
    0 18px 45px rgba(0, 0, 0, .28),
    inset 0 1px 0 rgba(255, 255, 255, .10),
    inset 2.5px 0 8px rgba(255, 46, 151, .06),
    inset -2.5px 0 8px rgba(0, 240, 255, .07);
  overflow: hidden;
  corner-shape: superellipse(6);
}`;
  css2.splice(start, end - start + 1, neo);
  fs.writeFileSync(F, css2.join('\n'));
  log.push('OK map-top rewritten (glass + curve + corner-shape 6)');
}

console.log(log.join('\n'));
