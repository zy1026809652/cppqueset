/**
 * scripts/gesp/types-b.js —— GESP 1–8 级题型库（后半：5–8 级）
 */
'use strict';

const { rng, int, pack, STARTER, HEAD } = require('./types-a.js');

/* ================================================================ 11. binary-search */
const bsearch = {
  id: 'bsearch',
  level: 5,
  topic: '二分',
  variants: [
    {
      key: 'exist', name: '二分查找',
      stmt: '在一个从小到大排好序的数组里找 x。找到输出它的下标（从 1 开始），找不到输出 -1。',
      inf: '第一行 n x，第二行 n 个递增整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1101);
        const res = [['5 3\n1 2 3 4 5', 3], ['4 9\n1 3 5 7', -1], ['1 1\n1', 1]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 30);
          const a = Array.from({ length: n }, () => int(r, 1, 60)).sort((x, y) => x - y);
          const x = int(r, 1, 70);
          const p = a.indexOf(x);
          res.push([`${n} ${x}\n${a.join(' ')}`, p >= 0 ? p + 1 : -1]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,x;cin>>n>>x;vector<int>a(n);for(int&t:a)cin>>t;auto it=lower_bound(a.begin(),a.end(),x);cout<<(it!=a.end()&&*it==x?it-a.begin()+1:-1)<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'lower', name: '第一个不小于 x 的位置',
      stmt: '在递增数组里找第一个大于等于 x 的数的位置（从 1 开始）；都不满足输出 n+1。',
      inf: '第一行 n x，第二行 n 个递增整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1102);
        const f = (a, x) => { const i = a.findIndex((v) => v >= x); return i < 0 ? a.length + 1 : i + 1; };
        const res = [['5 3\n1 2 3 4 5', f([1, 2, 3, 4, 5], 3)], ['4 9\n1 3 5 7', f([1, 3, 5, 7], 9)], ['1 1\n1', 1]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 4, 26);
          const a = Array.from({ length: n }, () => int(r, 1, 50)).sort((x, y) => x - y);
          const x = int(r, 1, 60);
          res.push([`${n} ${x}\n${a.join(' ')}`, f(a, x)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,x;cin>>n>>x;vector<int>a(n);for(int&t:a)cin>>t;int p=lower_bound(a.begin(),a.end(),x)-a.begin();cout<<p+1<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'count', name: '区间内有多少个数',
      stmt: '在递增数组里，统计有多少个数落在 [L, R] 内。',
      inf: '第一行 n L R，第二行 n 个递增整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1103);
        const f = (a, l, rr) => a.filter((v) => v >= l && v <= rr).length;
        const res = [['5 2 4\n1 2 3 4 5', 3], ['4 10 20\n1 3 5 7', 0], ['3 1 1\n1 1 1', 3]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 4, 30);
          const a = Array.from({ length: n }, () => int(r, 1, 50)).sort((x, y) => x - y);
          let l = int(r, 1, 40); let rr = int(r, l, 60);
          res.push([`${n} ${l} ${rr}\n${a.join(' ')}`, f(a, l, rr)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,L,R;cin>>n>>L>>R;vector<int>a(n);for(int&t:a)cin>>t;cout<<upper_bound(a.begin(),a.end(),R)-lower_bound(a.begin(),a.end(),L)<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'answer', name: '二分答案：最少需要几轮',
      stmt: '有 n 堆石子，每一轮你可以把所有堆都削掉 x 个（不足 x 的堆清零）。给定目标：每堆都变成 0。求最少轮数——换个说法：输出最大堆的大小除以每轮能削的量向上取整。读入 n 和 k，输出 ceil(max/k)。',
      inf: '第一行 n k，第二行 n 个正整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1104);
        const f = (a, k) => Math.ceil(Math.max(...a) / k);
        const res = [['3 5\n10 7 3', 2], ['4 2\n1 2 3 4', 2], ['1 100\n99', 1]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 3, 20);
          const kk = int(r, 2, 9);
          const a = Array.from({ length: n }, () => int(r, 1, 100));
          res.push([`${n} ${kk}\n${a.join(' ')}`, f(a, kk)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,k;cin>>n>>k;int mx=0;for(int i=0;i<n;i++){int x;cin>>x;mx=max(mx,x);}cout<<(mx+k-1)/k<<endl;return 0;}`,
      diff: 3,
    },
  ],
};

/* ================================================================ 12. prefix-sum */
const prefixSum = {
  id: 'prefix-sum',
  level: 5,
  topic: '前缀和',
  variants: [
    {
      key: 'range', name: '区间和',
      stmt: '读入 n 个数和 m 次询问，每次询问一段区间的和。',
      inf: '第一行 n m，第二行 n 个整数，接下来 m 行每行 L R。', outf: 'm 行，每行一个整数。',
      cases: () => {
        const r = rng(1201);
        const build = (a, qs) => qs.map(([l, rr]) => a.slice(l - 1, rr).reduce((s, x) => s + x, 0)).join('\n');
        const res = [
          ['5 2\n1 2 3 4 5\n1 3\n2 5', build([1, 2, 3, 4, 5], [[1, 3], [2, 5]])],
          ['4 1\n10 -1 3 3\n1 4', build([10, -1, 3, 3], [[1, 4]])],
          ['3 2\n1 1 1\n1 1\n3 3', build([1, 1, 1], [[1, 1], [3, 3]])],
        ];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 30); const m = int(r, 2, 5);
          const a = Array.from({ length: n }, () => int(r, -20, 40));
          const qs = Array.from({ length: m }, () => { const l = int(r, 1, n); const rr = int(r, l, n); return [l, rr]; });
          res.push([`${n} ${m}\n${a.join(' ')}\n${qs.map((q) => q.join(' ')).join('\n')}`, build(a, qs)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<long long>p(n+1);for(int i=1;i<=n;i++){long long x;cin>>x;p[i]=p[i-1]+x;}while(m--){int l,r;cin>>l>>r;cout<<p[r]-p[l-1]<<endl;}return 0;}`,
      diff: 2,
    },
    {
      key: 'oddcount', name: '区间奇数个数',
      stmt: '读入 n 个数和 m 次询问，每次输出区间 [L,R] 里有多少个奇数。',
      inf: '第一行 n m，第二行 n 个整数，接下来 m 行 L R。', outf: 'm 行，每行一个整数。',
      cases: () => {
        const r = rng(1202);
        const build = (a, qs) => qs.map(([l, rr]) => a.slice(l - 1, rr).filter((x) => Math.abs(x) % 2 === 1).length).join('\n');
        const res = [
          ['5 2\n1 2 3 4 5\n1 3\n2 5', build([1, 2, 3, 4, 5], [[1, 3], [2, 5]])],
          ['4 1\n2 4 6 8\n1 4', 0],
          ['3 2\n1 1 1\n1 3\n2 2', build([1, 1, 1], [[1, 3], [2, 2]])],
        ];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 30); const m = int(r, 2, 5);
          const a = Array.from({ length: n }, () => int(r, 1, 50));
          const qs = Array.from({ length: m }, () => { const l = int(r, 1, n); return [l, int(r, l, n)]; });
          res.push([`${n} ${m}\n${a.join(' ')}\n${qs.map((q) => q.join(' ')).join('\n')}`, build(a, qs)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<int>p(n+1);for(int i=1;i<=n;i++){int x;cin>>x;p[i]=p[i-1]+(x%2!=0);}while(m--){int l,r;cin>>l>>r;cout<<p[r]-p[l-1]<<endl;}return 0;}`,
      diff: 3,
    },
    {
      key: 'maxrange', name: '区间最大值',
      stmt: '读入 n 个数和 m 次询问，每次输出区间 [L,R] 的最大值。',
      inf: '第一行 n m，第二行 n 个整数，接下来 m 行 L R。', outf: 'm 行，每行一个整数。',
      cases: () => {
        const r = rng(1203);
        const build = (a, qs) => qs.map(([l, rr]) => Math.max(...a.slice(l - 1, rr))).join('\n');
        const res = [
          ['5 2\n1 5 3 4 2\n1 3\n2 5', build([1, 5, 3, 4, 2], [[1, 3], [2, 5]])],
          ['4 1\n-1 -5 -2 -9\n1 4', -1],
          ['3 2\n7 7 7\n1 1\n2 3', '7\n7'],
        ];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 24); const m = int(r, 2, 4);
          const a = Array.from({ length: n }, () => int(r, -30, 60));
          const qs = Array.from({ length: m }, () => { const l = int(r, 1, n); return [l, int(r, l, n)]; });
          res.push([`${n} ${m}\n${a.join(' ')}\n${qs.map((q) => q.join(' ')).join('\n')}`, build(a, qs)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<int>a(n);for(int&x:a)cin>>x;while(m--){int l,r;cin>>l>>r;int mx=-1e9;for(int i=l-1;i<r;i++)mx=max(mx,a[i]);cout<<mx<<endl;}return 0;}`,
      diff: 2,
    },
    {
      key: 'equal01', name: '和为 0 的区间个数',
      stmt: '读入 n 个只由 +1 和 -1 组成的数，输出有多少个连续区间的和恰好为 0。',
      inf: '第一行 n，第二行 n 个 ±1。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1204);
        const f = (a) => { let c = 0; for (let i = 0; i < a.length; i += 1) { let s = 0; for (let j = i; j < a.length; j += 1) { s += a[j]; if (s === 0) c += 1; } } return c; };
        const res = [['4\n1 1 -1 -1', f([1, 1, -1, -1])], ['2\n1 -1', 1], ['3\n1 1 1', 0]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 18);
          const a = Array.from({ length: n }, () => (r() < 0.5 ? 1 : -1));
          res.push([`${n}\n${a.join(' ')}`, f(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;long long c=0;for(int i=0;i<n;i++){int s=0;for(int j=i;j<n;j++){s+=a[j];if(s==0)c++;}}cout<<c<<endl;return 0;}`,
      diff: 4,
    },
  ],
};

/* ================================================================ 13. stack-basic */
const stackBasic = {
  id: 'stack-basic',
  level: 5,
  topic: '栈',
  variants: [
    {
      key: 'bracket', name: '括号匹配',
      stmt: '读入一个只含 ( ) [ ] { } 的字符串，括号完全匹配输出 YES，否则 NO。',
      inf: '一行一个字符串（长度 1–200）。', outf: '一行 YES 或 NO。',
      cases: () => {
        const f = (s) => { const st = []; const m = { ')': '(', ']': '[', '}': '{' }; for (const c of s) { if ('([{'.includes(c)) st.push(c); else if (')]}'.includes(c)) { if (st.pop() !== m[c]) return 'NO'; } } return st.length ? 'NO' : 'YES'; };
        const ws = ['()', '([)]', '()[]{}', '(((', '){', '{[()]}', '', '((()))', '][', 'a(b)c'];
        return pack(ws.map((w) => [w || ' ', f(w)]));
      },
      cpp: `${HEAD}
int main(){string s;cin>>s;stack<char>st;bool ok=true;for(char c:s){if(c=='('||c=='['||c=='{')st.push(c);else if(c==')'||c==']'||c=='}'){if(st.empty()){ok=false;break;}char t=st.top();st.pop();if((c==')'&&t!='(')||(c==']'&&t!='[')||(c=='}'&&t!='{')){ok=false;break;}}}if(!st.empty())ok=false;cout<<(ok?"YES":"NO")<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'rpn', name: '逆波兰表达式',
      stmt: '读入一个后缀表达式（数字和 + - * 用空格隔开），输出结果。',
      inf: '一行，若干个以空格分隔的整数与运算符。', outf: '一行，一个整数。',
      cases: () => {
        const f = (toks) => { const st = []; for (const t of toks) { if ('+-*'.includes(t)) { const b = st.pop(); const a = st.pop(); st.push(t === '+' ? a + b : t === '-' ? a - b : a * b); } else st.push(Number(t)); } return st[0]; };
        const raw = [['3', '4', '+'], ['5', '1', '2', '+', '*'], ['9', '3', '-'], ['2', '3', '4', '*', '+'], ['7', '2', '-', '3', '*'], ['1', '2', '+', '3', '4', '+', '*'], ['8', '2', '/'.replace('/', '*')], ['6', '7', '*'], ['10', '20', '+'], ['4', '4', '-']];
        return pack(raw.map((t) => [t.join(' '), f(t)]));
      },
      cpp: `${HEAD}
int main(){vector<string>t;string s;while(cin>>s)t.push_back(s);vector<long long>st;for(auto&x:t){if(x=="+"||x=="-"||x=="*"){long long b=st.back();st.pop_back();long long a=st.back();st.pop_back();st.push_back(x=="+"?a+b:x=="-" ? a-b : a*b);}else st.push_back(stoll(x));}cout<<st[0]<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'nextgreater', name: '右边第一个更大的数',
      stmt: '读入 n 个数，对每个数输出它右边第一个比它大的数；没有就输出 -1。',
      inf: '第一行 n，第二行 n 个整数。', outf: '一行 n 个整数。',
      cases: () => {
        const r = rng(1303);
        const f = (a) => a.map((v, i) => { for (let j = i + 1; j < a.length; j += 1) if (a[j] > v) return a[j]; return -1; }).join(' ');
        const res = [['5\n1 3 2 5 4', f([1, 3, 2, 5, 4])], ['3\n5 4 3', '-1 -1 -1'], ['4\n2 2 3 1', f([2, 2, 3, 1])]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 20);
          const a = Array.from({ length: n }, () => int(r, 1, 30));
          res.push([`${n}\n${a.join(' ')}`, f(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n),r(n,-1);for(int&x:a)cin>>x;stack<int>st;for(int i=0;i<n;i++){while(!st.empty()&&a[st.top()]<a[i]){r[st.top()]=a[i];st.pop();}st.push(i);}for(int i=0;i<n;i++)cout<<r[i]<<(i+1==n?"":" ");return 0;}`,
      diff: 4,
    },
    {
      key: 'sim', name: '栈模拟：进栈出栈',
      stmt: '读入 n 次操作：1 x 表示把 x 进栈，2 表示出栈并输出栈顶（空栈输出 EMPTY）。最后输出栈里剩下的元素个数。',
      inf: '第一行 n，接下来 n 行每行一个操作。', outf: '若干行输出 + 最后一行剩余个数。',
      cases: () => {
        const r = rng(1304);
        const run = (ops) => { const st = []; const out = []; for (const o of ops) { if (o[0] === 1) st.push(o[1]); else { out.push(st.length ? String(st.pop()) : 'EMPTY'); } } out.push(String(st.length)); return out.join('\n'); };
        const mk = (n) => Array.from({ length: n }, () => (r() < 0.55 ? [1, int(r, 1, 99)] : [2]));
        const res = [[`5\n1 3\n1 5\n2\n2\n2`, run([[1, 3], [1, 5], [2], [2], [2]])], ['3\n2\n1 8\n2', run([[2], [1, 8], [2]])], ['2\n1 1\n1 2', run([[1, 1], [1, 2]])]];
        for (let k = 0; k < 7; k += 1) {
          const ops = mk(int(r, 6, 16));
          res.push([`${ops.length}\n${ops.map((o) => o.join(' ')).join('\n')}`, run(ops)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;stack<int>st;while(n--){int op;cin>>op;if(op==1){int x;cin>>x;st.push(x);}else{if(st.empty())cout<<"EMPTY"<<endl;else{cout<<st.top()<<endl;st.pop();}}}cout<<st.size()<<endl;return 0;}`,
      diff: 3,
    },
  ],
};

/* ================================================================ 14. bfs-grid */
const bfsGrid = {
  id: 'bfs-grid',
  level: 6,
  topic: 'BFS',
  variants: [
    {
      key: 'path', name: '网格最短路',
      stmt: '一个 n×m 的网格，0 可以走、1 是墙。从左上角 (1,1) 走到右下角 (n,m)，每步上下左右走一格。输出最少步数；走不到输出 -1。',
      inf: '第一行 n m，接下来 n 行每行 m 个 0/1。', outf: '一行，一个整数。',
      cases: () => {
        const mk = (g) => { const n = g.length; const m = g[0].length; const d = Array.from({ length: n }, () => Array(m).fill(-1)); if (g[0][0]) return -1; d[0][0] = 0; const q = [[0, 0]]; for (let h = 0; h < q.length; h += 1) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx; const ny = y + dy; if (nx >= 0 && nx < n && ny >= 0 && ny < m && !g[nx][ny] && d[nx][ny] < 0) { d[nx][ny] = d[x][y] + 1; q.push([nx, ny]); } } } return d[n - 1][m - 1]; };
        const gl = [
          [[0, 0], [0, 0]],
          [[0, 1], [0, 0]],
          [[0, 1], [1, 0]],
          [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
          [[0, 0, 0], [0, 1, 0], [0, 0, 0]],
          [[0, 1, 0], [0, 1, 0], [0, 0, 0]],
        ];
        const res = gl.map((g) => [`${g.length} ${g[0].length}\n${g.map((r) => r.join(' ')).join('\n')}`, mk(g)]);
        const r = rng(1401);
        for (let k = 0; k < 4; k += 1) {
          const n = int(r, 3, 6); const m = int(r, 3, 6);
          const g = Array.from({ length: n }, () => Array.from({ length: m }, () => (r() < 0.25 ? 1 : 0)));
          g[0][0] = 0; g[n - 1][m - 1] = 0;
          res.push([`${n} ${m}\n${g.map((row) => row.join(' ')).join('\n')}`, mk(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<vector<int>>g(n,vector<int>(m));for(auto&r:g)for(int&x:r)cin>>x;vector<vector<int>>d(n,vector<int>(m,-1));if(g[0][0]){cout<<-1<<endl;return 0;}d[0][0]=0;queue<pair<int,int>>q;q.push({0,0});int dx[4]={1,-1,0,0},dy[4]={0,0,1,-1};while(!q.empty()){pair<int,int> _q=q.front();q.pop();int x=_q.first,y=_q.second;for(int k=0;k<4;k++){int nx=x+dx[k],ny=y+dy[k];if(nx>=0&&nx<n&&ny>=0&&ny<m&&!g[nx][ny]&&d[nx][ny]<0){d[nx][ny]=d[x][y]+1;q.push({nx,ny});}}}cout<<d[n-1][m-1]<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'island', name: '连通块个数',
      stmt: '一个 n×m 的 0/1 网格，上下左右相邻的 1 属于同一块。输出 1 的连通块个数。',
      inf: '第一行 n m，接下来 n 行每行 m 个 0/1。', outf: '一行，一个整数。',
      cases: () => {
        const cnt = (g) => { const n = g.length; const m = g[0].length; const seen = Array.from({ length: n }, () => Array(m).fill(0)); let c = 0; for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { if (!g[i][j] || seen[i][j]) continue; c += 1; const q = [[i, j]]; seen[i][j] = 1; for (let h = 0; h < q.length; h += 1) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx; const ny = y + dy; if (nx >= 0 && nx < n && ny >= 0 && ny < m && g[nx][ny] && !seen[nx][ny]) { seen[nx][ny] = 1; q.push([nx, ny]); } } } } return c; };
        const gl = [
          [[1, 1, 0], [0, 1, 0], [0, 0, 1]],
          [[1, 0, 1], [0, 1, 0], [1, 0, 1]],
          [[0, 0], [0, 0]],
          [[1, 1], [1, 1]],
        ];
        const res = gl.map((g) => [`${g.length} ${g[0].length}\n${g.map((r) => r.join(' ')).join('\n')}`, cnt(g)]);
        const r = rng(1402);
        for (let k = 0; k < 6; k += 1) {
          const nn = int(r, 3, 6); const mm = int(r, 3, 6);
          const g = Array.from({ length: nn }, () => Array.from({ length: mm }, () => (r() < 0.55 ? 0 : 1)));
          res.push([`${nn} ${mm}\n${g.map((row) => row.join(' ')).join('\n')}`, cnt(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int n,m,g[60][60],v[60][60];int dx[4]={1,-1,0,0},dy[4]={0,0,1,-1};
void dfs(int x,int y){v[x][y]=1;for(int k=0;k<4;k++){int nx=x+dx[k],ny=y+dy[k];if(nx>=0&&nx<n&&ny>=0&&ny<m&&g[nx][ny]&&!v[nx][ny])dfs(nx,ny);}}
int main(){cin>>n>>m;for(int i=0;i<n;i++)for(int j=0;j<m;j++)cin>>g[i][j];int c=0;for(int i=0;i<n;i++)for(int j=0;j<m;j++)if(g[i][j]&&!v[i][j]){c++;dfs(i,j);}cout<<c<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'reach', name: '能不能走到',
      stmt: 'n×m 网格，0 可走 1 是墙。从 (1,1) 出发，能走到 (n,m) 输出 YES，否则 NO。',
      inf: '第一行 n m，接下来 n 行每行 m 个 0/1。', outf: '一行 YES 或 NO。',
      cases: () => {
        const ok = (g) => { const n = g.length; const m = g[0].length; if (g[0][0] || g[n - 1][m - 1]) return 'NO'; const seen = Array.from({ length: n }, () => Array(m).fill(0)); const q = [[0, 0]]; seen[0][0] = 1; for (let h = 0; h < q.length; h += 1) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx; const ny = y + dy; if (nx >= 0 && nx < n && ny >= 0 && ny < m && !g[nx][ny] && !seen[nx][ny]) { seen[nx][ny] = 1; q.push([nx, ny]); } } } return seen[n - 1][m - 1] ? 'YES' : 'NO'; };
        const gl = [
          [[0, 0], [0, 0]],
          [[0, 1], [1, 0]],
          [[0, 0, 1], [1, 0, 1], [0, 0, 0]],
          [[0, 1], [1, 1]],
        ];
        const res = gl.map((g) => [`${g.length} ${g[0].length}\n${g.map((r) => r.join(' ')).join('\n')}`, ok(g)]);
        const r = rng(1403);
        for (let k = 0; k < 6; k += 1) {
          const n = int(r, 3, 6); const m = int(r, 3, 6);
          const g = Array.from({ length: n }, () => Array.from({ length: m }, () => (r() < 0.3 ? 1 : 0)));
          g[0][0] = 0;
          res.push([`${n} ${m}\n${g.map((row) => row.join(' ')).join('\n')}`, ok(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int n,m,g[60][60],v[60][60];int dx[4]={1,-1,0,0},dy[4]={0,0,1,-1};
void dfs(int x,int y){v[x][y]=1;for(int k=0;k<4;k++){int nx=x+dx[k],ny=y+dy[k];if(nx>=0&&nx<n&&ny>=0&&ny<m&&!g[nx][ny]&&!v[nx][ny])dfs(nx,ny);}}
int main(){cin>>n>>m;for(int i=0;i<n;i++)for(int j=0;j<m;j++)cin>>g[i][j];if(!g[0][0])dfs(0,0);cout<<(v[n-1][m-1]?"YES":"NO")<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'multi', name: '多源最短路',
      stmt: 'n×m 网格，0 可走 1 是墙，2 是起点（可能有多个）。输出每个格子到最近起点的距离（墙和起点输出 0，走不到输出 -1）。只输出所有格子的距离之和。',
      inf: '第一行 n m，接下来 n 行每行 m 个 0/1/2。', outf: '一行，一个整数。',
      cases: () => {
        const calc = (g) => { const n = g.length; const m = g[0].length; const d = Array.from({ length: n }, () => Array(m).fill(-1)); const q = []; for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) if (g[i][j] === 2) { d[i][j] = 0; q.push([i, j]); } for (let h = 0; h < q.length; h += 1) { const [x, y] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx; const ny = y + dy; if (nx >= 0 && nx < n && ny >= 0 && ny < m && g[nx][ny] === 0 && d[nx][ny] < 0) { d[nx][ny] = d[x][y] + 1; q.push([nx, ny]); } } } let s = 0; for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) if (g[i][j] === 0) s += d[i][j]; return s; };
        const gl = [
          [[2, 0, 0], [0, 1, 0], [0, 0, 2]],
          [[2, 2], [0, 0]],
          [[0, 0], [0, 2]],
          [[2, 0, 0, 0]],
        ];
        const res = gl.map((g) => [`${g.length} ${g[0].length}\n${g.map((r) => r.join(' ')).join('\n')}`, calc(g)]);
        const r = rng(1404);
        for (let k = 0; k < 6; k += 1) {
          const n = int(r, 3, 5); const m = int(r, 3, 5);
          const g = Array.from({ length: n }, () => Array.from({ length: m }, () => (r() < 0.2 ? 1 : 0)));
          g[0][0] = 2;
          if (r() < 0.5) g[n - 1][m - 1] = 2;
          res.push([`${n} ${m}\n${g.map((row) => row.join(' ')).join('\n')}`, calc(g)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<vector<int>>g(n,vector<int>(m)),d(n,vector<int>(m,-1));queue<pair<int,int>>q;for(int i=0;i<n;i++)for(int j=0;j<m;j++){cin>>g[i][j];if(g[i][j]==2){d[i][j]=0;q.push({i,j});}}int dx[4]={1,-1,0,0},dy[4]={0,0,1,-1};while(!q.empty()){pair<int,int> _q=q.front();q.pop();int x=_q.first,y=_q.second;for(int k=0;k<4;k++){int nx=x+dx[k],ny=y+dy[k];if(nx>=0&&nx<n&&ny>=0&&ny<m&&g[nx][ny]==0&&d[nx][ny]<0){d[nx][ny]=d[x][y]+1;q.push({nx,ny});}}}long long s=0;for(int i=0;i<n;i++)for(int j=0;j<m;j++)if(g[i][j]==0)s+=d[i][j];cout<<s<<endl;return 0;}`,
      diff: 4,
    },
  ],
};

/* ================================================================ 15. knapsack */
const knapsack = {
  id: 'knapsack',
  level: 6,
  topic: '01 背包',
  variants: [
    {
      key: '01', name: '01 背包',
      stmt: 'n 件物品，每件只能用一次，背包容量 V，求最大总价值。',
      inf: '第一行 n V，接下来 n 行每行 w v。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (items, V) => { const d = Array(V + 1).fill(0); for (const [w, v] of items) for (let j = V; j >= w; j -= 1) d[j] = Math.max(d[j], d[j - w] + v); return d[V]; };
        const sets = [
          [[[1, 2], [2, 3], [3, 5]], 3],
          [[[2, 4], [3, 5], [4, 6]], 5],
          [[[1, 1], [1, 1], [1, 1]], 2],
          [[[5, 10]], 4],
          [[[2, 3], [2, 3], [2, 3]], 4],
          [[[1, 5], [3, 9], [4, 12]], 5],
          [[[2, 2], [3, 3], [4, 4], [5, 5]], 8],
          [[[1, 3], [2, 5], [3, 8]], 4],
          [[[3, 7], [4, 9], [5, 11]], 9],
          [[[1, 10], [2, 1], [3, 1]], 3],
        ];
        return pack(sets.map(([it, V]) => [`${it.length} ${V}\n${it.map((x) => x.join(' ')).join('\n')}`, solve(it, V)]));
      },
      cpp: `${HEAD}
int main(){int n,V;cin>>n>>V;vector<int>d(V+1);for(int i=0;i<n;i++){int w,v;cin>>w>>v;for(int j=V;j>=w;j--)d[j]=max(d[j],d[j-w]+v);}cout<<d[V]<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'full', name: '完全背包',
      stmt: 'n 种物品，每种可以拿无限次，背包容量 V，求最大总价值。',
      inf: '第一行 n V，接下来 n 行每行 w v。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (items, V) => { const d = Array(V + 1).fill(0); for (const [w, v] of items) for (let j = w; j <= V; j += 1) d[j] = Math.max(d[j], d[j - w] + v); return d[V]; };
        const sets = [
          [[[1, 2], [2, 3], [3, 5]], 5],
          [[[2, 4], [3, 5]], 7],
          [[[1, 1]], 10],
          [[[3, 10]], 8],
          [[[2, 3], [4, 7]], 8],
          [[[1, 5], [2, 9]], 4],
          [[[5, 20], [1, 3]], 10],
          [[[2, 1], [3, 2], [4, 3]], 9],
          [[[1, 2], [3, 4]], 6],
          [[[4, 9], [2, 4]], 10],
        ];
        return pack(sets.map(([it, V]) => [`${it.length} ${V}\n${it.map((x) => x.join(' ')).join('\n')}`, solve(it, V)]));
      },
      cpp: `${HEAD}
int main(){int n,V;cin>>n>>V;vector<int>d(V+1);for(int i=0;i<n;i++){int w,v;cin>>w>>v;for(int j=w;j<=V;j++)d[j]=max(d[j],d[j-w]+v);}cout<<d[V]<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'exact', name: '恰好装满',
      stmt: 'n 件物品每件只能用一次，背包容量 V。求恰好装满时的最大价值；装不满输出 -1。',
      inf: '第一行 n V，接下来 n 行每行 w v。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (items, V) => { const N = -1e9; const d = Array(V + 1).fill(N); d[0] = 0; for (const [w, v] of items) for (let j = V; j >= w; j -= 1) if (d[j - w] > N) d[j] = Math.max(d[j], d[j - w] + v); return d[V] < 0 ? -1 : d[V]; };
        const sets = [
          [[[2, 3], [3, 4]], 5],
          [[[2, 3], [3, 4]], 4],
          [[[5, 9]], 5],
          [[[1, 1], [2, 2]], 3],
          [[[2, 5], [2, 5]], 4],
          [[[3, 1], [4, 2]], 10],
          [[[1, 2], [3, 6]], 4],
          [[[2, 7], [3, 8], [5, 9]], 5],
          [[[4, 4]], 8],
          [[[1, 1], [1, 2], [1, 3]], 2],
        ];
        return pack(sets.map(([it, V]) => [`${it.length} ${V}\n${it.map((x) => x.join(' ')).join('\n')}`, solve(it, V)]));
      },
      cpp: `${HEAD}
int main(){int n,V;cin>>n>>V;const int N=-1e9;vector<int>d(V+1,N);d[0]=0;for(int i=0;i<n;i++){int w,v;cin>>w>>v;for(int j=V;j>=w;j--)if(d[j-w]>N)d[j]=max(d[j],d[j-w]+v);}cout<<(d[V]<0?-1:d[V])<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'count', name: '装满的方案数',
      stmt: 'n 件物品每件只能用一次，背包容量 V。输出恰好装满的方案数（方案数对 1000000007 取模）。',
      inf: '第一行 n V，接下来 n 行每行 w v（v 只用于读入，不参与计算）。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (items, V) => { const d = Array(V + 1).fill(0); d[0] = 1; for (const [w] of items) for (let j = V; j >= w; j -= 1) d[j] = (d[j] + d[j - w]) % 1000000007; return d[V]; };
        const sets = [
          [[[1, 0], [1, 0]], 1],
          [[[2, 0], [2, 0], [2, 0]], 4],
          [[[1, 0], [2, 0]], 3],
          [[[3, 0]], 3],
          [[[1, 0], [1, 0], [1, 0]], 2],
          [[[2, 0], [3, 0], [5, 0]], 5],
          [[[1, 0], [4, 0]], 5],
          [[[2, 0], [2, 0], [4, 0]], 4],
          [[[1, 0], [2, 0], [3, 0]], 4],
          [[[5, 0], [5, 0]], 10],
        ];
        return pack(sets.map(([it, V]) => [`${it.length} ${V}\n${it.map((x) => x.join(' ')).join('\n')}`, solve(it, V)]));
      },
      cpp: `${HEAD}
int main(){int n,V;cin>>n>>V;vector<long long>d(V+1);d[0]=1;for(int i=0;i<n;i++){int w,v;cin>>w>>v;for(int j=V;j>=w;j--)d[j]=(d[j]+d[j-w])%1000000007;}cout<<d[V]<<endl;return 0;}`,
      diff: 5,
    },
  ],
};

/* ================================================================ 16. dijkstra */
const dijkstra = {
  id: 'dijkstra',
  level: 7,
  topic: '最短路',
  variants: [
    {
      key: 'basic', name: '单源最短路',
      stmt: 'n 个点 m 条无向边，边权为正。求 1 号点到 n 号点的最短路；走不到输出 -1。',
      inf: '第一行 n m，接下来 m 行每行 u v w（1 ≤ w ≤ 100）。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v, w] of edges) { g[u].push([v, w]); g[v].push([u, w]); } const d = Array(n + 1).fill(Infinity); d[1] = 0; const used = Array(n + 1).fill(false); for (let it = 0; it < n; it += 1) { let u = -1; for (let i = 1; i <= n; i += 1) if (!used[i] && (u < 0 || d[i] < d[u])) u = i; if (u < 0 || d[u] === Infinity) break; used[u] = true; for (const [v, w] of g[u]) if (d[u] + w < d[v]) d[v] = d[u] + w; } return d[n] === Infinity ? -1 : d[n]; };
        const sets = [
          [4, [[1, 2, 1], [2, 4, 2], [1, 3, 5], [3, 4, 1]]],
          [3, [[1, 2, 4], [2, 3, 4]]],
          [3, [[1, 2, 1]]],
          [5, [[1, 2, 2], [2, 3, 2], [3, 4, 2], [4, 5, 2]]],
          [4, [[1, 2, 10], [1, 3, 1], [3, 2, 1], [2, 4, 1]]],
          [6, [[1, 2, 7], [1, 3, 9], [1, 6, 14], [2, 3, 10], [2, 4, 15], [3, 4, 11], [3, 6, 2], [4, 5, 6], [5, 6, 9]]],
          [2, [[1, 2, 3]]],
          [5, [[1, 2, 1], [1, 3, 1], [1, 4, 1], [1, 5, 1]]],
          [4, [[1, 2, 5], [3, 4, 5]]],
          [3, [[1, 2, 100], [2, 3, 1], [1, 3, 50]]],
        ];
        return pack(sets.map(([n, e]) => [`${n} ${e.length}\n${e.map((x) => x.join(' ')).join('\n')}`, solve(n, e)]));
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<vector<pair<int,int>>>g(n+1);while(m--){int u,v,w;cin>>u>>v>>w;g[u].push_back({v,w});g[v].push_back({u,w});}vector<int>d(n+1,1e9);d[1]=0;priority_queue<pair<int,int>,vector<pair<int,int>>,greater<pair<int,int>>>q;q.push({0,1});while(!q.empty()){pair<int,int> _p=q.top();q.pop();int du=_p.first,u=_p.second;if(du>d[u])continue;for(auto &_e:g[u]){int v=_e.first,w=_e.second;if(d[u]+w<d[v]){d[v]=d[u]+w;q.push({d[v],v});}}}cout<<(d[n]>=1e9?-1:d[n])<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'count', name: '最短路条数',
      stmt: 'n 个点 m 条无向边，边权为正。求 1 到 n 的最短路长度，以及有多少条长度等于最短路的路径（对 1000000007 取模）。输出两个整数。',
      inf: '第一行 n m，接下来 m 行 u v w。', outf: '一行两个整数：最短路长度 条数。',
      cases: () => {
        const solve = (n, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v, w] of edges) { g[u].push([v, w]); g[v].push([u, w]); } const d = Array(n + 1).fill(Infinity); const c = Array(n + 1).fill(0); d[1] = 0; c[1] = 1; const used = Array(n + 1).fill(false); for (let it = 0; it < n; it += 1) { let u = -1; for (let i = 1; i <= n; i += 1) if (!used[i] && (u < 0 || d[i] < d[u])) u = i; if (u < 0 || d[u] === Infinity) break; used[u] = true; for (const [v, w] of g[u]) { if (d[u] + w < d[v]) { d[v] = d[u] + w; c[v] = c[u]; } else if (d[u] + w === d[v]) c[v] = (c[v] + c[u]) % 1000000007; } } return `${d[n] === Infinity ? -1 : d[n]} ${c[n]}`; };
        const sets = [
          [3, [[1, 2, 1], [2, 3, 1], [1, 3, 2]]],
          [3, [[1, 2, 1], [2, 3, 1]]],
          [4, [[1, 2, 1], [1, 3, 1], [2, 4, 1], [3, 4, 1]]],
          [2, [[1, 2, 5]]],
          [4, [[1, 2, 2], [2, 3, 2], [3, 4, 2], [1, 4, 6]]],
          [3, [[1, 2, 2], [2, 3, 2], [1, 3, 5]]],
          [4, [[1, 2, 1], [2, 4, 1], [1, 3, 5]]],
          [5, [[1, 2, 1], [2, 3, 1], [3, 5, 1], [1, 4, 1], [4, 5, 3]]],
          [2, [[1, 2, 1], [1, 2, 1]]],
          [3, [[1, 2, 3], [2, 3, 3], [1, 3, 3]]],
        ];
        return pack(sets.map(([n, e]) => [`${n} ${e.length}\n${e.map((x) => x.join(' ')).join('\n')}`, solve(n, e)]));
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<vector<pair<int,int>>>g(n+1);while(m--){int u,v,w;cin>>u>>v>>w;g[u].push_back({v,w});g[v].push_back({u,w});}vector<long long>d(n+1,1e18),c(n+1);d[1]=0;c[1]=1;priority_queue<pair<int,int>,vector<pair<int,int>>,greater<pair<int,int>>>q;q.push({0,1});while(!q.empty()){pair<int,int> _p=q.top();q.pop();int du=_p.first,u=_p.second;if(du>d[u])continue;for(auto &_e:g[u]){int v=_e.first,w=_e.second;if(d[u]+w<d[v]){d[v]=d[u]+w;c[v]=c[u];q.push({d[v],v});}else if(d[u]+w==d[v])c[v]=(c[v]+c[u])%1000000007;}}cout<<(d[n]>=1e18?-1:d[n])<<" "<<c[n]<<endl;return 0;}`,
      diff: 5,
    },
    {
      key: 'multi', name: '多源最短路',
      stmt: 'n 个点 m 条无向边，给定 k 个起点，求每个点到最近起点的距离。输出最大的那个距离（所有点都算）。',
      inf: '第一行 n m k，第二行 k 个起点，接下来 m 行 u v w。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, starts, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v, w] of edges) { g[u].push([v, w]); g[v].push([u, w]); } const d = Array(n + 1).fill(Infinity); for (const s of starts) d[s] = 0; const used = Array(n + 1).fill(false); for (let it = 0; it < n; it += 1) { let u = -1; for (let i = 1; i <= n; i += 1) if (!used[i] && (u < 0 || d[i] < d[u])) u = i; if (u < 0 || d[u] === Infinity) break; used[u] = true; for (const [v, w] of g[u]) if (d[u] + w < d[v]) d[v] = d[u] + w; } return Math.max(...d.slice(1).filter((x) => x < Infinity)); };
        const sets = [
          [4, [1], [[1, 2, 1], [2, 3, 1], [3, 4, 1]]],
          [4, [1, 4], [[1, 2, 5], [3, 4, 5], [2, 3, 1]]],
          [3, [2], [[1, 2, 2], [2, 3, 2]]],
          [5, [1, 5], [[1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1]]],
          [3, [1, 3], [[1, 2, 1], [2, 3, 1]]],
          [6, [1], [[1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 6, 1]]],
          [4, [2, 3], [[1, 2, 1], [3, 4, 1]]],
          [5, [1], [[1, 2, 3], [1, 3, 1], [3, 4, 1], [4, 5, 1]]],
          [2, [1, 2], [[1, 2, 9]]],
          [4, [1], [[1, 2, 1], [2, 4, 1], [1, 3, 1], [3, 4, 1]]],
        ];
        return pack(sets.map(([n, s, e]) => [`${n} ${e.length} ${s.length}\n${s.join(' ')}\n${e.map((x) => x.join(' ')).join('\n')}`, solve(n, s, e)]));
      },
      cpp: `${HEAD}
int main(){int n,m,k;cin>>n>>m>>k;vector<long long>d(n+1,1e18);priority_queue<pair<int,int>,vector<pair<int,int>>,greater<pair<int,int>>>q;for(int i=0;i<k;i++){int s;cin>>s;d[s]=0;q.push({0,s});}vector<vector<pair<int,int>>>g(n+1);while(m--){int u,v,w;cin>>u>>v>>w;g[u].push_back({v,w});g[v].push_back({u,w});}while(!q.empty()){pair<int,int> _p=q.top();q.pop();int du=_p.first,u=_p.second;if(du>d[u])continue;for(auto &_e:g[u]){int v=_e.first,w=_e.second;if(d[u]+w<d[v]){d[v]=d[u]+w;q.push({d[v],v});}}}long long mx=0;for(int i=1;i<=n;i++)if(d[i]<1e18)mx=max(mx,d[i]);cout<<mx<<endl;return 0;}`,
      diff: 5,
    },
    {
      key: 'zeroone', name: '0-1 BFS',
      stmt: 'n 个点 m 条无向边，边权只会是 0 或 1。求 1 到 n 的最短路。',
      inf: '第一行 n m，接下来 m 行 u v w（w 为 0 或 1）。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v, w] of edges) { g[u].push([v, w]); g[v].push([u, w]); } const d = Array(n + 1).fill(Infinity); d[1] = 0; const dq = [[1, 0]]; while (dq.length) { const [u, du] = dq.shift(); if (du > d[u]) continue; for (const [v, w] of g[u]) if (du + w < d[v]) { d[v] = du + w; if (w === 0) dq.unshift([v, d[v]]); else dq.push([v, d[v]]); } } return d[n] === Infinity ? -1 : d[n]; };
        const sets = [
          [4, [[1, 2, 0], [2, 4, 1], [1, 3, 1], [3, 4, 0]]],
          [3, [[1, 2, 1], [2, 3, 1]]],
          [3, [[1, 2, 0], [2, 3, 0]]],
          [5, [[1, 2, 0], [2, 3, 0], [3, 4, 0], [4, 5, 0]]],
          [4, [[1, 2, 1], [3, 4, 1]]],
          [5, [[1, 2, 1], [1, 3, 0], [3, 4, 0], [4, 5, 1]]],
          [2, [[1, 2, 1]]],
          [6, [[1, 2, 0], [2, 3, 1], [3, 4, 0], [4, 5, 1], [5, 6, 0]]],
          [3, [[1, 2, 0], [1, 3, 1]]],
          [4, [[1, 2, 0], [2, 3, 0], [3, 4, 0]]],
        ];
        return pack(sets.map(([n, e]) => [`${n} ${e.length}\n${e.map((x) => x.join(' ')).join('\n')}`, solve(n, e)]));
      },
      cpp: `${HEAD}
int main(){int n,m;cin>>n>>m;vector<vector<pair<int,int>>>g(n+1);while(m--){int u,v,w;cin>>u>>v>>w;g[u].push_back({v,w});g[v].push_back({u,w});}vector<int>d(n+1,1e9);d[1]=0;deque<int>q;q.push_front(1);while(!q.empty()){int u=q.front();q.pop_front();for(auto &_e:g[u]){int v=_e.first,w=_e.second;if(d[u]+w<d[v]){d[v]=d[u]+w;if(w==0)q.push_front(v);else q.push_back(v);}}}cout<<(d[n]>=1e9?-1:d[n])<<endl;return 0;}`,
      diff: 5,
    },
  ],
};

/* ================================================================ 17. lis */
const lis = {
  id: 'lis',
  level: 7,
  topic: '线性 DP',
  variants: [
    {
      key: 'lis', name: '最长上升子序列',
      stmt: '读入 n 个数，输出最长严格上升子序列的长度。',
      inf: '第一行 n，第二行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1701);
        const f = (a) => { const d = Array(a.length).fill(1); for (let i = 1; i < a.length; i += 1) for (let j = 0; j < i; j += 1) if (a[j] < a[i]) d[i] = Math.max(d[i], d[j] + 1); return Math.max(...d); };
        const res = [['5\n1 3 2 4 5', f([1, 3, 2, 4, 5])], ['4\n4 3 2 1', 1], ['6\n2 2 2 2 2 2', 1]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 6, 24);
          const a = Array.from({ length: n }, () => int(r, 1, 30));
          res.push([`${n}\n${a.join(' ')}`, f(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n),d(n,1);for(int&x:a)cin>>x;int ans=1;for(int i=1;i<n;i++){for(int j=0;j<i;j++)if(a[j]<a[i])d[i]=max(d[i],d[j]+1);ans=max(ans,d[i]);}cout<<ans<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'maxseg', name: '最大子段和',
      stmt: '读入 n 个数，找一段连续的区间，使它们的和最大，输出这个最大和（至少选一个数）。',
      inf: '第一行 n，第二行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const r = rng(1702);
        const f = (a) => { let best = a[0]; let cur = a[0]; for (let i = 1; i < a.length; i += 1) { cur = Math.max(a[i], cur + a[i]); best = Math.max(best, cur); } return best; };
        const res = [['5\n1 -2 3 4 -1', f([1, -2, 3, 4, -1])], ['4\n-1 -2 -3 -4', -1], ['3\n5 5 5', 15]];
        for (let k = 0; k < 7; k += 1) {
          const n = int(r, 5, 24);
          const a = Array.from({ length: n }, () => int(r, -20, 30));
          res.push([`${n}\n${a.join(' ')}`, f(a)]);
        }
        return pack(res);
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;long long best=a[0],cur=a[0];for(int i=1;i<n;i++){cur=max((long long)a[i],cur+a[i]);best=max(best,cur);}cout<<best<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'lcs', name: '最长公共子序列',
      stmt: '读入两个只含小写字母的字符串，输出它们最长公共子序列的长度。',
      inf: '两行，每行一个字符串（长度 ≤ 60）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (a, b) => { const n = a.length; const m = b.length; const d = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0)); for (let i = 1; i <= n; i += 1) for (let j = 1; j <= m; j += 1) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]); return d[n][m]; };
        const ws = [['abcde', 'ace'], ['abc', 'def'], ['aaaa', 'aa'], ['xyz', 'xyz'], ['algorithm', 'rhythm'], ['hello', 'world'], ['abcd', 'dcba'], ['a', 'a'], ['abcdef', 'fedcba'], ['cpp', 'plusplus']];
        return pack(ws.map(([a, b]) => [`${a}\n${b}`, f(a, b)]));
      },
      cpp: `${HEAD}
int main(){string a,b;cin>>a>>b;int n=a.size(),m=b.size();vector<vector<int>>d(n+1,vector<int>(m+1));for(int i=1;i<=n;i++)for(int j=1;j<=m;j++)d[i][j]=a[i-1]==b[j-1]?d[i-1][j-1]+1:max(d[i-1][j],d[i][j-1]);cout<<d[n][m]<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'edit', name: '编辑距离',
      stmt: '读入两个字符串，你可以插入、删除、替换一个字符，每次算一步。输出把第一个串改成第二个串的最少步数。',
      inf: '两行，每行一个字符串（长度 ≤ 60）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (a, b) => { const n = a.length; const m = b.length; const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))); for (let i = 1; i <= n; i += 1) for (let j = 1; j <= m; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[n][m]; };
        const ws = [['kitten', 'sitting'], ['abc', 'abc'], ['a', 'abc'], ['horse', 'ros'], ['intention', 'execution'], ['a', 'b'], ['abcd', 'abdc'], ['hello', 'hallo'], ['xyz', 'xyzxyz'], ['cpp', 'c']];
        return pack(ws.map(([a, b]) => [`${a}\n${b}`, f(a, b)]));
      },
      cpp: `${HEAD}
int main(){string a,b;cin>>a>>b;if(a==" ")a="";if(b==" ")b="";int n=a.size(),m=b.size();vector<vector<int>>d(n+1,vector<int>(m+1));for(int i=0;i<=n;i++)d[i][0]=i;for(int j=0;j<=m;j++)d[0][j]=j;for(int i=1;i<=n;i++)for(int j=1;j<=m;j++)d[i][j]=min({d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!=b[j-1])});cout<<d[n][m]<<endl;return 0;}`,
      diff: 5,
    },
  ],
};

/* ================================================================ 18. tree-dp */
const treeDp = {
  id: 'tree-dp',
  level: 8,
  topic: '树形 DP',
  variants: [
    {
      key: 'mis', name: '树上最大独立集',
      stmt: 'n 个点的树，每个点有一个权值。选出一些点，使任意两个选中的点都不相邻，求最大权值和。',
      inf: '第一行 n，第二行 n 个权值，接下来 n-1 行每行 u v 表示一条边。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, w, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v] of edges) { g[u].push(v); g[v].push(u); } const dp0 = Array(n + 1).fill(0); const dp1 = Array(n + 1).fill(0); const par = Array(n + 1).fill(0); const ord = [1]; par[1] = -1; for (let i = 0; i < ord.length; i += 1) for (const v of g[ord[i]]) if (v !== par[ord[i]]) { par[v] = ord[i]; ord.push(v); } for (let i = ord.length - 1; i >= 0; i -= 1) { const u = ord[i]; dp1[u] = w[u - 1]; for (const v of g[u]) if (v !== par[u]) { dp1[u] += dp0[v]; dp0[u] += Math.max(dp0[v], dp1[v]); } } return Math.max(dp0[1], dp1[1]); };
        const sets = [
          [3, [1, 2, 3], [[1, 2], [2, 3]]],
          [4, [10, 1, 1, 10], [[1, 2], [2, 3], [3, 4]]],
          [2, [5, 7], [[1, 2]]],
          [5, [1, 1, 1, 1, 1], [[1, 2], [1, 3], [1, 4], [1, 5]]],
          [3, [5, 5, 5], [[1, 2], [1, 3]]],
          [4, [1, 2, 3, 4], [[1, 2], [2, 3], [2, 4]]],
          [6, [3, 1, 4, 1, 5, 9], [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]],
          [4, [7, 7, 7, 7], [[1, 2], [3, 4]]],
          [5, [2, 8, 3, 9, 1], [[1, 2], [2, 3], [2, 4], [4, 5]]],
          [3, [100, 1, 100], [[1, 2], [2, 3]]],
        ];
        return pack(sets.map(([n, w, e]) => [`${n}\n${w.join(' ')}\n${e.map((x) => x.join(' ')).join('\n')}`, solve(n, w, e)]));
      },
      cpp: `${HEAD}
int n,w[100005];vector<int>g[100005];long long d0[100005],d1[100005];
void dfs(int u,int p){d1[u]=w[u];for(int v:g[u])if(v!=p){dfs(v,u);d1[u]+=d0[v];d0[u]+=max(d0[v],d1[v]);}}
int main(){cin>>n;for(int i=1;i<=n;i++)cin>>w[i];for(int i=1;i<n;i++){int u,v;cin>>u>>v;g[u].push_back(v);g[v].push_back(u);}dfs(1,0);cout<<max(d0[1],d1[1])<<endl;return 0;}`,
      diff: 5,
    },
    {
      key: 'height', name: '树的高度',
      stmt: 'n 个点的树，1 号是根。输出树的高度（根到最远叶子的边数）。',
      inf: '第一行 n，接下来 n-1 行每行 u v（u 是 v 的父亲）。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v] of edges) g[u].push(v); let best = 0; const dfs = (u, d) => { best = Math.max(best, d); for (const v of g[u]) dfs(v, d + 1); }; dfs(1, 0); return best; };
        const sets = [
          [3, [[1, 2], [2, 3]]],
          [3, [[1, 2], [1, 3]]],
          [1, []],
          [5, [[1, 2], [2, 3], [3, 4], [4, 5]]],
          [4, [[1, 2], [1, 3], [1, 4]]],
          [4, [[1, 2], [2, 3], [2, 4]]],
          [6, [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]],
          [5, [[1, 2], [3, 4], [1, 3], [3, 5]]],
          [2, [[1, 2]]],
          [6, [[1, 2], [1, 3], [2, 4], [2, 5], [5, 6]]],
        ];
        return pack(sets.map(([n, e]) => [`${n}${e.length ? '\n' + e.map((x) => x.join(' ')).join('\n') : ''}`, solve(n, e)]));
      },
      cpp: `${HEAD}
int n;vector<int>g[100005];int best=0;
void dfs(int u,int d){best=max(best,d);for(int v:g[u])dfs(v,d+1);}
int main(){cin>>n;for(int i=1;i<n;i++){int u,v;cin>>u>>v;g[u].push_back(v);}dfs(1,0);cout<<best<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'subtreesum', name: '子树权值和',
      stmt: 'n 个点的树，1 号是根，每个点有权值。输出每个点的子树权值和（按 1..n 顺序，每行一个）。',
      inf: '第一行 n，第二行 n 个权值，接下来 n-1 行 u v（u 是 v 的父亲）。', outf: 'n 行，每行一个整数。',
      cases: () => {
        const solve = (n, w, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v] of edges) g[u].push(v); const s = Array(n + 1).fill(0); const dfs = (u) => { s[u] = w[u - 1]; for (const v of g[u]) s[u] += dfs(v); return s[u]; }; dfs(1); return s.slice(1).join('\n'); };
        const sets = [
          [3, [1, 2, 3], [[1, 2], [2, 3]]],
          [3, [5, 5, 5], [[1, 2], [1, 3]]],
          [1, [7], []],
          [4, [1, 1, 1, 1], [[1, 2], [2, 3], [3, 4]]],
          [4, [2, 3, 4, 5], [[1, 2], [1, 3], [1, 4]]],
          [5, [1, 2, 3, 4, 5], [[1, 2], [2, 3], [2, 4], [4, 5]]],
          [2, [9, 8], [[1, 2]]],
          [6, [1, 1, 1, 1, 1, 1], [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]],
          [4, [10, -1, -2, 3], [[1, 2], [2, 3], [2, 4]]],
          [5, [5, 4, 3, 2, 1], [[1, 2], [1, 3], [3, 4], [3, 5]]],
        ];
        return pack(sets.map(([n, w, e]) => [`${n}\n${w.join(' ')}${e.length ? '\n' + e.map((x) => x.join(' ')).join('\n') : ''}`, solve(n, w, e)]));
      },
      cpp: `${HEAD}
int n,w[100005];vector<int>g[100005];long long s[100005];
long long dfs(int u){s[u]=w[u];for(int v:g[u])s[u]+=dfs(v);return s[u];}
int main(){cin>>n;for(int i=1;i<=n;i++)cin>>w[i];for(int i=1;i<n;i++){int u,v;cin>>u>>v;g[u].push_back(v);}dfs(1);for(int i=1;i<=n;i++)cout<<s[i]<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'diameter', name: '树的直径',
      stmt: 'n 个点的树，每条边长度为 1。输出树的直径（最远的两个点之间的距离）。',
      inf: '第一行 n，接下来 n-1 行每行 u v（无向边）。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, edges) => { const g = Array.from({ length: n + 1 }, () => []); for (const [u, v] of edges) { g[u].push(v); g[v].push(u); } const bfs = (s) => { const d = Array(n + 1).fill(-1); d[s] = 0; const q = [s]; for (let i = 0; i < q.length; i += 1) for (const v of g[q[i]]) if (d[v] < 0) { d[v] = d[q[i]] + 1; q.push(v); } let best = s; for (let i = 1; i <= n; i += 1) if (d[i] > d[best]) best = i; return [best, d[best]]; }; const [u] = bfs(1); return bfs(u)[1]; };
        const sets = [
          [3, [[1, 2], [2, 3]]],
          [4, [[1, 2], [2, 3], [3, 4]]],
          [5, [[1, 2], [1, 3], [1, 4], [1, 5]]],
          [2, [[1, 2]]],
          [4, [[1, 2], [3, 4]]],
          [6, [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]],
          [5, [[1, 2], [2, 3], [2, 4], [4, 5]]],
          [3, [[1, 2], [1, 3]]],
          [7, [[1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [6, 7]]],
          [4, [[1, 2], [1, 3], [1, 4]]],
        ];
        return pack(sets.map(([n, e]) => [`${n}\n${e.map((x) => x.join(' ')).join('\n')}`, solve(n, e)]));
      },
      cpp: `${HEAD}
int n;vector<int>g[100005];
pair<int,int> bfs(int s){vector<int>d(n+1,-1);d[s]=0;queue<int>q;q.push(s);int best=s;while(!q.empty()){int u=q.front();q.pop();for(int v:g[u])if(d[v]<0){d[v]=d[u]+1;q.push(v);if(d[v]>d[best])best=v;}}return {best,d[best]};}
int main(){cin>>n;for(int i=1;i<n;i++){int u,v;cin>>u>>v;g[u].push_back(v);g[v].push_back(u);}pair<int,int> _r=bfs(1);int u=_r.first;cout<<bfs(u).second<<endl;return 0;}`,
      diff: 4,
    },
  ],
};

/* ================================================================ 19. bitmask */
const bitmask = {
  id: 'bitmask',
  level: 8,
  topic: '状压 DP',
  variants: [
    {
      key: 'tsp', name: '最短回路',
      stmt: 'n 个点（n ≤ 6），给出两两距离，从 1 号点出发走遍所有点再回到 1 号，求最短总距离。',
      inf: '第一行 n，接下来 n 行每行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const solve = (n, m) => { const N = 1 << n; const d = Array.from({ length: N }, () => Array(n).fill(Infinity)); d[1][0] = 0; for (let s = 1; s < N; s += 1) for (let i = 0; i < n; i += 1) if (d[s][i] < Infinity && (s >> i) & 1) for (let j = 0; j < n; j += 1) if (!((s >> j) & 1)) d[s | (1 << j)][j] = Math.min(d[s | (1 << j)][j], d[s][i] + m[i][j]); let best = Infinity; for (let i = 1; i < n; i += 1) best = Math.min(best, d[N - 1][i] + m[i][0]); return best; };
        const sets = [
          [3, [[0, 1, 2], [1, 0, 3], [2, 3, 0]]],
          [3, [[0, 5, 5], [5, 0, 5], [5, 5, 0]]],
          [2, [[0, 4], [4, 0]]],
          [4, [[0, 1, 2, 3], [1, 0, 1, 2], [2, 1, 0, 1], [3, 2, 1, 0]]],
          [4, [[0, 10, 10, 10], [10, 0, 1, 1], [10, 1, 0, 1], [10, 1, 1, 0]]],
          [3, [[0, 1, 100], [1, 0, 1], [100, 1, 0]]],
          [5, [[0, 1, 1, 1, 1], [1, 0, 1, 1, 1], [1, 1, 0, 1, 1], [1, 1, 1, 0, 1], [1, 1, 1, 1, 0]]],
          [4, [[0, 2, 9, 10], [1, 0, 6, 4], [15, 7, 0, 8], [6, 3, 12, 0]]],
          [2, [[0, 1], [1, 0]]],
          [5, [[0, 3, 1, 5, 8], [3, 0, 6, 7, 9], [1, 6, 0, 4, 2], [5, 7, 4, 0, 3], [8, 9, 2, 3, 0]]],
        ];
        return pack(sets.map(([n, m]) => [`${n}\n${m.map((r) => r.join(' ')).join('\n')}`, solve(n, m)]));
      },
      cpp: `${HEAD}
int n,d[10][10],f[1<<6][6];
int main(){cin>>n;for(int i=0;i<n;i++)for(int j=0;j<n;j++)cin>>d[i][j];memset(f,0x3f,sizeof f);f[1][0]=0;for(int s=1;s<(1<<n);s++)for(int i=0;i<n;i++)if(f[s][i]<1e9)for(int j=0;j<n;j++)if(!((s>>j)&1))f[s|(1<<j)][j]=min(f[s|(1<<j)][j],f[s][i]+d[i][j]);int ans=1e9;for(int i=1;i<n;i++)ans=min(ans,f[(1<<n)-1][i]+d[i][0]);cout<<ans<<endl;return 0;}`,
      diff: 5,
    },
    {
      key: 'subsetsum', name: '子集和计数',
      stmt: '读入 n 个数，输出有多少个非空子集的和是偶数。',
      inf: '第一行 n，第二行 n 个整数。', outf: '一行，一个整数。',
      cases: () => {
        const f = (a) => { let c = 0; for (let s = 1; s < (1 << a.length); s += 1) { let t = 0; for (let i = 0; i < a.length; i += 1) if ((s >> i) & 1) t += a[i]; if (t % 2 === 0) c += 1; } return c; };
        const ws = [[1, 2], [1, 1], [2, 2, 2], [1, 2, 3], [4], [1, 3, 5], [2, 4, 6], [1, 2, 3, 4], [7, 8], [10, 20, 30]];
        return pack(ws.map((a) => [`${a.length}\n${a.join(' ')}`, f(a)]));
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;long long c=0;for(int s=1;s<(1<<n);s++){int t=0;for(int i=0;i<n;i++)if((s>>i)&1)t+=a[i];if(t%2==0)c++;}cout<<c<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'maxand', name: '最大按位与',
      stmt: '读入 n 个数，挑两个不同的数，使它们的按位与最大。输出这个最大值。',
      inf: '第一行 n，第二行 n 个整数（0 ≤ 每个 < 1024）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (a) => { let best = 0; for (let i = 0; i < a.length; i += 1) for (let j = i + 1; j < a.length; j += 1) best = Math.max(best, a[i] & a[j]); return best; };
        const ws = [[1, 2, 3], [7, 8], [5, 5, 5], [1, 2, 4, 8], [1023, 1022], [12, 10, 8], [0, 0], [3, 7, 11], [255, 127, 63], [100, 200, 300]];
        return pack(ws.map((a) => [`${a.length}\n${a.join(' ')}`, f(a)]));
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>a(n);for(int&x:a)cin>>x;int best=0;for(int i=0;i<n;i++)for(int j=i+1;j<n;j++)best=max(best,a[i]&a[j]);cout<<best<<endl;return 0;}`,
      diff: 3,
    },
    {
      key: 'popcount', name: '区间里 1 的个数',
      stmt: '读入 L 和 R，输出 L 到 R 之间所有整数的二进制表示里 1 的总个数。',
      inf: '一行两个整数 L R（1 ≤ L ≤ R ≤ 100000）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (l, r) => { let c = 0; for (let i = l; i <= r; i += 1) { let x = i; while (x) { c += x & 1; x >>= 1; } } return c; };
        return pack([[1, 10], [1, 1], [5, 5], [1, 100], [100, 200], [1000, 1100], [1, 1000], [999, 1000], [7, 7], [1, 10000]]
          .map(([l, r]) => [`${l} ${r}`, f(l, r)]));
      },
      cpp: `${HEAD}
int main(){int L,R;cin>>L>>R;long long c=0;for(int i=L;i<=R;i++){int x=i;while(x){c+=x&1;x>>=1;}}cout<<c<<endl;return 0;}`,
      diff: 3,
    },
  ],
};

/* ================================================================ 20. number-theory */
const numTheory = {
  id: 'number-theory',
  level: 8,
  topic: '数论',
  variants: [
    {
      key: 'gcdlcm', name: 'gcd 与 lcm',
      stmt: '读入两个正整数 a b，输出它们的最大公约数和最小公倍数，用一个空格隔开。',
      inf: '一行两个整数 a b（1 ≤ a,b ≤ 10^6）。', outf: '一行两个整数。',
      cases: () => {
        const g = (x, y) => (y ? g(y, x % y) : x);
        return pack([[12, 18], [7, 5], [100, 75], [1, 1], [36, 24], [17, 34], [999, 27], [64, 48], [2, 3], [1000000, 999999]]
          .map(([a, b]) => [`${a} ${b}`, `${g(a, b)} ${(a / g(a, b)) * b}`]));
      },
      cpp: `${HEAD}
long long g(long long a,long long b){return b?g(b,a%b):a;}
int main(){long long a,b;cin>>a>>b;long long t=g(a,b);cout<<t<<" "<<a/t*b<<endl;return 0;}`,
      diff: 2,
    },
    {
      key: 'qpow', name: '快速幂取模',
      stmt: '读入 a b p，输出 a 的 b 次方对 p 取模的结果。',
      inf: '一行三个整数 a b p（1 ≤ a,b ≤ 10^9，1 ≤ p ≤ 10^9）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (a, b, p) => { let r = 1n; let x = BigInt(a) % BigInt(p); let e = BigInt(b); while (e > 0n) { if (e & 1n) r = (r * x) % BigInt(p); x = (x * x) % BigInt(p); e >>= 1n; } return r.toString(); };
        const ws = [[2, 10, 1000], [3, 5, 7], [5, 0, 13], [10, 9, 1000000007], [2, 30, 1000000007], [7, 100, 97], [123, 45, 1000], [2, 1, 2], [999, 999, 1000000007], [1, 1000000000, 999999937]];
        return pack(ws.map(([a, b, p]) => [`${a} ${b} ${p}`, f(a, b, p)]));
      },
      cpp: `${HEAD}
int main(){long long a,b,p;cin>>a>>b>>p;long long r=1%p;a%=p;while(b){if(b&1)r=r*a%p;a=a*a%p;b>>=1;}cout<<r<<endl;return 0;}`,
      diff: 4,
    },
    {
      key: 'comb', name: '组合数取模',
      stmt: '读入 n m，输出 C(n,m) 对 1000000007 取模的结果。',
      inf: '一行两个整数 n m（0 ≤ m ≤ n ≤ 1000）。', outf: '一行，一个整数。',
      cases: () => {
        const MOD = 1000000007n;
        const f = (n, m) => { let r = 1n; for (let i = 1n; i <= BigInt(m); i += 1n) { r = (r * (BigInt(n) - BigInt(m) + i)) % MOD; } for (let i = 2n; i <= BigInt(m); i += 1n) { let b = i; let e = MOD - 2n; let inv = 1n; while (e) { if (e & 1n) inv = (inv * b) % MOD; b = (b * b) % MOD; e >>= 1n; } r = (r * inv) % MOD; } return r.toString(); };
        const ws = [[5, 2], [10, 3], [100, 50], [0, 0], [1, 0], [20, 10], [1000, 1], [999, 998], [50, 25], [7, 7]];
        return pack(ws.map(([n, m]) => [`${n} ${m}`, f(n, m)]));
      },
      cpp: `${HEAD}
const long long M=1000000007;
long long pw(long long a,long long b){long long r=1;while(b){if(b&1)r=r*a%M;a=a*a%M;b>>=1;}return r;}
int main(){int n,m;cin>>n>>m;long long r=1;for(int i=1;i<=m;i++)r=r*(n-m+i)%M;for(int i=2;i<=m;i++)r=r*pw(i,M-2)%M;cout<<r<<endl;return 0;}`,
      diff: 5,
    },
    {
      key: 'sievecount', name: '素数筛',
      stmt: '读入 n，输出 n 以内（含 n）有多少个质数。',
      inf: '一行一个整数 n（2 ≤ n ≤ 1000000）。', outf: '一行，一个整数。',
      cases: () => {
        const f = (n) => { const p = new Uint8Array(n + 1).fill(1); p[0] = p[1] = 0; for (let i = 2; i * i <= n; i += 1) if (p[i]) for (let j = i * i; j <= n; j += i) p[j] = 0; let c = 0; for (let i = 2; i <= n; i += 1) if (p[i]) c += 1; return c; };
        return pack([10, 100, 2, 3, 1000, 10000, 500, 999, 100000, 1000000].map((n) => [n, f(n)]));
      },
      cpp: `${HEAD}
int main(){int n;cin>>n;vector<int>p(n+1,1);p[0]=p[1]=0;for(int i=2;(long long)i*i<=n;i++)if(p[i])for(int j=i*i;j<=n;j+=i)p[j]=0;int c=0;for(int i=2;i<=n;i++)if(p[i])c++;cout<<c<<endl;return 0;}`,
      diff: 4,
    },
  ],
};

module.exports = { types: [bsearch, prefixSum, stackBasic, bfsGrid, knapsack, dijkstra, lis, treeDp, bitmask, numTheory] };
