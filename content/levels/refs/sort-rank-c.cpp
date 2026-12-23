#include <bits/stdc++.h>
using namespace std;

struct Stu {
    int id, score;
};

bool cmp(const Stu& a, const Stu& b) {
    if (a.score != b.score) return a.score > b.score;
    return a.id < b.id;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<Stu> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].id >> a[i].score;
    sort(a.begin(), a.end(), cmp);
    int rk = 1;
    for (int i = 0; i < n; ++i) {
        if (i > 0 && a[i].score != a[i - 1].score) rk = i + 1;
        cout << rk << ' ' << a[i].id << ' ' << a[i].score << '\n';
    }
    return 0;
}
