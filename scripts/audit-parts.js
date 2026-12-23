/** 抽查指定关卡的关内题，检查是否超出本关知识点 */
const fs = require('fs');
const path = require('path');
const idx = require('../content/index.json');
const slugs = process.argv.slice(2);
const list = slugs.length ? slugs : idx.levels.map((f) => f.replace(/\.json$/, ''));

for (const s of list) {
  const file = idx.levels.find((f) => f.replace(/\.json$/, '').endsWith('-' + s));
  if (!file) { console.log('NO LEVEL:', s); continue; }
  const lv = JSON.parse(fs.readFileSync(path.join(__dirname, '../content/levels', file), 'utf8'));
  console.log('\n### ' + s + ' [' + (lv.topic || '') + '] ' + (lv.title || ''));
  console.log('  主关讲: ' + String(lv.statementMd || '').replace(/\s+/g, ' ').slice(0, 130));
  for (const c of ['b', 'c', 'd']) {
    const p = path.join(__dirname, '../content/levels/parts', s + '-' + c + '.json');
    if (!fs.existsSync(p)) { console.log('  ' + c + ': MISSING'); continue; }
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    const body = String(j.statementMd || '')
      .replace(/##\s*题目描述|##\s*输入格式|##\s*输出格式|##\s*样例|```[a-z]*/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 190);
    console.log('  ' + c + ': 【' + j.title + '】' + body);
  }
}
