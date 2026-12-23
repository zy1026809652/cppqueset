/**
 * 把全部关卡 + 关内题打成校验包，供服务器用 g++ 实跑比对。
 * 本地运行：node scripts/pack-verify.js
 * 产出：_verify_pack.json
 */
const fs = require('fs');
const path = require('path');

const CONTENT = path.resolve(__dirname, '../content');
const index = JSON.parse(fs.readFileSync(path.join(CONTENT, 'index.json'), 'utf8'));
const problems = [];

for (const file of index.levels) {
  const lv = JSON.parse(fs.readFileSync(path.join(CONTENT, 'levels', file), 'utf8'));
  problems.push({ slug: lv.slug, parentSlug: null, ref: lv.referenceCode, cases: lv.testCases });
}

const partsDir = path.join(CONTENT, 'levels', 'parts');
for (const file of fs.readdirSync(partsDir).filter((f) => f.endsWith('.json')).sort()) {
  const pt = JSON.parse(fs.readFileSync(path.join(partsDir, file), 'utf8'));
  problems.push({ slug: pt.slug, parentSlug: pt.parentSlug, ref: pt.referenceCode, cases: pt.testCases });
}

fs.writeFileSync(path.join(__dirname, '..', '_verify_pack.json'), JSON.stringify(problems));
console.log('packed problems:', problems.length, '| cases:', problems.reduce((n, p) => n + p.cases.length, 0));
