/**
 * GESP 救急版块内容源。
 *
 * 编写原则（用户原话）：
 *   「怎么用工具，怎么用函数，怎么用容器，而不纠结于算法」
 *
 * 所以这里不写「为什么这样做最快」，只写三件事：
 *   1. 看到什么题目信号 → 该掏哪个工具；
 *   2. 这个工具最短怎么写 → 拿来就能改；
 *   3. 哪里最容易翻车 → 考场上别踩。
 */

export const RESCUE_DATA = {
  updated: '2026-12-18',
  intro: {
    title: 'GESP 救急',
    lead: '考场上别从零想算法。先把题目里的「信号词」认出来，再从这里抄一段能跑的模板，改两个变量名就能交。',
    note: '这一版只讲工具、函数和容器怎么用（所有代码片段默认开头已写 #include <bits/stdc++.h> 和 using namespace std;）。复杂度、证明、最优解都不在这里；目标是把会做的题稳稳做完。',
  },
  grades: [
    {
      grade: 2,
      title: '二级救急',
      subtitle: '字符串、字符判断、格式化输出——先把输入读对、输出打对',
      signal: '看到「一行文字」「每个字符」「大小写」「数字字符」「保留两位小数」，就来这一级。',
      tools: [
        {
          name: 'string 读一整行',
          head: '<string> · getline',
          when: '题目说「输入一行字符串」，而且这行里可能有空格。',
          how: 'getline(cin, s) 会把整行都收进来，包括空格；cin >> s 遇到空格就停。',
          code: `string s;
getline(cin, s);            // 整行读入，空格也算字符
cout << s.size() << endl;  // 长度：size() 是字符个数`,
          trap: '前面用过 cin >> n 再 getline，会先读到换行符，先 cin.ignore() 吃掉换行（若换行前可能有空格可用 getline(cin >> ws, s)）。',
        },
        {
          name: 'string 常用函数',
          head: '<string> · substr / find / +',
          when: '要取一段、找某个字、把两段文字拼起来。',
          how: 'substr(起点, 长度)；find 找不到返回 string::npos；字符串可以直接用 + 拼接。',
          code: `string s = "hello.cpp";
string a = s.substr(0, 5);        // "hello"
string b = s.substr(s.find('.') + 1); // "cpp"
s = a + "." + b;                  // 又拼回 "hello.cpp"
if (s.find("cpp") != string::npos) cout << "找到啦";`,
          trap: 'substr 的第二个参数是「长度」不是「终点下标」。find 的结果必须和 string::npos 比，不要和 -1 比。',
        },
        {
          name: '字符判断四件套',
          head: '<cctype> · isdigit / isalpha / tolower / toupper',
          when: '要判断一个字符是不是数字、字母，或者统一大小写。',
          how: '这些函数收 char，返回真/假或转换后的字符。用 char 比较字符本身也很好使。',
          code: `char c = '7';
if (isdigit(c)) cout << "这是数字字符";
if (isalpha(c)) cout << "这是字母";
if (islower(c)) cout << char(toupper(c)); // 小写转大写
// 数字字符转真正数字：c - '0'，不是 c - 0`,
          trap: "isdigit('7') 判断的是字符；想把 '7' 变成 7，必须写 c - '0'。大小写转换后要 char() 转回来。",
        },
        {
          name: '数的四个小工具',
          head: '<cmath> / <algorithm> · abs / min / max / swap',
          when: '比大小、取绝对值、交换两个变量，不必自己写 if。',
          how: 'abs 取绝对值；min/max 返回较小/较大值；swap 直接交换。',
          code: `int a = 3, b = 9;
cout << abs(-5) << endl;       // 5
cout << min(a, b) << " " << max(a, b) << endl;
swap(a, b);                    // a=9, b=3
cout << a << " " << b << endl;`,
          trap: 'min/max 只能比较两个同类型的值。三个数比大小写 max(a, max(b, c))。',
        },
        {
          name: '保留小数位',
          head: '<iomanip> · fixed << setprecision',
          when: '题目说「保留两位小数」「四舍五入到 1 位」。',
          how: 'fixed 让小数固定位数，setprecision(n) 指定小数点后 n 位。',
          code: `double x = 3.14159;
cout << fixed << setprecision(2) << x << endl; // 3.14
cout << setprecision(3) << x << endl;          // 3.142（fixed 还在，小数位数改成 3 位）`,
          trap: 'setprecision 写在输出前面，不是后面。fixed 设定后一直有效；不带 fixed 单独写 setprecision(2) 表示「有效数字两位」。',
        },
      ],
      recipes: [
        {
          title: '统计一行里有多少个数字字符',
          code: `string s; getline(cin, s);
int cnt = 0;
for (char c : s) if (isdigit(c)) cnt++;
cout << cnt << endl;`,
        },
        {
          title: '把一行英文单词首字母改成大写',
          code: `string s; getline(cin, s);
bool newWord = true;
for (char &c : s) {
    if (newWord && isalpha(c)) c = toupper(c);
    newWord = (c == ' ');
}
cout << s << endl;`,
        },
        {
          title: '读入 n 再读一行（吃掉换行）',
          code: `int n; cin >> n;
cin.ignore(1);            // 吃掉 n 后面的回车
string s; getline(cin, s);
cout << n << " | " << s << endl;`,
        },
      ],
      checklist: ['先看题目是 cin >> 还是 getline', '字符转数字用 c - \'0\'', '小数输出记得 fixed'],
    },

    {
      grade: 3,
      title: '三级救急',
      subtitle: 'vector、string 遍历、sort、pair——把「一堆数」装起来再处理',
      signal: '看到「读 n 个数」「先存下来再输出」「排序」「两个一起的东西」，就来这一级。',
      tools: [
        {
          name: 'vector 会自己长大的数组',
          head: '<vector> · push_back / size / []',
          when: '不知道要存多少个数，或者要存下来回头再看。',
          how: '先建空 vector，来一个 push_back 一个；用 v[i] 按下标取，下标从 0 开始。',
          code: `vector<int> v;
int x;
while (cin >> x) v.push_back(x);     // 读到文件结束
for (int i = 0; i < (int)v.size(); i++) cout << v[i] << " ";`,
          trap: '刚声明的空 vector 写 v[0] 会越界不报错（改用 at(i) 才会查）。size() 是无符号数，倒着遍历写 (int)v.size() - 1；取末尾用 v.back() 前先判 !v.empty()；push_back 扩容后旧迭代器会失效。',
        },
        {
          name: 'sort 一行排好',
          head: '<algorithm> · sort',
          when: '题目说「从小到大」「从大到小」「按某个规则排」。',
          how: 'sort(起点, 终点)。终点是「最后一个的后面一位」，所以写 v.end()。',
          code: `vector<int> v = {3, 1, 9, 2};
sort(v.begin(), v.end());                 // 1 2 3 9
sort(v.begin(), v.end(), greater<int>()); // 9 3 2 1`,
          trap: 'sort 改的是原 vector，不返回新数组。降序要 #include <functional> 或直接引入 bits/stdc++.h。',
        },
        {
          name: 'pair 把两个值绑一起',
          head: '<utility> · first / second',
          when: '一个位置要同时存两个数，比如「分数和编号」。',
          how: 'pair<int,int> p; p.first 是第一个，p.second 是第二个。vector<pair<...>> 可以直接 sort。',
          code: `vector<pair<int,int>> a = {{90, 2}, {80, 1}};
sort(a.begin(), a.end());   // 先按 first 排，一样再按 second
cout << a[0].first << " " << a[0].second << endl;`,
          trap: 'sort pair 默认先比 first。想按 second 排必须自己写比较函数。',
        },
        {
          name: 'string 当字符数组用',
          head: '<string> · s[i] / size / 遍历',
          when: '要一个字符一个字符处理。',
          how: 'string 支持 s[i]，和数组一样；范围 for 写起来更短。',
          code: `string s = "abc";
for (int i = 0; i < (int)s.size(); i++) cout << s[i] << "-";
for (char c : s) cout << c << "+";`,
          trap: 's.size() 是无符号数，和 int i 比较会有警告，统一写 (int)s.size()。',
        },
        {
          name: 'stringstream 拆一行',
          head: '<sstream> · 把字符串当 cin 用',
          when: '一行里有好几个数，想逐个读出来。',
          how: '把整行塞进 stringstream，然后像 cin 一样 >>。',
          code: `string line; getline(cin, line);
stringstream ss(line);
int a, b, c;
ss >> a >> b >> c;      // 空格隔开的三个数
cout << a + b + c << endl;`,
          trap: '不知道一行有几个数时，写 while (ss >> x)。别用 cin >> 去读已经进 line 的内容。',
        },
      ],
      recipes: [
        {
          title: '读 n 个数，排序后输出第 k 小',
          code: `int n, k; cin >> n >> k;
vector<int> v(n);
for (int i = 0; i < n; i++) cin >> v[i];
sort(v.begin(), v.end());
cout << v[k - 1] << endl;   // 第 k 小，下标是 k-1`,
        },
        {
          title: '统计每个字符出现次数（小写字母）',
          code: `string s; cin >> s;
vector<int> cnt(26, 0);
for (char c : s) cnt[c - 'a']++;
for (int i = 0; i < 26; i++)
    if (cnt[i]) cout << char('a' + i) << ":" << cnt[i] << endl;`,
        },
        {
          title: '把一组数去重后从小到大输出',
          code: `int n; cin >> n;
vector<int> v(n);
for (int &x : v) cin >> x;
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
for (int i = 0; i < (int)v.size(); i++) { if (i) cout << " "; cout << v[i]; }`,
        },
      ],
      checklist: ['下标从 0 开始', 'sort 的终点是 end()', '第 k 小是 v[k-1]'],
    },

    {
      grade: 4,
      title: '四级救急',
      subtitle: '结构体、自定义排序、map 计数、set 去重',
      signal: '看到「每个学生有姓名和分数」「按分数排」「统计出现次数」「去重」，就来这一级。',
      tools: [
        {
          name: 'struct 把一组信息打包',
          head: 'struct · vector<结构体>',
          when: '一个东西有好几个属性，比如学生有名字、学号、分数。',
          how: '先定义 struct，再开 vector 存一堆它，用 s.name、s.score 取字段。',
          code: `struct Student {
    string name;
    int score;
};
vector<Student> a = {{"小林", 95}, {"阿明", 88}};
cout << a[0].name << " " << a[0].score << endl;`,
          trap: 'struct 里字段名不要和变量名冲突。读入时直接写 cin >> a[i].name >> a[i].score。',
        },
        {
          name: '自定义 sort',
          head: '<algorithm> · sort + 比较函数',
          when: '要按「分数从高到低」「分数相同按名字」。',
          how: '比较函数返回「a 应该排在 b 前面吗」。降序写 a.score > b.score。',
          code: `struct Student { string name; int score; };
vector<Student> a = {{"小林", 95}, {"小王", 95}, {"阿明", 88}};
sort(a.begin(), a.end(), [](const Student &a, const Student &b) {
    if (a.score != b.score) return a.score > b.score;
    return a.name < b.name;          // 分数相同按名字字典序
});`,
          trap: '比较函数必须严格弱序：相等返回 false，不能写 <= 或 >=，否则 sort 会崩溃或乱序。',
        },
        {
          name: 'map 计数 / 查表',
          head: '<map> · m[key]++ / m.count',
          when: '要统计「每个东西出现几次」，或者按名字查一个数。',
          how: 'm[key] 会自动建一个默认值；计数直接 ++。count(key) 判断有没有。',
          code: `map<string,int> cnt;
string s;
while (cin >> s) cnt[s]++;
for (auto &p : cnt) cout << p.first << " " << p.second << endl;
if (cnt.count("tom")) cout << "tom 出现过";`,
          trap: 'if (m[key] == 0) 即使 key 不存在也会当场插一条默认值让 size + 1！只想查别插入永远用 m.count(key) 或 m.find(key)；遍历时 it->first 只读不能改。',
        },
        {
          name: 'set 自动去重 + 有序',
          head: '<set> · insert / count',
          when: '题目说「不重复」「输出所有不同的值」。',
          how: 'insert 同一个值只会留一个；遍历出来自动是从小到大。',
          code: `set<int> s;
int x;
while (cin >> x) s.insert(x);
for (int v : s) cout << v << " ";
cout << endl << "个数：" << s.size();`,
          trap: 'set 没有下标，s[0] 直接编译不过，首元素用 *s.begin()。想改元素只能先 erase 旧值再 insert 新值；边遍历边删必须写 it = s.erase(it)。',
        },
        {
          name: 'algorithm 四小件',
          head: '<algorithm> · find / count / reverse / max_element',
          when: '找某个值在不在、出现几次、倒过来、找最大。',
          how: '它们都收「起点, 终点」，返回迭代器；find 找不到返回 end()。',
          code: `vector<int> v = {3, 1, 3, 2};
cout << count(v.begin(), v.end(), 3) << endl;      // 2
if (find(v.begin(), v.end(), 9) != v.end()) cout << "有 9";
reverse(v.begin(), v.end());                        // 2 3 1 3
cout << *max_element(v.begin(), v.end()) << endl;  // 3`,
          trap: '迭代器不是下标，要取value 得写 *it。max_element 返回的是位置，不是值。',
        },
      ],
      recipes: [
        {
          title: '按分数从高到低输出学生',
          code: `struct Student { string name; int score; };
int n; cin >> n;
vector<Student> a(n);
for (auto &s : a) cin >> s.name >> s.score;
sort(a.begin(), a.end(), [](const Student &a, const Student &b) {
    if (a.score != b.score) return a.score > b.score;
    return a.name < b.name;
});
for (auto &s : a) cout << s.name << " " << s.score << endl;`,
        },
        {
          title: '统计单词出现次数并排序输出',
          code: `map<string,int> cnt;
string w;
while (cin >> w) cnt[w]++;
vector<pair<string,int>> v(cnt.begin(), cnt.end());
sort(v.begin(), v.end(), [](auto &a, auto &b){
    return a.second > b.second;
});
for (auto &p : v) cout << p.first << " " << p.second << endl;`,
        },
        {
          title: '读一组数，去重并输出不同值的个数',
          code: `int n; cin >> n;
set<int> s;
for (int i = 0, x; i < n; i++) { cin >> x; s.insert(x); }
cout << s.size() << endl;
for (int x : s) cout << x << " ";`,
        },
      ],
      checklist: ['比较函数用 > 不用 >=', '计数用 map，去重用 set', '迭代器取值要写 *it'],
    },

    {
      grade: 5,
      title: '五级救急',
      subtitle: '队列、栈、优先队列、字符串与数字互转——按题目说法选容器',
      signal: '看到「排队」「先进先出」「后进先出」「每次取最大/最小」「大整数」，就来这一级。',
      tools: [
        {
          name: 'queue 排队',
          head: '<queue> · push / front / pop',
          when: '题目说「按到达顺序处理」「排队」「先进先出」。',
          how: 'push 从队尾进，front 看队头，pop 让队头出队。',
          code: `queue<int> q;
q.push(1); q.push(2); q.push(3);
cout << q.front() << endl;  // 1
q.pop();                    // 2 变成队头
while (!q.empty()) { cout << q.front() << " "; q.pop(); }`,
          trap: 'front() 是看，pop() 是删，pop 不返回值。空队列上调用 front() 会出错。',
        },
        {
          name: 'stack 叠盘子',
          head: '<stack> · push / top / pop',
          when: '题目说「后进先出」「撤销」「括号配对」。',
          how: 'push 压顶，top 看顶，pop 弹顶。',
          code: `stack<char> st;
st.push('('); st.push('[');
cout << st.top() << endl;   // '['
st.pop();                   // 又变成 '('
cout << (st.empty() ? "空" : "非空") << endl;`,
          trap: '空栈调用 top()/pop() 是未定义行为，动栈顶前先 if (!st.empty())。stack 没有 begin/end 不能范围 for；while (!st.empty()) 别写成 size() - 1 >= 0（无符号下溢变无限循环）。',
        },
        {
          name: 'priority_queue 自动排队首',
          head: '<queue> · priority_queue',
          when: '题目说「每次取最大」「每次取最小」「合并果子」。',
          how: '默认是大根堆：top() 永远最大。小根堆要传 greater<int>。',
          code: `priority_queue<int> big;
big.push(3); big.push(9); big.push(1);
cout << big.top() << endl;        // 9

priority_queue<int, vector<int>, greater<int>> small;
small.push(3); small.push(9); small.push(1);
cout << small.top() << endl;      // 1`,
          trap: '小根堆的模板参数必须写全三个，不能只写 greater<int>。pop 只删 top，不返回它。',
        },
        {
          name: '字符串与数字互转',
          head: '<string> · stoi / to_string',
          when: '输入是字符串但要做数值，或者要把数字拼进字符串。',
          how: 'stoi(s) 把字符串转整数；to_string(x) 把整数转字符串。',
          code: `string s = "123";
int x = stoi(s);                 // 123
string t = to_string(x + 1);     // "124"
cout << t.size() << endl;        // 3`,
          trap: 'stoi 遇到非数字字符会停；整个字符串都不是数字会抛异常。大整数超过 long long 时改用字符串加法。',
        },
        {
          name: 'gcd / lcm 直接用',
          head: '<numeric> · gcd / lcm（C++17）',
          when: '看到「最大公约数」「最小公倍数」「分数约分」。',
          how: '别自己写辗转相除法，直接调用。lcm(a,b) = a / gcd(a,b) * b。',
          code: `#include <numeric>
int a = 12, b = 18;
cout << gcd(a, b) << endl;  // 6
cout << lcm(a, b) << endl;  // 36`,
          trap: '先乘再除可能溢出，写成 a / gcd(a,b) * b 更安全。旧编译器不支持就用 __gcd（bits/stdc++.h）。',
        },
        {
          name: 'deque 两头都能进出的队列',
          head: '<deque> · push_front / push_back / pop_front',
          when: '题目说「队头也能插」「两头进出」「滑动窗口」。',
          how: '两头 O(1) 进出；但不要拿它往中间 insert/erase，也不要调 reserve()。',
          code: `#include <deque>
deque<int> dq;
dq.push_back(2); dq.push_front(1); // 1 2
cout << dq.front() << " " << dq.back() << endl;
dq.pop_front();                    // 剩 2`,
          trap: 'deque 分段存储，没有 reserve() 和 capacity()（调用直接编译报错）；只保证两头快，往中间插照样慢。',
        },
      ],
      recipes: [
        {
          title: '每 3 个人一组，按顺序输出',
          code: `queue<int> q;
for (int i = 1; i <= 10; i++) q.push(i);
while (!q.empty()) {
    for (int k = 0; k < 3 && !q.empty(); k++) {
        cout << q.front() << " "; q.pop();
    }
    cout << endl;
}`,
        },
        {
          title: '每次取当前最大值，直到为空',
          code: `int n; cin >> n;
priority_queue<int> q;
for (int i = 0, x; i < n; i++) { cin >> x; q.push(x); }
while (!q.empty()) { cout << q.top() << " "; q.pop(); }`,
        },
        {
          title: '大整数加 1（用字符串，不用 long long）',
          code: `string s; cin >> s;
int i = (int)s.size() - 1;
while (i >= 0 && s[i] == '9') { s[i] = '0'; i--; }
if (i >= 0) s[i]++;
else s = "1" + s;
cout << s << endl;`,
        },
      ],
      checklist: ['队列看 front，栈看 top', '堆 pop 前先存 top', '大整数别硬转 int'],
    },

    {
      grade: 6,
      title: '六级救急',
      subtitle: '二分查找工具、自定义排序、unordered_map、图的邻接表容器',
      signal: '看到「有序数组中找」「统计频率」「点和边」「每层/每个连通块」，就来这一级。',
      tools: [
        {
          name: '二分查找三兄弟',
          head: '<algorithm> · binary_search / lower_bound / upper_bound',
          when: '数组已经排好序，要判断有没有、找第一个 ≥x 的位置。',
          how: 'binary_search 只回答在不在；lower_bound 找第一个不小于 x 的位置；upper_bound 找第一个大于 x 的位置。',
          code: `vector<int> v = {1, 3, 3, 5, 7};   // 必须有序
cout << binary_search(v.begin(), v.end(), 3) << endl; // 1
auto it = lower_bound(v.begin(), v.end(), 3);
cout << (it - v.begin()) << endl;   // 1，第一个 3 的下标
auto it2 = upper_bound(v.begin(), v.end(), 3);
cout << (it2 - v.begin()) << endl;  // 3，第一个 >3 的下标
cout << (it2 - it) << endl;         // 2，3 的个数`,
          trap: '没排序就二分，答案一定是错的。lower_bound 返回的是迭代器，减 begin() 才是下标。',
        },
        {
          name: 'unordered_map 快查表',
          head: '<unordered_map> · 像 map 但更快',
          when: '只要「按关键字查/计数」，不要求按 key 排序输出。',
          how: '用法和 map 几乎一样：m[key]++、m.count(key)。输出顺序不确定。',
          code: `unordered_map<string,int> cnt;
string s;
while (cin >> s) cnt[s]++;
for (auto &p : cnt) cout << p.first << " " << p.second << endl;`,
          trap: '输出不按字典序（按桶号分布）；大量插入触发 rehash 后旧迭代器全部失效！只查存在性请用 count/find，别用 um[key]。要排序输出先倒进 vector 再 sort。',
        },
        {
          name: 'unordered_set 极速去重 / 判重',
          head: '<unordered_set> · count / insert',
          when: '只问「这个数/单词有没有出现过」，数据量大且不要求有序输出。',
          how: '用 insert(x) 插入、st.count(x) 查存在；比手写循环快得多。',
          code: `#include <unordered_set>
unordered_set<int> st = {3, 1, 3, 7};
cout << st.size() << " " << st.count(7) << endl; // 3 1`,
          trap: '顺序完全无保证，不能按元素改值（必须先 erase 再 insert），想有序就用 set 或转进 vector 排序。',
        },
        {
          name: '自定义比较写清楚',
          head: 'sort + lambda',
          when: '排序规则不止一个条件，或者规则写起来很短。',
          how: 'lambda 就写一个临时比较函数；返回 true 表示 a 排前面。',
          code: `vector<pair<int,int>> a = {{3,2},{1,9},{3,1}};
sort(a.begin(), a.end(), [](auto &x, auto &y){
    if (x.first != y.first) return x.first < y.first; // 第一关键字升序
    return x.second > y.second;                       // 第二关键字降序
});`,
          trap: '相等必须返回 false；写成 <= 会让 sort 出错。第一关键字相等时才比较第二关键字。',
        },
        {
          name: '邻接表：用 vector 存图',
          head: 'vector<int> g[N] · 图不是新东西',
          when: '题目给「n 个点 m 条边」，后面要找连通块、最短路、層序。',
          how: 'g[u].push_back(v) 表示 u 能走到 v。无向图记得两个方向都加。',
          code: `int n, m; cin >> n >> m;
vector<vector<int>> g(n + 1);        // 下标 1..n 好用
for (int i = 0; i < m; i++) {
    int u, v; cin >> u >> v;
    g[u].push_back(v);
    g[v].push_back(u);               // 无向图；有向图删这一行
}
for (int v : g[1]) cout << v << " ";  // 1 号点能直接到的点`,
          trap: '点编号从 1 开始就开 n+1 大小；从 0 开始就开 n。别把 vector<vector<int>> 写成一个 vector<int>。',
        },
        {
          name: '队列/栈就是搜索的容器',
          head: 'queue / stack · BFS / DFS 的容器部分',
          when: '题目说「层序」「最短边数」「走到所有能走的点」。',
          how: 'BFS 用 queue，一层一层扩；DFS 用 stack 或递归。这里只关心容器怎么进出，不讨论算法证明。',
          code: `int n = 3;
vector<vector<int>> g(n + 1);
g[1].push_back(2); g[2].push_back(3);
vector<int> vis(n + 1, 0);
queue<int> q;
q.push(1); vis[1] = 1;
while (!q.empty()) {
    int u = q.front(); q.pop();
    cout << u << " ";
    for (int v : g[u]) if (!vis[v]) { vis[v] = 1; q.push(v); }
}`,
          trap: '入队时就标记 vis，不要等出队再标记，否则同一个点会被重复塞进队列。',
        },
      ],
      recipes: [
        {
          title: '统计一个有序数组里 x 出现几次',
          code: `int n, x; cin >> n >> x;
vector<int> v(n);
for (int &t : v) cin >> t;
auto l = lower_bound(v.begin(), v.end(), x);
auto r = upper_bound(v.begin(), v.end(), x);
cout << (r - l) << endl;`,
        },
        {
          title: '按第一关键字升序、第二关键字降序',
          code: `int n; cin >> n;
vector<pair<int,int>> a(n);
for (auto &p : a) cin >> p.first >> p.second;
sort(a.begin(), a.end(), [](auto &x, auto &y){
    if (x.first != y.first) return x.first < y.first;
    return x.second > y.second;
});
for (auto &p : a) cout << p.first << " " << p.second << endl;`,
        },
        {
          title: '从 1 号点开始按层输出能走到的点',
          code: `int n, m; cin >> n >> m;
vector<vector<int>> g(n + 1);
for (int i = 0, u, v; i < m; i++) {
    cin >> u >> v; g[u].push_back(v); g[v].push_back(u);
}
vector<int> vis(n + 1);
queue<int> q; q.push(1); vis[1] = 1;
while (!q.empty()) {
    int u = q.front(); q.pop();
    cout << u << " ";
    for (int v : g[u]) if (!vis[v]) { vis[v] = 1; q.push(v); }
}`,
        },
      ],
      checklist: ['二分前必须有序', '入队即标记', 'unordered_map 输出不排序'],
    },
  ],
};
