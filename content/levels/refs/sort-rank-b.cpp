#include <bits/stdc++.h>
using namespace std;

struct Stu {
    int id, c, m;
};

bool cmp(const Stu& a, const Stu& b) {
    int sa = a.c + a.m, sb = b.c + b.m;
    if (sa != sb) return sa > sb;
    if (a.c != b.c) return a.c > b.c;
    return a.id < b.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<Stu> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].id >> a[i].c >> a[i].m;
    sort(a.begin(), a.end(), cmp);
    for (int i = 0; i < k; ++i) {
        if (i) cout << ' ';
        cout << a[i].id;
    }
    cout << '\n';
    return 0;
}
