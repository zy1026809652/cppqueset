/**
 * 落地 20 套跨世界皮肤（skin-dept 交付，阅读优先版）：
 *  - public/css/skin-worlds.css：20 个 html[data-skin="sk-xxx"] 色板块 + .cz-skin-tex 分区域纹理块
 *  - customize.js：SKINS 追加 20 条 {id,name,note,c:[accent,accent2,amber派生]}；创建 .cz-skin-tex 层
 *  - custom-catalog.js：skin 数组追加 20 个 id
 *  - points.js：sk- 前缀 → 38–88 稳定随机价
 * 幂等：已存在则跳过。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.resolve(ROOT, '..', '交付-皮肤20套跨世界-2026-12-05.json');
const CSS_OUT = path.join(ROOT, 'public/css/skin-worlds.css');
const CUST = path.join(ROOT, 'public/js/customize.js');
const CAT = path.join(ROOT, 'src/lib/custom-catalog.js');
const POINTS = path.join(ROOT, 'src/db/queries/points.js');

const skins = JSON.parse(fs.readFileSync(SRC, 'utf8'));
console.log('source skins:', skins.length);

const priceOf = (id) => {
  const h = crypto.createHash('sha1').update(`sk:skin:${id}`).digest();
  return 38 + (h.readUInt16BE(0) % 51);   // 38–88
};

/* ---------- 1. skin-worlds.css ---------- */
const cssLines = [
  '/* ============================================================================',
  ' * skin-worlds.css —— 20 套跨世界皮肤（创意皮肤部门交付，阅读优先版）',
  ' *   色板：html[data-skin="sk-xxx"] 直接覆盖主题变量；',
  ' *   纹理：.cz-skin-tex 独立层（fixed z-index:0），mask 把图案限制在页头/页脚/页边，',
  ' *         中央阅读区完全透明——远看有世界感，近看看不到图案。',
  ' *   本文件在 app.css 之后加载，覆盖优先级正确。',
  ' * ========================================================================= */',
  '.cz-skin-tex {',
  '  position: fixed;',
  '  inset: 0;',
  '  z-index: 0;',
  '  pointer-events: none;',
  '  background: none;',
  '}',
  '',
];
for (const s of skins) {
  const id = 'sk-' + s.id;
  const p = s.palette;
  cssLines.push(`/* ${s.name} · ${s.world} · ${s.field} */`);
  cssLines.push(`html[data-skin="${id}"] {`);
  cssLines.push(`  color-scheme: ${/浅色/.test(s.world) ? 'light' : 'dark'};`);
  cssLines.push(`  --bg: ${p.bg};`);
  cssLines.push(`  --bg-2: ${p.bg2};`);
  cssLines.push(`  --panel: ${p.panel};`);
  cssLines.push(`  --panel-2: ${p.panel2};`);
  cssLines.push(`  --line: ${p.line};`);
  cssLines.push(`  --ink: ${p.ink};`);
  cssLines.push(`  --ink-2: ${p.ink2};`);
  cssLines.push(`  --code-bg: ${p.codeBg};`);
  cssLines.push('}');
  /* 纹理块：texture 是完整规则串，原样塞进 .cz-skin-tex 选择器 */
  cssLines.push(`html[data-skin="${id}"] .cz-skin-tex {`);
  cssLines.push('  ' + String(s.texture).replace(/\n/g, '\n  '));
  cssLines.push('}');
  cssLines.push('');
}
fs.writeFileSync(CSS_OUT, cssLines.join('\n'));
console.log('skin-worlds.css written:', skins.length, 'blocks');

/* ---------- 2. customize.js：SKINS 追加 + 纹理层创建 ---------- */
let cust = fs.readFileSync(CUST, 'utf8');
const addEntries = skins
  .filter((s) => !cust.includes(`id: 'sk-${s.id}'`))
  .map((s) => {
    const p = s.palette;
    /* SKINS 只吃三个强调色：accent / accent2 / 第三色（用 accent2 的亮化近似） */
    return `  { id: 'sk-${s.id}', name: '${s.name}', note: '${String(s.world).replace(/'/g, '')}', c: ['${p.accent}', '${p.accent2}', '${p.accent}'] },`;
  });
if (addEntries.length) {
  const lines = cust.split('\n');
  const start = lines.findIndex((l) => l.startsWith('const SKINS = ['));
  let end = start;
  while (end < lines.length && !lines[end].trimEnd().endsWith('];')) end += 1;
  lines.splice(end, 0, ...addEntries);
  cust = lines.join('\n');
}
/* 纹理层：init 时创建一次（fixed 全屏，只在皮肤有纹理时可见） */
if (!cust.includes('cz-skin-tex')) {
  const anchor = 'function applySkinVars(id) {';
  cust = cust.replace(anchor, `function ensureSkinTextureLayer() {
  if (document.querySelector('.cz-skin-tex')) return;
  const el = document.createElement('div');
  el.className = 'cz-skin-tex';
  el.setAttribute('aria-hidden', 'true');
  document.body.appendChild(el);
}

${anchor}`);
  /* 挂到 initCustomize 里（apply 首次调用前） */
  cust = cust.replace(/(\n\s*)(apply\(\);)/, `$1ensureSkinTextureLayer();$1$2`);
}
fs.writeFileSync(CUST, cust);
console.log('customize.js SKINS +', addEntries.length, '| tex layer:', cust.includes('ensureSkinTextureLayer'));

/* ---------- 3. catalog：skin 数组追加 ---------- */
let cat = fs.readFileSync(CAT, 'utf8');
const re = /(skin: \[)([\s\S]*?)(\],)/;
const m = re.exec(cat);
const existing = m[2].split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean);
const adds = skins.map((s) => `sk-${s.id}`).filter((id) => !existing.includes(id));
const all = [...existing, ...adds];
const out = [];
for (let i = 0; i < all.length; i += 5) {
  out.push('    ' + all.slice(i, i + 5).map((x) => `'${x}'`).join(',') + (i + 5 < all.length ? ',' : '],'));
}
cat = cat.replace(re, `$1\n${out.join('\n')}`);
fs.writeFileSync(CAT, cat);
console.log('catalog skin +', adds.length, '→', all.length);

/* ---------- 4. points.js：sk- 前缀 38–88 ---------- */
let pts = fs.readFileSync(POINTS, 'utf8');
if (!pts.includes('startsWith(\'sk-\')')) {
  const anchor = `  if (String(presetId).startsWith('ux-')) {`;
  pts = pts.replace(anchor, `  /* 跨世界皮肤（创意皮肤部门）：38–88 稳定随机价 */
  if (String(presetId).startsWith('sk-')) {
    const h = crypto.createHash('sha1').update(\`sk:\${category}:\${presetId}\`).digest();
    return 38 + (h.readUInt16BE(0) % 51);
  }
${anchor}`);
}
fs.writeFileSync(POINTS, pts);
console.log('points sk- pricing:', pts.includes("startsWith('sk-')"));

/* 价格抽样 */
const sample = skins.slice(0, 5).map((s) => `${s.name} ${priceOf('sk-' + s.id)}分`);
console.log('price sample:', sample.join(' | '));
