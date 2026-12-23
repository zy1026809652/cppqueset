'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { ROOT, LEVELS_DIR, PARTS_DIR, REFS_DIR, runBatch } = require('./lib');

const MODULES = [
  'orig-g12', 'orig-g34', 'orig-g56', 'orig-g78',
  'gesp-g1', 'gesp-g2', 'gesp-g3', 'gesp-g4',
  'gesp-g5', 'gesp-g6', 'gesp-g7', 'gesp-g8',
];

const SUFFIX_BY_PART = { 1: '', 2: '-b', 3: '-c', 4: '-d', 5: '-e' };

function normCode(s) {
  return String(s || '').replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '').toLowerCase();
}

async function main() {
  const onlyArg = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1];
  const applyArg = (process.argv.find((a) => a.startsWith('--apply=')) || '').split('=')[1];
  if (onlyArg && applyArg) {
    throw new Error('Cannot use --only and --apply together');
  }
  const modList = onlyArg ? onlyArg.split(',') : (applyArg ? applyArg.split(',') : MODULES);

  const allProblems = [];
  for (const m of modList) {
    const modPath = path.join(__dirname, `${m}.js`);
    if (!fs.existsSync(modPath)) {
      throw new Error(`Missing module: ${modPath}`);
    }
    const buildFn = require(modPath);
    const list = buildFn();
    console.log(`[load] ${m}: ${list.length} problems`);
    allProblems.push(...list);
  }

  // Pre-flight uniqueness checks before compiling
  const slugSet = new Set();
  const titleSet = new Map();
  const codeSet = new Map();
  const preErrs = [];
  for (const p of allProblems) {
    if (slugSet.has(p.slug)) preErrs.push(`Duplicate slug: ${p.slug}`);
    slugSet.add(p.slug);
    if (titleSet.has(p.title)) preErrs.push(`Duplicate title: "${p.title}" (${p.slug} vs ${titleSet.get(p.title)})`);
    else titleSet.set(p.title, p.slug);
    const nc = normCode(p.referenceCode);
    if (codeSet.has(nc)) preErrs.push(`Duplicate code: ${p.slug} vs ${codeSet.get(nc)}`);
    else codeSet.set(nc, p.slug);
  }
  if (preErrs.length) {
    console.error(`[pre-flight] ${preErrs.length} duplicate(s) found:`);
    for (const e of preErrs) console.error('  -', e);
    process.exit(1);
  }

  if (!onlyArg && !applyArg && allProblems.length !== 580) {
    throw new Error(`Expected exactly 580 problems across all 12 modules, got ${allProblems.length}`);
  }

  console.log(`[g++] Compiling and running ${allProblems.length} problems...`);
  await runBatch(allProblems, 8);

  if (onlyArg) {
    console.log(`[only=${onlyArg}] Dry verification passed (${allProblems.length} problems). Skipping disk write.`);
    return;
  }

  // Load existing main level file mapping
  const idxPath = path.join(ROOT, 'content', 'index.json');
  const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
  const mainFileBySlug = new Map();
  const existingMainBySlug = new Map();
  for (const f of idx.levels) {
    const full = path.join(LEVELS_DIR, f);
    const raw = JSON.parse(fs.readFileSync(full, 'utf8'));
    mainFileBySlug.set(raw.slug, full);
    existingMainBySlug.set(raw.slug, raw);
  }

  // Validate exact slug coverage
  const expectedSlugs = new Set();
  for (const slug of existingMainBySlug.keys()) {
    for (let pn = 1; pn <= 5; pn++) expectedSlugs.add(slug + SUFFIX_BY_PART[pn]);
  }
  if (!applyArg) {
    for (const s of expectedSlugs) {
      if (!slugSet.has(s)) throw new Error(`Missing expected slug: ${s}`);
    }
  }
  for (const s of slugSet) {
    if (!expectedSlugs.has(s)) throw new Error(`Unexpected extra slug: ${s}`);
  }

  // Write main levels (116) and parts (464)
  let writtenMain = 0;
  let writtenParts = 0;
  let updatedRefs = 0;

  for (const p of allProblems) {
    if (p.partNo === 1) {
      const old = existingMainBySlug.get(p.slug);
      const isGespMap = /^g\d-/.test(p.slug);
      const colonIdx = p.title.indexOf('：');
      const inferredTopic = isGespMap && colonIdx > 0 ? p.title.slice(0, colonIdx).trim() : old.topic;
      const merged = {
        slug: old.slug,
        orderIndex: old.orderIndex,
        unlockAfterSlug: old.unlockAfterSlug,
        title: p.title,
        section: old.section,
        topic: inferredTopic.slice(0, 32),
        difficulty: p.difficulty,
        grade: old.grade,
        displayTimeLimitMs: p.displayTimeLimitMs,
        execTimeLimitMs: p.execTimeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
        statementMd: p.statementMd,
        inputFormatMd: p.inputFormatMd,
        outputFormatMd: p.outputFormatMd,
        starterCode: p.starterCode,
        referenceCode: p.referenceCode,
        hints: p.hints,
        resources: Array.isArray(old.resources) ? old.resources : [],
        testCases: p.testCases,
      };
      if (old.typeId) merged.typeId = old.typeId;
      if (old.scopeLevel) merged.scopeLevel = old.scopeLevel;
      fs.writeFileSync(mainFileBySlug.get(p.slug), JSON.stringify(merged, null, 2) + '\n', 'utf8');
      writtenMain++;
    } else {
      const partObj = {
        slug: p.slug,
        parentSlug: p.parentSlug,
        partNo: p.partNo,
        title: p.title,
        difficulty: p.difficulty,
        displayTimeLimitMs: p.displayTimeLimitMs,
        execTimeLimitMs: p.execTimeLimitMs,
        memoryLimitMb: p.memoryLimitMb,
        statementMd: p.statementMd,
        inputFormatMd: p.inputFormatMd,
        outputFormatMd: p.outputFormatMd,
        starterCode: p.starterCode,
        referenceCode: p.referenceCode,
        hints: p.hints,
        testCases: p.testCases,
      };
      const outPath = path.join(PARTS_DIR, `${p.slug}.json`);
      fs.writeFileSync(outPath, JSON.stringify(partObj, null, 2) + '\n', 'utf8');
      writtenParts++;
    }

    // Sync refs/<slug>.cpp if present
    const refPath = path.join(REFS_DIR, `${p.slug}.cpp`);
    if (fs.existsSync(refPath)) {
      fs.writeFileSync(refPath, p.referenceCode, 'utf8');
      updatedRefs++;
    }
  }

  // Remove any orphan part JSON not in expected set (only on full rebuild)
  if (!applyArg) {
    const existingPartFiles = fs.readdirSync(PARTS_DIR).filter((f) => f.endsWith('.json'));
    for (const f of existingPartFiles) {
      const sl = f.replace(/\.json$/, '');
      if (!expectedSlugs.has(sl)) {
        fs.unlinkSync(path.join(PARTS_DIR, f));
        console.log(`[cleanup] removed orphan part file: ${f}`);
      }
    }
  }

  console.log(`[done] wrote ${writtenMain} main levels, ${writtenParts} parts, synced ${updatedRefs} refs/*.cpp${applyArg ? ` (partial apply: ${modList.join(',')})` : ''}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
