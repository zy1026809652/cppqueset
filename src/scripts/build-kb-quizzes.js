'use strict';

/**
 * 为知识库的每一个知识点生成 5 道高质量、互不重复的多选/单选题（共 131 × 5 = 655 题），
 * 输出到 content/knowledge/quizzes.json。
 *
 * 运行方式：node src/scripts/build-kb-quizzes.js
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MODULES_DIR = path.resolve(__dirname, '../../content/knowledge/modules');
const OUT_FILE = path.resolve(__dirname, '../../content/knowledge/quizzes.json');

function cleanText(s) {
  return String(s || '')
    .replace(/\r\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripMdMarkers(s) {
  return cleanText(s)
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^[-*]\s+/, '')
    .trim();
}

function extractConceptBullets(conceptMd, hook) {
  const lines = String(conceptMd || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .map((l) => stripMdMarkers(l.slice(2)))
    .filter((l) => l.length >= 8 && l.length <= 140);
  if (!lines.length && hook) lines.push(stripMdMarkers(hook));
  return lines;
}

function cleanPitfallClaim(raw) {
  // 把「以为…… —— 其实……」「……，结果……」转成简洁明确的错因描述
  let s = stripMdMarkers(raw);
  const dashIdx = s.indexOf('——');
  if (dashIdx > 6) s = s.slice(0, dashIdx).trim();
  s = s.replace(/^以为/, '').replace(/^误以为/, '').trim();
  return s.slice(0, 110);
}

function deterministicShuffle(items, seedStr) {
  const arr = items.slice();
  const h = crypto.createHash('sha256').update(seedStr).digest();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = h[i % h.length] % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function makeUniqueOptions(correctText, candDistractors, fallbackPool, seedStr) {
  const cleanCorrect = stripMdMarkers(correctText).slice(0, 120);
  const seen = new Set([cleanCorrect]);
  const distractors = [];

  for (const d of [...candDistractors, ...fallbackPool]) {
    const c = stripMdMarkers(d).slice(0, 120);
    if (!c || c.length < 6 || seen.has(c)) continue;
    seen.add(c);
    distractors.push(c);
    if (distractors.length === 3) break;
  }

  while (distractors.length < 3) {
    const filler = `在「${seedStr}」场景中忽略边界条件与类型范围直接提交`;
    if (!seen.has(filler)) {
      seen.add(filler);
      distractors.push(filler);
    } else {
      distractors.push(`以上说法均不适用于本知识点 (${distractors.length + 1})`);
    }
  }

  const tagged = [
    { text: cleanCorrect, ok: true },
    ...distractors.map((t) => ({ text: t, ok: false })),
  ];
  const shuffled = deterministicShuffle(tagged, seedStr);
  return {
    options: shuffled.map((x) => x.text),
    answer: shuffled.findIndex((x) => x.ok),
  };
}

function main() {
  const files = fs.readdirSync(MODULES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const modules = files.map((f) => JSON.parse(fs.readFileSync(path.join(MODULES_DIR, f), 'utf8')));

  const allPoints = [];
  for (const mod of modules) {
    for (const pt of mod.points || []) {
      allPoints.push({
        moduleSlug: mod.slug,
        moduleTitle: mod.title,
        point: pt,
        concepts: extractConceptBullets(pt.conceptMd, pt.hook),
        notes: (pt.notes || []).map(stripMdMarkers).filter((x) => x.length >= 6),
        pitfalls: (pt.pitfalls || []).map(stripMdMarkers).filter((x) => x.length >= 6),
      });
    }
  }

  const quizzes = [];
  const catalog = [];

  for (let idx = 0; idx < allPoints.length; idx += 1) {
    const entry = allPoints[idx];
    const { moduleSlug, moduleTitle, point, concepts, notes, pitfalls } = entry;
    const otherEntries = allPoints.filter((_, j) => j !== idx);

    // 跨知识点备选干扰项池
    const foreignConcepts = [];
    const foreignNotes = [];
    const foreignPitfalls = [];
    for (let step = 1; step <= 8; step += 1) {
      const other = otherEntries[(idx * 7 + step * 13) % otherEntries.length];
      if (other) {
        if (other.concepts[0]) foreignConcepts.push(other.concepts[0]);
        if (other.notes[step % Math.max(1, other.notes.length)]) {
          foreignNotes.push(other.notes[step % Math.max(1, other.notes.length)]);
        }
        if (other.pitfalls[0]) foreignPitfalls.push(other.pitfalls[0]);
      }
    }

    const pTitle = point.title;
    const pHook = stripMdMarkers(point.hook || concepts[0] || pTitle);
    const rules = [...notes, ...concepts];
    const wrongs = pitfalls.map(cleanPitfallClaim);

    const pointQuestions = [];

    // Q1：核心概念精准辨析（选出准确描述本知识点核心概念的一项）
    {
      const id = `${point.slug}-q1`;
      const correct = concepts[0] || notes[0] || pHook;
      const dist = [
        ...(wrongs[0] ? [wrongs[0]] : []),
        ...foreignConcepts.slice(0, 4),
      ];
      const built = makeUniqueOptions(correct, dist, foreignNotes, id);
      pointQuestions.push({
        id,
        moduleSlug,
        moduleTitle,
        pointSlug: point.slug,
        pointTitle: pTitle,
        question: `关于知识库《${pTitle}》，下列对其核心概念的表述中哪一项是正确的？`,
        options: built.options,
        answer: built.answer,
        explanation: `核心要点：${correct}`,
      });
    }

    // Q2：常见踩坑排错（识别第 1 个常见错误）
    {
      const id = `${point.slug}-q2`;
      const correct = pitfalls[0] || '忽略边界检查、变量未初始化或类型溢出直接输出';
      const dist = rules.slice(0, 5);
      const built = makeUniqueOptions(correct, dist, foreignNotes, id);
      pointQuestions.push({
        id,
        moduleSlug,
        moduleTitle,
        pointSlug: point.slug,
        pointTitle: pTitle,
        question: `在运用「${pTitle}」解题时，以下哪一项是最需要警惕的典型错误做法？`,
        options: built.options,
        answer: built.answer,
        explanation: `易错原因：${correct}`,
      });
    }

    // Q3：考场实战规则选择（选出正确规则 notes[1] or notes[0]）
    {
      const id = `${point.slug}-q3`;
      const correct = rules[1] || rules[0] || pHook;
      const dist = [
        ...wrongs.slice(0, 3),
        ...foreignPitfalls.slice(0, 4),
      ];
      const built = makeUniqueOptions(correct, dist, foreignNotes, id);
      pointQuestions.push({
        id,
        moduleSlug,
        moduleTitle,
        pointSlug: point.slug,
        pointTitle: pTitle,
        question: `编写涉及「${pTitle}」的 C++ 代码时，遵循以下哪条实战规则最稳妥？`,
        options: built.options,
        answer: built.answer,
        explanation: `规范建议：${correct}`,
      });
    }

    // Q4：第二个易错点 / 边界检查
    {
      const id = `${point.slug}-q4`;
      const correct = pitfalls[1] || pitfalls[2] || pitfalls[0] || '直接套用模板而不核对输入边界和数据类型范围';
      const dist = rules.slice(2, 7).length >= 3 ? rules.slice(2, 7) : rules.slice(0, 5);
      const built = makeUniqueOptions(correct, dist, foreignNotes, id);
      pointQuestions.push({
        id,
        moduleSlug,
        moduleTitle,
        pointSlug: point.slug,
        pointTitle: pTitle,
        question: `下列关于「${pTitle}」的写法或理解中，哪一项最容易在评测时出现 WA/CE/RE 等错误？`,
        options: built.options,
        answer: built.answer,
        explanation: `避坑提示：${correct}`,
      });
    }

    // Q5：综合要点 / 记忆口诀检验
    {
      const id = `${point.slug}-q5`;
      const correct = (point.hook && stripMdMarkers(point.hook) !== stripMdMarkers(concepts[0] || ''))
        ? stripMdMarkers(point.hook)
        : (rules[4] || rules[2] || rules[0]);
      const dist = [
        ...(pitfalls[2] ? [cleanPitfallClaim(pitfalls[2])] : []),
        ...foreignConcepts.slice(2, 6),
        ...foreignPitfalls.slice(0, 3),
      ];
      const built = makeUniqueOptions(correct, dist, foreignNotes, id);
      pointQuestions.push({
        id,
        moduleSlug,
        moduleTitle,
        pointSlug: point.slug,
        pointTitle: pTitle,
        question: `学完「${pTitle}」后，以下哪句总结最契合本节想传达的核心思维？`,
        options: built.options,
        answer: built.answer,
        explanation: `本节精要：${correct}`,
      });
    }

    if (pointQuestions.length !== 5) {
      throw new Error(`Expected 5 questions for ${point.slug}, got ${pointQuestions.length}`);
    }
    for (const q of pointQuestions) {
      if (!Array.isArray(q.options) || q.options.length !== 4 || q.answer < 0 || q.answer > 3) {
        throw new Error(`Invalid question generated: ${q.id}`);
      }
      quizzes.push(q);
    }

    let modCat = catalog.find((m) => m.moduleSlug === moduleSlug);
    if (!modCat) {
      modCat = { moduleSlug, moduleTitle, orderIndex: modOrder(modules, moduleSlug), points: [] };
      catalog.push(modCat);
    }
    modCat.points.push({
      pointSlug: point.slug,
      pointTitle: pTitle,
      orderIndex: point.orderIndex,
      estimatedMinutes: point.estimatedMinutes || 5,
      quizzes: pointQuestions,
    });
  }

  fs.writeFileSync(
    OUT_FILE,
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      pointCount: allPoints.length,
      quizCount: quizzes.length,
      catalog,
    }, null, 2),
    'utf8',
  );
  console.log(`Generated ${quizzes.length} quizzes across ${allPoints.length} knowledge points -> ${OUT_FILE}`);
}

function modOrder(modules, slug) {
  const m = modules.find((x) => x.slug === slug);
  return m ? m.orderIndex : 999;
}

main();
