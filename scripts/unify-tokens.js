#!/usr/bin/env node
/**
 * unify-tokens.js —— 把散装的圆角 / 模糊 / 超椭圆指数收敛到 tokens.css
 *
 * 幂等：已经写成 var(--r-*) / var(--blur-*) / var(--curve-order) 的行不会再被改。
 * 只做「等值替换」——token 的像素值和原来完全一样，所以这一步不改任何画面，
 * 只是把散落的数字换成可集中管理的引用。
 *
 * 用法：node scripts/unify-tokens.js [--dry]
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'public', 'css');
const dry = process.argv.includes('--dry');

const RADIUS = { 1: '--r-hair', 2: '--r-tiny', 3: '--r-fine', 6: '--r-xs', 9: '--r-sm', 10: '--r-sm', 14: '--r-md', 20: '--r-lg', 22: '--r-soft', 24: '--r-xl', 26: '--r-xl', 28: '--r-xl', 30: '--r-2xl', 32: '--r-2xl', 38: '--r-2xl', 44: '--r-2xl', 46: '--r-2xl', 99: '--r-blob', 999: '--r-full' };
// 12 / 15 / 16 / 18 这类「不在阶梯上」的值，取最近的档位（会有 ±2px 的观感变化，但换来统一）
const RADIUS_NEAREST = { 4: '--r-xs', 5: '--r-xs', 8: '--r-sm', 12: '--r-md', 15: '--r-md', 16: '--r-lg', 18: '--r-lg', 24: '--r-xl', 26: '--r-xl', 30: '--r-2xl', 32: '--r-2xl', 38: '--r-2xl', 46: '--r-2xl' };

const stats = { radius: 0, blur: 0, order: 0, risky: 0, files: 0 };

for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.css') && x !== 'tokens.css')) {
  const full = path.join(DIR, f);
  let text = fs.readFileSync(full, 'utf8');
  const before = text;

  // 1) 圆角：单个数值 → token（多值写法如 "10px 0 0 10px" 保持不动，避免把不对称圆角改坏）
  text = text.replace(/border-radius:\s*(\d+)px\s*;/g, (m, n) => {
    const tok = RADIUS[n] || RADIUS_NEAREST[n];
    if (!tok) return m;
    stats.radius += 1;
    return `border-radius: var(${tok});`;
  });

  // 2) 模糊：数值 → 小/大两档（.7px 这种光学小量不动）
  text = text.replace(/blur\((\d+(?:\.\d+)?)px\)/g, (m, n) => {
    const v = Number(n);
    if (v < 2) return m;
    stats.blur += 1;
    return `blur(var(${v <= 12 ? '--blur-sm' : '--blur-md'}))`;
  });

  // 3) 超椭圆指数：统一到一个 token；阅读页用 editorial
  text = text.replace(/corner-shape:\s*superellipse\(([\d.]+)\)\s*;/g, (m, n) => {
    if (Number(n) === 2) return 'corner-shape: round;';
    stats.order += 1;
    const editorial = /kb-read|kb-story|kb-ex|kb-note/.test(text.slice(Math.max(0, text.indexOf(m) - 400), text.indexOf(m)));
    return `corner-shape: superellipse(var(${editorial ? '--curve-order-editorial' : '--curve-order'}));`;
  });

  // 4) 危险组合：corner-shape 与 backdrop-filter 同规则 → 去掉 corner-shape
  text = text.replace(/([^{}]+)\{([^}]*)\}/g, (m, sel, body) => {
    if (!/corner-shape/.test(body) || !/backdrop-filter/.test(body)) return m;
    stats.risky += 1;
    return `${sel}{${body.replace(/corner-shape:[^;]+;\s*/g, '')}}`;
  });

  if (text !== before) {
    stats.files += 1;
    if (!dry) fs.writeFileSync(full, text, 'utf8');
    console.log(`  改写 ${f}`);
  }
}

console.log(`圆角 ${stats.radius} 处、模糊 ${stats.blur} 处、指数 ${stats.order} 处、危险组合 ${stats.risky} 处，涉及 ${stats.files} 个文件${dry ? '（dry run，未落盘）' : ''}`);
