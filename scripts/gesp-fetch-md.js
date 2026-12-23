const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const OUT = '/tmp/gc/md';
fs.mkdirSync(OUT, { recursive: true });
const tree = JSON.parse(fs.readFileSync('/tmp/gc/tree.json', 'utf8'));
const MDS = tree.tree.filter((x) => x.type === 'blob' && /\.md$/i.test(x.path));
const BASE = 'https://raw.githubusercontent.com/punkkkid/gesp-cpp-markdown/main/';
let ok = 0;
for (const f of MDS) {
  const name = f.path.split('/').pop();
  const dest = path.join(OUT, name);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 500) { ok++; continue; }
  const url = BASE + f.path.split('/').map(encodeURIComponent).join('/');
  const r = cp.spawnSync('curl', ['-sSL', '--max-time', '40', '-o', dest, url]);
  if (r.status === 0 && fs.existsSync(dest) && fs.statSync(dest).size > 500) ok++;
  else console.log('FAIL', name);
}
console.log('downloaded', ok, '/', MDS.length);
