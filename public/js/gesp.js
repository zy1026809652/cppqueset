/**
 * gesp.js —— 考级刷题（GESP 1~8 级）
 *
 * 为什么不复用主线的 buildMapSVG：
 *   那套地图把「九章」写死在里面（章节名、区段范围都是常量），
 *   传两道题进去也会画出「学徒工坊」的标题和水印。考级页是八条独立的
 *   级别带，所以这里用一套自己的「站牌」：一条横线串起编号圆点，
 *   每题一块牌，已通过 / 待挑战 / 未解锁三种状态。
 *
 * 题面、判题、提交全部复用 /level/:slug，不重复实现。
 */

import { api } from './api.js';
import { esc, toast } from './ui.js';

const GRADE_HINT = [
  '',
  '顺序、分支、循环，写得出完整程序',
  '循环嵌套、字符串、简单枚举',
  '数组、函数、排序入门',
  '结构体、二维数组、递推',
  '数论入门、高精度、复杂模拟',
  '图与树的基础、搜索',
  '动态规划入门、最短路',
  '综合：图论、DP、组合计数',
];

function nodeHtml(p, i) {
  const passed = p.progressStatus === 'passed';
  const locked = p.unlocked === false;
  const state = passed ? 'is-passed' : locked ? 'is-locked' : 'is-open';
  const stateText = passed ? '已通过' : locked ? '未解锁' : '待挑战';
  const session = p.examSession ? p.examSession.replace('-', '.') : '';

  const searchKey = `${p.title || ''} ${p.examSession || ''} ${session} ${p.topic || ''}`.toLowerCase();

  return `<li class="gesp-node ${state}" data-search="${esc(searchKey)}" data-passed="${passed ? '1' : '0'}">
    <a href="${locked ? '#/gesp' : `#/level/${esc(p.slug)}`}"
       ${locked ? 'aria-disabled="true"' : ''}
       aria-label="第 ${i + 1} 题 ${esc(p.title)}，${stateText}${p.topic ? '，考点 ' + esc(p.topic) : ''}"
       data-slug="${esc(p.slug)}" data-locked="${locked ? '1' : '0'}"
       title="${esc(p.title)}${session ? ' · ' + esc(p.examSession) : ''}${p.topic ? ' · ' + esc(p.topic) : ''}">
      <span class="gn-idx">${String(i + 1).padStart(2, '0')}</span>
      <b class="gn-title">${esc(p.title)}</b>
      <span class="gn-meta">
        <span class="gn-session">${esc(session)}</span>
        ${p.topic ? `<span class="gn-topic">${esc(p.topic)}</span>` : ''}
        <span class="gn-state">${stateText}</span>
      </span>
    </a>
  </li>`;
}

function gradeBlock(grade) {
  const rows = grade.problems || [];
  const passed = rows.filter((r) => r.progressStatus === 'passed').length;

  const head = `<header class="gesp-grade-head">
    <h2>${esc(grade.title)}</h2>
    <span class="gesp-grade-count">${rows.length} 题</span>
    ${rows.length ? `<span class="gesp-grade-done">已过 ${passed}</span>` : ''}
    <span class="gesp-grade-line"></span>
    <span class="gesp-grade-hint">${esc(GRADE_HINT[grade.grade] || '')}</span>
  </header>`;

  if (!rows.length) {
    return `<section class="gesp-grade is-empty" data-grade="${grade.grade}">
      ${head}
      <p class="gesp-empty">这一级的历年真题正在整理上线中，可以先刷前面的级别。</p>
    </section>`;
  }

  return `<section class="gesp-grade" data-grade="${grade.grade}">
    ${head}
    <ol class="gesp-path">${rows.map(nodeHtml).join('')}</ol>
  </section>`;
}

export async function renderGesp(view) {
  view.classList.remove('is-wide');
  view.innerHTML = `<div class="empty"><strong>正在载入考级题库</strong>马上就好</div>`;

  let data;
  try {
    data = await api.get('/api/gesp');
  } catch (err) {
    view.innerHTML = `<div class="empty"><strong>题库没打开</strong>${esc(err.message || '稍后再试')}</div>`;
    return;
  }

  const total = data.total || 0;
  const passed = data.passed || 0;

  view.innerHTML = `
    <div class="gesp-page">
    <div class="map-top rise">
      <div>
        <h1 class="page-title">考级刷题</h1>
        <p class="page-sub">
          CCF GESP C++ 一至八级历年真题，一级一级往上排。点开就做，
          判题、提交、草稿跟闯关地图是同一套。
        </p>
      </div>
      <div class="map-stats">
        <div class="stat is-cyan"><b>${total}</b><span>题已收录</span></div>
        <div class="stat"><b>${passed}</b><span>题已通过</span></div>
        <a class="btn btn-primary btn-sm" href="#/rescue">GESP 救急 · 工具/函数/容器 →</a>
      </div>
    </div>

    <div class="gesp-note rise">
      <b>关于题目</b>
      <span>
        已收录 1–5 级 CCF GESP 历年真题，6–8 级持续整理中。提交通过后记得多测几组边界样例，考场数据会更刁钻哦。
      </span>
    </div>

    <details class="gesp-syllabus panel">
      <summary>GESP 一级到八级分别考什么？（点开看考纲速览）</summary>
      <ol class="gesp-syllabus-list">
        ${GRADE_HINT.slice(1).map((h, i) => `<li><b>${['一', '二', '三', '四', '五', '六', '七', '八'][i]}级</b><span>${esc(h)}</span></li>`).join('')}
      </ol>
    </details>

    <div class="gesp-filters" role="group" aria-label="筛选题目">
      <label>找题 <input id="gespSearch" type="search" placeholder="题名 / 考点 / 场次（如 2024-12）" autocomplete="off"></label>
      <label>级别 <select id="gespGrade"><option value="">全部</option>${(data.grades || []).map((g) => `<option value="${g.grade}">${esc(g.title || ('GESP ' + g.grade))}</option>`).join('')}</select></label>
      <button type="button" class="btn btn-ghost btn-sm" id="gespTodo" aria-pressed="false">只看没过的</button>
      <span class="gesp-filter-count" id="gespFilterCount">共 ${total} 题</span>
    </div>

    <div class="gesp-grades">
      ${(data.grades || []).map(gradeBlock).join('')}
    </div>
    <div class="empty" id="gespEmpty" hidden>
      <strong>没有找到匹配的考级题</strong>
      <span>换个关键词或点下面按钮恢复全部题目</span>
      <p style="margin-top:12px"><button type="button" class="btn btn-ghost btn-sm" id="gespResetFilter">清除筛选</button></p>
    </div>
    </div>
  `;

  const search = view.querySelector('#gespSearch');
  const gradeSel = view.querySelector('#gespGrade');
  const todoBtn = view.querySelector('#gespTodo');
  const gradesWrap = view.querySelector('.gesp-grades');
  const emptyBox = view.querySelector('#gespEmpty');

  const applyGespFilter = () => {
    const q = (search && search.value || '').trim().toLowerCase();
    const g = gradeSel && gradeSel.value;
    const onlyTodo = todoBtn && todoBtn.getAttribute('aria-pressed') === 'true';
    if (gradesWrap) gradesWrap.classList.toggle('only-todo', Boolean(onlyTodo));
    let shown = 0;
    let visibleEmptyGrade = false;
    view.querySelectorAll('.gesp-grade').forEach((sec) => {
      const gradeOk = !g || sec.dataset.grade === g;
      if (sec.classList.contains('is-empty')) {
        const showEmpty = gradeOk && !q && !onlyTodo;
        sec.hidden = !showEmpty;
        if (showEmpty && g) visibleEmptyGrade = true;
        return;
      }
      let n = 0;
      sec.querySelectorAll('.gesp-node').forEach((li) => {
        const hay = li.dataset.search || li.textContent.toLowerCase();
        const textOk = !q || hay.includes(q);
        const todoOk = !onlyTodo || li.dataset.passed !== '1';
        const show = gradeOk && textOk && todoOk;
        li.hidden = !show;
        if (show) n += 1;
      });
      sec.hidden = !gradeOk || n === 0;
      shown += n;
    });
    const cnt = view.querySelector('#gespFilterCount');
    if (cnt) cnt.textContent = `显示 ${shown} / ${total} 题`;
    if (emptyBox) emptyBox.hidden = shown > 0 || visibleEmptyGrade;
  };

  const onClick = (e) => {
    const todo = e.target.closest ? e.target.closest('#gespTodo') : null;
    if (todo) {
      const on = todo.getAttribute('aria-pressed') !== 'true';
      todo.setAttribute('aria-pressed', String(on));
      applyGespFilter();
      return;
    }
    const resetBtn = e.target.closest ? e.target.closest('#gespResetFilter') : null;
    if (resetBtn) {
      if (search) search.value = '';
      if (gradeSel) gradeSel.value = '';
      if (todoBtn) todoBtn.setAttribute('aria-pressed', 'false');
      applyGespFilter();
      return;
    }
    const a = e.target.closest ? e.target.closest('.gesp-node a[data-slug]') : null;
    if (!a) return;
    if (a.dataset.locked === '1') {
      e.preventDefault();
      toast('这一题还没解锁，先按顺序做前面的', 'warn');
    }
  };
  view.addEventListener('click', onClick);
  if (search) search.addEventListener('input', applyGespFilter);
  if (gradeSel) gradeSel.addEventListener('change', applyGespFilter);

  return () => {
    view.removeEventListener('click', onClick);
  };
}
