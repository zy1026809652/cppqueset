/**
 * 解析 punkkkid/gesp-cpp-markdown 的真题 Markdown，抽出：
 *   场次、级别、题号、题名、样例对、参考程序
 *
 * 两版格式都要吃：
 *   老版：#### 3.1.4 样例输入1 / #### 3.1.5 样例输出1
 *   新版：#### 3.1.4 样例 → ##### 3.1.4.1 输入样例 / ##### 3.1.4.2 输出样例
 */
const fs = require('fs');
const path = require('path');

const DIR = '/tmp/gc/md';
const out = [];

function codeBlocks(text) {
  const blocks = [];
  const re = /```([a-z0-9+#]*)\n([\s\S]*?)```/gi;
  let m;
  while ((m = re.exec(text))) blocks.push({ lang: (m[1] || '').toLowerCase(), body: m[2] });
  return blocks;
}

/** 把一段按「行首标题」切开，返回 [{level, title, body}] */
function sections(text) {
  const lines = text.split('\n');
  const res = [];
  let cur = null;
  for (const line of lines) {
    const m = /^(#{2,5})\s+(.*)$/.exec(line);
    if (m) {
      if (cur) res.push(cur);
      cur = { level: m[1].length, title: m[2].trim(), body: [] };
    } else if (cur) {
      cur.body.push(line);
    }
  }
  if (cur) res.push(cur);
  return res.map((s) => ({ ...s, body: s.body.join('\n') }));
}

for (const file of fs.readdirSync(DIR).filter((f) => /\.md$/i.test(f))) {
  const raw = fs.readFileSync(path.join(DIR, file), 'utf8');
  const idm = /(\d{6})/.exec(file);
  const gm = /(?:G|g)(\d)(?:\.md)?$/i.exec(file);
  if (!idm || !gm) continue;
  const ymd = idm[1];
  const session = `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}`;
  const grade = Number(gm[1]);

  // 编程题区：从「3 编程题」那节到文件末尾
  const all = sections(raw);
  const startIdx = all.findIndex((s) => /编程题/.test(s.title) && s.level === 2);
  const region = startIdx >= 0 ? all.slice(startIdx + 1) : all;

  // 按「3.x 编程题」切成题
  let current = null;
  const problems = [];
  for (const sec of region) {
    if (/^3\.\d+\s/.test(sec.title) && /编程题/.test(sec.title)) {
      if (current) problems.push(current);
      current = { part: Number((sec.title.match(/^3\.(\d+)/) || [])[1]) || problems.length + 1, blocks: [sec] };
    } else if (current) {
      current.blocks.push(sec);
    }
  }
  if (current) problems.push(current);

  for (const p of problems) {
    let title = '';
    let desc = '';
    let inputFmt = '';
    let outputFmt = '';
    let constraints = '';
    let note = '';
    let code = '';
    const inputs = [];
    const outputs = [];

    for (const b of p.blocks) {
      const t = b.title.replace(/^[\d.]+\s*/, '');
      if (/^3\.\d+\s/.test(b.title)) {
        const nm = /试题名称[：:]\s*(.+)/.exec(b.body) || /\*\*试题名称\*\*[：:]\s*(.+)/.exec(b.body);
        if (nm) title = nm[1].trim();
        continue;
      }
      if (/题目描述/.test(t)) { desc = b.body.trim(); continue; }
      if (/输入格式|输入描述/.test(t)) { inputFmt = b.body.trim(); continue; }
      if (/输出格式|输出描述/.test(t)) { outputFmt = b.body.trim(); continue; }
      if (/数据范围|限制/.test(t)) { constraints = b.body.trim(); continue; }
      if (/样例解释|提示/.test(t)) { note = b.body.trim(); continue; }
      if (/参考程序|参考代码/.test(t)) {
        const cbs = codeBlocks(b.body);
        const pick = cbs.find((c) => /cpp|c\+\+|cc/.test(c.lang)) || cbs[0];
        if (pick) code = pick.body.trim();
        continue;
      }
      /* 「样例输入1」（老版）和「输入样例」（新版）都要认，顺序不同 */
      if (/样例\s*输入|输入样例/.test(t)) { const c = codeBlocks(b.body)[0]; if (c) inputs.push(c.body); continue; }
      if (/样例\s*输出|输出样例/.test(t)) { const c = codeBlocks(b.body)[0]; if (c) outputs.push(c.body); continue; }
      if (/^样例$/.test(t) || /样例/.test(t)) {
        // 单节多块：按顺序两两配对
        const cbs = codeBlocks(b.body);
        for (let i = 0; i + 1 < cbs.length; i += 2) {
          inputs.push(cbs[i].body);
          outputs.push(cbs[i + 1].body);
        }
        continue;
      }
    }

    const samples = [];
    const n = Math.min(inputs.length, outputs.length);
    for (let i = 0; i < n; i++) samples.push({ stdin: inputs[i], stdout: outputs[i] });

    if (!desc && !code) continue;
    out.push({ file, session, grade, part: p.part, title, desc, inputFmt, outputFmt, constraints, note, code, samples });
  }
}

fs.writeFileSync('/tmp/gc/parsed.json', JSON.stringify(out, null, 1));
const withCode = out.filter((x) => x.code).length;
const withSamples = out.filter((x) => x.samples.length).length;
console.log('problems', out.length, 'withCode', withCode, 'withSamples', withSamples);
const byGrade = {};
for (const x of out) byGrade[x.grade] = (byGrade[x.grade] || 0) + 1;
console.log('by grade', JSON.stringify(byGrade));
console.log('sessions', [...new Set(out.map((x) => x.session))].sort().join(' '));
