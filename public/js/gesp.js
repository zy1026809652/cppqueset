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

import { api } from './api.js?v=20261224g';
import { esc, toast } from './ui.js?v=20261224g';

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

  return `<li class="gesp-node ${state}">
    <a href="${locked ? '#/gesp' : `#/level/${esc(p.slug)}`}"
       ${locked ? 'aria-disabled="true"' : ''}
       aria-label="第 ${i + 1} 题 ${esc(p.title)}，${stateText}"
       data-slug="${esc(p.slug)}" data-locked="${locked ? '1' : '0'}"
       title="${esc(p.title)}${session ? ' · ' + esc(p.examSession) : ''}">
      <span class="gn-idx">${String(i + 1).padStart(2, '0')}</span>
      <b class="gn-title">${esc(p.title)}</b>
      <span class="gn-meta">
        <span class="gn-session">${esc(session)}</span>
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

  const mySeq = view.dataset.renderSeq;
  const subj = (window.CQSubject && window.CQSubject.get && window.CQSubject.get() === 'python') ? 'python' : 'cpp';
  let data;
  try {
    data = await api.get(`/api/gesp?subject=${encodeURIComponent(subj)}`);
  } catch (err) {
    if (view.dataset.renderSeq !== mySeq) return;
    view.innerHTML = `<div class="empty"><strong>题库没打开</strong>${esc(err.message || '稍后再试')}</div>`;
    return;
  }
  if (view.dataset.renderSeq !== mySeq) return;

  const total = data.total || 0;
  const passed = data.passed || 0;

  view.innerHTML = `
    <div class="gesp-page">
    <div class="map-top rise">
      <div>
        <h1 class="page-title">${subj === 'python' ? 'GESP Python 考级刷题' : '考级刷题'}</h1>
        <p class="page-sub">
          ${subj === 'python'
            ? 'CCF GESP Python 考级专项练习（首批已上线 1–2 级，3–8 级持续扩充）。点开即写、在线沙箱秒判。'
            : 'CCF GESP C++ 一至八级历年真题，一级一级往上排。点开就做，判题、提交、草稿跟闯关地图是同一套。'}
        </p>
      </div>
      <div class="map-stats">
        <div class="stat is-cyan"><b>${total}</b><span>题已收录</span></div>
        <div class="stat"><b>${passed}</b><span>题已通过</span></div>
        <a class="btn btn-ghost btn-sm" href="#/progress">我的错题本</a>
        <a class="btn btn-primary btn-sm" href="#/rescue">GESP 救急 · 工具/函数/容器 →</a>
      </div>
    </div>

    <div class="gesp-note rise">
      <b>关于题目</b>
      <span>
        已收录 1–8 级共 ${total} 道 CCF GESP 历年编程真题，按级别与考期排好。提交通过后记得多测几组边界样例，考场数据会更刁钻哦。
      </span>
    </div>

    <div class="gesp-grades">
      ${(data.grades || []).map(gradeBlock).join('')}
    </div>
    </div>
  `;

  const onClick = (e) => {
    const a = e.target.closest ? e.target.closest('.gesp-node a[data-slug]') : null;
    if (!a) return;
    if (a.dataset.locked === '1') {
      e.preventDefault();
      toast('这一题还没解锁，先按顺序做前面的', 'warn');
    }
  };
  view.addEventListener('click', onClick);

  return () => {
    view.removeEventListener('click', onClick);
  };
}
