'use strict';

const { makeProblem, makeRng } = require('./lib');

function addLevel1_6(out) {
  // =========================================================================
  // 1. stack-bracket (Grade 5, 栈)
  // =========================================================================
  {
    const mkValid = (rng, len, types = ['()', '[]', '{}']) => {
      const s = [];
      const st = [];
      while (s.length + st.length < len) {
        if (st.length > 0 && rng.bool(0.45)) {
          s.push(st.pop());
        } else {
          const p = rng.pick(types);
          s.push(p[0]);
          st.push(p[1]);
        }
      }
      while (st.length) s.push(st.pop());
      return s.join('');
    };
    const mkDeep = (rng, depth, types = ['()', '[]', '{}']) => {
      const open = [];
      const close = [];
      for (let i = 0; i < depth; i++) {
        const p = rng.pick(types);
        open.push(p[0]);
        close.push(p[1]);
      }
      close.reverse();
      return open.join('') + close.join('');
    };
    const mkAny = (rng, len, chars = '()[]{}') => rng.str(len, chars);

    // P1: 栈：括号匹配
    {
      const r = makeRng('stack-bracket');
      const v1 = mkValid(r, 120);
      const b1 = v1.slice(0, 50) + ']' + v1.slice(50);
      const vBig = mkValid(r, 12000);
      const bBig = vBig.slice(0, 6000) + ')' + vBig.slice(6001);
      out.push(makeProblem({
        parentSlug: 'stack-bracket', partNo: 1, grade: 5,
        title: '栈：括号匹配',
        desc: '给定一个只包含 `(`、`)`、`[`、`]`、`{`、`}` 六种字符的字符串，判断其中的括号是否全部合法匹配。\n\n合法匹配要求：左括号与同类型的右括号配对，且嵌套顺序正确（不能交叉）。最近打开的括号必须最先关闭，适合用栈来判断。',
        input: '一行一个只由 `()[]{}` 组成的非空字符串 `s`。',
        output: '若括号完全匹配输出 `YES`，否则输出 `NO`。',
        range: '1 ≤ |s| ≤ 15000，仅含 `( ) [ ] { }` 六种字符。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    stack<char> st;
    bool ok = true;
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c == '(' || c == '[' || c == '{') {
            st.push(c);
        } else {
            if (st.empty()) {
                ok = false;
                break;
            }
            char t = st.top();
            st.pop();
            if ((c == ')' && t != '(') || (c == ']' && t != '[') || (c == '}' && t != '{')) {
                ok = false;
                break;
            }
        }
    }
    if (!st.empty()) ok = false;
    cout << (ok ? "YES" : "NO") << '\\n';
    return 0;
}`,
        hints: [
          '遇到左括号 `( [ {` 就压入栈中，表示“等待匹配的括号”。',
          '遇到右括号时先检查栈是否为空；若不空，弹出栈顶检查类型是否一一对应。',
          '扫描完整个字符串后，还必须确认栈已经清空，否则说明有未闭合的左括号。',
        ],
        cases: [
          ['简单合法串', '()[]{}'],
          ['交叉不匹配', '([)]'],
          ['嵌套合法串', '{[()()]}'],
          ['单个左括号', '('],
          ['单个右括号', ']'],
          ['左括号多余', '((([]))'],
          ['右括号多余', '(())))'],
          ['先右后左', ')('],
          ['中等合法随机', v1],
          ['中等单处错位', b1],
          ['长合法嵌套压力', vBig],
          ['长串中段出错', bBig],
        ],
      }));
    }

    // P2: 栈：括号的最大嵌套深度
    {
      const r = makeRng('stack-bracket-b');
      const vMed = mkValid(r, 400);
      const bMed = mkValid(r, 300) + '{';
      const d100 = mkDeep(r, 100);
      const vBig = mkValid(r, 10000);
      const dBig = mkDeep(r, 5000);
      out.push(makeProblem({
        parentSlug: 'stack-bracket', partNo: 2, grade: 5,
        title: '栈：括号的最大嵌套深度',
        desc: '给定一个只包含 `(`、`)`、`[`、`]`、`{`、`}` 的字符串。如果括号合法匹配，请计算它最深嵌套了几层（即遍历过程中同时尚未关闭的左括号数量的最大值）；如果括号不合法，输出 `-1`。',
        input: '一行一个只由 `()[]{}` 组成的非空字符串 `s`。',
        output: '一行一个整数：匹配时为最大嵌套深度，不匹配时为 `-1`。',
        range: '1 ≤ |s| ≤ 15000，仅含 `( ) [ ] { }` 六种字符。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    stack<char> st;
    int maxDepth = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c == '(' || c == '[' || c == '{') {
            st.push(c);
            if ((int)st.size() > maxDepth) maxDepth = (int)st.size();
        } else {
            if (st.empty()) {
                cout << -1 << '\\n';
                return 0;
            }
            char t = st.top();
            st.pop();
            if ((c == ')' && t != '(') || (c == ']' && t != '[') || (c == '}' && t != '{')) {
                cout << -1 << '\\n';
                return 0;
            }
        }
    }
    if (!st.empty()) {
        cout << -1 << '\\n';
        return 0;
    }
    cout << maxDepth << '\\n';
    return 0;
}`,
        hints: [
          '在括号匹配的基础上，每次压栈后都记录当前栈大小 `st.size()`。',
          '遍历过程中维护 `maxDepth = max(maxDepth, (int)st.size())`。',
          '别忘了先判合法性：一旦出现栈空、类型不配对或结束时栈非空，都要输出 `-1`。',
        ],
        cases: [
          ['单层并列', '()[]{}'],
          ['三层嵌套', '{[()]}'],
          ['交叉非法', '{[(])}'],
          ['单对括号', '[]'],
          ['左多非法', '(([]))('],
          ['右多非法', '{}}'],
          ['波浪嵌套', '(()[{}])((([])))'],
          ['百层嵌套', d100],
          ['深嵌套末尾缺括号', d100.slice(0, -1)],
          ['中等随机合法', vMed],
          ['中等随机非法', bMed],
          ['长串随机非法', mkAny(r, 2000)],
          ['万级合法随机', vBig],
          ['五千层深嵌套压力', dBig],
        ],
      }));
    }

    // P3: 栈：最少删几个括号才匹配
    {
      const r = makeRng('stack-bracket-c');
      out.push(makeProblem({
        parentSlug: 'stack-bracket', partNo: 3, grade: 5,
        title: '栈：最少删几个括号才匹配',
        desc: '给出一个只包含小括号 `(` 和 `)` 的字符串。你可以删除任意位置的字符，请问最少删除几个字符，才能让剩下的括号序列合法匹配（空串也算合法）。',
        input: '一行一个只由 `(` 和 `)` 组成的非空字符串 `s`。',
        output: '一行一个整数，表示最少需要删除的字符个数。',
        range: '1 ≤ |s| ≤ 15000，仅含 `(` 与 `)`。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    int open = 0, del = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '(') {
            ++open;
        } else {
            if (open > 0) --open;
            else ++del;
        }
    }
    cout << (open + del) << '\\n';
    return 0;
}`,
        hints: [
          '用一个栈（或整数计数器 `open`）维护当前还未被配对的 `(` 数量。',
          '遇到 `)` 时，如果前面有未配对的 `(` 就消掉一对；否则这个 `)` 无论如何都无法匹配，必须删掉。',
          '扫描结束后，仍留在栈里的 `open` 个 `(` 也必须全部删掉，答案是 `del + open`。',
        ],
        cases: [
          ['已经合法', '(()())'],
          ['全左括号', '(((('],
          ['两端多余', '))(()('],
          ['单字符右', ')'],
          ['单字符左', '('],
          ['交替错位', ')()()('],
          ['全右括号', '))))))'],
          ['长合法串', mkValid(r, 200, ['()'])],
          ['短随机', mkAny(r, 30, '()')],
          ['左多右少', '('.repeat(80) + ')'.repeat(35)],
          ['右多左少', ')'.repeat(90) + '('.repeat(40)],
          ['中等随机1', mkAny(r, 400, '()')],
          ['中等随机2', mkAny(r, 1500, '()')],
          ['对称反序', ')'.repeat(1000) + '('.repeat(1000)],
          ['大随机', mkAny(r, 8000, '()')],
          ['万五压力', mkAny(r, 15000, '()')],
        ],
      }));
    }

    // P4: 栈：最长有效括号子串
    {
      const r = makeRng('stack-bracket-d');
      const mix = mkValid(r, 120) + ']' + mkValid(r, 200) + '(' + mkValid(r, 80);
      const big = mkValid(r, 4000) + '}' + mkValid(r, 6000) + '[' + mkValid(r, 3000);
      out.push(makeProblem({
        parentSlug: 'stack-bracket', partNo: 4, grade: 5,
        title: '栈：最长有效括号子串',
        desc: '给定一个只包含 `(`、`)`、`[`、`]`、`{`、`}` 的字符串，请找出其中**最长连续有效括号子串**的长度。注意子串必须是原字符串中连续的一段，且自身按三种括号规则完全匹配；若不存在合法子串，输出 `0`。',
        input: '一行一个只由 `()[]{}` 组成的非空字符串 `s`。',
        output: '一行一个整数，表示最长连续有效括号子串的长度。',
        range: '1 ≤ |s| ≤ 15000，仅含 `( ) [ ] { }` 六种字符。',
        code: `#include <bits/stdc++.h>
using namespace std;

bool matchPair(char a, char b) {
    return (a == '(' && b == ')') || (a == '[' && b == ']') || (a == '{' && b == '}');
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    vector<int> st;
    int lastBad = -1;
    int ans = 0;
    for (int i = 0; i < (int)s.size(); ++i) {
        char c = s[i];
        if (c == '(' || c == '[' || c == '{') {
            st.push_back(i);
        } else {
            if (!st.empty() && matchPair(s[st.back()], c)) {
                st.pop_back();
                int start = st.empty() ? lastBad : st.back();
                if (i - start > ans) ans = i - start;
            } else {
                st.clear();
                lastBad = i;
            }
        }
    }
    cout << ans << '\\n';
    return 0;
}`,
        hints: [
          '在栈里存左括号的**下标**而不是字符本身，同时维护一个变量 `lastBad` 记录最近一次“无法匹配的右括号”的位置。',
          '遇到右括号且栈顶左括号能与之配对时，弹出栈顶；当前合法子串的左端点（不含）是新的栈顶下标，若栈空则是 `lastBad`。',
          '一旦遇到无法匹配的右括号，前面未闭合的左括号都被它隔断了，必须清空栈并把 `lastBad` 更新为当前下标 `i`。',
        ],
        cases: [
          ['单处有效', '([{}])('],
          ['交叉截断', '([)]{}()'],
          ['全部无效', ')(][}{'],
          ['并列有效', '()[]{}'],
          ['单字符', '{'],
          ['中间断点', '(()))(()()'],
          ['错配隔断', '({[}]())'],
          ['左括号分隔', '(()(((()'],
          ['三段拼接', mix],
          ['短随机', mkAny(r, 80)],
          ['嵌套外包错配', '(' + mkValid(r, 200) + ']'],
          ['深嵌套合法', mkDeep(r, 500)],
          ['中等随机', mkAny(r, 1200)],
          ['重复小合法段', '([{}])'.repeat(300)],
          ['三段万级压力', big],
          ['随机长串', mkAny(r, 5000)],
          ['万五纯合法', mkValid(r, 14000)],
          ['万五错配混合', mkValid(r, 5000) + ')' + mkValid(r, 7000) + '{' + mkValid(r, 2000)],
        ],
      }));
    }

    // P5: 栈：带权括号表达式得分
    {
      const r = makeRng('stack-bracket-e');
      const d100 = mkDeep(r, 100);
      const d1000 = mkDeep(r, 1000);
      const vMed = mkValid(r, 300);
      const vBig1 = mkValid(r, 6000);
      const vBig2 = mkValid(r, 12000);
      out.push(makeProblem({
        parentSlug: 'stack-bracket', partNo: 5, grade: 5,
        title: '栈：带权括号表达式得分',
        desc: '给出一个只含 `()[]{}` 的字符串。先判断它是否合法匹配：若不合法，输出 `-1`；若合法，按如下递归规则计算它的总得分（结果对 `1000000007` 取模）：\n\n- 空对：`() = 1`，`[] = 2`，`{} = 3`。\n- 并列：`AB` 的得分等于 `A + B`。\n- 嵌套：`(A) = 2 × A`，`[A] = 3 × A`，`{A} = 4 × A`。',
        input: '一行一个只由 `()[]{}` 组成的非空字符串 `s`。',
        output: '若合法输出总得分模 `1000000007` 的值；否则输出 `-1`。',
        range: '1 ≤ |s| ≤ 15000，仅含 `( ) [ ] { }` 六种字符。',
        code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    vector<char> br;
    vector<long long> val;
    val.push_back(0);
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c == '(' || c == '[' || c == '{') {
            br.push_back(c);
            val.push_back(0);
        } else {
            if (br.empty()) {
                cout << -1 << '\\n';
                return 0;
            }
            char t = br.back();
            br.pop_back();
            if ((c == ')' && t != '(') || (c == ']' && t != '[') || (c == '}' && t != '{')) {
                cout << -1 << '\\n';
                return 0;
            }
            long long inner = val.back();
            val.pop_back();
            long long add = 0;
            if (inner == 0) {
                add = (t == '(' ? 1 : (t == '[' ? 2 : 3));
            } else {
                long long mul = (t == '(' ? 2 : (t == '[' ? 3 : 4));
                add = inner * mul % MOD;
            }
            val.back() = (val.back() + add) % MOD;
        }
    }
    if (!br.empty()) {
        cout << -1 << '\\n';
        return 0;
    }
    cout << val.back() << '\\n';
    return 0;
}`,
        hints: [
          '维护两个栈：一个字符栈 `br` 检查括号匹配，一个数值栈 `val` 累加每一层的得分，开始先给 `val` 压入一个 `0`。',
          '遇到左括号时给 `val` 压入新的 `0`，表示即将开始计算这层括号内部的得分。',
          '遇到匹配的右括号时弹出栈顶 `inner`：若 `inner == 0` 则按基础分 `1/2/3` 计，否则乘以倍率 `2/3/4`，再对模数取余后加回新的栈顶。',
        ],
        cases: [
          ['三种基础对', '()[]{}'],
          ['小括号包中括号', '([])'],
          ['混合并列嵌套', '{()[]}[()]'],
          ['交叉非法', '([)]'],
          ['单个小括号', '()'],
          ['单个中括号', '[]'],
          ['单个大括号', '{}'],
          ['三层大括号', '{{{}}}'],
          ['未闭合非法', '({[]})('],
          ['多右括号非法', '()[]}}'],
          ['中等嵌套1', '((([{}]))[(){}])'],
          ['中等嵌套2', '{'.repeat(20) + '()' + '}'.repeat(20)],
          ['百层嵌套取模', d100],
          ['中等随机合法', vMed],
          ['中等随机非法', vMed.slice(0, 100) + ']' + vMed.slice(100)],
          ['千层嵌套取模', d1000],
          ['长串并列重复', '([{}])'.repeat(1500)],
          ['六千级合法随机', vBig1],
          ['万二合法随机', vBig2],
          ['深嵌套五千层', mkDeep(r, 5000)],
        ],
      }));
    }
  }

  // =========================================================================
  // 2. dsu-friends (Grade 5, 并查集)
  // =========================================================================
  {
    // P1: 并查集：朋友圈
    {
      const r = makeRng('dsu-friends');
      const mk = (n, m, k) => {
        const lines = [`${n} ${m}`];
        for (let i = 0; i < m; i++) lines.push(`${r.int(1, n)} ${r.int(1, n)}`);
        lines.push(String(k));
        for (let i = 0; i < k; i++) lines.push(`${r.int(1, n)} ${r.int(1, n)}`);
        return lines.join('\n');
      };
      const chain = (n, m, k) => {
        const lines = [`${n} ${m}`];
        for (let i = 1; i <= m; i++) lines.push(`${i} ${i + 1}`);
        lines.push(String(k));
        for (let i = 0; i < k; i++) lines.push(`${r.int(1, n)} ${r.int(1, n)}`);
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'dsu-friends', partNo: 1, grade: 5,
        title: '并查集：朋友圈',
        desc: '班里有 `n` 个同学，编号 `1` 到 `n`。朋友关系具有传递性：如果 `a` 和 `b` 是朋友，`b` 和 `c` 是朋友，那么 `a`、`b`、`c` 都在同一个朋友圈。\n\n给出 `m` 对朋友关系后，再给出 `k` 次询问，每次问两个同学是否在同一个朋友圈里。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `a b`，表示 `a` 和 `b` 成为朋友。\n下一行一个整数 `k`。\n接下来 `k` 行，每行两个整数 `a b`，表示一次询问。',
        output: '共 `k` 行，每次询问若两人在同一朋友圈输出 `YES`，否则输出 `NO`。',
        range: '1 ≤ n ≤ 10000，0 ≤ m ≤ 1000，1 ≤ k ≤ 800，1 ≤ a, b ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 10005;
int fa[MAXN];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; ++i) fa[i] = i;
    for (int i = 0; i < m; ++i) {
        int a, b;
        cin >> a >> b;
        int ra = findRoot(a), rb = findRoot(b);
        if (ra != rb) fa[ra] = rb;
    }
    int k;
    cin >> k;
    while (k--) {
        int a, b;
        cin >> a >> b;
        cout << (findRoot(a) == findRoot(b) ? "YES" : "NO") << '\\n';
    }
    return 0;
}`,
        hints: [
          '初始化时一定要让每个人的父节点指向自己：`fa[i] = i`。',
          '合并时必须先找到两人的根节点 `ra = findRoot(a)`、`rb = findRoot(b)`，再令 `fa[ra] = rb`。',
          '在 `findRoot` 中顺手做路径压缩 `fa[x] = findRoot(fa[x])`，可以避免链式退化导致超时。',
        ],
        cases: [
          ['传递关系判断', '5 3\n1 2\n2 3\n4 5\n3\n1 3\n1 4\n4 5'],
          ['没有朋友关系', '4 0\n3\n1 1\n1 2\n3 4'],
          ['含自环与重复边', '4 4\n1 1\n1 2\n2 1\n2 3\n3\n1 3\n3 4\n2 2'],
          ['单人询问自己', '1 0\n1\n1 1'],
          ['全连通链', '6 5\n1 2\n2 3\n3 4\n4 5\n5 6\n4\n1 6\n2 5\n3 3\n6 1'],
          ['两个独立小圈', '6 4\n1 2\n2 3\n4 5\n5 6\n5\n1 3\n3 4\n4 6\n1 6\n2 5'],
          ['随机中小规模', mk(20, 15, 15)],
          ['稀疏大图查询', mk(10000, 100, 100)],
          ['长链路径压缩', chain(500, 499, 200)],
          ['多组中等合并', mk(200, 300, 200)],
          ['接近满限随机', mk(5000, 900, 700)],
          ['最大规模压力', mk(10000, 1000, 800)],
        ],
      }));
    }

    // P2: 并查集：数一数有几个朋友圈
    {
      const r = makeRng('dsu-friends-b');
      const mk = (n, m) => {
        const lines = [`${n} ${m}`];
        for (let i = 0; i < m; i++) lines.push(`${r.int(1, n)} ${r.int(1, n)}`);
        return lines.join('\n');
      };
      const star = (n, m) => {
        const lines = [`${n} ${m}`];
        for (let i = 0; i < m; i++) lines.push(`1 ${r.int(2, n)}`);
        return lines.join('\n');
      };
      const ring = (n) => {
        const lines = [`${n} ${n}`];
        for (let i = 1; i < n; i++) lines.push(`${i} ${i + 1}`);
        lines.push(`${n} 1`);
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'dsu-friends', partNo: 2, grade: 5,
        title: '并查集：数一数有几个朋友圈',
        desc: '班里有 `n` 个同学，给出 `m` 对朋友关系（允许重复边和自己和自己的边）。一个人单独待着也算一个朋友圈。请输出最终一共有多少个互不相连的朋友圈。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `a b`，表示 `a` 和 `b` 成为朋友。',
        output: '一行一个整数，表示朋友圈的个数。',
        range: '1 ≤ n ≤ 100000，0 ≤ m ≤ 1500，1 ≤ a, b ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 100005;
int fa[MAXN];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; ++i) fa[i] = i;
    int comps = n;
    for (int i = 0; i < m; ++i) {
        int a, b;
        cin >> a >> b;
        int ra = findRoot(a), rb = findRoot(b);
        if (ra != rb) {
            fa[ra] = rb;
            --comps;
        }
    }
    cout << comps << '\\n';
    return 0;
}`,
        hints: [
          '初始共有 `comps = n` 个独立的朋友圈。',
          '只有当 `findRoot(a) != findRoot(b)` 时，合并才是真的把两个不同圈子合成一个，`comps` 才减 1。',
          '重复边和自环不会减少圈数，判断 `ra != rb` 就能自动过滤它们。',
        ],
        cases: [
          ['两个圈加一人', '5 3\n1 2\n2 3\n4 5'],
          ['零条边', '6 0'],
          ['重复边与自环', '4 4\n1 1\n1 2\n2 1\n1 2'],
          ['单人班级', '1 0'],
          ['单人自环', '1 1\n1 1'],
          ['全连成一圈', '5 4\n1 2\n2 3\n3 4\n4 5'],
          ['成环冗余边', '5 5\n1 2\n2 3\n3 4\n4 5\n5 1'],
          ['百人大环', ring(100)],
          ['随机中小', mk(80, 50)],
          ['星形合并', star(1000, 700)],
          ['大图稀疏边', mk(100000, 300)],
          ['重复边极多', '1000 400\n' + Array.from({ length: 400 }, () => '1 2').join('\n')],
          ['千人随机稠密', mk(1000, 1200)],
          ['最大规模压力', mk(100000, 1500)],
        ],
      }));
    }

    // P3: 并查集：最大的朋友圈有几个人
    {
      const r = makeRng('dsu-friends-c');
      const mk = (n, m) => {
        const lines = [`${n} ${m}`];
        for (let i = 0; i < m; i++) lines.push(`${r.int(1, n)} ${r.int(1, n)}`);
        return lines.join('\n');
      };
      const twoComp = (a, b) => {
        const n = a + b;
        const lines = [`${n} ${n - 2}`];
        for (let i = 1; i < a; i++) lines.push(`${i} ${i + 1}`);
        for (let i = a + 1; i < n; i++) lines.push(`${i} ${i + 1}`);
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'dsu-friends', partNo: 3, grade: 5,
        title: '并查集：最大的朋友圈有几个人',
        desc: '给出 `n` 个同学和 `m` 对朋友关系（允许自环和重复边）。请输出人数最多的那个朋友圈里一共有多少个人。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `a b`。',
        output: '一行一个整数，表示最大朋友圈的人数。',
        range: '1 ≤ n ≤ 100000，0 ≤ m ≤ 1500，1 ≤ a, b ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 100005;
int fa[MAXN], sz[MAXN];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= n; ++i) {
        fa[i] = i;
        sz[i] = 1;
    }
    int best = 1;
    for (int i = 0; i < m; ++i) {
        int a, b;
        cin >> a >> b;
        int ra = findRoot(a), rb = findRoot(b);
        if (ra != rb) {
            if (sz[ra] < sz[rb]) swap(ra, rb);
            fa[rb] = ra;
            sz[ra] += sz[rb];
            if (sz[ra] > best) best = sz[ra];
        }
    }
    cout << best << '\\n';
    return 0;
}`,
        hints: [
          '多维护一个数组 `sz[i]`，表示以 `i` 为根的朋友圈里有多少人，初始值全部为 `1`。',
          '合并两个不同的根 `ra` 和 `rb` 时，把 `rb` 挂到 `ra` 下面，并执行 `sz[ra] += sz[rb]`。',
          '按大小合并（小树挂大树）可以进一步保证并查集树高非常矮，且用 `best` 实时更新最大值。',
        ],
        cases: [
          ['两个不等大圈', '6 4\n1 2\n2 3\n4 5\n1 3'],
          ['全是孤立的人', '5 0'],
          ['全部连成一圈', '4 3\n1 2\n2 3\n3 4'],
          ['单人班级', '1 0'],
          ['只有自环重复', '10 5\n2 2\n2 3\n3 2\n3 3\n2 3'],
          ['三圈并存', '9 6\n1 2\n3 4\n4 5\n6 7\n7 8\n8 9'],
          ['一大一小两链', twoComp(300, 500)],
          ['中等随机1', mk(100, 120)],
          ['中等随机2', mk(500, 400)],
          ['几乎全重复边', '100 300\n' + Array.from({ length: 300 }, () => `${r.int(1, 3)} ${r.int(1, 3)}`).join('\n')],
          ['千点稠密随机', mk(1000, 1400)],
          ['大图散落小圈', mk(100000, 500)],
          ['五百连成单链', twoComp(500, 1)],
          ['大图随机压力', mk(100000, 1400)],
          ['千五边界压力', mk(80000, 1500)],
          ['六百人全连通', twoComp(600, 600)],
        ],
      }));
    }

    // P4: 并查集：最早何时全班相识
    {
      const r = makeRng('dsu-friends-d');
      const mkYes = (n, extra) => {
        const perm = r.perm(n);
        const edges = [];
        for (let i = 1; i < n; i++) edges.push([perm[i], perm[r.int(0, i - 1)]]);
        for (let i = 0; i < extra; i++) edges.push([r.int(1, n), r.int(1, n)]);
        const sh = r.shuffle(edges);
        return [`${n} ${sh.length}`, ...sh.map(([u, v]) => `${u} ${v}`)].join('\n');
      };
      const mkNo = (n, m) => {
        const ban = r.int(1, n);
        const lines = [`${n} ${m}`];
        for (let i = 0; i < m; i++) {
          let u = r.int(1, n), v = r.int(1, n);
          if (u === ban) u = (u % n) + 1;
          if (v === ban) v = (v % n) + 1;
          lines.push(`${u} ${v}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'dsu-friends', partNo: 4, grade: 5,
        title: '并查集：最早何时全班相识',
        desc: '班里有 `n` 个同学，编号 `1` 到 `n`。按时间顺序给出 `m` 条结交记录 `(a, b)`（第 `i` 条记录编号为 `i`，从 `1` 开始）。请找出**最早在第几条记录处理完之后**，全班 `n` 个同学全部连通在同一个朋友圈里。如果全部处理完仍未全班相识，输出 `-1`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，按时间顺序给出记录 `a b`。',
        output: '一行一个整数：最早全连通的记录编号（`n = 1` 时直接输出 `0`），否则输出 `-1`。',
        range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 2000，1 ≤ a, b ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

int fa[1005];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    if (n == 1) {
        cout << 0 << '\\n';
        return 0;
    }
    for (int i = 1; i <= n; ++i) fa[i] = i;
    int comps = n;
    for (int i = 1; i <= m; ++i) {
        int a, b;
        cin >> a >> b;
        int ra = findRoot(a), rb = findRoot(b);
        if (ra != rb) {
            fa[ra] = rb;
            --comps;
            if (comps == 1) {
                cout << i << '\\n';
                return 0;
            }
        }
    }
    cout << -1 << '\\n';
    return 0;
}`,
        hints: [
          '注意特判 `n == 1` 的情况：不用任何边，第 `0` 步就已经全员连通。',
          '维护当前连通块数量 `comps`，初始为 `n`；每次成功合并就减 `1`。',
          '一旦 `comps == 1`，立刻输出当前记录的编号 `i` 并结束程序。',
        ],
        cases: [
          ['第4条恰好全连通', '4 5\n1 2\n2 1\n2 3\n3 4\n1 4'],
          ['一直没连通', '4 3\n1 2\n2 3\n1 3'],
          ['单人班级特判', '1 0'],
          ['只有两人两条边', '2 2\n1 1\n1 2'],
          ['单人有多条自环', '1 3\n1 1\n1 1\n1 1'],
          ['边数不够', '5 3\n1 2\n2 3\n3 4'],
          ['重复边拖延', '4 6\n1 2\n1 2\n2 3\n1 3\n2 2\n3 4'],
          ['最后一条连通', '6 5\n1 2\n3 4\n4 5\n5 6\n2 3'],
          ['小规模恰好连通', mkYes(20, 10)],
          ['小规模缺一人', mkNo(20, 40)],
          ['中等连通带冗余', mkYes(100, 120)],
          ['中等不连通', mkNo(100, 200)],
          ['五百人纯树', mkYes(500, 0)],
          ['五百人带冗余', mkYes(500, 400)],
          ['五百人缺一人', mkNo(500, 800)],
          ['千人无冗余链', mkYes(1000, 0)],
          ['千人缺一人压力', mkNo(1000, 1800)],
          ['千人带冗余压力', mkYes(1000, 1000)],
        ],
      }));
    }

    // P5: 并查集：敌人的敌人是朋友
    {
      const r = makeRng('dsu-friends-e');
      const mkConsistent = (n, m) => {
        const team = Array.from({ length: n + 1 }, () => r.int(0, 1));
        const lines = [`${n} ${m}`];
        for (let i = 0; i < m; i++) {
          const a = r.int(1, n), b = r.int(1, n);
          const rel = team[a] === team[b] ? 'F' : 'E';
          if (a === b && rel === 'E') { lines.push(`F ${a} ${b}`); continue; }
          lines.push(`${rel} ${a} ${b}`);
        }
        return lines.join('\n');
      };
      const mkContradict = (n, m) => {
        const team = Array.from({ length: n + 1 }, () => r.int(0, 1));
        const lines = [`${n} ${m}`];
        const badIdx = r.int(Math.floor(m / 2), m - 1);
        for (let i = 0; i < m; i++) {
          let a = r.int(1, n), b = r.int(1, n);
          while (a === b) b = r.int(1, n);
          let rel = team[a] === team[b] ? 'F' : 'E';
          if (i === badIdx) rel = rel === 'F' ? 'E' : 'F';
          lines.push(`${rel} ${a} ${b}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'dsu-friends', partNo: 5, grade: 5,
        title: '并查集：敌人的敌人是朋友',
        desc: '班里有 `n` 个同学，分成两大阵营（但具体谁在哪一方未知）。已知：\n\n- 朋友的朋友是朋友；\n- 敌人的敌人是朋友；\n- 朋友的敌人是敌人。\n\n按顺序给出 `m` 条声明，格式为 `F a b`（`a` 和 `b` 是朋友）或 `E a b`（`a` 和 `b` 是敌人）。请找出**第一条与之前声明产生矛盾**的声明编号（从 `1` 开始）。如果所有声明都自洽，输出 `0`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行一个字符 `F` 或 `E`，后跟两个整数 `a b`。',
        output: '一行一个整数：第一条矛盾声明的编号，若全部自洽输出 `0`。',
        range: '2 ≤ n ≤ 10000，0 ≤ m ≤ 1600，1 ≤ a, b ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 20005;
int fa[MAXN];

int findRoot(int x) {
    return fa[x] == x ? x : (fa[x] = findRoot(fa[x]));
}

void unite(int x, int y) {
    int rx = findRoot(x), ry = findRoot(y);
    if (rx != ry) fa[rx] = ry;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    for (int i = 1; i <= 2 * n; ++i) fa[i] = i;
    for (int i = 1; i <= m; ++i) {
        char op;
        int a, b;
        cin >> op >> a >> b;
        if (op == 'F') {
            if (findRoot(a) == findRoot(b + n)) {
                cout << i << '\\n';
                return 0;
            }
            unite(a, b);
            unite(a + n, b + n);
        } else {
            if (findRoot(a) == findRoot(b)) {
                cout << i << '\\n';
                return 0;
            }
            unite(a, b + n);
            unite(a + n, b);
        }
    }
    cout << 0 << '\\n';
    return 0;
}`,
        hints: [
          '使用“扩展域并查集”（拆点）：把 `x` 看作本人，`x + n` 看作 `x` 的敌人阵营。',
          '声明 `F a b` 时，若 `a` 和 `b + n` 已同集则矛盾；否则同时合并 `(a, b)` 与 `(a + n, b + n)`。',
          '声明 `E a b` 时，若 `a` 和 `b` 已同集则矛盾（包含 `a == b` 的情况）；否则合并 `(a, b + n)` 与 `(a + n, b)`。',
        ],
        cases: [
          ['敌人的敌人矛盾', '3 3\nE 1 2\nE 2 3\nE 1 3'],
          ['敌人的敌人是朋友', '3 3\nE 1 2\nE 2 3\nF 1 3'],
          ['自己不能是自己敌人', '2 1\nE 1 1'],
          ['无声明自洽', '5 0'],
          ['朋友冲突', '4 4\nF 1 2\nF 2 3\nF 3 4\nE 1 4'],
          ['双阵营四元环', '4 4\nE 1 2\nE 2 3\nE 3 4\nE 4 1'],
          ['五元奇环矛盾', '5 5\nE 1 2\nE 2 3\nE 3 4\nE 4 5\nE 5 1'],
          ['多余合法朋友边', '4 4\nF 1 1\nF 1 2\nF 2 1\nE 3 4'],
          ['两组件无冲突', '6 4\nE 1 2\nE 2 3\nF 4 5\nE 5 6'],
          ['中等自洽1', mkConsistent(40, 60)],
          ['中等矛盾1', mkContradict(40, 60)],
          ['中等自洽2', mkConsistent(150, 250)],
          ['中等矛盾2', mkContradict(150, 250)],
          ['千人自洽', mkConsistent(1000, 800)],
          ['千人矛盾', mkContradict(1000, 800)],
          ['五千人自洽', mkConsistent(5000, 1200)],
          ['五千人矛盾', mkContradict(5000, 1200)],
          ['万人纯偶环自洽', (() => { const n = 1000; const l = [`${n} ${n}`]; for (let i = 1; i < n; i++) l.push(`E ${i} ${i + 1}`); l.push(`E ${n} 1`); return l.join('\n'); })()],
          ['万人矛盾压力', mkContradict(10000, 1600)],
          ['万人自洽压力', mkConsistent(10000, 1600)],
        ],
      }));
    }
  }

  // =========================================================================
  // 3. greedy-coin (Grade 5, 贪心)
  // =========================================================================
  {
    // P1: 贪心：最少几张钞票
    {
      const r = makeRng('greedy-coin');
      out.push(makeProblem({
        parentSlug: 'greedy-coin', partNo: 1, grade: 5,
        title: '贪心：最少几张钞票',
        desc: '钱包里有六种面额的纸币和硬币：`100`、`50`、`20`、`10`、`5`、`1` 元，每种数量无限。要恰好支付 `N` 元，最少需要掏出多少张？',
        input: '一行一个正整数 `N`。',
        output: '一行一个整数，表示最少张数。',
        range: '1 ≤ N ≤ 1000000000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    const long long coin[6] = {100, 50, 20, 10, 5, 1};
    long long ans = 0;
    for (int i = 0; i < 6; ++i) {
        ans += n / coin[i];
        n %= coin[i];
    }
    cout << ans << '\\n';
    return 0;
}`,
        hints: [
          '这套面额满足贪心性质：每次尽可能多地使用当前最大面额。',
          '用整除 `n / coin[i]` 算出该面额拿几张，再用取余 `n %= coin[i]` 更新剩余金额。',
          '金额最大可达 `10^9`，直接用循环按面额算只需要 6 步，切忌一张张减。',
        ],
        cases: [
          ['经典99元', '99'],
          ['正好整百', '300'],
          ['零钱4元', '4'],
          ['最小金额', '1'],
          ['全用到一次', '186'],
          ['差一元整百', '199'],
          ['20元边界', '40'],
          ['四位数', '4389'],
          ['五位数', String(r.int(10000, 99999))],
          ['七位数', String(r.int(1000000, 9999999))],
          ['十亿减一', '999999999'],
          ['最大金额十亿', '1000000000'],
        ],
      }));
    }

    // P2: 贪心：把钞票张数拆开看
    {
      const r = makeRng('greedy-coin-b');
      out.push(makeProblem({
        parentSlug: 'greedy-coin', partNo: 2, grade: 5,
        title: '贪心：把钞票张数拆开看',
        desc: '仍然只有 `100`、`50`、`20`、`10`、`5`、`1` 六种面额，每种数量无限。用贪心策略（总张数最少）支付 `N` 元时，请依次输出每种面额各需要用多少张。',
        input: '一行一个正整数 `N`。',
        output: '一行六个整数，依次表示 `100`、`50`、`20`、`10`、`5`、`1` 元的张数，用空格隔开。',
        range: '1 ≤ N ≤ 1000000000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n;
    cin >> n;
    const long long coin[6] = {100, 50, 20, 10, 5, 1};
    for (int i = 0; i < 6; ++i) {
        if (i) cout << ' ';
        cout << (n / coin[i]);
        n %= coin[i];
    }
    cout << '\\n';
    return 0;
}`,
        hints: [
          '从大到小遍历数组 `{100, 50, 20, 10, 5, 1}`。',
          '每次先输出 `n / coin[i]`，再把 `n` 更新为 `n % coin[i]`。',
          '注意相邻两个数字之间用一个空格隔开，行末不要多余空格。',
        ],
        cases: [
          ['各面额全1张', '186'],
          ['零头99元', '99'],
          ['整张500', '500'],
          ['最小金额', '1'],
          ['只有5元', '5'],
          ['只有10元', '10'],
          ['只有20元', '20'],
          ['只有50元', '50'],
          ['双20加零', '44'],
          ['随机中数1', String(r.int(1000, 9999))],
          ['随机中数2', String(r.int(10000, 99999))],
          ['百万级随机', String(r.int(1000000, 9999999))],
          ['九亿多', '987654321'],
          ['十亿整', '1000000000'],
        ],
      }));
    }

    // P3: 贪心：饮品摊能不能找开零钱
    {
      const r = makeRng('greedy-coin-c');
      const mkQueue = (n, p5, p10) => {
        const arr = [];
        for (let i = 0; i < n; i++) {
          const x = r.next();
          if (x < p5) arr.push(5);
          else if (x < p5 + p10) arr.push(10);
          else arr.push(20);
        }
        return `${n}\n${arr.join(' ')}`;
      };
      out.push(makeProblem({
        parentSlug: 'greedy-coin', partNo: 3, grade: 5,
        title: '贪心：饮品摊能不能找开零钱',
        desc: '柠檬茶每杯 `5` 元。开始时摊主手里没有任何零钱。按顺序来了 `n` 位顾客，每人只买一杯，付款面额只会是 `5`、`10` 或 `20` 元。摊主必须当场找开零钱（只能用之前收到的钱）。\n\n如果能顺利服务完所有顾客，输出 `YES`；否则输出 `NO` 和第一位无法找零的顾客编号（从 `1` 开始），中间用一个空格隔开。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个整数（均为 `5`、`10` 或 `20`）。',
        output: '全部成功输出 `YES`；否则输出 `NO pos`。',
        range: '1 ≤ n ≤ 5000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    int c5 = 0, c10 = 0;
    for (int i = 1; i <= n; ++i) {
        int x;
        cin >> x;
        if (x == 5) {
            ++c5;
        } else if (x == 10) {
            if (c5 == 0) {
                cout << "NO " << i << '\\n';
                return 0;
            }
            --c5;
            ++c10;
        } else {
            if (c10 > 0 && c5 > 0) {
                --c10;
                --c5;
            } else if (c5 >= 3) {
                c5 -= 3;
            } else {
                cout << "NO " << i << '\\n';
                return 0;
            }
        }
    }
    cout << "YES\\n";
    return 0;
}`,
        hints: [
          '不需要保存收到的 `20` 元，因为后续找零永远用不到它，只需记录 `c5` 和 `c10`。',
          '遇到 `20` 元顾客需要找 `15` 元时，**优先**给 `10 + 5`，实在没有 `10` 元再给三张 `5` 元。',
          '因为 `5` 元既能给 `10` 找零也能给 `20` 找零，比 `10` 元更万能，所以贪心留住 `5` 元总是最优。',
        ],
        cases: [
          ['刚好都能找开', '5\n5 5 5 10 20'],
          ['第4位没零钱', '4\n5 5 10 20'],
          ['贪心留5元成功', '5\n5 5 10 5 20'],
          ['第一位给10元', '3\n10 5 5'],
          ['第一位给20元', '2\n20 5'],
          ['三张5元凑20', '4\n5 5 5 20'],
          ['全是5元', '10\n5 5 5 5 5 5 5 5 5 5'],
          ['连续10元耗尽', '6\n5 5 10 10 10 5'],
          ['验证10+5优于3×5', '6\n5 5 5 10 20 10'],
          ['五十人可找开', mkQueue(50, 0.65, 0.25)],
          ['五十人易断档', mkQueue(50, 0.4, 0.35)],
          ['百人混合1', mkQueue(100, 0.7, 0.2)],
          ['千人混合', mkQueue(1000, 0.6, 0.25)],
          ['两千人全5后交10', '2000\n' + Array(1000).fill(5).join(' ') + ' ' + Array(1000).fill(10).join(' ')],
          ['五千人压力成功', '5000\n' + Array(2500).fill(5).join(' ') + ' ' + Array(1250).fill(10).join(' ') + ' ' + Array(1250).fill(20).join(' ')],
          ['五千人末尾失败', '5000\n' + Array(1000).fill(5).join(' ') + ' ' + Array(2000).fill(10).join(' ') + ' ' + Array(2000).fill(20).join(' ')],
        ],
      }));
    }

    // P4: 贪心：会议室最多安排几场
    {
      const r = makeRng('greedy-coin-d');
      const mk = (n, maxT) => {
        const lines = [String(n)];
        for (let i = 0; i < n; i++) {
          const l = r.int(0, maxT - 1);
          const rr = r.int(l + 1, Math.min(maxT, l + Math.max(2, Math.floor(maxT / 5))));
          lines.push(`${l} ${rr}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'greedy-coin', partNo: 4, grade: 5,
        title: '贪心：会议室最多安排几场',
        desc: '学校只有一个会议室，今天有 `n` 场会议申请，第 `i` 场会议占用半开时间段 `[l_i, r_i)`。如果上一场的结束时间 ≤ 下一场的开始时间（`r_prev <= l_cur`），这两场就可以衔接举办。请输出最多能安排多少场会议。',
        input: '第一行一个整数 `n`。\n接下来 `n` 行，每行两个整数 `l r`，满足 `l < r`。',
        output: '一行一个整数，表示最多能举办的会议场数。',
        range: '1 ≤ n ≤ 1500，0 ≤ l < r ≤ 1000000。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Seg {
    int l, r;
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Seg> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].l >> a[i].r;
    sort(a.begin(), a.end(), [](const Seg& x, const Seg& y) {
        if (x.r != y.r) return x.r < y.r;
        return x.l < y.l;
    });
    int cnt = 0, lastEnd = -1;
    for (int i = 0; i < n; ++i) {
        if (a[i].l >= lastEnd) {
            ++cnt;
            lastEnd = a[i].r;
        }
    }
    cout << cnt << '\\n';
    return 0;
}`,
        hints: [
          '思考按什么顺序挑选会议最划算：按“最早开始”或“最短时长”都不一定最优。',
          '按**结束时间 `r` 从小到大**排序，每次选择最早结束且不与上一场冲突的会议，才能给后面留出最多时间。',
          '注意边界：题目允许 `r_prev == l_cur` 首尾相接，判断条件是 `a[i].l >= lastEnd`。',
        ],
        cases: [
          ['首尾相接3场', '3\n1 3\n3 5\n5 7'],
          ['长会议卡中间', '3\n0 10\n1 2\n2 3'],
          ['全部重叠', '4\n1 5\n2 6\n0 4\n3 7'],
          ['单场会议', '1\n5 10'],
          ['反例压制按时长', '3\n1 5\n4 7\n6 10'],
          ['反例压制按起点', '4\n0 100\n1 2\n3 4\n5 6'],
          ['含零时刻', '4\n0 1\n0 2\n1 3\n2 4'],
          ['完全相同区间', '5\n2 5\n2 5\n2 5\n2 5\n2 5'],
          ['嵌套俄罗斯套娃', '6\n1 20\n2 18\n3 16\n4 14\n5 12\n6 10'],
          ['中等随机1', mk(50, 100)],
          ['中等随机2', mk(120, 500)],
          ['短时段密集', mk(200, 50)],
          ['三百随机大区间', mk(300, 100000)],
          ['长链首尾相接', (() => { const n = 500; return [n, ...Array.from({ length: n }, (_, i) => `${i * 2} ${i * 2 + 2}`)].join('\n'); })()],
          ['五百随机', mk(500, 2000)],
          ['千场稀疏', mk(1000, 1000000)],
          ['千场密集', mk(1000, 500)],
          ['千五最大压力', mk(1500, 100000)],
        ],
      }));
    }

    // P5: 贪心：最少区间覆盖整条走廊
    {
      const r = makeRng('greedy-coin-e');
      const mkCov = (L, n) => {
        const segs = [];
        let cur = 0;
        while (cur < L) {
          const nxt = Math.min(L, cur + r.int(1, Math.max(2, Math.floor(L / 10))));
          segs.push([Math.max(0, cur - r.int(0, 3)), nxt]);
          cur = nxt;
        }
        while (segs.length < n) {
          const l = r.int(0, L - 1);
          segs.push([l, r.int(l + 1, L)]);
        }
        const sh = r.shuffle(segs.slice(0, n));
        return [`${L} ${sh.length}`, ...sh.map(([a, b]) => `${a} ${b}`)].join('\n');
      };
      const mkGap = (L, n) => {
        const gap = Math.floor(L / 2);
        const segs = [];
        for (let i = 0; i < n; i++) {
          if (i % 2 === 0) {
            const l = r.int(0, gap - 2);
            segs.push([l, r.int(l + 1, gap - 1)]);
          } else {
            const l = r.int(gap + 1, L - 1);
            segs.push([l, r.int(l + 1, L)]);
          }
        }
        return [`${L} ${n}`, ...segs.map(([a, b]) => `${a} ${b}`)].join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'greedy-coin', partNo: 5, grade: 5,
        title: '贪心：最少区间覆盖整条走廊',
        desc: '一条长为 `L` 的走廊表示为连续区间 `[0, L]`。现在有 `n` 盏喷水头/灯带，第 `i` 盏能覆盖 `[l_i, r_i]`。请你选出**尽量少**的区间，使它们的并集完整覆盖整个 `[0, L]`；如果无论怎么选都存在漏盖的部分，输出 `-1`。',
        input: '第一行两个整数 `L` 和 `n`。\n接下来 `n` 行，每行两个整数 `l r`（`0 ≤ l ≤ r ≤ L`）。',
        output: '一行一个整数：最少需要选的区间数，或无解时输出 `-1`。',
        range: '1 ≤ L ≤ 1000000，1 ≤ n ≤ 1500，0 ≤ l ≤ r ≤ L。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Seg {
    int l, r;
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int L, n;
    cin >> L >> n;
    vector<Seg> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].l >> a[i].r;
    sort(a.begin(), a.end(), [](const Seg& x, const Seg& y) {
        if (x.l != y.l) return x.l < y.l;
        return x.r > y.r;
    });
    int cur = 0, i = 0, ans = 0;
    while (cur < L) {
        int far = cur;
        while (i < n && a[i].l <= cur) {
            if (a[i].r > far) far = a[i].r;
            ++i;
        }
        if (far == cur) {
            cout << -1 << '\\n';
            return 0;
        }
        cur = far;
        ++ans;
    }
    cout << ans << '\\n';
    return 0;
}`,
        hints: [
          '把所有区间按左端点 `l` 从小到大排序；维护当前已连续覆盖到的最右端 `cur = 0`。',
          '只要 `cur < L`，就在所有满足 `l <= cur` 的区间里，贪心地挑出右端点 `r` **最大**的那个（设为 `far`）。',
          '如果找不到能让 `far > cur` 的区间，说明在 `cur` 处断开了，直接输出 `-1`。',
        ],
        cases: [
          ['两段无缝接力', '10 3\n0 4\n3 10\n1 5'],
          ['中间有缺口', '10 2\n0 4\n5 10'],
          ['单区间盖全长', '100 3\n0 50\n50 100\n0 100'],
          ['起点没覆盖', '10 2\n1 5\n4 10'],
          ['终点没覆盖', '10 2\n0 5\n4 9'],
          ['点区间无效', '5 3\n0 0\n2 2\n5 5'],
          ['长度1单覆盖', '1 1\n0 1'],
          ['长度1失败', '1 2\n0 0\n1 1'],
          ['贪心跳最远', '20 6\n0 5\n0 8\n2 12\n7 10\n10 15\n12 20'],
          ['嵌套干扰项', '10 5\n0 10\n1 9\n2 8\n3 7\n4 6'],
          ['中等覆盖1', mkCov(100, 60)],
          ['中等缺口', mkGap(100, 60)],
          ['千长度随机', mkCov(1000, 150)],
          ['大缺口测试', mkGap(50000, 300)],
          ['十万长度随机', mkCov(100000, 400)],
          ['全覆盖但须200段', (() => { const L = 200; return [`${L} ${L}`, ...Array.from({ length: L }, (_, i) => `${i} ${i + 1}`)].join('\n'); })()],
          ['百万长度稀疏可解', mkCov(1000000, 800)],
          ['百万长度缺口', mkGap(1000000, 800)],
          ['千五段随机可解', mkCov(1000000, 1500)],
          ['千五段无解压力', mkGap(1000000, 1500)],
        ],
      }));
    }
  }

  // =========================================================================
  // 4. recurrence-stairs (Grade 5, 递推)
  // =========================================================================
  {
    // P1: 递推：爬楼梯
    out.push(makeProblem({
      parentSlug: 'recurrence-stairs', partNo: 1, grade: 5,
      title: '递推：爬楼梯',
      desc: '楼梯一共 `n` 级台阶，一次只能跨 `1` 级或者 `2` 级。迈步顺序不同算不同的走法。请问走到第 `n` 级台阶一共有多少种走法？',
      input: '一行一个正整数 `n`。',
      output: '一行一个整数，表示走到第 `n` 级的方案数。',
      range: '1 ≤ n ≤ 50（答案在 `long long` 范围内）。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> f(max(3, n + 1), 0);
    f[1] = 1;
    f[2] = 2;
    for (int i = 3; i <= n; ++i) f[i] = f[i - 1] + f[i - 2];
    cout << f[n] << '\\n';
    return 0;
}`,
      hints: [
        '从最后一步倒推：到达第 `n` 级只能来自第 `n-1` 级（跨 1 级）或第 `n-2` 级（跨 2 级）。',
        '得到递推式 `f[i] = f[i - 1] + f[i - 2]`，初值 `f[1] = 1, f[2] = 2`。',
        '结果增长很快，超过 `n = 45` 就会超出 `int`，务必使用 `long long`。',
      ],
      cases: [
        ['三级楼梯', '3'], ['五级楼梯', '5'], ['一级楼梯', '1'],
        ['二级楼梯', '2'], ['四级楼梯', '4'], ['十级楼梯', '10'],
        ['十五级楼梯', '15'], ['二十级楼梯', '20'], ['三十级楼梯', '30'],
        ['四十级楼梯', '40'], ['四十五级超int', '45'], ['最大五十级', '50'],
      ],
    }));

    // P2: 递推：一次可以迈三级
    out.push(makeProblem({
      parentSlug: 'recurrence-stairs', partNo: 2, grade: 5,
      title: '递推：一次可以迈三级',
      desc: '现在允许一次跨 `1`、`2` 或 `3` 级台阶，迈步顺序不同算不同的走法。请问走到第 `n` 级台阶一共有多少种方案？',
      input: '一行一个正整数 `n`。',
      output: '一行一个整数，表示走完 `n` 级台阶的方案数。',
      range: '1 ≤ n ≤ 45（答案在 `long long` 范围内）。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> f(max(4, n + 1), 0);
    f[1] = 1;
    f[2] = 2;
    f[3] = 4;
    for (int i = 4; i <= n; ++i) f[i] = f[i - 1] + f[i - 2] + f[i - 3];
    cout << f[n] << '\\n';
    return 0;
}`,
      hints: [
        '到达第 `i` 级只能来自 `i-1`、`i-2`、`i-3` 三级之一。',
        '先手算前三个初值：`f[1] = 1`、`f[2] = 2`、`f[3] = 4`。',
        '数组开到至少 `max(4, n + 1)` 防止 `n = 1` 或 `2` 时写 `f[3]` 越界。',
      ],
      cases: [
        ['三级台阶', '3'], ['四级台阶', '4'], ['五级台阶', '5'],
        ['一级边界', '1'], ['二级边界', '2'], ['六级台阶', '6'],
        ['八级台阶', '8'], ['十级台阶', '10'], ['十五级台阶', '15'],
        ['二十级台阶', '20'], ['二十五级', '25'], ['三十级台阶', '30'],
        ['四十级超int', '40'], ['最大四十五级', '45'],
      ],
    }));

    // P3: 递推：绕开损坏台阶的走法数
    {
      const r = makeRng('recurrence-stairs-c');
      const mkBroken = (n, k, avoidLast = true) => {
        const s = new Set();
        let guard = 0;
        while (s.size < k && guard < k * 20 + 50) {
          guard++;
          const x = r.int(1, avoidLast ? n - 1 : n);
          s.add(x);
        }
        const arr = Array.from(s).sort((a, b) => a - b);
        return `${n} ${arr.length}\n${arr.join(' ')}`;
      };
      out.push(makeProblem({
        parentSlug: 'recurrence-stairs', partNo: 3, grade: 5,
        title: '递推：绕开损坏台阶的走法数',
        desc: '楼梯共有 `n` 级，你从第 `0` 级出发，一次跨 `1` 或 `2` 级。其中有 `k` 级台阶已经损坏，**绝对不能踩上去**。请问安全到达第 `n` 级台阶的方案数对 `1000000007` 取模的结果是多少？（若终点本身损坏则无法到达，输出 `0`。）',
        input: '第一行两个整数 `n` 和 `k`。\n若 `k > 0`，第二行 `k` 个互不相同的整数，表示损坏台阶的编号。',
        output: '一行一个整数，表示方案数模 `1000000007`。',
        range: '1 ≤ n ≤ 100000，0 ≤ k ≤ min(n, 500)，损坏编号在 `1..n` 之间。',
        code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<char> bad(n + 1, 0);
    for (int i = 0; i < k; ++i) {
        int x;
        cin >> x;
        bad[x] = 1;
    }
    vector<long long> f(n + 1, 0);
    f[0] = 1;
    for (int i = 1; i <= n; ++i) {
        if (bad[i]) {
            f[i] = 0;
        } else {
            f[i] = f[i - 1];
            if (i >= 2) f[i] = (f[i] + f[i - 2]) % MOD;
        }
    }
    cout << f[n] << '\\n';
    return 0;
}`,
        hints: [
          '设 `f[0] = 1` 表示初始站在地面有 1 种状态，这样可以统一处理第 `1`、`2` 级损坏的情况。',
          '对于第 `i` 级，如果 `bad[i]` 为真，直接令 `f[i] = 0`；否则 `f[i] = (f[i - 1] + f[i - 2]) % MOD`。',
          '别忘了检查相邻两级连续损坏的情况——此时后面所有台阶自然都会被推成 `0`。',
        ],
        cases: [
          ['单级损坏', '5 1\n3'],
          ['相邻两级断裂', '6 2\n3 4'],
          ['无损坏', '6 0'],
          ['第1级损坏', '4 1\n1'],
          ['第1和第2级全坏', '4 2\n1 2'],
          ['终点损坏', '5 1\n5'],
          ['隔一级坏一个', '10 4\n2 4 6 8'],
          ['单级完好', '1 0'],
          ['单级损坏不可达', '1 1\n1'],
          ['中等随机1', mkBroken(50, 8)],
          ['中等随机2', mkBroken(200, 15)],
          ['千级无坏取模', '1000 0'],
          ['千级随机坏点', mkBroken(1000, 30)],
          ['万级随机坏点', mkBroken(10000, 100)],
          ['十万无坏取模', '100000 0'],
          ['十万随机压力', mkBroken(100000, 400)],
        ],
      }));
    }

    // P4: 递推：环形涂色方案数
    out.push(makeProblem({
      parentSlug: 'recurrence-stairs', partNo: 4, grade: 5,
      title: '递推：环形涂色方案数',
      desc: '把 `n` 块扇形木板围成一个**圆环**，有 `k` 种颜色可以给每块木板涂色。要求**任意两块相邻的木板颜色不能相同**（包括第 `n` 块和第 `1` 块）。请问一共有多少种合法的涂色方案？结果对 `1000000007` 取模。',
      input: '一行两个正整数 `n` 和 `k`。',
      output: '一行一个整数，表示合法涂色方案数模 `1000000007`。',
      range: '1 ≤ n ≤ 100000，1 ≤ k ≤ 100000。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    cin >> n >> k;
    if (n == 1) {
        cout << (k % MOD) << '\\n';
        return 0;
    }
    if (n == 2) {
        cout << (k * (k - 1) % MOD) << '\\n';
        return 0;
    }
    long long same = 0;          // 第 i 块与第 1 块同色
    long long diff = k * (k - 1) % MOD; // 第 i 块与第 1 块异色 (i=2)
    for (int i = 3; i <= n; ++i) {
        long long nSame = diff;
        long long nDiff = (same * (k - 1) % MOD + diff * (k - 2) % MOD) % MOD;
        same = nSame;
        diff = nDiff;
    }
    cout << diff << '\\n';
    return 0;
}`,
      hints: [
        '环形问题的关键在于第 `n` 块还要和第 `1` 块不同色，所以记录两种状态：`same[i]`（第 `i` 块与第 `1` 块同色）和 `diff[i]`（异色）。',
        '从第 `i-1` 块推到第 `i` 块：想要与第 `1` 块同色，上一块必须异色（`same = oldDiff`）；想要与第 `1` 块异色，若上一块同色有 `k-1` 种选法，若异色有 `k-2` 种选法。',
        '特判 `n == 1` 输出 `k`，`n == 2` 输出 `k*(k-1)`，以及 `k == 1` 且 `n >= 2` 时答案应为 `0`（注意 `k-2` 不能变成负数，只在 `n >= 3` 且 `k >= 2` 时循环，或 `k==1` 特判返回 0）。',
      ],
      cases: [
        ['三格三色', '3 3'],
        ['四格二色', '4 2'],
        ['三格二色无解', '3 2'],
        ['单格五色', '1 5'],
        ['双格一色无解', '2 1'],
        ['双格三色', '2 3'],
        ['五格一色无解', '5 1'],
        ['五格二色无解', '5 2'],
        ['五格三色', '5 3'],
        ['十格四色', '10 4'],
        ['二十格二色', '20 2'],
        ['一百格十色', '100 10'],
        ['千格三色', '1000 3'],
        ['五千格千色', '5000 1000'],
        ['万格二色', '10000 2'],
        ['万格万色', '10000 10000'],
        ['十万格三色', '100000 3'],
        ['十万格十万色', '100000 100000'],
      ],
    }));
    // Fix k==1 & n>=3 negative mod guard in P4 code cleanly!
    out[out.length - 1].referenceCode = `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long k;
    cin >> n >> k;
    if (n == 1) {
        cout << (k % MOD) << '\\n';
        return 0;
    }
    if (k == 1) {
        cout << 0 << '\\n';
        return 0;
    }
    if (n == 2) {
        cout << (k * (k - 1) % MOD) << '\\n';
        return 0;
    }
    long long same = 0;
    long long diff = k * (k - 1) % MOD;
    for (int i = 3; i <= n; ++i) {
        long long nSame = diff;
        long long nDiff = (same * (k - 1) % MOD + diff * ((k - 2) % MOD) % MOD) % MOD;
        same = nSame;
        diff = nDiff;
    }
    cout << diff << '\\n';
    return 0;
}
`;

    // P5: 递推：骨牌铺满 3×n 地板
    out.push(makeProblem({
      parentSlug: 'recurrence-stairs', partNo: 5, grade: 5,
      title: '递推：骨牌铺满 3×n 地板',
      desc: '有一块 `3` 行 `n` 列的矩形地板，要用无限多个 `1 × 2` 的骨牌完全铺满（骨牌可以横放或竖放，不能重叠或伸出边界）。请输出铺满方案数对 `1000000007` 取模的结果。',
      input: '一行一个非负整数 `n`。',
      output: '一行一个整数，表示方案数模 `1000000007`。',
      range: '0 ≤ n ≤ 100000。',
      code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    if (n % 2 == 1) {
        cout << 0 << '\\n';
        return 0;
    }
    if (n == 0) {
        cout << 1 << '\\n';
        return 0;
    }
    if (n == 2) {
        cout << 3 << '\\n';
        return 0;
    }
    long long f0 = 1, f2 = 3;
    for (int i = 4; i <= n; i += 2) {
        long long f4 = (4 * f2 % MOD - f0 + MOD) % MOD;
        f0 = f2;
        f2 = f4;
    }
    cout << f2 << '\\n';
    return 0;
}`,
      hints: [
        '总格子数是 `3n`，每块骨牌占 `2` 格，所以当 `n` 为奇数时一定无解，输出 `0`。',
        '设 `f[n]` 为铺满 `3×n` 的方案数，`g[n]` 为铺满 `3×n` 但右侧少一角（`2` 格凸出/缺 `1` 格）的方案数，可得 `f[n] = 3*f[n-2] + 2*g[n-2]`、`g[n] = f[n-2] + g[n-2]`。',
        '消去 `g` 后得到简洁递推：`f[n] = 4 * f[n-2] - f[n-4]`，减法取模时别忘了先 `+ MOD`。',
      ],
      cases: [
        ['n=2有3种', '2'], ['n=4有11种', '4'], ['奇数无解', '3'], ['零列1种', '0'],
        ['n=1无解', '1'], ['n=5无解', '5'], ['n=6', '6'], ['n=8', '8'],
        ['n=10', '10'], ['n=12', '12'], ['n=20', '20'], ['n=30', '30'],
        ['n=50', '50'], ['n=99奇数', '99'], ['n=100', '100'], ['n=500', '500'],
        ['n=1000', '1000'], ['n=10000', '10000'], ['n=99999奇数', '99999'], ['n=100000压力', '100000'],
      ],
    }));
  }

  // =========================================================================
  // 5. linked-list (Grade 5, 链表)
  // =========================================================================
  {
    const mkArr = (r, n, lo, hi) => `${n}\n${r.arr(n, lo, hi).join(' ')}`;

    // P1: 链表：反转单链表
    {
      const r = makeRng('linked-list');
      out.push(makeProblem({
        parentSlug: 'linked-list', partNo: 1, grade: 5,
        title: '链表：反转单链表',
        desc: '读入 `n` 个整数，按输入顺序建造成一条**单链表**，然后把整条链表的 `next` 指针原地反转，最后从新的头节点出发依次输出每个节点的值。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个整数，表示链表节点的值。',
        output: '一行 `n` 个整数，表示反转后的链表序列，空格隔开。',
        range: '1 ≤ n ≤ 1500，|每个数| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* p) : val(v), next(p) {}
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    Node* head = nullptr;
    Node* tail = nullptr;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        Node* p = new Node(x, nullptr);
        if (!head) head = tail = p;
        else { tail->next = p; tail = p; }
    }
    Node* prev = nullptr;
    Node* cur = head;
    while (cur) {
        Node* nxt = cur->next;
        cur->next = prev;
        prev = cur;
        cur = nxt;
    }
    for (Node* p = prev; p; p = p->next) {
        if (p != prev) cout << ' ';
        cout << p->val;
    }
    cout << '\\n';
    return 0;
}`,
        hints: [
          '用三个指针 `prev = nullptr`、`cur = head`、`nxt` 配合反转链表。',
          '修改 `cur->next = prev` 之前，必须先把原后继保存到 `nxt = cur->next`，否则后面节点会丢失。',
          '循环结束时 `cur` 为空，新的链表头是 `prev`。',
        ],
        cases: [
          ['五个数反转', '5\n1 2 3 4 5'],
          ['含负数与零', '4\n-10 0 7 -3'],
          ['单节点不变', '1\n42'],
          ['双节点交换', '2\n9 3'],
          ['全相同元素', '6\n5 5 5 5 5 5'],
          ['回文序列', '5\n1 2 3 2 1'],
          ['极值混合', '4\n-1000000 1000000 0 -1'],
          ['随机20个', mkArr(r, 20, -100, 100)],
          ['随机100个', mkArr(r, 100, -10000, 10000)],
          ['随机500个', mkArr(r, 500, -100000, 100000)],
          ['递减千项', `${1000}\n${Array.from({ length: 1000 }, (_, i) => 1000 - i).join(' ')}`],
          ['千五压力', mkArr(r, 1500, -1000000, 1000000)],
        ],
      }));
    }

    // P2: 链表：正中间那个节点
    {
      const r = makeRng('linked-list-b');
      out.push(makeProblem({
        parentSlug: 'linked-list', partNo: 2, grade: 5,
        title: '链表：正中间那个节点',
        desc: '读入 `n` 个整数建成单链表，使用快慢指针找出链表**正中间**的节点值：奇数个节点取正中间那个；偶数个节点取**偏左**的中间节点（即第 `⌊(n-1)/2⌋` 个，从 `0` 开始计数）。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个整数。',
        output: '一行一个整数，表示中间节点的值。',
        range: '1 ≤ n ≤ 1500，|每个数| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* p) : val(v), next(p) {}
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    Node* head = nullptr;
    Node* tail = nullptr;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        Node* p = new Node(x, nullptr);
        if (!head) head = tail = p;
        else { tail->next = p; tail = p; }
    }
    Node* slow = head;
    Node* fast = head;
    while (fast->next && fast->next->next) {
        slow = slow->next;
        fast = fast->next->next;
    }
    cout << slow->val << '\\n';
    return 0;
}`,
        hints: [
          '同时让 `slow` 和 `fast` 从 `head` 出发，`slow` 每次走 1 步，`fast` 每次走 2 步。',
          '想要偶数长度时停在**偏左**中间点，循环条件应写成 `while (fast->next && fast->next->next)`。',
          '注意短路顺序：先判断 `fast->next` 非空，再访问 `fast->next->next`。',
        ],
        cases: [
          ['奇数五个', '5\n10 20 30 40 50'],
          ['偶数四个取偏左', '4\n10 20 30 40'],
          ['单个节点', '1\n99'],
          ['双节点取第一个', '2\n7 8'],
          ['三节点取中间', '3\n-5 0 5'],
          ['六节点取第三', '6\n1 2 3 4 5 6'],
          ['含负极值', '5\n-9 -8 -1000000 8 9'],
          ['全相等', '7\n4 4 4 4 4 4 4'],
          ['随机奇数51', mkArr(r, 51, -100, 100)],
          ['随机偶数50', mkArr(r, 50, -100, 100)],
          ['随机200', mkArr(r, 200, -10000, 10000)],
          ['随机777', mkArr(r, 777, -100000, 100000)],
          ['偶数千四', mkArr(r, 1400, -1000000, 1000000)],
          ['奇数千五', mkArr(r, 1499, -1000000, 1000000)],
        ],
      }));
    }

    // P3: 链表：合并两条有序单链表
    {
      const r = makeRng('linked-list-c');
      const mkPair = (n, m, lo, hi) => {
        const a = r.sortedArr(n, lo, hi);
        const b = r.sortedArr(m, lo, hi);
        return `${n} ${m}\n${n ? a.join(' ') : ''}\n${m ? b.join(' ') : ''}`.replace(/\n+$/, '');
      };
      out.push(makeProblem({
        parentSlug: 'linked-list', partNo: 3, grade: 5,
        title: '链表：合并两条有序单链表',
        desc: '给出两条已经按**非递减**顺序排好序的单链表（可能为空），请使用指针归并把它们拼接成一条仍然非递减的单链表并输出。要求时间复杂度 `O(n + m)`，不要重新排序。',
        input: '第一行两个整数 `n` 和 `m`。\n若 `n > 0`，第二行 `n` 个非递减整数。\n若 `m > 0`，下一行 `m` 个非递减整数。',
        output: '一行 `n + m` 个整数，表示合并后的有序链表，空格隔开。',
        range: '0 ≤ n, m ≤ 800，1 ≤ n + m ≤ 1600，|每个数| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* p) : val(v), next(p) {}
};

Node* readList(int n) {
    Node dummy(0, nullptr);
    Node* tail = &dummy;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        tail->next = new Node(x, nullptr);
        tail = tail->next;
    }
    return dummy.next;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    Node* a = readList(n);
    Node* b = readList(m);
    Node dummy(0, nullptr);
    Node* tail = &dummy;
    while (a && b) {
        if (a->val <= b->val) {
            tail->next = a;
            a = a->next;
        } else {
            tail->next = b;
            b = b->next;
        }
        tail = tail->next;
    }
    tail->next = a ? a : b;
    bool first = true;
    for (Node* p = dummy.next; p; p = p->next) {
        if (!first) cout << ' ';
        first = false;
        cout << p->val;
    }
    cout << '\\n';
    return 0;
}`,
        hints: [
          '引入一个“哑节点” `Node dummy(0, nullptr)`，用 `tail` 指向结果链表的末尾，可以免去处理头节点特判。',
          '当 `a` 和 `b` 都不为空时，比较 `a->val` 和 `b->val`，把较小的那个直接接到 `tail->next` 并前移指针。',
          '其中一条走空后，只需 `tail->next = a ? a : b` 一次把剩余部分整段挂上即可。',
        ],
        cases: [
          ['交错有序', '3 3\n1 3 5\n2 4 6'],
          ['第一条为空', '0 3\n2 5 8'],
          ['含重复值', '4 3\n1 2 2 5\n2 3 5'],
          ['第二条为空', '3 0\n-3 0 4'],
          ['整体 disjoint', '3 3\n1 2 3\n10 20 30'],
          ['反序 disjoint', '3 3\n10 20 30\n1 2 3'],
          ['全是负数', '3 4\n-10 -5 -1\n-8 -6 -5 -2'],
          ['全相同元素', '4 4\n7 7 7 7\n7 7 7 7'],
          ['长配短', mkPair(50, 3, -100, 100)],
          ['短配长', mkPair(4, 60, -100, 100)],
          ['中等随机1', mkPair(100, 100, -1000, 1000)],
          ['中等随机2', mkPair(200, 150, -50000, 50000)],
          ['重值密集', mkPair(300, 300, -5, 5)],
          ['五百加五百', mkPair(500, 500, -1000000, 1000000)],
          ['八百配零', mkPair(800, 0, -1000000, 1000000)],
          ['双八百满限', mkPair(800, 800, -1000000, 1000000)],
        ],
      }));
    }

    // P4: 链表：按区间反转单链表
    {
      const r = makeRng('linked-list-d');
      const mk = (n, l, rr) => `${n} ${l} ${rr}\n${r.arr(n, -100000, 100000).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'linked-list', partNo: 4, grade: 5,
        title: '链表：按区间反转单链表',
        desc: '给定一条包含 `n` 个节点的单链表以及区间 `[l, r]`（编号从 `1` 开始），请你**只反转**第 `l` 个节点到第 `r` 个节点之间的这一段，链表其余部分顺序保持不变，最后输出整条链表。',
        input: '第一行三个整数 `n l r`。\n第二行 `n` 个整数，表示链表节点的值。',
        output: '一行 `n` 个整数，表示局部反转后的链表，空格隔开。',
        range: '1 ≤ l ≤ r ≤ n ≤ 1500，|每个数| ≤ 10^5。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* p) : val(v), next(p) {}
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, l, r;
    cin >> n >> l >> r;
    Node dummy(0, nullptr);
    Node* tail = &dummy;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        tail->next = new Node(x, nullptr);
        tail = tail->next;
    }
    Node* pre = &dummy;
    for (int i = 1; i < l; ++i) pre = pre->next;
    Node* cur = pre->next;
    for (int i = 0; i < r - l; ++i) {
        Node* move = cur->next;
        cur->next = move->next;
        move->next = pre->next;
        pre->next = move;
    }
    bool first = true;
    for (Node* p = dummy.next; p; p = p->next) {
        if (!first) cout << ' ';
        first = false;
        cout << p->val;
    }
    cout << '\\n';
    return 0;
}`,
        hints: [
          '使用哑节点 `dummy` 指向原表头，即使 `l == 1`（要反转头节点）也不需要特殊判断。',
          '先走 `l - 1` 步让 `pre` 停在区间左端的前一个节点，`cur` 固定为原第 `l` 个节点。',
          '做 `r - l` 次“头插法”：每次把 `cur->next` 摘下来插到 `pre` 后面，区间就自然原地倒序了。',
        ],
        cases: [
          ['反转中间段', '5 2 4\n1 2 3 4 5'],
          ['从表头开始反转', '5 1 3\n10 20 30 40 50'],
          ['反转到表尾', '5 3 5\n1 2 3 4 5'],
          ['区间长度为1', '4 2 2\n9 8 7 6'],
          ['单节点', '1 1 1\n42'],
          ['反转整条链表', '6 1 6\n1 2 3 4 5 6'],
          ['双节点全反转', '2 1 2\n7 3'],
          ['双节点不反转', '2 2 2\n7 3'],
          ['含负数反转', '6 2 5\n-1 -2 0 3 -4 5'],
          ['前两节点', '5 1 2\n11 22 33 44 55'],
          ['后两节点', '5 4 5\n11 22 33 44 55'],
          ['中等局部', mk(50, 10, 40)],
          ['中等全翻', mk(100, 1, 100)],
          ['偏左反转', mk(300, 1, 180)],
          ['偏右反转', mk(300, 120, 300)],
          ['千节点中段', mk(1000, 250, 750)],
          ['千五全反转', mk(1500, 1, 1500)],
          ['千五局部压力', mk(1500, 333, 1234)],
        ],
      }));
    }

    // P5: 链表：每 k 个节点一组翻转
    {
      const r = makeRng('linked-list-e');
      const mk = (n, k) => `${n} ${k}\n${r.arr(n, -100000, 100000).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'linked-list', partNo: 5, grade: 5,
        title: '链表：每 k 个节点一组翻转',
        desc: '给定一条包含 `n` 个节点的单链表和一个正整数 `k`。请你每 `k` 个节点为一组进行翻转；如果最后一组节点总数**不足 `k` 个**，则这一组保持原有顺序不动。最后输出修改后的链表。',
        input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个整数，表示链表节点的值。',
        output: '一行 `n` 个整数，表示分组翻转后的链表，空格隔开。',
        range: '1 ≤ n ≤ 1500，1 ≤ k ≤ n，|每个数| ≤ 10^5。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int val;
    Node* next;
    Node(int v, Node* p) : val(v), next(p) {}
};

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    Node dummy(0, nullptr);
    Node* tail = &dummy;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        tail->next = new Node(x, nullptr);
        tail = tail->next;
    }
    Node* groupPrev = &dummy;
    while (true) {
        Node* kth = groupPrev;
        for (int i = 0; i < k && kth; ++i) kth = kth->next;
        if (!kth) break;
        Node* groupNext = kth->next;
        Node* prev = groupNext;
        Node* cur = groupPrev->next;
        while (cur != groupNext) {
            Node* nxt = cur->next;
            cur->next = prev;
            prev = cur;
            cur = nxt;
        }
        Node* oldHead = groupPrev->next;
        groupPrev->next = kth;
        groupPrev = oldHead;
    }
    bool first = true;
    for (Node* p = dummy.next; p; p = p->next) {
        if (!first) cout << ' ';
        first = false;
        cout << p->val;
    }
    cout << '\\n';
    return 0;
}`,
        hints: [
          '维护每组之前的前驱节点 `groupPrev`（初始为 `dummy`）。每次先往后探测 `k` 步找到 `kth`；如果中途变空说明不足 `k` 个，直接结束。',
          '记录下一组的起点 `groupNext = kth->next`，然后像反转整条链表一样把 `[groupPrev->next, kth]` 反转，只是 `prev` 初始设为 `groupNext` 这样自然接好了尾巴。',
          '反转后原本的组头 `oldHead` 变成了组尾，接上 `groupPrev->next = kth`，再把 `groupPrev = oldHead` 准备处理下一组。',
        ],
        cases: [
          ['余数不足保留', '5 2\n1 2 3 4 5'],
          ['正好整除', '6 3\n1 2 3 4 5 6'],
          ['k等于1不变', '4 1\n9 8 7 6'],
          ['k等于n全反转', '5 5\n1 2 3 4 5'],
          ['单节点', '1 1\n77'],
          ['余2不翻', '5 3\n1 2 3 4 5'],
          ['两组整除', '4 2\n10 20 30 40'],
          ['余k-1保留', '7 4\n1 2 3 4 5 6 7'],
          ['含负数', '8 3\n-1 2 -3 4 -5 6 -7 8'],
          ['k=2长偶', mk(40, 2)],
          ['k=2长奇', mk(41, 2)],
          ['k=7随机', mk(100, 7)],
          ['k=10整除', mk(200, 10)],
          ['k=13余数', mk(250, 13)],
          ['k=1全保留', mk(300, 1)],
          ['k=300全翻', mk(300, 300)],
          ['千节点k=17', mk(1000, 17)],
          ['千五节点k=1', mk(1500, 1)],
          ['千五节点k=1500', mk(1500, 1500)],
          ['千五节点k=29', mk(1500, 29)],
        ],
      }));
    }
  }

  // =========================================================================
  // 6. heap-priority (Grade 5, 优先队列)
  // =========================================================================
  {
    const mkArr = (r, n, lo, hi) => `${n}\n${r.arr(n, lo, hi).join(' ')}`;

    // P1: 优先队列：合并果子
    {
      const r = makeRng('heap-priority');
      out.push(makeProblem({
        parentSlug: 'heap-priority', partNo: 1, grade: 5,
        title: '优先队列：合并果子',
        desc: '果园里有 `n` 堆果子。每次可以把任意两堆合并成一堆，消耗的体力等于这两堆重量之和。新合成的堆继续参与合并，直到只剩一堆。请计算最小的总消耗体力。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个正整数，表示每堆果子的重量。',
        output: '一行一个整数，表示合并成一堆所需的最小总体力。',
        range: '1 ≤ n ≤ 1500，1 ≤ 每堆重量 ≤ 100000（用 `long long`）。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    priority_queue<long long, vector<long long>, greater<long long>> pq;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        pq.push(x);
    }
    long long ans = 0;
    while (pq.size() > 1) {
        long long a = pq.top(); pq.pop();
        long long b = pq.top(); pq.pop();
        ans += a + b;
        pq.push(a + b);
    }
    cout << ans << '\\n';
    return 0;
}`,
        hints: [
          '越早合并的果子会在后面的合并里被重复算很多次，所以每次必须贪心挑**最轻的两堆**。',
          '使用小顶堆：`priority_queue<long long, vector<long long>, greater<long long>>`。',
          '注意 `n = 1` 时不用合并，直接输出 `0`；累加结果记得用 `long long`。',
        ],
        cases: [
          ['三堆经典', '3\n1 2 9'],
          ['四堆等重', '4\n5 5 5 5'],
          ['只有一堆', '1\n100'],
          ['只有两堆', '2\n7 13'],
          ['五堆递增', '5\n1 2 3 4 5'],
          ['五堆逆序', '5\n50 40 30 20 10'],
          ['悬殊重量', '6\n1 1 1 1 1 10000'],
          ['二十堆随机', mkArr(r, 20, 1, 100)],
          ['百堆全大值', mkArr(r, 100, 90000, 100000)],
          ['五百堆随机', mkArr(r, 500, 1, 50000)],
          ['千堆满权压力', mkArr(r, 1000, 1, 100000)],
          ['千五满权压力', mkArr(r, 1500, 50000, 100000)],
        ],
      }));
    }

    // P2: 优先队列：最累的那一次合并
    {
      const r = makeRng('heap-priority-b');
      out.push(makeProblem({
        parentSlug: 'heap-priority', partNo: 2, grade: 5,
        title: '优先队列：最累的那一次合并',
        desc: '沿用“每次挑最轻的两堆合并”的策略，把 `n` 堆果子合成一堆。这一题不求总体力，而是问所有合并操作中**单次消耗最大**的那一次花了多少体力（`n = 1` 时输出 `0`）。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个正整数。',
        output: '一行一个整数，表示单次合并的最大代价。',
        range: '1 ≤ n ≤ 1500，1 ≤ 每堆重量 ≤ 100000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    priority_queue<long long, vector<long long>, greater<long long>> pq;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        pq.push(x);
    }
    long long mx = 0;
    while (pq.size() > 1) {
        long long a = pq.top(); pq.pop();
        long long b = pq.top(); pq.pop();
        if (a + b > mx) mx = a + b;
        pq.push(a + b);
    }
    cout << mx << '\\n';
    return 0;
}`,
        hints: [
          '所有重量都是正数，每次合并得到的和只会越来越大，实际上最后一次合并往往就是最大的。',
          '不过直接用小顶堆模拟并在每次取出 `a + b` 后更新 `mx = max(mx, a + b)` 最稳妥。',
          '特判 `n = 1` 时循环不执行，`mx` 保持初值 `0`。',
        ],
        cases: [
          ['三堆果子', '3\n1 2 9'],
          ['只有一堆', '1\n99'],
          ['四堆小重', '4\n2 3 4 5'],
          ['两堆大数', '2\n100000 100000'],
          ['全1八堆', '8\n1 1 1 1 1 1 1 1'],
          ['极轻配极重', '5\n1 1 1 1 100000'],
          ['等差10堆', '10\n1 2 3 4 5 6 7 8 9 10'],
          ['随机30堆', mkArr(r, 30, 1, 500)],
          ['随机100堆', mkArr(r, 100, 1, 10000)],
          ['五百全等', `${500}\n${Array(500).fill(100000).join(' ')}`],
          ['五百随机', mkArr(r, 500, 1, 100000)],
          ['千堆递增', `${1000}\n${Array.from({ length: 1000 }, (_, i) => i + 1).join(' ')}`],
          ['千堆随机', mkArr(r, 1000, 10000, 100000)],
          ['千五满限', mkArr(r, 1500, 80000, 100000)],
        ],
      }));
    }

    // P3: 优先队列：两块石头对撞
    {
      const r = makeRng('heap-priority-c');
      out.push(makeProblem({
        parentSlug: 'heap-priority', partNo: 3, grade: 5,
        title: '优先队列：两块石头对撞',
        desc: '桌上有 `n` 块石头，每块有一个非负重量。每次取出**最重的两块** `x` 和 `y`（`x ≥ y`），把它们一起拿走，再放回一块重量为 `x - y` 的新石头（即使差为 `0` 也放回去）。重复直到桌上只剩最后一块石头，输出它的重量。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个整数，表示石头重量。',
        output: '一行一个整数，表示最后剩下的石头重量。',
        range: '1 ≤ n ≤ 1500，0 ≤ 每块重量 ≤ 1000000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    priority_queue<long long> pq;
    for (int i = 0; i < n; ++i) {
        long long x;
        cin >> x;
        pq.push(x);
    }
    while (pq.size() > 1) {
        long long x = pq.top(); pq.pop();
        long long y = pq.top(); pq.pop();
        pq.push(x - y);
    }
    cout << pq.top() << '\\n';
    return 0;
}`,
        hints: [
          'C++ 的 `priority_queue<long long>` 默认就是大顶堆，每次 `top()` 取出的都是最重石头。',
          '只要堆里元素个数 `> 1`，就连续弹出 `x` 和 `y`，再把 `x - y` 压回堆中。',
          '最后当 `pq.size() == 1` 时，`pq.top()` 就是答案；即使全是等重石头也会留下一块 `0`。',
        ],
        cases: [
          ['经典六块', '6\n2 7 4 1 8 1'],
          ['两块等重归零', '2\n10 10'],
          ['单块石头', '1\n42'],
          ['全为零', '5\n0 0 0 0 0'],
          ['三块等重', '3\n7 7 7'],
          ['一块巨石压顶', '5\n1 2 3 4 100'],
          ['偶数个大数', '4\n1000000 1000000 999999 999999'],
          ['二倍递增', '6\n1 2 4 8 16 32'],
          ['随机20块', mkArr(r, 20, 1, 100)],
          ['随机100块', mkArr(r, 100, 1, 10000)],
          ['五百随机', mkArr(r, 500, 0, 100000)],
          ['千块全同', `${1000}\n${Array(1000).fill(54321).join(' ')}`],
          ['千块奇偶混合', mkArr(r, 1000, 1, 1000000)],
          ['千二随机', mkArr(r, 1200, 1000, 999999)],
          ['千五全奇', mkArr(r, 1500, 1, 999999)],
          ['千五满限', mkArr(r, 1500, 500000, 1000000)],
        ],
      }));
    }

    // P4: 优先队列：动态数据流第 k 小
    {
      const r = makeRng('heap-priority-d');
      const mkOps = (q, k, lo, hi, qProb = 0.4) => {
        const lines = [`${q} ${k}`];
        for (let i = 0; i < q; i++) {
          if (i < 2 || r.bool(1 - qProb)) lines.push(`1 ${r.int(lo, hi)}`);
          else lines.push('2');
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'heap-priority', partNo: 4, grade: 5,
        title: '优先队列：动态数据流第 k 小',
        desc: '给定整数 `k`，接下来按顺序处理 `q` 次操作：\n\n- `1 x`：往集合里加入一个整数 `x`（允许重复）。\n- `2`：查询当前集合里**第 `k` 小**的数（从小到大排序后的第 `k` 个）；如果当前元素个数不足 `k`，输出 `-1`。',
        input: '第一行两个整数 `q` 和 `k`。\n接下来 `q` 行，每行为 `1 x` 或 `2`。',
        output: '每次 `2` 操作输出一行一个整数表示答案（保证至少有一次查询）。',
        range: '1 ≤ q ≤ 1500，1 ≤ k ≤ q，|x| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int q, k;
    cin >> q >> k;
    priority_queue<int> pq; // 大顶堆，仅保留最小的 k 个数
    for (int i = 0; i < q; ++i) {
        int op;
        cin >> op;
        if (op == 1) {
            int x;
            cin >> x;
            if ((int)pq.size() < k) {
                pq.push(x);
            } else if (x < pq.top()) {
                pq.pop();
                pq.push(x);
            }
        } else {
            if ((int)pq.size() < k) cout << -1 << '\\n';
            else cout << pq.top() << '\\n';
        }
    }
    return 0;
}`,
        hints: [
          '求“第 `k` 小”不需要把所有数都留下来排序，只需要维护一个**大小不超过 `k` 的大顶堆**。',
          '大顶堆始终保存目前为止最小的 `k` 个数，那么堆顶正好是这 `k` 个数里最大的——也就是整体的第 `k` 小！',
          '插入新数 `x` 时，若堆未满直接压入；若堆已满且 `x < pq.top()`，弹出堆顶再压入 `x`。',
        ],
        cases: [
          ['基础第2小', '6 2\n1 5\n2\n1 3\n2\n1 1\n2'],
          ['重复值第2小', '5 2\n1 4\n1 4\n2\n1 2\n2'],
          ['k=1动态最小值', '6 1\n2\n1 10\n2\n1 3\n1 7\n2'],
          ['查询时一直不足', '4 5\n1 1\n2\n1 2\n2'],
          ['负数混合', '7 3\n1 -1\n1 -5\n1 0\n2\n1 -10\n2\n1 -3'],
          ['单调递减插入', '8 3\n1 8\n1 7\n1 6\n2\n1 5\n2\n1 4\n2'],
          ['单调递增插入', '8 2\n1 1\n1 2\n2\n1 3\n1 4\n2\n1 5\n2'],
          ['全相等元素', '6 3\n1 9\n1 9\n1 9\n2\n1 9\n2'],
          ['k较大边界', '6 4\n1 10\n1 20\n1 30\n1 40\n2\n1 5'],
          ['中等随机k=5', mkOps(80, 5, -100, 100, 0.35)],
          ['中等随机k=20', mkOps(120, 20, -1000, 1000, 0.3)],
          ['重复极多', mkOps(200, 10, 1, 5, 0.4)],
          ['高频查询k=1', mkOps(500, 1, -10000, 10000, 0.5)],
          ['大值k=50', mkOps(500, 50, -1000000, 1000000, 0.35)],
          ['千操作k=100', mkOps(1000, 100, -100000, 100000, 0.3)],
          ['千五操作k=1', mkOps(1500, 1, -1000000, 1000000, 0.4)],
          ['千五操作k=200', mkOps(1500, 200, -1000000, 1000000, 0.35)],
          ['千五逆序插满', (() => { const l = ['1500 30']; for (let i = 0; i < 1000; i++) l.push(`1 ${1000 - i}`); for (let i = 0; i < 500; i++) l.push('2'); return l.join('\n'); })()],
        ],
      }));
    }

    // P5: 优先队列：动态数据流中位数
    {
      const r = makeRng('heap-priority-e');
      const mkStream = (n, lo, hi) => `${n}\n${r.arr(n, lo, hi).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'heap-priority', partNo: 5, grade: 5,
        title: '优先队列：动态数据流中位数',
        desc: '按顺序读入 `n` 个整数，每读入一个数，就请维护当前已经读入的所有数的**下中位数**（若有 `m` 个数，从小到大排序后第 `⌈m/2⌉` 个数，即偶数个时取偏左中间那个）。\n\n为便于评测大输入，输出所有时刻的下中位数之和（可能为负数，使用 `long long`）。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个整数。',
        output: '一行一个整数，表示每个前缀的下中位数累加之和。',
        range: '1 ≤ n ≤ 1800，|每个数| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    priority_queue<int> leftMax; // 较小的那一半（size == rightMin.size() 或 +1）
    priority_queue<int, vector<int>, greater<int>> rightMin; // 较大的那一半
    long long sum = 0;
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        if (leftMax.empty() || x <= leftMax.top()) leftMax.push(x);
        else rightMin.push(x);
        if (leftMax.size() > rightMin.size() + 1) {
            rightMin.push(leftMax.top());
            leftMax.pop();
        } else if (rightMin.size() > leftMax.size()) {
            leftMax.push(rightMin.top());
            rightMin.pop();
        }
        sum += leftMax.top();
    }
    cout << sum << '\\n';
    return 0;
}`,
        hints: [
          '经典对顶堆：用大顶堆 `leftMax` 存较小的一半数，用小顶堆 `rightMin` 存较大的一半数。',
          '始终维持平衡：`leftMax.size() == rightMin.size()` 或 `leftMax.size() == rightMin.size() + 1`。',
          '每次插入并调整平衡后，`leftMax.top()` 恰好就是当前前缀的下中位数，累加即可。',
        ],
        cases: [
          ['递增三数', '3\n1 2 3'],
          ['乱序四数', '4\n5 1 4 2'],
          ['单个数', '1\n-7'],
          ['含负数乱序', '5\n-10 3 -2 8 0'],
          ['双数取小', '2\n100 -100'],
          ['严格递减', '6\n6 5 4 3 2 1'],
          ['全相等', '7\n42 42 42 42 42 42 42'],
          ['交替极值', '8\n-1000000 1000000 -1000000 1000000 -1000000 1000000 -1000000 1000000'],
          ['随机20', mkStream(20, -50, 50)],
          ['随机50负数', mkStream(50, -1000, -1)],
          ['重复密集100', mkStream(100, -3, 3)],
          ['随机200', mkStream(200, -10000, 10000)],
          ['升序500', `500\n${Array.from({ length: 500 }, (_, i) => i * 2).join(' ')}`],
          ['降序500', `500\n${Array.from({ length: 500 }, (_, i) => 1000 - i * 2).join(' ')}`],
          ['锯齿序列600', `600\n${Array.from({ length: 600 }, (_, i) => (i % 2 === 0 ? i : -i)).join(' ')}`],
          ['千数随机', mkStream(1000, -100000, 100000)],
          ['千二极值随机', mkStream(1200, -1000000, 1000000)],
          ['千五负数压力', mkStream(1500, -1000000, 0)],
          ['千五正数压力', mkStream(1500, 0, 1000000)],
          ['千八最大压力', mkStream(1800, -1000000, 1000000)],
        ],
      }));
    }
  }
}

function addLevel7_12(out) {
  // =========================================================================
  // 7. diff-range (Grade 5, 差分)
  // =========================================================================
  {
    const mkOps = (r, n, m, vLo, vHi) => {
      const lines = [`${n} ${m}`];
      for (let i = 0; i < m; i++) {
        let l = r.int(1, n), rr = r.int(1, n);
        if (l > rr) { const t = l; l = rr; rr = t; }
        lines.push(`${l} ${rr} ${r.int(vLo, vHi)}`);
      }
      return lines.join('\n');
    };

    // P1: 差分：一整段一起加
    {
      const r = makeRng('diff-range');
      out.push(makeProblem({
        parentSlug: 'diff-range', partNo: 1, grade: 5,
        title: '差分：一整段一起加',
        desc: '黑板上有 `n` 个格子（编号 `1` 到 `n`），初始全部为 `0`。接下来做 `m` 次操作，每次把区间 `[l, r]` 里的每个格子都加上 `v`（`v` 可以为负数）。请输出全部操作结束后 `n` 个格子中的**最小值**。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行三个整数 `l r v`。',
        output: '一行一个整数，表示最终数组的最小值。',
        range: '1 ≤ n ≤ 100000，0 ≤ m ≤ 800，1 ≤ l ≤ r ≤ n，|v| ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<long long> diff(n + 2, 0);
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    long long cur = 0, mn = LLONG_MAX;
    for (int i = 1; i <= n; ++i) {
        cur += diff[i];
        if (cur < mn) mn = cur;
    }
    cout << mn << '\\n';
    return 0;
}`,
        hints: [
          '开一个差分数组 `diff[n + 2]`，每次区间加 `v` 只需要修改两个位置：`diff[l] += v` 与 `diff[r + 1] -= v`。',
          '全部操作读完后，从 `1` 到 `n` 求一次前缀和 `cur += diff[i]`，就还原出每个格子的最终值。',
          '多次叠加 `10^9` 会超出 `int` 范围，所以 `diff`、`cur` 和 `mn` 都必须用 `long long`。',
        ],
        cases: [
          ['含正负区间加', '5 2\n1 3 5\n2 4 -8'],
          ['全部为零', '6 0'],
          ['整段同时减', '4 2\n1 4 -10\n2 3 5'],
          ['单格修改', '1 1\n1 1 -100'],
          ['右端点边界', '5 2\n5 5 -7\n1 4 3'],
          ['正负数抵消', '6 4\n1 6 10\n2 5 -10\n1 2 -3\n5 6 -2'],
          ['大数防溢出', '3 3\n1 3 -1000000000\n1 2 -1000000000\n2 3 -1000000000'],
          ['中等正负混合', mkOps(r, 100, 60, -1000, 1000)],
          ['大数组小操作', mkOps(r, 100000, 50, -100000, 100000)],
          ['全负叠加压力', mkOps(r, 1000, 400, -1000000000, -1)],
          ['中等满限', mkOps(r, 50000, 600, -1000000000, 1000000000)],
          ['最大规模压力', mkOps(r, 100000, 800, -1000000000, 1000000000)],
        ],
      }));
    }

    // P2: 差分：全部操作结束后的最大值
    {
      const r = makeRng('diff-range-b');
      out.push(makeProblem({
        parentSlug: 'diff-range', partNo: 2, grade: 5,
        title: '差分：全部操作结束后的最大值',
        desc: '仍然有 `n` 个初始为 `0` 的格子，进行 `m` 次区间加操作 `[l, r] += v`（`v` 可正可负）。请输出全部操作完成后 `n` 个格子中的**最大值**。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行三个整数 `l r v`。',
        output: '一行一个整数，表示最终数组的最大值。',
        range: '1 ≤ n ≤ 100000，0 ≤ m ≤ 800，1 ≤ l ≤ r ≤ n，|v| ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<long long> diff(n + 2, 0);
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    long long cur = 0, mx = LLONG_MIN;
    for (int i = 1; i <= n; ++i) {
        cur += diff[i];
        if (cur > mx) mx = cur;
    }
    cout << mx << '\\n';
    return 0;
}`,
        hints: [
          '和上一题一样，每次操作只需在 `diff[l]` 加 `v`、在 `diff[r + 1]` 减 `v`。',
          '注意当所有操作结果都是负数时，最大值也会是负数，因此初值必须设为 `LLONG_MIN` 而不是 `0`！',
          '还原前缀和的同时维护最大值即可，复杂度 `O(n + m)`。',
        ],
        cases: [
          ['重叠区间叠加', '5 2\n1 3 4\n2 5 6'],
          ['全为负数陷阱', '4 1\n1 4 -5'],
          ['零次操作', '5 0'],
          ['单格正值', '1 1\n1 1 999999999'],
          ['局部负数保留0', '6 1\n2 5 -10'],
          ['正数峰值在端点', '5 3\n1 1 100\n5 5 200\n2 4 50'],
          ['超大重叠防溢出', '5 4\n1 5 1000000000\n1 4 1000000000\n2 5 1000000000\n3 3 1000000000'],
          ['全负多操作', mkOps(r, 100, 50, -1000, -1)],
          ['中等正负', mkOps(r, 500, 100, -50000, 50000)],
          ['大数组稀疏', mkOps(r, 100000, 80, -1000000, 1000000)],
          ['全正累加', mkOps(r, 2000, 400, 1, 1000000000)],
          ['混合中规模', mkOps(r, 30000, 500, -1000000000, 1000000000)],
          ['全负大图压力', mkOps(r, 100000, 600, -1000000000, -10)],
          ['最大规模压力', mkOps(r, 100000, 800, -1000000000, 1000000000)],
        ],
      }));
    }

    // P3: 差分：带初始值的区间加减
    {
      const r = makeRng('diff-range-c');
      const mkInit = (n, m, aLo, aHi, vLo, vHi) => {
        const lines = [`${n} ${m}`, r.arr(n, aLo, aHi).join(' ')];
        for (let i = 0; i < m; i++) {
          let l = r.int(1, n), rr = r.int(1, n);
          if (l > rr) { const t = l; l = rr; rr = t; }
          lines.push(`${l} ${rr} ${r.int(vLo, vHi)}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'diff-range', partNo: 3, grade: 5,
        title: '差分：带初始值的区间加减',
        desc: '给出长度为 `n` 的初始数组 `a[1..n]`，然后进行 `m` 次操作：每次把区间 `[l, r]` 里的每个元素都加上 `v`（`v` 可正可负）。请输出全部操作结束后的**最小值**和**最大值**。',
        input: '第一行两个整数 `n` 和 `m`。\n第二行 `n` 个整数 `a_1 .. a_n`。\n接下来 `m` 行，每行三个整数 `l r v`。',
        output: '一行两个整数 `mn mx`，分别为最终数组的最小值和最大值，空格隔开。',
        range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 600，|a_i| ≤ 10^6，|v| ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<long long> a(n + 1, 0), diff(n + 2, 0);
    for (int i = 1; i <= n; ++i) cin >> a[i];
    for (int i = 0; i < m; ++i) {
        int l, r;
        long long v;
        cin >> l >> r >> v;
        diff[l] += v;
        diff[r + 1] -= v;
    }
    long long add = 0, mn = LLONG_MAX, mx = LLONG_MIN;
    for (int i = 1; i <= n; ++i) {
        add += diff[i];
        long long val = a[i] + add;
        if (val < mn) mn = val;
        if (val > mx) mx = val;
    }
    cout << mn << ' ' << mx << '\\n';
    return 0;
}`,
        hints: [
          '不需要把初始数组先转成差分数组，只需用 `diff` 记录所有操作产生的**增量**。',
          '遍历 `i = 1..n` 时累加增量 `add += diff[i]`，第 `i` 格的最终值就是 `a[i] + add`。',
          '同步维护 `mn = LLONG_MAX` 与 `mx = LLONG_MIN`，切勿漏用 `long long`。',
        ],
        cases: [
          ['简单带初值', '5 2\n1 2 3 4 5\n1 3 10\n3 5 -4'],
          ['零次操作', '4 0\n-5 0 7 -2'],
          ['单元素多次改', '1 3\n10\n1 1 -20\n1 1 5\n1 1 100'],
          ['全负初值全负加', '3 2\n-10 -20 -30\n1 2 -5\n2 3 -10'],
          ['正负相消全零', '4 2\n5 5 -5 -5\n1 2 -5\n3 4 5'],
          ['大数叠加防溢出', '4 3\n1000000 -1000000 0 500000\n1 4 1000000000\n1 2 1000000000\n3 4 -1000000000'],
          ['边界单点两端', '6 2\n0 10 20 30 40 50\n1 1 100\n6 6 -100'],
          ['中等随机1', mkInit(50, 40, -1000, 1000, -5000, 5000)],
          ['中等随机2', mkInit(100, 80, -10000, 10000, -100000, 100000)],
          ['全正初值全负改', mkInit(200, 100, 1, 10000, -100000, -1)],
          ['两百操作密集', mkInit(200, 300, -50000, 50000, -1000000, 1000000)],
          ['五百长度随机', mkInit(500, 200, -1000000, 1000000, -1000000000, 1000000000)],
          ['五百操作密集', mkInit(500, 500, -1000000, 1000000, -1000000000, 1000000000)],
          ['千长度少操作', mkInit(1000, 100, -1000000, 1000000, -1000000000, 1000000000)],
          ['千长度全正压力', mkInit(1000, 400, 0, 1000000, 1, 1000000000)],
          ['千长度最大压力', mkInit(1000, 600, -1000000, 1000000, -1000000000, 1000000000)],
        ],
      }));
    }

    // P4: 差分：二维矩阵子矩形累加
    {
      const r = makeRng('diff-range-d');
      const mk2D = (n, m, q, vLo, vHi) => {
        const lines = [`${n} ${m} ${q}`];
        for (let i = 0; i < q; i++) {
          let x1 = r.int(1, n), x2 = r.int(1, n);
          let y1 = r.int(1, m), y2 = r.int(1, m);
          if (x1 > x2) { const t = x1; x1 = x2; x2 = t; }
          if (y1 > y2) { const t = y1; y1 = y2; y2 = t; }
          lines.push(`${x1} ${y1} ${x2} ${y2} ${r.int(vLo, vHi)}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'diff-range', partNo: 4, grade: 5,
        title: '差分：二维矩阵子矩形累加',
        desc: '有一个 `n × m` 的网格，初始每个格子都是 `0`。进行 `q` 次操作，每次指定子矩形 `(x1, y1)` 到 `(x2, y2)`（左上角到右下角，含边界），给这个子矩形内每个格子都加上 `v`（可正可负）。请输出全部操作完成后矩阵中的**最大值**以及达到该最大值的**格子数量**。',
        input: '第一行三个整数 `n m q`。\n接下来 `q` 行，每行五个整数 `x1 y1 x2 y2 v`。',
        output: '一行两个整数 `maxVal count`，空格隔开。',
        range: '1 ≤ n, m ≤ 200，0 ≤ q ≤ 700，|v| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

long long d[205][205];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, q;
    cin >> n >> m >> q;
    for (int i = 0; i < q; ++i) {
        int x1, y1, x2, y2;
        long long v;
        cin >> x1 >> y1 >> x2 >> y2 >> v;
        d[x1][y1] += v;
        d[x2 + 1][y1] -= v;
        d[x1][y2 + 1] -= v;
        d[x2 + 1][y2 + 1] += v;
    }
    long long mx = LLONG_MIN, cnt = 0;
    for (int i = 1; i <= n; ++i) {
        for (int j = 1; j <= m; ++j) {
            d[i][j] += d[i - 1][j] + d[i][j - 1] - d[i - 1][j - 1];
            if (d[i][j] > mx) {
                mx = d[i][j];
                cnt = 1;
            } else if (d[i][j] == mx) {
                ++cnt;
            }
        }
    }
    cout << mx << ' ' << cnt << '\\n';
    return 0;
}`,
        hints: [
          '二维差分只需在四个角记账：`d[x1][y1] += v`、`d[x2+1][y1] -= v`、`d[x1][y2+1] -= v`、`d[x2+1][y2+1] += v`。',
          '最后做一次二维前缀和还原：`d[i][j] += d[i-1][j] + d[i][j-1] - d[i-1][j-1]`。',
          '数组维度至少开到 `n + 2` 和 `m + 2`，防止 `x2 + 1`、`y2 + 1` 越界。',
        ],
        cases: [
          ['两个重叠矩形', '4 4 2\n1 1 3 3 2\n2 2 4 4 3'],
          ['单格网格', '1 1 2\n1 1 1 1 5\n1 1 1 1 -2'],
          ['零次操作全零', '3 5 0'],
          ['全负操作陷阱', '3 3 1\n1 1 3 3 -4'],
          ['十字交叉中心最高', '5 5 2\n3 1 3 5 7\n1 3 5 3 7'],
          ['四角各加', '4 4 4\n1 1 1 1 9\n1 4 1 4 9\n4 1 4 1 9\n4 4 4 4 9'],
          ['嵌套减法挖空', '5 5 2\n1 1 5 5 10\n2 2 4 4 -10'],
          ['细长单行矩阵', '1 20 5\n1 1 1 10 3\n1 5 1 15 4\n1 8 1 20 2\n1 1 1 3 -5\n1 6 1 9 6'],
          ['细长单列矩阵', '20 1 5\n1 1 10 1 2\n5 1 15 1 3\n8 1 20 1 4\n10 1 12 1 -2\n1 1 20 1 1'],
          ['中小随机1', mk2D(10, 10, 20, -10, 10)],
          ['中小随机2', mk2D(20, 20, 50, -100, 100)],
          ['中等正负', mk2D(50, 50, 150, -1000, 1000)],
          ['非方阵随机', mk2D(40, 80, 200, -5000, 5000)],
          ['全负大网格', mk2D(100, 100, 200, -10000, -1)],
          ['百乘百稠密', mk2D(100, 100, 400, -100000, 100000)],
          ['非方阵大限', mk2D(150, 200, 500, -1000000, 1000000)],
          ['二百方阵正叠加', mk2D(200, 200, 600, 1, 1000000)],
          ['最大规模压力', mk2D(200, 200, 700, -1000000, 1000000)],
        ],
      }));
    }

    // P5: 差分：等差数列区间叠加
    {
      const r = makeRng('diff-range-e');
      const mkAP = (n, q, sLo, sHi, dLo, dHi) => {
        const lines = [`${n} ${q}`];
        for (let i = 0; i < q; i++) {
          let l = r.int(1, n), rr = r.int(1, n);
          if (l > rr) { const t = l; l = rr; rr = t; }
          lines.push(`${l} ${rr} ${r.int(sLo, sHi)} ${r.int(dLo, dHi)}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'diff-range', partNo: 5, grade: 5,
        title: '差分：等差数列区间叠加',
        desc: '有一个长度为 `n`、初始全为 `0` 的数组。接下来进行 `q` 次操作：每次给出 `l r s d`，表示在区间 `[l, r]` 上叠加一个首项为 `s`、公差为 `d` 的等差数列——即第 `l` 格加 `s`，第 `l+1` 格加 `s+d`，第 `l+2` 格加 `s+2d`，直到第 `r` 格加 `s+(r-l)·d`。\n\n请输出全部操作结束后的**最大值**以及数组所有元素的**总和**。',
        input: '第一行两个整数 `n` 和 `q`。\n接下来 `q` 行，每行四个整数 `l r s d`。',
        output: '一行两个整数 `maxVal totalSum`，分别是最终数组的最大值与总和。',
        range: '1 ≤ n ≤ 100000，0 ≤ q ≤ 700，1 ≤ l ≤ r ≤ n，|s| ≤ 10^5，|d| ≤ 1000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, q;
    cin >> n >> q;
    vector<long long> d1(n + 3, 0), d2(n + 3, 0);
    for (int i = 0; i < q; ++i) {
        int l, r;
        long long s, d;
        cin >> l >> r >> s >> d;
        long long last = s + (long long)(r - l) * d;
        // 一阶差分增量: l 处 +s, r+1 处 -last
        d1[l] += s;
        d1[r + 1] -= last;
        // 二阶差分(作用于 l+1..r 上每步 +d): l+1 处 +d, r+1 处 -d
        d2[l + 1] += d;
        d2[r + 1] -= d;
    }
    long long slope = 0, cur = 0;
    long long mx = LLONG_MIN, total = 0;
    for (int i = 1; i <= n; ++i) {
        slope += d2[i];
        cur += d1[i] + slope;
        if (cur > mx) mx = cur;
        total += cur;
    }
    cout << mx << ' ' << total << '\\n';
    return 0;
}`,
        hints: [
          '等差数列的一阶差分在 `[l, r]` 里是常数！具体地：在 `l` 处增加 `s`，在 `l+1 .. r` 每一处增加公差 `d`，在 `r+1` 处减少末项 `s + (r - l) * d`。',
          '对 `l+1 .. r` 区间加常数 `d`，正好再套一层“普通差分” `d2`：`d2[l + 1] += d`、`d2[r + 1] -= d`。',
          '还原时做两次累加：先 `slope += d2[i]`，再 `cur += d1[i] + slope`，数组 `d1/d2` 至少开到 `n + 3` 防越界。',
        ],
        cases: [
          ['单次正等差', '6 1\n2 5 1 2'],
          ['单次负公差', '5 1\n1 5 10 -3'],
          ['长度为1区间', '5 2\n3 3 7 100\n1 1 -5 50'],
          ['零次操作', '4 0'],
          ['两段重叠等差', '6 2\n1 4 2 2\n3 6 1 3'],
          ['公差为0退化普通加', '5 2\n1 5 10 0\n2 4 -4 0'],
          ['全负等差', '5 1\n1 5 -2 -3'],
          ['末端单点', '10 2\n10 10 42 999\n1 10 1 1'],
          ['满区间首尾相接', '10 2\n1 5 1 2\n6 10 11 2'],
          ['抵消成全零', '6 2\n1 6 1 2\n1 6 -1 -2'],
          ['中小随机1', mkAP(30, 15, -100, 100, -10, 10)],
          ['中小随机2', mkAP(100, 40, -1000, 1000, -50, 50)],
          ['大数组小操作', mkAP(100000, 30, -10000, 10000, -100, 100)],
          ['负公差密集', mkAP(500, 200, -100000, 100000, -1000, -1)],
          ['正公差密集', mkAP(500, 200, 1, 100000, 1, 1000)],
          ['万级混合', mkAP(10000, 300, -100000, 100000, -1000, 1000)],
          ['十万正公差满限', mkAP(100000, 500, 1000, 100000, 100, 1000)],
          ['十万负公差满限', mkAP(100000, 500, -100000, -1000, -1000, -100)],
          ['十万极限叠加1', mkAP(100000, 700, -100000, 100000, -1000, 1000)],
          ['十万整段大公差', '100000 1\n1 100000 100000 1000'],
        ],
      }));
    }
  }

  // =========================================================================
  // 8. two-pointer (Grade 5, 双指针)
  // =========================================================================
  {
    const mkSorted = (r, n, lo, hi, t) => `${n} ${t}\n${r.sortedArr(n, lo, hi).join(' ')}`;

    // P1: 双指针：从两头往中间凑
    {
      const r = makeRng('two-pointer');
      const mkHit = (n, lo, hi) => {
        const a = r.sortedArr(n, lo, hi);
        const i = r.int(0, n - 2);
        const j = r.int(i + 1, n - 1);
        return `${n} ${a[i] + a[j]}\n${a.join(' ')}`;
      };
      out.push(makeProblem({
        parentSlug: 'two-pointer', partNo: 1, grade: 5,
        title: '双指针：从两头往中间凑',
        desc: '给出一个按**非递减**顺序排好序的长度为 `n` 的整数数组（允许重复）和目标值 `t`。请找出两个**下标不同**的位置 `i < j`，使 `a[i] + a[j] == t`。\n\n使用对撞双指针从两头向中间移动：如果存在，输出 `YES i j`（输出任意一组即可，建议输出最先碰到的那组，下标从 `1` 开始）；否则输出 `NO`。',
        input: '第一行两个整数 `n` 和 `t`。\n第二行 `n` 个非递减整数。',
        output: '存在输出 `YES i j`（满足 `1 ≤ i < j ≤ n`），否则输出 `NO`。',
        range: '2 ≤ n ≤ 1600，|a_i| ≤ 10^9，|t| ≤ 2 × 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long t;
    cin >> n >> t;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int i = 0, j = n - 1;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s == t) {
            cout << "YES " << (i + 1) << ' ' << (j + 1) << '\\n';
            return 0;
        } else if (s < t) {
            ++i;
        } else {
            --j;
        }
    }
    cout << "NO\\n";
    return 0;
}`,
        hints: [
          '设左指针 `i = 0`、右指针 `j = n - 1`，当 `i < j` 时不断检查 `s = a[i] + a[j]`。',
          '若 `s < t`，说明左端数字太小，只能 `++i`；若 `s > t`，说明右端数字太大，只能 `--j`。',
          '两个 `10^9` 的数相加可能达到 `2×10^9` 或 `-2×10^9`，请使用 `long long`。',
        ],
        cases: [
          ['找到一组', '5 9\n1 2 3 6 8'],
          ['找不到输出NO', '4 10\n1 2 3 4'],
          ['相同元素凑对', '4 6\n1 3 3 9'],
          ['仅两元素命中', '2 5\n2 3'],
          ['仅两元素不中', '2 6\n2 3'],
          ['含负数命中', '5 -3\n-8 -4 1 2 5'],
          ['极大正数防溢出', '3 2000000000\n0 1000000000 1000000000'],
          ['中等命中', mkHit(50, -100, 100)],
          ['中等未命中', mkSorted(r, 50, 1, 200, 999)],
          ['五百命中', mkHit(500, -100000, 100000)],
          ['千六未命中', mkSorted(r, 1600, -1000000, 1000000, 2000000000)],
          ['千六命中压力', mkHit(1600, -100000000, 100000000)],
        ],
      }));
    }

    // P2: 双指针：和等于 t 的配对总数
    {
      const r = makeRng('two-pointer-b');
      out.push(makeProblem({
        parentSlug: 'two-pointer', partNo: 2, grade: 5,
        title: '双指针：和等于 t 的配对总数',
        desc: '给出一个按**非递减**顺序排好序的数组 `a[1..n]`（**允许大量重复元素**）和目标值 `t`。请统计有多少对不同的下标 `(i, j)`（`1 ≤ i < j ≤ n`）满足 `a[i] + a[j] == t`。',
        input: '第一行两个整数 `n` 和 `t`。\n第二行 `n` 个非递减整数。',
        output: '一行一个整数，表示满足条件的下标对数量（用 `long long`）。',
        range: '2 ≤ n ≤ 1800，|a_i| ≤ 10^9，|t| ≤ 2 × 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long t;
    cin >> n >> t;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int i = 0, j = n - 1;
    long long ans = 0;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s < t) {
            ++i;
        } else if (s > t) {
            --j;
        } else {
            if (a[i] == a[j]) {
                long long cnt = j - i + 1;
                ans += cnt * (cnt - 1) / 2;
                break;
            }
            long long cl = 1, cr = 1;
            while (i + 1 < j && a[i + 1] == a[i]) { ++i; ++cl; }
            while (j - 1 > i && a[j - 1] == a[j]) { --j; ++cr; }
            ans += cl * cr;
            ++i;
            --j;
        }
    }
    cout << ans << '\\n';
    return 0;
}`,
        hints: [
          '当 `a[i] + a[j] == t` 时，不能只给答案加 `1` 就走，因为左右两端可能各有连续多个相等的数。',
          '若 `a[i] == a[j]`，说明区间 `[i, j]` 里的数全相等，直接加上组合数 `cnt * (cnt - 1) / 2` 并退出循环。',
          '否则分别统计左端等于 `a[i]` 的个数 `cl` 和右端等于 `a[j]` 的个数 `cr`，答案加上 `cl * cr`，再把两指针各向中间推进一步。',
        ],
        cases: [
          ['含重复值', '6 6\n1 2 2 4 4 5'],
          ['全部相等', '5 10\n5 5 5 5 5'],
          ['无解为零', '4 100\n1 2 3 4'],
          ['两数命中', '2 0\n-7 7'],
          ['两数未中', '2 1\n-7 7'],
          ['中间全相同', '6 8\n1 4 4 4 4 9'],
          ['两端各重复', '7 10\n2 2 2 5 8 8 8'],
          ['全是零', '10 0\n0 0 0 0 0 0 0 0 0 0'],
          ['中等密集重复', mkSorted(r, 80, -5, 5, 0)],
          ['中等稀疏', mkSorted(r, 100, -100, 100, 20)],
          ['五百全相等', `500 2000000000\n${Array(500).fill(1000000000).join(' ')}`],
          ['五百密集', mkSorted(r, 500, -10, 10, 3)],
          ['千八全同最大对数', `1800 14\n${Array(1800).fill(7).join(' ')}`],
          ['千八密集压力', mkSorted(r, 1800, -20, 20, 0)],
        ],
      }));
    }

    // P3: 双指针：不超过 t 的最大和
    {
      const r = makeRng('two-pointer-c');
      out.push(makeProblem({
        parentSlug: 'two-pointer', partNo: 3, grade: 5,
        title: '双指针：不超过 t 的最大和',
        desc: '给出一个按**非递减**顺序排好序的数组 `a[1..n]` 和上限 `t`。请选出两个**下标不同**的元素 `a[i]` 与 `a[j]`（`i < j`），使得 `a[i] + a[j] ≤ t` 且和尽量大。输出这个最大和；如果连最小的一对都超过 `t`，输出 `NONE`。',
        input: '第一行两个整数 `n` 和 `t`。\n第二行 `n` 个非递减整数。',
        output: '一行：最大合法和，或无解时输出 `NONE`。',
        range: '2 ≤ n ≤ 1800，|a_i| ≤ 10^9，|t| ≤ 2 × 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long t;
    cin >> n >> t;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int i = 0, j = n - 1;
    bool found = false;
    long long best = 0;
    while (i < j) {
        long long s = a[i] + a[j];
        if (s <= t) {
            if (!found || s > best) {
                best = s;
                found = true;
            }
            ++i;
        } else {
            --j;
        }
    }
    if (!found) cout << "NONE\\n";
    else cout << best << '\\n';
    return 0;
}`,
        hints: [
          '当 `a[i] + a[j] <= t` 时，当前和是一个合法候选，更新 `best`，然后尝试增大和——只有右移 `i` 才可能凑出更大的合法和。',
          '当 `a[i] + a[j] > t` 时，只能左移 `j` 让和变小。',
          '因为数组里可能有负数，答案也可能是负数，务必用布尔标记 `found` 判断是否有解！',
        ],
        cases: [
          ['恰好命中上限', '5 10\n1 3 4 7 9'],
          ['只能凑到小于t', '4 10\n1 2 6 8'],
          ['全部超过t', '3 2\n2 3 4'],
          ['纯负数有解', '4 -5\n-10 -6 -3 -1'],
          ['纯负数无解', '3 -20\n-10 -5 -1'],
          ['两数边界命中', '2 5\n2 3'],
          ['两数刚好超1', '2 4\n2 3'],
          ['恰好等于-1', '3 -1\n-5 -2 1'],
          ['极大值防溢出', '4 1999999999\n-1000000000 500000000 1000000000 1000000000'],
          ['重复元素', '6 7\n1 3 3 3 5 6'],
          ['中等随机1', mkSorted(r, 80, -100, 100, 35)],
          ['中等随机2', mkSorted(r, 200, -10000, 10000, -500)],
          ['五百无解', mkSorted(r, 500, 100, 1000, 150)],
          ['千数命中', mkSorted(r, 1000, -1000000, 1000000, 123456)],
          ['千八全负压力', mkSorted(r, 1800, -1000000000, -1, -500000000)],
          ['千八混合压力', mkSorted(r, 1800, -1000000000, 1000000000, 777777777)],
        ],
      }));
    }

    // P4: 双指针：滑动窗口最短达标子数组
    {
      const r = makeRng('two-pointer-d');
      const mkWin = (n, lo, hi, S) => `${n} ${S}\n${r.arr(n, lo, hi).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'two-pointer', partNo: 4, grade: 5,
        title: '双指针：滑动窗口最短达标子数组',
        desc: '给出一个包含 `n` 个**正整数**的数组 `a[1..n]` 和目标和 `S`。请找出**长度最短**的连续子数组 `[l, r]`，使其元素之和 `≥ S`。输出这个最短长度；如果整条数组的和都达不到 `S`，输出 `0`。',
        input: '第一行两个整数 `n` 和 `S`。\n第二行 `n` 个正整数。',
        output: '一行一个整数，表示最短达标子数组的长度；无解输出 `0`。',
        range: '1 ≤ n ≤ 1800，1 ≤ a_i ≤ 10^6，1 ≤ S ≤ 10^12。',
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
    int l = 0, ans = n + 1;
    long long sum = 0;
    for (int r = 0; r < n; ++r) {
        sum += a[r];
        while (sum >= S) {
            if (r - l + 1 < ans) ans = r - l + 1;
            sum -= a[l];
            ++l;
        }
    }
    cout << (ans == n + 1 ? 0 : ans) << '\\n';
    return 0;
}`,
        hints: [
          '因为所有元素都是**正数**，窗口右扩时和单调增加、左缩时和单调减少，正好满足同向双指针（滑动窗口）条件。',
          '外层用右端点 `r` 不断把 `a[r]` 加进 `sum`；只要 `sum >= S`，就更新最短长度 `r - l + 1`，再把 `a[l]` 移出并 `++l`。',
          '每个元素最多进窗口一次、出窗口一次，总时间复杂度 `O(n)`；记得用 `long long` 存 `S` 和 `sum`。',
        ],
        cases: [
          ['长度2达标', '6 7\n2 3 1 2 4 3'],
          ['单元素达标', '4 10\n1 2 10 3'],
          ['整体和不够', '4 20\n1 2 3 4'],
          ['必须选整条数组', '5 15\n1 2 3 4 5'],
          ['最短在最末尾', '6 10\n1 1 1 1 5 5'],
          ['最短在最开头', '6 9\n5 5 1 1 1 1'],
          ['单元素成功', '1 5\n5'],
          ['单元素失败', '1 6\n5'],
          ['全相等整除', '10 30\n10 10 10 10 10 10 10 10 10 10'],
          ['全相等差1', '10 31\n10 10 10 10 10 10 10 10 10 10'],
          ['中小随机1', mkWin(50, 1, 20, 100)],
          ['中小随机2', mkWin(100, 1, 100, 500)],
          ['超S超大无解', mkWin(200, 1, 1000, 1000000000)],
          ['五百随机', mkWin(500, 1, 10000, 200000)],
          ['千数小目标', mkWin(1000, 1, 1000, 5000)],
          ['千数大目标', mkWin(1000, 10000, 100000, 5000000)],
          ['千八无解压力', mkWin(1800, 1, 1000000, 1000000000000)],
          ['千八满限压力', mkWin(1800, 1, 1000000, 50000000)],
        ],
      }));
    }

    // P5: 双指针：至多 k 种元素的最长子数组
    {
      const r = makeRng('two-pointer-e');
      const mkK = (n, k, lo, hi) => `${n} ${k}\n${r.arr(n, lo, hi).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'two-pointer', partNo: 5, grade: 5,
        title: '双指针：至多 k 种元素的最长子数组',
        desc: '给出一个长度为 `n` 的整数数组 `a[1..n]`（元素范围可达 `10^9`）和整数 `k`。请找出**最多包含 `k` 种不同数值**的最长连续子数组的长度。',
        input: '第一行两个整数 `n` 和 `k`。\n第二行 `n` 个整数。',
        output: '一行一个整数，表示最长合法连续子数组的长度。',
        range: '1 ≤ n ≤ 1800，1 ≤ k ≤ n，0 ≤ a_i ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    unordered_map<int, int> cnt;
    int l = 0, distinct = 0, best = 0;
    for (int r = 0; r < n; ++r) {
        if (++cnt[a[r]] == 1) ++distinct;
        while (distinct > k) {
            if (--cnt[a[l]] == 0) --distinct;
            ++l;
        }
        if (r - l + 1 > best) best = r - l + 1;
    }
    cout << best << '\\n';
    return 0;
}`,
        hints: [
          '元素值最大可达 `10^9`，不能直接开大数组计数，可以用 `unordered_map<int, int>`（或先离散化再用普通数组）。',
          '维护滑动窗口 `[l, r]` 内每种数的出现次数 `cnt` 与当前不同数字个数 `distinct`。',
          '右端点扩入新数后，如果 `distinct > k`，不断右移 `l` 并将次数减为 `0` 的数字从种类数中扣除；最后更新最大长度。',
        ],
        cases: [
          ['至多2种经典', '7 2\n1 2 1 3 2 2 1'],
          ['至多1种连续相等', '6 1\n4 4 4 2 2 4'],
          ['全不相同', '5 3\n1 2 3 4 5'],
          ['单元素', '1 1\n999999999'],
          ['k等于n全取', '6 6\n10 20 10 30 40 50'],
          ['全相等k=1', '8 1\n7 7 7 7 7 7 7 7'],
          ['大数值种类少', '8 2\n1000000000 0 1000000000 0 999999999 0 0 0'],
          ['最优在最右端', '7 2\n1 2 3 4 5 5 4'],
          ['最优在最左端', '7 2\n5 5 4 3 2 1 0'],
          ['交替AB串', '10 2\n1 2 1 2 1 2 3 4 5 6'],
          ['中小随机k=3', mkK(60, 3, 1, 10)],
          ['中小随机k=1', mkK(80, 1, 1, 3)],
          ['百数大值域', mkK(100, 5, 0, 1000000000)],
          ['三百低值域k=4', mkK(300, 4, 1, 8)],
          ['五百全重复k=2', mkK(500, 2, 1, 5)],
          ['千数k=10', mkK(1000, 10, 0, 25)],
          ['千数大值域k=50', mkK(1000, 50, 0, 1000000000)],
          ['千八全不同k=1', `1800 1\n${Array.from({ length: 1800 }, (_, i) => i).join(' ')}`],
          ['千八全不同k=200', `1800 200\n${Array.from({ length: 1800 }, (_, i) => i * 500000).join(' ')}`],
          ['千八最大压力', mkK(1800, 12, 1, 25)],
        ],
      }));
    }
  }

  // =========================================================================
  // 9. bfs-maze (Grade 6, BFS)
  // =========================================================================
  {
    const mkSpacedGrid = (r, rr, cc, wallProb) => {
      const g = [];
      for (let i = 0; i < rr; i++) {
        const row = [];
        for (let j = 0; j < cc; j++) row.push(r.bool(wallProb) ? 1 : 0);
        g.push(row);
      }
      g[0][0] = 0; g[rr - 1][cc - 1] = 0;
      let x = 0, y = 0;
      while (x < rr - 1 || y < cc - 1) {
        g[x][y] = 0;
        if (x === rr - 1) y++;
        else if (y === cc - 1) x++;
        else if (r.bool(0.5)) x++;
        else y++;
      }
      g[rr - 1][cc - 1] = 0;
      return g;
    };

    // P1: BFS：迷宫最短路
    {
      const r = makeRng('bfs-maze');
      const fmt = (g, sx, sy, ex, ey) => `${g.length} ${g[0].length}\n${g.map((row) => row.join(' ')).join('\n')}\n${sx} ${sy} ${ex} ${ey}`;
      const gMid = mkSpacedGrid(r, 25, 25, 0.28);
      const gBig = mkSpacedGrid(r, 70, 70, 0.30);
      const gOpen = Array.from({ length: 65 }, () => Array(65).fill(0));
      const gBlock = mkSpacedGrid(r, 50, 50, 0.35);
      gBlock[48][49] = 1; gBlock[49][48] = 1; gBlock[49][49] = 0;
      out.push(makeProblem({
        parentSlug: 'bfs-maze', partNo: 1, grade: 6,
        title: 'BFS：迷宫最短路',
        desc: '一个 `n` 行 `m` 列的迷宫，`0` 表示空地可走，`1` 表示墙不能走。每次只能向上下左右四个方向移动一格。给出起点 `(sx, sy)` 和终点 `(ex, ey)`（行列均从 `1` 开始），求从起点到终点的最少步数；若无法到达输出 `-1`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `n` 行，每行 `m` 个空格隔开的 `0` 或 `1`。\n最后一行四个整数 `sx sy ex ey`。',
        output: '一行一个整数，表示最少步数；无法到达输出 `-1`。',
        range: '1 ≤ n, m ≤ 75，保证起点与终点位置本身是空地 `0`。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<vector<int>> g(n, vector<int>(m));
    for (int i = 0; i < n; ++i)
        for (int j = 0; j < m; ++j) cin >> g[i][j];
    int sx, sy, ex, ey;
    cin >> sx >> sy >> ex >> ey;
    --sx; --sy; --ex; --ey;
    vector<vector<int>> dist(n, vector<int>(m, -1));
    queue<pair<int, int>> q;
    dist[sx][sy] = 0;
    q.push(make_pair(sx, sy));
    const int dx[4] = {-1, 1, 0, 0};
    const int dy[4] = {0, 0, -1, 1};
    while (!q.empty()) {
        pair<int, int> cur = q.front(); q.pop();
        int x = cur.first, y = cur.second;
        if (x == ex && y == ey) break;
        for (int d = 0; d < 4; ++d) {
            int nx = x + dx[d], ny = y + dy[d];
            if (nx < 0 || nx >= n || ny < 0 || ny >= m) continue;
            if (g[nx][ny] == 1 || dist[nx][ny] != -1) continue;
            dist[nx][ny] = dist[x][y] + 1;
            q.push(make_pair(nx, ny));
        }
    }
    cout << dist[ex][ey] << '\\n';
    return 0;
}`,
        hints: [
          '边权全部为 1 的最短路使用 BFS：用 `dist[x][y]` 初始化为 `-1`，同时充当距离数组和访问标记。',
          '起点入队前就标记 `dist[sx][sy] = 0`，这样起点和终点重合时也能正确输出 `0`。',
          '一定要在**入队时**立刻更新 `dist[nx][ny]`，而不是出队时，否则同一格子会被重复入队导致超时或爆内存。',
        ],
        cases: [
          ['常规绕墙迷宫', '3 4\n0 0 1 0\n0 0 0 0\n1 1 0 0\n1 1 3 4'],
          ['被墙封死', '3 3\n0 1 0\n1 1 0\n0 0 0\n1 1 3 3'],
          ['起点即终点', '2 2\n0 1\n0 0\n1 1 1 1'],
          ['单格迷宫', '1 1\n0\n1 1 1 1'],
          ['单行通道', '1 5\n0 0 0 0 0\n1 1 1 5'],
          ['单行被堵', '1 5\n0 0 1 0 0\n1 1 1 5'],
          ['绕弯S形', '5 5\n0 0 0 0 0\n1 1 1 1 0\n0 0 0 0 0\n0 1 1 1 1\n0 0 0 0 0\n1 1 5 5'],
          ['斜向不连通', '2 2\n0 1\n1 0\n1 1 2 2'],
          ['中等随机迷宫', fmt(gMid, 1, 1, 25, 25)],
          ['大迷宫封死终点', fmt(gBlock, 1, 1, 50, 50)],
          ['全空大图对角', fmt(gOpen, 1, 1, 65, 65)],
          ['70x70随机压力', fmt(gBig, 1, 1, 70, 70)],
        ],
      }));
    }

    // P2: BFS：走到最近的出口
    {
      const r = makeRng('bfs-maze-b');
      const mkExitMap = (rows, cols, wallProb, exitCnt) => {
        const g = Array.from({ length: rows }, () =>
          Array.from({ length: cols }, () => (r.bool(wallProb) ? '#' : '.'))
        );
        const sx = r.int(0, rows - 1), sy = r.int(0, cols - 1);
        g[sx][sy] = 'S';
        for (let i = 0; i < exitCnt; i++) {
          const ex = r.int(0, rows - 1), ey = r.int(0, cols - 1);
          if (g[ex][ey] !== 'S') g[ex][ey] = 'E';
        }
        return `${rows} ${cols}\n${g.map((row) => row.join('')).join('\n')}`;
      };
      out.push(makeProblem({
        parentSlug: 'bfs-maze', partNo: 2, grade: 6,
        title: 'BFS：走到最近的出口',
        desc: '一张 `n × m` 的字符地图：`.` 是空地，`#` 是墙，`S` 是你唯一的起点，`E` 是出口（地图上可能有多个出口，也可能没有出口）。每步只能上下左右移动一格，求从 `S` 走到**任意一个**出口的最少步数；若所有出口都不可达，输出 `-1`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `n` 行，每行一个长度为 `m` 的字符串（不含空格）。',
        output: '一行一个整数，表示到达最近出口的最少步数，或 `-1`。',
        range: '1 ≤ n, m ≤ 100。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<string> g(n);
    int sx = -1, sy = -1;
    for (int i = 0; i < n; ++i) {
        cin >> g[i];
        for (int j = 0; j < m; ++j)
            if (g[i][j] == 'S') { sx = i; sy = j; }
    }
    vector<vector<int>> dist(n, vector<int>(m, -1));
    queue<pair<int, int>> q;
    dist[sx][sy] = 0;
    q.push(make_pair(sx, sy));
    const int dx[4] = {-1, 1, 0, 0};
    const int dy[4] = {0, 0, -1, 1};
    while (!q.empty()) {
        pair<int, int> cur = q.front(); q.pop();
        int x = cur.first, y = cur.second;
        if (g[x][y] == 'E') {
            cout << dist[x][y] << '\\n';
            return 0;
        }
        for (int d = 0; d < 4; ++d) {
            int nx = x + dx[d], ny = y + dy[d];
            if (nx < 0 || nx >= n || ny < 0 || ny >= m) continue;
            if (g[nx][ny] == '#' || dist[nx][ny] != -1) continue;
            dist[nx][ny] = dist[x][y] + 1;
            q.push(make_pair(nx, ny));
        }
    }
    cout << -1 << '\\n';
    return 0;
}`,
        hints: [
          'BFS 按距离从小到大逐层扩散，因此**第一次出队**碰到字符 `E` 时的距离就一定是最近出口的距离。',
          '读入地图时记住 `S` 的坐标；如果没有任何出口可达，等队列为空后输出 `-1`。',
          '遇到墙 `#` 或已访问格子（`dist != -1`）都要跳过。',
        ],
        cases: [
          ['两个出口选近的', '3 5\nS.#.E\n..#..\nE....'],
          ['出口全被墙隔开', '3 3\nS#E\n###\nE..'],
          ['没有出口', '2 3\nS..\n..#'],
          ['单格无出口', '1 1\nS'],
          ['相邻就是出口', '1 2\nSE'],
          ['多出口环绕', '5 5\nE...E\n.###.\n.#S#.\n.#...\nE.#.E'],
          ['蛇形单路', '4 4\nS...\n###.\nE.#.\n....'],
          ['中等随机多出口', mkExitMap(20, 20, 0.25, 5)],
          ['中等密墙无出口', mkExitMap(20, 20, 0.45, 1)],
          ['大图无出口', mkExitMap(60, 60, 0.15, 0)],
          ['大图单远出口', (() => { const g = Array.from({ length: 80 }, () => Array(80).fill('.')); g[0][0] = 'S'; g[79][79] = 'E'; return `80 80\n${g.map((x) => x.join('')).join('\n')}`; })()],
          ['大图随机多出口', mkExitMap(80, 80, 0.28, 12)],
          ['百乘百密墙', mkExitMap(100, 100, 0.35, 8)],
          ['百乘百压力', mkExitMap(100, 100, 0.25, 15)],
        ],
      }));
    }

    // P3: BFS：多源扩散求最晚到达
    {
      const r = makeRng('bfs-maze-c');
      const mkMulti = (rows, cols, wallProb, srcCnt) => {
        const g = Array.from({ length: rows }, () =>
          Array.from({ length: cols }, () => (r.bool(wallProb) ? '#' : '.'))
        );
        for (let i = 0; i < srcCnt; i++) {
          g[r.int(0, rows - 1)][r.int(0, cols - 1)] = 'S';
        }
        return `${rows} ${cols}\n${g.map((row) => row.join('')).join('\n')}`;
      };
      out.push(makeProblem({
        parentSlug: 'bfs-maze', partNo: 3, grade: 6,
        title: 'BFS：多源扩散求最晚到达',
        desc: '一张 `n × m` 的网格地图：`.` 是普通草地，`#` 是石头，可能有**多个**起火点 `S`。第 `0` 分钟所有 `S` 同时着火；每过 `1` 分钟，火焰同时向**上下左右**相邻的草地 `.` 蔓延。问经过多少分钟后所有草地都会着火？如果存在永远烧不到的草地，输出 `-1`。（若地图上没有任何草地 `.`，输出 `0`。）',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `n` 行，每行一个长度为 `m` 的字符串。',
        output: '一行一个整数，表示全部着火所需的最少分钟数，或 `-1`。',
        range: '1 ≤ n, m ≤ 100。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<string> g(n);
    vector<vector<int>> dist(n, vector<int>(m, -1));
    queue<pair<int, int>> q;
    int grass = 0;
    for (int i = 0; i < n; ++i) {
        cin >> g[i];
        for (int j = 0; j < m; ++j) {
            if (g[i][j] == 'S') {
                dist[i][j] = 0;
                q.push(make_pair(i, j));
            } else if (g[i][j] == '.') {
                ++grass;
            }
        }
    }
    if (grass == 0) {
        cout << 0 << '\\n';
        return 0;
    }
    const int dx[4] = {-1, 1, 0, 0};
    const int dy[4] = {0, 0, -1, 1};
    int burnt = 0, mx = 0;
    while (!q.empty()) {
        pair<int, int> cur = q.front(); q.pop();
        int x = cur.first, y = cur.second;
        for (int d = 0; d < 4; ++d) {
            int nx = x + dx[d], ny = y + dy[d];
            if (nx < 0 || nx >= n || ny < 0 || ny >= m) continue;
            if (g[nx][ny] != '.' || dist[nx][ny] != -1) continue;
            dist[nx][ny] = dist[x][y] + 1;
            ++burnt;
            if (dist[nx][ny] > mx) mx = dist[nx][ny];
            q.push(make_pair(nx, ny));
        }
    }
    cout << (burnt == grass ? mx : -1) << '\\n';
    return 0;
}`,
        hints: [
          '多源 BFS 的核心技巧：在开始扩展前，把**所有起点 `S`** 一次性全部入队，并将它们的 `dist` 都设为 `0`。',
          '记录草地总数 `grass` 和实际被烧到的草地数 `burnt`；特判 `grass == 0` 时输出 `0`。',
          '队列为空后，若 `burnt == grass` 则输出最大距离 `mx`，否则说明有草地被石头隔离，输出 `-1`。',
        ],
        cases: [
          ['双源同步蔓延', '3 3\nS..\n...\n..S'],
          ['孤立草地烧不到', '3 3\nS#.\n##.\n...'],
          ['无草地直接0', '2 2\nS#\n#S'],
          ['无起火点有草地', '2 2\n..\n..'],
          ['只有石头', '2 3\n###\n###'],
          ['单个起点居中', '3 3\n...\n.S.\n...'],
          ['四个角同时起火', '5 5\nS...S\n.....\n.....\n.....\nS...S'],
          ['单行多源', '1 7\nS...S..'],
          ['单列隔断', '5 1\nS\n.\n#\n.\nS'],
          ['中等随机全烧', mkMulti(20, 20, 0.15, 6)],
          ['中等随机孤岛', mkMulti(20, 20, 0.42, 4)],
          ['大图无墙双源', (() => { const g = Array.from({ length: 60 }, () => Array(60).fill('.')); g[0][0] = 'S'; g[59][59] = 'S'; return `60 60\n${g.map((x) => x.join('')).join('\n')}`; })()],
          ['大图多源随机', mkMulti(70, 70, 0.18, 12)],
          ['大图密墙孤岛', mkMulti(70, 70, 0.40, 10)],
          ['百乘百全空单源', (() => { const g = Array.from({ length: 100 }, () => Array(100).fill('.')); g[0][0] = 'S'; return `100 100\n${g.map((x) => x.join('')).join('\n')}`; })()],
          ['百乘百随机压力', mkMulti(100, 100, 0.16, 20)],
        ],
      }));
    }

    // P4: BFS：最多穿墙 k 次的最短路
    {
      const r = makeRng('bfs-maze-d');
      const mkWall = (rows, cols, k, wallProb) => {
        const g = Array.from({ length: rows }, () =>
          Array.from({ length: cols }, () => (r.bool(wallProb) ? '1' : '0'))
        );
        g[0][0] = '0'; g[rows - 1][cols - 1] = '0';
        return `${rows} ${cols} ${k}\n${g.map((row) => row.join('')).join('\n')}`;
      };
      out.push(makeProblem({
        parentSlug: 'bfs-maze', partNo: 4, grade: 6,
        title: 'BFS：最多穿墙 k 次的最短路',
        desc: '一个 `n × m` 的 `01` 迷宫（`0` 是空地，`1` 是墙，字符紧密相连无空格）。你从左上角 `(1, 1)` 出发走到右下角 `(n, m)`，每步可以上下左右移动一格，但最多只能**击穿 `k` 堵墙**（走过 `1` 格子消耗 `1` 次穿墙机会）。求最少步数；若无法到达输出 `-1`。',
        input: '第一行三个整数 `n m k`。\n接下来 `n` 行，每行一个长度为 `m` 的 `01` 字符串。',
        output: '一行一个整数，表示最少步数，或 `-1`。',
        range: '1 ≤ n, m ≤ 60，0 ≤ k ≤ 10，保证起点和终点均为 `0`。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct State {
    int x, y, used;
};

int distArr[62][62][12];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m, K;
    cin >> n >> m >> K;
    vector<string> g(n);
    for (int i = 0; i < n; ++i) cin >> g[i];
    memset(distArr, -1, sizeof(distArr));
    queue<State> q;
    distArr[0][0][0] = 0;
    q.push({0, 0, 0});
    const int dx[4] = {-1, 1, 0, 0};
    const int dy[4] = {0, 0, -1, 1};
    while (!q.empty()) {
        State cur = q.front(); q.pop();
        int d0 = distArr[cur.x][cur.y][cur.used];
        if (cur.x == n - 1 && cur.y == m - 1) {
            cout << d0 << '\\n';
            return 0;
        }
        for (int dir = 0; dir < 4; ++dir) {
            int nx = cur.x + dx[dir], ny = cur.y + dy[dir];
            if (nx < 0 || nx >= n || ny < 0 || ny >= m) continue;
            int nused = cur.used + (g[nx][ny] == '1' ? 1 : 0);
            if (nused > K || distArr[nx][ny][nused] != -1) continue;
            distArr[nx][ny][nused] = d0 + 1;
            q.push({nx, ny, nused});
        }
    }
    cout << -1 << '\\n';
    return 0;
}`,
        hints: [
          '普通二维标记 `dist[x][y]` 会出错，因为“早到但穿墙多”可能不如“晚到但穿墙少”！',
          '把状态扩成三维 `(x, y, used)`，表示到达 `(x, y)` 且已经击穿了 `used` 堵墙的最少步数。',
          '分层 BFS 里第一次出队抵达终点 `(n-1, m-1)` 的任意 `used <= K` 状态就是最短步数。',
        ],
        cases: [
          ['穿墙抄近道', '3 3 1\n010\n010\n000'],
          ['不能穿墙绕路', '3 3 0\n010\n010\n000'],
          ['墙太厚过不去', '3 3 1\n010\n110\n000'],
          ['单格迷宫', '1 1 0\n0'],
          ['连续穿两墙', '1 4 2\n0110'],
          ['连续两墙只能穿1', '1 4 1\n0110'],
          ['全墙仅首尾0', '3 3 3\n011\n111\n110'],
          ['全墙差1次', '3 3 2\n011\n111\n110'],
          ['状态覆盖经典陷阱', '5 5 1\n00000\n11110\n00010\n01110\n00000'],
          ['k充足直接曼哈顿', '5 5 10\n01111\n11111\n11111\n11111\n11110'],
          ['中小k=2', mkWall(15, 15, 2, 0.38)],
          ['中小k=0', mkWall(15, 15, 0, 0.35)],
          ['中等k=4', mkWall(25, 25, 4, 0.45)],
          ['中等k=1不可达', mkWall(25, 25, 1, 0.58)],
          ['四十方阵k=3', mkWall(40, 40, 3, 0.42)],
          ['五十方阵k=6', mkWall(50, 50, 6, 0.50)],
          ['六十方阵k=10压力', mkWall(60, 60, 10, 0.55)],
          ['六十方阵k=0压力', mkWall(60, 60, 0, 0.25)],
        ],
      }));
    }

    // P5: BFS：带钥匙和门的迷宫最短路
    {
      const r = makeRng('bfs-maze-e');
      const mkKeyMaze = (rows, cols, nKeys, wallProb) => {
        const g = Array.from({ length: rows }, () =>
          Array.from({ length: cols }, () => (r.bool(wallProb) ? '#' : '.'))
        );
        g[0][0] = 'S'; g[rows - 1][cols - 1] = 'E';
        for (let k = 0; k < nKeys; k++) {
          let x = r.int(0, rows - 1), y = r.int(0, cols - 1);
          while (g[x][y] !== '.' && g[x][y] !== '#') { x = r.int(0, rows - 1); y = r.int(0, cols - 1); }
          g[x][y] = String.fromCharCode(97 + k);
          let dx = r.int(0, rows - 1), dy = r.int(0, cols - 1);
          while (g[dx][dy] !== '.' && g[dx][dy] !== '#') { dx = r.int(0, rows - 1); dy = r.int(0, cols - 1); }
          g[dx][dy] = String.fromCharCode(65 + k);
        }
        return `${rows} ${cols}\n${g.map((row) => row.join('')).join('\n')}`;
      };
      out.push(makeProblem({
        parentSlug: 'bfs-maze', partNo: 5, grade: 6,
        title: 'BFS：带钥匙和门的迷宫最短路',
        desc: '一张 `n × m` 的迷宫地图：\n\n- `.` 是空地，`#` 是墙；\n- `S` 是起点，`E` 是终点；\n- 小写字母 `a`–`e` 是对应钥匙（经过自动拾取，可重复保留）；\n- 大写字母 `A`–`E` 是对应的门，只有持有对应小写钥匙才能通过。\n\n求从 `S` 走到 `E` 的最少步数；若无法到达输出 `-1`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `n` 行，每行一个长度为 `m` 的字符串。',
        output: '一行一个整数，表示最少步数，或 `-1`。',
        range: '1 ≤ n, m ≤ 40，钥匙与门最多涉及 `a`–`e` 共 5 种。',
        code: `#include <bits/stdc++.h>
using namespace std;

struct Node {
    int x, y, mask;
};

int distM[42][42][32];

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<string> g(n);
    int sx = 0, sy = 0;
    for (int i = 0; i < n; ++i) {
        cin >> g[i];
        for (int j = 0; j < m; ++j)
            if (g[i][j] == 'S') { sx = i; sy = j; }
    }
    memset(distM, -1, sizeof(distM));
    queue<Node> q;
    distM[sx][sy][0] = 0;
    q.push({sx, sy, 0});
    const int dx[4] = {-1, 1, 0, 0};
    const int dy[4] = {0, 0, -1, 1};
    while (!q.empty()) {
        Node cur = q.front(); q.pop();
        int d0 = distM[cur.x][cur.y][cur.mask];
        if (g[cur.x][cur.y] == 'E') {
            cout << d0 << '\\n';
            return 0;
        }
        for (int dir = 0; dir < 4; ++dir) {
            int nx = cur.x + dx[dir], ny = cur.y + dy[dir];
            if (nx < 0 || nx >= n || ny < 0 || ny >= m) continue;
            char c = g[nx][ny];
            if (c == '#') continue;
            int nmask = cur.mask;
            if (c >= 'A' && c <= 'E') {
                if (!((nmask >> (c - 'A')) & 1)) continue;
            } else if (c >= 'a' && c <= 'e') {
                nmask |= (1 << (c - 'a'));
            }
            if (distM[nx][ny][nmask] != -1) continue;
            distM[nx][ny][nmask] = d0 + 1;
            q.push({nx, ny, nmask});
        }
    }
    cout << -1 << '\\n';
    return 0;
}`,
        hints: [
          '只有 5 种钥匙 `a..e`，可以用一个 5 位二进制数 `mask`（0..31）表示当前已拿到的钥匙集合。',
          '把 BFS 状态定义为 `(x, y, mask)`，走上小写字母时执行 `nmask |= (1 << (c - \'a\'))`。',
          '遇到大写字母门时，用 `(nmask >> (c - \'A\')) & 1` 检查是否已经拿到对应钥匙，没有就跳过。',
        ],
        cases: [
          ['拿钥匙再开门', '3 3\nSa#\n.#A\n..E'],
          ['回头拿钥匙经典', '1 5\na.SBE'],
          ['折返拿钥匙成功', '3 5\n.a#..\n..S#A\n.#..E'],
          ['有门无钥匙', '2 3\nS#A\n..E'],
          ['相邻直接到达', '1 2\nSE'],
          ['多门绕开不拿', '3 4\nS..E\n#AB#\n#ab#'],
          ['两钥匙顺序解锁', '1 7\na.SAbBE'],
          ['三钥匙串联', '5 5\nSa#b#\n#A#B#\n#.#C#\n#c..#\n####E'],
          ['钥匙在门后死锁', '1 5\nS.AaE'],
          ['重复经过同格不同状态', '3 3\n.a.\n.S.\n#AE'],
          ['五钥匙全开', '2 11\nS.a.b.c.d.e\n#ABCDE....E'],
          ['双路选近', '5 5\nS.aAE\n.###.\n.bB..\n.###.\n.....'],
          ['中等随机2钥匙', mkKeyMaze(12, 12, 2, 0.25)],
          ['中等随机3钥匙', mkKeyMaze(15, 15, 3, 0.28)],
          ['中等密墙无解', mkKeyMaze(15, 15, 4, 0.45)],
          ['二十五方阵4钥匙', mkKeyMaze(25, 25, 4, 0.26)],
          ['三十方阵5钥匙', mkKeyMaze(30, 30, 5, 0.24)],
          ['三十五方阵5钥匙', mkKeyMaze(35, 35, 5, 0.26)],
          ['四十方阵5钥匙1', mkKeyMaze(40, 40, 5, 0.22)],
          ['四十方阵5钥匙2', mkKeyMaze(40, 40, 5, 0.30)],
        ],
      }));
    }
  }

  // =========================================================================
  // 10. dp-pack (Grade 6, 01 背包)
  // =========================================================================
  {
    const mkItems = (r, n, W, wLo, wHi, vLo, vHi) => {
      const lines = [`${n} ${W}`];
      for (let i = 0; i < n; i++) lines.push(`${r.int(wLo, wHi)} ${r.int(vLo, vHi)}`);
      return lines.join('\n');
    };

    // P1: 动态规划：01 背包（装箱）
    {
      const r = makeRng('dp-pack');
      out.push(makeProblem({
        parentSlug: 'dp-pack', partNo: 1, grade: 6,
        title: '动态规划：01 背包（装箱）',
        desc: '共有 `n` 件物品，第 `i` 件重量为 `w_i`、价值为 `v_i`。每件物品最多选一次，背包总容量上限为 `W`。请计算能装进背包的最大总价值。',
        input: '第一行两个整数 `n` 和 `W`。\n接下来 `n` 行，每行两个整数 `w v`。',
        output: '一行一个整数，表示最大总价值（使用 `long long`）。',
        range: '1 ≤ n ≤ 100，1 ≤ W ≤ 50000，1 ≤ w ≤ W，1 ≤ v ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = W; j >= w; --j) {
            long long cand = dp[j - w] + v;
            if (cand > dp[j]) dp[j] = cand;
        }
    }
    cout << dp[W] << '\\n';
    return 0;
}`,
        hints: [
          '设一维数组 `dp[j]` 表示容量不超过 `j` 时的最大价值，全部初始化为 `0`。',
          '处理每件物品时，内层循环必须从 `W` **倒着**枚举到 `w`，确保每件物品只被选一次。',
          '单件价值可达 `10^9`，总和可达 `10^{11}`，务必使用 `long long`。',
        ],
        cases: [
          ['三件经典', '3 4\n1 15\n3 20\n4 30'],
          ['四件装箱', '4 8\n2 3\n3 4\n4 5\n5 6'],
          ['大价值防溢出', '3 10\n4 1000000000\n5 1000000000\n6 1500000000'],
          ['单件恰好装满', '1 5\n5 42'],
          ['全选不超重', '4 100\n10 5\n20 8\n30 9\n40 12'],
          ['每件都重于半箱', '3 10\n6 10\n7 15\n8 12'],
          ['性价比陷阱', '3 10\n6 12\n5 9\n5 9'],
          ['中等随机1', mkItems(r, 20, 100, 1, 30, 1, 100)],
          ['中等随机2', mkItems(r, 40, 500, 5, 100, 10, 1000)],
          ['大价值中等', mkItems(r, 50, 2000, 10, 500, 100000000, 1000000000)],
          ['满物品大容量', mkItems(r, 100, 20000, 100, 3000, 1000000, 1000000000)],
          ['最大规模压力', mkItems(r, 100, 50000, 200, 8000, 500000000, 1000000000)],
        ],
      }));
    }

    // P2: 动态规划：刚好装满背包
    {
      const r = makeRng('dp-pack-b');
      out.push(makeProblem({
        parentSlug: 'dp-pack', partNo: 2, grade: 6,
        title: '动态规划：刚好装满背包',
        desc: '仍然有 `n` 件物品（重量 `w_i`、价值 `v_i`，每件最多选一次），但这一题要求选出的物品总重量**恰好等于** `W`。求能得到的最大总价值；如果没有任何组合能恰好装满，输出 `-1`。',
        input: '第一行两个整数 `n` 和 `W`。\n接下来 `n` 行，每行两个整数 `w v`。',
        output: '一行一个整数：恰好装满时的最大价值，或无解时输出 `-1`。',
        range: '1 ≤ n ≤ 100，1 ≤ W ≤ 50000，1 ≤ w ≤ W，1 ≤ v ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, -1);
    dp[0] = 0;
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = W; j >= w; --j) {
            if (dp[j - w] != -1) {
                long long cand = dp[j - w] + v;
                if (cand > dp[j]) dp[j] = cand;
            }
        }
    }
    cout << dp[W] << '\\n';
    return 0;
}`,
        hints: [
          '和普通 01 背包最大的区别在于**初始化**：只有容量 `0` 合法（`dp[0] = 0`），其余状态全部初始化为 `-1`（表示不可达）。',
          '转移时必须先判断 `dp[j - w] != -1`，只有能恰好凑出 `j - w` 的状态才允许加上当前物品。',
          '内层依然从 `W` 倒序到 `w`，最后直接输出 `dp[W]`（凑不出自然就是 `-1`）。',
        ],
        cases: [
          ['恰好能凑满', '3 5\n2 3\n3 4\n4 10'],
          ['无法恰好凑满', '3 5\n2 10\n4 20\n6 30'],
          ['奇偶无解', '3 7\n2 5\n4 9\n6 15'],
          ['单件刚好', '1 10\n10 999'],
          ['单件不够', '1 10\n9 999'],
          ['全选恰好', '3 6\n1 10\n2 20\n3 30'],
          ['大价值防溢出', '4 10\n5 1000000000\n5 1000000000\n4 1500000000\n6 1500000000'],
          ['小偶无解', '4 15\n2 3\n4 5\n6 7\n8 9'],
          ['中等随机可凑', mkItems(r, 25, 100, 1, 20, 10, 500)],
          ['中等随机偶权奇W', mkItems(r, 30, 101, 2, 20, 10, 500).replace(/^30 101\n([\s\S]*)$/, (m, rest) => '30 101\n' + rest.split('\n').map((ln) => { const [w, v] = ln.split(' '); return `${Number(w) * 2} ${v}`; }).join('\n'))],
          ['五十物品随机', mkItems(r, 50, 1000, 10, 150, 1000, 1000000)],
          ['百件大价值', mkItems(r, 100, 10000, 50, 500, 100000000, 1000000000)],
          ['百件无解压力', (() => { const l = ['100 49999']; for (let i = 0; i < 100; i++) l.push(`${r.int(1, 500) * 2} ${r.int(1, 1000000000)}`); return l.join('\n'); })()],
          ['最大规模压力', mkItems(r, 100, 50000, 100, 3000, 100000000, 1000000000)],
        ],
      }));
    }

    // P3: 动态规划：装满背包的方案数
    {
      const r = makeRng('dp-pack-c');
      const mkW = (n, W, wLo, wHi) => `${n} ${W}\n${r.arr(n, wLo, wHi).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'dp-pack', partNo: 3, grade: 6,
        title: '动态规划：装满背包的方案数',
        desc: '有 `n` 件不同的物品，第 `i` 件重量为 `w_i`（每件最多选一次）。请问从这 `n` 件物品中挑选一个子集，使其总重量**恰好等于** `W` 的方案数是多少？答案对 `1000000007` 取模。',
        input: '第一行两个整数 `n` 和 `W`。\n第二行 `n` 个正整数 `w_1 .. w_n`。',
        output: '一行一个整数，表示恰好装满 `W` 的方案数模 `1000000007`。',
        range: '1 ≤ n ≤ 200，0 ≤ W ≤ 20000，1 ≤ w_i ≤ 20000。',
        code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, 0);
    dp[0] = 1;
    for (int i = 0; i < n; ++i) {
        int w;
        cin >> w;
        for (int j = W; j >= w; --j) {
            dp[j] += dp[j - w];
            if (dp[j] >= MOD) dp[j] -= MOD;
        }
    }
    cout << dp[W] << '\\n';
    return 0;
}`,
        hints: [
          '计数型 01 背包：`dp[j]` 表示总重量恰好为 `j` 的方案数，初始化 `dp[0] = 1`（什么都不选算 1 种）。',
          '状态转移由取最大值变成加法：`dp[j] = (dp[j] + dp[j - w]) % MOD`。',
          '内层循环仍须从 `W` 倒着走到 `w`；若物品重量 `w > W` 则内层循环自然跳过。',
        ],
        cases: [
          ['经典五件凑5', '5 5\n1 2 3 4 5'],
          ['全1凑3', '5 3\n1 1 1 1 1'],
          ['目标为0', '4 0\n1 2 3 4'],
          ['无解为零', '3 5\n2 4 6'],
          ['物品都超重', '3 5\n6 7 8'],
          ['单件恰好', '1 7\n7'],
          ['组合数取模测试', `35 17\n${Array(35).fill(1).join(' ')}`],
          ['重值混合', '8 6\n1 1 2 2 3 3 4 4'],
          ['中等随机1', mkW(25, 50, 1, 10)],
          ['中等随机2', mkW(40, 100, 1, 20)],
          ['六十全1超MOD', `60 30\n${Array(60).fill(1).join(' ')}`],
          ['百件随机', mkW(100, 500, 1, 40)],
          ['百五十全小权', mkW(150, 2000, 1, 30)],
          ['两百奇偶无解', `200 19999\n${Array.from({ length: 200 }, () => r.int(1, 500) * 2).join(' ')}`],
          ['两百满限1', mkW(200, 10000, 10, 200)],
          ['两百满限2', mkW(200, 20000, 1, 300)],
        ],
      }));
    }

    // P4: 动态规划：完全背包无限供应
    {
      const r = makeRng('dp-pack-d');
      out.push(makeProblem({
        parentSlug: 'dp-pack', partNo: 4, grade: 6,
        title: '动态规划：完全背包无限供应',
        desc: '商店里有 `n` 种物品，第 `i` 种重量为 `w_i`、价值为 `v_i`，每种物品都有**无限多件**可以重复挑选。背包总容量为 `W`，请问最多能装下多大总价值的物品？',
        input: '第一行两个整数 `n` 和 `W`。\n接下来 `n` 行，每行两个整数 `w v`。',
        output: '一行一个整数，表示最大总价值（使用 `long long`）。',
        range: '1 ≤ n ≤ 100，1 ≤ W ≤ 50000，1 ≤ w ≤ W，1 ≤ v ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w;
        long long v;
        cin >> w >> v;
        for (int j = w; j <= W; ++j) {
            long long cand = dp[j - w] + v;
            if (cand > dp[j]) dp[j] = cand;
        }
    }
    cout << dp[W] << '\\n';
    return 0;
}`,
        hints: [
          '完全背包与 01 背包在一维数组上的唯一区别是内层循环方向：完全背包要**正着**从 `w` 枚举到 `W`。',
          '正序更新时，`dp[j - w]` 可能已经包含了一件或多件当前物品，刚好实现了“每种物品无限选”。',
          '注意答案上限可能达到 `W × 10^9 ≈ 5 × 10^{13}`，必须使用 `long long`。',
        ],
        cases: [
          ['重复拿更划算', '3 6\n2 5\n3 6\n4 9'],
          ['单种无限拿', '1 10\n3 7'],
          ['组合最优', '3 10\n3 4\n4 5\n5 7'],
          ['贪心性价比失败', '2 10\n6 13\n5 10'],
          ['超大防溢出', '2 50000\n1 1000000000\n2 1500000000'],
          ['重量1兜底', '4 15\n1 2\n4 9\n6 14\n10 22'],
          ['全都不划算不如单种', '4 20\n3 10\n4 12\n5 14\n7 20'],
          ['相同重量取大值', '4 8\n2 1\n2 5\n2 3\n2 4'],
          ['中等随机1', mkItems(r, 15, 100, 1, 30, 1, 100)],
          ['中等随机2', mkItems(r, 30, 500, 5, 100, 10, 500)],
          ['大价值中等', mkItems(r, 40, 2000, 10, 300, 100000, 1000000000)],
          ['质数重量混合', '5 1000\n7 10\n11 16\n13 19\n17 25\n23 34'],
          ['六十物品万容量', mkItems(r, 60, 10000, 50, 1000, 1000000, 1000000000)],
          ['百件小容量', mkItems(r, 100, 1000, 5, 200, 1, 100000)],
          ['百件两万容量', mkItems(r, 100, 20000, 100, 2000, 1000000, 1000000000)],
          ['百件极端大价值', mkItems(r, 100, 30000, 10, 500, 500000000, 1000000000)],
          ['满限全随机1', mkItems(r, 100, 50000, 200, 5000, 1000000, 1000000000)],
          ['满限全随机2', mkItems(r, 100, 50000, 100, 10000, 100000000, 1000000000)],
        ],
      }));
    }

    // P5: 动态规划：二进制拆分多重背包
    {
      const r = makeRng('dp-pack-e');
      const mkMulti = (n, W, wLo, wHi, vLo, vHi, cLo, cHi) => {
        const lines = [`${n} ${W}`];
        for (let i = 0; i < n; i++) {
          lines.push(`${r.int(wLo, wHi)} ${r.int(vLo, vHi)} ${r.int(cLo, cHi)}`);
        }
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'dp-pack', partNo: 5, grade: 6,
        title: '动态规划：二进制拆分多重背包',
        desc: '共有 `n` 种物品，第 `i` 种重量为 `w_i`、价值为 `v_i`，且**最多只能选 `c_i` 件**。背包总容量为 `W`。请计算最大总价值。\n\n提示：使用“二进制拆分”把每一种物品拆成 `O(log c_i)` 个 01 背包物品再转移，才能在大数量下高效通过。',
        input: '第一行两个整数 `n` 和 `W`。\n接下来 `n` 行，每行三个整数 `w v c`。',
        output: '一行一个整数，表示最大总价值（使用 `long long`）。',
        range: '1 ≤ n ≤ 100，1 ≤ W ≤ 10000，1 ≤ w ≤ W，1 ≤ v ≤ 10^6，1 ≤ c ≤ 1000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, W;
    cin >> n >> W;
    vector<long long> dp(W + 1, 0);
    for (int i = 0; i < n; ++i) {
        int w, c;
        long long v;
        cin >> w >> v >> c;
        for (int k = 1; c > 0; k <<= 1) {
            int take = min(k, c);
            int nw = take * w;
            long long nv = take * v;
            if (nw <= W) {
                for (int j = W; j >= nw; --j) {
                    long long cand = dp[j - nw] + nv;
                    if (cand > dp[j]) dp[j] = cand;
                }
            }
            c -= take;
        }
    }
    cout << dp[W] << '\\n';
    return 0;
}`,
        hints: [
          '任何正整数 `c` 都可以拆成 `1, 2, 4, ..., 2^t` 以及剩下的余数 `rem` 之和，且这些数能组合出 `0..c` 中的任意一个数量。',
          '把每捆 `take` 件打包成一个虚拟物品，重量 `take * w`、价值 `take * v`，然后按标准 01 背包（倒序）更新。',
          '注意当 `take * w > W` 时可直接跳过该捆，避免无意义的循环和整数溢出。',
        ],
        cases: [
          ['三种有限数量', '3 10\n2 3 3\n3 4 2\n4 5 1'],
          ['数量受限不如完全', '2 10\n2 10 2\n3 12 3'],
          ['全部数量为1退化01', '4 8\n2 3 1\n3 4 1\n4 5 1\n5 6 1'],
          ['单种大批', '1 100\n3 7 30'],
          ['数量超出容量上限', '2 15\n4 9 1000\n5 11 1000'],
          ['凑满测试', '3 15\n1 1 5\n2 3 3\n5 10 1'],
          ['大数防溢出', '2 10000\n10 1000000 1000\n11 1000000 1000'],
          ['余数拆包边界', '1 14\n1 5 13'],
          ['全刚好用尽', '3 20\n2 4 3\n3 7 2\n4 9 2'],
          ['中小随机1', mkMulti(10, 50, 1, 15, 1, 100, 1, 10)],
          ['中小随机2', mkMulti(20, 200, 5, 40, 10, 500, 1, 20)],
          ['五十种小数量', mkMulti(50, 1000, 10, 100, 100, 10000, 1, 10)],
          ['五十种大数量', mkMulti(50, 2000, 5, 80, 100, 100000, 50, 500)],
          ['八十种混合', mkMulti(80, 5000, 20, 300, 1000, 1000000, 10, 200)],
          ['十种满数量', mkMulti(10, 10000, 5, 50, 1000, 1000000, 900, 1000)],
          ['百件小c', mkMulti(100, 5000, 10, 500, 1000, 1000000, 1, 5)],
          ['百件中c', mkMulti(100, 8000, 30, 400, 10000, 1000000, 20, 100)],
          ['百件全大c压力1', mkMulti(100, 10000, 10, 200, 100000, 1000000, 500, 1000)],
          ['百件全大c压力2', mkMulti(100, 10000, 50, 500, 500000, 1000000, 800, 1000)],
          ['最大容量全满拆包', mkMulti(100, 10000, 1, 100, 10000, 1000000, 999, 1000)],
        ],
      }));
    }
  }

  // =========================================================================
  // 11. prime-sieve (Grade 6, 数论-素数筛)
  // =========================================================================
  {
    // P1: 数论：筛出素数
    out.push(makeProblem({
      parentSlug: 'prime-sieve', partNo: 1, grade: 6,
      title: '数论：筛出素数',
      desc: '使用埃拉托斯特尼筛法，计算 `1` 到 `n`（包含 `n`）之间一共有多少个素数。',
      input: '一行一个正整数 `n`。',
      output: '一行一个整数，表示不超过 `n` 的素数个数。',
      range: '1 ≤ n ≤ 1000000。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<char> comp(n + 1, 0);
    int cnt = 0;
    for (int i = 2; i <= n; ++i) {
        if (comp[i]) continue;
        ++cnt;
        if ((long long)i * i <= n) {
            for (long long j = (long long)i * i; j <= n; j += i)
                comp[(int)j] = 1;
        }
    }
    cout << cnt << '\\n';
    return 0;
}`,
      hints: [
        '开标记数组 `comp` 记录合数；从 `2` 枚举到 `n`，没被标记的 `i` 就是素数。',
        '找到素数 `i` 后，只需从 `i * i` 开始按步长 `i` 划掉它的倍数（更小的倍数已被更小素数划过）。',
        '计算 `i * i` 时记得强转 `(long long)`，防止 `i` 接近 `10^5` 时乘法溢出。',
      ],
      cases: [
        ['10以内4个', '10'], ['100以内25个', '100'], ['最小边界1', '1'],
        ['最小素数2', '2'], ['合数4', '4'], ['30', '30'],
        ['1000以内', '1000'], ['10000以内', '10000'], ['100000以内', '100000'],
        ['500000以内', '500000'], ['999983素数边界', '999983'], ['一百万压力', '1000000'],
      ],
    }));

    // P2: 数论：n 以内最大的素数
    out.push(makeProblem({
      parentSlug: 'prime-sieve', partNo: 2, grade: 6,
      title: '数论：n 以内最大的素数',
      desc: '使用筛法找出 `1` 到 `n` 之间**最大**的那个素数（包含 `n` 本身）。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示不超过 `n` 的最大素数。',
      range: '2 ≤ n ≤ 1000000。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<char> comp(n + 1, 0);
    int last = 2;
    for (int i = 2; i <= n; ++i) {
        if (comp[i]) continue;
        last = i;
        if ((long long)i * i <= n) {
            for (long long j = (long long)i * i; j <= n; j += i)
                comp[(int)j] = 1;
        }
    }
    cout << last << '\\n';
    return 0;
}`,
      hints: [
        '沿用埃氏筛法：每发现一个素数 `i`，就更新 `last = i`。',
        '也可以筛完后从 `n` 倒着找第一个未被标记的数，两者都能正确处理 `n` 本身就是素数的情况。',
        '注意 `i * i` 用 `long long` 避免溢出。',
      ],
      cases: [
        ['合数10', '10'], ['素数13', '13'], ['最小2', '2'], ['3', '3'],
        ['合数4', '4'], ['25', '25'], ['100', '100'], ['1000', '1000'],
        ['9973本身素数', '9973'], ['10000', '10000'], ['100000', '100000'],
        ['500000', '500000'], ['999982差1', '999982'], ['一百万压力', '1000000'],
      ],
    }));

    // P3: 数论：素数的和
    out.push(makeProblem({
      parentSlug: 'prime-sieve', partNo: 3, grade: 6,
      title: '数论：素数的和',
      desc: '使用筛法计算 `1` 到 `n`（包含 `n`）之间所有素数之和。',
      input: '一行一个整数 `n`。',
      output: '一行一个整数，表示所有不超过 `n` 的素数之和（用 `long long`）。',
      range: '2 ≤ n ≤ 1000000。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<char> comp(n + 1, 0);
    long long sum = 0;
    for (int i = 2; i <= n; ++i) {
        if (comp[i]) continue;
        sum += i;
        if ((long long)i * i <= n) {
            for (long long j = (long long)i * i; j <= n; j += i)
                comp[(int)j] = 1;
        }
    }
    cout << sum << '\\n';
    return 0;
}`,
      hints: [
        '一百万以内的素数总和超过三百七十亿，必须使用 `long long` 存储累加和。',
        '每当枚举到未被划掉的 `i`，将其加进 `sum`，再从 `i * i` 开始划掉倍数。',
        '不要忘记 `n` 本身也可能是素数，外层循环条件是 `i <= n`。',
      ],
      cases: [
        ['10以内素数和17', '10'], ['20以内', '20'], ['最小2', '2'], ['3', '3'],
        ['50', '50'], ['100', '100'], ['500', '500'], ['1000', '1000'],
        ['5000', '5000'], ['10000', '10000'], ['50000', '50000'], ['100000', '100000'],
        ['300000', '300000'], ['500000', '500000'], ['777777', '777777'], ['一百万压力', '1000000'],
      ],
    }));

    // P4: 数论：区间筛统计素数个数
    out.push(makeProblem({
      parentSlug: 'prime-sieve', partNo: 4, grade: 6,
      title: '数论：区间筛统计素数个数',
      desc: '给定大区间 `[L, R]`，其中 `L` 和 `R` 可能高达 `10^{12}`，但区间长度 `R - L ≤ 100000`。请使用**区间筛法**统计 `[L, R]` 内一共有多少个素数。',
      input: '一行两个整数 `L` 和 `R`。',
      output: '一行一个整数，表示区间 `[L, R]` 内的素数个数。',
      range: '1 ≤ L ≤ R ≤ 10^12，R - L ≤ 100000。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long L, R;
    cin >> L >> R;
    int lim = (int)sqrt((double)R) + 1;
    while ((long long)lim * lim <= R) ++lim;
    vector<char> small(lim + 1, 0);
    vector<int> primes;
    for (int i = 2; i <= lim; ++i) {
        if (small[i]) continue;
        primes.push_back(i);
        if ((long long)i * i <= lim) {
            for (long long j = (long long)i * i; j <= lim; j += i)
                small[(int)j] = 1;
        }
    }
    int len = (int)(R - L + 1);
    vector<char> seg(len, 0);
    if (L == 1) seg[0] = 1;
    for (size_t k = 0; k < primes.size(); ++k) {
        long long p = primes[k];
        long long start = max(p * p, ((L + p - 1) / p) * p);
        for (long long x = start; x <= R; x += p)
            seg[(int)(x - L)] = 1;
    }
    int cnt = 0;
    for (int i = 0; i < len; ++i)
        if (!seg[i]) ++cnt;
    cout << cnt << '\\n';
    return 0;
}`,
      hints: [
        '任何不超过 `R` 的合数，至少有一个不超过 `√R` 的质因数。先用普通筛法求出 `[2, √R]` 的所有小素数。',
        '用偏移下标数组 `seg[x - L]` 表示大区间 `[L, R]` 的筛表。特别注意 `L == 1` 时 `1` 不是素数，需手动标记 `seg[0] = 1`！',
        '每个小素数 `p` 在 `[L, R]` 中第一个要划掉的倍数是 `max(p * p, ceil(L / p) * p)`，这样不会误把小素数自己划掉。',
      ],
      cases: [
        ['含1的小区间', '1 10'],
        ['常规区间', '10 30'],
        ['单一素数', '17 17'],
        ['单一合数', '1 1'],
        ['单一偶数', '4 4'],
        ['质数间隙', '24 28'],
        ['从2开始', '2 100'],
        ['百万附近', '999900 1000000'],
        ['十亿附近小段', '1000000000 1000001000'],
        ['十亿附近10万段', '1000000000 1000100000'],
        ['完全平方数边界', '999980000000 999980001000'],
        ['百亿区间1', '10000000000 10000050000'],
        ['百亿单点大素数', '10000000019 10000000019'],
        ['百亿单点合数', '99999999999 99999999999'],
        ['千亿区间', '500000000000 500000050000'],
        ['万亿前段', '999999000000 999999100000'],
        ['万亿末尾满限', '999999900000 1000000000000'],
        ['最大单点', '1000000000000 1000000000000'],
      ],
    }));

    // P5: 数论：线性筛求区间欧拉函数和
    out.push(makeProblem({
      parentSlug: 'prime-sieve', partNo: 5, grade: 6,
      title: '数论：线性筛求区间欧拉函数和',
      desc: '欧拉函数 `φ(x)` 表示 `1` 到 `x` 中与 `x` 互质的正整数个数（例如 `φ(1) = 1`，`φ(6) = 2`）。给定区间 `[L, R]`，请使用**线性筛（欧拉筛）**在 `O(R)` 时间内预处理并计算 `∑_{i=L}^{R} φ(i)`。',
      input: '一行两个整数 `L` 和 `R`。',
      output: '一行一个整数，表示区间内欧拉函数之和（使用 `long long`）。',
      range: '1 ≤ L ≤ R ≤ 500000。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int L, R;
    cin >> L >> R;
    vector<char> comp(R + 1, 0);
    vector<int> phi(R + 1, 0), primes;
    phi[1] = 1;
    for (int i = 2; i <= R; ++i) {
        if (!comp[i]) {
            primes.push_back(i);
            phi[i] = i - 1;
        }
        for (size_t k = 0; k < primes.size(); ++k) {
            int p = primes[k];
            if ((long long)i * p > R) break;
            comp[i * p] = 1;
            if (i % p == 0) {
                phi[i * p] = phi[i] * p;
                break;
            } else {
                phi[i * p] = phi[i] * (p - 1);
            }
        }
    }
    long long ans = 0;
    for (int i = L; i <= R; ++i) ans += phi[i];
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '线性筛的核心性质：每个合数只会被它的**最小质因数 `p`** 筛掉一次。',
        '素数满足 `φ(p) = p - 1`；若 `i % p == 0`，则 `p` 已是 `i` 的因子，`φ(i * p) = φ(i) * p` 且立刻 `break`。',
        '若 `i % p != 0`，则 `i` 与 `p` 互质，由积性性质得 `φ(i * p) = φ(i) * (p - 1)`。累加和会很大，记得用 `long long`。',
      ],
      cases: [
        ['前5项和', '1 5'], ['6到10', '6 10'], ['单独1', '1 1'], ['单独素数17', '17 17'],
        ['单独合数12', '12 12'], ['1到10', '1 10'], ['1到20', '1 20'], ['1到100', '1 100'],
        ['50到150', '50 150'], ['1到1000', '1 1000'], ['500到2000', '500 2000'], ['1到5000', '1 5000'],
        ['1到10000', '1 10000'], ['10000到30000', '10000 30000'], ['1到50000', '1 50000'],
        ['1到100000', '1 100000'], ['100000到200000', '100000 200000'], ['1到300000', '1 300000'],
        ['250000到500000', '250000 500000'], ['1到500000满限', '1 500000'],
      ],
    }));
  }

  // =========================================================================
  // 12. tree-traverse (Grade 6, 二叉树)
  // =========================================================================
  {
    const mkBinTree = (r, n, style = 'random') => {
      const lc = Array(n).fill(-1);
      const rc = Array(n).fill(-1);
      if (style === 'chainL') {
        for (let i = 0; i < n - 1; i++) lc[i] = i + 1;
      } else if (style === 'chainR') {
        for (let i = 0; i < n - 1; i++) rc[i] = i + 1;
      } else if (style === 'complete') {
        for (let i = 0; i < n; i++) {
          if (2 * i + 1 < n) lc[i] = 2 * i + 1;
          if (2 * i + 2 < n) rc[i] = 2 * i + 2;
        }
      } else {
        const avail = [0];
        for (let i = 1; i < n; i++) {
          const idx = r.int(0, avail.length - 1);
          const p = avail[idx];
          if (lc[p] === -1 && rc[p] === -1) {
            if (r.bool(0.5)) lc[p] = i; else rc[p] = i;
          } else if (lc[p] === -1) {
            lc[p] = i;
            avail.splice(idx, 1);
          } else {
            rc[p] = i;
            avail.splice(idx, 1);
          }
          avail.push(i);
        }
      }
      return { lc, rc };
    };
    const fmtTree0 = (lc, rc) => [lc.length, ...lc.map((l, i) => `${l} ${rc[i]}`)].join('\n');
    const mkT = (r, n, style) => { const { lc, rc } = mkBinTree(r, n, style); return fmtTree0(lc, rc); };

    // P1: 二叉树：中序遍历
    {
      const r = makeRng('tree-traverse');
      out.push(makeProblem({
        parentSlug: 'tree-traverse', partNo: 1, grade: 6,
        title: '二叉树：中序遍历',
        desc: '家谱记录了 `n` 位成员（编号 `0` 到 `n - 1`），`0` 号是祖先。表格里写明每位成员的左右两个后代（空缺填 `-1`）。\n\n请你按**中序**规则输出访问序列：每次先走完左支所有后代，再登记本人编号，最后才走右支后代。对于二叉搜索树而言，这样正好能得到有序列表。',
        input: '首行是成员总数 `n`；随后 `n` 行依次对应 `0..n-1`，每行给出两个整数 `lc rc`。',
        output: '单行打印 `n` 个空格分隔的中序编号。',
        range: '1 ≤ n ≤ 1000，空孩子统一用 `-1` 表示。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first = true;

void inorder(int u) {
    if (u == -1) return;
    inorder(lc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
    inorder(rc[u]);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> lc[i] >> rc[i];
    inorder(0);
    cout << '\\n';
    return 0;
}`,
        hints: [
          '递归函数 `inorder(u)` 的终止条件是 `if (u == -1) return;`。',
          '中序顺序固定为：先递归 `lc[u]`，再输出 `u`，最后递归 `rc[u]`。',
          '用布尔标志 `first` 控制输出空格，避免行末多余空格。',
        ],
        cases: [
          ['三节点满树', '3\n1 2\n-1 -1\n-1 -1'],
          ['单节点树', '1\n-1 -1'],
          ['左偏链', '4\n1 -1\n2 -1\n3 -1\n-1 -1'],
          ['右偏链', '4\n-1 1\n-1 2\n-1 3\n-1 -1'],
          ['不平衡小树', '5\n1 2\n-1 3\n4 -1\n-1 -1\n-1 -1'],
          ['完全二叉树7', mkT(r, 7, 'complete')],
          ['完全二叉树31', mkT(r, 31, 'complete')],
          ['随机20节点', mkT(r, 20, 'random')],
          ['随机100节点', mkT(r, 100, 'random')],
          ['右斜链200', mkT(r, 200, 'chainR')],
          ['左斜链500', mkT(r, 500, 'chainL')],
          ['千节点随机压力', mkT(r, 1000, 'random')],
        ],
      }));
    }

    // P2: 二叉树：前序遍历
    {
      const r = makeRng('tree-traverse-b');
      out.push(makeProblem({
        parentSlug: 'tree-traverse', partNo: 2, grade: 6,
        title: '二叉树：前序遍历',
        desc: '文件系统里有一棵带左右子目录的二叉树结构，总共有 `n` 个目录，编号为 `0` 至 `n - 1`，最顶层根目录是 `0`，不存在的子目录写作 `-1`。\n\n扫描时采用**先序（前序）**策略：一进入某个目录就立刻记录它自己，随后深入左侧子目录，最后再去右侧子目录，这恰好适合用来复制或导出整棵目录树。',
        input: '第 1 行为目录个数 `n`。\n接下来 `n` 行，按编号升序描述每个目录的左、右子目录 `left right`。',
        output: '输出一行共 `n` 个整数，代表先序扫描结果，相邻数字用单个空格隔开。',
        range: '1 ≤ n ≤ 1000，不存在的子目录以 `-1` 标记。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first = true;

void preorder(int u) {
    if (u == -1) return;
    if (!first) cout << ' ';
    first = false;
    cout << u;
    preorder(lc[u]);
    preorder(rc[u]);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> lc[i] >> rc[i];
    preorder(0);
    cout << '\\n';
    return 0;
}`,
        hints: [
          '前序顺序为：先输出当前节点 `u`，再递归左子树 `lc[u]`，最后递归右子树 `rc[u]`。',
          '前序遍历的第一个输出永远是根节点 `0`。',
          '注意当 `u == -1` 时直接返回。',
        ],
        cases: [
          ['三节点满树', '3\n1 2\n-1 -1\n-1 -1'],
          ['单节点', '1\n-1 -1'],
          ['左右混偏', '5\n1 2\n3 -1\n-1 4\n-1 -1\n-1 -1'],
          ['只有右孩子', '4\n-1 1\n-1 2\n-1 3\n-1 -1'],
          ['只有左孩子', '4\n1 -1\n2 -1\n3 -1\n-1 -1'],
          ['乱序编号', '4\n3 1\n-1 2\n-1 -1\n-1 -1'],
          ['完全树7', mkT(r, 7, 'complete')],
          ['完全树63', mkT(r, 63, 'complete')],
          ['随机30节点', mkT(r, 30, 'random')],
          ['随机120节点', mkT(r, 120, 'random')],
          ['左链300', mkT(r, 300, 'chainL')],
          ['右链400', mkT(r, 400, 'chainR')],
          ['完全树511', mkT(r, 511, 'complete')],
          ['千节点随机', mkT(r, 1000, 'random')],
        ],
      }));
    }

    // P3: 二叉树：后序遍历
    {
      const r = makeRng('tree-traverse-c');
      out.push(makeProblem({
        parentSlug: 'tree-traverse', partNo: 3, grade: 6,
        title: '二叉树：后序遍历',
        desc: '要安全拆除一棵由 `n` 个模块组成的依赖二叉树（编号 `0` 到 `n - 1`，总控模块 `0` 位于树顶，缺失子模块填 `-1`），必须遵循“先拆左右下属、最后拆自己”的原则。\n\n这个**后序**次序在释放内存和计算表达式语法树的值时最为常用，请你按后序输出全部模块的编号。',
        input: '首行读取模块数 `n`。\n其后 `n` 行分别给出模块 `0` 到 `n - 1` 的左、右依赖项编号。',
        output: '把后序访问得到的 `n` 个模块编号打印在同一行，中间留一个空格。',
        range: '1 ≤ n ≤ 1000，无子模块时输入 `-1`。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first = true;

void postorder(int u) {
    if (u == -1) return;
    postorder(lc[u]);
    postorder(rc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> lc[i] >> rc[i];
    postorder(0);
    cout << '\\n';
    return 0;
}`,
        hints: [
          '后序遍历顺序是：先左子树 `lc[u]`，再右子树 `rc[u]`，最后才输出根节点 `u`。',
          '检查你的输出：最后一个数字一定是整棵树的根 `0`。',
          '递归基仍是 `if (u == -1) return;`。',
        ],
        cases: [
          ['三节点满树', '3\n1 2\n-1 -1\n-1 -1'],
          ['单节点', '1\n-1 -1'],
          ['五节点不对称', '5\n1 2\n-1 3\n4 -1\n-1 -1\n-1 -1'],
          ['纯左链', '4\n1 -1\n2 -1\n3 -1\n-1 -1'],
          ['纯右链', '4\n-1 1\n-1 2\n-1 3\n-1 -1'],
          ['乱序编号', '5\n4 2\n-1 -1\n1 3\n-1 -1\n-1 -1'],
          ['完全树7', mkT(r, 7, 'complete')],
          ['完全树15', mkT(r, 15, 'complete')],
          ['随机25', mkT(r, 25, 'random')],
          ['随机80', mkT(r, 80, 'random')],
          ['完全树127', mkT(r, 127, 'complete')],
          ['随机250', mkT(r, 250, 'random')],
          ['右链350', mkT(r, 350, 'chainR')],
          ['左链500', mkT(r, 500, 'chainL')],
          ['完全树700', mkT(r, 700, 'complete')],
          ['千节点随机', mkT(r, 1000, 'random')],
        ],
      }));
    }

    // P4: 二叉树：求最大深度与宽度
    {
      const r = makeRng('tree-traverse-d');
      out.push(makeProblem({
        parentSlug: 'tree-traverse', partNo: 4, grade: 6,
        title: '二叉树：求最大深度与宽度',
        desc: '假设把一棵 `n` 节点二叉树画在纸上（编号 `0..n-1`，树顶是 `0`，空分支用 `-1` 占位），每一层水平对齐。\n\n我们关心它的两个几何指标：\n- **高度（最大深度）**：从树顶走到最底层叶子一共跨越了几层（只有树顶时记作 `1`）；\n- **最大宽度**：横向人数最多的那一层总共包含多少个节点。\n\n请你利用按层扫描同时统计这两个指标。',
        input: '首行给出节点总量 `n`。\n随后 `n` 行依次列出 `0` 号到 `n - 1` 号的左右分支编号。',
        output: '单独一行两个整数：`height width`，用一个空格分隔。',
        range: '1 ≤ n ≤ 1000，空分支写作 `-1`。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> lc(n), rc(n);
    for (int i = 0; i < n; ++i) cin >> lc[i] >> rc[i];
    queue<int> q;
    q.push(0);
    int maxDepth = 0, maxWidth = 0;
    while (!q.empty()) {
        int sz = (int)q.size();
        ++maxDepth;
        if (sz > maxWidth) maxWidth = sz;
        for (int i = 0; i < sz; ++i) {
            int u = q.front(); q.pop();
            if (lc[u] != -1) q.push(lc[u]);
            if (rc[u] != -1) q.push(rc[u]);
        }
    }
    cout << maxDepth << ' ' << maxWidth << '\\n';
    return 0;
}`,
        hints: [
          '用队列做按层 BFS：每一轮循环开始前先记下当前层的节点数 `sz = q.size()`。',
          '这一层的宽度就是 `sz`，用它更新 `maxWidth`，同时把 `maxDepth` 加 `1`。',
          '然后严格只弹出这 `sz` 个节点并把它们的非空孩子入队，确保层与层之间不会混在一起。',
        ],
        cases: [
          ['三节点满树', '3\n1 2\n-1 -1\n-1 -1'],
          ['单节点深度宽度均1', '1\n-1 -1'],
          ['单链宽1深4', '4\n1 -1\n2 -1\n3 -1\n-1 -1'],
          ['两层不对称', '4\n1 2\n3 -1\n-1 -1\n-1 -1'],
          ['完全树7', mkT(r, 7, 'complete')],
          ['完全树15', mkT(r, 15, 'complete')],
          ['完全树16', mkT(r, 16, 'complete')],
          ['右偏单链10', mkT(r, 10, 'chainR')],
          ['乱序编号', '6\n5 1\n-1 3\n-1 -1\n2 -1\n-1 -1\n4 -1'],
          ['完全树63', mkT(r, 63, 'complete')],
          ['随机40', mkT(r, 40, 'random')],
          ['随机100', mkT(r, 100, 'random')],
          ['完全树255', mkT(r, 255, 'complete')],
          ['随机300', mkT(r, 300, 'random')],
          ['完全树511', mkT(r, 511, 'complete')],
          ['左链800', mkT(r, 800, 'chainL')],
          ['右链1000', mkT(r, 1000, 'chainR')],
          ['千节点随机', mkT(r, 1000, 'random')],
        ],
      }));
    }

    // P5: 二叉树：最大路径和（任意节点起止）
    {
      const r = makeRng('tree-traverse-e');
      const mkWT = (n, style, vLo, vHi) => {
        const { lc, rc } = mkBinTree(r, n, style);
        const vals = r.arr(n, vLo, vHi);
        return [n, ...lc.map((l, i) => `${vals[i]} ${l} ${rc[i]}`)].join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'tree-traverse', partNo: 5, grade: 6,
        title: '二叉树：最大路径和（任意节点起止）',
        desc: '一棵节点编号 `0` 到 `n - 1`、**根节点为 `0`** 的二叉树，每个节点带有一个整数权值 `val_i`（**可能为负数**）。\n\n路径定义为沿父子边相连、不重复经过节点的**非空**序列（可以只含一个节点）。请计算整棵树中所有路径里权值之和的最大值。',
        input: '第一行一个整数 `n`。\n接下来 `n` 行，第 `i` 行三个整数 `val lc rc`（`-1` 表示无孩子）。',
        output: '一行一个整数，表示最大路径和（使用 `long long`）。',
        range: '1 ≤ n ≤ 1000，|val_i| ≤ 10^6。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
long long val[1005], bestAns;

long long dfs(int u) {
    if (u == -1) return 0;
    long long L = max(0LL, dfs(lc[u]));
    long long R = max(0LL, dfs(rc[u]));
    long long through = val[u] + L + R;
    if (through > bestAns) bestAns = through;
    return val[u] + max(L, R);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> val[i] >> lc[i] >> rc[i];
    bestAns = LLONG_MIN;
    dfs(0);
    cout << bestAns << '\\n';
    return 0;
}`,
        hints: [
          '关键区分两个值：函数 `dfs(u)` 返回“从 `u` 向下延伸的一条单链的最大和”（只能选左或右一边）；同时在全局更新“以 `u` 为拐点穿过 `u` 的路径和”。',
          '如果某棵子树提供的单链和是负数，宁可不选它，所以取 `L = max(0LL, dfs(lc[u]))`、`R = max(0LL, dfs(rc[u]))`。',
          '整棵树可能**全是负数节点**，因此 `bestAns` 初始值必须设为 `LLONG_MIN`（或 `val[0]`），绝不能设为 `0`！',
        ],
        cases: [
          ['经典跨根路径', '3\n1 1 2\n2 -1 -1\n3 -1 -1'],
          ['拐点在右子树', '5\n-10 1 2\n9 -1 -1\n20 3 4\n15 -1 -1\n7 -1 -1'],
          ['全部负数选最大单点', '3\n-5 1 2\n-2 -1 -1\n-8 -1 -1'],
          ['单节点负数', '1\n-42 -1 -1'],
          ['单节点正数', '1\n99 -1 -1'],
          ['舍弃负子树', '3\n10 1 2\n-5 -1 -1\n-3 -1 -1'],
          ['穿过负根更优', '3\n-1 1 2\n100 -1 -1\n100 -1 -1'],
          ['纯负链', '4\n-1 1 -1\n-2 2 -1\n-3 3 -1\n-4 -1 -1'],
          ['中间正两端负', '4\n-10 1 -1\n50 2 -1\n50 3 -1\n-100 -1 -1'],
          ['含零全非正', '3\n-3 1 2\n0 -1 -1\n-1 -1 -1'],
          ['中小随机全正', mkWT(20, 'random', 1, 100)],
          ['中小随机混合', mkWT(30, 'random', -100, 100)],
          ['完全树63混合', mkWT(63, 'complete', -500, 500)],
          ['随机100全负', mkWT(100, 'random', -1000000, -1)],
          ['随机200混合', mkWT(200, 'random', -100000, 100000)],
          ['完全树255混合', mkWT(255, 'complete', -100000, 100000)],
          ['左链500混合', mkWT(500, 'chainL', -1000, 1000)],
          ['右链800正大值', mkWT(800, 'chainR', 1, 1000000)],
          ['千节点全负压力', mkWT(1000, 'random', -1000000, -1)],
          ['千节点混合压力', mkWT(1000, 'random', -1000000, 1000000)],
        ],
      }));
    }
  }
}

function addLevel13_17(out) {
  // =========================================================================
  // 13. dfs-island (Grade 6, DFS)
  // =========================================================================
  {
    const mk01Grid = (r, m, n, landProb, spaced = true) => {
      const lines = [`${m} ${n}`];
      for (let i = 0; i < m; i++) {
        const row = [];
        for (let j = 0; j < n; j++) row.push(r.bool(landProb) ? '1' : '0');
        lines.push(row.join(spaced ? ' ' : ''));
      }
      return lines.join('\n');
    };

    // P1: DFS：数一数有几座岛
    {
      const r = makeRng('dfs-island');
      out.push(makeProblem({
        parentSlug: 'dfs-island', partNo: 1, grade: 6,
        title: 'DFS：数一数有几座岛',
        desc: '一张 `m` 行 `n` 列的海域图，`1` 表示陆地，`0` 表示海水。上下左右相邻的陆地算同一座岛（**斜着相邻不算**）。请用 DFS 或 BFS 统计图中一共有多少座岛。',
        input: '第一行两个整数 `m` 和 `n`。\n接下来 `m` 行，每行 `n` 个空格隔开的 `0` 或 `1`。',
        output: '一行一个整数，表示岛屿的数量。',
        range: '1 ≤ m, n ≤ 70。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<vector<int>> g(m, vector<int>(n));
    for (int i = 0; i < m; ++i)
        for (int j = 0; j < n; ++j) cin >> g[i][j];
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    int ans = 0;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] != 1) continue;
            ++ans;
            vector<pair<int, int>> st;
            st.push_back(make_pair(i, j));
            g[i][j] = 2;
            while (!st.empty()) {
                pair<int, int> cur = st.back(); st.pop_back();
                for (int d = 0; d < 4; ++d) {
                    int nx = cur.first + dx[d], ny = cur.second + dy[d];
                    if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                    if (g[nx][ny] != 1) continue;
                    g[nx][ny] = 2;
                    st.push_back(make_pair(nx, ny));
                }
            }
        }
    }
    cout << ans << '\\n';
    return 0;
}`,
        hints: [
          '扫描每个格子，每遇到一个未访问的 `1` 就意味着发现了一座新岛，答案加 `1`。',
          '立刻用 DFS/栈（或 BFS）把与它上下左右相连的所有 `1` 全部标记为已访问（如改成 `2`），防止重复计数。',
          '斜向相邻不算连通，方向数组只包含四个正交方向。',
        ],
        cases: [
          ['斜角不算同一座', '3 3\n1 0 0\n0 1 0\n0 0 1'],
          ['两座独立岛', '3 4\n1 1 0 0\n1 0 0 1\n0 0 1 1'],
          ['全是海水', '3 3\n0 0 0\n0 0 0\n0 0 0'],
          ['全是陆地', '2 3\n1 1 1\n1 1 1'],
          ['单格陆地', '1 1\n1'],
          ['单格海水', '1 1\n0'],
          ['棋盘格最多岛', '4 4\n1 0 1 0\n0 1 0 1\n1 0 1 0\n0 1 0 1'],
          ['螺旋单岛', '5 5\n1 1 1 1 1\n0 0 0 0 1\n1 1 1 0 1\n1 0 0 0 1\n1 1 1 1 1'],
          ['随机20x20', mk01Grid(r, 20, 20, 0.45, true)],
          ['随机40x40', mk01Grid(r, 40, 40, 0.50, true)],
          ['全1大图', `60 60\n${Array.from({ length: 60 }, () => Array(60).fill('1').join(' ')).join('\n')}`],
          ['70x70随机压力', mk01Grid(r, 70, 70, 0.42, true)],
        ],
      }));
    }

    // P2: DFS：最大的岛有多大
    {
      const r = makeRng('dfs-island-b');
      out.push(makeProblem({
        parentSlug: 'dfs-island', partNo: 2, grade: 6,
        title: 'DFS：最大的岛有多大',
        desc: '仍然是一张 `m × n` 的 `0/1` 海域图（`1` 是陆地，`0` 是海水，上下左右连通算同一座岛）。请找出面积最大（包含的 `1` 最多）的那座岛的面积；如果全是海水，输出 `0`。',
        input: '第一行两个整数 `m` 和 `n`。\n接下来 `m` 行，每行 `n` 个空格隔开的 `0` 或 `1`。',
        output: '一行一个整数，表示最大岛屿面积。',
        range: '1 ≤ m, n ≤ 70。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<vector<int>> g(m, vector<int>(n));
    for (int i = 0; i < m; ++i)
        for (int j = 0; j < n; ++j) cin >> g[i][j];
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    int best = 0;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] != 1) continue;
            int area = 0;
            vector<pair<int, int>> st;
            st.push_back(make_pair(i, j));
            g[i][j] = 2;
            while (!st.empty()) {
                pair<int, int> cur = st.back(); st.pop_back();
                ++area;
                for (int d = 0; d < 4; ++d) {
                    int nx = cur.first + dx[d], ny = cur.second + dy[d];
                    if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                    if (g[nx][ny] != 1) continue;
                    g[nx][ny] = 2;
                    st.push_back(make_pair(nx, ny));
                }
            }
            if (area > best) best = area;
        }
    }
    cout << best << '\\n';
    return 0;
}`,
        hints: [
          '每次开始遍历一座新岛时将 `area` 置 `0`，每访问一个该岛的陆地格子就 `++area`。',
          '使用非递归栈做 DFS，可以在大面积 `1` 的网格上避免递归爆栈。',
          '全为海水时循环不会更新 `best`，直接输出初始值 `0`。',
        ],
        cases: [
          ['最大面积为4', '3 4\n1 1 0 1\n1 0 0 1\n0 1 1 1'],
          ['全是海水', '3 3\n0 0 0\n0 0 0\n0 0 0'],
          ['斜向不算合并', '2 2\n1 0\n0 1'],
          ['单格陆地', '1 1\n1'],
          ['单行最大', '1 7\n1 1 0 1 1 1 1'],
          ['单列最大', '6 1\n1\n1\n0\n1\n1\n1'],
          ['全陆地满面积', '4 5\n1 1 1 1 1\n1 1 1 1 1\n1 1 1 1 1\n1 1 1 1 1'],
          ['C形岛', '4 4\n1 1 1 1\n1 0 0 0\n1 0 1 0\n1 1 1 1'],
          ['稀疏随机', mk01Grid(r, 20, 20, 0.30, true)],
          ['中等随机', mk01Grid(r, 30, 30, 0.55, true)],
          ['稠密随机', mk01Grid(r, 50, 50, 0.65, true)],
          ['棋盘格60x60', `60 60\n${Array.from({ length: 60 }, (_, i) => Array.from({ length: 60 }, (_, j) => ((i + j) % 2 ? '1' : '0')).join(' ')).join('\n')}`],
          ['全陆地70x70', `70 70\n${Array.from({ length: 70 }, () => Array(70).fill('1').join(' ')).join('\n')}`],
          ['70x70随机压力', mk01Grid(r, 70, 70, 0.52, true)],
        ],
      }));
    }

    // P3: DFS：数一数被困住的湖
    {
      const r = makeRng('dfs-island-c');
      out.push(makeProblem({
        parentSlug: 'dfs-island', partNo: 3, grade: 6,
        title: 'DFS：数一数被困住的湖',
        desc: '一张 `m × n` 的 `01` 地图（无空格紧凑输入），`1` 是陆地，`0` 是水。如果一块上下左右连通的水域**接触到了地图边缘**，说明它与大海相连，不算湖；反过来，完全被陆地包围、无法走到地图边界的封闭水域才算一个**湖**。请数一数地图里有多少个湖。',
        input: '第一行两个整数 `m` 和 `n`。\n接下来 `m` 行，每行一个长度为 `n` 的 `01` 字符串。',
        output: '一行一个整数，表示封闭湖泊的数量。',
        range: '1 ≤ m, n ≤ 100。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<string> g(m);
    for (int i = 0; i < m; ++i) cin >> g[i];
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    auto flood = [&](int sx, int sy) {
        vector<pair<int, int>> st;
        st.push_back(make_pair(sx, sy));
        g[sx][sy] = '2';
        while (!st.empty()) {
            pair<int, int> cur = st.back(); st.pop_back();
            for (int d = 0; d < 4; ++d) {
                int nx = cur.first + dx[d], ny = cur.second + dy[d];
                if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                if (g[nx][ny] != '0') continue;
                g[nx][ny] = '2';
                st.push_back(make_pair(nx, ny));
            }
        }
    };
    for (int i = 0; i < m; ++i) {
        if (g[i][0] == '0') flood(i, 0);
        if (g[i][n - 1] == '0') flood(i, n - 1);
    }
    for (int j = 0; j < n; ++j) {
        if (g[0][j] == '0') flood(0, j);
        if (g[m - 1][j] == '0') flood(m - 1, j);
    }
    int lakes = 0;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] == '0') {
                ++lakes;
                flood(i, j);
            }
        }
    }
    cout << lakes << '\\n';
    return 0;
}`,
        hints: [
          '逆向思维最省事：先把地图**四条边界上**所有的 `0` 作为起点做一次 DFS/填充，把能连到大海的水全部改标成 `2`。',
          '填充完毕后，地图里还剩下的每一个 `0` 连通块都一定被陆地完全包围，就是真正的湖。',
          '此时再扫描一遍数出 `0` 的连通块个数即可，注意斜向相邻不算连通。',
        ],
        cases: [
          ['中央一个小湖', '3 3\n111\n101\n111'],
          ['两个封闭湖', '5 5\n11111\n10101\n11111\n10111\n11111'],
          ['全部靠边无湖', '3 3\n010\n101\n010'],
          ['单格水靠边', '1 1\n0'],
          ['全是陆地无湖', '3 4\n1111\n1111\n1111'],
          ['漏了一个小缺口', '4 4\n1111\n1001\n1000\n1111'],
          ['回字形湖中岛', '5 5\n11111\n10001\n10101\n10001\n11111'],
          ['斜角封口不算封闭', '3 4\n1101\n1011\n1111'],
          ['两行最多无湖', '2 5\n00000\n00000'],
          ['中小随机1', mk01Grid(r, 15, 15, 0.55, false)],
          ['中小随机2', mk01Grid(r, 25, 25, 0.65, false)],
          ['中等稠密陆地', mk01Grid(r, 40, 40, 0.72, false)],
          ['单格孔阵列', `21 21\n${Array.from({ length: 21 }, (_, i) => Array.from({ length: 21 }, (_, j) => (i % 2 === 1 && j % 2 === 1 ? '0' : '1')).join('')).join('\n')}`],
          ['六十随机', mk01Grid(r, 60, 60, 0.68, false)],
          ['八十随机', mk01Grid(r, 80, 80, 0.70, false)],
          ['百乘百压力', mk01Grid(r, 100, 100, 0.72, false)],
        ],
      }));
    }

    // P4: DFS：统计不同形状的岛屿个数
    {
      const r = makeRng('dfs-island-d');
      out.push(makeProblem({
        parentSlug: 'dfs-island', partNo: 4, grade: 6,
        title: 'DFS：统计不同形状的岛屿个数',
        desc: '一张 `m × n` 的 `01` 地图，`1` 是陆地，`0` 是水（上下左右连通算一座岛）。如果两座岛可以通过**平移**完全重合（不允许旋转或翻转），那么它们算作**相同形状**。请统计地图中共有多少种**不同形状**的岛屿。',
        input: '第一行两个整数 `m` 和 `n`。\n接下来 `m` 行，每行一个长度为 `n` 的 `01` 字符串。',
        output: '一行一个整数，表示不同形状的岛屿种数。',
        range: '1 ≤ m, n ≤ 80。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<string> g(m);
    for (int i = 0; i < m; ++i) cin >> g[i];
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    set<vector<pair<int, int>>> shapes;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] != '1') continue;
            vector<pair<int, int>> pts, st;
            st.push_back(make_pair(i, j));
            g[i][j] = '2';
            int minX = i, minY = j;
            while (!st.empty()) {
                pair<int, int> cur = st.back(); st.pop_back();
                pts.push_back(cur);
                if (cur.first < minX) minX = cur.first;
                if (cur.second < minY) minY = cur.second;
                for (int d = 0; d < 4; ++d) {
                    int nx = cur.first + dx[d], ny = cur.second + dy[d];
                    if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                    if (g[nx][ny] != '1') continue;
                    g[nx][ny] = '2';
                    st.push_back(make_pair(nx, ny));
                }
            }
            for (size_t k = 0; k < pts.size(); ++k) {
                pts[k].first -= minX;
                pts[k].second -= minY;
            }
            sort(pts.begin(), pts.end());
            shapes.insert(pts);
        }
    }
    cout << shapes.size() << '\\n';
    return 0;
}`,
        hints: [
          '两座岛能通过平移重合，等价于：把各自所有格子的行坐标减去最小行号、列坐标减去最小列号并排序后，得到的坐标集合完全相同！',
          '遍历每座岛时收集它的所有相对坐标 `(x - minX, y - minY)` 并排序，就能得到该岛形状的唯一“指纹”。',
          '把指纹 `vector<pair<int, int>>` 放进 `set` 自动去重，最后输出 `shapes.size()` 即可。',
        ],
        cases: [
          ['两座全同2x2岛', '4 5\n11000\n11000\n00011\n00011'],
          ['旋转不算同形', '4 4\n1100\n0000\n0001\n0001'],
          ['L形与镜像不同', '4 5\n10010\n11011\n00000\n01000'],
          ['全是海水为0', '3 3\n000\n000\n000'],
          ['全是陆地为1', '3 3\n111\n111\n111'],
          ['四个单格全同', '3 3\n101\n000\n101'],
          ['凹凸对比', '3 7\n1100110\n1000010\n0000000'],
          ['含相同T形两座', '5 7\n1110000\n0100111\n0000010\n1100000\n0000011'],
          ['单行若干段', '1 12\n110101101110'],
          ['中小随机1', mk01Grid(r, 12, 12, 0.35, false)],
          ['中小随机2', mk01Grid(r, 20, 20, 0.40, false)],
          ['中等随机3', mk01Grid(r, 30, 30, 0.38, false)],
          ['密集碎岛', mk01Grid(r, 40, 40, 0.30, false)],
          ['棋盘格全单点', `40 40\n${Array.from({ length: 40 }, (_, i) => Array.from({ length: 40 }, (_, j) => ((i + j) % 2 ? '1' : '0')).join('')).join('\n')}`],
          ['五十随机', mk01Grid(r, 50, 50, 0.42, false)],
          ['六十随机', mk01Grid(r, 60, 60, 0.35, false)],
          ['八十稀疏压力', mk01Grid(r, 80, 80, 0.28, false)],
          ['八十常规压力', mk01Grid(r, 80, 80, 0.42, false)],
        ],
      }));
    }

    // P5: DFS：翻转一格海造出最大岛
    {
      const r = makeRng('dfs-island-e');
      out.push(makeProblem({
        parentSlug: 'dfs-island', partNo: 5, grade: 6,
        title: 'DFS：翻转一格海造出最大岛',
        desc: '一张 `m × n` 的 `01` 地图（`1` 是陆地，`0` 是海水）。你最多可以把**一格海水 `0` 变成陆地 `1`**。请问操作之后，地图中最大的上下左右连通岛屿面积是多少？（如果地图里原本全是 `1`，无需翻转，面积就是 `m × n`。）',
        input: '第一行两个整数 `m` 和 `n`。\n接下来 `m` 行，每行一个长度为 `n` 的 `01` 字符串。',
        output: '一行一个整数，表示翻转最多一格海水后能得到的最大岛屿面积。',
        range: '1 ≤ m, n ≤ 100。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    vector<string> g(m);
    for (int i = 0; i < m; ++i) cin >> g[i];
    vector<vector<int>> id(m, vector<int>(n, 0));
    vector<int> area(1, 0);
    const int dx[4] = {1, -1, 0, 0};
    const int dy[4] = {0, 0, 1, -1};
    int curId = 0, best = 0;
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] != '1' || id[i][j] != 0) continue;
            ++curId;
            int cnt = 0;
            vector<pair<int, int>> st;
            st.push_back(make_pair(i, j));
            id[i][j] = curId;
            while (!st.empty()) {
                pair<int, int> cur = st.back(); st.pop_back();
                ++cnt;
                for (int d = 0; d < 4; ++d) {
                    int nx = cur.first + dx[d], ny = cur.second + dy[d];
                    if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                    if (g[nx][ny] != '1' || id[nx][ny] != 0) continue;
                    id[nx][ny] = curId;
                    st.push_back(make_pair(nx, ny));
                }
            }
            area.push_back(cnt);
            if (cnt > best) best = cnt;
        }
    }
    for (int i = 0; i < m; ++i) {
        for (int j = 0; j < n; ++j) {
            if (g[i][j] != '0') continue;
            int seen[4], sCnt = 0;
            int cand = 1;
            for (int d = 0; d < 4; ++d) {
                int nx = i + dx[d], ny = j + dy[d];
                if (nx < 0 || nx >= m || ny < 0 || ny >= n) continue;
                int nid = id[nx][ny];
                if (nid == 0) continue;
                bool dup = false;
                for (int k = 0; k < sCnt; ++k) if (seen[k] == nid) { dup = true; break; }
                if (!dup) {
                    seen[sCnt++] = nid;
                    cand += area[nid];
                }
            }
            if (cand > best) best = cand;
        }
    }
    cout << best << '\\n';
    return 0;
}`,
        hints: [
          '第一遍 DFS/填充给每座岛分配一个唯一编号 `id[x][y]`，并用数组 `area[id]` 记录它的面积。',
          '第二遍枚举每一个 `0` 格子，查看它上下左右相邻的最多 4 个岛屿编号，**注意去重**（同一座岛可能从两个方向同时挨着这个 `0`！）。',
          '把去重后的相邻岛面积相加再加 `1`（翻过来的这一格），更新全局最大值 `best`。',
        ],
        cases: [
          ['桥接两块斜角陆地', '2 2\n10\n01'],
          ['十字连接四座岛', '3 3\n010\n101\n010'],
          ['全部都是1', '2 2\n11\n11'],
          ['全部都是0', '2 2\n00\n00'],
          ['单格0翻成1', '1 1\n0'],
          ['单格1保持1', '1 1\n1'],
          ['防重复计算同一岛', '3 3\n111\n101\n111'],
          ['L形内角去重陷阱', '3 3\n110\n100\n000'],
          ['单行桥接', '1 7\n1110111'],
          ['单列桥接', '7 1\n1\n1\n0\n1\n1\n1\n1'],
          ['中小随机1', mk01Grid(r, 12, 12, 0.45, false)],
          ['中小随机2', mk01Grid(r, 20, 20, 0.50, false)],
          ['中等稠密', mk01Grid(r, 30, 30, 0.65, false)],
          ['中等稀疏', mk01Grid(r, 30, 30, 0.25, false)],
          ['五十随机', mk01Grid(r, 50, 50, 0.48, false)],
          ['七十棋盘格', `70 70\n${Array.from({ length: 70 }, (_, i) => Array.from({ length: 70 }, (_, j) => ((i + j) % 2 ? '1' : '0')).join('')).join('\n')}`],
          ['八十随机', mk01Grid(r, 80, 80, 0.52, false)],
          ['百乘百全1', `100 100\n${Array.from({ length: 100 }, () => '1'.repeat(100)).join('\n')}`],
          ['百乘百全0', `100 100\n${Array.from({ length: 100 }, () => '0'.repeat(100)).join('\n')}`],
          ['百乘百压力', mk01Grid(r, 100, 100, 0.50, false)],
        ],
      }));
    }
  }

  // =========================================================================
  // 14. gcd-lcm (Grade 6, 数论-GCD/LCM)
  // =========================================================================
  {
    // P1: 数论：最大公约数与最小公倍数
    out.push(makeProblem({
      parentSlug: 'gcd-lcm', partNo: 1, grade: 6,
      title: '数论：最大公约数与最小公倍数',
      desc: '给定两个正整数 `a` 和 `b`，请用辗转相除法求出它们的最大公约数 `gcd(a, b)` 和最小公倍数 `lcm(a, b)`，分行输出。注意先除后乘防溢出！',
      input: '一行两个正整数 `a` 和 `b`。',
      output: '两行：第一行 `gcd(a, b)`，第二行 `lcm(a, b)`。',
      range: '1 ≤ a, b ≤ 10^9（保证 `lcm` 在 `long long` 范围内）。',
      code: `#include <bits/stdc++.h>
using namespace std;

long long gcdll(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b;
    cin >> a >> b;
    long long g = gcdll(a, b);
    long long l = a / g * b;
    cout << g << '\\n' << l << '\\n';
    return 0;
}`,
      hints: [
        '使用辗转相除法（欧几里得算法）求 `gcd`：不断用 `(b, a % b)` 替换 `(a, b)` 直到 `b == 0`。',
        '计算 `lcm` 时一定要写成 `a / g * b` 而不是 `a * b / g`，先除后乘可以有效避免中间结果溢出。',
        '全程使用 `long long`。',
      ],
      cases: [
        ['一般正整数', '12 18'], ['互质两数', '7 13'], ['倍数关系', '6 24'],
        ['相等两数', '15 15'], ['含1边界', '1 999999999'], ['均为1', '1 1'],
        ['大倍数防溢出', '500000000 1000000000'], ['大互质数', '999999937 999999929'],
        ['相邻大数', '999999999 1000000000'], ['2的幂', '67108864 134217728'],
        ['斐波那契最坏步数', '701408733 433494437'], ['大合数对', '840000000 960000000'],
      ],
    }));

    // P2: 数论：三个数的最大公约数
    out.push(makeProblem({
      parentSlug: 'gcd-lcm', partNo: 2, grade: 6,
      title: '数论：三个数的最大公约数',
      desc: '给定三个正整数 `a`、`b`、`c`，请输出它们共同的最大公约数 `gcd(a, b, c)`。',
      input: '一行三个正整数 `a b c`。',
      output: '一行一个整数，表示三者的最大公约数。',
      range: '1 ≤ a, b, c ≤ 10^9。',
      code: `#include <bits/stdc++.h>
using namespace std;

long long gcdll(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b, c;
    cin >> a >> b >> c;
    cout << gcdll(gcdll(a, b), c) << '\\n';
    return 0;
}`,
      hints: [
        '最大公约数满足结合律：`gcd(a, b, c) = gcd(gcd(a, b), c)`。',
        '先对 `a` 和 `b` 跑一次辗转相除得到 `g`，再对 `g` 和 `c` 跑一次即可。',
        '注意：两两互质（不是全部）也能让三者 gcd 为 1，如 `(6, 10, 15)`。',
      ],
      cases: [
        ['公约数6', '12 18 24'], ['两两不互质整体互质', '6 10 15'], ['含1边界', '1 100 1000'],
        ['全部相等', '77 77 77'], ['都是1', '1 1 1'], ['含素数', '17 34 52'],
        ['倍数链', '25 125 625'], ['大质数同倍', '1000003 2000006 3000009'],
        ['大数互质', '999999937 999999929 999999893'], ['三连大偶', '999999998 999999996 999999994'],
        ['大公约数', '888888888 666666666 444444444'], ['极限大数混合', '999999000 666666000 333333000'],
        ['斐波那契相邻三项', '701408733 433494437 267914296'], ['最大值全相等', '1000000000 1000000000 1000000000'],
      ],
    }));

    // P3: 数论：把一个分数约分
    out.push(makeProblem({
      parentSlug: 'gcd-lcm', partNo: 3, grade: 6,
      title: '数论：把一个分数约分',
      desc: '给定正整数分子 `p` 和正整数分母 `q`，请把分数 `p / q` 约分成**最简分数**（分子分母互质），输出约分后的分子和分母。',
      input: '一行两个正整数 `p` 和 `q`。',
      output: '一行两个整数 `p\' q\'`，表示约分后的分子与分母，空格隔开。',
      range: '1 ≤ p, q ≤ 10^{12}。',
      code: `#include <bits/stdc++.h>
using namespace std;

long long gcdll(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long p, q;
    cin >> p >> q;
    long long g = gcdll(p, q);
    cout << (p / g) << ' ' << (q / g) << '\\n';
    return 0;
}`,
      hints: [
        '算出 `g = gcdll(p, q)` 后，同时把分子和分母除以 `g`，得到的就是最简分数。',
        '分子分母范围高达 `10^{12}`，必须用 `long long` 读入和计算。',
        '即使 `p >= q`（假分数）或 `p == q`，规则也完全一样（例如 `6/6` 约分后是 `1 1`）。',
      ],
      cases: [
        ['真分数约分', '6 8'], ['假分数约分', '18 12'], ['已经最简', '7 13'], ['相等得1/1', '42 42'],
        ['分子为1', '1 100'], ['分母为1', '99 1'], ['整除关系', '100 25'], ['大质数倍', '2999999811 1999999874'],
        ['十的十二次方', '250000000000 1000000000000'], ['互质超大数', '999999999989 999999999961'],
        ['超大斐波那契', '676500000000 418100000000'], ['同除大因子', '987654321000 123456789000'],
        ['质因子幂', '536870912 805306368'], ['偶数超大', '999999999998 999999999996'],
        ['一万亿最简', '999999999999 1000000000000'], ['极值相等', '1000000000000 1000000000000'],
      ],
    }));

    // P4: 数论：整体公约数与互质数对
    {
      const r = makeRng('gcd-lcm-d');
      const mkArr = (n, lo, hi) => `${n}\n${r.arr(n, lo, hi).join(' ')}`;
      out.push(makeProblem({
        parentSlug: 'gcd-lcm', partNo: 4, grade: 6,
        title: '数论：整体公约数与互质数对',
        desc: '给出 `n` 个正整数 `a_1 .. a_n`。请同时求出：\n\n1. 这 `n` 个数的整体最大公约数 `G = gcd(a_1, a_2, ..., a_n)`；\n2. 有多少对下标 `(i, j)`（`1 ≤ i < j ≤ n`）满足 `gcd(a_i, a_j) == 1`（即两数互质）。',
        input: '第一行一个整数 `n`。\n第二行 `n` 个正整数。',
        output: '一行两个整数 `G coprimePairs`，空格隔开。',
        range: '2 ≤ n ≤ 300，1 ≤ a_i ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

long long gcdll(long long a, long long b) {
    while (b) {
        long long t = a % b;
        a = b;
        b = t;
    }
    return a;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<long long> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long g = a[0];
    for (int i = 1; i < n; ++i) g = gcdll(g, a[i]);
    long long pairs = 0;
    for (int i = 0; i < n; ++i)
        for (int j = i + 1; j < n; ++j)
            if (gcdll(a[i], a[j]) == 1) ++pairs;
    cout << g << ' ' << pairs << '\\n';
    return 0;
}`,
        hints: [
          '求整个数组的 `gcd` 时，初值取 `g = a[0]`，然后逐个更新 `g = gcdll(g, a[i])`。',
          '`n ≤ 300` 时数对总数不超过 `45000`，双重循环枚举 `(i, j)` 判断 `gcdll(a[i], a[j]) == 1` 完全来得及。',
          '注意重复的 `1` 和 `1` 也是互质的（因为 `gcd(1, 1) == 1`）。',
        ],
        cases: [
          ['混合小数组', '4\n2 3 4 6'],
          ['全是1互质最多', '4\n1 1 1 1'],
          ['全偶数无互质', '4\n6 12 18 24'],
          ['两两不互质整体1', '3\n6 10 15'],
          ['仅两个互质数', '2\n13 17'],
          ['仅两个同值', '2\n9 9'],
          ['相同大因子', '5\n100000000 200000000 300000000 400000000 500000000'],
          ['前五质数', '5\n2 3 5 7 11'],
          ['十个2的幂', '10\n2 4 8 16 32 64 128 256 512 1024'],
          ['含一个1', '6\n1 6 10 15 30 60'],
          ['随机30', mkArr(30, 1, 100)],
          ['随机50全偶', `50\n${Array.from({ length: 50 }, () => r.int(1, 1000) * 6).join(' ')}`],
          ['百数随机小域', mkArr(100, 1, 50)],
          ['百数随机大域', mkArr(100, 1000000, 1000000000)],
          ['两百全1', `200\n${Array(200).fill(1).join(' ')}`],
          ['两百大数随机', mkArr(200, 1, 1000000000)],
          ['三百全同倍', `300\n${Array.from({ length: 300 }, () => r.int(1, 1000) * 997).join(' ')}`],
          ['三百最大压力', mkArr(300, 1, 1000000000)],
        ],
      }));
    }

    // P5: 数论：扩展欧几里得求最小非负解
    {
      const r = makeRng('gcd-lcm-e');
      const exCases = [
        ['标准正整数有解', '3 5 1'],
        ['gcd不整除无解', '6 9 10'],
        ['c为0最小非负0', '4 6 0'],
        ['c为负数', '3 5 -2'],
        ['有公因子可约', '6 9 12'],
        ['a整除b有解', '4 8 12'],
        ['a整除b无解', '4 8 10'],
        ['a和b均为1', '1 1 7'],
        ['b为1任意有解', '17 1 -5'],
        ['a为1', '1 100 37'],
        ['大互质数1', '999999937 999999929 1'],
        ['大互质数负c', '1000000007 998244353 -123456789'],
      ];
      for (let i = 0; i < 8; i++) {
        const a = r.int(10, 1000000000);
        const b = r.int(10, 1000000000);
        const c = r.int(-1000000000, 1000000000);
        exCases.push([`随机大方程${i + 1}`, `${a} ${b} ${c}`]);
      }
      out.push(makeProblem({
        parentSlug: 'gcd-lcm', partNo: 5, grade: 6,
        title: '数论：扩展欧几里得求最小非负解',
        desc: '给定正整数 `a, b` 和整数 `c`，求线性不定方程 `a·x + b·y = c` 的整数解。如果不存在任何整数解，输出 `NO`；否则输出满足 **`x ≥ 0` 且 `x` 最小** 的一组整数解 `x y`。',
        input: '一行三个整数 `a b c`。',
        output: '无解输出 `NO`；有解输出一行两个整数 `x y`，空格隔开。',
        range: '1 ≤ a, b ≤ 10^9，|c| ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

long long exgcd(long long a, long long b, long long& x, long long& y) {
    if (b == 0) {
        x = 1;
        y = 0;
        return a;
    }
    long long x1, y1;
    long long g = exgcd(b, a % b, x1, y1);
    x = y1;
    y = x1 - (a / b) * y1;
    return g;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b, c;
    cin >> a >> b >> c;
    long long x0, y0;
    long long g = exgcd(a, b, x0, y0);
    if (c % g != 0) {
        cout << "NO\\n";
        return 0;
    }
    long long step = b / g;
    long long m1 = (x0 % step + step) % step;
    long long m2 = ((c / g) % step + step) % step;
    long long x = (m1 * m2) % step;
    long long y = (c - a * x) / b;
    cout << x << ' ' << y << '\\n';
    return 0;
}`,
        hints: [
          '裴蜀定理：方程 `ax + by = c` 有整数解的充要条件是 `g = gcd(a, b)` 能整除 `c`。',
          '先用扩展欧几里得求出 `a*x0 + b*y0 = g` 的一组特解；那么通解中 `x` 的周期（步长）是 `step = b / g`。',
          '将 `x0` 和 `c / g` 先各自对 `step` 取非负余数后再相乘取模，得到最小非负 `x` 且绝对不会溢出，再反算出 `y = (c - a * x) / b`。',
        ],
        cases: exCases,
      }));
    }
  }

  // =========================================================================
  // 15. fast-pow (Grade 6, 数论-快速幂)
  // =========================================================================
  {
    // P1: 数论：快速幂取模
    out.push(makeProblem({
      parentSlug: 'fast-pow', partNo: 1, grade: 6,
      title: '数论：快速幂取模',
      desc: '给定非负整数 `a, b` 和正整数模数 `p`，请使用二进制快速幂在 `O(log b)` 时间内计算 `a^b mod p`（约定 `0^0 = 1`）。',
      input: '一行三个整数 `a b p`。',
      output: '一行一个整数，表示 `a^b mod p`（注意 `p = 1` 时答案为 `0`）。',
      range: '0 ≤ a, b ≤ 10^9，1 ≤ p ≤ 10^9 + 7。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b, p;
    cin >> a >> b >> p;
    long long ans = 1 % p;
    a %= p;
    while (b > 0) {
        if (b & 1) ans = ans * a % p;
        a = a * a % p;
        b >>= 1;
    }
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '初始化 `ans = 1 % p` 和 `a %= p`，这样能正确处理 `p = 1` 或 `b = 0` 的边界。',
        '每次检查 `b` 的最低位：若 `b & 1` 为真则 `ans = ans * a % p`；然后 `a = a * a % p`、`b >>= 1`。',
        '因为 `p ≤ 10^9 + 7`，两个小于 `p` 的数相乘最大约 `10^{18}`，在 `long long` 范围内不会溢出。',
      ],
      cases: [
        ['标准大指数', '2 1000000000 1000000007'],
        ['模数为1边界', '123456 789 1'],
        ['零次幂为1', '999 0 1000000007'],
        ['零的零次方', '0 0 1000000007'],
        ['零的正次方', '0 100 1000000007'],
        ['底数大于模数', '1000000009 1000000000 1000000007'],
        ['费马小定理验算', '3 1000000006 1000000007'],
        ['偶模数', '7 100000000 100000000'],
        ['底数恰为模数倍', '2000000014 555555 1000000007'],
        ['小指数核对', '3 13 100'],
        ['大底数大指数', '999999999 999999999 998244353'],
        ['最大模数满限', '1000000000 1000000000 1000000007'],
      ],
    }));

    // P2: 数论：a 的 b 次方的个位数
    out.push(makeProblem({
      parentSlug: 'fast-pow', partNo: 2, grade: 6,
      title: '数论：a 的 b 次方的个位数',
      desc: '给定非负整数 `a` 和**极大**的非负整数指数 `b`（可达 `10^{18}`），请输出 `a^b` 的个位数字（约定 `0^0 = 1`）。',
      input: '一行两个非负整数 `a` 和 `b`。',
      output: '一行一个整数（`0`–`9`），表示 `a^b` 的个位数。',
      range: '0 ≤ a ≤ 10^9，0 ≤ b ≤ 10^{18}。',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b;
    cin >> a >> b;
    long long ans = 1;
    a %= 10;
    while (b > 0) {
        if (b & 1) ans = ans * a % 10;
        a = a * a % 10;
        b >>= 1;
    }
    cout << ans << '\\n';
    return 0;
}`,
      hints: [
        '求个位数就是求 `a^b mod 10`，每一步乘法后立刻对 `10` 取模即可。',
        '`b` 高达 `10^{18}`，必须使用 `long long` 读入并使用快速幂（循环只需约 60 次）。',
        '别忘了测试 `b = 0`（任何数的 0 次方约定为 1）以及 `a` 以 `0` 结尾的情况。',
      ],
      cases: [
        ['2的10次方个位4', '2 10'], ['零次幂为1', '7 0'], ['0的0次幂为1', '0 0'],
        ['0的正幂为0', '0 1000000000000000000'], ['末位5不变', '12345 987654321012345'],
        ['末位6不变', '999996 1000000000000000000'], ['末位9奇次', '19 999999999999999997'],
        ['末位9偶次', '19 1000000000000000000'], ['末位7周期', '7 12345678901234567'],
        ['末位3周期', '3 999999999999999999'], ['末位4奇次', '4 11111111111111111'],
        ['末位8超大', '888888888 888888888888888888'], ['末位2超大', '2 1000000000000000000'],
        ['大数全9压力', '999999999 999999999999999999'],
      ],
    }));

    // P3: 数论：两个幂加起来取模
    {
      const r = makeRng('fast-pow-c');
      const cs = [
        ['小幂相加', '2 3 3 2 100'],
        ['零次幂混合', '5 0 0 10 1000000007'],
        ['模数为1边界', '12 34 56 78 1'],
        ['两项都是0^0', '0 0 0 0 1000000007'],
        ['大指数费马', '2 1000000006 3 1000000006 1000000007'],
        ['相加恰超模数', '1000000006 1 1000000006 1 1000000007'],
        ['极大指数1', '2 1000000000000000000 5 999999999999999999 1000000007'],
        ['极大指数2', '1000000000 1000000000000000000 999999999 1000000000000000000 998244353'],
      ];
      for (let i = 0; i < 8; i++) {
        const a = r.int(0, 1000000000);
        const b = `${r.int(1, 9)}${r.str(17, '0123456789')}`;
        const c = r.int(0, 1000000000);
        const d = `${r.int(1, 9)}${r.str(17, '0123456789')}`;
        const p = r.pick([1000000007, 998244353, 1000000009, 100000000, 99999989]);
        cs.push([`大幂随机${i + 1}`, `${a} ${b} ${c} ${d} ${p}`]);
      }
      out.push(makeProblem({
        parentSlug: 'fast-pow', partNo: 3, grade: 6,
        title: '数论：两个幂加起来取模',
        desc: '给定五个整数 `a b c d p`，请计算 `(a^b + c^d) mod p` 的值（约定 `0^0 = 1`）。指数 `b` 和 `d` 可高达 `10^{18}`。',
        input: '一行五个整数 `a b c d p`。',
        output: '一行一个整数，表示 `(a^b + c^d) mod p`。',
        range: '0 ≤ a, c ≤ 10^9，0 ≤ b, d ≤ 10^{18}，1 ≤ p ≤ 10^9 + 9。',
        code: `#include <bits/stdc++.h>
using namespace std;

long long qpow(long long a, long long b, long long p) {
    long long ans = 1 % p;
    a %= p;
    while (b > 0) {
        if (b & 1) ans = ans * a % p;
        a = a * a % p;
        b >>= 1;
    }
    return ans;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, b, c, d, p;
    cin >> a >> b >> c >> d >> p;
    long long res = (qpow(a, b, p) + qpow(c, d, p)) % p;
    cout << res << '\\n';
    return 0;
}`,
        hints: [
          '把快速幂封装成一个可复用的函数 `qpow(base, exp, mod)`。',
          '根据同余加法性质：`(x + y) mod p = ((x mod p) + (y mod p)) mod p`，分别算出两项后再相加取模。',
          '同样记得特判 `1 % p` 以处理 `p = 1` 的情况，且所有参数使用 `long long`。',
        ],
        cases: cs,
      }));
    }

    // P4: 数论：费马小定理求乘法逆元
    {
      const r = makeRng('fast-pow-d');
      const cs = [
        ['模7下3的逆元', '3 7'],
        ['无逆元输出-1', '14 7'],
        ['a为0无逆元', '0 1000000007'],
        ['1的逆元永远1', '1 1000000007'],
        ['p-1的逆元是自身', '1000000006 1000000007'],
        ['模2下1的逆元', '1 2'],
        ['模2下2无逆元', '2 2'],
        ['a远大于p', '2000000017 1000000007'],
        ['a是p的倍数', '3000000021 1000000007'],
        ['998244353下2的逆元', '2 998244353'],
      ];
      for (let i = 0; i < 8; i++) {
        const p = r.pick([1000000007, 998244353, 1000000009, 99999989, 1000003]);
        const a = r.int(1, 2000000000);
        cs.push([`大素数随机${i + 1}`, `${a} ${p}`]);
      }
      out.push(makeProblem({
        parentSlug: 'fast-pow', partNo: 4, grade: 6,
        title: '数论：费马小定理求乘法逆元',
        desc: '给定非负整数 `a` 和**质数** `p`，请找出 `0` 到 `p - 1` 之间的整数 `x`，使得 `a · x ≡ 1 (mod p)`。这样的 `x` 称为 `a` 在模 `p` 意义下的乘法逆元；如果不存在逆元，输出 `-1`。',
        input: '一行两个整数 `a` 和 `p`（保证 `p` 为质数）。',
        output: '一行一个整数：逆元 `x`，或不存在时输出 `-1`。',
        range: '0 ≤ a ≤ 2 × 10^9，2 ≤ p ≤ 10^9 + 9，`p` 为质数。',
        code: `#include <bits/stdc++.h>
using namespace std;

long long qpow(long long a, long long b, long long p) {
    long long ans = 1 % p;
    a %= p;
    while (b > 0) {
        if (b & 1) ans = ans * a % p;
        a = a * a % p;
        b >>= 1;
    }
    return ans;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long a, p;
    cin >> a >> p;
    if (a % p == 0) {
        cout << -1 << '\\n';
        return 0;
    }
    cout << qpow(a, p - 2, p) << '\\n';
    return 0;
}`,
        hints: [
          '当 `p` 是质数且 `a` 不是 `p` 的倍数时，由费马小定理有 `a^{p - 1} ≡ 1 (mod p)`。',
          '两边同时拆出一个 `a`，就得到 `a · a^{p - 2} ≡ 1 (mod p)`，所以逆元就是 `qpow(a, p - 2, p)`！',
          '别忘了先判断 `a % p == 0`，此时 `a` 模 `p` 等于 `0`，不存在乘法逆元，输出 `-1`。',
        ],
        cases: cs,
      }));
    }

    // P5: 数论：矩阵快速幂求递推第 n 项
    {
      const r = makeRng('fast-pow-e');
      const cs = [
        ['斐波那契n=10', '10 1 1'],
        ['n=0边界', '0 5 7'],
        ['n=1边界', '1 5 7'],
        ['n=2边界', '2 3 4'],
        ['系数含0退化', '100 0 2'],
        ['含负系数', '15 2 -1'],
        ['斐波那契10^9', '1000000000 1 1'],
        ['斐波那契10^18', '1000000000000000000 1 1'],
        ['卢卡斯型递推', '500000000000 3 2'],
        ['全零系数', '1000000 0 0'],
        ['p=1 q=0常数1', '999999999999999999 1 0'],
        ['p=0 q=1交替', '999999999999999998 0 1'],
      ];
      for (let i = 0; i < 8; i++) {
        const n = `${r.int(1, 9)}${r.str(17, '0123456789')}`;
        const p = r.int(-1000000, 1000000);
        const q = r.int(-1000000, 1000000);
        cs.push([`大n随机递推${i + 1}`, `${n} ${p} ${q}`]);
      }
      out.push(makeProblem({
        parentSlug: 'fast-pow', partNo: 5, grade: 6,
        title: '数论：矩阵快速幂求递推第 n 项',
        desc: '给定非负整数 `n`（高达 `10^{18}`）以及系数 `p, q`。定义二阶线性递推数列：\n\n- `f(0) = 0`，`f(1) = 1`\n- `f(n) = p · f(n - 1) + q · f(n - 2)`（`n ≥ 2`）\n\n请使用 **2×2 矩阵快速幂** 计算 `f(n)` 对 `1000000007` 取模后的非负余数（结果在 `0..1000000006` 之间）。',
        input: '一行三个整数 `n p q`。',
        output: '一行一个非负整数，表示 `f(n) mod 1000000007`。',
        range: '0 ≤ n ≤ 10^{18}，|p|, |q| ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

const long long MOD = 1000000007LL;

struct Mat {
    long long a[2][2];
    Mat() { memset(a, 0, sizeof(a)); }
};

Mat mul(const Mat& x, const Mat& y) {
    Mat res;
    for (int i = 0; i < 2; ++i)
        for (int k = 0; k < 2; ++k)
            if (x.a[i][k])
                for (int j = 0; j < 2; ++j)
                    res.a[i][j] = (res.a[i][j] + x.a[i][k] * y.a[k][j]) % MOD;
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    long long n, p, q;
    cin >> n >> p >> q;
    if (n == 0) {
        cout << 0 << '\\n';
        return 0;
    }
    p = (p % MOD + MOD) % MOD;
    q = (q % MOD + MOD) % MOD;
    Mat base, ans;
    base.a[0][0] = p; base.a[0][1] = q;
    base.a[1][0] = 1; base.a[1][1] = 0;
    ans.a[0][0] = ans.a[1][1] = 1;
    long long e = n - 1;
    while (e > 0) {
        if (e & 1) ans = mul(ans, base);
        base = mul(base, base);
        e >>= 1;
    }
    cout << ans.a[0][0] << '\\n';
    return 0;
}`,
        hints: [
          '把状态写成列向量 `[f(k), f(k-1)]^T`，转移矩阵 `M = [[p, q], [1, 0]]`，满足 `M * [f(k), f(k-1)]^T = [f(k+1), f(k)]^T`。',
          '特判 `n == 0` 输出 `0`；对 `n >= 1`，只需计算 `M^{n - 1}`，其左上角元素 `ans.a[0][0]` 就是 `f(n)`（因为 `f(1)=1, f(0)=0`）。',
          '输入系数 `p, q` 可能是负数，先执行 `(p % MOD + MOD) % MOD` 转成 `[0, MOD - 1]` 内的非负数。',
        ],
        cases: cs,
      }));
    }
  }

  // =========================================================================
  // 16. graph-build (Grade 6, 图的存储)
  // =========================================================================
  {
    const fmtEdges = (n, edges) => [`${n} ${edges.length}`, ...edges.map((e) => e.join(' '))].join('\n');

    // P1: 图的存储：邻接表建图
    {
      const r = makeRng('graph-build');
      out.push(makeProblem({
        parentSlug: 'graph-build', partNo: 1, grade: 6,
        title: '图的存储：邻接表建图',
        desc: '给出一个 `n` 个点（编号 `1` 到 `n`）、`m` 条**无向边**的图（允许重边和自环）。请使用邻接表存储它：对于无向边 `u v`，往 `u` 的列表中加入 `v`；若 `u != v`，再往 `v` 的列表中加入 `u`（自环只加一次）。\n\n按点 `1` 到 `n` 的顺序，每行输出该点的所有邻居（**按编号从小到大排序**，空格隔开；没有邻居则输出空行）。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `u v`。',
        output: '共 `n` 行，第 `i` 行为点 `i` 排序后的邻居列表。',
        range: '1 ≤ n ≤ 500，0 ≤ m ≤ 1600，1 ≤ u, v ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<vector<int>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        if (u != v) adj[v].push_back(u);
    }
    for (int i = 1; i <= n; ++i) {
        sort(adj[i].begin(), adj[i].end());
        for (size_t k = 0; k < adj[i].size(); ++k) {
            if (k) cout << ' ';
            cout << adj[i][k];
        }
        cout << '\\n';
    }
    return 0;
}`,
        hints: [
          '开一个 `vector<vector<int>> adj(n + 1)` 存储每个点的邻居。',
          '无向边要双向添加，但注意 `if (u != v)` 避免把自环 `u u` 重复压入 `adj[u]` 两次。',
          '输出前对每个 `adj[i]` 调用 `sort(adj[i].begin(), adj[i].end())`。',
        ],
        cases: [
          ['简单无向图', '4 3\n1 3\n1 2\n2 4'],
          ['含自环与孤立点', '4 2\n2 2\n1 3'],
          { name: '零条边全空', stdin: '3 0', emptyOutputExpected: true },
          ['单点自环', '1 1\n1 1'],
          ['含重边保留', '3 4\n1 2\n1 2\n2 3\n1 3'],
          ['完全图K5', fmtEdges(5, r.graph(5, 10))],
          ['星形图', fmtEdges(15, r.tree(15, 'star'))],
          ['链状图', fmtEdges(20, r.tree(20, 'chain'))],
          ['随机中图1', fmtEdges(40, r.graph(40, 120))],
          ['随机稀疏大图', fmtEdges(200, r.graph(200, 300, { connected: false }))],
          ['稠密中图', fmtEdges(80, r.graph(80, 900))],
          ['五百点压力', fmtEdges(500, r.graph(500, 1600, { selfLoop: true }))],
        ],
      }));
    }

    // P2: 图的存储：每个点连了几条边
    {
      const r = makeRng('graph-build-b');
      out.push(makeProblem({
        parentSlug: 'graph-build', partNo: 2, grade: 6,
        title: '图的存储：每个点连了几条边',
        desc: '给出一个 `n` 个点、`m` 条**无向边**的图（允许重边和自环）。请按点 `1` 到 `n` 输出每个点的**度数**。图论约定：每条普通边让两端度数各加 `1`，每条自环 `(u, u)` 让 `u` 的度数加 `2`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `u v`。',
        output: '共 `n` 行，第 `i` 行一个整数表示点 `i` 的度数。',
        range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 2000，1 ≤ u, v ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<int> deg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        ++deg[u];
        ++deg[v];
    }
    for (int i = 1; i <= n; ++i) cout << deg[i] << '\\n';
    return 0;
}`,
        hints: [
          '每读入一条边 `u v`，只需执行 `++deg[u]; ++deg[v];`。',
          '当 `u == v`（自环）时，两条自增语句正好让 `deg[u]` 加了 `2`，天然满足图论度数定义（握手定理）！',
          '所有点的度数之和永远等于 `2 * m`。',
        ],
        cases: [
          ['常规无向图', '4 3\n1 2\n2 3\n3 4'],
          ['含自环与重边', '3 3\n1 1\n1 2\n1 2'],
          ['没有边全0', '5 0'],
          ['单点多自环', '1 3\n1 1\n1 1\n1 1'],
          ['星形中心度高', fmtEdges(10, r.tree(10, 'star'))],
          ['孤立点混合', '6 2\n2 5\n5 6'],
          ['完全图K6', fmtEdges(6, r.graph(6, 15))],
          ['随机20点', fmtEdges(20, r.graph(20, 40, { selfLoop: true }))],
          ['随机50点', fmtEdges(50, r.graph(50, 150, { connected: false }))],
          ['百点随机', fmtEdges(100, r.graph(100, 400, { selfLoop: true }))],
          ['三百点稀疏', fmtEdges(300, r.graph(300, 600, { connected: false }))],
          ['五百点随机', fmtEdges(500, r.graph(500, 1200))],
          ['千点纯链', fmtEdges(1000, r.tree(1000, 'chain'))],
          ['千点满限压力', fmtEdges(1000, r.graph(1000, 2000, { selfLoop: true }))],
        ],
      }));
    }

    // P3: 图的存储：有向图的出边表
    {
      const r = makeRng('graph-build-c');
      out.push(makeProblem({
        parentSlug: 'graph-build', partNo: 3, grade: 6,
        title: '图的存储：有向图的出边表',
        desc: '给出一个 `n` 个点（`1..n`）、`m` 条**有向边**的图（允许重边和自环）。请按输入顺序为每个点建立出边表：读到 `u v` 就往 `u` 的出边列表末尾追加 `v`（不去重）。\n\n按点 `1` 到 `n` 输出每个点的出边表，空格隔开；若某个点没有任何出边，该行输出 `none`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `u v`，表示有向边 `u -> v`。',
        output: '共 `n` 行，第 `i` 行为点 `i` 的出边终点列表（按输入顺序）或 `none`。',
        range: '1 ≤ n ≤ 500，0 ≤ m ≤ 2000，1 ≤ u, v ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<vector<int>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
    }
    for (int i = 1; i <= n; ++i) {
        if (adj[i].empty()) {
            cout << "none\\n";
        } else {
            for (size_t k = 0; k < adj[i].size(); ++k) {
                if (k) cout << ' ';
                cout << adj[i][k];
            }
            cout << '\\n';
        }
    }
    return 0;
}`,
        hints: [
          '有向边 `u -> v` 只往 `adj[u]` 里压入 `v`，不要往 `adj[v]` 里加 `u`。',
          '题目要求保持**输入顺序**且保留重边与自环，因此不需要排序也不需要去重。',
          '输出时检查 `adj[i].empty()`，为空则打印 `none`。',
        ],
        cases: [
          ['简单有向图', '4 4\n1 3\n1 2\n3 1\n2 4'],
          ['保留重边与自环', '3 4\n1 2\n1 2\n2 2\n1 3'],
          ['零条边全none', '4 0'],
          ['单点自环', '1 1\n1 1'],
          ['全部指向点1', '5 4\n2 1\n3 1\n4 1\n5 1'],
          ['点1发散全图', '5 4\n1 5\n1 3\n1 2\n1 4'],
          ['有向环', '5 5\n1 2\n2 3\n3 4\n4 5\n5 1'],
          ['DAG测试', fmtEdges(15, r.dag(15, 40))],
          ['随机小图', fmtEdges(25, r.graph(25, 80, { directed: true, selfLoop: true }))],
          ['随机中图', fmtEdges(60, r.graph(60, 250, { directed: true }))],
          ['多孤立点大图', fmtEdges(200, r.graph(200, 150, { directed: true }))],
          ['稠密中图', fmtEdges(100, r.graph(100, 800, { directed: true, selfLoop: true }))],
          ['随机DAG大图', fmtEdges(300, r.dag(300, 1000))],
          ['四百点随机', fmtEdges(400, r.graph(400, 1500, { directed: true }))],
          ['五百点稀疏', fmtEdges(500, r.graph(500, 500, { directed: true }))],
          ['五百点满限压力', fmtEdges(500, r.graph(500, 2000, { directed: true, selfLoop: true }))],
        ],
      }));
    }

    // P4: 图的存储：带权邻接表统计
    {
      const r = makeRng('graph-build-d');
      const mkW = (n, m, wLo, wHi, directed = false) => {
        const edges = r.graph(n, m, { directed, connected: false, wLo, wHi });
        return fmtEdges(n, edges);
      };
      out.push(makeProblem({
        parentSlug: 'graph-build', partNo: 4, grade: 6,
        title: '图的存储：带权邻接表统计',
        desc: '给出一个 `n` 个点、`m` 条**带权无向边**的图（允许重边，不含自环）。请使用存储 `pair<int, long long>` 的邻接表建图，并找出：\n\n1. 关联边权总和**最大**的节点编号（并列时取编号最小的）；\n2. 该节点关联的所有边权之和（使用 `long long`）；\n3. 全图中**单条边权最大**的那条边的边权（若 `m = 0` 输出 `0`）。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行三个整数 `u v w`。',
        output: '一行三个整数 `bestNode bestSum maxEdgeW`，空格隔开。',
        range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 1200，1 ≤ u, v ≤ n，`u != v`，1 ≤ w ≤ 10^9。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<vector<pair<int, long long>>> adj(n + 1);
    long long maxW = 0;
    for (int i = 0; i < m; ++i) {
        int u, v;
        long long w;
        cin >> u >> v >> w;
        adj[u].push_back(make_pair(v, w));
        adj[v].push_back(make_pair(u, w));
        if (w > maxW) maxW = w;
    }
    int bestNode = 1;
    long long bestSum = -1;
    for (int i = 1; i <= n; ++i) {
        long long s = 0;
        for (size_t k = 0; k < adj[i].size(); ++k) s += adj[i][k].second;
        if (s > bestSum) {
            bestSum = s;
            bestNode = i;
        }
    }
    cout << bestNode << ' ' << bestSum << ' ' << maxW << '\\n';
    return 0;
}`,
        hints: [
          '带权邻接表常用 `vector<vector<pair<int, long long>>> adj(n + 1)`，其中 `.first` 存邻居编号，`.second` 存边权。',
          '遍历节点时用严格大于 `if (s > bestSum)` 更新，就能在总权并列时自动保留编号最小的节点。',
          '多条 `10^9` 的边权累加会超出 `int`，总和与单边权都使用 `long long`。',
        ],
        cases: [
          ['简单带权图', '4 3\n1 2 5\n2 3 8\n3 4 2'],
          ['并列取编号最小', '4 2\n1 2 10\n3 4 10'],
          ['零条边边界', '5 0'],
          ['单点无边', '1 0'],
          ['含重边累加', '3 3\n1 2 100\n1 2 200\n2 3 50'],
          ['超大边权防溢出', '4 4\n1 2 1000000000\n1 3 1000000000\n1 4 1000000000\n2 3 999999999'],
          ['星形中心超大', fmtEdges(8, r.wTree(8, 100, 500, 'star'))],
          ['链状权重均匀', fmtEdges(10, r.wTree(10, 10, 10, 'chain'))],
          ['孤立点靠前', '5 2\n4 5 7\n3 4 9'],
          ['随机20点', mkW(20, 40, 1, 100)],
          ['随机50点', mkW(50, 120, 1, 10000)],
          ['百点重权', mkW(100, 300, 1000000, 1000000000)],
          ['二百点随机', mkW(200, 500, 1, 1000000)],
          ['五百点稀疏', mkW(500, 400, 1, 1000000000)],
          ['五百点中等', mkW(500, 1000, 100, 1000000000)],
          ['千点树图', fmtEdges(1000, r.wTree(1000, 1, 1000000000))],
          ['千点重权压力1', mkW(1000, 1200, 500000000, 1000000000)],
          ['千点满限压力2', mkW(1000, 1200, 1, 1000000000)],
        ],
      }));
    }

    // P5: 图的存储：拓扑排序（字典序最小）
    {
      const r = makeRng('graph-build-e');
      const mkCycle = (n, extra) => {
        const edges = [];
        const cLen = r.int(2, Math.min(n, 8));
        const perm = r.perm(n).slice(0, cLen);
        for (let i = 0; i < cLen; i++) edges.push([perm[i], perm[(i + 1) % cLen]]);
        for (let i = 0; i < extra; i++) edges.push([r.int(1, n), r.int(1, n)]);
        return fmtEdges(n, r.shuffle(edges));
      };
      out.push(makeProblem({
        parentSlug: 'graph-build', partNo: 5, grade: 6,
        title: '图的存储：拓扑排序（字典序最小）',
        desc: '给出一个 `n` 个点（`1..n`）、`m` 条**有向边**的图（允许重边和自环）。请输出该图的**字典序最小**的拓扑序列：即在所有满足“对于每条有向边 `u -> v`，`u` 都排在 `v` 前面”的排列中，字典序最小的那个。如果图中存在环（无法完成拓扑排序），输出 `CYCLE`。',
        input: '第一行两个整数 `n` 和 `m`。\n接下来 `m` 行，每行两个整数 `u v`，表示有向边 `u -> v`。',
        output: '一行：字典序最小的拓扑序列（空格隔开），或有环时输出 `CYCLE`。',
        range: '1 ≤ n ≤ 1000，0 ≤ m ≤ 2000，1 ≤ u, v ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    cin >> n >> m;
    vector<vector<int>> adj(n + 1);
    vector<int> indeg(n + 1, 0);
    for (int i = 0; i < m; ++i) {
        int u, v;
        cin >> u >> v;
        adj[u].push_back(v);
        ++indeg[v];
    }
    priority_queue<int, vector<int>, greater<int>> pq;
    for (int i = 1; i <= n; ++i)
        if (indeg[i] == 0) pq.push(i);
    vector<int> order;
    while (!pq.empty()) {
        int u = pq.top(); pq.pop();
        order.push_back(u);
        for (size_t k = 0; k < adj[u].size(); ++k) {
            int v = adj[u][k];
            if (--indeg[v] == 0) pq.push(v);
        }
    }
    if ((int)order.size() != n) {
        cout << "CYCLE\\n";
    } else {
        for (size_t i = 0; i < order.size(); ++i) {
            if (i) cout << ' ';
            cout << order[i];
        }
        cout << '\\n';
    }
    return 0;
}`,
        hints: [
          'Kahn 算法：建邻接表的同时统计每个点的入度 `indeg[v]`；初始将所有入度为 `0` 的点入队。',
          '为了保证**字典序最小**，把普通队列换成**小顶堆** `priority_queue<int, vector<int>, greater<int>>`，每次挑当前编号最小的零入度点。',
          '重边会多次累加 `indeg[v]`，也会在删边时逐次减掉；最终若输出点数小于 `n`，说明图中有环，输出 `CYCLE`。',
        ],
        cases: [
          ['字典序选择', '4 2\n4 2\n3 1'],
          ['含环无解', '3 3\n1 2\n2 3\n3 1'],
          ['自环也是环', '2 1\n1 1'],
          ['无边自然升序', '5 0'],
          ['单点无边', '1 0'],
          ['重边正确计数', '3 3\n1 2\n1 2\n2 3'],
          ['反序单链', '5 4\n5 4\n4 3\n3 2\n2 1'],
          ['菱形依赖', '4 4\n1 2\n1 3\n2 4\n3 4'],
          ['部分连通含环', '5 4\n1 2\n3 4\n4 5\n5 3'],
          ['小DAG1', fmtEdges(12, r.dag(12, 25))],
          ['小DAG反序编号', (() => { const n = 15; const es = r.dag(n, 30).map(([u, v]) => [n + 1 - u, n + 1 - v]); return fmtEdges(n, es); })()],
          ['小环图', mkCycle(15, 20)],
          ['中等DAG1', fmtEdges(50, r.dag(50, 150))],
          ['中等环图', mkCycle(50, 120)],
          ['两百DAG', fmtEdges(200, r.dag(200, 600))],
          ['两百环图', mkCycle(200, 500)],
          ['五百DAG', fmtEdges(500, r.dag(500, 1200))],
          ['千点无边', '1000 0'],
          ['千点DAG满限', fmtEdges(1000, r.dag(1000, 2000))],
          ['千点环图满限', mkCycle(1000, 1900)],
        ],
      }));
    }
  }

  // =========================================================================
  // 17. tree-orders (Grade 6, 二叉树综合)
  // =========================================================================
  {
    const mkTree1 = (r, n, style = 'random', nullVal = -1) => {
      const lc = Array(n + 1).fill(nullVal);
      const rc = Array(n + 1).fill(nullVal);
      if (style === 'chainL') {
        for (let i = 1; i < n; i++) lc[i] = i + 1;
      } else if (style === 'chainR') {
        for (let i = 1; i < n; i++) rc[i] = i + 1;
      } else if (style === 'complete') {
        for (let i = 1; i <= n; i++) {
          if (2 * i <= n) lc[i] = 2 * i;
          if (2 * i + 1 <= n) rc[i] = 2 * i + 1;
        }
      } else {
        const avail = [1];
        for (let i = 2; i <= n; i++) {
          const idx = r.int(0, avail.length - 1);
          const p = avail[idx];
          if (lc[p] === nullVal && rc[p] === nullVal) {
            if (r.bool(0.5)) lc[p] = i; else rc[p] = i;
          } else if (lc[p] === nullVal) {
            lc[p] = i;
            avail.splice(idx, 1);
          } else {
            rc[p] = i;
            avail.splice(idx, 1);
          }
          avail.push(i);
        }
      }
      return { lc, rc };
    };
    const fmt1 = (n, lc, rc) => [n, ...Array.from({ length: n }, (_, i) => `${lc[i + 1]} ${rc[i + 1]}`)].join('\n');
    const getOrders = (n, lc, rc, nullVal = 0) => {
      const pre = [], ino = [], post = [];
      const dfs = (u) => {
        if (u === nullVal) return;
        pre.push(u);
        dfs(lc[u]);
        ino.push(u);
        dfs(rc[u]);
        post.push(u);
      };
      // Iterative-safe recursion for n <= 600
      dfs(1);
      return { pre, ino, post };
    };

    // P1: 二叉树：三种遍历一起写
    {
      const r = makeRng('tree-orders');
      const mk = (n, style) => { const { lc, rc } = mkTree1(r, n, style, -1); return fmt1(n, lc, rc); };
      out.push(makeProblem({
        parentSlug: 'tree-orders', partNo: 1, grade: 6,
        title: '二叉树：三种遍历一起写',
        desc: '一棵 `n` 个节点的二叉树，编号 **`1` 到 `n`**，**根节点为 `1`**，`-1` 表示没有孩子。请依次输出这棵树的**前序遍历**、**中序遍历**、**后序遍历**（各占一行）。',
        input: '第一行一个整数 `n`。\n接下来 `n` 行，第 `i` 行两个整数 `lc rc`，表示节点 `i` 的左右孩子。',
        output: '三行，每行 `n` 个整数（空格隔开），依次为前序、中序、后序。',
        range: '1 ≤ n ≤ 1000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, lc[1005], rc[1005];
bool first;

void pre(int u) {
    if (u == -1) return;
    if (!first) cout << ' ';
    first = false;
    cout << u;
    pre(lc[u]);
    pre(rc[u]);
}
void ino(int u) {
    if (u == -1) return;
    ino(lc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
    ino(rc[u]);
}
void post(int u) {
    if (u == -1) return;
    post(lc[u]);
    post(rc[u]);
    if (!first) cout << ' ';
    first = false;
    cout << u;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 1; i <= n; ++i) cin >> lc[i] >> rc[i];
    first = true; pre(1); cout << '\\n';
    first = true; ino(1); cout << '\\n';
    first = true; post(1); cout << '\\n';
    return 0;
}`,
        hints: [
          '注意本题节点从 `1` 开始编号，根是 `1`，空孩子用 `-1` 表示。',
          '三个函数结构完全一致，只差输出 `u` 语句的位置（前/中/后）。',
          '每次调用遍历函数前都要把 `first` 重置为 `true`，确保每行开头没有多余空格。',
        ],
        cases: [
          ['三节点满树', '3\n2 3\n-1 -1\n-1 -1'],
          ['单节点', '1\n-1 -1'],
          ['五节点不对称', '5\n2 3\n-1 4\n5 -1\n-1 -1\n-1 -1'],
          ['纯左斜链', mk(4, 'chainL')],
          ['纯右斜链', mk(4, 'chainR')],
          ['完全树7', mk(7, 'complete')],
          ['完全树31', mk(31, 'complete')],
          ['随机20', mk(20, 'random')],
          ['随机100', mk(100, 'random')],
          ['左斜链300', mk(300, 'chainL')],
          ['完全树511', mk(511, 'complete')],
          ['千节点随机', mk(1000, 'random')],
        ],
      }));
    }

    // P2: 二叉树：层序遍历
    {
      const r = makeRng('tree-orders-b');
      const mk = (n, style) => { const { lc, rc } = mkTree1(r, n, style, 0); return fmt1(n, lc, rc); };
      out.push(makeProblem({
        parentSlug: 'tree-orders', partNo: 2, grade: 6,
        title: '二叉树：层序遍历',
        desc: '一棵 `n` 个节点的二叉树，编号 `1` 到 `n`，**根节点为 `1`**，**`0` 表示没有孩子**。请用队列输出这棵树的**层序遍历**（按深度从浅到深、同层从左到右）。',
        input: '第一行一个整数 `n`。\n接下来 `n` 行，第 `i` 行两个整数 `lc rc`（`0` 表示无孩子）。',
        output: '一行 `n` 个整数，表示层序遍历结果，空格隔开。',
        range: '1 ≤ n ≤ 1000。',
        code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> lc(n + 1), rc(n + 1);
    for (int i = 1; i <= n; ++i) cin >> lc[i] >> rc[i];
    queue<int> q;
    q.push(1);
    bool first = true;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        if (!first) cout << ' ';
        first = false;
        cout << u;
        if (lc[u] != 0) q.push(lc[u]);
        if (rc[u] != 0) q.push(rc[u]);
    }
    cout << '\\n';
    return 0;
}`,
        hints: [
          '层序遍历不是递归，而是用队列 `queue<int>` 实现 BFS。',
          '注意本题空孩子用 **`0`** 表示（而非 `-1`），入队前务必判断 `lc[u] != 0`、`rc[u] != 0`。',
          '先入左孩子再入右孩子，就能保证同层从左到右输出。',
        ],
        cases: [
          ['三节点满树', '3\n2 3\n0 0\n0 0'],
          ['单节点', '1\n0 0'],
          ['不平衡小树', '5\n2 3\n0 4\n5 0\n0 0\n0 0'],
          ['左链4', mk(4, 'chainL')],
          ['右链4', mk(4, 'chainR')],
          ['乱序编号', '5\n4 2\n0 5\n0 0\n3 0\n0 0'],
          ['完全树7', mk(7, 'complete')],
          ['完全树31', mk(31, 'complete')],
          ['随机30', mk(30, 'random')],
          ['随机100', mk(100, 'random')],
          ['完全树255', mk(255, 'complete')],
          ['右链500', mk(500, 'chainR')],
          ['随机700', mk(700, 'random')],
          ['千节点随机', mk(1000, 'random')],
        ],
      }));
    }

    // P3: 二叉树：前序加中序还原后序
    {
      const r = makeRng('tree-orders-c');
      const mkRec = (n, style, shuffleId = false) => {
        const { lc, rc } = mkTree1(r, n, style, 0);
        const { pre, ino } = getOrders(n, lc, rc, 0);
        if (!shuffleId) return `${n}\n${pre.join(' ')}\n${ino.join(' ')}`;
        const perm = r.perm(n);
        const map = (x) => perm[x - 1];
        return `${n}\n${pre.map(map).join(' ')}\n${ino.map(map).join(' ')}`;
      };
      out.push(makeProblem({
        parentSlug: 'tree-orders', partNo: 3, grade: 6,
        title: '二叉树：前序加中序还原后序',
        desc: '已知某棵二叉树（节点编号构成 `1..n` 的一个排列）的**前序遍历**和**中序遍历**。前序的开头永远是当前子树的树根，而中序能帮我们精确切分出左右两半的大小。请据此推导出整棵树唯一的**后序遍历**并打印出来。',
        input: '第一行整数 `n`；第二行为前序序列；第三行为中序序列。',
        output: '一行 `n` 个空格隔开的整数，表示推导出的后序遍历。',
        range: '1 ≤ n ≤ 500，两行遍历均为 `1..n` 的排列且对应同一棵合法二叉树。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, preArr[505], inArr[505], posIn[505];
bool first = true;

void solve(int pl, int pr, int il, int ir) {
    if (pl > pr) return;
    int root = preArr[pl];
    int mid = posIn[root];
    int leftSz = mid - il;
    solve(pl + 1, pl + leftSz, il, mid - 1);
    solve(pl + leftSz + 1, pr, mid + 1, ir);
    if (!first) cout << ' ';
    first = false;
    cout << root;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> preArr[i];
    for (int i = 0; i < n; ++i) {
        cin >> inArr[i];
        posIn[inArr[i]] = i;
    }
    solve(0, n - 1, 0, n - 1);
    cout << '\\n';
    return 0;
}`,
        hints: [
          '前序遍历的第一个元素 `preArr[pl]` 一定是当前子树的**根**。',
          '预处理每个数在中序数组中的下标 `posIn[val]`；找到根在中序里的位置 `mid` 后，左子树大小就是 `leftSz = mid - il`。',
          '按“左子树 → 右子树 → 输出根”的顺序递归区间，就能直接打出后序遍历，甚至不用显式建树！',
        ],
        cases: [
          ['三节点满树', '3\n1 2 3\n2 1 3'],
          ['五节点不对称', '5\n1 2 4 3 5\n2 4 1 5 3'],
          ['单节点', '1\n1\n1'],
          ['左偏链', '4\n1 2 3 4\n4 3 2 1'],
          ['右偏链', '4\n1 2 3 4\n1 2 3 4'],
          ['乱序编号小树', mkRec(6, 'random', true)],
          ['完全树7', mkRec(7, 'complete', false)],
          ['完全树15乱序', mkRec(15, 'complete', true)],
          ['随机25', mkRec(25, 'random', true)],
          ['随机60', mkRec(60, 'random', true)],
          ['左斜链120', mkRec(120, 'chainL', true)],
          ['右斜链150', mkRec(150, 'chainR', true)],
          ['完全树255', mkRec(255, 'complete', true)],
          ['随机300', mkRec(300, 'random', true)],
          ['左斜链400', mkRec(400, 'chainL', true)],
          ['五百随机压力', mkRec(500, 'random', true)],
        ],
      }));
    }

    // P4: 二叉树：中序加后序还原前序
    {
      const r = makeRng('tree-orders-d');
      const mkRec = (n, style, shuffleId = true) => {
        const { lc, rc } = mkTree1(r, n, style, 0);
        const { ino, post } = getOrders(n, lc, rc, 0);
        if (!shuffleId) return `${n}\n${ino.join(' ')}\n${post.join(' ')}`;
        const perm = r.perm(n);
        const map = (x) => perm[x - 1];
        return `${n}\n${ino.map(map).join(' ')}\n${post.map(map).join(' ')}`;
      };
      out.push(makeProblem({
        parentSlug: 'tree-orders', partNo: 4, grade: 6,
        title: '二叉树：中序加后序还原前序',
        desc: '反过来想一想：如果只告诉你一棵合法二叉树的**中序**记录与**后序**记录，能不能把树形复原出来？诀窍在于后序的**最末尾**藏着当前的根节点，结合中序切分左右子树区间，就能按“根 → 左 → 右”的顺序重排出**先序（前序）**结果。',
        input: '首行是节点总数 `n`；紧接着给出长度均为 `n` 的中序数组和后序数组（编号 `1..n` 各出现一次）。',
        output: '单行输出复原得到的先序序列，相邻数值以空格分开。',
        range: '1 ≤ n ≤ 500，输入保证存在唯一对应的二叉树结构。',
        code: `#include <bits/stdc++.h>
using namespace std;

int n, inArr[505], postArr[505], posIn[505];
bool first = true;

void solve(int il, int ir, int pl, int pr) {
    if (il > ir) return;
    int root = postArr[pr];
    int mid = posIn[root];
    int leftSz = mid - il;
    if (!first) cout << ' ';
    first = false;
    cout << root;
    solve(il, mid - 1, pl, pl + leftSz - 1);
    solve(mid + 1, ir, pl + leftSz, pr - 1);
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cin >> n;
    for (int i = 0; i < n; ++i) {
        cin >> inArr[i];
        posIn[inArr[i]] = i;
    }
    for (int i = 0; i < n; ++i) cin >> postArr[i];
    solve(0, n - 1, 0, n - 1);
    cout << '\\n';
    return 0;
}`,
        hints: [
          '后序遍历的最后一个元素 `postArr[pr]` 就是当前子树的**根**。',
          '在中序数组里找到 `mid = posIn[root]`，则左子树节点数 `leftSz = mid - il`。',
          '对应后序数组区间为：左子树 `[pl, pl + leftSz - 1]`，右子树 `[pl + leftSz, pr - 1]`；先输出根再依次递归左右即可。',
        ],
        cases: [
          ['三节点满树', '3\n2 1 3\n2 3 1'],
          ['五节点不对称', '5\n2 4 1 5 3\n4 2 5 3 1'],
          ['单节点', '1\n1\n1'],
          ['纯左链', '4\n4 3 2 1\n4 3 2 1'],
          ['纯右链', '4\n1 2 3 4\n4 3 2 1'],
          ['乱序6节点', mkRec(6, 'random', true)],
          ['完全树7', mkRec(7, 'complete', false)],
          ['完全树15乱序', mkRec(15, 'complete', true)],
          ['随机20', mkRec(20, 'random', true)],
          ['随机50', mkRec(50, 'random', true)],
          ['右链100', mkRec(100, 'chainR', true)],
          ['左链150', mkRec(150, 'chainL', true)],
          ['完全树127', mkRec(127, 'complete', true)],
          ['随机200', mkRec(200, 'random', true)],
          ['完全树255', mkRec(255, 'complete', true)],
          ['随机350', mkRec(350, 'random', true)],
          ['左链500', mkRec(500, 'chainL', true)],
          ['五百随机压力', mkRec(500, 'random', true)],
        ],
      }));
    }

    // P5: 二叉树：最近公共祖先与树上距离
    {
      const r = makeRng('tree-orders-e');
      const mkLCA = (n, q, style = 'random') => {
        const { lc, rc } = mkTree1(r, n, style, 0);
        const lines = [fmt1(n, lc, rc), String(q)];
        for (let i = 0; i < q; i++) lines.push(`${r.int(1, n)} ${r.int(1, n)}`);
        return lines.join('\n');
      };
      out.push(makeProblem({
        parentSlug: 'tree-orders', partNo: 5, grade: 6,
        title: '二叉树：最近公共祖先与树上距离',
        desc: '一棵 `n` 个节点的二叉树，编号 `1` 到 `n`，**根节点为 `1`**（`0` 表示没有孩子）。接下来给出 `q` 次询问，每次询问两个节点 `u` 和 `v`，请输出它们的**最近公共祖先 `lca(u, v)`** 以及两节点之间的**边数距离 `dist(u, v)`**。',
        input: '第一行一个整数 `n`。\n接下来 `n` 行，第 `i` 行两个整数 `lc rc`（`0` 表示无孩子）。\n下一行一个整数 `q`。\n接下来 `q` 行，每行两个整数 `u v`。',
        output: '共 `q` 行，每次询问输出两个整数 `lca dist`，空格隔开。',
        range: '1 ≤ n ≤ 1000，1 ≤ q ≤ 500，1 ≤ u, v ≤ n。',
        code: `#include <bits/stdc++.h>
using namespace std;

const int MAXN = 1005;
const int LOGN = 11;
int lc[MAXN], rc[MAXN], depthArr[MAXN], up[MAXN][LOGN];

int lca(int u, int v) {
    if (depthArr[u] < depthArr[v]) swap(u, v);
    int diff = depthArr[u] - depthArr[v];
    for (int k = 0; k < LOGN; ++k)
        if ((diff >> k) & 1) u = up[u][k];
    if (u == v) return u;
    for (int k = LOGN - 1; k >= 0; --k) {
        if (up[u][k] != up[v][k]) {
            u = up[u][k];
            v = up[v][k];
        }
    }
    return up[u][0];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    for (int i = 1; i <= n; ++i) cin >> lc[i] >> rc[i];
    // BFS 建立 depth 与 parent (up[x][0])
    queue<int> que;
    que.push(1);
    depthArr[1] = 0;
    up[1][0] = 0;
    while (!que.empty()) {
        int u = que.front(); que.pop();
        if (lc[u]) {
            up[lc[u]][0] = u;
            depthArr[lc[u]] = depthArr[u] + 1;
            que.push(lc[u]);
        }
        if (rc[u]) {
            up[rc[u]][0] = u;
            depthArr[rc[u]] = depthArr[u] + 1;
            que.push(rc[u]);
        }
    }
    for (int k = 1; k < LOGN; ++k)
        for (int i = 1; i <= n; ++i)
            up[i][k] = up[up[i][k - 1]][k - 1];
    int q;
    cin >> q;
    while (q--) {
        int u, v;
        cin >> u >> v;
        int w = lca(u, v);
        int dist = depthArr[u] + depthArr[v] - 2 * depthArr[w];
        cout << w << ' ' << dist << '\\n';
    }
    return 0;
}`,
        hints: [
          '先从根 `1` 做一次 BFS/DFS，求出每个节点的父节点 `up[i][0]` 和深度 `depth[i]`。',
          '使用倍增法预处理 `up[i][k] = up[up[i][k-1]][k-1]`：查询时先把深的一方往上跳齐到同一深度，若未相遇就一起从高位往低位跳直到父节点相同。',
          '树上两点之间的唯一路径边数公式：`dist(u, v) = depth[u] + depth[v] - 2 * depth[lca(u, v)]`。',
        ],
        cases: [
          ['常规三类查询', '5\n2 3\n4 5\n0 0\n0 0\n0 0\n3\n4 5\n4 3\n2 4'],
          ['询问自身距离0', '3\n2 3\n0 0\n0 0\n3\n1 1\n2 2\n1 3'],
          ['单节点树', '1\n0 0\n1\n1 1'],
          ['祖先关系', '4\n2 0\n3 0\n4 0\n0 0\n3\n1 4\n2 4\n4 2'],
          ['左右子树最远', '7\n2 3\n4 5\n6 7\n0 0\n0 0\n0 0\n0 0\n4\n4 7\n5 6\n4 5\n1 7'],
          ['链头尾距离', (() => { const { lc, rc } = mkTree1(r, 10, 'chainL', 0); return `${fmt1(10, lc, rc)}\n3\n1 10\n3 8\n10 1`; })()],
          ['随机20查询', mkLCA(20, 15, 'random')],
          ['完全树31', mkLCA(31, 30, 'complete')],
          ['左链50', mkLCA(50, 40, 'chainL')],
          ['随机100', mkLCA(100, 60, 'random')],
          ['完全树127', mkLCA(127, 100, 'complete')],
          ['随机250', mkLCA(250, 150, 'random')],
          ['右链300', mkLCA(300, 200, 'chainR')],
          ['完全树511', mkLCA(511, 250, 'complete')],
          ['随机600', mkLCA(600, 300, 'random')],
          ['左链800', mkLCA(800, 350, 'chainL')],
          ['完全树1000', mkLCA(1000, 400, 'complete')],
          ['随机1000', mkLCA(1000, 450, 'random')],
          ['右链1000极限', mkLCA(1000, 500, 'chainR')],
          ['千节点最大压力', mkLCA(1000, 500, 'random')],
        ],
      }));
    }
  }
}

module.exports = function build() {
  const out = [];
  addLevel1_6(out);
  addLevel7_12(out);
  addLevel13_17(out);
  return out;
};
