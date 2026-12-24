'use strict';
/**
 * tools-study.js —— 🍅 效率与考前版块（32 个实用学习、练习与备考工具）
 * 挂载至 window.CQToolsStudy，供 student-tools.js 工作台按需渲染。
 */
(function () {
  const CHECKLIST_ITEMS = [
    ['cl-ll', '乘法与累加是否可能超出 int (2e9)？需要改用 long long 吗？'],
    ['cl-arr', '数组大小是否比题目最大 N 多开至少 +5 ~ +10 个缓冲位？'],
    ['cl-multi', '多组测试数据 (T 组) 是否在每组开始彻底清空数组与计数变量？'],
    ['cl-mod', '取模减法是否写了 ((a - b) % MOD + MOD) % MOD 防止出现负数？'],
    ['cl-edge', '极小边界 n = 0、n = 1、全相同元素、全 0 输入是否单独核对？'],
    ['cl-div', '除法或取模前，分母是否可能为 0？'],
    ['cl-io', '线下比赛是否检查了 freopen 文件名拼写与大小写（无调试输出）？'],
    ['cl-prec', '实数输出是否按题目要求使用了 fixed << setprecision(k)？'],
    ['cl-stack', '深度递归 (N=10^5 链式树) 是否需要改写成迭代 BFS 防止爆栈？'],
    ['cl-end', '提交前是否把调试用 cerr / 调试打印行删干净了？'],
  ];

  const FLASHCARDS = [
    ['int 与 long long 范围分别是多少？', 'int 约 ±2.1×10⁹ (2³¹-1)；long long 约 ±9.2×10¹⁸ (2⁶³-1)。两数相乘超 2e9 务必写 1LL * a * b。'],
    ['lowbit(x) 的公式与含义是什么？', 'x & (-x)，返回 x 的二进制中最低位 1 所对应的 2 的幂权值，树状数组核心。'],
    ['0-1 背包与完全背包一维滚动数组循环方向？', '0-1 背包容量倒序 (W → w[i])，防止重复选；完全背包容量正序 (w[i] → W)，允许无限选。'],
    ['Dijkstra 算法什么时候会失效？', '存在负权边时会失效！遇到负权边需改用 Bellman-Ford 或 SPFA。'],
    ['归并排序与快速排序的时间复杂度与稳定性？', '归并恒 O(n log n) 且稳定；快排平均 O(n log n)、最坏 O(n²) 且不稳定。'],
    ['二分查找为什么会死循环？', '当 l = mid 且 mid = (l + r) / 2 时，l+1 == r 会卡死。若更新 l = mid，必须用 mid = l + (r - l + 1) / 2。'],
    ['set::lower_bound 与 std::lower_bound 区别？', '对 set/map 务必调用成员函数 s.lower_bound(x) 为 O(log n)；全局 lower_bound(s.begin(),...) 会退化成 O(n)！'],
    ['C++ 负数取模为什么会出负数？', 'C++ 规定余数符号与被除数一致，如 -7 % 3 == -1。安全非负余数应写 ((a % m) + m) % m。'],
    ['如何用 O(1) 判断整数 n 是否为 2 的幂？', 'n > 0 && (n & (n - 1)) == 0（2 的幂二进制中恰好只有 1 个 1）。'],
    ['Floyd 最短路的三重循环顺序为什么 k 必须在最外层？', '因为状态转移代表“仅允许经过前 k 个点作为中转点”，顺序写错会漏掉多步中转路径。'],
    ['并查集为什么能做到近乎 O(1)？', '同时使用「路径压缩 (find)」与「按秩/按大小合并 (unite)」，单次操作均摊 O(α(n))。'],
    ['cin >> n 之后接 getline(cin, s) 为什么会读到空行？', 'cin >> n 会把行尾换行符留在缓冲区，须写成 getline(cin >> ws, s) 先吃掉空白。'],
    ['KMP 算法中 pi[i] 表示什么？', '子串 s[0..i] 的最长相等真前缀与真后缀的长度；最短循环节为 n - pi[n-1]。'],
    ['多测题为什么不要在 T 次循环里写 memset 整个 1e6 数组？', '若 T=10^5 且每次 n=2，memset 1e6 会达到 O(T·MAXN) 直接 TLE！只清 0..n 即可。'],
    ['线段树数组为什么要开 4 * N 大小？', '满二叉树补齐到 2 的幂后再多留一层子节点，最坏节点编号接近 4N，开 4*N+5 最安全。'],
    ['什么是严格弱序 (Strict Weak Ordering)？', 'sort 的 cmp(a, b) 当 a == b 时必须返回 false！写成 <= 会导致运行时崩溃 (RE)。'],
  ];

  const GESP_SYLLABUS = [
    ['GESP 1级', '顺序/分支/循环结构、基础变量与算术运算、ASCII 基础、简单格式化输出'],
    ['GESP 2级', '多层嵌套循环、数据类型转换与防溢出、多层分支、简单数学模拟与枚举'],
    ['GESP 3级', '一维数组、进制转换（二/八/十/十六）、原码反码补码、位运算、字符串处理'],
    ['GESP 4级', '函数与指针/引用基础、结构体、二维数组、冒泡/选择/插入/sort 排序、递推与贪心、文件读写'],
    ['GESP 5级', '初等数论 (GCD/LCM/素数筛/分解)、高精度运算、链表、二分查找与二分答案、分治与递归、归并/快排'],
    ['GESP 6级', '树与二叉树遍历、哈夫曼编码、栈与队列应用、DFS/BFS 深度广度优先搜索、简单动态规划 (线性/背包)'],
    ['GESP 7级', '图论基础与遍历、Dijkstra/Floyd 最短路、最小生成树、复杂动态规划 (区间/状态)、哈希表与数学期望'],
    ['GESP 8级', '排列组合与计数原理、倍增与 LCA、树形 DP、高级图论与数据结构综合优化'],
  ];

  const TOOLS = [
    // ── 分组 A：专注计时与学习习惯 (8) ─────────────────────────────────────
    {
      id: 'pomo', tab: 'study', group: '专注与习惯', label: '🍅 番茄专注学习钟',
      desc: '25/15/5 分钟沉浸刷题计时器，后台持续走字 + 左下角迷你胶囊 + 完成视觉提醒',
      render(box, kit) {
        box.innerHTML = `<div class="st-pomo-stage">
          <div class="st-pomo-clock" data-clock>25:00</div>
          <div class="st-pomo-acts">
            <button type="button" class="btn btn-sm" data-m="25">25 分钟专注</button>
            <button type="button" class="btn btn-sm" data-m="15">15 分钟冲刺</button>
            <button type="button" class="btn btn-sm" data-m="5">5 分钟休息</button>
          </div>
          <div class="st-pomo-acts">
            <button type="button" class="btn btn-primary" data-tgl>开始专注</button>
            <button type="button" class="btn" data-rst>重置</button>
          </div>
          <div class="st-pomo-stat" data-stat></div>
        </div>`;
        const sync = () => {
          const st = kit.pomo.getState();
          box.querySelector('[data-clock]').textContent = st.clock;
          box.querySelector('[data-tgl]').textContent = st.running ? '暂停专注' : '开始专注';
          box.querySelector('[data-stat]').textContent = `今日已完成 ${st.stats.count} 个番茄 · 累计专注 ${st.stats.mins} 分钟`;
        };
        box.addEventListener('click', (e) => {
          const m = e.target.closest('[data-m]');
          if (m) { kit.pomo.setMinutes(Number(m.dataset.m)); sync(); return; }
          if (e.target.closest('[data-tgl]')) { kit.pomo.toggle(); sync(); return; }
          if (e.target.closest('[data-rst]')) { kit.pomo.reset(); sync(); }
        });
        const unsub = kit.pomo.subscribe(sync);
        sync();
        return unsub;
      },
    },
    {
      id: 'stopwatch', tab: 'study', group: '专注与习惯', label: '⏱️ 做题阶段分圈秒表',
      desc: '记录「读题 → 想思路 → 写代码 → 调试对拍」每阶段精确耗时，训练考场节奏',
      render(box, kit) {
        let elapsed = 0, running = false, iv = 0;
        const laps = [];
        box.innerHTML = `<div class="st-card">
          <div class="st-pomo-clock" style="text-align:center;font-size:38px;" data-t>00:00.0</div>
          <div class="st-pomo-acts">
            <button type="button" class="btn btn-sm btn-primary" data-tgl>开始计时</button>
            <button type="button" class="btn btn-sm" data-lap>记录阶段分圈</button>
            <button type="button" class="btn btn-sm btn-ghost" data-rst>清零</button>
          </div>
          <div class="st-bits" data-laps></div>
        </div>`;
        const fmt = (ms) => {
          const s = Math.floor(ms / 1000), m = Math.floor(s / 60), d = Math.floor((ms % 1000) / 100);
          return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${d}`;
        };
        const stages = ['读题审题', '推导思路', '编码实现', '样例调试', '对拍收尾'];
        const draw = () => {
          box.querySelector('[data-t]').textContent = fmt(elapsed);
          box.querySelector('[data-tgl]').textContent = running ? '暂停' : '开始计时';
          box.querySelector('[data-laps]').innerHTML = kit.kv(laps.map((l, i) => [`阶段 ${i + 1} · ${stages[i] || '补充阶段'}`, `本段 ${fmt(l.delta)} · 累计 ${fmt(l.total)}`]));
        };
        box.querySelector('[data-tgl]').addEventListener('click', () => {
          running = !running;
          if (running) { const base = Date.now() - elapsed; iv = setInterval(() => { elapsed = Date.now() - base; box.querySelector('[data-t]').textContent = fmt(elapsed); }, 100); }
          else clearInterval(iv);
          draw();
        });
        box.querySelector('[data-lap]').addEventListener('click', () => {
          const prev = laps.length ? laps[laps.length - 1].total : 0;
          laps.push({ delta: elapsed - prev, total: elapsed }); draw();
        });
        box.querySelector('[data-rst]').addEventListener('click', () => { clearInterval(iv); running = false; elapsed = 0; laps.length = 0; draw(); });
        draw();
        return () => clearInterval(iv);
      },
    },
    {
      id: 'countdown', tab: 'study', group: '专注与习惯', label: '📅 考级 / 比赛倒计时牌',
      desc: '设置目标考试（如 GESP 考级或 CSP-J）与日期，本地永久记住剩余天数',
      render(box, kit) {
        const KEY = 'cq:study:countdown';
        const saved = kit.lsGet(KEY, { name: 'CCF GESP C++ 认证考试', date: '2026-12-26' });
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>目标名称：<input data-n type="text" value="${kit.esc(saved.name)}" style="width:200px;"></label>
            <label>目标日期：<input data-d type="date" value="${kit.esc(saved.date)}"></label>
          </div>
          <div class="st-pomo-stage" style="padding:18px;">
            <div class="st-pomo-clock" data-days style="font-size:42px;">0 天</div>
            <div class="st-pomo-stat" data-sub></div>
          </div>
        </div>`;
        const upd = () => {
          const name = box.querySelector('[data-n]').value.trim() || '目标考试';
          const date = box.querySelector('[data-d]').value;
          kit.lsSet(KEY, { name, date });
          if (!date) {
            box.querySelector('[data-days]').textContent = '请选择日期';
            box.querySelector('[data-sub]').textContent = `${name} · 尚未选择目标日`;
            return;
          }
          const target = new Date(date + 'T09:00:00');
          const diff = Math.ceil((target - Date.now()) / 86400000);
          if (!Number.isFinite(diff)) {
            box.querySelector('[data-days]').textContent = '日期无效';
            box.querySelector('[data-sub]').textContent = `${name} · 请重新选择日期`;
            return;
          }
          box.querySelector('[data-days]').textContent = diff > 0 ? `还剩 ${diff} 天` : (diff === 0 ? '🎯 就是今天！' : `已过 ${-diff} 天`);
          box.querySelector('[data-sub]').textContent = `${name} · 目标日 ${date}`;
        };
        box.querySelectorAll('input').forEach((i) => { i.addEventListener('input', upd); i.addEventListener('change', upd); });
        upd();
      },
    },
    {
      id: 'dailygoal', tab: 'study', group: '专注与习惯', label: '🎯 今日刷题目标打卡',
      desc: '设定每日刷题数，每 AC 一道题点击 +1 打卡，记录连续达成进度',
      render(box, kit) {
        const KEY = 'cq:study:goal', today = new Date().toISOString().slice(0, 10);
        let st = kit.lsGet(KEY, { date: today, target: 5, done: 0 });
        if (st.date !== today) st = { date: today, target: st.target || 5, done: 0 };
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>今日目标题数：<input data-t type="number" min="1" max="50" value="${st.target}" style="width:72px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-add>+1 AC 打卡</button>
            <button type="button" class="btn btn-sm btn-ghost" data-sub>-1</button>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const draw = () => {
          kit.lsSet(KEY, st);
          const pct = Math.min(100, Math.round((st.done / Math.max(1, st.target)) * 100));
          box.querySelector('[data-out]').innerHTML = kit.kv([
            ['今日完成进度', `${st.done} / ${st.target} 题 (${pct}%) ${pct >= 100 ? '🎉 已达成今日目标！' : ''}`],
            ['进度条', '█'.repeat(Math.round(pct / 5)) + '░'.repeat(20 - Math.round(pct / 5))],
          ]);
        };
        box.querySelector('[data-t]').addEventListener('input', (e) => { st.target = Math.max(1, Number(e.target.value) | 0); draw(); });
        box.querySelector('[data-add]').addEventListener('click', () => { st.done++; draw(); if (st.done === st.target) kit.showToast('🎯 恭喜完成今日刷题目标！'); });
        box.querySelector('[data-sub]').addEventListener('click', () => { st.done = Math.max(0, st.done - 1); draw(); });
        draw();
      },
    },
    {
      id: 'studylog', tab: 'study', group: '专注与习惯', label: '📊 每日刷题复盘日志',
      desc: '按日期记录今日学会的算法、刷题数量与复盘感悟，支持一键导出 Markdown',
      render(box, kit) {
        const KEY = 'cq:study:logs';
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <input data-txt type="text" placeholder="今日收获，如：掌握了单调栈和二分答案模板…" style="flex:1;min-width:180px;">
            <label>题数:<input data-c type="number" min="0" value="3" style="width:62px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-add>记录今天</button>
            <button type="button" class="btn btn-sm" data-copy>复制全部日志</button>
          </div>
          <div class="st-bits" data-list></div>
        </div>`;
        const draw = () => {
          const logs = kit.lsGet(KEY, []);
          box.querySelector('[data-list]').innerHTML = logs.length
            ? kit.kv(logs.slice(0, 12).map((l) => [`${l.date} · AC ${l.cnt} 题`, l.text]))
            : '<p class="st-empty">还没有复盘记录，每天写一句总结进步最快！</p>';
        };
        box.querySelector('[data-add]').addEventListener('click', () => {
          const txt = box.querySelector('[data-txt]').value.trim();
          if (!txt) return;
          const logs = kit.lsGet(KEY, []);
          logs.unshift({ date: new Date().toISOString().slice(0, 10), cnt: Number(box.querySelector('[data-c]').value) | 0, text: txt });
          kit.lsSet(KEY, logs.slice(0, 60));
          box.querySelector('[data-txt]').value = ''; draw();
        });
        box.querySelector('[data-copy]').addEventListener('click', () => {
          const logs = kit.lsGet(KEY, []);
          kit.copyText(logs.map((l) => `- [${l.date}] (${l.cnt}题) ${l.text}`).join('\n') || '暂无日志');
        });
        draw();
      },
    },
    {
      id: 'whiteboard', tab: 'study', group: '专注与习惯', label: '✏️ 算法草稿推演便签',
      desc: '实时自动保存的轻量草稿纸，推导状态转移方程、手算样例随时不丢',
      render(box, kit) {
        const KEY = 'cq:study:scratchpad';
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;">
            <label>自动保存草稿纸：</label>
            <div class="st-inline-row"><button type="button" class="btn btn-sm" data-copy>复制</button><button type="button" class="btn btn-sm btn-ghost" data-clr>清空</button></div>
          </div>
          <textarea data-pad rows="10" placeholder="在这里推导公式、列 DP 转移方程、手算边界样例…"></textarea>
        </div>`;
        const pad = box.querySelector('[data-pad]');
        pad.value = kit.lsGet(KEY, '');
        pad.addEventListener('input', () => kit.lsSet(KEY, pad.value));
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(pad.value));
        box.querySelector('[data-clr]').addEventListener('click', () => { pad.value = ''; kit.lsSet(KEY, ''); });
      },
    },
    {
      id: 'breathing', tab: 'study', group: '专注与习惯', label: '🌿 4-7-8 考前降压呼吸器',
      desc: 'Debug 卡壳或考前紧张？跟随 4 秒吸气 · 7 秒屏息 · 8 秒呼气快速冷静大脑',
      render(box) {
        let iv = 0, running = false, sec = 0;
        const phases = [{ name: '吸气 (用鼻慢吸)', dur: 4 }, { name: '屏息 (保持放松)', dur: 7 }, { name: '呼气 (用口慢呼)', dur: 8 }];
        box.innerHTML = `<div class="st-pomo-stage">
          <div class="st-pomo-clock" data-ph style="font-size:28px;">准备开始 4-7-8 呼吸</div>
          <div class="st-pomo-stat" data-cnt>每轮 19 秒 · 建议做 3 轮恢复专注</div>
          <button type="button" class="btn btn-primary" data-tgl>开始放松节奏</button>
        </div>`;
        const tick = () => {
          const cycle = sec % 19;
          let acc = 0, cur = phases[0];
          for (const p of phases) { if (cycle < acc + p.dur) { cur = p; break; } acc += p.dur; }
          box.querySelector('[data-ph]').textContent = `${cur.name} · ${cur.dur - (cycle - acc)} 秒`;
          box.querySelector('[data-cnt]').textContent = `已完成 ${Math.floor(sec / 19)} 轮呼吸`;
          sec++;
        };
        box.querySelector('[data-tgl]').addEventListener('click', (e) => {
          running = !running;
          if (running) { sec = 0; tick(); iv = setInterval(tick, 1000); e.target.textContent = '停止'; }
          else { clearInterval(iv); e.target.textContent = '开始放松节奏'; }
        });
        return () => clearInterval(iv);
      },
    },
    {
      id: 'eyebreak', tab: 'study', group: '专注与习惯', label: '👀 20-20-20 护眼倒计时',
      desc: '刷题每 20 分钟提醒远眺 20 英尺外 20 秒，保护视力不疲劳',
      render(box, kit) {
        let left = 20 * 60, iv = 0, running = false;
        box.innerHTML = `<div class="st-pomo-stage">
          <div class="st-pomo-clock" data-t style="font-size:40px;">20:00</div>
          <div class="st-pomo-stat">每 20 分钟向窗外远眺 20 秒，让睫状肌彻底放松</div>
          <div class="st-pomo-acts">
            <button type="button" class="btn btn-primary" data-tgl>开启护眼倒计时</button>
            <button type="button" class="btn" data-rst>重置 20 分钟</button>
          </div>
        </div>`;
        const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
        const draw = () => { box.querySelector('[data-t]').textContent = fmt(left); box.querySelector('[data-tgl]').textContent = running ? '暂停' : '开启护眼倒计时'; };
        box.querySelector('[data-tgl]').addEventListener('click', () => {
          running = !running;
          if (running) {
            iv = setInterval(() => {
              left = Math.max(0, left - 1); draw();
              if (left === 0) { clearInterval(iv); running = false; draw(); kit.showToast('👀 20 分钟到！请起身远眺窗外 20 秒'); }
            }, 1000);
          } else clearInterval(iv);
          draw();
        });
        box.querySelector('[data-rst]').addEventListener('click', () => { clearInterval(iv); running = false; left = 20 * 60; draw(); });
        return () => clearInterval(iv);
      },
    },

    // ── 分组 B：错题管理与代码练习 (8) ─────────────────────────────────────
    {
      id: 'notes', tab: 'study', group: '错题与练习', label: '📝 个人错题本 & 代码收藏',
      desc: '按标签保存踩坑原因与关键代码，支持回跳原题与一键导出 Markdown',
      render(box, kit) {
        const KEY = 'cq:notes:v1';
        let activeTag = '全部';
        box.innerHTML = `
          <form class="st-note-form" data-form>
            <div class="st-note-row">
              <input data-title type="text" placeholder="标题，如：第 8 关乘法忘开 long long" maxlength="60" required>
              <select data-tag><option value="思路">思路</option><option value="边界">边界</option><option value="溢出">溢出</option><option value="超时">超时</option><option value="语法">语法</option><option value="好题">好题</option></select>
            </div>
            <textarea data-body rows="2" placeholder="记下踩坑原因或关键技巧…"></textarea>
            <textarea data-code rows="2" placeholder="可选：贴上关键代码片段"></textarea>
            <div class="st-note-row" style="justify-content:space-between;align-items:center;">
              <input data-q type="search" placeholder="搜索笔记…" style="max-width:220px;">
              <div class="st-inline-row"><button type="button" class="btn btn-sm" data-exp>导出 Markdown</button><button type="submit" class="btn btn-sm btn-primary">保存</button></div>
            </div>
          </form>
          <div class="st-cs-cats" data-tags></div>
          <div class="st-notes-list" data-list></div>`;
        const draw = () => {
          const notes = kit.lsGet(KEY, []);
          const tags = ['全部', '边界', '溢出', '超时', '思路', '语法', '好题'];
          box.querySelector('[data-tags]').innerHTML = tags.map((t) => `<button type="button" class="st-tab${activeTag === t ? ' is-on' : ''}" data-ftag="${t}">${t}</button>`).join('');
          const q = box.querySelector('[data-q]').value.trim().toLowerCase();
          const shown = notes.filter((n) => (activeTag === '全部' || n.tag === activeTag) && (!q || (`${n.title} ${n.content} ${n.code} ${n.tag}`).toLowerCase().includes(q)));
          box.querySelector('[data-list]').innerHTML = shown.length
            ? shown.map((n) => `<article class="st-note-card"><div class="st-note-head"><div><b>${kit.esc(n.title)}</b> <span class="st-tag">${kit.esc(n.tag)}</span></div><div class="st-note-acts">${n.route ? `<button type="button" class="btn btn-sm" data-go="${kit.esc(n.route)}">回原题</button>` : ''}<button type="button" class="btn btn-sm btn-ghost" data-del="${kit.esc(n.id)}">删除</button></div></div>${n.content ? `<p>${kit.esc(n.content)}</p>` : ''}${n.code ? `<pre><code>${kit.esc(n.code)}</code></pre>` : ''}</article>`).join('')
            : '<p class="st-empty">暂无错题记录，遇到好题或踩坑随时记下来。</p>';
        };
        box.querySelector('[data-form]').addEventListener('submit', (e) => {
          e.preventDefault();
          const title = box.querySelector('[data-title]').value.trim();
          if (!title) return;
          const notes = kit.lsGet(KEY, []);
          notes.unshift({ id: String(Date.now()) + Math.random().toString(16).slice(2, 6), title, tag: box.querySelector('[data-tag]').value, content: box.querySelector('[data-body]').value.trim(), code: box.querySelector('[data-code]').value.trim(), route: location.hash && location.hash !== '#/login' ? location.hash : '', createdAt: new Date().toISOString() });
          kit.lsSet(KEY, notes.slice(0, 80));
          box.querySelector('[data-title]').value = ''; box.querySelector('[data-body]').value = ''; box.querySelector('[data-code]').value = '';
          draw(); kit.showToast('已保存到错题本');
        });
        box.querySelector('[data-q]').addEventListener('input', draw);
        box.querySelector('[data-exp]').addEventListener('click', () => {
          const notes = kit.lsGet(KEY, []);
          if (!notes.length) { kit.showToast('错题本为空'); return; }
          const md = ['# C++ 闯关 · 个人错题本', '', ...notes.map((n) => `## [${n.tag}] ${n.title}\n${n.content || ''}\n${n.code ? '```cpp\n' + n.code + '\n```\n' : ''}`)].join('\n');
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' })); a.download = 'cpp-quest-notes.md'; a.click();
        });
        box.addEventListener('click', (e) => {
          const ft = e.target.closest('[data-ftag]'); if (ft) { activeTag = ft.dataset.ftag; draw(); return; }
          const go = e.target.closest('[data-go]'); if (go) { location.hash = go.dataset.go; kit.closeModal(); return; }
          const del = e.target.closest('[data-del]'); if (del) { kit.lsSet(KEY, kit.lsGet(KEY, []).filter((x) => x.id !== del.dataset.del)); draw(); }
        });
        draw();
      },
    },
    {
      id: 'typing', tab: 'study', group: '错题与练习', label: '⌨️ C++ 高频代码盲打测速',
      desc: '练习手速与准确率，实时计算 WPM 与正确率（涵盖万能头、STL、二分等高频句）',
      render(box, kit) {
        const prompts = [
          '#include <bits/stdc++.h> using namespace std;',
          'ios::sync_with_stdio(false); cin.tie(nullptr);',
          'priority_queue<int, vector<int>, greater<int>> pq;',
          'lower_bound(a.begin(), a.end(), target) - a.begin();',
          'for (int i = 1; i <= n; ++i) sum[i] = sum[i - 1] + a[i];',
          'long long gcd(long long a, long long b) { return b ? gcd(b, a % b) : a; }',
        ];
        let idx = 0, start = 0, best = 0;
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;"><b>C++ 高频语句盲打</b><button type="button" class="btn btn-sm" data-nxt>换一句</button></div>
          <pre class="st-type-target" data-tgt></pre>
          <input data-inp type="text" placeholder="精准照打上方语句…" autocomplete="off" spellcheck="false">
          <p class="st-muted" data-stat></p>
        </div>`;
        const reset = (next) => {
          if (next) idx = (idx + 1) % prompts.length;
          start = 0;
          box.querySelector('[data-tgt]').textContent = prompts[idx];
          box.querySelector('[data-inp]').value = '';
          box.querySelector('[data-stat]').textContent = `输入即自动计时 · 最高纪录 ${best} WPM`;
        };
        box.querySelector('[data-inp]').addEventListener('input', (e) => {
          const t = prompts[idx], v = e.target.value;
          if (!v.length) { start = 0; return; }
          if (!start) start = Date.now();
          let ok = 0; for (let i = 0; i < v.length; i++) if (v[i] === t[i]) ok++;
          const acc = Math.round((ok / v.length) * 100);
          const wpm = Math.round((ok / 5) / Math.max(0.02, (Date.now() - start) / 60000));
          if (v === t) { best = Math.max(best, wpm); kit.showToast(`⌨️ 完成！${wpm} WPM`); reset(true); }
          else box.querySelector('[data-stat]').textContent = `速度 ${wpm} WPM · 准确率 ${acc}% · 进度 ${v.length}/${t.length}`;
        });
        box.querySelector('[data-nxt]').addEventListener('click', () => reset(true));
        reset(false);
      },
    },
    {
      id: 'symtyping', tab: 'study', group: '错题与练习', label: '🔤 C++ 编程符号专项盲打',
      desc: '专练容易按错的英文符号组合：{} [] () <> :: -> << >> && || != <= >=',
      render(box, kit) {
        const sets = ['{} [] () <> :: -> ;', 'cin >> a >> b; cout << a + b << "\\n";', 'if (a != b && (x <= y || z >= 0)) { return 1; }', 'vector<pair<int, long long>> v(n + 1);'];
        let idx = 0;
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;"><b>符号肌肉记忆训练</b><button type="button" class="btn btn-sm" data-nxt>下一组</button></div>
          <pre class="st-type-target" data-t></pre>
          <input data-i type="text" placeholder="切换英文输入法精准敲出所有符号…" autocomplete="off" spellcheck="false">
          <p class="st-muted" data-s></p>
        </div>`;
        const load = () => { box.querySelector('[data-t]').textContent = sets[idx]; box.querySelector('[data-i]').value = ''; box.querySelector('[data-s]').textContent = '确保当前为英文半角输入法'; };
        box.querySelector('[data-i]').addEventListener('input', (e) => {
          const t = sets[idx], v = e.target.value;
          let ok = 0; for (let i = 0; i < v.length; i++) if (v[i] === t[i]) ok++;
          if (v === t) { kit.showToast('✅ 符号组 100% 精准完成！'); idx = (idx + 1) % sets.length; load(); }
          else box.querySelector('[data-s]').textContent = `正确字符 ${ok}/${v.length} · 剩余 ${Math.max(0, t.length - v.length)} 字符`;
        });
        box.querySelector('[data-nxt]').addEventListener('click', () => { idx = (idx + 1) % sets.length; load(); });
        load();
      },
    },
    {
      id: 'dryrun', tab: 'study', group: '错题与练习', label: '🧠 阅程题手算变量追踪表',
      desc: '做 GESP 阅读程序题神器：逐行记录循环中 i、j、sum、ans 的变化过程',
      render(box) {
        const rows = [{ step: 1, vars: 'i=0, sum=0, ans=0', note: '初始化' }];
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <input data-v type="text" placeholder="变量快照，如 i=1, sum=3, ans=3" style="flex:1;min-width:180px;">
            <input data-n type="text" placeholder="备注（如进 if 分支）" style="width:150px;">
            <button type="button" class="btn btn-sm btn-primary" data-add>+ 记录一步</button>
            <button type="button" class="btn btn-sm btn-ghost" data-clr>清空</button>
          </div>
          <div class="st-table-scroll" data-tbl></div>
        </div>`;
        const draw = () => {
          box.querySelector('[data-tbl]').innerHTML = `<table class="st-mini-tbl"><thead><tr><th>步</th><th>变量值快照</th><th>分支/说明</th></tr></thead><tbody>${rows.map((r) => `<tr><td>#${r.step}</td><td>${kit.esc(r.vars)}</td><td>${kit.esc(r.note)}</td></tr>`).join('')}</tbody></table>`;
        };
        box.querySelector('[data-add]').addEventListener('click', () => {
          const v = box.querySelector('[data-v]').value.trim(); if (!v) return;
          rows.push({ step: rows.length + 1, vars: v, note: box.querySelector('[data-n]').value.trim() || '—' });
          box.querySelector('[data-v]').value = ''; box.querySelector('[data-n]').value = ''; draw();
        });
        box.querySelector('[data-clr]').addEventListener('click', () => { rows.length = 0; draw(); });
        draw();
      },
    },
    {
      id: 'buglog', tab: 'study', group: '错题与练习', label: '🐛 个人高频 Bug 统计器',
      desc: '每次 Debug 找出原因后点一次对应项，一眼看清自己最常栽在哪类低级错误上',
      render(box, kit) {
        const KEY = 'cq:study:bugs';
        const types = ['忘开 long long 溢出', '数组开小 / 下标越界', '多测未清空数组', '边界 n=0/1 特判漏写', '取模出现负数', '中文标点 / 漏分号', '死循环 / 复杂度超限', 'freopen 或输出格式错'];
        const counts = kit.lsGet(KEY, {});
        box.innerHTML = `<div class="st-card"><div class="st-bits" data-list></div></div>`;
        const draw = () => {
          const sorted = types.slice().sort((a, b) => (counts[b] || 0) - (counts[a] || 0));
          box.querySelector('[data-list]').innerHTML = sorted.map((t) => `<div class="st-bit-row"><span>${t}</span><div class="st-inline-row"><b>${counts[t] || 0} 次</b><button type="button" class="btn btn-sm" data-inc="${t}">+1</button></div></div>`).join('');
        };
        box.addEventListener('click', (e) => {
          const b = e.target.closest('[data-inc]'); if (!b) return;
          counts[b.dataset.inc] = (counts[b.dataset.inc] || 0) + 1;
          kit.lsSet(KEY, counts); draw();
        });
        draw();
      },
    },
    {
      id: 'templateplan', tab: 'study', group: '错题与练习', label: '📌 核心算法默写熟练度表',
      desc: '勾选你已经能不看参考独立默写的核心算法，追踪竞赛硬实力进度',
      render(box, kit) {
        const KEY = 'cq:study:tplplan';
        const algos = ['快读与 freopen', '自定义结构体 sort', '一维/二维前缀和', '差分数组', '整数二分与二分答案', 'GCD / LCM / 快速幂', '埃氏筛与欧拉筛', '高精度加减乘除', '迷宫 DFS / BFS', '全排列与组合回溯', '0-1 背包与完全背包', 'LIS (O(n log n)) & LCS', '并查集 DSU', 'Dijkstra 最短路', 'Kruskal 最小生成树', '树状数组 BIT', '线段树 Lazy', '单调栈 & 单调队列', 'KMP 字符串匹配', '字符串双哈希'];
        const done = kit.lsGet(KEY, {});
        box.innerHTML = `<div class="st-card"><b data-p></b><div class="st-checklist" data-l></div></div>`;
        const draw = () => {
          const cnt = algos.filter((a) => done[a]).length;
          box.querySelector('[data-p]').textContent = `已能独立默写：${cnt} / ${algos.length} 项 (${Math.round(cnt / algos.length * 100)}%)`;
          box.querySelector('[data-l]').innerHTML = algos.map((a) => `<label class="st-check-row${done[a] ? ' is-done' : ''}"><input type="checkbox" data-a="${a}" ${done[a] ? 'checked' : ''}><span>${a}</span></label>`).join('');
        };
        box.addEventListener('change', (e) => { const cb = e.target.closest('[data-a]'); if (cb) { done[cb.dataset.a] = cb.checked; kit.lsSet(KEY, done); draw(); } });
        draw();
      },
    },
    {
      id: 'flashcards', tab: 'study', group: '错题与练习', label: '🃏 C++ / 算法抽认记忆闪卡',
      desc: '16 张高频考级核心原理问答卡，点击翻面自测，支持随机抽卡',
      render(box) {
        let idx = 0, flipped = false;
        box.innerHTML = `<div class="st-pomo-stage" style="gap:12px;">
          <span class="st-tag" data-no></span>
          <div style="font-size:16px;font-weight:660;line-height:1.55;max-width:600px;" data-q></div>
          <div class="st-card" style="width:100%;max-width:620px;text-align:left;" data-a hidden></div>
          <div class="st-pomo-acts">
            <button type="button" class="btn btn-sm" data-prev>← 上一张</button>
            <button type="button" class="btn btn-sm btn-primary" data-flip>翻转看答案</button>
            <button type="button" class="btn btn-sm" data-next>下一张 →</button>
            <button type="button" class="btn btn-sm btn-ghost" data-rnd>随机抽一张</button>
          </div>
        </div>`;
        const draw = () => {
          box.querySelector('[data-no]').textContent = `闪卡 ${idx + 1} / ${FLASHCARDS.length}`;
          box.querySelector('[data-q]').textContent = FLASHCARDS[idx][0];
          const a = box.querySelector('[data-a]');
          a.hidden = !flipped; a.textContent = FLASHCARDS[idx][1];
          box.querySelector('[data-flip]').textContent = flipped ? '收起答案' : '翻转看答案';
        };
        box.querySelector('[data-flip]').addEventListener('click', () => { flipped = !flipped; draw(); });
        box.querySelector('[data-prev]').addEventListener('click', () => { idx = (idx - 1 + FLASHCARDS.length) % FLASHCARDS.length; flipped = false; draw(); });
        box.querySelector('[data-next]').addEventListener('click', () => { idx = (idx + 1) % FLASHCARDS.length; flipped = false; draw(); });
        box.querySelector('[data-rnd]').addEventListener('click', () => { idx = Math.floor(Math.random() * FLASHCARDS.length); flipped = false; draw(); });
        draw();
      },
    },
    {
      id: 'snippetpad', tab: 'study', group: '错题与练习', label: '📋 个人常用代码快捷剪贴板',
      desc: '自定义保存调试宏、常用变量声明或模板片段，点一下直接复制',
      render(box, kit) {
        const KEY = 'cq:study:snippets';
        const defs = [
          { name: '调试打印宏 (cerr)', code: '#define dbg(x) cerr << #x << " = " << (x) << "\\n"' },
          { name: '4 方向偏移数组', code: 'const int dx[4]={1,-1,0,0}, dy[4]={0,0,1,-1};' },
          { name: '大质数模数与 INF', code: 'const long long MOD = 1e9 + 7, INF = 1e18;' },
        ];
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <input data-n type="text" placeholder="名称" style="width:140px;">
            <input data-c type="text" placeholder="代码片段" style="flex:1;min-width:180px;">
            <button type="button" class="btn btn-sm btn-primary" data-add>添加</button>
          </div>
          <div class="st-bits" data-l></div>
        </div>`;
        const draw = () => {
          const list = kit.lsGet(KEY, defs);
          box.querySelector('[data-l]').innerHTML = list.map((s, i) => `<div class="st-bit-row"><span><b>${kit.esc(s.name)}</b> · ${kit.esc(s.code)}</span><div class="st-inline-row"><button type="button" class="btn btn-sm" data-cp="${i}">复制</button><button type="button" class="btn btn-sm btn-ghost" data-rm="${i}">删</button></div></div>`).join('');
        };
        box.querySelector('[data-add]').addEventListener('click', () => {
          const name = box.querySelector('[data-n]').value.trim(), code = box.querySelector('[data-c]').value.trim();
          if (!name || !code) return;
          const list = kit.lsGet(KEY, defs); list.unshift({ name, code }); kit.lsSet(KEY, list.slice(0, 20));
          box.querySelector('[data-n]').value = ''; box.querySelector('[data-c]').value = ''; draw();
        });
        box.addEventListener('click', (e) => {
          const cp = e.target.closest('[data-cp]'); if (cp) { const list = kit.lsGet(KEY, defs); kit.copyText(list[Number(cp.dataset.cp)].code); return; }
          const rm = e.target.closest('[data-rm]'); if (rm) { const list = kit.lsGet(KEY, defs); list.splice(Number(rm.dataset.rm), 1); kit.lsSet(KEY, list); draw(); }
        });
        draw();
      },
    },

    // ── 分组 C：GESP / CSP 考级专题备考 (8) ────────────────────────────────
    {
      id: 'checklist', tab: 'study', group: 'GESP/CSP 备考', label: '✅ 考前防爆零 10 项自检',
      desc: '交卷/提交前逐项核对防失分清单（本地持久记忆进度）',
      render(box, kit) {
        const KEY = 'cq:checklist:v1';
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;"><b data-p></b><button type="button" class="btn btn-sm btn-ghost" data-rst>全部重置</button></div>
          <div class="st-checklist" data-l></div>
        </div>`;
        const draw = () => {
          const st = kit.lsGet(KEY, {});
          const done = CHECKLIST_ITEMS.filter(([id]) => !!st[id]).length;
          box.querySelector('[data-p]').textContent = `已完成 ${done} / ${CHECKLIST_ITEMS.length} 项考前检查`;
          box.querySelector('[data-l]').innerHTML = CHECKLIST_ITEMS.map(([id, text]) => `<label class="st-check-row${st[id] ? ' is-done' : ''}"><input type="checkbox" data-id="${id}" ${st[id] ? 'checked' : ''}><span>${text}</span></label>`).join('');
        };
        box.addEventListener('change', (e) => { const cb = e.target.closest('[data-id]'); if (cb) { const st = kit.lsGet(KEY, {}); st[cb.dataset.id] = cb.checked; kit.lsSet(KEY, st); draw(); } });
        box.querySelector('[data-rst]').addEventListener('click', () => { kit.lsSet(KEY, {}); draw(); });
        draw();
      },
    },
    {
      id: 'gespsyllabus', tab: 'study', group: 'GESP/CSP 备考', label: '📚 GESP 1–8 级考纲速查',
      desc: '一目了然查阅 CCF GESP C++ 1~8 级核心知识点分布，规划备考路线',
      render(box, kit) {
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv(GESP_SYLLABUS)}</div></div>`;
      },
    },
    {
      id: 'algochoose', tab: 'study', group: 'GESP/CSP 备考', label: '🧭 数据范围反推算法决策器',
      desc: '拿到新题不知道用什么算法？选一下题面给的 N 范围，瞬间锁定候选算法家族',
      render(box, kit) {
        const table = {
          'n20': [['目标复杂度', 'O(2^n) / O(n·2^n) / O(n!)'], ['常见算法', 'DFS 回溯剪枝、状态压缩 DP、折半搜索 Meet-in-the-middle']],
          'n500': [['目标复杂度', 'O(n³)'], ['常见算法', 'Floyd 全源最短路、区间 DP、高斯消元、矩阵乘法']],
          'n5000': [['目标复杂度', 'O(n²)'], ['常见算法', '二维 DP (LCS / 编辑距离 / 0-1背包)、简单枚举对、朴素 Prim/Dijkstra']],
          'n1e5': [['目标复杂度', 'O(n log n) 或 O(n √n)'], ['常见算法', '排序+贪心、二分答案、线段树/树状数组、堆优化 Dijkstra、单调栈/队列、分块']],
          'n1e7': [['目标复杂度', 'O(n)'], ['常见算法', '双指针/滑动窗口、前缀和/差分、线性筛、KMP、计数排序、单调队列、拓扑排序']],
          'n1e18': [['目标复杂度', 'O(log n) 或 O(1)'], ['常见算法', '数学推导公式、快速幂、矩阵快速幂、二分答案、数位 DP、倍增']],
        };
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>选择题目最大数据范围 N：
            <select data-n>
              <option value="n20">N ≤ 20</option><option value="n500">N ≤ 500</option>
              <option value="n5000">N ≤ 5,000</option><option value="n1e5" selected>N ≤ 10^5 ~ 5×10^5</option>
              <option value="n1e7">N ≤ 10^6 ~ 10^7</option><option value="n1e18">N ≤ 10^9 ~ 10^18</option>
            </select>
          </label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const run = () => { box.querySelector('[data-out]').innerHTML = kit.kv(table[box.querySelector('[data-n]').value]); };
        box.querySelector('[data-n]').addEventListener('change', run);
        run();
      },
    },
    {
      id: 'verdictguide', tab: 'study', group: 'GESP/CSP 备考', label: '🚦 OJ 评测结果急救手册',
      desc: 'AC / WA / TLE / MLE / RE / CE / PE / OLE 八大状态含义与对应排查优先级',
      render(box, kit) {
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv([
          ['AC (Accepted)', '✅ 恭喜通过全部测试点！'],
          ['WA (Wrong Answer)', '答案错误：1) 忘开 long long；2) 边界 n=0/1 没特判；3) 多测没清空；4) 贪心假了。'],
          ['TLE (Time Limit Exceeded)', '超时：检查算法复杂度是否过大、是否有死循环、加 ios::sync_with_stdio(false) 并用 "\\n" 替代 endl。'],
          ['MLE (Memory Limit Exceeded)', '超内存：检查二维数组大小（如 1e4×1e4 int ≈ 400MB）、改用滚动数组或 vector 邻接表。'],
          ['RE (Runtime Error)', '运行崩溃：数组开小越界、访问负数下标、空栈/空队 top()、除以 0、递归太深爆栈。'],
          ['CE (Compile Error)', '编译错误：少分号、混用中文符号、漏头文件、变量名拼错。'],
          ['PE / OLE', 'PE=空格或换行格式不对；OLE=死循环里疯狂输出导致输出文件超限。'],
        ])}</div></div>`;
      },
    },
    {
      id: 'bitquiz', tab: 'study', group: 'GESP/CSP 备考', label: '⚡ 位运算与进制心算挑战',
      desc: '随机出题训练二进制转换与 & | ^ << >> 心算能力，即时判对并累计连击',
      render(box) {
        let curAns = 0, streak = 0;
        box.innerHTML = `<div class="st-pomo-stage" style="gap:10px;">
          <div style="font-size:20px;font-weight:700;font-family:var(--font-mono);" data-q></div>
          <div class="st-inline-row"><input data-i type="number" placeholder="输入十进制答案" style="width:150px;"><button type="button" class="btn btn-sm btn-primary" data-sub>提交</button></div>
          <p class="st-muted" data-s style="margin:0;">当前连对：0 题</p>
        </div>`;
        const nextQ = () => {
          const a = 3 + Math.floor(Math.random() * 20), b = 2 + Math.floor(Math.random() * 14);
          const pick = Math.floor(Math.random() * 5);
          let q = '';
          if (pick === 0) { q = `${a} & ${b} = ?`; curAns = a & b; }
          else if (pick === 1) { q = `${a} | ${b} = ?`; curAns = a | b; }
          else if (pick === 2) { q = `${a} ^ ${b} = ?`; curAns = a ^ b; }
          else if (pick === 3) { const k = 1 + Math.floor(Math.random() * 4); q = `${a} << ${k} = ?`; curAns = a << k; }
          else { q = `二进制 (${a.toString(2)})₂ 转十进制 = ?`; curAns = a; }
          box.querySelector('[data-q]').textContent = q;
          box.querySelector('[data-i]').value = '';
        };
        const check = () => {
          const raw = (box.querySelector('[data-i]').value || '').trim();
          if (!raw || !/^-?\d+$/.test(raw)) {
            box.querySelector('[data-s]').textContent = '请先输入整数答案再提交哦';
            return;
          }
          const v = Number(raw);
          if (v === curAns) { streak++; box.querySelector('[data-s]').textContent = `✅ 回答正确！当前连对 ${streak} 题`; nextQ(); }
          else { streak = 0; box.querySelector('[data-s]').textContent = `❌ 不对哦，正确答案是 ${curAns}，连击归零`; nextQ(); }
        };
        box.querySelector('[data-sub]').addEventListener('click', check);
        box.querySelector('[data-i]').addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
        nextQ();
      },
    },
    {
      id: 'asciiquiz', tab: 'study', group: 'GESP/CSP 备考', label: '🔠 ASCII 与字符运算速算',
      desc: 'GESP 1~3 级高频考点训练：字符加减偏移、大小写互转与数字字符转换',
      render(box) {
        let ans = '', score = 0;
        const pool = [
          ["'A' 的 ASCII 码值是？", '65'], ["'a' 的 ASCII 码值是？", '97'], ["'0' 的 ASCII 码值是？", '48'],
          ["'a' - 'A' 的结果是多少？", '32'], ["char('a' + 3) 是哪个字母？", 'd'], ["'7' - '0' 的整数结果是？", '7'],
          ["char('A' + 25) 是哪个字母？", 'Z'], ["空格字符 ' ' 的 ASCII 码值是？", '32'],
        ];
        let idx = 0;
        box.innerHTML = `<div class="st-pomo-stage" style="gap:10px;">
          <div style="font-size:18px;font-weight:700;" data-q></div>
          <div class="st-inline-row"><input data-i type="text" placeholder="输入答案" style="width:140px;"><button type="button" class="btn btn-sm btn-primary" data-sub>判题</button></div>
          <p class="st-muted" data-s style="margin:0;">累计答对：0 题</p>
        </div>`;
        const load = () => { idx = Math.floor(Math.random() * pool.length); ans = pool[idx][1]; box.querySelector('[data-q]').textContent = pool[idx][0]; box.querySelector('[data-i]').value = ''; };
        const check = () => {
          const v = box.querySelector('[data-i]').value.trim();
          if (v === ans) { score++; box.querySelector('[data-s]').textContent = `✅ 正确！累计答对 ${score} 题`; }
          else box.querySelector('[data-s]').textContent = `❌ 正确答案是 ${ans}`;
          load();
        };
        box.querySelector('[data-sub]').addEventListener('click', check);
        box.querySelector('[data-i]').addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
        load();
      },
    },
    {
      id: 'compquiz', tab: 'study', group: 'GESP/CSP 备考', label: '📈 时间复杂度辨析小测',
      desc: '看经典循环/递归代码片段选出正确时间复杂度，稳拿选择题满分',
      render(box) {
        const qs = [
          { code: 'for (int i = 1; i <= n; i *= 2) ans++;', opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], ok: 1 },
          { code: 'for (int i = 1; i <= n; ++i)\n  for (int j = i; j <= n; j += i) cnt[j]++;', opts: ['O(n)', 'O(n log n)', 'O(n²)', 'O(n√n)'], ok: 1 },
          { code: 'for (int i = 2; i * i <= n; ++i)\n  if (n % i == 0) return false;', opts: ['O(log n)', 'O(√n)', 'O(n)', 'O(n²)'], ok: 1 },
          { code: 'for (int i = 0; i < n; ++i)\n  for (int j = i + 1; j < n; ++j) s++;', opts: ['O(n)', 'O(n log n)', 'O(n²)', 'O(2^n)'], ok: 2 },
        ];
        let cur = 0;
        box.innerHTML = `<div class="st-card">
          <pre class="st-mono-box" data-c></pre>
          <div class="st-inline-row" data-opts></div>
          <p class="st-muted" data-fb></p>
        </div>`;
        const load = () => {
          const q = qs[cur];
          box.querySelector('[data-c]').textContent = q.code;
          box.querySelector('[data-opts]').innerHTML = q.opts.map((o, i) => `<button type="button" class="btn btn-sm" data-o="${i}">${o}</button>`).join('');
        };
        box.addEventListener('click', (e) => {
          const b = e.target.closest('[data-o]'); if (!b) return;
          const ok = Number(b.dataset.o) === qs[cur].ok;
          box.querySelector('[data-fb]').textContent = ok ? `✅ 答对！正是 ${qs[cur].opts[qs[cur].ok]}，已切换下一题。` : `❌ 再想想！本题正确答案是 ${qs[cur].opts[qs[cur].ok]}。`;
          cur = (cur + 1) % qs.length; load();
        });
        load();
      },
    },
    {
      id: 'exprquiz', tab: 'study', group: 'GESP/CSP 备考', label: '🔢 C++ 整除与优先级陷阱测',
      desc: '专攻 GESP/CSP 选择题最容易掉坑的 C++ 表达式求值规则',
      render(box) {
        const qs = [
          { q: 'int 运算：5 / 2 + 1.5 的结果是？', a: '3.5（先算整数 5/2=2，再 2+1.5=3.5）' },
          { q: 'C++ 表达式：-7 % 3 的值是多少？', a: '-1（向零截断，余数与被除数同号）' },
          { q: '表达式：1 << 2 + 1 的值是多少？', a: '8（+ 优先级高于 <<，等价于 1 << 3）' },
          { q: '逻辑短路：int a = 0; (a != 0 && 10 / a > 1) 会除零崩溃吗？', a: '不会！&& 左侧为 false 时直接短路，右侧不执行。' },
          { q: 'char c = \'0\'; int x = c; 此时 x 是 0 还是 48？', a: '48！字符 \'0\' 转数字必须减去 \'0\'。' },
        ];
        let i = 0;
        box.innerHTML = `<div class="st-card">
          <b data-q style="font-size:15px;"></b>
          <p class="st-muted" data-a hidden></p>
          <div class="st-inline-row"><button type="button" class="btn btn-sm btn-primary" data-show>查看解析</button><button type="button" class="btn btn-sm" data-nxt>下一题</button></div>
        </div>`;
        const load = () => { box.querySelector('[data-q]').textContent = qs[i].q; const a = box.querySelector('[data-a]'); a.hidden = true; a.textContent = '解析：' + qs[i].a; };
        box.querySelector('[data-show]').addEventListener('click', () => { box.querySelector('[data-a]').hidden = false; });
        box.querySelector('[data-nxt]').addEventListener('click', () => { i = (i + 1) % qs.length; load(); });
        load();
      },
    },

    // ── 分组 D：考场实战策略与规范参考 (8) ─────────────────────────────────
    {
      id: 'examtime', tab: 'study', group: '考场策略与参考', label: '🕒 考场时间分配规划器',
      desc: '输入考试总时长与编程题数量，生成科学的读题、暴力保底、正解与检查时间表',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>总时长 (分钟)：<input data-t type="number" min="30" max="300" value="210" style="width:76px;"></label>
            <label>编程题数：<input data-p type="number" min="1" max="6" value="4" style="width:62px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const run = () => {
          const T = Math.max(30, Number(box.querySelector('[data-t]').value) | 0);
          const P = Math.max(1, Number(box.querySelector('[data-p]').value) | 0);
          const read = Math.round(T * 0.1), check = Math.max(10, Math.round(T * 0.08));
          const work = T - read - check, per = Math.floor(work / P);
          box.querySelector('[data-out]').innerHTML = kit.kv([
            ['1. 通读全部题面与数据范围', `前 ${read} 分钟（按难度排序，先稳拿签到题）`],
            [`2. 编码与暴力保底（共 ${P} 题）`, `约 ${work} 分钟（平均每题 ${per} 分钟；卡壳 25 分钟先打部分分！）`],
            ['3. 终检文件读写与边界', `最后 ${check} 分钟（核对 freopen、文件名、编译零警告）`],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'scorecalc', tab: 'study', group: '考场策略与参考', label: '🏆 GESP 考试估分计算器',
      desc: '模拟 GESP 客观题（15 单选×2分 + 10 判断×2分）+ 2 道编程题 (各 25 分) 实时算总分',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>单选对题 (0~15)：<input data-s type="number" min="0" max="15" value="12" style="width:66px;"></label>
            <label>判断对题 (0~10)：<input data-j type="number" min="0" max="10" value="8" style="width:66px;"></label>
            <label>编程1 (0~25)：<input data-p1 type="number" min="0" max="25" value="25" style="width:66px;"></label>
            <label>编程2 (0~25)：<input data-p2 type="number" min="0" max="25" value="15" style="width:66px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const run = () => {
          const s = Math.max(0, Math.min(15, Number(box.querySelector('[data-s]').value) | 0));
          const j = Math.max(0, Math.min(10, Number(box.querySelector('[data-j]').value) | 0));
          const p1 = Math.max(0, Math.min(25, Number(box.querySelector('[data-p1]').value) | 0));
          const p2 = Math.max(0, Math.min(25, Number(box.querySelector('[data-p2]').value) | 0));
          const tot = s * 2 + j * 2 + p1 + p2;
          const level = tot >= 80 ? '🌟 优秀（可申请跳级资格！）' : (tot >= 60 ? '✅ 合格通过认证' : '⚠️ 未达 60 分合格线，加油巩固基础');
          box.querySelector('[data-out]').innerHTML = kit.kv([['客观题得分', `${s * 2 + j * 2} / 50 分`], ['编程题得分', `${p1 + p2} / 50 分`], ['预计总分', `${tot} / 100 分 · ${level}`]]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'headerref', tab: 'study', group: '考场策略与参考', label: '📦 C++ 标准头文件速查表',
      desc: '部分考试或工程禁用 bits/stdc++.h 时，快速查明每个函数/容器需要引入的头文件',
      render(box, kit) {
        const rows = [
          ['<iostream>', 'cin / cout / cerr / endl / ws'],
          ['<cstdio>', 'scanf / printf / getchar / puts / freopen'],
          ['<iomanip>', 'fixed / setprecision / setw / setfill'],
          ['<cmath>', 'sqrt / pow / abs / fabs / floor / ceil / sin / cos / log2'],
          ['<algorithm>', 'sort / reverse / min / max / swap / lower_bound / upper_bound / unique / next_permutation'],
          ['<numeric>', 'gcd / lcm (C++17) / iota / accumulate'],
          ['<vector> / <string> / <array>', 'vector / string / getline / stoi / to_string / array'],
          ['<stack> / <queue> / <deque>', 'stack / queue / priority_queue / deque'],
          ['<set> / <map> / <unordered_map>', 'set / multiset / map / unordered_map / unordered_set'],
          ['<cstring> / <climits>', 'memset / memcpy / strlen / INT_MAX / LLONG_MAX'],
        ];
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv(rows)}</div></div>`;
      },
    },
    {
      id: 'keywordref', tab: 'study', group: '考场策略与参考', label: '🔑 C++ 保留字与命名避坑',
      desc: '防止用标准库重名导致离奇 CE：切忌把全局变量命名为 next/y1/left/count/rank',
      render(box, kit) {
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv([
          ['⚠️ 高危重名全局标识符', 'next, prev, left, right, count, rank, distance, hash, index, time, y0, y1, j0, j1, min, max, swap, move, end, begin'],
          ['✅ 推荐安全替代写法', 'nxt, pre, L, R, cnt, rnk, dist, hsh, idx, tm, yy1, mn, mx（或放进 struct / main 局部作用域）'],
          ['常见关键字 (严禁作变量名)', 'int, long, double, char, bool, void, if, else, for, while, do, switch, case, break, continue, return, struct, class, const, auto, true, false, new, delete, template, namespace, using'],
        ])}</div></div>`;
      },
    },
    {
      id: 'pitfallguide', tab: 'study', group: '考场策略与参考', label: '⚠️ 新手 10 大隐蔽大坑对照',
      desc: '把最容易导致“本地过样例、交上去爆零”的错误写法与正确写法同屏对照',
      render(box, kit) {
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv([
          ['1. 整数乘法溢出', '❌ long long s = a * b;   ✅ long long s = 1LL * a * b;'],
          ['2. 连写不等式', '❌ if (1 <= x <= 10)   ✅ if (1 <= x && x <= 10)'],
          ['3. 赋值误作判断', '❌ if (a = 5)   ✅ if (a == 5)'],
          ['4. 局部数组未初始化', '❌ int cnt[100]; // 含垃圾值   ✅ int cnt[100] = {};'],
          ['5. memset 误设 1', '❌ memset(a, 1, sizeof(a)); // 变成 16843009!   ✅ fill(a, a+n, 1);'],
          ['6. endl 导致 TLE', '❌ cout << x << endl; (强制刷缓冲)   ✅ cout << x << "\\n";'],
          ['7. 浮点直接判等', '❌ if (a == b)   ✅ if (fabs(a - b) < 1e-9)'],
          ['8. size() 无符号下溢', '❌ for (int i = 0; i < v.size() - 1; ++i) (空数组死循环!)   ✅ (int)v.size() - 1'],
          ['9. vector 下标越界', '❌ vector<int> a; a[0] = 1;   ✅ vector<int> a(n); 或 a.push_back(1);'],
          ['10. 混用 cin 与 scanf', '关闭 sync_with_stdio(false) 后严禁同时混用 cin/cout 和 scanf/printf！'],
        ])}</div></div>`;
      },
    },
    {
      id: 'iochoice', tab: 'study', group: '考场策略与参考', label: '⚡ C++ 输入输出方式选型指南',
      desc: '按数据规模选择最稳妥的输入输出方案，不再因为读入慢而白白 TLE',
      render(box, kit) {
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv([
          ['输入 < 10^4 个数', '普通 cin / cout 足够，简单不易出错'],
          ['输入 10^5 ~ 10^6 个数', 'ios::sync_with_stdio(false); cin.tie(nullptr); 并始终用 "\\n" 换行（强烈推荐）'],
          ['需要复杂格式化输出', '使用 printf("%.2f %05d\\n", x, y); 或 <iomanip> fixed << setprecision(2)'],
          ['输入 > 2×10^6 个整数', '使用手写 getchar() 快读 read()（可在「80 个模板」里一键复制）'],
        ])}</div></div>`;
      },
    },
    {
      id: 'debugsteps', tab: 'study', group: '考场策略与参考', label: '🔍 WA / RE 五步标准排错向导',
      desc: '遇到评测不通过不再干瞪眼，按 5 步科学定位 Bug',
      render(box, kit) {
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv([
          ['第 1 步 · 最小样例手算', '构造 n = 1、n = 2、全 0、全相等的极小输入，在纸上对比程序输出。'],
          ['第 2 步 · 打印关键中间变量', '用 cerr << "i=" << i << " dp=" << dp[i] << "\\n"; 观察哪一步开始偏离预期。'],
          ['第 3 步 · 静态扫描三大元凶', '检查：1) 是否溢出需 long long；2) 数组长度是否够大；3) 多测是否清空。'],
          ['第 4 步 · 暴力对拍', '用本工具箱「随机造数据」生成 20 组小数据，对比暴力代码与优化代码输出。'],
          ['第 5 步 · 复核题面隐含条件', '重读题面：有没有负权/重边/自环？有没有取模？输出要求字典序最小吗？'],
        ])}</div></div>`;
      },
    },
    {
      id: 'motivation', tab: 'study', group: '考场策略与参考', label: '✨ 程序员大师语录抽卡',
      desc: '联动全站 100 条伟大程序员语录，点击随机抽取一句保持编程热忱',
      render(box, kit) {
        box.innerHTML = `<div class="st-pomo-stage" style="gap:12px;">
          <blockquote data-q style="margin:0;font-size:17px;font-weight:640;line-height:1.65;max-width:600px;"></blockquote>
          <div class="st-pomo-stat" data-by></div>
          <div class="st-pomo-acts">
            <button type="button" class="btn btn-sm btn-primary" data-draw>🎲 再抽一句</button>
            <button type="button" class="btn btn-sm" data-copy>复制名言</button>
          </div>
        </div>`;
        let cur = null;
        const draw = () => {
          const list = (window.CQDevQuotes && Array.isArray(window.CQDevQuotes.list)) ? window.CQDevQuotes.list : [{ text: 'Talk is cheap. Show me the code.', author: 'Linus Torvalds', role: 'Linux 创始人' }];
          cur = list[Math.floor(Math.random() * list.length)];
          box.querySelector('[data-q]').textContent = `“${cur.text}”`;
          box.querySelector('[data-by]').textContent = `—— ${cur.author}${cur.role ? ' · ' + cur.role : ''}`;
        };
        box.querySelector('[data-draw]').addEventListener('click', draw);
        box.querySelector('[data-copy]').addEventListener('click', () => cur && kit.copyText(`「${cur.text}」—— ${cur.author}`));
        draw();
      },
    },
  ];

  window.CQToolsStudy = TOOLS;
})();
