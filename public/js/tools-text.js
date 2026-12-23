'use strict';
/**
 * tools-text.js —— ⚙ 调试与文本版块（32 个实用交互工具）
 * 挂载至 window.CQToolsText，供 student-tools.js 工作台按需渲染。
 */
(function () {
  const ERR_RULES = [
    [/expected ['"]?;['"]?|expected unqualified-id/i, '语法缺少分号或括号不匹配', '检查报错行以及上一行末尾是否漏掉英文分号 `;`，或误输入了中文全角分号 `；`。'],
    [/was not declared in this scope|undeclared identifier/i, '变量或函数未声明', '1) 拼写大小写不一致；2) 在 if/for 块内定义的变量跑到了块外使用；3) 漏加头文件如 `#include <algorithm>`。'],
    [/no match for ['"]?operator(<<|>>)/i, 'cin/cout 无法直接读写该类型', '不能直接 `cout << vector` 或结构体，需循环逐个输出；也请检查 `<<` 与 `>>` 方向。'],
    [/segmentation fault|sigsegv|out of bounds|array subscript/i, '数组越界或空指针 (RE)', '数组大小请比最大 N 多开 +5~+10；排查下标负数、空栈 `st.top()` 或递归过深爆栈。'],
    [/floating point exception|sigfpe|division by zero/i, '除以 0 或对 0 取模 (RE)', '检查所有 `a / b` 与 `a % b` 的分母，可能为 0 时务必先特判。'],
    [/undefined reference to/i, '链接错误：只声明未实现，或拼错 main', '检查函数原型是否写了函数体，或把 `main()` 误写成了 `mian()`。'],
    [/redeclaration|redefinition of/i, '标识符重复定义', '同一作用域定义了同名变量，或使用了与库函数冲突的名称（如 `y1`、`next`、`left`）。'],
    [/control reaches end of non-void function/i, '非 void 函数存在分支漏写 return', '确保 `int`/`bool`/`long long` 函数在所有 `if/else` 路径末尾都有返回值。'],
    [/cannot convert|invalid conversion/i, '类型不匹配无法转换', '检查函数实参类型（如把 `string` 传给了 `int`）或指针与值混用。'],
    [/stray ['"]?\\|extended character/i, '代码混入中文全角标点符号', '切换到英文输入法，排查全角引号、逗号、分号、空格（可用「全角标点扫描器」一键定位）。'],
    [/narrowing conversion/i, '大括号初始化缩窄转换警告', '把 `double` 或 `long long` 塞进 `{int}` 列表会触发缩窄错误，需显式强转或改用 `long long`。'],
    [/time limit exceeded|tle/i, '运行超时 (TLE)', '1 秒约 10^8 次运算；检查 O(n²) 算法、while 死循环、或缺少 `ios::sync_with_stdio(false)`。'],
    [/memory limit exceeded|mle/i, '内存超限 (MLE)', '检查超大二维数组（10^8 个 int ≈ 400MB），改用滚动数组或邻接表。'],
    [/stack overflow/i, '递归爆栈 (RE)', '10^5 深度的链表式 DFS 会爆默认栈，可改用显式 `stack` / BFS 迭代实现。'],
    [/use of deleted function|cannot be referenced/i, '拷贝了不可复制对象（如流对象）', '如将 `cin`/`ifstream` 按值传参会报错，必须按引用 `istream&` 传递。'],
    [/ambiguous overload/i, '函数重载歧义', '传入参数同时可隐式转换为多个重载版本，显式指定类型如 `max<long long>(a, b)`。'],
  ];

  const TOOLS = [
    // ── 分组 A：字符、编码与进制文本 (8) ───────────────────────────────────
    {
      id: 'ascii', tab: 'text', group: '字符与编码', label: 'ASCII 双向查表 (32~126)',
      desc: '字符 ↔ ASCII 实时互转 + 可点击 32~126 完整速查表',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>字符：<input data-f="ch" type="text" maxlength="4" value="A" style="width:76px;"></label>
            <label>码值：<input data-f="cd" type="number" min="0" max="127" value="65" style="width:86px;"></label>
          </div>
          <p class="st-muted" data-info></p>
          <div class="st-ascii-grid" data-grid></div>
        </div>`;
        const chEl = box.querySelector('[data-f="ch"]'), cdEl = box.querySelector('[data-f="cd"]'), info = box.querySelector('[data-info]');
        const grid = box.querySelector('[data-grid]');
        const cells = [];
        for (let c = 32; c <= 126; c++) {
          cells.push(`<button type="button" class="st-ascii-cell" data-pick="${c}"><b>${kit.esc(c === 32 ? 'SPC' : String.fromCharCode(c))}</b><span>${c}</span></button>`);
        }
        grid.innerHTML = cells.join('');
        const upd = (m) => {
          if (m === 'ch') {
            const s = chEl.value;
            if (!s) { info.textContent = '输入字符即可查编码'; return; }
            const c = s.codePointAt(0);
            cdEl.value = String(c);
            info.textContent = `'${s[0]}' -> DEC ${c} · HEX 0x${c.toString(16).toUpperCase()} · BIN ${c.toString(2).padStart(8, '0')}`;
          } else {
            const c = Number(cdEl.value);
            if (!Number.isFinite(c) || c < 0 || c > 127) { info.textContent = '请输入 0~127 标准 ASCII 码'; return; }
            chEl.value = c >= 32 && c < 127 ? String.fromCharCode(c) : '';
            info.textContent = `ASCII ${c} -> ${c < 32 ? '控制符' : (c === 32 ? '空格' : String.fromCharCode(c))} · HEX 0x${c.toString(16).toUpperCase()}`;
          }
        };
        chEl.addEventListener('input', () => upd('ch'));
        cdEl.addEventListener('input', () => upd('cd'));
        grid.addEventListener('click', (e) => {
          const b = e.target.closest('[data-pick]');
          if (!b) return;
          const c = Number(b.dataset.pick);
          cdEl.value = String(c); upd('cd');
          kit.copyText(c === 32 ? ' ' : String.fromCharCode(c), `已复制 ASCII ${c}`);
        });
        upd('ch');
      },
    },
    {
      id: 'unicode', tab: 'text', group: '字符与编码', label: 'Unicode 与 UTF-8 字节探查',
      desc: '查看中文、英文与 Emoji 的 U+ 码点及 UTF-8 十六进制字节序列',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <label>输入文本（含中文 / Emoji）：</label>
          <input data-f="s" type="text" value="A中🚀">
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const enc = new TextEncoder();
        const run = () => {
          const chars = Array.from(box.querySelector('input').value).slice(0, 24);
          out.innerHTML = kit.kv(chars.map((ch) => {
            const cp = ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
            const bytes = Array.from(enc.encode(ch)).map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
            return [`'${ch}' (U+${cp})`, `UTF-8 (${enc.encode(ch).length} B): ${bytes}`];
          }));
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'escape', tab: 'text', group: '字符与编码', label: 'C++ 字符串字面量转义器',
      desc: '把含引号、反斜杠、换行的多行文本一键转成合法 C++ 双引号字符串',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <label>原始文本：</label>
          <textarea data-f="in" rows="3">Hello "C++"\nPath: C:\test\data.in</textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-act="enc">转义为 C++ 字面量</button>
            <button type="button" class="btn btn-sm" data-act="dec">反转义还原</button>
            <button type="button" class="btn btn-sm" data-act="copy">复制输出</button>
          </div>
          <textarea data-f="out" rows="3" readonly></textarea>
        </div>`;
        const inp = box.querySelector('[data-f="in"]'), out = box.querySelector('[data-f="out"]');
        const enc = () => {
          const escaped = inp.value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\t/g, '\\t').replace(/\r?\n/g, '\\n');
          out.value = `"${escaped}"`;
        };
        const dec = () => {
          let s = inp.value.trim();
          if (s.startsWith('"') && s.endsWith('"')) s = s.slice(1, -1);
          out.value = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
        };
        box.querySelector('[data-act="enc"]').addEventListener('click', enc);
        box.querySelector('[data-act="dec"]').addEventListener('click', dec);
        box.querySelector('[data-act="copy"]').addEventListener('click', () => kit.copyText(out.value, '已复制转义结果'));
        enc();
      },
    },
    {
      id: 'hexview', tab: 'text', group: '字符与编码', label: '十六进制 Hex Dump 查看器',
      desc: '按 8 字节/行查看字符串的底层 UTF-8 字节与隐藏控制字符（排查 \\r\\n 神器）',
      render(box) {
        box.innerHTML = `<div class="st-card">
          <label>输入待检文本：</label>
          <textarea data-f="in" rows="2">1 2 3&#10;Hello!</textarea>
          <pre class="st-mono-box" data-out></pre>
        </div>`;
        const inp = box.querySelector('textarea'), out = box.querySelector('[data-out]');
        const enc = new TextEncoder();
        const run = () => {
          const bytes = enc.encode(inp.value);
          const lines = [];
          for (let i = 0; i < bytes.length; i += 8) {
            const slice = Array.from(bytes.slice(i, i + 8));
            const hex = slice.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ').padEnd(23, ' ');
            const asc = slice.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('');
            lines.push(`${i.toString(16).padStart(4, '0')}: ${hex} | ${asc}`);
          }
          out.textContent = lines.join('\n') || '(空)';
        };
        inp.addEventListener('input', run);
        run();
      },
    },
    {
      id: 'base64', tab: 'text', group: '字符与编码', label: 'Base64 编解码器 (UTF-8)',
      desc: '支持中文 UTF-8 安全的 Base64 编码与解码',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="3">小铁匠 C++ Quest 2026</textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-act="enc">编码 → Base64</button>
            <button type="button" class="btn btn-sm" data-act="dec">Base64 → 解码</button>
            <button type="button" class="btn btn-sm" data-act="copy">复制结果</button>
          </div>
          <textarea data-f="out" rows="3" readonly></textarea>
        </div>`;
        const inp = box.querySelector('[data-f="in"]'), out = box.querySelector('[data-f="out"]');
        const doEnc = () => {
          const bytes = new TextEncoder().encode(inp.value);
          let bin = '';
          bytes.forEach((b) => { bin += String.fromCharCode(b); });
          out.value = btoa(bin);
        };
        const doDec = () => {
          try {
            const bin = atob(inp.value.trim());
            const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
            out.value = new TextDecoder().decode(bytes);
          } catch { out.value = '❌ 无效的 Base64 字符串'; }
        };
        box.querySelector('[data-act="enc"]').addEventListener('click', doEnc);
        box.querySelector('[data-act="dec"]').addEventListener('click', doDec);
        box.querySelector('[data-act="copy"]').addEventListener('click', () => kit.copyText(out.value));
        doEnc();
      },
    },
    {
      id: 'urlenc', tab: 'text', group: '字符与编码', label: 'URL 编解码与参数拆解',
      desc: '执行 encodeURIComponent / decodeURIComponent 并解析查询参数键值',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <input data-f="in" type="text" value="https://example.com/search?q=C++%E7%AE%97%E6%B3%95&level=5">
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-act="enc">URL 编码</button>
            <button type="button" class="btn btn-sm" data-act="dec">URL 解码</button>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const inp = box.querySelector('input'), out = box.querySelector('[data-out]');
        const show = (mode) => {
          const s = inp.value;
          const rows = [];
          if (mode === 'enc') rows.push(['encodeURIComponent', encodeURIComponent(s)]);
          else {
            try { rows.push(['decodeURIComponent', decodeURIComponent(s)]); } catch { rows.push(['解码错误', '非法百分号序列']); }
          }
          try {
            const u = new URL(s);
            u.searchParams.forEach((v, k) => rows.push([`参数 ${k}`, v]));
          } catch { /* non-url */ }
          out.innerHTML = kit.kv(rows);
        };
        box.querySelector('[data-act="enc"]').addEventListener('click', () => show('enc'));
        box.querySelector('[data-act="dec"]').addEventListener('click', () => show('dec'));
        show('dec');
      },
    },
    {
      id: 'caesar', tab: 'text', group: '字符与编码', label: '凯撒 / ROT13 / 异或加解密',
      desc: '经典信息学字符串密码题验证台：位移凯撒、ROT13 与单字节异或',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>明文/密文：<input data-f="s" type="text" value="Hello_GESP_2026" style="width:180px;"></label>
            <label>凯撒偏移 k：<input data-f="k" type="number" value="3" style="width:68px;"></label>
            <label>异或键 xor：<input data-f="x" type="number" min="0" max="255" value="42" style="width:68px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const shift = (s, k) => s.replace(/[a-zA-Z]/g, (c) => {
          const base = c <= 'Z' ? 65 : 97;
          return String.fromCharCode(base + (((c.charCodeAt(0) - base + k) % 26) + 26) % 26);
        });
        const run = () => {
          const s = box.querySelector('[data-f="s"]').value;
          const k = Number(box.querySelector('[data-f="k"]').value || 0) | 0;
          const x = Math.max(0, Math.min(255, Number(box.querySelector('[data-f="x"]').value || 0) | 0));
          const xorHex = Array.from(s).map((c) => ((c.charCodeAt(0) ^ x) & 255).toString(16).toUpperCase().padStart(2, '0')).join(' ');
          out.innerHTML = kit.kv([
            [`凯撒加密 (+${k})`, shift(s, k)],
            [`凯撒解密 (-${k})`, shift(s, -k)],
            ['ROT13 (+13)', shift(s, 13)],
            [`按字节异或 (^ ${x}) Hex`, xorHex],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'ieee754', tab: 'text', group: '字符与编码', label: 'IEEE 754 浮点精度探查',
      desc: '查看 float / double 符号、指数、尾数位分布与 0.1+0.2 误差来源',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>浮点数：<input data-f="v" type="number" step="any" value="0.1"></label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const v = Number(box.querySelector('input').value ?? '0.1');
          const dvF = new DataView(new ArrayBuffer(4)); dvF.setFloat32(0, v, false);
          const fBits = dvF.getUint32(0, false).toString(2).padStart(32, '0'), fVal = dvF.getFloat32(0, false);
          const dvD = new DataView(new ArrayBuffer(8)); dvD.setFloat64(0, v, false);
          const dBits = dvD.getBigUint64(0, false).toString(2).padStart(64, '0');
          out.innerHTML = kit.kv([
            ['输入值', String(v)],
            ['float (32位) 实际值', `${fVal} (误差 ${Math.abs(v - fVal).toExponential(2)})`],
            ['float [S | E8 | M23]', `${fBits[0]} | ${fBits.slice(1, 9)} | ${fBits.slice(9)}`],
            ['double [S | E11 | M52]', `${dBits[0]} | ${dBits.slice(1, 12)} | ${dBits.slice(12, 36)}…`],
          ]);
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },

    // ── 分组 B：样例对拍、Diff 与随机造数据 (8) ────────────────────────────
    {
      id: 'diff', tab: 'text', group: '对拍与造数据', label: '样例输出逐行 Diff 比对',
      desc: '粘贴期望输出与实际输出，逐行定位 WA 差异与行尾空格 PE 问题',
      render(box, kit) {
        box.innerHTML = `<div class="st-radix-grid">
          <div class="st-card"><label>期望输出 (Expected)</label><textarea data-f="e" rows="5">3&#10;1 2 3</textarea></div>
          <div class="st-card"><label>我的输出 (Actual)</label><textarea data-f="a" rows="5">3&#10;1 2 4 </textarea></div>
        </div>
        <div class="st-inline-row" style="margin-bottom:8px;"><button type="button" class="btn btn-sm btn-primary" data-run>开始比对</button></div>
        <div class="st-bits" data-out></div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const exp = box.querySelector('[data-f="e"]').value.replace(/\r\n/g, '\n').split('\n');
          const act = box.querySelector('[data-f="a"]').value.replace(/\r\n/g, '\n').split('\n');
          const n = Math.max(exp.length, act.length);
          let diff = 0, pe = 0;
          const rows = [];
          for (let i = 0; i < n; i++) {
            const a = exp[i] ?? '', b = act[i] ?? '';
            const same = a === b, trimSame = a.trimEnd() === b.trimEnd();
            if (!same) diff++;
            if (!same && trimSame) pe++;
            rows.push(`<div class="st-diff-line ${same ? 'is-ok' : (trimSame ? 'is-pe' : 'is-wa')}"><span class="st-diff-ln">#${i + 1}</span><span>${same ? '✅ 一致：' : (trimSame ? '⚠️ 行尾空格不同：' : '❌ 差异：')}期望 <code>${kit.esc(a)}</code> | 实际 <code>${kit.esc(b)}</code></span></div>`);
          }
          const sum = diff === 0 ? `<div class="st-diff-sum is-ok">🎉 完全一致！（共 ${n} 行）</div>` : `<div class="st-diff-sum is-wa">发现 ${diff} 处差异${pe ? `（含 ${pe} 处行尾空格差异）` : ''}</div>`;
          out.innerHTML = sum + rows.join('');
        };
        box.querySelector('[data-run]').addEventListener('click', run);
        run();
      },
    },
    {
      id: 'datagen', tab: 'text', group: '对拍与造数据', label: '万能随机测试数据生成器',
      desc: '一键生成整数列、1..N 排列、随机串、区间、随机树、连通图与 DAG',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-f="k">
              <option value="arr">随机整数列</option><option value="perm">1..N 随机排列</option>
              <option value="str">随机小写串</option><option value="intervals">N 个随机区间</option>
              <option value="tree">N 点随机带权树</option><option value="graph">N 点随机连通图</option>
              <option value="dag">N 点随机有向无环图 (DAG)</option>
            </select>
            <label>N: <input data-f="n" type="number" min="1" max="200" value="8" style="width:68px;"></label>
            <label>Min: <input data-f="lo" type="number" value="1" style="width:68px;"></label>
            <label>Max: <input data-f="hi" type="number" value="20" style="width:68px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-gen>生成</button>
            <button type="button" class="btn btn-sm" data-copy>复制</button>
          </div>
          <textarea data-f="out" rows="7" readonly></textarea>
        </div>`;
        const out = box.querySelector('[data-f="out"]');
        const rnd = (l, r) => l + Math.floor(Math.random() * (r - l + 1));
        const gen = () => {
          const k = box.querySelector('[data-f="k"]').value;
          const n = Math.max(1, Math.min(200, Number(box.querySelector('[data-f="n"]').value) | 0));
          const lo = Number(box.querySelector('[data-f="lo"]').value) | 0;
          const hi = Math.max(lo, Number(box.querySelector('[data-f="hi"]').value) | 0);
          if (k === 'arr') out.value = `${n}\n${Array.from({ length: n }, () => rnd(lo, hi)).join(' ')}`;
          else if (k === 'perm') {
            const a = Array.from({ length: n }, (_, i) => i + 1);
            for (let i = n - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; }
            out.value = `${n}\n${a.join(' ')}`;
          } else if (k === 'str') {
            const abc = 'abcdefghijklmnopqrstuvwxyz';
            out.value = Array.from({ length: n }, () => abc[rnd(0, 25)]).join('');
          } else if (k === 'intervals') {
            const ls = [String(n)];
            for (let i = 0; i < n; i++) { let a = rnd(lo, hi), b = rnd(lo, hi); if (a > b) [a, b] = [b, a]; ls.push(`${a} ${b}`); }
            out.value = ls.join('\n');
          } else if (k === 'tree') {
            const ls = [String(n)];
            for (let i = 2; i <= n; i++) ls.push(`${rnd(1, i - 1)} ${i} ${rnd(lo, hi)}`);
            out.value = ls.join('\n');
          } else if (k === 'graph') {
            const m = Math.min((n * (n - 1)) / 2, n + Math.max(2, Math.floor(n / 2)));
            const used = new Set(), es = [];
            for (let i = 2; i <= n; i++) { const u = rnd(1, i - 1); used.add(`${u}-${i}`); es.push(`${u} ${i} ${rnd(lo, hi)}`); }
            let g = 0;
            while (es.length < m && g++ < 500) {
              let u = rnd(1, n), v = rnd(1, n);
              if (u === v) continue;
              if (u > v) [u, v] = [v, u];
              if (!used.has(`${u}-${v}`)) { used.add(`${u}-${v}`); es.push(`${u} ${v} ${rnd(lo, hi)}`); }
            }
            out.value = `${n} ${es.length}\n${es.join('\n')}`;
          } else {
            const es = [], used = new Set();
            const m = Math.min((n * (n - 1)) / 2, Math.max(n, Math.floor(n * 1.5)));
            let g = 0;
            while (es.length < m && g++ < 500) {
              const u = rnd(1, n - 1), v = rnd(u + 1, n);
              if (!used.has(`${u}-${v}`)) { used.add(`${u}-${v}`); es.push(`${u} ${v}`); }
            }
            out.value = `${n} ${es.length}\n${es.join('\n')}`;
          }
        };
        box.querySelector('[data-gen]').addEventListener('click', gen);
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.value, '已复制测试数据'));
        gen();
      },
    },
    {
      id: 'matrixgen', tab: 'text', group: '对拍与造数据', label: '二维矩阵 / 迷宫地图生成',
      desc: '快速生成 N×M 的 0/1 矩阵、./# 迷宫或随机权值方阵，自带行列头',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>行 R：<input data-f="r" type="number" min="1" max="30" value="5" style="width:62px;"></label>
            <label>列 C：<input data-f="c" type="number" min="1" max="30" value="6" style="width:62px;"></label>
            <select data-f="t"><option value="maze">字符迷宫 (./#)</option><option value="bin">0/1 矩阵</option><option value="num">1~9 权值矩阵</option></select>
            <button type="button" class="btn btn-sm btn-primary" data-gen>生成</button>
            <button type="button" class="btn btn-sm" data-copy>复制</button>
          </div>
          <textarea data-f="out" rows="7" readonly></textarea>
        </div>`;
        const out = box.querySelector('textarea');
        const gen = () => {
          const r = Math.max(1, Math.min(30, Number(box.querySelector('[data-f="r"]').value) | 0));
          const c = Math.max(1, Math.min(30, Number(box.querySelector('[data-f="c"]').value) | 0));
          const t = box.querySelector('[data-f="t"]').value;
          const lines = [`${r} ${c}`];
          for (let i = 0; i < r; i++) {
            const row = [];
            for (let j = 0; j < c; j++) {
              if (t === 'maze') row.push((i === 0 && j === 0) || (i === r - 1 && j === c - 1) ? '.' : (Math.random() < 0.28 ? '#' : '.'));
              else if (t === 'bin') row.push(Math.random() < 0.35 ? '1' : '0');
              else row.push(String(1 + Math.floor(Math.random() * 9)));
            }
            lines.push(t === 'maze' ? row.join('') : row.join(' '));
          }
          out.value = lines.join('\n');
        };
        box.querySelector('[data-gen]').addEventListener('click', gen);
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.value));
        gen();
      },
    },
    {
      id: 'treegen', tab: 'text', group: '对拍与造数据', label: '特殊形态树生成器 (卡数据)',
      desc: '专测树形 DP / DFS 爆栈与时间常数：链树 / 菊花图 / 完全二叉树 / 扫帚树',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-f="t">
              <option value="chain">长链树 (1-2-3-...-N，专卡递归栈)</option>
              <option value="star">菊花图 (1 连所有点，专卡度数 O(deg²))</option>
              <option value="bin">完全二叉树 (i 连 2i 和 2i+1)</option>
              <option value="broom">扫帚树 (前半链 + 后半菊花)</option>
            </select>
            <label>N：<input data-f="n" type="number" min="2" max="100" value="10" style="width:68px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-gen>生成</button>
            <button type="button" class="btn btn-sm" data-copy>复制</button>
          </div>
          <textarea data-f="out" rows="7" readonly></textarea>
        </div>`;
        const out = box.querySelector('textarea');
        const gen = () => {
          const t = box.querySelector('[data-f="t"]').value;
          const n = Math.max(2, Math.min(100, Number(box.querySelector('[data-f="n"]').value) | 0));
          const es = [String(n)];
          if (t === 'chain') for (let i = 2; i <= n; i++) es.push(`${i - 1} ${i}`);
          else if (t === 'star') for (let i = 2; i <= n; i++) es.push(`1 ${i}`);
          else if (t === 'bin') for (let i = 2; i <= n; i++) es.push(`${Math.floor(i / 2)} ${i}`);
          else {
            const half = Math.max(2, Math.floor(n / 2));
            for (let i = 2; i <= half; i++) es.push(`${i - 1} ${i}`);
            for (let i = half + 1; i <= n; i++) es.push(`${half} ${i}`);
          }
          out.value = es.join('\n');
        };
        box.querySelector('[data-gen]').addEventListener('click', gen);
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.value));
        gen();
      },
    },
    {
      id: 'edgecases', tab: 'text', group: '对拍与造数据', label: 'Hack 极端边界数据生成',
      desc: '一键生成最容易导致 WA/溢出/快排退化的极端序列（全0/单调/INT_MAX/锯齿）',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <select data-f="t">
              <option value="zero">全 0 序列</option><option value="same">全相同大数 (10^9)</option>
              <option value="asc">严格升序 (1..N)</option><option value="desc">严格降序 (N..1)</option>
              <option value="alt">极值锯齿 (-10^9, 10^9 交替)</option><option value="intmax">INT_MAX / INT_MIN 混合</option>
            </select>
            <label>N：<input data-f="n" type="number" min="1" max="100" value="10" style="width:68px;"></label>
            <button type="button" class="btn btn-sm" data-copy>复制</button>
          </div>
          <textarea data-f="out" rows="4" readonly></textarea>
        </div>`;
        const out = box.querySelector('textarea');
        const gen = () => {
          const t = box.querySelector('[data-f="t"]').value;
          const n = Math.max(1, Math.min(100, Number(box.querySelector('[data-f="n"]').value) | 0));
          let a = [];
          if (t === 'zero') a = Array(n).fill(0);
          else if (t === 'same') a = Array(n).fill(1000000000);
          else if (t === 'asc') a = Array.from({ length: n }, (_, i) => i + 1);
          else if (t === 'desc') a = Array.from({ length: n }, (_, i) => n - i);
          else if (t === 'alt') a = Array.from({ length: n }, (_, i) => (i % 2 ? 1000000000 : -1000000000));
          else a = Array.from({ length: n }, (_, i) => (i % 2 ? 2147483647 : -2147483648));
          out.value = `${n}\n${a.join(' ')}`;
        };
        box.querySelectorAll('select,input').forEach((el) => { el.addEventListener('change', gen); el.addEventListener('input', gen); });
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.value));
        gen();
      },
    },
    {
      id: 'spjcheck', tab: 'text', group: '对拍与造数据', label: '浮点误差 SPJ 校验器',
      desc: '按绝对误差 / 相对误差 (如 1e-6) 批量比对两组浮点输出是否通过 SPJ',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>容许误差 eps = <input data-f="eps" type="text" value="1e-6" style="width:96px;"></label></div>
          <div class="st-radix-grid">
            <div><label>期望输出</label><textarea data-f="e" rows="3">3.1415926 0.500000</textarea></div>
            <div><label>实际输出</label><textarea data-f="a" rows="3">3.141593 0.5000001</textarea></div>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const eps = Number(box.querySelector('[data-f="eps"]').value) || 1e-6;
          const e = box.querySelector('[data-f="e"]').value.trim().split(/\s+/).filter(Boolean).map(Number);
          const a = box.querySelector('[data-f="a"]').value.trim().split(/\s+/).filter(Boolean).map(Number);
          const n = Math.max(e.length, a.length);
          let pass = 0;
          const rows = [];
          for (let i = 0; i < n; i++) {
            const x = e[i], y = a[i];
            const absErr = Math.abs(x - y);
            const relErr = absErr / Math.max(1, Math.abs(x));
            const ok = Number.isFinite(x) && Number.isFinite(y) && (absErr <= eps || relErr <= eps);
            if (ok) pass++;
            rows.push([`第 ${i + 1} 个数 (${x} vs ${y})`, `${ok ? '✅ AC' : '❌ WA'} · 绝对误差 ${absErr.toExponential(2)}`]);
          }
          out.innerHTML = kit.kv([['SPJ 总结', `${pass} / ${n} 通过 (eps = ${eps})`], ...rows]);
        };
        box.querySelectorAll('input,textarea').forEach((el) => el.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'ioformat', tab: 'text', group: '对拍与造数据', label: '测试样例空白清洗器',
      desc: '去除行尾多余空格、统一 LF 换行、压缩多余空行，避免复制题面带入隐藏字符',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="5">1   2   3   &#10;&#10;4\t5\t6  </textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-act="clean">清洗空白并规范单空格</button>
            <button type="button" class="btn btn-sm" data-act="copy">复制结果</button>
          </div>
          <p class="st-muted" data-stat></p>
        </div>`;
        const ta = box.querySelector('textarea'), st = box.querySelector('[data-stat]');
        box.querySelector('[data-act="clean"]').addEventListener('click', () => {
          const before = ta.value.length;
          ta.value = ta.value.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n');
          st.textContent = `已清洗：${before} 字符 → ${ta.value.length} 字符（共 ${ta.value ? ta.value.split('\n').length : 0} 行）`;
        });
        box.querySelector('[data-act="copy"]').addEventListener('click', () => kit.copyText(ta.value));
      },
    },
    {
      id: 'batchsplit', tab: 'text', group: '对拍与造数据', label: '多行数据合并 / 按列拆行',
      desc: '把竖排测试输入一键压成空格单行，或按每行 K 个元素自动换行排版',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="4">10&#10;20&#10;30&#10;40&#10;50&#10;60</textarea>
          <div class="st-inline-row">
            <label>每行元素数 K：<input data-f="k" type="number" min="1" max="50" value="3" style="width:68px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-act="wrap">按每行 K 个排版</button>
            <button type="button" class="btn btn-sm" data-act="one">合并成单行</button>
            <button type="button" class="btn btn-sm" data-act="copy">复制</button>
          </div>
        </div>`;
        const ta = box.querySelector('textarea');
        box.querySelector('[data-act="wrap"]').addEventListener('click', () => {
          const k = Math.max(1, Number(box.querySelector('[data-f="k"]').value) | 0);
          const toks = ta.value.trim().split(/\s+/).filter(Boolean);
          const lines = [];
          for (let i = 0; i < toks.length; i += k) lines.push(toks.slice(i, i + k).join(' '));
          ta.value = lines.join('\n');
        });
        box.querySelector('[data-act="one"]').addEventListener('click', () => {
          ta.value = ta.value.trim().split(/\s+/).filter(Boolean).join(' ');
        });
        box.querySelector('[data-act="copy"]').addEventListener('click', () => kit.copyText(ta.value));
      },
    },

    // ── 分组 C：C++ 语法辅助与报错排查 (8) ─────────────────────────────────
    {
      id: 'errdiag', tab: 'text', group: 'C++ 语法与排错', label: 'G++ 英文报错中文诊断',
      desc: '粘贴编译器或评测机报错，自动匹配 16 大高频错误并给出中文修复步骤',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row" style="justify-content:space-between;">
            <label>粘贴英文报错信息：</label>
            <button type="button" class="btn btn-sm btn-ghost" data-demo>填入示例报错</button>
          </div>
          <textarea data-f="in" rows="3" placeholder="例如：error: expected ';' before 'return'"></textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const inp = box.querySelector('textarea'), out = box.querySelector('[data-out]');
        const run = () => {
          const s = inp.value.trim();
          if (!s) { out.innerHTML = kit.kv([['提示', '粘贴 G++ 报错或点击「填入示例报错」体验']]); return; }
          const hits = ERR_RULES.filter(([re]) => re.test(s));
          out.innerHTML = hits.length
            ? hits.map(([, t, f]) => `<article class="st-note-card"><b>⚠️ ${kit.esc(t)}</b><p>${kit.esc(f)}</p></article>`).join('')
            : '<article class="st-note-card"><b>未命中固定关键词</b><p>建议逐项检查：1) 报错行及上一行括号/分号；2) 头文件是否遗漏；3) 是否混入中文标点。</p></article>';
        };
        inp.addEventListener('input', run);
        box.querySelector('[data-demo]').addEventListener('click', () => { inp.value = "solution.cpp:12:5: error: expected ';' before 'return'"; run(); });
        run();
      },
    },
    {
      id: 'arrfmt', tab: 'text', group: 'C++ 语法与排错', label: 'C++ 数组初始化格式化器',
      desc: '将空格分隔的一维或二维样例数据一键转为 vector / 原生数组初始化代码',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <label>输入数字矩阵：</label>
          <textarea data-f="in" rows="3">1 2 3&#10;4 5 6</textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-run>生成 C++ 代码</button>
            <button type="button" class="btn btn-sm" data-copy>复制</button>
          </div>
          <textarea data-f="out" rows="4" readonly></textarea>
        </div>`;
        const inp = box.querySelector('[data-f="in"]'), out = box.querySelector('[data-f="out"]');
        const run = () => {
          const lines = inp.value.trim().split(/\n+/).map((l) => l.trim()).filter(Boolean);
          if (!lines.length) { out.value = ''; return; }
          if (lines.length === 1) out.value = `vector<int> a = {${lines[0].split(/[\s,]+/).filter(Boolean).join(', ')}};`;
          else out.value = `vector<vector<int>> mat = {\n${lines.map((l) => '  {' + l.split(/[\s,]+/).filter(Boolean).join(', ') + '}').join(',\n')}\n};`;
        };
        box.querySelector('[data-run]').addEventListener('click', run);
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.value));
        run();
      },
    },
    {
      id: 'freopengen', tab: 'text', group: 'C++ 语法与排错', label: 'CSP/GESP 文件读写框架生成',
      desc: '输入考题英文名（如 apple / road），生成零拼写错误的 freopen + 快读框架',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>题目英文名：<input data-f="name" type="text" value="apple" style="width:140px;"></label>
            <label><input data-f="ll" type="checkbox" checked> 启用 using ll = long long</label>
            <button type="button" class="btn btn-sm btn-primary" data-copy>复制完整代码</button>
          </div>
          <pre class="st-mono-box" data-out></pre>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const nm = (box.querySelector('[data-f="name"]').value.trim() || 'problem').replace(/[^a-zA-Z0-9_-]/g, '');
          const ll = box.querySelector('[data-f="ll"]').checked;
          out.textContent = `#include <bits/stdc++.h>\nusing namespace std;\n${ll ? 'using ll = long long;\n' : ''}\nint main() {\n  freopen("${nm}.in", "r", stdin);\n  freopen("${nm}.out", "w", stdout);\n  ios::sync_with_stdio(false);\n  cin.tie(nullptr);\n\n  \n  return 0;\n}`;
        };
        box.querySelectorAll('input').forEach((i) => { i.addEventListener('input', run); i.addEventListener('change', run); });
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.textContent, '已复制文件读写框架'));
        run();
      },
    },
    {
      id: 'structgen', tab: 'text', group: 'C++ 语法与排错', label: 'struct 与自定义排序生成器',
      desc: '输入结构体名和字段列表，自动生成 struct 定义与多关键字排序 lambda',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>结构体名：<input data-f="nm" type="text" value="Node" style="width:110px;"></label>
            <label>字段（格式 类型:名，空格分隔）：<input data-f="fs" type="text" value="int:score int:id string:name" style="width:240px;"></label>
            <button type="button" class="btn btn-sm btn-primary" data-copy>复制代码</button>
          </div>
          <pre class="st-mono-box" data-out></pre>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const nm = (box.querySelector('[data-f="nm"]').value.trim() || 'Node').replace(/[^a-zA-Z0-9_]/g, '');
          const fs = box.querySelector('[data-f="fs"]').value.trim().split(/\s+/).map((x) => x.split(':')).filter((p) => p.length === 2);
          const body = fs.map(([t, n]) => `  ${t} ${n};`).join('\n') || '  int val;';
          const f0 = fs[0]?.[1] || 'val', f1 = fs[1]?.[1];
          const cmp = f1
            ? `  if (a.${f0} != b.${f0}) return a.${f0} > b.${f0};\n  return a.${f1} < b.${f1};`
            : `  return a.${f0} < b.${f0};`;
          out.textContent = `struct ${nm} {\n${body}\n};\n\nsort(arr.begin(), arr.end(), [](const ${nm}& a, const ${nm}& b) {\n${cmp}\n});`;
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.textContent));
        run();
      },
    },
    {
      id: 'printfspec', tab: 'text', group: 'C++ 语法与排错', label: 'printf / scanf 格式说明符速查',
      desc: '避免 %d 读 long long 或 %f 读 double 导致全盘 WA 的完整对照表',
      render(box, kit) {
        const rows = [
          ['int (32位有符号)', '%d', 'scanf("%d", &x);  printf("%05d", x); // 补前导零'],
          ['unsigned int', '%u', '无符号 32 位十进制'],
          ['long long (64位)', '%lld', '⚠️ 绝不能写成 %d！GESP/CSP 必记'],
          ['unsigned long long', '%llu', '无符号 64 位整数'],
          ['float (单精度)', '%f', '输出保留2位：%.2f'],
          ['double (双精度)', '%lf (scanf) / %f (printf)', '⚠️ scanf 必须用 %lf；printf 写 %.3f 或 %.3lf 均可'],
          ['char (单字符)', '%c / " %c"', '前面加空格 " %c" 可自动跳过换行和空白'],
          ['char[] 字符串', '%s', '遇空格停止；不要对数组名加 &'],
          ['十六进制 / 八进制', '%x / %X / %o', '%X 输出大写 A-F'],
        ];
        box.innerHTML = `<div class="st-card">
          <input data-q type="search" placeholder="筛选类型或说明符，如 lld / double / 空格…">
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const q = box.querySelector('[data-q]').value.trim().toLowerCase();
          const list = q ? rows.filter((r) => r.join(' ').toLowerCase().includes(q)) : rows;
          out.innerHTML = kit.kv(list.map(([t, sp, n]) => [`${t} → ${sp}`, n]));
        };
        box.querySelector('[data-q]').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'opprec', tab: 'text', group: 'C++ 语法与排错', label: 'C++ 运算符优先级防坑表',
      desc: '按优先级从高到低排列，特别标出位运算低于比较运算符的经典坑点',
      render(box, kit) {
        const rows = [
          ['1 (最高)', '()  []  ->  .  a++  a--', '左结合 · 括号永远是最稳的护身符'],
          ['2', '!  ~  ++a  --a  +a  -a  (type)  sizeof', '右结合 · 单目运算符'],
          ['3', '*  /  %', '左结合 · 乘除取模'],
          ['4', '+  -', '左结合 · 加减'],
          ['5 ⚠️', '<<  >>', '左结合 · 比加减低！1 << n + 1 等价于 1 << (n + 1)'],
          ['6', '<  <=  >  >=', '左结合 · 大小比较'],
          ['7 ⚠️', '==  !=', '左结合 · 比按位与 & 高！写 (x & 1) == 0 必须加括号！'],
          ['8 ⚠️', '& (按位与)', '左结合 · 低于 =='],
          ['9 ⚠️', '^ (按位异或)', '左结合 · 不是幂运算！'],
          ['10 ⚠️', '| (按位或)', '左结合 · 低于 ^'],
          ['11 / 12', '&&  然后  ||', '左结合 · 逻辑与高于逻辑或，带短路求值'],
          ['13', '?:  =  +=  -=  *=  /=', '右结合 · 三目与赋值'],
          ['14 (最低)', ', (逗号运算符)', '左结合 · 表达式值为最后一项'],
        ];
        box.innerHTML = `<div class="st-card">
          <input data-q type="search" placeholder="搜索运算符，如 << / & / == / &&…">
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const q = box.querySelector('[data-q]').value.trim().toLowerCase();
          const list = q ? rows.filter((r) => r.join(' ').toLowerCase().includes(q)) : rows;
          out.innerHTML = kit.kv(list.map(([lv, op, note]) => [`第 ${lv} 级：${op}`, note]));
        };
        box.querySelector('[data-q]').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'stlcomp', tab: 'text', group: 'C++ 语法与排错', label: 'STL 容器复杂度速查表',
      desc: '对比 vector / deque / set / map / unordered_map / priority_queue 操作耗时',
      render(box, kit) {
        const rows = [
          ['vector<T>', '尾插/删 O(1) · 随机访问 O(1) · 中间插删 O(n) · 内存连续最快'],
          ['deque<T>', '头尾插删 O(1) · 随机访问 O(1) · 适合单调队列与 0-1 BFS'],
          ['list<T>', '已知迭代器插删 O(1) · 不支持随机下标访问'],
          ['stack / queue', 'push / pop / top / front 均为 O(1) · 默认底层为 deque'],
          ['priority_queue', 'push / pop O(log n) · top O(1) · 默认大根堆，不支持遍历'],
          ['set / multiset', '插入/删除/查找/前驱后继 O(log n) · 自动升序，multiset 删单个用 erase(it)'],
          ['map<K, V>', '增删查 O(log n) · 按键有序 · mp[k] 访问不存在键会自动插入默认值'],
          ['unordered_map', '平均 O(1)，极端构造哈希冲突可退化到 O(n) · 竞赛需慎用或自定义哈希'],
          ['bitset<N>', '位运算/count()/左移右移 O(N/64) · 常数缩小 64 倍的压位神器'],
        ];
        box.innerHTML = `<div class="st-card"><div class="st-bits">${kit.kv(rows)}</div></div>`;
      },
    },
    {
      id: 'codeclean', tab: 'text', group: 'C++ 语法与排错', label: 'C++ 全角标点扫描与去注释',
      desc: '一键抓出隐藏的中文全角分号/逗号/引号/括号，并支持去注释与代码行统计',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="5">int main() {&#10;  int a = 1； // 这里混入了中文分号&#10;  cout << “hi” << endl;&#10;}</textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-act="fix">一键修复全角符号</button>
            <button type="button" class="btn btn-sm" data-act="strip">去除 // 与 /* 注释</button>
            <button type="button" class="btn btn-sm" data-act="copy">复制代码</button>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const ta = box.querySelector('textarea'), out = box.querySelector('[data-out]');
        const map = { '；': ';', '，': ',', '（': '(', '）': ')', '“': '"', '”': '"', '‘': "'", '’': "'", '：': ':', '！': '!', '？': '?', '【': '[', '】': ']', '　': ' ' };
        const scan = () => {
          const lines = ta.value.split('\n');
          const bad = [];
          lines.forEach((l, idx) => {
            Object.keys(map).forEach((ch) => {
              if (l.includes(ch)) bad.push(`第 ${idx + 1} 行发现中文符号 「${ch}」 → 应为 ${map[ch]}`);
            });
          });
          const nonEmpty = lines.filter((l) => l.trim()).length;
          out.innerHTML = kit.kv([
            ['代码统计', `共 ${lines.length} 行（非空 ${nonEmpty} 行，${ta.value.length} 字符）`],
            ['全角符号体检', bad.length ? `⚠️ 发现 ${bad.length} 处：${bad.slice(0, 5).join(' ; ')}` : '✅ 未发现中文全角标点隐患'],
          ]);
        };
        ta.addEventListener('input', scan);
        box.querySelector('[data-act="fix"]').addEventListener('click', () => {
          let s = ta.value;
          Object.entries(map).forEach(([k, v]) => { s = s.split(k).join(v); });
          ta.value = s; scan(); kit.showToast('已替换全部中文全角符号');
        });
        box.querySelector('[data-act="strip"]').addEventListener('click', () => {
          ta.value = ta.value.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
          scan(); kit.showToast('已清除注释');
        });
        box.querySelector('[data-act="copy"]').addEventListener('click', () => kit.copyText(ta.value));
        scan();
      },
    },

    // ── 分组 D：通用文本处理与正则 (8) ─────────────────────────────────────
    {
      id: 'strutil', tab: 'text', group: '文本与正则', label: '文本统计与多行变换',
      desc: '统计字符/字节/词数/行数，支持去重、字典序排序、反转、大小写转换',
      render(box) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="5">apple&#10;banana&#10;apple&#10;cpp</textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm" data-a="dedup">去重行</button>
            <button type="button" class="btn btn-sm" data-a="sort">字典序排序</button>
            <button type="button" class="btn btn-sm" data-a="rev">反转行序</button>
            <button type="button" class="btn btn-sm" data-a="upper">全大写</button>
            <button type="button" class="btn btn-sm" data-a="lower">全小写</button>
            <button type="button" class="btn btn-sm" data-a="noempty">去空行</button>
          </div>
          <p class="st-muted" data-stat></p>
        </div>`;
        const ta = box.querySelector('textarea'), st = box.querySelector('[data-stat]');
        const upd = (act) => {
          const ls = ta.value.replace(/\r\n/g, '\n').split('\n');
          if (act === 'dedup') ta.value = Array.from(new Set(ls)).join('\n');
          else if (act === 'sort') ta.value = ls.slice().sort((a, b) => a.localeCompare(b)).join('\n');
          else if (act === 'rev') ta.value = ls.slice().reverse().join('\n');
          else if (act === 'upper') ta.value = ta.value.toUpperCase();
          else if (act === 'lower') ta.value = ta.value.toLowerCase();
          else if (act === 'noempty') ta.value = ls.filter((x) => x.trim()).join('\n');
          const v = ta.value;
          st.textContent = `字符: ${v.length} · UTF-8字节: ${new TextEncoder().encode(v).length} · 词数: ${v.trim() ? v.trim().split(/\s+/).length : 0} · 行数: ${v ? v.split('\n').length : 0}`;
        };
        ta.addEventListener('input', () => upd());
        box.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) upd(b.dataset.a); });
        upd();
      },
    },
    {
      id: 'regex', tab: 'text', group: '文本与正则', label: '正则表达式实时测试器',
      desc: '输入正则与标志 (g/i/m)，实时列出所有命中位置与捕获组',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>正则：<input data-f="p" type="text" value="([a-z]+)=(\\d+)"></label>
            <label>标志：<input data-f="fl" type="text" value="g" style="width:62px;"></label>
          </div>
          <textarea data-f="t" rows="3">n=12 m=34 ans=99</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const p = box.querySelector('[data-f="p"]').value, fl = box.querySelector('[data-f="fl"]').value, t = box.querySelector('[data-f="t"]').value;
          if (!p) { out.innerHTML = ''; return; }
          try {
            const re = new RegExp(p, fl.includes('g') ? fl : fl + 'g');
            const ms = Array.from(t.matchAll(re)).slice(0, 40);
            out.innerHTML = kit.kv([['命中总数', `${ms.length} 处`], ...ms.map((m, i) => [`#${i + 1} @${m.index}`, `${m[0]}${m.length > 1 ? ` (组: ${m.slice(1).join(', ')})` : ''}`])]);
          } catch (err) { out.innerHTML = kit.kv([['正则错误', err.message]]); }
        };
        box.querySelectorAll('input,textarea').forEach((el) => el.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'charfreq', tab: 'text', group: '文本与正则', label: '字符频次与信息熵统计',
      desc: '统计每个字符出现次数、占比与香农信息熵（辅助哈夫曼编码 / 字符统计题）',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="3">abracadabra</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const s = box.querySelector('textarea').value;
          if (!s.length) { out.innerHTML = ''; return; }
          const mp = new Map();
          for (const ch of s) mp.set(ch, (mp.get(ch) || 0) + 1);
          const list = Array.from(mp.entries()).sort((a, b) => b[1] - a[1]);
          let entropy = 0;
          list.forEach(([, c]) => { const p = c / s.length; entropy -= p * Math.log2(p); });
          out.innerHTML = kit.kv([
            ['总字符 / 去重种类 / 香农熵', `${s.length} 个 · ${list.length} 种 · H = ${entropy.toFixed(3)} bit/字符`],
            ...list.slice(0, 18).map(([ch, c]) => [ch === ' ' ? '(空格)' : (ch === '\n' ? '(换行)' : `'${ch}'`), `${c} 次 (${(c / s.length * 100).toFixed(1)}%)`]),
          ]);
        };
        box.querySelector('textarea').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'numextract', tab: 'text', group: '文本与正则', label: '杂乱文本批量提取数字',
      desc: '从题面或日志中一键抽出所有正负整数/小数，自动求和、排序、去重',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="3">第1组: cost=15, bonus=-3; 第2组: cost=42, bonus=15</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const nums = (box.querySelector('textarea').value.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
          if (!nums.length) { out.innerHTML = kit.kv([['结果', '未提取到数字']]); return; }
          const sum = nums.reduce((a, b) => a + b, 0);
          const uniq = Array.from(new Set(nums)).sort((a, b) => a - b);
          out.innerHTML = kit.kv([
            ['提取数量 / 总和', `${nums.length} 个 · Sum = ${sum}`],
            ['原序提取', nums.join(' ')],
            ['去重升序', uniq.join(' ')],
          ]);
        };
        box.querySelector('textarea').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'jsonfmt', tab: 'text', group: '文本与正则', label: 'JSON 格式化与校验器',
      desc: '一键美化缩进或压缩 JSON 数据，并提示语法错误原因',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="5">{"name":"cpp-quest","templates":80,"tools":128}</textarea>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm btn-primary" data-a="fmt">格式化 (2空格)</button>
            <button type="button" class="btn btn-sm" data-a="min">压缩单行</button>
            <button type="button" class="btn btn-sm" data-a="copy">复制</button>
          </div>
          <p class="st-muted" data-st></p>
        </div>`;
        const ta = box.querySelector('textarea'), st = box.querySelector('[data-st]');
        const act = (m) => {
          try {
            const obj = JSON.parse(ta.value);
            ta.value = m === 'fmt' ? JSON.stringify(obj, null, 2) : JSON.stringify(obj);
            st.textContent = '✅ JSON 语法合法';
          } catch (e) { st.textContent = `❌ 语法错误：${e.message}`; }
        };
        box.querySelector('[data-a="fmt"]').addEventListener('click', () => act('fmt'));
        box.querySelector('[data-a="min"]').addEventListener('click', () => act('min'));
        box.querySelector('[data-a="copy"]').addEventListener('click', () => kit.copyText(ta.value));
      },
    },
    {
      id: 'mdtable', tab: 'text', group: '文本与正则', label: 'CSV / 空格转 Markdown 表格',
      desc: '把推导数据快速转成整洁 Markdown 表格，方便贴进错题本或题解',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="in" rows="4">算法 时间复杂度 空间复杂度&#10;归并排序 O(nlogn) O(n)&#10;快速排序 O(nlogn) O(logn)</textarea>
          <div class="st-inline-row"><button type="button" class="btn btn-sm btn-primary" data-copy>复制 Markdown 表格</button></div>
          <pre class="st-mono-box" data-out></pre>
        </div>`;
        const ta = box.querySelector('textarea'), out = box.querySelector('[data-out]');
        const run = () => {
          const rows = ta.value.trim().split(/\n+/).map((r) => r.trim().split(/[\t, ]+/).filter(Boolean)).filter((r) => r.length);
          if (!rows.length) { out.textContent = ''; return; }
          const cols = Math.max(...rows.map((r) => r.length));
          const pad = (r) => '| ' + Array.from({ length: cols }, (_, i) => r[i] || '').join(' | ') + ' |';
          const sep = '| ' + Array.from({ length: cols }, () => '---').join(' | ') + ' |';
          out.textContent = [pad(rows[0]), sep, ...rows.slice(1).map(pad)].join('\n');
        };
        ta.addEventListener('input', run);
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(out.textContent));
        run();
      },
    },
    {
      id: 'palin', tab: 'text', group: '文本与正则', label: '回文子串与最小循环节分析',
      desc: '分析字符串是否为回文、求最长回文子串，并用 KMP 求出最短循环节',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <input data-f="s" type="text" value="abacaba">
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const s = box.querySelector('input').value;
          if (!s) { out.innerHTML = ''; return; }
          const isPal = s === s.split('').reverse().join('');
          let best = s[0];
          const exp = (l, r) => {
            while (l >= 0 && r < s.length && s[l] === s[r]) { l--; r++; }
            const sub = s.slice(l + 1, r);
            if (sub.length > best.length) best = sub;
          };
          for (let i = 0; i < s.length; i++) { exp(i, i); exp(i, i + 1); }
          // KMP pi
          const pi = Array(s.length).fill(0);
          for (let i = 1; i < s.length; i++) {
            let j = pi[i - 1];
            while (j > 0 && s[i] !== s[j]) j = pi[j - 1];
            if (s[i] === s[j]) j++;
            pi[i] = j;
          }
          const period = s.length - pi[s.length - 1];
          const exact = s.length % period === 0 && period < s.length;
          out.innerHTML = kit.kv([
            ['整串回文判定', isPal ? '✅ 是回文串' : '❌ 非回文串'],
            ['最长回文子串', `"${best}" (长度 ${best.length})`],
            ['最短循环节 (KMP)', exact ? `"${s.slice(0, period)}" (周期 ${period}，重复 ${s.length / period} 次)` : `最小周期 ${period}（未整除长度）`],
            ['KMP 前缀函数 pi[]', `[ ${pi.join(', ')} ]`],
          ]);
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'lcsdiff', tab: 'text', group: '文本与正则', label: 'LCS 与编辑距离计算器',
      desc: '输入两个字符串，瞬间算出最长公共子序列 (LCS)、公共子串与编辑距离',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>串 A：<input data-f="a" type="text" value="kitten"></label>
            <label>串 B：<input data-f="b" type="text" value="sitting"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const a = box.querySelector('[data-f="a"]').value.slice(0, 80);
          const b = box.querySelector('[data-f="b"]').value.slice(0, 80);
          const n = a.length, m = b.length;
          const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
          for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
          let i = n, j = m, lcs = '';
          while (i > 0 && j > 0) {
            if (a[i - 1] === b[j - 1]) { lcs = a[i - 1] + lcs; i--; j--; }
            else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
          }
          const ed = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
          for (let x = 0; x <= n; x++) ed[x][0] = x;
          for (let y = 0; y <= m; y++) ed[0][y] = y;
          for (let x = 1; x <= n; x++) for (let y = 1; y <= m; y++) {
            ed[x][y] = a[x - 1] === b[y - 1] ? ed[x - 1][y - 1] : 1 + Math.min(ed[x - 1][y], ed[x][y - 1], ed[x - 1][y - 1]);
          }
          out.innerHTML = kit.kv([
            ['最长公共子序列 (LCS)', `"${lcs}" (长度 ${dp[n][m]})`],
            ['最小编辑距离 (Levenshtein)', `${ed[n][m]} 次操作（插/删/替）`],
            ['相似度估算', `${(100 * (1 - ed[n][m] / Math.max(1, n, m))).toFixed(1)}%`],
          ]);
        };
        box.querySelectorAll('input').forEach((el) => el.addEventListener('input', run));
        run();
      },
    },
  ];

  window.CQToolsText = TOOLS;
})();
