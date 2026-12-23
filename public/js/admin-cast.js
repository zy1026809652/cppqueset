/**
 * admin-cast.js —— 匿名错因卡片投屏（创意 32）
 *
 * 老师后台右上角「投屏讲评」→ 三页全屏：
 *   1. 今日错因分布（不带姓名/学号）
 *   2. 一张通用易错片段 + 白话解读（按最多的错因取）
 *   3. 一句回去改的动作
 * 数据只来自老师主动点开时的一次 overview / submissions 读取，不轮询、不写库。
 */

const CARDS = {
  CE: {
    title: '少一个分号，整段都不跑',
    code: 'int main() {\n    int a, b;\n    cin >> a >> b\n    cout << a + b;\n}',
    say: '编译器停在 cin 那一行，先看上一行末尾有没有分号。C++ 不会替你猜。',
    act: '回去看自己的第 1 个 error，只改那一行，再交一次。',
  },
  WA: {
    title: '程序能跑，答案不对',
    code: 'for (int i = 1; i < n; i++) {\n    sum += i;   // n 本身没加进去\n}',
    say: '循环边界差一，是 WA 里最常见的一种。先拿样例在纸上走一遍最后两步。',
    act: '把样例输进去，对照你的输出和正确输出，找出第一处不一样。',
  },
  TLE: {
    title: '跑得完，但太慢',
    code: 'for (int i = 0; i < n; i++)\n    for (int j = 0; j < n; j++)\n        ...',
    say: '两层循环在 n 很大时会很慢。先看能不能把其中一层换成一次计算。',
    act: '检查循环里有没有重复算同一个东西，能提到循环外就提出来。',
  },
};

function injectStyle() {
  if (document.getElementById('adminCastStyle')) return;
  const style = document.createElement('style');
  style.id = 'adminCastStyle';
  style.textContent = `
.ac-open { margin-left: 8px; }
.ac { position: fixed; inset: 0; z-index: 9999; display: flex; background: #080b16; color: #e2e8f0; }
.ac-stage { display: flex; flex-direction: column; width: min(1100px, 94vw); height: 100%; margin: 0 auto; padding: 26px 30px 18px; }
.ac-page { flex: 1; overflow: auto; }
.ac-page h2 { margin: 0 0 18px; font-size: 31px; color: #fff; }
.ac-bars { display: grid; gap: 14px; margin-top: 18px; }
.ac-bar { display: flex; align-items: center; gap: 12px; font-size: 21px; }
.ac-bar b { min-width: 90px; color: #e2e8f0; }
.ac-bar i { display: block; height: 18px; background: #22d3ee; }
.ac-bar span { font-family: var(--font-mono); color: #a5f3fc; }
.ac-card { margin-top: 16px; padding: 18px 22px; border: 1px solid #334155; background: #0f172a; }
.ac-card h3 { margin: 0 0 10px; font-size: 23px; color: #fbbf24; }
.ac-card pre { margin: 12px 0; padding: 14px; background: #020617; color: #67e8f9; font-size: 19px; overflow: auto; }
.ac-card p { font-size: 21px; line-height: 1.7; color: #cbd5e1; }
.ac-foot { display: flex; align-items: center; gap: 10px; padding-top: 10px; border-top: 1px solid #1e293b; }
.ac-foot .sp { flex: 1; }
.ac-foot .btn { border-color: #334155; color: #cbd5e1; background: #0f172a; }
.ac-tip { font-size: 15px; color: #67e8f9; }
@media (max-width: 720px) { .ac-stage { width: 100%; padding: 16px 14px 12px; } .ac-page h2 { font-size: 24px; } .ac-card p { font-size: 18px; } .ac-bar { font-size: 18px; } }
`;
  document.head.appendChild(style);
}

async function getJSON(path) {
  const res = await fetch(path, { credentials: 'same-origin' });
  if (!res.ok) throw new Error('读取失败');
  return res.json();
}

function countsFrom(rows) {
  const c = { CE: 0, WA: 0, TLE: 0, AC: 0 };
  rows.forEach((s) => { if (c[s.verdict] !== undefined) c[s.verdict] += 1; });
  return c;
}

function openCast(allRows) {
  const d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const localKey = (v) => {
    const t = new Date(v);
    if (Number.isNaN(t.getTime())) return '';
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  };
  const rows = (allRows || []).filter((s) => localKey(s.createdAt) === key);
  const c = countsFrom(rows);
  const top = ['CE', 'WA', 'TLE'].sort((a, b) => c[b] - c[a])[0] || 'CE';
  const card = CARDS[top];
  const max = Math.max(1, c.CE, c.WA, c.TLE);
  let page = 0;
  const el = document.createElement('div');
  el.className = 'ac';
  const bar = (key, label) => `<div class="ac-bar"><b>${label}</b><i style="width:${Math.round((c[key] / max) * 48)}%"></i><span>${c[key]} 次</span></div>`;
  el.innerHTML = `
    <div class="ac-stage">
      <div class="ac-page" data-ac-page>
        <h2>今天的卡点</h2>
        ${rows.length
          ? `<p style="color:#94a3b8">今天 ${rows.length} 次提交 · 不显示任何姓名与学号</p>
             <div class="ac-bars">${bar('CE', '▲ 编译错')}${bar('WA', '■ 答案不对')}${bar('TLE', '— 超时')}</div>`
          : '<p style="color:#94a3b8">今天还没攒够数据，先看这张卡。</p>'}
      </div>
      <div class="ac-foot">
        <span class="ac-tip">按空格往后翻，想回去按 ←</span>
        <span class="sp"></span>
        <button type="button" class="btn btn-ghost btn-sm" data-ac-prev>← 退一格</button>
        <button type="button" class="btn btn-ghost btn-sm" data-ac-exit>退出</button>
        <span class="ac-num" data-ac-num>1/3</span>
      </div>
    </div>`;
  document.body.appendChild(el);

  const pageEl = el.querySelector('[data-ac-page]');
  const numEl = el.querySelector('[data-ac-num]');
  const prev = el.querySelector('[data-ac-prev]');
  const paint = () => {
    prev.disabled = page === 0;
    numEl.textContent = `${page + 1}/3`;
    if (page === 0) {
      pageEl.innerHTML = `<h2>今天的卡点</h2>
        ${rows.length
          ? `<p style="color:#94a3b8">今天 ${rows.length} 次提交 · 不显示任何姓名与学号</p>
             <div class="ac-bars">${bar('CE', '▲ 编译错')}${bar('WA', '■ 答案不对')}${bar('TLE', '— 超时')}</div>`
          : '<p style="color:#94a3b8">今天还没攒够数据，先看这张卡。</p>'}`;
    } else if (page === 1) {
      pageEl.innerHTML = `<h2>一张通用错因卡</h2>
        <p style="color:#94a3b8">这张卡不是谁的代码，是我们一起会踩的坑。</p>
        <div class="ac-card"><h3>${card.title}</h3><pre>${card.code}</pre><p>${card.say}</p></div>`;
    } else {
      pageEl.innerHTML = `<h2>回去改一个地方</h2>
        <div class="ac-card"><p>${card.act}</p></div>`;
    }
  };
  const go = (d) => { page = Math.min(2, Math.max(0, page + d)); paint(); };
  const close = () => { document.removeEventListener('keydown', onKey, true); el.remove(); };
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  }
  el.querySelector('[data-ac-prev]').addEventListener('click', () => go(-1));
  el.querySelector('[data-ac-exit]').addEventListener('click', close);
  document.addEventListener('keydown', onKey, true);
  paint();
}

let booted = false;
let watching = false;
function watchLogin() {
  if (watching) return;
  watching = true;
  const login = document.querySelector('#login');
  if (!login) return;
  const obs = new MutationObserver(() => {
    if (!login.hidden) return;
    obs.disconnect();
    watching = false;
    setTimeout(bootAdminCast, 400);
  });
  obs.observe(login, { attributes: true, attributeFilter: ['hidden'] });
  setTimeout(() => { obs.disconnect(); watching = false; }, 60000);
}

async function bootAdminCast() {
  if (booted) return;
  if (document.body.dataset.adminCast === 'off') return;
  injectStyle();
  const who = document.querySelector('.who');
  if (!who) return; // 主站 #/admin 挂载前不把按钮孤立挂到 body
  let me;
  try { me = await getJSON('/api/auth/me'); } catch { return; }
  if (!me || !me.user || me.user.role !== 'teacher') { watchLogin(); return; }
  if (document.querySelector('.ac-open')) { booted = true; return; }
  booted = true;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-ghost btn-sm ac-open';
  btn.textContent = '投屏讲评';
  who.insertBefore(btn, who.firstChild);
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const data = await getJSON('/api/admin/submissions?limit=100');
      openCast((data && data.submissions) || []);
    } catch {
      openCast([]);
    } finally {
      btn.disabled = false;
    }
  });
}

function disposeAdminCast() {
  booted = false;
  document.querySelectorAll('.ac-open, .ac').forEach((el) => el.remove());
  document.body.classList.remove('ad-casting');
}

window.CQAdminCastInit = bootAdminCast;
window.CQAdminCastDispose = disposeAdminCast;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootAdminCast, { once: true });
} else {
  bootAdminCast();
}
