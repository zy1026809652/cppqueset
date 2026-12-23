/**
 * batch-visual.js —— 一次性落地一批视觉/功能改动：
 *   A. Dock 显示/激活态覆盖考级页（#/gesp）
 *   B. 全站玻璃 --glass-hi 加棱镜色散边（深/浅）
 *   C. topbar 加色散 inset（浅/深）
 *   D. 全局点光源 .light-spots（给玻璃「可折射的东西」）
 *   E. 考级/地图横幅 .map-top 玻璃化 + 贝塞尔曲线装饰
 *   F. 版本号 → 20261205i
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

const log = [];
const must = (cond, msg) => { log.push((cond ? 'OK  ' : 'FAIL') + ' ' + msg); if (!cond) process.exitCode = 1; };

/* ---- A. glass-dock.js：syncActive 加 gesp 分支（行级插入，避开转义地狱） ---- */
{
  let lines = read('public/js/glass-dock.js').split('\n');
  const at = lines.findIndex((l) => l.includes("const key = /^#/knowledge/.test(h) ? 'knowledge'"));
  const mapLine = lines.findIndex((l) => l.includes("test(h) ? 'map' : '';"));
  if (mapLine > 0 && !lines.some((l) => l.includes("'gesp'"))) {
    const indent = lines[mapLine].match(/^\s*/)[0];
    lines.splice(mapLine, 0, indent.replace(/ {2}$/, '') + ": /^#\\/gesp/.test(h) ? 'gesp'");
    write('public/js/glass-dock.js', lines.join('\n'));
  }
  must(lines.join('').includes("'gesp'") || read('public/js/glass-dock.js').includes('/^#\\/gesp/.test(h)'), 'A. Dock 覆盖考级页 + 激活态');
}

/* ---- B/C. app.css：色散边 + 点光源样式 ---- */
{
  let css = read('public/css/app.css');
  const lines = css.split('\n');

  /* B1 深色 --glass-hi：定位其末行（rgba(0,0,0,.24)），后插两道棱镜色散 */
  const di = lines.findIndex((l) => l.includes('inset 0 -.5px 0 rgba(0, 0, 0, .24);'));
  if (di > 0 && !lines[di + 1].includes('255, 46, 151')) {
    lines.splice(di + 1, 0,
      '    inset 2.5px 0 7px rgba(255, 46, 151, .08),',
      '    inset -2.5px 0 7px rgba(0, 240, 255, .08);');
  }
  /* B2 浅色 --glass-hi：末行（rgba(18,22,28,.05)）后插两道（注意此时行号已偏移，重新找） */
  const li = lines.findIndex((l) => l.includes('inset 0 -.5px 0 rgba(18, 22, 28, .05);') && lines[lines.indexOf(l) + 1] && lines[lines.indexOf(l) + 1].includes('--glass-shadow'));
  if (li > 0 && !lines[li + 1].includes('188, 0, 92')) {
    lines.splice(li + 1, 0,
      '    inset 2.5px 0 7px rgba(188, 0, 92, .05),',
      '    inset -2.5px 0 7px rgba(5, 128, 143, .05);');
  }

  /* C topbar：浅/深 box-shadow 加色散 inset（找两处 box-shadow 定义） */
  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i];
    if (t.includes('0 18px 40px -26px rgba(8, 14, 26, .7),') && !lines[i + 1].includes('188, 0, 92')) {
      lines.splice(i + 1, 0,
        '  inset 2.5px 0 8px rgba(188, 0, 92, .05),',
        '  inset -2.5px 0 8px rgba(5, 128, 143, .05),');
      i += 2;
    }
    if (t.includes('0 20px 46px -28px rgba(0, 0, 0, .95),') && !lines[i + 1].includes('255, 46, 151')) {
      lines.splice(i + 1, 0,
        '  inset 2.5px 0 8px rgba(255, 46, 151, .07),',
        '  inset -2.5px 0 8px rgba(0, 240, 255, .07),');
      i += 2;
    }
  }

  /* D 全局点光源样式：三个呼吸光斑（青/品红/琥珀），fixed 在内容层之下 */
  if (!css.includes('.light-spots')) {
    const styleBlock = `
/* ---- iOS 玻璃的环境光：几个呼吸光斑，让玻璃「有东西可折射」 ----
   fixed 在内容层之下（.view z-index:1 之上不可见），backdrop-filter 采样时会把
   光斑一起糊进玻璃——这就是玻璃高光忽明忽暗的来源。 */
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
`;
    const anchor = css.indexOf('/* 题面排版 */');
    if (anchor < 0) throw new Error('app.css 锚点「题面排版」找不到');
    css = css.slice(0, anchor) + styleBlock + '\n' + css.slice(anchor);
  }
  write('public/css/app.css', lines.join('\n'));
  css = read('public/css/app.css');
  must(css.includes('.light-spots'), 'D. 全局点光源样式');
  must(css.includes('rgba(255, 46, 151, .08)'), 'B. 深色玻璃色散边');
  must(css.includes('rgba(188, 0, 92, .05)'), 'B. 浅色玻璃色散边');
}

/* ---- E. index.html：插入点光源层 ---- */
{
  let html = read('public/index.html');
  if (!html.includes('light-spots')) {
    html = html.replace(/<body[^>]*>/, (m) => m + '\n  <div class="light-spots" aria-hidden="true"></div>');
    write('public/index.html', html);
  }
  must(read('public/index.html').includes('light-spots'), 'E. 全局点光源层');
}

/* ---- F. map-top 玻璃化 + 曲线装饰 ---- */
{
  let css = read('public/css/app.css');
  const old = `  background:
    linear-gradient(105deg, rgba(24, 31, 66, .92), rgba(13, 17, 39, .74) 54%, rgba(56, 20, 62, .58)),
    repeating-linear-gradient(90deg, transparent 0 58px, rgba(116, 246, 255, .05) 59px 60px);
  box-shadow: 0 18px 45px rgba(0, 0, 0, .28), inset 0 1px 0 rgba(255, 255, 255, .08);
  overflow: hidden;`;
  const neo = `  background:
    /* 贝塞尔曲线光弧：细亮线 + 宽柔光，横贯横幅 */
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 120' preserveAspectRatio='none'%3E%3Cpath d='M0 96 C 180 26, 340 112, 520 52 S 730 14, 800 58' fill='none' stroke='rgba(116,246,255,.30)' stroke-width='1.6'/%3E%3Cpath d='M0 96 C 180 26, 340 112, 520 52 S 730 14, 800 58' fill='none' stroke='rgba(255,46,151,.16)' stroke-width='7'/%3E%3C/svg%3E") center / cover no-repeat,
    linear-gradient(105deg, rgba(24, 31, 66, .55), rgba(13, 17, 39, .38) 54%, rgba(56, 20, 62, .30)),
    repeating-linear-gradient(90deg, transparent 0 58px, rgba(116, 246, 255, .05) 59px 60px);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  backdrop-filter: blur(22px) saturate(180%);
  box-shadow: 0 18px 45px rgba(0, 0, 0, .28), inset 0 1px 0 rgba(255, 255, 255, .10),
    inset 2.5px 0 8px rgba(255, 46, 151, .06), inset -2.5px 0 8px rgba(0, 240, 255, .07);
  overflow: hidden;
  corner-shape: superellipse(6);`;
  must(css.includes(old), 'F. map-top 原样式匹配');
  if (css.includes(old)) {
    css = css.replace(old, neo);
    write('public/css/app.css', css);
  }
  must(read('public/css/app.css').includes('corner-shape: superellipse(6);\n  overflow: hidden;'), 'F. map-top 玻璃+曲线');
}

/* ---- G. 版本号 ---- */
{
  let html = read('public/index.html');
  html = html.replaceAll('?v=20261205h', '?v=20261205i').replaceAll('?v=20261205g', '?v=20261205i').replaceAll('?v=20261205e', '?v=20261205i');
  /* app.js 的 import 版本也统一到 i（levels.js 也在 import 链上，内容重灌无关但统一无害） */
  write('public/index.html', html);
  let appjs = read('public/js/app.js');
  appjs = appjs.replaceAll("?v=20261205e", "?v=20261205i").replaceAll("?v=20261205g", "?v=20261205i").replaceAll("?v=20261205h", "?v=20261205i");
  write('public/js/app.js', appjs);
  must(html.includes('?v=20261205i') && !html.includes('?v=20261205g'), 'G. index.html 版本 i');
}

console.log(log.join('\n'));
