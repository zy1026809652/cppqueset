/**
 * scripts/gesp/types.js —— GESP 1–8 级题型库（前半：1–5 级）
 *
 * 每个题型 = 4 个语义不同的变体（不是同一题换数据）。
 * 变体给出：题面、输入输出格式、10 组数据（JS 现算）、C++11 参考解。
 *
 * 铁律：
 *   - 只出整数题，禁止浮点（避免 JS 与 C++ 的精度口径不一致）
 *   - 期望输出一律由 JS 算，C++ 参考解另写，最后用 g++ 逐组比对
 *   - n ≤ 1000，行数少，适合课堂
 */
'use strict';

/* ---------------------------------------------------------------- 公共 */

/** 可复现随机数：同一 seed 永远出同一组数据，重跑不会改题 */
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const lines = (arr) => arr.join('\n') + '\n';

/** 10 组数据：前 2 组 sample，其余 hidden */
function pack(pairs) {
  return pairs.map(([stdin, out], i) => ({
    stdin: String(stdin).endsWith('\n') ? String(stdin) : String(stdin) + '\n',
    expectedStdout: String(out).endsWith('\n') ? String(out) : String(out) + '\n',
    visibility: i < 2 ? 'sample' : 'hidden',
    compareMode: 'trimmed',
  }));
}

const STARTER = `#include <bits/stdc++.h>
using namespace std;

int main() {
    // 在这里写你的代码
    return 0;
}
`;

const HEAD = `#include <bits/stdc++.h>
using namespace std;
`;

/* ================================================================ 1. sum-basic */
const sumBasic = {
  id: 'sum-basic',
  level: 1,
  topic: '循环',
  variants: [
    {
      key: 'n', name: '1 到 n 的和',
      stmt: '读入一个正整数 n，输出 1 + 2 + … + n。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10000）。', outf: '一行，一个整数。',
      cases: () => {
        const out = [];
        for (const n of [5, 10, 1, 2, 100, 999, 777, 50, 1234, 10000]) out.push([n, (n * (n + 1)) / 2]);
        return pack(out);
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;cout<<n*(n+1)/2<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'odd', name: '奇数和',
      stmt: '读入 n，输出 1 到 n 之间所有奇数的和。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10000）。', outf: '一行，一个整数。',
      cases: () => {
        const out = [];
        for (const n of [5, 10, 1, 7, 100, 99, 250, 3, 888, 1000]) {
          let s = 0; for (let i = 1; i <= n; i += 2) s += i; out.push([n, s]);
        }
        return pack(out);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;long long s=0;for(int i=1;i<=n;i+=2)s+=i;cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'even', name: '偶数和',
      stmt: '读入 n，输出 1 到 n 之间所有偶数的和（没有偶数就输出 0）。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10000）。', outf: '一行，一个整数。',
      cases: () => {
        const out = [];
        for (const n of [6, 9, 1, 2, 100, 77, 400, 13, 1024, 999]) {
          let s = 0; for (let i = 2; i <= n; i += 2) s += i; out.push([n, s]);
        }
        return pack(out);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;long long s=0;for(int i=2;i<=n;i+=2)s+=i;cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'sq', name: '平方和',
      stmt: '读入 n，输出 1² + 2² + … + n²。',
      inf: '一行一个整数 n（1 ≤ n ≤ 1000）。', outf: '一行，一个整数。',
      cases: () => {
        const out = [];
        for (const n of [3, 5, 1, 10, 100, 77, 500, 64, 999, 1000]) {
          let s = 0; for (let i = 1; i <= n; i += 1) s += i * i; out.push([n, s]);
        }
        return pack(out);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;long long s=0;for(long long i=1;i<=n;i++)s+=i*i;cout<<s<<endl;return 0;}`,
      diff: 1,
    },
  ],
};

/* ================================================================ 2. arith */
const arith = {
  id: 'arith',
  level: 1,
  topic: '输入输出',
  variants: [
    {
      key: 'mul', name: '两数相乘',
      stmt: '读入两个整数 a、b，输出 a × b。',
      inf: '一行两个整数 a b（-10000 ≤ a,b ≤ 10000）。', outf: '一行，一个整数。',
      cases: () => pack([[3, 4], [7, 8], [0, 9], [-3, 5], [100, 100], [-7, -8], [123, 45], [9999, 9], [1, 1], [-1, 10000]]
        .map(([a, b]) => [`${a} ${b}`, a * b])),
      cpp: `${HEAD}
int main(){long long a,b;cin>>a>>b;cout<<a*b<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'divmod', name: '商与余数',
      stmt: '读入两个正整数 a、b（b 不为 0），输出 a÷b 的商和余数，用一个空格隔开。',
      inf: '一行两个整数 a b（1 ≤ b ≤ a ≤ 100000）。', outf: '一行两个整数：商 余数。',
      cases: () => pack([[7, 2], [10, 3], [100, 7], [9, 9], [1, 1], [12345, 6], [999, 10], [88, 5], [1000, 33], [47, 8]]
        .map(([a, b]) => [`${a} ${b}`, `${Math.floor(a / b)} ${a % b}`])),
      cpp: `${HEAD}
int main(){int a,b;cin>>a>>b;cout<<a/b<<" "<<a%b<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'avg3', name: '三数平均（整数）',
      stmt: '读入三个整数，输出它们的平均值向下取整。',
      inf: '一行三个整数（0 ≤ 每个数 ≤ 1000）。', outf: '一行，一个整数。',
      cases: () => pack([[1, 2, 3], [10, 20, 31], [0, 0, 0], [100, 100, 100], [5, 5, 6], [7, 8, 9], [1, 1, 2], [999, 1000, 1000], [3, 4, 4], [11, 22, 33]]
        .map((t) => [t.join(' '), Math.floor((t[0] + t[1] + t[2]) / 3)])),
      cpp: `${HEAD}
int main(){int a,b,c;cin>>a>>b>>c;cout<<(a+b+c)/3<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'swap', name: '交换两个数',
      stmt: '读入两个整数 a、b，先输出 b，再输出 a。',
      inf: '一行两个整数（-1000 ≤ a,b ≤ 1000）。', outf: '一行两个整数，用一个空格隔开。',
      cases: () => pack([[1, 2], [10, 20], [0, 5], [-3, 7], [100, -100], [8, 8], [999, 1], [42, 24], [-1, -2], [7, 0]]
        .map(([a, b]) => [`${a} ${b}`, `${b} ${a}`])),
      cpp: `${HEAD}
int main(){int a,b;cin>>a>>b;cout<<b<<" "<<a<<endl;return 0;}`,
      diff: 1,
    },
  ],
};

/* ================================================================ 3. branch */
const branch = {
  id: 'branch',
  level: 1,
  topic: '多分支',
  variants: [
    {
      key: 'grade', name: '成绩等级',
      stmt: '90 分及以上输出 A，80–89 输出 B，70–79 输出 C，60–69 输出 D，60 以下输出 E。',
      inf: '一行一个整数 score（0 ≤ score ≤ 100）。', outf: '一行一个大写字母。',
      cases: () => {
        const g = (s) => (s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'E');
        return pack([90, 89, 80, 79, 60, 59, 100, 0, 95, 72].map((s) => [s, g(s)]));
      },
      cpp: `${HEAD}
int main(){int s;cin>>s;if(s>=90)cout<<"A";else if(s>=80)cout<<"B";else if(s>=70)cout<<"C";else if(s>=60)cout<<"D";else cout<<"E";cout<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'leap', name: '闰年判断',
      stmt: '闰年输出 YES，否则输出 NO。规则：能被 4 整除且不能被 100 整除，或能被 400 整除。',
      inf: '一行一个整数 year（1 ≤ year ≤ 9999）。', outf: '一行 YES 或 NO。',
      cases: () => {
        const f = (y) => (y % 400 === 0 || (y % 4 === 0 && y % 100 !== 0) ? 'YES' : 'NO');
        return pack([2024, 2023, 1900, 2000, 2100, 2400, 4, 100, 1996, 2026].map((y) => [y, f(y)]));
      },
      cpp: `${HEAD}
int main(){int y;cin>>y;cout<<((y%400==0||(y%4==0&&y%100!=0))?"YES":"NO")<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'max3', name: '三个数里最大',
      stmt: '读入三个整数，输出其中最大的那个。',
      inf: '一行三个整数（-10000 ≤ 每个 ≤ 10000）。', outf: '一行，一个整数。',
      cases: () => pack([[1, 2, 3], [9, 2, 5], [-1, -5, -3], [7, 7, 7], [100, 0, 99], [-10, 10, 0], [5, 4, 6], [1, 1, 2], [0, -1, 1], [1000, 999, 998]]
        .map((t) => [t.join(' '), Math.max(...t)])),
      cpp: `${HEAD}
int main(){int a,b,c;cin>>a>>b>>c;cout<<max(a,max(b,c))<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'tri', name: '三角形判断',
      stmt: '读入三条边长，能组成三角形输出 YES，否则输出 NO。',
      inf: '一行三个正整数（1 ≤ 每条边 ≤ 1000）。', outf: '一行 YES 或 NO。',
      cases: () => {
        const f = (a, b, c) => (a + b > c && a + c > b && b + c > a ? 'YES' : 'NO');
        return pack([[3, 4, 5], [1, 2, 3], [5, 5, 5], [2, 3, 4], [1, 1, 2], [10, 10, 1], [6, 8, 10], [7, 7, 15], [100, 100, 100], [2, 2, 3]]
          .map((t) => [t.join(' '), f(...t)]));
      },
      cpp: `${HEAD}
int main(){int a,b,c;cin>>a>>b>>c;cout<<((a+b>c&&a+c>b&&b+c>a)?"YES":"NO")<<endl;return 0;}`,
      diff: 2,
    },
  ],
};

/* ================================================================ 4. loop-count */
const loopCount = {
  id: 'loop-count',
  level: 2,
  topic: '循环',
  variants: [
    {
      key: 'mult', name: '倍数个数',
      stmt: '读入 n 和 k，输出 1 到 n 里能被 k 整除的数的个数。',
      inf: '一行两个整数 n k（1 ≤ n ≤ 10000，1 ≤ k ≤ 100）。', outf: '一行，一个整数。',
      cases: () => pack([[10, 2], [100, 3], [1, 1], [50, 7], [1000, 10], [7, 8], [999, 9], [20, 4], [13, 5], [10000, 100]]
        .map(([n, k]) => [`${n} ${k}`, Math.floor(n / k)])),
      cpp: `${HEAD}
int main(){int n,k;cin>>n>>k;cout<<n/k<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'divisors', name: '约数个数',
      stmt: '读入 n，输出它有多少个正约数。',
      inf: '一行一个整数 n（1 ≤ n ≤ 100000）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => { let c = 0; for (let i = 1; i * i <= n; i += 1) if (n % i === 0) c += i * i === n ? 1 : 2; return c; };
        return pack([12, 36, 1, 7, 100, 97, 256, 1000, 999, 100000].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;int c=0;for(int i=1;(long long)i*i<=n;i++)if(n%i==0)c+=(i*i==n?1:2);cout<<c<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'perfect', name: '完数判断',
      stmt: '如果一个数等于它所有真约数（不含自身）之和，就叫完数。读入 n，是完数输出 YES，否则 NO。',
      inf: '一行一个整数 n（2 ≤ n ≤ 100000）。', outf: '一行 YES 或 NO。',
      cases: () => {
        const f = (n) => { let s = 0; for (let i = 1; i < n; i += 1) if (n % i === 0) s += i; return s === n ? 'YES' : 'NO'; };
        return pack([6, 28, 12, 496, 100, 8128, 30, 1, 2, 33550336 % 1000].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;int s=0;for(int i=1;i<n;i++)if(n%i==0)s+=i;cout<<(s==n?"YES":"NO")<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'digitsum', name: '数位之和',
      stmt: '读入一个非负整数 n，输出它每一位数字的和。',
      inf: '一行一个整数 n（0 ≤ n ≤ 10^9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => String(n).split('').reduce((s, c) => s + Number(c), 0);
        return pack([123, 909, 0, 7, 1000000000, 999999999, 2026, 555, 10, 123456789].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;int s=0;while(n){s+=n%10;n/=10;}cout<<s<<endl;return 0;}`,
      diff: 1,
    },
  ],
};

/* ================================================================ 5. array-basic */
const arrayBasic = {
  id: 'array-basic',
  level: 2,
  topic: '数组',
  variants: [
    {
      key: 'max', name: '最大值',
      stmt: '读入 n 个整数，输出其中最大的数。',
      inf: '第一行整数 n（1 ≤ n ≤ 1000），第二行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(501);
        const out = [];
        const fixed = [[5, [3, 9, 2, 7, 1]], [3, [-5, -1, -9]], [6, [10, 10, 10, 1, 2, 3]]];
        for (const [n, a] of fixed) out.push([`${n}\n${a.join(' ')}`, Math.max(...a)]);
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 60);
          const a = Array.from({ length: n }, () => int(r, -100, 200));
          out.push([`${n}\n${a.join(' ')}`, Math.max(...a)]);
        }
        return pack(out);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;int m=-1e9;for(int i=0;i<n;i++){int x;cin>>x;m=max(m,x);}cout<<m<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'sum', name: '总和',
      stmt: '读入 n 个整数，输出它们的和。',
      inf: '第一行整数 n，第二行 n 个整数（绝对值 ≤ 10000）。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(502);
        const out = [[[1, 2, 3, 4].length + '\n1 2 3 4', 10]];
        const res = [['4\n1 2 3 4', 10], ['3\n-1 -2 -3', -6], ['1\n100', 100]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 80);
          const a = Array.from({ length: n }, () => int(r, -500, 500));
          res.push([`${n}\n${a.join(' ')}`, a.reduce((s, x) => s + x, 0)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;long long s=0;for(int i=0;i<n;i++){long long x;cin>>x;s+=x;}cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'minpos', name: '最小值与位置',
      stmt: '读入 n 个整数，输出最小的数和它第一次出现的位置（位置从 1 开始）。',
      inf: '第一行整数 n，第二行 n 个整数。', outf: '一行两个整数：最小值 位置。',
      cases: () => {
        const r = rng(503);
        const calc = (a) => { let m = a[0]; let p = 1; for (let i = 1; i < a.length; i += 1) if (a[i] < m) { m = a[i]; p = i + 1; } return `${m} ${p}`; };
        const res = [['5\n4 2 9 2 7', calc([4, 2, 9, 2, 7])], ['3\n5 5 5', '5 1'], ['4\n-1 0 -1 2', '-1 1']];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 50);
          const a = Array.from({ length: n }, () => int(r, -50, 50));
          res.push([`${n}\n${a.join(' ')}`, calc(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;int m,p=1;cin>>m;for(int i=2;i<=n;i++){int x;cin>>x;if(x<m){m=x;p=i;}}cout<<m<<" "<<p<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'countge', name: '不小于平均的个数',
      stmt: '读入 n 个整数，先算出它们的平均值（向下取整），再输出有多少个数不小于这个平均值。',
      inf: '第一行整数 n，第二行 n 个整数（非负）。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(504);
        const calc = (a) => { const avg = Math.floor(a.reduce((s, x) => s + x, 0) / a.length); return a.filter((x) => x >= avg).length; };
        const res = [['5\n1 2 3 4 5', calc([1, 2, 3, 4, 5])], ['4\n10 0 10 0', calc([10, 0, 10, 0])], ['3\n7 7 7', '3']];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 60);
          const a = Array.from({ length: n }, () => int(r, 0, 100));
          res.push([`${n}\n${a.join(' ')}`, calc(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);long long s=0;for(int i=0;i<n;i++){cin>>a[i];s+=a[i];}long long avg=s/n;int c=0;for(int x:a)if(x>=avg)c++;cout<<c<<endl;return 0;}`,
      diff: 2,
    },
  ],
};

/* ================================================================ 6. string-basic */
const stringBasic = {
  id: 'string-basic',
  level: 2,
  topic: '字符串',
  variants: [
    {
      key: 'rev', name: '反转字符串',
      stmt: '读入一个只含小写字母的字符串，把它倒过来输出。',
      inf: '一行一个字符串（长度 1–100）。', outf: '一行，反转后的字符串。',
      cases: () => {
        const ws = ['abc', 'cplusplus', 'a', 'level', 'hello', 'zzz', 'algorithm', 'qwerty', 'abba', 'micro'];
        return pack(ws.map((w) => [w, [...w].reverse().join('')]));
      },
      cpp: `${HEAD}
int main(){string s;cin>>s;reverse(s.begin(),s.end());cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'pal', name: '回文判断',
      stmt: '读入一个只含小写字母的字符串，是回文输出 YES，否则输出 NO。',
      inf: '一行一个字符串（长度 1–100）。', outf: '一行 YES 或 NO。',
      cases: () => {
        const ws = ['level', 'abc', 'a', 'abba', 'abca', 'noon', 'hello', 'zz', 'racecar', 'xy'];
        return pack(ws.map((w) => [w, w === [...w].reverse().join('') ? 'YES' : 'NO']));
      },
      cpp: `${HEAD}
int main(){string s;cin>>s;string t=s;reverse(t.begin(),t.end());cout<<(s==t?"YES":"NO")<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'vowel', name: '元音计数',
      stmt: '读入一个只含小写字母的字符串，输出其中 a、e、i、o、u 的总个数。',
      inf: '一行一个字符串（长度 1–100）。', outf: '一行，一个整数。',
      cases: () => {
        const ws = ['hello', 'aeiou', 'xyz', 'algorithm', 'education', 'rhythm', 'queue', 'a', 'microcomputer', 'beautiful'];
        const f = (w) => [...w].filter((c) => 'aeiou'.includes(c)).length;
        return pack(ws.map((w) => [w, f(w)]));
      },
      cpp: `${HEAD}
int main(){string s;cin>>s;int c=0;for(char ch:s)if(string("aeiou").find(ch)!=string::npos)c++;cout<<c<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'upper', name: '大写转小写',
      stmt: '读入一个字符串（可能含大写字母），把所有大写字母变成小写，其余不变。',
      inf: '一行一个字符串（长度 1–100，只含字母）。', outf: '一行，处理后的字符串。',
      cases: () => {
        const ws = ['Hello', 'CPP', 'aBcD', 'Z', 'MicroSoft', 'ALGORITHM', 'qQ', 'Study', 'IOS', 'xyz'];
        return pack(ws.map((w) => [w, w.toLowerCase()]));
      },
      cpp: `${HEAD}
int main(){string s;cin>>s;for(char &c:s)if(c>='A'&&c<='Z')c=c-'A'+'a';cout<<s<<endl;return 0;}`,
      diff: 1,
    },
  ],
};

/* ================================================================ 7. digit */
const digit = {
  id: 'digit',
  level: 2,
  topic: '循环',
  variants: [
    {
      key: 'sum', name: '数位和',
      stmt: '读入一个正整数 n，输出它每一位数字的和。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10^9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => String(n).split('').reduce((s, c) => s + Number(c), 0);
        return pack([123, 1000, 9, 2026, 999999, 123456789, 500, 77, 111111, 987654321].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;int s=0;while(n){s+=n%10;n/=10;}cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'rev', name: '数位反转',
      stmt: '读入一个正整数 n，输出它倒过来读的数（前导 0 不输出）。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10^9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => Number(String(n).split('').reverse().join(''));
        return pack([123, 1200, 7, 1000, 2026, 90909, 456, 8080, 13, 987654321].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;long long r=0;while(n){r=r*10+n%10;n/=10;}cout<<r<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'maxd', name: '最大的数位',
      stmt: '读入一个正整数 n，输出它各位数字中最大的那个。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10^9）。', outf: '一行，一个数字。',
      cases: () => {
        const f = (n) => Math.max(...String(n).split('').map(Number));
        return pack([123, 909, 5, 2026, 111, 987654, 4000, 77, 123456789, 8008].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;int m=0;while(n){m=max(m,(int)(n%10));n/=10;}cout<<m<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'countx', name: '数字 x 出现几次',
      stmt: '读入 n 和一位数字 x，输出 x 在 1 到 n 的所有整数里一共出现了多少次（按十进制写出来的字符数）。',
      inf: '一行两个整数 n x（1 ≤ n ≤ 10000，0 ≤ x ≤ 9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n, x) => { let c = 0; for (let i = 1; i <= n; i += 1) for (const ch of String(i)) if (Number(ch) === x) c += 1; return c; };
        return pack([[100, 1], [20, 2], [9, 9], [1000, 0], [50, 5], [99, 9], [10, 1], [300, 3], [7, 8], [500, 0]]
          .map(([n, x]) => [`${n} ${x}`, f(n, x)]));
      },
      cpp: `${HEAD}
int main(){int n,x;cin>>n>>x;int c=0;for(int i=1;i<=n;i++){int t=i;while(t){if(t%10==x)c++;t/=10;}}cout<<c<<endl;return 0;}`,
      diff: 3,
    },
  ],
};

/* ================================================================ 8. prime */
const prime = {
  id: 'prime',
  level: 3,
  topic: '函数',
  variants: [
    {
      key: 'check', name: '质数判断',
      stmt: '读入 n，是质数输出 YES，否则输出 NO（1 不是质数）。',
      inf: '一行一个整数 n（1 ≤ n ≤ 10^7）。', outf: '一行 YES 或 NO。',
      cases: () => {
        const f = (n) => { if (n < 2) return 'NO'; for (let i = 2; i * i <= n; i += 1) if (n % i === 0) return 'NO'; return 'YES'; };
        return pack([7, 9, 1, 2, 97, 100, 7919, 1000000, 999983, 4].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
bool isp(long long n){if(n<2)return false;for(long long i=2;i*i<=n;i++)if(n%i==0)return false;return true;}
int main(){long long n;cin>>n;cout<<(isp(n)?"YES":"NO")<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'count', name: '区间质数个数',
      stmt: '读入 L 和 R，输出 L 到 R 之间（含两端）有多少个质数。',
      inf: '一行两个整数 L R（1 ≤ L ≤ R ≤ 100000）。', outf: '一行，一个整数。',
      cases: () => {
        const sieve = (n) => { const p = new Uint8Array(n + 1).fill(1); p[0] = p[1] = 0; for (let i = 2; i * i <= n; i += 1) if (p[i]) for (let j = i * i; j <= n; j += i) p[j] = 0; return p; };
        const p = sieve(100000);
        const f = (l, r) => { let c = 0; for (let i = l; i <= r; i += 1) if (p[i]) c += 1; return c; };
        return pack([[1, 100], [10, 20], [1, 10], [90, 100], [100, 200], [1000, 1100], [2, 2], [99990, 100000], [500, 600], [1, 1000]]
          .map(([l, r]) => [`${l} ${r}`, f(l, r)]));
      },
      cpp: `${HEAD}
int main(){int L,R;cin>>L>>R;vector<int>p(R+1,1);p[0]=p[1]=0;for(int i=2;(long long)i*i<=R;i++)if(p[i])for(int j=i*i;j<=R;j+=i)p[j]=0;int c=0;for(int i=L;i<=R;i++)if(p[i])c++;cout<<c<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'spf', name: '最小质因数',
      stmt: '读入 n（n ≥ 2），输出它最小的质因数。',
      inf: '一行一个整数 n（2 ≤ n ≤ 10^9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => { for (let i = 2; i * i <= n; i += 1) if (n % i === 0) return i; return n; };
        return pack([12, 97, 100, 49, 1000000007, 91, 121, 1000, 15, 1000000000].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;for(long long i=2;i*i<=n;i++)if(n%i==0){cout<<i<<endl;return 0;}cout<<n<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'factorsum', name: '质因数之和',
      stmt: '把 n 分解质因数，输出所有质因数的和（重复的算多次，例如 12 = 2×2×3，和为 7）。',
      inf: '一行一个整数 n（2 ≤ n ≤ 10^9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => { let s = 0; let t = n; for (let i = 2; i * i <= t; i += 1) while (t % i === 0) { s += i; t /= i; } if (t > 1) s += t; return s; };
        return pack([12, 100, 97, 36, 1000, 91, 1024, 777, 999, 1000000000].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){long long n;cin>>n;long long s=0;for(long long i=2;i*i<=n;i++)while(n%i==0){s+=i;n/=i;}if(n>1)s+=n;cout<<s<<endl;return 0;}`,
      diff: 3,
    },
  ],
};

/* ================================================================ 9. sort-basic */
const sortBasic = {
  id: 'sort-basic',
  level: 3,
  topic: '排序',
  variants: [
    {
      key: 'asc', name: '升序排列',
      stmt: '读入 n 个整数，从小到大输出，用一个空格隔开。',
      inf: '第一行整数 n，第二行 n 个整数。', outf: '一行 n 个整数。',
      cases: () => {
        const r = rng(901);
        const res = [['5\n3 1 4 2 5', '1 2 3 4 5'], ['3\n9 -1 0', '-1 0 9'], ['1\n7', '7']];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 40);
          const a = Array.from({ length: n }, () => int(r, -100, 100));
          res.push([`${n}\n${a.join(' ')}`, a.slice().sort((x, y) => x - y).join(' ')]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;sort(a.begin(),a.end());for(int i=0;i<n;i++)cout<<a[i]<<(i==n-1?"":" ");return 0;}`,
      diff: 1,
    },
    {
      key: 'desc', name: '降序排列',
      stmt: '读入 n 个整数，从大到小输出，用一个空格隔开。',
      inf: '第一行整数 n，第二行 n 个整数。', outf: '一行 n 个整数。',
      cases: () => {
        const r = rng(902);
        const res = [['5\n3 1 4 2 5', '5 4 3 2 1'], ['3\n9 -1 0', '9 0 -1'], ['1\n7', '7']];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 40);
          const a = Array.from({ length: n }, () => int(r, -100, 100));
          res.push([`${n}\n${a.join(' ')}`, a.slice().sort((x, y) => y - x).join(' ')]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;sort(a.begin(),a.end(),greater<int>());for(int i=0;i<n;i++)cout<<a[i]<<(i==n-1?"":" ");return 0;}`,
      diff: 1,
    },
    {
      key: 'dedup', name: '去重后升序',
      stmt: '读入 n 个整数，去掉重复的，剩下的从小到大输出。',
      inf: '第一行整数 n，第二行 n 个整数。', outf: '一行，若干个整数。',
      cases: () => {
        const r = rng(903);
        const f = (a) => [...new Set(a)].sort((x, y) => x - y).join(' ');
        const res = [['6\n3 1 3 2 1 2', f([3, 1, 3, 2, 1, 2])], ['4\n5 5 5 5', '5'], ['5\n-1 0 -1 2 0', f([-1, 0, -1, 2, 0])]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 40);
          const a = Array.from({ length: n }, () => int(r, 1, 12));
          res.push([`${n}\n${a.join(' ')}`, f(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;sort(a.begin(),a.end());a.erase(unique(a.begin(),a.end()),a.end());for(int i=0;i<(int)a.size();i++)cout<<a[i]<<(i+1==(int)a.size()?"":" ");return 0;}`,
      diff: 2,
    },
    {
      key: 'kth', name: '第 k 小',
      stmt: '读入 n 个整数和 k，输出从小到大排第 k 个数（k 从 1 开始）。',
      inf: '第一行两个整数 n k，第二行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(904);
        const res = [['5 2\n3 1 4 2 5', 2], ['3 1\n9 -1 0', -1], ['4 4\n5 5 5 5', 5]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 30);
          const kk = int(r, 1, n);
          const a = Array.from({ length: n }, () => int(r, -50, 50));
          res.push([`${n} ${kk}\n${a.join(' ')}`, a.slice().sort((x, y) => x - y)[kk - 1]]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,k;cin>>n>>k;vector<int>a(n);for(int&x:a)cin>>x;nth_element(a.begin(),a.begin()+k-1,a.end());cout<<a[k-1]<<endl;return 0;}`,
      diff: 2,
    },
  ],
};

/* ================================================================ 10. matrix */
const matrix = {
  id: 'matrix',
  level: 3,
  topic: '二维数组',
  variants: [
    {
      key: 'sum', name: '矩阵元素和',
      stmt: '读入一个 n 行 m 列的整数矩阵，输出所有元素的和。',
      inf: '第一行 n m（1 ≤ n,m ≤ 50），接下来 n 行每行 m 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1001);
        const mk = (n, m, lo, hi) => Array.from({ length: n }, () => Array.from({ length: m }, () => int(r, lo, hi)));
        const flat = (g) => `${g.length} ${g[0].length}\n${g.map((row) => row.join(' ')).join('\n')}`;
        const sum = (g) => g.flat().reduce((s, x) => s + x, 0);
        const gs = [[[1, 2], [3, 4]], [[5, -5], [0, 0]], [[7]]];
        const res = gs.map((g) => [flat(g), sum(g)]);
        for (let k = 0; k < 7; k += 1) {
          const g = mk(int(r, 2, 6), int(r, 2, 6), -20, 50);
          res.push([flat(g), sum(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;long long s=0;for(int i=0;i<n*m;i++){int x;cin>>x;s+=x;}cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'trans', name: '矩阵转置',
      stmt: '读入一个 n 行 m 列的矩阵，输出它的转置（m 行 n 列）。',
      inf: '第一行 n m，接下来 n 行每行 m 个整数。', outf: 'm 行，每行 n 个整数。',
      cases: () => {
        const r = rng(1002);
        const flat = (g) => `${g.length} ${g[0].length}\n${g.map((row) => row.join(' ')).join('\n')}`;
        const tr = (g) => g[0].map((_, j) => g.map((row) => row[j]));
        const fo = (g) => g.map((row) => row.join(' ')).join('\n');
        const gs = [[[1, 2, 3], [4, 5, 6]], [[1], [2], [3]], [[9, 8], [7, 6]]];
        const res = gs.map((g) => [flat(g), fo(tr(g))]);
        for (let k = 0; k < 7; k += 1) {
          const nn = int(r, 2, 5); const mm = int(r, 2, 5);
          const g = Array.from({ length: nn }, () => Array.from({ length: mm }, () => int(r, -9, 30)));
          res.push([flat(g), fo(tr(g))]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<vector<int>>a(n,vector<int>(m));for(auto&r:a)for(int&x:r)cin>>x;for(int j=0;j<m;j++){for(int i=0;i<n;i++)cout<<a[i][j]<<(i+1==n?"":" ");cout<<endl;}return 0;}`,
      diff: 2,
    },
    {
      key: 'diag', name: '主对角线之和',
      stmt: '读入一个 n 阶方阵，输出主对角线（左上到右下）上所有元素的和。',
      inf: '第一行 n（1 ≤ n ≤ 50），接下来 n 行每行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1003);
        const flat = (g) => `${g.length}\n${g.map((row) => row.join(' ')).join('\n')}`;
        const ds = (g) => g.reduce((s, row, i) => s + row[i], 0);
        const gs = [[[1, 2], [3, 4]], [[5]], [[1, 0, 0], [0, 2, 0], [0, 0, 3]]];
        const res = gs.map((g) => [flat(g), ds(g)]);
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 2, 8);
          const g = Array.from({ length: n }, () => Array.from({ length: n }, () => int(r, -10, 30)));
          res.push([flat(g), ds(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;long long s=0;for(int i=0;i<n;i++)for(int j=0;j<n;j++){int x;cin>>x;if(i==j)s+=x;}cout<<s<<endl;return 0;}`,
      diff: 1,
    },
    {
      key: 'rowmax', name: '每行最大值',
      stmt: '读入一个 n 行 m 列的矩阵，输出每一行的最大值，每行一个。',
      inf: '第一行 n m，接下来 n 行每行 m 个整数。', outf: 'n 行，每行一个整数。',
      cases: () => {
        const r = rng(1004);
        const flat = (g) => `${g.length} ${g[0].length}\n${g.map((row) => row.join(' ')).join('\n')}`;
        const rm = (g) => g.map((row) => Math.max(...row)).join('\n');
        const gs = [[[1, 2], [3, 4]], [[5, -5, 0]], [[7, 7], [1, 9]]];
        const res = gs.map((g) => [flat(g), rm(g)]);
        for (let k = 0; k < 7; k += 1) {
          const nn = int(r, 2, 6); const mm = int(r, 2, 6);
          const g = Array.from({ length: nn }, () => Array.from({ length: mm }, () => int(r, -20, 60)));
          res.push([flat(g), rm(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;for(int i=0;i<n;i++){int mx=-1e9;for(int j=0;j<m;j++){int x;cin>>x;mx=max(mx,x);}cout<<mx<<endl;}return 0;}`,
      diff: 2,
    },
  ],
};

module.exports = { rng, int, lines, pack, STARTER, HEAD, types: [sumBasic, arith, branch, loopCount, arrayBasic, stringBasic, digit, prime, sortBasic, matrix] };
