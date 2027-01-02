'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const config = require('../config');
const { query, withRetry, tx } = require('./pool');
const { hashPassword } = require('../lib/password');

const CONTENT_DIR = path.resolve(__dirname, '../../content');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

// 内容加载失败时服务仍启动，但这个错误必须在状态页可见（见 health.js）。
let lastContentError = null;
const getContentError = () => lastContentError;

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * 读取 content/ 下的全部关卡。
 * 任何一关的 JSON 有问题，都在这里就报出「哪个文件、哪一行附近」，而不是等到灌库时炸。
 */
function loadContent() {
  const indexPath = path.join(CONTENT_DIR, 'index.json');
  if (!fs.existsSync(indexPath)) return null;

  const index = readJson(indexPath);
  const files = Array.isArray(index.levels) ? index.levels : [];

  const levels = files.map((fileName) => {
    const filePath = path.join(CONTENT_DIR, 'levels', fileName);
    if (!fs.existsSync(filePath)) {
      throw new Error(`content/index.json 里列了 ${fileName}，但 content/levels/ 下找不到这个文件`);
    }
    let raw;
    try {
      raw = readJson(filePath);
    } catch (err) {
      throw new Error(`关卡文件 ${fileName} 不是合法的 JSON：${err.message}`);
    }
    return { fileName, ...raw };
  });

  // 校验：slug 唯一、顺序号唯一、解锁前置必须存在
  const slugs = new Set();
  const orders = new Set();
  for (const lv of levels) {
    if (!lv.slug) throw new Error(`关卡 ${lv.fileName} 缺少 slug`);
    if (slugs.has(lv.slug)) throw new Error(`关卡 slug 重复：${lv.slug}`);
    slugs.add(lv.slug);
    if (!Number.isInteger(lv.orderIndex)) throw new Error(`关卡 ${lv.slug} 缺少 orderIndex`);
    if (orders.has(lv.orderIndex)) throw new Error(`关卡 orderIndex 重复：${lv.orderIndex}`);
    orders.add(lv.orderIndex);
  }
  for (const lv of levels) {
    if (lv.unlockAfterSlug && !slugs.has(lv.unlockAfterSlug)) {
      throw new Error(`关卡 ${lv.slug} 的 unlockAfterSlug="${lv.unlockAfterSlug}" 不存在`);
    }
    if (!Array.isArray(lv.testCases) || lv.testCases.length === 0) {
      throw new Error(`关卡 ${lv.slug} 没有任何测试点`);
    }
    const samples = lv.testCases.filter((t) => t.visibility === 'sample');
    if (samples.length === 0) {
      throw new Error(`关卡 ${lv.slug} 至少要有一个 visibility="sample" 的测试点（题面要展示）`);
    }
    for (const [i, tc] of lv.testCases.entries()) {
      if (typeof tc.stdin !== 'string' || typeof tc.expectedStdout !== 'string') {
        throw new Error(`关卡 ${lv.slug} 第 ${i + 1} 个测试点缺少 stdin 或 expectedStdout`);
      }
      // 与 docs/content-authoring.md 的承诺一致：空输出必须显式声明
      if (tc.expectedStdout === '' && tc.emptyOutputExpected !== true) {
        throw new Error(`关卡 ${lv.slug} 第 ${i + 1} 个测试点期望输出为空，但没有写 emptyOutputExpected: true`);
      }
      if (tc.emptyOutputExpected === true && tc.expectedStdout !== '') {
        throw new Error(`关卡 ${lv.slug} 第 ${i + 1} 个测试点标了 emptyOutputExpected，期望输出却不是空的`);
      }
    }
  }

  const knowledge = loadKnowledge();
  const drills = loadDrills();
  const gesp = loadGesp();
  const py = loadPythonContent();
  return {
    levels,
    knowledge,
    drills,
    gesp,
    pythonLevels: py.levels,
    pythonGesp: py.gesp,
    pythonKnowledge: py.knowledge,
    fingerprint: fingerprintOf(levels, knowledge, drills, gesp, py.levels, py.gesp, py.knowledge),
  };
}

/**
 * 读 content/knowledge/modules/ 下的知识模块。
 * 这块是「先读故事再做题」那条主线，和关卡相互独立，缺了不影响关卡，所以容错更宽松：
 * 目录不存在就当作没有知识库，不让整个 bootstrap 失败。
 */
function readJsonDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((fileName) => {
      const filePath = path.join(dir, fileName);
      try {
        return { fileName, data: JSON.parse(fs.readFileSync(filePath, 'utf8')) };
      } catch (err) {
        throw new Error(`知识文件 ${fileName} 不是合法的 JSON：${err.message}`);
      }
    });
}


/**
 * 读 content/drills/ 下的「知识配套题」。
 * 与关卡同构，但独立成目录：缺目录不影响主站，缺数据则直接报错（宁可起不来，
 * 也不要让知识页悄悄少题）。
 */
function loadDrills() {
  const dir = path.join(CONTENT_DIR, 'drills');
  if (!fs.existsSync(dir)) return [];
  const drills = [];
  for (const { fileName, data } of readJsonDir(dir)) {
    if (!data.slug || !/^[a-z0-9][a-z0-9-]{1,47}$/.test(data.slug)) {
      throw new Error(`配套题 ${fileName} 的 slug 不合法`);
    }
    if (!data.title || !data.statementMd) {
      throw new Error(`配套题 ${data.slug} 缺少 title 或 statementMd`);
    }
    if (!Array.isArray(data.testCases) || data.testCases.length < 10) {
      throw new Error(`配套题 ${data.slug} 需要 10 组测试数据（当前 ${(data.testCases || []).length} 组）`);
    }
    const samples = data.testCases.filter((t) => t.visibility === 'sample');
    if (samples.length < 2) {
      throw new Error(`配套题 ${data.slug} 至少要有 2 组 sample`);
    }
    for (const [i, tc] of data.testCases.entries()) {
      if (typeof tc.stdin !== 'string' || typeof tc.expectedStdout !== 'string') {
        throw new Error(`配套题 ${data.slug} 第 ${i + 1} 组缺少 stdin 或 expectedStdout`);
      }
    }
    drills.push(data);
  }
  return drills;
}

function loadKnowledge() {
  const root = path.join(CONTENT_DIR, 'knowledge');

  // 1) 概念主篇：modules/*.json，一个文件一个模块
  const modules = [];
  for (const { fileName, data } of readJsonDir(path.join(root, 'modules'))) {
    if (!data.slug || !Number.isInteger(data.orderIndex)) {
      throw new Error(`知识模块 ${fileName} 缺少 slug 或 orderIndex`);
    }
    if (!Array.isArray(data.points) || data.points.length === 0) {
      throw new Error(`知识模块 ${fileName} 没有任何知识点`);
    }
    modules.push({
      ...data,
      points: data.points.map((p) => ({ ...p, kind: p.kind || 'concept' })),
    });
  }

  // 2) 多角度：angles/*.json，一个文件挂在一个原知识点下，附若干变体讲法
  for (const { fileName, data } of readJsonDir(path.join(root, 'angles'))) {
    const target = modules.find((m) => m.slug === data.moduleSlug);
    if (!target) {
      console.warn(`[bootstrap] ${fileName} 指向的模块 ${data.moduleSlug} 不存在，已跳过`);
      continue;
    }
    for (const v of data.variants || []) {
      target.points.push({
        ...v,
        kind: 'angle',
        relatedLevelSlugs: v.relatedLevelSlugs || data.relatedLevelSlugs || [],
      });
    }
  }

  // 关卡思路（solving）已按老师要求下线：不再从 content/knowledge/solving 导入

  modules.sort((a, b) => a.orderIndex - b.orderIndex);

  // order_index 在模块内唯一：合并后统一重排，概念在前、变体在后
  for (const mod of modules) {
    const rank = { concept: 0, angle: 1 };
    mod.points.sort((x, y) => (rank[x.kind] === undefined ? 9 : rank[x.kind]) - (rank[y.kind] === undefined ? 9 : rank[y.kind]));
    mod.points.forEach((p, i) => {
      p.orderIndex = i + 1;
    });
  }

  return modules;
}

/* ------------------------------------------------------------
 * 考级题库（GESP）
 *
 * content/gesp/<场次>.json 一场一个文件，里面按级别挂编程题。
 * 和主线关卡共用 levels 表：track='gesp' 把它们从闯关地图里隔开，
 * grade + exam_session 用来在「考级刷题」页按 1~8 级归组。
 *
 * 注意：官方只公布题面、样例和参考程序，评测用的隐藏测试点从不公开。
 * 这里的 testCases 是「官方样例 + 我们自己补的边界」，补的每一条都
 * 用参考程序真跑过（见 scripts/gesp-verify.js）。
 * ---------------------------------------------------------- */
const GESP_DIR = path.join(CONTENT_DIR, 'gesp');
const GRADE_CN = ['', '一级', '二级', '三级', '四级', '五级', '六级', '七级', '八级'];
const DEFAULT_GESP_STARTER = '#include<bits/stdc++.h>\nusing namespace std;\nint main(){\nreturn 0;\n}\n';

function loadGesp() {
  if (!fs.existsSync(GESP_DIR)) return [];
  const files = fs
    .readdirSync(GESP_DIR)
    .filter((f) => f.endsWith('.json') && f !== 'sources.json')
    .sort();                       // 场次按文件名（2023-06…）排序，orderIndex 才稳定

  const out = [];
  for (const [si, file] of files.entries()) {
    const doc = JSON.parse(fs.readFileSync(path.join(GESP_DIR, file), 'utf8'));
    const session = String(doc.session || file.replace('.json', ''));
    const digits = session.replace(/[^0-9]/g, '');

    for (const paper of doc.papers || []) {
      const grade = Number(paper.grade);
      if (!(grade >= 1 && grade <= 8)) throw new Error(`GESP ${session} 的级别 ${paper.grade} 不合法`);
      const problems = paper.problems || [];
      if (!problems.length) continue;

      for (const [pi, p] of problems.entries()) {
        const part = Number(p.part) || pi + 1;
        const slug = `gesp-${grade}-${digits}-${part}`;
        const cases = Array.isArray(p.testCases) ? p.testCases : [];
        if (!cases.length) throw new Error(`${slug} 没有任何测试点`);
        if (!cases.some((c) => c.visibility === 'sample')) {
          throw new Error(`${slug} 至少要有一个 visibility="sample" 的测试点`);
        }
        /* 参考程序不是硬要求：官方只给部分场次的代码，洛谷也不提供。
           没有就留空，老师端那块「答案与解析」会自动不显示。 */

        out.push({
          slug,
          orderIndex: 20000 + (grade - 1) * 1000 + si * 10 + part,
          grade,
          session,
          section: GRADE_CN[grade],
          title: p.title || `${GRADE_CN[grade]} 第 ${part} 题`,
          topic: p.topic || '综合',
          /* levels.difficulty 只允许 1~5，考级是 1~8 级，折算一下：
             一级=1、二级=2、三级=2、四级=3、五级=4、六级=4、七级=5、八级=5 */
          difficulty: Math.min(5, Math.max(1, Math.ceil((grade * 5) / 8))),
          statementMd: p.statementMd || '',
          inputFormatMd: p.inputFormatMd || null,
          outputFormatMd: p.outputFormatMd || null,
          starterCode: p.starterCode || DEFAULT_GESP_STARTER,
          referenceCode: p.referenceCode,
          solutionMd: p.solutionMd || '',
          sourceUrl: doc.sourcePage || null,
          sourceName:
            p.sourceName ||
            `CCF GESP ${doc.sessionLabel || session} C++ ${GRADE_CN[grade]} 第 ${part} 题`,
          testCases: cases,
          /* 三级提示：考级题与主线关一样走 level_hints，学生逐级解锁不扣分。
             content/gesp/*.json 里没有 hints 时留空数组，seedGesp 会先清后写。 */
          hints: Array.isArray(p.hints) ? p.hints : [],
        });
      }
    }
  }
  return out;
}

function loadPythonContent() {
  const pyRoot = path.join(CONTENT_DIR, 'python');
  if (!fs.existsSync(pyRoot)) return { levels: [], gesp: [], knowledge: [] };

  // 1) Python 主线闯关：content/python/levels/*.json (orderIndex 30001..30999)
  const pyLevels = [];
  const levelSlugs = new Set();
  const levelOrders = new Set();
  for (const { fileName, data } of readJsonDir(path.join(pyRoot, 'levels'))) {
    if (!data.slug || !String(data.slug).startsWith('py-')) {
      throw new Error(`Python 关卡 ${fileName} 的 slug 必须以 py- 开头`);
    }
    if (levelSlugs.has(data.slug)) throw new Error(`Python 关卡 slug 重复：${data.slug}`);
    levelSlugs.add(data.slug);
    const ord = Number(data.orderIndex);
    if (!Number.isInteger(ord) || ord < 30001 || ord > 30999) {
      throw new Error(`Python 关卡 ${data.slug} 的 orderIndex 必须在 30001..30999 之间`);
    }
    if (levelOrders.has(ord)) throw new Error(`Python 关卡 orderIndex 重复：${ord}`);
    levelOrders.add(ord);
    if (!Array.isArray(data.testCases) || data.testCases.length < 10) {
      throw new Error(`Python 关卡 ${data.slug} 至少需要 10 组测试点`);
    }
    if (!data.testCases.some((t) => t && t.visibility === 'sample')) {
      throw new Error(`Python 关卡 ${data.slug} 至少要有一个 visibility="sample" 的测试点`);
    }
    pyLevels.push({ fileName, ...data, subject: 'python' });
  }
  for (const lv of pyLevels) {
    if (lv.unlockAfterSlug && !levelSlugs.has(lv.unlockAfterSlug)) {
      throw new Error(`Python 关卡 ${lv.slug} 的 unlockAfterSlug="${lv.unlockAfterSlug}" 不在 Python 关卡中`);
    }
  }
  pyLevels.sort((a, b) => a.orderIndex - b.orderIndex);

  // 2) Python GESP 专项：content/python/gesp/*.json (orderIndex 40001..49999)
  const pyGesp = [];
  const gespSlugs = new Set();
  const gespOrders = new Set();
  for (const { fileName, data } of readJsonDir(path.join(pyRoot, 'gesp'))) {
    const session = String(data.session || fileName.replace('.json', ''));
    const list = Array.isArray(data.problems) ? data.problems : [];
    for (const p of list) {
      const slug = String(p.slug || '');
      if (!slug.startsWith('py-gesp-')) {
        throw new Error(`Python 考级题 ${fileName} 的 slug 必须以 py-gesp- 开头（当前：${slug}）`);
      }
      if (gespSlugs.has(slug)) throw new Error(`Python 考级题 slug 重复：${slug}`);
      gespSlugs.add(slug);
      const grade = Number(p.grade);
      if (!(grade >= 1 && grade <= 8)) throw new Error(`${slug} 的 grade 必须在 1..8 之间`);
      const ord = Number(p.orderIndex);
      if (!Number.isInteger(ord) || ord < 40001 || ord > 49999) {
        throw new Error(`${slug} 的 orderIndex 必须在 40001..49999 之间`);
      }
      if (gespOrders.has(ord)) throw new Error(`Python 考级题 orderIndex 重复：${ord}`);
      gespOrders.add(ord);
      if (!Array.isArray(p.testCases) || p.testCases.length < 10) {
        throw new Error(`${slug} 至少需要 10 组测试点`);
      }
      if (!p.testCases.some((t) => t && t.visibility === 'sample')) {
        throw new Error(`${slug} 至少要有一个 visibility="sample" 的测试点`);
      }
      pyGesp.push({
        ...p,
        session: p.session || session,
        section: p.section || GRADE_CN[grade] || `${grade}级`,
        topic: p.topic || '综合',
        difficulty: Math.min(5, Math.max(1, Number(p.difficulty) || Math.ceil((grade * 5) / 8))),
        subject: 'python',
      });
    }
  }
  pyGesp.sort((a, b) => a.orderIndex - b.orderIndex);

  // 3) Python 知识模块：content/python/knowledge/modules/*.json (orderIndex 101..199)
  const pyKnowledge = [];
  const modSlugs = new Set();
  const modOrders = new Set();
  for (const { fileName, data } of readJsonDir(path.join(pyRoot, 'knowledge', 'modules'))) {
    if (!data.slug || !String(data.slug).startsWith('py-')) {
      throw new Error(`Python 知识模块 ${fileName} 的 slug 必须以 py- 开头`);
    }
    if (modSlugs.has(data.slug)) throw new Error(`Python 知识模块 slug 重复：${data.slug}`);
    modSlugs.add(data.slug);
    const ord = Number(data.orderIndex);
    if (!Number.isInteger(ord) || ord < 101 || ord > 199) {
      throw new Error(`Python 知识模块 ${data.slug} 的 orderIndex 必须在 101..199 之间`);
    }
    if (modOrders.has(ord)) throw new Error(`Python 知识模块 orderIndex 重复：${ord}`);
    modOrders.add(ord);
    if (!Array.isArray(data.points) || !data.points.length) {
      throw new Error(`Python 知识模块 ${data.slug} 没有任何知识点`);
    }
    pyKnowledge.push({
      ...data,
      subject: 'python',
      points: data.points.map((pt, idx) => ({
        ...pt,
        kind: pt.kind || 'concept',
        subject: 'python',
        orderIndex: Number.isInteger(pt.orderIndex) ? pt.orderIndex : idx + 1,
      })),
    });
  }
  pyKnowledge.sort((a, b) => a.orderIndex - b.orderIndex);

  return { levels: pyLevels, gesp: pyGesp, knowledge: pyKnowledge };
}

function fingerprintOf(levels, knowledge = [], drills = [], gesp = [], pythonLevels = [], pythonGesp = [], pythonKnowledge = []) {
  const hash = crypto.createHash('sha1');
  for (const lv of levels) hash.update(JSON.stringify(lv));
  for (const mod of knowledge) hash.update(JSON.stringify(mod));
  for (const d of drills) hash.update(JSON.stringify(d));
  for (const g of gesp) hash.update(JSON.stringify(g));
  for (const lv of pythonLevels) hash.update(JSON.stringify(lv));
  for (const g of pythonGesp) hash.update(JSON.stringify(g));
  for (const mod of pythonKnowledge) hash.update(JSON.stringify(mod));

  // 关内第二题也要进指纹：parts/ 是后加的内容，
  // 只算 index.json 的话新增/修改第二题会被「内容无变化」跳过。
  const partsDir = path.join(CONTENT_DIR, 'levels', 'parts');
  if (fs.existsSync(partsDir)) {
    for (const f of fs.readdirSync(partsDir).filter((x) => x.endsWith('.json')).sort()) {
      hash.update(f);
      hash.update(fs.readFileSync(path.join(partsDir, f), 'utf8'));
    }
  }
  return hash.digest('hex');
}

async function getMeta(key) {
  const { rows } = await query('SELECT value FROM app_meta WHERE key = $1', [key]);
  return rows.length ? rows[0].value : null;
}

async function setMeta(key, value, client = null) {
  const runner = client || { query };
  await runner.query(
    `INSERT INTO app_meta (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, value],
  );
}


/**
 * 灌入知识配套题：is_drill=TRUE，order_index 从 2001 起（与 52 关 + 分题错开），
 * 不挂解锁链——它们永远可进。
 */
async function seedDrills(client, drills) {
  for (const [i, d] of drills.entries()) {
    const { rows } = await client.query(
      `INSERT INTO levels (
         slug, order_index, title, section, topic, difficulty,
         statement_md, input_format_md, output_format_md, starter_code, reference_code,
         display_time_limit_ms, exec_time_limit_ms, memory_limit_mb,
         is_published, is_drill, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,TRUE,TRUE,now())
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         section = EXCLUDED.section,
         topic = EXCLUDED.topic,
         difficulty = EXCLUDED.difficulty,
         statement_md = EXCLUDED.statement_md,
         input_format_md = EXCLUDED.input_format_md,
         output_format_md = EXCLUDED.output_format_md,
         starter_code = EXCLUDED.starter_code,
         reference_code = EXCLUDED.reference_code,
         display_time_limit_ms = EXCLUDED.display_time_limit_ms,
         exec_time_limit_ms = EXCLUDED.exec_time_limit_ms,
         memory_limit_mb = EXCLUDED.memory_limit_mb,
         is_published = TRUE,
         is_drill = TRUE,
         updated_at = now()
       RETURNING id`,
      [
        d.slug,
        // 知识配套题的号段必须避开关内题（关内题第 N 题占 1000*(N-1) 起）：
        // 以前这里用 3000 起，正好和「第四题」的 3000 段撞车，导致唯一约束报错
        10000 + i + 1,
        d.title,
        d.section || '知识配套',
        d.topic || '知识配套',
        d.difficulty || 1,
        d.statementMd,
        d.inputFormatMd || null,
        d.outputFormatMd || null,
        d.starterCode || '',
        d.referenceCode || null,
        d.displayTimeLimitMs || 1000,
        d.execTimeLimitMs || 2000,
        d.memoryLimitMb || 128,
      ],
    );

    // 测试点：与主关同一套字段；每次重灌先清空再写，保证 10 组数据与 JSON 完全一致
    const id = rows[0].id;
    await client.query('DELETE FROM test_cases WHERE level_id = $1', [id]);
    for (const [k, tc] of d.testCases.entries()) {
      await client.query(
        `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)`,
        [
          id,
          tc.seq || k + 1,
          tc.name || `测试点${k + 1}`,
          tc.stdin,
          tc.expectedStdout,
          tc.visibility || (k < 2 ? 'sample' : 'hidden'),
          tc.compareMode || 'trimmed',
        ],
      );
    }
  }
}

async function seedLevels(client, levels) {
  // 关内第二题：content/levels/parts/*.json，一个文件对应一关的第二题。
  // 不写进 index.json：它是关卡的附属内容，少一个文件不应该让整站起不来。
  const partsDir = path.join(CONTENT_DIR, 'levels', 'parts');
  const partFiles = fs.existsSync(partsDir)
    ? fs.readdirSync(partsDir).filter((f) => f.endsWith('.json')).sort()
    : [];
  const parts = partFiles.map((fileName) => {
    const raw = fs.readFileSync(path.join(partsDir, fileName), 'utf8');
    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      throw new Error(`第二题 ${fileName} 不是合法 JSON：${err.message}`);
    }
    if (!data.slug || !data.parentSlug) {
      throw new Error(`关内题 ${fileName} 缺少 slug 或 parentSlug`);
    }
    // partNo 决定它是本关第几题：2 = 第二题，3 = 第三题，4 = 第四题，5 = 第五题。缺省按第二题处理，兼容旧文件。
    if (data.partNo !== undefined && ![2, 3, 4, 5].includes(Number(data.partNo))) {
      throw new Error(`关内题 ${data.slug} 的 partNo 只能是 2、3、4 或 5`);
    }
    if (!Array.isArray(data.testCases) || !data.testCases.length) {
      throw new Error(`第二题 ${data.slug} 没有测试点`);
    }
    return data;
  });

  // 只处理「仓库里有的」关卡：老师从后台粘贴导入的题不在这次重灌范围内。
  // 以前这里先全表 SET is_published=FALSE、order_index=-id，
  // 导致任何一次内容更新都会把导入题悄悄下架并且顺序变成负数。
  const repoSlugs = [...levels.map((x) => x.slug), ...parts.map((x) => x.slug)];
  if (repoSlugs.length) {
    await client.query(
      "UPDATE levels SET order_index = -id WHERE slug = ANY($1::text[]) AND managed_by = 'seed'",
      [repoSlugs],
    );
    await client.query(
      "UPDATE levels SET is_published = FALSE WHERE slug = ANY($1::text[]) AND managed_by = 'seed'",
      [repoSlugs],
    );
  }

  const idBySlug = new Map();

  for (const lv of levels) {
    const { rows } = await client.query(
      `INSERT INTO levels (
         slug, order_index, title, section, topic, difficulty,
         statement_md, input_format_md, output_format_md, starter_code, reference_code,
         display_time_limit_ms, exec_time_limit_ms, memory_limit_mb, grade,
         is_published, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,TRUE,now())
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         section = EXCLUDED.section,
         topic = EXCLUDED.topic,
         difficulty = EXCLUDED.difficulty,
         statement_md = EXCLUDED.statement_md,
         input_format_md = EXCLUDED.input_format_md,
         output_format_md = EXCLUDED.output_format_md,
         starter_code = EXCLUDED.starter_code,
         reference_code = EXCLUDED.reference_code,
         display_time_limit_ms = EXCLUDED.display_time_limit_ms,
         exec_time_limit_ms = EXCLUDED.exec_time_limit_ms,
         memory_limit_mb = EXCLUDED.memory_limit_mb,
         grade = EXCLUDED.grade,
         is_published = TRUE,
         updated_at = now()
       WHERE levels.managed_by = 'seed'
       RETURNING id`,
      [
        lv.slug,
        lv.orderIndex,
        lv.title,
        lv.section || '基础',
        lv.topic || lv.section || '基础',
        lv.difficulty || 1,
        lv.statementMd || '',
        lv.inputFormatMd || null,
        lv.outputFormatMd || null,
        lv.starterCode || '',
        lv.referenceCode || null,
        lv.displayTimeLimitMs || 1000,
        lv.execTimeLimitMs || 2000,
        lv.memoryLimitMb || 128,
        lv.grade || null,
      ],
    );
    if (!rows.length) continue;
    idBySlug.set(lv.slug, rows[0].id);
  }


  // 关内第 N 题：order_index = 1000 * (N - 1) + 主关序号（order_index 有唯一约束）；
  // 解锁链挂到主关之后，所以「第一题通过」才会开后面的题。
  for (const pt of parts) {
    const parentId = idBySlug.get(pt.parentSlug);
    if (!parentId) {
      throw new Error(`第二题 ${pt.slug} 找不到主关 ${pt.parentSlug}`);
    }
    const parent = levels.find((x) => x.slug === pt.parentSlug);
    const { rows } = await client.query(
      `INSERT INTO levels (
         slug, order_index, title, section, topic, difficulty,
         statement_md, input_format_md, output_format_md, starter_code, reference_code,
         display_time_limit_ms, exec_time_limit_ms, memory_limit_mb, grade,
         is_published, part_no, parent_level_id, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,TRUE,$16,$17,now())
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         section = EXCLUDED.section,
         topic = EXCLUDED.topic,
         difficulty = EXCLUDED.difficulty,
         statement_md = EXCLUDED.statement_md,
         input_format_md = EXCLUDED.input_format_md,
         output_format_md = EXCLUDED.output_format_md,
         starter_code = EXCLUDED.starter_code,
         reference_code = EXCLUDED.reference_code,
         grade = EXCLUDED.grade,
         part_no = EXCLUDED.part_no,
         parent_level_id = EXCLUDED.parent_level_id,
         is_published = TRUE,
         updated_at = now()
       WHERE levels.managed_by = 'seed'
       RETURNING id`,
      [
        pt.slug,
        1000 * ((Number(pt.partNo) || 2) - 1) + (parent ? parent.orderIndex : 0),
        pt.title,
        parent ? parent.section : (pt.section || '基础'),
        parent ? parent.topic : (pt.topic || '基础'),
        pt.difficulty || (parent ? parent.difficulty : 1),
        pt.statementMd || '',
        pt.inputFormatMd || null,
        pt.outputFormatMd || null,
        pt.starterCode || '',
        pt.referenceCode || null,
        pt.displayTimeLimitMs || (parent ? parent.displayTimeLimitMs : 1000),
        pt.execTimeLimitMs || (parent ? parent.execTimeLimitMs : 2000),
        pt.memoryLimitMb || (parent ? parent.memoryLimitMb : 128),
        (parent ? parent.grade : null) || pt.grade || null,
        Number(pt.partNo) || 2,
        parentId,
      ],
    );
    if (!rows.length) continue;
    idBySlug.set(pt.slug, rows[0].id);
  }

  // 关内题的测试点、提示与解锁链
  for (const pt of parts) {
    const id = idBySlug.get(pt.slug);
    const parentId = idBySlug.get(pt.parentSlug);
    if (!id || !parentId) continue;
    await client.query(
      'UPDATE levels SET unlock_after_level_id = $1 WHERE id = $2',
      [parentId, id],
    );
    await client.query(
      'DELETE FROM test_cases WHERE level_id = $1',
      [id],
    );
    for (const [i, tc] of pt.testCases.entries()) {
      await client.query(
        `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)`,
        [
          id,
          tc.seq || i + 1,
          tc.name || `测试点${i + 1}`,
          tc.stdin,
          tc.expectedStdout,
          tc.visibility || (i < 2 ? 'sample' : 'public'),
          tc.compareMode || 'trimmed',
        ],
      );
    }
    // 关内题也要有自己的三级提示：以前只给主关灌提示，第二题之后的学生端一片空白
    // 老文件里的 hints 是纯字符串数组，新文件是 { level, contentMd }，两种都认
    await client.query('DELETE FROM level_hints WHERE level_id = $1', [id]);
    for (const [i, hint] of (pt.hints || []).entries()) {
      const isObj = hint && typeof hint === 'object';
      const level = isObj ? Number(hint.level) : i + 1;
      const contentMd = isObj ? hint.contentMd : hint;
      if (!contentMd || !level) continue;
      await client.query(
        'INSERT INTO level_hints (level_id, hint_level, content_md) VALUES ($1,$2,$3)',
        [id, level, contentMd],
      );
    }
  }
  // 解锁链：关内题的前置都是自己的主关（主关一通过，四道题同时开放）；
  // 下一主关的前置是上一关的「第三题」。
  //
  // 第四题是加练，不参与推进：它上线前所有学生都是「过第三题就开下一关」，
  // 一旦让下一关改等第四题，已经学到后面的孩子会集体被挡在门外。
  // 所以这里只认 part_no ≤ 3 的最后一道，第四题随时可做，但不设卡。
  // 老师导入的关不在 content/ 里，保持自己的解锁设置不动。
  const GATE_PART_MAX = 3;
  const partIdByParent = new Map();
  for (const pt of parts) {
    const parentId = idBySlug.get(pt.parentSlug);
    const no = Number(pt.partNo) || 2;
    if (no > GATE_PART_MAX) continue;
    const prev = partIdByParent.get(parentId);
    if (!prev || no > prev.no) {
      partIdByParent.set(parentId, { no, id: idBySlug.get(pt.slug) });
    }
  }
  for (const lv of levels) {
    const id = idBySlug.get(lv.slug);
    if (!id) continue;
    const prevSlug = lv.unlockAfterSlug || null;
    const prevMainId = prevSlug ? idBySlug.get(prevSlug) : null;
    const prevPart = prevMainId ? partIdByParent.get(prevMainId) : null;
    await client.query(
      'UPDATE levels SET unlock_after_level_id = $1 WHERE id = $2',
      [(prevPart && prevPart.id) || prevMainId || null, id],
    );
  }

  // 老学生兜底：当年「一关两题」上线时，已经通过下一主关的人算作跳过了第二题。
  // 现在链停在第三题，这条兜底基本不会再命中；留着是为了老库升级时不把人锁在门外。
  await client.query(
    `INSERT INTO user_progress
       (user_id, level_id, status, best_verdict, attempts, first_passed_at, last_attempt_at, updated_at)
     SELECT prev.user_id, part.id, 'passed', NULL, 0, now(), now(), now()
       FROM user_progress prev
       JOIN levels part ON part.unlock_after_level_id = prev.level_id AND part.part_no = 2
       JOIN levels nextmain ON nextmain.unlock_after_level_id = part.id AND nextmain.part_no = 1
       JOIN user_progress nx ON nx.user_id = prev.user_id
                            AND nx.level_id = nextmain.id AND nx.status = 'passed'
      WHERE prev.status = 'passed'
     ON CONFLICT (user_id, level_id) DO NOTHING`,
  );

  // 测试点 / 提示 / 资源：整体替换。历史提交结果靠 seq 与 visibility 冗余字段保留可读性。
  for (const lv of levels) {
    const id = idBySlug.get(lv.slug);
    if (!id) continue;

    await client.query('DELETE FROM test_cases WHERE level_id = $1', [id]);
    for (const [i, tc] of lv.testCases.entries()) {
      await client.query(
        `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)`,
        [
          id,
          tc.seq || i + 1,
          tc.name || `测试点${i + 1}`,
          tc.stdin,
          tc.expectedStdout,
          tc.visibility || 'public',
          tc.compareMode || 'trimmed',
        ],
      );
    }

    await client.query('DELETE FROM level_hints WHERE level_id = $1', [id]);
    for (const hint of lv.hints || []) {
      await client.query(
        'INSERT INTO level_hints (level_id, hint_level, content_md) VALUES ($1,$2,$3)',
        [id, hint.level, hint.contentMd],
      );
    }

    await client.query('DELETE FROM level_resources WHERE level_id = $1', [id]);
    for (const [i, res] of (lv.resources || []).entries()) {
      await client.query(
        'INSERT INTO level_resources (level_id, seq, kind, title, url, note) VALUES ($1,$2,$3,$4,$5,$6)',
        [id, res.seq || i + 1, res.kind || 'luogu', res.title, res.url, res.note || null],
      );
    }
  }
}

async function seedKnowledge(client, modules, levelIdBySlug) {
  // order_index 在模块内唯一，改顺序时直接 upsert 会撞车，先整体挪到 +1000 再写回
  await client.query('UPDATE knowledge_modules SET order_index = -id');

  const moduleIdBySlug = new Map();

  for (const mod of modules) {
    const modSubject = mod.subject === 'python' ? 'python' : mod.subject === 'scratch' ? 'scratch' : 'cpp';
    const { rows } = await client.query(
      `INSERT INTO knowledge_modules (slug, order_index, title, summary, subject)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         subject = EXCLUDED.subject
       RETURNING id`,
      [mod.slug, mod.orderIndex, mod.title, mod.summary || null, modSubject],
    );
    moduleIdBySlug.set(mod.slug, rows[0].id);
  }

  for (const mod of modules) {
    const moduleId = moduleIdBySlug.get(mod.slug);
    const modSubject = mod.subject === 'python' ? 'python' : mod.subject === 'scratch' ? 'scratch' : 'cpp';
    await client.query(
      'UPDATE knowledge_points SET order_index = order_index + 1000 WHERE module_id = $1',
      [moduleId],
    );

    for (const [i, p] of mod.points.entries()) {
      const ptSubject = p.subject === 'python' ? 'python' : p.subject === 'scratch' ? 'scratch' : modSubject;
      const conceptKey = p.conceptKey || null;
      const { rows } = await client.query(
        `INSERT INTO knowledge_points
           (slug, module_id, order_index, title, kind, hook, story_md, concept_md,
            code_sample, pitfalls, estimated_minutes, examples, notes, subject, concept_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (slug) DO UPDATE SET
           module_id = EXCLUDED.module_id,
           order_index = EXCLUDED.order_index,
           title = EXCLUDED.title,
           kind = EXCLUDED.kind,
           hook = EXCLUDED.hook,
           story_md = EXCLUDED.story_md,
           concept_md = EXCLUDED.concept_md,
           code_sample = EXCLUDED.code_sample,
           pitfalls = EXCLUDED.pitfalls,
           estimated_minutes = EXCLUDED.estimated_minutes,
           examples = EXCLUDED.examples,
           notes = EXCLUDED.notes,
           subject = EXCLUDED.subject,
           concept_key = EXCLUDED.concept_key
         RETURNING id`,
        [
          p.slug,
          moduleId,
          p.orderIndex || i + 1,
          p.title,
          p.kind || 'concept',
          p.hook || null,
          p.storyMd,
          p.conceptMd || '（本篇是另一角度的讲法，严谨定义见同概念的主篇）',
          p.codeSample || null,
          p.pitfalls || [],
          p.estimatedMinutes || 4,
          JSON.stringify(Array.isArray(p.examples) ? p.examples : []),
          JSON.stringify(Array.isArray(p.notes) ? p.notes : []),
          ptSubject,
          conceptKey,
        ],
      );
      const pointId = rows[0].id;

      await client.query('DELETE FROM knowledge_point_levels WHERE knowledge_id = $1', [pointId]);
      for (const levelSlug of p.relatedLevelSlugs || []) {
        const levelId = levelIdBySlug.get(levelSlug);
        // 关卡 slug 写错不该让整批灌入失败，跳过并留个警告
        if (!levelId) {
          console.warn(`[bootstrap] 知识点 ${p.slug} 关联的关卡 ${levelSlug} 不存在，已跳过`);
          continue;
        }
        await client.query(
          'INSERT INTO knowledge_point_levels (knowledge_id, level_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [pointId, levelId],
        );
      }
    }

    // 内容里删掉的主题，库里也要跟着删：否则旧卡片会一直挂在章节里，
    // 学生看到的卡片数和新写的文章对不上。阅读记录靠外键级联一起清。
    await client.query(
      'DELETE FROM knowledge_points WHERE module_id = $1 AND slug <> ALL($2::text[])',
      [moduleId, mod.points.map((x) => x.slug)],
    );
  }
}

async function ensureBootstrapAdmin(client) {
  const username = config.adminUsername;
  const password = config.adminPassword;
  if (!username || !password) return;

  const { rows } = await client.query('SELECT id FROM users WHERE username_lc = $1', [
    username.toLowerCase(),
  ]);
  if (rows.length) return;

  const hash = await hashPassword(password);
  await client.query(
    `INSERT INTO users (username, username_lc, password_hash, display_name, role)
     VALUES ($1,$2,$3,$4,'teacher')`,
    [username, username.toLowerCase(), hash, username],
  );
  console.log(`[bootstrap] 已创建教师账号：${username}`);
}

/**
 * 建表 + 灌内容。整个流程幂等：
 *   - DDL 全是 IF NOT EXISTS
 *   - 内容只在指纹变化时重灌
 *   - 绝不触碰 users / submissions / user_progress
 */
async function bootstrap() {
  if (!config.hasDatabase) {
    console.warn('[bootstrap] 没有 DATABASE_URL，跳过数据库初始化。');
    console.warn('[bootstrap] 服务仍会启动，但只有 /api/health 可用。');
    return { skipped: true, reason: 'no-database' };
  }

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');

  await withRetry(async () => {
    await query(schemaSql);
  }, 3);
  console.log('[bootstrap] 表结构已就绪');

  let content = null;
  try {
    content = loadContent();
    lastContentError = null;
  } catch (err) {
    // 内容有问题不应该让整个服务起不来，但必须让状态页看得见，
    // 否则「首次部署空题库 / 升级后旧题库」在网页上完全无痕迹。
    lastContentError = err.message || String(err);
    console.error('[bootstrap] 关卡内容校验失败，已跳过内容灌入：');
    console.error(`  ${lastContentError}`);
  }

  if (content) {
    // 配套题每次启动都重灌：数量少、幂等，避免「只改灌库逻辑、不改内容」时
    // 指纹不变导致测试点永远补不进去。必须早于 seedKnowledge（关联要查 drill 的 id）。
    if (content.drills && content.drills.length) {
      await tx((client) => seedDrills(client, content.drills));
    }
    const prevFingerprint = await getMeta('content_fingerprint');
    if (prevFingerprint === content.fingerprint) {
      console.log(`[bootstrap] 关卡内容无变化（${content.levels.length} 关），跳过`);
    } else {
      await tx(async (client) => {
        await seedLevels(client, content.levels);
        await seedGesp(client, content.gesp || []);
        await seedPythonLevels(client, content.pythonLevels || []);
        await seedPythonGesp(client, content.pythonGesp || []);
        const allKnowledge = [...(content.knowledge || []), ...(content.pythonKnowledge || [])];
        if (allKnowledge.length > 0) {
          const { rows } = await client.query('SELECT id, slug FROM levels');
          const levelIdBySlug = new Map(rows.map((r) => [r.slug, r.id]));
          await seedKnowledge(client, allKnowledge, levelIdBySlug);
        }
        await setMeta('content_fingerprint', content.fingerprint, client);
      });
      const pointCount = (content.knowledge || []).reduce((n, m) => n + m.points.length, 0);
      const pyPointCount = (content.pythonKnowledge || []).reduce((n, m) => n + m.points.length, 0);
      console.log(
        `[bootstrap] 已灌入 ${content.levels.length} 关 C++、${pointCount} 篇 C++ 讲义、` +
          `${(content.gesp || []).length} 道 GESP C++ 题、` +
          `${(content.pythonLevels || []).length} 关 Python、${pyPointCount} 篇 Python 讲义、` +
          `${(content.pythonGesp || []).length} 道 GESP Python 题（内容有更新）`,
      );
    }
  }

  await tx((client) => ensureBootstrapAdmin(client));

  // 多老师隔离的兜底归属：历史上已经存在的学生/班级没有归属人，
  // 统一挂到最早创建的老师账号（主账号）名下，保证升级后每个人仍有老师能看到。
  // 新注册和批量建号都会显式写 teacher_id，不会再走到这里。
  const orphanStudents = await query(
    `UPDATE users u
        SET teacher_id = t.id
       FROM (SELECT id FROM users WHERE role = 'teacher' ORDER BY id LIMIT 1) t
      WHERE u.role = 'student' AND u.teacher_id IS NULL`,
  );
  const orphanClasses = await query(
    `UPDATE classes c
        SET teacher_id = t.id
       FROM (SELECT id FROM users WHERE role = 'teacher' ORDER BY id LIMIT 1) t
      WHERE c.teacher_id IS NULL`,
  );
  if (orphanStudents.rowCount || orphanClasses.rowCount) {
    console.log(`[bootstrap] 归属兜底：${orphanStudents.rowCount} 名学生、${orphanClasses.rowCount} 个班级挂到主老师账号`);
  }

  return { skipped: false };
}

/**
 * GESP 题库入库。
 * 与主线关卡的区别：不串解锁链（题目之间互不依赖），難度=级别，
 * order_index 从 20000 起，绝不与主线（1~52、1000+ 的关内题）撞号。
 */
async function seedGesp(client, problems) {
  if (!problems.length) return 0;

  // order_index 有唯一约束：先把这批挪成负数，避免换场次时互相顶掉
  const slugs = problems.map((p) => p.slug);
  await client.query("UPDATE levels SET order_index = -id WHERE slug = ANY($1::text[]) AND managed_by = 'seed'", [slugs]);

  let n = 0;
  for (const p of problems) {
    const { rows } = await client.query(
      `INSERT INTO levels (
         slug, order_index, title, section, topic, difficulty,
         statement_md, input_format_md, output_format_md, starter_code, reference_code,
         solution_md, source_name, source_url, track, grade, exam_session,
         display_time_limit_ms, exec_time_limit_ms, memory_limit_mb,
         part_no, unlock_after_level_id, is_published, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'gesp',$15,$16,
                 1000,2000,256,1,NULL,TRUE,now())
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         section = EXCLUDED.section,
         topic = EXCLUDED.topic,
         difficulty = EXCLUDED.difficulty,
         statement_md = EXCLUDED.statement_md,
         input_format_md = EXCLUDED.input_format_md,
         output_format_md = EXCLUDED.output_format_md,
         starter_code = EXCLUDED.starter_code,
         reference_code = EXCLUDED.reference_code,
         solution_md = EXCLUDED.solution_md,
         source_name = EXCLUDED.source_name,
         source_url = EXCLUDED.source_url,
         track = 'gesp',
         grade = EXCLUDED.grade,
         exam_session = EXCLUDED.exam_session,
         part_no = 1,
         unlock_after_level_id = NULL,
         is_published = TRUE,
         updated_at = now()
       WHERE levels.managed_by = 'seed'
       RETURNING id`,
      [
        p.slug, p.orderIndex, p.title, p.section, p.topic, p.difficulty,
        p.statementMd, p.inputFormatMd, p.outputFormatMd, p.starterCode, p.referenceCode,
        p.solutionMd, p.sourceName, p.sourceUrl || null, p.grade, p.session,
      ],
    );
    if (!rows.length) continue;
    const id = rows[0].id;

    await client.query('DELETE FROM test_cases WHERE level_id = $1', [id]);
    for (const [i, tc] of p.testCases.entries()) {
      await client.query(
        `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)`,
        [
          id,
          tc.seq || i + 1,
          tc.name || `测试点${i + 1}`,
          tc.stdin,
          tc.expectedStdout,
          tc.visibility || 'hidden',
          tc.compareMode || 'trimmed',
        ],
      );
    }

    // 三级提示：整体替换。学生看过的级数存在 hint_usage 里，重灌内容不丢。
    await client.query('DELETE FROM level_hints WHERE level_id = $1', [id]);
    for (const hint of p.hints || []) {
      const lv = Number(hint.level);
      if (!(lv >= 1 && lv <= 3) || !hint.contentMd) continue;
      await client.query(
        'INSERT INTO level_hints (level_id, hint_level, content_md) VALUES ($1,$2,$3)',
        [id, lv, String(hint.contentMd)],
      );
    }
    n += 1;
  }
  return n;
}

async function seedPythonLevels(client, pyLevels) {
  if (!pyLevels.length) return 0;

  const repoSlugs = pyLevels.map((x) => x.slug);
  await client.query(
    "UPDATE levels SET order_index = -id WHERE slug = ANY($1::text[]) AND managed_by = 'seed'",
    [repoSlugs],
  );
  await client.query(
    "UPDATE levels SET is_published = FALSE WHERE slug = ANY($1::text[]) AND managed_by = 'seed'",
    [repoSlugs],
  );

  const idBySlug = new Map();
  for (const lv of pyLevels) {
    const { rows } = await client.query(
      `INSERT INTO levels (
         slug, order_index, title, section, topic, difficulty,
         statement_md, input_format_md, output_format_md, starter_code, reference_code,
         solution_md, display_time_limit_ms, exec_time_limit_ms, memory_limit_mb, grade,
         track, subject, problem_type, allowed_languages, managed_by,
         part_no, is_published, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
                 'main','python','oj',ARRAY['python']::text[],'seed',1,TRUE,now())
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         section = EXCLUDED.section,
         topic = EXCLUDED.topic,
         difficulty = EXCLUDED.difficulty,
         statement_md = EXCLUDED.statement_md,
         input_format_md = EXCLUDED.input_format_md,
         output_format_md = EXCLUDED.output_format_md,
         starter_code = EXCLUDED.starter_code,
         reference_code = EXCLUDED.reference_code,
         solution_md = EXCLUDED.solution_md,
         display_time_limit_ms = EXCLUDED.display_time_limit_ms,
         exec_time_limit_ms = EXCLUDED.exec_time_limit_ms,
         memory_limit_mb = EXCLUDED.memory_limit_mb,
         grade = EXCLUDED.grade,
         track = 'main',
         subject = 'python',
         problem_type = 'oj',
         allowed_languages = ARRAY['python']::text[],
         is_published = TRUE,
         updated_at = now()
       WHERE levels.managed_by = 'seed'
       RETURNING id`,
      [
        lv.slug,
        lv.orderIndex,
        lv.title,
        lv.section || '基础',
        lv.topic || lv.section || '基础',
        lv.difficulty || 1,
        lv.statementMd || '',
        lv.inputFormatMd || null,
        lv.outputFormatMd || null,
        lv.starterCode || '# 在这里写你的 Python 代码\n',
        lv.referenceCode || null,
        lv.solutionMd || null,
        lv.displayTimeLimitMs || 1000,
        lv.execTimeLimitMs || 2000,
        lv.memoryLimitMb || 128,
        lv.grade || 1,
      ],
    );
    if (!rows.length) continue;
    idBySlug.set(lv.slug, rows[0].id);
  }

  for (const lv of pyLevels) {
    const id = idBySlug.get(lv.slug);
    if (!id) continue;
    const prevId = lv.unlockAfterSlug ? (idBySlug.get(lv.unlockAfterSlug) || null) : null;
    await client.query(
      'UPDATE levels SET unlock_after_level_id = $1 WHERE id = $2',
      [prevId, id],
    );

    await client.query('DELETE FROM test_cases WHERE level_id = $1', [id]);
    for (const [i, tc] of lv.testCases.entries()) {
      await client.query(
        `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)`,
        [
          id,
          tc.seq || i + 1,
          tc.name || `测试点${i + 1}`,
          tc.stdin,
          tc.expectedStdout,
          tc.visibility || (i < 3 ? 'sample' : 'hidden'),
          tc.compareMode || 'trimmed',
        ],
      );
    }

    await client.query('DELETE FROM level_hints WHERE level_id = $1', [id]);
    for (const hint of lv.hints || []) {
      const levelNo = Number(hint.level);
      if (!(levelNo >= 1 && levelNo <= 3) || !hint.contentMd) continue;
      await client.query(
        'INSERT INTO level_hints (level_id, hint_level, content_md) VALUES ($1,$2,$3)',
        [id, levelNo, String(hint.contentMd)],
      );
    }

    await client.query('DELETE FROM level_resources WHERE level_id = $1', [id]);
    for (const [i, res] of (lv.resources || []).entries()) {
      await client.query(
        'INSERT INTO level_resources (level_id, seq, kind, title, url, note) VALUES ($1,$2,$3,$4,$5,$6)',
        [id, res.seq || i + 1, res.kind || 'article', res.title, res.url, res.note || null],
      );
    }
  }
  return idBySlug.size;
}

async function seedPythonGesp(client, problems) {
  if (!problems.length) return 0;

  const slugs = problems.map((p) => p.slug);
  await client.query(
    "UPDATE levels SET order_index = -id WHERE slug = ANY($1::text[]) AND managed_by = 'seed'",
    [slugs],
  );

  let n = 0;
  for (const p of problems) {
    const { rows } = await client.query(
      `INSERT INTO levels (
         slug, order_index, title, section, topic, difficulty,
         statement_md, input_format_md, output_format_md, starter_code, reference_code,
         solution_md, source_name, source_url, track, subject, problem_type, allowed_languages,
         managed_by, grade, exam_session,
         display_time_limit_ms, exec_time_limit_ms, memory_limit_mb,
         part_no, unlock_after_level_id, is_published, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'gesp','python','oj',ARRAY['python']::text[],
                 'seed',$15,$16,1000,2000,256,1,NULL,TRUE,now())
       ON CONFLICT (slug) DO UPDATE SET
         order_index = EXCLUDED.order_index,
         title = EXCLUDED.title,
         section = EXCLUDED.section,
         topic = EXCLUDED.topic,
         difficulty = EXCLUDED.difficulty,
         statement_md = EXCLUDED.statement_md,
         input_format_md = EXCLUDED.input_format_md,
         output_format_md = EXCLUDED.output_format_md,
         starter_code = EXCLUDED.starter_code,
         reference_code = EXCLUDED.reference_code,
         solution_md = EXCLUDED.solution_md,
         source_name = EXCLUDED.source_name,
         source_url = EXCLUDED.source_url,
         track = 'gesp',
         subject = 'python',
         problem_type = 'oj',
         allowed_languages = ARRAY['python']::text[],
         grade = EXCLUDED.grade,
         exam_session = EXCLUDED.exam_session,
         part_no = 1,
         unlock_after_level_id = NULL,
         is_published = TRUE,
         updated_at = now()
       WHERE levels.managed_by = 'seed'
       RETURNING id`,
      [
        p.slug, p.orderIndex, p.title, p.section, p.topic, p.difficulty,
        p.statementMd, p.inputFormatMd || null, p.outputFormatMd || null,
        p.starterCode || '# 在这里写你的 Python 代码\n', p.referenceCode || null,
        p.solutionMd || '', p.sourceName || `GESP Python ${p.section} 专项练习`,
        p.sourceUrl || null, p.grade, p.session || '2026-python',
      ],
    );
    if (!rows.length) continue;
    const id = rows[0].id;

    await client.query('DELETE FROM test_cases WHERE level_id = $1', [id]);
    for (const [i, tc] of p.testCases.entries()) {
      await client.query(
        `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE)`,
        [
          id,
          tc.seq || i + 1,
          tc.name || `测试点${i + 1}`,
          tc.stdin,
          tc.expectedStdout,
          tc.visibility || (i < 3 ? 'sample' : 'hidden'),
          tc.compareMode || 'trimmed',
        ],
      );
    }

    await client.query('DELETE FROM level_hints WHERE level_id = $1', [id]);
    for (const hint of p.hints || []) {
      const lv = Number(hint.level);
      if (!(lv >= 1 && lv <= 3) || !hint.contentMd) continue;
      await client.query(
        'INSERT INTO level_hints (level_id, hint_level, content_md) VALUES ($1,$2,$3)',
        [id, lv, String(hint.contentMd)],
      );
    }
    n += 1;
  }
  return n;
}

module.exports = { bootstrap, loadContent, getContentError, CONTENT_DIR };
