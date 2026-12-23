const fs = require('fs');
const path = require('path');
for (const d of ['cursor', 'trail', 'tutor']) {
  const dir = path.join('public/js/fx', d, 'wave2');
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'index.js')) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    const m = s.match(/register\(\s*'[a-z]+'\s*,\s*'([\w-]+)'\s*,[\s\S]{0,160}?name:\s*'([^']+)'/);
    if (m) out.push(m[1] + '(' + m[2] + ')');
  }
  console.log(d, out.length, out.join(' '));
}
