/**
 * rescue.js —— GESP 救急版块
 *
 * 目标不是再讲一遍算法，而是让学生在考场上能快速回答三件事：
 *   1. 这道题在说什么？（信号词）
 *   2. 我该掏哪个工具？（容器 / 函数）
 *   3. 最短怎么写才不翻车？（可复制模板）
 */

import { esc, toast } from './ui.js?v=20261224g';
import { RESCUE_DATA } from './rescue-data.js?v=20261224g';

const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八'];

function codeBlock(code, tag = '') {
  return `<div class="rescue-code">
    <div class="rescue-code-head">
      <span>${esc(tag || '拿来就用')}</span>
      <button type="button" class="rescue-copy" data-rescue-copy aria-label="复制这段代码">复制</button>
    </div>
    <pre><code>${esc(code)}</code></pre>
  </div>`;
}

function toolCard(tool, idx) {
  return `<article class="rescue-tool" data-tool-search="${esc(`${tool.name} ${tool.head} ${tool.when} ${tool.how}`.toLowerCase())}">
    <header class="rescue-tool-head">
      <span class="rescue-tool-no">${String(idx + 1).padStart(2, '0')}</span>
      <div>
        <h3>${esc(tool.name)}</h3>
        <p class="rescue-tool-tag mono">${esc(tool.head)}</p>
      </div>
    </header>
    <div class="rescue-tool-body">
      <p class="rescue-tool-row"><b>什么时候用</b><span>${esc(tool.when)}</span></p>
      <p class="rescue-tool-row"><b>怎么用</b><span>${esc(tool.how)}</span></p>
      ${codeBlock(tool.code, '最短写法')}
      <p class="rescue-trap"><b>别踩坑</b>${esc(tool.trap)}</p>
    </div>
  </article>`;
}

function gradeHtml(grade) {
  return `<section class="rescue-grade">
    <header class="rescue-grade-head">
      <div>
        <p class="rescue-kicker">GESP ${CN[grade.grade] || grade.grade}级</p>
        <h2>${esc(grade.title)}</h2>
        <p class="rescue-sub">${esc(grade.subtitle)}</p>
      </div>
      <div class="rescue-signal"><b>看到这些词就用这一页</b><span>${esc(grade.signal)}</span></div>
    </header>

    <div class="rescue-filter">
      <label for="rescueSearch">在本级工具里找</label>
      <input id="rescueSearch" type="search" data-rescue-search placeholder="比如：sort、队列、去重、保留小数" autocomplete="off">
      <span class="rescue-count" data-rescue-count>${grade.tools.length} 个工具</span>
    </div>

    <div class="rescue-tools" data-rescue-tools>
      ${grade.tools.map(toolCard).join('')}
    </div>
    <p class="rescue-empty" data-rescue-empty hidden>这一级没有名字对上的工具。换个词试试，或者看看上面的「看到这些词就用这一页」。</p>

    <section class="rescue-recipes">
      <h2>拿来就改的三段模板</h2>
      <p class="rescue-sub">这三段是考场上最容易直接套的。改变量名、改输出格式，就能先交一版。</p>
      <div class="rescue-recipe-grid">
        ${grade.recipes.map((r, i) => `<article class="rescue-recipe">
          <h3><span>${String(i + 1).padStart(2, '0')}</span>${esc(r.title)}</h3>
          ${codeBlock(r.code, '模板')}
        </article>`).join('')}
      </div>
    </section>

    <section class="rescue-check">
      <h2>交卷前 3 秒自检</h2>
      <ul>${grade.checklist.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </section>
  </section>`;
}

export function renderRescue(view) {
  view.classList.remove('is-wide');
  let grade = 2;

  const draw = () => {
    const g = RESCUE_DATA.grades.find((x) => x.grade === grade) || RESCUE_DATA.grades[0];
    view.innerHTML = `
      <div class="rescue-page rise">
        <header class="rescue-hero">
          <div class="rescue-hero-copy">
            <p class="rescue-kicker">考场上翻这一页</p>
            <h1>${esc(RESCUE_DATA.intro.title)} · GESP 2–6 级</h1>
            <p class="rescue-lead">${esc(RESCUE_DATA.intro.lead)}</p>
            <p class="rescue-note">${esc(RESCUE_DATA.intro.note)}</p>
          </div>
          <div class="rescue-hero-actions">
            <a class="btn btn-ghost btn-sm" href="#/gesp">← 回考级刷题</a>
            <button type="button" class="btn btn-ghost btn-sm" data-rescue-print>打印这一级</button>
          </div>
        </header>

        <nav class="rescue-tabs" aria-label="GESP 级别">
          ${RESCUE_DATA.grades.map((x) => `<button type="button" class="rescue-tab${x.grade === grade ? ' is-on' : ''}"
            data-rescue-grade="${x.grade}" aria-pressed="${x.grade === grade}">
            GESP ${CN[x.grade]}级
          </button>`).join('')}
        </nav>

        <p class="rescue-updated mono">内容更新于 ${esc(RESCUE_DATA.updated)} · 只讲工具用法，不展开算法证明</p>
        ${gradeHtml(g)}
      </div>`;
  };

  draw();

  const onClick = async (e) => {
    const tab = e.target.closest('[data-rescue-grade]');
    if (tab) {
      grade = Number(tab.dataset.rescueGrade) || 2;
      draw();
      return;
    }
    if (e.target.closest('[data-rescue-print]')) {
      window.print();
      return;
    }
    const copy = e.target.closest('[data-rescue-copy]');
    if (copy) {
      const code = copy.closest('.rescue-code')?.querySelector('code')?.textContent || '';
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(code);
        else {
          const ta = document.createElement('textarea');
          ta.value = code; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove();
        }
        toast('已复制，粘进编辑器就能改', 'ok');
      } catch {
        toast('复制失败，请手动选中', 'warn');
      }
    }
  };

  const onInput = (e) => {
    const input = e.target.closest('[data-rescue-search]');
    if (!input) return;
    const q = input.value.trim().toLowerCase();
    const cards = Array.from(view.querySelectorAll('[data-tool-search]'));
    let shown = 0;
    cards.forEach((card) => {
      const ok = !q || card.dataset.toolSearch.includes(q);
      card.hidden = !ok;
      if (ok) shown += 1;
    });
    const count = view.querySelector('[data-rescue-count]');
    if (count) count.textContent = `${shown} / ${cards.length} 个工具`;
    const empty = view.querySelector('[data-rescue-empty]');
    if (empty) empty.hidden = shown !== 0;
  };

  view.addEventListener('click', onClick);
  view.addEventListener('input', onInput);

  return () => {
    view.removeEventListener('click', onClick);
    view.removeEventListener('input', onInput);
  };
}
