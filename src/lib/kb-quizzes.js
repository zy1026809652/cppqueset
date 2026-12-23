'use strict';

/**
 * kb-quizzes.js —— 读取与索引知识库选择题库（content/knowledge/quizzes.json）
 */

const fs = require('node:fs');
const path = require('node:path');

const QUIZ_FILE = path.resolve(__dirname, '../../content/knowledge/quizzes.json');

let cache = null;

function load() {
  if (cache) return cache;
  const raw = JSON.parse(fs.readFileSync(QUIZ_FILE, 'utf8'));
  const byId = new Map();
  const catalog = Array.isArray(raw.catalog) ? raw.catalog : [];
  for (const mod of catalog) {
    for (const pt of mod.points || []) {
      for (const q of pt.quizzes || []) {
        byId.set(q.id, q);
      }
    }
  }
  cache = {
    pointCount: raw.pointCount || 0,
    quizCount: raw.quizCount || byId.size,
    catalog,
    byId,
  };
  return cache;
}

function getCatalog() {
  return load().catalog;
}

function getById(id) {
  return load().byId.get(String(id || '')) || null;
}

function getByIds(ids, { includeAnswer = false } = {}) {
  if (!Array.isArray(ids) || !ids.length) return [];
  const { byId } = load();
  const out = [];
  const seen = new Set();
  for (const raw of ids) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const q = byId.get(id);
    if (!q) continue;
    if (includeAnswer) {
      out.push(q);
    } else {
      out.push({
        id: q.id,
        moduleSlug: q.moduleSlug,
        moduleTitle: q.moduleTitle,
        pointSlug: q.pointSlug,
        pointTitle: q.pointTitle,
        question: q.question,
        options: q.options,
      });
    }
  }
  return out;
}

module.exports = { getCatalog, getById, getByIds };
