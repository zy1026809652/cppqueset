'use strict';
/**
 * tools-math.js —— ∑ 计算与数论版块（32 个实用交互工具）
 * 挂载至 window.CQToolsMath，供 student-tools.js 工作台按需渲染。
 */
(function () {
  function bigAbs(x) { return x < 0n ? -x : x; }
  function bigGcd(a, b) {
    a = bigAbs(a); b = bigAbs(b);
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a;
  }
  function bigExgcd(a, b) {
    if (b === 0n) return [a, 1n, 0n];
    const [d, x1, y1] = bigExgcd(b, a % b);
    return [d, y1, x1 - (a / b) * y1];
  }
  function bigModPow(a, b, m) {
    if (m <= 0n) return 0n;
    let r = 1n % m;
    a = ((a % m) + m) % m;
    while (b > 0n) {
      if (b & 1n) r = (r * a) % m;
      a = (a * a) % m;
      b >>= 1n;
    }
    return r;
  }
  function bigSqrt(n) {
    if (n < 0n) return -1n;
    if (n < 2n) return n;
    let x0 = n >> 1n, x1 = (x0 + n / x0) >> 1n;
    while (x1 < x0) { x0 = x1; x1 = (x0 + n / x0) >> 1n; }
    return x0;
  }
  function fmtBinGrouped(val) {
    const neg = val < 0n;
    let bin = (neg ? -val : val).toString(2);
    while (bin.length % 4 !== 0) bin = '0' + bin;
    return (neg ? '-' : '') + bin.replace(/(.{4})(?=.)/g, '$1 ');
  }
  function factorizeInt(n) {
    let x = n;
    const f = [];
    for (let i = 2; i * i <= x; i += (i === 2 ? 1 : 2)) {
      if (x % i === 0) {
        let c = 0;
        while (x % i === 0) { x = Math.floor(x / i); c++; }
        f.push([i, c]);
      }
    }
    if (x > 1) f.push([x, 1]);
    return f;
  }

  const TOOLS = [
    // ── 分组 A：进制、位运算与编码计算 (8) ─────────────────────────────────
    {
      id: 'radix', tab: 'math', group: '进制与位运算', label: '二/八/十/十六进制大数互转',
      desc: '十进制 / 二进制 / 八进制 / 十六进制 BigInt 实时联动转换',
      render(box, kit) {
        box.innerHTML = `<div class="st-radix-grid">
          <div class="st-card"><label>十进制 (DEC)</label><input data-r="dec" type="text" value="42"></div>
          <div class="st-card"><label>二进制 (BIN)</label><input data-r="bin" type="text" value="0010 1010"></div>
          <div class="st-card"><label>八进制 (OCT)</label><input data-r="oct" type="text" value="52"></div>
          <div class="st-card"><label>十六进制 (HEX)</label><input data-r="hex" type="text" value="2A"></div>
        </div>`;
        const els = { dec: box.querySelector('[data-r="dec"]'), bin: box.querySelector('[data-r="bin"]'), oct: box.querySelector('[data-r="oct"]'), hex: box.querySelector('[data-r="hex"]') };
        const sync = (src, val) => {
          const s = String(val || '').trim().replace(/[\s_]/g, '');
          if (!s) { Object.keys(els).forEach((k) => { if (k !== src) els[k].value = ''; }); return; }
          try {
            const neg = s.startsWith('-'), body = neg ? s.slice(1) : s;
            if (!body) return;
            let n = 0n;
            if (src === 'dec' && /^\d+$/.test(body)) n = BigInt(body);
            else if (src === 'bin' && /^[01]+$/.test(body)) n = BigInt('0b' + body);
            else if (src === 'oct' && /^[0-7]+$/.test(body)) n = BigInt('0o' + body);
            else if (src === 'hex' && /^[0-9a-fA-F]+$/.test(body)) n = BigInt('0x' + body);
            else return;
            if (neg) n = -n;
            if (src !== 'dec') els.dec.value = n.toString(10);
            if (src !== 'bin') els.bin.value = fmtBinGrouped(n);
            if (src !== 'oct') els.oct.value = n.toString(8);
            if (src !== 'hex') els.hex.value = n.toString(16).toUpperCase();
          } catch { /* ignore */ }
        };
        Object.entries(els).forEach(([k, el]) => el.addEventListener('input', () => sync(k, el.value)));
      },
    },
    {
      id: 'anybase', tab: 'math', group: '进制与位运算', label: '任意进制转换 (2~36)',
      desc: '支持 2~36 进制整数与小数高精度互转，适合 GESP 进制专项题',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>数值：<input data-f="val" type="text" value="255.625" style="width:150px;"></label>
            <label>原进制：<input data-f="from" type="number" min="2" max="36" value="10" style="width:68px;"></label>
            <label>目标进制：<input data-f="to" type="number" min="2" max="36" value="16" style="width:68px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const out = box.querySelector('[data-out]');
        const run = () => {
          const raw = box.querySelector('[data-f="val"]').value.trim().toUpperCase();
          const fB = Math.max(2, Math.min(36, Number(box.querySelector('[data-f="from"]').value) | 0));
          const tB = Math.max(2, Math.min(36, Number(box.querySelector('[data-f="to"]').value) | 0));
          if (!raw) { out.innerHTML = ''; return; }
          const neg = raw.startsWith('-'), body = neg ? raw.slice(1) : raw;
          const [intPart = '0', fracPart = ''] = body.split('.');
          let intVal = 0n;
          for (const ch of intPart) {
            const d = digits.indexOf(ch);
            if (d < 0 || d >= fB) { out.innerHTML = kit.kv([['错误', `字符 "${ch}" 超出 ${fB} 进制范围`]]); return; }
            intVal = intVal * BigInt(fB) + BigInt(d);
          }
          let fracVal = 0, pow = 1;
          for (const ch of fracPart) {
            const d = digits.indexOf(ch);
            if (d < 0 || d >= fB) { out.innerHTML = kit.kv([['错误', `小数部分字符 "${ch}" 非法`]]); return; }
            pow /= fB; fracVal += d * pow;
          }
          let resInt = intVal.toString(tB).toUpperCase();
          let resFrac = '';
          let f = fracVal;
          for (let i = 0; i < 12 && f > 1e-12; i++) {
            f *= tB;
            const d = Math.floor(f + 1e-12);
            resFrac += digits[Math.min(tB - 1, d)];
            f -= d;
          }
          const full = (neg ? '-' : '') + resInt + (resFrac ? '.' + resFrac : '');
          out.innerHTML = kit.kv([
            [`${tB} 进制结果`, full],
            ['对应十进制', (neg ? '-' : '') + intVal.toString(10) + (fracPart ? fracVal.toFixed(8).slice(1) : '')],
            ['对应二进制', (neg ? '-' : '') + intVal.toString(2)],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'bitwise', tab: 'math', group: '进制与位运算', label: '位运算逐位实验台',
      desc: '实时查看 & | ^ ~ << >>、popcount、lowbit 与二进制位变化',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>A = <input data-f="a" type="number" value="12"></label>
            <label>B = <input data-f="b" type="number" value="10"></label>
            <label>位移 k = <input data-f="k" type="number" min="0" max="31" value="1" style="width:68px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const fmt16 = (n) => (n >>> 0).toString(2).padStart(16, '0').slice(-16).replace(/(.{4})(?=.)/g, '$1 ');
        const pop = (n) => (n >>> 0).toString(2).replace(/0/g, '').length;
        const run = () => {
          const a = Number(box.querySelector('[data-f="a"]').value || 0) | 0;
          const b = Number(box.querySelector('[data-f="b"]').value || 0) | 0;
          const k = Math.max(0, Math.min(31, Number(box.querySelector('[data-f="k"]').value || 1) | 0));
          out.innerHTML = kit.kv([
            ['A (二进制 / popcount / lowbit)', `${a} · ${fmt16(a)} · pop=${pop(a)} · lowbit=${a & -a}`],
            ['B (二进制 / popcount)', `${b} · ${fmt16(b)} · pop=${pop(b)}`],
            ['A & B (按位与)', `${a & b} · ${fmt16(a & b)}`],
            ['A | B (按位或)', `${a | b} · ${fmt16(a | b)}`],
            ['A ^ B (按位异或)', `${a ^ b} · ${fmt16(a ^ b)}`],
            ['~A (按位取反)', `${~a} · ${fmt16(~a)}`],
            [`A << ${k} (左移)`, `${a << k} · ${fmt16(a << k)}`],
            [`A >> ${k} (算术右移)`, `${a >> k} · ${fmt16(a >> k)}`],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'twoscomp', tab: 'math', group: '进制与位运算', label: '原码 / 反码 / 补码对照',
      desc: '输入正负整数，直观查看 8/16/32 位原码、反码与补码（GESP 3级必考）',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>整数值：<input data-f="n" type="number" value="-13"></label>
            <label>位宽：
              <select data-f="bits"><option value="8" selected>8 位 (int8)</option><option value="16">16 位 (int16)</option><option value="32">32 位 (int32)</option></select>
            </label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const grp = (s) => s.replace(/(.{4})(?=.)/g, '$1 ');
        const run = () => {
          const n = Math.trunc(Number(box.querySelector('[data-f="n"]').value || 0));
          const bits = Number(box.querySelector('[data-f="bits"]').value);
          const minV = -(2 ** (bits - 1)), maxV = 2 ** (bits - 1) - 1;
          if (n < minV || n > maxV) {
            out.innerHTML = kit.kv([['范围越界', `${bits} 位有符号整数范围为 [${minV}, ${maxV}]`]]);
            return;
          }
          const mag = Math.abs(n).toString(2).padStart(bits - 1, '0');
          const sign = n < 0 ? '1' : '0';
          const orig = n === minV ? '原码无法表示最小负数' : grp(sign + mag);
          const ones = n >= 0 ? grp('0' + mag) : (n === minV ? '反码无法表示最小负数' : grp('1' + mag.replace(/[01]/g, (c) => (c === '0' ? '1' : '0'))));
          const mask = (1n << BigInt(bits)) - 1n;
          const twos = grp((BigInt(n) & mask).toString(2).padStart(bits, '0'));
          out.innerHTML = kit.kv([
            ['原码 (Sign-Magnitude)', orig],
            ['反码 (Ones\' Complement)', ones],
            ['补码 (Two\'s Complement，C++ 实际存储)', twos],
            ['十六进制表示', '0x' + (BigInt(n) & mask).toString(16).toUpperCase().padStart(bits / 4, '0')],
          ]);
        };
        box.querySelectorAll('input,select').forEach((el) => el.addEventListener('input', run));
        box.querySelector('select').addEventListener('change', run);
        run();
      },
    },
    {
      id: 'bitmask', tab: 'math', group: '进制与位运算', label: '状压 DP 位掩码编辑器',
      desc: '点击 0~15 号位开关，实时查看子集、十进制掩码与子集枚举代码',
      render(box, kit) {
        let mask = 0b10101;
        box.innerHTML = `<div class="st-card">
          <div class="st-bitgrid" data-grid></div>
          <div class="st-inline-row">
            <button type="button" class="btn btn-sm" data-act="all">全选 (0..7)</button>
            <button type="button" class="btn btn-sm" data-act="inv">按位取反 (低8位)</button>
            <button type="button" class="btn btn-sm btn-ghost" data-act="clr">清零</button>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const grid = box.querySelector('[data-grid]');
        const out = box.querySelector('[data-out]');
        const draw = () => {
          grid.innerHTML = Array.from({ length: 16 }, (_, i) => {
            const bit = 15 - i;
            const on = (mask & (1 << bit)) !== 0;
            return `<button type="button" class="st-bit-cell${on ? ' is-on' : ''}" data-bit="${bit}"><span>b${bit}</span><b>${on ? 1 : 0}</b></button>`;
          }).join('');
          const chosen = [];
          for (let i = 0; i < 16; i++) if (mask & (1 << i)) chosen.push(i);
          out.innerHTML = kit.kv([
            ['选中元素集合', `{ ${chosen.join(', ')} } (共 ${chosen.length} 个)`],
            ['十进制 / 十六进制', `${mask} / 0x${mask.toString(16).toUpperCase()}`],
            ['二进制掩码', '0b' + mask.toString(2).padStart(16, '0').replace(/(.{4})(?=.)/g, '$1_')],
            ['lowbit (最低 1 位)', `${mask & -mask} (下标 ${mask ? Math.log2(mask & -mask) : '无'})`],
          ]);
        };
        box.addEventListener('click', (e) => {
          const b = e.target.closest('[data-bit]');
          if (b) { mask ^= (1 << Number(b.dataset.bit)); draw(); return; }
          const act = e.target.closest('[data-act]')?.dataset.act;
          if (act === 'all') { mask = 0xff; draw(); }
          else if (act === 'inv') { mask ^= 0xff; draw(); }
          else if (act === 'clr') { mask = 0; draw(); }
        });
        draw();
      },
    },
    {
      id: 'graycode', tab: 'math', group: '进制与位运算', label: '格雷码与二进制互转',
      desc: '生成 N 位格雷码序列并演示 g = n ^ (n >> 1) 双向互转（CSP-S 经典考点）',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>整数 n：<input data-f="n" type="number" min="0" value="6" style="width:96px;"></label>
            <label>生成位宽 (1~5)：<input data-f="k" type="number" min="1" max="5" value="3" style="width:68px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const n = Math.max(0, Number(box.querySelector('[data-f="n"]').value || 0) | 0);
          const k = Math.max(1, Math.min(5, Number(box.querySelector('[data-f="k"]').value || 3) | 0));
          const g = n ^ (n >> 1);
          let inv = g, t = g;
          while (t >>= 1) inv ^= t;
          const seq = Array.from({ length: 1 << k }, (_, i) => (i ^ (i >> 1)).toString(2).padStart(k, '0'));
          out.innerHTML = kit.kv([
            [`n = ${n} 的格雷码 g = n ^ (n>>1)`, `${g} (二进制 ${g.toString(2)})`],
            ['由格雷码还原原数', String(inv)],
            [`${k} 位完整格雷码序列 (${seq.length}项)`, seq.join(' → ')],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'exprcalc', tab: 'math', group: '进制与位运算', label: 'C++ 算术表达式求值器',
      desc: '安全解析四则、括号、取模与幂运算，并对比浮点与 C++ 整数截断结果',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <label>输入数学表达式（支持 + - * / % ^ ( )）：</label>
          <input data-f="exp" type="text" value="(17 * 23 - 5) / 4 + 2^10">
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        function evalSafe(str) {
          const tokens = str.replace(/\s+/g, '').match(/\d+(?:\.\d+)?|[+\-*/%^()]/g);
          if (!tokens || tokens.join('') !== str.replace(/\s+/g, '')) throw new Error('包含非法字符');
          let pos = 0;
          const peek = () => tokens[pos];
          const consume = () => tokens[pos++];
          function parseExpr() {
            let v = parseTerm();
            while (peek() === '+' || peek() === '-') {
              const op = consume(), r = parseTerm();
              v = op === '+' ? v + r : v - r;
            }
            return v;
          }
          function parseTerm() {
            let v = parsePow();
            while (peek() === '*' || peek() === '/' || peek() === '%') {
              const op = consume(), r = parsePow();
              if (op === '*') v *= r;
              else if (op === '/') v /= r;
              else v %= r;
            }
            return v;
          }
          function parsePow() {
            let v = parseUnary();
            if (peek() === '^') { consume(); v = Math.pow(v, parsePow()); }
            return v;
          }
          function parseUnary() {
            if (peek() === '-') { consume(); return -parseUnary(); }
            if (peek() === '+') { consume(); return parseUnary(); }
            if (peek() === '(') {
              consume();
              const v = parseExpr();
              if (consume() !== ')') throw new Error('括号不匹配');
              return v;
            }
            const t = consume();
            if (t === undefined || !/^\d/.test(t)) throw new Error('缺少操作数');
            return Number(t);
          }
          const ans = parseExpr();
          if (pos !== tokens.length) throw new Error('表达式尾部多余符号');
          return ans;
        }
        const run = () => {
          try {
            const v = evalSafe(box.querySelector('[data-f="exp"]').value);
            out.innerHTML = kit.kv([
              ['精确浮点值 (double)', String(v)],
              ['向零截断 (C++ int 强转)', String(Math.trunc(v))],
              ['向下取整 (floor) / 向上取整 (ceil)', `${Math.floor(v)} / ${Math.ceil(v)}`],
            ]);
          } catch (e) {
            out.innerHTML = kit.kv([['解析提示', e.message]]);
          }
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'modarith', tab: 'math', group: '进制与位运算', label: '负数取模与同余校验',
      desc: '直观对比 C++ 负数取模 a % m 与数学非负余数 ((a%m)+m)%m 的差异',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>a = <input data-f="a" type="number" value="-17"></label>
            <label>b = <input data-f="b" type="number" value="25"></label>
            <label>模数 m = <input data-f="m" type="number" min="1" value="5"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const a = Math.trunc(Number(box.querySelector('[data-f="a"]').value || 0));
          const b = Math.trunc(Number(box.querySelector('[data-f="b"]').value || 0));
          const m = Math.max(1, Math.trunc(Number(box.querySelector('[data-f="m"]').value || 1)));
          const cppMod = a % m;
          const mathMod = ((a % m) + m) % m;
          const subSafe = (((a - b) % m) + m) % m;
          const cong = mathMod === (((b % m) + m) % m);
          out.innerHTML = kit.kv([
            ['C++ 直接写 a % m', `${cppMod}（可能为负数！）`],
            ['数学非负余数 ((a % m) + m) % m', String(mathMod)],
            ['安全减法取模 ((a - b) % m + m) % m', String(subSafe)],
            ['a 与 b 是否模 m 同余 (a ≡ b mod m)', cong ? '✅ 同余' : '❌ 不同余'],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },

    // ── 分组 B：素数、约数与数论 (8) ───────────────────────────────────────
    {
      id: 'prime', tab: 'math', group: '素数与数论', label: '质因数分解与欧拉函数',
      desc: '素数判定、标准质因数分解、正约数个数 τ(n) 与欧拉函数 φ(n)',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>正整数 N = <input data-f="n" type="number" min="1" max="1000000000000" value="360"></label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const raw = Number(box.querySelector('[data-f="n"]').value || 0);
          if (!Number.isInteger(raw) || raw < 1 || raw > 1e12) {
            out.innerHTML = kit.kv([['提示', '请输入 1 ~ 10^12 之间的整数']]); return;
          }
          const f = factorizeInt(raw);
          const isP = f.length === 1 && f[0][1] === 1;
          const tau = f.reduce((a, [, c]) => a * (c + 1), 1);
          let phi = raw;
          f.forEach(([p]) => { phi = Math.floor(phi / p) * (p - 1); });
          const expr = f.length ? f.map(([p, c]) => (c > 1 ? `${p}^${c}` : String(p))).join(' × ') : '1';
          out.innerHTML = kit.kv([
            ['素数判定', raw < 2 ? '既不是质数也不是合数' : (isP ? '✅ 是质数 (Prime)' : '❌ 是合数 (Composite)')],
            ['质因数分解', expr],
            ['正约数个数 τ(n)', `${tau} 个`],
            ['欧拉函数 φ(n)', `${phi} (1..n 中与 n 互质的个数)`],
          ]);
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'divisors', tab: 'math', group: '素数与数论', label: '正约数全集与完全数判定',
      desc: '列出 N 的全部正约数、约数总和 σ(n)，并判定完全数/盈数/亏数',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>正整数 N = <input data-f="n" type="number" min="1" max="10000000" value="28"></label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const n = Math.trunc(Number(box.querySelector('[data-f="n"]').value || 0));
          if (n < 1 || n > 1e7) { out.innerHTML = kit.kv([['提示', '请输入 1 ~ 10^7 的整数']]); return; }
          const small = [], big = [];
          for (let i = 1; i * i <= n; i++) {
            if (n % i === 0) { small.push(i); if (i * i !== n) big.push(n / i); }
          }
          const all = small.concat(big.reverse());
          const sum = all.reduce((a, b) => a + b, 0);
          const proper = sum - n;
          const kind = proper === n ? '✨ 完全数 (Perfect)' : (proper > n ? '盈数 (Abundant)' : '亏数 (Deficient)');
          out.innerHTML = kit.kv([
            ['约数个数 / 约数和 σ(n)', `${all.length} 个 / 总和 ${sum}`],
            ['真约数和 / 分类', `${proper} · ${kind}`],
            ['全部正约数', all.length <= 80 ? all.join(', ') : `${all.slice(0, 60).join(', ')} …(共${all.length}个)`],
          ]);
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'sieve', tab: 'math', group: '素数与数论', label: '区间素数筛查器 [L, R]',
      desc: '埃氏筛快速求出区间 [L, R] 内全部素数、个数及最大素数间隙',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>L = <input data-f="l" type="number" min="1" max="500000" value="1" style="width:96px;"></label>
            <label>R = <input data-f="r" type="number" min="1" max="500000" value="200" style="width:96px;"></label>
            <button type="button" class="btn btn-sm" data-copy>复制素数表</button>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        let lastList = [];
        const run = () => {
          const l = Math.max(1, Math.min(500000, Number(box.querySelector('[data-f="l"]').value) | 0));
          const r = Math.max(l, Math.min(500000, Number(box.querySelector('[data-f="r"]').value) | 0));
          const isP = new Uint8Array(r + 1).fill(1);
          isP[0] = 0; if (r >= 1) isP[1] = 0;
          for (let i = 2; i * i <= r; i++) if (isP[i]) for (let j = i * i; j <= r; j += i) isP[j] = 0;
          const ps = [];
          for (let i = l; i <= r; i++) if (isP[i]) ps.push(i);
          lastList = ps;
          let maxGap = 0;
          for (let i = 1; i < ps.length; i++) maxGap = Math.max(maxGap, ps[i] - ps[i - 1]);
          out.innerHTML = kit.kv([
            [`[${l}, ${r}] 区间素数个数`, `${ps.length} 个（占比 ${(ps.length / (r - l + 1) * 100).toFixed(2)}%）`],
            ['最大相邻素数间距', ps.length >= 2 ? String(maxGap) : '—'],
            ['素数列表（前 120 个）', ps.slice(0, 120).join(', ') + (ps.length > 120 ? ' …' : '')],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(lastList.join(' '), '已复制区间素数列表'));
        run();
      },
    },
    {
      id: 'modmath', tab: 'math', group: '素数与数论', label: 'GCD / LCM / 快速幂与逆元',
      desc: 'BigInt 计算最大公约数、最小公倍数、a^b mod m 与乘法逆元',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>a = <input data-f="a" type="text" value="2"></label>
            <label>b = <input data-f="b" type="text" value="10"></label>
            <label>mod m = <input data-f="m" type="text" value="1000000007"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          try {
            const a = BigInt(box.querySelector('[data-f="a"]').value.trim() || '0');
            const b = BigInt(box.querySelector('[data-f="b"]').value.trim() || '0');
            const m = BigInt(box.querySelector('[data-f="m"]').value.trim() || '1000000007');
            const g = bigGcd(a, b);
            const l = (a === 0n || b === 0n) ? 0n : (bigAbs(a) / g) * bigAbs(b);
            const pw = b >= 0n && m > 0n ? bigModPow(a, b, m).toString() : '需 b >= 0 且 m > 0';
            let inv = '不存在（a 与 m 不互质）';
            if (m > 1n) {
              const [d, x] = bigExgcd(((a % m) + m) % m, m);
              if (d === 1n) inv = String(((x % m) + m) % m);
            }
            out.innerHTML = kit.kv([['GCD(a, b)', String(g)], ['LCM(a, b)', String(l)], ['快速幂 a^b mod m', pw], ['a 模 m 乘法逆元', inv]]);
          } catch { out.innerHTML = kit.kv([['提示', '请输入合法整数']]); }
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'exgcd', tab: 'math', group: '素数与数论', label: '扩展欧几里得方程求解',
      desc: '求解线性不定方程 ax + by = c 的一组整数特解、最小非负 x 解与通解公式',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>a = <input data-f="a" type="text" value="12" style="width:90px;"></label>
            <label>b = <input data-f="b" type="text" value="18" style="width:90px;"></label>
            <label>c = <input data-f="c" type="text" value="6" style="width:90px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          try {
            const a = BigInt(box.querySelector('[data-f="a"]').value || '0');
            const b = BigInt(box.querySelector('[data-f="b"]').value || '0');
            const c = BigInt(box.querySelector('[data-f="c"]').value || '0');
            const [d, x0, y0] = bigExgcd(a, b);
            if (d === 0n) { out.innerHTML = kit.kv([['结果', c === 0n ? '任意整数均为解' : '无解']]); return; }
            if (c % d !== 0n) {
              out.innerHTML = kit.kv([['gcd(a, b)', String(bigAbs(d))], ['有解性', `❌ 无整数解（c=${c} 不能被 gcd=${bigAbs(d)} 整除）`]]);
              return;
            }
            const mul = c / d;
            const sx = x0 * mul, sy = y0 * mul;
            const stepX = bigAbs(b / d), stepY = bigAbs(a / d);
            const minX = stepX > 0n ? ((sx % stepX) + stepX) % stepX : sx;
            const corY = b !== 0n ? (c - a * minX) / b : sy;
            out.innerHTML = kit.kv([
              ['gcd(a, b)', String(bigAbs(d))],
              ['一组特解 (x, y)', `x = ${sx},  y = ${sy}`],
              ['最小非负整数解 x ≥ 0', `x = ${minX},  y = ${corY}`],
              ['通解公式 (t ∈ Z)', `x = ${minX} + ${stepX}t,  y = ${corY} - ${stepY}t`],
            ]);
          } catch { out.innerHTML = kit.kv([['提示', '请输入合法整数']]); }
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'crt', tab: 'math', group: '素数与数论', label: '中国剩余定理 (EXCRT)',
      desc: '每行输入「余数 模数」，求解同余方程组 x ≡ r_i (mod m_i) 最小非负解',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <label>同余方程组（每行 r m，表示 x ≡ r (mod m)）：</label>
          <textarea data-f="inp" rows="4">2 3&#10;3 5&#10;2 7</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          try {
            const lines = box.querySelector('textarea').value.trim().split(/\n+/).filter(Boolean);
            let r = 0n, m = 1n;
            for (const line of lines) {
              const p = line.trim().split(/\s+/);
              if (p.length < 2) continue;
              const ri = BigInt(p[0]), mi = BigInt(p[1]);
              if (mi <= 0n) throw new Error('模数必须为正整数');
              const [d, k1] = bigExgcd(m, mi);
              const diff = ri - r;
              if (diff % d !== 0n) { out.innerHTML = kit.kv([['结果', '❌ 方程组无解（模数条件冲突）']]); return; }
              const modStep = mi / d;
              const t = (((diff / d) * k1) % modStep + modStep) % modStep;
              r += m * t;
              m *= modStep;
              r = ((r % m) + m) % m;
            }
            out.innerHTML = kit.kv([
              ['最小非负整数解 x', String(r)],
              ['周期模数 M = lcm(m_i)', String(m)],
              ['通解形式', `x = ${r} + ${m}k (k ≥ 0)`],
            ]);
          } catch (e) { out.innerHTML = kit.kv([['提示', e.message || '输入格式应为每行两个整数']]); }
        };
        box.querySelector('textarea').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'baseconv-sum', tab: 'math', group: '素数与数论', label: '数位拆解与趣味数判定',
      desc: '统计数位和、数根、回文数、水仙花数（阿姆斯特朗数）与哈沙德数',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>非负整数 N = <input data-f="n" type="text" value="153" style="width:180px;"></label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const s = box.querySelector('input').value.trim().replace(/^0+(?=\d)/, '');
          if (!/^\d+$/.test(s)) { out.innerHTML = kit.kv([['提示', '请输入非负整数']]); return; }
          const ds = s.split('').map(Number);
          const sum = ds.reduce((a, b) => a + b, 0);
          const root = s === '0' ? 0 : (sum % 9 || 9);
          const pal = s === s.split('').reverse().join('');
          const k = BigInt(ds.length);
          const armSum = ds.reduce((acc, d) => acc + BigInt(d) ** k, 0n);
          const nBig = BigInt(s);
          const harshad = sum > 0 && nBig % BigInt(sum) === 0n;
          out.innerHTML = kit.kv([
            ['位数 / 数位和 / 数根', `${ds.length} 位 · 数位和 ${sum} · 数根 ${root}`],
            ['回文数判定', pal ? '✅ 是回文数' : '❌ 非回文数'],
            ['水仙花/自幂数判定', armSum === nBig ? `✅ 是 ${ds.length} 位自幂数` : `❌ 各位 ${ds.length} 次方和为 ${armSum}`],
            ['哈沙德数 (能被数位和整除)', harshad ? '✅ 是哈沙德数' : '❌ 否'],
          ]);
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'frac', tab: 'math', group: '素数与数论', label: '分数化简与精确四则运算',
      desc: 'BigInt 精确分数加减乘除、自动约分与连分数展开',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <input data-f="a" type="number" value="3" style="width:68px;"> / <input data-f="b" type="number" value="8" style="width:68px;">
            <select data-f="op"><option value="+">+</option><option value="-">-</option><option value="*">×</option><option value="/">÷</option></select>
            <input data-f="c" type="number" value="5" style="width:68px;"> / <input data-f="d" type="number" value="12" style="width:68px;">
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          try {
            const a = BigInt(box.querySelector('[data-f="a"]').value || 0);
            const b = BigInt(box.querySelector('[data-f="b"]').value || 1);
            const c = BigInt(box.querySelector('[data-f="c"]').value || 0);
            const d = BigInt(box.querySelector('[data-f="d"]').value || 1);
            const op = box.querySelector('[data-f="op"]').value;
            if (b === 0n || d === 0n || (op === '/' && c === 0n)) { out.innerHTML = kit.kv([['错误', '分母不能为 0']]); return; }
            let num = 0n, den = 1n;
            if (op === '+') { num = a * d + c * b; den = b * d; }
            else if (op === '-') { num = a * d - c * b; den = b * d; }
            else if (op === '*') { num = a * c; den = b * d; }
            else { num = a * d; den = b * c; }
            if (den < 0n) { num = -num; den = -den; }
            const g = bigGcd(num, den);
            num /= g; den /= g;
            // 连分数展开
            const cf = [];
            let p = num, q = den;
            for (let i = 0; i < 12 && q !== 0n; i++) {
              const fl = p >= 0n ? p / q : -((-p + q - 1n) / q);
              cf.push(String(fl));
              const r = p - fl * q;
              p = q; q = r;
            }
            out.innerHTML = kit.kv([
              ['最简分数结果', den === 1n ? String(num) : `${num} / ${den}`],
              ['小数近似值', (Number(num) / Number(den)).toFixed(8)],
              ['连分数展开', `[${cf.join(', ')}]`],
            ]);
          } catch { out.innerHTML = kit.kv([['提示', '请输入整数分子与分母']]); }
        };
        box.querySelectorAll('input,select').forEach((el) => { el.addEventListener('input', run); el.addEventListener('change', run); });
        run();
      },
    },

    // ── 分组 C：组合数学、线性代数与几何 (8) ───────────────────────────────
    {
      id: 'comb', tab: 'math', group: '组合与几何', label: '排列组合 / 卡特兰 / 错排',
      desc: '高精度 BigInt 计算 n!、P(n,k)、C(n,k)、卡特兰数 Cat(n) 与错排数 D(n)',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>n (0~150) = <input data-f="n" type="number" min="0" max="150" value="10" style="width:82px;"></label>
            <label>k = <input data-f="k" type="number" min="0" max="150" value="3" style="width:82px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const fmt = (v) => { const s = String(v); return s.length > 56 ? `${s.slice(0, 28)}…(${s.length}位)` : s; };
        const run = () => {
          const n = Math.max(0, Math.min(150, Number(box.querySelector('[data-f="n"]').value) | 0));
          const k = Math.max(0, Math.min(n, Number(box.querySelector('[data-f="k"]').value) | 0));
          const fact = (x) => { let r = 1n; for (let i = 2n; i <= BigInt(x); i++) r *= i; return r; };
          const perm = (nn, kk) => { let r = 1n; for (let i = 0; i < kk; i++) r *= BigInt(nn - i); return r; };
          const comb = (nn, kk) => { const m = Math.min(kk, nn - kk); let r = 1n; for (let i = 1; i <= m; i++) r = r * BigInt(nn - m + i) / BigInt(i); return r; };
          let d0 = 1n, d1 = 0n;
          for (let i = 2; i <= n; i++) { const d2 = BigInt(i - 1) * (d0 + d1); d0 = d1; d1 = d2; }
          const der = n === 0 ? 1n : d1;
          const cat = n <= 60 ? comb(2 * n, n) / BigInt(n + 1) : 'n<=60展示';
          out.innerHTML = kit.kv([
            [`阶乘 ${n}!`, fmt(fact(n))],
            [`排列数 P(${n}, ${k})`, fmt(perm(n, k))],
            [`组合数 C(${n}, ${k})`, fmt(comb(n, k))],
            [`卡特兰数 Cat(${n})`, fmt(cat)],
            [`错排数 D(${n})`, fmt(der)],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'pascal', tab: 'math', group: '组合与几何', label: '杨辉三角生成器',
      desc: '生成前 N 行杨辉三角（支持模 M 显示，直观理解组合数递推与奇偶分形）',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>行数 (1~14)：<input data-f="n" type="number" min="1" max="14" value="8" style="width:72px;"></label>
            <label>取模 (0=不取模)：<input data-f="m" type="number" min="0" value="0" style="width:92px;"></label>
          </div>
          <pre class="st-mono-box" data-out></pre>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const n = Math.max(1, Math.min(14, Number(box.querySelector('[data-f="n"]').value) | 0));
          const m = Math.max(0, Number(box.querySelector('[data-f="m"]').value) | 0);
          const rows = [];
          let cur = [1];
          for (let r = 0; r < n; r++) {
            rows.push(`第 ${String(r).padStart(2, ' ')} 行: ` + cur.join(' '));
            const next = [1];
            for (let i = 1; i < cur.length; i++) {
              const v = cur[i - 1] + cur[i];
              next.push(m > 0 ? v % m : v);
            }
            next.push(1);
            cur = next;
          }
          out.textContent = rows.join('\n');
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'stirling', tab: 'math', group: '组合与几何', label: '斯特林数与整数划分',
      desc: '计算第二类斯特林数 S(n,k)、贝尔数 B(n) 与整数划分数 P(n)（球盒模型）',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>n (1~40) = <input data-f="n" type="number" min="1" max="40" value="6" style="width:76px;"></label>
            <label>k (1~n) = <input data-f="k" type="number" min="1" max="40" value="3" style="width:76px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const n = Math.max(1, Math.min(40, Number(box.querySelector('[data-f="n"]').value) | 0));
          const k = Math.max(1, Math.min(n, Number(box.querySelector('[data-f="k"]').value) | 0));
          const S = Array.from({ length: n + 1 }, () => Array(n + 1).fill(0n));
          S[0][0] = 1n;
          for (let i = 1; i <= n; i++) for (let j = 1; j <= i; j++) S[i][j] = BigInt(j) * S[i - 1][j] + S[i - 1][j - 1];
          let bell = 0n;
          for (let j = 1; j <= n; j++) bell += S[n][j];
          const P = Array(n + 1).fill(0n); P[0] = 1n;
          for (let i = 1; i <= n; i++) for (let j = i; j <= n; j++) P[j] += P[j - i];
          out.innerHTML = kit.kv([
            [`第二类斯特林数 S(${n}, ${k}) (区分球/同盒非空)`, String(S[n][k])],
            [`贝尔数 B(${n}) (集合划分总方案)`, String(bell)],
            [`整数划分数 P(${n}) (同球/同盒)`, String(P[n])],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'matrix', tab: 'math', group: '组合与几何', label: '矩阵乘法 / 行列式 / 快速幂',
      desc: '计算方阵行列式、转置与矩阵快速幂 A^k (可设模数)，递推加速必备',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>幂次 k = <input data-f="k" type="number" min="1" max="1000000" value="10" style="width:92px;"></label>
            <label>模数 (0=不取模) = <input data-f="m" type="number" min="0" value="1000000007" style="width:116px;"></label>
          </div>
          <label>方阵 A（每行空格分隔，默认斐波那契转移矩阵）：</label>
          <textarea data-f="mat" rows="3">1 1&#10;1 0</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const rows = box.querySelector('textarea').value.trim().split(/\n+/).map((r) => r.trim().split(/[\s,]+/).map(Number)).filter((r) => r.length);
          const n = rows.length;
          if (!n || n > 6 || rows.some((r) => r.length !== n || r.some(Number.isNaN))) {
            out.innerHTML = kit.kv([['提示', '请输入 1×1 ~ 6×6 的合法数字方阵']]); return;
          }
          const k = Math.max(1, Number(box.querySelector('[data-f="k"]').value) | 0);
          const mod = Math.max(0, Number(box.querySelector('[data-f="m"]').value) | 0);
          const mul = (X, Y) => {
            const R = Array.from({ length: n }, () => Array(n).fill(0));
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
              let s = 0;
              for (let t = 0; t < n; t++) s += X[i][t] * Y[t][j];
              R[i][j] = mod ? ((s % mod) + mod) % mod : s;
            }
            return R;
          };
          let base = rows.map((r) => r.slice());
          let res = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
          let e = k;
          while (e > 0) { if (e & 1) res = mul(res, base); base = mul(base, base); e >>= 1; }
          // 高斯消元求行列式
          const G = rows.map((r) => r.slice());
          let det = 1;
          for (let i = 0; i < n; i++) {
            let piv = i;
            for (let j = i + 1; j < n; j++) if (Math.abs(G[j][i]) > Math.abs(G[piv][i])) piv = j;
            if (Math.abs(G[piv][i]) < 1e-12) { det = 0; break; }
            if (piv !== i) { [G[i], G[piv]] = [G[piv], G[i]]; det = -det; }
            det *= G[i][i];
            for (let j = i + 1; j < n; j++) {
              const f = G[j][i] / G[i][i];
              for (let t = i; t < n; t++) G[j][t] -= f * G[i][t];
            }
          }
          out.innerHTML = kit.kv([
            ['行列式 det(A)', Math.abs(det - Math.round(det)) < 1e-6 ? String(Math.round(det)) : det.toFixed(4)],
            [`矩阵幂 A^${k}`, res.map((r) => `[ ${r.join(', ')} ]`).join(' ; ')],
            ['转置矩阵 Aᵀ', Array.from({ length: n }, (_, j) => `[ ${rows.map((r) => r[j]).join(', ')} ]`).join(' ; ')],
          ]);
        };
        box.querySelectorAll('input,textarea').forEach((el) => el.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'poly', tab: 'math', group: '组合与几何', label: '多项式秦九韶求值与求导',
      desc: '输入系数（从高次到常数项），演示霍纳法则求值、一阶导数与一元二次求根',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>系数(高→低)：<input data-f="c" type="text" value="1 -5 6" style="width:180px;"></label>
            <label>代入 x = <input data-f="x" type="number" step="any" value="4" style="width:84px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const cs = box.querySelector('[data-f="c"]').value.trim().split(/[\s,]+/).filter(Boolean).map(Number);
          const x = Number(box.querySelector('[data-f="x"]').value || 0);
          if (!cs.length || cs.some(Number.isNaN)) { out.innerHTML = kit.kv([['提示', '请输入空格分隔的数字系数']]); return; }
          let val = 0;
          cs.forEach((c) => { val = val * x + c; });
          const deg = cs.length - 1;
          const deriv = cs.slice(0, -1).map((c, i) => `${c * (deg - i)}${deg - 1 - i > 0 ? 'x^' + (deg - 1 - i) : ''}`);
          let rootInfo = '仅对 1~2 次多项式展示解析根';
          if (cs.length === 2 && cs[0] !== 0) rootInfo = `x = ${(-cs[1] / cs[0]).toFixed(6)}`;
          else if (cs.length === 3 && cs[0] !== 0) {
            const [a, b, c] = cs, delta = b * b - 4 * a * c;
            rootInfo = delta < 0 ? `Δ = ${delta} < 0（无实根）` : `Δ = ${delta}, x1 = ${((-b + Math.sqrt(delta)) / (2 * a)).toFixed(6)}, x2 = ${((-b - Math.sqrt(delta)) / (2 * a)).toFixed(6)}`;
          }
          out.innerHTML = kit.kv([
            [`f(${x}) 值（秦九韶算法）`, String(val)],
            ['一阶导数 f\'(x)', deriv.length ? deriv.join(' + ') : '0'],
            ['方程 f(x) = 0 实根', rootInfo],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'geom2d', tab: 'math', group: '组合与几何', label: '二维计算几何向量助手',
      desc: '输入三点 A/B/C，计算欧氏/曼哈顿距离、点积、叉积、三角形面积与转向',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>A(x,y): <input data-f="a" type="text" value="0 0" style="width:86px;"></label>
            <label>B(x,y): <input data-f="b" type="text" value="4 0" style="width:86px;"></label>
            <label>C(x,y): <input data-f="c" type="text" value="1 3" style="width:86px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const parseP = (s) => { const p = s.trim().split(/[\s,]+/).map(Number); return p.length >= 2 && p.every(Number.isFinite) ? p : [0, 0]; };
        const run = () => {
          const [ax, ay] = parseP(box.querySelector('[data-f="a"]').value);
          const [bx, by] = parseP(box.querySelector('[data-f="b"]').value);
          const [cx, cy] = parseP(box.querySelector('[data-f="c"]').value);
          const ux = bx - ax, uy = by - ay, vx = cx - ax, vy = cy - ay;
          const dot = ux * vx + uy * vy, cross = ux * vy - uy * vx;
          const dist = Math.hypot(ux, uy), manh = Math.abs(ux) + Math.abs(uy);
          const turn = Math.abs(cross) < 1e-9 ? '三点共线' : (cross > 0 ? '↺ 逆时针 (左转)' : '↻ 顺时针 (右转)');
          out.innerHTML = kit.kv([
            ['|AB| 欧氏距离 / 曼哈顿距离', `${dist.toFixed(4)} / ${manh}`],
            ['向量 AB · AC (点积) / AB × AC (叉积)', `${dot} / ${cross}`],
            ['△ABC 面积 & 转向', `面积 = ${(Math.abs(cross) / 2).toFixed(4)} · ${turn}`],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'lineinter', tab: 'math', group: '组合与几何', label: '直线交点与点到线距离',
      desc: '计算直线 AB 与 CD 的交点坐标，以及点 C 到直线 AB 的垂距',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>A: <input data-f="a" type="text" value="0 0" style="width:74px;"></label>
            <label>B: <input data-f="b" type="text" value="4 4" style="width:74px;"></label>
            <label>C: <input data-f="c" type="text" value="0 4" style="width:74px;"></label>
            <label>D: <input data-f="d" type="text" value="4 0" style="width:74px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const pt = (s) => { const p = s.trim().split(/[\s,]+/).map(Number); return p.length >= 2 && p.every(Number.isFinite) ? p : [0, 0]; };
        const run = () => {
          const [x1, y1] = pt(box.querySelector('[data-f="a"]').value);
          const [x2, y2] = pt(box.querySelector('[data-f="b"]').value);
          const [x3, y3] = pt(box.querySelector('[data-f="c"]').value);
          const [x4, y4] = pt(box.querySelector('[data-f="d"]').value);
          const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
          let inter = '两直线平行或重合（无唯一交点）';
          if (Math.abs(den) > 1e-9) {
            const px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / den;
            const py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / den;
            inter = `(${px.toFixed(4)}, ${py.toFixed(4)})`;
          }
          const ab = Math.hypot(x2 - x1, y2 - y1);
          const distC = ab > 1e-9 ? Math.abs((x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1)) / ab : 0;
          out.innerHTML = kit.kv([['直线 AB ∩ CD 交点', inter], ['点 C 到直线 AB 距离', distC.toFixed(4)]]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'stats', tab: 'math', group: '组合与几何', label: '数列统计分析器',
      desc: '一键计算总和、均值、中位数、众数、方差、标准差与极差',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <label>输入数字序列（空格或逗号分隔）：</label>
          <textarea data-f="arr" rows="2">12 18 15 20 18 25 30 18</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const a = box.querySelector('textarea').value.trim().split(/[\s,]+/).filter(Boolean).map(Number).filter(Number.isFinite);
          if (!a.length) { out.innerHTML = kit.kv([['提示', '请输入至少一个数字']]); return; }
          const sorted = a.slice().sort((x, y) => x - y);
          const sum = a.reduce((x, y) => x + y, 0), mean = sum / a.length;
          const mid = a.length % 2 ? sorted[(a.length - 1) / 2] : (sorted[a.length / 2 - 1] + sorted[a.length / 2]) / 2;
          const vr = a.reduce((s, x) => s + (x - mean) ** 2, 0) / a.length;
          const freq = new Map();
          a.forEach((x) => freq.set(x, (freq.get(x) || 0) + 1));
          const maxF = Math.max(...freq.values());
          const modes = Array.from(freq.entries()).filter(([, c]) => c === maxF).map(([v]) => v);
          out.innerHTML = kit.kv([
            ['个数 / 总和 / 平均值', `${a.length} 个 · Sum = ${sum} · Mean = ${mean.toFixed(4)}`],
            ['最小值 / 中位数 / 最大值 / 极差', `${sorted[0]} / ${mid} / ${sorted[sorted.length - 1]} / ${sorted[sorted.length - 1] - sorted[0]}`],
            ['众数 (出现次数)', `${modes.join(', ')} (${maxF}次)`],
            ['总体方差 / 标准差', `${vr.toFixed(4)} / ${Math.sqrt(vr).toFixed(4)}`],
          ]);
        };
        box.querySelector('textarea').addEventListener('input', run);
        run();
      },
    },

    // ── 分组 D：竞赛估算与 C++ 数值边界 (8) ────────────────────────────────
    {
      id: 'limits', tab: 'math', group: '竞赛边界与估算', label: 'C++ 整数溢出检测器',
      desc: '输入任意超大整数，即时校验 int8 / int32 / int64 / uint64 / __int128 是否安全',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>待检整数：<input data-f="v" type="text" value="2147483648" style="min-width:240px;"></label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const ranges = [
          ['int8_t / signed char', -128n, 127n],
          ['int16_t / short', -32768n, 32767n],
          ['int (int32_t)', -2147483648n, 2147483647n],
          ['unsigned int (uint32_t)', 0n, 4294967295n],
          ['long long (int64_t)', -9223372036854775808n, 9223372036854775807n],
          ['unsigned long long', 0n, 18446744073709551615n],
          ['__int128', -(1n << 127n), (1n << 127n) - 1n],
        ];
        const run = () => {
          const raw = box.querySelector('input').value.trim().replace(/[,\s_]/g, '');
          let v = null;
          try { if (/^-?\d+$/.test(raw)) v = BigInt(raw); } catch { /* ignore */ }
          out.innerHTML = kit.kv(ranges.map(([name, lo, hi]) => [name, v === null ? `${lo} ~ ${hi}` : (v >= lo && v <= hi ? '✅ 安全' : '❌ 溢出！')]));
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'complexity', tab: 'math', group: '竞赛边界与估算', label: '1 秒运算量与 TLE 估算',
      desc: '输入数据规模 N，预估常见复杂度运算次数并给出 1 秒时限 AC/TLE 评估',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row"><label>数据规模 N = <input data-f="n" type="number" min="1" value="100000"></label></div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const n = Math.max(1, Number(box.querySelector('input').value || 100000));
          const lg = Math.log2(n);
          const list = [['O(1)', 1], ['O(log N)', lg], ['O(√N)', Math.sqrt(n)], ['O(N)', n], ['O(N log N)', n * lg], ['O(N√N)', n * Math.sqrt(n)], ['O(N²)', n * n], ['O(N³)', n ** 3], ['O(2^N)', n <= 60 ? 2 ** n : Infinity]];
          out.innerHTML = kit.kv(list.map(([k, ops]) => {
            const verdict = !Number.isFinite(ops) || ops > 5e8 ? '🔴 必超时 (TLE)' : (ops > 8e7 ? '🟡 擦边需小常数' : '✅ 1秒稳过 (AC)');
            const s = !Number.isFinite(ops) ? '> 10^18' : (ops >= 1e5 ? ops.toExponential(2) : String(Math.round(ops)));
            return [`${k} · 约 ${s} 次`, verdict];
          }));
        };
        box.querySelector('input').addEventListener('input', run);
        run();
      },
    },
    {
      id: 'memory', tab: 'math', group: '竞赛边界与估算', label: '数组内存与 MLE 计算器',
      desc: '根据元素类型与各维大小精确估算 MB 占用，提交前防 MLE',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>类型：<select data-f="t"><option value="1">bool / char (1 B)</option><option value="4" selected>int / float (4 B)</option><option value="8">long long / double (8 B)</option><option value="16">pair/struct (16 B)</option><option value="24">string 空对象 (24 B)</option></select></label>
            <label>维度：<input data-f="d" type="text" value="1005 1005"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const sz = Number(box.querySelector('[data-f="t"]').value || 4);
          const dims = box.querySelector('[data-f="d"]').value.trim().split(/[\s,*xX×]+/).filter(Boolean).map(Number);
          const elems = dims.length && dims.every((x) => x > 0 && Number.isFinite(x)) ? dims.reduce((a, b) => a * b, 1) : 0;
          const bytes = elems * sz, mb = bytes / 1048576;
          const v = mb > 256 ? '🔴 超过 256MB (MLE 风险)' : (mb > 128 ? '🟡 超过 128MB，检查题面限制' : '✅ 128MB / 256MB 内安全');
          out.innerHTML = kit.kv([['元素总数', `${elems.toLocaleString()} 个`], ['精确内存', `${bytes.toLocaleString()} B = ${(bytes / 1024).toFixed(1)} KB = ${mb.toFixed(2)} MB`], ['风险评估', v]]);
        };
        box.querySelectorAll('input,select').forEach((el) => { el.addEventListener('input', run); el.addEventListener('change', run); });
        run();
      },
    },
    {
      id: 'recur', tab: 'math', group: '竞赛边界与估算', label: '主定理递推复杂度推演',
      desc: '输入分治递推 T(n) = aT(n/b) + O(n^d)，自动应用主定理得出渐进复杂度',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>子问题数 a = <input data-f="a" type="number" min="1" step="any" value="2" style="width:76px;"></label>
            <label>缩减倍率 b = <input data-f="b" type="number" min="1.1" step="any" value="2" style="width:76px;"></label>
            <label>合并次幂 d = <input data-f="d" type="number" min="0" step="any" value="1" style="width:76px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const run = () => {
          const a = Math.max(1, Number(box.querySelector('[data-f="a"]').value || 2));
          const b = Math.max(1.01, Number(box.querySelector('[data-f="b"]').value || 2));
          const d = Math.max(0, Number(box.querySelector('[data-f="d"]').value || 0));
          const logba = Math.log(a) / Math.log(b);
          const eps = 1e-6;
          let res = '', caseNote = '';
          if (Math.abs(d - logba) < eps) {
            res = d === 0 ? 'Θ(log n)' : (d === 1 ? 'Θ(n log n)' : `Θ(n^${d} log n)`);
            caseNote = '情形 2：合并代价与递归叶子数同阶（如归并排序 / 二分查找）';
          } else if (d < logba) {
            res = `Θ(n^${logba.toFixed(3).replace(/\.?0+$/, '')})`;
            caseNote = '情形 1：叶子节点数主导复杂度';
          } else {
            res = d === 1 ? 'Θ(n)' : `Θ(n^${d})`;
            caseNote = '情形 3：顶层合并代价主导复杂度';
          }
          out.innerHTML = kit.kv([
            ['递推式', `T(n) = ${a}T(n/${b}) + O(n^${d})`],
            ['log_b(a) 临界指数', logba.toFixed(4)],
            ['主定理结论', res],
            ['说明', caseNote],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'bigcalc', tab: 'math', group: '竞赛边界与估算', label: '高精度大整数计算器',
      desc: '对拍高精度题神器：支持任意位数加、减、乘、整除、取模、幂与整数开方',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <textarea data-f="a" rows="2" placeholder="大整数 A">123456789012345678901234567890</textarea>
          <div class="st-inline-row">
            <select data-f="op">
              <option value="+">A + B</option><option value="-">A - B</option><option value="*">A × B</option>
              <option value="/">A ÷ B (商与余数)</option><option value="^">A ^ B (B ≤ 1000)</option><option value="sqrt">⌊√A⌋</option>
            </select>
            <button type="button" class="btn btn-sm" data-copy>复制结果</button>
          </div>
          <textarea data-f="b" rows="2" placeholder="大整数 B">98765432109876543210</textarea>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        let lastAns = '';
        const run = () => {
          try {
            const a = BigInt(box.querySelector('[data-f="a"]').value.replace(/[\s,]/g, '') || '0');
            const b = BigInt(box.querySelector('[data-f="b"]').value.replace(/[\s,]/g, '') || '0');
            const op = box.querySelector('[data-f="op"]').value;
            let ans = '';
            if (op === '+') ans = String(a + b);
            else if (op === '-') ans = String(a - b);
            else if (op === '*') ans = String(a * b);
            else if (op === '/') { if (b === 0n) throw new Error('除数不能为 0'); ans = `商 = ${a / b} | 余数 = ${a % b}`; }
            else if (op === '^') { if (b < 0n || b > 1000n) throw new Error('指数请限制在 0~1000'); ans = String(a ** b); }
            else { if (a < 0n) throw new Error('负数不可开方'); ans = String(bigSqrt(a)); }
            lastAns = ans;
            out.innerHTML = kit.kv([['运算结果', ans], ['结果长度', `${ans.length} 字符`]]);
          } catch (e) { out.innerHTML = kit.kv([['错误', e.message || '请输入合法整数']]); }
        };
        box.querySelectorAll('textarea,select').forEach((el) => { el.addEventListener('input', run); el.addEventListener('change', run); });
        box.querySelector('[data-copy]').addEventListener('click', () => kit.copyText(lastAns, '已复制高精度结果'));
        run();
      },
    },
    {
      id: 'prob', tab: 'math', group: '竞赛边界与估算', label: '二项分布与哈希碰撞概率',
      desc: '计算 n 次独立试验成功 k 次的概率，以及字符串哈希模 M 的生日悖论碰撞率',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>试验 n = <input data-f="n" type="number" min="1" max="100" value="10" style="width:72px;"></label>
            <label>成功 k = <input data-f="k" type="number" min="0" max="100" value="3" style="width:72px;"></label>
            <label>单次概率 p = <input data-f="p" type="number" min="0" max="1" step="0.05" value="0.5" style="width:76px;"></label>
          </div>
          <div class="st-inline-row">
            <label>哈希串数 m = <input data-f="hm" type="number" min="2" value="100000" style="width:104px;"></label>
            <label>哈希模数 M = <input data-f="hmod" type="number" min="10" value="1000000007" style="width:120px;"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const comb = (nn, kk) => { let r = 1; for (let i = 1; i <= Math.min(kk, nn - kk); i++) r = r * (nn - i + 1) / i; return r; };
        const run = () => {
          const n = Math.max(1, Math.min(100, Number(box.querySelector('[data-f="n"]').value) | 0));
          const k = Math.max(0, Math.min(n, Number(box.querySelector('[data-f="k"]').value) | 0));
          const p = Math.max(0, Math.min(1, Number(box.querySelector('[data-f="p"]').value)));
          const pk = comb(n, k) * (p ** k) * ((1 - p) ** (n - k));
          const hm = Math.max(2, Number(box.querySelector('[data-f="hm"]').value || 100000));
          const hmod = Math.max(10, Number(box.querySelector('[data-f="hmod"]').value || 1e9 + 7));
          const coll = 1 - Math.exp(-(hm * (hm - 1)) / (2 * hmod));
          out.innerHTML = kit.kv([
            [`二项概率 P(X = ${k})`, `${(pk * 100).toFixed(4)}%`],
            ['数学期望 E(X) / 方差 Var(X)', `${(n * p).toFixed(3)} / ${(n * p * (1 - p)).toFixed(3)}`],
            [`单哈希生日碰撞率 (${hm} 串 mod ${hmod})`, `${(coll * 100).toFixed(3)}% ${coll > 0.1 ? '⚠️ 建议改双哈希！' : '✅ 碰撞风险低'}`],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
        run();
      },
    },
    {
      id: 'calendar', tab: 'math', group: '竞赛边界与估算', label: '日期间隔 / 星期 / 闰年工具',
      desc: '验证日期模拟题答案：精确计算两日天数差、星期几与闰年判定',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>日期 1：<input data-f="d1" type="date" value="2026-01-01"></label>
            <label>日期 2：<input data-f="d2" type="date" value="2026-12-31"></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
        const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
        const run = () => {
          const d1 = new Date(box.querySelector('[data-f="d1"]').value + 'T00:00:00Z');
          const d2 = new Date(box.querySelector('[data-f="d2"]').value + 'T00:00:00Z');
          if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return;
          const diff = Math.round((d2 - d1) / 86400000);
          const y1 = d1.getUTCFullYear(), y2 = d2.getUTCFullYear();
          out.innerHTML = kit.kv([
            ['相隔天数 (日期2 - 日期1)', `${diff} 天（含两端共 ${Math.abs(diff) + 1} 天）`],
            ['日期 1 信息', `${weeks[d1.getUTCDay()]} · ${y1} 年${isLeap(y1) ? '是闰年 (366天)' : '是平年 (365天)'}`],
            ['日期 2 信息', `${weeks[d2.getUTCDay()]} · ${y2} 年${isLeap(y2) ? '是闰年 (366天)' : '是平年 (365天)'}`],
          ]);
        };
        box.querySelectorAll('input').forEach((i) => i.addEventListener('change', run));
        run();
      },
    },
    {
      id: 'unitconv', tab: 'math', group: '竞赛边界与估算', label: '存储与时间单位换算',
      desc: '计算机基础必考：bit / Byte / KB / MB / GB 与 1024 换算一键互转',
      render(box, kit) {
        box.innerHTML = `<div class="st-card">
          <div class="st-inline-row">
            <label>数值：<input data-f="v" type="number" step="any" value="128" style="width:120px;"></label>
            <label>单位：<select data-f="u">
              <option value="bit">bit (位)</option><option value="B">Byte (字节)</option>
              <option value="KB">KB (1024 B)</option><option value="MB" selected>MB (1024 KB)</option><option value="GB">GB (1024 MB)</option>
            </select></label>
          </div>
          <div class="st-bits" data-out></div>
        </div>`;
        const out = box.querySelector('[data-out]');
        const mult = { bit: 0.125, B: 1, KB: 1024, MB: 1048576, GB: 1073741824 };
        const run = () => {
          const v = Number(box.querySelector('[data-f="v"]').value || 0);
          const u = box.querySelector('[data-f="u"]').value;
          const bytes = v * mult[u];
          out.innerHTML = kit.kv([
            ['bit (比特位)', `${(bytes * 8).toLocaleString()} bit`],
            ['Byte (字节)', `${bytes.toLocaleString()} B`],
            ['KB / MB / GB', `${(bytes / 1024).toFixed(2)} KB · ${(bytes / 1048576).toFixed(4)} MB · ${(bytes / 1073741824).toFixed(6)} GB`],
            ['可存 int (4B) / long long (8B) 个数', `约 ${Math.floor(bytes / 4).toLocaleString()} 个 int · ${Math.floor(bytes / 8).toLocaleString()} 个 long long`],
          ]);
        };
        box.querySelectorAll('input,select').forEach((el) => { el.addEventListener('input', run); el.addEventListener('change', run); });
        run();
      },
    },
  ];

  window.CQToolsMath = TOOLS;
})();
