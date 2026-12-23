'use strict';
/**
 * fun-menu.js —— 全局极易触发趣味彩蛋与互动实验室
 *
 * 三种零门槛触发方式：
 *   1. 点击顶栏 / macOS 菜单栏 / 侧边栏「✨ 趣味」按钮（#btn-fun-menu / #dskMbFun）
 *   2. 任意界面按快捷键 Alt + G
 *   3. 连续点击左上角站点 Logo（.brand / .dsk-mb-app）3 次触发惊喜礼花
 */
(function () {
  if (window.__cqFunMenuBooted) return;
  window.__cqFunMenuBooted = true;

  const SOUND_KEY = 'cq:fun:keyInstrument';
  const BEST_WPM_KEY = 'cq:fun:bestWpm';
  const FORTUNES = [
    { rank: '🌟 上上签 · 一发 AC', yi: '直接写正解、顺便帮同桌看一眼分号', ji: '写完不测边界数据就急着点提交', alg: '前缀和 & 二分查找', num: 1024 },
    { rank: '✨ 大吉 · 思维通透', yi: '画草稿推样例、把 int 换成 long long', ji: '边抄边改忘记改循环变量名', alg: '双指针 / 贪心策略', num: 42 },
    { rank: '⚡ 中吉 · 稳步过关', yi: '读一遍知识点配图、用 3 组极端用例自测', ji: '把 == 写成 =、数组下标越界 1 位', alg: '递归与模拟', num: 77 },
    { rank: '🎯 鸿运 · 灵光乍现', yi: '换个思路从逆序推导、整理错题心得', ji: '死磕同一处循环却忘了输出换行', alg: '动态规划入门', num: 666 },
    { rank: '🔥 爆肝吉 · 越写越顺', yi: '用 Alt+G 听着五声音阶敲代码', ji: '熬夜忘保存草稿', alg: 'DFS 剪枝与 BFS', num: 256 },
  ];
  const SNIPPETS = [
    '#include <bits/stdc++.h>',
    'using namespace std;',
    'ios::sync_with_stdio(false);',
    'for (int i = 0; i < n; i++) sum += a[i];',
    'sort(a.begin(), a.end());',
    'long long ans = 0;',
    'if (l <= r && mid >= 0) return mid;',
    'vector<int> dp(n + 1, 0);',
    'while (!q.empty()) q.pop();',
    'cout << ans << "\\n";',
  ];

  const st = {
    open: false,
    tab: 'lab',
    instrument: 'off',
    clickFireworks: false,
    boostFx: false,
    bubblesPopped: 0,
    fortuneOffset: 0,
    wheelItem: null,
    levelsCache: null,
    typing: {
      active: false,
      idx: 0,
      doneCount: 0,
      charsOk: 0,
      charsTotal: 0,
      startMs: 0,
      endMs: 0,
      timer: null,
    },
  };

  try {
    const saved = localStorage.getItem(SOUND_KEY);
    if (saved) st.instrument = saved;
  } catch { /* ignore */ }

  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function toast(msg) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  // ------------------------------------------------------------
  // WebAudio 合成引擎已永久停用：保留结构只为兼容旧状态，不再产生任何声音
  // ------------------------------------------------------------
  let audioCtx = null;
  function getCtx() {
    if (true) return null; // 2026-12-18 全站永久静音
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  const PENTATONIC = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
  let noteStep = 0;

  function playNote(mode) {
    const ctx = getCtx();
    if (!ctx || mode === 'off') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (mode === 'piano') {
      const freq = PENTATONIC[noteStep % PENTATONIC.length];
      noteStep += 1;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.25);
    } else if (mode === 'mech') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(860 + (noteStep++ % 4) * 55, t);
      gain.gain.setValueAtTime(0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.035);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.04);
    } else if (mode === '8bit') {
      const freq = PENTATONIC[noteStep % PENTATONIC.length] * 1.5;
      noteStep += 2;
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.095);
    } else if (mode === 'pop') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.07);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.09);
    }
  }

  // ------------------------------------------------------------
  // 全屏代码烟花画布（零依赖粒子引擎）
  // ------------------------------------------------------------
  let fwCanvas = null;
  let fwCtx = null;
  let fwRaf = 0;
  const particles = [];
  const LABELS = ['AC!', 'C++17', '++', '0ms', '{ }', 'int', 'OK!', '★'];

  function ensureFwCanvas() {
    if (fwCanvas) return fwCanvas;
    fwCanvas = document.createElement('canvas');
    fwCanvas.id = 'cqFunFxCanvas';
    fwCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fwCanvas);
    fwCtx = fwCanvas.getContext('2d');
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      fwCanvas.width = Math.round(window.innerWidth * dpr);
      fwCanvas.height = Math.round(window.innerHeight * dpr);
      fwCanvas.style.width = `${window.innerWidth}px`;
      fwCanvas.style.height = `${window.innerHeight}px`;
      if (fwCtx) fwCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    return fwCanvas;
  }

  function burst(x, y, count = 34) {
    if (document.body.classList.contains('no-motion')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ensureFwCanvas();
    const palette = ['#f0b854', '#4dffc3', '#0a84ff', '#ff6bcb', '#ffd166', '#a378ff'];
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 2.2 + Math.random() * 5.2;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        life: 1,
        decay: 0.015 + Math.random() * 0.012,
        col: palette[i % palette.length],
        size: 2.2 + Math.random() * 2.4,
        label: i % 9 === 0 ? LABELS[Math.floor(Math.random() * LABELS.length)] : '',
      });
    }
    if (!fwRaf) fwRaf = requestAnimationFrame(tickFw);
  }

  function tickFw() {
    fwRaf = 0;
    if (!fwCtx || !particles.length) {
      if (fwCtx) fwCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      return;
    }
    fwCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.09;
      p.vx *= 0.985;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      fwCtx.globalAlpha = Math.max(0, p.life);
      if (p.label) {
        fwCtx.font = '700 13px "JetBrains Mono Variable", Consolas, monospace';
        fwCtx.fillStyle = p.col;
        fwCtx.fillText(p.label, p.x, p.y);
      } else {
        fwCtx.fillStyle = p.col;
        fwCtx.beginPath();
        fwCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        fwCtx.fill();
      }
    }
    fwCtx.globalAlpha = 1;
    fwRaf = requestAnimationFrame(tickFw);
  }

  function launchFireworkShow() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < 6; i += 1) {
      setTimeout(() => {
        burst(w * (0.18 + Math.random() * 0.64), h * (0.20 + Math.random() * 0.44), 38);
        playNote('piano');
      }, i * 190);
    }
  }

  // ------------------------------------------------------------
  // 屏幕减压泡泡
  // ------------------------------------------------------------
  function spawnBubbles(count = 14) {
    let layer = document.getElementById('cqFunBubbles');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'cqFunBubbles';
      layer.className = 'fun-bubbles-layer';
      layer.addEventListener('click', (e) => {
        const b = e.target.closest('.fun-bubble');
        if (!b) return;
        const r = b.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, 16);
        playNote('pop');
        st.bubblesPopped += 1;
        b.remove();
        const cntEl = document.getElementById('funBubbleCnt');
        if (cntEl) cntEl.textContent = String(st.bubblesPopped);
      });
      document.body.appendChild(layer);
    }
    const tags = ['AC', '++', 'O(1)', '★', 'C++', '{}', '0ms'];
    for (let i = 0; i < count; i += 1) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fun-bubble';
      const sz = 42 + Math.round(Math.random() * 34);
      b.style.width = `${sz}px`;
      b.style.height = `${sz}px`;
      b.style.left = `${5 + Math.random() * 88}%`;
      b.style.animationDuration = `${6.5 + Math.random() * 5.5}s`;
      b.style.animationDelay = `${Math.random() * 1.4}s`;
      b.textContent = tags[i % tags.length];
      b.addEventListener('animationend', () => b.remove());
      layer.appendChild(b);
    }
  }

  // ------------------------------------------------------------
  // 运势 & 随机抽题 & 盲打逻辑
  // ------------------------------------------------------------
  function getTodayFortune() {
    const d = new Date();
    const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() + st.fortuneOffset;
    return FORTUNES[Math.abs(seed) % FORTUNES.length];
  }

  async function spinRandomLevel() {
    try {
      if (!st.levelsCache) {
        const res = await fetch('/api/levels', { credentials: 'same-origin' });
        const data = res.ok ? await res.json().catch(() => null) : null;
        st.levelsCache = (data && data.levels) || [];
      }
      const pool = st.levelsCache.length
        ? st.levelsCache
        : [
            { slug: 'order-hello', title: '你好，C++ 世界', orderIndex: 1 },
            { slug: 'order-divmod', title: '除法与取余', orderIndex: 2 },
            { slug: 'branch-odd', title: '奇偶判断', orderIndex: 5 },
          ];
      st.wheelItem = pool[Math.floor(Math.random() * pool.length)];
      playNote('piano');
      renderModal();
    } catch {
      st.wheelItem = { slug: 'order-divmod', title: '除法与取余', orderIndex: 2 };
      renderModal();
    }
  }

  function startTypingChallenge() {
    clearInterval(st.typing.timer);
    st.typing = {
      active: true,
      idx: Math.floor(Math.random() * SNIPPETS.length),
      doneCount: 0,
      charsOk: 0,
      charsTotal: 0,
      startMs: Date.now(),
      endMs: Date.now() + 30000,
      timer: null,
    };
    renderModal();
    setTimeout(() => document.getElementById('funTypingInp')?.focus(), 40);
    st.typing.timer = setInterval(() => {
      if (!st.open || !st.typing.active) {
        clearInterval(st.typing.timer);
        return;
      }
      const left = Math.max(0, Math.ceil((st.typing.endMs - Date.now()) / 1000));
      const tEl = document.getElementById('funTypingLeft');
      if (tEl) tEl.textContent = `${left}s`;
      if (left <= 0) {
        clearInterval(st.typing.timer);
        st.typing.active = false;
        const mins = 0.5;
        const wpm = Math.round((st.typing.charsOk / 5) / mins);
        try {
          const prev = Number(localStorage.getItem(BEST_WPM_KEY) || 0);
          if (wpm > prev) localStorage.setItem(BEST_WPM_KEY, String(wpm));
        } catch { /* ignore */ }
        launchFireworkShow();
        renderModal();
      }
    }, 250);
  }

  // ------------------------------------------------------------
  // 渲染趣味菜单模态窗
  // ------------------------------------------------------------
  function ensureModal() {
    let m = document.getElementById('cqFunModal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'cqFunModal';
    m.className = 'fun-modal';
    m.hidden = true;
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', 'C++ 趣味彩蛋实验室');
    document.body.appendChild(m);

    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-fun-close]')) {
        closeModal();
        return;
      }
      const tab = e.target.closest('[data-fun-tab]');
      if (tab) {
        st.tab = tab.dataset.funTab;
        renderModal();
        return;
      }
      if (e.target.closest('#funFireBtn')) {
        launchFireworkShow();
        toast('礼花已绽放！');
        return;
      }
      if (e.target.closest('#funClickFwBtn')) {
        st.clickFireworks = !st.clickFireworks;
        renderModal();
        toast(st.clickFireworks ? '已开启点击屏幕随手放烟花' : '已关闭点击放烟花');
        return;
      }
      if (e.target.closest('#funBubblesBtn')) {
        spawnBubbles(16);
        toast('减压玻璃泡泡已升空，快点击戳破！');
        return;
      }
      if (e.target.closest('#funBoostBtn')) {
        st.boostFx = !st.boostFx;
        if (typeof window.CQSkinFxBoost === 'function') window.CQSkinFxBoost(st.boostFx);
        renderModal();
        toast(st.boostFx ? '已开启背景光效过载（极光/敦煌辉光加倍）' : '已恢复标准光效强度');
        return;
      }
      const inst = e.target.closest('[data-fun-inst]');
      if (inst) {
        st.instrument = inst.dataset.funInst;
        try { localStorage.setItem(SOUND_KEY, st.instrument); } catch { /* ignore */ }
        playNote(st.instrument === 'off' ? 'pop' : st.instrument);
        renderModal();
        return;
      }
      if (e.target.closest('#funFortuneNextBtn')) {
        st.fortuneOffset += 1;
        playNote('piano');
        renderModal();
        return;
      }
      if (e.target.closest('#funWheelBtn')) {
        spinRandomLevel();
        return;
      }
      const goLv = e.target.closest('#funWheelGoBtn');
      if (goLv) {
        const slug = goLv.dataset.slug;
        closeModal();
        if (slug) location.hash = `#/level/${encodeURIComponent(slug)}`;
        return;
      }
      if (e.target.closest('#funTypingStartBtn')) {
        startTypingChallenge();
      }
    });

    m.addEventListener('input', (e) => {
      if (e.target.id !== 'funTypingInp' || !st.typing.active) return;
      const target = SNIPPETS[st.typing.idx % SNIPPETS.length];
      const val = e.target.value;
      const preview = document.getElementById('funTypingPreview');
      if (preview) {
        let html = '';
        for (let i = 0; i < target.length; i += 1) {
          const ch = esc(target[i]);
          if (i >= val.length) html += ch;
          else if (val[i] === target[i]) html += `<span class="is-ok">${ch}</span>`;
          else html += `<span class="is-bad">${ch}</span>`;
        }
        preview.innerHTML = html;
      }
      if (val === target) {
        st.typing.doneCount += 1;
        st.typing.charsOk += target.length;
        st.typing.idx = (st.typing.idx + 1 + Math.floor(Math.random() * 3)) % SNIPPETS.length;
        e.target.value = '';
        playNote('piano');
        renderModal();
        setTimeout(() => document.getElementById('funTypingInp')?.focus(), 10);
      }
    });

    return m;
  }

  function renderModal() {
    const m = ensureModal();
    const fortune = getTodayFortune();
    let bestWpm = 0;
    try { bestWpm = Number(localStorage.getItem(BEST_WPM_KEY) || 0); } catch { /* ignore */ }

    let contentHtml = '';
    if (st.tab === 'lab') {
      contentHtml = `
        <div class="fun-grid">
          <div class="fun-card">
            <h3>🎇 代码礼花秀 & 光效过载</h3>
            <p>随时绽放带有 C++ 关键字符号的满屏烟花，或开启背景琉璃光效加倍。</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="fun-btn primary" id="funFireBtn">发射满屏礼花</button>
              <button type="button" class="fun-btn" id="funClickFwBtn">${st.clickFireworks ? '✓ 点屏放烟花：开' : '点屏放烟花：关'}</button>
              <button type="button" class="fun-btn" id="funBoostBtn">${st.boostFx ? '⚡ 光效过载：开' : '✨ 光效过载：关'}</button>
            </div>
          </div>

          <div class="fun-card">
            <h3>🫧 液态玻璃解压泡泡</h3>
            <p>屏幕底部升起可戳破的半透明玻璃气泡，已戳破 <b id="funBubbleCnt">${st.bubblesPopped}</b> 个。</p>
            <div>
              <button type="button" class="fun-btn primary" id="funBubblesBtn">释放一波泡泡</button>
            </div>
          </div>

          <div class="fun-card">
            <h3>🎲 命运随机抽一题</h3>
            <p>不知道刷哪题？让命运轮盘替你抽一关，立刻开写！</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <button type="button" class="fun-btn primary" id="funWheelBtn">转动命运轮盘</button>
              ${st.wheelItem ? `<button type="button" class="fun-btn" id="funWheelGoBtn" data-slug="${esc(st.wheelItem.slug)}">前往 #${st.wheelItem.orderIndex || '?'} ${esc(st.wheelItem.title)} →</button>` : ''}
            </div>
          </div>
        </div>`;
    } else if (st.tab === 'fortune') {
      contentHtml = `
        <div class="fun-fortune-card">
          <div class="fun-fortune-rank">${esc(fortune.rank)}</div>
          <div><b>宜：</b>${esc(fortune.yi)}</div>
          <div><b>忌：</b>${esc(fortune.ji)}</div>
          <div><b>今日幸运算法：</b>${esc(fortune.alg)} · <b>幸运数字：</b><code>${fortune.num}</code></div>
          <div style="margin-top:6px">
            <button type="button" class="fun-btn primary" id="funFortuneNextBtn">🔮 再抽一签换手气</button>
          </div>
        </div>`;
    } else {
      const target = SNIPPETS[st.typing.idx % SNIPPETS.length];
      const left = st.typing.active ? Math.max(0, Math.ceil((st.typing.endMs - Date.now()) / 1000)) : 30;
      contentHtml = `
        <div class="fun-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <h3>⚡ 30 秒 C++ 代码盲打挑战</h3>
            <span>剩余：<b id="funTypingLeft">${left}s</b> · 完成：<b>${st.typing.doneCount}</b> 句 · 历史最佳：<b>${bestWpm} WPM</b></span>
          </div>
          <div class="fun-typing-target" id="funTypingPreview">${esc(target)}</div>
          <input id="funTypingInp" class="fun-typing-input" type="text" autocomplete="off" spellcheck="false"
                 placeholder="${st.typing.active ? '照着上方一行一字敲出来，打对整句自动切换下一句…' : '点击下方开始按钮，即刻启动 30 秒计时'}"
                 ${st.typing.active ? '' : 'disabled'}>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button type="button" class="fun-btn primary" id="funTypingStartBtn">${st.typing.active ? '重新开始' : '🚀 开始 30 秒挑战'}</button>
          </div>
        </div>`;
    }

    m.innerHTML = `
      <div class="fun-drawer">
        <div class="fun-head">
          <div>
            <h2>✨ C++ 趣味彩蛋实验室</h2>
            <small>随时按 <b>Alt + G</b> 或连点左上角 Logo 3 次即可呼出</small>
          </div>
          <button type="button" class="fun-btn" data-fun-close>关闭</button>
        </div>
        <div class="fun-tabs">
          <button type="button" class="fun-tab${st.tab === 'lab' ? ' is-on' : ''}" data-fun-tab="lab">🎆 特效实验室</button>
          <button type="button" class="fun-tab${st.tab === 'fortune' ? ' is-on' : ''}" data-fun-tab="fortune">🔮 今日程序员运势</button>
          <button type="button" class="fun-tab${st.tab === 'typing' ? ' is-on' : ''}" data-fun-tab="typing">⚡ 30秒代码盲打</button>
        </div>
        <div class="fun-body">${contentHtml}</div>
      </div>`;
  }

  function openModal(defaultTab) {
    if (defaultTab) st.tab = defaultTab;
    st.open = true;
    const m = ensureModal();
    m.hidden = false;
    renderModal();
  }

  function closeModal() {
    st.open = false;
    clearInterval(st.typing.timer);
    st.typing.active = false;
    const m = document.getElementById('cqFunModal');
    if (m) m.hidden = true;
  }

  function boot() {
    // 1. 快捷键 Alt + G 随处呼出
    document.addEventListener('keydown', (e) => {
      const inEditor = e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"], .CodeMirror, .cm-editor');
      if (e.altKey && (e.key === 'g' || e.key === 'G')) {
        if (inEditor && !st.open) return;
        e.preventDefault();
        if (st.open) closeModal();
        else openModal();
        return;
      }
      if (e.key === 'Escape' && st.open) {
        closeModal();
        return;
      }
      if (false && st.instrument !== 'off' && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
        let muted = false;
        try { muted = localStorage.getItem('cq:mute') === '1'; } catch {}
        if (!muted) playNote(st.instrument);
      }
    });

    // 2. 点击屏幕放烟花模式
    document.addEventListener('pointerdown', (e) => {
      if (st.clickFireworks && !e.target.closest('.fun-modal')) {
        burst(e.clientX, e.clientY, 24);
      }
    }, { passive: true });

    // 3. 连点 3 次站点 Logo 或 macOS 应用菜单触发彩蛋烟花并打开趣味菜单
    let logoClicks = 0;
    let logoTimer = 0;
    document.addEventListener('click', (e) => {
      if (e.target.closest('#btn-fun-menu')) {
        openModal();
        return;
      }
      const logoHit = e.target.closest('.brand, .dsk-mb-app');
      if (!logoHit) return;
      logoClicks += 1;
      clearTimeout(logoTimer);
      logoTimer = setTimeout(() => { logoClicks = 0; }, 1100);
      if (logoClicks >= 3) {
        logoClicks = 0;
        launchFireworkShow();
        openModal('lab');
      }
    });
  }

  window.CQFunMenu = { open: openModal, close: closeModal, fireworks: launchFireworkShow };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
