#!/usr/bin/env node
'use strict';

/**
 * 知识库内容校验脚本
 *
 *   node scripts/knowledge-check.js
 *
 * 扫描 content/knowledge/modules/*.json（不写死文件数量，两个小组各写各的），
 * 检查：
 *   - JSON 是否合法、顶层字段是否齐全
 *   - 模块 slug / orderIndex 是否唯一，points 是否非空
 *   - 每个知识点：storyMd 长度、conceptMd 是否为空、codeSample 是否含头文件、
 *     pitfalls 是否至少一条、relatedLevelSlugs 是否非空且都指向真实关卡
 *   - 知识点 slug / orderIndex 是否全局唯一
 *
 * 全部通过时退出码 0，任何一条不满足退出码 1。
 * 报错统一说明「哪个文件、哪个字段、期望什么」。
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MODULES_DIR = path.join(ROOT, 'content', 'knowledge', 'modules');
const LEVELS_DIR = path.join(ROOT, 'content', 'levels');

const MIN_STORY_LENGTH = 400;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// 知识点只能关联到这些关卡（content/levels/ 下的真实 slug）
/**
 * 允许被知识点引用的关卡 slug —— 直接从 content/levels/ 目录读，
 * 不再硬编码。硬编码版每加一关就要改脚本，多部门并行时必然冲突
 * （上次六个部门同时加关，这里报了 17 处假"关卡不存在"）。
 */
const ALLOWED_LEVEL_SLUGS = (() => {
  const dir = path.join(__dirname, "..", "content", "levels");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")).slug;
      } catch {
        return null;
      }
    })
    .filter(Boolean);
})();

const useColor = !process.env.NO_COLOR;
const paint = (code) => (s) => (useColor ? `\u001b[${code}m${s}\u001b[0m` : s);
const green = paint('32');
const red = paint('31');
const dim = paint('2');

const errors = [];

/** 记录一条错误：文件 + 字段 + 期望 */
function fail(file, field, message) {
  errors.push({ file, field, message });
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isPositiveInt(v) {
  return Number.isInteger(v) && v > 0;
}

function readJsonFile(filePath, label) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    fail(label, '(文件)', `读取失败：${err.message}`);
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    fail(label, '(整个文件)', `不是合法的 JSON：${err.message}`);
    return null;
  }
}

function checkModule(mod, file) {
  if (typeof mod !== 'object' || mod === null || Array.isArray(mod)) {
    fail(file, '(整个文件)', '期望是一个 JSON 对象 { slug, orderIndex, title, summary, points }');
    return false;
  }

  for (const field of ['title', 'summary']) {
    if (!isNonEmptyString(mod[field])) {
      fail(file, field, '必填字段缺失或为空，期望一段实际内容');
    }
  }

  if (!isNonEmptyString(mod.slug)) {
    fail(file, 'slug', '必填字段缺失或为空，期望形如 first-program 的模块标识');
  } else if (!SLUG_RE.test(mod.slug)) {
    fail(file, 'slug', `格式不合法：${mod.slug}；期望只含小写字母、数字和中划线`);
  }

  if (!isPositiveInt(mod.orderIndex)) {
    fail(file, 'orderIndex', `期望正整数（模块顺序，从 1 开始），实际是 ${JSON.stringify(mod.orderIndex)}`);
  }

  if (!Array.isArray(mod.points)) {
    fail(file, 'points', '期望是数组，且至少有 1 个知识点');
    return false;
  }
  if (mod.points.length === 0) {
    fail(file, 'points', '知识点数组为空，期望至少 1 个知识点');
    return false;
  }
  return true;
}

function checkPoint(pt, file, where) {
  if (typeof pt !== 'object' || pt === null || Array.isArray(pt)) {
    fail(file, where, '期望是知识点对象 { slug, orderIndex, title, hook, storyMd, ... }');
    return;
  }

  // ---- 标识与顺序 ----
  if (!isNonEmptyString(pt.slug)) {
    fail(file, `${where}.slug`, '必填字段缺失或为空，期望形如 zero-index 的知识点标识');
  } else if (!SLUG_RE.test(pt.slug)) {
    fail(file, `${where}.slug`, `格式不合法：${pt.slug}；期望只含小写字母、数字和中划线`);
  }

  if (!isPositiveInt(pt.orderIndex)) {
    fail(file, `${where}.orderIndex`, `期望正整数（全库唯一），实际是 ${JSON.stringify(pt.orderIndex)}`);
  }

  // ---- 文案字段 ----
  if (!isNonEmptyString(pt.title)) {
    fail(file, `${where}.title`, '期望非空字符串（知识点标题）');
  }
  if (!isNonEmptyString(pt.hook)) {
    fail(file, `${where}.hook`, '期望非空字符串（一句话引入，不能空着）');
  }

  // ---- 故事 ----
  if (!isNonEmptyString(pt.storyMd)) {
    fail(file, `${where}.storyMd`, '期望非空字符串（故事正文）');
  } else if (pt.storyMd.trim().length < MIN_STORY_LENGTH) {
    fail(
      file,
      `${where}.storyMd`,
      `故事太短：现在 ${pt.storyMd.trim().length} 字，期望至少 ${MIN_STORY_LENGTH} 字（情境→问题→推进→转折→总结）`,
    );
  }

  // ---- 概念 ----
  if (!isNonEmptyString(pt.conceptMd)) {
    fail(file, `${where}.conceptMd`, '期望非空字符串（严谨的概念定义），不能只有故事没有定义');
  }

  // ---- 代码 ----
  if (!isNonEmptyString(pt.codeSample)) {
    fail(file, `${where}.codeSample`, '期望非空字符串（可编译的完整程序）');
  } else {
    if (!pt.codeSample.includes('#include')) {
      fail(file, `${where}.codeSample`, '缺少 #include 头文件，学生直接复制会编译不过');
    }
    if (!/int\s+main\s*\(/.test(pt.codeSample)) {
      fail(file, `${where}.codeSample`, '缺少 int main() 函数，期望是一个完整可运行的程序');
    }
  }

  // ---- 易错点 ----
  if (!Array.isArray(pt.pitfalls)) {
    fail(file, `${where}.pitfalls`, '期望是字符串数组，至少 1 条');
  } else if (pt.pitfalls.length === 0) {
    fail(file, `${where}.pitfalls`, '至少写 1 条真实易错点，不能为空数组');
  } else {
    for (const [i, item] of pt.pitfalls.entries()) {
      if (!isNonEmptyString(item)) {
        fail(file, `${where}.pitfalls[${i}]`, '期望非空字符串，不能拿空字符串占位');
      }
    }
  }

  // ---- 关联关卡 ----
  if (!Array.isArray(pt.relatedLevelSlugs) || pt.relatedLevelSlugs.length === 0) {
    fail(file, `${where}.relatedLevelSlugs`, '期望非空数组，至少关联 1 个关卡');
  } else {
    for (const [i, slug] of pt.relatedLevelSlugs.entries()) {
      if (!isNonEmptyString(slug)) {
        fail(file, `${where}.relatedLevelSlugs[${i}]`, '期望关卡 slug 字符串');
      } else if (!ALLOWED_LEVEL_SLUGS.includes(slug)) {
        fail(
          file,
          `${where}.relatedLevelSlugs[${i}]`,
          `关卡 "${slug}" 不存在；只能从这 ${ALLOWED_LEVEL_SLUGS.length} 个里选：${ALLOWED_LEVEL_SLUGS.join(', ')}`,
        );
      }
    }
  }

  // ---- 预计时长 ----
  if (!isPositiveInt(pt.estimatedMinutes)) {
    fail(file, `${where}.estimatedMinutes`, `期望正整数（分钟），实际是 ${JSON.stringify(pt.estimatedMinutes)}`);
  }
}

function main() {
  console.log(dim('正在校验 content/knowledge/modules/ 下的知识库内容…'));
  console.log('');

  if (!fs.existsSync(MODULES_DIR)) {
    console.log(red('✗ 校验失败'));
    console.log(`  ${MODULES_DIR} 不存在，期望存放 01-xxx.json 这类模块文件`);
    process.exit(1);
  }

  const fileNames = fs
    .readdirSync(MODULES_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort();

  if (fileNames.length === 0) {
    console.log(red('✗ 校验失败'));
    console.log('  content/knowledge/modules/ 下没有任何 .json 文件，无法校验');
    process.exit(1);
  }

  const modules = [];
  let pointCount = 0;

  for (const fileName of fileNames) {
    const label = `content/knowledge/modules/${fileName}`;
    const mod = readJsonFile(path.join(MODULES_DIR, fileName), label);
    if (!mod) continue;

    const before = errors.length;
    const ok = checkModule(mod, label);
    if (!ok) {
      console.log(`  ${red('✗')} ${fileName} ${red(`发现 ${errors.length - before} 处问题`)}`);
      continue;
    }

    for (const [i, pt] of mod.points.entries()) {
      checkPoint(pt, label, `points[${i}]`);
    }
    pointCount += Array.isArray(mod.points) ? mod.points.length : 0;

    modules.push({ fileName, mod });
    const passed = errors.length === before;
    const name = `${(mod.slug || fileName).padEnd(16, ' ')}`;
    if (passed) {
      console.log(`  ${green('✓')} ${name} ${dim(`${mod.points.length} 个知识点  ${mod.title || ''}`)}`);
    } else {
      console.log(`  ${red('✗')} ${name} ${red(`发现 ${errors.length - before} 处问题`)}`);
    }
  }

  // ---------- 模块级唯一性 ----------
  const moduleSlugs = new Map();
  const moduleIndexes = new Map();
  for (const { fileName, mod } of modules) {
    if (isNonEmptyString(mod.slug)) {
      if (moduleSlugs.has(mod.slug)) {
        fail(`content/knowledge/modules/${fileName}`, 'slug', `与 ${moduleSlugs.get(mod.slug)} 的模块 slug 重复（${mod.slug}）`);
      } else {
        moduleSlugs.set(mod.slug, fileName);
      }
    }
    if (Number.isInteger(mod.orderIndex)) {
      if (moduleIndexes.has(mod.orderIndex)) {
        fail(
          `content/knowledge/modules/${fileName}`,
          'orderIndex',
          `与 ${moduleIndexes.get(mod.orderIndex)} 的模块 orderIndex 重复（${mod.orderIndex}）`,
        );
      } else {
        moduleIndexes.set(mod.orderIndex, fileName);
      }
    }
  }

  // ---------- 知识点级唯一性 ----------
  // slug 是全库唯一（对应 knowledge_points.slug 的 UNIQUE）；
  // orderIndex 只在模块内唯一（对应 UNIQUE (module_id, order_index)），
  // 每个模块都从自己的一条主线开始编号。
  const pointSlugs = new Map();
  for (const { fileName, mod } of modules) {
    const indexesInModule = new Map();
    for (const [i, pt] of mod.points.entries()) {
      if (!pt || typeof pt !== 'object') continue;
      const where = `points[${i}]`;
      if (isNonEmptyString(pt.slug)) {
        if (pointSlugs.has(pt.slug)) {
          fail(
            `content/knowledge/modules/${fileName}`,
            `${where}.slug`,
            `知识点 slug 重复（${pt.slug}），已在 ${pointSlugs.get(pt.slug)} 出现过，必须全库唯一`,
          );
        } else {
          pointSlugs.set(pt.slug, fileName);
        }
      }
      if (Number.isInteger(pt.orderIndex)) {
        if (indexesInModule.has(pt.orderIndex)) {
          fail(
            `content/knowledge/modules/${fileName}`,
            `${where}.orderIndex`,
            `同一模块内知识点 orderIndex 重复（${pt.orderIndex}），已在 points[${indexesInModule.get(pt.orderIndex)}] 出现过`,
          );
        } else {
          indexesInModule.set(pt.orderIndex, i);
        }
      }
    }
  }

  // ---------- 提示：关联关卡文件是否真实存在 ----------
  if (fs.existsSync(LEVELS_DIR)) {
    const realSlugs = new Set();
    for (const name of fs.readdirSync(LEVELS_DIR)) {
      if (!name.endsWith('.json')) continue;
      const lv = readJsonFile(path.join(LEVELS_DIR, name), `content/levels/${name}`);
      if (lv && isNonEmptyString(lv.slug)) realSlugs.add(lv.slug);
    }
    for (const slug of ALLOWED_LEVEL_SLUGS) {
      if (realSlugs.size > 0 && !realSlugs.has(slug)) {
        fail('content/levels/', slug, '允许列表里的这个关卡在 content/levels/ 下找不到对应文件');
      }
    }
  }

  reportAndExit(modules.length, pointCount);
}

function reportAndExit(moduleCount = 0, pointCount = 0) {
  console.log('');
  if (errors.length === 0) {
    console.log(green(`✓ 知识库校验通过：${moduleCount} 个模块，${pointCount} 个知识点`));
    process.exit(0);
  }

  console.log(red(`✗ 校验失败，共 ${errors.length} 处问题：`));
  console.log('');
  for (const err of errors) {
    console.log(`  ${red('•')} ${err.file}  →  ${err.field}`);
    console.log(`      ${err.message}`);
  }
  console.log('');
  console.log(red('请修正以上问题后重新运行 node scripts/knowledge-check.js'));
  process.exit(1);
}

main();
