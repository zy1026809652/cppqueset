'use strict';

const { makeProblem, makeRng } = require('./lib');

function lines(...arr) {
  return arr.join('\n') + '\n';
}

function space(arr) {
  return arr.join(' ');
}

function toBase(val, base) {
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let n = BigInt(val);
  const b = BigInt(base);
  if (n === 0n) return '0';
  let s = '';
  while (n > 0n) {
    s = digits[Number(n % b)] + s;
    n /= b;
  }
  return s;
}

function makeRoman(num) {
  const table = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let n = num;
  let res = '';
  for (const [v, sym] of table) {
    while (n >= v) {
      res += sym;
      n -= v;
    }
  }
  return res;
}

function makeTripleUniqueInput(rng, pairs, lo, hi, uniqueVal) {
  const arr = [uniqueVal];
  const used = new Set([uniqueVal]);
  let guard = 0;
  while (used.size - 1 < pairs && guard < pairs * 20 + 200) {
    guard++;
    const v = rng.int(lo, hi);
    if (used.has(v)) continue;
    used.add(v);
    arr.push(v, v, v);
  }
  while (used.size - 1 < pairs) {
    const v = lo + used.size;
    if (!used.has(v)) {
      used.add(v);
      arr.push(v, v, v);
    }
  }
  const sh = rng.shuffle(arr);
  return lines(sh.length, space(sh));
}

function makeContainerArr(rng, n, lo, hi) {
  return lines(n, space(rng.arr(n, lo, hi)));
}

function makeRotatedArr(rng, n, lo, hi, shift) {
  const sorted = rng.sortedArr(n, lo, hi, true);
  const s = ((shift % n) + n) % n;
  const rot = sorted.slice(n - s).concat(sorted.slice(0, n - s));
  return lines(n, space(rot));
}

function makeMeetingsInput(rng, n, maxT, style) {
  const segs = [];
  if (style === 'chain') {
    let t = rng.int(0, 10);
    for (let i = 0; i < n; i++) {
      const len = rng.int(1, 5);
      segs.push([t, t + len]);
      t += len;
    }
  } else if (style === 'overlap') {
    const mid = Math.floor(maxT / 2);
    for (let i = 0; i < n; i++) {
      const s = rng.int(0, mid);
      const e = rng.int(mid + 1, maxT);
      segs.push([s, e]);
    }
  } else {
    for (let i = 0; i < n; i++) {
      let s = rng.int(0, maxT - 1);
      let e = rng.int(s + 1, Math.min(maxT, s + Math.max(10, Math.floor(maxT / 5))));
      segs.push([s, e]);
    }
  }
  const shuffled = rng.shuffle(segs);
  return lines(n, ...shuffled.map(([s, e]) => `${s} ${e}`));
}

function makeIntervalsInput(rng, n, lo, hi, style) {
  const segs = [];
  if (style === 'disjoint') {
    let cur = lo;
    const step = Math.max(2, Math.floor((hi - lo) / (n * 2 + 1)));
    for (let i = 0; i < n; i++) {
      const l = cur;
      const r = cur + rng.int(0, Math.max(0, Math.floor(step / 2)));
      segs.push([l, r]);
      cur = r + rng.int(1, Math.max(2, Math.floor(step / 2)));
    }
  } else if (style === 'touch') {
    let cur = lo;
    for (let i = 0; i < n; i++) {
      const len = rng.int(1, Math.max(2, Math.floor((hi - lo) / (n + 1))));
      segs.push([cur, cur + len]);
      cur += len;
    }
  } else {
    for (let i = 0; i < n; i++) {
      const l = rng.int(lo, hi - 1);
      const maxLen = Math.max(1, Math.floor((hi - lo) / 10));
      const r = Math.min(hi, l + rng.int(0, maxLen));
      segs.push([l, r]);
    }
  }
  const shuffled = rng.shuffle(segs);
  return lines(n, ...shuffled.map(([l, r]) => `${l} ${r}`));
}

function makeQueenBoard(rng, n, valid) {
  if (valid) {
    // Place n queens cleanly using a known valid construction for n=8 or random non-conflicting placement on big grid
    if (n === 8) {
      const sols = [
        [1, 5, 8, 6, 3, 7, 2, 4],
        [1, 6, 8, 3, 7, 4, 2, 5],
        [2, 4, 6, 8, 3, 1, 7, 5],
        [3, 6, 2, 7, 1, 4, 8, 5],
        [4, 2, 7, 3, 6, 8, 5, 1],
      ];
      const pick = rng.pick(sols);
      return lines(8, ...pick.map((c, i) => `${i + 1} ${c}`));
    }
    const rows = new Set();
    const cols = new Set();
    const d1 = new Set();
    const d2 = new Set();
    const pts = [];
    const maxCoord = Math.max(n * 4, 1000);
    let guard = 0;
    while (pts.length < n && guard < n * 100 + 500) {
      guard++;
      const r = rng.int(1, maxCoord);
      const c = rng.int(1, maxCoord);
      if (rows.has(r) || cols.has(c) || d1.has(r - c) || d2.has(r + c)) continue;
      rows.add(r); cols.add(c); d1.add(r - c); d2.add(r + c);
      pts.push([r, c]);
    }
    return lines(pts.length, ...pts.map(([r, c]) => `${r} ${c}`));
  }
  // Invalid board: start with valid placement, then inject a conflict
  const maxCoord = Math.max(n * 4, 1000);
  const pts = [];
  const rows = new Set();
  const cols = new Set();
  const d1 = new Set();
  const d2 = new Set();
  let guard = 0;
  while (pts.length < n - 1 && guard < n * 100 + 500) {
    guard++;
    const r = rng.int(1, maxCoord);
    const c = rng.int(1, maxCoord);
    if (rows.has(r) || cols.has(c) || d1.has(r - c) || d2.has(r + c)) continue;
    rows.add(r); cols.add(c); d1.add(r - c); d2.add(r + c);
    pts.push([r, c]);
  }
  const ref = rng.pick(pts);
  const mode = rng.int(0, 3);
  if (mode === 0) {
    // same row
    pts.push([ref[0], Math.min(maxCoord, ref[1] + rng.int(1, 5))]);
  } else if (mode === 1) {
    // same col
    pts.push([Math.min(maxCoord, ref[0] + rng.int(1, 5)), ref[1]]);
  } else if (mode === 2) {
    // same main diagonal
    const d = rng.int(1, 5);
    pts.push([ref[0] + d, ref[1] + d]);
  } else {
    // same anti diagonal
    const d = rng.int(1, 5);
    pts.push([ref[0] + d, Math.max(1, ref[1] - d)]);
  }
  return lines(pts.length, ...rng.shuffle(pts).map(([r, c]) => `${r} ${c}`));
}

function build() {
  const out = [];
  const push = (spec) => out.push(makeProblem(spec));

  // =========================================================================
  // 1. g3-matrix-1 — 编码与进制拓展
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-1');
    push({
      parentSlug: 'g3-matrix-1',
      partNo: 1,
      grade: 3,
      title: '编码与进制拓展：十六进制转十进制',
      desc: '在计算机底层调试和颜色编码中，经常使用十六进制表示整数。\n\n给定一个合法的十六进制字符串 `s`，它可能带有前缀 `0x` 或 `0X`，数字字母 `A~F` 和 `a~f` 均可出现，也可能含有前导零。请将其转换为对应的十进制非负整数并输出。',
      input: '一行一个十六进制字符串 `s`。',
      output: '一行一个非负整数，表示对应的十进制数值。',
      range: '去掉可选前缀 `0x`/`0X` 与前导零后，有效十六进制位数不超过 `15` 位（结果在 `[0, 2^60 - 1]` 内，用 `unsigned long long` 存储）。',
      sampleNotes: [
        '十六进制 `A` 等于十进制 `{{OUT}}`。',
        '带前缀的小写 `0x1f` 等于 `1 * 16 + 15 = {{OUT}}`。',
        '`0` 的十进制结果仍为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int hexVal(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return c - 'A' + 10;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    size_t i = 0;
    if (s.size() >= 2 && s[0] == '0' && (s[1] == 'x' || s[1] == 'X')) {
        i = 2;
    }
    unsigned long long ans = 0;
    for (; i < s.size(); ++i) {
        ans = ans * 16ULL + (unsigned long long)hexVal(s[i]);
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '先判断字符串是否以 `0x` 或 `0X` 开头，如果是则从下标 `2` 开始遍历。',
        '编写一个辅助函数将字符 `0~9`、`a~f`、`A~F` 分别映射为 `0~15`。',
        '使用秦九韶（逐位乘 16 加当前位）公式累加，注意用 `unsigned long long` 避免 32 位整数溢出。',
      ],
      cases: [
        ['单个大写字母 A', 'A'],
        ['带前缀小写 0x1f', '0x1f'],
        ['零值 0', '0'],
        ['带前缀零值 0X0', '0X0'],
        ['常见字节值 FF', 'FF'],
        ['前导零与混合大小写', '000aBcD'],
        ['带大写前缀混合字母', '0XDeAdBeEf'],
        ['中位数 2^31-1', '7FFFFFFF'],
        ['随机 10 位十六进制', '0x' + rng.str(10, '0123456789abcdefABCDEF')],
        ['随机 12 位纯大写', rng.str(12, '0123456789ABCDEF')],
        ['随机 14 位带前导零', '0x00' + rng.str(12, '0123456789abcdef')],
        ['最大 15 位全 F', '0xFFFFFFFFFFFFFFF'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-1-b');
    const randBaseStr = (b, maxVal) => {
      const v = BigInt(rng.int(1, Math.min(maxVal, 1000000000)));
      const s = toBase(v, b);
      return rng.bool(0.4) ? s.toLowerCase() : s;
    };
    push({
      parentSlug: 'g3-matrix-1',
      partNo: 2,
      grade: 3,
      title: '编码与进制拓展：任意进制互转',
      desc: '给定源进制 `A`、目标进制 `B`（均在 `2 ~ 36` 之间）以及一个 `A` 进制的非负整数字符串 `s`。\n\n数位字符使用 `0~9` 表示 `0~9`，`A~Z`（输入时也可能出现小写 `a~z`）表示 `10~35`。请将该数转换为 `B` 进制并以**大写**形式输出，不含多余前导零（数值为 `0` 时输出 `0`）。',
      input: '第一行两个整数 `A` 和 `B`。\n第二行一个 `A` 进制字符串 `s`（可能包含前导零与小写字母）。',
      output: '一行一个字符串，表示转换后的 `B` 进制结果（字母一律大写）。',
      range: '`2 <= A, B <= 36`，转换后的十进制数值满足 `0 <= val <= 10^18`。',
      sampleNotes: [
        '二进制 `10101` 等于十进制 `21`，转为十六进制是 `{{OUT}}`。',
        '三十六进制 `z` 等于十进制 `35`，转为十进制是 `{{OUT}}`。',
        '数值为 `0` 时，任意进制下都输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int charToDigit(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'z') return c - 'a' + 10;
    return c - 'A' + 10;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int A, B;
    string s;
    cin >> A >> B >> s;
    unsigned long long val = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        val = val * (unsigned long long)A + (unsigned long long)charToDigit(s[i]);
    }
    if (val == 0) {
        cout << "0\\n";
        return 0;
    }
    const string digits = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    string out;
    while (val > 0) {
        out.push_back(digits[val % (unsigned long long)B]);
        val /= (unsigned long long)B;
    }
    reverse(out.begin(), out.end());
    cout << out << '\\n';
    return 0;
}
`,
      hints: [
        '先以十进制 `unsigned long long` 作为桥梁：将 `A` 进制字符串转为数值 `val`。',
        '再使用“除 `B` 取余法”将 `val` 转为 `B` 进制字符，最后反转字符串。',
        '别忘了特判 `val == 0` 直接输出 `0`，以及将输出字母统一转成大写。',
      ],
      cases: [
        ['二进制转十六进制', lines('2 16', '10101')],
        ['三十六进制转十进制', lines('36 10', 'z')],
        ['前导零数值为零', lines('8 36', '0000')],
        ['同进制保留大写去前导零', lines('16 16', '00abcf')],
        ['八进制转二进制', lines('8 2', '7542')],
        ['十进制转三十六进制', lines('10 36', '123456789')],
        ['七进制转十三进制', lines('7 13', randBaseStr(7, 50000000))],
        ['十二进制转二十四进制', lines('12 24', randBaseStr(12, 900000000))],
        ['十六进制转三进制', lines('16 3', 'deadbeef')],
        ['三十六进制转二进制', lines('36 2', 'gpt2026')],
        ['大数 10^15 十转三十六', lines('10 36', '1000000000000000')],
        ['近 10^18 三十六转十六', lines('36 16', toBase(987654321012345678n, 36).toLowerCase())],
        ['近 10^18 二转三十六', lines('2 36', toBase(1000000000000000000n, 2))],
        ['最大值 10^18 三十五转二十七', lines('35 27', toBase(999999999999999999n, 35))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-1-c');
    push({
      parentSlug: 'g3-matrix-1',
      partNo: 3,
      grade: 3,
      title: '编码与进制拓展：格雷码第 k 项',
      desc: '格雷码（Gray Code）是一种相邻两个编码之间**恰好只有一个二进制位不同**的编码序列。\n\n给定二进制位宽 `n` 与从 `0` 开始的下标 `k`，请你直接计算并输出 `n` 位格雷码序列的第 `k` 项，不足 `n` 位时在左侧补 `0`。',
      input: '一行两个整数 `n` 和 `k`。',
      output: '一行一个长度为 `n` 的 `01` 字符串，表示第 `k` 项 `n` 位格雷码。',
      range: '`1 <= n <= 60`，`0 <= k < 2^n`。',
      sampleNotes: [
        '第 `0` 项 `3` 位格雷码是 `{{OUT}}`。',
        '第 `1` 项与第 `0` 项仅最低位不同，为 `{{OUT}}`。',
        '`n = 3, k = 5` 时，`5 ^ (5 >> 1) = 7`，补齐 3 位输出 `{{OUT}}`。',
        '`n = 4, k = 10` 时，`10 ^ 5 = 15`，对应 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    unsigned long long k;
    cin >> n >> k;
    unsigned long long g = k ^ (k >> 1);
    for (int i = n - 1; i >= 0; --i) {
        cout << ((g >> i) & 1ULL);
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '格雷码的第 `k` 项有简洁的位运算通项公式：`g(k) = k ^ (k >> 1)`。',
        '当 `n` 高达 `60` 时，`k` 会超过 32 位范围，必须使用 `unsigned long long`。',
        '输出时从第 `n - 1` 位到第 `0` 位依次提取 `(g >> i) & 1ULL`，即可自动完成前导补零。',
      ],
      cases: [
        ['三位第 0 项', '3 0'],
        ['三位第 1 项', '3 1'],
        ['三位第 5 项', '3 5'],
        ['四位第 10 项', '4 10'],
        ['最小位宽 1 第 0 项', '1 0'],
        ['最小位宽 1 第 1 项', '1 1'],
        ['四位末项', '4 15'],
        ['八位随机项', `8 ${rng.int(16, 250)}`],
        ['十位边界 511', '10 511'],
        ['十位边界 512', '10 512'],
        ['十六位随机项', `16 ${rng.int(1000, 65000)}`],
        ['三十二位中间值', `32 ${(1n << 31n).toString()}`],
        ['四十位随机大数', `40 ${(BigInt(rng.int(100000, 999999)) * 1000000n + BigInt(rng.int(0, 999999))).toString()}`],
        ['五十位末项前一项', `50 ${((1n << 50n) - 2n).toString()}`],
        ['六十位中间值 2^59', `60 ${(1n << 59n).toString()}`],
        ['六十位最大下标 2^60-1', `60 ${((1n << 60n) - 1n).toString()}`],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-1-d');
    push({
      parentSlug: 'g3-matrix-1',
      partNo: 4,
      grade: 3,
      title: '编码与进制拓展：罗马数字转整数',
      desc: '罗马数字由七种字符组成：`I=1, V=5, X=10, L=50, C=100, D=500, M=1000`。\n\n通常大值在左、小值在右，将各位数值相加即可；但存在六种减法规则：`IV=4, IX=9, XL=40, XC=90, CD=400, CM=900`。给定一个 `[1, 3999]` 范围内的标准罗马数字字符串，请输出其对应的阿拉伯整数。',
      input: '一行一个标准大写罗马数字字符串 `s`。',
      output: '一行一个正整数，表示对应的十进制数值。',
      range: '结果在 `[1, 3999]` 范围内。',
      sampleNotes: [
        '`III` 表示 `1 + 1 + 1 = {{OUT}}`。',
        '`IV` 使用减法规则，`5 - 1 = {{OUT}}`。',
        '`LVIII` 表示 `50 + 5 + 3 = {{OUT}}`。',
        '`MCMXCIV` 表示 `1000 + 900 + 90 + 4 = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int romanVal(char c) {
    switch (c) {
        case 'I': return 1;
        case 'V': return 5;
        case 'X': return 10;
        case 'L': return 50;
        case 'C': return 100;
        case 'D': return 500;
        case 'M': return 1000;
    }
    return 0;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    int ans = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        int cur = romanVal(s[i]);
        if (i + 1 < s.size() && cur < romanVal(s[i + 1])) {
            ans -= cur;
        } else {
            ans += cur;
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '用函数或数组建立字符 `I, V, X, L, C, D, M` 到数值的映射。',
        '从左到右扫描：如果当前字符数值**小于**下一个字符数值，就减去当前值；否则加上当前值。',
        '最后一个字符后面没有字符，一定要直接加上它的数值。',
      ],
      cases: [
        ['连续三个一', 'III'],
        ['减法规则四', 'IV'],
        ['混合加法五十八', 'LVIII'],
        ['复杂组合 1994', 'MCMXCIV'],
        ['最小值 1', 'I'],
        ['减法规则 9', 'IX'],
        ['四十 XL', 'XL'],
        ['九十 XC', 'XC'],
        ['四百四十四个', 'CDXLIV'],
        ['九百九十九', 'CMXCIX'],
        ['随机百位', makeRoman(rng.int(100, 399))],
        ['随机五百段', makeRoman(rng.int(500, 899))],
        ['年份 1776', makeRoman(1776)],
        ['年份 2026', makeRoman(2026)],
        ['随机两千段', makeRoman(rng.int(2100, 2999))],
        ['全减法高值 3449', makeRoman(3449)],
        ['最长表示 3888', makeRoman(3888)],
        ['最大值 3999', 'MMMCMXCIX'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-1-e');
    push({
      parentSlug: 'g3-matrix-1',
      partNo: 5,
      grade: 3,
      title: '编码与进制拓展：负二进制编码',
      desc: '负二进制（base `-2`）可以在**不使用负号**的情况下表示任意正负整数：字符串 `d_{m} ... d_1 d_0`（每位 `d_i` 为 `0` 或 `1`）代表的值为 `sum_{i=0}^{m} d_i * (-2)^i`。\n\n给定一个有符号整数 `n`，请输出它的负二进制表示，不得包含多余的前导零（`n = 0` 时输出 `0`）。',
      input: '一行一个有符号整数 `n`。',
      output: '一行一个仅含 `0` 与 `1` 的字符串，表示 `n` 的负二进制编码。',
      range: '`-10^18 <= n <= 10^18`。',
      sampleNotes: [
        '`2 = 1*(-2)^2 + 1*(-2)^1 + 0*(-2)^0`，输出 `{{OUT}}`。',
        '`-1 = 1*(-2)^1 + 1*(-2)^0`，输出 `{{OUT}}`。',
        '`0` 的负二进制编码为 `{{OUT}}`。',
        '`3 = 1*(-2)^2 + 1*(-2)^1 + 1*(-2)^0`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    if (n == 0) {
        cout << "0\\n";
        return 0;
    }
    string res;
    while (n != 0) {
        long long r = n % (-2);
        n /= (-2);
        if (r < 0) {
            r += 2;
            n += 1;
        }
        res.push_back(char('0' + r));
    }
    reverse(res.begin(), res.end());
    cout << res << '\\n';
    return 0;
}
`,
      hints: [
        '类比十进制转二进制，每次对 `-2` 做带余除法：`r = n % (-2)`，`n /= (-2)`。',
        'C++ 中余数 `r` 可能为 `-1`；由于 `n = q*(-2) + (-1) = (q+1)*(-2) + 1`，当 `r < 0` 时应令 `r += 2` 且 `n += 1`。',
        '记得特判 `n == 0` 直接输出 `0`，最后将收集到的数位字符串反转。',
      ],
      cases: [
        ['小正数 2', '2'],
        ['最小负数 -1', '-1'],
        ['零值 0', '0'],
        ['小正数 3', '3'],
        ['小正数 1', '1'],
        ['小负数 -2', '-2'],
        ['小负数 -3', '-3'],
        ['小正数 4', '4'],
        ['小负数 -13', '-13'],
        ['小正数 42', '42'],
        ['经典值 255', '255'],
        ['对称负值 -255', '-255'],
        ['较大正数 1024', '1024'],
        ['较大负数 -1024', '-1024'],
        ['随机百万正数', String(rng.int(100000, 9999999))],
        ['随机百万负数', String(-rng.int(100000, 9999999))],
        ['大负值 -10^12', '-1000000000000'],
        ['大正值 10^15', '1000000000000000'],
        ['极小边界 -10^18', '-1000000000000000000'],
        ['极大边界 10^18', '1000000000000000000'],
      ],
    });
  }

  // =========================================================================
  // 2. g3-matrix-2 — 位运算掩码专项
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-2');
    const makeQueries = (arr) => lines(arr.length, ...arr);
    const randMix = (cnt, maxExp) => {
      const a = [];
      for (let i = 0; i < cnt; i++) {
        const mode = rng.int(0, 3);
        const e = rng.int(0, maxExp);
        const p = 1n << BigInt(e);
        if (mode === 0) a.push(p.toString());
        else if (mode === 1) a.push((p - 1n).toString());
        else if (mode === 2) a.push((p + 1n).toString());
        else a.push((-p).toString());
      }
      return a;
    };
    push({
      parentSlug: 'g3-matrix-2',
      partNo: 1,
      grade: 3,
      title: '位运算掩码专项：判定二的整数次幂',
      desc: '如果一个整数 `x` 可以写成 `2^k`（其中 `k` 为非负整数），就称 `x` 是 **2 的整数次幂**（例如 `1, 2, 4, 8, ...`）。注意 `0` 和所有负数都不是 2 的整数次幂。\n\n给出 `T` 次查询，请对每个 `x` 判断它是否为 2 的整数次幂。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个整数 `x`。',
      output: '共 `T` 行，若对应 `x` 是 2 的整数次幂输出 `YES`，否则输出 `NO`。',
      range: '`1 <= T <= 200`，`-10^18 <= x <= 10^18`。',
      sampleNotes: [
        '`1 = 2^0` 是 2 的整数次幂；`2 = 2^1` 也是；`3` 不是，依次输出 `{{OUT}}`。',
        '`0` 和负数 `-8` 都不是 2 的整数次幂；`16 = 2^4` 是，依次输出 `{{OUT}}`。',
        '`1024 = 2^10` 是，`1023` 和 `1025` 都不是，依次输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int T;
    cin >> T;
    while (T--) {
        long long x;
        cin >> x;
        if (x > 0 && (x & (x - 1)) == 0) cout << "YES\\n";
        else cout << "NO\\n";
    }
    return 0;
}
`,
      hints: [
        '正整数 `x` 是 2 的整数次幂，当且仅当它的二进制表示中**恰好只有一个 1**。',
        '利用经典位运算技巧：`x & (x - 1)` 会消掉 `x` 二进制中最低位的 `1`。',
        '务必先判断 `x > 0`，否则 `x = 0` 或负数会误判或触发减一溢出。',
      ],
      cases: [
        ['最小正整数', makeQueries(['1', '2', '3'])],
        ['零与负数边界', makeQueries(['0', '-8', '16'])],
        ['1024 附近判定', makeQueries(['1023', '1024', '1025'])],
        ['负一与负二的幂', makeQueries(['-1', '-2', '-4', '-1024', '0'])],
        ['前十个正整数', makeQueries(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])],
        ['2^30 附近整数', makeQueries(['1073741823', '1073741824', '1073741825', '2147483647'])],
        ['随机 20 组中数', makeQueries(randMix(20, 25))],
        ['2^31 至 2^40 幂', makeQueries([31, 32, 33, 35, 38, 40].flatMap((e) => [(1n << BigInt(e)).toString(), ((1n << BigInt(e)) - 1n).toString()]))],
        ['随机 50 组混合', makeQueries(randMix(50, 45))],
        ['大奇数与偶数混合', makeQueries(['999999999999999999', '-999999999999999999', (1n << 50n).toString(), (1n << 55n).toString(), (1n << 59n).toString()])],
        ['随机 100 组大数', makeQueries(randMix(100, 58))],
        ['满规模 200 组压测', makeQueries(randMix(200, 59))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-2-b');
    const bigRand = (bits) => {
      let v = 0n;
      for (let i = 0; i < bits; i++) {
        if (rng.bool(0.5)) v |= (1n << BigInt(i));
      }
      return v.toString();
    };
    push({
      parentSlug: 'g3-matrix-2',
      partNo: 2,
      grade: 3,
      title: '位运算掩码专项：翻转区间二进制位',
      desc: '非负整数 `x` 的二进制位从最低位（最右侧）起编号为 `0, 1, 2, ...`。\n\n给定 `x` 以及闭区间 `[l, r]`，请把 `x` 的二进制第 `l` 位到第 `r` 位（包含两端）全部按位翻转（`0` 变 `1`，`1` 变 `0`），其余位保持不变，输出翻转后的十进制整数。',
      input: '一行三个整数 `x l r`。',
      output: '一行一个非负整数，表示翻转区间位后的结果。',
      range: '`0 <= x < 2^60`，`0 <= l <= r <= 59`。',
      sampleNotes: [
        '`5` 的二进制是 `0101`，翻转 `[0, 1]` 后变为 `0110`，即 `{{OUT}}`。',
        '`0` 翻转 `[2, 4]` 得到二进制 `11100`，即 `{{OUT}}`。',
        '`15`（`1111`）翻转 `[0, 3]` 后全部变 `0`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    unsigned long long x;
    int l, r;
    cin >> x >> l >> r;
    int len = r - l + 1;
    unsigned long long mask = ((1ULL << len) - 1ULL) << l;
    cout << (x ^ mask) << '\\n';
    return 0;
}
`,
      hints: [
        '用异或运算 `^` 翻转指定位：与 `1` 异或会翻转，与 `0` 异或保持不变。',
        '长度为 `len = r - l + 1` 的连续 `1` 掩码可写为 `(1ULL << len) - 1ULL`，再左移 `l` 位对齐区间。',
        '务必使用 `1ULL` 而非 `1`，防止 `len >= 31` 或左移超过 31 位时溢出。',
      ],
      cases: [
        ['翻转低两位', '5 0 1'],
        ['零值翻转中间段', '0 2 4'],
        ['全翻转清零', '15 0 3'],
        ['单 bit 翻转 0->1', '0 0 0'],
        ['单 bit 翻转 1->0', '8 3 3'],
        ['字节高四位翻转', '170 4 7'],
        ['跨越 16 位边界', '65535 12 20'],
        ['随机 24 位翻转', `${rng.int(0, 16777215)} 3 19`],
        ['跨越 32 位边界', `${bigRand(35)} 28 34`],
        ['全低 32 位翻转', `${bigRand(32)} 0 31`],
        ['高位单 bit 翻转 59', `0 59 59`],
        ['随机 50 位中段翻转', `${bigRand(50)} 10 42`],
        ['60 位最大值全翻转', `${((1n << 60n) - 1n).toString()} 0 59`],
        ['零值全 60 位翻转', '0 0 59'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-2-c');
    const randPairList = (t, maxBits) => {
      const outLines = [];
      for (let i = 0; i < t; i++) {
        let l = 0n;
        for (let b = 0; b < maxBits; b++) {
          if (rng.bool(0.5)) l |= (1n << BigInt(b));
        }
        const deltaBits = rng.int(0, Math.min(20, maxBits));
        let d = 0n;
        for (let b = 0; b < deltaBits; b++) {
          if (rng.bool(0.5)) d |= (1n << BigInt(b));
        }
        let r = l + d;
        const limit = 1000000000000000000n;
        if (r > limit) r = limit;
        if (l > r) l = r;
        outLines.push(`${l.toString()} ${r.toString()}`);
      }
      return lines(t, ...outLines);
    };
    push({
      parentSlug: 'g3-matrix-2',
      partNo: 3,
      grade: 3,
      title: '位运算掩码专项：区间按位与公共前缀',
      desc: '给定 `T` 组查询，每组包含两个非负整数 `L` 和 `R`（`L <= R`）。\n\n请你计算闭区间 `[L, R]` 内所有整数**按位与**的结果，即 `L & (L + 1) & ... & R`。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行两个整数 `L` 和 `R`。',
      output: '共 `T` 行，每行输出对应区间按位与的结果。',
      range: '`1 <= T <= 200`，`0 <= L <= R <= 10^18`。',
      sampleNotes: [
        '`5 & 6 & 7 = (101 & 110 & 111)_2 = (100)_2 = {{OUT}}`。',
        '`L = R = 0` 时结果为 `{{OUT}}`。',
        '`1 & 2 = {{OUT}}`，因为它们在二进制下没有共同的高位前缀。',
        '`10 & 11 = (1010 & 1011)_2 = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int T;
    cin >> T;
    while (T--) {
        unsigned long long l, r;
        cin >> l >> r;
        int shift = 0;
        while (l < r) {
            l >>= 1;
            r >>= 1;
            ++shift;
        }
        cout << (l << shift) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '只要 `L < R`，区间 `[L, R]` 内至少某一位同时出现过 `0` 和 `1`，按位与后该位及其低位全会变为 `0`。',
        '因此答案就是 `L` 和 `R` 在二进制下的**最长公共前缀**，低位全部补 `0`。',
        '不断将 `L` 和 `R` 同时右移并记录次数 `shift`，直到 `L == R`，最后输出 `L << shift`。',
      ],
      cases: [
        ['样例 5 到 7', lines(1, '5 7')],
        ['零点区间', lines(1, '0 0')],
        ['相邻跨位 1 到 2', lines(1, '1 2')],
        ['相邻同前缀 10 到 11', lines(1, '10 11')],
        ['单点与跨幂边界', lines(3, '8 8', '7 8', '15 16')],
        ['中小区间组合', lines(5, '0 100', '12 15', '24 27', '100 105', '250 255')],
        ['随机 15 组 16 位', randPairList(15, 16)],
        ['跨 2^30 边界', lines(4, '1073741823 1073741824', '1073741824 1073741825', '1073741824 1073741900', '2147483640 2147483647')],
        ['随机 30 组 30 位', randPairList(30, 30)],
        ['随机 50 组 40 位', randPairList(50, 40)],
        ['大数相同端点', lines(3, '999999999999999999 999999999999999999', '1000000000000000000 1000000000000000000', '576460752303423488 576460752303423488')],
        ['跨 2^59 边界', lines(2, '576460752303423487 576460752303423488', '576460752303423488 1000000000000000000')],
        ['随机 80 组 50 位', randPairList(80, 50)],
        ['随机 120 组 58 位', randPairList(120, 58)],
        ['全范围 0 到 10^18', lines(2, '0 1000000000000000000', '1 1000000000000000000')],
        ['满规模 200 组大数', randPairList(200, 59)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-2-d');
    const makeSub = (arr, s) => lines(`${arr.length} ${s}`, space(arr));
    push({
      parentSlug: 'g3-matrix-2',
      partNo: 4,
      grade: 3,
      title: '位运算掩码专项：和为目标值的子集数',
      desc: '给定 `n` 个整数 `a_1, a_2, ..., a_n` 和目标值 `S`。\n\n请使用二进制掩码枚举所有**非空子集**（每个元素至多选一次，不同下标算不同元素），统计元素之和恰好等于 `S` 的非空子集个数。',
      input: '第一行两个整数 `n` 和 `S`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示满足元素和等于 `S` 的非空子集总数。',
      range: '`1 <= n <= 15`，`-10^7 <= a_i <= 10^7`，`-10^9 <= S <= 10^9`。',
      sampleNotes: [
        '元素 `{1, 2}` 和 `{3}` 的和均为 `3`，共 `{{OUT}}` 个非空子集。',
        '所有非空子集的和都不等于 `0`，输出 `{{OUT}}`。',
        '两个 `0` 可以选第 1 个、第 2 个或两个都选，共 `{{OUT}}` 个非空子集和为 `0`。',
        '`{-1, 1}`、`{-2, 2}` 和 `{-1, 1, -2, 2}` 等的和均为 `0`，共 `{{OUT}}` 个。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long S;
    cin >> n >> S;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int total = 1 << n;
    long long ans = 0;
    for (int mask = 1; mask < total; ++mask) {
        long long sum = 0;
        for (int i = 0; i < n; ++i) {
            if ((mask >> i) & 1) sum += a[i];
        }
        if (sum == S) ++ans;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '`n <= 15` 时总子集数最多只有 `2^15 = 32768`，可以直接枚举整数掩码 `mask`（从 `1` 到 `(1 << n) - 1`）。',
        '题目要求统计**非空**子集，所以掩码应从 `1` 开始，跳过 `mask = 0`。',
        '判断第 `i` 个元素是否被选中用 `(mask >> i) & 1`，子集和用 `long long` 累加防溢出。',
      ],
      cases: [
        ['简单三元素', makeSub([1, 2, 3], 3)],
        ['无解目标零', makeSub([1, 2, 4], 0)],
        ['全零双元素', makeSub([0, 0], 0)],
        ['正负抵消目标零', makeSub([-1, 1, -2, 2], 0)],
        ['单元素命中', makeSub([42], 42)],
        ['单元素未命中', makeSub([42], -42)],
        ['全相同正数', makeSub([5, 5, 5, 5, 5], 10)],
        ['全相同负数', makeSub([-3, -3, -3, -3], -9)],
        ['8 个随机小整数', makeSub(rng.arr(8, -10, 10), 0)],
        ['10 个全零极限重复', makeSub(new Array(10).fill(0), 0)],
        ['10 个随机含正负', makeSub(rng.arr(10, -20, 20), 5)],
        ['12 个二进制权重', makeSub([1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048], 2026)],
        ['12 个大数相加', makeSub([10000000, 10000000, -10000000, 5000000, -5000000, 1, -1, 2, -2, 3, -3, 0], 0)],
        ['14 个随机整数', makeSub(rng.arr(14, -50, 50), 12)],
        ['15 个全 1 选 7 个', makeSub(new Array(15).fill(1), 7)],
        ['15 个全 0 目标 0', makeSub(new Array(15).fill(0), 0)],
        ['15 个对称大数', makeSub([10000000, -10000000, 9999999, -9999999, 8888888, -8888888, 7777777, -7777777, 1, -1, 2, -2, 3, -3, 5], 5)],
        ['15 个随机大范围', makeSub(rng.arr(15, -1000000, 1000000), 0)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-2-e');
    push({
      parentSlug: 'g3-matrix-2',
      partNo: 5,
      grade: 3,
      title: '位运算掩码专项：三倍数组中找唯一数',
      desc: '给定一个长度为 `n` 的整数数组（`n` 满足 `n % 3 == 1`），除了**一个**整数恰好出现 `1` 次外，其余每个整数都恰好出现 `3` 次。\n\n请你找出并输出那个只出现一次的整数。提示：可以按二进制的每一位统计出现 `1` 的次数再对 `3` 取模。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示只出现一次的那个数。',
      range: '`1 <= n <= 1501`（`n % 3 == 1`），`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '`2` 出现了 3 次，只有 `3` 出现 1 次，输出 `{{OUT}}`。',
        '`-5` 和 `9` 各出现 3 次，唯一数是 `{{OUT}}`。',
        '数组只有一个元素时，唯一数就是它本身 `{{OUT}}`。',
        '`0` 出现 3 次，负数 `-1` 只出现 1 次，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    unsigned int ans = 0;
    for (int b = 0; b < 32; ++b) {
        int cnt = 0;
        for (int i = 0; i < n; ++i) {
            if ((static_cast<unsigned int>(a[i]) >> b) & 1u) ++cnt;
        }
        if (cnt % 3 != 0) ans |= (1u << b);
    }
    long long res = static_cast<long long>(ans);
    if (ans & (1u << 31)) res -= (1LL << 32);
    cout << res << '\\n';
    return 0;
}
`,
      hints: [
        '出现 `3` 次的数在二进制的每一位上对 `1` 的贡献都是 `3` 的倍数。',
        '逐位遍历第 `0 ~ 31` 位，统计数组中该位为 `1` 的个数 `cnt`；若 `cnt % 3 != 0`，则唯一数的该位一定是 `1`。',
        '处理负数时先转为 `unsigned int` 再右移，最后若第 `31` 位为 `1`，减去 `2^32` 还原回有符号整数。',
      ],
      cases: [
        ['四元素正数', lines(4, '2 2 3 2')],
        ['含负数七元素', lines(7, '-5 9 9 -5 -5 7 9')],
        ['单元素数组', lines(1, '42')],
        ['零出现三次负一唯一', lines(4, '0 0 -1 0')],
        ['唯一数为零', lines(7, '10 10 0 -3 -3 10 -3')],
        ['最小负数边界', lines(7, '-1000000000 5 5 5 8 8 8')],
        ['最大正数边界', lines(7, '1000000000 -7 -7 -7 3 3 3')],
        ['随机 5 对正数', makeTripleUniqueInput(rng, 5, 1, 100, 77)],
        ['随机 10 对正负', makeTripleUniqueInput(rng, 10, -100, 100, -49)],
        ['随机 20 对零唯一', makeTripleUniqueInput(rng, 20, -1000, 1000, 0)],
        ['随机 30 对大数', makeTripleUniqueInput(rng, 30, -1000000, 1000000, 999999)],
        ['随机 50 对负大数', makeTripleUniqueInput(rng, 50, -100000000, 100000000, -87654321)],
        ['随机 80 对混合', makeTripleUniqueInput(rng, 80, -1000000000, 1000000000, 123456789)],
        ['随机 120 对混合', makeTripleUniqueInput(rng, 120, -1000000000, 1000000000, -999999999)],
        ['随机 160 对正数', makeTripleUniqueInput(rng, 160, 0, 1000000000, 536870912)],
        ['随机 220 对混合', makeTripleUniqueInput(rng, 220, -1000000000, 1000000000, -536870912)],
        ['随机 300 对混合', makeTripleUniqueInput(rng, 300, -1000000000, 1000000000, 987654321)],
        ['随机 380 对大负数', makeTripleUniqueInput(rng, 380, -1000000000, 1000000000, -1000000000)],
        ['随机 450 对极值', makeTripleUniqueInput(rng, 450, -1000000000, 1000000000, 1000000000)],
        ['满规模 500 对压测', makeTripleUniqueInput(rng, 500, -1000000000, 1000000000, -314159265)],
      ],
    });
  }

  // =========================================================================
  // 3. g3-matrix-3 — 前缀和与子段拓展
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-3');
    const makeEvenCase = (n, q, lo, hi) => {
      const a = rng.arr(n, lo, hi);
      const qs = [];
      for (let i = 0; i < q; i++) {
        let l = rng.int(1, n);
        let r = rng.int(1, n);
        if (l > r) [l, r] = [r, l];
        qs.push(`${l} ${r}`);
      }
      return lines(`${n} ${q}`, space(a), ...qs);
    };
    push({
      parentSlug: 'g3-matrix-3',
      partNo: 1,
      grade: 3,
      title: '前缀和与子段拓展：区间偶数计数查询',
      desc: '给定一个长度为 `n` 的整数数组 `a[1..n]`（下标从 `1` 开始），以及 `q` 次查询。\n\n每次查询给出闭区间 `[l, r]`，请你快速回答该区间内有多少个**偶数**。注意 `0` 和负偶数（如 `-4`）都是偶数。',
      input: '第一行两个整数 `n` 和 `q`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。\n接下来 `q` 行，每行两个整数 `l` 和 `r`。',
      output: '共 `q` 行，每行输出对应区间内的偶数个数。',
      range: '`1 <= n, q <= 1000`，`-10^9 <= a_i <= 10^9`，`1 <= l <= r <= n`。',
      sampleNotes: [
        '区间 `[1, 4]` 含偶数 `2, 4`，共 `2` 个；`[2, 5]` 含偶数 `2, 4`，共 `2` 个；输出 `{{OUT}}`。',
        '区间内 `0, -2, -4` 均为偶数，按区间输出 `{{OUT}}`。',
        '单元素奇数为 `0`，单元素偶数为 `1`，依次输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    cin >> n >> q;
    vector<int> pref(n + 1, 0);
    for (int i = 1; i <= n; ++i) {
        long long x;
        cin >> x;
        pref[i] = pref[i - 1] + (x % 2 == 0 ? 1 : 0);
    }
    while (q--) {
        int l, r;
        cin >> l >> r;
        cout << (pref[r] - pref[l - 1]) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '把每个偶数视作 `1`，每个奇数视作 `0`，构建前缀和数组 `pref`。',
        '在 C++ 中判断负数是否为偶数也可以直接写 `x % 2 == 0`（`-4 % 2 == 0`，`-3 % 2 == -1 != 0`）。',
        '每次查询 `[l, r]` 只需 `O(1)` 输出 `pref[r] - pref[l - 1]`。',
      ],
      cases: [
        ['正整数基础查询', lines('5 2', '1 2 3 4 5', '1 4', '2 5')],
        ['零与负偶数判定', lines('5 3', '0 -1 -2 -3 -4', '1 5', '1 3', '2 4')],
        ['单点奇偶测试', lines('2 2', '7 -8', '1 1', '2 2')],
        ['全奇数无偶数', lines('8 3', '1 3 5 -7 -9 11 13 15', '1 8', '2 6', '5 5')],
        ['全偶数大数组', lines('10 4', '0 2 -4 6 -8 10 -12 14 -16 18', '1 10', '3 7', '1 1', '10 10')],
        ['交替奇偶数组', makeEvenCase(30, 20, -50, 50)],
        ['随机 100 长度', makeEvenCase(100, 50, -1000, 1000)],
        ['随机 200 长度', makeEvenCase(200, 100, -100000, 100000)],
        ['随机 400 长度', makeEvenCase(400, 200, -1000000, 1000000)],
        ['随机 600 长度', makeEvenCase(600, 400, -100000000, 100000000)],
        ['随机 800 长度', makeEvenCase(800, 600, -1000000000, 1000000000)],
        ['满规模 1000 压测', makeEvenCase(1000, 1000, -1000000000, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-3-b');
    const makeZeroGroups = (groups) => {
      const outL = [String(groups.length)];
      for (const arr of groups) {
        outL.push(String(arr.length));
        outL.push(space(arr));
      }
      return lines(...outL);
    };
    const makeNoZero = (n) => new Array(n).fill(0).map((_, i) => (i % 2 === 0 ? 10 : 1));
    push({
      parentSlug: 'g3-matrix-3',
      partNo: 2,
      grade: 3,
      title: '前缀和与子段拓展：是否存在零和子数组',
      desc: '给定 `T` 组测试数据。每组给出一个长度为 `n` 的整数数组 `a`，请你判断是否存在至少一个**非空连续子数组**，其元素之和恰好等于 `0`。',
      input: '第一行一个整数 `T`。\n接下来 `T` 组，每组两行：第一行一个整数 `n`，第二行 `n` 个整数 `a_1, ..., a_n`。',
      output: '共 `T` 行，每组若存在和为 `0` 的非空连续子数组输出 `YES`，否则输出 `NO`。',
      range: '`1 <= T <= 20`，`1 <= n`，所有组 `sum(n) <= 2000`，`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '第一组子数组 `[-3, 1, 2]` 和为 `0`；第二组全为正数无解；输出 `{{OUT}}`。',
        '单元素 `0` 本身构成和为 `0` 的非空子数组；单元素 `5` 不是；输出 `{{OUT}}`。',
        '前缀和重复出现时说明中间子段和为 `0`，依次输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int T;
    cin >> T;
    while (T--) {
        int n;
        cin >> n;
        unordered_set<long long> seen;
        seen.insert(0);
        long long pref = 0;
        bool ok = false;
        for (int i = 0; i < n; ++i) {
            long long x;
            cin >> x;
            pref += x;
            if (seen.count(pref)) ok = true;
            seen.insert(pref);
        }
        cout << (ok ? "YES" : "NO") << '\\n';
    }
    return 0;
}
`,
      hints: [
        '如果两个不同位置的前缀和相等（`pref[r] == pref[l - 1]`），那么区间 `[l, r]` 的子数组和就是 `0`。',
        '开始前先把 `pref[0] = 0` 放入集合，这样就能正确检测从下标 `1` 开始的零和前缀。',
        '元素绝对值可达 `10^9`，前缀和必须用 `long long` 存储，并用 `unordered_set<long long>` 在 `O(n)` 时间内查重。',
      ],
      cases: [
        ['样例有解与无解', makeZeroGroups([[4, 2, -3, 1, 2], [1, 2, 3]])],
        ['单元素零与非零', makeZeroGroups([[0], [5]])],
        ['前缀抵消判定', makeZeroGroups([[3, -1, -2, 7], [-5, -2, -1]])],
        ['末尾两数抵消', makeZeroGroups([[10, 20, 30, -30]])],
        ['全负数无解', makeZeroGroups([[-1, -2, -3, -4, -5], [-100]])],
        ['全大数防溢出有解', makeZeroGroups([[1000000000, 1000000000, -1000000000, -1000000000]])],
        ['大数无解边界', makeZeroGroups([[1000000000, 1000000000, -999999999], [999999999, -1000000000]])],
        ['五组小规模混合', makeZeroGroups([rng.arr(10, -5, 5), rng.arr(10, 1, 10), rng.arr(12, -3, 3), rng.arr(8, -10, -1), [1, 2, 3, -6]])],
        ['十组中等规模', makeZeroGroups(Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? rng.arr(20, -10, 10) : rng.arr(20, 1, 50))))],
        ['长数组无零和', makeZeroGroups([makeNoZero(200)])],
        ['长数组首尾相消', makeZeroGroups([[1000000000, ...new Array(298).fill(1), -1000000298]])],
        ['20 组随机小数组', makeZeroGroups(Array.from({ length: 20 }, (_, i) => (i % 3 === 0 ? rng.arr(30, -100, 100) : rng.arr(30, 1, 100))))],
        ['千长度仅末两项抵消', makeZeroGroups([[...new Array(998).fill(100), 1000000000, -1000000000]])],
        ['满规模 2000 正数无解', makeZeroGroups([makeNoZero(2000)])],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-3-c');
    const makeKCase = (arr, k) => lines(`${arr.length} ${k}`, space(arr));
    push({
      parentSlug: 'g3-matrix-3',
      partNo: 3,
      grade: 3,
      title: '前缀和与子段拓展：和为 K 的子数组个数',
      desc: '给定一个长度为 `n` 的整数数组 `a`（可能含有**负数和 0**）以及一个目标整数 `k`。\n\n请你统计有多少个**非空连续子数组**的元素之和恰好等于 `k`。',
      input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示和恰好等于 `k` 的连续子数组个数。',
      range: '`1 <= n <= 1800`，`-10^9 <= a_i <= 10^9`，`-10^{13} <= k <= 10^{13}`。',
      sampleNotes: [
        '子数组 `[1, 1]` 有两个（位置 1~2 和 2~3），输出 `{{OUT}}`。',
        '子数组 `[1, 2]` 和 `[3]` 的和都为 `3`，输出 `{{OUT}}`。',
        '包含负数时 `[1, -1, 0]`、`[1, -1]`、`[0]` 和为 `0`，输出 `{{OUT}}`。',
        '三个 `0` 的任意非空子数组和都为 `0`，共 `3 * 4 / 2 = {{OUT}}` 个。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    cin >> n >> k;
    unordered_map<long long, long long> cnt;
    cnt[0] = 1;
    long long pref = 0, ans = 0;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        pref += x;
        auto it = cnt.find(pref - k);
        if (it != cnt.end()) ans += it->second;
        cnt[pref]++;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '因为数组里可能包含负数，双指针/滑动窗口不具有单调性，不能直接使用。',
        '维护当前前缀和 `pref`，若之前某个前缀和等于 `pref - k`，则它们之间的子数组和恰好为 `k`。',
        '用 `unordered_map<long long, long long>` 记录每个前缀和出现的次数，并提前放入 `cnt[0] = 1`。',
      ],
      cases: [
        ['连续三个 1 求和 2', makeKCase([1, 1, 1], 2)],
        ['基础正数求和 3', makeKCase([1, 2, 3], 3)],
        ['正负抵消求和 0', makeKCase([1, -1, 0], 0)],
        ['全零数组求和 0', makeKCase([0, 0, 0], 0)],
        ['单元素命中', makeKCase([-5], -5)],
        ['单元素无解', makeKCase([5], -5)],
        ['交替 1 和 -1', makeKCase([1, -1, 1, -1, 1, -1, 1, -1], 0)],
        ['大数防溢出', makeKCase([1000000000, 1000000000, 1000000000, -1000000000], 2000000000)],
        ['随机 30 元素', makeKCase(rng.arr(30, -5, 5), 0)],
        ['随机 100 元素', makeKCase(rng.arr(100, -10, 10), 5)],
        ['全 1 数组求 100', makeKCase(new Array(200).fill(1), 100)],
        ['全 0 规模 500', makeKCase(new Array(500).fill(0), 0)],
        ['随机 500 大数', makeKCase(rng.arr(500, -100, 100), 10)],
        ['随机 1000 交替', makeKCase(Array.from({ length: 1000 }, (_, i) => (i % 2 === 0 ? 1000000 : -1000000)), 0)],
        ['满规模全零 1800', makeKCase(new Array(1800).fill(0), 0)],
        ['满规模 1800 大范围', makeKCase(rng.arr(1800, -1000000000, 1000000000), 0)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-3-d');
    const makeSCase = (arr, s) => lines(`${arr.length} ${s}`, space(arr));
    push({
      parentSlug: 'g3-matrix-3',
      partNo: 4,
      grade: 3,
      title: '前缀和与子段拓展：和不超过 S 的最长子段',
      desc: '给定一个长度为 `n` 的**非负整数**数组 `a` 和一个非负整数上限 `S`。\n\n请你求出元素之和**不超过 `S`** 的最长连续子数组长度。如果没有任何单个元素 `<= S`，则输出 `0`。',
      input: '第一行两个整数 `n` 和 `S`。\n第二行 `n` 个非负整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示最长合法连续子数组的长度。',
      range: '`1 <= n <= 2000`，`0 <= a_i <= 10^9`，`0 <= S <= 10^{15}`。',
      sampleNotes: [
        '最长合法子段是 `[1, 2, 1]`（和为 4）或 `[2, 1, 1]`，长度为 `{{OUT}}`。',
        '所有元素都大于 `S = 2`，没有合法非空子段，输出 `{{OUT}}`。',
        '`S = 0` 时只能选连续的 `0`，最长 `[0, 0]` 长度为 `{{OUT}}`。',
        '整个数组之和恰好等于 `S`，最长长度为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long S;
    cin >> n >> S;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long sum = 0;
    int l = 0, ans = 0;
    for (int r = 0; r < n; ++r) {
        sum += a[r];
        while (l <= r && sum > S) {
            sum -= a[l];
            ++l;
        }
        if (r - l + 1 > ans) ans = r - l + 1;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '因为所有元素**非负**，窗口右端点右移时窗口和单调不减，可以使用滑动窗口（或前缀和 + 二分）。',
        '每次把右端点 `a[r]` 加入窗口和 `sum`，当 `sum > S` 时不断移动左端点 `l` 并减去 `a[l]`。',
        '注意当 `a[r] > S` 时，内层循环会把 `l` 推到 `r + 1`，此时 `r - l + 1 == 0`，不会误更新答案。',
      ],
      cases: [
        ['基础子段', makeSCase([1, 2, 1, 1, 3], 4)],
        ['全超上限无解', makeSCase([5, 6, 7], 2)],
        ['上限为零含连续零', makeSCase([1, 0, 0, 2, 0], 0)],
        ['整段恰好达标', makeSCase([2, 3, 5], 10)],
        ['单元素刚好达标', makeSCase([7], 7)],
        ['单元素略超上限', makeSCase([8], 7)],
        ['全零数组上限为零', makeSCase(new Array(20).fill(0), 0)],
        ['大数防溢出', makeSCase([1000000000, 1000000000, 1000000000], 2000000000)],
        ['两段之间大障壁', makeSCase([1, 1, 1, 100, 1, 1, 1, 1], 5)],
        ['随机 50 元素', makeSCase(rng.arr(50, 0, 20), 60)],
        ['随机 150 元素', makeSCase(rng.arr(150, 0, 50), 300)],
        ['递增数组上限小', makeSCase(Array.from({ length: 200 }, (_, i) => i + 1), 1000)],
        ['随机 500 大数', makeSCase(rng.arr(500, 0, 1000000), 10000000)],
        ['单峰超大元素数组', makeSCase([...new Array(400).fill(1), 1000000000, ...new Array(400).fill(1)], 500)],
        ['随机 1000 元素', makeSCase(rng.arr(1000, 0, 100000000), 5000000000)],
        ['随机 1500 大数', makeSCase(rng.arr(1500, 0, 1000000000), 20000000000)],
        ['满规模 2000 全超大', makeSCase(new Array(2000).fill(1000000000), 2000000000000)],
        ['满规模 2000 极限随机', makeSCase(rng.arr(2000, 0, 1000000000), 100000000000)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-3-e');
    const makeCirc = (arr) => lines(arr.length, space(arr));
    push({
      parentSlug: 'g3-matrix-3',
      partNo: 5,
      grade: 3,
      title: '前缀和与子段拓展：环形数组最大子段和',
      desc: '给定一个长度为 `n` 的整数数组 `a_1, a_2, ..., a_n`，它首尾相连构成一个**环**（即 `a_n` 的下一个元素是 `a_1`）。\n\n请你求出这个环形数组中一个**非空连续子数组**（每个位置最多选择一次）所能取得的最大元素之和。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示环形数组的最大非空连续子数组和。',
      range: '`1 <= n <= 2000`，`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '跨环子段 `[3, 1]` 的和为 `4`，优于不跨环的 `[3]`，输出 `{{OUT}}`。',
        '不跨环的最大子段 `[3]` 为最大，输出 `{{OUT}}`。',
        '数组全为负数，不能选空集，只能选最大的单个元素 `{{OUT}}`。',
        '跨环子段 `[5, 5]` 的和为 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    long long x;
    cin >> x;
    long long total = x;
    long long curMax = x, maxSum = x;
    long long curMin = x, minSum = x;
    for (int i = 1; i < n; ++i) {
        cin >> x;
        total += x;
        curMax = max(x, curMax + x);
        maxSum = max(maxSum, curMax);
        curMin = min(x, curMin + x);
        minSum = min(minSum, curMin);
    }
    if (maxSum < 0) cout << maxSum << '\\n';
    else cout << max(maxSum, total - minSum) << '\\n';
    return 0;
}
`,
      hints: [
        '环形数组的最大子段和只有两种情况：① 不跨越首尾边界（普通 Kadane 最大子段和 `maxSum`）；② 跨越首尾边界。',
        '跨越首尾边界等价于**总和减去中间一段最小子段和**，即 `total - minSum`。',
        '唯一例外是所有元素都为负数（即 `maxSum < 0`）：此时 `total == minSum`，不能取空子数组，必须直接输出 `maxSum`。',
      ],
      cases: [
        ['跨环更优基础', makeCirc([1, -2, 3, -2])],
        ['不跨环更优', makeCirc([3, -1, 2, -1])],
        ['全负数特判', makeCirc([-3, -2, -5])],
        ['首尾正数相接', makeCirc([5, -3, 5])],
        ['单元素正数', makeCirc([7])],
        ['单元素负数', makeCirc([-9])],
        ['单元素零', makeCirc([0])],
        ['全零数组', makeCirc([0, 0, 0, 0, 0])],
        ['全正数整环之和', makeCirc([1, 2, 3, 4, 5])],
        ['极大值防溢出', makeCirc([1000000000, -1, 1000000000, -1, 1000000000])],
        ['全极小负数防溢出', makeCirc([-1000000000, -999999999, -1000000000])],
        ['随机 30 元素', makeCirc(rng.arr(30, -20, 20))],
        ['随机 80 元素全负', makeCirc(rng.arr(80, -100, -1))],
        ['随机 150 元素', makeCirc(rng.arr(150, -50, 50))],
        ['中间大坑跨环最优', makeCirc([...new Array(100).fill(5), -100000, ...new Array(100).fill(5)])],
        ['随机 500 大数', makeCirc(rng.arr(500, -10000, 10000))],
        ['随机 1000 混合', makeCirc(rng.arr(1000, -1000000, 1000000))],
        ['随机 1500 大正负', makeCirc(rng.arr(1500, -1000000000, 1000000000))],
        ['满规模 2000 全负', makeCirc(rng.arr(2000, -1000000000, -1))],
        ['满规模 2000 随机', makeCirc(rng.arr(2000, -1000000000, 1000000000))],
      ],
    });
  }

  // =========================================================================
  // 4. g3-matrix-4 — 双指针与滑窗专项
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-4');
    const makeDedup = (arr) => lines(arr.length, space(arr.slice().sort((a, b) => a - b)));
    push({
      parentSlug: 'g3-matrix-4',
      partNo: 1,
      grade: 3,
      title: '双指针与滑窗专项：有序数组去重长度',
      desc: '给定一个长度为 `n` 的**非递减**（升序，可能含重复元素）整数数组。\n\n请用快慢双指针原地去重，使每个不同的整数只保留一次，先输出去重后的新长度 `m`，再按升序输出这 `m` 个不同的整数。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个非递减的整数 `a_1, a_2, ..., a_n`。',
      output: '第一行一个整数 `m`，表示去重后的长度。\n第二行 `m` 个整数，用空格分隔，表示去重后的升序数组。',
      range: '`1 <= n <= 2000`，`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '去重后只剩 `1 2`，长度为 `2`（两行输出 `{{OUT}}`）。',
        '原数组已无重复元素，全部保留。',
        '全部元素相同，去重后长度为 `1`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int slow = 1;
    for (int fast = 1; fast < n; ++fast) {
        if (a[fast] != a[slow - 1]) {
            a[slow++] = a[fast];
        }
    }
    cout << slow << '\\n';
    for (int i = 0; i < slow; ++i) {
        if (i) cout << ' ';
        cout << a[i];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '因为数组已经有序，相同的元素一定紧挨在一起。',
        '维护慢指针 `slow`（表示去重区间的下一个写入位置）和快指针 `fast`（遍历原数组）。',
        '当 `a[fast] != a[slow - 1]` 时，说明遇到了新的值，将其写入 `a[slow]` 并让 `slow++`。',
      ],
      cases: [
        ['含重复基础数组', makeDedup([1, 1, 2])],
        ['无重复升序数组', makeDedup([1, 2, 3, 4])],
        ['全部元素相同', makeDedup([5, 5, 5, 5, 5])],
        ['单元素数组', makeDedup([-9])],
        ['含负数与零重复', makeDedup([-10, -10, -3, 0, 0, 0, 7, 7])],
        ['两段极大重复', makeDedup([...new Array(15).fill(-1000000000), ...new Array(15).fill(1000000000)])],
        ['随机 50 强重复', makeDedup(rng.arr(50, -5, 5))],
        ['随机 150 中重复', makeDedup(rng.arr(150, -20, 20))],
        ['随机 400 无重复', makeDedup(rng.sortedArr(400, -100000, 100000, true))],
        ['随机 800 强重复', makeDedup(rng.arr(800, -30, 30))],
        ['随机 1500 大范围', makeDedup(rng.arr(1500, -1000, 1000))],
        ['满规模 2000 极限', makeDedup(rng.arr(2000, -1000000000, 1000000000))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-4-b');
    push({
      parentSlug: 'g3-matrix-4',
      partNo: 2,
      grade: 3,
      title: '双指针与滑窗专项：盛最多水的容器',
      desc: '给定 `n` 条垂直线段，第 `i` 条线段的高度为 `h_i`（下标从 `1` 到 `n`）。\n\n从中任选两条不同的线段 `i < j`，它们与 x 轴围成一个矩形水桶，容积为 `(j - i) * min(h_i, h_j)`。请找出最大可能容积。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个非负整数 `h_1, h_2, ..., h_n`。',
      output: '一行一个整数，表示能盛装的最大水量。',
      range: '`2 <= n <= 2000`，`0 <= h_i <= 10^9`。',
      sampleNotes: [
        '选高度 `8`（位置 2）和 `7`（位置 9），宽度 `7`，容积 `7 * 7 = {{OUT}}`。',
        '仅有两条线，容积为 `(2 - 1) * min(1, 1) = {{OUT}}`。',
        '全部为 `0` 时容积只能是 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> h(n);
    for (int i = 0; i < n; ++i) cin >> h[i];
    int l = 0, r = n - 1;
    long long ans = 0;
    while (l < r) {
        long long area = (long long)(r - l) * min(h[l], h[r]);
        if (area > ans) ans = area;
        if (h[l] < h[r]) ++l;
        else --r;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '初始双指针分别放在最左端 `l = 0` 和最右端 `r = n - 1`，此时宽度最大。',
        '每步更新答案后，只能向内移动**较矮**的那一端；因为若移动较高一端，宽度变小且高度上限仍受较矮端限制，不可能得到更大面积。',
        '高度最大 `10^9`、宽度最大 `2000`，面积需用 `long long` 存储。',
      ],
      cases: [
        ['经典九柱样例', lines(9, '1 8 6 2 5 4 8 3 7')],
        ['最小双柱', lines(2, '1 1')],
        ['全零高度', lines(5, '0 0 0 0 0')],
        ['两端极矮中间极高', lines(6, '1 1 100 100 1 1')],
        ['单调递增高度', lines(8, '1 2 3 4 5 6 7 8')],
        ['单调递减高度', lines(8, '8 7 6 5 4 3 2 1')],
        ['极大值防溢出', lines(5, '1000000000 1 1 1 1000000000')],
        ['随机 30 柱', makeContainerArr(rng, 30, 0, 100)],
        ['随机 80 柱', makeContainerArr(rng, 80, 0, 1000)],
        ['随机 200 柱', makeContainerArr(rng, 200, 1, 50000)],
        ['随机 500 柱', makeContainerArr(rng, 500, 0, 1000000)],
        ['中间两高柱压制两端', lines(1000, space(Array.from({ length: 1000 }, (_, i) => (i === 499 || i === 500 ? 1000000000 : 1))))],
        ['随机 1200 柱', makeContainerArr(rng, 1200, 0, 1000000000)],
        ['满规模 2000 柱', makeContainerArr(rng, 2000, 0, 1000000000)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-4-c');
    const make3Sum = (arr) => lines(arr.length, space(arr));
    push({
      parentSlug: 'g3-matrix-4',
      partNo: 3,
      grade: 3,
      title: '双指针与滑窗专项：三数之和为零计数',
      desc: '给定一个长度为 `n` 的整数数组 `a`。\n\n请你统计有多少个**数值不重复**的三元组 `(x, y, z)`（满足 `x <= y <= z`），能从数组中选出三个**不同下标** `i, j, k` 使得它们的值分别为 `x, y, z` 且 `x + y + z = 0`。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示不重复的零和三元组个数。',
      range: '`3 <= n <= 1000`，`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '唯一不重复的零和三元组为 `(-1, -1, 2)` 和 `(-1, 0, 1)`，共 `{{OUT}}` 个。',
        '所有三元组和都不为 `0`，输出 `{{OUT}}`。',
        '全零数组只能形成一种数值三元组 `(0, 0, 0)`，输出 `{{OUT}}`。',
        '数值上只有 `(-2, 0, 2)` 和 `(-2, 1, 1)`，共 `{{OUT}}` 个。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    sort(a.begin(), a.end());
    long long ans = 0;
    for (int i = 0; i < n - 2; ++i) {
        if (i > 0 && a[i] == a[i - 1]) continue;
        if (a[i] > 0) break;
        int l = i + 1, r = n - 1;
        while (l < r) {
            long long s = a[i] + a[l] + a[r];
            if (s == 0) {
                ++ans;
                long long vl = a[l], vr = a[r];
                while (l < r && a[l] == vl) ++l;
                while (l < r && a[r] == vr) --r;
            } else if (s < 0) {
                ++l;
            } else {
                --r;
            }
        }
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '先将数组升序排序，然后枚举第一个数 `a[i]`，在右侧区间 `[i + 1, n - 1]` 内使用左右双指针寻找 `a[l] + a[r] == -a[i]`。',
        '为避免重复计数，外层遇到 `a[i] == a[i - 1]` 时跳过；找到一组解后，`l` 和 `r` 都要跳过所有相同的数值。',
        '三个数之和可达 `3 * 10^9`，务必使用 `long long` 防止 32 位溢出。',
      ],
      cases: [
        ['经典六数样例', make3Sum([-1, 0, 1, 2, -1, -4])],
        ['无解三数', make3Sum([0, 1, 1])],
        ['全零去重', make3Sum([0, 0, 0, 0, 0])],
        ['含重复组合', make3Sum([-2, 0, 1, 1, 2])],
        ['全正数无解', make3Sum([1, 2, 3, 4, 5, 6])],
        ['全负数无解', make3Sum([-6, -5, -4, -3, -2, -1])],
        ['大数防溢出', make3Sum([-1000000000, -1000000000, 1000000000, 0, 1000000000, 500000000, 500000000])],
        ['随机 20 数小范围', make3Sum(rng.arr(20, -10, 10))],
        ['随机 40 数中范围', make3Sum(rng.arr(40, -25, 25))],
        ['大量重复数值', make3Sum(rng.arr(80, -8, 8))],
        ['随机 150 数', make3Sum(rng.arr(150, -100, 100))],
        ['全零规模 300', make3Sum(new Array(300).fill(0))],
        ['随机 300 数', make3Sum(rng.arr(300, -200, 200))],
        ['对称区间 -200 到 200', make3Sum(Array.from({ length: 401 }, (_, i) => i - 200))],
        ['随机 700 数', make3Sum(rng.arr(700, -1000, 1000))],
        ['满规模 1000 混合', make3Sum(rng.arr(1000, -500, 500))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-4-d');
    const alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    push({
      parentSlug: 'g3-matrix-4',
      partNo: 4,
      grade: 3,
      title: '双指针与滑窗专项：最短覆盖子串长度',
      desc: '给定两个只包含英文字母（**区分大小写**）的字符串 `s` 和 `t`。\n\n请在 `s` 中找到最短的一个连续子串，使其包含 `t` 中的**每一个字符**（若 `t` 中某字符出现 `c` 次，该子串中该字符至少也要出现 `c` 次），并输出这个最短子串的长度；如果不存在这样的子串，输出 `-1`。',
      input: '第一行一个字符串 `s`。\n第二行一个字符串 `t`。',
      output: '一行一个整数，表示最短覆盖子串的长度；不存在时输出 `-1`。',
      range: '`1 <= |s| <= 10000`，`1 <= |t| <= 1000`。',
      sampleNotes: [
        '最短覆盖子串为 `"BANC"`，长度为 `{{OUT}}`。',
        '整个串 `"a"` 恰好覆盖 `"a"`，长度为 `{{OUT}}`。',
        '`s` 中只有一个 `' + 'a' + '`，无法同时覆盖 `"aa"`，输出 `{{OUT}}`。',
        '区分大小写，`"AbC"` 中找不到小写 `"abc"`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s, t;
    cin >> s >> t;
    int need[128] = {0};
    int required = 0;
    for (size_t i = 0; i < t.size(); ++i) {
        unsigned char ch = (unsigned char)t[i];
        if (need[ch] == 0) ++required;
        need[ch]++;
    }
    int have[128] = {0};
    int formed = 0;
    int l = 0, best = (int)s.size() + 1;
    for (int r = 0; r < (int)s.size(); ++r) {
        unsigned char ch = (unsigned char)s[r];
        have[ch]++;
        if (need[ch] > 0 && have[ch] == need[ch]) ++formed;
        while (formed == required) {
            if (r - l + 1 < best) best = r - l + 1;
            unsigned char lc = (unsigned char)s[l];
            have[lc]--;
            if (need[lc] > 0 && have[lc] < need[lc]) --formed;
            ++l;
        }
    }
    if (best > (int)s.size()) cout << -1 << '\\n';
    else cout << best << '\\n';
    return 0;
}
`,
      hints: [
        '使用大小为 `128` 的频次数组记录目标串 `t` 每种字符的需求量 `need[c]` 以及当前窗口的拥有量 `have[c]`。',
        '用变量 `formed` 表示“已满足需求数量的字符种类数”；当 `formed == required` 时，说明当前窗口已经完整覆盖了 `t`。',
        '只要当前窗口合法，就不断尝试收缩左端点 `l` 并更新最短长度，直到窗口不再覆盖 `t`。',
      ],
      cases: [
        ['经典覆盖子串', lines('ADOBECODEBANC', 'ABC')],
        ['单字符相等', lines('a', 'a')],
        ['重复字符数量不足', lines('a', 'aa')],
        ['大小写敏感无解', lines('AbCdEf', 'abc')],
        ['目标串长于主串', lines('abc', 'abcd')],
        ['主串末尾刚好覆盖', lines('xxxxxxaabbcc', 'abc')],
        ['目标含重复字母', lines('aaabbbcccabc', 'aabb')],
        ['大小写混合覆盖', lines('aAbBcCdDeEaBc', 'AcB')],
        ['随机 50 长度有解', lines(rng.str(50, 'abcde'), 'abce')],
        ['随机 100 长度含重复', lines(rng.str(100, 'abcd'), 'aabcc')],
        ['长无解缺一字符', lines(rng.str(300, 'abcdefg'), 'abcdefgh')],
        ['随机 500 长度', lines(rng.str(500, 'abcdefgh'), 'abcdfh')],
        ['全同字符匹配', lines('a'.repeat(500), 'a'.repeat(200))],
        ['随机 1500 大小写', lines(rng.str(1500, alpha), 'AaBbCc')],
        ['随机 3000 长度', lines(rng.str(3000, 'abcdefghij'), 'aabbccddee')],
        ['首尾极远覆盖', lines('Z' + 'x'.repeat(5000) + 'Y', 'YZ')],
        ['长无解 8000 长度', lines(rng.str(8000, 'abcdefghijkl'), 'zZ')],
        ['满规模 10000 长度', lines(rng.str(10000, 'abcdefghijklmno'), 'abcdefghijklmno')],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-4-e');
    const makeKDist = (arr, k) => lines(`${arr.length} ${k}`, space(arr));
    push({
      parentSlug: 'g3-matrix-4',
      partNo: 5,
      grade: 3,
      title: '双指针与滑窗专项：最多 K 种元素最长子数组',
      desc: '给定一个长度为 `n` 的整数数组 `a` 以及非负整数 `K`。\n\n请你找出包含**至多 `K` 种不同元素**的最长连续子数组的长度。当 `K = 0` 时，答案为 `0`。',
      input: '第一行两个整数 `n` 和 `K`。\n第二行 `n` 个整数 `a_1, a_2, ..., a_n`。',
      output: '一行一个整数，表示合法连续子数组的最大长度。',
      range: '`1 <= n <= 2000`，`0 <= K <= n`，`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '子数组 `[1, 2, 1]` 含 `1, 2` 共 2 种元素，长度为 `{{OUT}}`。',
        '`K = 0` 时任何非空子数组都至少含 1 种元素，输出 `{{OUT}}`。',
        '只能含 1 种元素，最长段是 `[2, 2, 2]`，长度为 `{{OUT}}`。',
        '`K` 大于总元素种类数，整个数组都合法，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, K;
    cin >> n >> K;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    if (K == 0) {
        cout << 0 << '\\n';
        return 0;
    }
    unordered_map<int, int> freq;
    int l = 0, ans = 0;
    for (int r = 0; r < n; ++r) {
        freq[a[r]]++;
        while ((int)freq.size() > K) {
            int lv = a[l++];
            if (--freq[lv] == 0) freq.erase(lv);
        }
        if (r - l + 1 > ans) ans = r - l + 1;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '使用滑动窗口配合哈希表 `unordered_map<int, int>` 维护当前窗口内每种元素的出现次数。',
        '当某种元素的频次减到 `0` 时，必须调用 `freq.erase(lv)` 将它删除，这样 `freq.size()` 才准确等于不同元素的种数。',
        '注意特判 `K == 0` 直接输出 `0`，负数和高达 `10^9` 的值都可以直接作为哈希表的键。',
      ],
      cases: [
        ['至多两种元素', makeKDist([1, 2, 1, 2, 3], 2)],
        ['K 为零特判', makeKDist([1, 2, 3], 0)],
        ['只能含一种元素', makeKDist([1, 2, 2, 2, 3, 3], 1)],
        ['K 足够选全数组', makeKDist([1, 2, 3, 4], 4)],
        ['单元素 K 为 1', makeKDist([-42], 1)],
        ['单元素 K 为 0', makeKDist([-42], 0)],
        ['全相同元素数组', makeKDist(new Array(20).fill(7), 1)],
        ['全不同元素数组', makeKDist([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3)],
        ['含极值与负数', makeKDist([-1000000000, 1000000000, -1000000000, 0, 0, 0, 1000000000], 2)],
        ['随机 40 种数 5', makeKDist(rng.arr(40, 1, 10), 5)],
        ['随机 80 种数 3', makeKDist(rng.arr(80, -5, 5), 3)],
        ['随机 150 种数 4', makeKDist(rng.arr(150, -10, 10), 4)],
        ['随机 300 种数 1', makeKDist(rng.arr(300, 1, 5), 1)],
        ['随机 500 种数 10', makeKDist(rng.arr(500, -20, 20), 10)],
        ['交替两元素 800 长度', makeKDist(Array.from({ length: 800 }, (_, i) => (i % 2 === 0 ? 11 : -11)), 2)],
        ['随机 1000 大范围', makeKDist(rng.arr(1000, -1000000000, 1000000000), 100)],
        ['随机 1500 种数 8', makeKDist(rng.arr(1500, 1, 25), 8)],
        ['全不同 2000 选 500', makeKDist(rng.perm(2000), 500)],
        ['满规模 2000 K 为 0', makeKDist(rng.arr(2000, -100, 100), 0)],
        ['满规模 2000 种数 12', makeKDist(rng.arr(2000, -30, 30), 12)],
      ],
    });
  }

  // =========================================================================
  // 5. g3-matrix-5 — 数论与整除拓展
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-5');
    push({
      parentSlug: 'g3-matrix-5',
      partNo: 1,
      grade: 3,
      title: '数论与整除拓展：区间因数最多之数',
      desc: '给定闭区间 `[L, R]`，请找出区间内**正因数个数最多**的整数 `x`，并输出 `x` 和它的正因数个数 `d(x)`。\n\n如果有多个数的正因数个数并列最多，请输出其中**最小**的那个 `x`。',
      input: '一行两个整数 `L` 和 `R`。',
      output: '一行两个整数 `x` 和 `d(x)`，用空格分隔。',
      range: '`1 <= L <= R <= 10^5`，`R - L <= 50000`。',
      sampleNotes: [
        '区间 `[1, 6]` 中 `6` 有 4 个正因数（1, 2, 3, 6），输出 `{{OUT}}`。',
        '`[10, 12]` 中 `12` 有 6 个正因数，输出 `{{OUT}}`。',
        '单点 `1` 只有 1 个正因数，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int L, R;
    cin >> L >> R;
    vector<int> divCnt(R + 1, 0);
    for (int i = 1; i <= R; ++i) {
        for (int j = i; j <= R; j += i) {
            divCnt[j]++;
        }
    }
    int bestX = L, bestD = divCnt[L];
    for (int x = L + 1; x <= R; ++x) {
        if (divCnt[x] > bestD) {
            bestD = divCnt[x];
            bestX = x;
        }
    }
    cout << bestX << ' ' << bestD << '\\n';
    return 0;
}
`,
      hints: [
        '用倍数筛法预处理 `1 ~ R` 每个数的因数个数：外层枚举因数 `i`，内层将其所有倍数 `j = i, 2i, ...` 的计数加 `1`。',
        '该筛法的时间复杂度仅为 `O(R log R)`，`R = 10^5` 时运算不到 120 万次。',
        '比较时使用严格大于 `divCnt[x] > bestD`，即可在并列时自然保留最小的 `x`。',
      ],
      cases: [
        ['区间一到六', '1 6'],
        ['区间十到十二', '10 12'],
        ['单点一', '1 1'],
        ['并列取小 6 与 8', '6 10'],
        ['单点高合成数 720', '720 720'],
        ['区间一到一百', '1 100'],
        ['纯大质数附近', '991 999'],
        ['区间五百到一千', '500 1000'],
        ['区间一千到五千', '1000 5000'],
        ['随机大区间', `${rng.int(10000, 30000)} ${rng.int(35000, 55000)}`],
        ['含 83160 最大值区间', '50000 100000'],
        ['区间 83161 到 100000', '83161 100000'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-5-b');
    push({
      parentSlug: 'g3-matrix-5',
      partNo: 2,
      grade: 3,
      title: '数论与整除拓展：质因数分解标准式',
      desc: '根据算术基本定理，每个大于 `1` 的正整数都可以唯一地分解为若干质数的乘积。\n\n给定正整数 `n`，请按质因数**从小到大**的顺序输出标准分解式：指数大于 `1` 时写成 `p^e`，指数等于 `1` 时省略指数写成 `p`，相邻两项之间用 ` * `（左右各一个空格）连接。',
      input: '一行一个正整数 `n`。',
      output: '一行字符串，表示 `n` 的标准质因数分解式。',
      range: '`2 <= n <= 10^{12}`。',
      sampleNotes: [
        '`12 = 2^2 * 3`，输出 `{{OUT}}`。',
        '`17` 本身是质数，输出 `{{OUT}}`。',
        '`100 = 2^2 * 5^2`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    bool first = true;
    auto emit = [&](long long p, int e) {
        if (!first) cout << " * ";
        first = false;
        cout << p;
        if (e > 1) cout << '^' << e;
    };
    for (long long d = 2; d * d <= n; ++d) {
        if (n % d == 0) {
            int e = 0;
            while (n % d == 0) {
                n /= d;
                ++e;
            }
            emit(d, e);
        }
    }
    if (n > 1) emit(n, 1);
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '从小到大试除 `d = 2, 3, ...`，只要 `d * d <= n`；每遇到能整除 `n` 的 `d`，不断除尽并统计指数 `e`。',
        '因为小因子已经全部除尽，每次发现的新因子 `d` 必然是质数。',
        '循环结束后如果 `n > 1`，说明剩下的 `n` 本身是一个大于原 `sqrt(n)` 的大质因数，指数为 `1`，别忘了输出！',
      ],
      cases: [
        ['合数 12', '12'],
        ['质数 17', '17'],
        ['完全平方数 100', '100'],
        ['最小质数 2', '2'],
        ['二的幂 1024', '1024'],
        ['前几个质数乘积', String(2 * 3 * 5 * 7 * 11 * 13)],
        ['经典高合成数 720', '720'],
        ['大质数平方 999983^2', (999983n * 999983n).toString()],
        ['随机大数乘 2^3', String(rng.int(100000, 900000) * 8)],
        ['十的十二次方', '1000000000000'],
        ['小质数乘大质数', (2n * 3n * 999999937n).toString()],
        ['大质数乘 10^6 级别', (999983n * 999979n).toString()],
        ['极大偶数近 10^12', '999999999998'],
        ['10^12 内最大质数', '999999999989'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-5-c');
    const makePhiQ = (arr) => lines(arr.length, ...arr.map(String));
    push({
      parentSlug: 'g3-matrix-5',
      partNo: 3,
      grade: 3,
      title: '数论与整除拓展：欧拉函数计算',
      desc: '欧拉函数 `phi(n)` 定义为 `1 ~ n` 中与 `n` **互质**（最大公约数为 `1`）的正整数个数。例如 `phi(1) = 1`，`phi(6) = 2`（`1` 和 `5` 与 `6` 互质）。\n\n给定 `T` 次查询，每次给出一个正整数 `n`，请计算并输出 `phi(n)`。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个正整数 `n`。',
      output: '共 `T` 行，每行输出对应的 `phi(n)`。',
      range: '`1 <= T <= 50`，`1 <= n <= 10^{12}`。',
      sampleNotes: [
        '`1` 与自身互质，所以 `phi(1) = {{OUT}}`。',
        '`1~5` 中只有 `1, 5` 与 `6` 互质，所以 `phi(6) = {{OUT}}`。',
        '`7` 是质数，所有 `1~6` 都与它互质，`phi(7) = {{OUT}}`。',
        '`1~9` 中有 `1, 2, 4, 5, 7, 8` 共 6 个数与 `9` 互质，`phi(9) = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

long long phi(long long n) {
    long long res = n;
    for (long long d = 2; d * d <= n; ++d) {
        if (n % d == 0) {
            while (n % d == 0) n /= d;
            res = res / d * (d - 1);
        }
    }
    if (n > 1) res = res / n * (n - 1);
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int T;
    cin >> T;
    while (T--) {
        long long n;
        cin >> n;
        cout << phi(n) << '\\n';
    }
    return 0;
}
`,
      hints: [
        '欧拉函数有乘积公式：`phi(n) = n * prod_{p | n} (1 - 1/p)`，其中 `p` 遍历 `n` 的所有**不同**质因数。',
        '写代码时先除后乘：`res = res / p * (p - 1)`，避免 `res * (p - 1)` 中途溢出。',
        '试除结束后若 `n > 1`，别忘了再对最后一个大质因数执行 `res = res / n * (n - 1)`。',
      ],
      cases: [
        ['边界值 1', makePhiQ([1])],
        ['合数 6', makePhiQ([6])],
        ['质数 7', makePhiQ([7])],
        ['质数平方 9', makePhiQ([9])],
        ['前十个正整数', makePhiQ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
        ['二的幂次序列', makePhiQ([2, 4, 8, 16, 32, 64, 1024, 1048576])],
        ['常见高合成数', makePhiQ([12, 24, 60, 120, 360, 720, 2520, 5040])],
        ['大质数 999983 与 10^9+7', makePhiQ([999983, 1000000007])],
        ['随机 15 个中数', makePhiQ(rng.arr(15, 100, 100000))],
        ['随机 20 个百万级', makePhiQ(rng.arr(20, 1000000, 9000000))],
        ['十的十二次方与相邻数', makePhiQ(['999999999999', '1000000000000'])],
        ['双大质数乘积', makePhiQ([(999983n * 999979n).toString(), (1000003n * 999961n).toString()])],
        ['10^12 内大质数', makePhiQ(['999999999989', '999999999961', '999999999959'])],
        ['大质数平方', makePhiQ([(999983n * 999983n).toString(), (99991n * 99991n).toString()])],
        ['随机 30 个大数', makePhiQ(Array.from({ length: 30 }, () => (BigInt(rng.int(100000, 999999)) * BigInt(rng.int(10000, 999999))).toString()))],
        ['满规模 50 组大压测', makePhiQ(Array.from({ length: 50 }, (_, i) => (i === 0 ? '999999999989' : (BigInt(rng.int(1000, 999999)) * BigInt(rng.int(1000, 999999))).toString())))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-5-d');
    const makeFactQ = (arr) => lines(arr.length, ...arr.map(String));
    push({
      parentSlug: 'g3-matrix-5',
      partNo: 4,
      grade: 3,
      title: '数论与整除拓展：阶乘末尾零个数',
      desc: '给定 `T` 次查询，每次给出一个非负整数 `n`，请你计算 `n!`（`n` 的阶乘）在十进制表示下**末尾连续零的个数**。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个非负整数 `n`。',
      output: '共 `T` 行，每行输出 `n!` 末尾零的个数。',
      range: '`1 <= T <= 100`，`0 <= n <= 10^{18}`。',
      sampleNotes: [
        '`0! = 1`，没有末尾零，输出 `{{OUT}}`。',
        '`4! = 24`，没有末尾零，输出 `{{OUT}}`。',
        '`5! = 120`，有 `1` 个末尾零，输出 `{{OUT}}`。',
        '`25!` 中 `5` 的指数为 `5 + 1 = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int T;
    cin >> T;
    while (T--) {
        unsigned long long n;
        cin >> n;
        unsigned long long ans = 0;
        while (n >= 5ULL) {
            n /= 5ULL;
            ans += n;
        }
        cout << ans << '\\n';
    }
    return 0;
}
`,
      hints: [
        '每个末尾零由一对质因数 `(2, 5)` 产生；在 `n!` 中质因数 `2` 的个数总是远多于 `5`，因此只需统计质因数 `5` 的总指数。',
        '根据勒让德公式，`v_5(n!) = floor(n/5) + floor(n/25) + floor(n/125) + ...`。',
        '不要累乘 `p *= 5`（会溢出 `unsigned long long`），改为循环 `while (n >= 5) { n /= 5; ans += n; }`，安全且简洁。',
      ],
      cases: [
        ['零的阶乘', makeFactQ([0])],
        ['四的阶乘', makeFactQ([4])],
        ['五的阶乘', makeFactQ([5])],
        ['二十五边界', makeFactQ([25])],
        ['小边界序列', makeFactQ([0, 1, 4, 5, 9, 10, 14, 15, 24, 25])],
        ['百与五的幂', makeFactQ([99, 100, 124, 125, 624, 625, 1000])],
        ['随机 15 个小中数', makeFactQ(rng.arr(15, 1, 50000))],
        ['五的十二次方附近', makeFactQ([244140624, 244140625, 244140626])],
        ['随机 25 个百万级', makeFactQ(rng.arr(25, 100000, 1000000000))],
        ['十的十二次方附近', makeFactQ(['999999999999', '1000000000000', '1000000000001'])],
        ['五的二十次方', makeFactQ(['95367431640624', '95367431640625'])],
        ['十的十五次方组', makeFactQ(['1000000000000000', '5000000000000000', '9999999999999999'])],
        ['随机 40 组大整数', makeFactQ(Array.from({ length: 40 }, () => (BigInt(rng.int(1, 999999)) * 1000000000n + BigInt(rng.int(0, 999999999))).toString()))],
        ['五的二十五次方附近', makeFactQ(['298023223876953124', '298023223876953125', '298023223876953126'])],
        ['随机 60 组大数', makeFactQ(Array.from({ length: 60 }, () => (BigInt(rng.int(1, 999999)) * 1000000000000n + BigInt(rng.int(0, 999999999))).toString()))],
        ['十的十八次方附近', makeFactQ(['999999999999999995', '999999999999999999', '1000000000000000000'])],
        ['混合边界 80 组', makeFactQ(Array.from({ length: 80 }, (_, i) => (i % 4 === 0 ? String(i * 5) : (BigInt(rng.int(1, 999999)) * 1000000000000n).toString())))],
        ['满规模 100 组压测', makeFactQ(Array.from({ length: 100 }, (_, i) => (i === 99 ? '1000000000000000000' : (BigInt(rng.int(1, 999999)) * 1000000000000n + BigInt(rng.int(0, 999999))).toString())))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-5-e');
    push({
      parentSlug: 'g3-matrix-5',
      partNo: 5,
      grade: 3,
      title: '数论与整除拓展：孪生素数与最大间隔',
      desc: '若 `p` 和 `p + 2` 都是质数，则称 `(p, p + 2)` 为一对**孪生素数**。\n\n给定闭区间 `[L, R]`，请你计算：\n1. 有多少对孪生素数 `(p, p + 2)` 满足 **两个数都在 `[L, R]` 内**；\n2. 区间 `[L, R]` 内所有相邻质数差值的**最大值**（若区间内质数少于 `2` 个，则最大间隔定义为 `0`）。',
      input: '一行两个整数 `L` 和 `R`。',
      output: '一行两个整数，分别是孪生素数对个数与最大质数间隔，用空格分隔。',
      range: '`1 <= L <= R <= 10^6`。',
      sampleNotes: [
        '区间 `[1, 10]` 内质数有 `2, 3, 5, 7`，孪生对为 `(3,5), (5,7)` 共 2 对，最大间隔为 `7-5 = 2`，输出 `{{OUT}}`。',
        '区间 `[24, 28]` 内没有质数，输出 `{{OUT}}`。',
        '区间 `[23, 28]` 内只有 1 个质数 `23`，输出 `{{OUT}}`。',
        '区间 `[3, 5]` 恰好有一对孪生素数，间隔为 `2`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int L, R;
    cin >> L >> R;
    vector<unsigned char> isPrime(R + 1, 1);
    if (R >= 0) isPrime[0] = 0;
    if (R >= 1) isPrime[1] = 0;
    for (int i = 2; (long long)i * i <= R; ++i) {
        if (isPrime[i]) {
            for (int j = i * i; j <= R; j += i) {
                isPrime[j] = 0;
            }
        }
    }
    int twin = 0, maxGap = 0, prev = -1;
    for (int x = L; x <= R; ++x) {
        if (isPrime[x]) {
            if (prev != -1) {
                int gap = x - prev;
                if (gap == 2) ++twin;
                if (gap > maxGap) maxGap = gap;
            }
            prev = x;
        }
    }
    cout << twin << ' ' << maxGap << '\\n';
    return 0;
}
`,
      hints: [
        '使用埃拉托斯特尼筛法在 `O(R log log R)` 时间内标记出 `0 ~ R` 中的全部质数。',
        '从小到大遍历 `[L, R]` 中的每个质数，只需记录上一个质数 `prev`；当 `x - prev == 2` 时孪生对数加 `1`。',
        '如果区间内质数不足 `2` 个，`maxGap` 保持初始值 `0` 即可。',
      ],
      cases: [
        ['一到十基础', '1 10'],
        ['无质数区间', '24 28'],
        ['单质数区间', '23 28'],
        ['最小孪生区间', '3 5'],
        ['单点一', '1 1'],
        ['单点大质数', '999983 999983'],
        ['唯一偶质数区间', '2 3'],
        ['一百以内统计', '1 100'],
        ['著名无孪生小段', '113 127'],
        ['一千以内统计', '1 1000'],
        ['五千到一万', '5000 10000'],
        ['一万到两万', '10000 20000'],
        ['随机中段区间', `${rng.int(20000, 40000)} ${rng.int(60000, 80000)}`],
        ['含最大间隔 72', '31397 31469'],
        ['十万全统计', '1 100000'],
        ['二十万到三十万', '200000 300000'],
        ['大间隔 114 附近', '492000 493000'],
        ['五十万统计', '1 500000'],
        ['高段区间 80w-100w', '800000 1000000'],
        ['满规模一到一百万', '1 1000000'],
      ],
    });
  }

  // =========================================================================
  // 6. g3-matrix-6 — 矩阵变换与棋盘统计
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-6');
    push({
      parentSlug: 'g3-matrix-6',
      partNo: 1,
      grade: 3,
      title: '矩阵变换与棋盘统计：杨辉三角第 N 行',
      desc: '杨辉三角（帕斯卡三角）第 `0` 行是 `1`，第 `1` 行是 `1 1`，第 `i` 行两端均为 `1`，中间每个数等于上一行相邻两个数之和。\n\n给定行号 `n`（从 `0` 开始编号），请输出杨辉三角第 `n` 行的全部 `n + 1` 个整数，每个数对 `10^9 + 7` 取模。',
      input: '一行一个非负整数 `n`。',
      output: '一行 `n + 1` 个整数，用空格分隔，表示第 `n` 行杨辉三角模 `10^9 + 7` 的结果。',
      range: '`0 <= n <= 1000`。',
      sampleNotes: [
        '第 `0` 行只有单个元素 `{{OUT}}`。',
        '第 `1` 行是 `{{OUT}}`。',
        '第 `4` 行是 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    const int MOD = 1000000007;
    int n;
    cin >> n;
    vector<int> row(n + 1, 0);
    row[0] = 1;
    for (int i = 1; i <= n; ++i) {
        for (int j = i; j >= 1; --j) {
            row[j] += row[j - 1];
            if (row[j] >= MOD) row[j] -= MOD;
        }
    }
    for (int j = 0; j <= n; ++j) {
        if (j) cout << ' ';
        cout << row[j];
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '可以使用一维滚动数组就地递推：每一轮更新时从右向左 `j = i` 到 `1` 执行 `row[j] = (row[j] + row[j - 1]) % MOD`。',
        '从右向左遍历可以防止刚更新过的 `row[j - 1]` 覆盖本轮计算所需的上一行旧值。',
        '组合数会迅速超过 `long long` 上限，必须在每一步加法时取模 `10^9 + 7`。',
      ],
      cases: [
        ['第 0 行', '0'],
        ['第 1 行', '1'],
        ['第 4 行', '4'],
        ['第 2 行', '2'],
        ['第 5 行', '5'],
        ['第 10 行', '10'],
        ['第 30 行首次近溢出', '30'],
        ['第 34 行超 int 上限', '34'],
        ['第 66 行超 ll 上限', '66'],
        ['随机百行', String(rng.int(100, 300))],
        ['第 500 行', '500'],
        ['满规模第 1000 行', '1000'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-6-b');
    const makeMatOp = (r, c, lo, hi, ops) => {
      const rows = [];
      for (let i = 0; i < r; i++) rows.push(space(rng.arr(c, lo, hi)));
      return lines(`${r} ${c}`, ...rows, String(ops.length), ops);
    };
    push({
      parentSlug: 'g3-matrix-6',
      partNo: 2,
      grade: 3,
      title: '矩阵变换与棋盘统计：翻转镜像与旋转组合',
      desc: '给定一个 `r * c` 的整数矩阵以及由字符 `V`、`H`、`R` 组成的操作序列（从左到右依次执行）：\n- `V`：上下翻转（第 `i` 行与第 `r - 1 - i` 行交换）；\n- `H`：左右镜像（每行的元素前后反转）；\n- `R`：顺时针旋转 `90°`（原 `r * c` 矩阵变为 `c * r` 矩阵，新位置 `(j, r - 1 - i)` 存放原 `(i, j)`）。\n\n请输出所有操作完成后的矩阵维度及最终矩阵内容。',
      input: '第一行两个整数 `r` 和 `c`。\n接下来 `r` 行，每行 `c` 个整数。\n再一行一个整数 `k`，表示操作次数。\n最后一行一个长度为 `k` 的字符串，仅含 `V`、`H`、`R`。',
      output: '第一行两个整数 `r\' c\'`，表示最终矩阵的行数与列数。\n接下来 `r\'` 行，每行 `c\'` 个整数，用空格分隔。',
      range: '`1 <= r, c <= 40`，`1 <= k <= 100`，`-10^6 <= a[i][j] <= 10^6`。',
      sampleNotes: [
        '先上下翻转得到 `[[3,4],[1,2]]`，再左右镜像得到 `{{OUT}}`。',
        '`2 * 3` 矩阵顺时针旋转 90° 后变为 `3 * 2` 矩阵。',
        '`1 * 1` 矩阵经过任何操作都不改变。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c;
    cin >> r >> c;
    vector<vector<int>> a(r, vector<int>(c));
    for (int i = 0; i < r; ++i)
        for (int j = 0; j < c; ++j)
            cin >> a[i][j];
    int k;
    string ops;
    cin >> k >> ops;
    for (int idx = 0; idx < k; ++idx) {
        char op = ops[idx];
        int R = (int)a.size(), C = (int)a[0].size();
        if (op == 'V') {
            reverse(a.begin(), a.end());
        } else if (op == 'H') {
            for (int i = 0; i < R; ++i) reverse(a[i].begin(), a[i].end());
        } else if (op == 'R') {
            vector<vector<int>> b(C, vector<int>(R));
            for (int i = 0; i < R; ++i)
                for (int j = 0; j < C; ++j)
                    b[j][R - 1 - i] = a[i][j];
            a.swap(b);
        }
    }
    int R = (int)a.size(), C = (int)a[0].size();
    cout << R << ' ' << C << '\\n';
    for (int i = 0; i < R; ++i) {
        for (int j = 0; j < C; ++j) {
            if (j) cout << ' ';
            cout << a[i][j];
        }
        cout << '\\n';
    }
    return 0;
}
`,
      hints: [
        '使用 `vector<vector<int>>` 保存当前矩阵，每次旋转后直接用 `a.swap(b)` 更新矩阵及其维度。',
        '`V` 操作直接 `reverse(a.begin(), a.end())`；`H` 操作对每一行调用 `reverse`。',
        '`R`（顺时针 90°）的新维度为 `C * R`，坐标映射规则为 `b[j][R - 1 - i] = a[i][j]`。',
      ],
      cases: [
        ['二阶上下加左右', lines('2 2', '1 2', '3 4', '2', 'VH')],
        ['矩形顺时针旋转', lines('2 3', '1 2 3', '4 5 6', '1', 'R')],
        ['单元素矩阵不变', lines('1 1', '42', '4', 'VHRR')],
        ['连续四次旋转复原', makeMatOp(3, 4, -9, 9, 'RRRR')],
        ['单行矩阵镜像与旋转', makeMatOp(1, 6, 1, 20, 'HR')],
        ['单列矩阵翻转与旋转', makeMatOp(6, 1, -20, 20, 'VRV')],
        ['方阵交替 VHR', makeMatOp(5, 5, -50, 50, 'VHRVH')],
        ['矩形混合 10 次操作', makeMatOp(4, 7, -100, 100, rng.str(10, 'VHR'))],
        ['8x6 随机 25 次操作', makeMatOp(8, 6, -999, 999, rng.str(25, 'VHR'))],
        ['12x15 随机 40 次操作', makeMatOp(12, 15, -1000, 1000, rng.str(40, 'VHR'))],
        ['20x20 大方阵', makeMatOp(20, 20, -10000, 10000, rng.str(60, 'VHR'))],
        ['25x30 负值大矩阵', makeMatOp(25, 30, -99999, 99999, rng.str(75, 'VHR'))],
        ['35x35 混合满操作', makeMatOp(35, 35, -100000, 100000, rng.str(100, 'VHR'))],
        ['满规模 40x40 极限', makeMatOp(40, 40, -1000000, 1000000, rng.str(100, 'VHR'))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-6-c');
    const makeZig = (r, c, lo, hi) => {
      const rows = [];
      for (let i = 0; i < r; i++) rows.push(space(rng.arr(c, lo, hi)));
      return lines(`${r} ${c}`, ...rows);
    };
    push({
      parentSlug: 'g3-matrix-6',
      partNo: 3,
      grade: 3,
      title: '矩阵变换与棋盘统计：反对角线之字形遍历',
      desc: '给定一个 `r * c` 的整数矩阵（行列下标均从 `0` 开始）。按反对角线和 `d = i + j` 从 `0` 到 `r + c - 2` 进行之字形（ZigZag）遍历：\n- 当 `d` 为**偶数**时，从**左下往右上**遍历（行号递减、列号递增）；\n- 当 `d` 为**奇数**时，从**右上往左下**遍历（行号递增、列号递减）。\n\n请按访问顺序输出全部 `r * c` 个元素。',
      input: '第一行两个整数 `r` 和 `c`。\n接下来 `r` 行，每行 `c` 个整数。',
      output: '一行 `r * c` 个整数，用空格分隔，表示之字形遍历序列。',
      range: '`1 <= r, c <= 50`，`-1000 <= a[i][j] <= 1000`。',
      sampleNotes: [
        '对角线依次为 `[1]`、`[2,4]`、`[7,5,3]`、`[6,8]`、`[9]`，拼接输出 `{{OUT}}`。',
        '`2 * 3` 矩形按反对角线奇偶交替，输出 `{{OUT}}`。',
        '单行矩阵保持原顺序，输出 `{{OUT}}`。',
        '单列矩阵保持原顺序，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c;
    cin >> r >> c;
    vector<vector<int>> a(r, vector<int>(c));
    for (int i = 0; i < r; ++i)
        for (int j = 0; j < c; ++j)
            cin >> a[i][j];
    bool first = true;
    for (int d = 0; d <= r + c - 2; ++d) {
        if (d % 2 == 0) {
            int i = min(d, r - 1);
            int j = d - i;
            while (i >= 0 && j < c) {
                if (!first) cout << ' ';
                first = false;
                cout << a[i][j];
                --i;
                ++j;
            }
        } else {
            int j = min(d, c - 1);
            int i = d - j;
            while (j >= 0 && i < r) {
                if (!first) cout << ' ';
                first = false;
                cout << a[i][j];
                ++i;
                --j;
            }
        }
    }
    cout << '\\n';
    return 0;
}
`,
      hints: [
        '同一条反对角线上的元素满足 `i + j == d`（`d` 的范围是 `0 ~ r + c - 2`）。',
        '`d` 为偶数（右上走）时，起点行号是 `i = min(d, r - 1)`，列号 `j = d - i`，然后不断 `i--, j++`。',
        '`d` 为奇数（左下走）时，起点列号是 `j = min(d, c - 1)`，行号 `i = d - j`，然后不断 `i++, j--`。',
      ],
      cases: [
        ['三阶方阵基础', lines('3 3', '1 2 3', '4 5 6', '7 8 9')],
        ['二行三列矩形', lines('2 3', '1 2 3', '4 5 6')],
        ['单行矩阵', lines('1 4', '10 -20 30 -40')],
        ['单列矩阵', lines('4 1', '1', '2', '3', '4')],
        ['单元素矩阵', lines('1 1', '99')],
        ['二阶方阵', lines('2 2', '5 6', '7 8')],
        ['四行二列窄矩阵', makeZig(4, 2, -10, 10)],
        ['二行七列扁矩阵', makeZig(2, 7, -50, 50)],
        ['五阶随机方阵', makeZig(5, 5, -100, 100)],
        ['七行九列矩形', makeZig(7, 9, -200, 200)],
        ['十阶随机方阵', makeZig(10, 10, -500, 500)],
        ['十五行二十列', makeZig(15, 20, -999, 999)],
        ['二十五行二十列', makeZig(25, 20, -1000, 1000)],
        ['三十阶方阵', makeZig(30, 30, -1000, 1000)],
        ['五十行三十列', makeZig(50, 30, -1000, 1000)],
        ['满规模五十阶方阵', makeZig(50, 50, -1000, 1000)],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-6-d');
    const wrapBoards = (boards) => lines(boards.length, ...boards.map((b) => b.trim()));
    push({
      parentSlug: 'g3-matrix-6',
      partNo: 4,
      grade: 3,
      title: '矩阵变换与棋盘统计：八皇后冲突检测',
      desc: '在国际象棋棋盘上，皇后可以攻击**同一行、同一列、同一主对角线（`r - c` 相同）或同一反对角线（`r + c` 相同）**上的任意其他皇后。\n\n给出 `T` 组棋盘布局，每组包含 `n` 个皇后的坐标 `(r_i, c_i)`（若两个皇后坐标完全相同也视为冲突）。请你判断每组布局是否安全。',
      input: '第一行一个整数 `T`。\n接下来 `T` 组，每组第一行一个整数 `n`，随后 `n` 行每行两个整数 `r_i c_i`。',
      output: '共 `T` 行，若该组没有任何两个皇后互相攻击输出 `SAFE`，否则输出 `CONFLICT`。',
      range: '`1 <= T <= 50`，`1 <= n <= 100`，`sum(n) <= 500`，`1 <= r_i, c_i <= 10^6`。',
      sampleNotes: [
        '第一组是经典的合法八皇后解，输出 `{{OUT}}`。',
        '两个皇后都在主对角线 `r - c = 0` 上，输出 `{{OUT}}`。',
        '两个皇后重合于同一格，输出 `{{OUT}}`。',
        '单个皇后不会与自身冲突，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int T;
    cin >> T;
    while (T--) {
        int n;
        cin >> n;
        unordered_set<long long> rows, cols, diag1, diag2;
        bool conflict = false;
        for (int i = 0; i < n; ++i) {
            long long r, c;
            cin >> r >> c;
            if (!rows.insert(r).second) conflict = true;
            if (!cols.insert(c).second) conflict = true;
            if (!diag1.insert(r - c).second) conflict = true;
            if (!diag2.insert(r + c).second) conflict = true;
        }
        cout << (conflict ? "CONFLICT" : "SAFE") << '\\n';
    }
    return 0;
}
`,
      hints: [
        '同一主对角线上的所有格子满足 `r - c` 为常数，同一反对角线上的所有格子满足 `r + c` 为常数。',
        '由于坐标可达 `10^6`，不要开二维棋盘数组，改用四个 `unordered_set` 分别记录行、列、主对角线和反对角线。',
        '利用 `insert(x).second` 的返回值可以一步判断该直线是否已经被前面的皇后占据（注意不能提前 `break`，要把本组输入读完）。',
      ],
      cases: [
        ['经典合法八皇后', wrapBoards([lines(8, '1 1', '2 5', '3 8', '4 6', '5 3', '6 7', '7 2', '8 4')])],
        ['主对角线冲突', wrapBoards([lines(2, '1 1', '5 5')])],
        ['重合坐标冲突', wrapBoards([lines(2, '3 4', '3 4')])],
        ['单皇后必然安全', wrapBoards([lines(1, '100 200')])],
        ['同行冲突', wrapBoards([lines(3, '2 1', '5 8', '2 9')])],
        ['同列冲突', wrapBoards([lines(3, '1 4', '7 9', '100 4')])],
        ['反对角线冲突', wrapBoards([lines(2, '1 10', '10 1')])],
        ['三组混合小局', wrapBoards([makeQueenBoard(rng, 4, true), makeQueenBoard(rng, 5, false), makeQueenBoard(rng, 6, true)])],
        ['两组八皇后一真一假', wrapBoards([makeQueenBoard(rng, 8, true), makeQueenBoard(rng, 8, false)])],
        ['三组八皇后随机', wrapBoards([makeQueenBoard(rng, 8, true), makeQueenBoard(rng, 8, false), makeQueenBoard(rng, 8, true)])],
        ['稀疏超大坐标安全', wrapBoards([lines(4, '1 1000000', '1000000 999999', '500000 2', '3 500001')])],
        ['稀疏超大坐标对角冲突', wrapBoards([lines(3, '1 1000000', '500000 500001', '999999 1')])],
        ['五组十二皇后', wrapBoards([makeQueenBoard(rng, 12, true), makeQueenBoard(rng, 12, false), makeQueenBoard(rng, 12, true), makeQueenBoard(rng, 12, false), makeQueenBoard(rng, 12, true)])],
        ['大盘面三十皇后安全', wrapBoards([makeQueenBoard(rng, 30, true)])],
        ['大盘面三十皇后冲突', wrapBoards([makeQueenBoard(rng, 30, false)])],
        ['十组二十皇后混合', wrapBoards(Array.from({ length: 10 }, (_, i) => makeQueenBoard(rng, 20, i % 2 === 0)))],
        ['百皇后安全', wrapBoards([makeQueenBoard(rng, 100, true)])],
        ['满规模五组百皇后', wrapBoards([makeQueenBoard(rng, 100, true), makeQueenBoard(rng, 100, false), makeQueenBoard(rng, 100, true), makeQueenBoard(rng, 100, false), makeQueenBoard(rng, 100, true)])],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-6-e');
    const makeBinGrid = (r, c, pOne) => {
      const rows = [];
      for (let i = 0; i < r; i++) {
        let s = '';
        for (let j = 0; j < c; j++) s += rng.bool(pOne) ? '1' : '0';
        rows.push(s);
      }
      return lines(`${r} ${c}`, ...rows);
    };
    push({
      parentSlug: 'g3-matrix-6',
      partNo: 5,
      grade: 3,
      title: '矩阵变换与棋盘统计：最大全零子矩形面积',
      desc: '给定一个 `r * c` 的 `01` 网格，每行是一个长度为 `c` 的 `01` 字符串。\n\n请你找出完全由 `' + '0' + '` 组成的轴对齐子矩形中，**面积（包含格子数）最大**的一个并输出其面积；若网格全是 `' + '1' + '`，则输出 `0`。',
      input: '第一行两个整数 `r` 和 `c`。\n接下来 `r` 行，每行一个长度为 `c` 的 `01` 字符串。',
      output: '一行一个整数，表示最大全 `0` 子矩形的面积。',
      range: '`1 <= r, c <= 80`。',
      sampleNotes: [
        '第 2~3 行、第 3~5 列组成 `2 * 3` 的全零矩形，面积为 `{{OUT}}`。',
        '整个网格都是 `1`，不存在全零子矩形，输出 `{{OUT}}`。',
        '整个网格都是 `0`，面积为 `2 * 4 = {{OUT}}`。',
        '只有单个 `0` 格子，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int largestRect(const vector<int>& h) {
    int m = (int)h.size();
    vector<int> st;
    int best = 0;
    for (int i = 0; i <= m; ++i) {
        int cur = (i == m ? 0 : h[i]);
        while (!st.empty() && cur < h[st.back()]) {
            int ht = h[st.back()];
            st.pop_back();
            int left = st.empty() ? -1 : st.back();
            int width = i - left - 1;
            if (ht * width > best) best = ht * width;
        }
        st.push_back(i);
    }
    return best;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int r, c;
    cin >> r >> c;
    vector<int> height(c, 0);
    int ans = 0;
    for (int i = 0; i < r; ++i) {
        string row;
        cin >> row;
        for (int j = 0; j < c; ++j) {
            if (row[j] == '0') height[j]++;
            else height[j] = 0;
        }
        ans = max(ans, largestRect(height));
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '把每一行看作柱状图的底边：如果当前格是 `0`，该列高度 `height[j]` 加 `1`；否则清零为 `0`。',
        '问题转化为对每一行求“柱状图中的最大矩形面积”，用单调递增栈即可在 `O(c)` 时间内完成。',
        '在末尾虚拟补一根高度为 `0` 的柱子（遍历到 `i == c`），可以保证栈中所有残留柱子都被统一弹出结算。',
      ],
      cases: [
        ['典型全零矩形', lines('4 5', '10100', '10000', '11000', '10010')],
        ['全 1 无零', lines('2 3', '111', '111')],
        ['全 0 整网', lines('2 4', '0000', '0000')],
        ['单个 0 格', lines('1 1', '0')],
        ['单个 1 格', lines('1 1', '1')],
        ['单行连续零段', lines('1 10', '1000100001')],
        ['单列连续零段', lines('8 1', '0', '0', '1', '0', '0', '0', '0', '1')],
        ['棋盘格最大为 1', lines('6 6', '010101', '101010', '010101', '101010', '010101', '101010')],
        ['随机稀疏 10x10', makeBinGrid(10, 10, 0.2)],
        ['随机密集 12x12', makeBinGrid(12, 12, 0.55)],
        ['随机 20x25', makeBinGrid(20, 25, 0.25)],
        ['随机 30x30 极稀疏', makeBinGrid(30, 30, 0.08)],
        ['随机 40x40', makeBinGrid(40, 40, 0.2)],
        ['带十字墙大网格', (() => {
          const rows = [];
          for (let i = 0; i < 41; i++) {
            let s = '';
            for (let j = 0; j < 41; j++) s += (i === 20 || j === 20 ? '1' : '0');
            rows.push(s);
          }
          return lines('41 41', ...rows);
        })()],
        ['随机 50x60', makeBinGrid(50, 60, 0.15)],
        ['随机 60x60 密集', makeBinGrid(60, 60, 0.4)],
        ['随机 70x70 稀疏', makeBinGrid(70, 70, 0.05)],
        ['随机 80x80 全一', lines('80 80', ...new Array(80).fill('1'.repeat(80)))],
        ['满规模 80x80 全零', lines('80 80', ...new Array(80).fill('0'.repeat(80)))],
        ['满规模 80x80 随机', makeBinGrid(80, 80, 0.12)],
      ],
    });
  }

  // =========================================================================
  // 7. g3-matrix-7 — 函数与递推建模
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-7');
    push({
      parentSlug: 'g3-matrix-7',
      partNo: 1,
      grade: 3,
      title: '函数与递推建模：汉诺塔第 K 步状态',
      desc: '经典汉诺塔有三根柱子 `A`、`B`、`C`，最初 `n` 个大小不同的圆盘按从小到大（编号 `1` 到 `n`）叠放在柱子 `A` 上。要将它们全部移动到柱子 `C`（借助 `B`），每次只能移动一个盘且大盘不能压在小盘上。\n\n给定 `n` 与步数编号 `k`（从 `1` 开始计数），请输出：\n1. 完成移动所需的**最少总步数**；\n2. 最优方案的第 `k` 步，格式为 `盘号 源柱 目标柱`。',
      input: '一行两个整数 `n` 和 `k`。',
      output: '第一行一个整数，表示最少总步数。\n第二行格式为 `disk from to`（`disk` 为 `1~n` 的整数，`from` 和 `to` 为 `A`/`B`/`C`）。',
      range: '`1 <= n <= 50`，`1 <= k <= 2^n - 1`。',
      sampleNotes: [
        '1 个盘只需 1 步，直接把 1 号盘从 A 移到 C。',
        '2 个盘共 3 步，第 2 步是把 2 号盘从 A 移到 C。',
        '3 个盘共 7 步，第 3 步是把 1 号盘从 C 移到 B。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

void findStep(int n, unsigned long long k, char src, char aux, char dst) {
    unsigned long long half = (1ULL << (n - 1)) - 1ULL;
    if (k <= half) {
        findStep(n - 1, k, src, dst, aux);
    } else if (k == half + 1ULL) {
        cout << n << ' ' << src << ' ' << dst << '\\n';
    } else {
        findStep(n - 1, k - half - 1ULL, aux, src, dst);
    }
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    unsigned long long k;
    cin >> n >> k;
    unsigned long long total = (1ULL << n) - 1ULL;
    cout << total << '\\n';
    findStep(n, k, 'A', 'B', 'C');
    return 0;
}
`,
      hints: [
        '把 `n` 个盘从 `src` 移到 `dst` 最少需要 `2^n - 1` 步，必须用 `unsigned long long` 存储。',
        '设 `half = 2^(n - 1) - 1`：前 `half` 步是把 `n - 1` 个盘从 `src` 移到 `aux`；第 `half + 1` 步是把第 `n` 号盘从 `src` 移到 `dst`；后 `half` 步是把 `n - 1` 个盘从 `aux` 移到 `dst`。',
        '根据 `k` 与 `half + 1` 的大小关系只需进入一侧递归，时间复杂度仅 `O(n)`。',
      ],
      cases: [
        ['一盘第一步', '1 1'],
        ['二盘第二步', '2 2'],
        ['三盘第三步', '3 3'],
        ['三盘最后一步', '3 7'],
        ['四盘中间大盘步', '4 8'],
        ['四盘第十步', '4 10'],
        ['十盘随机步', `10 ${rng.int(100, 900)}`],
        ['二十盘首步', '20 1'],
        ['二十盘末步', `20 ${(1n << 20n) - 1n}`],
        ['三十盘大盘步', `30 ${(1n << 29n)}`],
        ['四十盘随机大步', `40 ${(BigInt(rng.int(10000, 999999)) * 100000n + BigInt(rng.int(1, 99999))).toString()}`],
        ['满规模五十盘最后一步', `50 ${((1n << 50n) - 1n).toString()}`],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-7-b');
    const makeCatQ = (arr) => lines(arr.length, ...arr.map(String));
    push({
      parentSlug: 'g3-matrix-7',
      partNo: 2,
      grade: 3,
      title: '函数与递推建模：卡特兰数取模',
      desc: '卡特兰数（Catalan Number）是组合数学中极其经典的数列，它对应 `n` 对合法括号序列的个数、不同形态的 `n` 节点二叉树个数等。\n\n递推定义：`C_0 = 1`，`C_n = sum_{i=0}^{n-1} C_i * C_{n-1-i}`。给定 `T` 次查询，请输出每个 `n` 对应的 `C_n mod (10^9 + 7)`。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个非负整数 `n`。',
      output: '共 `T` 行，每行输出 `C_n mod (10^9 + 7)`。',
      range: '`1 <= T <= 50`，`0 <= n <= 1000`。',
      sampleNotes: [
        '`C_0 = {{OUT}}`。',
        '`C_3 = 5`（对应 5 种 3 对合法括号），输出 `{{OUT}}`。',
        '`C_4 = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    const long long MOD = 1000000007LL;
    int T;
    cin >> T;
    vector<int> qs(T);
    int maxN = 0;
    for (int i = 0; i < T; ++i) {
        cin >> qs[i];
        if (qs[i] > maxN) maxN = qs[i];
    }
    vector<long long> cat(maxN + 1, 0);
    cat[0] = 1;
    for (int n = 1; n <= maxN; ++n) {
        long long s = 0;
        for (int i = 0; i < n; ++i) {
            s = (s + cat[i] * cat[n - 1 - i]) % MOD;
        }
        cat[n] = s;
    }
    for (int i = 0; i < T; ++i) {
        cout << cat[qs[i]] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '先读入所有查询找出最大值 `maxN`，只做一次预处理即可回答全部查询。',
        '双重循环直接套用卡特兰递推式：`C[n] = sum C[i] * C[n - 1 - i] % MOD`，`n <= 1000` 时完全够快。',
        '两个取模后的数相乘最大可达 `10^{18}`，必须用 `long long` 存储乘积后再取模。',
      ],
      cases: [
        ['零项边界', makeCatQ([0])],
        ['第三项', makeCatQ([3])],
        ['第四项', makeCatQ([4])],
        ['前八项序列', makeCatQ([0, 1, 2, 3, 4, 5, 6, 7])],
        ['十到十五项', makeCatQ([10, 11, 12, 13, 14, 15])],
        ['首次超 int 范围', makeCatQ([19, 20, 21])],
        ['首次超 long long 范围', makeCatQ([35, 36, 37])],
        ['随机 10 组百以内', makeCatQ(rng.arr(10, 10, 100))],
        ['随机 15 组中值', makeCatQ(rng.arr(15, 50, 300))],
        ['关键百整数点', makeCatQ([100, 200, 300, 400, 500])],
        ['随机 25 组大值', makeCatQ(rng.arr(25, 200, 800))],
        ['末尾九百区间', makeCatQ([900, 950, 980, 999, 1000])],
        ['随机 40 组全范围', makeCatQ(rng.arr(40, 0, 1000))],
        ['满规模 50 组压测', makeCatQ([0, 1000, ...rng.arr(48, 1, 999)])],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-7-c');
    const makeDerQ = (arr) => lines(arr.length, ...arr.map(String));
    push({
      parentSlug: 'g3-matrix-7',
      partNo: 3,
      grade: 3,
      title: '函数与递推建模：错排问题递推',
      desc: '将 `n` 封写好地址的信装入 `n` 个不同的信封，要求**每一封信都不能装入自己对应的信封**，问有多少种不同的装法？这就是经典的错排问题 `D(n)`。\n\n给定 `T` 次查询，请输出每个 `n` 对应的 `D(n) mod (10^9 + 7)`。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个正整数 `n`。',
      output: '共 `T` 行，每行输出 `D(n) mod (10^9 + 7)`。',
      range: '`1 <= T <= 50`，`1 <= n <= 10^5`。',
      sampleNotes: [
        '1 封信不可能装错，所以 `D(1) = {{OUT}}`。',
        '2 封信只有互换一种错排，`D(2) = {{OUT}}`。',
        '3 封信有 2 种错排，`D(3) = {{OUT}}`。',
        '4 封信有 `3 * (2 + 1) = {{OUT}}` 种错排。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    const long long MOD = 1000000007LL;
    int T;
    cin >> T;
    vector<int> qs(T);
    int maxN = 2;
    for (int i = 0; i < T; ++i) {
        cin >> qs[i];
        if (qs[i] > maxN) maxN = qs[i];
    }
    vector<long long> d(maxN + 1, 0);
    d[1] = 0;
    d[2] = 1;
    for (int n = 3; n <= maxN; ++n) {
        d[n] = (long long)(n - 1) * ((d[n - 1] + d[n - 2]) % MOD) % MOD;
    }
    for (int i = 0; i < T; ++i) {
        cout << d[qs[i]] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '假设第 `1` 封信放到了第 `k` 个信封（共 `n - 1` 种选法），再分第 `k` 封信是否放到第 `1` 个信封两种情况讨论。',
        '由此得到线性递推式：`D(1) = 0`，`D(2) = 1`，`D(n) = (n - 1) * (D(n - 1) + D(n - 2))`。',
        '每一步都要对 `10^9 + 7` 取模，并使用 `long long` 避免乘法溢出。',
      ],
      cases: [
        ['单封无错排', makeDerQ([1])],
        ['两封一种', makeDerQ([2])],
        ['三封两种', makeDerQ([3])],
        ['四封九种', makeDerQ([4])],
        ['前十项验证', makeDerQ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])],
        ['十三到二十项', makeDerQ([13, 14, 15, 16, 17, 18, 19, 20])],
        ['超 long long 边界', makeDerQ([21, 22, 25])],
        ['随机 12 组千以内', makeDerQ(rng.arr(12, 10, 1000))],
        ['关键百千节点', makeDerQ([100, 500, 1000, 5000])],
        ['随机 15 组万以内', makeDerQ(rng.arr(15, 1000, 10000))],
        ['随机 20 组五万以内', makeDerQ(rng.arr(20, 10000, 50000))],
        ['高段边界九万附近', makeDerQ([90000, 95000, 99998, 99999, 100000])],
        ['随机 30 组全范围', makeDerQ(rng.arr(30, 1, 100000))],
        ['随机 40 组大范围', makeDerQ(rng.arr(40, 50000, 100000))],
        ['混合大小 45 组', makeDerQ([1, 2, 3, 100000, ...rng.arr(41, 10, 99999)])],
        ['满规模 50 组压测', makeDerQ([1, 100000, ...rng.arr(48, 2, 99999)])],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-7-d');
    push({
      parentSlug: 'g3-matrix-7',
      partNo: 4,
      grade: 3,
      title: '函数与递推建模：约瑟夫问题公式',
      desc: '`n` 个人围成一个圈，按顺时针从 `1` 到 `n` 编号。从 `1` 号开始报数，每次报到 `m` 的人出列，然后从下一位重新从 `1` 开始报数，直到只剩下最后一人。\n\n由于 `n` 可达 `10^6`，直接用数组或链表模拟可能会超时，请使用 `O(n)` 数学递推公式输出最后幸存者的原始编号（从 `1` 开始）。',
      input: '一行两个正整数 `n` 和 `m`。',
      output: '一行一个正整数，表示最后留下来的人的编号。',
      range: '`1 <= n <= 10^6`，`1 <= m <= 10^6`。',
      sampleNotes: [
        '5 人每报到 2 出列，依次出列 `2, 4, 1, 5`，最后剩 `{{OUT}}`。',
        '7 人每报到 3 出列，最后幸存者编号是 `{{OUT}}`。',
        '只有 1 人时无论 `m` 多大，幸存者一定是 `{{OUT}}`。',
        '`m = 1` 时依次出列 `1, 2, ..., n - 1`，最后剩 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    long long ans = 0;
    for (int i = 2; i <= n; ++i) {
        ans = (ans + m) % i;
    }
    cout << (ans + 1) << '\\n';
    return 0;
}
`,
      hints: [
        '先把编号改成从 `0` 开始，记 `f(i)` 为 `i` 个人、步长 `m` 时的幸存者下标。',
        '当人数从 `i - 1` 增加到 `i` 时，出列一人后的坐标偏移恰好为 `m`，因此 `f(i) = (f(i - 1) + m) % i`。',
        '初始 `f(1) = 0`，循环递推到 `n` 后输出 `f(n) + 1` 转回 `1`-based 编号即可。',
      ],
      cases: [
        ['五人报二', '5 2'],
        ['七人报三', '7 3'],
        ['单人特判', '1 5'],
        ['步长为一', '10 1'],
        ['大步长超过人数', '6 100'],
        ['十人报四', '10 4'],
        ['经典四十一人报三', '41 3'],
        ['步长等于人数', '15 15'],
        ['百人随机步长', `100 ${rng.int(2, 999)}`],
        ['千人随机步长', `1000 ${rng.int(10, 5000)}`],
        ['一万人大步长', `10000 ${rng.int(1000, 100000)}`],
        ['五万人报一', '50000 1'],
        ['十万人随机', `100000 ${rng.int(2, 1000000)}`],
        ['三十万人步长二', '300000 2'],
        ['五十万人随机', `500000 ${rng.int(10000, 999999)}`],
        ['八十万人大步长', `800000 ${rng.int(500000, 1000000)}`],
        ['百万规模步长三', '1000000 3'],
        ['满规模百万双极限', '1000000 1000000'],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-7-e');
    const makePartQ = (arr) => lines(arr.length, ...arr.map(String));
    push({
      parentSlug: 'g3-matrix-7',
      partNo: 5,
      grade: 3,
      title: '函数与递推建模：整数划分数',
      desc: '将一个正整数 `n` 写成若干个**正整数之和**，不考虑加数的顺序（例如 `3 + 1` 与 `1 + 3` 视为同一种划分），不同的划分方案数称为**整数划分数** `p(n)`。\n\n例如 `4` 有 `5` 种划分：`4`、`3+1`、`2+2`、`2+1+1`、`1+1+1+1`。给定 `T` 次查询，请输出每个 `n` 对应的 `p(n) mod (10^9 + 7)`。',
      input: '第一行一个整数 `T`。\n接下来 `T` 行，每行一个正整数 `n`。',
      output: '共 `T` 行，每行输出 `p(n) mod (10^9 + 7)`。',
      range: '`1 <= T <= 20`，`1 <= n <= 2000`。',
      sampleNotes: [
        '`p(1) = {{OUT}}`（只有 `1`）。',
        '`p(4) = {{OUT}}`。',
        '`p(5) = {{OUT}}`。',
        '`p(10) = {{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    const int MOD = 1000000007;
    int T;
    cin >> T;
    vector<int> qs(T);
    int maxN = 1;
    for (int i = 0; i < T; ++i) {
        cin >> qs[i];
        if (qs[i] > maxN) maxN = qs[i];
    }
    vector<int> dp(maxN + 1, 0);
    dp[0] = 1;
    for (int i = 1; i <= maxN; ++i) {
        for (int j = i; j <= maxN; ++j) {
            dp[j] += dp[j - i];
            if (dp[j] >= MOD) dp[j] -= MOD;
        }
    }
    for (int i = 0; i < T; ++i) {
        cout << dp[qs[i]] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '把问题看成**完全背包**：每种正整数 `1, 2, ..., maxN` 是一种无限供应的物品，容量是目标和 `j`，求装满背包的方案数。',
        '外层循环枚举物品大小 `i`，内层循环**从小到大**枚举容量 `j = i .. maxN`，这样可以保证不考虑加数顺序（去重）。',
        '初始状态 `dp[0] = 1`，每次转移后对 `10^9 + 7` 取模。',
      ],
      cases: [
        ['划分 1', makePartQ([1])],
        ['划分 4', makePartQ([4])],
        ['划分 5', makePartQ([5])],
        ['划分 10', makePartQ([10])],
        ['前八项验证', makePartQ([1, 2, 3, 4, 5, 6, 7, 8])],
        ['十到十五项', makePartQ([10, 12, 15, 20])],
        ['经典百以内', makePartQ([25, 30, 50, 70, 100])],
        ['随机 8 组两百以内', makePartQ(rng.arr(8, 20, 200))],
        ['三百到五百', makePartQ([300, 350, 400, 450, 500])],
        ['首次取模拐点', makePartQ([180, 190, 200, 210])],
        ['随机 10 组八百以内', makePartQ(rng.arr(10, 100, 800))],
        ['一千整数点', makePartQ([600, 750, 900, 1000])],
        ['随机 12 组一千二', makePartQ(rng.arr(12, 300, 1200))],
        ['一千五百区间', makePartQ([1200, 1300, 1400, 1500])],
        ['随机 15 组全范围', makePartQ(rng.arr(15, 1, 1800))],
        ['高段一千八', makePartQ([1600, 1700, 1800, 1850])],
        ['近两千边界', makePartQ([1900, 1950, 1990, 1999])],
        ['满值两千单项', makePartQ([2000])],
        ['随机 18 组大压测', makePartQ(rng.arr(18, 500, 2000))],
        ['满规模 20 组压测', makePartQ([1, 2000, ...rng.arr(18, 100, 1999)])],
      ],
    });
  }

  // =========================================================================
  // 8. g3-matrix-8 — 三级综合模拟与查找
  // =========================================================================
  {
    const rng = makeRng('g3-matrix-8');
    const makeVers = (arr) => lines(arr.length, ...arr);
    const randVer = (maxSegs, maxVal) => {
      const k = rng.int(1, maxSegs);
      const segs = [];
      for (let i = 0; i < k; i++) {
        let s = String(rng.int(0, maxVal));
        if (rng.bool(0.25)) s = '0' + s;
        segs.push(s);
      }
      return segs.join('.');
    };
    push({
      parentSlug: 'g3-matrix-8',
      partNo: 1,
      grade: 3,
      title: '三级综合模拟与查找：版本号排序',
      desc: '给定 `n` 个软件版本号字符串，每个版本号由 `.` 分隔的若干非负整数段组成（例如 `1.02.3`、`1.2`、`2.0.0`）。\n\n比较规则：\n1. 从左到右逐段按**数值大小**比较，前导零忽略，缺失的末尾段视为 `0`（例如 `1.2` 与 `1.2.0` 数值相等）；\n2. 若两个版本号数值完全相等，按**原始字符串字典序**升序排列。\n\n请将全部版本号升序排序并逐行输出原始字符串。',
      input: '第一行一个整数 `n`。\n接下来 `n` 行，每行一个版本号字符串。',
      output: '共 `n` 行，按排序规则升序输出原始版本号字符串。',
      range: '`1 <= n <= 200`，每个版本号长度不超过 `40`，每段数值在 `[0, 10^9]` 内。',
      sampleNotes: [
        '`1.10` 大于 `1.2`（数值 `10 > 2`），升序结果依次为 `{{OUT}}`。',
        '`1.2` 与 `1.2.0` 数值相等，按原始字典序 `"1.2" < "1.2.0"`。',
        '前导零 `01` 与 `1` 数值相等，按原始字典序 `"01.2" < "1.2"`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

struct Version {
    string raw;
    vector<long long> segs;
};

vector<long long> parseVer(const string& s) {
    vector<long long> res;
    long long cur = 0;
    for (size_t i = 0; i <= s.size(); ++i) {
        if (i == s.size() || s[i] == '.') {
            res.push_back(cur);
            cur = 0;
        } else {
            cur = cur * 10 + (s[i] - '0');
        }
    }
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Version> a(n);
    for (int i = 0; i < n; ++i) {
        cin >> a[i].raw;
        a[i].segs = parseVer(a[i].raw);
    }
    sort(a.begin(), a.end(), [](const Version& x, const Version& y) {
        size_t m = max(x.segs.size(), y.segs.size());
        for (size_t i = 0; i < m; ++i) {
            long long vx = (i < x.segs.size() ? x.segs[i] : 0);
            long long vy = (i < y.segs.size() ? y.segs[i] : 0);
            if (vx != vy) return vx < vy;
        }
        return x.raw < y.raw;
    });
    for (int i = 0; i < n; ++i) {
        cout << a[i].raw << '\\n';
    }
    return 0;
}
`,
      hints: [
        '用结构体同时保存原始字符串 `raw` 和解析后的整数段列表 `segs`，不要丢失前导零信息。',
        '自定义比较函数时遍历到 `max(x.segs.size(), y.segs.size())`，越界处自动视作 `0`。',
        '当所有段数值都相等时，返回 `x.raw < y.raw` 保证全序唯一。',
      ],
      cases: [
        ['数值与字典序区别', makeVers(['1.10', '1.2', '1.1'])],
        ['末尾零相等排序', makeVers(['1.2.0', '1.2', '1.2.0.0'])],
        ['前导零相等排序', makeVers(['1.2', '01.2', '1.02'])],
        ['单版本号', makeVers(['2.0.1'])],
        ['全零多段组合', makeVers(['0.0.0', '0', '0.0', '00.0'])],
        ['大段数值防字符串误排', makeVers(['1.999999999', '1.1000000000', '1.20', '1.3'])],
        ['随机 10 个三段号', makeVers(Array.from({ length: 10 }, () => randVer(3, 15)))],
        ['随机 25 个五段号', makeVers(Array.from({ length: 25 }, () => randVer(5, 20)))],
        ['同主版本小改动排序', makeVers(Array.from({ length: 40 }, () => '2.' + randVer(3, 5)))],
        ['随机 80 个混合号', makeVers(Array.from({ length: 80 }, () => randVer(4, 100)))],
        ['随机 120 个大段号', makeVers(Array.from({ length: 120 }, () => randVer(4, 1000000)))],
        ['满规模 200 个压测', makeVers(Array.from({ length: 200 }, () => randVer(5, 50000000)))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-8-b');
    const makeBrowser = (home, cmds) => lines(home, String(cmds.length), ...cmds);
    const randCmds = (q, poolSize) => {
      const outC = [];
      for (let i = 0; i < q; i++) {
        const t = rng.int(0, 2);
        if (t === 0) outC.push(`VISIT page${rng.int(1, poolSize)}.com`);
        else if (t === 1) outC.push(`BACK ${rng.int(1, 5)}`);
        else outC.push(`FORWARD ${rng.int(1, 5)}`);
      }
      return outC;
    };
    push({
      parentSlug: 'g3-matrix-8',
      partNo: 2,
      grade: 3,
      title: '三级综合模拟与查找：浏览器历史记录',
      desc: '请你模拟一个浏览器标签页的历史记录系统，初始位于主页 `home`。接下来依次处理 `q` 条指令：\n- `VISIT url`：访问新网址 `url`，**清空所有前进历史**，并将当前页置为 `url`；\n- `BACK k`：后退 `k` 步，若历史不足则停在最初的主页 `home`；\n- `FORWARD k`：前进 `k` 步，若前进历史不足则停在最新的一页。\n\n每执行完一条指令，输出当前的网址。',
      input: '第一行一个字符串 `home`，表示初始主页。\n第二行一个整数 `q`。\n接下来 `q` 行，每行一条指令（`VISIT url`、`BACK k` 或 `FORWARD k`）。',
      output: '共 `q` 行，每行输出执行对应指令后的当前网址。',
      range: '`1 <= q <= 300`，所有网址不含空格且长度不超过 `30`，`1 <= k <= 10^5`。',
      sampleNotes: [
        '访问 `a.com`、后退到 `home`、再前进回到 `a.com`，输出 `{{OUT}}`。',
        '后退后再访问新页面 `c.com`，原前进记录 `b.com` 被清空，再前进仍停留在 `c.com`。',
        '过度后退和过度前进都会被安全截断在两端边界。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string home;
    int q;
    cin >> home >> q;
    vector<string> hist;
    hist.push_back(home);
    int cur = 0;
    while (q--) {
        string cmd;
        cin >> cmd;
        if (cmd == "VISIT") {
            string url;
            cin >> url;
            hist.resize(cur + 1);
            hist.push_back(url);
            ++cur;
        } else if (cmd == "BACK") {
            int k;
            cin >> k;
            cur = max(0, cur - k);
        } else if (cmd == "FORWARD") {
            int k;
            cin >> k;
            cur = min((int)hist.size() - 1, cur + k);
        }
        cout << hist[cur] << '\\n';
    }
    return 0;
}
`,
      hints: [
        '用 `vector<string> hist` 保存历史栈，用下标 `cur` 指向当前浏览的页面。',
        '执行 `VISIT` 时先调用 `hist.resize(cur + 1)` 截断丢弃当前页之后的所有前进历史，再 `push_back(url)` 并 `cur++`。',
        '执行 `BACK k` 和 `FORWARD k` 时注意下标边界截断，避免 `cur - k` 越界或超过 `hist.size() - 1`。',
      ],
      cases: [
        ['访问后退前进基础', makeBrowser('home.com', ['VISIT a.com', 'BACK 1', 'FORWARD 1'])],
        ['新访问清空前进栈', makeBrowser('h.com', ['VISIT a.com', 'VISIT b.com', 'BACK 1', 'VISIT c.com', 'FORWARD 2'])],
        ['大步长截断边界', makeBrowser('root.io', ['BACK 100', 'VISIT p1.io', 'BACK 99999', 'FORWARD 99999'])],
        ['仅连续后退与前进', makeBrowser('start.cn', ['BACK 1', 'BACK 5', 'FORWARD 1', 'FORWARD 10'])],
        ['连续访问同一网址', makeBrowser('x.com', ['VISIT x.com', 'VISIT x.com', 'BACK 1', 'FORWARD 1'])],
        ['锯齿式来回跳转', makeBrowser('index.dev', ['VISIT a', 'VISIT b', 'VISIT c', 'BACK 2', 'FORWARD 1', 'VISIT d', 'BACK 3', 'FORWARD 2'])],
        ['随机 15 条指令', makeBrowser('home.org', randCmds(15, 6))],
        ['随机 30 条指令', makeBrowser('portal.net', randCmds(30, 10))],
        ['随机 60 条指令', makeBrowser('site.io', randCmds(60, 20))],
        ['随机 100 条指令', makeBrowser('app.cn', randCmds(100, 30))],
        ['高频清空分支 150 条', makeBrowser('root.edu', randCmds(150, 50))],
        ['超长步长交替 200 条', makeBrowser('web.com', Array.from({ length: 200 }, (_, i) => (i % 3 === 0 ? `VISIT u${i}.com` : (i % 3 === 1 ? 'BACK 100000' : 'FORWARD 100000'))))],
        ['随机 250 条指令', makeBrowser('main.dev', randCmds(250, 80))],
        ['满规模 300 条压测', makeBrowser('entry.org', randCmds(300, 100))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-8-c');
    push({
      parentSlug: 'g3-matrix-8',
      partNo: 3,
      grade: 3,
      title: '三级综合模拟与查找：区间合并与覆盖长度',
      desc: '数轴上有 `n` 个闭区间 `[l_i, r_i]`。\n\n当两个闭区间有公共点（包括**端点恰好重合**，例如 `[1, 3]` 与 `[3, 5]`）时，它们可以合并为一个更大的区间。请你合并所有能合并的区间后，输出最终剩余的区间个数以及它们覆盖的总长度之和（`sum(r - l)`，单点区间 `[x, x]` 计为 `1` 个区间、长度 `0`）。',
      input: '第一行一个整数 `n`。\n接下来 `n` 行，每行两个整数 `l_i` 和 `r_i`。',
      output: '一行两个整数，分别是合并后的区间个数与总覆盖长度，用空格分隔。',
      range: '`1 <= n <= 1000`，`-10^9 <= l_i <= r_i <= 10^9`。',
      sampleNotes: [
        '合并后为 `[1, 6], [8, 10], [15, 18]`，共 3 个区间，总长度 `5 + 2 + 3 = {{OUT}}`。',
        '端点重合 `[1, 3]` 和 `[3, 5]` 合并成 `[1, 5]`，输出 `{{OUT}}`。',
        '相邻但不重合 `[1, 2]` 和 `[3, 4]` 不合并，共 2 个区间、总长度 `2`，输出 `{{OUT}}`。',
        '单点区间 `[5, 5]` 计 1 个区间、长度 `0`，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<pair<long long, long long>> segs(n);
    for (int i = 0; i < n; ++i) cin >> segs[i].first >> segs[i].second;
    sort(segs.begin(), segs.end());
    long long curL = segs[0].first, curR = segs[0].second;
    int cnt = 1;
    long long totalLen = 0;
    for (int i = 1; i < n; ++i) {
        if (segs[i].first <= curR) {
            if (segs[i].second > curR) curR = segs[i].second;
        } else {
            totalLen += (curR - curL);
            ++cnt;
            curL = segs[i].first;
            curR = segs[i].second;
        }
    }
    totalLen += (curR - curL);
    cout << cnt << ' ' << totalLen << '\\n';
    return 0;
}
`,
      hints: [
        '先将所有区间按左端点升序排序，再用 `(curL, curR)` 维护当前正在合并的区间。',
        '如果下一个区间的左端点 `<= curR`，说明重叠或端点相接，令 `curR = max(curR, next.r)`；否则结算当前区间长度并开启新区间。',
        '区间端点可达 `±10^9`，单个区间长度可达 `2 * 10^9`，总长度必须使用 `long long`。',
      ],
      cases: [
        ['经典合并样例', lines('4', '1 3', '2 6', '8 10', '15 18')],
        ['端点重合合并', lines('2', '1 3', '3 5')],
        ['不重合保留独立', lines('2', '1 2', '3 4')],
        ['单点区间零长度', lines('1', '5 5')],
        ['完全包含嵌套区间', lines('4', '1 10', '2 5', '3 7', '4 4')],
        ['正负跨越极大区间', lines('2', '-1000000000 0', '0 1000000000')],
        ['全部重复区间', lines('5', '-3 7', '-3 7', '-3 7', '-3 7', '-3 7')],
        ['大量互不相交', makeIntervalsInput(rng, 20, -100, 100, 'disjoint')],
        ['连续首尾相接', makeIntervalsInput(rng, 30, 0, 500, 'touch')],
        ['随机 60 区间', makeIntervalsInput(rng, 60, -1000, 1000, 'random')],
        ['随机 150 区间', makeIntervalsInput(rng, 150, -5000, 5000, 'random')],
        ['随机 300 相接区间', makeIntervalsInput(rng, 300, -10000, 10000, 'touch')],
        ['随机 500 离散', makeIntervalsInput(rng, 500, -100000, 100000, 'disjoint')],
        ['随机 800 大范围', makeIntervalsInput(rng, 800, -100000000, 100000000, 'random')],
        ['随机 900 混合', makeIntervalsInput(rng, 900, -1000000000, 1000000000, 'random')],
        ['满规模 1000 压测', makeIntervalsInput(rng, 1000, -1000000000, 1000000000, 'random')],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-8-d');
    push({
      parentSlug: 'g3-matrix-8',
      partNo: 4,
      grade: 3,
      title: '三级综合模拟与查找：旋转有序数组最小值',
      desc: '一个原本**严格升序**且不含重复元素的数组，经过若干次向右循环旋转（`0 ~ n - 1` 次）后变成了旋转有序数组（例如 `[1,2,3,4,5]` 旋转 2 次得到 `[4,5,1,2,3]`）。\n\n请你使用二分查找在 `O(log n)` 时间内找出这个数组中的**最小值**及其 **0-based 下标**。',
      input: '第一行一个整数 `n`。\n第二行 `n` 个互不相同的整数 `a_0, a_1, ..., a_{n-1}`。',
      output: '一行两个整数，分别是最小值与其 0-based 下标，用空格分隔。',
      range: '`1 <= n <= 2000`，`-10^9 <= a_i <= 10^9`。',
      sampleNotes: [
        '最小值 `1` 在下标 `2` 处，输出 `{{OUT}}`。',
        '数组未旋转，最小值在下标 `0` 处，输出 `{{OUT}}`。',
        '旋转 `n - 1` 次后最小值来到末尾下标 `3` 处，输出 `{{OUT}}`。',
        '单元素数组最小值就在下标 `0` 处，输出 `{{OUT}}`。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int l = 0, r = n - 1;
    while (l < r) {
        int mid = l + (r - l) / 2;
        if (a[mid] > a[r]) l = mid + 1;
        else r = mid;
    }
    cout << a[l] << ' ' << l << '\\n';
    return 0;
}
`,
      hints: [
        '把中间值 `a[mid]` 与当前右端点 `a[r]` 比较，就能判断最小值位于哪一侧。',
        '如果 `a[mid] > a[r]`，说明旋转断点一定在严格右半侧，令 `l = mid + 1`。',
        '否则 `a[mid]` 本身可能是最小值或位于右半升序段，令 `r = mid`（不能减 1）。',
      ],
      cases: [
        ['旋转两次基础', lines(5, '4 5 1 2 3')],
        ['未旋转升序', lines(5, '1 2 3 4 5')],
        ['最小值在末尾', lines(4, '2 3 4 1')],
        ['单元素数组', lines(1, '42')],
        ['双元素已旋转', lines(2, '9 -3')],
        ['双元素未旋转', lines(2, '-3 9')],
        ['旋转一次最小值在 1', lines(6, '10 1 2 3 4 5')],
        ['含负数与极值', lines(7, '100 1000000000 -1000000000 -500 -10 0 50')],
        ['随机 30 中点旋转', makeRotatedArr(rng, 30, -100, 100, 15)],
        ['随机 80 左侧旋转', makeRotatedArr(rng, 80, -1000, 1000, 5)],
        ['随机 150 右侧旋转', makeRotatedArr(rng, 150, -5000, 5000, 148)],
        ['随机 300 未旋转', makeRotatedArr(rng, 300, -10000, 10000, 0)],
        ['随机 500 随机旋转', makeRotatedArr(rng, 500, -100000, 100000, rng.int(1, 499))],
        ['随机 800 大范围', makeRotatedArr(rng, 800, -10000000, 10000000, rng.int(1, 799))],
        ['随机 1200 末尾旋转', makeRotatedArr(rng, 1200, -1000000000, 1000000000, 1199)],
        ['随机 1500 旋转一次', makeRotatedArr(rng, 1500, -1000000000, 1000000000, 1)],
        ['满规模 2000 居中', makeRotatedArr(rng, 2000, -1000000000, 1000000000, 1000)],
        ['满规模 2000 随机', makeRotatedArr(rng, 2000, -1000000000, 1000000000, rng.int(1, 1999))],
      ],
    });
  }

  {
    const rng = makeRng('g3-matrix-8-e');
    push({
      parentSlug: 'g3-matrix-8',
      partNo: 5,
      grade: 3,
      title: '三级综合模拟与查找：最少会议室数量',
      desc: '有 `n` 场会议，每场会议用左闭右开时间区间 `[start, end)` 表示（这意味着如果一场会议在时刻 `t` 结束，另一场会议恰好在时刻 `t` 开始，它们**可以复用同一间会议室**）。\n\n请你计算至少需要准备多少间会议室，才能保证所有会议都能如期举行而不冲突。',
      input: '第一行一个整数 `n`。\n接下来 `n` 行，每行两个整数 `start` 和 `end`。',
      output: '一行一个整数，表示最少需要的会议室数量。',
      range: '`1 <= n <= 1000`，`0 <= start < end <= 10^9`。',
      sampleNotes: [
        '`[0, 30)` 与 `[5, 10)` 重叠，最多同时 2 场，需要 `{{OUT}}` 间。',
        '`[1, 3)` 和 `[3, 5)` 首尾衔接不重叠，只需 `{{OUT}}` 间。',
        '三场完全同时进行，需要 `{{OUT}}` 间。',
        '只有一场会议，需要 `{{OUT}}` 间。',
      ],
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<pair<int, int>> events;
    events.reserve(2 * n);
    for (int i = 0; i < n; ++i) {
        int s, e;
        cin >> s >> e;
        events.push_back(make_pair(s, 1));
        events.push_back(make_pair(e, -1));
    }
    sort(events.begin(), events.end());
    int cur = 0, ans = 0;
    for (size_t i = 0; i < events.size(); ++i) {
        cur += events[i].second;
        if (cur > ans) ans = cur;
    }
    cout << ans << '\\n';
    return 0;
}
`,
      hints: [
        '使用**扫描线**思想：把每场会议拆成两个事件：开始时刻 `(start, +1)` 和结束时刻 `(end, -1)`。',
        '将所有事件按时刻升序排序；`pair` 默认比较第二关键字时 `-1 < +1`，所以同一时刻会**先退场再进场**，天然支持会议室复用。',
        '按顺序累加当前占用会议室数 `cur`，其历史最大值即为最少需要的会议室数量。',
      ],
      cases: [
        ['典型重叠会议', lines('3', '0 30', '5 10', '15 20')],
        ['首尾衔接可复用', lines('2', '1 3', '3 5')],
        ['全部完全重叠', lines('3', '10 20', '10 20', '10 20')],
        ['单场会议', lines('1', '0 1')],
        ['嵌套四场同时开', lines('4', '0 100', '10 90', '20 80', '30 70')],
        ['同点交接高峰', lines('6', '0 5', '0 5', '5 10', '5 10', '5 10', '10 15')],
        ['极大时间戳边界', lines('4', '0 1000000000', '500000000 1000000000', '500000000 600000000', '600000000 900000000')],
        ['串行 15 场仅需 1 间', makeMeetingsInput(rng, 15, 100, 'chain')],
        ['随机 25 场', makeMeetingsInput(rng, 25, 100, 'random')],
        ['高并发 40 场', makeMeetingsInput(rng, 40, 200, 'overlap')],
        ['随机 80 场', makeMeetingsInput(rng, 80, 500, 'random')],
        ['随机 150 场', makeMeetingsInput(rng, 150, 1000, 'random')],
        ['串行 200 场', makeMeetingsInput(rng, 200, 5000, 'chain')],
        ['高并发 300 场', makeMeetingsInput(rng, 300, 10000, 'overlap')],
        ['随机 500 场大时间', makeMeetingsInput(rng, 500, 1000000, 'random')],
        ['随机 600 场', makeMeetingsInput(rng, 600, 10000000, 'random')],
        ['随机 800 场大时间', makeMeetingsInput(rng, 800, 100000000, 'random')],
        ['串行 1000 场压测', makeMeetingsInput(rng, 1000, 1000000, 'chain')],
        ['高并发 1000 场压测', makeMeetingsInput(rng, 1000, 1000000000, 'overlap')],
        ['满规模 1000 场随机', makeMeetingsInput(rng, 1000, 1000000000, 'random')],
      ],
    });
  }

  return out;
}

module.exports = build;
