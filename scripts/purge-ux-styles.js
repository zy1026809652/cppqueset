/**
 * purge-ux-styles.js —— 删除上一批 ux-* / sk-* 外观
 *
 * 用「字符串感知」的括号扫描：跳过 '…' "…" `…` 与注释里的花括号，
 * 因此 data-uri SVG 里的 } 与 char: '}' 不会把对象切断（前两次失败的根因）。
 */
const fs = require('fs');

/** 跳过字符串/注释，返回下一个有效字符的下标 */
function skipNoise(src, i) {
  const ch = src[i];
  if (ch === "'" || ch === '"' || ch === '`') {
    const q = ch;
    let j = i + 1;
    while (j < src.length) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === q) return j + 1;
      j += 1;
    }
    return src.length;
  }
  if (ch === '/' && src[i + 1] === '/') {
    const e = src.indexOf('\n', i);
    return e < 0 ? src.length : e;
  }
  if (ch === '/' && src[i + 1] === '*') {
    const e = src.indexOf('*/', i + 2);
    return e < 0 ? src.length : e + 2;
  }
  return i;
}

function findArrayRange(src, decl) {
  const start = src.indexOf(decl);
  if (start < 0) return null;
  let i = src.indexOf('[', start);
  let depth = 0;
  while (i < src.length) {
    const skip = skipNoise(src, i);
    if (skip !== i) { i = skip; continue; }
    if (src[i] === '[') depth += 1;
    else if (src[i] === ']') {
      depth -= 1;
      if (depth === 0) return { open: src.indexOf('[', start), close: i };
    }
    i += 1;
  }
  return null;
}

function stripArray(src, decl, prefixes) {
  const rg = findArrayRange(src, decl);
  if (!rg) return { src, removed: 0, ids: [] };

  const body = src.slice(rg.open + 1, rg.close);
  /* 先切成「对象块 + 分隔符」，对象块按字符串感知括号找到真正的结尾 */
  const chunks = [];  // { text, isObj }
  let i = 0;
  let pending = '';
  while (i < body.length) {
    const skip = skipNoise(body, i);
    if (skip !== i) { pending += body.slice(i, skip); i = skip; continue; }
    if (body[i] === '{') {
      let depth = 1;
      let j = i + 1;
      while (j < body.length && depth > 0) {
        const s2 = skipNoise(body, j);
        if (s2 !== j) { j = s2; continue; }
        if (body[j] === '{') depth += 1;
        else if (body[j] === '}') depth -= 1;
        j += 1;
      }
      chunks.push({ text: pending + body.slice(i, j), isObj: true });
      pending = '';
      i = j;
      continue;
    }
    pending += body[i];
    i += 1;
  }
  const tail = pending;

  /* 过滤：命中前缀的对象连同其「前置分隔符」一起丢弃；否则保留 */
  let out = '';
  let removed = 0;
  const ids = [];
  for (const ck of chunks) {
    if (!ck.isObj) { out += ck.text; continue; }
    const m = /id:\s*'([^']+)'/.exec(ck.text);
    const hit = m && prefixes.some((p) => m[1].startsWith(p));
    if (hit) { removed += 1; ids.push(m[1]); continue; }
    out += ck.text;
  }
  out += tail;

  /* 收拾逗号：连续逗号、行首孤立逗号、尾部逗号 */
  out = out.replace(/(,\s*){2,}/g, ', ').replace(/^\s*,\s*$/gm, '').replace(/,(\s*)\]?$/, '$1');
  return { src: src.slice(0, rg.open + 1) + out + src.slice(rg.close), removed, ids };
}

let c = fs.readFileSync('public/js/customize.js', 'utf8');
let total = 0;
const dropped = [];
for (const [decl, pre] of [
  ['const SKINS = [', ['sk-']],
  ['const CURSORS = [', ['ux-']],
  ['const TRAILS = [', ['ux-']],
  ['const TUTORS = [', ['ux-']],
]) {
  const r = stripArray(c, decl, pre);
  c = r.src;
  total += r.removed;
  dropped.push(...r.ids);
  console.log(decl.replace(' = [', '').replace('const ', ''), 'removed:', r.removed);
}
fs.writeFileSync('public/js/customize.js', c);
console.log('TOTAL customize.js removed:', total);

let cat = fs.readFileSync('src/lib/custom-catalog.js', 'utf8');
let n = 0;
for (const key of ['cursor', 'trail', 'tutor', 'skin']) {
  const re = new RegExp(key + ': \\[([\\s\\S]*?)\\]');
  const m = re.exec(cat);
  if (!m) continue;
  const ids = m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  const kept = ids.filter((x) => !x.startsWith('ux-') && !x.startsWith('sk-'));
  n += ids.length - kept.length;
  const body = kept.map((x) => `    '${x}'`).join(',\n');
  cat = cat.slice(0, m.index) + `${key}: [\n${body},\n  ]` + cat.slice(m.index + m[0].length);
}
fs.writeFileSync('src/lib/custom-catalog.js', cat);
console.log('TOTAL catalog removed:', n);
fs.writeFileSync('/tmp/dropped-ids.json', JSON.stringify(dropped.slice().sort(), null, 1));
