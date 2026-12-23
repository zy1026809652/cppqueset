/**
 * align-fx-ids.js —— 把实现文件的 id 对齐评审定稿的创意 id
 *
 * 评审为了消除跨分类重名，改了 6 个 id：
 *   trail: faultline→rift, sonar→echoing, starfig→triangulate, sundial→gnomon
 *   tutor: morse→telegraph, sonar→echoscan
 * 实现代理是按旧 id 写的，这里统一重命名文件、改注册 id、更新加载清单与购买目录。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MAP = {
  trail: { faultline: 'rift', sonar: 'echoing', starfig: 'triangulate', sundial: 'gnomon' },
  tutor: { morse: 'telegraph', sonar: 'echoscan' },
};

const renamed = [];
const catalogIds = { cursor: [], trail: [], tutor: [] };

for (const [ch, map] of Object.entries(MAP)) {
  const dir = path.join(ROOT, 'public/js/fx', ch);
  for (const [oldId, newId] of Object.entries(map)) {
    const src = path.join(dir, oldId + '.js');
    const dst = path.join(dir, newId + '.js');
    if (!fs.existsSync(src)) continue;
    let code = fs.readFileSync(src, 'utf8');
    code = code.replace(
      new RegExp(`register\\(\\s*'${ch}'\\s*,\\s*'ux-${oldId}'`, 'g'),
      `register('${ch}', 'ux-${newId}'`,
    );
    fs.writeFileSync(dst, code);
    fs.unlinkSync(src);
    renamed.push(`${ch}: ${oldId} -> ${newId}`);
  }
}
console.log('renamed:', renamed.length ? renamed.join(', ') : '(none)');

/* 加载清单：把旧文件名换成新文件名 */
for (const ch of ['cursor', 'trail', 'tutor']) {
  const f = path.join(ROOT, 'public/js/fx', ch, 'index.js');
  let s = fs.readFileSync(f, 'utf8');
  for (const [oldId, newId] of Object.entries(MAP[ch] || {})) {
    s = s.replace(new RegExp(`'${oldId}\\.js'`, 'g'), `'${newId}.js'`);
  }
  fs.writeFileSync(f, s);
}

/* 购买目录：按磁盘上真实存在的 ux- 文件重建，避免旧 id 留在目录里 */
for (const ch of ['cursor', 'trail', 'tutor']) {
  const dir = path.join(ROOT, 'public/js/fx', ch);
  const files = fs.readdirSync(dir).filter((x) => x.endsWith('.js'));
  const ids = [];
  for (const fn of files) {
    const code = fs.readFileSync(path.join(dir, fn), 'utf8');
    const m = new RegExp(`register\\(\\s*'${ch}'\\s*,\\s*'(ux-[a-z0-9-]+)'`).exec(code);
    if (m) ids.push(m[1]);
  }
  catalogIds[ch] = Array.from(new Set(ids)).sort();
  console.log(ch, 'ux ids on disk:', catalogIds[ch].length);
}

/* fx-catalog.js：三分类改成磁盘真实清单 + 保留原有非 ux 条目 */
const catPath = path.join(ROOT, 'src/lib/fx-catalog.js');
let cat = fs.readFileSync(catPath, 'utf8');
for (const ch of ['cursor', 'trail', 'tutor']) {
  const re = new RegExp(`"${ch}": \\[([\\s\\S]*?)\\]`);
  const m = re.exec(cat);
  if (!m) continue;
  const old = m[1].split(',').map((v) => v.trim().replace(/^"|"$/g, '')).filter(Boolean);
  const keep = old.filter((x) => !x.startsWith('ux-'));
  const all = Array.from(new Set([...catalogIds[ch], ...keep]));
  const body = all.map((v) => `    "${v}"`).join(',\n');
  cat = cat.slice(0, m.index) + `"${ch}": [\n${body}\n  ]` + cat.slice(m.index + m[0].length);
  console.log(ch, 'catalog total:', all.length);
}
fs.writeFileSync(catPath, cat);
