'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const errors = [];

function walk(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, ext));
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

// 1. Check permanent mute: no unguarded AudioContext creation or speechSynthesis.speak
for (const jf of walk(path.join(ROOT, 'public/js'), '.js')) {
  const txt = fs.readFileSync(jf, 'utf8');
  const rel = path.relative(ROOT, jf).replace(/\\/g, '/');
  const lines = txt.split(/\r?\n/);
  if (/(window\.AudioContext|window\.webkitAudioContext)/.test(txt)) {
    const hit = lines.findIndex((l) => /(window\.AudioContext|window\.webkitAudioContext)/.test(l));
    const ctx = lines.slice(Math.max(0, hit - 6), hit + 1).join('\n');
    if (!/return\b|SOUND_DISABLED|永久静音|停用/.test(ctx)) {
      errors.push(`[MUTE] Unguarded AudioContext in ${rel}:${hit + 1}`);
    }
  }
  lines.forEach((l, i) => {
    if (/speechSynthesis\.speak\s*\(/.test(l) && !/^\s*\/\//.test(l)) {
      const ctx = lines.slice(Math.max(0, i - 6), i + 1).join('\n');
      if (!/return\b|SOUND_DISABLED|永久静音|停用/.test(ctx)) {
        errors.push(`[MUTE] Unguarded speechSynthesis.speak in ${rel}:${i + 1}`);
      }
    }
  });
}

// 2. Check cache-busters ?v= in public/index.html & public/admin.html
for (const hf of ['public/index.html', 'public/admin.html']) {
  const txt = fs.readFileSync(path.join(ROOT, hf), 'utf8');
  const badCss = [...txt.matchAll(/href="(\/css\/[^"?]+\.css)"/g)].map((m) => m[1]);
  const badJs = [...txt.matchAll(/src="(\/js\/[^"?]+\.js)"/g)].map((m) => m[1]);
  for (const r of [...badCss, ...badJs]) errors.push(`[CACHE] Missing ?v= in ${hf}: ${r}`);
}

// 3. Check CSS brace balance
for (const cf of walk(path.join(ROOT, 'public/css'), '.css')) {
  const txt = fs.readFileSync(cf, 'utf8');
  const o = (txt.match(/\{/g) || []).length;
  const c = (txt.match(/\}/g) || []).length;
  if (o !== c) errors.push(`[CSS] Unbalanced braces in ${path.relative(ROOT, cf)} (${o} vs ${c})`);
}

// 4. Check target="_blank" has rel="noopener noreferrer"
for (const jf of walk(path.join(ROOT, 'public/js'), '.js')) {
  const lines = fs.readFileSync(jf, 'utf8').split(/\r?\n/);
  lines.forEach((l, i) => {
    if (/target=["']_blank["']/.test(l) && !/noopener\s+noreferrer/.test(l)) {
      errors.push(`[SEC] Missing rel="noopener noreferrer" in ${path.relative(ROOT, jf)}:${i + 1}`);
    }
  });
}

if (errors.length > 0) {
  console.error('HIG/Security audit FAILED:');
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
}
console.log('HIG/Security audit PASSED: 0 mute violations, 0 missing ?v=, all CSS balanced, all target=_blank safe.');
