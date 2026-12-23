'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFile, spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const LEVELS_DIR = path.join(ROOT, 'content', 'levels');
const PARTS_DIR = path.join(LEVELS_DIR, 'parts');
const REFS_DIR = path.join(LEVELS_DIR, 'refs');
const GPP = process.env.GPP || 'C:/Program Files (x86)/Dev-Cpp/MinGW64/bin/g++.exe';

const TIERS = {
  1: { partNo: 1, total: 12, samples: 3, suffix: '', label: '入门' },
  2: { partNo: 2, total: 14, samples: 3, suffix: '-b', label: '巩固' },
  3: { partNo: 3, total: 16, samples: 4, suffix: '-c', label: '进阶' },
  4: { partNo: 4, total: 18, samples: 4, suffix: '-d', label: '挑战' },
  5: { partNo: 5, total: 20, samples: 4, suffix: '-e', label: '压轴' },
};

const GRADE_DIFF_LADDER = {
  1: [1, 1, 2, 2, 3],
  2: [2, 2, 2, 3, 3],
  3: [2, 2, 3, 3, 4],
  4: [3, 3, 3, 4, 4],
  5: [3, 3, 4, 4, 5],
  6: [4, 4, 4, 5, 5],
  7: [4, 4, 5, 5, 5],
  8: [5, 5, 5, 5, 5],
};

function difficultyFor(grade, partNo) {
  const g = Math.max(1, Math.min(8, Number(grade) || 1));
  const p = Math.max(1, Math.min(5, Number(partNo) || 1));
  return GRADE_DIFF_LADDER[g][p - 1];
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 123456789;
}

function makeRng(seed) {
  let state = (typeof seed === 'string' ? hashSeed(seed) : (seed >>> 0)) || 1;
  const next = () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(lo, hi) {
      if (lo > hi) [lo, hi] = [hi, lo];
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    bool(p = 0.5) {
      return next() < p;
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    },
    str(len, alphabet = 'abcdefghijklmnopqrstuvwxyz') {
      let s = '';
      for (let i = 0; i < len; i++) s += alphabet[Math.floor(next() * alphabet.length)];
      return s;
    },
    arr(n, lo, hi) {
      const out = [];
      for (let i = 0; i < n; i++) out.push(this.int(lo, hi));
      return out;
    },
    sortedArr(n, lo, hi, unique = false) {
      if (unique) {
        const set = new Set();
        let guard = 0;
        while (set.size < n && guard < n * 20 + 100) {
          set.add(this.int(lo, hi));
          guard++;
        }
        const out = Array.from(set).sort((a, b) => a - b);
        while (out.length < n) out.push(out.length ? out[out.length - 1] + 1 : lo);
        return out;
      }
      return this.arr(n, lo, hi).sort((a, b) => a - b);
    },
    perm(n) {
      const a = [];
      for (let i = 1; i <= n; i++) a.push(i);
      return this.shuffle(a);
    },
    tree(n, style = 'random') {
      const edges = [];
      if (n <= 1) return edges;
      if (style === 'chain') {
        for (let i = 2; i <= n; i++) edges.push([i - 1, i]);
      } else if (style === 'star') {
        for (let i = 2; i <= n; i++) edges.push([1, i]);
      } else if (style === 'binary') {
        for (let i = 2; i <= n; i++) edges.push([Math.floor(i / 2), i]);
      } else if (style === 'deep') {
        for (let i = 2; i <= n; i++) edges.push([this.int(Math.max(1, i - 3), i - 1), i]);
      } else {
        for (let i = 2; i <= n; i++) edges.push([this.int(1, i - 1), i]);
      }
      return edges;
    },
    wTree(n, wLo = 1, wHi = 10, style = 'random') {
      return this.tree(n, style).map(([u, v]) => [u, v, this.int(wLo, wHi)]);
    },
    graph(n, m, opts = {}) {
      const { directed = false, connected = true, wLo = null, wHi = null, selfLoop = false } = opts;
      const seen = new Set();
      const edges = [];
      const add = (u, v) => {
        if (!selfLoop && u === v) return false;
        const k = directed ? `${u}->${v}` : (u < v ? `${u}-${v}` : `${v}-${u}`);
        if (seen.has(k)) return false;
        seen.add(k);
        if (wLo !== null && wHi !== null) edges.push([u, v, this.int(wLo, wHi)]);
        else edges.push([u, v]);
        return true;
      };
      if (connected && !directed && n > 1) {
        const order = this.perm(n);
        for (let i = 1; i < n; i++) {
          const p = order[this.int(0, i - 1)];
          add(p, order[i]);
        }
      }
      let guard = 0;
      const maxEdges = directed ? n * (n - 1) : (n * (n - 1)) / 2;
      const target = Math.min(m, maxEdges + (selfLoop ? n : 0));
      while (edges.length < target && guard < target * 20 + 200) {
        guard++;
        add(this.int(1, n), this.int(1, n));
      }
      return edges;
    },
    dag(n, m, wLo = null, wHi = null) {
      const seen = new Set();
      const edges = [];
      const maxE = (n * (n - 1)) / 2;
      const target = Math.min(m, maxE);
      let guard = 0;
      while (edges.length < target && guard < target * 20 + 200) {
        guard++;
        const u = this.int(1, n - 1);
        const v = this.int(u + 1, n);
        const k = `${u}->${v}`;
        if (seen.has(k)) continue;
        seen.add(k);
        if (wLo !== null && wHi !== null) edges.push([u, v, this.int(wLo, wHi)]);
        else edges.push([u, v]);
      }
      return edges;
    },
    grid(r, c, wallProb = 0.25, wallCh = '#', emptyCh = '.', ensurePath = true) {
      const g = [];
      for (let i = 0; i < r; i++) {
        const row = [];
        for (let j = 0; j < c; j++) row.push(this.bool(wallProb) ? wallCh : emptyCh);
        g.push(row);
      }
      g[0][0] = emptyCh;
      g[r - 1][c - 1] = emptyCh;
      if (ensurePath) {
        let i = 0, j = 0;
        while (i < r - 1 || j < c - 1) {
          g[i][j] = emptyCh;
          if (i === r - 1) j++;
          else if (j === c - 1) i++;
          else if (this.bool(0.5)) i++;
          else j++;
        }
        g[r - 1][c - 1] = emptyCh;
      }
      return g.map((row) => row.join(''));
    },
  };
}

function defaultStarter() {
  return '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    // 在这里写你的代码\n    return 0;\n}\n';
}

function ensureNL(s) {
  const str = String(s);
  return str.endsWith('\n') ? str : str + '\n';
}

function normalizeOut(s, compareMode = 'trimmed') {
  const norm = String(s).replace(/\r\n/g, '\n');
  if (compareMode === 'exact') return norm;
  const trimmed = norm.split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();
  return trimmed === '' ? '' : trimmed + '\n';
}

/**
 * Normalize a test case list for a given partNo (1..5).
 * Each entry in `cases` is either:
 *   [name, stdin]  or  { name, stdin, compareMode?, emptyOutputExpected?, explain? }
 */
function normalizeCases(partNo, rawCases, compareMode = 'trimmed') {
  const tier = TIERS[partNo];
  if (!tier) throw new Error(`Invalid partNo: ${partNo}`);
  if (!Array.isArray(rawCases) || rawCases.length !== tier.total) {
    throw new Error(`partNo=${partNo} expects ${tier.total} cases, got ${(rawCases || []).length}`);
  }
  const seen = new Set();
  return rawCases.map((c, idx) => {
    const obj = Array.isArray(c) ? { name: c[0], stdin: c[1] } : c;
    const cm = obj.compareMode || compareMode;
    const stdin = cm === 'exact' ? String(obj.stdin) : ensureNL(obj.stdin);
    if (seen.has(stdin)) {
      throw new Error(`Duplicate stdin at case #${idx + 1} (${obj.name}): ${JSON.stringify(stdin.slice(0, 80))}`);
    }
    seen.add(stdin);
    if (Buffer.byteLength(stdin, 'utf8') > 48000) {
      throw new Error(`stdin too large (>48KB) at case #${idx + 1} (${obj.name}): ${Buffer.byteLength(stdin, 'utf8')}B`);
    }
    const vis = idx < tier.samples ? 'sample' : 'hidden';
    const rawName = String(obj.name || (vis === 'sample' ? `样例 ${idx + 1}` : `测试点 ${idx + 1}`));
    const name = vis === 'sample' && !rawName.startsWith('样例')
      ? `样例 ${idx + 1}：${rawName}`
      : (vis === 'hidden' && !rawName.startsWith('测试点') ? `测试点 ${idx + 1}：${rawName}` : rawName);
    return {
      seq: idx + 1,
      name,
      visibility: vis,
      stdin,
      expectedStdout: '',
      compareMode: cm,
      ...(obj.emptyOutputExpected ? { emptyOutputExpected: true } : {}),
      _explain: obj.explain || null,
    };
  });
}

function buildStatementMd({ desc, input, output, range, sampleNotes, samples }) {
  const explainLines = [];
  if (Array.isArray(sampleNotes) && sampleNotes.length) {
    sampleNotes.forEach((note, i) => {
      const s = samples[i];
      let text = String(note);
      if (s) {
        text = text.replace(/\{\{OUT\}\}/g, s.expectedStdout.trim().replace(/\n/g, ' / '));
      }
      explainLines.push(`样例 ${i + 1}：${text}`);
    });
  } else {
    samples.forEach((s, i) => {
      const inShort = s.stdin.trim().replace(/\n/g, ' | ');
      const outShort = s.expectedStdout.trim().replace(/\n/g, ' | ');
      const label = s.name.replace(/^样例\s*\d+[：:\s]*/, '');
      const inDisp = inShort.length > 60 ? inShort.slice(0, 57) + '...' : inShort;
      const outDisp = outShort.length > 60 ? outShort.slice(0, 57) + '...' : outShort;
      explainLines.push(`样例 ${i + 1}（${label}）：输入 \`${inDisp}\`，按题意计算得到输出 \`${outDisp}\`。`);
    });
  }
  return [
    '## 题目描述',
    '',
    String(desc).trim(),
    '',
    '## 输入格式',
    '',
    String(input).trim(),
    '',
    '## 输出格式',
    '',
    String(output).trim(),
    '',
    '## 数据范围',
    '',
    String(range).trim(),
    '',
    '## 样例说明',
    '',
    explainLines.join('\n\n'),
    '',
  ].join('\n');
}

function makeProblem(spec) {
  const {
    parentSlug,
    partNo,
    slug,
    title,
    desc,
    input,
    output,
    range,
    sampleNotes,
    code,
    hints,
    cases,
    compareMode = 'trimmed',
    starterCode,
    displayTimeLimitMs = 1000,
    execTimeLimitMs = 2000,
    memoryLimitMb = 128,
    grade = 1,
    difficulty,
  } = spec;

  if (!parentSlug) throw new Error(`Missing parentSlug for ${slug || title}`);
  const pNo = Number(partNo);
  const tier = TIERS[pNo];
  if (!tier) throw new Error(`Invalid partNo ${partNo} for ${parentSlug}`);
  const finalSlug = slug || `${parentSlug}${tier.suffix}`;
  if (!title || !desc || !input || !output || !range || !code) {
    throw new Error(`Missing required field on ${finalSlug}`);
  }
  if (!Array.isArray(hints) || hints.length !== 3) {
    throw new Error(`${finalSlug} must have exactly 3 hints`);
  }
  const normalizedCases = normalizeCases(pNo, cases, compareMode);
  const normHints = hints.map((h, i) => ({
    level: i + 1,
    contentMd: typeof h === 'string' ? h.trim() : String(h.contentMd || '').trim(),
  }));

  return {
    parentSlug,
    partNo: pNo,
    slug: finalSlug,
    title: String(title).trim(),
    difficulty: difficulty || difficultyFor(grade, pNo),
    displayTimeLimitMs,
    execTimeLimitMs,
    memoryLimitMb,
    inputFormatMd: String(input).trim(),
    outputFormatMd: String(output).trim(),
    starterCode: starterCode || defaultStarter(),
    referenceCode: String(code).trim() + '\n',
    hints: normHints,
    testCases: normalizedCases,
    _meta: { desc, input, output, range, sampleNotes },
  };
}

function execCompile(src, exe) {
  return new Promise((resolve, reject) => {
    execFile(GPP, ['-std=c++11', '-O2', '-pipe', '-o', exe, src], {
      timeout: 30000,
      maxBuffer: 2 * 1024 * 1024,
    }, (err, stdout, stderr) => {
      if (err) return reject(new Error(`Compile failed: ${(stderr || err.message).slice(0, 500)}`));
      resolve();
    });
  });
}

function execRun(exe, stdin, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    const outChunks = [];
    const errChunks = [];
    let outLen = 0;
    let killed = false;
    const timer = setTimeout(() => {
      killed = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      outLen += chunk.length;
      if (outLen > 4 * 1024 * 1024) {
        killed = true;
        child.kill('SIGKILL');
      } else {
        outChunks.push(chunk);
      }
    });
    child.stderr.on('data', (chunk) => errChunks.push(chunk));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (killed) return reject(new Error(outLen > 4 * 1024 * 1024 ? 'OLE (>4MB)' : `TLE (>${timeoutMs}ms)`));
      if (code !== 0) {
        const stderr = Buffer.concat(errChunks).toString('utf8').slice(0, 200);
        return reject(new Error(`RE exit=${code} ${stderr}`));
      }
      resolve(Buffer.concat(outChunks).toString('utf8'));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(stdin);
  });
}

async function compileAndPopulate(prob, tmpDir) {
  const safe = prob.slug.replace(/[^a-z0-9-]/gi, '_');
  const src = path.join(tmpDir, `${safe}.cpp`);
  const exe = path.join(tmpDir, `${safe}.exe`);
  fs.writeFileSync(src, prob.referenceCode, 'utf8');
  await execCompile(src, exe);

  const sampleList = [];
  for (const tc of prob.testCases) {
    const rawOut = await execRun(exe, tc.stdin, 5000);
    const out = normalizeOut(rawOut, tc.compareMode);
    if (out === '' && tc.emptyOutputExpected !== true) {
      throw new Error(`${prob.slug} case #${tc.seq} (${tc.name}) produced empty stdout`);
    }
    if (Buffer.byteLength(out, 'utf8') > 48000) {
      throw new Error(`${prob.slug} case #${tc.seq} (${tc.name}) stdout too large: ${Buffer.byteLength(out, 'utf8')}B`);
    }
    tc.expectedStdout = out;
    if (tc.visibility === 'sample') sampleList.push(tc);
  }

  prob.statementMd = buildStatementMd({
    ...prob._meta,
    samples: sampleList,
  });

  // Clean internal helper fields
  for (const tc of prob.testCases) delete tc._explain;
  delete prob._meta;
  return prob;
}

async function runBatch(problems, concurrency = 6) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-rebuild-'));
  const errors = [];
  let idx = 0;
  let done = 0;

  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= problems.length) return;
      const p = problems[i];
      try {
        await compileAndPopulate(p, tmpDir);
        done++;
        if (done % 25 === 0 || done === problems.length) {
          console.log(`[g++] verified ${done}/${problems.length} (errors=${errors.length})`);
        }
      } catch (err) {
        errors.push({ slug: p.slug, error: err.message });
        console.error(`[FAIL] ${p.slug}: ${err.message}`);
      }
    }
  }

  try {
    const workers = [];
    for (let w = 0; w < concurrency; w++) workers.push(worker());
    await Promise.all(workers);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  if (errors.length) {
    throw new Error(`${errors.length} problem(s) failed compilation/verification:\n` + errors.map((e) => `  - ${e.slug}: ${e.error}`).join('\n'));
  }
}

module.exports = {
  ROOT,
  LEVELS_DIR,
  PARTS_DIR,
  REFS_DIR,
  GPP,
  TIERS,
  difficultyFor,
  makeRng,
  defaultStarter,
  ensureNL,
  normalizeOut,
  makeProblem,
  compileAndPopulate,
  runBatch,
};
