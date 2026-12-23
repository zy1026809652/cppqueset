/**
 * 把所有关卡及关内题的测试点全部暴露为可见样例，难度统一设为很低(1)。
 * - 10 个 testCases 全部 visibility = 'sample'
 * - 每个样例点 name 写成「样例 N：输入 X → 输出 Y」，包含必要的输入输出说明
 * - difficulty = 1（很低；关内题显式写入，避免继承父关的中高难度）
 * - 三级提示：不足 3 级则补齐，超过则截取前 3 级；不改原有内容
 * 不改动 slug / 主题 / 题面 / referenceCode / starterCode / 输入格式 / 输出格式。
 *
 * 用法：node scripts/expose-all-samples.js [--dry]
 */
const fs = require('fs');
const path = require('path');

const DRY = process.argv.includes('--dry');
const CONTENT = path.resolve(__dirname, '../content');
const index = JSON.parse(fs.readFileSync(path.join(CONTENT, 'index.json'), 'utf8'));

function brief(value, max) {
  const s = String(value == null ? '' : value).replace(/\r/g, '').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function describe(t, i) {
  /* 数据库 test_cases.name 是 varchar(48)，必须截短。
     前端会单独展示样例输入/输出代码块，name 只做简短索引。 */
  const input = brief(t.stdin, 15);
  const output = brief(t.expectedStdout, 15);
  let name = `样例${i + 1}：${input || '∅'}→${output || '∅'}`;
  if (name.length > 48) name = name.slice(0, 47) + '…';
  return name;
}

function rewrite(file) {
  const full = path.join(CONTENT, file);
  const raw = fs.readFileSync(full, 'utf8');
  const data = JSON.parse(raw);
  let changed = false;

  /* 1. 全部样例可见 + name 带输入输出说明 */
  if (Array.isArray(data.testCases)) {
    data.testCases.forEach((t, i) => {
      const wantName = describe(t, i);
      if (t.visibility !== 'sample') { t.visibility = 'sample'; changed = true; }
      if (t.name !== wantName) { t.name = wantName; changed = true; }
      if (t.compareMode == null) { t.compareMode = 'trimmed'; changed = true; }
    });
  }

  /* 2. 难度设为很低 */
  if (data.difficulty !== 1) { data.difficulty = 1; changed = true; }

  /* 3. 三级提示：缺的补齐、多的截取，保留原有内容 */
  if (!Array.isArray(data.hints)) { data.hints = []; changed = true; }
  if (data.hints.length !== 3) {
    data.hints = data.hints.slice(0, 3);
    while (data.hints.length < 3) {
      const lv = data.hints.length + 1;
      const tips = [
        '先看清输入有几个数、分别是什么类型，再想输出要什么。',
        '把上一步拆成两小步：先读入并存好，再算出来输出。',
        '参考本关讲解里的写法，把读入、计算、输出三句连起来。',
      ];
      data.hints.push({ level: lv, contentMd: tips[lv - 1] });
    }
    changed = true;
  }
  data.hints.forEach((h, i) => {
    if (h.level !== i + 1) { h.level = i + 1; changed = true; }
  });

  if (changed && !DRY) {
    fs.writeFileSync(full, JSON.stringify(data, null, 2) + '\n');
  }
  return changed;
}

const changed = [];
for (const file of index.levels) {
  if (rewrite('levels/' + file)) changed.push(file);
}
const partsDir = path.join(CONTENT, 'levels', 'parts');
for (const file of fs.readdirSync(partsDir).filter((f) => f.endsWith('.json')).sort()) {
  if (rewrite('levels/parts/' + file)) changed.push('parts/' + file);
}

console.log((DRY ? '[dry] ' : '') + 'changed files:', changed.length, '/', index.levels.length + fs.readdirSync(partsDir).filter((f) => f.endsWith('.json')).length);
if (DRY && changed.length) console.log('sample:', changed.slice(0, 8).join(', '));
