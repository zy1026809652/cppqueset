/**
 * knowledge.js —— 趣味知识库
 *
 * 定位：做题之前先读故事。它不是"帮助文档"，而是和关卡并列的一条主线 ——
 * 学生可以只在知识库里逛，也能从故事页底部直接跳去做对应的题。
 *
 * 页面结构：
 *   #/knowledge        8 个模块，每个模块下面挂知识点卡片
 *   #/knowledge/:slug  单篇故事（故事本体 → 严谨定义折叠 → 代码 → 常见误解 → 去做题）
 */

import { api } from './api.js';
import { render as md } from './md.js';
import { esc, toast, zeroCanSpeak } from './ui.js';
import { sfx } from './sound.js';

/* ------------------------------------------------------------
 * 题面解析：把 Markdown 题面拆成「标题 / 正文 / 输入输出 / 样例 / 问」
 *
 * 以前题面只有一两句话，学生看不出输入长什么样、输出要几行。
 * 现在题面按 docs/kb-question-brief.md 写成结构化的，这里负责把它排成
 * 一张「题目卡」：输入输出各占一行带标签，样例用等宽块，问单独强调。
 * 老格式（没有标签）原样走 md()，不会因为这次改造而坏掉。
 * ---------------------------------------------------------- */
const Q_LABEL = /^\*\*(输入|输出|样例输入|样例输出|数据范围|提示|问)\*\*\s*[：:]?\s*(.*)$/;

export function parseQuestion(raw) {
  const text = String(raw || '').replace(/\r\n/g, '\n').trim();
  const lines = text.split('\n');
  const out = { title: '', body: [], specs: [], samples: [], ask: '' };

  let i = 0;
  const head = (lines[0] || '').trim();
  const hm = /^\*\*(.+?)\*\*$/.exec(head);
  if (hm) { out.title = hm[1].trim(); i = 1; }

  let buf = [];
  const flush = () => {
    const chunk = buf.join('\n').trim();
    if (chunk) out.body.push(chunk);
    buf = [];
  };

  for (; i < lines.length; i++) {
    const line = lines[i];
    const lm = Q_LABEL.exec(line.trim());

    if (!lm) { buf.push(line); continue; }

    flush();
    const label = lm[1];
    const rest = (lm[2] || '').trim();

    if (label === '样例输入' || label === '样例输出') {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const fence = /^```(\w*)\s*$/.exec((lines[j] || '').trim());
      if (fence) {
        const code = [];
        j += 1;
        while (j < lines.length && !/^```\s*$/.test(lines[j].trim())) { code.push(lines[j]); j++; }
        out.samples.push({ label, code: code.join('\n') });
        i = j;
        continue;
      }
      // 没写围栏：把到下一个标签为止的文字当样例
      const chunk = [];
      let k = i + 1;
      while (k < lines.length && !Q_LABEL.test(lines[k].trim()) && !/^```/.test(lines[k].trim())) {
        chunk.push(lines[k]); k++;
      }
      out.samples.push({ label, code: chunk.join('\n').trim() });
      i = k - 1;
      continue;
    }

    if (label === '问') {
      const chunk = rest ? [rest] : [];
      let k = i + 1;
      while (k < lines.length && !Q_LABEL.test(lines[k].trim()) && !/^```/.test(lines[k].trim())) {
        if (lines[k].trim()) chunk.push(lines[k].trim());
        k++;
      }
      out.ask = chunk.join(' ').trim();
      i = k - 1;
      continue;
    }

    // 输入 / 输出 / 数据范围 / 提示：标签后可能跟多行
    const chunk = rest ? [rest] : [];
    let k = i + 1;
    while (k < lines.length && !Q_LABEL.test(lines[k].trim()) && !/^```/.test(lines[k].trim())) {
      if (lines[k].trim()) chunk.push(lines[k].trim());
      k++;
    }
    out.specs.push({ label, text: chunk.join(' ') });
    i = k - 1;
  }
  flush();
  return out;
}

/** 题面 → HTML。老格式（没有标题也没有标签）原样走 md()。 */
export function renderQuestion(raw) {
  const q = parseQuestion(raw);
  if (!q.title && !q.specs.length && !q.samples.length && !q.ask) return md(raw || '');

  const parts = [];
  if (q.title) parts.push(`<h4 class="kb-ex-title">${esc(q.title)}</h4>`);
  if (q.body.length) parts.push(`<div class="kb-ex-body">${q.body.map((b) => md(b)).join('')}</div>`);
  if (q.specs.length) {
    parts.push(`<dl class="kb-spec">${q.specs.map((s) => `
      <div class="kb-spec-row">
        <dt>${esc(s.label)}</dt>
        <dd>${md(s.text || '—')}</dd>
      </div>`).join('')}</dl>`);
  }
  if (q.samples.length) {
    parts.push(`<div class="kb-samples">${q.samples.map((s) => `
      <figure class="kb-sample">
        <figcaption>${esc(s.label)}</figcaption>
        <pre><code>${esc(s.code)}</code></pre>
      </figure>`).join('')}</div>`);
  }
  /* 注意这里必须用 div：md() 会吐 <p>，而 <p> 里不能套 <p>，
     浏览器会把外层提前闭合，问句就跑到外面去了。 */
  if (q.ask) parts.push(`<div class="kb-ex-ask"><b>问</b><span>${md(q.ask)}</span></div>`);
  return parts.join('');
}

/* 零号悄悄说（创意 25）：按 slug 配一句，只放在「严谨定义」正文末尾。
   没配的篇不渲染；一律只聊概念本身，不提任何题目的输入输出。 */
const KB_PSST = {
  'why-main': 'main 只是入口的名字，程序总得从某一行开始跑。',
  variable: '变量像贴了标签的盒子，标签写什么，以后就只能往里放什么。',
  'io-dialogue': 'cin 和 cout 是两条水管，一条往里灌，一条往外放。',
  'div-mod': '整除会直接把小数那一截扔掉，取余留的正是被扔掉的那截。',
  'if-fork': 'if 不是在判对错，它只是帮你挑一条路走。',
  'for-loop': '循环最容易把人自己绕进去，写之前先想清楚从哪开始、在哪停。',
  'zero-index': '从 0 开始数不是为难你，是让第一格的偏移量刚好等于 0。',
  array: '数组像一排连号的储物柜，柜门编号从 0 开始。',
  function: '函数就是给一段活儿起个名字，叫一次干一次。',
  recursion: '递归得先想好什么时候不再往下叫，不然它会一直往下钻。',
  'base-case': '递出去的出口比递归本身更要紧，先写出口，再写往里走。',
  sorting: '排序是把乱糟糟的一堆按大小排好，排好之后很多事才好办。',
  'binary-search': '二分每次砍掉一半，所以它才快得有点离谱。',
  'prefix-sum': '前缀和是提前把前面的账记下来，用的时候一减就有。',
  stack: '栈只有一个口，后进去的那位先出来。',
  queue: '队列两头开口，先进去的那位先走。',
  graph: '图只是点和线的集合，名字听着吓人，内容很朴素。',
  bfs: '广搜像水波，一圈一圈往外扩，先近后远。',
  dp: '动态规划是把小问题的答案先攒着，大问题直接拿来用。',
};

/* 终端开机日志（创意 40）：按 slug 可换一句，没配就用通用句。 */
const KB_BOOT = {
  'for-loop': '> 零号 v1.0 已上线，这章它绕了 8 圈。',
  'io-dialogue': '> 零号 v1.0 已上线，这章它先去跟 cin 打了个招呼。',
  array: '> 零号 v1.0 已上线，这章它从第 0 格开始数。',
  recursion: '> 零号 v1.0 已上线，这章它已经钻到底了。',
  sorting: '> 零号 v1.0 已上线，这章它把数字排好了队。',
};

/* ------------------------------------------------------------ 列表页 */

export async function renderKnowledge(view) {
  view.classList.remove('is-wide');
  view.innerHTML = '<div class="panel panel-notch" style="padding:24px"><p class="page-sub">正在翻开书…</p></div>';

  const data = await api.get('/api/knowledge');
  const modules = data.modules || [];
  const stats = data.stats || { total: 0, read: 0 };

  const BM_KEY = 'cq:read:bookmarks';
  let bmSet = new Set();
  try { bmSet = new Set(JSON.parse(localStorage.getItem(BM_KEY) || '[]')); } catch {}
  let savedOpenMods = null;
  try {
    const raw = sessionStorage.getItem('cq:kb:openmods');
    if (raw) savedOpenMods = new Set(JSON.parse(raw));
  } catch {}

  const moduleHtml = modules.map((mod) => {
    const cards = mod.points.map((p) => {
      const searchVal = `${p.title || ''} ${p.hook || ''} ${mod.title || ''} ${p.slug || ''}`.toLowerCase();
      const tagHtml = p.kind === 'angle'
        ? '<span class="kb-card-tag">换个讲法</span>'
        : (p.kind === 'solving' ? '<span class="kb-card-tag is-solving">解题思路</span>' : '');
      return `
      <a class="kb-card${p.read ? ' is-read' : ''}" href="#/knowledge/${esc(p.slug)}" data-slug="${esc(p.slug)}" data-read="${p.read ? '1' : '0'}" data-bm="${bmSet.has(p.slug) ? '1' : '0'}" data-search="${esc(searchVal)}">
        <span class="kb-card-mark" aria-hidden="true">${p.read ? '✓' : '○'}</span>
        ${tagHtml}
        <span class="kb-card-title">${esc(p.title)}</span>
        <span class="kb-card-hook">${esc(p.hook || '')}</span>
        <span class="kb-card-meta">${p.estimatedMinutes || 4} 分钟</span>
      </a>`;
    }).join('');

    const readCount = mod.points.filter((p) => p.read).length;
    const isCollapsed = savedOpenMods ? !savedOpenMods.has(String(mod.orderIndex)) : mod.orderIndex > 2;

    return `
      <section class="kb-module${isCollapsed ? ' is-collapsed' : ''}" id="kb-mod-${mod.orderIndex}" data-mod="${mod.orderIndex}">
        <header class="kb-module-head">
          <span class="kb-module-no mono">${String(mod.orderIndex).padStart(2, '0')}</span>
          <h2 class="kb-module-title">${esc(mod.title)}</h2>
          <span class="kb-module-count mono">${readCount}/${mod.points.length}</span>
          <button type="button" class="kb-module-fold" aria-expanded="${isCollapsed ? 'false' : 'true'}">${isCollapsed ? '展开' : '收起'}</button>
        </header>
        ${mod.summary ? `<p class="kb-module-sum">${esc(mod.summary)}</p>` : ''}
        <div class="kb-cards">${cards}</div>
      </section>`;
  }).join('');

  /* 左侧常驻目录：18 个模块一条竖脊，读到哪儿亮到哪儿。
     只列模块不列篇目——篇目太多会把侧栏撑成第二个正文；模块标题点一下就到。 */
  const tocHtml = modules.map((mod) => {
    const read = mod.points.filter((p) => p.read).length;
    const done = read >= mod.points.length && mod.points.length > 0;
    const pct = mod.points.length ? Math.round((read / mod.points.length) * 100) : 0;
    return `<a class="kb-toc-item${done ? ' is-done' : ''}" href="#/knowledge"
      data-jump="${mod.orderIndex}" data-mod="${mod.orderIndex}" title="${esc(mod.title)}">
      <span class="kb-toc-dot" aria-hidden="true"></span>
      <span class="kb-toc-no mono">${String(mod.orderIndex).padStart(2, '0')}</span>
      <span class="kb-toc-name">${esc(mod.title)}</span>
      <span class="kb-toc-count mono">${read}/${mod.points.length}</span>
      <span class="kb-toc-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </a>`;
  }).join('');

  view.classList.add('is-shelf');
  view.innerHTML = `
    <div class="kb-shelf rise">
      <aside class="kb-toc" aria-label="知识库目录">
        <div class="kb-toc-head">
          <b>目录</b>
          <span class="kb-toc-total mono">${stats.read}/${stats.total}</span>
        </div>
        <nav class="kb-toc-list">${tocHtml}</nav>
        <a class="kb-toc-top" href="#/knowledge" data-jump="top">回到顶部 ↑</a>
      </aside>

      <div class="kb-page" id="kb-top">
      <header class="kb-hero">
        <span class="auth-kicker">KNOWLEDGE BASE</span>
        <h1 class="page-title">先听故事，再动手</h1>
        <p class="page-sub">
          每个知识点都是一篇故事：先有个场景，再碰到问题，最后换个角度看明白。
          读完想去练，故事底下就有通往那一道关的按钮。
        </p>
        <p class="kb-progress mono">已读 ${stats.read} / ${stats.total}</p>
        <div class="kb-filter-bar" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px">
          <label class="kb-search" style="margin:0"><span>找一篇</span><input id="kbSearch" type="search" placeholder="题名 / 关键词" autocomplete="off"></label>
          <div class="seg" role="group" aria-label="知识库筛选" data-kb-filters>
            <button type="button" data-kb-flt="all" aria-pressed="true" class="active">全部</button>
            <button type="button" data-kb-flt="unread" aria-pressed="false">只看未读</button>
            <button type="button" data-kb-flt="bm" aria-pressed="false">★ 收藏 (${bmSet.size})</button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm kb-fold-all" data-kb-fold-all>展开全部模块</button>
        </div>
      </header>
      ${modules.length ? moduleHtml : '<p class="page-sub">知识库还没有内容。</p>'}
      </div>
    </div>`;

  /* 目录点击：滚动到模块，不换 hash。
     · 曾经写成 href="#kb-mod-12"，SPA 路由器把它当成路径 kb-mod-12，
       直接跳到「这个地址不存在」。 */
  const tocBox = view.querySelector('.kb-toc');
  let lockUntil = 0;                 // 点击跳转期间冻结滚动高亮，避免停在半路时亮错
  const onTocClick = (e) => {
    const link = e.target.closest('[data-jump]');
    if (!link || !tocBox || !tocBox.contains(link)) return;
    e.preventDefault();
    const key = link.dataset.jump;
    if (key === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const sec = view.querySelector(`.kb-module[data-mod="${key}"]`);
    if (!sec || sec.hidden) return;
    if (sec.classList.contains('is-collapsed')) {
      sec.classList.remove('is-collapsed');
      const fb = sec.querySelector('.kb-module-fold');
      if (fb) { fb.textContent = '收起'; fb.setAttribute('aria-expanded', 'true'); }
    }
    const gap = (document.querySelector('.topbar')?.offsetHeight || 84) + 16;
    const target = () => sec.getBoundingClientRect().top + window.scrollY - gap;

    lockUntil = Date.now() + 1600;
    window.scrollTo({ top: Math.max(0, target()), behavior: 'smooth' });

    /* 知识库很长，平滑滚动途中上面的卡片/字体还在落位，一次滚到位会差几百像素。
       滚完再校两次，差得多就补一次——直到这条模块真的落在顶栏下面。 */
    const fix = () => {
      const d = sec.getBoundingClientRect().top - gap;
      if (Math.abs(d) > 8) window.scrollBy({ top: d, behavior: 'auto' });
    };
    setTimeout(fix, 420);
    setTimeout(fix, 900);

    tocBox.querySelectorAll('.kb-toc-item').forEach((a) => a.classList.toggle('is-current', a === link));
  };
  if (tocBox) tocBox.addEventListener('click', onTocClick);

  /* 模块折叠：18 个模块一次铺开会有三万像素的滚动long卷，默认只展开前两段。
     点标题右侧「展开 / 收起」即可切换，状态只在本页内有效。 */
  const saveOpenMods = () => {
    try {
      const openIds = [...view.querySelectorAll('.kb-module:not(.is-collapsed)')].map((m) => String(m.dataset.mod));
      sessionStorage.setItem('cq:kb:openmods', JSON.stringify(openIds));
    } catch {}
  };
  let allOpen = false;
  let kbFlt = 'all';
  const onFold = (e) => {
    const fltBtn = e.target.closest('[data-kb-flt]');
    if (fltBtn) {
      kbFlt = fltBtn.dataset.kbFlt || 'all';
      view.querySelectorAll('[data-kb-flt]').forEach((b) => {
        const on = b === fltBtn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      onSearch();
      return;
    }
    const all = e.target.closest('[data-kb-fold-all]');
    if (all) {
      allOpen = !allOpen;
      view.querySelectorAll('.kb-module').forEach((mod) => {
        mod.classList.toggle('is-collapsed', !allOpen);
        const b = mod.querySelector('.kb-module-fold');
        if (b) { b.textContent = allOpen ? '收起' : '展开'; b.setAttribute('aria-expanded', String(allOpen)); }
      });
      all.textContent = allOpen ? '收起全部模块' : '展开全部模块';
      saveOpenMods();
      return;
    }
    const btn = e.target.closest('.kb-module-fold');
    if (!btn) return;
    const mod = btn.closest('.kb-module');
    if (!mod) return;
    const collapsed = mod.classList.toggle('is-collapsed');
    btn.textContent = collapsed ? '展开' : '收起';
    btn.setAttribute('aria-expanded', String(!collapsed));
    saveOpenMods();
  };
  view.addEventListener('click', onFold);

  /* 138 篇文章一页铺开太长：支持关键词 + 全部/未读/收藏联合筛选，清空后自动还原折叠态 */
  const kbSearch = view.querySelector('#kbSearch');
  let kbEmptyEl = null;
  let preSearchCollapsed = null;
  const onSearch = () => {
    const q = (kbSearch.value || '').trim().toLowerCase();
    const activeFilter = !!q || kbFlt !== 'all';
    if (activeFilter && !preSearchCollapsed) {
      preSearchCollapsed = new Map([...view.querySelectorAll('.kb-module')].map((m) => [m.dataset.mod, m.classList.contains('is-collapsed')]));
    }
    let totalHit = 0;
    view.querySelectorAll('.kb-module').forEach((mod) => {
      let n = 0;
      mod.querySelectorAll('.kb-card').forEach((card) => {
        const hay = card.dataset.search || card.textContent.toLowerCase();
        const textOk = !q || hay.includes(q);
        const fltOk = kbFlt === 'all' || (kbFlt === 'unread' ? card.dataset.read !== '1' : card.dataset.bm === '1');
        const show = textOk && fltOk;
        card.hidden = !show;
        if (show) n += 1;
      });
      mod.hidden = activeFilter && n === 0;
      if (activeFilter && n) mod.classList.remove('is-collapsed');
      else if (!activeFilter && preSearchCollapsed && preSearchCollapsed.has(mod.dataset.mod)) {
        const was = preSearchCollapsed.get(mod.dataset.mod);
        mod.classList.toggle('is-collapsed', was);
        const fb = mod.querySelector('.kb-module-fold');
        if (fb) { fb.textContent = was ? '展开' : '收起'; fb.setAttribute('aria-expanded', String(!was)); }
      }
      totalHit += n;
      const tocLink = tocBox && tocBox.querySelector(`.kb-toc-item[data-mod="${mod.dataset.mod}"]`);
      if (tocLink) tocLink.hidden = activeFilter && n === 0;
    });
    if (!activeFilter) preSearchCollapsed = null;
    if (!kbEmptyEl) {
      kbEmptyEl = document.createElement('div');
      kbEmptyEl.className = 'empty';
      kbEmptyEl.hidden = true;
      kbEmptyEl.innerHTML = '<strong>没找到相关故事</strong><span>换个关键词或切回「全部」查看全部 18 个模块</span><p style="margin-top:12px"><button type="button" class="btn btn-ghost btn-sm" data-kb-clear>恢复全部</button></p>';
      kbEmptyEl.addEventListener('click', (e) => {
        if (!e.target.closest('[data-kb-clear]')) return;
        kbSearch.value = '';
        kbFlt = 'all';
        view.querySelectorAll('[data-kb-flt]').forEach((b) => {
          const on = b.dataset.kbFlt === 'all';
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        onSearch();
        kbSearch.focus();
      });
      const pageEl = view.querySelector('.kb-page') || view;
      pageEl.appendChild(kbEmptyEl);
    }
    kbEmptyEl.hidden = !activeFilter || totalHit > 0;
  };
  if (kbSearch) kbSearch.addEventListener('input', onSearch);

  /* 滚动高亮：哪一段进了视口上半区，目录里对应那条就亮起来 */
  const sections = [...view.querySelectorAll('.kb-module')];
  const items = new Map([...view.querySelectorAll('.kb-toc-item')].map((a) => [a.dataset.mod, a]));
  if (sections.length) {
    const firstItem = items.get(sections[0].dataset.mod);
    if (firstItem) firstItem.classList.add('is-current');
  }
  let io = null;
  if ('IntersectionObserver' in window && sections.length) {
    io = new IntersectionObserver((entries) => {
      if (Date.now() < lockUntil) return;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const mod = en.target.dataset.mod;
        items.forEach((a) => a.classList.remove('is-current'));
        const cur = items.get(mod);
        if (cur) {
          cur.classList.add('is-current');
          try { cur.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
        }
      }
    }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
    sections.forEach((sec) => io.observe(sec));
  }

  return () => {
    view.removeEventListener('click', onFold);
    if (kbSearch) kbSearch.removeEventListener('input', onSearch);
    if (io) io.disconnect();
    if (tocBox) tocBox.removeEventListener('click', onTocClick);
    view.classList.remove('is-reading', 'is-shelf');
  };
}

/* ------------------------------------------------------------ 故事页 */

export async function renderKnowledgePoint(view, slug) {
  view.classList.remove('is-wide');
  view.classList.add('is-reading');
  view.innerHTML = '<div class="panel panel-notch" style="padding:24px"><p class="page-sub">正在加载这一篇…</p></div>';

  let data;
  try {
    data = await api.get(`/api/knowledge/${encodeURIComponent(slug)}`);
  } catch (err) {
    view.innerHTML = `
      <div class="panel panel-notch" style="padding:28px;max-width:560px;margin:40px auto">
        <h1 class="page-title">找不到这一篇</h1>
        <p class="page-sub">${esc(err && err.message ? err.message : '这篇故事可能已经下线了')}</p>
        <p style="margin-top:18px"><a class="btn btn-primary" href="#/knowledge">回知识库</a></p>
      </div>`;
    return () => {};
  }

  const p = data.point || {};
  const mod = data.module || {};
  const levels = data.relatedLevels || [];
  const first = levels[0] || null;

  const pitfalls = (p.pitfalls || []).map((t) => `<li>${esc(t)}</li>`).join('');
  const examples = Array.isArray(p.examples) ? p.examples.filter((x) => x && x.q && x.a) : [];
  const notes = Array.isArray(p.notes) ? p.notes.filter((x) => typeof x === 'string' && x.trim()) : [];

  // 提取开头的「外号 / 性格」元数据，升级为 P1 登场卡彩色标签（不丢失正文，不重复渲染）
  let nickTag = '';
  let traitTag = '';
  let cleanStoryMd = String(p.storyMd || '');
  const metaRe = /^\s*>\s*\*\*外号[：:]\s*([^·*\n]+?)(?:\s*·\s*性格[：:]\s*([^*\n]+?))?\*\*\s*\n*/;
  const metaMatch = metaRe.exec(cleanStoryMd);
  if (metaMatch) {
    nickTag = (metaMatch[1] || '').trim();
    traitTag = (metaMatch[2] || '').trim();
    cleanStoryMd = cleanStoryMd.slice(metaMatch[0].length);
  }

  const exLevelClass = (k, tag) => {
    const t = String(tag || '');
    if (/挑战|压轴|综合|进阶|难/.test(t) || k >= 3) return { cls: 'is-hard', label: k >= 3 ? '挑战' : '进阶' };
    if (/巩固|提高|练习|中/.test(t) || k === 2) return { cls: 'is-mid', label: '进阶' };
    return { cls: 'is-basic', label: '基础' };
  };

  const secIdStory = 'kb-sec-story';
  const secIdEx = 'kb-sec-examples';
  const secIdPit = 'kb-sec-pitfalls';
  const secIdNote = 'kb-sec-notes';
  const secIdConcept = 'kb-sec-concept';
  const secIdGo = 'kb-sec-go';

  view.innerHTML = `
    <article class="kb-read rise" data-glass data-gk-variant="panel" data-gk-radius="44" data-gk-order="6">
      <a class="kb-back" href="#/knowledge">← 回知识库</a>
      <div class="kb-read-meter" data-kb-meter role="progressbar" aria-label="本篇阅读进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <i></i><b>0%</b>
      </div>

      <header class="kb-read-head">
        <span class="kb-read-module mono">${esc(mod.title || '')}</span>
        <h1 class="kb-read-title">${esc(p.title || '')}</h1>
        ${p.hook ? `<p class="kb-read-hook">${esc(p.hook)}</p>` : ''}
        <span class="kb-read-meta mono">${p.estimatedMinutes || 4} 分钟读完</span>
        <div class="kb-skins" role="group" aria-label="阅读皮肤">
          <span class="tone-chip" data-kb-tone aria-hidden="true">学长陪读中</span>
          <span class="kb-skins-label">皮肤</span>
          <button type="button" data-kb-skin="paper" aria-pressed="true">纸页</button>
          <button type="button" data-kb-skin="term" aria-pressed="false">终端</button>
          <button type="button" data-kb-skin="night" aria-pressed="false">夜读</button>
          <button type="button" data-kb-skin="green" aria-pressed="false">护眼</button>
          <button type="button" data-kb-skin="mono" aria-pressed="false">高对比</button>
          <button type="button" data-kb-skin="matrix" aria-pressed="false">代码雨</button>
        </div>
      </header>

      <section class="kb-hero-card" aria-label="本篇速览">
        <div class="kb-tags">
          ${nickTag ? `<span class="kb-tag is-nick">外号 · ${esc(nickTag)}</span>` : ''}
          ${traitTag ? `<span class="kb-tag is-trait">性格 · ${esc(traitTag)}</span>` : ''}
          ${mod.title ? `<span class="kb-tag is-mod">${esc(mod.title)}</span>` : ''}
        </div>
        <div class="kb-kv">
          <div class="kb-kvi"><b>预计用时</b><span>${p.estimatedMinutes || 4} 分钟读完</span></div>
          <div class="kb-kvi"><b>配套例题</b><span>${examples.length ? `${examples.length} 道（由浅入深）` : '正文内含示范'}</span></div>
          <div class="kb-kvi"><b>对应闯关</b><span>${levels.length ? `${levels.length} 关可立即练` : '通读掌握概念'}</span></div>
        </div>
      </section>

      <nav class="kb-book-flow" aria-label="自学顺序导览">
        <button type="button" class="kb-flow-step" data-kb-jump="${secIdStory}"><b>1</b>讲人话 · 懂原理</button>
        ${examples.length ? `<button type="button" class="kb-flow-step" data-tone="ex" data-kb-jump="${secIdEx}"><b>2</b>配套例题 (${examples.length})</button>` : ''}
        ${pitfalls ? `<button type="button" class="kb-flow-step" data-tone="pit" data-kb-jump="${secIdPit}"><b>3</b>避开深坑</button>` : ''}
        ${notes.length ? `<button type="button" class="kb-flow-step" data-tone="note" data-kb-jump="${secIdNote}"><b>4</b>考场笔记</button>` : ''}
        ${p.conceptMd && p.conceptMd.trim() ? `<button type="button" class="kb-flow-step" data-kb-jump="${secIdConcept}"><b>5</b>严谨定义</button>` : ''}
        ${levels.length ? `<button type="button" class="kb-flow-step" data-tone="go" data-kb-jump="${secIdGo}"><b>6</b>去闯关</button>` : ''}
      </nav>

      <div class="kb-story" id="${secIdStory}">${md(cleanStoryMd)}</div>

      ${examples.length ? `
      <section class="kb-examples" id="${secIdEx}" aria-label="配套例题">
        <div class="kb-sec-head">
          <h2>配套例题（先自己想，再看答案）</h2>
          <span class="kb-sec-count mono">${examples.length} 道</span>
        </div>
        <p class="kb-sec-sub">题面看懂了先自己写，卡住再展开讲解。这 ${examples.length} 道题都只用这一篇讲过的东西。</p>
        ${examples.map((ex, k) => {
          const lv = exLevelClass(k, ex.tag);
          return `
          <article class="kb-ex">
            <div class="kb-ex-head">
              <span class="kb-ex-no mono">例 ${k + 1}</span>
              <span class="kb-ex-level ${lv.cls}">${lv.label}</span>
              ${ex.tag ? `<span class="kb-ex-tag mono">${esc(ex.tag)}</span>` : ''}
            </div>
            <div class="kb-ex-q">${renderQuestion(ex.q || '')}</div>
            <details class="kb-ex-sol">
              <summary>看讲解与代码</summary>
              <div class="kb-ex-a">${md(ex.a || '')}</div>
            </details>
          </article>`;
        }).join('')}
      </section>` : ''}

      ${pitfalls ? `
      <section class="kb-pitfalls" id="${secIdPit}">
        <h2>别人在这里摔过的跤</h2>
        <ul>${pitfalls}</ul>
      </section>` : ''}

      ${notes.length ? `
      <section class="kb-notes" id="${secIdNote}" aria-label="考场笔记">
        <div class="kb-sec-head">
          <h2>考场笔记</h2>
          <span class="kb-sec-count mono">${notes.length} 条</span>
        </div>
        <p class="kb-sec-sub">不是感想，是做题时能照着抄的规则：每条都能直接用在上面例题里。</p>
        <ol class="kb-note-list">
          ${notes.map((n) => `<li>${md(String(n))}</li>`).join('')}
        </ol>
      </section>` : ''}

      ${p.conceptMd && p.conceptMd.trim()
        ? `<details class="kb-details" id="${secIdConcept}">
        <summary>严谨定义（想深究再展开）</summary>
        <div class="kb-details-body" data-kb-concept>${md(p.conceptMd)}</div>
      </details>`
        : '<p class="kb-more-hint">这篇是同一概念的另一种讲法 —— 严谨定义见这一节的主篇。</p>'}

      ${p.codeSample ? `
      <details class="kb-details">
        <summary>完整参考代码</summary>
        <div class="kb-details-body">${md('```cpp\n' + p.codeSample + '\n```')}</div>
      </details>` : ''}

      <footer class="kb-read-foot" id="${secIdGo}">
        ${levels.length
          ? levels.map((lv) => {
              const short = String(lv.title || '').replace(/^[^：:]*[：:]\s*/, '').slice(0, 16);
              return `<a class="btn ${lv.passed ? 'btn-ghost' : 'btn-primary'} btn-block" style="margin-bottom:8px"
                 href="#/level/${esc(lv.slug)}" title="${esc(lv.title)}">${lv.passed ? '✓ 再练 · ' : '练这道 · '}${esc(short)}</a>`;
            }).join('')
          : '<p class="page-sub">这一篇暂时没有配套关卡。</p>'}
      </footer>

      <nav class="kb-pager" aria-label="上一篇下一篇">
        ${(() => {
          const sibs = Array.isArray(data.siblings) ? data.siblings : [];
          const cross = data.crossNav || {};
          const cur = sibs.findIndex((s) => s.slug === slug);
          const prev = cur > 0 ? sibs[cur - 1] : null;
          const next = cur >= 0 && cur < sibs.length - 1 ? sibs[cur + 1] : null;
          const tag = (s) => (s && s.is_read ? ' ✓' : '');
          const prevEl = prev
            ? `<a class="kb-pager-link" href="#/knowledge/${esc(prev.slug)}"><span class="kb-pager-dir">上一篇</span><span class="kb-pager-title">${esc(prev.title)}${tag(prev)}</span></a>`
            : (cross.prev
              ? `<a class="kb-pager-link" href="#/knowledge/${esc(cross.prev.slug)}"><span class="kb-pager-dir">上一模块 · ${esc(cross.prev.moduleTitle || '')}</span><span class="kb-pager-title">${esc(cross.prev.title)}</span></a>`
              : '<span class="kb-pager-link is-empty"></span>');
          const nextEl = next
            ? `<a class="kb-pager-link is-next" href="#/knowledge/${esc(next.slug)}"><span class="kb-pager-dir">下一篇</span><span class="kb-pager-title">${esc(next.title)}${tag(next)}</span></a>`
            : (cross.next
              ? `<a class="kb-pager-link is-next" href="#/knowledge/${esc(cross.next.slug)}"><span class="kb-pager-dir">下一模块 · ${esc(cross.next.moduleTitle || '')}</span><span class="kb-pager-title">${esc(cross.next.title)}</span></a>`
              : '<span class="kb-pager-link is-empty"></span>');
          return prevEl + nextEl;
        })()}
      </nav>
    </article>`;

  // 延迟 4 秒再标已读，避免学生误触 1 秒退出就误标已读
  let readMarked = false;
  const markRead = () => {
    if (readMarked) return;
    readMarked = true;
    api.post(`/api/knowledge/${encodeURIComponent(slug)}/read`, {}, { slowNotice: false }).catch(() => {});
  };
  const readTimer = setTimeout(markRead, 4000);

  /* #65 / #81 图片懒加载 + alt 兜底；#62 代码块工具条；讲义化 DOM 语义提亮（题目卡/警示卡/步骤圆圈/导览跳转） */
  const articleEl = view.querySelector('.kb-read');
  if (articleEl) {
    // 导览条点击平滑定位
    articleEl.querySelectorAll('[data-kb-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = document.getElementById(btn.getAttribute('data-kb-jump'));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    // 正文 blockquote 语义分级：输入/输出 -> 蓝色虚线题目卡；翻车/踩坑/注意 -> 红色警示卡
    articleEl.querySelectorAll('.kb-story blockquote').forEach((bq) => {
      const t = bq.textContent || '';
      if (/输入\s*[：:]/.test(t) && /输出\s*[：:]/.test(t)) bq.classList.add('is-problem-card');
      else if (/翻车|踩坑|易错|注意|千万别|陷阱/.test(t)) bq.classList.add('is-warn-card');
    });
    // 紧跟在「思路 / 步骤 / 怎么想」标题后的有序列表升级为编号圆圈步骤条
    articleEl.querySelectorAll('.kb-story h2, .kb-story h3').forEach((h) => {
      if (/思路|步骤|怎么想|分三步|原理拆/.test(h.textContent || '')) {
        let sib = h.nextElementSibling;
        while (sib && sib.tagName === 'P') sib = sib.nextElementSibling;
        if (sib && sib.tagName === 'OL') sib.classList.add('kb-steps');
      }
    });
    articleEl.querySelectorAll('img').forEach((img) => {
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      if (!img.getAttribute('alt')) img.setAttribute('alt', '文章配图');
    });
    articleEl.querySelectorAll('pre').forEach((pre) => {
      if (pre.closest('.kb-code-wrap') || pre.closest('.kb-pro-toc')) return;
      const codeEl = pre.querySelector('code') || pre;
      const text = codeEl.textContent || '';
      if (!text.trim()) return;
      const wrap = document.createElement('div');
      wrap.className = 'kb-code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      const lines = text.replace(/\n$/, '').split('\n');
      const tools = document.createElement('div');
      tools.className = 'kb-code-tools';
      tools.innerHTML = `<button type="button" class="kb-code-btn" data-copy-code>复制代码</button>${lines.length > 20 ? `<button type="button" class="kb-code-btn" data-fold-code aria-expanded="false">展开全部（${lines.length} 行）</button>` : ''}`;
      wrap.insertBefore(tools, pre);
      if (lines.length > 20) pre.classList.add('is-code-folded');
      const copyBtn2 = tools.querySelector('[data-copy-code]');
      if (copyBtn2) {
        copyBtn2.addEventListener('click', () => {
          const done = () => { copyBtn2.textContent = '已复制 ✓'; setTimeout(() => { copyBtn2.textContent = '复制代码'; }, 1500); };
          const fallback = () => {
            try {
              const ta = document.createElement('textarea');
              ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
              document.body.appendChild(ta); ta.select();
              if (document.execCommand('copy')) done();
              ta.remove();
            } catch { toast('复制失败，请手动选择代码复制', 'warn'); }
          };
          if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done).catch(fallback);
          else fallback();
        });
      }
      const foldBtn = tools.querySelector('[data-fold-code]');
      if (foldBtn) {
        foldBtn.addEventListener('click', () => {
          const folded = pre.classList.toggle('is-code-folded');
          foldBtn.textContent = folded ? `展开全部（${lines.length} 行）` : '收起代码';
          foldBtn.setAttribute('aria-expanded', String(!folded));
        });
      }
    });
  }

  /* #63 正文顶部阅读进度：rAF 合帧 + GPU scaleX（零布局重排） */
  const meterEl = view.querySelector('[data-kb-meter]');
  const meterFill = meterEl ? meterEl.querySelector('i') : null;
  const meterTxt = meterEl ? meterEl.querySelector('b') : null;
  if (meterFill) {
    meterFill.style.width = '100%';
    meterFill.style.transformOrigin = 'left center';
  }
  let artScrollRaf = 0;
  let lastMeterPct = -1;
  const flushArtScroll = () => {
    artScrollRaf = 0;
    if (!articleEl || !meterEl) return;
    const rect = articleEl.getBoundingClientRect();
    const totalPx = Math.max(1, articleEl.offsetHeight - innerHeight * 0.72);
    const pct = Math.max(0, Math.min(100, Math.round(((-rect.top + 90) / totalPx) * 100)));
    if (pct === lastMeterPct) return;
    lastMeterPct = pct;
    if (meterFill) meterFill.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
    if (meterTxt) meterTxt.textContent = pct >= 98 ? '读完 ✓' : pct + '%';
    meterEl.setAttribute('aria-valuenow', String(pct));
  };
  const onArtScroll = () => {
    if (!artScrollRaf) artScrollRaf = requestAnimationFrame(flushArtScroll);
  };
  window.addEventListener('scroll', onArtScroll, { passive: true });
  flushArtScroll();

  /* 阅读皮肤：纸页 / 终端 / 夜读 / 护眼 / 高对比。
     只切 <html data-kb>，所有配色都在 CSS 的 --paper-* 变量里。 */
  const KB_SKIN_KEY = 'cq:kb:skin';
  const KB_LEGACY_KEY = 'cq:kb:term';
  const SKINS = ['paper', 'term', 'night', 'green', 'mono', 'matrix'];
  const skinBtns = Array.from(view.querySelectorAll('[data-kb-skin]'));
  /* ---------- 黑客代码雨：canvas 只在「代码雨」皮肤下存在 ---------- */
  const rainHost = view.querySelector('.kb-story');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rainCanvas = null;
  let rainRaf = 0;
  let rainResize = null;

  const stopRain = () => {
    if (rainRaf) cancelAnimationFrame(rainRaf);
    rainRaf = 0;
    if (rainResize) {
      window.removeEventListener('resize', rainResize);
      rainResize = null;
    }
    if (rainCanvas && rainCanvas.parentNode) rainCanvas.remove();
    rainCanvas = null;
  };

  const startRain = () => {
    if (!rainHost || rainCanvas) return;
    rainCanvas = document.createElement('canvas');
    rainCanvas.className = 'kb-rain';
    rainCanvas.setAttribute('aria-hidden', 'true');
    rainHost.appendChild(rainCanvas);
    const ctx = rainCanvas.getContext('2d');
    if (!ctx) {
      rainCanvas.remove();
      rainCanvas = null;
      return;
    }
    const glyphs = '01{}();<>=+-*/#intforwhilecin>>a'.split('');
    const FS = 18;
    let cols = 0;
    let drops = [];
    let w = 1;
    let h = 1;

    const resize = () => {
      const rect = rainHost.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, Math.floor(rect.width));
      h = Math.max(1, Math.floor(rect.height));
      rainCanvas.width = Math.floor(w * dpr);
      rainCanvas.height = Math.floor(h * dpr);
      rainCanvas.style.width = w + 'px';
      rainCanvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / (FS + 4));
      drops = Array.from({ length: cols }, () => Math.random() * (h / FS));
    };
    resize();
    rainResize = resize;
    window.addEventListener('resize', rainResize, { passive: true });

    if (reduceMotion) {
      // 静态一帧：保留绿色字符纹理，不做动画
      ctx.fillStyle = 'rgba(0,0,0,.9)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = FS + 'px monospace';
      for (let i = 0; i < cols; i += 1) {
        for (let k = 0; k < 10; k += 1) {
          ctx.fillStyle = 'rgba(0,255,102,' + (0.5 - k * 0.04) + ')';
          ctx.fillText(glyphs[(i * 7 + k) % glyphs.length], i * (FS + 4) + 2, k * FS + FS);
        }
      }
      return;
    }

    let last = 0;
    const draw = (t) => {
      rainRaf = requestAnimationFrame(draw);
      if (t - last < 80) return;   // 约 12fps，省电
      last = t;
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = FS + 'px monospace';
      for (let i = 0; i < cols; i += 1) {
        const ch = glyphs[Math.floor(Math.random() * glyphs.length)];
        const x = i * (FS + 4) + 2;
        const y = drops[i] * FS;
        ctx.fillStyle = Math.random() > 0.97 ? 'rgba(200,255,215,.95)' : 'rgba(0,255,102,.72)';
        ctx.fillText(ch, x, y);
        if (y > h && Math.random() > 0.975) drops[i] = 0;
        drops[i] += 1;
      }
    };
    rainRaf = requestAnimationFrame(draw);
  };

  /* ---------- 零号口吻：路牌 chip + 纸页吐槽 / 终端开机日志 ----------
     创意 43/25/40/70：chip 只是指示，不说话；真正开口的两处共用 kb 域，
     同一时刻只留一处 —— 切模式先撤掉上一处，再按 zeroCanSpeak 决定要不要说。 */
  const toneChip = view.querySelector('[data-kb-tone]');
  const conceptBody = view.querySelector('[data-kb-concept]');
  const conceptDetails = conceptBody ? conceptBody.closest('details') : null;
  const bootAnchor = view.querySelector('.kb-read-module');
  const psstText = KB_PSST[slug] || '';
  let toneTimer = 0;

  const dropTone = () => {
    view.querySelectorAll('.kb-psst, .kb-boot').forEach((n) => n.remove());
  };

  const paintPsst = () => {
    if (!conceptBody || !psstText) return;
    const el = document.createElement('p');
    el.className = 'kb-psst';
    el.innerHTML = `<i class="kb-zero-px" aria-hidden="true"></i>零号悄悄说：${esc(psstText)}`;
    conceptBody.appendChild(el);
  };

  const paintBoot = () => {
    if (!bootAnchor) return;
    const el = document.createElement('p');
    el.className = 'kb-boot mono';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = KB_BOOT[slug] || '> 零号 v1.0 已上线，正在陪你读…';
    bootAnchor.insertAdjacentElement('afterend', el);
  };

  /* 上一次发言还占着 kb 域时，等它放开再补一次（模式已经变走就放弃） */
  const retryTone = (wantTerm) => {
    toneTimer = setTimeout(() => {
      toneTimer = 0;
      if ((document.documentElement.dataset.kb === 'term') !== wantTerm) return;
      if (wantTerm) {
        if (zeroCanSpeak('kb:boot', 'kb')) paintBoot();
      } else if (zeroCanSpeak('kb:psst', 'kb')) {
        paintPsst();
      }
    }, 3100);
  };

  const syncTone = (skin) => {
    clearTimeout(toneTimer);
    toneTimer = 0;
    if (toneChip) toneChip.textContent = skin === 'term' ? '终端记录模式' : '学长陪读中';
    dropTone();
    if (skin === 'term') {
      if (zeroCanSpeak('kb:boot', 'kb')) paintBoot();
      else retryTone(true);
    } else if (psstText && conceptBody && conceptDetails && conceptDetails.open) {
      if (zeroCanSpeak('kb:psst', 'kb')) paintPsst();
      else retryTone(false);
    }
  };

  if (conceptDetails && psstText) {
    conceptDetails.addEventListener('toggle', () => {
      if (!conceptDetails.open || document.documentElement.dataset.kb === 'term') return;
      if (view.querySelector('.kb-psst')) return;
      if (zeroCanSpeak('kb:psst', 'kb')) paintPsst();
    });
  }

  const applySkin = (skin) => {
    const s2 = SKINS.includes(skin) ? skin : 'paper';
    document.documentElement.dataset.kb = s2;
    skinBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kbSkin === s2)));
    syncTone(s2);
    if (s2 === 'matrix') startRain(); else stopRain();
  };
  let savedSkin = 'paper';
  try {
    const saved = localStorage.getItem(KB_SKIN_KEY);
    if (saved && SKINS.includes(saved)) savedSkin = saved;
    else if (localStorage.getItem(KB_LEGACY_KEY) === '1') savedSkin = 'term';
  } catch { /* 隐私模式 */ }
  applySkin(savedSkin);
  skinBtns.forEach((b) => {
    b.addEventListener('click', () => {
      applySkin(b.dataset.kbSkin);
      try { localStorage.setItem(KB_SKIN_KEY, b.dataset.kbSkin); } catch { /* 隐私模式 */ }
    });
  });

  return () => { clearTimeout(readTimer); if (artScrollRaf) cancelAnimationFrame(artScrollRaf); window.removeEventListener('scroll', onArtScroll); stopRain(); clearTimeout(toneTimer); dropTone(); };
}
