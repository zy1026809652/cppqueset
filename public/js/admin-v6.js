'use strict';
/**
 * admin-v6.js —— 教师后台教学工作台增强（主题同步 / 投屏隐私 / 课堂简报 /
 *                 班级对比 / 高频卡关预警 / 批量奖惩·解锁·调班 / 抽屉快捷操作 / 提交搜索）
 *
 * 100% 复用现有已鉴权后端接口（/api/admin/*），不改后端数据结构；
 * 同时兼容独立页 /admin.html 与主站内嵌路由 #/admin（暴露 window.CQAdminV6Init）。
 */
(function () {
  if (!document.body.classList.contains('admin') && !document.body.classList.contains('admin-mode')) return;

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const LS = {
    get(k, d) {
      try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; }
    },
    set(k, v) {
      try { localStorage.setItem(k, String(v)); } catch { /* 隐私模式忽略 */ }
    },
  };

  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const S = () => {
    try { if (typeof state !== 'undefined' && state) return state; } catch { /* 未定义 */ }
    return (typeof window !== 'undefined' && window.state) || {};
  };

  function csrfToken() {
    const m = document.cookie.match(/(?:^|;\s*)cs_crf=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function apiCall(path, opts) {
    if (typeof window.api === 'function') return window.api(path, opts);
    const { method = 'GET', body } = opts || {};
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
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.error && data.error.message) || `请求失败（${res.status}）`);
    return data;
  }

  function showToast(msg, bad) {
    if (typeof window.toast === 'function') { window.toast(msg, bad); return; }
    let t = $('#adToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'adToast';
      t.className = 'ad-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('is-on'), 2400);
  }

  function switchTab(name) {
    const btn = $(`#tabs [data-tab="${name}"]`);
    if (btn) btn.click();
  }

  function isActiveRecent(s) {
    return s && s.lastActiveAt && (Date.now() - new Date(s.lastActiveAt).getTime()) < 7 * 86400000;
  }

  // ── 1. 顶栏快捷控制：主题切换 / 投屏隐私 / 命令面板 ─────────────────────
  function syncThemeBtn() {
    const btn = $('#adminThemeBtn');
    if (!btn) return;
    const isDark = document.documentElement.dataset.theme === 'dark';
    btn.textContent = isDark ? '☀ 浅色' : '☾ 深色';
    btn.setAttribute('aria-pressed', String(isDark));
  }

  function syncPrivacyBtn() {
    const btn = $('#adminPrivacyBtn');
    const on = document.body.classList.contains('ad-privacy');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? '隐私已开' : '隐私打码';
    }
  }

  function wireTopbarControls() {
    const savedTheme = LS.get('cq:theme', '');
    if ((savedTheme === 'dark' || savedTheme === 'light') && !document.body.classList.contains('admin-mode')) {
      document.documentElement.dataset.theme = savedTheme;
    }
    syncThemeBtn();

    if (!window.__cqAdminV6ThemeObs) {
      window.__cqAdminV6ThemeObs = true;
      new MutationObserver(() => syncThemeBtn()).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
    }

    if (LS.get('cq:admin:privacy', '0') === '1') {
      document.body.classList.add('ad-privacy');
    }
    syncPrivacyBtn();

    const themeBtn = $('#adminThemeBtn');
    if (themeBtn && !themeBtn.dataset.v6) {
      themeBtn.dataset.v6 = '1';
      themeBtn.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        LS.set('cq:theme', next);
        syncThemeBtn();
        showToast(next === 'dark' ? '已切换至深色控制台' : '已切换至浅色控制台');
      });
    }

    const who = document.querySelector('#app > .topbar .who');
    if (who && !document.getElementById('adminFxTierBtn')) {
      const fxBtn = document.createElement('button');
      fxBtn.type = 'button';
      fxBtn.className = 'ad-icon-pill cq-fxt-btn';
      fxBtn.id = 'adminFxTierBtn';
      fxBtn.dataset.fxTierBtn = '1';
      fxBtn.setAttribute('aria-haspopup', 'dialog');
      fxBtn.setAttribute('aria-expanded', 'false');
      fxBtn.title = '调节全局特效档位（全关→顶级/4K超分 11档）';
      fxBtn.innerHTML = '✦ <span data-fx-tier-label>特效·炫酷</span>';
      if (themeBtn && themeBtn.parentNode === who) {
        who.insertBefore(fxBtn, themeBtn.nextSibling);
      } else {
        who.appendChild(fxBtn);
      }
    }
    if (window.CQFxTier && typeof window.CQFxTier.syncTriggers === 'function') {
      window.CQFxTier.syncTriggers();
    }

    const privBtn = $('#adminPrivacyBtn');
    if (privBtn && !privBtn.dataset.v6) {
      privBtn.dataset.v6 = '1';
      privBtn.addEventListener('click', () => {
        const on = document.body.classList.toggle('ad-privacy');
        LS.set('cq:admin:privacy', on ? '1' : '0');
        syncPrivacyBtn();
        showToast(on ? '投屏隐私已开启：学号已自动打码' : '投屏隐私已关闭');
      });
    }

    const cmdBtn = $('#adminCmdBtn');
    if (cmdBtn && !cmdBtn.dataset.v6) {
      cmdBtn.dataset.v6 = '1';
      cmdBtn.addEventListener('click', () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      });
    }

    const toolBtn = $('#adminClassToolBtn');
    if (toolBtn && !toolBtn.dataset.v6) {
      toolBtn.dataset.v6 = '1';
      toolBtn.addEventListener('click', () => openClassToolModal());
    }

    const scBtn = $('#adminShortcutBtn');
    if (scBtn && !scBtn.dataset.v6) {
      scBtn.dataset.v6 = '1';
      scBtn.addEventListener('click', openShortcutModal);
    }
  }

  // ── 2. 今日问候条与一键课堂简报 ────────────────────────────────────────
  function buildTodayBar() {
    const bar = $('#adTodayBar');
    if (!bar || bar.dataset.v6) return;
    bar.dataset.v6 = '1';
    const hr = new Date().getHours();
    const greet = hr < 12 ? '上午好' : (hr < 18 ? '下午好' : '晚上好');
    const dateStr = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
    bar.innerHTML = `
      <div class="ad-today-bar-title">
        <strong>${greet}，老师</strong>
        <span>${esc(dateStr)} · 教学数据实时同步中</span>
      </div>
      <div class="ad-today-bar-acts">
        <button type="button" class="btn sm" id="adCopyBriefBtn">复制今日课堂简报</button>
        <button type="button" class="btn sm" id="adTodayRefreshBtn">刷新数据</button>
      </div>`;

    $('#adCopyBriefBtn')?.addEventListener('click', copyClassBrief);
    $('#adTodayRefreshBtn')?.addEventListener('click', () => {
      $('#refreshStudents')?.click();
      showToast('正在刷新教学数据…');
    });

    if (!$('#adQuickBar') && bar.parentNode) {
      const qb = document.createElement('div');
      qb.id = 'adQuickBar';
      qb.className = 'ad-quick-bar';
      qb.innerHTML = `
        <button type="button" class="ad-quick-btn" data-qtab="homework" data-qact="compose">
          <span class="ad-quick-ico">📝</span>
          <span class="ad-quick-meta"><b>发布班级作业</b><span>一键布置并通知学生</span></span>
        </button>
        <button type="button" class="ad-quick-btn" data-qtab="homework" data-qact="grade">
          <span class="ad-quick-ico">✅</span>
          <span class="ad-quick-meta"><b>批改作业</b><span>查看提交 · 评分写评语</span></span>
        </button>
        <button type="button" class="ad-quick-btn" data-qtab="messages" data-qact="compose">
          <span class="ad-quick-ico">✉️</span>
          <span class="ad-quick-meta"><b>给学生留言</b><span>直达学生端醒目留言箱</span></span>
        </button>
        <button type="button" class="ad-quick-btn" data-qtab="students" data-qact="cohort">
          <span class="ad-quick-ico">🏫</span>
          <span class="ad-quick-meta"><b>实时分班与名册</b><span>行内切换 / 勾选批量分班</span></span>
        </button>`;
      bar.parentNode.insertBefore(qb, bar.nextSibling);
      qb.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-qtab]');
        if (!btn) return;
        switchTab(btn.dataset.qtab);
      });
    }
  }

  function copyClassBrief() {
    const st = S();
    const students = Array.isArray(st.students) ? st.students : [];
    const levels = Array.isArray(st.levels) ? st.levels : [];
    const t = st.today || {};
    const ac = Number(t.AC) || 0;
    const totalSub = (Number(t.AC) || 0) + (Number(t.CE) || 0) + (Number(t.WA) || 0) + (Number(t.TLE) || 0) + (Number(t.RE) || 0);
    const acRate = totalSub ? Math.round((ac / totalSub) * 100) : 0;
    const active7 = students.filter(isActiveRecent).length;
    const risk = students.filter((s) => s.atRisk).length;
    const hard = levels
      .filter((l) => l.passRate !== null && l.passRate !== undefined && Number(l.attempted ?? l.submittedCount ?? 0) > 0)
      .slice()
      .sort((a, b) => Number(a.passRate) - Number(b.passRate))
      .slice(0, 3)
      .map((l) => `#${l.orderIndex} ${l.title}（通过率 ${l.passRate}%）`);

    const lines = [
      `【C++ 闯关课堂简报 · ${new Date().toLocaleDateString('zh-CN')}】`,
      `在读学生：${students.length} 人（本周活跃 ${active7} 人 / 7 天未动 ${risk} 人）`,
      `今日提交：${totalSub} 次（通过 ${ac} 次，通过率 ${acRate}%｜CE ${t.CE || 0} / WA ${t.WA || 0} / TLE ${t.TLE || 0}）`,
      hard.length ? `重点卡点关卡：${hard.join('；')}` : '重点卡点关卡：暂无低通过率关卡',
    ];
    const text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('今日课堂简报已复制到剪贴板'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('今日课堂简报已复制');
    }
  }

  // ── 3 & 4. 班级横向对比 + 高频卡关预警（Bento 双卡）──────────────────────
  let lastInsightSig = '';
  function renderInsights(force) {
    const slot = $('#adInsightsSlot');
    if (!slot) return;
    const st = S();
    const students = Array.isArray(st.students) ? st.students : [];
    const levels = Array.isArray(st.levels) ? st.levels : [];
    const sig = `${students.length}|${levels.length}|${(st.today && st.today.total) || 0}|${students.reduce((a, x) => a + Number(x.passedCount || 0), 0)}`;
    if (!force && sig === lastInsightSig && slot.children.length) return;
    lastInsightSig = sig;

    // 3. 班级横向对比
    const groups = new Map();
    for (const s of students) {
      const key = s.cohort || '未分班';
      if (!groups.has(key)) groups.set(key, { name: key, count: 0, active: 0, risk: 0, sumPassed: 0, sumTotal: 0 });
      const g = groups.get(key);
      g.count += 1;
      if (isActiveRecent(s)) g.active += 1;
      if (s.atRisk) g.risk += 1;
      g.sumPassed += Number(s.passedCount || 0);
      g.sumTotal += Math.max(1, Number(s.totalLevels || 58));
    }
    const classRows = Array.from(groups.values()).sort((a, b) => b.count - a.count).slice(0, 6);

    const classHtml = classRows.length
      ? classRows.map((g) => {
          const avgPass = Math.round((g.sumPassed / Math.max(1, g.sumTotal)) * 100);
          const avgCount = (g.sumPassed / Math.max(1, g.count)).toFixed(1);
          const barCls = avgPass >= 50 ? 'is-ok' : (avgPass >= 20 ? '' : 'is-warn');
          return `<button type="button" class="ad-class-row" data-jump-cohort="${esc(g.name)}">
            <div class="ad-row-top">
              <b>${esc(g.name)}</b>
              <span>均过 ${avgCount} 关（${avgPass}%）</span>
            </div>
            <div class="ad-mini-bar ${barCls}"><i style="width:${Math.min(100, Math.max(4, avgPass))}%"></i></div>
            <div class="ad-row-meta">
              <span>${g.count} 人</span>
              <span>本周活跃 ${g.active} 人</span>
              ${g.risk ? `<span style="color:var(--ad-bad)">掉队 ${g.risk} 人</span>` : '<span>无掉队</span>'}
            </div>
          </button>`;
        }).join('')
      : '<p class="muted" style="margin:8px 0">暂无班级学生数据，可先前往「班级」页建号。</p>';

    // 4. 高频卡关预警（按通过率从低到高，辅以平均提示数；兼容 attempted/passed/avgHintLevel 字段）
    const hardRows = levels
      .filter((l) => l.passRate !== null && l.passRate !== undefined && Number(l.attempted ?? l.submittedCount ?? 0) > 0)
      .slice()
      .sort((a, b) => Number(a.passRate) - Number(b.passRate) || Number(b.avgHintLevel ?? b.avgHints ?? 0) - Number(a.avgHintLevel ?? a.avgHints ?? 0))
      .slice(0, 5);

    const hotHtml = hardRows.length
      ? hardRows.map((l) => {
          const rate = Math.max(0, Math.min(100, Number(l.passRate)));
          const barCls = rate < 45 ? 'is-bad' : (rate < 70 ? 'is-warn' : 'is-ok');
          const att = Number(l.attempted ?? l.submittedCount ?? 0);
          const pas = Number(l.passed ?? l.passedCount ?? 0);
          const avgH = Number(l.avgHintLevel ?? l.avgHints ?? 0);
          return `<button type="button" class="ad-hot-row" data-jump-section="${esc(l.section || '')}">
            <div class="ad-row-top">
              <b>#${String(l.orderIndex || '').padStart(2, '0')} · ${esc(l.title)}</b>
              <span style="color:${rate < 50 ? 'var(--ad-bad)' : 'var(--ad-ink-2)'}">${rate}% 通过</span>
            </div>
            <div class="ad-mini-bar ${barCls}"><i style="width:${Math.max(4, rate)}%"></i></div>
            <div class="ad-row-meta">
              <span>${esc(l.section || '未分类')}</span>
              <span>提交 ${att} 人 · 过 ${pas} 人</span>
              <span>均用提示 ${avgH.toFixed(1)}</span>
            </div>
          </button>`;
        }).join('')
      : '<p class="muted" style="margin:8px 0">暂无学生提交记录，提交后这里会自动标出卡点关卡。</p>';

    slot.innerHTML = `
      <section class="ad-insight-card" id="adClassCompare">
        <div class="ad-insight-head">
          <h3>班级横向对比</h3>
          <div style="display:flex;align-items:center;gap:8px;">
            <span>点击班级直达名单</span>
            <button type="button" class="btn sm" id="adPrintClassReportBtn">打印报表</button>
          </div>
        </div>
        <div class="ad-insight-list">${classHtml}</div>
      </section>
      <section class="ad-insight-card" id="adHotLevels">
        <div class="ad-insight-head">
          <h3>高频卡关预警</h3>
          <span>优先在课堂讲解通过率 &lt; 50% 的关</span>
        </div>
        <div class="ad-insight-list">${hotHtml}</div>
      </section>`;

    if (!slot.dataset.v6Click) {
      slot.dataset.v6Click = '1';
      slot.addEventListener('click', (e) => {
        if (e.target.id === 'adPrintClassReportBtn') {
          printClassSummaryReport();
          return;
        }
        const cBtn = e.target.closest('[data-jump-cohort]');
        if (cBtn) {
          const val = cBtn.dataset.jumpCohort === '未分班' ? '__none__' : cBtn.dataset.jumpCohort;
          switchTab('students');
          const sel = $('#classFilter');
          if (sel) {
            sel.value = val;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
          return;
        }
        const sBtn = e.target.closest('[data-jump-section]');
        if (sBtn) {
          switchTab('levels');
          const sec = $('#levelSection');
          if (sec && sBtn.dataset.jumpSection) {
            sec.value = sBtn.dataset.jumpSection;
            sec.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      });
    }
    renderMasteryCard(students);
    renderV7Board(students);
    renderStudentQuickFilters(students);
  }

  // ── 7b. v7 教师工作台双卡：班级领跑榜 Top-5 + 随堂作业便签 ──────────────────
  const MEMO_KEY = 'cq:admin:memo:v1';
  let activeQuickFilter = 'all';

  function renderV7Board(students) {
    const insights = $('#adInsightsSlot');
    if (!insights || !insights.parentNode) return;
    let slot = $('#adV7Slot');
    if (!slot) {
      slot = document.createElement('div');
      slot.id = 'adV7Slot';
      slot.className = 'ad-v7-grid';
      insights.parentNode.insertBefore(slot, insights.nextSibling);
    }

    const top5 = (Array.isArray(students) ? students : [])
      .slice()
      .sort((a, b) => (Number(b.passedCount || 0) - Number(a.passedCount || 0))
        || (Number(b.points || 0) - Number(a.points || 0)))
      .slice(0, 5);

    const medals = ['🥇', '🥈', '🥉', '4', '5'];
    const podiumHtml = top5.length
      ? top5.map((s, idx) => {
          const total = Math.max(1, Number(s.totalLevels || 58));
          const passed = Number(s.passedCount || 0);
          const pct = Math.min(100, Math.round((passed / total) * 100));
          const name = s.displayName || s.username || ('学生#' + s.id);
          return `<button type="button" class="ad-v7-podium-row" data-v7-sid="${esc(s.id)}">
            <span class="ad-v7-medal ${idx < 3 ? 'is-top' : ''}">${medals[idx]}</span>
            <span class="ad-v7-who">
              <b>${esc(name)}</b>
              <small class="ad-v7-uname">${esc(s.cohort || '未分班')} · ${esc(s.username || '')}</small>
            </span>
            <span class="ad-v7-stat">
              <b>${passed} 关</b>
              <small>${Number(s.points || 0)} 分</small>
            </span>
            <span class="ad-v7-pbar"><i style="width:${Math.max(4, pct)}%"></i></span>
          </button>`;
        }).join('')
      : '<p class="muted" style="margin:8px 0">暂无学生过关数据，开始闯关后自动上榜。</p>';

    // 保留便签焦点：仅首次渲染完整结构，后续只刷新领跑榜列表
    if (!slot.dataset.v7Built) {
      slot.dataset.v7Built = '1';
      const savedMemo = LS.get(MEMO_KEY, '');
      slot.innerHTML = `
        <section class="ad-v7-card ad-v7-podium" id="adV7Podium">
          <div class="ad-insight-head">
            <h3>🏆 班级领跑榜 Top 5</h3>
            <span>点击学生直达详情 · 投屏自动打码学号</span>
          </div>
          <div class="ad-v7-podium-list" id="adV7PodiumList">${podiumHtml}</div>
        </section>
        <section class="ad-v7-card ad-v7-memo" id="adV7Memo">
          <div class="ad-insight-head">
            <h3>📝 随堂备忘与作业便签</h3>
            <span id="adV7MemoState">本地自动保存</span>
          </div>
          <div class="ad-v7-memo-chips">
            <button type="button" class="ad-v7-chip" data-memo-tpl="【今日必刷】请完成第  关，注意检查 long long 溢出。">+ 今日必刷</button>
            <button type="button" class="ad-v7-chip" data-memo-tpl="【易错提醒】提交前检查是否误用中文分号、输出末尾是否多余空格。">+ 易错提醒</button>
            <button type="button" class="ad-v7-chip" data-memo-tpl="【课后作业】复习今日知识库并完成对应 2 道闯关题。">+ 课后作业</button>
          </div>
          <textarea class="ad-v7-memo-area" id="adV7MemoArea" rows="5" placeholder="记下本节课重点讲解的易错点、作业安排或点名提醒，一键复制发班级群…"></textarea>
          <div class="ad-v7-memo-foot">
            <button type="button" class="btn sm primary" id="adV7CopyMemoBtn">📋 复制发班级群</button>
            <button type="button" class="btn sm" id="adV7ClearMemoBtn">清空</button>
          </div>
        </section>`;

      const area = $('#adV7MemoArea');
      if (area) {
        area.value = savedMemo;
        area.addEventListener('input', () => {
          LS.set(MEMO_KEY, area.value);
          const stEl = $('#adV7MemoState');
          if (stEl) stEl.textContent = '已保存 ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        });
      }

      slot.addEventListener('click', (e) => {
        const tplBtn = e.target.closest('[data-memo-tpl]');
        if (tplBtn && area) {
          const line = tplBtn.dataset.memoTpl;
          area.value = area.value.trim() ? (area.value.trimEnd() + '\n' + line) : line;
          area.dispatchEvent(new Event('input'));
          area.focus();
          return;
        }
        if (e.target.id === 'adV7CopyMemoBtn' && area) {
          const body = area.value.trim();
          if (!body) { showToast('便签还是空的，先写几句吧', true); return; }
          const msg = `【C++ 闯关课堂通知 · ${new Date().toLocaleDateString('zh-CN')}】\n${body}`;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(msg).then(() => showToast('课堂通知已复制，可直接发班级群'));
          } else {
            showToast('课堂通知已准备就绪');
          }
          return;
        }
        if (e.target.id === 'adV7ClearMemoBtn' && area) {
          area.value = '';
          area.dispatchEvent(new Event('input'));
          showToast('便签已清空');
          return;
        }
        const stuRow = e.target.closest('[data-v7-sid]');
        if (stuRow) {
          const sid = stuRow.dataset.v7Sid;
          switchTab('students');
          setTimeout(() => {
            const tr = $(`#studentTableWrap [data-sid="${sid}"], #studentTableWrap [data-id="${sid}"]`);
            if (tr) {
              tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
              const btn = tr.querySelector('button, a') || tr;
              if (btn && typeof btn.click === 'function') btn.click();
            }
          }, 120);
        }
      });
    } else {
      const listEl = $('#adV7PodiumList');
      if (listEl) listEl.innerHTML = podiumHtml;
    }
  }

  function renderStudentQuickFilters(students) {
    const wrap = $('#tab-students');
    if (!wrap) return;
    const list = Array.isArray(students) ? students : [];
    const defs = [
      { key: 'all', label: '全部', count: list.length },
      { key: 'active', label: '🔥 本周活跃', count: list.filter(isActiveRecent).length },
      { key: 'lead', label: '🏆 领跑 15+关', count: list.filter((s) => Number(s.passedCount || 0) >= 15).length },
      { key: 'risk', label: '⚠️ 掉队待关注', count: list.filter((s) => Boolean(s.atRisk)).length },
      { key: 'newbie', label: '🌱 刚起步 0–3关', count: list.filter((s) => Number(s.passedCount || 0) <= 3).length },
    ];
    let bar = $('#adV7FilterBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'adV7FilterBar';
      bar.className = 'ad-v7-filters no-print';
      const card = wrap.querySelector('.card.pad0');
      if (card) wrap.insertBefore(bar, card);
      else wrap.appendChild(bar);
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-qfilter]');
        if (!b) return;
        activeQuickFilter = b.dataset.qfilter || 'all';
        renderStudentQuickFilters(Array.isArray(S().students) ? S().students : []);
        applyQuickStudentFilter();
      });
    }
    bar.innerHTML = defs.map((d) =>
      `<button type="button" class="ad-v7-chip${activeQuickFilter === d.key ? ' is-on' : ''}" data-qfilter="${d.key}">`
      + `<span>${d.label}</span><b>${d.count}</b></button>`
    ).join('');
    if (activeQuickFilter !== 'all') applyQuickStudentFilter();
  }

  function applyQuickStudentFilter() {
    const students = Array.isArray(S().students) ? S().students : [];
    const byId = new Map(students.map((s) => [Number(s.id), s]));
    let visibleCount = 0;
    const matchFn = (s) => {
      if (activeQuickFilter === 'active') return isActiveRecent(s);
      if (activeQuickFilter === 'lead') return Number((s && s.passedCount) || 0) >= 15;
      if (activeQuickFilter === 'risk') return Boolean(s && s.atRisk);
      if (activeQuickFilter === 'newbie') return Number((s && s.passedCount) || 0) <= 3;
      return true;
    };
    const seen = new Set();
    $$('#studentTableWrap tbody tr:not(.group-row), #studentCards .student-card').forEach((el) => {
      const sid = rowStudentId(el);
      if (!sid) return;
      const ok = matchFn(byId.get(sid));
      el.hidden = !ok;
      if (ok && !seen.has(sid)) { seen.add(sid); visibleCount += 1; }
    });
    // 隐藏空班级分组行
    const tbody = $('#studentTableWrap tbody');
    if (tbody) {
      let curGroup = null;
      let groupVisible = 0;
      Array.from(tbody.children).forEach((tr) => {
        if (tr.classList.contains('group-row')) {
          if (curGroup) curGroup.hidden = groupVisible === 0;
          curGroup = tr;
          groupVisible = 0;
        } else if (!tr.hidden) {
          groupVisible += 1;
        }
      });
      if (curGroup) curGroup.hidden = groupVisible === 0;
    }
    const sumEl = $('#studentSummary');
    if (sumEl && students.length) {
      sumEl.textContent = activeQuickFilter === 'all'
        ? `共 ${students.length} 人`
        : `筛选显示 ${visibleCount} / ${students.length} 人`;
    }
  }

  // ── 7. 全班通关分布可视化与分层直达 ────────────────────────────────────
  const MASTERY_TIERS = [
    { key: 't0', label: '未起步（0 关）', match: (n) => n === 0 },
    { key: 't1', label: '入门（1–5 关）', match: (n) => n >= 1 && n <= 5 },
    { key: 't2', label: '进阶（6–15 关）', match: (n) => n >= 6 && n <= 15 },
    { key: 't3', label: '领跑（16+ 关）', match: (n) => n >= 16 },
  ];
  let activeTierKey = '';

  function renderMasteryCard(students) {
    const slot = $('#adMasterySlot');
    if (!slot) return;
    const total = students.length || 0;
    const counts = MASTERY_TIERS.map((t) => students.filter((s) => t.match(Number(s.passedCount || 0))).length);
    const segs = MASTERY_TIERS.map((t, i) => {
      const pct = total ? ((counts[i] / total) * 100).toFixed(1) : 0;
      return `<div class="ad-mastery-seg ${t.key}" style="width:${pct}%" title="${t.label}：${counts[i]} 人（${pct}%）"></div>`;
    }).join('');
    const pills = MASTERY_TIERS.map((t, i) => {
      const pct = total ? Math.round((counts[i] / total) * 100) : 0;
      const on = activeTierKey === t.key ? ' is-on' : '';
      return `<button type="button" class="ad-mastery-pill${on}" data-tier="${t.key}">`
        + `<i class="${t.key}"></i><span>${t.label}</span><b>${counts[i]} 人 (${pct}%)</b></button>`;
    }).join('');

    slot.innerHTML = `<section class="ad-mastery-card" id="adMasteryCard">`
      + `<div class="ad-insight-head"><h3>全班通关梯队分布</h3><span>点击任意梯队直接筛选学生名单</span></div>`
      + `<div class="ad-mastery-bar">${segs}</div>`
      + `<div class="ad-mastery-pills">${pills}</div>`
      + `</section>`;

    if (!slot.dataset.v6Click) {
      slot.dataset.v6Click = '1';
      slot.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tier]');
        if (!b) return;
        const key = b.dataset.tier;
        activeTierKey = activeTierKey === key ? '' : key;
        switchTab('students');
        applyMasteryFilter();
      });
    }
  }

  function rowStudentId(el) {
    if (!el) return 0;
    const raw = el.dataset.sid
      || el.dataset.id
      || (el.querySelector('[data-sid]') || {}).dataset?.sid
      || (el.querySelector('[data-id]') || {}).dataset?.id
      || 0;
    return Number(raw) || 0;
  }

  function applyMasteryFilter() {
    const wrap = $('#tab-students');
    if (!wrap) return;
    const tier = MASTERY_TIERS.find((t) => t.key === activeTierKey) || null;
    const students = Array.isArray(S().students) ? S().students : [];
    const byId = new Map(students.map((s) => [Number(s.id), Number(s.passedCount || 0)]));

    let banner = $('#adTierBanner');
    if (tier) {
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'adTierBanner';
        banner.className = 'ad-tier-banner';
        const card = wrap.querySelector('.card.pad0');
        if (card) wrap.insertBefore(banner, card);
      }
      banner.hidden = false;
      banner.innerHTML = `<span>当前梯队筛选：<b>${esc(tier.label)}</b></span>`
        + `<button type="button" class="btn sm" id="adTierClearBtn">清除梯队筛选</button>`;
      $('#adTierClearBtn').onclick = () => { activeTierKey = ''; applyMasteryFilter(); renderInsights(true); };
    } else if (banner) {
      banner.hidden = true;
    }

    $$('#studentTableWrap tbody tr:not(.group-row), #studentCards .student-card').forEach((el) => {
      const sid = rowStudentId(el);
      if (!sid) return;
      const passed = byId.has(sid) ? byId.get(sid) : 0;
      const show = !tier || tier.match(passed);
      el.classList.toggle('ad-tier-hide', !show);
      if (el.tagName === 'TR') el.style.display = show ? '' : 'none';
      else el.hidden = !show;
    });

    $$('.ad-mastery-pill').forEach((p) => p.classList.toggle('is-on', p.dataset.tier === activeTierKey));
  }

  // ── 5. 批量浮条扩展（批量奖惩积分 / 解锁关卡 / 调班）──────────────────
  function getSelectedIds() {
    const ids = new Set();
    $$('#studentTableWrap .ad-check:checked').forEach((cb) => {
      const id = Number(cb.dataset.sid);
      if (id) ids.add(id);
    });
    return Array.from(ids);
  }

  function enhanceBatchBar() {
    const bar = $('#adBatch');
    if (!bar) return;
    if ((S().tab || 'today') !== 'students' && !bar.hidden) {
      bar.hidden = true;
    }
    if (bar.dataset.v6) return;
    bar.dataset.v6 = '1';
    const resetBtn = bar.querySelector('[data-b="reset"]');
    const mk = (b, label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm';
      btn.dataset.bv6 = b;
      btn.textContent = label;
      return btn;
    };
    const msgBtn = mk('message', '✉ 批量留言');
    const ptsBtn = mk('points', '批量奖惩积分');
    const unlockBtn = mk('unlock', '批量解锁关卡');
    const cohortBtn = mk('cohort', '批量调班');
    const delBtn = mk('delete', '🗑 批量删除');
    delBtn.classList.add('danger');
    if (resetBtn) {
      bar.insertBefore(msgBtn, resetBtn);
      bar.insertBefore(cohortBtn, resetBtn);
      bar.insertBefore(ptsBtn, resetBtn);
      bar.insertBefore(unlockBtn, resetBtn);
      bar.appendChild(delBtn);
    } else {
      bar.append(msgBtn, cohortBtn, ptsBtn, unlockBtn, delBtn);
    }

    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bv6]');
      if (!btn) return;
      const ids = getSelectedIds();
      if (!ids.length) { showToast('请先勾选至少一名学生', true); return; }
      const act = btn.dataset.bv6;
      if (act === 'message' && window.CQAdminClassroom?.openBatchMessage) {
        window.CQAdminClassroom.openBatchMessage(ids);
      }
      if (act === 'points') openBatchPointsModal(ids);
      if (act === 'unlock') openBatchUnlockModal(ids);
      if (act === 'cohort') openBatchCohortModal(ids);
      if (act === 'delete') openBatchDeleteModal(ids);
    });
  }

  function openBatchModal(title, bodyHtml, onSubmit) {
    let m = $('#adV6Modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adV6Modal';
      m.className = 'ad-modal';
      m.innerHTML = '<div class="ad-modal-card"><h3 id="adV6ModalTitle"></h3><div id="adV6ModalBody"></div>'
        + '<div class="ad-modal-acts"><button type="button" class="btn btn-sm btn-ghost" data-m6="cancel">取消</button>'
        + '<button type="button" class="btn btn-sm btn-primary" data-m6="ok">确定执行</button></div></div>';
      document.body.appendChild(m);
    }
    $('#adV6ModalTitle').textContent = title;
    $('#adV6ModalBody').innerHTML = bodyHtml;
    m.hidden = false;
    const okBtn = m.querySelector('[data-m6="ok"]');
    const cancelBtn = m.querySelector('[data-m6="cancel"]');
    const close = () => { m.hidden = true; };
    cancelBtn.onclick = close;
    m.onclick = (e) => { if (e.target === m) close(); };
    okBtn.onclick = async () => {
      okBtn.disabled = true;
      okBtn.textContent = '执行中…';
      try {
        await onSubmit();
        close();
      } catch (err) {
        showToast(err.message || '操作失败', true);
      } finally {
        okBtn.disabled = false;
        okBtn.textContent = '确定执行';
      }
    };
  }

  function openBatchPointsModal(ids) {
    openBatchModal(
      `批量奖惩积分（已选 ${ids.length} 人）`,
      `<div class="ad-batch-form">
        <div class="ad-batch-chips">
          ${[5, 10, 20, 50, -5, -10].map((d) => `<button type="button" class="btn btn-sm" data-delta="${d}">${d > 0 ? '+' + d : d} 分</button>`).join('')}
        </div>
        <label>调整分值（正数加分，负数扣分）
          <input id="v6BatchDelta" type="number" value="10">
        </label>
        <label>原因（学生端积分明细可见）
          <input id="v6BatchReason" type="text" value="课堂表现奖励" maxlength="80">
        </label>
      </div>`,
      async () => {
        const delta = Number($('#v6BatchDelta')?.value);
        const reason = String($('#v6BatchReason')?.value || '').trim();
        if (!Number.isSafeInteger(delta) || delta === 0) throw new Error('请输入非零整数分');
        if (reason.length < 2) throw new Error('请填写调整原因（至少 2 个字）');
        let ok = 0;
        for (const id of ids) {
          await apiCall(`/api/admin/users/${id}/points/adjust`, { method: 'POST', body: { delta, reason } });
          ok += 1;
        }
        showToast(`已为 ${ok} 名学生${delta > 0 ? '奖励' : '扣除'} ${Math.abs(delta)} 分`);
        $('#refreshStudents')?.click();
      }
    );
    $$('#adV6Modal [data-delta]').forEach((b) => {
      b.onclick = () => { const inp = $('#v6BatchDelta'); if (inp) inp.value = b.dataset.delta; };
    });
  }

  function openBatchUnlockModal(ids) {
    const lvList = Array.isArray(S().levels) ? S().levels : [];
    const opts = lvList.map((l) => `<option value="${esc(l.slug)}">#${l.orderIndex} · ${esc(l.title)}</option>`).join('');
    openBatchModal(
      `批量解锁关卡（已选 ${ids.length} 人）`,
      `<div class="ad-batch-form">
        <label>选择要提前解锁的关卡
          <select id="v6BatchLevel">${opts || '<option value="">暂无关卡数据</option>'}</select>
        </label>
      </div>`,
      async () => {
        const levelSlug = $('#v6BatchLevel')?.value;
        if (!levelSlug) throw new Error('请选择一个关卡');
        let ok = 0;
        for (const id of ids) {
          await apiCall(`/api/admin/users/${id}/unlock-level`, { method: 'POST', body: { levelSlug } });
          ok += 1;
        }
        showToast(`已为 ${ok} 名学生解锁关卡`);
        $('#refreshStudents')?.click();
      }
    );
  }

  function openBatchCohortModal(ids) {
    const clsList = Array.isArray(S().classes) ? S().classes : [];
    const opts = ['<option value="">（设为未分班）</option>']
      .concat(clsList.map((c) => `<option value="${esc(c.name)}">${esc(c.name)}</option>`))
      .join('');
    openBatchModal(
      `实时批量调班（已选 ${ids.length} 人）`,
      `<div class="ad-batch-form">
        <label>选择已有班级
          <select id="v6BatchCohort">${opts}</select>
        </label>
        <label>或者直接输入新班级名称（留空则按上方下拉）
          <input id="v6BatchNewCohort" maxlength="32" placeholder="如：2026暑期提高班">
        </label>
      </div>`,
      async () => {
        const newName = String($('#v6BatchNewCohort')?.value || '').trim();
        const cohort = newName || ($('#v6BatchCohort')?.value || '');
        const r = await apiCall('/api/admin/students/batch-cohort', {
          method: 'POST',
          body: { studentIds: ids, cohort, autoCreate: Boolean(newName) },
        });
        showToast(`已实时将 ${(r && r.updated) || ids.length} 名学生分配至「${cohort || '未分班'}」`);
        if (typeof window.CQAdminReload === 'function') await window.CQAdminReload();
        else $('#refreshStudents')?.click();
      }
    );
  }

  function openBatchDeleteModal(ids) {
    const teacherName = (S().me && S().me.username) ? String(S().me.username) : '';
    openBatchModal(
      `批量删除账号（${ids.length} 人）`,
      `<div style="display:grid;gap:10px">
        <p class="muted" style="margin:0">这 <b>${ids.length}</b> 名学生将立即停用并移入「7 天回收站」，<b>7 天内随时可在学生页的「🗑 回收站」一键撤回恢复</b>，逾期后自动清理。</p>
        <label>请输入您自己的老师账号名 <b>${esc(teacherName || '当前老师账号')}</b> 确认删除
          <input id="v6BatchDelConfirm" autocomplete="off" placeholder="输入老师账号名：${esc(teacherName)}">
        </label>
      </div>`,
      async () => {
        const typed = String($('#v6BatchDelConfirm')?.value || '').trim();
        if (!typed || (teacherName && typed.toLowerCase() !== teacherName.toLowerCase())) {
          throw new Error(`老师账号名不一致（需输入 ${teacherName || '您的账号名'}）`);
        }
        const r = await apiCall('/api/admin/users/batch-delete', {
          method: 'POST',
          body: { studentIds: ids, confirmTeacher: typed },
        });
        showToast(`已将 ${(r && r.deletedCount) || ids.length} 名学生移入 7 天回收站`);
        if (typeof window.CQAdminReload === 'function') await window.CQAdminReload();
        else $('#refreshStudents')?.click();
      }
    );
  }

  // ── 6. 增强学生详情抽屉 + 提交实时流搜索与统计 ─────────────────────────
  async function enhanceDrawerContent() {
    const body = $('#adDrawer .ad-drawer-body');
    if (!body || body.querySelector('.ad-drawer-v6')) return;
    const actBtn = body.querySelector('[data-did]');
    const id = actBtn ? Number(actBtn.dataset.did) : 0;
    const s = (S().students || []).find((x) => Number(x.id) === id);
    if (!id || !s) return;

    const uidEl = body.querySelector('header p.muted');
    if (uidEl) uidEl.classList.add('ad-drawer-uid');

    const lvList = Array.isArray(S().levels) ? S().levels : [];
    const lvOpts = lvList.map((l) => `<option value="${esc(l.slug)}">#${l.orderIndex} · ${esc(l.title)}</option>`).join('');

    const sec = document.createElement('div');
    sec.className = 'ad-drawer-v6';
    sec.innerHTML = `
      <div class="ad-drawer-box">
        <div class="ad-drawer-box-head">
          <b>积分余额：<span id="v6DrawerPts">读取中…</span></b>
          <div class="ad-batch-chips">
            <button type="button" class="btn sm" data-qpts="5">+5</button>
            <button type="button" class="btn sm" data-qpts="10">+10</button>
            <button type="button" class="btn sm" data-qpts="20">+20</button>
          </div>
        </div>
        <div class="ad-pts-log" id="v6DrawerPtsLog"></div>
      </div>
      <div class="ad-drawer-box">
        <div class="ad-drawer-box-head"><b>快捷教学操作</b></div>
        <div class="ad-drawer-inline">
          <select id="v6DrawerLevel" aria-label="选择要解锁的关卡">${lvOpts || '<option value="">暂无关卡</option>'}</select>
          <button type="button" class="btn sm" id="v6DrawerUnlock">解锁此关</button>
        </div>
        <div class="ad-drawer-inline">
          <button type="button" class="btn sm" id="v6DrawerSubs">查看该生实时提交</button>
        </div>
      </div>`;
    body.appendChild(sec);

    sec.addEventListener('click', async (e) => {
      const q = e.target.closest('[data-qpts]');
      if (q) {
        const delta = Number(q.dataset.qpts);
        q.disabled = true;
        try {
          const r = await apiCall(`/api/admin/users/${id}/points/adjust`, {
            method: 'POST',
            body: { delta, reason: '课堂表扬奖励' },
          });
          const ptsEl = $('#v6DrawerPts');
          if (ptsEl && r) ptsEl.textContent = `${r.points} 分`;
          showToast(`已给 ${s.displayName || s.username} 奖励 ${delta} 分`);
        } catch (err) {
          showToast(err.message || '奖分失败', true);
        } finally {
          q.disabled = false;
        }
        return;
      }
      if (e.target.id === 'v6DrawerUnlock') {
        const slug = $('#v6DrawerLevel')?.value;
        if (!slug) return;
        e.target.disabled = true;
        try {
          await apiCall(`/api/admin/users/${id}/unlock-level`, { method: 'POST', body: { levelSlug: slug } });
          showToast(`已为 ${s.displayName || s.username} 解锁该关`);
        } catch (err) {
          showToast(err.message || '解锁失败', true);
        } finally {
          e.target.disabled = false;
        }
        return;
      }
      if (e.target.id === 'v6DrawerSubs') {
        const d = $('#adDrawer');
        if (d) d.hidden = true;
        switchTab('submissions');
        const subInp = $('#subSearch');
        if (subInp) {
          subInp.value = s.username || s.displayName || '';
          filterSubmissions();
        }
      }
    });

    try {
      const data = await apiCall(`/api/admin/users/${id}/points`);
      const ptsEl = $('#v6DrawerPts');
      const logEl = $('#v6DrawerPtsLog');
      if (ptsEl) ptsEl.textContent = `${Number((data && data.points) || 0)} 分`;
      if (logEl) {
        const ev = (data && Array.isArray(data.events) ? data.events : []).slice(0, 6);
        logEl.innerHTML = ev.length
          ? ev.map((x) => {
              const pts = Number(x.delta ?? x.points) || 0;
              const cls = pts >= 0 ? 'is-pos' : 'is-neg';
              return `<div><span>${esc(x.reason || '积分记录')}</span><b class="${cls}">${pts > 0 ? '+' + pts : pts} 分</b></div>`;
            }).join('')
          : '<span>暂无积分流水</span>';
      }
    } catch {
      const ptsEl = $('#v6DrawerPts');
      if (ptsEl) ptsEl.textContent = '暂无权限或未加载';
    }
  }

  let subVerdictFilter = 'ALL';
  function filterSubmissions() {
    enhanceSubmissions();
    const q = String($('#subSearch')?.value || '').trim().toLowerCase();
    const cards = $$('#subList .sub-card');
    const VERDICTS = ['AC', 'WA', 'CE', 'TLE', 'MLE', 'RE', 'OLE', 'PE', 'SE', 'IE', 'PENDING'];
    const counts = { total: 0 };
    VERDICTS.forEach((k) => { counts[k] = 0; });
    counts.OTHER = 0;

    cards.forEach((c) => {
      const txt = (c.textContent || '').toLowerCase();
      const textOk = !q || txt.includes(q);
      let v = String(c.dataset.verdict || '').toUpperCase().trim();
      if (!v) {
        const badgeTxt = (c.querySelector('.tag:not(.sub-cohort-tag), .sub-tag')?.textContent || '').toUpperCase();
        if (/\bAC\b|通过/.test(badgeTxt) && !/未通过/.test(badgeTxt)) v = 'AC';
        else if (/\bWA\b/.test(badgeTxt)) v = 'WA';
        else if (/\bCE\b/.test(badgeTxt)) v = 'CE';
        else if (/\bTLE\b/.test(badgeTxt)) v = 'TLE';
        else if (/\bMLE\b/.test(badgeTxt)) v = 'MLE';
        else if (/\bRE\b/.test(badgeTxt)) v = 'RE';
        else if (/\bOLE\b/.test(badgeTxt)) v = 'OLE';
        else if (/\bPE\b/.test(badgeTxt)) v = 'PE';
        else if (/\bSE\b/.test(badgeTxt)) v = 'SE';
        else if (/\bIE\b/.test(badgeTxt)) v = 'IE';
        else if (/评测中|PENDING|JUDGING/.test(badgeTxt)) v = 'PENDING';
        else v = 'OTHER';
      }
      if (v === 'JUDGING' || v === 'QUEUED' || v === 'RUNNING') v = 'PENDING';
      if (!(v in counts)) v = 'OTHER';
      if (textOk) {
        counts.total += 1;
        counts[v] += 1;
      }
      const verdictOk = subVerdictFilter === 'ALL' || subVerdictFilter === v;
      c.hidden = !(textOk && verdictOk);
    });

    // 若处于按班级分组模式，隐藏没有可见提交卡片的空班级分组
    $$('#subList .sub-class-group').forEach((grp) => {
      const visible = grp.querySelectorAll('.sub-card:not([hidden])').length;
      grp.hidden = visible === 0;
    });

    const stats = $('#subVerdictStats');
    if (stats) {
      const mkPill = (key, cls, label, tip) => `<button type="button" class="ad-verdict-pill ${cls}${subVerdictFilter === key ? ' is-on' : ''}" data-vfilter="${key}" title="${tip || label}">${label}</button>`;
      const PILL_SPECS = [
        ['AC',      'is-ac',      'AC',      '答案正确 (Accepted)'],
        ['WA',      'is-wa',      'WA',      '答案错误 (Wrong Answer)'],
        ['CE',      'is-ce',      'CE',      '编译错误 (Compile Error)'],
        ['TLE',     'is-tle',     'TLE',     '运行超时 (Time Limit Exceeded)'],
        ['MLE',     'is-mle',     'MLE',     '内存超限 (Memory Limit Exceeded)'],
        ['RE',      'is-re',      'RE',      '运行时错误 (Runtime Error)'],
        ['OLE',     'is-ole',     'OLE',     '输出超限 (Output Limit Exceeded)'],
        ['PE',      'is-pe',      'PE',      '格式错误 (Presentation Error)'],
        ['SE',      'is-se',      'SE',      '系统错误 (System Error)'],
        ['IE',      'is-ie',      'IE',      '评测异常 (Internal Error)'],
        ['PENDING', 'is-pending', '评测中',  '等待/正在评测 (Pending / Judging)'],
      ];
      stats.innerHTML = cards.length
        ? mkPill('ALL', '', `全部匹配 ${counts.total} 条`, '显示全部评测状态')
          + PILL_SPECS.map(([k, cls, lbl, tip]) => mkPill(k, cls, `${lbl} ${counts[k]}`, tip)).join('')
          + (counts.OTHER ? mkPill('OTHER', '', `其他 ${counts.OTHER}`, '其他状态') : '')
        : '';
      if (!stats.dataset.v6Click) {
        stats.dataset.v6Click = '1';
        stats.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-vfilter]');
          if (!btn) return;
          const k = btn.dataset.vfilter;
          subVerdictFilter = (k === 'ALL' || subVerdictFilter === k) ? 'ALL' : k;
          filterSubmissions();
        });
      }
    }
  }

  // ── 8. 课堂工具浮层（随机点名 + 课堂倒计时） ────────────────────────────
  let timerSec = 300;
  let timerRunning = false;
  let timerIv = 0;
  const pickHistory = new Set();
  let lastPickedStudent = null;

  function playChime() {
    return; // 2026-12-18 全站永久静音
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch { /* 静音环境忽略 */ }
  }

  function fmtMMSS(sec) {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function syncTimerUi() {
    const face = $('#adTimerFace');
    if (face) face.textContent = fmtMMSS(timerSec);
    const toggleBtn = $('#adTimerToggle');
    if (toggleBtn) toggleBtn.textContent = timerRunning ? '暂停' : '开始倒计时';

    const who = $('#app > .topbar .who');
    let badge = $('#adminTimerBadge');
    if (timerRunning || (timerSec > 0 && timerSec !== 300)) {
      if (!badge && who) {
        badge = document.createElement('button');
        badge.type = 'button';
        badge.id = 'adminTimerBadge';
        badge.className = 'ad-timer-badge';
        badge.title = '点击打开课堂倒计时';
        badge.addEventListener('click', () => openClassToolModal('timer'));
        who.insertBefore(badge, $('#adminClassToolBtn') || who.firstChild);
      }
      if (badge) {
        badge.hidden = false;
        badge.textContent = `⏱ ${fmtMMSS(timerSec)}`;
      }
    } else if (badge) {
      badge.hidden = true;
    }
  }

  function startTimer() {
    clearInterval(timerIv);
    timerRunning = true;
    syncTimerUi();
    timerIv = setInterval(() => {
      timerSec = Math.max(0, timerSec - 1);
      syncTimerUi();
      if (timerSec <= 0) {
        clearInterval(timerIv);
        timerRunning = false;
        syncTimerUi();
        playChime();
        showToast('⏱ 课堂倒计时结束！');
      }
    }, 1000);
  }

  function openClassToolModal(defaultPane) {
    let m = $('#adClassToolModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adClassToolModal';
      m.className = 'ad-modal';
      m.innerHTML = `<div class="ad-modal-card ad-tool-card">
        <div class="ad-insight-head">
          <h3>课堂教学工具</h3>
          <button type="button" class="btn btn-sm btn-ghost" data-ct-close>关闭</button>
        </div>
        <div class="ad-tool-tabs seg">
          <button type="button" data-ct-tab="picker" class="active">随机点名</button>
          <button type="button" data-ct-tab="timer">课堂倒计时</button>
        </div>
        <div data-ct-pane="picker">
          <div class="ad-drawer-inline">
            <select id="ctCohort" aria-label="筛选点名班级"><option value="">全部班级</option></select>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:var(--ad-fs-1);cursor:pointer;">
              <input type="checkbox" id="ctPreferIdle"> 优先未活跃/掉队同学
            </label>
          </div>
          <div class="ad-picker-stage">
            <div class="ad-picker-name" id="ctPickName">准备就绪</div>
            <div class="ad-picker-meta" id="ctPickMeta">点击下方按钮随机抽取一位同学（一轮内不重复）</div>
          </div>
          <div class="ad-drawer-inline" style="justify-content:center;">
            <button type="button" class="btn primary" id="ctRollBtn">🎲 开始点名</button>
            <button type="button" class="btn" id="ctAward5Btn" disabled>+5 分</button>
            <button type="button" class="btn" id="ctAward10Btn" disabled>+10 分</button>
            <button type="button" class="btn" id="ctResetPoolBtn">重置本轮</button>
          </div>
        </div>
        <div data-ct-pane="timer" hidden>
          <div class="ad-timer-face" id="adTimerFace">05:00</div>
          <div class="ad-batch-chips" style="justify-content:center;margin-bottom:12px;">
            ${[3, 5, 10, 15].map((min) => `<button type="button" class="btn btn-sm" data-ct-min="${min}">${min} 分钟</button>`).join('')}
          </div>
          <div class="ad-drawer-inline" style="justify-content:center;">
            <button type="button" class="btn primary" id="adTimerToggle">开始倒计时</button>
            <button type="button" class="btn" id="adTimerReset">重置 5 分钟</button>
          </div>
        </div>
      </div>`;
      document.body.appendChild(m);

      m.addEventListener('click', async (e) => {
        if (e.target === m || e.target.closest('[data-ct-close]')) { m.hidden = true; return; }
        const tabBtn = e.target.closest('[data-ct-tab]');
        if (tabBtn) {
          const target = tabBtn.dataset.ctTab;
          $$('#adClassToolModal [data-ct-tab]').forEach((b) => b.classList.toggle('active', b === tabBtn));
          $$('#adClassToolModal [data-ct-pane]').forEach((p) => { p.hidden = p.dataset.ctPane !== target; });
          return;
        }
        const minBtn = e.target.closest('[data-ct-min]');
        if (minBtn) {
          clearInterval(timerIv);
          timerRunning = false;
          timerSec = Number(minBtn.dataset.ctMin) * 60;
          syncTimerUi();
          return;
        }
        if (e.target.id === 'adTimerToggle') {
          if (timerRunning) { clearInterval(timerIv); timerRunning = false; syncTimerUi(); }
          else { if (timerSec <= 0) timerSec = 300; startTimer(); }
          return;
        }
        if (e.target.id === 'adTimerReset') {
          clearInterval(timerIv);
          timerRunning = false;
          timerSec = 300;
          syncTimerUi();
          return;
        }
        if (e.target.id === 'ctResetPoolBtn') {
          pickHistory.clear();
          showToast('已重置点名轮次');
          return;
        }
        if (e.target.id === 'ctRollBtn') {
          const all = Array.isArray(S().students) ? S().students : [];
          const coh = $('#ctCohort')?.value || '';
          let pool = all.filter((s) => (!coh || (s.cohort || '未分班') === coh) && !pickHistory.has(s.id));
          if (!pool.length) {
            pickHistory.clear();
            pool = all.filter((s) => !coh || (s.cohort || '未分班') === coh);
          }
          if (!pool.length) { showToast('当前范围没有可抽取的学生', true); return; }
          if ($('#ctPreferIdle')?.checked) {
            const idle = pool.filter((s) => s.atRisk || !isActiveRecent(s));
            if (idle.length) pool = idle;
          }
          const picked = pool[Math.floor(Math.random() * pool.length)];
          const rollBtn = $('#ctRollBtn');
          rollBtn.disabled = true;
          let steps = 8;
          const rollIv = setInterval(() => {
            const sample = pool[Math.floor(Math.random() * pool.length)];
            $('#ctPickName').textContent = sample.displayName || sample.username;
            steps -= 1;
            if (steps <= 0) {
              clearInterval(rollIv);
              pickHistory.add(picked.id);
              lastPickedStudent = picked;
              $('#ctPickName').textContent = picked.displayName || picked.username;
              $('#ctPickMeta').textContent = `${picked.cohort || '未分班'} · 已过 ${picked.passedCount || 0} 关 · 剩余未抽 ${Math.max(0, pool.length - 1)} 人`;
              $('#ctAward5Btn').disabled = false;
              $('#ctAward10Btn').disabled = false;
              rollBtn.disabled = false;
              playChime();
            }
          }, 55);
          return;
        }
        if ((e.target.id === 'ctAward5Btn' || e.target.id === 'ctAward10Btn') && lastPickedStudent) {
          const delta = e.target.id === 'ctAward5Btn' ? 5 : 10;
          e.target.disabled = true;
          try {
            await apiCall(`/api/admin/users/${lastPickedStudent.id}/points/adjust`, {
              method: 'POST',
              body: { delta, reason: '课堂点名互动奖励' },
            });
            showToast(`已给 ${lastPickedStudent.displayName || lastPickedStudent.username} 奖励 ${delta} 分`);
          } catch (err) {
            showToast(err.message || '奖分失败', true);
          } finally {
            e.target.disabled = false;
          }
        }
      });
    }

    const sel = $('#ctCohort');
    if (sel) {
      const cohorts = Array.from(new Set((S().students || []).map((s) => s.cohort || '未分班')));
      sel.innerHTML = '<option value="">全部班级</option>'
        + cohorts.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    }
    if (defaultPane) {
      $$('#adClassToolModal [data-ct-tab]').forEach((b) => b.classList.toggle('active', b.dataset.ctTab === defaultPane));
      $$('#adClassToolModal [data-ct-pane]').forEach((p) => { p.hidden = p.dataset.ctPane !== defaultPane; });
    }
    m.hidden = false;
    syncTimerUi();
  }

  // ── 9. 提交代码行号审阅模态框 & 一键鼓励加分 ──────────────────────────────
  function enhanceSubmissions() {
    const subs = Array.isArray(S().submissions) ? S().submissions : [];
    const subMap = new Map(subs.map((x) => [Number(x.id), x]));
    const stuByUser = new Map((S().students || []).map((s) => [s.username, s.id]));

    $$('#subList .sub-card').forEach((card) => {
      if (card.dataset.v6Sub === '1') return;
      card.dataset.v6Sub = '1';
      const head = card.querySelector('.sub-head');
      const toggleBtn = card.querySelector('[data-sub-toggle]');
      const subId = Number(card.dataset.subId || 0);
      if (!head || !subId) return;

      const row = subMap.get(subId);
      const userId = (row && row.userId) || (row && stuByUser.get(row.username)) || 0;

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'btn sm';
      inspectBtn.dataset.subInspect = String(subId);
      inspectBtn.textContent = '审阅';

      const awardBtn = document.createElement('button');
      awardBtn.type = 'button';
      awardBtn.className = 'btn sm';
      awardBtn.dataset.subAward = String(userId || '');
      awardBtn.textContent = '+5分';
      if (!userId) awardBtn.disabled = true;

      if (toggleBtn && toggleBtn.nextSibling) {
        head.insertBefore(awardBtn, toggleBtn.nextSibling);
        head.insertBefore(inspectBtn, awardBtn);
      } else {
        head.append(inspectBtn, awardBtn);
      }
    });

    if (!document.body.dataset.v6SubClick) {
      document.body.dataset.v6SubClick = '1';
      document.addEventListener('click', async (e) => {
        if (!e.target.closest('#subList')) return;
        const ib = e.target.closest('[data-sub-inspect]');
        if (ib) {
          const sid = Number(ib.dataset.subInspect);
          const card = ib.closest('.sub-card');
          const title = (card && card.querySelector('.sub-level')?.textContent) || `提交 #${sid}`;
          const who = (card && card.querySelector('.sub-who')?.textContent) || '';
          ib.disabled = true;
          try {
            const data = await apiCall(`/api/admin/submissions/${sid}/code`);
            openCodeInspectModal(title, who, (data && (data.sourceCode || data.code)) || '');
          } catch (err) {
            showToast(err.message || '加载代码失败', true);
          } finally {
            ib.disabled = false;
          }
          return;
        }
        const ab = e.target.closest('[data-sub-award]');
        if (ab) {
          const uid = Number(ab.dataset.subAward);
          if (!uid) return;
          ab.disabled = true;
          try {
            await apiCall(`/api/admin/users/${uid}/points/adjust`, {
              method: 'POST',
              body: { delta: 5, reason: '提交代码课堂表扬' },
            });
            showToast('已奖励该同学 +5 分');
          } catch (err) {
            showToast(err.message || '奖分失败', true);
          } finally {
            ab.disabled = false;
          }
        }
      });
    }
  }

  function openCodeInspectModal(title, who, code) {
    let m = $('#adCodeInspectModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adCodeInspectModal';
      m.className = 'ad-modal';
      m.innerHTML = `<div class="ad-modal-card ad-code-modal">
        <div class="ad-insight-head">
          <h3 id="adCodeTitle">代码审阅</h3>
          <button type="button" class="btn btn-sm btn-ghost" data-ci-close>关闭</button>
        </div>
        <p class="muted" id="adCodeMeta" style="margin:0 0 10px;"></p>
        <div class="ad-code-viewer" id="adCodeBody"></div>
        <div class="ad-modal-acts">
          <button type="button" class="btn btn-sm" id="adCodeCopyBtn">复制代码</button>
          <button type="button" class="btn btn-sm primary" data-ci-close>完成审阅</button>
        </div>
      </div>`;
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-ci-close]')) { m.hidden = true; m.style.display = 'none'; }
      });
    }
    $('#adCodeTitle').textContent = title;
    $('#adCodeMeta').textContent = `${who} · 共 ${String(code).split('\n').length} 行`;
    $('#adCodeBody').innerHTML = String(code).split('\n').map((line, i) =>
      `<div class="ad-code-line"><span class="ad-code-ln">${i + 1}</span><span class="ad-code-txt">${esc(line || ' ')}</span></div>`
    ).join('');
    $('#adCodeCopyBtn').onclick = () => {
      try { navigator.clipboard.writeText(code); showToast('代码已复制'); } catch { /* 忽略 */ }
    };
    m.hidden = false;
    m.style.display = 'grid';
    m.style.zIndex = '10020';
  }

  // ── 10. 筛选名单导出 CSV & 打印 A4 课堂签到表 ─────────────────────────────
  function getVisibleStudents() {
    const students = Array.isArray(S().students) ? S().students : [];
    const visibleIds = new Set();
    const isCardView = $('#studentCards') && !$('#studentCards').hidden;
    const rows = isCardView ? $$('#studentCards .student-card') : $$('#studentTableWrap tbody tr:not(.group-row)');
    rows.forEach((el) => {
      if (el.hidden || el.classList.contains('ad-hide') || el.classList.contains('ad-tier-hide') || el.style.display === 'none') return;
      const id = rowStudentId(el);
      if (id) visibleIds.add(id);
    });
    return visibleIds.size ? students.filter((s) => visibleIds.has(Number(s.id))) : students;
  }

  function enhanceStudentToolbar() {
    const bar = $('#tab-students .toolbar');
    if (!bar || $('#v6ExportFilteredBtn')) return;
    const csvBtn = document.createElement('button');
    csvBtn.type = 'button';
    csvBtn.className = 'btn';
    csvBtn.id = 'v6ExportFilteredBtn';
    csvBtn.textContent = '导出筛选 CSV';
    csvBtn.addEventListener('click', () => {
      const list = getVisibleStudents();
      if (!list.length) { showToast('当前列表没有可导出的学生', true); return; }
      const headers = ['学号', '昵称', '班级', '已过关数', '最近活跃时间'];
      const q = (v) => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
      const rows = list.map((s) => [s.username, s.displayName || '', s.cohort || '未分班', s.passedCount || 0, s.lastActiveAt || ''].map(q).join(','));
      const csv = '\uFEFF' + headers.map(q).join(',') + '\n' + rows.join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cpp-quest-students-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      showToast(`已导出 ${list.length} 条筛选学生记录`);
    });

    const rollBtn = document.createElement('button');
    rollBtn.type = 'button';
    rollBtn.className = 'btn';
    rollBtn.id = 'v6PrintRollBtn';
    rollBtn.textContent = '打印签到表';
    rollBtn.addEventListener('click', () => {
      const list = getVisibleStudents();
      if (!list.length) { showToast('当前没有可打印的学生', true); return; }
      const rows = list.map((s, idx) =>
        `<tr><td>${idx + 1}</td><td>${esc(s.cohort || '未分班')}</td><td>${esc(s.displayName || '—')}</td><td>${esc(s.username)}</td><td></td><td></td></tr>`
      ).join('');
      const w = window.open('', '_blank', 'width=860,height=720');
      if (!w) { showToast('请允许弹窗以生成签到表', true); return; }
      w.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>课堂签到表</title>
        <style>@page{size:A4;margin:14mm}body{font-family:"PingFang SC","Microsoft YaHei UI",sans-serif;color:#111;margin:0}
        h1{font-size:18px;margin:0 0 6px}p{font-size:12px;color:#555;margin:0 0 12px}
        table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{border:1px solid #cbd5e1;padding:7px 9px;text-align:left}
        th{background:#f1f5f9}tr{break-inside:avoid}</style></head>
        <body><h1>C++ 闯关 · 课堂签到表</h1><p>生成日期：${new Date().toLocaleDateString('zh-CN')} · 共 ${list.length} 名学生</p>
        <table><thead><tr><th>序号</th><th>班级</th><th>姓名</th><th>学号</th><th>签到</th><th>课堂备注</th></tr></thead>
        <tbody>${rows}</tbody></table></body></html>`);
      w.document.close();
      setTimeout(() => w.print(), 200);
    });

    bar.append(csvBtn, rollBtn);
  }

  // ── 11. 快捷键速查弹窗与全局单键导航 ────────────────────────────────────
  function openShortcutModal() {
    let m = $('#adShortcutModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'adShortcutModal';
      m.className = 'ad-modal';
      const items = [
        ['Ctrl / ⌘ + K', '快速搜索学生或关卡'],
        ['1 – 8', '切换「今天 / 学生 / 作业 / 留言 / 关卡 / 提交 / 班级 / 需求」'],
        ['C', '打开课堂工具（随机点名 / 倒计时）'],
        ['P', '开启 / 关闭投屏隐私打码'],
        ['T', '切换浅色 / 深色控制台'],
        ['?', '打开本快捷键速查'],
        ['Esc', '关闭当前弹窗或抽屉'],
      ];
      m.innerHTML = `<div class="ad-modal-card">
        <div class="ad-insight-head">
          <h3>教师后台快捷键</h3>
          <button type="button" class="btn btn-sm btn-ghost" data-sc-close>关闭</button>
        </div>
        <div class="ad-shortcut-grid">
          ${items.map(([k, desc]) => `<div class="ad-shortcut-item"><span>${esc(desc)}</span><kbd>${esc(k)}</kbd></div>`).join('')}
        </div>
      </div>`;
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-sc-close]')) m.hidden = true;
      });
    }
    m.hidden = false;
    m.style.display = 'grid';
    m.style.zIndex = '10020';
  }

  let onV6KeyDown = null;
  function wireShortcuts() {
    if (window.__cqAdminV6KeysBound) return;
    window.__cqAdminV6KeysBound = true;
    const TABS = ['today', 'students', 'homework', 'messages', 'levels', 'submissions', 'classes', 'feedback'];
    onV6KeyDown = (e) => {
      if (!document.body.classList.contains('admin') && !document.body.classList.contains('admin-mode')) return;
      const ae = document.activeElement;
      const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable);
      if (e.key === 'Escape') {
        ['#adV6Modal', '#adClassToolModal', '#adCodeInspectModal', '#adShortcutModal', '#adQuickMsgModal'].forEach((id) => {
          const el = $(id);
          if (el && !el.hidden) el.hidden = true;
        });
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) { e.preventDefault(); openShortcutModal(); return; }
      if (e.key === 'p' || e.key === 'P') { e.preventDefault(); $('#adminPrivacyBtn')?.click(); return; }
      if (e.key === 't' || e.key === 'T') { e.preventDefault(); $('#adminThemeBtn')?.click(); return; }
      if (e.key === 'c' || e.key === 'C') { e.preventDefault(); openClassToolModal(); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= TABS.length) { e.preventDefault(); switchTab(TABS[n - 1]); }
    };
    document.addEventListener('keydown', onV6KeyDown);
  }

  // ── 12. 关卡卡点快速筛选 / 导出 CSV & 班级汇总 A4 报表打印 ─────────────────
  let onlyHardLevels = false;
  function applyHardLevelFilter() {
    const levels = Array.isArray(S().levels) ? S().levels : [];
    const bySlug = new Map(levels.map((l) => [l.slug, l]));
    $$('#levelTableWrap tbody tr.ad-main-row').forEach((tr) => {
      const slug = tr.dataset.expand || '';
      const lv = bySlug.get(slug);
      let rate = lv && lv.passRate !== null && lv.passRate !== undefined ? Number(lv.passRate) : null;
      if (rate === null) {
        const m = /(\d+(?:\.\d+)?)%/.exec(tr.cells[3]?.textContent || '');
        if (m) rate = Number(m[1]);
      }
      const show = !onlyHardLevels || (rate !== null && rate < 50);
      tr.style.display = show ? '' : 'none';
      if (!show && slug) {
        const sub = $(`#levelTableWrap tbody tr[data-parts="${CSS.escape(slug)}"]`);
        if (sub) sub.hidden = true;
      }
    });
  }

  function enhanceLevelsToolbar() {
    const bar = $('#tab-levels .toolbar');
    if (!bar || $('#v6LvHardBtn')) return;
    const hardBtn = document.createElement('button');
    hardBtn.type = 'button';
    hardBtn.className = 'ad-icon-pill';
    hardBtn.id = 'v6LvHardBtn';
    hardBtn.setAttribute('aria-pressed', 'false');
    hardBtn.textContent = '只看卡点 (<50%)';
    hardBtn.addEventListener('click', () => {
      onlyHardLevels = !onlyHardLevels;
      hardBtn.setAttribute('aria-pressed', String(onlyHardLevels));
      applyHardLevelFilter();
    });

    const csvBtn = document.createElement('button');
    csvBtn.type = 'button';
    csvBtn.className = 'btn';
    csvBtn.id = 'v6LvCsvBtn';
    csvBtn.textContent = '导出关卡分析 CSV';
    csvBtn.addEventListener('click', () => {
      const lvList = Array.isArray(S().levels) ? S().levels : [];
      if (!lvList.length) { showToast('暂无关卡统计可导出', true); return; }
      const headers = ['序号', '模块', '关卡标题', '提交人数', '通过人数', '通过率%', '平均提示级别'];
      const q = (v) => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
      const rows = lvList.map((l) => [
        l.orderIndex || '',
        l.section || '',
        l.title || '',
        l.submittedCount ?? l.attempted ?? 0,
        l.passedCount ?? 0,
        l.passRate ?? '',
        l.avgHintLevel ?? l.avgHints ?? 0,
      ].map(q).join(','));
      const csv = '\uFEFF' + headers.map(q).join(',') + '\n' + rows.join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cpp-quest-levels-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      showToast(`已导出 ${lvList.length} 条关卡统计`);
    });

    const refBtn = $('#refreshLevels');
    if (refBtn) {
      bar.insertBefore(hardBtn, refBtn);
      bar.insertBefore(csvBtn, refBtn);
    } else {
      bar.append(hardBtn, csvBtn);
    }
  }

  function printClassSummaryReport() {
    const students = Array.isArray(S().students) ? S().students : [];
    const groups = new Map();
    for (const s of students) {
      const key = s.cohort || '未分班';
      if (!groups.has(key)) groups.set(key, { name: key, count: 0, active: 0, risk: 0, sumPassed: 0, sumTotal: 0 });
      const g = groups.get(key);
      g.count += 1;
      if (isActiveRecent(s)) g.active += 1;
      if (s.atRisk) g.risk += 1;
      g.sumPassed += Number(s.passedCount || 0);
      g.sumTotal += Math.max(1, Number(s.totalLevels || 58));
    }
    const rows = Array.from(groups.values()).sort((a, b) => b.count - a.count).map((g) => {
      const avgPass = Math.round((g.sumPassed / Math.max(1, g.sumTotal)) * 100);
      const avgCnt = (g.sumPassed / Math.max(1, g.count)).toFixed(1);
      return `<tr><td>${esc(g.name)}</td><td>${g.count}</td><td>${g.active}</td><td>${g.risk}</td><td>${avgCnt}</td><td>${avgPass}%</td></tr>`;
    }).join('');
    const w = window.open('', '_blank', 'width=860,height=720');
    if (!w) { showToast('请允许弹窗以生成班级报表', true); return; }
    w.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>班级学情对比报表</title>
      <style>@page{size:A4;margin:16mm}body{font-family:"Inter Variable","PingFang SC","Microsoft YaHei UI",sans-serif;color:#111;margin:0}
      h1{font-size:20px;margin:0 0 6px}p{font-size:12.5px;color:#555;margin:0 0 14px}
      table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
      th,td{border:1px solid #cbd5e1;padding:8px 10px;text-align:left}th{background:#f1f5f9}tr{break-inside:avoid}</style></head>
      <body><h1>C++ 闯关 · 班级学情横向对比报表</h1><p>统计时间：${new Date().toLocaleString('zh-CN')} · 在读总人数 ${students.length} 人</p>
      <table><thead><tr><th>班级</th><th>人数</th><th>本周活跃</th><th>掉队人数</th><th>均过关数</th><th>整体进度</th></tr></thead>
      <tbody>${rows}</tbody></table></body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 200);
  }

  function wireObservers() {
    const tabs = $('#tabs');
    if (tabs && !tabs.dataset.v6Tab) {
      tabs.dataset.v6Tab = '1';
      tabs.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        const bar = $('#adBatch');
        const hide = b.dataset.tab !== 'students' || getSelectedIds().length === 0;
        if (bar && bar.hidden !== hide) bar.hidden = hide;
      });
    }

    const subInp = $('#subSearch');
    if (subInp && !subInp.dataset.v6) {
      subInp.dataset.v6 = '1';
      subInp.addEventListener('input', filterSubmissions);
    }
    const subList = $('#subList');
    if (subList && !subList.dataset.v6Obs) {
      subList.dataset.v6Obs = '1';
      new MutationObserver(() => filterSubmissions()).observe(subList, { childList: true });
    }

    const stuWrap = $('#studentTableWrap');
    if (stuWrap && !stuWrap.dataset.v6Obs) {
      stuWrap.dataset.v6Obs = '1';
      new MutationObserver(() => {
        if (activeTierKey) applyMasteryFilter();
        if (activeQuickFilter !== 'all') applyQuickStudentFilter();
      }).observe(stuWrap, { childList: true });
    }

    const lvWrap = $('#levelTableWrap');
    if (lvWrap && !lvWrap.dataset.v6Obs) {
      lvWrap.dataset.v6Obs = '1';
      new MutationObserver(() => {
        if (onlyHardLevels) applyHardLevelFilter();
      }).observe(lvWrap, { childList: true });
    }

    if (!document.body.dataset.v6BodyObs) {
      document.body.dataset.v6BodyObs = '1';
      new MutationObserver(() => {
        enhanceBatchBar();
        const drawer = $('#adDrawer');
        if (drawer && !drawer.hidden) enhanceDrawerContent();
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    }

    const sum = $('#studentSummary');
    if (sum && !sum.dataset.v6Obs) {
      sum.dataset.v6Obs = '1';
      new MutationObserver(() => renderInsights()).observe(sum, { childList: true, characterData: true, subtree: true });
    }
  }

  let v6Timer = null;
  let initTimer = null;
  let insightsTimer = null;
  function init() {
    if (!$('#app') || $('#app').hidden) { initTimer = setTimeout(init, 350); return; }
    initTimer = null;
    wireTopbarControls();
    buildTodayBar();
    enhanceStudentToolbar();
    enhanceLevelsToolbar();
    wireShortcuts();
    lastInsightSig = '';
    renderInsights(true);
    enhanceBatchBar();
    filterSubmissions();
    wireObservers();
    if (window.CQDevQuotes && typeof window.CQDevQuotes.mount === 'function') window.CQDevQuotes.mount();
    if (insightsTimer) clearTimeout(insightsTimer);
    insightsTimer = setTimeout(() => { insightsTimer = null; renderInsights(true); }, 1000);
    if (v6Timer) clearInterval(v6Timer);
    v6Timer = setInterval(renderInsights, 5000);
  }

  function dispose() {
    if (v6Timer) { clearInterval(v6Timer); v6Timer = null; }
    if (initTimer) { clearTimeout(initTimer); initTimer = null; }
    if (insightsTimer) { clearTimeout(insightsTimer); insightsTimer = null; }
    if (typeof timerIv !== 'undefined' && timerIv) { clearInterval(timerIv); timerIv = null; }
    if (onV6KeyDown) { document.removeEventListener('keydown', onV6KeyDown); onV6KeyDown = null; }
    window.__cqAdminV6KeysBound = false;
    ['adV6Modal', 'adClassToolModal', 'adCodeInspectModal', 'adShortcutModal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
  }

  window.CQAdminV6Init = init;
  window.CQAdminV6Dispose = dispose;
  (window.__cqAdminDispose = window.__cqAdminDispose || []).push(dispose);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
