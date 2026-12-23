'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { ROOT, LEVELS_DIR, PARTS_DIR, TIERS } = require('./lib');
const { loadContent } = require(path.join(ROOT, 'src/db/bootstrap'));

const expectedCounts = new Set([12, 14, 16, 18, 20]);

function norm(s) {
  return String(s || '').replace(/\s+/g, '').replace(/[^a-z0-9\u4e00-\u9fa5]/gi, '').toLowerCase();
}
function normCode(s) {
  return String(s || '').replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '').toLowerCase();
}
function sim3(a, b) {
  const sa = new Set(); for (let i = 0; i < a.length - 2; i++) sa.add(a.slice(i, i + 3));
  const sb = new Set(); for (let i = 0; i < b.length - 2; i++) sb.add(b.slice(i, i + 3));
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const x of sa) if (sb.has(x)) inter++;
  return inter / Math.min(sa.size, sb.size);
}

function main() {
  const errors = [];
  const warns = [];

  // 1. Validate bootstrap loadContent()
  const content = loadContent();
  console.log(`[bootstrap.loadContent] OK: ${content.levels.length} main levels, ${content.knowledge.length} kb modules`);

  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/index.json'), 'utf8'));
  const mainLevels = idx.levels.map((f) => JSON.parse(fs.readFileSync(path.join(LEVELS_DIR, f), 'utf8')));
  const partFiles = fs.readdirSync(PARTS_DIR).filter((f) => f.endsWith('.json')).sort();
  if (mainLevels.length !== 116) errors.push(`Expected 116 main levels, got ${mainLevels.length}`);
  if (partFiles.length !== 464) errors.push(`Expected 464 part files, got ${partFiles.length}`);

  const partsByParent = new Map();
  for (const f of partFiles) {
    const p = JSON.parse(fs.readFileSync(path.join(PARTS_DIR, f), 'utf8'));
    if (!partsByParent.has(p.parentSlug)) partsByParent.set(p.parentSlug, []);
    partsByParent.get(p.parentSlug).push(p);
  }
  for (const arr of partsByParent.values()) arr.sort((a, b) => (Number(a.partNo) || 2) - (Number(b.partNo) || 2));

  const seenSlug = new Map();
  const seenTitle = new Map();
  const seenStmt = new Map();
  const seenRef = new Map();
  const seenSuite = new Map();
  const tcHist = {};
  const sampleHist = {};
  let maxStdin = 0;
  let maxStdout = 0;
  let totalProblems = 0;

  for (const lv of mainLevels) {
    const ps = partsByParent.get(lv.slug) || [];
    if (ps.length !== 4) {
      errors.push(`${lv.slug}: expected 4 parts, got ${ps.length}`);
      continue;
    }
    const group = [{ ...lv, partNo: 1 }, ...ps.map((p) => ({ ...p, partNo: Number(p.partNo) }))];

    // Check monotonic difficulty & exact partNo 1..5
    for (let i = 0; i < 5; i++) {
      if (group[i].partNo !== i + 1) errors.push(`${lv.slug}: slot ${i} has partNo=${group[i].partNo}`);
      const d = Number(group[i].difficulty);
      if (!(d >= 1 && d <= 5)) errors.push(`${group[i].slug}: invalid difficulty ${d}`);
      if (i > 0 && d < Number(group[i - 1].difficulty)) {
        errors.push(`${lv.slug}: difficulty decreased P${i}(${group[i - 1].difficulty}) -> P${i + 1}(${d})`);
      }
    }

    // Check within-level 3-gram similarity
    for (let i = 0; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        const a = group[i], b = group[j];
        const s = sim3(norm(a.statementMd.split('## 样例说明')[0]), norm(b.statementMd.split('## 样例说明')[0]));
        if (s > 0.72) warns.push(`HIGH SIM (${s.toFixed(2)}) within ${lv.slug}: P${a.partNo}(${a.title}) vs P${b.partNo}(${b.title})`);
      }
    }

    for (const p of group) {
      totalProblems++;
      const tier = TIERS[p.partNo];

      // Global uniqueness
      const checkMap = (map, val, label) => {
        if (map.has(val)) errors.push(`DUP ${label}: ${p.slug} duplicates ${map.get(val)} (${String(val).slice(0, 60)})`);
        else map.set(val, p.slug);
      };
      checkMap(seenSlug, p.slug, 'slug');
      checkMap(seenTitle, p.title.trim(), 'title');
      checkMap(seenStmt, norm(p.statementMd.split('## 样例说明')[0]), 'statement');
      checkMap(seenRef, normCode(p.referenceCode), 'referenceCode');

      const tcs = p.testCases || [];
      tcHist[tcs.length] = (tcHist[tcs.length] || 0) + 1;
      if (!expectedCounts.has(tcs.length) || tcs.length !== tier.total) {
        errors.push(`${p.slug}: expected ${tier.total} testCases, got ${tcs.length}`);
      }

      const samples = tcs.filter((t) => t.visibility === 'sample');
      sampleHist[samples.length] = (sampleHist[samples.length] || 0) + 1;
      if (samples.length !== tier.samples) {
        errors.push(`${p.slug}: expected ${tier.samples} samples, got ${samples.length}`);
      }

      // Samples must be strictly at front
      const seenStdin = new Set();
      let seenHidden = false;
      let sampleMaxLen = 0;
      let hiddenMaxLen = 0;
      for (let i = 0; i < tcs.length; i++) {
        const tc = tcs[i];
        if (tc.seq !== i + 1) errors.push(`${p.slug}: non-contiguous seq ${tc.seq} at idx ${i}`);
        if (tc.visibility === 'hidden') seenHidden = true;
        if (tc.visibility === 'sample' && seenHidden) errors.push(`${p.slug}: sample appears after hidden at seq ${tc.seq}`);
        if (seenStdin.has(tc.stdin)) errors.push(`${p.slug}: duplicate stdin at seq ${tc.seq}`);
        seenStdin.add(tc.stdin);
        const inB = Buffer.byteLength(tc.stdin, 'utf8');
        const outB = Buffer.byteLength(tc.expectedStdout, 'utf8');
        if (inB > maxStdin) maxStdin = inB;
        if (outB > maxStdout) maxStdout = outB;
        if (inB > 48000) errors.push(`${p.slug}: stdin >48KB at seq ${tc.seq} (${inB}B)`);
        if (outB > 48000) errors.push(`${p.slug}: stdout >48KB at seq ${tc.seq} (${outB}B)`);
        if (!tc.name || !tc.name.trim()) errors.push(`${p.slug}: empty test case name at seq ${tc.seq}`);
        if (tc.visibility === 'sample') sampleMaxLen = Math.max(sampleMaxLen, tc.stdin.length);
        else hiddenMaxLen = Math.max(hiddenMaxLen, tc.stdin.length);
      }
      if (hiddenMaxLen < sampleMaxLen * 0.5 && hiddenMaxLen < 3) {
        warns.push(`${p.slug}: hidden inputs seem shorter than samples (${hiddenMaxLen} vs ${sampleMaxLen})`);
      }

      const suiteKey = tcs.map((t) => t.stdin + '=>' + t.expectedStdout).join('|');
      checkMap(seenSuite, suiteKey, 'testCaseSuite');

      // Hints check
      if (!Array.isArray(p.hints) || p.hints.length !== 3) {
        errors.push(`${p.slug}: expected 3 hints, got ${(p.hints || []).length}`);
      } else {
        p.hints.forEach((h, hi) => {
          if (Number(h.level) !== hi + 1 || !String(h.contentMd || '').trim()) {
            errors.push(`${p.slug}: invalid hint at index ${hi}`);
          }
        });
      }
      if (!p.statementMd.includes('## 样例说明')) {
        errors.push(`${p.slug}: missing ## 样例说明 in statementMd`);
      }
    }
  }

  console.log('=== AUDIT SUMMARY ===');
  console.log(`Total problems: ${totalProblems}`);
  console.log(`Unique slugs: ${seenSlug.size}`);
  console.log(`Unique titles: ${seenTitle.size}`);
  console.log(`Unique statements: ${seenStmt.size}`);
  console.log(`Unique referenceCodes: ${seenRef.size}`);
  console.log(`Unique testCaseSuites: ${seenSuite.size}`);
  console.log('Test count hist:', tcHist);
  console.log('Sample count hist:', sampleHist);
  console.log(`Max stdin: ${maxStdin}B, Max stdout: ${maxStdout}B`);
  console.log(`Warnings (${warns.length}):`);
  for (const w of warns.slice(0, 30)) console.log('  [WARN]', w);
  if (warns.length > 30) console.log(`  ...and ${warns.length - 30} more warnings`);
  if (errors.length) {
    console.error(`\nFAILED with ${errors.length} error(s):`);
    for (const e of errors.slice(0, 60)) console.error('  [ERR]', e);
    if (errors.length > 60) console.error(`  ...and ${errors.length - 60} more errors`);
    process.exit(1);
  }
  console.log('\nALL 580 PROBLEMS PASSED STRICT AUDIT!');
}

main();
