/**
 * feedback.js —— 需求箱（学生端）
 *
 * 右下角一个永远在那儿的按钮，点开就能提需求。
 * 不挂在任何路由上，登录后全局可用；没登录不显示。
 *
 * 为什么做成浮层而不是单独一页：需求是"顺手想到"的，
 * 让他切页面、找入口、再回来，九成就不提了。
 */

import { sfx } from './sound.js?v=20261224g';

const CATEGORY_LABEL = {
  level: '想要新关卡',
  feature: '功能建议',
  bug: '发现问题',
  other: '其他',
};

const MAX_LEN = 1000;

function csrfToken() {
  const m = document.cookie.match(/(?:^|;\s*)cs_crf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && method !== 'HEAD') headers['X-CSRF-Token'] = csrfToken();
  const res = await fetch(path, {
    method,
    headers,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const raw = await res.text();
  let data = null;
  if (raw) { try { data = JSON.parse(raw); } catch { data = null; } }
  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || `请求失败（${res.status}）`;
    throw new Error(msg);
  }
  return data;
}

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function relTime(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const d = Math.max(0, Date.now() - t);
  const m = Math.floor(d / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const day = Math.floor(h / 24);
  if (day < 30) return `${day} 天前`;
  return new Date(iso).toLocaleDateString('zh-CN');
}

function toast(message, bad = false) {
  let el = document.getElementById('fbToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fbToast';
    el.className = 'fb-toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.toggle('is-bad', bad);
  el.classList.add('is-on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('is-on'), 2600);
}

function mount() {
  if (document.getElementById('fbFab')) return;

  const fab = document.createElement('button');
  fab.id = 'fbFab';
  fab.type = 'button';
  fab.className = 'fb-fab';
  fab.setAttribute('aria-label', '提个需求');
  fab.innerHTML = `
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
      <path d="M12 3.2c3.4 0 6 2.5 6 5.7 0 2.2-1.2 3.7-2.3 4.7-.5.5-.8.9-.9 1.4l-.2 1.2H9.4l-.2-1.2c-.1-.5-.4-.9-.9-1.4C7.2 12.6 6 11.1 6 8.9c0-3.2 2.6-5.7 6-5.7z"
            fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M9.6 19h4.8M10.4 21.2h3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
    <span>提需求</span>
    <i class="fb-fab-dot" hidden></i>`;

  const panel = document.createElement('div');
  panel.id = 'fbPanel';
  panel.className = 'fb-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', '提个需求');
  panel.hidden = true;
  panel.innerHTML = `
    <div class="fb-head">
      <b>提个需求</b>
      <button type="button" class="fb-close" id="fbClose" aria-label="关闭">×</button>
    </div>
    <p class="fb-sub">卡在哪、想要什么、哪里不对劲——写下来，被老师回复即可自动获得 +80 积分！</p>
    <div class="fb-cats" id="fbCats">
      ${Object.entries(CATEGORY_LABEL).map(([k, v], i) => `
        <button type="button" class="fb-cat${i === 0 ? ' is-on' : ''}" data-cat="${k}">${v}</button>`).join('')}
    </div>
    <textarea id="fbText" maxlength="${MAX_LEN}" rows="4"
      placeholder="比如：第 35 关的逆序对，题意里「严格大于」我没看懂……"></textarea>
    <div class="fb-foot">
      <span class="fb-count" id="fbCount">0 / ${MAX_LEN}（至少 4 个字）</span>
      <button type="button" class="fb-send" id="fbSend">提交</button>
    </div>
    <div class="fb-mine" id="fbMine"></div>`;

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  let category = 'level';

  fab.addEventListener('click', () => {
    const opening = panel.hidden;
    if (opening) {
      const tClose = document.querySelector('.tutor.is-open .tutor-close');
      if (tClose) tClose.click();
    }
    panel.hidden = !panel.hidden;
    fab.classList.toggle('is-open', !panel.hidden);
    if (!panel.hidden) {
      const dot = fab.querySelector('.fb-fab-dot');
      if (dot) dot.hidden = true;
      loadMine();
      setTimeout(() => document.getElementById('fbText').focus(), 60);
    }
  });

  const closeFb = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    fab.classList.remove('is-open');
    fab.focus();
  };

  document.getElementById('fbClose').addEventListener('click', closeFb);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) closeFb();
  });

  document.getElementById('fbCats').addEventListener('click', (e) => {
    const btn = e.target.closest('.fb-cat');
    if (!btn) return;
    category = btn.dataset.cat;
    panel.querySelectorAll('.fb-cat').forEach((x) => x.classList.toggle('is-on', x === btn));
  });

  const text = document.getElementById('fbText');
  const count = document.getElementById('fbCount');
  text.addEventListener('input', () => {
    const len = text.value.trim().length;
    count.textContent = len < 4 ? `${len} / ${MAX_LEN}（至少 4 个字）` : `${len} / ${MAX_LEN}`;
  });

  document.getElementById('fbSend').addEventListener('click', async () => {
    const content = text.value.trim();
    if (content.length < 4) { toast('再多写几个字吧（至少 4 个）', true); text.focus(); return; }
    const btn = document.getElementById('fbSend');
    btn.disabled = true;
    btn.textContent = '提交中…';
    try {
      await api('/api/feedback', { method: 'POST', body: { content, category } });
      text.value = '';
      count.textContent = `0 / ${MAX_LEN}（至少 4 个字）`;
      toast('收到啦，老师会在后台看到。');
      flyPaper(panel);
      loadMine();
    } catch (err) {
      toast(err.message || '提交失败，稍后再试', true);
    } finally {
      btn.disabled = false;
      btn.textContent = '提交';
    }
  });

  function flyPaper(host) {
    const note = document.createElement('span');
    note.className = 'fb-paper-fly';
    note.setAttribute('aria-hidden', 'true');
    note.textContent = '给老师';
    host.appendChild(note);
    try { sfx.tick(); } catch { /* 音效未加载时静默 */ }
    setTimeout(() => note.remove(), 500);
  }

  let showAllMine = false;
  async function loadMine(silent = false) {
    const box = document.getElementById('fbMine');
    if (!silent && box && !box.innerHTML) box.innerHTML = '<div class="fb-mine-t">正在读取历史记录…</div>';
    try {
      const data = await api('/api/feedback/mine');
      const items = (data && data.items) || [];
      const todayCount = Number(data && data.todayCount) || 0;
      const dailyLimit = Number(data && data.dailyLimit) || 10;
      const subEl = panel.querySelector('.fb-sub');
      if (subEl) {
        const left = Math.max(0, dailyLimit - todayCount);
        subEl.textContent = `卡在哪、想要什么、哪里不对劲——被老师回复即可自动获得 +80 积分！（今日还可提 ${left}/${dailyLimit} 条）`;
      }
      const replied = items.filter((it) => it.admin_reply);
      if (replied.length) {
        const latestKey = String(replied[0].id) + ':' + String(replied[0].admin_reply).length;
        let seenKey = '';
        try { seenKey = localStorage.getItem('cq:fb:seen') || ''; } catch {}
        const dot = fab.querySelector('.fb-fab-dot');
        if (silent && dot && seenKey !== latestKey) dot.hidden = false;
        if (!silent) { try { localStorage.setItem('cq:fb:seen', latestKey); } catch {} }
      }
      if (!box) return;
      if (!items.length) {
        box.innerHTML = '<div class="fb-mine-t" style="opacity:.7">还没有提过需求，写一条试试吧～</div>';
        return;
      }
      const shown = showAllMine ? items : items.slice(0, 4);
      box.innerHTML = `<div class="fb-mine-t">我提过的（共 ${items.length} 条）</div>` + shown.map((it) => `
        <div class="fb-mine-i">
          <span class="fb-mine-s ${it.status === 'done' ? 'is-done' : ''}">${it.status === 'done' ? '已处理' : '待处理'}</span>
          <span class="fb-mine-s" style="opacity:.75">${esc(CATEGORY_LABEL[it.category] || '其他')}</span>
          <span class="fb-mine-c">${esc(it.content)}</span>
          <span class="fb-mine-d">${relTime(it.created_at)}</span>
          ${it.admin_reply ? `<div class="fb-mine-r">老师：${esc(it.admin_reply)} <span class="fb-mine-s is-done" style="margin-left:6px">已奖励 +80 积分</span></div>` : ''}
        </div>`).join('')
        + (items.length > 4 ? `<button type="button" class="link" data-fb-more style="margin-top:6px;font-size:12px">${showAllMine ? '收起历史' : `展开全部（共 ${items.length} 条）`}</button>` : '');
      const moreBtn = box.querySelector('[data-fb-more]');
      if (moreBtn) moreBtn.addEventListener('click', () => { showAllMine = !showAllMine; loadMine(); });
    } catch {
      if (!silent && box) {
        box.innerHTML = '<div class="fb-mine-t">记录加载失败 <button type="button" class="link" data-fb-retry style="margin-left:6px">重试</button></div>';
        box.querySelector('[data-fb-retry]')?.addEventListener('click', () => loadMine());
      }
    }
  }
  loadMine(true);
}

async function tryMount() {
  if (document.getElementById('fbFab')) return;
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.user) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount, { once: true });
    } else {
      mount();
    }
  } catch {
    /* 未登录或接口异常：不显示入口，静默 */
  }
}

tryMount();

// SPA 登录后（未刷新页面）自动挂载需求箱入口
if (document.body) {
  new MutationObserver(() => {
    if (document.body.dataset.role && !document.getElementById('fbFab')) {
      tryMount();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-role'] });
}
