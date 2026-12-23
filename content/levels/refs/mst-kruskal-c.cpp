#include <bits/stdc++.h>
using namespace std;

struct Edge {
    int u, v, id;
    long long w;
};

int fa[305];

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
    for (int i = 0; i < m; ++i) {
        cin >> e[i].u >> e[i].v >> e[i].w;
        e[i].id = i + 1;
    }
    sort(e.begin(), e.end(), [](const Edge& a, const Edge& b) {
        if (a.w != b.w) return a.w < b.w;
        return a.id < b.id;
    });
    for (int i = 1; i <= n; ++i) fa[i] = i;
    vector<int> chosen;
    for (int i = 0; i < m && (int)chosen.size() < n - 1; ++i) {
        int ru = findRoot(e[i].u), rv = findRoot(e[i].v);
        if (ru == rv) continue;
        fa[ru] = rv;
        chosen.push_back(e[i].id);
    }
    if ((int)chosen.size() < n - 1) {
        cout << -1 << '\n';
        return 0;
    }
    sort(chosen.begin(), chosen.end());
    for (int i = 0; i < (int)chosen.size(); ++i) {
        if (i) cout << ' ';
        cout << chosen[i];
    }
    cout << '\n';
    return 0;
}
