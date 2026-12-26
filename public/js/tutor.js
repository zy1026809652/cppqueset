/**
 * tutor.js —— AI 小精灵「零号」的前端
 *
 * 它浮在右下角，任何页面都在。
 * 在关卡页里它会知道当前是哪一关（只传关卡标题和知识点，不传测试数据）。
 *
 * 这里不负责「不给答案」——那是后端的事（system prompt + 出口过滤）。
 * 前端只做一件事：把回复安全地渲染出来。
 */

import { api } from './api.js?v=20261224g';
import { currentUser } from './auth.js?v=20261224g';
import { esc } from './ui.js?v=20261224g';
import { sfx } from './sound.js?v=20261224g';

let root = null;
let listEl = null;
let inputEl = null;
let sendBtn = null;
let isOpen = false;
let busy = false;
let history = [];
let greeted = false;

const QUICK = [
  '栈是什么？用生活里的例子讲讲',
  '为什么数组下标从 0 开始？',
  '代码一直 WA，我该从哪查？',
];

/** 只让 ``` 代码块、行内 `代码`、**加粗** 和换行生效，其余一律转义 */
function fmt(text) {
  return esc(String(text || ''))
    .replace(/```[a-zA-Z0-9+#]*\n([\s\S]*?)```/g, (_, code) => `<pre class="tutor-code">${code.trim()}</pre>`)
    .replace(/`([^`\n]{1,120})`/g, (_, code) => `<code class="mono">${code}</code>`)
    .replace(/\*\*([^*\n]{1,120})\*\*/g, (_, b) => `<strong>${b}</strong>`)
    .replace(/\n/g, '<br>');
}

function currentLevelSlug() {
  const m = /^#\/level\/([a-z0-9-]+)$/.exec(location.hash);
  return m ? m[1] : null;
}

function bubble(role, html) {
  const div = document.createElement('div');
  div.className = `tutor-msg is-${role}`;
  div.innerHTML = html;
  listEl.appendChild(div);
  listEl.scrollTop = listEl.scrollHeight;
  return div;
}

function showArticles(articles) {
  if (!articles || articles.length === 0) return;
  const wrap = document.createElement('div');
  wrap.className = 'tutor-arts';
  wrap.innerHTML = articles
    .map((a) => `<a href="#/knowledge/${esc(a.slug)}" class="tutor-art">
        <span class="tutor-art-title">${esc(a.title)}</span>
        ${a.hook ? `<span class="tutor-art-hook">${esc(a.hook)}</span>` : ''}
      </a>`)
    .join('');
  listEl.appendChild(wrap);
  listEl.scrollTop = listEl.scrollHeight;
}

function setBusy(v) {
  busy = v;
  if (sendBtn) {
    sendBtn.disabled = v;
    sendBtn.textContent = v ? '…' : '发';
  }
}

async function send(text, ctx = null) {
  const message = String(text || '').trim();
  if (!message || busy) return;

  inputEl.value = '';
  bubble('user', fmt(message));
  history.push({ role: 'user', content: message });
  setBusy(true);
  sfx.click();

  const pending = bubble('bot', '<span class="tutor-thinking">零号正在想…</span>');

  try {
    const body = {
      message,
      levelSlug: currentLevelSlug(),
      history: history.slice(-6),
    };
    if (ctx && typeof ctx === 'object') body.context = ctx;
    const payload = await api.post('/api/tutor/chat', body, { slowNotice: false, timeoutMs: 22000, retries: 0 });

    pending.remove();
    bubble('bot', fmt(payload.reply || '（它没说话）'));
    showArticles(payload.articles);

    if (payload.reply) history.push({ role: 'assistant', content: payload.reply });
    if (payload.mode === 'local' && !greeted) {
      greeted = true;
    }
  } catch (err) {
    pending.remove();
    bubble('bot', `<span class="tutor-err">${esc(err && err.message ? err.message : '网络不太好')}</span>`);
  } finally {
    setBusy(false);
    if (isOpen) inputEl.focus();
  }
}

function isAdminView() {
  return (
    document.body.classList.contains('admin') ||
    document.body.classList.contains('admin-mode') ||
    /^#\/admin\b/.test(location.hash)
  );
}

function syncAdminVisibility() {
  if (!root) return;
  const admin = isAdminView();
  if (admin && isOpen) close();
  root.hidden = admin;
}

function open() {
  if (isAdminView()) return;
  const fb = document.getElementById('fbPanel');
  const fbFab = document.getElementById('fbFab');
  if (fb && !fb.hidden) { fb.hidden = true; if (fbFab) fbFab.classList.remove('is-open'); }
  isOpen = true;
  root.classList.add('is-open');
  if (!listEl.dataset.welcomed) {
    listEl.dataset.welcomed = '1';
    bubble('bot', [
      '我是零号，住在编辑器角落的小精灵。',
      '',
      '概念、报错、思路卡住——都可以问我。',
      '<strong>但我不给答案，也不写完整代码。</strong>这个得你自己来。',
    ].join('\n'));
    const q = document.createElement('div');
    q.className = 'tutor-quick';
    q.innerHTML = QUICK.map((t) => `<button type="button" class="tutor-chip">${esc(t)}</button>`).join('');
    q.querySelectorAll('.tutor-chip').forEach((b) => {
      b.addEventListener('click', () => send(b.textContent));
    });
    listEl.appendChild(q);
    listEl.scrollTop = 0;
  }
  setTimeout(() => inputEl.focus(), 80);
}

function close() {
  isOpen = false;
  root.classList.remove('is-open');
}

function build() {
  root = document.createElement('div');
  root.className = 'tutor';
  root.innerHTML = `
    <button type="button" class="tutor-fab" aria-label="打开 AI 小精灵" title="问问零号">
      <span class="tutor-face" aria-hidden="true">
        <i class="tf tf-ear tf-ear-l"></i><i class="tf tf-ear tf-ear-r"></i>
        <i class="tutor-eye tf-eye-l"></i><i class="tutor-eye tf-eye-r"></i>
        <i class="tf tf-nose"></i><i class="tf tf-mouth"></i><i class="tf tf-mark"></i>
      </span>
    </button>
    <section class="tutor-panel" aria-label="AI 小精灵" role="dialog" aria-modal="false">
      <header class="tutor-head">
        <span class="tutor-name">零号 <em>AI 陪练</em></span>
        <span style="display:inline-flex;gap:4px;align-items:center">
          <button type="button" class="tutor-clear" aria-label="清空对话" title="新开一问（清空对话）" style="background:none;border:0;color:inherit;opacity:.75;font-size:12px;cursor:pointer;padding:2px 6px">清空</button>
          <button type="button" class="tutor-close" aria-label="收起">×</button>
        </span>
      </header>
      <p style="margin:0;padding:6px 12px;font-size:11px;opacity:.75;line-height:1.5">你问的内容会发给 AI 服务商用于生成回复。请不要写真实姓名、电话或家庭住址。</p>
      <div class="tutor-list" role="log" aria-live="polite"></div>
      <form class="tutor-form">
        <input class="tutor-input" type="text" maxlength="500" autocomplete="off"
               placeholder="问概念、问报错，别问答案…" aria-label="输入问题">
        <span class="tutor-cnt mono" style="font-size:10.5px;opacity:.6;padding:0 4px;align-self:center">0/500</span>
        <button class="tutor-send" type="submit">发</button>
      </form>
    </section>`;

  document.body.appendChild(root);

  listEl = root.querySelector('.tutor-list');
  inputEl = root.querySelector('.tutor-input');
  sendBtn = root.querySelector('.tutor-send');

  root.querySelector('.tutor-fab').addEventListener('click', () => {
    if (isOpen) close();
    else open();
  });
  root.querySelector('.tutor-close').addEventListener('click', close);
  const cntEl = root.querySelector('.tutor-cnt');
  inputEl.addEventListener('input', () => {
    if (cntEl) cntEl.textContent = `${inputEl.value.length}/500`;
  });
  root.querySelector('.tutor-clear')?.addEventListener('click', () => {
    history = [];
    listEl.innerHTML = '';
    delete listEl.dataset.welcomed;
    open();
  });
  let lastSlug = currentLevelSlug();
  window.addEventListener('hashchange', () => {
    syncAdminVisibility();
    const cur = currentLevelSlug();
    if (cur && cur !== lastSlug) {
      lastSlug = cur;
      history = [];
    }
  });
  syncAdminVisibility();

  root.querySelector('.tutor-form').addEventListener('submit', (e) => {
    e.preventDefault();
    send(inputEl.value);
  });

  // Esc 收起，但不要抢走编辑器里的 Esc（CodeMirror 用它退出多光标）
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) close();
  });
}

function askZero(detail = {}) {
  if (isAdminView()) return;
  if (!root) {
    if (!currentUser()) return;
    build();
  }
  open();
  if (detail.openOnly) return;
  const prompt = String(detail.prompt || '').trim();
  if (prompt) send(prompt, detail.context || null);
}

let askBound = false;

export function initTutor() {
  if (!askBound) {
    askBound = true;
    window.__CQTutorAsk = askZero;
    window.addEventListener('cq:tutor-ask', (e) => askZero((e && e.detail) || {}));
  }
  if (root) {
    syncAdminVisibility();
    return;
  }
  // 没登录不挂——登录页放个陪练没有意义，而且它会调需要登录的接口
  if (!currentUser()) return;
  build();
}
