#include <bits/stdc++.h>
using namespace std;

struct Team {
    string name;
    int g, s, b, tot;
};

int main() {
    int n;
    cin >> n;
    vector<Team> a(n);
    for (int i = 0; i < n; ++i) {
        cin >> a[i].name >> a[i].g >> a[i].s >> a[i].b;
        a[i].tot = a[i].g + a[i].s + a[i].b;
    }
    sort(a.begin(), a.end(), [](const Team &p, const Team &q) {
        if (p.g != q.g) return p.g > q.g;
        if (p.s != q.s) return p.s > q.s;
        if (p.b != q.b) return p.b > q.b;
        return p.name < q.name;
    });
    for (int i = 0; i < n; ++i) {
        cout << a[i].name << ' ' << a[i].g << ' ' << a[i].s << ' ' << a[i].b << ' ' << a[i].tot << '\n';
    }
    return 0;
}
