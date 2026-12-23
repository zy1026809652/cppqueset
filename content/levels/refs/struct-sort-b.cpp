#include <bits/stdc++.h>
using namespace std;

struct Stu {
    string name;
    int ch, ma, en, tot;
};

int main() {
    int n;
    cin >> n;
    vector<Stu> a(n);
    for (int i = 0; i < n; ++i) {
        cin >> a[i].name >> a[i].ch >> a[i].ma >> a[i].en;
        a[i].tot = a[i].ch + a[i].ma + a[i].en;
    }
    sort(a.begin(), a.end(), [](const Stu &p, const Stu &q) {
        if (p.tot != q.tot) return p.tot > q.tot;
        if (p.ma != q.ma) return p.ma > q.ma;
        if (p.ch != q.ch) return p.ch > q.ch;
        return p.name < q.name;
    });
    int rank = 1;
    for (int i = 0; i < n; ++i) {
        if (i > 0 && a[i].tot != a[i - 1].tot) rank = i + 1;
        cout << rank << ' ' << a[i].name << ' ' << a[i].tot << '\n';
    }
    return 0;
}
