const fs = require('fs');
const cp = require('child_process');
const path = require('path');

const problems = require('/tmp/gc/parsed.json');
const DIR = '/tmp/gc/run';
fs.mkdirSync(DIR, { recursive: true });

function norm(s) {
  return String(s || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n+$/g, '');
}

const results = [];
for (const p of problems) {
  const tag = `${p.session}_g${p.grade}_p${p.part}`.replace(/[^A-Za-z0-9_]/g, '');
  const src = path.join(DIR, tag + '.cpp');
  const bin = path.join(DIR, tag);
  fs.writeFileSync(src, p.code);

  const comp = cp.spawnSync('g++', ['-std=c++14', '-O2', '-o', bin, src], { timeout: 40000 });
  if (comp.status !== 0) {
    results.push({ ...p, ok: false, stage: 'compile', err: (comp.stderr || '').toString().slice(0, 200) });
    continue;
  }

  const detail = [];
  let pass = 0;
  for (const [i, s] of p.samples.entries()) {
    const r = cp.spawnSync(bin, [], { input: s.stdin, timeout: 8000, maxBuffer: 64 * 1024 * 1024 });
    const got = norm((r.stdout || '').toString());
    const want = norm(s.stdout);
    const okOne = got === want;
    if (okOne) pass++;
    else if (detail.length < 2) detail.push({ i, want: want.slice(0, 80), got: got.slice(0, 80) });
  }
  results.push({
    ...p,
    ok: p.samples.length > 0 && pass === p.samples.length,
    stage: p.samples.length ? 'sample' : 'nosample',
    pass,
    total: p.samples.length,
    detail,
  });
}

fs.writeFileSync('/tmp/gc/verified.json', JSON.stringify(results, null, 1));

const okList = results.filter((r) => r.ok);
const compileFail = results.filter((r) => r.stage === 'compile');
const sampleFail = results.filter((r) => r.stage === 'sample' && !r.ok);
const noSample = results.filter((r) => r.stage === 'nosample');
console.log('total', results.length, 'verifiedOK', okList.length, 'compileFail', compileFail.length, 'sampleFail', sampleFail.length, 'noSample', noSample.length);
for (const r of sampleFail.slice(0, 6)) {
  console.log('SAMPLE-FAIL', r.session, 'g' + r.grade, 'p' + r.part, r.title, JSON.stringify(r.detail).slice(0, 150));
}
for (const r of compileFail.slice(0, 4)) console.log('COMPILE-FAIL', r.session, 'g' + r.grade, 'p' + r.part, (r.err || '').slice(0, 120));
