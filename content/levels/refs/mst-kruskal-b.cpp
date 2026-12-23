#include <bits/stdc++.h>
using namespace std;

struct Edge {
    int u, v;
    long long w;
};

int fa[1005];

int findRoot(int x) {
    while (fa[x] != x) {
        fa[x] = fa[fa[x]];
        x = fa[x];
    }
    return x;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, m;
    if (!(cin >> n >> m)) return 0;
    vector<Edge> e(m);
    for (int i = 0; i < m; ++i) cin >> e[i].u >> e[i].v >> e[i].w;
    sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) { return a.w < b.w; });
    for (int i = 1; i <= n; ++i) fa[i] = i;
    long long mx = 0;
    int used = 0;
    for (int i = 0; i < m && used < n - 1; ++i) {
        int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        if (e[i].w > mx) mx = e[i].w;
        ++used;
    }
    if (used < n - 1) cout << -1 << '\n';
    else cout << mx << '\n';
    return 0;
}
