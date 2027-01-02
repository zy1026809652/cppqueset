'use strict';

/**
 * 【教师后台部 · ops】粘贴导入关卡
 *
 *   POST /admin/import-level  { text } -> { slug, title, testCount }
 *                                   或 400 { error: { line, message } }
 *
 * 老师完全不懂代码，所以这里的原则是：
 *   1. 格式宽松 —— 全角冒号、多余空格、`→` 代替 `->` 都认
 *   2. 报错必须说人话 —— 第几行、哪个段落、期望长什么样
 *   3. 解析失败绝不碰线上内容 —— 全部校验通过后才在一个事务里落库
 *
 * 段落格式（顺序随意，缺「标题 / 描述 / 样例 / 测试」会报错）：
 *
 *   标题: 循环：1 到 n 的和
 *   知识点: 循环
 *   描述:
 *   输入一个整数 n，求 1 到 n 的和。
 *   输入格式:
 *   一行一个整数 n（1 ≤ n ≤ 1000000）
 *   输出格式:
 *   一行一个整数
 *   样例:
 *   10 -> 55
 *   1 -> 1
 *   测试:
 *   100 -> 5050
 *   1000000 -> 500000500000
 *
 * 多行输入用 \n 表示换行，例如：3\n1 2 3 -> 6
 */

const express = require('express');

const { requireTeacher } = require('../middleware/auth');
const { tx, query } = require('../db/pool');

const router = express.Router();

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use('/admin', requireTeacher);

const MAX_TEXT_BYTES = 200 * 1024;
const MAX_SAMPLES = 20;
const MAX_TESTS = 40;
const MAX_IO_CHARS = 20000;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

// 段落别名。老师记不住「描述」还是「题目描述」，两个都收。
const SECTION_ALIASES = [
  ['title', ['标题', '题目', '名称', '题名']],
  ['topic', ['知识点', '分类', '主题', '标签']],
  ['section', ['模块', '章节', '大类']],
  ['difficulty', ['难度']],
  ['slug', ['标识', 'slug', '英文标识']],
  ['statement', ['描述', '题目描述', '题面', '题目内容']],
  ['inputFormat', ['输入格式', '输入说明']],
  ['outputFormat', ['输出格式', '输出说明']],
  ['hint', ['提示', '思路', '小提示', '提示语']],
  ['samples', ['样例', '示例', '样例输入输出']],
  ['tests', ['测试', '测试点', '测试数据', '评测数据']],
];

const SECTION_LABEL = {
  title: '标题',
  topic: '知识点',
  section: '模块',
  difficulty: '难度',
  slug: '标识',
  statement: '描述',
  inputFormat: '输入格式',
  outputFormat: '输出格式',
  hint: '提示',
  samples: '样例',
  tests: '测试',
};

const ALIAS_MAP = new Map();
for (const [key, aliases] of SECTION_ALIASES) {
  for (const alias of aliases) ALIAS_MAP.set(alias, key);
}

class ParseError extends Error {
  constructor(line, message) {
    super(message);
    this.line = line;
  }
}

function fail(line, message) {
  throw new ParseError(line, message);
}

// 数据行的分隔符：-> --> → => 全角都认，老师从别处复制过来什么样都能吃
const CASE_SPLIT = /^(.*?)\s*(?:--+>|->|→|=>|＝>|＝＞)\s*(.*)$/;

function unescapeIo(value) {
  return value.replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

function normalizeIo(value) {
  const text = unescapeIo(value).replace(/\s+$/, '');
  if (text === '') return '';
  return text.endsWith('\n') ? text : `${text}\n`;
}

/**
 * 纯函数：把一段文本解析成关卡对象。
 * 不碰数据库，方便单独自测（scripts/smoke-test.js 里也用它做离线用例）。
 */
function parseImportText(raw) {
  const source = String(raw || '').replace(/\r\n?/g, '\n');
  const lines = source.split('\n');

  const buckets = new Map(); // key -> { headerLine, body: [{ no, text }] }
  let current = null;

  for (let i = 0; i < lines.length; i += 1) {
    const no = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // 表格里常见的分隔线，直接忽略，不当成内容
    if (/^-{3,}$/.test(trimmed)) continue;

    const header = /^([^:：]{1,10})\s*[:：]\s*(.*)$/.exec(trimmed);
    if (header) {
      const key = ALIAS_MAP.get(header[1].replace(/\s+/g, ''));
      if (key) {
        if (buckets.has(key)) {
          fail(no, `第 ${no} 行：「${SECTION_LABEL[key]}」写了两次，请只保留一段`);
        }
        current = { key, headerLine: no, body: [] };
        buckets.set(key, current);
        if (header[2].trim()) current.body.push({ no, text: header[2] });
        continue;
      }
    }

    if (!current) {
      if (!trimmed) continue;
      fail(
        no,
        `第 ${no} 行读不懂：「${trimmed.slice(0, 20)}」不是段落名。每段都要以「标题:」「描述:」这样的名字开头，第一行请写「标题: 你的题目名」`,
      );
    }

    current.body.push({ no, text: rawLine });
  }

  function body(key) {
    const bucket = buckets.get(key);
    if (!bucket) return null;
    return bucket.body.map((l) => l.text).join('\n').trim();
  }

  // 段落缺失时，指向文本末尾：老师要补的那一段就写在那里，
  // 指到第 1 行只会让他盯着标题看半天。
  const LAST_LINE = Math.max(1, lines.length);

  function requireBody(key, howTo) {
    const bucket = buckets.get(key);
    if (!bucket) {
      fail(LAST_LINE, `缺少「${SECTION_LABEL[key]}:」这一段。${howTo}`);
    }
    const value = body(key);
    if (!value) {
      fail(bucket.headerLine, `第 ${bucket.headerLine} 行的「${SECTION_LABEL[key]}」是空的，后面要跟实际内容`);
    }
    return value;
  }

  // 行号一律带上，前端会把它们排成一张「第几行错了」的清单
  const title = requireBody('title', '例如第一行写：标题: 循环：1 到 n 的和');
  if ([...title].length > 120) fail(buckets.get('title').headerLine, '标题太长了，最多 120 个字');

  const statement = requireBody('statement', '在「描述:」后面写题目要求，可以分多段');

  const topic = body('topic') || '自建';
  const section = body('section') || '自建';
  if ([...topic].length > 32) fail(buckets.get('topic').headerLine, '知识点最多 32 个字');
  if ([...section].length > 32) fail(buckets.get('section').headerLine, '模块最多 32 个字');

  let difficulty = 1;
  const difficultyRaw = body('difficulty');
  if (difficultyRaw) {
    const n = Number.parseInt(difficultyRaw, 10);
    if (!Number.isInteger(n) || n < 1 || n > 5) {
      fail(buckets.get('difficulty').headerLine, '难度请填 1 到 5 的数字，1 最简单');
    }
    difficulty = n;
  }

  let slug = body('slug') || null;
  if (slug) {
    slug = slug.toLowerCase().replace(/\s+/g, '-');
    if (!SLUG_RE.test(slug)) {
      fail(
        buckets.get('slug').headerLine,
        '标识只能用小写字母、数字和中划线，例如 io-ab；不写这一行也可以，系统会自动编号',
      );
    }
  }

  function parseCases(key, limit, kindLabel) {
    const bucket = buckets.get(key);
    if (!bucket) {
      fail(LAST_LINE, `缺少「${SECTION_LABEL[key]}:」这一段。至少要给 1 组，写法是「输入 -> 输出」，一行一组`);
    }

    const rows = bucket.body.filter((l) => l.text.trim() !== '');
    if (rows.length === 0) {
      fail(
        bucket.headerLine,
        `第 ${bucket.headerLine} 行的「${SECTION_LABEL[key]}」是空的，至少要写 1 组「输入 -> 输出」`,
      );
    }
    if (rows.length > limit) {
      fail(rows[limit].no, `「${SECTION_LABEL[key]}」最多 ${limit} 组，这一行是第 ${limit + 1} 组`);
    }

    return rows.map((row, i) => {
      const m = CASE_SPLIT.exec(row.text.trim());
      if (!m) {
        fail(
          row.no,
          `第 ${row.no} 行的「${SECTION_LABEL[key]}」段落里找不到 "->"，格式应该是 "输入 -> 输出"，例如 "10 -> 55"`,
        );
      }
      const stdin = normalizeIo(m[1]);
      const expected = normalizeIo(m[2]);
      if (!expected) {
        fail(row.no, `第 ${row.no} 行的输出是空的，箭头右边要写程序应该输出什么，例如 "10 -> 55"`);
      }
      if (stdin.length > MAX_IO_CHARS || expected.length > MAX_IO_CHARS) {
        fail(row.no, `第 ${row.no} 行的内容太长了，单行输入输出不能超过 ${MAX_IO_CHARS} 个字符`);
      }
      // 名称按组内顺序编号（样例1、测试1），不用源文件行号——行号会跳，学生看不懂
      return { stdin, expectedStdout: expected, name: `${kindLabel}${i + 1}` };
    });
  }

  // 提示是选填段：没有这一段时 body('hint') 返回 null，别直接 trim 崩掉
  const hintRaw = (body('hint') || '').trim();
  if ([...hintRaw].length > 200) {
    fail(buckets.get('hint').headerLine, '提示最多 200 个字，只写方向，不写答案');
  }

  const sampleRows = parseCases('samples', MAX_SAMPLES, '样例');
  const testRows = parseCases('tests', MAX_TESTS, '测试');

  return {
    title,
    statement,
    topic,
    section,
    difficulty,
    slug,
    samples: sampleRows,
    tests: testRows,
    inputFormat: body('inputFormat') || null,
    outputFormat: body('outputFormat') || null,
    hint: hintRaw || null,
    totalTests: sampleRows.length + testRows.length,
  };
}

router.post('/admin/import-level', wrap(async (req, res) => {
  const body = req.body || {};
  const raw = typeof body.text === 'string' ? body.text : '';

  if (!raw.trim()) {
    return res.status(400).json({
      error: { line: 1, message: '第 1 行：粘贴的内容是空的，请先按格式写好再来' },
    });
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_TEXT_BYTES) {
    return res.status(400).json({
      error: { line: 1, message: '粘贴的内容太长了（超过 200KB），可能多粘了别的东西' },
    });
  }

  let parsed;
  try {
    parsed = parseImportText(raw);
  } catch (err) {
    if (err instanceof ParseError) {
      // 格式错就是 400 + 精确行号：前端会把 message 原样显示给老师
      return res.status(400).json({ error: { code: 'IMPORT_PARSE_ERROR', line: err.line, message: err.message } });
    }
    throw err;
  }

  const { rows: tail } = await query(
    "SELECT id, order_index FROM levels WHERE track = 'main' AND subject = 'cpp' ORDER BY order_index DESC LIMIT 1",
  );
  const orderIndex = tail.length ? tail[0].order_index + 1 : 1;
  const unlockAfterId = tail.length ? tail[0].id : null;

  // 自动生成 slug：level-16 这种。老师不想管英文标识，也不该让他管。
  let slug = parsed.slug;
  if (!slug) {
    const base = `level-${orderIndex}`;
    const { rows } = await query('SELECT slug FROM levels WHERE slug = $1 OR slug LIKE $2', [
      base,
      `${base}-%`,
    ]);
    if (rows.length === 0) {
      slug = base;
    } else {
      const taken = new Set(rows.map((r) => r.slug));
      let n = 2;
      while (taken.has(`${base}-${n}`)) n += 1;
      slug = `${base}-${n}`;
    }
  } else {
    const { rows } = await query('SELECT 1 FROM levels WHERE slug = $1', [slug]);
    if (rows.length) {
      return res.status(400).json({
        error: {
          line: 1,
          message: `「标识: ${slug}」已经被另一关用了，换一个（比如 ${slug}-2），或者删掉「标识:」这一行让系统自动编号`,
        },
      });
    }
  }

  // 全部校验通过才动库；事务里任何一步失败都回滚，绝不会留下半道题
  let levelId;
  try {
    levelId = await tx(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO levels (
           slug, order_index, title, section, topic, difficulty,
           statement_md, input_format_md, output_format_md, starter_code,
           display_time_limit_ms, exec_time_limit_ms, memory_limit_mb,
           unlock_after_level_id, is_published
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,TRUE)
         RETURNING id`,
        [
          slug,
          orderIndex,
          parsed.title,
          parsed.section,
          parsed.topic,
          parsed.difficulty,
          parsed.statement,
          parsed.inputFormat,
          parsed.outputFormat,
          '#include <iostream>\nusing namespace std;\n\nint main() {\n    \n    return 0;\n}\n',
          1000,
          2000,
          128,
          unlockAfterId,
        ],
      );
      const id = rows[0].id;

      if (parsed.hint) {
        await client.query(
          `INSERT INTO level_hints (level_id, hint_level, content_md)
           VALUES ($1, 1, $2)
           ON CONFLICT (level_id, hint_level) DO UPDATE SET content_md = EXCLUDED.content_md`,
          [id, parsed.hint],
        );
      }

      let seq = 1;
      for (const c of parsed.samples) {
        await client.query(
          `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
           VALUES ($1,$2,$3,$4,$5,'sample','trimmed',TRUE)`,
          [id, seq, c.name, c.stdin, c.expectedStdout],
        );
        seq += 1;
      }
      // 最后一组测试点默认标 hidden：老师手写的期望输出就是标准答案，
      // 全标 public 的话学生按 F12 看一眼就能 cout 死，这题就白出了。
      // 只剩一组时不敢藏（藏了他就完全看不到自己错在哪），保持公开。
      const hideLast = parsed.tests.length >= 2;
      for (let i = 0; i < parsed.tests.length; i += 1) {
        const c = parsed.tests[i];
        const visibility = hideLast && i === parsed.tests.length - 1 ? 'hidden' : 'public';
        await client.query(
          `INSERT INTO test_cases (level_id, seq, name, stdin, expected_stdout, visibility, compare_mode, is_enabled)
           VALUES ($1,$2,$3,$4,$5,$6,'trimmed',TRUE)`,
          [id, seq, c.name, c.stdin, c.expectedStdout, visibility],
        );
        seq += 1;
      }

      return id;
    });
  } catch (err) {
    // 23505 = 唯一约束撞了：多半是老师连点两次，或另一台电脑同时导入了同一道题
    if (err.code === '23505') {
      return res.status(400).json({
        error: {
          line: 1,
          message: '这一关刚刚被另一次导入占用了（可能是连点了两次「导入」）。刷新页面看看关卡列表，还没加进去就再点一次。',
        },
      });
    }
    throw err;
  }

  res.status(201).json({
    id: levelId,
    slug,
    title: parsed.title,
    orderIndex,
    testCount: parsed.totalTests,
    sampleCount: parsed.samples.length,
    hintCount: parsed.hint ? 1 : 0,
  });
}));

module.exports = router;
module.exports.parseImportText = parseImportText;
module.exports.ParseError = ParseError;
